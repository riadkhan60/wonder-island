/** The notes in the snores: how each island's own tune begins. */
import { describe, expect, it } from "vitest";
import { WORLD_IDS, type WorldId } from "@/game/world/types";
import { melodyOf } from "@/test/tunes";
import { GUEST_WORLDS } from "./cast";
import { MOTIFS } from "./motifs";
import { snoresOf } from "./snores";

/** What the script that makes the sounds calls an island's tune. */
const tuneOf = (world: WorldId) => (world === "forest" ? "music" : `${world}Music`);
/** From each note to the next: the same in every key. */
const steps = (notes: readonly number[]): string => notes.slice(1).map((note, i) => note - notes[i]).join(" ");
/** What the snores of an island's cloud ring as they pop. */
const rung = (world: (typeof GUEST_WORLDS)[number]) => MOTIFS[world].slice(0, snoresOf(world));

describe("the notes in the snores", () => {
  it.each(WORLD_IDS)("are out of the first bars of the island's own tune, one after another: %s", (world) => {
    const beginning = melodyOf(tuneOf(world))
      .slice(0, 3)
      .flat()
      .flatMap(({ pitch }) => (pitch === null ? [] : [pitch]));
    const { length } = MOTIFS[world];
    const runs = beginning.slice(length - 1).map((_, i) => steps(beginning.slice(i, i + length)));
    expect(runs).toContain(steps(MOTIFS[world]));
  });

  it("are other ones on every island, so that each cloud wakes to a tune of its own", () => {
    expect(new Set(WORLD_IDS.map((world) => MOTIFS[world].join(" "))).size).toBe(WORLD_IDS.length);
    expect(new Set(GUEST_WORLDS.map((world) => rung(world).join(" "))).size).toBe(GUEST_WORLDS.length);
  });

  it("are enough for every snore, and few enough to be rung in the time of a yawn", () => {
    for (const world of GUEST_WORLDS) expect(MOTIFS[world].length, world).toBeGreaterThanOrEqual(snoresOf(world));
    for (const world of WORLD_IDS) {
      expect(MOTIFS[world].length, world).toBeGreaterThanOrEqual(4);
      expect(MOTIFS[world].length, world).toBeLessThanOrEqual(7);
      // It goes somewhere.
      expect(new Set(MOTIFS[world]).size, world).toBeGreaterThan(2);
    }
  });

  it("go with the tune over the sea, whichever chord that is at: they are all notes of C major, and neither deep nor shrill", () => {
    for (const world of WORLD_IDS) {
      for (const note of MOTIFS[world]) {
        expect([0, 2, 4, 5, 7, 9, 11], `${world}: ${note}`).toContain(((note % 12) + 12) % 12);
        expect(note, world).toBeGreaterThanOrEqual(-8);
        expect(note, world).toBeLessThanOrEqual(12);
      }
    }
  });
});
