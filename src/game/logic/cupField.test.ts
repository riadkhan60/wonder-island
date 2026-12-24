import { describe, expect, it } from "vitest";
import { ALL_WORLDS } from "@/game/world/worlds";
import { CUP_FIELD, CUP_WORLDS, familyOf, passengers, racerName } from "./cupField";
import { completeMission, createProgress, findLittleOne } from "./progression";
import { MARMOTS } from "./sledRace";

describe("who races in the Canyon Cup", () => {
  it("is every friend from every world that has joined the Cup, then Skip, Pepper and Monty, then the three marmots of the sled run", () => {
    expect(CUP_WORLDS.map((world) => world.id)).toEqual(["forest", "snow", "beach", "meadow", "valley", "savanna", "jungle", "moon", "reef", "peaks", "canyon", "town", "railway", "harbour", "garden", "city", "castle", "funfair", "airfield"]);
    const friends = CUP_WORLDS.flatMap((world) => world.npcs.map((npc) => npc.id));
    expect(friends).toHaveLength(105);
    expect(CUP_FIELD).toEqual([...friends, "skip", "pepper", "monty", ...MARMOTS.map((marmot) => marmot.id)]);
    expect(new Set(CUP_FIELD).size).toBe(CUP_FIELD.length);
    expect(CUP_FIELD).toHaveLength(111);
  });

  it("calls each racer by their first name", () => {
    expect(racerName("hattie")).toBe("Hattie");
    expect(racerName("gigi")).toBe("Gigi");
    expect(racerName("zola")).toBe("Zola");
    expect(racerName("freddie")).toBe("Freddie");
    expect(racerName("gulliver")).toBe("Gulliver");
    expect(racerName("darcy")).toBe("Darcy");
    expect(racerName("kora")).toBe("Kora");
    expect(racerName("percy")).toBe("Percy");
    expect(racerName("vera")).toBe("Vera");
    expect(racerName("suki")).toBe("Suki");
    expect(racerName("skip")).toBe("Skip");
    expect(racerName("monty")).toBe("Monty");
    expect(racerName("bramble")).toBe("Bramble");
    for (const id of CUP_FIELD) expect(racerName(id), id).toMatch(/^[A-Z][a-z]+$/);
  });
});

describe("who rides along in a racer's kart", () => {
  it("is a grown-up's own little ones, all of them, once Milo has brought them home", () => {
    let progress = createProgress();
    expect(passengers("dottie", progress)).toBeNull();
    for (const little of ALL_WORLDS.find((world) => world.id === "forest")!.mission.littleOnes) progress = findLittleOne(progress, little.id);
    // Found, but not yet home with her: still nobody in her kart.
    expect(passengers("dottie", progress)).toBeNull();
    progress = completeMission(progress, "forest");
    expect(passengers("dottie", progress)).toEqual({ kind: "duckling", count: 3 });
  });

  it("is nobody for a racer who has no little ones", () => {
    const progress = everyoneHome();
    for (const id of ["olive", "bruno", "gigi", "zola", "skip", "pepper", "monty", "barley", "bramble", "clover"] as const) expect(passengers(id, progress), id).toBeNull();
  });

  it("is a grown-up's family, found or not yet, so that it can be got ready to ride before it does", () => {
    const progress = createProgress();
    expect(familyOf("juno")).toEqual({ kind: "kit", count: 5 });
    expect(familyOf("dottie")).toEqual({ kind: "duckling", count: 3 });
    for (const id of ["olive", "zola", "skip", "barley"] as const) expect(familyOf(id), id).toBeNull();
    for (const id of CUP_FIELD) {
      expect(passengers(id, progress), id).toBeNull();
      expect(passengers(id, everyoneHome()), id).toEqual(familyOf(id));
    }
  });

  it("is every family in the island once every rescue is done: nineteen karts with little ones in, eighty-seven little ones in all", () => {
    const families = CUP_FIELD.map((id) => passengers(id, everyoneHome())).filter((family) => family !== null);
    expect(families).toHaveLength(19);
    expect(families.reduce((sum, family) => sum + family.count, 0)).toBe(87);
    expect(passengers("juno", everyoneHome())).toEqual({ kind: "kit", count: 5 });
  });

  it("seats the five little ones of each of the newer worlds in their grown-up's kart once they are home", () => {
    const newer = [
      { world: "town", host: "bea", kind: "beaverkit" },
      { world: "railway", host: "daphne", kind: "fawn" },
      { world: "harbour", host: "marnie", kind: "puffling" },
      { world: "garden", host: "lacey", kind: "buglet" },
      { world: "city", host: "kora", kind: "joey" },
      { world: "castle", host: "esme", kind: "dragonet" },
      { world: "funfair", host: "vera", kind: "batling" },
      { world: "airfield", host: "suki", kind: "glider" },
    ] as const;
    for (const { world, host, kind } of newer) {
      expect(familyOf(host), host).toEqual({ kind, count: 5 });
      let progress = createProgress();
      for (const little of ALL_WORLDS.find(({ id }) => id === world)!.mission.littleOnes) progress = findLittleOne(progress, little.id);
      // Found, but not yet home: still nobody in the grown-up's kart.
      expect(passengers(host, progress), host).toBeNull();
      progress = completeMission(progress, world);
      expect(passengers(host, progress), host).toEqual({ kind, count: 5 });
    }
  });
});

/** Progress with every world's little ones found and home. */
function everyoneHome() {
  let progress = createProgress();
  for (const world of ALL_WORLDS) {
    for (const little of world.mission.littleOnes) progress = findLittleOne(progress, little.id);
    progress = completeMission(progress, world.id);
  }
  return progress;
}
