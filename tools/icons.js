/**
 * Draws the pictures of the game for home screens from src/app/icon.svg. Run
 * it from the project's folder after that picture has changed:
 *
 *   node tools/icons.js
 */
const { readFileSync } = require('fs');
const { chromium } = require('playwright');

const icon = readFileSync('src/app/icon.svg', 'utf8');
// Phones round the corners themselves, and show what is see-through as black or white: here the picture fills its square.
const square = icon.replace(' rx="116"', '');
// Some cut it down to a circle: everything that matters stays inside the middle four fifths.
const inside = square.replace('<g id="star">', '<g id="star" transform="translate(256 256) scale(0.88) translate(-259 -258)">');

const PICTURES = [
  ['src/app/apple-icon.png', 180, square],
  ['public/icons/192.png', 192, icon],
  ['public/icons/512.png', 512, icon],
  ['public/icons/maskable-512.png', 512, inside],
];

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  for (const [path, size, picture] of PICTURES) {
    await page.setViewportSize({ width: size, height: size });
    await page.setContent(`<style>body { margin: 0 } svg { display: block; width: 100vw; height: 100vh }</style>${picture}`);
    await page.screenshot({ path, omitBackground: true });
    console.log(`${path} ${size} x ${size}`);
  }
  await browser.close();
})();
