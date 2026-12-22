import { describe, expect, it, vi } from "vitest";
import { WORLD_IDS } from "@/game/world/types";
import { ALL_WORLDS } from "@/game/world/worlds";
import { CUP_FIELD, CUP_WORLD_IDS, CUP_WORLDS, familyOf, passengers, type RacerId } from "./cupField";
import { completeMission, createProgress, findLittleOne, type Progress } from "./progression";

// An island with one more world than has joined the Cup: the forest over again under another name, with a friend of its own who has three little ones of her own.
vi.mock("@/game/world/worlds", async (original) => {
  const real = await original<typeof import("@/game/world/worlds")>();
  const forest = real.ALL_WORLDS[0];
  const littleOnes = forest.mission.littleOnes.map((little) => ({ ...little, id: `new-${little.id}` }));
  const newcomer = { ...forest, id: "newcomer", stars: [], npcs: [{ ...forest.npcs[0], id: "nobody", name: "Nobody the Newcomer" }], mission: { ...forest.mission, host: "nobody", littleOnes } };
  return { ...real, ALL_WORLDS: [...real.ALL_WORLDS, newcomer] };
});

describe("a world that has not joined the Canyon Cup", () => {
  const nobody = "nobody" as RacerId;

  it("is on the island all the same", () => {
    // Whistle Junction, Puffin Harbour and Dewdrop Garden have not joined the race yet either.
    expect(ALL_WORLDS.map((world) => world.id as string)).toContain("newcomer");
    expect(ALL_WORLDS).toHaveLength(WORLD_IDS.length + 1);
  });

  it("sends nobody to the race, so the field is who it was", () => {
    expect(CUP_WORLDS.map((world) => world.id)).toEqual([...CUP_WORLD_IDS]);
    expect(CUP_FIELD).not.toContain(nobody);
    expect(CUP_FIELD).toHaveLength(62);
  });

  it("has no family riding in any kart, whether or not its little ones are home", () => {
    expect(familyOf(nobody)).toBeNull();
    let progress = createProgress();
    for (const little of ALL_WORLDS[0].mission.littleOnes) progress = findLittleOne(progress, little.id);
    progress = completeMission(progress, "forest");
    // The newcomer's rescue done too: a page of progress like the forest's finished one.
    const everyone = { ...progress, newcomer: progress.forest } as Progress;
    expect(passengers(nobody, progress)).toBeNull();
    expect(passengers(nobody, everyone)).toBeNull();
    // The forest's own family rides as it always did.
    expect(passengers("dottie", everyone)).toEqual({ kind: "duckling", count: 3 });
  });
});
