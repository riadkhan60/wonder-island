/** The last chapter's two tunes: the first island's, gone to sleep, over the wide sea; and a dance out of seven islands' tunes for the party. */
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
