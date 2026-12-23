// Plays the castle's games through as a child would: up to the friend who hosts one, through what they say, every round
// to its end and the cards afterwards, with nothing but the keys or, with TOUCH=1, a finger on the buttons.
//
//   GAMES=spelling,rhyming node tools/play/play.js tools/play/scenarios/castle-play.js 1280 720
//   TOUCH=1 GAMES=galloping node tools/play/play.js tools/play/scenarios/castle-play.js 640 360
//
// What to press is worked out by the pretend children of the tests (src/test/castleGames.ts, castleWordGames.ts) from
// what the game holds just then. In every round something else is tried first and the speaker is pressed once.
// FROM=2 begins at the second round. SAID=1 prints every line that is said, and when, and what stood on the screen for
// how long, and how big. SHOTS=1 takes a picture of every turn and of every sixth second of a ride, called
// play-<width>-<game>-<round>-<n>. QUALITY=low|medium|high (low by itself). HURRY=1 is a child who goes on before the
// cheer is over. KEEP=<file> goes on from what an earlier play saved there (see keep-save.js). IDLE=50 is a child who does nothing at all for so many seconds at first: what lights up is printed
// too, with a picture each time (idle-<width>-<game>-<n>), and the game is then left.
// COST=1 prints the most that was drawn at once while each game was played (with QUALITY=high, on the built game).
const path = require('path');
const { buildSync } = require('esbuild');

const RIDES = ['galloping', 'reading'];
const HOSTS = { galloping: 'leo', reading: 'tabitha', spelling: 'cordelia', rhyming: 'percy', telling: 'walter', shelving: 'pandora' };
const ROOT = path.join(__dirname, '../../..');
/** The pretend children, as a script for the page. */
const hands = () =>
  buildSync({
    stdin: { contents: 'export { skilled, ordersHands } from "@/test/castleGames"; export { WORD_GAMES } from "@/test/castleWordGames";', resolveDir: ROOT, loader: 'ts' },
    bundle: true, format: 'iife', globalName: '__HANDS__', write: false, tsconfig: path.join(ROOT, 'tsconfig.json'),
  }).outputFiles[0].text;

