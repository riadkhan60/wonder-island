import { describe, expect, it } from "vitest";
import { roadNearest } from "./circuit";
import { HOUSES, NPCS, buildClearZones } from "./layout";
import { pavedDistance } from "./paving";
import { BUSH_SIZE, PARTS_SIZE, TREE_SIZE, generateScenery, getScenery } from "./scenery";
import { BAY, CANAL, CIRCUIT, GAME_ROOMS } from "./sites";
import { canalDistance, terrainHeight } from "./terrain";

describe("the scenery of Cogwheel City", () => {
  const scenery = getScenery();
  const { trees, bushes, parts, pebbles, tufts } = scenery;
  const hard = [
    ...trees.map((t) => ({ x: t.x, z: t.z, reach: TREE_SIZE[t.kind].trunk * t.scale })),
    ...bushes.map((b) => ({ x: b.x, z: b.z, reach: BUSH_SIZE.reach * b.scale })),
    ...parts.map((c) => ({ x: c.x, z: c.z, reach: PARTS_SIZE[c.kind] * c.scale })),
  ];
  const outside = (t: { x: number; z: number }) => roadNearest(t.x, t.z).side > 0;

  it("grows the same city from the same seed, and another from another", () => {
    expect(generateScenery()).toEqual(scenery);
    expect(generateScenery(7).trees).not.toEqual(trees);
  });

  it("has plenty to look at, and few enough things to draw on a phone", () => {
    const counts = { trees: [60, 100], bushes: [40, 80], parts: [24, 48], pebbles: [30, 80], tufts: [120, 240] };
    const has = { trees, bushes, parts, pebbles, tufts };
    for (const [name, [least, most]] of Object.entries(counts)) {
      expect(has[name as keyof typeof has].length, name).toBeGreaterThanOrEqual(least);
      expect(has[name as keyof typeof has].length, name).toBeLessThanOrEqual(most);
    }
    for (const kind of ["round", "poplar"] as const) expect(trees.filter((t) => t.kind === kind).length, kind).toBeGreaterThan(12);
    for (const kind of ["cogs", "spring", "barrel"] as const) expect(parts.filter((c) => c.kind === kind).length, kind).toBeGreaterThan(4);
  });

  it("greens both the parks inside the race road and the shore outside it", () => {
    expect(trees.filter(outside).length).toBeGreaterThan(25);
    expect(trees.filter((t) => !outside(t)).length).toBeGreaterThan(18);
  });

  it("stands everything hard on dry land, well back from the race road, off the streets, outside every clear zone and with room to walk between", () => {
    const zones = buildClearZones();
    for (const [i, a] of hard.entries()) {
      expect(terrainHeight(a.x, a.z)).toBeGreaterThan(1.2);
      expect(roadNearest(a.x, a.z).distance - a.reach).toBeGreaterThan(CIRCUIT.halfWidth + 1.8);
      expect(pavedDistance(a.x, a.z) - a.reach).toBeGreaterThan(1.5);
      expect(canalDistance(a.x, a.z) - a.reach).toBeGreaterThan(CANAL.bank);
      for (const zone of zones) expect(Math.hypot(a.x - zone.x, a.z - zone.z), `${a.x},${a.z}`).toBeGreaterThanOrEqual(zone.radius + a.reach);
      for (const b of hard.slice(i + 1)) expect(Math.hypot(a.x - b.x, a.z - b.z) - a.reach - b.reach).toBeGreaterThan(1.8);
    }
  });

  it("keeps trees back from the friends, so that none fills the picture as Milo walks up to one", () => {
    for (const friend of NPCS) {
      for (const tree of trees) expect(Math.hypot(tree.x - friend.x, tree.z - friend.z), friend.id).toBeGreaterThan(5.4);
    }
  });

  it("hangs no tree's crown over the race road, a game's room, the racer's lane or through the wall of a house", () => {
    for (const tree of trees) {
      const reach = TREE_SIZE[tree.kind].reach * tree.scale;
      const where = `${tree.kind} at ${tree.x.toFixed(1)},${tree.z.toFixed(1)}`;
      expect(roadNearest(tree.x, tree.z).distance - reach, where).toBeGreaterThan(CIRCUIT.halfWidth + 0.3);
      for (const room of GAME_ROOMS) {
        const away = Math.hypot(Math.max(0, Math.abs(tree.x - room.x) - room.halfX), Math.max(0, Math.abs(tree.z - room.z) - room.halfZ));
        expect(away - reach, `${where} over ${room.what}`).toBeGreaterThan(0);
      }
      for (const house of HOUSES) expect(Math.hypot(tree.x - house.x, tree.z - house.z) - reach - house.radius, `${where} and ${house.id}`).toBeGreaterThan(0);
      expect(Math.hypot(tree.x - BAY.x, tree.z - BAY.z) - reach, where).toBeGreaterThan(2);
    }
  });

  it("leaves everything paved open to the sky, so that no crown comes between a child and where they are walking", () => {
    for (const tree of trees) expect(pavedDistance(tree.x, tree.z) - TREE_SIZE[tree.kind].reach * tree.scale, `${tree.x.toFixed(1)}, ${tree.z.toFixed(1)}`).toBeGreaterThan(0.2);
  });

  it("sits everything on the ground, and nothing small on a street, the road or in the canal", () => {
    for (const thing of [...trees, ...bushes, ...parts, ...pebbles, ...tufts]) expect(thing.y).toBeCloseTo(terrainHeight(thing.x, thing.z), 6);
    // Another two cities as well, so that it is no accident.
    const others = [generateScenery(7), generateScenery(8)].flatMap((city) => [...city.pebbles, ...city.tufts]);
    for (const thing of [...pebbles, ...tufts, ...others]) {
      expect(pavedDistance(thing.x, thing.z)).toBeGreaterThan(0.3);
      expect(roadNearest(thing.x, thing.z).distance).toBeGreaterThan(CIRCUIT.halfWidth + 0.3);
      expect(canalDistance(thing.x, thing.z)).toBeGreaterThan(0);
    }
  });
});
