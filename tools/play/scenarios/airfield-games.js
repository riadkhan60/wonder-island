// Plays Skylark Airfield's six games as a child does, all three rounds of each, with the keys or with fingers on the
// screen's own buttons, and takes pictures of them.
//
//   GAMES=zooming,drawing ROUNDS=1,2 node tools/play/play.js tools/play/scenarios/airfield-games.js 1280 720 '?debug'
//   TOUCH=1 (…) 844 390        with nothing but fingers: the stick, the steering buttons, Up, Down and the big buttons
//   OTHER=1                    does something else first than what was asked for, to see and hear what is said then
//   EVERY=1                    a picture after every press as well
//   HANDS=up                   a small child flies who holds this button and never lets go of it (or left, right, down)
//   HANDS=tap                  or one who taps one button after another, each for a quarter of a second
//
// What to do next comes from the games' own rules, as in the tests. In the Ring Race she is steered full to the left,
// full to the right or straight on, and goes up and down only when Up or Down lights up. It ends with an error when a
// round is not won. Pictures: tools/play/shots/air-<game>-<round>-<what>-<width>.png
const path = require('path');

/** The rules' own next move, made ready to run outside the game. */
function rules() {
  const root = path.join(__dirname, '../../..');
  const { outputFiles } = require('esbuild').buildSync({
    stdin: { contents: 'export { airfieldMove, airfieldOther, keys } from "@/test/airfieldGames";', resolveDir: root, loader: 'ts' },
    bundle: true, write: false, platform: 'node', format: 'cjs', tsconfig: path.join(root, 'tsconfig.json'), logLevel: 'error',
  });
  const made = { exports: {} };
  new Function('module', 'exports', 'require', outputFiles[0].text)(made, made.exports, require);
  return made.exports;
}

