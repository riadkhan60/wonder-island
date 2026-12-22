// Measures what a frame of Dewdrop Garden costs to draw, from many places on foot and in the air.
//
//   node tools/play/play.js tools/play/scenarios/garden-cost.js 1280 720
//   PART=1/2 node tools/play/play.js tools/play/scenarios/garden-cost.js 640 360
//
// Milo stands at every friend, landing place and corner of the garden and looks four ways, on the best
// graphics; then Shimmer carries him over it. The dearest views are listed. What is drawn depends on the
// shape of the screen and not on its size, so a small one gives the same numbers sooner. PART does a share
// of the places, so that two or three of these can run side by side.
module.exports = async (page, h) => {
  const { toWorld, W, teleport } = require('../common')(page, h);
  await toWorld('garden');
  await W(() => window.__WONDER__.settings.setState({ quality: 'high' }));
  await h.wait(800);
  const [part, parts] = (process.env.PART || '1/1').split('/').map(Number);
  const mine = (list) => list.filter((_, i) => i % parts === part - 1);
  const places = await W(() => {
    const w = window.__WONDER__.world;
    return [{ id: 'start', ...w.spawn }, { id: 'balloon', x: w.balloon.x + 4, z: w.balloon.z + 4 }, { id: 'music', ...w.music }, ...w.npcs.map((n) => ({ id: n.id, x: n.x, z: n.z + 2.2 })), ...w.job.spots.map((s) => ({ id: s.id, x: s.x, z: s.z + 1.4 })), ...w.stars.filter((s) => s.y - w.groundHeight(s.x, s.z) < 2).map((s) => ({ id: s.id, x: s.x + 1.5, z: s.z }))].map(({ id, x, z }) => ({ id, x, z }));
  });
  /** Waits until this many more pictures of the world have been drawn. */
  const frames = (count) => W((n) => new Promise((done) => { let left = n; const next = () => (left-- > 0 ? requestAnimationFrame(next) : done()); next(); }), count);
  /** Turns the camera at once. It goes back to where a player last turned it, so it is turned as a drag would. */
  const turn = (yaw) => W((to) => {
    const { runtime, input } = window.__WONDER__;
    const left = Math.atan2(Math.sin(to - runtime.camera.yaw), Math.cos(to - runtime.camera.yaw));
    input.cameraDragX = -left / 0.006;
    runtime.camera.yaw = to;
  }, yaw);
  const all = [];
  let astray = 0;
  const look = async (id, name) => { const s = await W(() => window.__WONDER__.stats()); all.push({ id, name, calls: s.drawCalls, triangles: s.triangles }); };
  const WAYS = { south: 0, east: Math.PI / 2, north: Math.PI, west: -Math.PI / 2 };
  for (const p of mine(places)) {
    await teleport(p.x, p.z, 0);
    await frames(10);
    for (const [name, yaw] of Object.entries(WAYS)) {
      await turn(yaw);
      await frames(4);
      const off = await W((to) => { const d = window.__WONDER__.runtime.camera.yaw - to; return Math.abs(Math.atan2(Math.sin(d), Math.cos(d))); }, yaw);
      if (off > 0.05) astray++;
      await look(p.id, name);
    }
  }
  const s0 = await W(() => { const q = window.__WONDER__.game.getState().shimmer; return { x: q.x, z: q.z }; });
  await teleport(s0.x + 2.2, s0.z + 1, 0);
  await h.wait(900);
  await W(() => window.__WONDER__.game.getState().hopShimmer());
  await h.wait(1200);
  for (const [x, z] of mine([[0, 0], [0, 40], [40, 20], [-40, 20], [0, -30], [30, -40], [-30, -40]])) for (const y of [6, 14]) for (const [name, yaw] of Object.entries(WAYS)) {
    await W((to) => { const g = window.__WONDER__.game; g.setState({ shimmer: { ...g.getState().shimmer, ...to } }); }, { x, y, z, yaw });
    await frames(10);
    await look(`air ${x},${y},${z}`, name);
  }
  const top = (key) => [...all].sort((a, b) => b[key] - a[key]).slice(0, 6).map((v) => `${v.id} ${v.name}: ${v.calls} calls, ${v.triangles} triangles`);
  h.log('views', all.length, 'not turned', astray, '\nmost calls\n ', top('calls').join('\n  '), '\nmost triangles\n ', top('triangles').join('\n  '));
};
