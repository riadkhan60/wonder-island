import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { inside } from "@/game/world/airfield/continents";
import { distanceToSegment2D } from "@/game/core/math";
import { SPIRAL_HEDGE } from "@/game/world/airfield/layout";
import { HEART_BED, PATCHWORK, PATCHWORKS, SPIRAL, STAR_BED, type Crop } from "@/game/world/airfield/sites";
import { terrainHeight } from "@/game/world/airfield/terrain";
import type { Point2 } from "@/game/world/types";
import { apart } from "@/test/colours";
import { bounds, corners, facesOf, lookingDownOn, reach, ready, triangles } from "@/test/models";
import { BED_CLUMPS, BED_SHAPES, buildCrop, CROP_KINDS, CROP_PLANTS, placeCrop } from "./fields";
import { BEDS_OF_FLOWERS, CROPS, GROUND } from "./palette";
import { buildPaving } from "./paving";

const down = lookingDownOn(facesOf(buildPaving()));
const painted = (x: number, z: number) => {
  const face = down(x, z);
  return face ? `#${face.colour.getHexString()}` : null;
};
const toEdge = (outline: readonly Point2[], x: number, z: number) => Math.min(...outline.map((a, i) => distanceToSegment2D(x, z, a.x, a.z, outline[(i + 1) % outline.length].x, outline[(i + 1) % outline.length].z)));

/** Places spread over a round bed, a hand's breadth from one to the next. */
function* over(bed: Point2 & { radius: number }): Generator<Point2> {
  for (let x = bed.x - bed.radius - 1; x <= bed.x + bed.radius + 1; x += 0.23) for (let z = bed.z - bed.radius - 1; z <= bed.z + bed.radius + 1; z += 0.23) yield { x, z };
}

describe("the two flower beds to look down on", () => {
  it("are a heart with its notch to the north and its tip to the south, and a star with one of its five points to the north", () => {
    const { heart, star } = BED_SHAPES;
    for (const [outline, bed] of [[heart, HEART_BED], [star, STAR_BED]] as const) {
      const far = outline.map((p) => Math.hypot(p.x - bed.x, p.z - bed.z));
      expect(Math.max(...far)).toBeCloseTo(bed.radius, 6);
      // The same to the left as to the right.
      for (const p of outline) expect(outline.some((q) => Math.abs(q.x - (2 * bed.x - p.x)) < 1e-6 && Math.abs(q.z - p.z) < 1e-6)).toBe(true);
    }
    const south = heart.reduce((a, b) => (b.z > a.z ? b : a));
    const north = heart.reduce((a, b) => (b.z < a.z ? b : a));
    expect(south.x).toBeCloseTo(HEART_BED.x, 6);
    expect(Math.abs(north.x - HEART_BED.x)).toBeGreaterThan(HEART_BED.radius * 0.35);
    expect(inside(heart, HEART_BED.x, north.z + 0.6)).toBe(false);
    expect(inside(heart, HEART_BED.x, HEART_BED.z)).toBe(true);
    // Five points as far out as they go, and five corners well in between them.
    const far = star.map((p) => Math.hypot(p.x - STAR_BED.x, p.z - STAR_BED.z));
    expect(far.filter((d) => d > STAR_BED.radius - 1e-6)).toHaveLength(5);
    expect(far.filter((d) => d < STAR_BED.radius * 0.5)).toHaveLength(5);
    expect(star.some((p) => Math.abs(p.x - STAR_BED.x) < 1e-6 && Math.abs(p.z - (STAR_BED.z - STAR_BED.radius)) < 1e-6)).toBe(true);
  });

  it.each([["heart", HEART_BED], ["star", STAR_BED]] as const)("the %s is painted on the ground in one colour with a pale line round it, and the grass is bare beyond", (kind, bed) => {
    const outline = BED_SHAPES[kind];
    let [within, line, beyond] = [0, 0, 0];
    for (const { x, z } of over(bed)) {
      const edge = toEdge(outline, x, z);
      if (edge < 0.1) {
        expect(painted(x, z), `line ${x},${z}`).toBe(BEDS_OF_FLOWERS.line);
        line++;
      } else if (edge > 0.45) {
        const here = inside(outline, x, z);
        // Beyond it there is grass, plain or mown in stripes.
        if (here) expect(painted(x, z), `${x},${z}`).toBe(BEDS_OF_FLOWERS[kind].soil);
        else expect([null, ...GROUND.mown], `${x},${z}`).toContain(painted(x, z));
        if (here) within++;
        else beyond++;
      }
    }
    expect(within).toBeGreaterThan(300);
    expect(line).toBeGreaterThan(20);
    expect(beyond).toBeGreaterThan(300);
  });

  it.each([["heart", HEART_BED], ["star", STAR_BED]] as const)("the %s is full of flowers, a row of pale ones along its edge and its own colour all through it", (kind, bed) => {
    const outline = BED_SHAPES[kind];
    const mine = BED_CLUMPS.filter((clump) => Math.hypot(clump.x - bed.x, clump.z - bed.z) < bed.radius + 1);
    const { edge, middle } = BEDS_OF_FLOWERS[kind];
    for (const clump of mine) {
      expect(inside(outline, clump.x, clump.z)).toBe(true);
      expect(clump.y).toBeCloseTo(terrainHeight(clump.x, clump.z), 2);
      const from = toEdge(outline, clump.x, clump.z);
      expect(from).toBeGreaterThan(0.3);
      expect(clump.colour).toBe(from < 0.6 ? edge : middle);
    }
    mine.forEach((a, i) => mine.slice(0, i).forEach((b) => expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(0.5)));
    // No bare patch in the middle, and no gap in the row along the edge.
    for (const { x, z } of over(bed)) if (inside(outline, x, z) && toEdge(outline, x, z) > 0.4) expect(mine.some((clump) => Math.hypot(clump.x - x, clump.z - z) < 0.8), `${x},${z}`).toBe(true);
    expect(mine.length).toBeLessThan(175);
  });

  it("stand out from the grass and from each other", () => {
    const { heart, star, line } = BEDS_OF_FLOWERS;
    for (const colour of [heart.soil, heart.middle, star.soil, star.middle, line]) for (const grass of [GROUND.grass, GROUND.grassDeep]) expect(apart(colour, grass), colour).toBeGreaterThan(0.2);
    expect(apart(heart.middle, star.middle)).toBeGreaterThan(0.15);
    expect(apart(heart.soil, heart.middle)).toBeLessThan(0.16);
    expect(apart(star.soil, star.middle)).toBeLessThan(0.16);
  });
});