module.exports = async (page, h) => {
  const { W, toWorld, teleport, until } = require('../common')(page, h);
  const touch = process.env.TOUCH === '1';
  const { width } = page.viewportSize();
  const keep = await require('../keep-save')(page);
  await W((quality) => window.__WONDER__.settings.setState({ quality }), process.env.QUALITY || 'low');
  await require('../pretend-voice')(page);
  await page.addScriptTag({ content: hands() });
  await toWorld('castle');
  // What a friend's words are on the screen, looked at five times a second.
  await W(() => {
    window.__SHOWN__ = [];
    window.__LIT__ = [];
    window.__COST__ = { calls: 0, triangles: 0 };
    setInterval(() => {
      if (window.__WONDER__.game.getState().activity) {
        const { drawCalls, triangles } = window.__WONDER__.stats();
        window.__COST__ = { calls: Math.max(window.__COST__.calls, drawCalls), triangles: Math.max(window.__COST__.triangles, triangles) };
      }
      const lit = [...document.querySelectorAll('.activity [data-hint], .activity [data-glow], .kart-pad [data-glow]')].map((one) => one.getAttribute('aria-label') || one.textContent.trim()).join(' + ') || null;
      const was = window.__LIT__[window.__LIT__.length - 1];
      if (lit !== (was && was.to === null ? was.text : null)) {
        if (was && was.to === null) was.to = window.__WONDER__.runtime.time;
        if (lit) window.__LIT__.push({ text: lit, from: window.__WONDER__.runtime.time, to: null });
      }
      const span = document.querySelector('.activity .said span');
      const text = span && span.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && +getComputedStyle(span).opacity > 0.1 ? span.textContent : null;
      const last = window.__SHOWN__[window.__SHOWN__.length - 1];
      const { time } = window.__WONDER__.runtime;
      if (last && last.to === null) { if (last.text === text) return; last.to = time; }
      if (text) { const { width, height } = span.getBoundingClientRect(); window.__SHOWN__.push({ text, from: time, to: null, size: `${Math.round(width)}x${Math.round(height)}` }); }
    }, 200);
  });

  // --- What a child has: keys, or fingers on what is on the screen. ---
  const cdp = await page.context().newCDPSession(page);
  const key = async (name, ms = 90) => { await page.keyboard.down(name); await h.wait(ms); await page.keyboard.up(name); };
  /** Touches the middle of a button for a moment; false if it is not there. */
  const touchOn = async (selector, nth = 0) => {
    const box = await page.locator(selector).nth(nth).boundingBox({ timeout: 1500 }).catch(() => null);
    if (!box) return false;
    const at = { x: box.x + box.width / 2, y: box.y + box.height / 2, id: 9 };
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [at] });
    await h.wait(80);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    return true;
  };
  const KEYS = { go: 'ArrowUp', whoa: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight', jump: 'Space' };
  const PLACES = { go: '.reins .pedal--go', whoa: '.reins .pedal--brake', left: '.reins [aria-label="Steer left"]', right: '.reins [aria-label="Steer right"]', jump: '.reins__jump' };
  const down = new Map();
  /** Holds just these of the reins, and lets go of the others. */
  const hold = async (names) => {
    const lifted = [...down.keys()].filter((name) => !names.includes(name));
    const fresh = names.filter((name) => !down.has(name));
    if (!touch) {
      for (const name of lifted) { down.delete(name); await page.keyboard.up(KEYS[name]); }
      for (const name of fresh) { down.set(name, true); await page.keyboard.down(KEYS[name]); }
      return;
    }
    // One finger is lifted by naming it: a finger that is only left out stays down.
    for (const name of lifted) {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [down.get(name)] });
      down.delete(name);
    }
    for (const name of fresh) {
      const box = await page.locator(PLACES[name]).boundingBox({ timeout: 1500 }).catch(() => null);
      if (!box) continue;
      down.set(name, { x: box.x + box.width / 2, y: box.y + box.height / 2, id: Object.keys(PLACES).indexOf(name) + 1 });
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [down.get(name)] });
    }
  };

  // --- What is going on. ---
  const session = () => W(() => { const { activity } = window.__WONDER__.game.getState(); return activity && { id: activity.id, round: activity.round, status: activity.status }; });
  const clock = () => W(() => window.__WONDER__.runtime.time);
  const closeCards = async () => {
    for (let i = 0; i < 12; i++) {
      await h.wait(500);
      const cards = page.locator('dialog[open].sheet--party button');
      if (!(await cards.count())) return i;
      await cards.last().click({ force: true });
    }
    return 12;
  };

  /** Up to the friend who hosts a game, and through what they say until it begins. */
  const ask = async (id) => {
    const host = await W((who) => { const { id, x, z, yaw } = window.__WONDER__.world.npcs.find((npc) => npc.id === who); return { id, x, z, yaw }; }, HOSTS[id]);
    await teleport(host.x + Math.sin(host.yaw) * 2.4, host.z + Math.cos(host.yaw) * 2.4, host.yaw + Math.PI);
    if (!(await until((who) => window.__WONDER__.game.getState().nearbyNpc === who, host.id, 8000))) throw new Error(`${host.id} is not near`);
    await h.wait(400);
    for (let i = 0; i < 16 && !(await session()); i++) {
      if (touch) { if (!(await touchOn('.pad__talk'))) await page.locator('.bubble button, .dialog button').last().tap({ timeout: 1500 }).catch(() => {}); } else await key('e');
      await h.wait(500);
    }
    if ((await session())?.id !== id) throw new Error(`${id} did not begin`);
  };

  /** One round of a game on Domino's back. */
  const ride = async (id, shot) => {
    await W((game) => { window.__HAND__ = game === 'galloping' ? window.__HANDS__.skilled : window.__HANDS__.ordersHands('muddled', 3); }, id);
    let next = 0;
    for (let i = 0; i < 9000; i++) {
      const want = await W(() => {
        const { activity } = window.__WONDER__.game.getState();
        if (!activity || activity.status !== 'playing') return null;
        const { state } = activity.game;
        const reins = window.__HAND__(state);
        const { speed } = state.pony.kart;
        const names = [];
        if (reins.throttle > 0.95 || speed < reins.throttle * 12.5 - 0.3) names.push('go');
        else if (reins.brake > 0.5) names.push('whoa');
        if (Math.abs(reins.steer) > 0.3) names.push(reins.steer > 0 ? 'right' : 'left');
        if (reins.jump) names.push('jump');
        return { names, time: window.__WONDER__.runtime.time, phase: state.phase };
      });
      if (!want) break;
      await hold(want.names);
      if (want.time > next) { next = want.time + 6; await shot(); }
    }
    await hold([]);
  };

  /** One round of a game played standing up. */
  const play = async (id, shot) => {
    let muddled = false, read = false, turn = -1, pressed = 0;
    for (let i = 0; i < 4000; i++) {
      const now = await W((game) => {
        const { activity } = window.__WONDER__.game.getState();
        if (!activity || activity.status !== 'playing') return null;
        const { state } = activity.game;
        const child = window.__HANDS__.WORD_GAMES.find((g) => g.id === game);
        const next = child.next(state);
        const other = next === null ? -1 : child.open(state).findIndex((free, at) => free && !child.fits(state, at));
        return { phase: state.phase, said: state.said, right: state.right, next, other, pick: state.pick, unread: state.chosen === null, gaps: state.task === 'gap', time: window.__WONDER__.runtime.time };
      }, id);
      if (!now) return;
      if (now.phase === 'rest' && process.env.HURRY && now.time - pressed > 1.2) {
        pressed = now.time;
        if (touch) await touchOn('.castle-pad__go'); else await key('Space');
      }
      if (now.phase !== 'play' || !now.said || now.next === null) { await h.wait(120); continue; }
      if (now.right !== turn) { turn = now.right; await h.wait(900); await shot(); }
      if (!read) {
        read = true;
        if (touch) await touchOn('.castle-card__speaker'); else await key('e');
        await h.wait(700);
        continue;
      }
      const to = !muddled && now.other >= 0 ? now.other : now.next;
      if (!touch || now.gaps) {
        // Along to it, one place at a time, and choose it. No picture of a story is picked out to begin with: the first press does that.
        if (now.pick !== to || now.unread) {
          const right = to > now.pick;
          if (touch) await touchOn(right ? '.castle-pad__along:not(.castle-pad__along--left)' : '.castle-pad__along--left');
          else await key(right ? 'ArrowRight' : 'ArrowLeft');
          await h.wait(260);
          continue;
        }
        if (touch) await touchOn('.castle-pad__go'); else await key('Space');
      } else {
        await touchOn('.castle-pad__pick', to);
        if (id === 'telling') { await h.wait(900); await touchOn('.castle-pad__go'); }
      }
      if (to === now.other) { muddled = true; await h.wait(500); await shot(); }
      await h.wait(1000);
    }
    throw new Error(`${id} was not played to its end`);
  };

  for (const id of (process.env.GAMES || 'spelling,rhyming,telling,shelving,reading,galloping').split(',')) {
    const from = Number(process.env.FROM || 1);
    await W(() => { window.__COST__ = { calls: 0, triangles: 0 }; });
    await W(({ game, before }) => window.__WONDER__.progress.setState((s) => ({ progress: { ...s.progress, castle: { ...s.progress.castle, puzzles: { ...s.progress.castle.puzzles, [game]: before } } } })), { game: id, before: from - 1 });
    await ask(id);
    if (process.env.IDLE) {
      const begun = await clock();
      for (let n = 1, seen = 0; (await clock()) - begun < Number(process.env.IDLE); ) {
        await h.wait(250);
        const count = await W(() => window.__SHOWN__.length + window.__LIT__.length);
        if (count === seen) continue;
        seen = count;
        await h.wait(500);
        if (process.env.SHOTS) await h.shot(`idle-${width}-${id}-${n++}`);
      }
      const told = await W(() => ({ said: window.__SAID__.splice(0), shown: window.__SHOWN__.splice(0), lit: window.__LIT__.splice(0) }));
      h.log(`${id}: nothing done for ${process.env.IDLE} s`);
      for (const [how, list] of Object.entries(told)) for (const { text, from: at, to } of list) if (at >= begun - 0.5) h.log(`   ${(at - begun).toFixed(1).padStart(6)}  ${how.padEnd(5)} ${to === null ? '…' : (to - at).toFixed(1)}  ${text}`);
      await W(() => window.__WONDER__.game.getState().leaveActivity());
      await h.wait(1200);
      if (await W(() => window.__WONDER__.game.getState().drive.mode === 'driving')) { await W(() => window.__WONDER__.game.getState().hopKart()); await h.wait(1600); }
      continue;
    }
    for (;;) {
      const { round } = await session();
      const [begun, lines, words] = [await clock(), await W(() => window.__SAID__.length), await W(() => window.__SHOWN__.length)];
      let n = 0;
      const shot = async () => { if (process.env.SHOTS) await h.shot(`play-${width}-${id}-${round}-${++n}`); };
      await (RIDES.includes(id) ? ride : play)(id, shot);
      const took = (await clock()) - begun;
      const { status } = await session();
      await h.wait(1500);
      await shot();
      const cards = await closeCards();
      const said = await W((since) => window.__SAID__.slice(since), lines);
      const cut = said.filter((line) => line.cut);
      h.log(`${id} ${round}: ${status} after ${took.toFixed(0)} s, ${said.length} lines, ${cut.length} cut off, ${cards} cards`);
      for (const { text, from: at, to, cut: off } of process.env.SAID ? said : cut) h.log(`   ${(at - begun).toFixed(1).padStart(6)}  ${to === null ? '…' : (to - at).toFixed(1)}${off ? ' CUT' : ''}  ${text}`);
      if (process.env.SAID) for (const { text, from: at, to, size } of await W((since) => window.__SHOWN__.slice(since), words)) h.log(`   ${(at - begun).toFixed(1).padStart(6)}  shown for ${to === null ? '…' : (to - at).toFixed(1)} s, ${size}: ${text}`);
      if (touch) await touchOn('.choices__pick'); else await key('e');
      await h.wait(900);
      if (!(await session())) break;
      if ((await session()).status !== 'playing') throw new Error(`${id}: nothing came of the first choice`);
    }
    // Afterwards he is on his feet or in the saddle, and can go on his way.
    const at = () => W(() => { const { drive, phase } = window.__WONDER__.game.getState(); const { x, z } = window.__WONDER__.runtime.player; return { x, z, phase, drive: drive && drive.mode }; });
    const before = await at();
    await h.wait(400);
    if (touch) await W(() => { window.__WONDER__.input.stick.y = 1; }); else await page.keyboard.down('ArrowDown');
    await h.wait(1300);
    if (touch) await W(() => { window.__WONDER__.input.stick.y = 0; }); else await page.keyboard.up('ArrowDown');
    const after = await at();
    if (process.env.COST) h.log(`${id}: at most ${await W(() => `${window.__COST__.calls} draw calls, ${window.__COST__.triangles} triangles`)}`);
    h.log(`${id}: over; he goes on ${Math.hypot(after.x - before.x, after.z - before.z).toFixed(1)} m`, JSON.stringify(after));
    if (after.drive === 'driving') { await W(() => window.__WONDER__.game.getState().interact()); await h.wait(1200); }
  }
  await keep();
};
