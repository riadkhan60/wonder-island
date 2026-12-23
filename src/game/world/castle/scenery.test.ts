import { describe, expect, it } from "vitest";
import { BUBBLE_STOPS, DEN, NPCS, buildClearZones } from "./layout";
import { BUSH_SIZE, TREE_SIZE, generateScenery, getScenery } from "./scenery";
import { COURSE_HALF, HILL } from "./sites";
import { brookDistance, courseDistance, insideMoat, moatDistance, pathDistance, terrainHeight } from "./terrain";

describe("the scenery of Storybook Castle", () => {
  const scenery = getScenery();
  const hard = [
    ...scenery.trees.map((t) => ({ x: t.x, z: t.z, reach: TREE_SIZE[t.kind].trunk * t.scale, what: t.kind as string })),
    ...scenery.bushes.map((b) => ({ x: b.x, z: b.z, reach: BUSH_SIZE.reach * b.scale, what: "bush" })),
    ...scenery.rocks.filter((r) => r.solid).map((r) => ({ x: r.x, z: r.z, reach: r.scale, what: "boulder" })),
  ];

  it("grows the same castle from the same seed, and another from another", () => {
    expect(generateScenery(5)).toEqual(generateScenery(5));
    expect(generateScenery(5)).not.toEqual(generateScenery(6));
  });

  it("has plenty to look at, and few enough things to draw on a phone", () => {
    const count = (kind: string) => scenery.trees.filter((t) => t.kind === kind).length;
    expect(count("oak")).toBeGreaterThan(40);
    expect(count("poplar")).toBeGreaterThan(18);
    expect(count("apple")).toBeGreaterThanOrEqual(12);
    expect(scenery.trees.length).toBeLessThan(115);
    expect(scenery.bushes.length).toBeGreaterThan(35);
    expect(scenery.bushes.some((b) => b.roses) && scenery.bushes.some((b) => !b.roses)).toBe(true);
    expect(scenery.rocks.length).toBeLessThan(90);
    expect(scenery.tufts.length).toBeGreaterThan(120);
    expect(scenery.flowers.length).toBeGreaterThan(100);
  });

  it("stands everything hard on dry land in the park, off the course, the paths and the brooks, with room for a pony between", () => {
    const zones = buildClearZones().filter((zone) => zone.x !== HILL.x || zone.z !== HILL.z);
    for (const [i, a] of hard.entries()) {
      const where = `${a.what} at ${a.x.toFixed(1)}, ${a.z.toFixed(1)}`;
      expect(terrainHeight(a.x, a.z), where).toBeGreaterThan(0.6);
      expect(insideMoat(a.x, a.z), where).toBe(false);
      expect(moatDistance(a.x, a.z) - a.reach, where).toBeGreaterThan(3.2);
      expect(courseDistance(a.x, a.z) - a.reach, where).toBeGreaterThan(COURSE_HALF + 1);
      expect(brookDistance(a.x, a.z) - a.reach, where).toBeGreaterThan(1.9);
      expect(pathDistance(a.x, a.z) - a.reach, where).toBeGreaterThan(1.6);
      if (a.what !== "apple") for (const zone of zones) expect(Math.hypot(a.x - zone.x, a.z - zone.z), where).toBeGreaterThanOrEqual(zone.radius + a.reach - 1e-9);
      for (const b of hard.slice(i + 1)) expect(Math.hypot(a.x - b.x, a.z - b.z) - a.reach - b.reach, where).toBeGreaterThan(2.4);
    }
  });

  it("keeps the orchard on its hill, and nothing else there", () => {
    for (const tree of scenery.trees) {
      const onHill = Math.hypot(tree.x - HILL.x, tree.z - HILL.z) < HILL.radius - 1;
      expect(onHill, `${tree.kind} at ${tree.x.toFixed(1)}, ${tree.z.toFixed(1)}`).toBe(tree.kind === "apple");
    }
  });

  it("keeps trees back from the friends, so that none fills the picture as Milo walks up to one", () => {
    for (const npc of NPCS) for (const tree of scenery.trees) expect(Math.hypot(npc.x - tree.x, npc.z - tree.z), npc.id).toBeGreaterThan(5.4);
  });

  it("lets the sleeping face of Esme's den be seen from the way in and from where the bubble lands: no tree stands between", () => {
    const wayIn = { x: -57, z: 4 };
    const lands = BUBBLE_STOPS.find((stop) => stop.id === "den")!.stand;
    for (const from of [wayIn, lands]) {
      for (const across of [-2.5, 0, 2.5]) {
        const face = { x: DEN.x + 4, z: DEN.z + across };
        const long = Math.hypot(face.x - from.x, face.z - from.z);
        for (const tree of scenery.trees) {
          const along = ((tree.x - from.x) * (face.x - from.x) + (tree.z - from.z) * (face.z - from.z)) / long;
          if (along < 0 || along > long) continue;
          const beside = Math.abs((tree.x - from.x) * (face.z - from.z) - (tree.z - from.z) * (face.x - from.x)) / long;
          expect(beside, `${tree.kind} at ${tree.x.toFixed(1)}, ${tree.z.toFixed(1)}`).toBeGreaterThan(TREE_SIZE[tree.kind].reach * tree.scale);
        }
      }
    }
  });

  it("keeps the course mown and the paths bare: no tuft, flower or pebble on them", () => {
    for (const small of [...scenery.tufts, ...scenery.flowers, ...scenery.rocks.filter((r) => !r.solid)]) {
      expect(courseDistance(small.x, small.z)).toBeGreaterThan(COURSE_HALF);
      expect(pathDistance(small.x, small.z)).toBeGreaterThan(1.5);
      expect(insideMoat(small.x, small.z)).toBe(false);
    }
  });

  it("sits everything on the ground", () => {
    for (const thing of [...scenery.trees, ...scenery.bushes, ...scenery.rocks, ...scenery.tufts, ...scenery.flowers]) expect(thing.y).toBeCloseTo(terrainHeight(thing.x, thing.z), 5);
  });
});
