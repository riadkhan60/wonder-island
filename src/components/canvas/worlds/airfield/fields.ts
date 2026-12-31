/**
 * What there is to look down on from the air: two flower beds, a heart and a
 * star; the gravel round the spiral hedge; and three patchworks of four
 * fields each, with lavender, wheat, tulips and cabbages in rows. Each has
 * its colours painted on the ground, so that it is plain to see from high up,
 * and plants on them for whoever walks by. No React in here: only shapes, and
 * where each plant stands.
 */
import * as THREE from "three";
import { createRng, randRange, shuffle } from "@/game/core/rng";
import { inside } from "@/game/world/airfield/continents";
import { HEART_BED, PATCHWORK, PATCHWORKS, SPIRAL, STAR_BED, type Crop } from "@/game/world/airfield/sites";
import { terrainHeight } from "@/game/world/airfield/terrain";
import type { Point2, Point3 } from "@/game/world/types";
import { wayPatches, type Canvas, type Corner } from "../../lib/drape";
import { at, ball, cylinder, madeOf, merge, paint, paintGradient, turnTo, twoSided, UPWARD, type Triangle, type Vec3 } from "../../lib/geometry";
import type { Geo } from "./kit";
import { BEDS_OF_FLOWERS, CROPS, GROUND } from "./palette";
import { alongCoast, ROW, toEdge, type FlowerSpot } from "./worldGarden";

const { cos, sin, PI } = Math;

/** How high the paint lies over the ground, one coat over another. */
const LIFT = { soil: 0.012, strip: 0.015, line: 0.018 } as const;

// ---------------------------------------------------------------------------
// The heart and the star
// ---------------------------------------------------------------------------

type BedKind = "heart" | "star";
const BED_SITES = { heart: HEART_BED, star: STAR_BED } as const;

/** A shape round the origin, its top to the north, laid out as big as a bed. */
function laidOut(points: readonly Point2[], bed: Point2 & { radius: number }): Point2[] {
  const size = bed.radius / Math.max(...points.map((p) => Math.hypot(p.x, p.z)));
  return points.map((p) => ({ x: bed.x + p.x * size, z: bed.z + p.z * size }));
}

const HEART_POINTS = 44;
/** The curve of a heart, about the middle of the smallest circle round it. */
const heart = Array.from({ length: HEART_POINTS }, (_, i) => {
  const t = (i / HEART_POINTS) * PI * 2;
  return { x: 16 * sin(t) ** 3, z: -(13 * cos(t) - 5 * cos(2 * t) - 2 * cos(3 * t) - cos(4 * t) + 1.2) };
});
/** Five points, a little stouter than those of a star on a flag. */
const star = Array.from({ length: 10 }, (_, i) => ({ x: sin((i / 5) * PI) * (i % 2 ? 0.46 : 1), z: -cos((i / 5) * PI) * (i % 2 ? 0.46 : 1) }));

/** The outlines of the two beds, on the map. */
export const BED_SHAPES: Readonly<Record<BedKind, readonly Point2[]>> = { heart: laidOut(heart, HEART_BED), star: laidOut(star, STAR_BED) };

/** The pale line round a bed: half its width. */
const LINE_HALF = 0.15;
/** From one clump to the next in the middle of a bed, and how near to the row along its edge they come. */
const FILL = { apart: 0.74, inland: 0.94 } as const;

function plantBed(kind: BedKind): FlowerSpot[] {
  const [outline, bed, colours] = [BED_SHAPES[kind], BED_SITES[kind], BEDS_OF_FLOWERS[kind]];
  const rng = createRng(kind === "heart" ? 1914 : 1927);
  const spots: FlowerSpot[] = [];
  const plant = (x: number, z: number, colour: string) => spots.push({ x, z, y: terrainHeight(x, z), colour, yaw: randRange(rng, 0, PI * 2), scale: randRange(rng, 0.94, 1.14) });
  // One row all along the edge.
  for (const { x, z } of alongCoast(outline)) {
    if (!inside(outline, x, z) || toEdge(outline, x, z) < ROW.least || spots.some((other) => Math.hypot(other.x - x, other.z - z) < ROW.apart)) continue;
    plant(x, z, colours.edge);
  }
  // And the middle full of them, in lines that are set off against each other.
  const deep = FILL.apart * sin(PI / 3);
  for (let j = -9; j <= 9; j++) {
    for (let i = -9; i <= 9; i++) {
      const [x, z] = [bed.x + (i + (j % 2 ? 0.5 : 0)) * FILL.apart, bed.z + j * deep];
      if (inside(outline, x, z) && toEdge(outline, x, z) >= FILL.inland) plant(x, z, colours.middle);
    }
  }
  return spots;
}

/** Every clump of flowers in the two beds, in no order: whoever draws only the first of them still finds some everywhere. */
export const BED_CLUMPS: readonly FlowerSpot[] = shuffle(createRng(8), [...plantBed("heart"), ...plantBed("star")]);

