/** The last chapter's three tunes: the first island's, gone to sleep, over the wide sea; a dance out of seven islands' tunes for the party; and for Friendship Field one in which everybody plays after Milo what he whistles. */
import { describe, expect, it } from "vitest";
import { PARTY } from "@/game/chapter/party";
import { BREATH } from "@/game/chapter/snores";
import { melodyOf, type WrittenNote } from "@/test/tunes";
import { MUSIC_LOOPS } from "./audio";

type Bars = readonly (readonly WrittenNote[])[];
const pitches = (bars: Bars) => bars.flat().flatMap(({ pitch }) => (pitch === null ? [] : [pitch]));
/** From each note to the next, which is the same in every key, and how long each is. */
const steps = (bars: Bars) => pitches(bars).map((pitch, i, all) => (i ? pitch - all[i - 1] : 0));
const lengths = (bars: Bars) => bars.map((bar) => bar.map(({ beats }) => beats));
const howLong = (bars: Bars) => bars.map((bar) => bar.reduce((sum, { beats }) => sum + beats, 0));
/** C major, counted from the A in the middle of a piano. */
const inC = (pitch: number) => [0, 2, 4, 5, 7, 9, 11].includes((((pitch - 3) % 12) + 12) % 12);

describe("the tune over the wide sea", () => {
  const sea = melodyOf("seaMusic");

  it("is the tune with which the game begins, gone to sleep: the same notes, one after another, in slow waltz time", () => {
    const first = melodyOf("music");
    expect(pitches(sea)).toEqual(pitches(first));
    expect(sea).toHaveLength(first.length * 2);
    for (const beats of howLong(sea)) expect(beats).toBeCloseTo(3, 9);
  });

  it("goes as slowly as a cloud breathes: one bar in, and one bar out", () => {
    expect(MUSIC_LOOPS["music-sea"][1] / sea.length).toBeCloseTo((BREATH.time * 1000) / 2, 6);
  });
});

describe("the tune of the party", () => {
  const party = melodyOf("partyMusic");
  /** What the script that makes the sounds calls the tunes of the islands it goes through. */
  const ISLANDS = ["music", "beachMusic", "valleyMusic", "peaksMusic", "townMusic", "canyonMusic", "airfieldMusic"];

  it.each(ISLANDS.map((tune, i) => [tune, i] as const))("has an island's tune in it, just as it begins there: %s", (tune, i) => {
    const [here, there] = [party.slice(i * 2, i * 2 + 2), melodyOf(tune).slice(0, 2)];
    expect(steps(here)).toEqual(steps(there));
    expect(lengths(here)).toEqual(lengths(there));
  });

  it("is all in one key, and in two more bars everybody together brings it home to its first note", () => {
    expect(party).toHaveLength(ISLANDS.length * 2 + 2);
    expect(pitches(party).filter((pitch) => !inC(pitch))).toEqual([]);
    expect(((pitches(party).at(-1)! % 12) + 12) % 12).toBe(3);
  });

  it("beats as everybody dances, and goes round without a stumble", () => {
    for (const beats of howLong(party)) expect(beats).toBeCloseTo(4, 9);
    expect(MUSIC_LOOPS["music-party"][1]).toBeCloseTo(party.length * 4 * PARTY.beat * 1000, 6);
  });
});

describe("the tune of Friendship Field", () => {
  const field = melodyOf("fieldMusic");
  /** A bar, as notes that can be held against each other. */
  const bar = (n: number) => field[n - 1].map(({ beats, pitch }) => `${beats.toFixed(3)} ${pitch}`);
  const half = (n: number, second: boolean) => {
    const notes = field[n - 1];
    let beats = 0;
    return notes.filter((note) => {
      const here = beats >= 2 - 1e-9;
      beats += note.beats;
      return here === second;
    }).map(({ beats: long, pitch }) => `${long.toFixed(3)} ${pitch}`);
  };

  it("is follow the leader: what Milo whistles everybody plays after him, and closer and closer behind him", () => {
    // Two bars after him, twice; then one bar; then half a bar, twice.
    for (const [his, theirs] of [[1, 3], [2, 4], [5, 7], [6, 8], [9, 10]]) expect(bar(theirs), `bar ${theirs}`).toEqual(bar(his));
    for (const n of [11, 12]) expect(half(n, true), `bar ${n}`).toEqual(half(n, false));
    // And it is another tune every time.
    expect(new Set([1, 5, 9, 11, 12].map((n) => bar(n).join())).size).toBe(5);
  });

  it("then all of them play what he began with together, and run home down the scale", () => {
    expect(bar(13)).toEqual(bar(1));
    expect(bar(14)).toEqual(bar(2));
    const home = field[14].map(({ pitch }) => pitch!);
    expect(home).toHaveLength(8);
    home.slice(1).forEach((pitch, i) => expect(pitch).toBeLessThan(home[i]));
    expect(field[15][0].pitch).toBe(3);
  });

  it("and the big ones come after them, singing it half as fast and an octave lower", () => {
    const his = [...field[0], ...field[1]];
    const theirs = [...field[16], ...field[17], ...field[18], ...field[19]];
    expect(theirs.map(({ pitch }) => pitch! + 12)).toEqual(his.map(({ pitch }) => pitch));
    theirs.forEach(({ beats }, i) => expect(beats).toBeCloseTo(his[i].beats * 2, 9));
  });

  it("is in the key of all that rings in the field, and goes round without a stumble", () => {
    expect(field).toHaveLength(24);
    expect(pitches(field).filter((pitch) => !inC(pitch))).toEqual([]);
    for (const beats of howLong(field)) expect(beats).toBeCloseTo(4, 9);
    const [from, long, again] = MUSIC_LOOPS["music-field"];
    expect([from, again]).toEqual([1000, true]);
    // As fast as somebody skips: two beats to a second, near enough.
    expect(long / (field.length * 4)).toBeGreaterThan(470);
    expect(long / (field.length * 4)).toBeLessThan(560);
    expect(Number.isInteger(long)).toBe(true);
  });

  it("is a tune of its own, and none that is heard on an island", () => {
    const begins = (tune: string) => steps(melodyOf(tune).slice(0, 2)).join();
    for (const other of ["music", "snowMusic", "beachMusic", "meadowMusic", "valleyMusic", "savannaMusic", "jungleMusic", "moonMusic", "reefMusic", "peaksMusic", "canyonMusic", "townMusic", "railwayMusic", "harbourMusic", "gardenMusic", "cityMusic", "castleMusic", "funfairMusic", "airfieldMusic", "partyMusic"]) {
      expect(begins(other), other).not.toBe(begins("fieldMusic"));
    }
  });
});
