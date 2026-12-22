import { describe, expect, it } from "vitest";
import { pathsDistance } from "../curves";
import { slopeDegrees } from "../heights";
import { HOUSES, buildClearZones } from "./layout";
import { BUSH_SIZE, CLUTTER_SIZE, TREE_SIZE, generateScenery, getScenery } from "./scenery";
import { PATHS, PAVED, PIPE_YARD, QUARRY, STREET, STREETS, type LevelRect } from "./sites";
import { terrainHeight } from "./terrain";

type Spot = { x: number; z: number };

const apart = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.z - b.z);
const CLEAR = STREET.halfWidth + STREET.verge;
const streetDistance = (p: Spot) => pathsDistance(STREETS, p.x, p.z);
const rectDistance = (r: LevelRect, p: Spot) => Math.hypot(Math.max(r.west - p.x, 0, p.x - r.east), Math.max(r.north - p.z, 0, p.z - r.south));
/** How far a spot is from the paved ground: the square, the games' grounds, the digger's bay and the pipe yard. */
const pavedDistance = (p: Spot) => Math.min(...[...PAVED, PIPE_YARD.ground].map((r) => rectDistance(r, p)));

describe("the scenery of Builder's Town", () => {
  const scenery = getScenery();
  const { trees, bushes, rocks, cones, pallets, bricks, pipes, tufts } = scenery;
  const boulders = rocks.filter((r) => r.solid);
  const pebbles = rocks.filter((r) => !r.solid);
  /** Everything hard, with how far it reaches from its middle. */
  const hard = [
    ...trees.map((t) => ({ x: t.x, z: t.z, reach: TREE_SIZE[t.kind].trunk * t.scale, what: `${t.kind} tree` })),
    ...bushes.map((b) => ({ x: b.x, z: b.z, reach: BUSH_SIZE.reach * b.scale, what: "bush" })),
    ...boulders.map((r) => ({ x: r.x, z: r.z, reach: r.scale, what: "boulder" })),
    ...cones.map((c) => ({ x: c.x, z: c.z, reach: CLUTTER_SIZE.cone * c.scale, what: "cone" })),
    ...pallets.map((p) => ({ x: p.x, z: p.z, reach: CLUTTER_SIZE.pallet * p.scale, what: "pallet stack" })),
    ...bricks.map((b) => ({ x: b.x, z: b.z, reach: CLUTTER_SIZE.bricks * b.scale, what: "brick pile" })),
    ...pipes.map((p) => ({ x: p.x, z: p.z, reach: CLUTTER_SIZE.pipes * p.scale, what: "pipe stack" })),
  ];
  const where = (thing: (typeof hard)[number]) => `a ${thing.what} at ${thing.x.toFixed(1)}, ${thing.z.toFixed(1)}`;

  it("grows the same town from the same seed, and another from another", () => {
    expect(generateScenery()).toEqual(scenery);
    const other = generateScenery(7);
    expect(other.trees).not.toEqual(trees);
    expect(other.cones).not.toEqual(cones);
  });

  it("is a building site with plenty to look at, and few enough things to draw on a phone", () => {
    expect(trees.length).toBeGreaterThanOrEqual(70);
    expect(trees.length).toBeLessThanOrEqual(110);
    for (const kind of ["round", "tall"] as const) expect(trees.filter((t) => t.kind === kind).length, kind).toBeGreaterThan(20);
    expect(bushes.length).toBeGreaterThanOrEqual(40);
    expect(bushes.length).toBeLessThanOrEqual(80);
    expect(boulders.length).toBeGreaterThanOrEqual(15);
    expect(boulders.length).toBeLessThanOrEqual(35);
    expect(pebbles.length).toBeGreaterThanOrEqual(40);
    expect(pebbles.length).toBeLessThanOrEqual(100);
    expect(cones.length).toBeGreaterThanOrEqual(20);
    expect(cones.length).toBeLessThanOrEqual(40);
    expect(pallets.length).toBeGreaterThanOrEqual(8);
    expect(pallets.length).toBeLessThanOrEqual(20);
    expect(bricks.length).toBeGreaterThanOrEqual(8);
    expect(bricks.length).toBeLessThanOrEqual(20);
    expect(pipes.length).toBeGreaterThanOrEqual(6);
    expect(pipes.length).toBeLessThanOrEqual(16);
    expect(tufts.length).toBeGreaterThanOrEqual(150);
    expect(tufts.length).toBeLessThanOrEqual(280);
  });

  it("stands everything on the ground where it is", () => {
    for (const thing of [...trees, ...bushes, ...rocks, ...cones, ...pallets, ...bricks, ...pipes, ...tufts]) {
      expect(thing.y).toBeCloseTo(terrainHeight(thing.x, thing.z), 6);
    }
  });

  it("keeps everything off the streets, the square, the games' ground and the paths", () => {
    for (const thing of hard) {
      expect(streetDistance(thing) - thing.reach, where(thing)).toBeGreaterThanOrEqual(CLEAR);
      expect(pavedDistance(thing) - thing.reach, where(thing)).toBeGreaterThan(0.5);
      expect(pathsDistance(PATHS, thing.x, thing.z) - thing.reach, where(thing)).toBeGreaterThan(1);
    }
    // Pebbles and tufts are only looked at, but none lies on a street or on paved ground either.
    for (const small of [...pebbles, ...tufts]) {
      expect(streetDistance(small), `${small.x}, ${small.z}`).toBeGreaterThan(STREET.halfWidth + 0.5);
      expect(pavedDistance(small), `${small.x}, ${small.z}`).toBeGreaterThan(0.3);
    }
  });

  it("grows trees and settles boulders only on dry, gentle ground, and none on the sand hill", () => {
    for (const tree of trees) {
      expect(tree.y, `${tree.x}, ${tree.z}`).toBeGreaterThan(1.3);
      expect(slopeDegrees(terrainHeight, tree.x, tree.z), `${tree.x}, ${tree.z}`).toBeLessThan(14);
      expect(apart(tree, QUARRY.hill), `${tree.x}, ${tree.z}`).toBeGreaterThan(QUARRY.hill.radius);
    }
    for (const rock of boulders) {
      expect(rock.y, `${rock.x}, ${rock.z}`).toBeGreaterThan(0.95);
      expect(slopeDegrees(terrainHeight, rock.x, rock.z), `${rock.x}, ${rock.z}`).toBeLessThan(20);
    }
  });

  it("piles the builders' cones, pallets, bricks and pipes near the work", () => {
    const work = [...PAVED, PIPE_YARD.ground];
    for (const thing of hard) {
      if (!["cone", "pallet stack", "brick pile", "pipe stack"].includes(thing.what)) continue;
      const nearest = Math.min(...HOUSES.map((h) => apart(h, thing) - h.radius), ...work.map((r) => rectDistance(r, thing)));
      expect(nearest, where(thing)).toBeLessThan(10);
    }
  });

  it("leaves every clear zone clear", () => {
    const zones = buildClearZones();
    for (const thing of hard) {
      const nearest = Math.min(...zones.map((zone) => apart(thing, zone) - zone.radius));
      expect(nearest, where(thing)).toBeGreaterThanOrEqual(0);
    }
  });

  it("gives every tree, bush, rock and pile room, so Milo and the digger can weave between them", () => {
    for (const [i, a] of hard.entries()) {
      for (const b of hard.slice(i + 1)) expect(apart(a, b) - a.reach - b.reach, `${where(a)} vs ${where(b)}`).toBeGreaterThan(2.2);
    }
  });
});
