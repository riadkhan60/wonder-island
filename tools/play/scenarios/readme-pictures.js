// Takes the pictures of the README (docs/screenshots), all of them or some, by name.
//
//   bash tools/play/readme-pictures.sh                    everything, one group after another (see that file)
//   ONLY=forest,colors OUT=/tmp/pictures DSF=2 node tools/play/play.js tools/play/scenarios/readme-pictures.js 1280 720 '?debug'
//
// The size of the window says which pictures can be taken: 1280 720 those of a computer, 390 844 (with TOUCH=1) those of a
// phone held upright, 844 390 (with TOUCH=1) those of a phone held sideways; and DSF=2 always, for people will look at them.
// Settings, as environment variables:
//   GROUP=forest,snow  the pictures of one or more groups; `node tools/play/scenarios/readme-pictures.js` by itself prints them all
//   ONLY=a,b           just these pictures
//   OUT=folder         where they go (docs/screenshots unless given)
//   QUALITY=80         of the JPEGs: at 86 all of them together are a quarter larger than the folder was before the grass had blades
//
// How it works: PICTURES below says of each picture on which island it is and what to do for it. A game is not played in
// front of the camera, which would take minutes where pictures are drawn without a graphics card: its own rules are moved on
// in the page, with the hands of the pretend children of the tests (src/test), and only the moment of the picture is drawn
// large and beautiful. What is dealt by chance is dealt from a number that is written down here, so that a picture
// comes out much the same every time. It ends with an error when a picture could not be taken; then look at those named.
const fs = require('fs');
const path = require('path');

const ISLANDS = ['forest', 'snow', 'beach', 'meadow', 'valley', 'savanna', 'jungle', 'moon', 'reef', 'peaks', 'canyon', 'town', 'railway', 'harbour', 'garden', 'city', 'castle', 'funfair', 'airfield'];
const PICTURES = [];
/** A picture: its name, the group it is taken in, the island it is on, and what is to be done for it. */
const add = (group, name, world, take, more = {}) => PICTURES.push({ group, name, world, take, on: 'desktop', ...more });
const HALF = Math.PI;
const jpeg = +(process.env.QUALITY || 80);

// ---------------------------------------------------------------------------------------------- What many islands have
/** Milo where he lands. */
const arrives = () => async (t) => { await t.atHome(); await t.later(1); };
/** The one whose little ones are lost, asking Milo to find them; or the line with this in it. */
const asks = (line = 'you find') => async (t) => {
  const host = (await t.here()).host;
  await t.before(host);
  await t.talk(host, line);
};
/** The title with the island behind it, from so far round it (in degrees). */
const title = (turn) => async (t) => t.title(turn);
/** A play mat: so many pieces in their places, and the next one in Milo's paw. */
const mat = (game, { right = 1, held = true, round = 1, seed = 7 } = {}) => async (t) => {
  await t.deal(game, round, seed);
  await t.later(2.2);
  for (let i = 0; i < right; i++) { await t.W((n) => { const { game } = window.__WONDER__; const { items, targets } = game.getState().minigame.sort.round; game.getState().placeItem(items[n].id, targets.find((one) => one.kind === items[n].kind).id); }, i); await t.later(1.1); }
  if (held) await t.W((n) => { const { game } = window.__WONDER__; game.getState().selectItem(game.getState().minigame.sort.round.items[n].id); }, right);
  await t.later(0.8);
};
/** The music box as it plays its first note, which one is said here: Milo before it, a little to one side, and what sings for it behind. */
const plays = ({ side = 0.7, back = 1.9, note = 3 } = {}) => async (t) => {
  const { music } = await t.here();
  await t.atBox(music, side, back);
  await t.playBox(note);
  await t.now(t.name, 0);
  return 'taken';
};
/** One of an island's jobs, with Milo beside it: which, from which side he comes (in degrees from the south), and how he stands. */
const job = ({ spot = 0, from = 0, back = 0.6, aside = 1.5, turn = 34, near = 0, does = false } = {}) => async (t) => {
  await t.atJob(spot, { from, back, aside: from === 'start' ? 0 : aside, turn: from === 'start' ? 0 : turn, near });
  await t.hop();
  if (does) { await t.staying(); await t.W(() => window.__WONDER__.game.getState().interact()); await t.later(1.7); }
};
/** One of the action games, at the moment that readme-hands.ts tells for this picture. */
const action = (name) => (t) => t.play(name);
/** Beside what an island has to ride: so far ahead of it and so far to its left, and how he is turned from the way it looks (in degrees). */
const byVehicle = ({ ahead = 0, aside = 2.2, turn = -90 } = {}) => async (t) => {
  const v = await t.vehicle();
  const fx = Math.sin(v.yaw), fz = Math.cos(v.yaw);
  await t.put(v.x + fx * ahead + fz * aside, v.z + fz * ahead - fx * aside, v.yaw + (turn * Math.PI) / 180);
  if (!(await t.until(() => { const g = window.__WONDER__.game.getState(); return g.nearKart || g.nearShimmer; }, null, 40000))) throw new Error('it is not near');
  await t.hop();
};

// ---------------------------------------------------------------------------------------------- The first ten islands
add('forest', 'title', 'forest', title(32), { first: true });
add('forest', 'forest', 'forest', arrives());
add('forest', 'friend', 'forest', async (t) => { await t.before('dottie'); await t.W(() => window.__WONDER__.progress.getState().apply((p) => ({ ...p, forest: { ...p.forest, mission: 'active' } }))); await t.talk('dottie', 1); });
add('forest', 'colors', 'forest', mat('colors', { right: 2 }));
add('forest', 'shapes', 'forest', mat('shapes'));
add('snow', 'snow', 'snow', arrives());
add('snow', 'snow-friend', 'snow', asks());
add('snow', 'counting', 'snow', mat('counting'));
add('snow', 'sizes', 'snow', mat('sizes'));
add('snow', 'snow-lake', 'snow', async (t) => { const s = (await t.here()).stars.find((one) => one.id === 'snow-star-lake'); await t.put(s.x + 3.5, s.z + 5, HALF); });
add('snow', 'snow-title', 'snow', title(32));

add('beach', 'beach', 'beach', arrives());
add('beach', 'beach-friend', 'beach', asks());
add('beach', 'patterns', 'beach', mat('patterns'));
add('beach', 'adding', 'beach', mat('adding'));
add('beach', 'beach-pier', 'beach', async (t) => { const pier = (await t.here()).bridges[0]; await t.put(pier.x - pier.dirX * 1.5, pier.z - pier.dirZ * 1.5, Math.atan2(pier.dirX, pier.dirZ)); });
add('beach', 'beach-title', 'beach', title(32));
add('meadow', 'meadow', 'meadow', arrives());
add('meadow', 'meadow-friend', 'meadow', asks());
add('meadow', 'letters', 'meadow', mat('letters'));
add('meadow', 'sequence', 'meadow', mat('sequence'));
add('meadow', 'gem', 'meadow', async (t) => {
  // A hidden gem among the hay bales, seen from the side away from the start.
  const { gems, spawn } = await t.here();
  const hay = gems.find((g) => g.id === 'meadow-gem-hay');
  const to = Math.atan2(spawn.x - hay.x, spawn.z - hay.z) + (2 * Math.PI) / 3;
  await t.put(hay.x + Math.sin(to) * 4.5, hay.z + Math.cos(to) * 4.5, to + HALF);
});

add('valley', 'valley', 'valley', arrives());
add('valley', 'valley-friend', 'valley', asks());
add('valley', 'halves', 'valley', mat('halves'));
add('valley', 'shadows', 'valley', mat('shadows'));
add('valley', 'subtracting', 'valley', mat('subtracting'));
add('valley', 'mixing', 'valley', mat('mixing'));
add('valley', 'valley-chimes', 'valley', plays());
add('valley', 'valley-title', 'valley', title(32));
add('savanna', 'savanna', 'savanna', arrives());
add('savanna', 'savanna-friend', 'savanna', asks());
add('savanna', 'heights', 'savanna', mat('heights'));
add('savanna', 'fives', 'savanna', mat('fives'));
add('savanna', 'tracks', 'savanna', mat('tracks'));
add('savanna', 'solids', 'savanna', mat('solids'));
add('savanna', 'savanna-pool', 'savanna', job({ spot: 0, from: 90 }));
add('savanna', 'savanna-chimes', 'savanna', plays());
add('savanna', 'savanna-title', 'savanna', title(32));

