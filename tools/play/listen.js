// Shared by the scenarios that listen in: writes down every sound that the browser really starts, and what would be read aloud.
//
//   const { told, end } = await require('../listen')(page, h);
//   await told('landing', ['music-funfair']);
//   end();
//
// It loads the page afresh, so it comes first of all.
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
  const wrong = [];
  /** What was heard since the last time, with the seconds from the first of it; and whether all of `should` is among it. No sound may come more than eight times in two seconds, or as often as `most` says of it. */
  const told = async (what, should, most = {}) => {
    const all = await h.eval(() => window.__heard.splice(0));
    const from = all.length ? all[0].at : 0;
    const steps = all.filter((one) => !['step', 'crunch'].includes(one.name));
    h.log(`${what}: ${steps.map((one) => `${((one.at - from) / 1000).toFixed(1)} ${one.say ? `"${one.say}"` : `${one.name}${one.rate === 1 ? '' : ` ×${one.rate}`}`}`).join(', ')}`);
    for (const name of should) if (!all.some((one) => one.name === name)) wrong.push(`${what}: ${name} was never heard`);
    for (const { name, at } of steps) {
      const often = steps.filter((one) => one.name === name && one.at >= at && one.at < at + 2000).length;
      if (name && often > (most[name] ?? 8)) { wrong.push(`${what}: ${name} ${often} times in two seconds`); break; }
    }
  };
  /** Ends with an error if something that should have been heard was not, or came too thick and fast. */
  const end = () => { if (wrong.length) throw new Error(wrong.join('; ')); };
  return { told, end };
};
