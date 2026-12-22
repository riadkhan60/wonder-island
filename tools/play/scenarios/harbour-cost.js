// What Puffin Harbour costs to draw at its busiest (high graphics): from the places with most in view, looking eight ways.
module.exports = async (page, h) => {
  const { W, toWorld } = require('../common')(page, h);
  await W(() => window.__WONDER__.settings.setState({ quality: 'high' }));
  await toWorld('harbour');
  let worst = { calls: 0, triangles: 0 };
  for (const [name, x, z] of [['arrival', 0, 61], ['quay', 0, 30], ['market', -22, 34], ['boatyard', 50, -13], ['drawbridge', 0, -64], ['chart room', -52, 4], ['rock', -26.5, -25], ['jetty', 0, 14]]) {
    let calls = 0, triangles = 0;
    const seen = [];
    for (let i = 0; i < 8; i++) {
      await W((to) => { window.__WONDER__.teleport(to); window.__WONDER__.runtime.camera.yaw = to.yaw; }, { x, z, yaw: (i * Math.PI) / 4 });
      await h.wait(1300);
      const s = await W(() => window.__WONDER__.stats());
      seen.push(s.triangles);
      calls = Math.max(calls, s.calls ?? s.drawCalls); triangles = Math.max(triangles, s.triangles);
    }
    const at = await W(() => { const p = window.__WONDER__.runtime.player; return [p.x.toFixed(1), p.z.toFixed(1)]; });
    h.log(name, 'at', at.join(','), calls, triangles, JSON.stringify(seen));
    worst = { calls: Math.max(worst.calls, calls), triangles: Math.max(worst.triangles, triangles) };
  }
  h.log('worst', JSON.stringify(worst));
};
