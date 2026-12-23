// Races Milo's ball round Lantern Fair's marble run, all three rounds to the end, and takes pictures on the way.
//
//   ROUNDS=1,2,3 node tools/play/play.js tools/play/scenarios/funfair-race.js 1280 720
//   TOUCH=1 ROUNDS=2 node tools/play/play.js tools/play/scenarios/funfair-race.js 844 390
//
// It drives with the arrow keys, or with fingers on the wheel and the pedals when TOUCH=1, looking a little way
// ahead along the run. At the fork it does what is called there; WAY=run or WAY=short goes that way every time.
// HOLD=1 only holds Go and never steers. The pictures are tools/play/shots/marble-<round>-<what>-<width>.png.
const path = require('path');

/** The run and the call at the fork, from the game's own rules, made ready to work out here. */
function rules() {
  const root = path.join(__dirname, '../../..');
  const { outputFiles } = require('esbuild').buildSync({
    stdin: { contents: 'export { MARBLE_COURSE, FORK } from "@/game/logic/fairSite"; export { forkCall, marbleLap } from "@/game/logic/marbleRun"; export { rollSpeed } from "@/game/logic/ball"; export { wrapYaw } from "@/game/logic/kart";', resolveDir: root, loader: 'ts' },
    bundle: true,
    write: false,
    platform: 'node',
    format: 'cjs',
    tsconfig: path.join(root, 'tsconfig.json'),
    logLevel: 'error',
  });
  const made = { exports: {} };
  new Function('module', 'exports', 'require', outputFiles[0].text)(made, made.exports, require);
  return made.exports;
}

const LEVERS = { go: '.pedal--go', brake: '.pedal--brake', left: '.steer--left', right: '.steer--right' };
const KEYS = { go: 'ArrowUp', brake: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight' };

module.exports = async (page, h) => {
  const { MARBLE_COURSE, forkCall, marbleLap, rollSpeed, wrapYaw } = rules();
  const { toWorld, start, W } = require('../common')(page, h);
  const touch = process.env.TOUCH === '1';
  const cdp = await page.context().newCDPSession(page);
  const size = page.viewportSize().width;
  const shot = (name) => h.shot(`marble-${name}-${size}`);
  await toWorld('funfair');
  const now = () => W(() => { const a = window.__WONDER__.game.getState().activity; return a && { status: a.status, round: a.round, state: a.game.state }; });

  // What is held down now, and holding something else instead.
  let held = [];
  const hold = async (levers) => {
    if (levers.join() === held.join()) return;
    if (touch) {
      const points = [];
      for (const lever of levers) {
        const box = await page.locator(LEVERS[lever]).boundingBox({ timeout: 2000 }).catch(() => null);
        if (box) points.push({ x: box.x + box.width / 2, y: box.y + box.height / 2, id: Object.keys(LEVERS).indexOf(lever) });
      }
      // Fingers come up before others go down, as a finger moved to a button does not press it.
      if (held.length) await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      if (points.length) await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: points });
    } else {
      for (const lever of held) if (!levers.includes(lever)) await page.keyboard.up(KEYS[lever]);
      for (const lever of levers) if (!held.includes(lever)) await page.keyboard.down(KEYS[lever]);
    }
    held = levers;
  };

  const rounds = (process.env.ROUNDS || '1,2,3').split(',').map(Number);
  await W((won) => {
    const { progress } = window.__WONDER__;
    const all = progress.getState().progress;
    progress.setState({ progress: { ...all, funfair: { ...all.funfair, puzzles: { ...all.funfair.puzzles, marbling: won } } } });
  }, rounds[0] - 1);
  await start('marbling');
  for (const round of rounds) {
    let a = await now();
    if (!a) break;
    await shot(`${round}-grid`);
    let [said, lap, way, called, cheered, shots] = ['', 0, 'run', false, 0, 0];
    const end = Date.now() + 260000;
    while (Date.now() < end) {
      a = await now();
      if (!a || a.status !== 'playing') break;
      const s = a.state;
      const line = await W(() => { const at = document.querySelector('.said'); return at && at.textContent.trim(); });
      if (line && line !== said) h.log(`  ${s.milo.far.toFixed(0)} m, lap ${marbleLap(s, MARBLE_COURSE)}, place ${s.place}, by ${s.milo.way}: ${(said = line)}`);
      if (s.phase === 'finish') {
        await hold([]);
        if (cheered++ % 6 === 2 && cheered < 28) await shot(`${round}-end${(cheered - 3) / 6}`);
        await h.wait(250);
        continue;
      }
      if (s.phase !== 'race') { await h.wait(120); continue; }
      const call = forkCall(s, MARBLE_COURSE);
      if (call && !called) {
        way = process.env.WAY || (call.tried === 'run' ? 'short' : call.tried === 'short' ? 'run' : 'short');
        h.log(`  the fork: tried ${call.tried}, going by ${way}`);
        await shot(`${round}-fork${marbleLap(s, MARBLE_COURSE)}`);
      }
      called = !!call;
      if (marbleLap(s, MARBLE_COURSE) !== lap) { lap = marbleLap(s, MARBLE_COURSE); shots = 0; }
      const { ball, far } = s.milo;
      const to = MARBLE_COURSE.pose(way, far + 4 + rollSpeed(ball) * 0.5);
      const off = wrapYaw(Math.atan2(to.x - ball.x, to.z - ball.z) - ball.yaw);
      await hold(['go', ...(process.env.HOLD || Math.abs(off) < 0.09 ? [] : [off < 0 ? 'right' : 'left'])]);
      if (shots++ % 40 === 20 && shots < 130) await shot(`${round}-lap${lap}-${(shots - 21) / 40}`);
      await h.wait(60);
    }
    await hold([]);
    await h.wait(900);
    a = await now();
    h.log('round', round, a && a.status, a && `place ${a.state.place}, the two ways took him ${JSON.stringify(a.state.took)}`);
    await shot(`${round}-card`);
    if (round < rounds[rounds.length - 1]) { await W(() => window.__WONDER__.game.getState().nextActivity()); await h.wait(1500); }
  }
};
