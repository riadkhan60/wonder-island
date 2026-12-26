import { describe, expect, it } from "vitest";
import { EVERYBODY, EXTRAS, HOSTS } from "@/game/chapter/cast";
import { WORLD_IDS } from "@/game/world/types";
import { getWorld } from "@/game/world/worlds";
import { familyOf } from "./family";

const everybody = ["milo", ...[...EVERYBODY, ...HOSTS, ...EXTRAS].map((one) => one.id)];

describe("whose family is whose", () => {
  it("knows every parent and all of their little ones, from both sides", () => {
    for (const { mission } of WORLD_IDS.map(getWorld)) {
      const little = mission.littleOnes.map(({ id }) => id);
      expect(familyOf(mission.host)).toContainEqual({ label: "Family", who: little });
      for (const id of little) expect(familyOf(id)).toEqual([{ label: "Family", who: [mission.host, ...little.filter((other) => other !== id)] }]);
    }
  });

  it("knows who is whose cousin, sister, lamb and team", () => {
    expect(familyOf("freddie")).toEqual([{ label: "Cousins", who: ["tansy", "teasel"] }]);
    expect(familyOf("teasel")).toEqual([{ label: "Cousins", who: ["freddie", "tansy"] }]);
    expect(familyOf("shimmer")).toEqual([{ label: "Family", who: ["darcy"] }]);
    expect(familyOf("darcy")).toEqual([
      { label: "Family", who: ["shimmer"] },
      { label: "Team", who: ["glint", "twizzle", "sunbeam"] },
    ]);
    expect(familyOf("lola")).toEqual([{ label: "Flock", who: EXTRAS.map((lamb) => lamb.id) }]);
    expect(familyOf("lamb-blue-1")).toEqual([{ label: "Flock", who: ["lola", "lamb-blue-2", "lamb-blue-3", "lamb-yellow-1", "lamb-yellow-2", "lamb-yellow-3"] }]);
    expect(familyOf("yuki")).toEqual([{ label: "Team", who: ["barley", "bramble", "clover"] }]);
    expect(familyOf("monty")).toEqual([{ label: "Team", who: ["zola", "skip", "pepper"] }]);
  });

  it("knows who rides whom", () => {
    expect(familyOf("milo")).toEqual([{ label: "Pony", who: ["pony-domino"] }]);
    expect(familyOf("pony-domino")).toEqual([{ label: "Rider", who: ["milo"] }]);
    expect(familyOf("esme")).toContainEqual({ label: "Pony", who: ["pony-esme"] });
    expect(familyOf("pony-esme")).toEqual([{ label: "Rider", who: ["esme"] }]);
    for (const { id } of getWorld("castle").npcs) expect(familyOf(id)).toContainEqual({ label: "Pony", who: [`pony-${id}`] });
  });

  it("knows nobody who is not there, and nobody is their own family", () => {
    expect(familyOf("olive")).toEqual([]);
    for (const id of everybody)
      for (const { who } of familyOf(id)) {
        expect(who).not.toContain(id);
        for (const other of who) {
          expect(everybody).toContain(other);
          // Whoever is in somebody's family has them in theirs.
          expect(familyOf(other).some((kin) => kin.who.includes(id)), `${other} and ${id}`).toBe(true);
        }
      }
  });
});
