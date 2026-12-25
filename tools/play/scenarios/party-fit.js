// The screen at the party of the last chapter, at many sizes of window: does anything lie on anything else, and does the arrow show the way without hiding it?
//
//   TOUCH=1 node tools/play/play.js tools/play/scenarios/party-fit.js 844 390 '?debug'      with the stick and the buttons
//   node tools/play/play.js tools/play/scenarios/party-fit.js 1280 720 '?debug'             with the card of keys
//
//   SIZES=360x640,844x390,…     windows to look at (otherwise 39 of them)
//   SAFE=47                     what a notch keeps free: at both ends of a phone held sideways, at the top of one held upright
//   STATES=called,waits,…       Quinn has called; a moment later; the same beside a friend; the same with Quinn behind the camera, and to the side of Milo;
//                               Milo is missing; half way to the star; the first print; the last card
//   ROOMS=1                     also prints the room that the arrow has, from the top left corner of the window
//   SHOTS=360x640,…             pictures of these sizes: tools/play/shots/party-fit-<state>-<size>.png
//
// The longest thing that is said there stands on the screen each time, and the longest name. Ends with an error if two parts
// touch, if one leaves the window, if something to press is small, if the arrow has no room, or if it or the words stand in
// front of Milo, of Quinn or of the golden star. Where there is no room for the arrow beside them it is not there, and that
// is only right while what it leads to is in the picture: how often that is so is said at the end.
module.exports = async (page, h) => {
  const { W, until, toWorld } = require('../common')(page, h);
  const path = require('path');
  const list = (text) => (text || '').split(',').filter(Boolean);
  const sizes = (process.env.SIZES ? list(process.env.SIZES) : (
    '320x568,340x620,360x560,360x640,375x667,390x664,390x844,412x915,430x932,480x800,540x720,544x960,560x900,600x960,768x1024,820x1180,1024x1366,' +
    '568x320,640x304,640x360,667x375,740x360,800x360,844x390,896x414,932x430,800x497,800x600,832x600,960x540,1024x600,1024x768,1180x820,1280x720,1366x768,1440x900,1920x1080,700x690,690x700'
  ).split(',')).map((size) => size.split('x').map(Number));
  const shots = list(process.env.SHOTS);
  const CALL = 'Skippity-hop! Milo! Come to me for the big photograph!';
  /** Where Milo stands, looking north; what the party is doing; what is said; and what the arrow leads to. */
  const STATES = {
    called: { milo: [0, 23.5], party: { stage: 'party', near: null, calls: true }, line: CALL, to: 'quinn' },
    waits: { milo: [0, 23.5], party: { stage: 'party', near: null, calls: true }, to: 'quinn' },
    named: { milo: [-5.8, 10], party: { stage: 'party', near: 'suki', calls: true }, line: CALL, to: 'quinn', name: ["Cordelia's pony", 'from Storybook Castle'] },
    behind: { milo: [1, 27], yaw: 0, party: { stage: 'party', near: null, calls: true }, line: CALL, to: 'quinn' },
    aside: { milo: [-5, 14.6], party: { stage: 'party', near: null, calls: true }, line: CALL, to: 'quinn' },
    missing: { milo: [-0.1, 17.4], party: { stage: 'missing', near: null }, line: 'But where is Milo? Run to the golden star in the middle!', to: 'star' },
    halfway: { milo: [0, 5], party: { stage: 'missing', near: null }, line: 'Run to the golden star, Milo!', to: 'star' },
    print: { milo: [-0.1, 17.4], party: { stage: 'first', near: null } },
    end: { milo: [0, -2.4], party: { stage: 'end', near: null } },
  };
  const states = list(process.env.STATES || Object.keys(STATES).join(','));

  await page.emulateMedia({ reducedMotion: 'reduce' });
  await W(() => {
    const { progress, settings } = window.__WONDER__;
    const home = ['forest', 'snow', 'beach', 'meadow', 'valley', 'savanna', 'jungle', 'moon', 'reef', 'peaks', 'canyon', 'town', 'railway', 'harbour', 'garden', 'city', 'castle', 'funfair'];
    settings.setState({ quality: 'low' });
    progress.setState((s) => ({ progress: { ...s.progress, airfield: { ...s.progress.airfield, mission: 'complete', found: ['puff', 'gust', 'breeze', 'flit', 'drift'] }, chapter: { ...s.progress.chapter, home, photo: false } } }));
  });
  await toWorld('airfield');
  await W(() => window.__WONDER__.game.getState().takeOff('party'));
  await until(() => { const g = window.__WONDER__.game.getState(); return g.chapter && g.chapter.stage === 'party' && g.worldReady && g.flight === null && g.chapter.party.stage === 'party'; }, null, 60000);
  // Time stands still at the party from here on, and nobody is there yet: only the screen is looked at.
  await W(() => window.__WONDER__.game.setState({ tickParty: () => {} }));

  const faults = [];
  const without = [];
  for (const state of states) {
    const { milo, yaw = Math.PI, party, line, to, name } = STATES[state];
    await W(({ stage, near, calls }) => {
      const { game } = window.__WONDER__;
      const { chapter } = game.getState();
      const now = 100;
      const sheet = Object.assign(document.createElement('canvas'), { width: 1024, height: 683 });
      Object.assign(sheet.getContext('2d'), { fillStyle: '#8ab8e6' }).fillRect(0, 0, 1024, 683);
      window.__WONDER__.album.setState({ pictures: { 1: sheet, 2: sheet } });
      game.setState({ chapter: { ...chapter, party: { ...chapter.party, stage, near, now, since: now - 3, asked: null, says: calls ? now + 39 : now + 400, taken: 0 } } });
    }, party);
    // He looks that way, and so does the camera behind him: it is turned as with a finger, 0.006 radians for a pixel.
    await W(([x, z, yaw]) => {
      const { input, runtime, teleport } = window.__WONDER__;
      teleport({ x, z, yaw });
      input.cameraDragX = Math.atan2(Math.sin(runtime.camera.yaw - yaw), Math.cos(runtime.camera.yaw - yaw)) / 0.006;
    }, [...milo, yaw]);
    await h.wait(1500);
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
      await h.wait(60);
      await W(([line, name]) => {
        if (line) window.__WONDER__.events.emit('party-event', { type: 'end' });
        return new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => {
          const span = document.querySelector('.gala__said span');
          if (span && line) {
            span.textContent = line;
            if (line.length > 40) span.dataset.long = '';
          }
          const plate = document.querySelector('.gala__plate');
          if (plate && name) [plate.querySelector('b').textContent, plate.querySelector('.gala__from').textContent] = name;
          done();
        })));
      }, [line, name]);
      // The camera and the arrow come to rest.
      let was = '';
      for (let i = 0; i < 24; i++) {
        const now = await W(() => {
          const { camera, seen } = window.__WONDER__.runtime;
          const r = document.querySelector('.lead-arrow')?.getBoundingClientRect();
          return [camera.yaw, seen.x, seen.y, seen.z, innerWidth, r?.left ?? 0, r?.top ?? 0].map((v) => v.toFixed(1)).join();
        });
        if (now === was) break;
        was = now;
        await h.wait(50);
      }
      const { problems, room, steps } = await W(([state, to]) => {
        const box = (r) => ({ left: Math.round(r.left), top: Math.round(r.top), right: Math.round(r.right), bottom: Math.round(r.bottom) });
        const problems = [];
        const parts = [];
        const add = (name, selector, lip = 0) => {
          for (const one of document.querySelectorAll(selector)) {
            const r = box(one.getBoundingClientRect());
            if (r.right - r.left < 1 || getComputedStyle(one.parentElement).opacity === '0') continue;
            parts.push({ name: name || (one.getAttribute('aria-label') || one.textContent.trim()).replace(/^Sticker book.*/, 'the count'), ...r, bottom: r.bottom + lip, press: one.tagName === 'BUTTON' });
          }
        };
        const over = (a, b) => [Math.min(a.right, b.right) - Math.max(a.left, b.left), Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top)];
        const inside = (a) => a.left >= 0 && a.top >= 0 && a.right <= innerWidth && a.bottom <= innerHeight + 1;
        if (state === 'end') {
          const card = document.querySelector('.finale');
          if (!card) return { problems: ['no last card'] };
          const all = box(card.getBoundingClientRect());
          if (!inside(all)) problems.push('the card leaves the window');
          if (card.scrollHeight > card.clientHeight + 1 || card.scrollWidth > card.clientWidth + 1) problems.push(`the card is ${card.scrollWidth}x${card.scrollHeight} in ${card.clientWidth}x${card.clientHeight}`);
          for (const [name, selector] of Object.entries({ 'the title': '.finale__title', 'the photograph': '.finale__photo', 'the thanks': '.finale__thanks', 'the names': '.finale__credits', '': '.finale__back .btn' })) add(name, selector);
          for (const [i, a] of parts.entries()) {
            if (a.left < all.left || a.right > all.right || a.top < all.top || a.bottom > all.bottom) problems.push(`${a.name} leaves the card`);
            for (const b of parts.slice(i + 1)) if (Math.min(...over(a, b)) > 1) problems.push(`${a.name} and ${b.name} overlap by ${over(a, b).join('x')}`);
          }
          const [, photo, , names, back] = parts;
          if (names.bottom - names.top < 118) problems.push(`only ${names.bottom - names.top} for the names`);
          if (photo.right - photo.left < Math.min(270, 0.42 * innerWidth)) problems.push(`the photograph is only ${photo.right - photo.left} wide`);
          if (back.bottom - back.top < 48) problems.push('the button is small');
          const credits = document.querySelector('.finale__credits');
          if (credits.scrollWidth > credits.clientWidth + 1) problems.push('the names go over the side');
          for (const one of credits.querySelectorAll('.finale__one')) if (one.getBoundingClientRect().height < 44) problems.push(`${one.textContent} is small`);
          return { problems };
        }
        add('', '.hud button', 5);
        add('the name', '.gala__plate', 5);
        add('the words', '.gala__said span', 5);
        add('the stick', '.stick__base', 4);
        add('', '.pad button', 8);
        add('the keys', '.hints--play', 4);
        add('Talk', '.talk-prompt', 6);
        const print = document.querySelector('.gala__print');
        if (state === 'print') {
          if (!print) problems.push('no print');
          else {
            const r = box(print.getBoundingClientRect());
            if (!inside(r)) problems.push('the print leaves the window');
            if (r.right - r.left < 0.5 * Math.min(innerWidth, 1.5 * innerHeight)) problems.push(`the print is only ${r.right - r.left} wide`);
          }
        }
        const space = document.querySelector('.lead-room');
        const room = space && box(space.getBoundingClientRect());
        if (room) parts.push({ name: "the arrow's room", ...room });
        for (const [i, a] of parts.entries()) {
          if (!inside(a)) problems.push(`${a.name} leaves the window`);
          if (a.press && Math.min(a.right - a.left, a.bottom - a.top) < 48) problems.push(`${a.name} is small`);
          for (const b of parts.slice(i + 1)) {
            const [across, down] = over(a, b);
            if (across > 1 && down > 1) problems.push(`${a.name} and ${b.name} overlap by ${across}x${down}`);
          }
        }
        if (to && !room) problems.push('no arrow');
        if (room && (room.right - room.left < 100 || room.bottom - room.top < 40)) problems.push(`the arrow has only ${room.right - room.left}x${room.bottom - room.top}`);
        // What is to be seen: from its foot to its top, and half as wide as it is.
        const { project, runtime } = window.__WONDER__;
        const thing = (name, x, z, foot, top, half) => {
          const [low, high, side] = [project(x, foot, z), project(x, top, z), project(x + half, foot, z)];
          const across = Math.abs(side.x - low.x);
          return { name, left: low.x - across, right: low.x + across, top: high.y, bottom: low.y };
        };
        const { x, z } = runtime.view;
        const things = [thing('Milo', x, z, 1.6, 3.4, 0.45)];
        if (to === 'quinn') things.push(thing('Quinn', 2.6, 14.8, 1.6, 3.5, 0.4));
        if (to === 'star') things.push(thing('the star', 0, -2.4, 3.65, 5.95, 0.6));
        const arrow = document.querySelector('.lead-arrow');
        const signs = parts.filter(({ name }) => name === 'the words');
        let steps = false;
        if (arrow) {
          const at = box(arrow.getBoundingClientRect());
          const goal = things[1];
          const seen = goal.left > 0 && goal.right < innerWidth && goal.top > 0 && goal.bottom < innerHeight;
          steps = arrow.dataset.placed === undefined;
          if (!steps) signs.push({ name: 'the arrow', ...at });
          else if (!seen) problems.push(`no arrow, though ${goal.name} is not in the picture`);
          const where = `${arrow.dataset.way} at ${at.left},${at.top}; ${goal.name} ${Math.round(goal.left)}–${Math.round(goal.right)}, ${Math.round(goal.top)}–${Math.round(goal.bottom)}`;
          if (seen && !steps && arrow.dataset.way === 'down' && at.bottom > goal.top + 4) problems.push(`the arrow points past it: ${where}`);
          if (seen && !steps && arrow.dataset.way === 'up' && at.top < goal.bottom - 4) problems.push(`the arrow points up beside it: ${where}`);
        }
        for (const sign of signs) for (const one of things) {
          const [across, down] = over(sign, one);
          if (across > 4 && down > 4) problems.push(`${sign.name} in front of ${one.name} by ${Math.round(across)}x${Math.round(down)}`);
        }
        const words = document.querySelector('.gala__said span');
        if (words && parseFloat(getComputedStyle(words).fontSize) < 16) problems.push('the words are small');
        for (const one of document.querySelectorAll('.gala__plate, .gala__who, .gala__from, .gala__who b')) if (one.scrollWidth > one.clientWidth + 1 && getComputedStyle(one).display !== 'inline') problems.push(`${one.className || 'the name'} is cut off`);
        return { problems, room, steps };
      }, [state, to]);
      if (steps) without.push(`${state} ${width}x${height}`);
      if (process.env.ROOMS && room) h.log(`${state} ${width}x${height} room ${JSON.stringify(room)}`);
      if (problems.length) {
        faults.push(`${state} ${width}x${height}: ${problems.join('; ')}`);
        h.log(faults[faults.length - 1]);
      }
      if (shots.includes(`${width}x${height}`)) await page.screenshot({ path: path.join(__dirname, '..', 'shots', `party-fit-${state}-${width}x${height}.png`) });
    }
  }
  if (without.length) h.log(`no room for the arrow, with what it leads to in the picture: ${without.join(', ')}`);
  h.log(`${states.length * sizes.length} screens looked at, ${faults.length} with something wrong`);
  if (faults.length) throw new Error('something does not fit');
};
