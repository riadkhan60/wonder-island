// What Storybook Castle costs to draw on the high graphics setting: from places all over it, looking each of four ways;
// round the course on Domino; and up in Esme's bubble, all the way between its three hoops.
//
//   node tools/play/play.js tools/play/scenarios/castle-cost.js 1280 720 '?debug'
//
// Measure the built game (next build, next start), not the one in development. What its games cost, while they are
// played from beginning to end, is told by castle-play.js with COST=1 QUALITY=high. PARTS=places,course,bubble.
const path = require('path');
const { buildSync } = require('esbuild');

const ROOT = path.join(__dirname, '../../..');
/** Twenty-four places along the course, each with the way it goes on from there, from the map itself. */
const alongTheCourse = () => {
  const code = buildSync({
    stdin: { contents: 'export { COURSE } from "@/game/world/castle/terrain";', resolveDir: ROOT, loader: 'ts' },
    bundle: true, format: 'cjs', write: false, tsconfig: path.join(ROOT, 'tsconfig.json'),
  }).outputFiles[0].text;
  const made = { exports: {} };
  new Function('module', 'exports', code)(made, made.exports);
  const { xs, zs } = made.exports.COURSE;
  return Array.from({ length: 24 }, (_, i) => {
    const at = Math.floor((i / 24) * (xs.length - 1));
    return { x: xs[at], z: zs[at], yaw: Math.atan2(xs[at + 1] - xs[at], zs[at + 1] - zs[at]) };
  });
};
const PLACES = { start: [0, 72], bridge: [0, 36], yard: [0, 9], hall: [-6, -12], library: [15, -12], garden: [8, 2], moat: [-38, 10], den: [-58, 6], pool: [-60, -10], stables: [22, 47], meadow: [-22, 52], maze: [54, -10], orchard: [2, -55], hill: [-8, -78], hedge: [-45, -16], east: [62, 28], west: [-66, 34] };
const STANDS = { den: [-59.2, 7.6, -0.7], courtyard: [5.4, 8, 0.64], maze: [68.8, -13.6, 2.42] };

module.exports = async (page, h) => {
  const { toWorld, teleport, until, W } = require('../common')(page, h);
  await W(() => window.__WONDER__.settings.setState({ quality: 'high' }));
  await toWorld('castle');
  // The stars are marked as found, so that no card comes up on the way.
  await W(() => window.__WONDER__.progress.setState((s) => ({ progress: { ...s.progress, castle: { ...s.progress.castle, stars: window.__WONDER__.world.stars.map((star) => star.id) } } })));
  await W(() => window.__WONDER__.game.setState({ celebrations: [] }));
  const parts = (process.env.PARTS || 'places,course,bubble').split(',');
  const all = { calls: 0, triangles: 0 };
  /** The most of a run of looks, and where it was. */
  const most = () => {
    const seen = { calls: 0, triangles: 0, at: '' };
    return {
      look: async (name) => {
        const { drawCalls, triangles } = await W(() => window.__WONDER__.stats());
        if (triangles > seen.triangles) seen.at = name;
        seen.calls = Math.max(seen.calls, drawCalls);
        seen.triangles = Math.max(seen.triangles, triangles);
      },
      tell: (what) => {
        h.log(`${what}: at most ${seen.calls} draw calls, ${seen.triangles} triangles (${seen.at})`);
        all.calls = Math.max(all.calls, seen.calls);
        all.triangles = Math.max(all.triangles, seen.triangles);
      },
    };
  };
  /** Turns the camera to look a way. It goes back to where a player last turned it, so it is turned as a drag would. */
  const turnTo = (yaw) => W((to) => {
    const { runtime, input } = window.__WONDER__;
    const left = Math.atan2(Math.sin(to - runtime.camera.yaw), Math.cos(to - runtime.camera.yaw));
    input.cameraDragX = -left / 0.006;
    runtime.camera.yaw = to;
  }, yaw);
  if (parts.includes('places')) for (const [name, [x, z]] of Object.entries(PLACES)) {
    const seen = most();
    for (const [way, yaw] of [['south', 0], ['east', Math.PI / 2], ['north', Math.PI], ['west', -Math.PI / 2]]) {
      await teleport(x, z, yaw);
      await turnTo(yaw);
      await h.wait(1100);
      await seen.look(`looking ${way}`);
    }
    seen.tell(name);
  }
  if (parts.includes('course')) {
    // Domino is put on the mown course every few metres of it, looking the way it goes, and rides on from there a moment.
    const seen = most();
    for (const { x, z, yaw } of alongTheCourse()) {
      await W((to) => window.__WONDER__.game.setState((s) => ({ drive: { ...s.drive, mode: 'driving', kart: { ...s.drive.kart, ...to, speed: 6 }, pony: undefined } })), { x, z, yaw });
      await h.wait(900);
      await seen.look(`at ${x.toFixed(0)}, ${z.toFixed(0)}`);
    }
    seen.tell('round the course');
    await W(() => window.__WONDER__.game.getState().hopKart());
    await h.wait(1600);
  }
  if (parts.includes('bubble')) for (const [from, [x, z, yaw]] of Object.entries(STANDS)) {
    const seen = most();
    await teleport(x, z, yaw);
    await h.wait(2000);
    await page.keyboard.press('KeyE');
    if (!(await until(() => window.__WONDER__.game.getState().bubble !== null, null, 6000))) { h.log(`the bubble at ${from} did not take him up`); continue; }
    for (let i = 0; i < 200; i++) {
      const along = await W(() => window.__WONDER__.game.getState().bubble?.along ?? null);
      if (along === null) break;
      await seen.look(`${along.toFixed(0)} m on the way`);
      await h.wait(350);
    }
    seen.tell(`the bubble from the ${from}`);
  }
  h.log(`the most of all: ${all.calls} draw calls, ${all.triangles} triangles`);
};
