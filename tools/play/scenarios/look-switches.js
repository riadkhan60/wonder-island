// Turns every switch of the new look off and on again while Milo is out on an island, goes through the three levels of
// pictures, and listens for complaints: of the page, and of the graphics card about a shader. What an upgrade needs is to
// be given back when it is switched off, so what is held is counted before the first switch and after the last.
//
//   WORLDS=forest,canyon node tools/play/play.js tools/play/scenarios/look-switches.js 640 360 '?debug'
//
// All nineteen islands unless said. A line for each: what is drawn with everything on and with everything off on High, and
// how many geometries and textures are held. Ends with an error if anything complained or was kept.
const UPGRADES = ['displacement', 'scannedTextures', 'alphaFoliage', 'instancing', 'softShadows', 'subsurface', 'planarReflection', 'animatedNormals', 'volumetricFog', 'emissiveBloom'];

module.exports = async (page, h) => {
  const { W, toWorld } = require('../common')(page, h);
  const complaints = [];
  page.on('pageerror', (e) => complaints.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' || /WebGL|shader|program/i.test(m.text())) complaints.push(m.text()); });
  const all = await W(() => window.__WONDER__.worlds.map((world) => world.id ?? world));
  const look = async (quality, graphics) => {
    await W((next) => window.__WONDER__.settings.getState().update(next), { quality, graphics });
    await h.wait(+(process.env.WAIT || 900));
  };
  const held = () => W(() => window.__WONDER__.stats());
  await W(() => window.__WONDER__.settings.getState().update({ openWorlds: true, voice: false, musicOn: false, soundOn: false }));
  let kept = 0, visited = 0;
  for (const world of process.env.WORLDS ? process.env.WORLDS.split(',') : all) {
    const before = complaints.length;
    if (visited++) await W(() => window.__WONDER__.game.getState().quitToMenu());
    await look('high', { newLook: false, off: [] });
    await toWorld(world);
    // Every level once in the old look first: what they need and keep is not the new look's doing.
    for (const level of ['low', 'medium', 'high']) await look(level, { newLook: false, off: [] });
    await h.wait(1500);
    const first = await held();
    await look('high', { newLook: true, off: [] });
    await h.wait(1500);
    const full = await held();
    for (const name of UPGRADES) {
      await look('high', { newLook: true, off: [name] });
      await look('high', { newLook: true, off: UPGRADES.filter((other) => other !== name) });
    }
    for (const level of ['medium', 'low', 'high']) await look(level, { newLook: true, off: [] });
    await look('high', { newLook: false, off: [] });
    await h.wait(1500);
    const last = await held();
    const more = last.geometries - first.geometries, pictures = last.textures - first.textures;
    if (more > 0 || pictures > 0) kept++;
    h.log(`${world}: everything on ${full.drawCalls} calls, ${full.triangles} triangles; off ${last.drawCalls} calls, ${last.triangles} triangles; holds ${last.geometries} geometries (${more >= 0 ? '+' : ''}${more}) and ${last.textures} textures (${pictures >= 0 ? '+' : ''}${pictures})${complaints.length > before ? `; ${complaints.length - before} COMPLAINTS: ${complaints.slice(before, before + 3).join(' / ').slice(0, 600)}` : ''}`);
  }
  if (complaints.length) throw new Error(`${complaints.length} complaints`);
  if (kept) throw new Error(`something was kept on ${kept} islands`);
};
