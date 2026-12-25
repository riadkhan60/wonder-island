// Listens in at Friendship Field: which sounds the browser really starts while they all come, run after Milo, answer his calls,
// say who they are, nap and wake, and while a picture of flowers is finished and a new one sown; and what would be read aloud.
//
//   node tools/play/play.js tools/play/scenarios/friendship-hear.js 640 360 '?debug'
//
// It ends with an error when something that should be heard is not, or when a sound comes so thick and fast that it rattles.
const ISLANDS = ['forest', 'snow', 'beach', 'meadow', 'valley', 'savanna', 'jungle', 'moon', 'reef', 'peaks', 'canyon', 'town', 'railway', 'harbour', 'garden', 'city', 'castle', 'funfair'];

module.exports = async (page, h) => {
  const { told, end } = await require('../listen')(page, h);
  const { toWorld, until, tap, W, cards } = require('../common')(page, h);
  await page.mouse.click(20, 300);
  await W((home) => {
    const { progress, settings } = window.__WONDER__;
    settings.setState({ quality: 'low' });
    progress.setState((s) => ({ progress: { ...s.progress, airfield: { ...s.progress.airfield, mission: 'complete', found: ['puff', 'gust', 'breeze', 'flit', 'drift'] }, chapter: { ...s.progress.chapter, home, photo: true } } }));
  }, ISLANDS);
  await toWorld('airfield');
  // The game counts itself what happens, to be waited for.
  await W(() => {
    const seen = (window.__SEEN__ = {});
    window.__WONDER__.events.on('field-event', ({ type }) => { seen[type] = (seen[type] || 0) + 1; });
  });
  const seen = (type, most, times = 1) => until(([name, n]) => (window.__SEEN__[name] || 0) >= n, [type, times], most);
  /** Until so many seconds of play have gone by, however slowly the pictures come. */
  const plays = async (seconds) => until((to) => window.__WONDER__.runtime.time >= to, (await W(() => window.__WONDER__.runtime.time)) + seconds, 90000);
  /** Until nothing goes on that has been called for. */
  const over = () => until(() => { const { stage, call, waits } = window.__WONDER__.game.getState().chapter.field; return stage === 'together' && !call && !waits; }, null, 60000);
  const said = async (what) => { if (!(await W((words) => window.__heard.some(({ say }) => say && say.includes(words)), what))) throw new Error(`"${what}" was never said`); };

  await W(() => window.__WONDER__.game.getState().takeOff('field'));
  h.log('everybody is there:', await seen('all-here', 170000));
  await plays(2);
  await cards();
  await said('Is anybody here?');
  await said('Everybody is here!');
  await told('they come', ['music-field', 'hooray']);

  await page.keyboard.down('Shift');
  await page.keyboard.down('KeyW');
  await plays(5);
  await page.keyboard.up('KeyW');
  await page.keyboard.up('Shift');
  await plays(2);
  await cards();
  await told('they run', ['engine-feet', 'bluebell']);

  for (const [key, name, words, sounds] of [['Digit1', 'hooray', 'hooray', ['hooray', 'manyfeet']], ['Digit2', 'line', 'two by two', ['followcall']], ['Digit2', 'together', '', ['followcall']], ['Digit3', 'heart', 'one big heart', ['followcall', 'cloudhop']], ['Digit4', 'hug', 'One big hug', ['aww']]]) {
    await tap(key, 120);
    await plays(4);
    if (words) await said(words);
    await told(name, sounds);
    if (key !== 'Digit2') await over();
  }

  await W(() => window.__WONDER__.game.getState().tapFriend('olive'));
  await plays(2);
  await said('I am Olive');
  await told('who are you?', []);

  // Nobody has, as long as some of them were still on their way to him.
  if (await W(() => window.__SEEN__.dozes)) throw new Error('they dozed off before all of them were there');
  h.log('they doze off:', await seen('dozes', 90000));
  await plays(12);
  await told('a nap', ['yawn', 'snoreIn', 'snoreOut']);
  await tap('Space', 120);
  h.log('they wake:', await seen('wakes', 8000));
  await plays(2);
  await told('awake again', ['tweet', 'bluebell']);

  await tap('KeyM', 120);
  h.log('from above:', await seen('up', 8000), 'and down again:', await seen('down', 60000));
  await plays(1);
  await over();
  await told('from above', ['cloudup', 'gust']);

  // Every flower opens at once, as if they had been everywhere.
  await W(() => window.__WONDER__.runtime.field.meadow.wave({ x: 0, z: 0 }, 200));
  h.log('the picture is painted:', await seen('paints', 20000), 'seen:', await seen('picture', 40000), 'and down again:', await seen('down', 60000, 2));
  await plays(1);
  await over();
  await cards();
  await said('The flowers are you!');
  // Eleven notes that climb, one after another, as the wave of flowers runs outwards: not a rattle.
  await told('a picture', ['bluebell', 'hooray', 'chime', 'gust'], { bluebell: 12 });
  await tap('KeyN', 120);
  h.log('fresh buds:', await seen('buds', 8000));
  await plays(2);
  await said('Fresh buds everywhere!');
  await told('a new one', ['bluebell']);
  end();
};
