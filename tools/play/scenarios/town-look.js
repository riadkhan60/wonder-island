// Builder's Town, looked at place by place: Milo stands at each viewpoint and the camera is turned (as a drag
// turns it) to look at the place; then the digger parked, with Milo in its seat, driving and set down.
//
//   TAG=d ONLY=quarry,crane node tools/play/play.js tools/play/scenarios/town-look.js 1280 720
//   TAG is the suffix of the pictures' names (town-<place>-<TAG>); ONLY takes just these places.
module.exports = async (page, h) => {
  const { W, until, toWorld } = require('../common')(page, h);
  const tag = process.env.TAG || 'd';
  const only = process.env.ONLY ? process.env.ONLY.split(',') : null;
  const wanted = (name) => !only || only.includes(name);
  const shot = (name) => h.shot(`town-${name}-${tag}`);
  await W(() => window.__WONDER__.settings.getState().update({ quality: 'medium', openWorlds: true, voice: false, musicOn: false, soundOn: false }));
  await toWorld('town');
  const closeCards = async () => {
    for (let i = 0; i < 6; i++) {
      await h.wait(350);
      if (!(await page.locator('dialog[open].sheet--party').count())) return;
      await h.wait(700);
      await page.locator('dialog[open].sheet--party').getByRole('button', { name: /keep playing/i }).first().click({ force: true });
    }
  };
  // Stand at (x, z) facing (lx, lz), with the camera behind Milo looking the same way.
  const look = async (x, z, lx, lz, wait = 2300) => {
    const yaw = Math.atan2(lx - x, lz - z);
    await W(([x, z, yaw]) => {
      const w = window.__WONDER__;
      w.teleport({ x, z, yaw });
      let d = yaw - w.runtime.camera.yaw;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      w.input.cameraDragX = -d / 0.006;
    }, [x, z, yaw]);
    await h.wait(900);
    await closeCards();
    await h.wait(wait - 900);
    return yaw;
  };
  const stats = () => W(() => { const s = window.__WONDER__.stats(); return `${s.drawCalls} calls, ${s.triangles} triangles`; });
  await closeCards();
  if (wanted('arrive')) {
    await h.wait(1500);
    await shot('arrive');
    h.log('arrive:', JSON.stringify((await h.snap()).player), await stats());
  }
  // name, where Milo stands, what he looks at
  const PLACES = [
    ['street', [0, 44], [0, 20]],
    ['row-west', [-4, 23.5], [-21, 15]],
    ['row-east', [4, 23.5], [26, 15]],
    ['house-south', [40, 29.5], [40, 37]],
    ['square', [0, 8], [0, -13]],
    ['fountain', [6.5, -7], [0, -13]],
    ['pipes', [6, -1.5], [0, -6]],
    ['quarry', [-24, 12], [-40, -5]],
    ['pile', [-35, -1], [-42, -7]],
    ['truck', [-29, 8.5], [-29, 2]],
    ['hill', [-34, -14], [-46, -30]],
    ['crane', [17, 10], [40, -8]],
    ['pads', [22, 2.5], [30, -6]],
    ['mast', [38, -3], [44, -10]],
    ['road', [56, 33], [56, 0]],
    ['ditch', [56, 20], [56, 13]],
    ['bricks', [51, 21], [47, 16]],
    ['scale', [27, 57], [27, 47]],
    ['scale-side', [19, 50], [27, 47]],
    ['ramp', [-36, 53], [-44, 44]],
    ['ramp-near', [-47, 50], [-46, 44]],
    ['shed', [-13, 49], [-18, 54]],
    ['hut', [-3, 59], [-8.2, 63]],
    ['balloon', [5, 60], [9, 54]],
    ['cushion', [17, 63], [17, 58]],
    ['lodge', [-16, -21], [-25, -28]],
    ['nest', [-17.5, -21], [-21, -24]],
    ['pond', [-1, -29], [-10, -36]],
    ['footbridge', [12, -31], [12, -41]],
    ['roadbridge', [34, -34], [34, -47]],
    ['music', [22, -51], [22, -59]],
  ];
  for (const [name, [x, z], [lx, lz]] of PLACES) {
    if (!wanted(name)) continue;
    await look(x, z, lx, lz);
    const p = (await h.snap()).player;
    const off = Math.hypot(p.x - x, p.z - z);
    h.log(`${name}: Milo at ${p.x.toFixed(1)}, ${p.y.toFixed(2)}, ${p.z.toFixed(1)}${off > 0.3 ? ` (asked ${x}, ${z})` : ''}; ${await stats()}`);
    await shot(name);
  }
  if (wanted('digger')) {
    const waiting = await until(() => !!window.__WONDER__.game.getState().drive, null, 20000);
    const k = await W(() => { const d = window.__WONDER__.game.getState().drive; return d && { mode: d.mode, x: d.kart.x, y: d.kart.y, z: d.kart.z, yaw: d.kart.yaw }; });
    h.log('digger waiting:', waiting, JSON.stringify(k));
    const ahead = [Math.sin(k.yaw), Math.cos(k.yaw)];
    const side = [Math.cos(k.yaw), -Math.sin(k.yaw)];
    // From ahead and to one side, to see its arm and bucket at rest; then square on from its side.
    await look(k.x + ahead[0] * 4.5 + side[0] * 3, k.z + ahead[1] * 4.5 + side[1] * 3, k.x, k.z);
    await shot('digger-front');
    await look(k.x + side[0] * 4.6, k.z + side[1] * 4.6, k.x, k.z);
    await shot('digger-side');
    await look(k.x + side[0] * 2.2, k.z + side[1] * 2.2, k.x, k.z);
    const near = await until(() => window.__WONDER__.game.getState().nearKart, null, 15000);
    h.log('near the digger:', near);
    await shot('digger-near');
    await page.keyboard.press('KeyE');
    const seated = await until(() => window.__WONDER__.game.getState().drive?.mode === 'driving', null, 10000);
    await h.wait(2600);
    h.log('seated:', seated);
    await shot('digger-seated');
    await page.keyboard.down('ArrowUp');
    await h.wait(1100);
    await shot('digger-driving');
    await page.keyboard.down('ArrowLeft');
    await h.wait(1100);
    await shot('digger-turning');
    await page.keyboard.up('ArrowLeft');
    await page.keyboard.up('ArrowUp');
    await h.wait(2200);
    h.log('pulled up:', JSON.stringify(await W(() => { const d = window.__WONDER__.game.getState().drive; return d && { mode: d.mode, x: +d.kart.x.toFixed(1), z: +d.kart.z.toFixed(1), speed: +d.kart.speed.toFixed(2) }; })), 'near the balloon:', await W(() => window.__WONDER__.game.getState().nearBalloon));
    await page.keyboard.press('KeyE');
    const out = await until(() => window.__WONDER__.game.getState().drive?.mode !== 'driving', null, 10000);
    await h.wait(2600);
    h.log('hopped out:', out, JSON.stringify((await h.snap()).player));
    await shot('digger-out');
  }
  h.log('errors on the page:', JSON.stringify(await W(() => (window.__errors || []).slice(0, 5))));
};