/** The two beds, each painted in its colour with a pale line round it, and the round of gravel under the spiral hedge. */
export function layBeds(ground: Canvas): void {
  const sides = 32;
  const reach = SPIRAL.radius + 0.75;
  ground.lay(Array.from({ length: sides }, (_, i): Corner => [SPIRAL.x + sin((i / sides) * PI * 2) * reach, SPIRAL.z + cos((i / sides) * PI * 2) * reach]), new THREE.Color(GROUND.gravel), LIFT.soil);
  for (const kind of ["heart", "star"] as const) {
    const [outline, bed, soil] = [BED_SHAPES[kind], BED_SITES[kind], new THREE.Color(BEDS_OF_FLOWERS[kind].soil)];
    // Neither shape is without dents, but all of either can be seen from its middle: so it is laid in slices, like a cake.
    outline.forEach((a, i) => {
      const b = outline[(i + 1) % outline.length];
      ground.lay([[bed.x, bed.z], [a.x, a.z], [b.x, b.z]], soil, LIFT.soil);
    });
    const line = new THREE.Color(BEDS_OF_FLOWERS.line);
    const round = [...outline, outline[0]];
    // At its notch and at its tip the edge of the heart turns right back: its line is laid in two halves that meet there.
    const lines = kind === "heart" ? [round.slice(0, HEART_POINTS / 2 + 1), round.slice(HEART_POINTS / 2)] : [round];
    for (const way of lines) for (const patch of wayPatches(way, LINE_HALF)) ground.lay(patch, line, LIFT.line);
  }
}

// ---------------------------------------------------------------------------
// The fields
// ---------------------------------------------------------------------------

export const CROP_KINDS = Object.keys(CROPS) as Crop[];

/** One of the four fields of a patchwork: a square, its rows from north to south or from west to east. */
interface Field extends Point2 {
  crop: Crop;
  half: number;
  northSouth: boolean;
}

