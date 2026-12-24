// The action games' screens on hundreds of shapes of screen: does anything lie over anything else (the plate with
// the game's name, the friend's card, the words said, the buttons, pads and charts, Leave and Pause), leave the
// screen, get cut off, or come out too small for a thumb? Are the words said squeezed into a column with room at
// either side? And is the card of keys one row wherever one fits?
//
// It measures copies of the screens, kept while the games were played (see tools/play/hud-watch.js), each with the
// longest line its friend can say as well as with the one that was up. First play, then measure:
//
//   HUD=/tmp/town.json TOUCH=1 node tools/play/play.js tools/play/scenarios/<one that plays>.js 390 844 '?debug'
//   FROM=/tmp/town.json TOUCH=1 node tools/play/play.js tools/play/scenarios/games-fit.js 1280 720 '?debug'
//
//   FROM=a.json,b.json   the copies, from as many runs as you like
//   GAMES=a,b            only these games
//   PART=1/3             a share of the screens, to run several at once
//   SHOTS=4              pictures of the first faults (without the world behind them), as shots/fit-<n>.png
//   SIZES=390x844,…      only these sizes, and a picture of every screen at each (as shots/fit-<screen>-<size>.png;
//                        none with SHOTS=none)
//   PARTS=1              also where each part of the screen is, at each of those sizes
//   CSS=<file.css>       rules to try on top of the game's own, before they go into src/styles
//
// Use TOUCH=1 for copies made with TOUCH=1, and not for the others. The run ends with an error if anything is wrong.
const fs = require('fs');

