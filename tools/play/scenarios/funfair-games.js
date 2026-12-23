// Plays Lantern Fair's five standing games, all three rounds of each, and takes pictures of them.
//
//   GAMES=coasting,putting ROUNDS=1,2 node tools/play/play.js tools/play/scenarios/funfair-games.js 1280 720
//
// It plays with the arrow keys, Space, Z (turn) and X (another tile). The next right move comes from the
// games' own rules, as in the tests. OTHER=1 first does something in each game that is not what was asked
// for, to see what is said then. TAP=1 (with TOUCH=1) plays with nothing but a finger, on the buttons and on the scene.
// EVERY=1 takes a picture after every move. The pictures are tools/play/shots/fair-<game>-<round>-<what>-<width>.png.
const path = require('path');

/** The rules' own next move, and where the scene puts everything, made ready to run outside the game. */
function rules() {
  const root = path.join(__dirname, '../../..');
  const { outputFiles } = require('esbuild').buildSync({
    stdin: { contents: `export { fairMove } from "@/test/fairGames"; export { fairThings, BOARDS } from "@/components/canvas/worlds/funfair/play"; export { SQUARE } from "@/components/canvas/worlds/funfair/pieces";
        export { stageHelp } from "@/game/logic/stageTiles"; export { tileSquares } from "@/game/logic/stageShapes";`, resolveDir: root, loader: 'ts' },
    bundle: true,
    write: false,
    platform: 'node',
    format: 'cjs',
    jsx: 'automatic',
    tsconfig: path.join(root, 'tsconfig.json'),
    logLevel: 'error',
  });
  const made = { exports: {} };
  new Function('module', 'exports', 'require', outputFiles[0].text)(made, made.exports, require);
  return made.exports;
}

