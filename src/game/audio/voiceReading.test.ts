import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/** A line handed to the browser to be spoken. */
class Line {
  onend: (() => void) | null = null;
  onerror: (() => void) | null = null;
  voice: unknown = null;
  constructor(public text: string) {}
}

/** The browser's own speech: what it was asked to say, and its word that a line is over, given when a test wants it. */
class Speech {
  said: Line[] = [];
  speaking = false;
  cancelled = 0;
  voices: { name: string; default: boolean; lang: string; localService: boolean }[] = [{ name: "A voice", default: true, lang: "en-US", localService: true }];
  changed: (() => void) | null = null;
  getVoices = () => this.voices;
  addEventListener = (_: string, listener: () => void) => {
    this.changed = listener;
  };
  speak = (line: Line) => {
    this.said.push(line);
    this.speaking = true;
  };
  cancel = () => {
    this.cancelled += 1;
    this.speaking = false;
  };
  /** The words of all lines so far. */
  get words(): string[] {
    return this.said.map((line) => line.text);
  }
  /** It has said the line it was asked for last. */
  over(which = this.said.length - 1): void {
    this.speaking = false;
    this.said[which].onend?.();
  }
}

const PIECES = ["Olive the Owl.", "Olive says: Hoo hoo!", "The Map."];
/** More than the breath between two pieces, and less than anybody waits for a line. */
const BREATH = 600;

async function setUp() {
  vi.resetModules();
  const speech = new Speech();
  vi.stubGlobal("window", { speechSynthesis: speech });
  vi.stubGlobal("SpeechSynthesisUtterance", Line);
  const { voice } = await import("./voice");
  voice.init();
  const told: (number | boolean)[] = [];
  const on = { onPiece: (index: number) => told.push(index), onEnd: (whole: boolean) => told.push(whole) };
  return { voice, speech, told, on };
}

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.resetModules();
});