// As long as the longest line each friend has: see actionWords.ts and the words files beside it.
const LONGEST = {
  // Breezy Peaks
  racing: 'Yuki said right! Next one!',
  flying: 'We\'ll come round to it again!',
  climbing: 'That\'s W. Find M!',
  herding: 'Yellow lambs go in the yellow pen!',
  // Turbo Canyon
  laps: 'Turn round and follow the arrows!',
  gates: 'That was 17. Find the glowing gate!',
  jumps: 'That\'s 80. A shorter run-up for 60!',
  parcels: 'This is north-west. Follow the arrow!',
  parking: 'That bay is 17. Find the glowing bay!',
  skittles: 'All still standing! Have another go!',
  // Builder's Town
  weighing: 'Six! Your side is heavier, so it went down. Take one off!',
  rolling: 'Set the ramp higher! Try the glowing button!',
  stacking: 'The picture has the red cylinder there. Look for the glow!',
  piping: 'Joined! Here comes the water!',
  digging: 'The bucket is empty. Follow the arrow to the sand pile!',
  bridging: 'That plank is a bit short. Look for the glowing plank!',
  // Whistle Junction
  steaming: 'Nice and slow. Next time, whistle for the crossing!',
  coupling: 'Seven are by the clock, and eight more are by the crossing!',
  stopping: 'This is 17. Hold BRAKE to back up to 15!',
  shunting: 'Eight and seven make fifteen. That is more than ten!',
  chiming: 'It says half past twelve. The train is at quarter past eleven!',
  routing: 'That plan went to halt 2. Change an arrow for halt 3!',
  // Puffin Harbour
  sailing: 'That is buoy 3. Buoy 4 is to the north-east!',
  charting: 'Start from B3 on the chart. Go two squares north. Which square is it? Sail there!',
  paying: 'Eighteen coins for the lantern. Here is twenty! Give the change!',
  sharing: 'One boat has four, and one has two. Even them up!',
  mooring: 'The row is longer than the boat. Pick some up!',
  tallying: 'How many more mackerel than starfish are there on the chart?',
  // Dewdrop Garden
  skimming: 'The rings are back over the pond. Follow the arrow!',
  planting: 'That is three rows of five. Let\'s make four rows of ten!',
  doubling: 'Seven here and eight there. Make them the same on both!',
  mirroring: 'Look at the other wing. That spot is one square higher!',
  slicing: 'The left part is bigger. Move the cutter that way!',
  drumming: 'One tap for every flower. Let\'s hear it again!',
  // Cogwheel City (whether anything lies over the game itself: city-fit.js)
  hovering: 'That was a short cut! Begin this lap at the line!',
  coding: 'Right past the mat! A fine prototype. Try fewer steps!',
  gearing: 'Look at the arrow! Which way will the last gear turn?',
  wiring: 'The paper clip lets it through! What would stop a spark?',
  beaming: 'This glass makes two beams! Wake both sisters together!',
  sifting: 'Striped, yes! But it is square, so it goes right!',
  // Storybook Castle
  galloping: 'That was a tight bend! Ease off before the next.',
  reading: 'That was between the barrel and the hay. Read it again!',
  spelling: 'One stone at a time! Hop to the next row!',
  rhyming: 'Say each word aloud. Which sounds different at the end?',
  telling: 'If this one comes at last, tap it again to hang it up!',
  shelving: 'Do two start the same? Look at their second letters!',
  // Lantern Fair
  marbling: 'The long way was quicker! It is smooth!',
  coasting: 'It can climb 5 here. This hill is 7! Tall ones first!',
  putting: 'It rolled by beside the hole. Turn the arrow to the right!',
  tossing: 'Those are the same hoops! Can you find another way?',
  wheeling: 'Follow the cabins round with your finger, and pick a face!',
  tiling: 'It would hang over the edge there. Try another place!',
  // Skylark Airfield
  zooming: 'Home in seventh place! Hooray for Milo!',
  drawing: 'Start at 12, and count on in fours! What will it be?',
  posting: 'Two parcels: one for South America, one for Antarctica!',
  spotting: 'That is the three-cornered tent. Look at the photo again!',
  landing: 'Four new planes! Which belongs between 920 and 1000?',
  balancing: 'Level! One crate at 4 holds up two, at 1 and 3!',
};
/** The longest question over the buttons at a round's end. */
const AGAIN = 'What a climb! Shall we climb again?';
const grid = (widths, heights) => widths.flatMap((width) => heights.map((height) => [width, height]));
const steps = (from, to, by) => Array.from({ length: Math.floor((to - from) / by) + 1 }, (_, i) => from + i * by);
const SIZES = [
  // Phones held upright, with and without the browser's bars, and held sideways; or, without a touch screen, small windows on a computer.
  ...(process.env.TOUCH
    ? [...grid([320, 344, 360, 375, 390, 412, 430], steps(504, 936, 24)), ...grid([568, 600, 640, 667, 693, 720, 740, 780, 800, 844, 896, 915, 932], [320, 331, 340, 360, 375, 390, 412, 430])]
    : grid([640, 700, 768, 800, 900], [420, 480, 540, 600, 660, 720, 800])),
  // Tablets held sideways with the browser's bars, and other low windows.
  ...[[700, 500], [700, 560], [760, 500], [760, 560], [840, 500], [840, 560], [910, 500], [910, 560], [960, 500], [960, 560], [1024, 500], [1024, 560], [1180, 520], [1280, 520]],
  // Small tablets, tablets, laptops and desktops.
  ...[[540, 720], [600, 960], [712, 1138], [744, 1133], [768, 954], [768, 1024], [800, 1280], [820, 1180], [834, 1112], [1024, 1292], [912, 1368]],
  ...[[960, 540], [960, 600], [1024, 600], [1024, 698], [1024, 768], [1133, 744], [1180, 820], [1280, 600], [1280, 720], [1280, 800], [1366, 657], [1366, 768], [1366, 1024], [1440, 900], [1920, 947], [1920, 1080], [2560, 1300]],
];