add('jungle', 'jungle', 'jungle', arrives());
add('jungle', 'jungle-friend', 'jungle', asks());
add('jungle', 'opposites', 'jungle', mat('opposites'));
add('jungle', 'weather', 'jungle', mat('weather'));
add('jungle', 'growing', 'jungle', mat('growing'));
add('jungle', 'clocks', 'jungle', mat('clocks'));
add('jungle', 'jungle-birdhouse', 'jungle', job({ spot: 3, near: 6 }));
add('jungle', 'jungle-chimes', 'jungle', plays());
add('jungle', 'jungle-title', 'jungle', title(32));
add('moon', 'moon', 'moon', arrives());
add('moon', 'moon-friend', 'moon', asks());
add('moon', 'phases', 'moon', mat('phases'));
add('moon', 'arrows', 'moon', mat('arrows'));
add('moon', 'teens', 'moon', mat('teens'));
add('moon', 'lowercase', 'moon', mat('lowercase'));
add('moon', 'moon-rocket', 'moon', job({ spot: 3, near: 6 }));
add('moon', 'moon-tower', 'moon', async (t) => {
  // The moon tower by the rocket, a star on top, Milo at its foot and the camera looking up at it.
  const c = (await t.here()).steps.find((one) => one.id.startsWith('moon-tower-home'));
  const x = c.x + Math.sin(0.6) * (c.radius + 6.5), z = c.z + Math.cos(0.6) * (c.radius + 6.5);
  await t.put(x, z, Math.atan2(c.x - x, c.z - z), { pitch: 0.16 });
});
add('moon', 'moon-chimes', 'moon', plays());
add('moon', 'moon-title', 'moon', title(32));

add('reef', 'reef', 'reef', arrives());
add('reef', 'reef-friend', 'reef', asks());
add('reef', 'floating', 'reef', mat('floating'));
add('reef', 'twos', 'reef', mat('twos'));
add('reef', 'ordinals', 'reef', mat('ordinals'));
add('reef', 'comparing', 'reef', mat('comparing'));
add('reef', 'reef-clam', 'reef', job({ spot: 0, near: 6 }));
add('reef', 'reef-swim', 'reef', async (t) => {
  // Up beside the sunken ship's mast: the page itself holds the button while he is too low, and lets go above.
  const mast = (await t.here()).stars.find((s) => s.id === 'reef-star-mast');
  await t.put(mast.x + 1.6, mast.z + 7, HALF);
  await t.W((to) => { const w = window.__WONDER__; const on = () => { const up = window.__swims && w.snapshot().player.y < to; w.holdJump(!!up); if (window.__swims) requestAnimationFrame(on); }; window.__swims = true; on(); }, mast.y - 0.4);
  await t.until((to) => window.__WONDER__.snapshot().player.y > to, mast.y - 0.9, 60000);
  return () => t.W(() => { window.__swims = false; });
});
add('reef', 'reef-chimes', 'reef', plays());
add('reef', 'reef-title', 'reef', title(32));
add('peaks', 'peaks', 'peaks', arrives());
add('peaks', 'peaks-friend', 'peaks', asks());
add('peaks', 'peaks-kite', 'peaks', job({ spot: 0 }));
add('peaks', 'peaks-chimes', 'peaks', plays());
add('peaks', 'peaks-title', 'peaks', title(32));
add('peaks-games', 'peaks-race', 'peaks', action('peaks-race'));
add('peaks-games', 'peaks-flight', 'peaks', action('peaks-flight'));
add('peaks-games', 'peaks-climb', 'peaks', action('peaks-climb'));
add('peaks-games', 'peaks-lambs', 'peaks', async (t) => {
  await t.play('peaks-lambs');
  await t.frozen(false);
  await t.W(() => window.__WONDER__.walkTo(-28, 51.2, { within: 0.4, timeout: 9 }));
  await t.W(() => window.__WONDER__.walkTo(-28, 50.2, { within: 0.3, timeout: 9 }));
  await t.frozen(true);
});
add('peaks-games', 'peaks-cable', 'peaks', async (t) => {
  await t.put(14, 38.2, HALF);
  await t.until(() => window.__WONDER__.game.getState().nearCable !== null, null, 10000);
  await t.press();
  if (!(await t.until(() => window.__WONDER__.game.getState().ride !== null, null, 8000))) throw new Error('the cable car does not go');
  await t.later(4);
});

// ---------------------------------------------------------------------------------------------- The later islands
add('canyon', 'canyon', 'canyon', arrives());
add('canyon', 'canyon-friend', 'canyon', asks());
add('canyon', 'canyon-kart', 'canyon', byVehicle({ ahead: 2.6, aside: 1, turn: -90 }));
add('canyon', 'canyon-flag', 'canyon', async (t) => {
  // A race flag at the foot of its pole: Milo stands on the side away from the flag.
  const { job } = await t.here();
  const spot = job.spots.find((s) => s.id === 'canyon-flag-oasis'), b = job.breeze ?? 0;
  await t.put(spot.x - Math.cos(b) * 1.4 - Math.sin(b) * 0.9, spot.z + Math.sin(b) * 1.4 - Math.cos(b) * 0.9, Math.atan2(Math.cos(b), -Math.sin(b)));
});
add('canyon', 'canyon-chimes', 'canyon', plays());
add('canyon', 'canyon-title', 'canyon', title(60));
for (const name of ['canyon-race', 'canyon-gates', 'canyon-jump', 'canyon-parcels', 'canyon-parking', 'canyon-skittles']) add('canyon-games', name, 'canyon', action(name));

add('town', 'town', 'town', arrives());
add('town', 'town-friend', 'town', asks('wandered off'));
add('town', 'town-digger', 'town', byVehicle({ aside: -2.4, turn: 90 }));
add('town', 'town-door-1', 'town', job({ spot: 0, from: 'start' }));
add('town', 'town-chimes', 'town', plays());
add('town', 'town-title', 'town', title(32));
for (const name of ['town-dig-tip-1', 'town-crane-carry', 'town-bridge-planks', 'town-scale-level-1', 'town-ramp-roll-1', 'town-pipes-nearly']) add('town-games', name, 'town', action(name));

add('railway', 'railway', 'railway', arrives());
add('railway', 'railway-friend', 'railway', asks());
add('railway', 'railway-engine', 'railway', byVehicle({ aside: -2.4, turn: 90 }));
add('railway', 'railway-bell', 'railway', job({ spot: 2, from: 'start' }));
add('railway', 'railway-chimes', 'railway', plays({ note: 4 }));
add('railway', 'railway-title', 'railway', title(32));
for (const name of ['railway-race', 'railway-tens', 'railway-stop', 'railway-yard', 'railway-clock', 'railway-route']) add('railway-games', name, 'railway', action(name));

add('harbour', 'harbour', 'harbour', arrives());
add('harbour', 'harbour-friend', 'harbour', asks());
add('harbour', 'harbour-boat', 'harbour', byVehicle({ aside: 2.15, turn: -32 }));
add('harbour', 'harbour-net', 'harbour', job({ spot: 2, from: 'start' }));
add('harbour', 'harbour-chimes', 'harbour', plays({ note: 6 }));
add('harbour', 'harbour-title', 'harbour', title(32));
for (const name of ['harbour-regatta', 'harbour-compass', 'harbour-shop', 'harbour-shares', 'harbour-berth', 'harbour-tally']) add('harbour-games', name, 'harbour', action(name));

add('garden', 'garden', 'garden', arrives());
add('garden', 'garden-friend', 'garden', asks());
add('garden', 'garden-shimmer', 'garden', byVehicle({ ahead: 1.4, aside: -1.8, turn: 69 }));
add('garden', 'garden-seedling', 'garden', job({ spot: 2, from: 'start' }));
add('garden', 'garden-chimes', 'garden', plays({ side: -1.7, back: 1.5 }));
add('garden', 'garden-title', 'garden', title(32));
for (const name of ['garden-laps', 'garden-rows', 'garden-dew', 'garden-wings', 'garden-cake', 'garden-drum']) add('garden-games', name, 'garden', action(name));

