// Races the Hover Cup in Cogwheel City from the grid to the finish, on real key presses, with pictures on the way.
//
//   ROUND=1 node tools/play/play.js tools/play/scenarios/city-race.js 1280 720
//
// A driver in the page works out which arrow keys a child would hold to follow the road (city-course.json: the quick
// way round, a metre at a time) and presses them through the game's own key listener. BOLD says how hard it drives
// (1 unless given; 0.6 is a careful child), HOP=0 leaves the canal to be floated through and HOP=early presses Hop
// once, as soon as the canal is called, AIR=-1 (or 1) holds the wheel hard over to the left (or right) all the time that
// Milo is in the air, FOUND=5 has so many joeys found, TAP=1 (with TOUCH=1) holds the wheel and the
// pedals on the screen instead of keys, EVERY is the seconds between two lines in the log (4), MOMENTS which pictures
// are taken, and ONLY=1 stops when they are, QUALITY sets the graphics, and NAME what the pictures are called (race).
const { line, edge } = require('./city-course.json');
module.exports = async (page, h) => {
  const { toWorld, start, W } = require('../common')(page, h);
  await W((quality) => window.__WONDER__.settings.setState({ quality }), process.env.QUALITY || 'high');
  await toWorld('city');
  await W((found) => {
    const { progress } = window.__WONDER__;
    const s = progress.getState();
    progress.setState({ progress: { ...s.progress, city: { ...s.progress.city, found: ['widget', 'gadget', 'gizmo', 'sprocket', 'rivet'].slice(0, found), mission: found === 5 ? 'complete' : 'active' } } });
  }, Number(process.env.FOUND ?? 5));
  await W(({ line: L, edge: E, bold, hops, round, tap, air }) => {
    const { game, progress } = window.__WONDER__;
    progress.getState().apply((all) => ({ ...all, city: { ...all.city, puzzles: { ...all.city.puzzles, hovering: round - 1 } } }));
    const N = L.length;
    const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
    const along = (i) => { const a = L[(i - 1 + N) % N], b = L[(i + 1) % N]; return Math.atan2(b[0] - a[0], b[1] - a[1]); };
    const CODES = { left: 'ArrowLeft', right: 'ArrowRight', up: 'ArrowUp', down: 'ArrowDown', hop: 'Space' };
    const held = {};
    const key = (name, down) => {
      if (!!held[name] === down) return;
      held[name] = down;
      window.__held = Object.keys(held).filter((one) => held[one]);
      if (tap) return;
      (document.activeElement || document.body).dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { code: CODES[name], key: CODES[name], bubbles: true, cancelable: true }));
    };
    const keys = (x, y, hop) => { key('left', x < -0.2); key('right', x > 0.2); key('up', y > 0.3); key('down', y < -0.3); key('hop', !!hop); };
    window.__seen = { places: [], hops: 0, laps: 0 };
    setInterval(() => {
      const a = game.getState().activity;
      if (!a || a.id !== 'hovering' || a.status !== 'playing' || a.game.state.phase !== 'race') { keys(0, 0); return; }
      const s = a.game.state, { racer, near } = s.milo;
      const at = Math.round(near.along);
      const aim = L[(at + Math.round(6 + 0.5 * Math.max(0, racer.speed))) % N];
      const x = air && racer.airborne ? air : Math.max(-1, Math.min(1, -2.4 * wrap(Math.atan2(aim[0] - racer.x, aim[1] - racer.z) - racer.yaw)));
      const bend = Math.max(...[8, 18, 28].map((m) => Math.abs(wrap(along((at + m) % N) - along(at)))));
      const want = bold * (bend > 1.1 ? 11 : bend > 0.6 ? 13 : 22);
      const toEdge = E - near.along;
      const hop = hops === 'early' ? toEdge > 55 && toEdge < 71 && !racer.waits : hops !== '0' && toEdge > 0 && toEdge < racer.speed * 1.2;
      if (hop && !held.hop) window.__seen.hops++;
      keys(x, racer.speed < want - 0.5 ? 1 : racer.speed > want + 2 ? -1 : 0, hop);
      window.__seen.places.push(s.place);
    }, 40);
  }, { line, edge, bold: +(process.env.BOLD || 1), hops: process.env.HOP || 'late', round: +(process.env.ROUND || 1), tap: !!process.env.TAP, air: +(process.env.AIR || 0) });
  await start('hovering');
  // Fingers on the wheel and the pedals, wherever they are on this screen.
  const hold = process.env.TAP ? await require('../fingers')(page, { left: '.steer--left', right: '.steer--right', up: '.pedal--go', down: '.pedal--brake', hop: '.hover-hop' }) : null;
  const every = Number(process.env.EVERY || 4) * 1000;
  const look = () => W(() => {
    const a = window.__WONDER__.game.getState().activity;
    if (!a) return null;
    const s = a.game.state, { racer, near, far } = s.milo;
    return { status: a.status, phase: s.phase, place: s.place, lap: s.lap, laps: s.laps, clock: +s.clock.toFixed(1), since: +(s.clock - s.since).toFixed(1), speed: +racer.speed.toFixed(1), along: +near.along.toFixed(0), air: racer.airborne, kept: racer.waits, boost: racer.boost > 0, rivals: s.rivals.map((r) => `${r.id} ${(r.far - far).toFixed(0)}`).join(', ') };
  });
  const prefix = process.env.NAME || 'race';
  // The moments worth a picture, each once: MOMENTS=grid,off,boost,hop,wet,finish takes only those (finish is a row of six).
  const wanted = (process.env.MOMENTS || 'grid,off,boost,hop,wet,lap,finish').split(',');
  const is = {
    grid: (s) => s.phase === 'ready' && s.clock > 1.2,
    call: (s) => s.along > edge - 74 && s.along < edge && !s.kept,
    kept: (s) => s.kept && s.along > edge - 45,
    off: (s) => s.phase === 'race' && s.clock > 4.2,
    boost: (s) => s.boost && s.lap > 0,
    hop: (s) => s.air && s.along > edge,
    over: (s) => s.air && s.along > edge + 7,
    land: (s) => !s.air && s.along > edge + 10 && s.along < edge + 30,
    wet: (s) => !s.air && s.along > edge + 4 && s.along < edge + 10,
    lap: (s) => s.lap > 1,
  };
  const taken = new Set();
  const began = Date.now();
  let last = -Infinity, rows = 0, most = { calls: 0, triangles: 0 };
  while (Date.now() - began < 270000) {
    const s = await look();
    if (!s) break;
    for (const name of wanted) if (is[name] && !taken.has(name) && is[name](s)) { taken.add(name); await h.shot(`${prefix}-${name}`); }
    if (s.phase === 'finish' && wanted.includes('finish') && rows < 6 && s.since > rows * 0.9) h.log('finish', rows, JSON.stringify(s)), await h.shot(`${prefix}-finish-${rows++}`);
    const { drawCalls, triangles } = await W(() => window.__WONDER__.stats());
    most = { calls: Math.max(most.calls, drawCalls), triangles: Math.max(most.triangles, triangles) };
    if (Date.now() - last > every) { last = Date.now(); h.log(JSON.stringify(s), drawCalls, triangles); }
    if (s.status !== 'playing' || (process.env.ONLY && taken.size === wanted.length)) break;
    if (hold) await hold((await W(() => window.__held)) || []);
    await h.wait(hold ? 20 : 60);
  }
  h.log('end', JSON.stringify(most), JSON.stringify(await W(() => ({ places: [...new Set(window.__seen.places)], hops: window.__seen.hops, puzzles: window.__WONDER__.progress.getState().progress.city.puzzles }))));
  await h.wait(600);
  await h.shot(`${prefix}-end`);
};
