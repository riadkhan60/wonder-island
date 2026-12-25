// The screen over the wide sea of the last chapter, at many sizes of window: does anything lie on anything else?
//
//   TOUCH=1 node tools/play/play.js tools/play/scenarios/sea-fit.js 844 390 '?debug'      with the plane's buttons
//   node tools/play/play.js tools/play/scenarios/sea-fit.js 1280 720 '?debug'             with the card of keys
//
//   SIZES=360x640,844x390,…     windows to look at (otherwise 39 of them)
//   SAFE=47                     what a notch keeps free: at both ends of a phone held sideways, at the top of one held upright
//   STATES=open,snores,…        open sea, at an island, fetching little ones, looking on, the great cloud, its eyes open
//   ROOMS=1                     also prints the room that the arrow has, from the top left corner of the window
//   SHOTS=360x640,…             pictures of these sizes: tools/play/shots/sea-fit-<state>-<size>.png
//
// The longest thing that is ever said there stands on the screen each time. Ends with an error if two parts touch, if
// one leaves the window, if something to press is small, or if the arrow has no room.
module.exports = async (page, h) => {
  const { W, until, toWorld } = require('../common')(page, h);
  const path = require('path');
  const list = (text) => (text || '').split(',').filter(Boolean);
  const sizes = (process.env.SIZES ? list(process.env.SIZES) : (
    '320x568,340x620,360x560,360x640,375x667,390x664,390x844,412x915,430x932,480x800,540x720,544x960,560x900,600x960,768x1024,820x1180,1024x1366,' +
    '568x320,640x304,640x360,667x375,740x360,800x360,844x390,896x414,932x430,800x497,800x600,832x600,960x540,1024x600,1024x768,1180x820,1280x720,1366x768,1440x900,1920x1080,700x690,690x700'
  ).split(',')).map((size) => size.split('x').map(Number));
  const states = list(process.env.STATES || 'open,snores,little,show,round,opening');
  const shots = list(process.env.SHOTS);
  // The longest of the lines he is welcomed with, and of those said on the way, at the great cloud and after it.
  const LINES = {
    open: 'Seventeen clouds are still asleep. Follow the arrow to the next!',
    snores: 'Seventeen clouds are still asleep. Follow the arrow to the next!',
    little: 'Now fetch Whiskers, Marmalade, Pumpkin, Bubbles and Dandelion!',
    show: 'It is Storybook Castle! Good morning, cloud! All aboard, everybody!',
    round: 'The biggest cloud of all! All together now: shout Hooray!',
    opening: 'The great cloud is awake! Down we go to the party!',
  };

  await W(() => {
    const { progress, settings } = window.__WONDER__;
    settings.setState({ quality: 'low' });
    progress.setState((s) => ({ progress: { ...s.progress, airfield: { ...s.progress.airfield, mission: 'complete', found: ['puff', 'gust', 'breeze', 'flit', 'drift'] } } }));
  });
  await toWorld('airfield');
  await W(() => window.__WONDER__.game.getState().takeOff('sea'));
  await until(() => { const g = window.__WONDER__.game.getState(); return g.chapter && g.chapter.stage === 'sea' && g.worldReady && g.flight === null; }, null, 60000);
  // Time stands still over the sea from here on.
  await W(() => window.__WONDER__.game.setState({ tickSea: () => {} }));

  const faults = [];
  for (const state of states) {
    await W((state) => {
      const { game } = window.__WONDER__;
      const { chapter } = game.getState();
      const { sea } = chapter;
      const aboard = { stage: 'following', up: 9, popped: [0, 0, 0, 0, 0], caught: [0, 0, 0, 0, 0], across: [0, 0, 0, 0, 0] };
      const castle = { ...sea.islands.castle, stage: state === 'little' || state === 'show' ? 'boarding' : 'asleep', popped: state === 'little' || state === 'show' ? [0, 0, 0] : [0, null, null], caught: [0, null, null, null, null] };
      const everybody = state !== 'open' && state !== 'snores';
      const islands = Object.fromEntries(Object.entries(sea.islands).map(([world, island]) => [world, world === 'castle' && !(state === 'round' || state === 'opening') ? castle : { ...island, ...(everybody ? aboard : {}) }]));
      const phase = state === 'round' ? 'round' : state === 'opening' ? 'opening' : 'flying';
      const target = phase === 'flying' ? (state === 'open' ? 'forest' : 'castle') : 'airfield';
      const plane = { ...sea.plane, x: state === 'open' ? 0 : -210, y: 14, z: 5, yaw: -Math.PI / 2 };
      game.setState({ chapter: { ...chapter, sea: { ...sea, phase, target, plane, islands, show: state === 'show' ? { kind: 'waking', world: 'castle', since: sea.now, until: Infinity, turn: 1 } : null } } });
    }, state);
    for (const [width, height] of sizes) {
      await page.setViewportSize({ width, height });
      if (process.env.SAFE) {
        await W(([notch, sideways]) => {
          for (const side of ['left', 'right', 'top', 'bottom']) {
            const at = side === 'bottom' ? 21 : (side === 'top') === !sideways ? notch : 0;
            document.documentElement.style.setProperty(`--safe-${side}`, `max(0.75rem, ${at}px)`);
          }
        }, [+process.env.SAFE, width > height]);
      }
      await h.wait(90);
      await W((line) => {
        window.__WONDER__.events.emit('sea-event', { type: 'opens' });
        return new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => {
          const span = document.querySelector('.sea__said span');
          span.textContent = line;
          if (line.length > 40) span.dataset.long = '';
          done();
        })));
      }, LINES[state]);
      const { problems, room } = await W((state) => {
        const box = (r) => ({ left: Math.round(r.left), top: Math.round(r.top), right: Math.round(r.right), bottom: Math.round(r.bottom) });
        const problems = [];
        const parts = [];
        const add = (name, selector, lip = 0) => {
          for (const one of document.querySelectorAll(selector)) {
            const r = box(one.getBoundingClientRect());
            if (r.right - r.left < 1) continue;
            parts.push({ name: name || one.getAttribute('aria-label') || one.textContent.trim(), ...r, bottom: r.bottom + lip, press: one.tagName === 'BUTTON' });
          }
        };
        add('', '.hud button', 5);
        add('the plate', '.sea__plate', 6);
        add('the words', '.sea__said span', 5);
        add('the map', '.sea__map', 4);
        add('', '.sea .drives button', 8);
        add('the keys', '.sea .hints--action', 4);
        add('Hooray', '.sea__hooray', 9);
        const space = document.querySelector('.lead-room');
        const room = space && box(space.getBoundingClientRect());
        if (room) parts.push({ name: "the arrow's room", ...room });
        for (const [i, a] of parts.entries()) {
          if (a.left < 0 || a.top < 0 || a.right > innerWidth || a.bottom > innerHeight + 1) problems.push(`${a.name} leaves the window`);
          if (a.press && Math.min(a.right - a.left, a.bottom - a.top) < 48) problems.push(`${a.name} is small`);
          for (const b of parts.slice(i + 1)) {
            const over = Math.min(a.right, b.right) - Math.max(a.left, b.left);
            const down = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
            if (over > 1 && down > 1) problems.push(`${a.name} and ${b.name} overlap by ${over}x${down}`);
          }
        }
        const wanted = { open: 'the arrow', snores: 'the arrow', little: 'the arrow' }[state];
        if (wanted && !room) problems.push('no arrow');
        // The arrow is 56 px wide and high and has 12 px more round its room; it has to be able to go some way to either side.
        if (room && (room.right - room.left < 100 || room.bottom - room.top < 40)) problems.push(`the arrow has only ${room.right - room.left}x${room.bottom - room.top}`);
        const words = document.querySelector('.sea__said span');
        const letters = parseFloat(getComputedStyle(words).fontSize);
        if (letters < 16) problems.push(`the words are small: ${letters}`);
        for (const one of document.querySelectorAll('.sea__plate, .sea__count, .sea__marks')) if (one.scrollWidth > one.clientWidth + 1) problems.push(`${one.className} is cut off`);
        const marks = [...document.querySelectorAll('.sea__marks .tally__one')].map((one) => Math.round(one.getBoundingClientRect().top));
        if (new Set(marks).size > 1) problems.push('the marks take two rows');
        return { problems, room };
      }, state);
      if (process.env.ROOMS && state === 'open') h.log(`${width}x${height} room ${JSON.stringify(room)}`);
      if (problems.length) {
        faults.push(`${state} ${width}x${height}: ${problems.join('; ')}`);
        h.log(faults[faults.length - 1]);
      }
      if (shots.includes(`${width}x${height}`)) await page.screenshot({ path: path.join(__dirname, '..', 'shots', `sea-fit-${state}-${width}x${height}.png`) });
    }
  }
  h.log(`${states.length * sizes.length} screens looked at, ${faults.length} with something wrong`);
  if (faults.length) throw new Error('something does not fit');
};
