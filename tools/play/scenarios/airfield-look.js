// Looks at the places of Skylark Airfield one after another, from the ground and from the air, and prints what each costs to draw.
//
//   PLACES=start,over node tools/play/play.js tools/play/scenarios/airfield-look.js 1280 720
//   QUALITY=low ...                      on other graphics than the best
//
// To look any way from anywhere, name the spots yourself. Four numbers are where Milo stands and what to look
// towards; six are where the camera is in the air (east, up, south) and what it looks at:
//
//   SPOTS='{"tower":[4,46,15,37],"high":[0,60,90,0,0,0]}' node tools/play/play.js tools/play/scenarios/airfield-look.js 1280 720
const PLACES = {
  start: [0, 66, 0, 26],
  back: [0, 62, 0, 90],
  apron: [0, 34, 0, 10],
  runway: [-52, -8, 0, -8],
  bay: [0, 28, 0, 10],
  garden: [8, -28, 4, -60],
  east: [20, 46, 60, 36],
  west: [-20, 46, -62, 48],
  pier: [-36, 68, -38, 100],
  wood: [58, 37, 76, 26],
  light: [60, 61, 82, 72],
  over: [0, 52, 84, 0, 0, 8],
  overwest: [-100, 48, 40, -10, 0, -10],
  overeast: [104, 48, 30, 10, 0, -14],
  overnorth: [0, 55, -128, 0, 0, -30],
  edge: [0, 45, 165, 0, 0, 0],
  down: [0, 40, 20, 0, 0, 4],
  low: [-70, 5, -4, 0, 2, -8],
};
module.exports = async (page, h) => {
  const { toWorld, teleport, W } = require('../common')(page, h);
  /** Turns the camera to look a way. It goes back to where a player last turned it, so it is turned as a drag would. */
  const turnTo = (yaw) => W((to) => {
    const { runtime, input } = window.__WONDER__;
    const left = Math.atan2(Math.sin(to - runtime.camera.yaw), Math.cos(to - runtime.camera.yaw));
    input.cameraDragX = -left / 0.006;
    runtime.camera.yaw = to;
  }, yaw);
  await W((quality) => window.__WONDER__.settings.setState({ quality }), process.env.QUALITY || 'high');
  await toWorld('airfield');
  const spots = process.env.SPOTS ? JSON.parse(process.env.SPOTS) : Object.fromEntries((process.env.PLACES || Object.keys(PLACES).join(',')).split(',').map((name) => [name, PLACES[name]]));
  for (const [name, spot] of Object.entries(spots)) {
    if (spot.length === 4) {
      const [x, z, toX, toZ] = spot;
      const yaw = Math.atan2(toX - x, toZ - z);
      await W(() => { window.__WONDER__.runtime.shot = null; });
      await teleport(x, z, yaw);
      await h.wait(300);
      await turnTo(yaw);
    } else {
      const [x, y, z, lookX, lookY, lookZ] = spot;
      await W((shot) => { window.__WONDER__.runtime.shot = shot; }, { x, y, z, lookX, lookY, lookZ });
    }
    await h.wait(1600);
    // Milo may have come down on a star: its card is put away before the picture.
    for (let i = 0; i < 4 && (await page.getByRole('button', { name: 'Keep playing' }).count()); i++) { await page.getByRole('button', { name: 'Keep playing' }).first().click({ force: true }); await h.wait(500); }
    await h.shot(`airfield-${name}`);
    const { drawCalls, triangles } = await W(() => window.__WONDER__.stats());
    h.log(name.padEnd(10), String(drawCalls).padStart(4), 'calls', String(triangles).padStart(8), 'triangles');
  }
  await W(() => { window.__WONDER__.runtime.shot = null; });
};
