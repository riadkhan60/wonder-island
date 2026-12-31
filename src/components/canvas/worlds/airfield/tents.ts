/**
 * The three striped tents in the east. From the ground they are as like as
 * three peas: as high as each other, in the same stripes, each with a blue
 * flap that is closed. Only from the air can one see that the first is round,
 * the second square, and that the third has three corners. No React in here:
 * only shapes, and what holds Milo up when he comes down on a roof.
 */
import { STRIPED_TENTS, type TentSpec } from "@/game/world/airfield/layout";
import { TENT_RADIUS } from "@/game/world/airfield/sites";
import { ball, cylinder, madeOf, merge, part, skin, twoSided, type Triangle, type Vec3 } from "../../lib/geometry";
import { type Geo, stood } from "./kit";
import { PAINT } from "./palette";

export type TentId = TentSpec["id"];

/** How many sides each has. Sixteen are as good as round. */
export const TENT_SIDES: Readonly<Record<TentId, number>> = { round: 16, square: 4, corners: 3 };
/** How many stripes there are to a side: an even number all the way round, and each about as wide as the next tent's. */
const STRIPES: Readonly<Record<TentId, number>> = { round: 1, square: 4, corners: 4 };

export const TENT = {
  /** How far out the walls stand, along a line to a corner; the roof goes out a little further. */
  walls: TENT_RADIUS - 0.18,
  /** How high the walls are, and how far they go down into the grass. */
  up: 1.9,
  foot: 0.45,
  height: STRIPED_TENTS[0].height,
} as const;

/** The roof hangs a little between its edge and its pole: how far out each ring of it is, as a share of its edge, and how high. */
const ROOF = [[1, TENT.up], [0.52, TENT.up + 0.5], [0.18, TENT.height - 0.55], [0.01, TENT.height]] as const;

/** Every seam between two stripes: where it is on a line round the tent whose corners are one metre out, a side of it looking along +z. */
function seams(id: TentId): (readonly [x: number, z: number])[] {
  const [sides, stripes] = [TENT_SIDES[id], STRIPES[id]];
  const corner = (i: number) => {
    const angle = ((i - 0.5) / sides) * Math.PI * 2;
    return [Math.sin(angle), Math.cos(angle)] as const;
  };
  return Array.from({ length: sides * stripes }, (_, i) => {
    const [a, b] = [corner(Math.floor(i / stripes)), corner(Math.floor(i / stripes) + 1)];
    const t = (i % stripes) / stripes;
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t] as const;
  });
}

/** One of the tents at the origin, its flap towards +z. */
export function buildTent(id: TentId): Geo {
  const line = seams(id);
  const spot = (i: number, out: number, y: number): Vec3 => [line[i % line.length][0] * out, y, line[i % line.length][1] * out];
  const parts: Geo[] = [];
  line.forEach((_, i) => {
    const [cloth, other] = i % 2 ? [PAINT.red, PAINT.cream] : [PAINT.cream, PAINT.red];
    const strip = (rows: (readonly [out: number, y: number])[], colour: string) => parts.push(part(skin(rows.map(([out, y]) => [spot(i, out, y), spot(i + 1, out, y)]), true), colour));
    strip([[TENT.walls, -TENT.foot], [TENT.walls, TENT.up]], cloth);
    strip(ROOF.map(([share, y]) => [share * TENT_RADIUS, y]), cloth);
    // The roof ends in a row of scallops, in the colour of the stripe beside it, and is closed underneath as far as the wall.
    strip([[TENT.walls, TENT.up], [TENT_RADIUS, TENT.up]], PAINT.redDeep);
    const at = (t: number, drop: number): Vec3 => {
      const [a, b] = [spot(i, TENT_RADIUS, TENT.up), spot(i + 1, TENT_RADIUS, TENT.up)];
      return [a[0] + (b[0] - a[0]) * t, TENT.up - drop, a[2] + (b[2] - a[2]) * t];
    };
    parts.push(part(skin([[at(0, 0.14), at(1, 0.14)], [at(0, 0), at(1, 0)]], true), other), part(skin([[at(0.35, 0.32), at(0.65, 0.32)], [at(0, 0.14), at(1, 0.14)]], true), other));
  });
  // The flap: two halves of blue cloth that meet in the middle.
  const front = TENT.walls * Math.cos(Math.PI / TENT_SIDES[id]);
  for (const side of [-1, 1]) {
    const edge = (across: number, y: number): Vec3 => [side * across, y, front + 0.02];
    const rows: [Vec3, Vec3][] = [[edge(0.03, -0.3), edge(0.66, -0.3)], [edge(0.03, 0.9), edge(0.52, 0.9)], [edge(0.03, 1.6), edge(0.2, 1.6)]];
    parts.push(part(skin(rows, side > 0), PAINT.sky));
  }
  // The pole through the top, with a pennant.
  const flag: Triangle = [[0.03, TENT.height + 0.72, 0], [0.03, TENT.height + 0.34, 0], [0.78, TENT.height + 0.53, 0]];
  parts.push(part(cylinder(0.04, 0.05, 1.1, 5, true), PAINT.cream, { p: [0, TENT.height + 0.25, 0] }), part(ball(0.085, 0), PAINT.red, { p: [0, TENT.height + 0.82, 0] }), part(twoSided([flag], "each"), PAINT.sky));
  return madeOf(merge(parts), "cloth");
}

/** All three where they stand, in one piece. */
export const buildTents = (): Geo => merge(STRIPED_TENTS.map((tent) => stood(buildTent(tent.id), tent)));

/** The roof of a tent as what holds Milo up: the cloth, and nothing under it. */
export function tentShell(id: TentId): { vertices: Float32Array; indices: Uint32Array } {
  const [sides, stripes] = [TENT_SIDES[id], STRIPES[id]];
  // Between its corners the cloth is flat from stripe to stripe, so its corners are all that matters.
  const corners = seams(id).filter((_, i) => i % stripes === 0);
  const [vertices, indices]: number[][] = [[], []];
  for (const [share, y] of ROOF) for (const [x, z] of corners) vertices.push(x * share * TENT_RADIUS, y, z * share * TENT_RADIUS);
  for (let ring = 0; ring + 1 < ROOF.length; ring++) {
    for (let i = 0; i < sides; i++) {
      const [a, b] = [ring * sides + i, ring * sides + ((i + 1) % sides)];
      indices.push(a, b, b + sides, a, b + sides, a + sides);
    }
  }
  // The little hole round the pole.
  const top = (ROOF.length - 1) * sides;
  for (let i = 1; i + 1 < sides; i++) indices.push(top, top + i, top + i + 1);
  return { vertices: new Float32Array(vertices), indices: new Uint32Array(indices) };
}
