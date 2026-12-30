// A sticker that has been won flies from its card into the sticker book's button, and holds up nothing on its way.
//
//   TOUCH=1 node tools/play/play.js tools/play/scenarios/sticker-flies.js 844 390 ''
//
// Ends with an error if anything goes wrong. Pictures: tools/play/shots/flies-*.png
module.exports = async (page, h) => {
  const { W, until } = require('../common')(page, h);
  let faults = 0;
  const check = (what, good, seen) => { if (!good) faults += 1; h.log(`${good ? 'good ' : 'FAULT'} ${what}${seen === undefined ? '' : `: ${JSON.stringify(seen)}`}`); };
  await until(() => window.__WONDER__.game.getState().worldReady, null, 120000);
  await W(() => window.__WONDER__.settings.getState().update({ quality: 'low', voice: false, music: false, sound: 0 }));
  const cards = (...all) => W((list) => window.__WONDER__.game.setState({ panel: null, phase: 'playing', celebrations: list.map((one, i) => ({ badges: [], subtitle: 'Hooray!', ...one, id: Date.now() + i })) }), all);
  const won = { kind: 'badge', title: 'New sticker!', badges: ['bridge-builder', 'first-star'] };
  /** Answers the card, holds what flies then at one part of its way, and says what is there. */
  const answer = (value, part) => W(async ({ value, part }) => {
    const prize = document.querySelector('dialog[open] [data-won]')?.getBoundingClientRect();
    document.querySelector(`dialog[open] .sheet__actions button[value="${value}"]`).click();
    // The browser tells the card a moment later that it has closed.
    for (let i = 0; i < 100 && !document.querySelector('.badge--flying'); i++) await new Promise((next) => setTimeout(next, 5));
    const flying = [...document.querySelectorAll('.badge--flying')];
    const start = flying[0]?.getBoundingClientRect();
    if (part !== null) for (const one of flying) for (const way of one.getAnimations()) { way.pause(); way.currentTime = 640 * part; }
    const pill = document.querySelector('.hud .pill').getBoundingClientRect();
    const now = flying[0]?.getBoundingClientRect();
    // For the picture: they themselves are taken away before it is taken.
    if (part !== null) for (const one of flying) { const still = one.cloneNode(true); still.className = 'badge still-one'; Object.assign(still.style, { position: 'fixed', zIndex: 200, transform: getComputedStyle(one).transform }); document.body.append(still); setTimeout(() => still.remove(), 4000); }
    return { count: flying.length, off: start && Math.hypot(start.x + start.width / 2 - prize.x - prize.width / 2, start.y + start.height / 2 - prize.y - prize.height / 2), end: now && [now.x + now.width / 2 - pill.x - pill.width / 2, now.y + now.height / 2 - pill.y - pill.height / 2].map(Math.round), next: document.querySelector('dialog[open] h1')?.textContent ?? null };
  }, { value, part });
  const left = () => W(() => document.querySelectorAll('.badge--flying, .sheet--leaving').length);

  await cards(won); await h.wait(1300); await h.shot('flies-card');
  const half = await answer('ok', 0.45);
  check('both stickers fly', half.count === 2, half.count);
  check('from where they were on the card', half.off < 25, Math.round(half.off));
  await h.shot('flies-half');
  await h.wait(3000);
  check('one that is held up is taken away all the same', (await left()) === 0, await left());

  await cards(won); await h.wait(1300);
  const end = await answer('ok', 0.9);
  check('into the middle of the button', Math.abs(end.end[0]) <= 2 && Math.abs(end.end[1]) <= 2, end.end);
  await h.wait(1500);

  await cards(won, { kind: 'world-open', world: 'snow', title: 'Snowflake Hills is open!' }); await h.wait(1300);
  /** How long the next card takes to come once this one has been answered, and how the button hops meanwhile. */
  const following = () => W(async () => {
    const was = document.querySelector('dialog[open] h1').textContent;
    const from = performance.now(); let hops = 0; let next = null;
    document.querySelector('dialog[open] .sheet__actions button').click();
    while (performance.now() - from < 3000) {
      const now = document.querySelector('dialog[open] h1')?.textContent;
      if (next === null && now && now !== was) next = Math.round(performance.now() - from);
      hops = Math.max(hops, document.querySelector('.hud .pill').getAnimations().filter((one) => !(one instanceof CSSTransition)).length);
      await new Promise((n) => setTimeout(n, 5));
    }
    return { next, hops, pill: getComputedStyle(document.querySelector('.hud .pill')).scale };
  });
  const between = await following();
  check('the next card comes, and the button hops and is then as it was', between.next !== null && between.hops > 0 && between.pill === 'none', between);
  check('nothing is left behind', (await left()) === 0, await left());
  await h.shot('flies-next');
  const gone = await answer('stay', null);
  check('a card without a new sticker lets nothing fly', gone.count === 0, gone.count);

  // Not a matter of how fast the machine is: these never arrive, and the next card comes all the same.
  await cards(won, { ...won, title: 'And one more!' }); await h.wait(1300);
  await answer('ok', 0.45);
  check('the next card does not wait for it', await until(() => document.querySelector('dialog[open] h1')?.textContent === 'And one more!', null, 5000));
  await h.wait(1300);

  await page.emulateMedia({ reducedMotion: 'reduce' });
  await cards(won); await h.wait(900);
  const calm = await answer('ok', null);
  check('nothing flies for whoever wants it still', calm.count === 0, calm.count);
  if (faults > 0) throw new Error(`${faults} faults`);
};
