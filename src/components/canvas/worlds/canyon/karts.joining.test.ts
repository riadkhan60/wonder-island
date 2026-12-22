import { describe, expect, it, vi } from "vitest";
import { CUP_WORLD_IDS } from "@/game/logic/cupField";
import { kartLook, type Driver } from "./karts";
import { KART_TEAMS } from "./palette";

// An island with one more world than has joined the Cup: the forest over again under another name, with one friend of its own.
vi.mock("@/game/world/worlds", async (original) => {
  const real = await original<typeof import("@/game/world/worlds")>();
  const forest = real.ALL_WORLDS[0];
  const littleOnes = forest.mission.littleOnes.map((little) => ({ ...little, id: `new-${little.id}` }));
  const newcomer = { ...forest, id: "newcomer", stars: [], npcs: [{ ...forest.npcs[0], id: "nobody", name: "Nobody the Newcomer" }], mission: { ...forest.mission, host: "nobody", littleOnes } };
  return { ...real, ALL_WORLDS: [...real.ALL_WORLDS, newcomer] };
});

describe("a friend from a world that has not joined the Canyon Cup", () => {
  it("has no kart, and says so rather than being handed one with no colour", () => {
    expect(() => kartLook("nobody" as Driver)).toThrow(/races in the Canyon Cup/);
    // Everyone who does race still has their world's colours.
    expect(kartLook("olive")).toEqual(KART_TEAMS.forest);
    expect(kartLook("bea")).toEqual(KART_TEAMS.town);
  });

  it("needs no team colour: there is one for each world that has joined, and no other", () => {
    expect(Object.keys(KART_TEAMS).sort()).toEqual([...CUP_WORLD_IDS].sort());
  });
});
