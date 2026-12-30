/**
 * Optional spoken instructions, using the browser's built-in speech
 * synthesis. Helps children who cannot read yet.
 *
 * Privacy: only voices that run on the device itself are used. Some browsers
 * also offer "network" voices that send the text to a server; those are
 * skipped, so nothing ever leaves the device.
 */

function scoreVoice(voice: SpeechSynthesisVoice): number {
  if (!voice.localService) return -1;
  const lang = voice.lang.toLowerCase().replace("_", "-");
  if (!lang.startsWith("en")) return -1;
  let score = 1;
  if (lang === "en-us") score += 3;
  else if (lang === "en-gb") score += 2;
  const name = voice.name.toLowerCase();
  // Warm, clear voices that ship with the common platforms.
  for (const friendly of ["samantha", "aria", "jenny", "zira", "karen", "female", "libby", "sonia"]) {
    if (name.includes(friendly)) score += 2;
  }
  if (voice.default) score += 1;
  return score;
}

/**
 * Removes emoji and symbols that a speech engine would read out awkwardly.
 * A small letter standing by itself ("small a") is handed over as a capital,
 * which an engine says by its name; written small, "a" is read as a word.
 */
export function speakableText(text: string): string {
  return text
    .replace(/\p{Extended_Pictographic}/gu, "")
    .replace(/\s*\/\s*/g, " of ")
    .replace(/\bsmall ([a-z])(?![\w'])/g, (_, letter: string) => `small ${letter.toUpperCase()}`)
    .replace(/\s+/g, " ")
    .trim();
}

/** What whoever has something long read aloud is told about it. */
export interface Listener {
  /** A piece begins. They are counted from 0. */
  onPiece?: (index: number) => void;
  /** It is over: true when all of it was read, false when it was broken off. Told once. */
  onEnd?: (whole: boolean) => void;
}

interface Reading {
  pieces: readonly string[];
  listener: Listener;
  index: number;
  /** What the browser is saying; null between two pieces. */
  line: SpeechSynthesisUtterance | null;
  /** Begins, goes on with the next piece after a breath, or does so when a line has been waited for long enough. */
  timer: ReturnType<typeof setTimeout> | undefined;
  /** How many lines running could not be said. */
  failed: number;
}

/** The breath between two pieces that are read one after another. */
const BREATH_MS = 320;
/** How long a line is waited for before the browser is asked whether it still speaks: some never say that a line is over. A slow voice says some eleven letters a second. */
const PATIENCE = { ms: 2500, perLetter: 120 } as const;

class Voice {
  private enabled = true;
  private chosen: SpeechSynthesisVoice | null = null;
  private listening = false;
  private reading: Reading | null = null;

  private get synth(): SpeechSynthesis | null {
    return typeof window !== "undefined" && "speechSynthesis" in window ? window.speechSynthesis : null;
  }

  /** True when this device can speak with an on-device voice. */
  get available(): boolean {
    this.pickVoice();
    return this.chosen !== null;
  }

  /** True while lines are really read aloud: the voice is on, and this device has one. */
  get aloud(): boolean {
    return this.enabled && this.available;
  }

  /** True while a line is being said, or waits to be. */
  get talking(): boolean {
    return this.synth?.speaking === true;
  }

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (!enabled) this.stop();
  }

  /** Voices load asynchronously in most browsers; keep the choice up to date. */
  init(): void {
    const synth = this.synth;
    if (!synth || this.listening) return;
    this.listening = true;
    this.pickVoice();
    synth.addEventListener?.("voiceschanged", () => {
      this.chosen = null;
      this.pickVoice();
    });
  }

  speak(text: string): void {
    const synth = this.synth;
    if (!synth || !this.enabled) return;
    this.pickVoice();
    if (!this.chosen) return;
    const line = speakableText(text);
    if (!line) return;
    this.stop();
    synth.speak(this.lineOf(line, this.chosen));
  }

  /** Reads one piece after another aloud, beginning `after` so many milliseconds: to the end, or until `stop`, or until something else is said. */
  read(pieces: readonly string[], listener: Listener = {}, after = 0): void {
    this.stop();
    if (!this.aloud) {
      listener.onEnd?.(false);
      return;
    }
    const reading: Reading = { pieces, listener, index: -1, line: null, timer: undefined, failed: 0 };
    this.reading = reading;
    if (after > 0) reading.timer = setTimeout(() => this.readOn(reading), after);
    else this.readOn(reading);
  }

  stop(): void {
    this.synth?.cancel();
    this.endReading(false);
  }

  private endReading(whole: boolean): void {
    const { reading } = this;
    if (!reading) return;
    this.reading = null;
    clearTimeout(reading.timer);
    reading.listener.onEnd?.(whole);
  }

  /** The next piece that has something in it to say. */
  private readOn(reading: Reading): void {
    const { pieces, listener } = reading;
    let line = "";
    do {
      reading.index += 1;
      line = speakableText(pieces[reading.index] ?? "");
    } while (!line && reading.index < pieces.length);
    if (!line) return this.endReading(true);

    // The device's own voice may have gone meanwhile.
    const { synth } = this;
    this.pickVoice();
    const { chosen } = this;
    if (!synth || !chosen) return this.endReading(false);
    listener.onPiece?.(reading.index);
    // Whoever was told may have stopped it.
    if (this.reading !== reading) return;

    const utterance = this.lineOf(line, chosen);
    const over = (failed = false) => {
      if (this.reading !== reading || reading.line !== utterance) return;
      reading.line = null;
      clearTimeout(reading.timer);
      // A line that cannot be said is left out; a voice that fails twice running says nothing at all.
      reading.failed = failed ? reading.failed + 1 : 0;
      if (reading.failed > 1) return this.endReading(false);
      reading.timer = setTimeout(() => this.readOn(reading), BREATH_MS);
    };
    const patience = PATIENCE.ms + PATIENCE.perLetter * line.length;
    const wait = (again: boolean) => {
      reading.timer = setTimeout(() => {
        if (again && synth.speaking) return wait(false);
        synth.cancel();
        over();
      }, patience);
    };
    utterance.onend = () => over();
    utterance.onerror = () => over(true);
    reading.line = utterance;
    wait(true);
    synth.speak(utterance);
  }

  private lineOf(line: string, voice: SpeechSynthesisVoice): SpeechSynthesisUtterance {
    const utterance = new SpeechSynthesisUtterance(line);
    utterance.voice = voice;
    utterance.lang = voice.lang;
    utterance.rate = 0.92;
    utterance.pitch = 1.15;
    utterance.volume = 1;
    return utterance;
  }

  private pickVoice(): void {
    const synth = this.synth;
    if (!synth || this.chosen) return;
    let best: SpeechSynthesisVoice | null = null;
    let bestScore = 0;
    for (const voice of synth.getVoices()) {
      const score = scoreVoice(voice);
      if (score > bestScore) {
        best = voice;
        bestScore = score;
      }
    }
    this.chosen = best;
  }
}

export const voice = new Voice();