add('city', 'city', 'city', arrives());
add('city', 'city-friend', 'city', asks());
add('city', 'city-racer', 'city', async (t) => {
  await byVehicle({ aside: 2.2, turn: -90 })(t);
  await t.W(() => window.__WONDER__.game.getState().hopKart());
  await t.later(2.6);
});
add('city', 'city-robot', 'city', async (t) => {
  // Seen from the side: Milo to the left of the robot, who looks at him.
  const spot = (await t.here()).job.spots[0], turn = spot.turn ?? 0;
  await t.put(spot.x + Math.sin(turn) * 1.9, spot.z + Math.cos(turn) * 1.9, turn + HALF, { look: turn + HALF * 1.36, near: 6, pitch: 0.22 });
  await t.press();
  await t.later(2);
});
add('city', 'city-tube', 'city', async (t) => {
  await t.put(-8.2, 32.6, -HALF / 2);
  await t.press();
  if (!(await t.until(() => window.__WONDER__.game.getState().ride !== null, null, 8000))) throw new Error('the letter tube does not go');
  await t.later(3.4);
});
add('city', 'city-chimes', 'city', plays());
add('city', 'city-title', 'city', title(32));
for (const name of ['city-race', 'city-orders', 'city-gears', 'city-wires', 'city-beam', 'city-sorting']) add('city-games', name, 'city', action(name));

add('castle', 'castle', 'castle', arrives());
add('castle', 'castle-friend', 'castle', asks());
add('castle', 'castle-pony', 'castle', byVehicle({ ahead: 1, aside: -1.6, turn: 90 }));
add('castle', 'castle-bubble', 'castle', async (t) => {
  await t.put(-59.2, 7.6, -0.7);
  await t.press();
  if (!(await t.until(() => window.__WONDER__.game.getState().bubble !== null, null, 8000))) throw new Error('no bubble comes');
  await t.until(() => window.__WONDER__.game.getState().bubble?.along > 38, null, 60000);
});
add('castle', 'castle-chimes', 'castle', plays());
add('castle', 'castle-title', 'castle', title(32));
// Last, for its word stays on the screen.
add('castle', 'castle-shutters', 'castle', async (t) => {
  const spot = (await t.here()).job.spots.find((s) => s.id.endsWith('cupcake'));
  await t.put(spot.x + Math.sin(spot.turn) * 1.9, spot.z + Math.cos(spot.turn) * 1.9, spot.turn + HALF);
  await t.staying();
  await t.press();
  await t.later(1.4);
}, { notes: true });
for (const name of ['castle-gallop', 'castle-orders', 'castle-moat', 'castle-rhymes', 'castle-tapestry', 'castle-library']) add('castle-games', name, 'castle', action(name));

add('funfair', 'funfair', 'funfair', arrives());
add('funfair', 'funfair-friend', 'funfair', asks());
add('funfair', 'funfair-ball', 'funfair', byVehicle({ aside: -1.9, turn: 90 }));
add('funfair', 'funfair-elephant', 'funfair', async (t) => {
  const spot = (await t.here()).job.spots[0];
  await t.put(spot.x + 0.2, spot.z + 0.1, HALF);
  await t.press();
  await t.later(1.6);
});
add('funfair', 'funfair-rides', 'funfair', async (t) => {
  await t.put(-23.2, 12.6, -1.1);
  await t.press();
  if (!(await t.until(() => window.__WONDER__.game.getState().fairRide !== null, null, 8000))) throw new Error('the carousel does not turn');
  await t.later(1.2);
});
add('funfair', 'funfair-chimes', 'funfair', plays());
add('funfair', 'funfair-title', 'funfair', title(32));
for (const name of ['funfair-race', 'funfair-coaster', 'funfair-golf', 'funfair-hoops', 'funfair-wheel', 'funfair-stage']) add('funfair-games', name, 'funfair', action(name));

add('airfield', 'airfield', 'airfield', arrives());
add('airfield', 'airfield-friend', 'airfield', asks());
add('airfield', 'airfield-plane', 'airfield', byVehicle({ ahead: 1.3, aside: 2.2, turn: -90 }));
add('airfield', 'airfield-pinwheel', 'airfield', job({ spot: 3, from: 'start', back: 1.7 }));
add('airfield', 'airfield-pinwheel-done', 'airfield', job({ spot: 3, from: 'start', back: 1.7, does: true }));
add('airfield', 'airfield-clouds', 'airfield', async (t) => {
  // Off the highest cloud: he falls a little, and his parachute opens.
  const top = (await t.here()).stars.find((s) => s.id === 'airfield-star-cloud');
  await t.put(top.x + 5, top.z - 5, -1.45, { y: top.y + 2, seconds: 0.2 });
  if (!(await t.until(() => window.__WONDER__.runtime.player.chute, null, 20000))) throw new Error('no parachute');
  await t.later(1.4);
});
add('airfield', 'airfield-chimes', 'airfield', plays());
add('airfield', 'airfield-title', 'airfield', title(180));
for (const name of ['airfield-race', 'airfield-drawing', 'airfield-post', 'airfield-photo', 'airfield-tower', 'airfield-cargo']) add('airfield-games', name, 'airfield', action(name));

