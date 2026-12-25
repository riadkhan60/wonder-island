// The balloon's card at thousands of screen sizes: is every place in view, big enough to press, and are its words whole?
//
//   node tools/play/play.js tools/play/scenarios/balloon-card.js 1280 720 '?debug'
//
//   STATES=closed,part,most,all,rescue,done,field    how far the child has got (all seven unless told otherwise): from no
//                                       star at all, over every world open and half the friends fetched in the last
//                                       chapter, to everything there is and Friendship Field open
//   WORLD=moon                          the world Milo is in (the first unless told otherwise)
//   ALL=1                               prints every size and not only the ones with something wrong
//   SIZES=844x390,360x640               a picture at each of these sizes instead: tools/play/shots/card-<state>-<size>.png
//                                       (with TOUCH=1 DSF=2 for a phone's)
//   CSS=<file.css>                      rules to try on top of the game's own, before they go into src/styles
//   NOTCH=1                             the phones with a notch or an island at the side instead, held sideways, with and
//                                       without the browser's bars: is anything on the card under it?
//
// The card is opened in the game and copied, as the game drew it, into a frame with the same styles; the frame is what
// takes all the sizes, which is a hundred times faster than the window. A few sizes are measured in the game as well,
// and have to come out the same. Ends with an error if anything is wrong at any size.
const range = (from, to, step) => Array.from({ length: Math.floor((to - from) / step) + 1 }, (_, i) => from + i * step);
const grid = (widths, heights) => widths.flatMap((width) => heights.map((height) => [width, height]));
const SIZES = [
  // Phones held upright, from a folding phone's outer screen up, with and without the browser's bars; then tablets.
  ...grid([280, 300, 320, 336, 344, 360, 375, 384, 390, 393, 412, 430, 480], range(480, 1000, 10)),
  ...grid([540, 575, 577, 600, 712, 744, 768, 800, 820, 834, 912, 1024], range(720, 1400, 40)),
  // Phones held sideways, down to an old small one with the browser's bars showing.
  ...grid([480, 533, 568, 600, 632, 640, 667, 693, 720, 740, 780, 800, 844, 896, 915, 932, 1000], range(280, 470, 8)),
  // Windows: every shape in between, up to a big screen.
  ...grid([480, 520, 560, 600, 640, 700, 760, 820, 900, 1000], range(480, 760, 14)),
  ...grid([1024, 1100, 1180, 1280, 1366, 1440, 1600, 1920, 2560], range(470, 1440, 30)),
];
// The phones with something at the side of the screen when held sideways, and how far in from both sides it is safe to draw.
const NOTCHED = [[812, 375, 44], [844, 390, 47], [852, 393, 59], [874, 402, 62], [896, 414, 48], [926, 428, 47], [932, 430, 59], [956, 440, 62]]
  .flatMap(([width, height, side]) => [0, 32, 50, 82].map((bars) => [width, height - bars, side]));
// The same few in the game itself.
const CHECKS = [[320, 568], [360, 640], [390, 844], [568, 320], [667, 331], [844, 390], [768, 1024], [1280, 720]];

