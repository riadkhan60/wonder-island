// Builder's Town between games: the crane holding a block over its marked yard, the pipes lying in the square,
// Milo walking over the pipes, and the digger kept off them.
//
//   TAG=d ONLY=walk,digger node tools/play/play.js tools/play/scenarios/town-between-games.js 1280 720
//   TAG is the suffix of the pictures' names (town-rest-<what>-<TAG>); ONLY takes just these parts.
module.exports = async (page, h) => {
  const { W, until, toWorld } = require('../common')(page, h);
  const tag = process.env.TAG || 'd';
  const only = process.env.ONLY ? process.env.ONLY.split(',') : null;
  const wanted = (name) => !only || only.includes(name);
  const shot = (name) => h.shot(`town-rest-${name}-${tag}`);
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
  const look = async (x, z, lx, lz, wait = 2300, pitch = null) => {
    const yaw = Math.atan2(lx - x, lz - z);
    await W(([x, z, yaw, pitch]) => {
      const w = window.__WONDER__;
      w.teleport({ x, z, yaw });
      let d = yaw - w.runtime.camera.yaw;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      w.input.cameraDragX = -d / 0.006;
      if (pitch !== null) w.runtime.camera.pitch = pitch;
    }, [x, z, yaw, pitch]);
    await h.wait(900);
    await closeCards();
    await h.wait(wait - 900);
  };
  const where = async () => { const p = (await h.snap()).player; return `${p.x.toFixed(2)}, ${p.y.toFixed(2)}, ${p.z.toFixed(2)}`; };
  await closeCards();
  const PLACES = [
    ['crane-far', [17, 10], [40, -8]],
    ['crane-yard', [22, 2.5], [28, -6]],
    ['crane-block', [20.5, -2], [24, -5]],
    ['crane-south', [27, 6], [27, -5]],
    ['square', [0, 8], [0, -13]],
    ['pipes-south', [0, 0.5], [0, -6]],
    ['pipes-east', [6, -1.5], [0, -6]],
    ['pipes-tap', [-5, -4], [-2.6, -6]],
  ];
  for (const [name, [x, z], [lx, lz]] of PLACES) {
    if (!wanted(name)) continue;
    await look(x, z, lx, lz);
    h.log(`${name}: Milo at ${await where()}`);
    await shot(name);
  }
  if (wanted('walk')) {
    // Across both rows of the yard, west to east, then north to south through its middle: how high Milo's feet go on the way.
    for (const [name, from, to] of [['north-row', [-3.4, -6.8], [3.4, -6.8]], ['south-row', [-3.4, -5.2], [3.4, -5.2]], ['down-middle', [0, -8.4], [0, -3.4]], ['slant', [-3.2, -8], [3.2, -4]]]) {
      await look(from[0], from[1], to[0], to[1], 1500);
      const heights = [];
      const walking = W(([x, z]) => window.__WONDER__.walkTo(x, z, { run: false, within: 0.3, timeout: 14 }), to);
      let done = false;
      walking.then(() => { done = true; });
      let taken = false;
      while (!done) {
        await h.wait(120);
        const p = (await h.snap()).player;
        heights.push(p.y);
        if (!taken && Math.hypot(p.x - to[0], p.z - to[1]) < Math.hypot(from[0] - to[0], from[1] - to[1]) / 2) { taken = true; await shot(`walk-${name}`); }
      }
      const arrived = await walking;
      h.log(`walk ${name}: arrived ${arrived} at ${await where()}; feet from ${Math.min(...heights).toFixed(2)} to ${Math.max(...heights).toFixed(2)}`);
    }
    // And into the tap: he is stopped by it, and walks round.
    await look(-4.4, -6.8, -2.57, -6.8, 1500);
    const p0 = (await h.snap()).player;
    await W(() => { window.__WONDER__.input.stick.y = 1; });
    await h.wait(1600);
    await W(() => { window.__WONDER__.input.stick.y = 0; });
    h.log(`into the tap from ${p0.x.toFixed(2)}, ${p0.z.toFixed(2)}: now at ${await where()}`);
    await shot('walk-tap');
  }
  if (wanted('digger')) {
    await until(() => !!window.__WONDER__.game.getState().drive, null, 20000);
    const k = await W(() => { const d = window.__WONDER__.game.getState().drive; return { x: d.kart.x, z: d.kart.z, yaw: d.kart.yaw }; });
    await look(k.x + Math.cos(k.yaw) * 2.2, k.z - Math.sin(k.yaw) * 2.2, k.x, k.z);
    await until(() => window.__WONDER__.game.getState().nearKart, null, 15000);
    await page.keyboard.press('KeyE');
    const seated = await until(() => window.__WONDER__.game.getState().drive?.mode === 'driving', null, 10000);
    h.log('seated:', seated);
    // Set the digger down on the main street facing the square, and drive straight at the pipes.
    await W(() => { const d = window.__WONDER__.game.getState().drive; d.kart.x = 0; d.kart.z = 12; d.kart.yaw = Math.PI; d.kart.speed = 0; });
    await h.wait(600);
    await page.keyboard.down('ArrowUp');
    let last = null;
    for (let i = 0; i < 40; i++) {
      await h.wait(250);
      const d = await W(() => { const d = window.__WONDER__.game.getState().drive; return d && { x: d.kart.x, z: d.kart.z, speed: d.kart.speed }; });
      if (last && Math.hypot(d.x - last.x, d.z - last.z) < 0.01) break;
      last = d;
    }
    const d = await W(() => { const d = window.__WONDER__.game.getState().drive; return { x: d.kart.x, z: d.kart.z, speed: d.kart.speed }; });
    await page.keyboard.up('ArrowUp');
    h.log(`digger driven at the pipes: stopped at ${d.x.toFixed(2)}, ${d.z.toFixed(2)}, ${Math.hypot(d.x, d.z + 6).toFixed(2)} m from the yard's middle`);
    await h.wait(900);
    await shot('digger-stopped');
    await page.keyboard.press('KeyE');
    await h.wait(1500);
  }
};
