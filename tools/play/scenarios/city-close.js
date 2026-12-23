// Puts the camera anywhere in Cogwheel City and takes a picture: for looking closely at one thing.
//
//   CLOSE='{"kora":[-5,2,60,-6.8,1.3,56.5]}' node tools/play/play.js tools/play/scenarios/city-close.js 960 640
//
// Each picture has the camera's place and the point it looks at, heights measured from the ground of the city
// (1.6). JOBS=1 looks at the city with all its robots wound up. Milo is stood behind the camera, out of the picture; two numbers more say where instead.
module.exports = async (page, h) => {
  const { toWorld, teleport, W } = require('../common')(page, h);
  await W((quality) => window.__WONDER__.settings.setState({ quality }), process.env.QUALITY || 'high');
  await toWorld('city');
  if (process.env.JOBS) await W(() => { const { progress } = window.__WONDER__; const s = progress.getState(); progress.setState({ progress: { ...s.progress, city: { ...s.progress.city, jobs: ['avenue', 'spring', 'west', 'tower', 'cogs', 'east'].map((id) => `city-robot-${id}`) } } }); });
  // A game sets the camera's shot itself every frame, so the one asked for here is held in place of it.
  await W(() => {
    window.__close = null;
    Object.defineProperty(window.__WONDER__.runtime, 'shot', { get: () => window.__close, set: () => {}, configurable: true });
    // Nothing melts away to keep Milo in view: the picture is not of him.
    Object.defineProperty(window.__WONDER__.runtime, 'shotKeepsMilo', { get: () => false, set: () => {}, configurable: true });
  });
  for (const [name, [x, y, z, lookX, lookY, lookZ, miloX, miloZ]] of Object.entries(JSON.parse(process.env.CLOSE))) {
    const away = Math.hypot(x - lookX, z - lookZ) || 1;
    await W((shot) => { window.__close = shot; }, { x, y: y + 1.6, z, lookX, lookY: lookY + 1.6, lookZ });
    await teleport(miloX ?? x + ((x - lookX) / away) * 3, miloZ ?? z + ((z - lookZ) / away) * 3, Math.atan2(lookX - x, lookZ - z));
    await h.wait(Number(process.env.WAIT || 1500));
    await h.shot(`close-${name}`);
    h.log(name, JSON.stringify(await W(() => window.__WONDER__.stats())));
  }
};