/** What is wrong with the card in a window, and how big its smallest place and its smallest letters are. With a notch, that far in from both `sides` is no place for the card. */
function look(win, placeCount, sides = 0) {
  const root = win.document.querySelector('dialog[open]');
  if (!root) return { problems: ['the card is not open'] };
  for (const side of ['left', 'right']) {
    if (sides) win.document.documentElement.style.setProperty(`--safe-${side}`, `max(0.75rem, ${sides}px)`);
    else win.document.documentElement.style.removeProperty(`--safe-${side}`);
  }
  const problems = new Set();
  const within = (a, b, slack = 0.75) => a.left >= b.left - slack && a.right <= b.right + slack && a.top >= b.top - slack && a.bottom <= b.bottom + slack;
  const over = (a, b) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1.5 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1.5;
  const screen = { left: sides, top: 0, right: win.innerWidth - sides, bottom: win.innerHeight };
  const shown = (el) => el.getClientRects().length > 0 && el.getBoundingClientRect().width > 2;
  const name = (el) => (el.closest('.world')?.querySelector('.world__name')?.textContent || el.textContent).trim();
  if (!within(root.getBoundingClientRect(), screen)) problems.add('the card reaches past the screen');
  const body = root.querySelector('.sheet__body');
  const view = body.getBoundingClientRect();
  if (body.scrollHeight > body.clientHeight + 1) problems.add(`the card scrolls by ${body.scrollHeight - body.clientHeight}`);
  if (body.scrollWidth > body.clientWidth + 1) problems.add('the card scrolls sideways');

  const worlds = [...root.querySelectorAll('.world')];
  if (worlds.length !== placeCount) problems.add(`${worlds.length} places on the card`);
  const places = worlds.map((world) => world.getBoundingClientRect());
  let letters = Infinity, lines = 0;
  worlds.forEach((world, at) => {
    const place = places[at];
    if (!within(place, screen) || !within(place, view)) problems.add(`out of view: ${name(world)}`);
    if (places.some((other, i) => i !== at && over(place, other))) problems.add(`over another world: ${name(world)}`);
    // Every word that can be seen, as it is drawn: whole, in its place, and with nothing else over it.
    const words = [];
    const walk = win.document.createTreeWalker(world, 4);
    for (let node = walk.nextNode(); node; node = walk.nextNode()) {
      const holder = node.parentElement;
      if (!node.textContent.trim() || holder.closest('.sr-only') || !shown(holder)) continue;
      const span = win.document.createRange();
      span.selectNodeContents(node);
      const rects = [...span.getClientRects()].filter((r) => r.width > 0.5);
      words.push({ text: node.textContent.trim(), rects, holder });
      letters = Math.min(letters, parseFloat(win.getComputedStyle(holder).fontSize));
      if (holder.closest('.world__name')) lines = Math.max(lines, new Set(rects.map((r) => Math.round(r.top))).size);
      if (rects.some((r) => !within(r, place))) problems.add(`words outside their place: "${node.textContent.trim()}"`);
    }
    const labels = [...world.querySelectorAll('.world__stars, .world__need, .world__stay, .world__milo')].filter(shown);
    const called = (label) => label.className.split(' ').pop();
    for (const label of labels) {
      const part = label.getBoundingClientRect();
      if (!within(part, place)) problems.add(`outside its place: ${called(label)} of ${name(world)}`);
      for (const { text, rects, holder } of words) if (!label.contains(holder) && rects.some((r) => over(part, r))) problems.add(`${called(label)} lies over "${text}"`);
      for (const other of labels) if (label !== other && over(part, other.getBoundingClientRect())) problems.add(`one over the other in ${name(world)}: ${called(label)}, ${called(other)}`);
    }
    const picture = world.querySelector('.world__picture')?.getBoundingClientRect();
    if (!picture || Math.min(picture.width, picture.height) < 26) problems.add(`no picture to see: ${name(world)}, ${picture && Math.round(picture.height)} px`);
  });
  if (letters < 12) problems.add(`letters of ${letters} px`);
  if (lines > 2) problems.add(`a name on ${lines} lines`);

  let ways = 0;
  for (const button of root.querySelectorAll('button')) {
    if (!shown(button)) continue;
    const b = button.getBoundingClientRect();
    const least = button.closest('.world') ? 60 : 44;
    if (b.width < least || b.height < least) problems.add(`too small to press: ${Math.round(b.width)}x${Math.round(b.height)} ${name(button)}`);
    if (within(b, screen) && (within(b, view) || !button.closest('.sheet__body')) && button.value === 'stay') ways++;
    if (!within(b, screen)) problems.add(`a button off the screen: ${name(button)}`);
  }
  if (!ways) problems.add('no way out in view');
  return {
    problems: [...problems],
    wide: Math.round(Math.min(...places.map((place) => place.width))),
    high: Math.round(Math.min(...places.map((place) => place.height))),
    letters: +letters.toFixed(1),
    row: places.filter((place) => Math.abs(place.top - places[0].top) < 2).length,
    spare: Math.round(win.innerHeight - root.getBoundingClientRect().height),
  };
}