// ---------------------------------------------------------------------------------------------- Jobs and music in the first forest
const FLOWERS = 1;
add('things', 'job', 'forest', job({ spot: FLOWERS }), { stars: ['star-home'] });
add('things', 'job-done', 'forest', job({ spot: FLOWERS, does: true }), { stars: ['star-home'], notes: true });
add('things', 'music', 'forest', plays({ note: 0 }), { stars: ['star-home'] });
/** Milo's turn at the music box: he has hopped on so many of the right stones. */
const copies = (right, { side = 0.7, back = 1.9, round = 0 } = {}) => async (t) => {
  const { music, chimes, id } = await t.here();
  if (round) await t.W(([id, n]) => window.__WONDER__.progress.getState().apply((p) => ({ ...p, [id]: { ...p[id], tunes: n } })), [id, round]);
  await t.atBox(music, side, back);
  await t.W(() => {
    const { game, runtime } = window.__WONDER__;
    window.__PICTURES__.chance(3, () => game.getState().interact());
    for (let i = 0; i < 400 && game.getState().tune?.phase === 'listen'; i++) { runtime.time += 0.1; game.getState().tickTune(runtime.time, 2); }
  });
  for (let i = 0; i < right; i++) {
    const note = await t.W(() => { const { tune } = window.__WONDER__.game.getState(); return tune?.phase === 'copy' ? tune.notes[tune.index] : null; });
    if (note === null) throw new Error('it is not his turn');
    const stone = chimes.find((one) => one.note === note) ?? chimes[note];
    await t.put(stone.x, stone.z, Math.atan2(music.x - stone.x, music.z - stone.z), { seconds: 0.2 });
    if (!(await t.until((n) => window.__WONDER__.game.getState().tune?.index >= n, i + 1, 20000))) throw new Error(`stone ${note} does not count`);
  }
  await t.frozen(true);
  await t.later(0.9);
};
add('things', 'music-copy', 'forest', copies(2, { round: 1 }), { stars: ['star-home'] });
add('things', 'reward', 'forest', async (t) => {
  const star = (await t.here()).stars[0];
  await t.put(star.x, star.z, HALF, { seconds: 0.4 });
  await t.card();
}, { cards: true });
add('things', 'world-open', 'forest', async (t) => {
  const { stars } = await t.here();
  await t.W((ids) => { const { progress, game, settings } = window.__WONDER__; settings.getState().update({ openWorlds: false }); progress.getState().apply((p) => ({ ...p, forest: { ...p.forest, stars: ids } })); game.setState({ celebrations: [], toasts: [] }); }, stars.slice(0, 4).map((s) => s.id));
  await t.put(stars[4].x, stars[4].z, HALF, { seconds: 0.4 });
  await t.card();
}, { cards: true });
/** Beside the balloon by Milo's house, looking at it. */
const byBalloon = async (t) => {
  const b = (await t.here()).balloon;
  await t.put(b.x - 1.7, b.z + 1.7, (3 * HALF) / 4);
  if (!(await t.until(() => window.__WONDER__.game.getState().nearBalloon, null, 10000))) throw new Error('the balloon is not near');
};
add('things', 'balloon', 'forest', byBalloon, { stars: ['star-home', 'star-pond', 'star-sunny-hill'] });
/** The balloon's card for a child who has found so many stars, island after island in the order they open. */
const chooses = (count) => async (t) => {
  await t.W((left) => {
    const { progress, settings, game, worlds } = window.__WONDER__;
    settings.getState().update({ openWorlds: false });
    // Of the first four islands all ten stars, of the later ones fourteen of twenty.
    progress.getState().apply((all) => ({ ...all, ...Object.fromEntries(worlds.map((w) => { const n = Math.min(left, w.stars.length > 10 ? 14 : 10); left -= n; return [w.id, { ...all[w.id], stars: w.stars.slice(0, n).map((s) => s.id), mission: 'not-started', found: [] }]; })) }));
    game.setState({ celebrations: [], toasts: [], panel: 'worlds' });
  }, count);
  await t.card();
};
add('cards', 'worlds', 'forest', chooses(215));
add('cards', 'open-island', 'forest', async (t) => {
  // Three islands are open, and the fourth wants two more stars: the child has just tapped it.
  await chooses(18)(t);
  await t.W(() => [...document.querySelectorAll('.world[data-state="closed"] .world__tile')][0].click());
  await t.later(0.4);
});
add('cards', 'sticker-book', 'valley', async (t) => { await t.W(() => window.__WONDER__.game.setState({ panel: 'goals' })); await t.card(); await t.turnTo('Dino Valley'); });
add('cards', 'sticker-book-jobs', 'forest', async (t) => {
  await t.W(() => { const { progress, game, world } = window.__WONDER__; progress.getState().apply((p) => ({ ...p, forest: { ...p.forest, jobs: world.job.spots.slice(0, 1).map((s) => s.id), tunes: 2 } })); game.setState({ celebrations: [], toasts: [], panel: 'goals' }); });
  await t.card();
  await t.turnTo('Rainbow Forest');
}, { stars: ['star-home'] });
add('cards', 'mat-party', 'forest', async (t) => {
  await mat('colors', { right: 0, held: false })(t);
  const count = await t.W(() => window.__WONDER__.game.getState().minigame.sort.round.items.length);
  // One piece after another goes to its place, and with the last one the party begins: seen while the pieces hop.
  const puts = (n) => { const { game } = window.__WONDER__; const { items, targets } = game.getState().minigame.sort.round; game.getState().placeItem(items[n].id, targets.find((one) => one.kind === items[n].kind).id); };
  for (let i = 0; i < count - 1; i++) { await t.W(puts, i); await t.later(1.1); }
  await t.lovely();
  await t.clock(1.18, puts, count - 1);
  await t.now('mat-party', 2);
  await t.clock(null);
  return 'taken';
});
add('cards', 'balloon-flight', 'forest', async (t) => {
  await byBalloon(t);
  await t.lovely();
  // Until he is in the basket and up over the bushes, just before the veil closes.
  await t.staying();
  await t.clock(1.66, () => window.__WONDER__.game.getState().takeOff('snow'));
  await t.now('balloon-flight', 3);
  await t.clock(null);
  await t.landed();
  return 'taken';
});
add('cards', 'flight', 'forest', async (t) => {
  // The veil stays closed until the picture is taken.
  await t.W(() => { const { game } = window.__WONDER__; window.__ARRIVE__ = game.getState().arrive; game.setState({ arrive: () => {} }); game.getState().takeOff('snow'); });
  if (!(await t.until(() => window.__WONDER__.world.id === 'snow', null, 60000))) throw new Error('nobody flies');
  await t.now('flight', 2);
  await t.W(() => { const { game } = window.__WONDER__; game.setState({ arrive: window.__ARRIVE__ }); game.getState().arrive(); });
  await t.landed();
  return 'taken';
});

// ---------------------------------------------------------------------------------------------- The Big Rescue and the party
add('rescue', 'rescue-invite', 'airfield', async (t) => {
  await t.W(() => { const { progress, world } = window.__WONDER__; progress.getState().apply((p) => ({ ...p, airfield: { ...p.airfield, mission: 'complete', found: world.mission.littleOnes.map((l) => l.id) }, chapter: { ...p.chapter, home: [], photo: false } })); });
  await t.before('suki');
  await t.talk('suki', 1);
});
/** Over the wide sea, at the moment that readme-hands.ts tells for this picture. */
const flies = (name) => async (t) => { await t.W((name) => window.__PICTURES__.fly(name), name); await t.settles(); await t.later(1); };
for (const name of ['rescue-cloud', 'rescue-sea', 'rescue-wakes', 'rescue-aboard', 'rescue-littles', 'rescue-parade', 'rescue-great', 'rescue-opens']) add('rescue', name, 'sea', flies(name));
/** Beside somebody at the party: so far to their side and before them, and how he is turned. */
const beside = (who, dx, dz, yaw) => async (t) => {
  await t.partyOn('party');
  const at = await t.W((who) => { const { x, z } = window.__HANDS__.atParty(who); return { x, z }; }, who);
  await t.put(at.x + dx, at.z + dz, yaw);
  await t.until((who) => window.__WONDER__.game.getState().chapter.party.near === who, who, 8000);
};
/** Everybody is on the steps, and he is still beside Quinn's camera. */
const missed = async (t) => {
  await t.partyOn('party');
  await t.put(-0.6, 18.2, HALF);
  await t.partyOn('missing');
  await t.frozen(true);
  await t.put(-0.6, 18.2, HALF, { pitch: 0.18, seconds: 1.4 });
};
add('party', 'rescue-party', 'party', beside('dapple', -2.5, 0.1, 2.3));
add('party', 'rescue-photo', 'party', missed);
add('party', 'rescue-end', 'party', async (t) => {
  await t.partyOn('party');
  if (await t.W(() => window.__WONDER__.game.getState().chapter.party.stage === 'party')) await t.partyOn('gathering');
  await t.until(() => window.__WONDER__.game.getState().chapter.party.stage === 'missing', null, 120000);
  await t.lovely();
  await t.W(() => window.__WONDER__.teleport({ x: 0, z: -2.4, yaw: 0 }));
  if (!(await t.until(() => window.__WONDER__.game.getState().chapter.party.stage === 'end', null, 120000))) throw new Error('it does not end');
  await t.later(2.4);
});

