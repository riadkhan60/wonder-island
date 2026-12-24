// Listens in at Skylark Airfield: which sounds the browser really starts, when and how, and what would be read aloud.
//
//   node tools/play/play.js tools/play/scenarios/airfield-hear.js 960 540
//   PARTS=plane,air,friends,race,low,still   only some of it
//
// Milo lands, flies Buttercup, loops, jumps out and lets her come home by herself, steps off a cloud,
// is lifted by the Big Fan, greets Amelia, spins a pinwheel and has a go at each of the six games. It
// ends with an error when something that should be heard is not, or when a sound comes so thick and
// fast that it rattles.
const places = require('./airfield-places.json');

module.exports = async (page, h) => {
  const { told, end } = await require('../listen')(page, h);
  const { toWorld, start, teleport, tap, until, W } = require('../common')(page, h);
  const parts = (process.env.PARTS || 'plane,air,friends,race,low,still').split(',');
  /** Closes the card of a star or a sticker, which would stop him in his tracks. */
  const cards = async () => { for (let i = 0; i < 5 && (await page.getByRole('button', { name: 'Keep playing' }).count()); i++) { await page.getByRole('button', { name: 'Keep playing' }).first().click({ force: true }); await h.wait(500); } };
  await page.mouse.click(20, 300);
  await toWorld('airfield');
  await h.wait(2500);
  await told('landing', ['music-airfield']);

  if (parts.includes('plane')) {
    await teleport(places.home.x + 2.4, places.home.z + 1, -1.6);
    await h.wait(1200);
    await tap('e', 120);
    await h.wait(1500);
    // To the west end of the runway, and off with real keys.
    await W(() => window.__WONDER__.game.setState((s) => ({ drive: { ...s.drive, kart: { ...s.drive.kart, x: -50, z: -8, yaw: Math.PI / 2, speed: 0 } } })));
    await h.hold('ArrowUp', 5500);
    await tap('Space', 160);
    await h.wait(2600);
    await told('Buttercup', ['propUp', 'engine-plane', 'takeoff', 'looping']);
    await tap('e', 120);
    await h.wait(1200);
    await told('out in the air', ['jump', 'chute']);
    // She turns round and comes home without him.
    await until(() => window.__WONDER__.game.getState().drive?.alone === undefined, null, 40000);
    await h.wait(500);
    await told('she comes home', ['touchdown']);
  }

  if (parts.includes('air')) {
    const [x, y, z] = places.clouds[2];
    await W((to) => { window.__WONDER__.runtime.teleport = { ...to, yaw: -2.4, push: { vx: 0, vy: 0, vz: 0 } }; }, { x, y: y + 1, z });
    await h.wait(1500);
    await cards();
    await told('on a cloud', []);
    await h.hold('ArrowLeft', 1800);
    await h.wait(1500);
    await told('off the cloud', ['chute']);
    await teleport(places.fan.x, places.fan.z, 0);
    await h.wait(2500);
    await told('the Big Fan', ['gust', 'chute']);
  }

  if (parts.includes('friends')) {
    const [x, z] = places.pinwheels[0];
    await teleport(x, z + 1.6, Math.PI);
    await h.wait(1200);
    await tap('e', 120);
    await h.wait(2500);
    await cards();
    await told('a pinwheel', ['pinwheel']);
    const [ax, az] = places.friends.amelia;
    await teleport(ax, az + 2, Math.PI);
    await h.wait(1200);
    await tap('e', 120);
    await h.wait(1200);
    await W(() => { const { game } = window.__WONDER__; for (let i = 0; i < 12 && game.getState().dialog; i++) game.getState().advanceDialog(); });
    await h.wait(500);
    await told('Amelia', ['ahonk']);
    // Her talk ends in her race: not now.
    await W(() => { const { game } = window.__WONDER__; if (game.getState().activity) game.getState().leaveActivity(); });
    await h.wait(1500);
  }

  /** Starts a game, waits until its question has been put, does what `play` says, and lets it go on a while. */
  const game = async (id, should, play, after = 1500) => {
    await start(id);
    await h.wait(1200);
    await W(play, places);
    await h.wait(after);
    await told(id, should);
    await W(() => window.__WONDER__.game.getState().leaveActivity());
    await h.wait(300);
  };
  // Left alone, she finds her own way through the rings.
  if (parts.includes('race')) await game('zooming', ['boop', 'engine-plane', 'callout', 'skyring'], () => {}, 12000);
  if (parts.includes('low')) {
    /** Puts her a few metres before something, on her way to it. */
    const near = (id, find, press, should, after) => game(id, should, new Function('places', `
      const { game } = window.__WONDER__;
      const s = game.getState().activity.game.state;
      const [x, z] = (${find})(s, places);
      const at = { x: x - 3, z, yaw: Math.PI / 2 };
      game.setState((g) => ({ activity: { ...g.activity, game: { ...g.activity.game, state: { ...g.activity.game.state, plane: { ...g.activity.game.state.plane, ...at } } } } }));
      ${press ? "setTimeout(() => { for (const type of ['keydown', 'keyup']) setTimeout(() => window.dispatchEvent(new KeyboardEvent(type, { code: 'Space', key: ' ' })), type === 'keyup' ? 160 : 0); }, 250);" : ''}
    `), after);
    await near('drawing', '(s) => { const p = s.puffs.find((one) => one.step === s.next); return [p.x, p.z]; }', false, ['callout', 'skypuff'], 3500);
    await near('posting', '(s, places) => places.lawns[s.wanted[0]]', true, ['callout', 'chute', 'pomp', 'correct'], 5000);
    await near('spotting', '(s, places) => places.things[s.photos[s.right].thing]', true, ['callout', 'camera', 'correct'], 3000);
  }
  if (parts.includes('still')) {
    await game('landing', ['callout', 'radio', 'correct', 'touchdown'], () => { const { game } = window.__WONDER__; const { planes } = game.getState().activity.game.state; game.getState().tapActivity(planes.reduce((low, plane, i) => (plane.n < planes[low].n ? i : low), 0)); }, 4000);
    await game('balancing', ['callout', 'pick', 'stack'], () => window.__WONDER__.game.getState().tapActivity(1), 3000);
  }
  end();
};
