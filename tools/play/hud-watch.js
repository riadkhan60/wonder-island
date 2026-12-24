// Keeps a copy of every different thing the game puts on the screen while a game is played, for
// `scenarios/games-fit.js` to measure on many shapes of screen. The play tool starts it when it is
// told where to put the copies:
//
//   HUD=tools/play/shots/town.json TOUCH=1 node tools/play/play.js <a scenario that plays> 390 844
//
// A copy is taken once the screen has kept its shape for a moment, so nothing is still popping up.
// Two moments have the same shape when the same buttons, cards (with or without an arrow on them)
// and pads are there with words about as long; of those, the one with the longest line said is kept.
const fs = require('fs');

/** Runs in the page: looks four times a second. */
function watch() {
  const kept = new Map();
  window.__HUD__ = kept;
  let last = '', since = 0;
  const shown = (el) => { const r = el.getBoundingClientRect(); return r.width > 1 && r.height > 1; };
  const long = (el) => Math.ceil((el.textContent || '').trim().length / 6);
  setInterval(() => {
    const overlay = document.querySelector('.activity');
    if (!overlay || document.querySelector('dialog[open]')) { last = ''; return; }
    const round = overlay.querySelector('.plate__rounds')?.getAttribute('aria-label') || '';
    const parts = [...document.querySelectorAll('.activity button, .activity__call > *, .task > *, .activity > *, .activity__foot > *, .plate > *, .hud button, .hud > *')].filter(shown);
    const shape = [overlay.dataset.game, round, ...parts.map((el) => `${el.tagName}.${typeof el.className === 'string' ? el.className : ''}${el.closest('.said') || el.querySelector('.said') ? '' : long(el)}`)].join('|');
    if (shape !== last) { last = shape; since = performance.now(); return; }
    if (performance.now() - since < 900) return;
    const said = (overlay.querySelector('.said')?.textContent || '').trim();
    const before = kept.get(shape);
    if (before && before.said.length >= said.length) return;
    const body = document.body.cloneNode(true);
    // The world is left out. A picture drawn on a card stays, empty, for the room it takes.
    body.querySelectorAll('script, canvas:not(.activity *), next-route-announcer, nextjs-portal').forEach((el) => el.remove());
    kept.set(shape, {
      game: overlay.dataset.game, round, said, width: innerWidth, height: innerHeight, touch: matchMedia('(pointer: coarse)').matches,
      page: document.documentElement.className, body: body.className, html: body.innerHTML,
    });
  }, 250);
}

module.exports = {
  start: (page) => page.addInitScript(watch),
  /** Adds what was seen to a file of copies: a run may load the page more than once, or be one of several. */
  save: async (page, file) => {
    const seen = await page.evaluate(() => [...(window.__HUD__?.values() || [])]);
    const before = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : [];
    fs.writeFileSync(file, JSON.stringify([...before, ...seen]));
    return seen.length;
  },
};
