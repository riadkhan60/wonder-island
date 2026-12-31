import { describe, expect, it } from "vitest";
import { buildClearZones } from "./layout";
import { FLOWER_KINDS, FLOWER_SIZE, GRASS_SIZE, REED_SIZE, generateScenery, getScenery } from "./scenery";
import { CAMERA } from "@/game/config/player";
import { GARDEN } from ".";
import { PAD_LINE, PATHS, POND } from "./sites";
import { pathDistance, terrainHeight } from "./terrain";
import { polylineDistance } from "../curves";

const apart = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);

describe("what grows in Dewdrop Garden", () => {
  const scenery = getScenery();
  const { flowers, grass, reeds, rocks, tufts, clover } = scenery;
  const boulders = rocks.filter((r) => r.solid);
  const stems = [
    ...flowers.map((f) => ({ x: f.x, z: f.z, reach: FLOWER_SIZE[f.kind].stem * f.scale, what: f.kind })),
    ...grass.map((g) => ({ x: g.x, z: g.z, reach: GRASS_SIZE.foot * g.scale, what: "grass" })),
    ...boulders.map((r) => ({ x: r.x, z: r.z, reach: r.scale, what: "boulder" })),
  ];

  it("grows the same garden from the same seed, and another from another", () => {
    expect(generateScenery()).toEqual(scenery);
    expect(generateScenery(7).flowers).not.toEqual(flowers);
  });

  it("is thick with stems, but not too many things to draw on a phone", () => {
    expect(flowers.length).toBeGreaterThanOrEqual(50);
    for (const kind of FLOWER_KINDS) expect(flowers.filter((f) => f.kind === kind).length, kind).toBeGreaterThan(10);
    expect(grass.length).toBeGreaterThanOrEqual(80);
    expect(grass.length).toBeLessThanOrEqual(120);
    expect(reeds.length).toBeGreaterThanOrEqual(35);
    expect(reeds.length).toBeLessThanOrEqual(60);
    expect(boulders.length).toBeGreaterThanOrEqual(15);
    expect(tufts.length).toBeGreaterThanOrEqual(150);
    expect(clover.length).toBeGreaterThanOrEqual(70);
  });

  it("stands everything on the ground where it is", () => {
    for (const thing of [...flowers, ...grass, ...reeds, ...rocks, ...tufts, ...clover]) expect(thing.y).toBeCloseTo(terrainHeight(thing.x, thing.z), 6);
  });

  const young = flowers.filter((f) => f.height < 4);
  const grown = flowers.filter((f) => f.height >= 4);

  it("lifts the head of every grown flower far over Milo's own", () => {
    for (const f of grown) expect(f.height - FLOWER_SIZE[f.kind].below * f.scale).toBeGreaterThan(4.5);
  });

  it("lets every third flower be a young one of each kind, its head as high as a child looks", () => {
    expect(young.length).toBeGreaterThan(flowers.length * 0.3);
    expect(young.length).toBeLessThan(flowers.length * 0.4);
    for (const kind of FLOWER_KINDS) expect(young.filter((f) => f.kind === kind).length, kind).toBeGreaterThanOrEqual(4);
    for (const f of young) {
      const size = FLOWER_SIZE[f.kind];
      // Its petals are off the ground, and no higher than the grass round it.
      expect(f.height - size.below * f.scale).toBeGreaterThan(0.9);
      expect(f.height + size.above * f.scale).toBeLessThan(4);
      expect(f.scale).toBeLessThan(0.6);
    }
  });

  it("shows the heads of most of its flowers from the path, without looking up", () => {
    // The picture reaches half the lens's angle over the middle of what the camera looks at.
    const upperEdge = (CAMERA.fov / 2) * (Math.PI / 180) - (GARDEN.cameraPitch ?? CAMERA.pitch);
    const eye = CAMERA.targetHeight + CAMERA.distance * Math.sin(GARDEN.cameraPitch ?? CAMERA.pitch);
    let near = 0;
    let shown = 0;
    for (const path of PATHS) {
      for (const at of path) {
        for (const f of flowers) {
          const away = apart(at, f);
          if (away > 30 || away < 4) continue;
          near++;
          if (Math.atan2(f.y + f.height - terrainHeight(at.x, at.z) - eye, away + CAMERA.distance) < upperEdge) shown++;
        }
      }
    }
    expect(shown / near).toBeGreaterThan(0.7);
  });

  it("never grows two flower heads into each other, whatever the seed", () => {
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      const { flowers } = generateScenery(seed);
      flowers.forEach((a, i) => {
        for (const b of flowers.slice(i + 1)) {
          const heads = FLOWER_SIZE[a.kind].reach * a.scale + FLOWER_SIZE[b.kind].reach * b.scale;
          expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(heads * 0.85);
        }
      });
    }
  }, 30_000);

  it("leaves room between any two stems for Shimmer to fly", () => {
    for (const [i, a] of stems.entries()) {
      for (const b of stems.slice(i + 1)) {
        const room = a.what === "boulder" || b.what === "boulder" ? 2.5 : 3.3;
        expect(apart(a, b) - a.reach - b.reach, `${a.what} at ${a.x.toFixed(1)},${a.z.toFixed(1)} and ${b.what}`).toBeGreaterThan(room);
      }
    }
  });

  it("leaves every clear zone and every path clear", () => {
    const zones = buildClearZones();
    for (const thing of stems) {
      expect(Math.min(...zones.map((zone) => apart(thing, zone) - zone.radius - thing.reach)), `${thing.what} at ${thing.x.toFixed(1)},${thing.z.toFixed(1)}`).toBeGreaterThanOrEqual(0);
      expect(pathDistance(thing.x, thing.z) - thing.reach).toBeGreaterThan(2.4);
    }
  });

  it("stands the reeds in the edge of the pond, away from the middle and the lily pads", () => {
    for (const r of reeds) {
      expect(Math.abs(apart(r, POND) - POND.radius)).toBeLessThan(4);
      expect(terrainHeight(r.x, r.z)).toBeLessThan(0.5);
      expect(polylineDistance(PAD_LINE.points, r.x, r.z)).toBeGreaterThan(5);
      // The top stands well out of the water.
      expect(r.y + r.height - REED_SIZE.head).toBeGreaterThan(1.5);
    }
  });
});
