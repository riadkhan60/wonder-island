// Measures what Cogwheel City costs to draw: stands Milo at places all over it, looks eight ways from each, and says where
// the most is drawn. The brief allows 400,000 triangles and about 150 draw calls at 1280×720 on high graphics.
//
//   node tools/play/play.js tools/play/scenarios/city-cost.js 320 180
//
// What is drawn depends on the shape of the picture and not on its size, and a small one is drawn many times as fast: 320×180
// says what 1280×720 costs. (city-look.js at 1280×720 is there to hold it against.)
//
// STEP is how far the places are apart (14 metres), AROUND='x,z,reach' looks at one part only, WHAT=1 lists the
// heaviest things in the dearest view, QUALITY sets the graphics.
module.exports = async (page, h) => {
  const { toWorld, W } = require('../common')(page, h);
  await W((quality) => window.__WONDER__.settings.setState({ quality }), process.env.QUALITY || 'high');
  await toWorld('city');
  const step = Number(process.env.STEP || 14);
  const [aboutX, aboutZ, reach] = (process.env.AROUND || '0,0,78').split(',').map(Number);
  const places = [];
  for (let x = aboutX - reach; x <= aboutX + reach; x += step) for (let z = aboutZ - reach; z <= aboutZ + reach; z += step) if (Math.hypot(x - aboutX, z - aboutZ) <= reach) places.push([x, z]);
  const views = [];
  for (const [x, z] of places) {
    const seen = await W(async ([px, pz]) => {
      const { runtime, input, teleport, world, stats } = window.__WONDER__;
      if (world.supportHeight(px, pz) < 0.4) return null;
      const frames = (n) => new Promise((done) => { const next = () => (n-- > 0 ? requestAnimationFrame(next) : done()); next(); });
      teleport({ x: px, z: pz, yaw: 0 });
      await frames(3);
      const out = [];
      for (let k = 0; k < 8; k++) {
        const yaw = (k * Math.PI) / 4;
        input.cameraDragX = -Math.atan2(Math.sin(yaw - runtime.camera.yaw), Math.cos(yaw - runtime.camera.yaw)) / 0.006;
        runtime.camera.yaw = yaw;
        await frames(3);
        const { drawCalls, triangles } = stats();
        out.push({ x: Math.round(runtime.player.x), z: Math.round(runtime.player.z), way: k * 45, drawCalls, triangles });
      }
      return out;
    }, [x, z]);
    if (seen) views.push(...seen);
  }
  h.log(views.length, 'views from', views.length / 8, 'places');
  const top = (by) => views.slice().sort((a, b) => b[by] - a[by]).slice(0, 8);
  for (const v of top('triangles')) h.log('triangles', JSON.stringify(v));
  for (const v of top('drawCalls').slice(0, 4)) h.log('draw calls', JSON.stringify(v));
  h.log('over 400,000:', views.filter((v) => v.triangles > 400000).length, 'over 380,000:', views.filter((v) => v.triangles > 380000).length, 'half of them under', views.map((v) => v.triangles).sort((a, b) => a - b)[views.length >> 1]);
  if (process.env.WHAT) {
    const { x, z, way } = top('triangles')[0];
    await W(async ([px, pz, yaw]) => {
      const { runtime, input, teleport } = window.__WONDER__;
      teleport({ x: px, z: pz, yaw: 0 });
      await new Promise((done) => setTimeout(done, 600));
      input.cameraDragX = -Math.atan2(Math.sin(yaw - runtime.camera.yaw), Math.cos(yaw - runtime.camera.yaw)) / 0.006;
      runtime.camera.yaw = yaw;
    }, [x, z, (way * Math.PI) / 180]);
    await h.wait(1500); await h.shot('city-cost');
    for (const thing of (await W(() => window.__WONDER__.breakdown())).slice(0, 24)) h.log(' ', JSON.stringify(thing));
  }
};
