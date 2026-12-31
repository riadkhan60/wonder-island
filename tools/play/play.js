// Plays the running game in a headless browser and takes pictures of it.
//
//   node tools/play/play.js <scenario.js> [width] [height] [query]
//
// A scenario exports `async (page, h) => { ... }`. `page` is Playwright's page; `h` has:
//   h.shot(name)      a picture, saved as tools/play/shots/<name>.png
//   h.snap()          the game's own snapshot of where Milo is and what is going on
//   h.wait(ms)        wait
//   h.hold(key, ms)   hold a key down for a while
//   h.eval(fn, arg)   run a function in the page
//   h.log(...)        print
//
// Settings, as environment variables:
//   URL=http://localhost:3000/   where the game is served (the default)
//   TOUCH=1                      a touch screen, as on a phone
//   DSF=2                        device pixel ratio, for a picture a person will look at
//   LOGS=80                      how many lines of the page's console to print at the end
//   HUD=<file.json>              keep a copy of every screen the games show, for scenarios/games-fit.js
//   FRAME=1                      the game runs in a frame of the page that is opened (see frame-host.js)
//   LOOK=old                     the game as it was drawn before the new look; LOOK=new puts all ten upgrades on
//
// Playwright and its browser come with the cloud container: never install them.
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const hud = require('./hud-watch');

/** The game inside a frame of the page: elements and scripts are looked for in the frame, while keys, the mouse, touch and pictures go through the page. */
async function framed(page) {
  let frame = null;
  for (let i = 0; i < 100 && !frame; i++) {
    frame = page.frames().find((f) => f !== page.mainFrame() && f.url().startsWith('http')) || null;
    if (!frame) await page.waitForTimeout(100);
  }
  if (!frame) throw new Error('the frame with the game was not found');
  const ofPage = new Set(['keyboard', 'mouse', 'touchscreen', 'screenshot', 'viewportSize', 'context', 'emulateMedia', 'setViewportSize', 'bringToFront', 'on']);
  return new Proxy(frame, {
    get(target, key) {
      const source = ofPage.has(key) ? page : target;
      const value = source[key];
      return typeof value === 'function' ? value.bind(source) : value;
    },
  });
}

(async () => {
  const [scenarioFile, w = '1280', h = '720', query = ''] = process.argv.slice(2);
  if (!scenarioFile) throw new Error('usage: node tools/play/play.js <scenario.js> [width] [height] [query]');
  const touch = process.env.TOUCH === '1';
  const shots = path.join(__dirname, 'shots');
  fs.mkdirSync(shots, { recursive: true });
  // The container has no graphics card: these switches draw WebGL in software.
  const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--ignore-gpu-blocklist', '--enable-webgl'] });
  const context = await browser.newContext({ viewport: { width: +w, height: +h }, deviceScaleFactor: +(process.env.DSF || 1), hasTouch: touch, isMobile: touch });
  const page = await context.newPage();
  const logs = [];
  page.on('console', (m) => { const t = m.text(); if (!/GPU stall|THREE.Clock|deprecated parameters|React DevTools|\[HMR\]|Fast Refresh/.test(t)) logs.push(`[${m.type()}] ${t}`); });
  page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}\n${(e.stack || '').split('\n').slice(0, 6).join('\n')}`));
  page.on('requestfailed', (r) => logs.push(`[requestfailed] ${r.url()} ${r.failure()?.errorText}`));
  // The game must never talk to another site: any request that is not to this machine is reported.
  const external = new Set();
  page.on('request', (r) => { const u = new URL(r.url()); if (!['localhost', '127.0.0.1'].includes(u.hostname) && !u.hostname.endsWith('.localhost') && u.protocol.startsWith('http')) external.add(u.origin); });
  if (process.env.HUD) await hud.start(page);
  const base = process.env.URL || 'http://localhost:3000/';
  await page.goto(base + query, { waitUntil: 'load' });
  const game = process.env.FRAME === '1' ? await framed(page) : page;
  // The game's test hooks (src/game/debug/debugBridge.ts) are on in development, or with ?debug in the address.
  await game.waitForFunction(() => window.__WONDER__ && window.__WONDER__.game.getState().worldReady, null, { timeout: 120000 });
  if (process.env.LOOK) await game.evaluate((newLook) => window.__WONDER__.settings.getState().update({ graphics: { newLook, off: [] } }), process.env.LOOK !== 'old');
  const helpers = {
    shot: (name) => page.screenshot({ path: path.join(shots, name + '.png') }),
    snap: () => game.evaluate(() => window.__WONDER__.snapshot()),
    wait: (ms) => page.waitForTimeout(ms),
    hold: async (key, ms) => { await page.keyboard.down(key); await page.waitForTimeout(ms); await page.keyboard.up(key); },
    eval: (fn, arg) => game.evaluate(fn, arg),
    log: (...a) => console.log(...a),
    logs,
  };
  let failed = false;
  try {
    await require(path.resolve(scenarioFile))(game, helpers);
  } catch (e) {
    failed = true;
    console.log('SCENARIO ERROR:', e.message);
    await helpers.shot('error');
  }
  if (process.env.HUD) console.log(`${await hud.save(page, process.env.HUD)} different screens kept in ${process.env.HUD}`);
  if (logs.length) console.log('--- console ---\n' + logs.slice(0, +(process.env.LOGS || 40)).join('\n'));
  if (external.size) console.log('EXTERNAL REQUESTS:', [...external].join(', '));
  await browser.close();
  if (failed) process.exit(1);
})().catch((e) => { console.error(e); process.exit(1); });