/** Clockwise from the north-west, as the map has them. The rows of neighbours run across each other. */
const QUARTERS = [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const;
const half = (PATCHWORK.half - PATCHWORK.gap / 2) / 2;
const FIELDS: readonly Field[] = PATCHWORKS.flatMap(({ x, z, crops }) => crops.map((crop, i) => ({ crop, half, x: x + QUARTERS[i][0] * (PATCHWORK.half - half), z: z + QUARTERS[i][1] * (PATCHWORK.half - half), northSouth: i % 2 === 1 })));

/** The rows of a field: how many there are, how many plants stand in each, how far the strip under them reaches to either side, and how much of the field is left free along its edge. */
const ROWS = { count: 7, plants: 9, half: 0.27, margin: 0.32 } as const;

/** Where the middle line of a row lies, to one side of the middle of its field. */
const rowAside = (row: number) => ((row + 0.5) / ROWS.count - 0.5) * 2 * (half - ROWS.margin * 0.5);
/** A place in a field, so far along a row and so far to the side of the field's middle. */
const inField = ({ x, z, northSouth }: Field, along: number, aside: number): Point2 => (northSouth ? { x: x + aside, z: z + along } : { x: x + along, z: z + aside });

/** One plant in a field, in the colour of its row. */
export interface CropPlant extends Point3 {
  yaw: number;
  scale: number;
  colour: string;
}

function sow(): Record<Crop, CropPlant[]> {
  const rng = createRng(20261224);
  const sown = Object.fromEntries(CROP_KINDS.map((crop) => [crop, []])) as unknown as Record<Crop, CropPlant[]>;
  for (const field of FIELDS) {
    const colours = CROPS[field.crop].rows;
    const long = half - ROWS.margin - 0.18;
    for (let row = 0; row < ROWS.count; row++) {
      for (let i = 0; i < ROWS.plants; i++) {
        const { x, z } = inField(field, (i / (ROWS.plants - 1) - 0.5) * 2 * long + randRange(rng, -0.05, 0.05), rowAside(row) + randRange(rng, -0.04, 0.04));
        sown[field.crop].push({ x, z, y: terrainHeight(x, z), yaw: randRange(rng, 0, PI * 2), scale: randRange(rng, 0.9, 1.12), colour: colours[row % colours.length].plant });
      }
    }
  }
  for (const crop of CROP_KINDS) sown[crop] = shuffle(rng, sown[crop]);
  return sown;
}

/** Everything that is sown, by what it is, and like the flowers in no order. */
export const CROP_PLANTS: Readonly<Record<Crop, readonly CropPlant[]>> = sow();

/** The soil of each field, and on it a strip of colour under each row. */
export function layFields(ground: Canvas): void {
  for (const field of FIELDS) {
    const { soil, rows } = CROPS[field.crop];
    const square = (along: number, aside: number, halfLong: number, halfWide: number): Corner[] =>
      ([[-1, -1], [1, -1], [1, 1], [-1, 1]] as const).map(([u, v]) => {
        const { x, z } = inField(field, along + u * halfLong, aside + v * halfWide);
        return [x, z];
      });
    ground.lay(square(0, 0, half, half), new THREE.Color(soil), LIFT.soil);
    for (let row = 0; row < ROWS.count; row++) ground.lay(square(0, rowAside(row), half - ROWS.margin, ROWS.half), new THREE.Color(rows[row % rows.length].under), LIFT.strip);
  }
}

/** Sunk a little, so that nothing of it begins in the air on a slope. */
export function placeCrop(plant: CropPlant, object: THREE.Object3D, colour: THREE.Color): void {
  object.position.set(plant.x, plant.y - 0.05 * plant.scale, plant.z);
  object.rotation.set(0, plant.yaw, 0);
  object.scale.setScalar(plant.scale);
  colour.set(plant.colour);
}

// ---------------------------------------------------------------------------
// The plants
// ---------------------------------------------------------------------------

/** White, and a little darker below, for the colour of a row to be laid over it. */
const [LIGHT, SHADE] = ["#ffffff", "#c9c4d0"];

/** A slim cone from its foot to its tip. */
function spike(from: Vec3, to: Vec3, radius: number, sides: number): Geo {
  const way = new THREE.Vector3(...to).sub(new THREE.Vector3(...from));
  return at(cylinder(0, radius, way.length(), sides, true), { p: [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2, (from[2] + to[2]) / 2], r: turnTo(way, UPWARD) });
}

/** So many places round the middle, at an angle each and a little apart from being even. */
const round = <T,>(count: number, make: (c: number, s: number, i: number) => T): T[] => Array.from({ length: count }, (_, i) => make(cos((i / count) * PI * 2 + 0.3), sin((i / count) * PI * 2 + 0.3), i));

const PLANTS: Readonly<Record<Crop, () => Geo[]>> = {
  // A low cushion of leaves, and slender spikes of blossom that lean out of it.
  lavender: () => [
    paintGradient(at(cylinder(0, 0.27, 0.24, 6, true), { p: [0, 0.12, 0] }), "#6f9a6a", "#93b487"),
    ...round(7, (c, s, i) => madeOf(paintGradient(spike([c * 0.08, 0.1, s * 0.08], [c * (0.16 + (i % 2) * 0.1), 0.5 + (i % 3) * 0.05, s * (0.16 + (i % 2) * 0.1)], 0.06, 3), SHADE, LIGHT, 1), "blade")),
  ],
  // Stalks that grow thicker towards the ear.
  wheat: () =>
    round(5, (c, s, i) => {
      const [low, high]: Vec3[] = [[c * 0.17, 0.46 + (i % 2) * 0.05, s * 0.17], [c * 0.25, 0.7 + (i % 2) * 0.06, s * 0.25]];
      return [madeOf(paintGradient(spike(low, [c * 0.03, 0, s * 0.03], 0.05, 3), "#a9a39a", LIGHT, 1), "blade"), madeOf(paint(spike(low, high, 0.05, 3), LIGHT, 1), "blade")];
    }).flat(),
  // Three closed blossoms, each on its stalk, over two broad leaves.
  tulips: () => [
    ...round(3, (c, s, i) => {
      const [x, y, z] = [c * 0.14, 0.36 + i * 0.05, s * 0.14];
      const stalk: Triangle = [[x * 0.3 - 0.015, 0, z * 0.3], [x * 0.3 + 0.015, 0, z * 0.3], [x, y, z]];
      return [madeOf(paintGradient(at(cylinder(0.078, 0, 0.07, 4, true), { p: [x, y - 0.01, z] }), SHADE, LIGHT, 1), "petal"), madeOf(paint(at(cylinder(0, 0.078, 0.13, 4, true), { p: [x, y + 0.09, z] }), LIGHT, 1), "petal"), paint(twoSided([stalk]), "#5cae52")];
    }).flat(),
    paint(twoSided([[[-0.04, 0, 0.03], [0.05, 0, -0.03], [0.22, 0.24, 0.06]], [[0.04, 0, -0.03], [-0.05, 0, 0.03], [-0.2, 0.21, -0.1]]]), "#4f9d4c"),
  ],
  // A round head in a collar of open leaves.
  cabbages: () => [
    madeOf(paintGradient(at(ball(0.17, 0), { p: [0, 0.12, 0], s: [1, 0.86, 1] }), SHADE, LIGHT, 1), "leaf"),
    madeOf(paint(twoSided(round(6, (c, s): Triangle => [[c * 0.05 - s * 0.13, 0.03, s * 0.05 + c * 0.13], [c * 0.05 + s * 0.13, 0.03, s * 0.05 - c * 0.13], [c * 0.32, 0.15, s * 0.32]])), "#e4efe2", 1), "leaf"),
  ],
};

/** One plant of a crop. What is white of it takes the colour of its row. */
export const buildCrop = (crop: Crop): Geo => merge(PLANTS[crop]());
