// Cogwheel City's benches on many shapes of screen: is the part of the screen that the camera frames a game to
// (SCREEN in src/components/canvas/worlds/city/stage.ts) really free of the plate, the friend's card, the words
// said and the buttons (src/styles/city.css)? The longest line each friend has is put up for it.
//
// It measures copies of the screens, as games-fit.js does, which looks for everything else that can be wrong with
// them. First play, then measure:
//
//   HUD=/tmp/city.json TOUCH=1 GAMES=coding,gearing,wiring,beaming,sifting node tools/play/play.js tools/play/scenarios/city-games.js 640 360
//   FROM=/tmp/city.json TOUCH=1 node tools/play/play.js tools/play/scenarios/city-fit.js 1280 720
//
//   FROM=a.json,b.json   the copies, from as many runs as you like
//   SIZES=390x844,…      only these sizes, and where everything ends at each of them
const fs = require('fs');
const path = require('path');

const LONGEST = {
  coding: 'Right past the mat! A fine prototype. Try fewer steps!',
  gearing: 'Look at the arrow! Which way will the last gear turn?',
  wiring: 'The paper clip lets it through! What would stop a spark?',
  beaming: 'This glass makes two beams! Wake both sisters together!',
  sifting: 'Striped, yes! But it is square, so it goes right!',
};
/** The games with two rows of buttons on a phone held upright: ROWS in play.ts. */
const TWO_ROWS = ['coding', 'gearing'];
const PHONES = [[320, 568], [344, 882], [360, 560], [360, 640], [360, 800], [375, 667], [390, 844], [412, 915], [430, 932]];
const SIZES = [
  ...PHONES,
  ...PHONES.map(([w, h]) => [h, w]),
  ...[[600, 960], [744, 1133], [768, 1024], [820, 1180], [1024, 1366], [960, 540], [1024, 600], [1024, 768], [1180, 820], [1280, 600], [1280, 720], [1366, 657], [1366, 768], [1440, 900], [1920, 1080]],
];

/** The measures the camera reckons with, out of its own file. */
const SCREEN = (() => {
  const source = fs.readFileSync(path.join(__dirname, '../../../src/components/canvas/worlds/city/stage.ts'), 'utf8');
  const [, literal] = /export const SCREEN = (\{[^]*?\n\}) as const;/.exec(source);
  return new Function(`return ${literal}`)();
})();
/** The part of the screen a game has, in pixels: stageOf in the same file. */
function stage(width, height, rows) {
  const { edge, words, short, wide, upright } = SCREEN;
  if (width >= height) {
    const { top, foot } = height > short ? wide.tall : wide.short;
    return { left: edge + Math.max(words.least, Math.min(words.most, width * words.share)) + words.gap, top, bottom: height - foot };
  }
  return { left: 0, top: width >= upright.big ? upright.underPlate : upright.top, bottom: height - upright.foot[rows] };
}

module.exports = async (page, h) => {
  const seen = new Map();
  for (const file of (process.env.FROM || '').split(',').filter(Boolean)) for (const screen of JSON.parse(fs.readFileSync(file, 'utf8'))) {
    if (!LONGEST[screen.game] || !/city-pad/.test(screen.html)) continue;
    const look = `${screen.game} ${screen.round} ${(screen.html.match(/<(button|li)[^>]*class="[^"]*city[^"]*"/g) || []).length} ${/class="task"/.test(screen.html)}`;
    if (!seen.has(look)) seen.set(look, screen);
  }
  if (!seen.size) throw new Error('no screens to measure: give FROM=<files made with HUD=…>');
  const sizes = process.env.SIZES?.split(',').map((size) => size.split('x').map(Number)) || SIZES;
  const styles = await page.evaluate(() => [...document.querySelectorAll('link[rel="stylesheet"], style')].map((el) => el.outerHTML).join(''));
  await page.route('**/measure-the-screens', (route) => route.fulfill({ contentType: 'text/html', body: '<!doctype html><meta name="viewport" content="width=device-width"><style>body { margin: 0 } iframe { border: 0; display: block }</style>' }));
  await page.goto(new URL('/measure-the-screens', page.url()).href);
  let wrong = 0, measured = 0;
  for (const screen of seen.values()) {
    const found = await page.evaluate(async ({ screen, sizes, styles, line }) => {
      document.querySelector('iframe')?.remove();
      const frame = document.createElement('iframe');
      frame.srcdoc = `<!doctype html><html class="${screen.page}"><head>${styles}<style>*, *::before, *::after { transition: none !important; animation: none !important }</style></head><body class="${screen.body}">${screen.html}</body></html>`;
      document.body.append(frame);
      await new Promise((done) => frame.addEventListener('load', done, { once: true }));
      await frame.contentDocument.fonts.ready;
      const doc = frame.contentDocument;
      const said = doc.querySelector('.said');
      said.innerHTML = '<span data-tone="oops"></span>';
      said.firstChild.textContent = line;
      said.firstChild.toggleAttribute('data-long', line.length > 40);
      const box = (where) => {
        const rects = [...doc.querySelectorAll(where)].map((el) => el.getBoundingClientRect()).filter((r) => r.width > 1 && r.height > 1);
        return rects.length ? { l: Math.min(...rects.map((r) => r.left)), t: Math.min(...rects.map((r) => r.top)), r: Math.max(...rects.map((r) => r.right)), b: Math.max(...rects.map((r) => r.bottom)) } : null;
      };
      return sizes.map(([width, height]) => {
        frame.style.width = `${width}px`;
        frame.style.height = `${height}px`;
        return { plate: box('.plate'), words: box('.activity__call > *, .said span'), buttons: box('.city-pad .btn, .city-pad__row') };
      });
    }, { screen, sizes, styles, line: LONGEST[screen.game] });
    const faults = [];
    found.forEach(({ plate, words, buttons }, i) => {
      const [width, height] = sizes[i];
      const free = stage(width, height, TWO_ROWS.includes(screen.game) ? 2 : 1);
      const wide = width >= height;
      const over = {
        plate: plate.b - free.top,
        // Beside the game on a wide screen, and above it on one held upright.
        words: wide ? words.r - free.left : words.b - free.top,
        'words down to the buttons': wide ? words.b - buttons.t : -1,
        buttons: free.bottom - buttons.t,
      };
      measured++;
      const bad = Object.entries(over).filter(([, by]) => by > 1);
      if (bad.length) { wrong++; faults.push(`${width}x${height} ${bad.map(([what, by]) => `${what} +${Math.round(by)}`).join(', ')}`); }
      if (process.env.SIZES) h.log(`${screen.game} ${screen.round} ${width}x${height}: room`, JSON.stringify(Object.fromEntries(Object.entries(over).map(([what, by]) => [what, -Math.round(by)]))));
    });
    if (faults.length) h.log(`${screen.game}, ${screen.round}: over the game by so many pixels at ${faults.length} sizes: ${faults.slice(0, 7).join(' | ')}`);
  }
  h.log(`${seen.size} screens at ${sizes.length} sizes: ${measured} measured, ${wrong} with something over the game`);
  if (wrong) throw new Error(`${wrong} of ${measured} with something over the game`);
};
