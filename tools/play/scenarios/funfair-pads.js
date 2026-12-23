// The buttons, the cards and the words of Lantern Fair's games, at every size asked for, without playing the games through.
//
//   SIZES=1280x720,844x390,360x640 node tools/play/play.js tools/play/scenarios/funfair-pads.js 1280 720
//
// Each game is begun once in every round and put into the state to be looked at; then the window is made each size
// in turn. TOUCH=1 for a touch screen. GAMES=, ONLY=<parts of names> pick some. NOTCH=1 keeps a phone's safe
// edges free. The pictures are tools/play/shots/pad-<game>-<what>-<width>x<height>.png. With HUD=<file.json> copies
// of all of these screens are kept for games-fit.js.

/** The state as it has to be, from the state as it begins. */
const LOOKS = {
  coasting: [
    [1, 'asked', () => ({})],
    [1, 'lit', () => ({ lit: true })],
    [2, 'held', () => ({ held: true, pick: 2 })],
    // Help lit with the hill in hand that is wanted next: where it belongs is shown.
    [2, 'carry', ({ hills }) => { const want = [...hills].sort((a, b) => b - a); return { lit: true, held: true, pick: hills.indexOf(want[want.findIndex((height, i) => hills[i] !== height)]) + 1 }; }],
    [3, 'start', () => ({ lit: true })],
    // The hills from the tallest to the lowest, and the car sent: the last one right, and Milo gets on.
    [1, 'riding', (s) => ({ hills: [...s.hills].sort((a, b) => b - a), right: s.need - 1, pick: 0 }), 'go', () => window.__WONDER__.game.getState().activity?.game.state.riding],
    [2, 'done', () => ({ phase: 'done' })],
  ],
  putting: [
    [1, 'asked', () => ({})],
    // Aimed at another lamp than the one that is wanted, which is lit.
    [1, 'lamp', (s) => ({ lit: true, aim: (s.want.aim + 2) % 7 })],
    [1, 'lit', (s) => ({ lit: true, aim: s.want.aim })],
    [2, 'wall', (s) => ({ lit: true, aim: (s.want.aim + 2) % 7 })],
    [3, 'mill', () => ({ lit: true })],
    [3, 'done', () => ({ phase: 'done' })],
  ],
  tossing: [
    [1, 'asked', () => ({ over: [5, 5, 2] })],
    [1, 'lit', () => ({ lit: true })],
    [3, 'again', () => ({ total: 18, over: [2, 2, 2, 2, 2, 2], before: [10, 5, 3], lit: true })],
  ],
  wheeling: [
    [1, 'cards', () => ({})],
    [1, 'lit', () => ({ lit: true })],
    [2, 'ways', () => ({ lit: true })],
    [3, 'who', () => ({ lit: true })],
  ],
  tiling: [
    [1, 'tray', () => ({})],
    [1, 'lit', () => ({ lit: true })],
    [2, 'six', () => ({ lit: true })],
    [2, 'laid', (s) => ({ laid: s.laid.map((_, i) => (i === 0 ? { kind: s.tiles[0], turn: s.turns[0], ...s.at } : null)), order: [0], hand: 1 })],
    [1, 'count', (s) => ({ step: 'count', hand: null, choices: [s.floor.squares - 1, s.floor.squares, s.floor.squares + 2], lit: true })],
  ],
  marbling: [
    [1, 'ready', () => ({})],
    // Nobody rolls, so the host has told how to, and the pedal is lit.
    [1, 'still', (s) => ({ phase: 'race', told: s.played + 0.01, onAt: 0 })],
    [2, 'fork', (s) => ({ phase: 'race', told: s.played, onAt: s.played + 60, forkLap: 0, took: { run: 21, short: null }, milo: FORK })],
    [2, 'done', () => ({ phase: 'done' })],
  ],
};

/** Milo's ball at rest a little before the fork, on his first lap: worked out by the game's own files. */
function atFork() {
  const path = require('path');
  const root = path.join(__dirname, '../../..');
  const { outputFiles } = require('esbuild').buildSync({
    stdin: { contents: 'export { standingBall } from "@/game/logic/ball"; export { MARBLE_COURSE } from "@/game/logic/fairSite"; export { RUN_TRACK, runFloor } from "@/game/world/funfair/run"; export { poseAt } from "@/game/world/track";', resolveDir: root, loader: 'ts' },
    bundle: true, write: false, platform: 'node', format: 'cjs', tsconfig: path.join(root, 'tsconfig.json'), logLevel: 'error',
  });
  const made = { exports: {} };
  new Function('module', 'exports', 'require', outputFiles[0].text)(made, made.exports, require);
  const { standingBall, MARBLE_COURSE, RUN_TRACK, runFloor, poseAt } = made.exports;
  const far = MARBLE_COURSE.fork.in - 14;
  const spot = poseAt(RUN_TRACK, far);
  return { ball: standingBall({ support: () => runFloor('run', far) }, { x: spot.x, z: spot.z, yaw: Math.atan2(spot.dirX, spot.dirZ) }), far, way: 'run', home: null };
}

module.exports = async (page, h) => {
  const { toWorld, W, until } = require('../common')(page, h);
  await toWorld('funfair');
  const sizes = (process.env.SIZES || '').split(',').filter(Boolean).map((size) => size.split('x').map(Number));
  if (sizes.length === 0) sizes.push([page.viewportSize().width, page.viewportSize().height]);
  if (process.env.NOTCH) await page.addStyleTag({ content: ':root { --safe-left: 47px !important; --safe-right: 47px !important; --safe-bottom: 21px !important; }' });
  for (const id of (process.env.GAMES || Object.keys(LOOKS).join(',')).split(',')) {
    for (const [round, what, change, press, shows] of LOOKS[id]) {
      if (process.env.ONLY && !process.env.ONLY.split(',').some((part) => what.includes(part))) continue;
      await W(([game, won]) => {
        const { progress } = window.__WONDER__;
        const all = progress.getState().progress;
        progress.setState({ progress: { ...all, funfair: { ...all.funfair, puzzles: { ...all.funfair.puzzles, [game]: won } } } });
        window.__WONDER__.game.getState().startMinigame(game);
      }, [id, round - 1]);
      await h.wait(1500);
      await W(([change, fork, press]) => {
        const { game } = window.__WONDER__;
        const { activity } = game.getState();
        const on = new Function('FORK', `return (${change})`)(fork)(activity.game.state);
        game.setState({ activity: { ...activity, game: { ...activity.game, state: { ...activity.game.state, ...on } } } });
        if (press) game.getState().pressActivity(press);
      }, [change.toString(), what === 'fork' ? atFork() : null, press || null]);
      if (shows && !(await until(shows, null, 20000))) h.log('never seen:', id, what);
      for (const [width, height] of sizes) {
        await page.setViewportSize({ width, height });
        // Long enough for everything to have found its place, and with HUD= for a copy to be taken.
        await h.wait(process.env.HUD ? 1300 : 700);
        await h.shot(`pad-${id}-${what}-${width}x${height}`);
      }
      await W(() => window.__WONDER__.game.getState().leaveActivity());
      await h.wait(500);
    }
  }
};