/** What a copy holds in a window, and what is wrong with it. `line` is put up as the friend's words. */
function look(win, line) {
  const doc = win.document;
  const said = doc.querySelector('.said');
  if (said && line) {
    let span = said.querySelector('span');
    if (!span) { span = doc.createElement('span'); said.append(span); }
    span.setAttribute('data-tone', 'oops');
    span.toggleAttribute('data-long', line.length > 40);
    span.textContent = line;
  }
  const seen = (el) => { const r = el.getBoundingClientRect(); return r.width > 1 && r.height > 1 && el.checkVisibility({ opacityProperty: true, visibilityProperty: true }); };
  const name = (el) => (el.getAttribute('aria-label') || el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 24);
  const KINDS = { plate: '.plate', card: '.activity__call > *', words: '.said span', chart: '.chart', north: '.chart__north', keys: '.activity .hints', button: '.activity button, .hud button, .controls button', shelf: '.castle-pad__shelf', stick: '.stick__base', reach: '.stick' };
  const parts = [];
  for (const [kind, where] of Object.entries(KINDS)) for (const el of doc.querySelectorAll(where)) {
    if (!seen(el)) continue;
    const r = el.getBoundingClientRect();
    parts.push({ kind, el, name: name(el), l: r.left, t: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height });
  }
  const flags = [];
  const called = (part) => (['words', 'plate', 'chart', 'north'].includes(part.kind) ? part.kind : `${part.kind} "${part.name}"`);
  for (let i = 0; i < parts.length; i++) for (let j = i + 1; j < parts.length; j++) {
    const a = parts[i], b = parts[j];
    if (a.el.contains(b.el) || b.el.contains(a.el)) continue;
    // The patch round the stick that counts as the stick cannot be seen, and only a button on it would take a thumb away from it.
    if ([a, b].some((part) => part.kind === 'reach') && ![a, b].some((part) => part.kind === 'button')) continue;
    const w = Math.min(a.r, b.r) - Math.max(a.l, b.l), high = Math.min(a.b, b.b) - Math.max(a.t, b.t);
    if (w > 1 && high > 1) flags.push(`over: ${called(a)} + ${called(b)}`);
  }
  let letters = Infinity;
  // Something to look at that has come out as a speck: how far along the round is, the album, a picture on a card.
  for (const el of doc.querySelectorAll('.activity :is(.plate__rounds li, .tally__one, .album__one, .photo__print, .clue__picture, .clue__tick, .task__face, .call__face, .clue__face)')) {
    const { width, height } = el.getBoundingClientRect();
    if (el.checkVisibility() && Math.min(width, height) < 18) flags.push(`a speck: ${el.className || 'round'} ${Math.round(width)}x${Math.round(height)}`);
  }
  for (const part of parts) {
    if (part.l < -0.75 || part.t < -0.75 || part.r > win.innerWidth + 0.75 || part.b > win.innerHeight + 0.75) flags.push(`off the screen: ${called(part)}`);
    if (part.kind === 'button' && (part.w < 43.5 || part.h < 43.5)) flags.push(`small: ${called(part)} ${Math.round(part.w)}x${Math.round(part.h)}`);
    // Words written in strokes, as the castle's are: as big as the type around them, and inside the button or the book they are on.
    for (const strokes of part.el.querySelectorAll('.lettering')) if (seen(strokes)) {
      letters = Math.min(letters, parseFloat(win.getComputedStyle(strokes).fontSize));
      const own = strokes.getBoundingClientRect(), on = (strokes.closest('.castle-pad__book, .btn') ?? part.el).getBoundingClientRect();
      if (own.left < on.left + 1 || own.right > on.right - 1 || own.top < on.top - 4 || own.bottom > on.bottom + 4) flags.push(`words out of their ${called(part)}`);
    }
    // Words that stick out of the part they are in, or are cut off by it. (A number drawn in a picture is not words to read.)
    const walk = doc.createTreeWalker(part.el, 4), written = [];
    for (let node = walk.nextNode(); node; node = walk.nextNode()) {
      const holder = node.parentElement;
      if (!node.textContent.trim() || holder.closest('.sr-only, svg') || !seen(holder)) continue;
      if (part.kind === 'chart' && holder.closest('.chart__north')) continue;
      letters = Math.min(letters, parseFloat(win.getComputedStyle(holder).fontSize));
      const span = doc.createRange();
      span.selectNodeContents(node);
      const rects = [...span.getClientRects()].filter((r) => r.width > 0.5);
      // Words of one part over other words of it. (A line is not as tall as its box: a little of that may lie over the next.)
      for (const other of written) if (rects.some((r) => other.rects.some((o) => Math.min(r.right, o.right) - Math.max(r.left, o.left) > 1.5 && Math.min(r.bottom, o.bottom) - Math.max(r.top, o.top) > 0.3 * Math.min(r.height, o.height)))) flags.push(`words over words: "${other.text}" + "${node.textContent.trim().slice(0, 24)}"`);
      written.push({ rects, text: node.textContent.trim().slice(0, 24) });
      if (rects.some((r) => r.left < part.l - 1.5 || r.right > part.r + 1.5 || r.top < part.t - 4 || r.bottom > part.b + 4)) flags.push(`words out of their ${part.kind}: "${node.textContent.trim().slice(0, 24)}"`);
    }
  }
  // What is said may take twice the lines it would take across half of the screen, and one more, but not a line for every word.
  for (const { el } of parts.filter((part) => part.kind === 'words')) {
    const span = doc.createRange();
    span.selectNodeContents(el);
    const rects = [...span.getClientRects()].filter((r) => r.width > 0.5);
    const whole = rects.reduce((sum, r) => sum + r.width, 0);
    if (rects.length > 1 + 2 * Math.ceil(whole / (win.innerWidth / 2))) flags.push('the words are squeezed into a column');
  }
  // The card of keys is one row wherever the foot of the screen, between whatever is at its sides, has room for one.
  for (const { el } of parts.filter((part) => part.kind === 'keys')) {
    const foot = el.closest('.activity__foot'), room = foot?.closest('.activity');
    // At Cogwheel City's benches it stands in the column of words at the left, and has as many rows as it needs.
    if (room?.matches('[data-bench]')) continue;
    const across = (box) => { const s = win.getComputedStyle(box); return parseFloat(s.paddingLeft) + parseFloat(s.paddingRight); };
    const items = [...el.children].filter(seen).map((item) => item.getBoundingClientRect());
    if (!room || items.length < 2 || items.every((item) => Math.abs(item.top - items[0].top) < 2)) continue;
    const row = items.reduce((sum, item) => sum + item.width, 0) + (items.length - 1) * parseFloat(win.getComputedStyle(el).columnGap) + across(el);
    if (row <= room.getBoundingClientRect().width - across(room) - across(foot) - 16) flags.push('the card of keys takes more than one row where there is room for one');
  }
  return { flags: [...new Set(flags)], letters: +letters.toFixed(1), parts: parts.map(({ el, ...rest }) => rest) };
}

