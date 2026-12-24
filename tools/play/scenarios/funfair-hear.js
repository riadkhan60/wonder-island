// Listens in at Lantern Fair: which sounds the browser really starts, when and how, and what would be read aloud.
//
//   node tools/play/play.js tools/play/scenarios/funfair-hear.js 960 540
//
// Milo lands, rolls about in his ball, takes the carousel, is greeted by Paco, and has a go at each
// of the six games. It ends with an error when something that should be heard is not, or when a
// sound comes so thick and fast that it rattles.
module.exports = async (page, h) => {
  const { told, end } = await require('../listen')(page, h);
  const { toWorld, start, teleport, tap, until, W } = require('../common')(page, h);
  await page.mouse.click(20, 300);
  await toWorld('funfair');
  await h.wait(2500);
  await told('landing', ['music-funfair']);

  await teleport(-9.8, 64.2, Math.PI);
  await h.wait(1500);
  await W(() => window.__WONDER__.game.getState().hopKart());
  await h.wait(1500);
  await h.hold('ArrowUp', 3500);
  await h.wait(2500);
  await W(() => window.__WONDER__.game.getState().hopKart());
  await h.wait(900);
  await told('the ball', ['ballin', 'engine-ball', 'ballout']);

  await teleport(-23.2, 12.6, -1.1);
  await until(() => window.__WONDER__.game.getState().nearFairRide, null, 20000);
  await tap('e', 120);
  await h.wait(4000);
  await tap('e', 120);
  await h.wait(800);
  await told('the carousel', ['jump', 'organ']);

  await teleport(-14.6, 66.2, Math.PI);
  await h.wait(1200);
  await tap('e', 120);
  await h.wait(1200);
  await W(() => { const { game } = window.__WONDER__; for (let i = 0; i < 12 && game.getState().dialog; i++) game.getState().advanceDialog(); });
  await h.wait(500);
  await told('Paco', ['skitter']);
  // His talk ends in his race: not now.
  await W(() => { const { game } = window.__WONDER__; if (game.getState().activity) game.getState().leaveActivity(); });
  await h.wait(1500);

  /** Starts a game, waits until its question has been put, plays what `play` does, and lets it go on a while. */
  const game = async (id, should, play, after = 1500) => {
    await start(id);
    await h.wait(1200);
    await W(play);
    await h.wait(after);
    await told(id, should);
    await W(() => window.__WONDER__.game.getState().leaveActivity());
    await h.wait(300);
  };
  await game('wheeling', ['callout', 'creak', 'quarter'], () => window.__WONDER__.game.getState().tapActivity(1), 8000);
  await game('tossing', ['swish', 'hoopla'], () => window.__WONDER__.game.getState().tapActivity(2), 2500);
  await game('putting', ['tock', 'putt'], () => { const g = window.__WONDER__.game.getState(); g.pressActivity('up'); g.pressActivity('down'); g.pressActivity('go'); }, 6000);
  await game('coasting', ['pick', 'stack', 'trundle', 'chime'], () => { const g = window.__WONDER__.game.getState(); g.tapActivity(1); g.pressActivity('go'); g.tapActivity(0); }, 6000);
  await game('tiling', ['twist'], () => { const g = window.__WONDER__.game.getState(); g.pressActivity('turn'); g.pressActivity('go'); }, 1500);
  await game('marbling', ['boop', 'engine-ball'], () => window.dispatchEvent(new KeyboardEvent('keydown', { code: 'ArrowUp' })), 9000);
  end();
};