module.exports = async (page, h) => {
  const { airfieldMove, airfieldOther, keys: byKeys } = rules();
  const { toWorld, start, W, until, cards } = require('../common')(page, h);
  const touch = process.env.TOUCH === '1';
  const size = page.viewportSize().width;
  const shot = (name) => h.shot(`air-${name}-${size}`);
  const wrong = [];
  const need = (truth, what) => { if (!truth) { wrong.push(what); h.log('  !!', what); } };
  const now = () => W(() => { const a = window.__WONDER__.game.getState().activity; return a && { status: a.status, round: a.round, game: a.game }; });
  const won = (id) => W((game) => window.__WONDER__.progress.getState().progress.airfield.puzzles[game], id);

  // ---- Keys and fingers ------------------------------------------------------------------------------------------
  const cdp = touch ? await page.context().newCDPSession(page) : null;
  const send = (type, touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
  let held = [];
  /** Holds these keys down and no others. */
  const hold = async (codes) => {
    for (const code of held) if (!codes.includes(code)) await page.keyboard.up(code);
    for (const code of codes) if (!held.includes(code)) await page.keyboard.down(code);
    held = codes;
  };
  const middle = async (selector) => {
    const box = await page.locator(selector).first().boundingBox({ timeout: 2000 }).catch(() => null);
    return box && { x: box.x + box.width / 2, y: box.y + box.height / 2, reach: box.width / 2 };
  };
  let thumb = null;
  /** Puts a thumb on the stick and pushes it; null lifts it. */
  const push = async (way) => {
    if (!way) { if (thumb) await send('touchEnd', []); thumb = null; return; }
    const base = await middle('.low-pad .stick__base');
    if (!base) return;
    if (!thumb) await send('touchStart', [{ x: base.x, y: base.y, id: 1 }]);
    thumb = { x: base.x + way.east * base.reach, y: base.y - way.north * base.reach, id: 1 };
    await send('touchMove', [thumb]);
  };
  let fingers = null;
  const [LEFT, RIGHT, UP, DOWN] = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'];
  /** Flies her: with the arrows, with thumbs on the steering buttons and on Up and Down, or with the stick. */
  const fly = async (game, { steer, throttle, brake }) => {
    if (game.id === 'zooming') {
      const names = [steer < 0 ? 'left' : steer > 0 ? 'right' : null, throttle ? 'up' : brake ? 'down' : null].filter(Boolean);
      if (!touch) return hold(names.map((name) => ({ left: LEFT, right: RIGHT, up: UP, down: DOWN })[name]));
      fingers ??= await require('../fingers')(page, { left: '.steer--left', right: '.steer--right', up: '.pedal--go', down: '.pedal--brake' });
      return fingers(names);
    }
    const north = throttle - brake;
    if (touch) return push(Math.hypot(steer, north) < 0.05 ? null : { east: steer, north });
    // The nearest of the eight ways that the arrow keys have.
    if (Math.hypot(steer, north) < 0.05) return hold([]);
    const way = Math.round(Math.atan2(steer, north) / (Math.PI / 4)) * (Math.PI / 4);
    const [east, up] = [Math.round(Math.sin(way)), Math.round(Math.cos(way))];
    return hold([east < 0 ? LEFT : east > 0 ? RIGHT : null, up > 0 ? UP : up < 0 ? DOWN : null].filter(Boolean));
  };
  /** Presses the one big button of a game that is flown low. */
  const drop = async () => {
    if (!touch) return page.keyboard.press('Space', { delay: 140 });
    const button = await middle('.low-pad__press');
    if (!button) return h.log('  no big button');
    await send('touchStart', [...(thumb ? [thumb] : []), { x: button.x, y: button.y, id: 2 }]);
    await h.wait(140);
    await send('touchEnd', []);
    thumb = null;
  };
  /** Picks a plane or a hold and presses it. */
  const pick = async (game, place) => {
    if (touch) {
      const button = page.locator(`[data-tap="${place}"]`).first();
      await button.tap({ timeout: 3000 }).catch((e) => h.log('  no button for', place, e.message.split('\n')[0]));
      return;
    }
    await page.keyboard.press(game.state.pick === place ? 'Space' : game.state.pick < place ? RIGHT : LEFT, { delay: 110 });
  };
  const letGo = async () => { await hold([]); if (touch) { await push(null); if (fingers) await fingers([]); } };

  /** A small child who has not found out yet what the buttons are for. */
  const WAYS = { left: { steer: -1, throttle: 0, brake: 0 }, up: { steer: 0, throttle: 1, brake: 0 }, right: { steer: 1, throttle: 0, brake: 0 }, down: { steer: 0, throttle: 0, brake: 1 } };
  const little = process.env.HANDS;
  const fumble = async (game, n) => {
    await fly(game, little === 'tap' ? Object.values(WAYS)[n % 4] : WAYS[little]);
    await h.wait(250);
    if (little !== 'tap') return;
    await letGo();
    await h.wait(750);
  };

  // ---- The games -------------------------------------------------------------------------------------------------
  await toWorld('airfield');
  await W((quality) => window.__WONDER__.settings.setState({ quality }), process.env.QUALITY || 'low');
  const rounds = (process.env.ROUNDS || '1,2,3').split(',').map(Number);
  for (const id of (process.env.GAMES || 'zooming,drawing,posting,spotting,landing,balancing').split(',')) {
    // It begins with the first round that was asked for, as if the ones before it had been won.
    await W(([game, before]) => {
      const { progress } = window.__WONDER__;
      progress.getState().apply((all) => ({ ...all, airfield: { ...all.airfield, puzzles: { ...all.airfield.puzzles, [game]: before } } }));
    }, [id, rounds[0] - 1]);
    await start(id);
    for (const round of rounds) {
      const from = Date.now();
      let other = process.env.OTHER === '1' && id !== 'zooming';
      const count = { presses: 0, seen: 0, cheers: 0 };
      let [cost, a] = [{ drawCalls: 0, triangles: 0 }, null];
      while (Date.now() - from < (little ? 460000 : 280000)) {
        a = await now();
        if (!a || a.status !== 'playing') break;
        const { game } = a;
        const s = game.state;
        const stats = await W(() => window.__WONDER__.stats());
        if (stats.triangles > cost.triangles) cost = stats;
        if (count.seen++ === 6) await shot(`${id}-${round}-start`);
        if (count.seen % 45 === 30 && count.seen < 200) await shot(`${id}-${round}-way${Math.floor(count.seen / 45)}`);
        if (s.phase === 'finish' || s.phase === 'done') {
          await letGo();
          if (count.cheers++ === 3) await shot(`${id}-${round}-cheer`);
          await h.wait(250);
          continue;
        }
        if (little && a.game.state.plane) { await fumble(game, count.presses++); continue; }
        const move = game.id === 'zooming' ? { hands: byKeys(s) } : ((other && airfieldOther(game)) || airfieldMove(game));
        if (!move) { await h.wait(150); continue; }
        if ('tap' in move) {
          const taken = s.pick === move.tap || touch;
          await pick(game, move.tap);
          if (taken) {
            count.presses++;
            await h.wait(500);
            if (process.env.EVERY || other || count.presses === 2) await shot(`${id}-${round}-press${count.presses}`);
            if (other) { await h.wait(2200); other = false; }
          } else await h.wait(90);
          continue;
        }
        await fly(game, move.hands);
        if (move.hands.hop) {
          await drop();
          count.presses++;
          await h.wait(500);
          if (process.env.EVERY || other || count.presses === 1) await shot(`${id}-${round}-press${count.presses}`);
          if (other) other = false;
        } else if (other && id === 'drawing' && count.seen > 60) other = false;
        await h.wait(70);
      }
      await letGo();
      await h.wait(1500);
      await cards();
      await shot(`${id}-${round}-card`);
      a = await now();
      const kept = await won(id);
      const ends = await page.locator('.choices__pick').allInnerTexts();
      h.log(`${id} round ${round}: ${((Date.now() - from) / 1000).toFixed(0)} s, ${count.presses} presses, at most ${cost.drawCalls} calls and ${cost.triangles} triangles, now ${a && a.status}, rounds won ${kept}, choices ${JSON.stringify(ends.map((one) => one.replace(/\s+/g, ' ')))}`);
      need(kept >= round, `${id} round ${round} was not won`);
      if (round === rounds[rounds.length - 1]) break;
      // On with the first button, as it stands there: with E, or a finger.
      if (touch) await page.locator('.choices__pick').first().tap({ timeout: 3000 }); else await page.keyboard.press('KeyE', { delay: 90 });
      need(await until((next) => { const at = window.__WONDER__.game.getState().activity; return at && at.status === 'playing' && at.round === next; }, round + 1, 6000), `${id} did not go on with round ${round + 1}`);
    }
    // And back to the island with the last button: Milo stands somewhere he can walk on from. After the Ring Race he flies on.
    const back = page.locator('.choices__pick').last();
    if (await back.count()) { if (touch) await back.tap({ timeout: 3000 }); else await back.click({ timeout: 3000 }); } else await W(() => window.__WONDER__.game.getState().leaveActivity());
    await h.wait(2500);
    await cards();
    const milo = await W(() => {
      const { x, y, z, grounded } = window.__WONDER__.runtime.player;
      const { activity, drive } = window.__WONDER__.game.getState();
      return { x: +x.toFixed(1), y: +y.toFixed(2), z: +z.toFixed(1), grounded, activity: activity !== null, flies: !!drive && drive.mode === 'driving' && drive.kart.airborne };
    });
    h.log(`${id}: back on the island`, JSON.stringify(milo));
    need(!milo.activity && (id === 'zooming' ? milo.flies : milo.grounded && milo.y > 0.3), `${id} left Milo at ${JSON.stringify(milo)}`);
    await shot(`${id}-back`);
  }
  if (wrong.length) throw new Error(wrong.join('; '));
};
