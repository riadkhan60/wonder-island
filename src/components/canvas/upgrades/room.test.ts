import { describe, expect, it } from "vitest";
import { WORLD_IDS } from "@/game/world/types";
import { ALLOWED, callsFor, HEAVIEST, roomFor, SPOKEN_FOR, type Newcomer } from "./room";

const NEWCOMERS: readonly Newcomer[] = ["rocks", "grass", "leaves", "mirror"];

describe("the room each island has left for what the new look adds", () => {
  it("is what the heaviest picture of it leaves of what is allowed, with a little to spare", () => {
    expect(Object.keys(HEAVIEST).sort()).toEqual([...WORLD_IDS].sort());
    for (const id of WORLD_IDS) {
      const added = NEWCOMERS.reduce((sum, what) => sum + roomFor(id, what), 0);
      expect(added + HEAVIEST[id].triangles, id).toBeLessThanOrEqual(ALLOWED.triangles - 8000);
      // Every one of them gets something worth having everywhere.
      for (const what of NEWCOMERS) expect(roomFor(id, what), `${id} ${what}`).toBeGreaterThan(2500);
    }
  });

  it("goes no further than what each of them has a use for", () => {
    // Stardust Moon has the lightest pictures there are: there is room for three times as much.
    expect(roomFor("moon", "grass")).toBe(36_000);
    expect(roomFor("moon", "leaves")).toBe(44_000);
    expect(roomFor("funfair", "grass")).toBeLessThan(12_000);
  });

  it("counts the full grid of the Canyon Cup, and gives most of what is left there to the rocks, as little else is found there", () => {
    expect(HEAVIEST.canyon.triangles).toBe(365_000);
    expect(roomFor("canyon", "rocks")).toBeGreaterThan(13_000);
    for (const what of NEWCOMERS) if (what !== "rocks") expect(roomFor("canyon", what), what).toBeLessThan(roomFor("canyon", "rocks") / 3);
    // Everywhere else the plants come first.
    for (const id of WORLD_IDS) if (id !== "canyon") expect(roomFor(id, "leaves"), id).toBeGreaterThan(roomFor(id, "rocks"));
  });

  it("leaves the mirror the draw calls that nothing else needs, and at least one on every island", () => {
    for (const id of WORLD_IDS) {
      expect(callsFor(id), id).toBeGreaterThanOrEqual(1);
      expect(callsFor(id) + HEAVIEST[id].calls + SPOKEN_FOR, id).toBeLessThanOrEqual(ALLOWED.calls);
      expect(callsFor(id), id).toBeLessThanOrEqual(14);
    }
    expect(callsFor("forest")).toBe(14);
    // Breezy Peaks asks for more of them than any other island does.
    expect(callsFor("peaks")).toBe(2);
  });
});