// ---------------------------------------------------------------------------------------------- Friendship Field
add('field', 'field-comes', 'field', async (t) => { await t.later(9.5); });
const everybody = (then) => async (t) => { await t.everybody(); return then(t); };
/** All of them run after him, towards the camera. */
const runs = async (t, keys = ['Shift', 's']) => {
  await t.goTo(6, -48);
  if (t.touch) await t.W(() => { window.__WONDER__.input.stick.x = 0; window.__WONDER__.input.stick.y = -1; });
  else for (const key of keys) await t.page.keyboard.down(key);
  await t.frames(8);
  return async () => { if (t.touch) await t.W(() => { window.__WONDER__.input.stick.x = 0; window.__WONDER__.input.stick.y = 0; }); else for (const key of keys) await t.page.keyboard.up(key); };
};
const heart = async (t) => { await t.goTo(0, 0); await t.W(() => window.__WONDER__.game.getState().callEverybody('shape')); await t.later(4.6); };
add('field', 'field-follows', 'field', everybody(runs));
add('field', 'field-name', 'field', everybody(async (t) => {
  await t.camera(11, 0.5);
  await t.goTo(0, 0);
  await t.W(() => window.__WONDER__.game.getState().tapFriend('suki'));
  await t.later(0.5);
}));
add('field', 'field-hug', 'field', everybody(async (t) => { await t.goTo(0, 0); await t.W(() => window.__WONDER__.game.getState().callEverybody('hug')); await t.later(1.5); }));
add('field', 'field-heart', 'field', everybody(heart));
add('field', 'field-nap', 'field', everybody(async (t) => {
  await t.goTo(-14, 10, 0.5);
  await t.camera(11, 0.5);
  await t.frames(6);
  await t.skip(36);
  await t.later(1.6);
}));
add('field', 'field-picture', 'field', everybody(async (t) => {
  await t.goTo(0, 0);
  await t.W(() => window.__WONDER__.runtime.field.meadow.wave({ x: 0, z: 0 }, 200));
  await t.later(6.3);
}));
add('field', 'field-line', 'field', everybody(async (t) => {
  await t.W(() => window.__WONDER__.runtime.field.meadow.wave({ x: 0, z: 0 }, 200));
  await t.skip(37);
  await t.goTo(-30, -26);
  await t.W(() => window.__WONDER__.game.getState().callEverybody('line'));
  for (const [seconds, way] of [[5.5, 1.5], [1, 0.9], [1, 0], [1, -0.9], [5.5, -1.5], [1, -0.9], [1, 0], [1, 0.9], [4, 1.5]]) { await t.skip(seconds, way); await t.frames(2); }
  for (const key of ['Shift', 'd']) await t.page.keyboard.down(key);
  await t.frames(5);
  return async () => { for (const key of ['Shift', 'd']) await t.page.keyboard.up(key); };
}));

// ---------------------------------------------------------------------------------------------- Everybody's Storybook
add('storybook', 'storybook-milo', 'forest', async (t) => t.book('milo'));
add('storybook', 'storybook-ellie', 'forest', async (t) => t.book('ellie'));
add('storybook', 'storybook-read', 'forest', async (t) => t.book('esme', 'let the moon'));
add('storybook', 'storybook-list', 'forest', async (t) => { await t.book('zola'); await t.page.locator('.story__list').click({ force: true }); await t.page.waitForTimeout(1500); await t.W(() => getSelection().removeAllRanges()); });

// ---------------------------------------------------------------------------------------------- On a phone, held upright
const PHONE = { on: 'phone' }, WIDE = { on: 'wide' };
add('phone-things', 'phone-title', 'forest', title(32), PHONE);
add('phone-things', 'phone-worlds', 'forest', chooses(215), PHONE);
add('phone-things', 'phone-music', 'forest', plays({ note: 0 }), { ...PHONE, stars: ['star-home'] });
ISLANDS.filter((id) => id !== 'meadow').forEach((id, i) => add(i < 9 ? 'phone-islands-1' : 'phone-islands-2', `phone-${id}`, id, arrives(), PHONE));
for (const [name, world] of [['peaks-race', 'peaks'], ['canyon-race', 'canyon'], ['town-dig-go-1', 'town'], ['railway-race', 'railway'], ['harbour-regatta', 'harbour'], ['garden-rings', 'garden'], ['city-race', 'city'], ['castle-gallop', 'castle'], ['funfair-race', 'funfair'], ['airfield-race', 'airfield']]) add('phone-games', `phone-${name}`, world, action(`phone-${name}`), PHONE);
add('phone-last', 'phone-rescue-party', 'party', beside('stefan', 1.6, 0.6, 3.9), PHONE);
add('phone-last', 'phone-rescue-photo', 'party', missed, PHONE);
add('phone-last', 'phone-field', 'field', everybody(runs), PHONE);
add('phone-last', 'phone-storybook', 'forest', async (t) => t.book('opal'), PHONE);

// ---------------------------------------------------------------------------------------------- On a phone, held sideways
add('wide-1', 'phone-landscape', 'forest', arrives(), WIDE);
add('wide-1', 'phone-snow-landscape', 'snow', arrives(), WIDE);
add('wide-1', 'phone-beach-landscape', 'beach', arrives(), WIDE);
add('wide-1', 'phone-railway-landscape', 'railway', arrives(), WIDE);
add('wide-1', 'phone-music-landscape', 'forest', copies(1), { ...WIDE, stars: ['star-home'] });
for (const [name, world] of [['town-wide-scale-2', 'town'], ['harbour-shop-wide', 'harbour'], ['garden-wings-wide', 'garden'], ['city-wires', 'city'], ['castle-moat-wide', 'castle'], ['funfair-hoops-wide', 'funfair'], ['airfield-post-wide', 'airfield']]) add('wide-1', `phone-${name}`, world, action(`phone-${name}`), WIDE);
add('wide-2', 'phone-rescue-wide', 'sea', flies('phone-rescue-wide'), WIDE);
add('wide-2', 'phone-field-wide', 'field', everybody(heart), WIDE);
add('wide-2', 'phone-storybook-landscape', 'forest', async (t) => t.book('luna'), WIDE);

// ============================================================================================== How it is done
module.exports = async (page, h) => {
  const T = helpers(page, h);
  const { width, height } = page.viewportSize();
  const on = width >= 1000 ? 'desktop' : width < height ? 'phone' : 'wide';
  const list = (text) => (text || '').split(',').filter(Boolean);
  const only = list(process.env.ONLY), groups = list(process.env.GROUP);
  const wanted = PICTURES.filter((p) => p.on === on && (only.length ? only.includes(p.name) : !groups.length || groups.includes(p.group)));
  const failed = [];
  for (const picture of wanted) {
    const from = Date.now();
    try {
      await T.begin(picture);
      const after = await picture.take(T);
      if (after !== 'taken') await T.picture(picture.name, { keep: picture.notes });
      if (typeof after === 'function') await after();
      h.log(`picture: ${picture.name} (${((Date.now() - from) / 1000).toFixed(0)} s)`, JSON.stringify(await T.shown()));
    } catch (e) {
      failed.push(picture.name);
      if (page.isClosed()) break;
      h.log(`NOT TAKEN: ${picture.name}: ${String(e.message).split('\n')[0]}`);
      await page.screenshot({ path: path.join(T.dir, `failed-${picture.name}.png`) }).catch(() => {});
      await T.afresh();
    }
  }
  if (failed.length) throw new Error(`${failed.length} not taken: ONLY=${failed.join(',')}`);
};
module.exports.PICTURES = PICTURES;