module.exports = async (page, h) => {
  const pictures = process.env.SIZES?.split(',').map((size) => size.split('x').map(Number));
  const states = (process.env.STATES || 'closed,part,most,all,rescue,done,field').split(',');
  await page.addScriptTag({ content: `window.__lookAtCard = ${look}` });
  if (process.env.CSS) await page.addStyleTag({ content: require('fs').readFileSync(process.env.CSS, 'utf8') });
  await page.evaluate(() => window.__WONDER__.settings.getState().update({ quality: 'low', voice: false, musicOn: false, soundOn: false, openWorlds: false }));
  await page.evaluate(() => window.__WONDER__.progress.getState().reset());
  if (process.env.WORLD) {
    await page.evaluate((world) => window.__WONDER__.progress.getState().travel(world), process.env.WORLD);
    await page.waitForFunction((world) => window.__WONDER__.world.id === world && window.__WONDER__.game.getState().worldReady, process.env.WORLD, { timeout: 180000 });
  }
  await h.wait(1500);

  /** Finds so many stars, world after world from the first; brings so many islands to the party, once Suki's gliders are home; and with the photograph taken opens so many flower pictures. */
  const find = (count, islands, pictures) => page.evaluate(([count, islands, pictures]) => {
    const { worlds, progress } = window.__WONDER__;
    let left = count;
    progress.getState().apply((before) => {
      const after = { ...before };
      for (const world of worlds) {
        const here = Math.min(left, world.stars.length);
        left -= here;
        after[world.id] = { ...before[world.id], stars: world.stars.slice(0, here).map((star) => star.id) };
      }
      const last = worlds[worlds.length - 1];
      if (islands) after[last.id] = { ...after[last.id], mission: 'complete', found: last.mission.littleOnes.map((little) => little.id) };
      return { ...after, chapter: { home: worlds.slice(0, islands).map((world) => world.id), photo: pictures !== null, field: { ...before.chapter.field, pictures: pictures ?? 0 } } };
    });
  }, [count, islands, pictures]);
  const last = await page.evaluate(() => Math.max(...window.__WONDER__.worlds.map((world) => world.unlockStars)));
  const found = { closed: 0, part: 40, most: last - 15, all: last, rescue: last, done: 9999, field: 9999 };
  const fetched = { rescue: 10, done: 18, field: 18 };
  /** Every world has a place on the card, and so have the Big Rescue and Friendship Field. */
  const places = await page.evaluate(() => window.__WONDER__.worlds.length + 2);

  /** The card at one size of the window itself. */
  const inGame = async ([width, height]) => {
    await page.setViewportSize({ width, height });
    await h.wait(pictures ? 700 : 350);
    return page.evaluate((places) => window.__lookAtCard(window, places), places);
  };
  /** The card, copied into a frame, at every size. */
  const inFrame = (sizes) => page.evaluate(async ([sizes, places]) => {
    const frame = document.createElement('iframe');
    frame.style.cssText = 'position: fixed; inset: 0 auto auto 0; border: 0; visibility: hidden';
    const styles = [...document.querySelectorAll('link[rel="stylesheet"], style')].map((el) => el.outerHTML).join('');
    const still = '<style>*, *::before, *::after, *::backdrop { transition: none !important; animation: none !important }</style>';
    const card = document.querySelector('dialog[open]').cloneNode(true);
    card.removeAttribute('open');
    frame.srcdoc = `<!doctype html><html class="${document.documentElement.className}"><head>${styles}${still}</head><body class="${document.body.className}">${card.outerHTML}</body></html>`;
    document.body.append(frame);
    await new Promise((done) => frame.addEventListener('load', done, { once: true }));
    frame.contentDocument.querySelector('dialog').showModal();
    await frame.contentDocument.fonts.ready;
    await new Promise((done) => setTimeout(done, 200));
    const seen = sizes.map(([width, height, sides]) => {
      frame.style.width = `${width}px`;
      frame.style.height = `${height}px`;
      return window.__lookAtCard(frame.contentWindow, places, sides);
    });
    frame.remove();
    return seen;
  }, [sizes, places]);

  let wrong = 0, measured = 0;
  const least = { wide: Infinity, high: Infinity, letters: Infinity };
  const tell = (state, [width, height], seen) => `${state} ${width}x${height}: places ${seen.wide}x${seen.high}, ${seen.row} to a row, letters ${seen.letters}, ${seen.spare} px to spare${seen.problems.length ? `\n    ${seen.problems.slice(0, 6).join('\n    ')}${seen.problems.length > 6 ? `\n    and ${seen.problems.length - 6} more` : ''}` : ''}`;
  const note = (state, size, seen) => {
    measured++;
    for (const key of Object.keys(least)) least[key] = Math.min(least[key], seen[key]);
    if (seen.problems.length) wrong++;
    if (seen.problems.length || pictures || process.env.ALL === '1') h.log(tell(state, size, seen));
  };
  for (const state of states) {
    await page.setViewportSize({ width: 1280, height: 720 });
    await find(found[state], fetched[state] ?? 0, state === 'field' ? 12 : null);
    await h.wait(300);
    await page.getByRole('button', { name: 'Worlds' }).click({ force: true });
    await h.wait(900);
    if (pictures) {
      for (const size of pictures) {
        note(state, size, await inGame(size));
        await h.shot(`card-${state}-${size.join('x')}`);
      }
    } else {
      const sizes = process.env.NOTCH === '1' ? NOTCHED : SIZES;
      (await inFrame(sizes)).forEach((seen, i) => note(state, sizes[i], seen));
      const checks = sizes === SIZES && (state === 'part' || states.length === 1) ? CHECKS : [];
      const frame = await inFrame(checks);
      for (const [i, size] of checks.entries()) {
        const game = await inGame(size);
        if (JSON.stringify(game) === JSON.stringify(frame[i])) continue;
        wrong++;
        h.log(`the frame and the game differ:\n  frame ${tell(state, size, frame[i])}\n  game  ${tell(state, size, game)}`);
      }
    }
    await page.setViewportSize({ width: 1280, height: 720 });
    await h.wait(200);
    await page.keyboard.press('Escape');
    await h.wait(600);
  }
  h.log(`${measured} looked at, ${wrong} with something wrong; the narrowest place is ${least.wide} px wide, the lowest ${least.high} px high, the smallest letters ${least.letters} px`);
  if (wrong) throw new Error(`the balloon's card is wrong at ${wrong} of ${measured} sizes`);
};
