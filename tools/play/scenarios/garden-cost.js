// Measures what a frame of Dewdrop Garden costs to draw, from many places on foot and in the air.
//
//   node tools/play/play.js tools/play/scenarios/garden-cost.js 1280 720
//
// Milo stands at every friend, landing place and corner of the garden and looks four ways, on the best
// graphics; then Shimmer carries him over it. The dearest views are listed, and pictures taken of them.
module.exports = async (page, h) => {
  const { toWorld, W, teleport } = require('../common')(page, h);
  await toWorld('garden');
  await W(() => window.__WONDER__.settings.setState({ quality: 'high' }));
  await h.wait(800);
  const places = await W(() => {
    const w = window.__WONDER__.world;
    return [{ id: 'start', ...w.spawn }, { id: 'balloon', x: w.balloon.x + 4, z: w.balloon.z + 4 }, { id: 'music', ...w.music }, ...w.npcs.map((n) => ({ id: n.id, x: n.x, z: n.z + 2.2 })), ...w.job.spots.map((s) => ({ id: s.id, x: s.x, z: s.z + 1.4 })), ...w.stars.filter((s) => s.y - w.groundHeight(s.x, s.z) < 2).map((s) => ({ id: s.id, x: s.x + 1.5, z: s.z }))].map(({ id, x, z }) => ({ id, x, z }));
  });
  const all = [];
  const look = async (id, name) => { const s = await W(() => window.__WONDER__.stats()); all.push({ id, name, calls: s.drawCalls, triangles: s.triangles }); };
  for (const p of places) for (const [i, yaw] of [0, Math.PI / 2, Math.PI, -Math.PI / 2].entries()) {
    await teleport(p.x, p.z, yaw); await W((to) => { window.__WONDER__.runtime.camera.yaw = to; }, yaw); await h.wait(420);
    await look(p.id, 'south east north west'.split(' ')[i]);
  }
  const air = [];
  const s0 = await W(() => { const q = window.__WONDER__.game.getState().shimmer; return { x: q.x, z: q.z }; });
  await teleport(s0.x + 2.2, s0.z + 1, 0); await h.wait(900);
  await W(() => window.__WONDER__.game.getState().hopShimmer()); await h.wait(1200);
  for (const [x, z] of [[0, 0], [0, 40], [40, 20], [-40, 20], [0, -30], [30, -40], [-30, -40]]) for (const y of [6, 14]) for (const yaw of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
    await W((to) => { const g = window.__WONDER__.game; g.setState({ shimmer: { ...g.getState().shimmer, ...to } }); }, { x, y, z, yaw }); await h.wait(500);
    await look(`air ${x},${y},${z}`, yaw.toFixed(1));
  }
  const top = (key) => [...all].sort((a, b) => b[key] - a[key]).slice(0, 5).map((v) => `${v.id} ${v.name}: ${v.calls} calls, ${v.triangles} triangles`);
  h.log('views', all.length, '\nmost calls\n ', top('calls').join('\n  '), '\nmost triangles\n ', top('triangles').join('\n  '));
};
