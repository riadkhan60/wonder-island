import { describe, expect, it } from "vitest";
import { WORLD_IDS } from "@/game/world/types";
import { ALLOWED, callsFor, HEAVIEST, roomFor, type Newcomer } from "./room";

const NEWCOMERS: readonly Newcomer[] = ["rocks", "grass", "leaves", "mirror"];

describe("the room each island has left for what the new look adds", () => {
  it("is what the heaviest picture of it leaves of what is allowed, with a little to spare", () => {
    expect(Object.keys(HEAVIEST).sort()).toEqual([...WORLD_IDS].sort());
    for (const id of WORLD_IDS) {
      const added = NEWCOMERS.reduce((sum, what) => sum + roomFor(id, what), 0);
      expect(added + HEAVIEST[id].triangles, id).toBeLessThanOrEqual(ALLOWED.triangles - 8000);
      // Every one of them gets something worth having everywhere.
      for (const what of NEWCOMERS) expect(roomFor(id, what), `${id} ${what}`).toBeGreaterThan(3000);
    }
  });

  it("goes no further than what each of them has a use for", () => {
    // Moonbeam Moon has the lightest pictures there are: there is room for three times as much.
    expect(roomFor("moon", "grass")).toBe(36_000);
    expect(roomFor("moon", "leaves")).toBe(44_000);
    expect(roomFor("funfair", "grass")).toBeLessThan(12_000);
  });

  it("leaves the mirror the draw calls that nothing else needs, and never less than none", () => {
    for (const id of WORLD_IDS) {
      expect(callsFor(id), id).toBeGreaterThanOrEqual(0);
      expect(callsFor(id) + HEAVIEST[id].calls, id).toBeLessThanOrEqual(ALLOWED.calls - 6);
      expect(callsFor(id), id).toBeLessThanOrEqual(14);
    }
    expect(callsFor("forest")).toBe(14);
    expect(callsFor("peaks")).toBe(1);
  });
});
