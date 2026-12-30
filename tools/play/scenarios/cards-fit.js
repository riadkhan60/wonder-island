// The cards that interrupt the game, one after another at many sizes of window: is every button on the screen, whole
// and with room to press it, does nothing hang over an edge, and does the game stay dimmed where one card follows
// another?
//
//   node tools/play/play.js tools/play/scenarios/cards-fit.js 844 390 '?debug'
//
//   SIZES=640x300,844x331        other sizes than the usual ones
//   ONLY=champion,settings       only these cards
//   SHOTS=1                      a picture of every card at every size: tools/play/shots/card-<card>-<size>.png
//                                (without it only of those with a fault)
//
// Ends with an error if a button is cut off or too small, or if a card is wider or taller than the window.
const USUAL = '640x300,667x331,740x304,780x304,844x331,844x390,320x480,360x640,390x664,412x915,768x1024,1024x600,1280x720';

module.exports = async (page, h) => {
  const { W, until } = require('../common')(page, h);
  const sizes = (process.env.SIZES || USUAL).split(',').map((size) => size.split('x').map(Number));
  await W(() => window.__WONDER__.settings.getState().update({ quality: 'low', voice: false, music: false, sound: 0 }));
  await until(() => window.__WONDER__.game.getState().worldReady, null, 120000);

  // Each card, and how to have it up. The celebrations are what the game itself would queue for these rewards.
  const party = (celebration) => W((c) => window.__WONDER__.game.setState({ panel: null, phase: 'playing', celebrations: [{ badges: [], ...c, id: Math.random() }] }), celebration);
  const panel = (name, phase = 'menu') => W((p) => window.__WONDER__.game.setState({ celebrations: [], panel: p.name, phase: p.phase }), { name, phase });
  const CARDS = {
    sticker: () => party({ kind: 'badge', title: 'New sticker!', subtitle: 'Bridge Builder: You mended the rainbow bridge.', badges: ['bridge-builder', 'first-star'] }),
    level: () => party({ kind: 'level-up', title: 'Level 104!', subtitle: 'You are a Hero of Skylark Airfield now!', level: { level: 104, title: 'Hero of Skylark Airfield' }, badges: ['bridge-builder', 'first-star'] }),
    champion: () => party({ kind: 'world-complete', world: 'snow', title: 'Snowflake Hills Champion!', subtitle: 'You found every star, helped every friend and finished every game here. Wonderful!', badges: ['snow-champion', 'bridge-builder'] }),
    open: () => party({ kind: 'world-open', world: 'snow', title: 'Snowflake Hills is open!', subtitle: 'The balloon can take you there now.', badges: ['first-star', 'bridge-builder', 'duck-hero'] }),
    chapter: () => party({ kind: 'chapter-open', title: 'The Big Rescue is open!', subtitle: 'Suki and everybody on the islands are waiting for you at Skylark Airfield.', badges: ['bridge-builder'] }),
    settings: () => panel('settings'),
    book: () => panel('goals'),
    grownups: () => panel('grownups'),
    question: () => panel('confirm-reset'),
    worlds: () => panel('worlds'),
    pause: () => panel(null, 'paused'),
  };
  const only = process.env.ONLY ? process.env.ONLY.split(',') : Object.keys(CARDS);

  let faults = 0;
  let looked = 0;
  for (const [width, height] of sizes) {
    await page.setViewportSize({ width, height });
    await h.wait(400);
    for (const name of only) {
      await CARDS[name]();
      await h.wait(650);
      const seen = await W(() => {
        const cards = [...document.querySelectorAll('dialog[open]')];
        const top = cards.at(-1);
        if (!top) return { none: true };
        const [w, hh] = [window.innerWidth, window.innerHeight];
        const box = (el) => { const r = el.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom].map((v) => Math.round(v * 10) / 10); };
        const faults = [];
        const card = top.querySelector('.sheet__card') || top;
        const [left, up, right, down] = box(card);
        if (left < 0 || right > w || down > hh || up < 0) faults.push(`the card is at ${[left, up, right, down]} in a window of ${w}x${hh}`);
        // On the balloon's card the lower button is left out on purpose where the places need its room. The sticker book has arrows and a cross.
        for (const button of [...top.querySelectorAll('.sheet__actions button, .stickerbook__turn, .stickerbook__close button')].filter((one) => one.getClientRects().length > 0)) {
          const [l, t, r, b] = box(button);
          const words = button.textContent.trim() || button.getAttribute('aria-label');
          if (l < 0 || t < 0 || r > w || b > hh - 2) faults.push(`"${words}" is at ${[l, t, r, b]}`);
          if (r - l < 44 || b - t < 40) faults.push(`"${words}" is only ${Math.round(r - l)} by ${Math.round(b - t)}`);
          const at = document.elementFromPoint((l + r) / 2, (t + b) / 2);
          if (at && !button.contains(at) && !at.contains(button)) faults.push(`"${words}" lies under ${at.className || at.tagName}`);
          if (button.scrollWidth > button.clientWidth + 1) faults.push(`"${words}" is wider than its button`);
        }
        if (!document.documentElement.hasAttribute('data-dimmed')) faults.push('the game is not dimmed behind it');
        return { faults, buttons: top.querySelectorAll('.sheet__actions button').length };
      });
      looked += 1;
      const wrong = seen.none ? ['it did not come up'] : seen.faults;
      for (const fault of wrong) h.log(`FAULT ${width}x${height} ${name}: ${fault}`);
      faults += wrong.length;
      if (wrong.length > 0 || process.env.SHOTS === '1') await h.shot(`card-${name}-${width}x${height}`);
    }
  }

  // One card after another: at no moment is the game undimmed. And a card that has been answered leaves nothing behind.
  await W(() => window.__WONDER__.game.setState({ panel: null, phase: 'playing', celebrations: [1, 2].map((id) => ({ id: 1e6 + id, kind: 'badge', title: `Card ${id}`, subtitle: 'One after another.', badges: ['first-star'] })) }));
  await h.wait(1200);
  const between = await W(async () => {
    let bright = 0;
    const seen = new MutationObserver(() => { if (!document.documentElement.hasAttribute('data-dimmed')) bright += 1; });
    seen.observe(document.documentElement, { attributes: true });
    const shade = () => +getComputedStyle(document.body, '::after').opacity;
    document.querySelector('dialog[open] .sheet__actions button').click();
    let least = 1;
    for (let i = 0; i < 20; i++) { await new Promise((next) => requestAnimationFrame(next)); least = Math.min(least, shade()); }
    seen.disconnect();
    return { least, title: document.querySelector('dialog[open] h1')?.textContent };
  });
  await h.wait(900);
  const left = await W(() => document.querySelectorAll('.sheet--leaving').length);
  h.log(`between two cards the dimming is never under ${between.least}; then comes "${between.title}"; copies left over: ${left}`);
  if (between.least < 0.95 || between.title !== 'Card 2' || left > 0) faults += 1;

  h.log(`${looked} cards looked at, ${faults} faults`);
  if (faults > 0) throw new Error(`${faults} faults`);
};