function helpers(page, h) {
  const { W, until } = require('../common')(page, h);
  const touch = process.env.TOUCH === '1';
  const dir = process.env.OUT || path.join(__dirname, '../../../docs/screenshots');
  fs.mkdirSync(dir, { recursive: true });
  const best = page.viewportSize().width >= 1000 ? 'high' : 'medium';
  const T = { W, until, dir, page, touch, h };
  let world = null, ready = false;

  /** Waits until the page has drawn so many pictures. */
  T.frames = (n) => W((left) => new Promise((done) => { const next = () => (left-- > 0 ? requestAnimationFrame(next) : done()); requestAnimationFrame(next); }), n);
  /** Waits until so many seconds have gone by in the game, however slowly it is drawn. */
  T.later = async (seconds) => { const from = await W(() => window.__WONDER__.runtime.time); if (!(await until(([t, s]) => window.__WONDER__.runtime.time - t >= s, [from, seconds], 60000))) throw new Error('the game stands still'); };
  const quality = (q) => W((to) => window.__WONDER__.settings.getState().update({ quality: to }), q);
  /** Whoever asks for less motion sees no gliding: so the camera is where it belongs at once while a scene is made ready. */
  const calm = (yes) => page.emulateMedia({ reducedMotion: yes ? 'reduce' : 'no-preference' });

  /** What an island has, for those who want to go somewhere on it. */
  T.here = () => W(() => { const w = window.__WONDER__.world; return JSON.parse(JSON.stringify({ id: w.id, npcs: w.npcs, stars: w.stars, gems: w.hunt?.items ?? [], chimes: w.chimes ?? [], steps: w.steps, bridges: w.bridges, balloon: w.balloon, host: w.mission.host, little: w.mission.littleOnes, spawn: w.spawn, music: w.music, job: w.job })); });

  /** A child who has come as far as this island: the ones before it are done. Nothing is found on it yet. */
  const CHAPTER = ['sea', 'party', 'field'];
  const adventure = (id) => W(([before, id]) => {
    const { progress, worlds, game } = window.__WONDER__;
    progress.getState().reset();
    if (before.length) progress.getState().apply((all) => ({ ...all, ...Object.fromEntries(before.map((one) => { const w = worlds.find((each) => each.id === one); return [one, { ...all[one], stars: w.stars.slice(0, w.stars.length * 0.7).map((s) => s.id), mission: 'complete', found: w.mission.littleOnes.map((l) => l.id) }]; })) }));
    progress.getState().travel(id);
    game.setState({ celebrations: [], toasts: [] });
  }, [ISLANDS.slice(0, ISLANDS.indexOf(id)), id]);

  /** On to the title screen, and from there to the island. */
  T.afresh = async () => { world = null; };
  const fly = async (id) => {
    await W(() => { const { game, runtime } = window.__WONDER__; const g = game.getState(); if (g.minigame) g.exitMinigame(); runtime.shot = null; if (g.phase !== 'menu') g.quitToMenu(); game.setState({ celebrations: [], toasts: [], panel: null }); });
    await adventure(id);
    if (!(await until((to) => window.__WONDER__.world.id === to && window.__WONDER__.game.getState().worldReady, id, 180000))) throw new Error(`${id} was not built`);
    await T.frames(4);
    world = id;
  };
  /** Out over the wide sea, to the party or to Friendship Field: every island before it is done. */
  const chapter = async (stage) => {
    await fly('airfield');
    await W((stage) => {
      const { progress, game, world, worlds } = window.__WONDER__;
      const home = worlds.map((w) => w.id).filter((id) => id !== 'airfield');
      progress.getState().apply((all) => ({ ...all, airfield: { ...all.airfield, mission: 'complete', found: world.mission.littleOnes.map((l) => l.id) }, chapter: { ...all.chapter, home: stage === 'sea' ? [] : home, photo: stage === 'field', field: { ...all.chapter.field, followed: true, pictures: 0 } } }));
      game.setState({ celebrations: [], toasts: [] });
      game.getState().takeOff(stage);
    }, stage);
    if (!(await until((to) => { const g = window.__WONDER__.game.getState(); return g.chapter?.stage === to && g.worldReady && g.flight === null; }, stage, 180000))) throw new Error(`nobody comes to the ${stage}`);
    await T.frames(4);
    world = stage;
  };
  const play = async () => { await W(() => window.__WONDER__.game.getState().play()); await T.frames(3); };

  /** Before each picture: the right island, nothing of the last picture left, and quick drawing until the moment comes. */
  T.begin = async (picture) => {
    T.name = picture.name;
    if (!ready) {
      await W(() => window.__WONDER__.settings.getState().update({ openWorlds: true, voice: false, musicOn: false, soundOn: false }));
      await page.addScriptTag({ content: hands() });
      await W(prepared);
      // Quick words go after three seconds of the clock on the wall, which are over here before the picture is drawn.
      await page.addStyleTag({ content: '.said span[data-fade], .sea__said span[data-fade], .field__said span[data-fade] { animation: none !important; } [data-quiet] .said { visibility: hidden; }' });
      ready = true;
    }
    await quality('low');
    await calm(true);
    await W(() => { const p = window.__PICTURES__; p.still = false; window.__WONDER__.settings.getState().update({ openWorlds: true, voice: false }); });
    if (CHAPTER.includes(picture.world)) {
      // The party goes on from one picture to the next, for everybody takes a while to come; only once it is over it begins anew.
      const over = picture.world === 'party' && picture.world === world && !(await W(() => ['party', 'missing'].includes(window.__WONDER__.game.getState().chapter?.party?.stage)));
      if (picture.world !== world || over) await chapter(picture.world);
      return T.closed();
    }
    if (picture.world !== world) await fly(picture.world);
    await W((stars) => {
      const { game, runtime, progress, world } = window.__WONDER__;
      if (window.__AFTER__) window.setTimeout = window.__AFTER__;
      const g = game.getState();
      if (g.minigame) g.exitMinigame();
      if (g.activity) { game.setState({ activity: { ...g.activity, status: 'finished' } }); game.getState().leaveActivity(); }
      // Whatever he rode stands where it waits again, and he on his feet.
      game.setState({ drive: null, shimmer: null, ride: null, bubble: null, fairRide: null, tune: null });
      while (game.getState().dialog) game.getState().advanceDialog();
      runtime.shot = null;
      runtime.player.distance = 500;
      progress.getState().apply((all) => ({ ...all, [world.id]: { ...all[world.id], stars: stars ?? [], mission: 'not-started', found: [], jobs: [], tunes: 0 } }));
      game.setState({ celebrations: [], toasts: [], panel: null });
      if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur();
    }, picture.stars);
    if ((await W(() => window.__WONDER__.game.getState().phase)) !== 'playing') await play();
    await T.closed();
  };
  /** Until no card is up any more. */
  T.closed = async () => { await until(() => { const { game } = window.__WONDER__; if (game.getState().celebrations.length) game.setState({ celebrations: [] }); return !document.querySelector('dialog[open]'); }, null, 8000); };

  /** Something is begun, and the clock goes on from there in small steps, however slowly the pictures come: so many seconds, and then it stands. With null it goes on by itself again. */
  T.clock = (seconds, begin = () => {}, arg = null) => (seconds === null
    ? W(() => { const { runtime } = window.__WONDER__, { time } = runtime; Object.defineProperty(runtime, 'time', { configurable: true, enumerable: true, writable: true, value: time }); })
    : W(`(${((seconds, begin, arg) => new Promise((done) => {
      const { runtime } = window.__WONDER__;
      let clock = runtime.time;
      const end = clock + seconds;
      Object.defineProperty(runtime, 'time', { configurable: true, enumerable: true, get: () => clock, set: () => {} });
      begin(arg);
      const step = () => { if (clock >= end) return done(); clock = Math.min(end, clock + 0.1); requestAnimationFrame(step); };
      requestAnimationFrame(step);
    })).toString()})(${seconds}, ${begin.toString()}, ${JSON.stringify(arg)})`));

  /** Notes and words that go away by themselves after some seconds stay for a minute, until the next picture. */
  T.staying = () => W(() => { const at = (window.__AFTER__ ??= window.setTimeout); window.setTimeout = (f, ms, ...more) => at.call(window, f, ms >= 1500 ? 60000 : ms, ...more); });

  /** The picture itself: drawn as well as can be, once what was built for that is there. */
  T.picture = async (name, { frames = 5, keep = false } = {}) => {
    await calm(false);
    await quality(best);
    await T.frames(frames);
    await W((keep) => { if (!keep) window.__WONDER__.game.setState({ toasts: [] }); if (document.activeElement !== document.body) document.activeElement?.blur(); }, keep);
    await T.frames(1);
    await page.screenshot({ path: path.join(dir, `${name}.jpg`), type: 'jpeg', quality: jpeg });
  };
  /** From here on it is drawn as for a picture: for what does not wait. */
  T.lovely = async () => { await calm(false); await quality(best); await T.frames(4); };
  /** The picture at once, after so many pictures more. */
  T.now = async (name, frames = 1) => { if (frames) await T.frames(frames); await page.screenshot({ path: path.join(dir, `${name}.jpg`), type: 'jpeg', quality: jpeg }); };
  /** Until a card is up, and all of it is there. */
  T.card = async () => { if (!(await until(() => document.querySelector('dialog[open]'), null, 30000))) throw new Error('no card comes'); await T.later(1.2); };
  /** The sticker book opens at another page, and what is new there has been stuck in. */
  T.turnTo = async (name) => { await page.getByRole('tab', { name }).first().click({ force: true }); await h.wait(3500); };
  /** Wherever he flew: the next picture begins from the title screen again. */
  T.landed = async () => { await until(() => { const g = window.__WONDER__.game.getState(); return g.flight === null && g.worldReady; }, null, 120000); world = null; };
  /** What is to be read on the screen, for the log. */
  T.shown = () => W(() => { const text = (q) => document.querySelector(q)?.textContent?.trim() || undefined; return { said: text('.said'), cheer: text('.cheer'), bubble: text('.bubble__line'), button: text('.talk-prompt'), task: text('.task'), call: text('.call'), cards: document.querySelectorAll('dialog[open]').length || undefined }; });

  /** Milo somewhere, facing a way, and the camera behind him or looking another way. */
  T.put = async (x, z, yaw, { y, pitch, near, look = yaw, seconds = 1.6 } = {}) => {
    await W(([x, z, yaw, pitch, near, look, y]) => {
      const w = window.__WONDER__, c = w.runtime.camera;
      w.teleport(y == null ? { x, z, yaw } : { x, y, z, yaw });
      w.input.cameraDragX = -Math.atan2(Math.sin(look - c.yaw), Math.cos(look - c.yaw)) / 0.006;
      c.pitch = pitch ?? w.world.cameraPitch ?? 0.4;
      c.firstLook = false;
      c.distance = near || 9.5;
    }, [x, z, yaw, pitch, near, look, y]);
    await T.later(seconds);
  };
  /** A little hop, for he sits down where he has had to wait long. */
  T.hop = async () => { await W(() => window.__WONDER__.holdJump(true)); await T.frames(2); await W(() => window.__WONDER__.holdJump(false)); await T.later(2.2); };
  T.atHome = async () => {
    // From the title screen he comes to where he lands, and the camera looks at the island as it does then.
    await W(() => window.__WONDER__.game.getState().quitToMenu());
    await T.frames(3);
    const { spawn } = await T.here();
    await W((at) => window.__WONDER__.teleport({ x: at.x, z: at.z, yaw: at.yaw }), spawn);
    await T.frames(4);
    await play();
    await W((yaw) => { const w = window.__WONDER__; const c = w.runtime.camera; w.input.cameraDragX = -Math.atan2(Math.sin(yaw - c.yaw), Math.cos(yaw - c.yaw)) / 0.006; }, spawn.yaw);
    await T.later(1.2);
  };
  /** Before a friend, looking at them. */
  T.before = async (id, far = 2.6) => {
    const n = (await T.here()).npcs.find((one) => one.id === id);
    await T.put(n.x + Math.sin(n.yaw) * far, n.z + Math.cos(n.yaw) * far, n.yaw + HALF);
    if (!(await until((id) => window.__WONDER__.game.getState().nearbyNpc === id, id, 10000))) throw new Error(`${id} is not near`);
  };
  T.talk = async (id, line = 1) => {
    await W(() => window.__WONDER__.game.getState().interact());
    if (!(await until((id) => window.__WONDER__.game.getState().dialog?.script.speaker === id, id, 5000))) throw new Error(`${id} does not talk`);
const read = (line) => W((line) => { const { dialog } = window.__WONDER__.game.getState(); const { lines } = dialog.script; return dialog.index >= lines.length - 1 || (typeof line === 'number' ? dialog.index + 1 >= line : lines[dialog.index].includes(line)); }, line);
    while (!(await read(line))) { await T.later(0.4); await W(() => window.__WONDER__.game.getState().advanceDialog()); }
    await T.later(1.5);
  };
  /** A game starts, in the round asked for, dealt from this number. */
  T.deal = async (id, round, seed) => {
    await W(([id, round, seed]) => window.__PICTURES__.start(id, round, seed), [id, round, seed]);
  };
  /** One of the action games, moved on by its rules to the moment of its picture, and there it stands still. */
  T.play = async (name, seconds = 1) => {
    await W((name) => window.__PICTURES__.deals(name), name);
    // What is said on the way is only heard by a page that shows the game already.
    await T.frames(3);
    await W((name) => window.__PICTURES__.play(name), name);
    await T.later(seconds);
  };
  /** Whatever waits on this island to be ridden. */
  T.vehicle = async () => {
    await until(() => { const { drive, shimmer } = window.__WONDER__.game.getState(); return window.__WONDER__.world.id === 'garden' ? shimmer : drive; }, null, 10000);
    return W(() => { const { drive, shimmer } = window.__WONDER__.game.getState(); const v = shimmer ?? drive.kart; return { x: v.x, z: v.z, yaw: v.yaw }; });
  };
  /** The button of the moment, with the key for it or with a finger. */
  T.press = async () => { if (touch) await page.locator('.pad__talk, .kart-pad__action').first().tap({ force: true }); else await page.keyboard.press('KeyE', { delay: 120 }); };
  T.atBox = async (music, side, back) => {
    const fx = Math.sin(music.yaw), fz = Math.cos(music.yaw), x = music.x + fx * back + fz * side, z = music.z + fz * back - fx * side;
    await T.put(x, z, Math.atan2(music.x - x, music.z - z));
    if (!(await until(() => window.__WONDER__.game.getState().nearMusic, null, 10000))) throw new Error('the music box is not near');
  };
  T.playBox = async (note) => {
    await T.lovely();
    await W((note) => { const { game } = window.__WONDER__; window.__PICTURES__.chance(3, () => game.getState().interact()); const { tune } = game.getState(); game.setState({ tune: { ...tune, notes: [note, ...tune.notes.slice(1)] } }); }, note);
    // At once, for a stone is only lit as long as its note sounds.
    if (!(await until(() => window.__WONDER__.game.getState().tune?.index >= 1, null, 60000))) throw new Error('the music box does not play');
  };
  T.frozen = (still) => W((yes) => { window.__PICTURES__.still = yes; }, still);
  T.atJob = async (spot, { from, back, aside, turn, near }) => {
    const { spawn, job } = await T.here(), at = job.spots[spot];
    if (from === 'start') {
      // From where he lands, straight up to it.
      const to = Math.atan2(at.x - spawn.x, at.z - spawn.z), far = Math.max(1.7, back);
      await T.put(at.x - Math.sin(to) * far, at.z - Math.cos(to) * far, to, { near });
      return T.until(() => window.__WONDER__.game.getState().nearbyJob !== null, null, 6000);
    }
    const a = (from * Math.PI) / 180, fx = Math.sin(a), fz = Math.cos(a);
    await T.put(at.x - fx * back + fz * aside, at.z - fz * back - fx * aside, a - (turn * Math.PI) / 180, { near });
    if (!(await until((id) => window.__WONDER__.game.getState().nearbyJob === id, at.id, 10000))) throw new Error('the job is not near');
  };
  /** Waits in a small window, which is quickly drawn. */
  const small = async (wait) => {
    const full = page.viewportSize();
    await page.setViewportSize({ width: Math.round(full.width / 3), height: Math.round(full.height / 3) });
    try { return await wait(); } finally { await page.setViewportSize(full); }
  };
  /** Until what has just come into sight is built. */
  T.settles = () => small(() => T.frames(50));
  /** The party goes on by its rules until this: everybody has come, the photograph is asked for, he is missed. */
  T.partyOn = async (stage) => {
    // A family sets out only when there is something of it to draw.
    const built = () => { const { party } = window.__WONDER__.game.getState().chapter, { drawn } = window.__PICTURES__; return drawn && party && Object.keys(party.came).every((world) => drawn(world)); };
    if (!(await W(built)) && !(await small(() => until(built, null, 200000)))) throw new Error('the families are not built');
    await W((stage) => window.__PICTURES__.partyOn(stage), stage);
  };

  // Friendship Field
  const skip = (seconds, way = null) => W(([seconds, way]) => {
    const { game, runtime, teleport } = window.__WONDER__;
    const at = { x: runtime.view.x, z: runtime.view.z };
    for (let i = 0; i < seconds * 30; i++) {
      runtime.time += 1 / 30;
      if (way !== null) { at.x += (Math.sin(way) * 6.4) / 30; at.z += (Math.cos(way) * 6.4) / 30; }
      game.getState().tickField(runtime.time, { milo: { x: at.x, y: runtime.view.y, z: at.z, yaw: way ?? runtime.player.yaw }, hands: way !== null, hopped: false, ready: () => false });
    }
    if (way !== null) teleport({ x: at.x, z: at.z, yaw: way });
  }, [seconds, way]);
  T.skip = skip;
  /** Until all 218 have come: in a small window, where that is quickly drawn. */
  T.everybody = async () => {
    const all = () => W(() => window.__WONDER__.runtime.field.crowd.figures.every((one) => one.here));
    if (!(await all())) {
      const come = await small(() => until(() => window.__WONDER__.runtime.field.crowd.figures.every((one) => one.here), null, 200000));
      if (!come) throw new Error('not all of them come');
      await skip(14);
    }
    await skip(6);
    await T.camera(18, 0.64);
    await T.frames(3);
    await T.closed();
  };
  T.camera = (distance, pitch) => W(([d, p]) => { const c = window.__WONDER__.runtime.camera; c.distance = d; c.pitch = p; }, [distance, pitch]);
  T.goTo = async (x, z, yaw = 0) => { await W((to) => window.__WONDER__.teleport(to), { x, z, yaw }); await T.frames(3); await skip(9); await T.frames(3); await T.closed(); };

  /** The storybook, open at somebody's page; with a line that is just being read, where a pretend voice reads aloud. */
  T.book = async (who, line = '') => {
    if (!T.voice) T.voice = await require('../pretend-voice')(page, 60);
    await W((who) => { const { game, progress, settings } = window.__WONDER__; settings.getState().update({ voice: true }); game.getState().quitToMenu(); progress.getState().openBookAt(who); game.getState().openPanel('storybook'); }, who);
    if (!(await until(() => document.querySelector('.story canvas'), null, 60000))) throw new Error('the book does not open');
    await calm(false);
    await quality(best);
    await h.wait(5000);
    if (!line) return;
    await page.locator('.story__read').first().click({ force: true });
    if (!(await until((line) => [...document.querySelectorAll('.story [data-now]')].some((one) => one.dataset.now !== 'false' && one.textContent.includes(line)), line, 120000))) throw new Error('nothing is read');
  };
  T.title = async (turn) => {
    await W(() => window.__WONDER__.game.getState().quitToMenu());
    await calm(false);
    // The camera goes round the island as time goes by, about 1.7 degrees in a second: so the time is put to where it is to be.
    await W((to) => { const { runtime } = window.__WONDER__; const lap = (2 * Math.PI) / 0.03, at = ((to * Math.PI) / 180 - 0.55) / 0.03; runtime.time = Math.ceil((runtime.time - at) / lap) * lap + at; }, turn);
    await T.later(1.6);
  };
  return T;
}

