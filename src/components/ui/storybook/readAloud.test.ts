import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Listener } from "@/game/audio/voice";
import { pageOf } from "@/game/storybook/pages";
import { spokenPieces } from "@/game/storybook/spoken";
import { PICTURE_FIRST_MS, ReadAloud } from "./readAloud";

/** A voice that says what the test wants it to. */
class FakeVoice {
  read_: { pieces: readonly string[]; listener: Listener } | null = null;
  readings: string[] = [];
  private waiting: ReturnType<typeof setTimeout> | undefined;
  read = (pieces: readonly string[], listener: Listener = {}, after = 0) => {
    this.stop();
    this.read_ = { pieces, listener };
    const begin = () => {
      this.readings.push(pieces[0]);
      this.piece(0);
    };
    if (after > 0) this.waiting = setTimeout(begin, after);
    else begin();
  };
  stop = () => {
    clearTimeout(this.waiting);
    this.over(false);
  };
  piece(index: number): void {
    this.read_!.listener.onPiece?.(index);
  }
  over(whole: boolean): void {
    const was = this.read_;
    this.read_ = null;
    was?.listener.onEnd?.(whole);
  }
}

const olive = pageOf("olive");
const pip = pageOf("pip");
const firstWords = (who: string) => spokenPieces(pageOf(who))[0].text;

function setUp() {
  const voice = new FakeVoice();
  const read: string[] = [];
  const book = new ReadAloud(voice, (who) => read.push(who));
  let told = 0;
  const off = book.subscribe(() => (told += 1));
  book.open(olive);
  return { voice, read, book, off, told: () => told };
}

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

describe("reading the book aloud", () => {
  it("begins when it is asked to, and marks the piece that is being read", () => {
    const { voice, book, told } = setUp();
    vi.advanceTimersByTime(60_000);
    expect(voice.readings).toEqual([]);
    expect(book.now()).toEqual({ reading: false, piece: null });
    book.press();
    expect(voice.readings).toEqual([firstWords("olive")]);
    expect(book.now()).toEqual({ reading: true, piece: "name" });
    const before = told();
    voice.piece(1);
    expect(told()).toBeGreaterThan(before);
    expect(book.now()).toEqual({ reading: true, piece: "says" });
    // Whoever draws the page may ask as often as they like.
    expect(book.now()).toBe(book.now());
  });

  it("stops when the button is pressed again, and reads no other page then", () => {
    const { voice, book } = setUp();
    book.press();
    book.press();
    expect(voice.read_).toBeNull();
    expect(book.now()).toEqual({ reading: false, piece: null });
    book.open(pip);
    vi.advanceTimersByTime(60_000);
    expect(voice.readings).toHaveLength(1);
  });

  it("goes on with the next page once its picture stands, and can be stopped before that", () => {
    const { voice, book } = setUp();
    book.press();
    book.open(pip);
    expect(book.now()).toEqual({ reading: true, piece: null });
    vi.advanceTimersByTime(PICTURE_FIRST_MS - 1);
    expect(voice.readings).toHaveLength(1);
    vi.advanceTimersByTime(1);
    expect(voice.readings).toEqual([firstWords("olive"), firstWords("pip")]);
    book.open(olive);
    book.press();
    expect(book.now()).toEqual({ reading: false, piece: null });
    vi.advanceTimersByTime(60_000);
    expect(voice.readings).toHaveLength(2);
  });

  it("reads only the page at which somebody stays when the pages are turned quickly", () => {
    const { voice, book } = setUp();
    book.press();
    for (const who of ["dottie", "pip", "pop", "puddle"]) {
      book.open(pageOf(who));
      vi.advanceTimersByTime(PICTURE_FIRST_MS / 2);
    }
    vi.advanceTimersByTime(60_000);
    expect(voice.readings).toEqual([firstWords("olive"), firstWords("puddle")]);
  });

  it("tells whose story has been read to its end; the next page is read too, and the same one again if it is asked to", () => {
    const { voice, book, read } = setUp();
    book.press();
    voice.over(true);
    expect(read).toEqual(["olive"]);
    expect(book.now()).toEqual({ reading: false, piece: null });
    book.press();
    expect(voice.readings).toEqual([firstWords("olive"), firstWords("olive")]);
    voice.over(true);
    book.open(pip);
    expect(book.now().reading).toBe(true);
    vi.advanceTimersByTime(PICTURE_FIRST_MS);
    expect(voice.readings).toHaveLength(3);
    expect(read).toEqual(["olive", "olive"]);
  });

  it("is over when something else is said, the voice is switched off or somebody looks away: nothing starts by itself after that", () => {
    const { voice, book, read } = setUp();
    book.press();
    voice.over(false);
    expect(book.now()).toEqual({ reading: false, piece: null });
    expect(read).toEqual([]);
    book.open(pip);
    vi.advanceTimersByTime(60_000);
    expect(voice.readings).toHaveLength(1);
  });

  it("does not begin the next page either when the voice is stopped while its picture still stands up: the screen may have been switched off", () => {
    const { voice, book } = setUp();
    book.press();
    book.open(pip);
    vi.advanceTimersByTime(PICTURE_FIRST_MS / 2);
    voice.stop();
    expect(book.now()).toEqual({ reading: false, piece: null });
    vi.advanceTimersByTime(60_000);
    expect(voice.readings).toEqual([firstWords("olive")]);
  });

  it("falls silent when the book is closed, also while it waits for a picture, and can be opened again", () => {
    for (const waiting of [false, true]) {
      const { voice, book, told, off } = setUp();
      book.press();
      if (waiting) book.open(pip);
      book.close();
      expect(voice.read_).toBeNull();
      expect(book.now().reading).toBe(false);
      vi.advanceTimersByTime(60_000);
      expect(voice.readings).toHaveLength(1);
      off();
      const before = told();
      book.open(pip);
      book.press();
      expect(voice.readings).toHaveLength(2);
      expect(told()).toBe(before);
    }
  });

  it("rests while somebody looks for another page, and goes on with the one they choose", () => {
    const { voice, book } = setUp();
    book.press();
    book.lookAway();
    expect(voice.read_).toBeNull();
    expect(book.now()).toEqual({ reading: false, piece: null });
    vi.advanceTimersByTime(60_000);
    expect(voice.readings).toHaveLength(1);
    book.open(pip);
    vi.advanceTimersByTime(PICTURE_FIRST_MS);
    expect(voice.readings).toEqual([firstWords("olive"), firstWords("pip")]);
    // Also when they come back to the page where they were.
    book.lookAway();
    book.open(pip);
    vi.advanceTimersByTime(PICTURE_FIRST_MS);
    expect(voice.readings).toHaveLength(3);
    // Whoever was not being read to is not read to now either.
    book.press();
    book.lookAway();
    book.open(olive);
    vi.advanceTimersByTime(60_000);
    expect(voice.readings).toHaveLength(3);
  });

  it("does not begin again for the page that is open already", () => {
    const { voice, book } = setUp();
    book.press();
    book.open(olive);
    expect(voice.read_).not.toBeNull();
    vi.advanceTimersByTime(60_000);
    expect(voice.readings).toHaveLength(1);
  });
});
