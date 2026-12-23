// Listens in at Lantern Fair: which sounds the browser really starts, when and how, and what would be read aloud.
//
//   node tools/play/play.js tools/play/scenarios/funfair-hear.js 960 540
//
// Milo lands, rolls about in his ball, takes the carousel, is greeted by Paco, and has a go at each
// of the six games. It ends with an error when something that should be heard is not, or when a
// sound comes so thick and fast that it rattles.
const listen = () => {
  const names = new Map();
  const buffers = new WeakMap();
  const heard = (window.__heard = []);
  const print = (bytes) => { let sum = bytes.length; for (let i = 0; i < bytes.length; i += 7) sum = (sum * 31 + bytes[i]) >>> 0; return sum; };
  const get = window.fetch.bind(window);
  window.fetch = async (...args) => {
    const response = await get(...args);
    const name = /audio\/([\w-]+)\.mp3/.exec(String(args[0]));
    if (name) names.set(print(new Uint8Array(await response.clone().arrayBuffer())), name[1]);
    return response;
  };
  const decode = BaseAudioContext.prototype.decodeAudioData;
  BaseAudioContext.prototype.decodeAudioData = function (data, done, failed) {
    const name = names.get(print(new Uint8Array(data)));
    const kept = (buffer) => { buffers.set(buffer, name); return buffer; };
    return decode.call(this, data, done && ((buffer) => done(kept(buffer))), failed).then(kept);
  };
  const start = AudioBufferSourceNode.prototype.start;
  AudioBufferSourceNode.prototype.start = function (...args) {
    const name = buffers.get(this.buffer);
    if (name) {
      // How high it plays is only there to be read once it has begun.
      const one = { at: performance.now(), name, rate: 1 };
      setTimeout(() => { one.rate = +this.playbackRate.value.toFixed(2); }, 60);
      heard.push(one);
    }
    return start.apply(this, args);
  };
  // A voice that says nothing, and tells what it was given to say.
  window.SpeechSynthesisUtterance = class { constructor(text) { this.text = text; } };
  const synth = { getVoices: () => [{ name: 'Nobody', lang: 'en-US', localService: true, default: true }], speak: (said) => heard.push({ at: performance.now(), say: said.text }), cancel() {}, addEventListener() {} };
  Object.defineProperty(window, 'speechSynthesis', { value: synth });
};

module.exports = async (page, h) => {
  await page.addInitScript(listen);
  await page.reload({ waitUntil: 'load' });
  await page.waitForFunction(() => window.__WONDER__ && window.__WONDER__.game.getState().worldReady, null, { timeout: 120000 });
  const { toWorld, start, teleport, tap, until, W } = require('../common')(page, h);
  const wrong = [];
  /** What was heard since the last time, with the seconds from the first of it; and whether all of `should` is among it. */
  const told = async (what, should) => {
    const all = await W(() => window.__heard.splice(0));
    const from = all.length ? all[0].at : 0;
    const steps = all.filter((one) => !['step', 'crunch'].includes(one.name));
    h.log(`${what}: ${steps.map((one) => `${((one.at - from) / 1000).toFixed(1)} ${one.say ? `"${one.say}"` : `${one.name}${one.rate === 1 ? '' : ` ×${one.rate}`}`}`).join(', ')}`);
    for (const name of should) if (!all.some((one) => one.name === name)) wrong.push(`${what}: ${name} was never heard`);
    for (const { name, at } of steps) {
      const often = steps.filter((one) => one.name === name && one.at >= at && one.at < at + 2000).length;
      if (name && often > 8) { wrong.push(`${what}: ${name} ${often} times in two seconds`); break; }
    }
  };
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
  if (wrong.length) throw new Error(wrong.join('; '));
};
