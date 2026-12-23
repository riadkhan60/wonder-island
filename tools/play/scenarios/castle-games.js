// Pictures of the castle's games as they are played: GAMES=galloping,reading,... ROUND=1..3.
//
//   GAMES=galloping ROUND=1 node tools/play/play.js tools/play/scenarios/castle-games.js 1280 720
//
// HOME=1 has the dragonets home with Esme. QUALITY=low|medium|high chooses the graphics (high by itself).
// The games of words (spelling, rhyming, telling, shelving) are played to the end of their first turn, with one
// wrong try on the way; HELP=1 waits for the help to light up as well.
const WORDS = ['spelling', 'rhyming', 'telling', 'shelving'];

/** What to tap now, on the scene itself, for the right answer; and for a wrong one. */
function taps(id, s) {
  const all = (n) => [...Array(n).keys()];
  if (id === 'spelling') {
    const right = s.stones[s.across].indexOf(s.parts[s.across]);
    const wrong = all(3).find((c) => c !== right && s.stones[s.across][c] !== '');
    return { right: s.across * 3 + right, wrong: s.across * 3 + wrong };
  }
  if (id === 'rhyming') {
    const fits = (offer, i) => !s.done.includes(i) && (s.task === 'odd' ? !offer.endsWith(s.family) : s.task === 'change' ? null : offer.endsWith(s.family));
    const right = s.offers.findIndex(fits);
    return { right, wrong: s.offers.findIndex((offer, i) => !s.done.includes(i) && !fits(offer, i)) };
  }
  if (id === 'telling') return { right: s.laid.indexOf(s.hung), wrong: s.laid.indexOf(s.laid.length - 1) };
  if (s.task === 'gap') {
    const right = s.shelf.filter((book) => book < s.trolley[0]).length;
    return { right, wrong: (right + 1) % 5 };
  }
  const books = s.trolley.filter((book) => book !== null).sort();
  return { right: s.trolley.indexOf(books[0]), wrong: s.trolley.indexOf(books[books.length - 1]) };
}
module.exports = async (page, h) => {
  const { W, toWorld, start, state } = require('../common')(page, h);
  await W((quality) => window.__WONDER__.settings.setState({ quality }), process.env.QUALITY || 'high');
  await toWorld('castle');
  const games = (process.env.GAMES || 'galloping,reading').split(',');
  const round = Number(process.env.ROUND || 1);
  if (process.env.HOME) await W(() => window.__WONDER__.progress.setState((s) => ({ progress: { ...s.progress, castle: { ...s.progress.castle, mission: 'complete', found: window.__WONDER__.world.mission.littleOnes.map((little) => little.id) } } })));
  const stats = () => W(() => window.__WONDER__.stats());
  for (const id of games) {
    // Rounds before the one wanted are marked as done, so that it starts there.
    await W(({ game, before }) => window.__WONDER__.progress.setState((s) => ({ progress: { ...s.progress, castle: { ...s.progress.castle, puzzles: { ...s.progress.castle.puzzles, [game]: before } } } })), { game: id, before: round - 1 });
    await start(id);
    h.log(id, JSON.stringify(await state(id)).slice(0, 300));
    await h.shot(`${id}-${round}-a`);
    h.log('at the start', JSON.stringify(await stats()));
    if (id === 'galloping') {
      const race = () => W(() => { const { state } = window.__WONDER__.game.getState().activity.game; return { phase: state.phase, x: +state.pony.kart.x.toFixed(1), z: +state.pony.kart.z.toFixed(1), speed: +state.pony.kart.speed.toFixed(1), progress: +state.progress.toFixed(1), riders: state.riders.map((r) => `${r.id} ${r.progress.toFixed(0)} ${r.gait}`) }; });
      await h.wait(2500);
      await h.shot(`${id}-${round}-b`);
      h.log(JSON.stringify(await race()));
      await page.waitForFunction(() => window.__WONDER__.game.getState().activity.game.state.phase === 'race', null, { timeout: 30000 });
      // Half the pace of a gallop, so that the others are all round him.
      await page.keyboard.down('ArrowUp');
      for (const name of ['c', 'd', 'e', 'f']) {
        await h.wait(name === 'c' ? 1500 : 1300);
        await h.shot(`${id}-${round}-${name}`);
        h.log(name, JSON.stringify(await race()), JSON.stringify(await stats()));
      }
      await page.keyboard.up('ArrowUp');
    }
    if (WORDS.includes(id)) {
      const now = () => W(() => window.__WONDER__.game.getState().activity.game.state);
      const tap = (place) => W((p) => window.__WONDER__.game.getState().tapActivity(p), place);
      const shot = async (name) => {
        await h.shot(`${id}-${round}-${name}`);
        h.log(name, JSON.stringify(await stats()));
      };
      await h.wait(1200);
      await shot('b');
      if (process.env.HELP) {
        await page.waitForFunction(() => window.__WONDER__.game.getState().activity.game.state.lit, null, { timeout: 60000 });
        await h.wait(700);
        await shot('help');
      }
      await tap(taps(id, await now()).wrong);
      await h.wait(180);
      await shot('c');
      for (let turn = 0; turn < 12; turn++) {
        const s = await now();
        if (s.phase !== 'play') break;
        const { right } = taps(id, s);
        if (right >= 0 && !(id === 'rhyming' && s.task === 'change')) {
          await tap(right);
          // A picture is read first, and hung with a second tap that does not come too quickly.
          if (id === 'telling') {
            await h.wait(700);
            await tap(right);
          }
        } else for (let place = 0; place < 4; place++) await tap(place);
        if (turn === 0) {
          await h.wait(260);
          await shot('d');
        }
        await h.wait(900);
      }
      h.log(JSON.stringify(await now()).slice(0, 400));
      await h.wait(id === 'telling' ? 2600 : 300);
      await shot('e');
      await h.wait(1500);
      await shot('f');
    }
    if (id === 'reading') {
      await h.wait(3000);
      await h.shot(`${id}-${round}-b`);
      await page.keyboard.down('ArrowUp');
      await h.wait(1500);
      await h.shot(`${id}-${round}-c`);
      await page.keyboard.up('ArrowUp');
      h.log(JSON.stringify(await stats()));
    }
    await W(() => window.__WONDER__.game.getState().leaveActivity());
    await h.wait(800);
  }
};
