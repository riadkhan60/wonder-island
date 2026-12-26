// The browser of the cloud container has no voice, so the game shows no speaker and says nothing aloud. This gives a
// page a voice that only pretends: what it is told to say is kept, with when it began and ended, and takes about as
// long as a real one would.
//
//   const voice = await require('../pretend-voice')(page);              (or (page, 10): so many milliseconds for a letter)
//   ... await voice.said()     every line so far: { text, from, to, cut } in seconds of the game's clock
module.exports = async (page, letter = 66) => {
  await page.evaluate((ms) => {
    const synth = window.speechSynthesis;
    const voices = [{ name: 'Pretend', lang: 'en-US', localService: true, default: true, voiceURI: 'Pretend' }];
    const lines = [];
    let now = null;
    const clock = () => window.__WONDER__.runtime.time;
    window.__SAID__ = lines;
    window.SpeechSynthesisUtterance = class {
      constructor(text) {
        this.text = text;
      }
    };
    const end = (cut) => {
      if (!now) return;
      window.clearTimeout(now.timer);
      now.line.to = clock();
      now.line.cut = cut;
      const { utterance } = now;
      now = null;
      utterance.onend?.({});
    };
    const put = (name, value) => Object.defineProperty(synth, name, { configurable: true, value });
    put('getVoices', () => voices);
    put('cancel', () => end(true));
    put('speak', (utterance) => {
      const line = { text: utterance.text, from: clock(), to: null, cut: false };
      lines.push(line);
      // About fifteen letters a second, and a breath.
      now = { utterance, line, timer: window.setTimeout(() => end(false), 4.5 * ms + utterance.text.length * ms) };
      utterance.onstart?.({});
    });
    Object.defineProperty(synth, 'speaking', { configurable: true, get: () => now !== null });
    synth.dispatchEvent(new Event('voiceschanged'));
  }, letter);
  return { said: () => page.evaluate(() => window.__SAID__) };
};