/** The four fields of a patchwork, from the north-west round by the north-east, the way a clock goes. */
const QUARTERS = [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const;
const FIELD_HALF = (PATCHWORK.half - PATCHWORK.gap / 2) / 2;
const fields = PATCHWORKS.flatMap((patch) => patch.crops.map((crop, i) => ({ patch: patch.id, crop, x: patch.x + QUARTERS[i][0] * (PATCHWORK.half - FIELD_HALF), z: patch.z + QUARTERS[i][1] * (PATCHWORK.half - FIELD_HALF) })));

describe("the patchwork fields", () => {
  it("grow in each quarter what the map says, in rows on soil of its own, with grass between the fields", () => {
    expect(fields).toHaveLength(12);
    for (const { patch, crop, x, z } of fields) {
      const label = `${patch} ${crop}`;
      const mine = Object.entries(CROP_PLANTS).flatMap(([kind, plants]) => plants.filter((p) => Math.abs(p.x - x) < FIELD_HALF && Math.abs(p.z - z) < FIELD_HALF).map((p) => ({ ...p, kind })));
      expect(new Set(mine.map((p) => p.kind)), label).toEqual(new Set([crop]));
      expect(mine.length, label).toBeGreaterThan(45);
      expect(mine.length, label).toBeLessThan(80);
      // Rows: along one of the two ways there are few places, along the other many.
      const lines = (values: number[]) => new Set(values.map((v) => Math.round(v / 0.45))).size;
      const [across, along] = [lines(mine.map((p) => p.x)), lines(mine.map((p) => p.z))].sort((a, b) => a - b);
      expect(across, label).toBeLessThan(along);
      // The soil shows between the rows, and it goes from edge to edge.
      const { soil, rows } = CROPS[crop];
      const seen = new Set<string | null>();
      for (let i = -FIELD_HALF + 0.05; i < FIELD_HALF; i += 0.21) for (let k = -FIELD_HALF + 0.05; k < FIELD_HALF; k += 0.21) seen.add(painted(x + i, z + k));
      expect(seen, label).toEqual(new Set([soil, ...rows.map((row) => row.under)]));
      for (const [i, k] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) expect(painted(x + i * (FIELD_HALF - 0.05), z + k * (FIELD_HALF - 0.05)), label).toBe(soil);
    }
    // The rows of a field run across those of the fields beside it: there are nine places along a row, and seven rows.
    const places = (values: number[]) => values.sort((a, b) => a - b).filter((v, i) => i === 0 || v - values[i - 1] > 0.3).length;
    const ways = fields.map(({ crop, x, z }) => {
      const mine = CROP_PLANTS[crop].filter((p) => Math.abs(p.x - x) < FIELD_HALF && Math.abs(p.z - z) < FIELD_HALF);
      return places(mine.map((p) => p.x)) < places(mine.map((p) => p.z)) ? "north and south" : "east and west";
    });
    ways.forEach((way, i) => expect(way).not.toBe(ways[i % 4 === 3 ? i - 3 : i + 1]));
    for (const patch of PATCHWORKS) {
      for (let s = -PATCHWORK.half; s <= PATCHWORK.half; s += 0.4) {
        expect(painted(patch.x + s, patch.z), patch.id).toBeNull();
        expect(painted(patch.x, patch.z + s), patch.id).toBeNull();
        for (const side of [-1, 1]) expect(painted(patch.x + s, patch.z + side * (PATCHWORK.half + 0.08)), patch.id).toBeNull();
      }
    }
  });

  it("stand every plant on the ground, on the coloured strip of its row, in the row's own colour", () => {
    const [object, colour] = [new THREE.Object3D(), new THREE.Color()];
    for (const crop of CROP_KINDS) {
      const plants = CROP_PLANTS[crop];
      expect(plants.length, crop).toBeLessThan(230);
      for (const plant of plants) {
        expect(Math.abs(plant.y - terrainHeight(plant.x, plant.z)), crop).toBeLessThan(0.03);
        const row = CROPS[crop].rows.find((each) => each.plant === plant.colour)!;
        expect(row, crop).toBeDefined();
        expect(painted(plant.x, plant.z), crop).toBe(row.under);
        placeCrop(plant, object, colour);
        expect([object.position.x, object.position.z]).toEqual([plant.x, plant.z]);
        expect(object.position.y).toBeLessThan(plant.y);
        expect(object.position.y).toBeGreaterThan(plant.y - 0.12);
        expect(`#${colour.getHexString()}`).toBe(plant.colour);
      }
    }
  });

  it("can be told apart from up in the air by their colours alone, and from the grass", () => {
    const strongest = (crop: Crop) => CROPS[crop].rows.map((row) => row.under);
    CROP_KINDS.forEach((crop, i) => {
      for (const a of strongest(crop)) {
        for (const grass of [GROUND.grass, GROUND.grassDeep]) expect(apart(a, grass), `${crop} ${a}`).toBeGreaterThan(0.12);
        for (const other of CROP_KINDS.slice(0, i)) for (const b of strongest(other)) expect(apart(a, b), `${crop} ${other}`).toBeGreaterThan(0.15);
      }
    });
  });

  it.each(CROP_KINDS)("have a small plant for %s that Milo wades through, cheap enough for two hundred of it", (crop) => {
    const plant = buildCrop(crop);
    ready(plant);
    const { min, max } = bounds(corners(plant));
    expect(min.y).toBeLessThan(0.01);
    expect(max.y).toBeGreaterThan(0.22);
    expect(max.y).toBeLessThan(0.85);
    expect(reach(corners(plant))).toBeGreaterThan(0.18);
    expect(reach(corners(plant))).toBeLessThan(0.42);
    expect(triangles(plant)).toBeLessThan(36);
    // Something of it takes the colour of its row.
    const { traits } = plant.attributes;
    expect(Array.from({ length: traits.count }, (_, i) => traits.getX(i)).filter((tint) => tint === 1).length).toBeGreaterThan(8);
  });
});

it("thins out evenly where a phone draws fewer plants: every bed and every field keeps its share", () => {
  for (const share of [0.35, 0.7]) {
    const some = <T,>(things: readonly T[]) => things.slice(0, Math.round(things.length * share));
    for (const bed of [HEART_BED, STAR_BED]) {
      const here = (clump: Point2) => Math.hypot(clump.x - bed.x, clump.z - bed.z) < bed.radius + 1;
      const kept = some(BED_CLUMPS).filter(here).length / BED_CLUMPS.filter(here).length;
      expect(kept).toBeGreaterThan(share - 0.12);
      expect(kept).toBeLessThan(share + 0.12);
    }
    for (const { patch, crop, x, z } of fields) {
      const here = (plant: Point2) => Math.abs(plant.x - x) < FIELD_HALF && Math.abs(plant.z - z) < FIELD_HALF;
      const kept = some(CROP_PLANTS[crop]).filter(here).length / CROP_PLANTS[crop].filter(here).length;
      expect(kept, `${patch} ${crop}`).toBeGreaterThan(share - 0.16);
      expect(kept, `${patch} ${crop}`).toBeLessThan(share + 0.16);
    }
  }
});

it("lays pale gravel under the whole of the spiral hedge, and a little way out beyond it", () => {
  for (const post of SPIRAL_HEDGE) {
    const [dx, dz] = [post.x - SPIRAL.x, post.z - SPIRAL.z];
    const far = Math.hypot(dx, dz);
    for (const more of [-1, 0, 0.55]) expect(painted(SPIRAL.x + (dx / far) * (far + more), SPIRAL.z + (dz / far) * (far + more))).toBe(GROUND.gravel);
  }
  for (const [x, z] of [[1, 0], [0, 1], [-0.7, 0.7]]) expect(painted(SPIRAL.x + x * (SPIRAL.radius + 1.2), SPIRAL.z + z * (SPIRAL.radius + 1.2))).toBeNull();
  for (const grass of [GROUND.grass, GROUND.grassDeep]) expect(apart(GROUND.gravel, grass)).toBeGreaterThan(0.1);
});