/** The hands that play the games (readme-hands.ts), packed for the page. */
function hands() {
  const root = path.join(__dirname, '../../..');
  return require('esbuild').buildSync({ entryPoints: [path.join(root, 'tools/play/readme-hands.ts')], bundle: true, write: false, platform: 'browser', format: 'iife', globalName: '__HANDS__', minify: true, tsconfig: path.join(root, 'tsconfig.json'), logLevel: 'error' }).outputFiles[0].text;
}

/** In the page: starts games from a number instead of by chance, and lets their time stand still they are moved on without being drawn. */
function prepared() {
  const { game, progress } = window.__WONDER__;
  const p = { still: false };
  window.__PICTURES__ = p;
  p.chance = (seed, run) => {
    const usual = Math.random;
    let a = seed >>> 0;
    Math.random = () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    try { return run(); } finally { Math.random = usual; }
  };
  p.start = (id, round, seed) => {
    const world = window.__WONDER__.world.id;
    progress.getState().apply((all) => ({ ...all, [world]: { ...all[world], puzzles: { ...all[world].puzzles, [id]: round - 1 } } }));
    p.chance(seed, () => game.getState().startMinigame(id));
  };
  p.turns = (name) => {
    const { MOMENTS } = window.__HANDS__;
    const one = MOMENTS[name], store = () => game.getState(), { runtime } = window.__WONDER__;
    const turns = {
      now: () => runtime.time,
      game: () => store().activity?.game ?? null,
      put: (next) => game.setState({ activity: { ...store().activity, game: next } }),
      tick: (seconds, input) => { runtime.time += seconds; store().tickActivity(runtime.time, input); },
      press: (press) => store().pressActivity(press),
      number: (number) => store().answerActivity(number),
      tap: (thing) => store().tapActivity(thing),
      hold: (column) => store().pickHold(column),
    };
    return [one, turns];
  };
  p.deals = (name) => {
    const [one, turns] = p.turns(name);
    document.documentElement.toggleAttribute('data-quiet', Boolean(one.quiet));
    p.still = true;
    p.start(one.game, one.round ?? 1, 7);
    window.__HANDS__.deal(one, turns);
  };
  p.play = (name) => {
    const [one, turns] = p.turns(name), { player } = window.__WONDER__.runtime;
    p.still = false;
    window.__HANDS__.playTo(one, turns, 240, { x: player.x, z: player.z });
    p.still = true;
  };
  p.fly = (name) => {
    const { SEA_MOMENTS, flyTo } = window.__HANDS__, { runtime } = window.__WONDER__, store = () => game.getState();
    p.still = false;
    flyTo(SEA_MOMENTS[name], {
      get: () => store().chapter.sea,
      put: (sea) => game.setState({ chapter: { stage: 'sea', sea } }),
      now: () => runtime.time,
      tick: (seconds, input) => { runtime.time += seconds; store().tickSea(runtime.time, input); },
    });
    p.still = true;
  };
  p.partyOn = (stage) => {
    const { runtime } = window.__WONDER__, party = () => game.getState().chapter.party;
    if (stage !== 'party') game.setState({ chapter: { stage: 'party', party: { ...party(), asked: true } } });
    const there = () => (stage === 'party' ? party().stage === 'missing' || party().stage === 'party' && Object.values(party().came).every((at) => at !== null && party().now - at > 7) : party().stage === stage);
    for (let left = 90 * 30; !there(); left--) {
      if (left < 0) throw new Error(`the party stays at ${party().stage}`);
      runtime.time += 1 / 30;
      game.getState().tickParty(runtime.time, { milo: runtime.player, hands: true, hopped: false, ready: p.drawn });
    }
  };
  // Time in a tune or a game goes on as it is told to here.
  const { tickTune, tickActivity, tickSea, tickParty } = game.getState();
  game.setState({
    tickSea: (now, input) => { if (!p.still) tickSea(now, input); },
    tickParty: (now, input) => { p.drawn = input.ready; if (!p.still) tickParty(now, input); },
    tickTune: (now, far) => { if (!p.still) tickTune(now, far); },
    tickActivity: (now, input) => { if (!p.still) tickActivity(now, input); },
  });
}