module.exports = async (page, h) => {
  const wanted = process.env.GAMES?.split(',');
  const [share, shares] = (process.env.PART || '1/1').split('/').map(Number);
  // Screens of the same make from different runs are measured once: the one with the most to say.
  const byLook = new Map();
  for (const file of (process.env.FROM || '').split(',').filter(Boolean)) for (const screen of JSON.parse(fs.readFileSync(file, 'utf8'))) {
    if (wanted && !wanted.includes(screen.game)) continue;
    const look = `${screen.game} ${screen.round} ${screen.html.replace(/<p class="said".*?<\/p>/s, '').replace(/style="[^"]*"/g, '')}`;
    if (!byLook.has(look) || byLook.get(look).said.length < screen.said.length) byLook.set(look, screen);
  }
  const screens = [...byLook.values()].filter((_, i) => i % shares === share - 1);
  if (!screens.length) throw new Error('no screens to measure: give FROM=<files made with HUD=…>');
  const sizes = process.env.SIZES?.split(',').map((size) => size.split('x').map(Number)) || SIZES;

  // A page of the same site with nothing on it but a frame: the styles and letters come from the game itself.
  const styles = await page.evaluate(() => [...document.querySelectorAll('link[rel="stylesheet"], style')].map((el) => el.outerHTML).join('')) + (process.env.CSS ? `<style>${fs.readFileSync(process.env.CSS, 'utf8')}</style>` : '');
  await page.route('**/measure-the-screens', (route) => route.fulfill({ contentType: 'text/html', body: '<!doctype html><meta name="viewport" content="width=device-width"><style>body { margin: 0; background: #7fb069 } iframe { border: 0; display: block }</style>' }));
  await page.goto(new URL('/measure-the-screens', page.url()).href);
  await page.addScriptTag({ content: `window.__look = ${look}` });

  const measure = (screen, sizes, lines) => page.evaluate(async ({ screen, sizes, lines, styles }) => {
    document.querySelector('iframe')?.remove();
    const frame = document.createElement('iframe');
    const still = '<style>*, *::before, *::after { transition: none !important; animation: none !important }</style>';
    frame.srcdoc = `<!doctype html><html class="${screen.page}"><head>${styles}${still}</head><body class="${screen.body}">${screen.html}</body></html>`;
    document.body.append(frame);
    await new Promise((done) => frame.addEventListener('load', done, { once: true }));
    await frame.contentDocument.fonts.ready;
    const out = [];
    for (const [width, height] of sizes) {
      frame.style.width = `${width}px`;
      frame.style.height = `${height}px`;
      const flags = new Set();
      let letters = Infinity, parts = [];
      for (const line of lines) { const one = window.__look(frame.contentWindow, line); one.flags.forEach((flag) => flags.add(flag)); letters = Math.min(letters, one.letters); parts = one.parts; }
      out.push({ flags: [...flags], letters, parts });
    }
    return out;
  }, { screen, sizes, lines, styles });

  let wrong = 0, measured = 0, shots = 0, letters = Infinity;
  const games = {};
  for (const [n, screen] of screens.entries()) {
    const lines = [screen.said, LONGEST[screen.game], /Stop for now/.test(screen.html) ? AGAIN : ''].filter(Boolean);
    const seen = await measure(screen, sizes, lines.length ? lines : ['']);
    measured += seen.length;
    const faults = new Map();
    seen.forEach((one, i) => {
      letters = Math.min(letters, one.letters);
      if (one.flags.length) wrong++;
      for (const flag of one.flags) { const key = flag.replace(/ \d+x\d+$/, ''); faults.set(key, [...(faults.get(key) || []), sizes[i].join('x')]); }
    });
    if (process.env.PARTS && process.env.SIZES) seen.forEach((one, i) => h.log(`${screen.game}, ${screen.round}, ${sizes[i].join('x')}: ${one.parts.map((p) => `${p.kind} "${p.name.slice(0, 12)}" ${[p.l, p.t, p.r, p.b].map(Math.round).join(' ')}`).join(' | ')}`));
    games[screen.game] = games[screen.game] || { screens: 0, wrong: 0, least: { side: Infinity } };
    seen.forEach((one, i) => one.parts.filter((p) => p.kind === 'button').forEach((p) => {
      const side = Math.min(p.w, p.h);
      if (side < games[screen.game].least.side) games[screen.game].least = { side, name: p.name, size: `${Math.round(p.w)}x${Math.round(p.h)}`, at: sizes[i].join('x') };
    }));
    games[screen.game].screens++;
    games[screen.game].wrong += seen.filter((one) => one.flags.length).length;
    if (faults.size) {
      h.log(`${screen.game}, ${screen.round} (seen at ${screen.width}x${screen.height}), "${screen.said}":`);
      for (const [flag, at] of faults) h.log(`    ${flag}: ${at.length} sizes: ${at.slice(0, 6).join(' ')}${at.length > 6 ? ' … ' + at[at.length - 1] : ''}`);
    }
    const picture = async (size, as) => { await page.setViewportSize({ width: size[0], height: size[1] }); await measure(screen, [size], [LONGEST[screen.game] || screen.said || '']); await h.wait(150); await h.shot(as); };
    if (process.env.SIZES && process.env.SHOTS !== 'none') for (const size of sizes) await picture(size, `fit-${n + 1}-${screen.game}-${size.join('x')}`);
    else if (faults.size && shots < +(process.env.SHOTS || 0)) { shots++; const first = [...faults.values()][0][0].split('x').map(Number); await picture(first, `fit-${shots}`); h.log(`    picture fit-${shots}.png at ${first.join('x')}`); }
  }
  for (const [game, { screens, wrong, least }] of Object.entries(games)) h.log(`${game}: ${screens} screens, ${wrong} faulty sizes; the smallest button is "${least.name}", ${least.size} px on a ${least.at} screen`);
  h.log(`${screens.length} screens at ${sizes.length} sizes: ${measured} looked at, ${wrong} with something wrong; the smallest letters are ${letters} px`);
  if (wrong) throw new Error(`${wrong} of ${measured} with something wrong`);
};
