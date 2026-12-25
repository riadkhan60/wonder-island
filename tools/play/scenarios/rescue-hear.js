// Listens in at the last chapter: which sounds the browser really starts, when and how, and what would be read aloud.
//
//   node tools/play/play.js tools/play/scenarios/rescue-hear.js 640 360
//   PARTS=sea       one island's cloud is woken, its friends and its little ones come aboard
//   PARTS=great     with every island behind her already: the great cloud, and all of them arrive at the party
//   PARTS=party     a name is said, everybody hops with Milo, and the photograph is taken, up to a pressed name on the last card
//
// Nobody touches anything over the sea: there Buttercup flies by herself. It ends with an error when
// something that should be heard is not, or when a sound comes so thick and fast that it rattles.
const HOME = ['forest', 'snow', 'beach', 'meadow', 'valley', 'savanna', 'jungle', 'moon', 'reef', 'peaks', 'canyon', 'town', 'railway', 'harbour', 'garden', 'city', 'castle', 'funfair'];

module.exports = async (page, h) => {
  const { told, end } = await require('../listen')(page, h);
  const { toWorld, until, tap, W } = require('../common')(page, h);
  const parts = (process.env.PARTS || 'sea').split(',');
  await page.mouse.click(20, 300);
  /** As far as somebody may be: the airfield's gliders are home, and so are these islands. */
  const so = (home) => W((islands) => {
    const { progress } = window.__WONDER__;
    progress.setState((s) => ({ progress: { ...s.progress, airfield: { ...s.progress.airfield, mission: 'complete', found: ['puff', 'gust', 'breeze', 'flit', 'drift'] }, chapter: { ...s.progress.chapter, home: islands, photo: false } } }));
  }, home);
  const off = async (to) => {
    await W((where) => window.__WONDER__.game.getState().takeOff(where), to);
    return until((where) => { const g = window.__WONDER__.game.getState(); return g.chapter && g.chapter.stage === where && g.worldReady && g.flight === null; }, to, 90000);
  };
  const stage = (name, most = 60000) => until((n) => window.__WONDER__.game.getState().chapter?.party?.stage === n, name, most);
  await so(parts.includes('sea') ? [] : parts.includes('great') ? HOME.slice(1) : HOME);
  await toWorld('airfield');
  // The game counts itself what happens, to be waited for.
  await W(() => {
    const seen = (window.__SEEN__ = {});
    for (const kind of ['sea-event', 'party-event']) window.__WONDER__.events.on(kind, ({ type }) => { seen[type] = (seen[type] || 0) + 1; });
  });
  const seen = (type, most, times = 1) => until(([name, n]) => (window.__SEEN__[name] || 0) >= n, [type, times], most);

  if (parts.includes('sea')) {
    await told('before', []);
    h.log('over the sea:', await off('sea'));
    h.log('near a cloud:', await seen('near', 40000), 'and awake:', await seen('wakes', 60000));
    await h.wait(1200);
    await told('the first cloud', ['music-sea', 'engine-plane', 'snoreIn', 'snoreOut', 'bubbleoff', 'chime', 'cloudyawn']);
    h.log('everybody of the island is aboard:', await seen('together', 60000));
    await h.wait(1500);
    await told('its friends', ['cloudup', 'cloudhop', 'callout', 'peep', 'hooray']);
  }

  if (parts.includes('great')) {
    h.log('over the sea:', await off('sea'));
    // The last island comes along as well, as if it had just been fetched. (With all of them home the flight would begin anew.)
    await so(HOME);
    await W((last) => {
      const { game } = window.__WONDER__;
      const { chapter } = game.getState();
      const { sea } = chapter;
      const like = Object.values(sea.islands).find((one) => one.stage === 'following');
      const mine = sea.islands[last];
      const islands = { ...sea.islands, [last]: { ...like, across: mine.across.map(() => 0), caught: mine.caught.map(() => 0), popped: mine.popped.map(() => 0) } };
      game.setState({ chapter: { ...chapter, sea: { ...sea, target: 'airfield', plane: { ...sea.plane, x: 10, y: 20, z: 150, yaw: Math.PI }, islands } } });
    }, HOME[0]);
    h.log('at the great cloud:', await seen('great', 60000), 'which opens its eyes:', await seen('opens', 40000));
    await h.wait(1800);
    await told('the great cloud', ['music-sea', 'engine-plane', 'snoreIn', 'callout', 'hooray', 'cloudyawn', 'cloudup']);
    h.log('at the party:', await stage('arrival', 60000), 'and everybody there:', await seen('all-here', 30000));
    await h.wait(9500);
    await told('everybody comes', ['music-party', 'skypuff', 'hooray', 'softlight', 'skippity']);
  }

  if (parts.includes('party')) {
    h.log('at the party:', await off('party'), await stage('party'));
    await h.wait(2500);
    await told('landing', ['music-party']);
    // Once they are all there: between the families in front of the cloud, until somebody says their name, and a hop beside them.
    h.log('everybody is there:', await seen('all-here', 40000));
    for (const [x, z] of [[-5, 18], [-9, 17], [5, 18], [9, 17]]) {
      await W((to) => window.__WONDER__.walkTo(...to, { within: 0.8, timeout: 5, run: true }), [x, z]);
      if (await seen('hello', 1500)) break;
    }
    h.log('beside somebody:', await seen('hello', 4000));
    // "Everybody is here!" may still be spoken: a name waits for its turn.
    await h.wait(3500);
    await tap('Space', 120);
    await h.wait(1600);
    if (!(await W(() => window.__heard.some(({ say }) => /^I am /.test(say || ''))))) throw new Error('nobody said their name');
    await told('among the friends', ['manyfeet']);
    // Quinn's photograph, as her talk asks for it.
    await W(() => window.__WONDER__.walkTo(1.6, 13.4, { within: 0.6, timeout: 12, run: true }));
    await h.wait(700);
    for (let i = 0; i < 9 && (await W(() => window.__WONDER__.game.getState().chapter.party.stage)) === 'party'; i++) { await tap('e', 120); await h.wait(700); }
    h.log('everybody gathers:', await seen('gather', 20000), 'click:', await seen('click', 60000), 'he is missing:', await seen('missing', 30000));
    await h.wait(900);
    await W(() => window.__WONDER__.walkTo(0, -2.4, { within: 0.5, timeout: 20, run: true }));
    h.log('and again:', await seen('click', 60000, 2), 'the end:', await stage('end'));
    await h.wait(3500);
    await told('the photograph', ['cloudhop', 'camera', 'callout', 'skippity', 'hooray', 'theend']);
    // Somebody's name on the last card brings their voice.
    await page.locator('.finale__credits button').first().click({ force: true });
    await h.wait(1200);
    const [sound, words] = await W(() => [window.__heard.filter(({ name }) => name && !['step', 'crunch'].includes(name)).length, window.__heard.filter(({ say }) => say).length]);
    h.log('a pressed name: sounds', sound, 'words', words);
    if (!sound || !words) throw new Error('a pressed name on the last card is silent');
    await told('a name on the last card', []);
  }
  end();
};