/** For readme-pictures.sh: which pictures each browser takes, about a dozen, with the size of its window and whether it is a touch screen. */
function perBrowser() {
  const list = (text) => (text || '').split(/[ ,]+/).filter(Boolean);
  const only = list(process.env.ONLY), groups = list(process.env.GROUPS_WANTED), [part, of] = (process.env.PART || '1/1').split('/').map(Number);
  const windows = { desktop: '1280 720 0', phone: '390 844 1', wide: '844 390 1' };
  const all = [];
  for (const [on, size] of Object.entries(windows)) {
    const wanted = PICTURES.filter((p) => p.on === on && (!only.length || only.includes(p.name)) && (!groups.length || groups.includes(p.group)));
    // A group stays together, for its pictures are mostly of one island, which is built only once.
    let browser = [];
    const done = () => { if (browser.length) all.push(`${size} ${browser.join(',')}`); browser = []; };
    for (const group of new Set(wanted.map((p) => p.group))) {
      const names = wanted.filter((p) => p.group === group).map((p) => p.name);
      if (browser.length + names.length > 14) done();
      browser.push(...names);
      // Until everybody has come to the field takes a while.
      if (/field|phone-last|wide-2/.test(group)) done();
    }
    done();
  }
  return all.filter((_, i) => i % of === part - 1);
}

if (require.main === module && process.argv[2] === 'runs') console.log(perBrowser().join('\n'));
else if (require.main === module) {
  const groups = {};
  for (const { group, on, name } of PICTURES) (groups[`${group} (${on})`] ??= []).push(name);
  for (const [group, names] of Object.entries(groups)) console.log(`${group} ${names.join(',')}`);
}