describe("reading something long aloud", () => {
  it("says one piece after another with a breath between them, tells when each begins, and that all of it was read", async () => {
    const { voice, speech, told, on } = await setUp();
    voice.read(PIECES, on);
    expect(speech.words).toEqual(PIECES.slice(0, 1));
    expect(told).toEqual([0]);
    speech.over();
    // A breath first.
    vi.advanceTimersByTime(200);
    expect(speech.words).toHaveLength(1);
    vi.advanceTimersByTime(BREATH);
    expect(speech.words).toEqual(PIECES.slice(0, 2));
    speech.over();
    vi.advanceTimersByTime(BREATH);
    expect(told).toEqual([0, 1, 2]);
    speech.over();
    vi.advanceTimersByTime(BREATH);
    expect(told).toEqual([0, 1, 2, true]);
    vi.advanceTimersByTime(600_000);
    expect(speech.words).toEqual(PIECES);
    expect(told).toEqual([0, 1, 2, true]);
  });

  it("stops when it is asked to, in the middle of a piece or between two", async () => {
    for (const between of [false, true]) {
      const { voice, speech, told, on } = await setUp();
      voice.read(PIECES, on);
      if (between) speech.over();
      const before = speech.cancelled;
      voice.stop();
      expect(speech.cancelled).toBeGreaterThan(before);
      expect(told).toEqual([0, false]);
      // The browser says of a line it was told to drop that it is over, too.
      speech.over();
      vi.advanceTimersByTime(600_000);
      voice.stop();
      expect(speech.words).toHaveLength(1);
      expect(told).toEqual([0, false]);
    }
  });

  it("gives way to whatever else is said, and to another page", async () => {
    const { voice, speech, told, on } = await setUp();
    voice.read(PIECES, on);
    voice.speak("You found a star!");
    expect(told).toEqual([0, false]);
    vi.advanceTimersByTime(600_000);
    expect(speech.words).toEqual([PIECES[0], "You found a star!"]);

    voice.read(["Milo the Bunny.", "Milo says: Hello!"], on);
    voice.read(["Pip.", "Peep!"], on);
    expect(told).toEqual([0, false, 0, false, 0]);
    // What the browser says late of the page before does not turn the pieces of this one.
    speech.over(2);
    vi.advanceTimersByTime(BREATH);
    expect(speech.words.slice(2)).toEqual(["Milo the Bunny.", "Pip."]);
    speech.over(3);
    vi.advanceTimersByTime(BREATH);
    expect(speech.words.slice(2)).toEqual(["Milo the Bunny.", "Pip.", "Peep!"]);
  });

  it("is not given way to by a line with nothing in it to say", async () => {
    const { voice, told, on } = await setUp();
    voice.read(PIECES, on);
    voice.speak("🎉");
    expect(told).toEqual([0]);
  });

  it("goes on by itself when a browser has gone quiet without a word, and never waits for ever for one that says it still speaks", async () => {
    const { voice, speech, told, on } = await setUp();
    voice.read(PIECES, on);
    speech.speaking = false;
    vi.advanceTimersByTime(15_000);
    expect(told).toContain(1);
    // This one says for ever that it speaks. It gets more time, and is then cut short.
    speech.speaking = true;
    vi.advanceTimersByTime(60_000);
    expect(told).toContain(2);
    vi.advanceTimersByTime(60_000);
    expect(told).toEqual([0, 1, 2, true]);
  });

  it("does not mind when a line that was cut short is said to be over after all, however late", async () => {
    for (const late of [100, BREATH]) {
      const { voice, speech, told, on } = await setUp();
      voice.read(PIECES, on);
      speech.speaking = false;
      // Not a word comes from the browser, until the first line has been given up.
      while (speech.cancelled < 2) vi.advanceTimersByTime(50);
      vi.advanceTimersByTime(late);
      speech.said[0].onend?.();
      vi.advanceTimersByTime(BREATH);
      expect(speech.words).toEqual(PIECES.slice(0, 2));
      expect(told).toEqual([0, 1]);
    }
  });

  it("gives a long sentence the time it needs, also with a slow voice", async () => {
    const { voice, speech, told, on } = await setUp();
    const long = "Then she looked at the map again, and at the river, and at the hill behind the river, and at the bear who was sitting on it, asleep.";
    voice.read([long, "The end."], on);
    speech.speaking = true;
    // Some eleven letters a second is slow.
    vi.advanceTimersByTime((long.length / 11) * 1000);
    expect(told).toEqual([0]);
    speech.over();
    vi.advanceTimersByTime(BREATH);
    expect(told).toEqual([0, 1]);
  });

  it("goes on after a piece that could not be said, and leaves out one with nothing in it to say", async () => {
    const { voice, speech, told, on } = await setUp();
    voice.read(["One.", "🌈", "Three."], on);
    speech.said[0].onerror?.();
    vi.advanceTimersByTime(BREATH);
    expect(speech.words).toEqual(["One.", "Three."]);
    expect(told).toEqual([0, 2]);
  });

  it("gives up when two pieces running cannot be said: no page is raced through in silence", async () => {
    const { voice, speech, told, on } = await setUp();
    voice.read(["One.", "Two.", "Three.", "Four.", "Five.", "Six."], on);
    speech.said[0].onerror?.();
    vi.advanceTimersByTime(BREATH);
    // The one after it can be said, so it was only that one.
    speech.over();
    vi.advanceTimersByTime(BREATH);
    speech.said[2].onerror?.();
    vi.advanceTimersByTime(BREATH);
    speech.said[3].onerror?.();
    vi.advanceTimersByTime(60_000);
    expect(speech.words).toEqual(["One.", "Two.", "Three.", "Four."]);
    expect(told).toEqual([0, 1, 2, 3, false]);
  });

  it("can wait a moment before it begins, and does not begin at all when it is stopped, switched off or spoken over meanwhile", async () => {
    const { voice, speech, told, on } = await setUp();
    voice.read(PIECES, on, 900);
    vi.advanceTimersByTime(899);
    expect(speech.words).toEqual([]);
    expect(told).toEqual([]);
    vi.advanceTimersByTime(1);
    expect(speech.words).toEqual(PIECES.slice(0, 1));
    expect(told).toEqual([0]);
    voice.stop();
    for (const end of ["stopped", "switched off", "spoken over"]) {
      const { voice, speech, told, on } = await setUp();
      voice.read(PIECES, on, 900);
      vi.advanceTimersByTime(500);
      if (end === "stopped") voice.stop();
      else if (end === "switched off") voice.setEnabled(false);
      else voice.speak("Hello!");
      expect(told, end).toEqual([false]);
      vi.advanceTimersByTime(60_000);
      expect(speech.words, end).toEqual(end === "spoken over" ? ["Hello!"] : []);
      expect(told, end).toEqual([false]);
    }
  });

  it("says at once that nothing was read where there is no voice, or where it is switched off", async () => {
    const { voice, speech, told, on } = await setUp();
    voice.setEnabled(false);
    voice.read(PIECES, on);
    expect(told).toEqual([false]);
    voice.setEnabled(true);
    speech.voices = [];
    speech.changed?.();
    voice.read(PIECES, on);
    expect(told).toEqual([false, false]);
    expect(speech.words).toEqual([]);
  });

  it("ends when the voice is switched off, or when the device has none any more: a line is never sent away to be spoken", async () => {
    const one = await setUp();
    one.voice.read(PIECES, one.on);
    one.voice.setEnabled(false);
    expect(one.told).toEqual([0, false]);

    const { voice, speech, told, on } = await setUp();
    voice.read(PIECES, on);
    speech.voices = [{ name: "Far away", default: true, lang: "en-US", localService: false }];
    speech.changed?.();
    speech.over();
    vi.advanceTimersByTime(BREATH);
    expect(speech.words).toEqual(PIECES.slice(0, 1));
    expect(told).toEqual([0, false]);
  });

  it("can be stopped by whoever is told that a piece begins", async () => {
    const { voice, speech } = await setUp();
    const ends: boolean[] = [];
    voice.read(PIECES, { onPiece: () => voice.stop(), onEnd: (whole) => ends.push(whole) });
    vi.advanceTimersByTime(600_000);
    expect(ends).toEqual([false]);
    expect(speech.words).toEqual([]);
  });

  it("speaks with the voice of the device, as every other line", async () => {
    const { voice, speech } = await setUp();
    voice.read(PIECES);
    expect(speech.said[0].voice).toBe(speech.voices[0]);
  });
});