module.exports = async (page, h) => {
  const { fairMove, fairThings, BOARDS, SQUARE, stageHelp, tileSquares } = rules();
  const { toWorld, start, state, tap, W } = require('../common')(page, h);
  await toWorld('funfair');
  const touching = !!process.env.TAP;
  const KEY = { left: 'ArrowLeft', right: 'ArrowRight', up: 'ArrowUp', down: 'ArrowDown', go: 'Space', turn: 'KeyZ', next: 'KeyX' };
  const size = page.viewportSize().width;
  const shot = (name) => h.shot(`fair-${name}-${size}`);
  const now = () => W(() => { const a = window.__WONDER__.game.getState().activity; return a && { status: a.status, round: a.round, game: a.game }; });

  /** Touches a point of the scene. */
  const touchAt = async ({ x, y, z }) => {
    const p = await W((o) => window.__WONDER__.project(o.x, o.y, o.z), { x, y, z });
    await page.touchscreen.tap(p.x, p.y);
    await h.wait(120);
  };
  /** Where the place of a game that a move names is seen. */
  const placeOf = (game, place) => {
    const { state: s } = game;
    const things = fairThings(game, { keys: false });
    const kind = (name) => things.filter((thing) => thing.kind.startsWith(name)).sort((a, b) => a.x - b.x);
    if (game.id === 'coasting') return place === 0 ? kind('start')[0] : { ...kind('hill')[place - 1] };
    if (game.id === 'putting') return kind('lamp')[place];
    if (game.id === 'tossing') return { x: 27.5 + [-2.1, -0.7, 0.7, 2.1][place], y: 3.8, z: -14.1 };
    return things.find((thing) => thing.kind === `badge-${s.riders[place]}`);
  };
  /** Presses a button of the game: with a finger by the name on it, or by its key. */
  const press = async (id, button) => {
    if (!touching) return tap(KEY[button], 110);
    const on = page.locator(`[data-press="${button}"]`).first();
    if (await on.count()) await on.tap({ timeout: 3000 }).catch((e) => h.log('no button', id, button, e.message.split('\n')[0]));
    else { h.log('no button for', id, button); await W((b) => window.__WONDER__.game.getState().pressActivity(b), button); }
    return h.wait(60);
  };
  /** Lays the tile in hand, or takes one up, as a finger does it: by the button that turns it, and on the floor. */
  const layTile = async (game) => {
    const { state: s } = game;
    if (s.step === 'count') return choose(game, s.choices.indexOf(s.floor.squares));
    const { press: key, place, tile } = stageHelp({ ...s, lit: true });
    if (place && key === 'turn') return press(game.id, 'turn');
    const lying = place || s.laid[tile];
    const squares = tileSquares(lying.kind, lying.turn);
    // A tile is laid where its own middle is touched; one that lies there already is touched on a square of its own.
    const across = (of) => (place ? (Math.max(...squares.map((q) => q[of])) + 1) / 2 : squares[0][of] + 0.5);
    return touchAt({ x: BOARDS.tiling.x + (lying.x + across('x') - s.floor.wide / 2) * SQUARE, y: BOARDS.tiling.y, z: BOARDS.tiling.z + (lying.z + across('z') - s.floor.deep / 2) * SQUARE });
  };
  /** Touches or walks the keys to a place, and takes it. */
  const choose = async (game, place) => {
    const { pick } = game.state;
    if (touching) {
      const button = page.locator(`[data-answer="${place}"], [data-tap="${place}"]`).first();
      if (await button.count()) return button.tap({ timeout: 3000 }).catch((e) => h.log('no button for', place, e.message.split('\n')[0]));
      // The cards with turns of the wheel on them are buttons, and nowhere in the scene.
      if (game.id === 'wheeling' && game.state.ask.kind !== 'tell') { h.log('no card for', place); return W((i) => window.__WONDER__.game.getState().answerActivity(i), place); }
      return touchAt(placeOf(game, place));
    }
    if (pick === place) return press(game.id, 'go');
    return press(game.id, pick < place ? 'right' : 'left');
  };

  const rounds = (process.env.ROUNDS || '1,2,3').split(',').map(Number);
  for (const id of (process.env.GAMES || 'coasting,putting,tossing,wheeling,tiling').split(',')) {
    // It begins with the first round that was asked for, as if the ones before it had been won.
    await W(([game, won]) => {
      const { progress } = window.__WONDER__;
      const all = progress.getState().progress;
      progress.setState({ progress: { ...all, funfair: { ...all.funfair, puzzles: { ...all.funfair.puzzles, [game]: won } } } });
    }, [id, rounds[0] - 1]);
    await start(id);
    for (const round of rounds) {
      await h.wait(1800);
      let a = await now();
      if (!a) break;
      h.log(id, 'round', a.round, JSON.stringify(a.game.state).slice(0, 220));
      if (round === 1) h.log('cost', JSON.stringify(await W(() => window.__WONDER__.stats())));
      await shot(`${id}-${round}-a`);
      if (process.env.OTHER) { await press(id, 'go'); await h.wait(1400); await shot(`${id}-${round}-other`); await h.wait(2500); }
      let [moves, looked, cheered] = [0, 0, 0];
      const end = Date.now() + 170000;
      while (Date.now() < end) {
        a = await now();
        if (!a || a.status !== 'playing') break;
        const s = a.game.state;
        if (s.phase === 'finish' || s.phase === 'done') {
          if (cheered++ % 5 === 2 && cheered < 28) await shot(`${id}-${round}-end${(cheered - 3) / 5}`);
          await h.wait(300);
          continue;
        }
        const move = fairMove(a.game);
        if (!move) {
          // Something is on its way: a car, a ball, a hoop, or the wheel.
          if (looked++ % 4 === 1 && looked < 12) await shot(`${id}-${round}-b${(looked - 2) / 4}`);
          await h.wait(220);
          continue;
        }
        if ('answer' in move) await choose(a.game, move.answer);
        else if (touching && a.game.id === 'tiling') await layTile(a.game);
        else if ('tap' in move) await choose(a.game, move.tap);
        else await press(id, move.press);
        moves++;
        if (process.env.EVERY || moves === 3) { await h.wait(350); await shot(`${id}-${round}-m${moves}`); }
      }
      await h.wait(900);
      a = await now();
      h.log(id, 'after round', round, 'moves', moves, a && a.status, a && a.round);
      await shot(`${id}-${round}-card`);
      if (round < rounds[rounds.length - 1]) await W(() => window.__WONDER__.game.getState().nextActivity());
    }
    await W(() => window.__WONDER__.game.getState().leaveActivity());
    await h.wait(1500);
  }
};
