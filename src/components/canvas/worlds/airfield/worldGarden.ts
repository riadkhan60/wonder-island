/**
 * The World Garden as it is drawn: the continents as lawns in the lagoon, a
 * kerb of pale stone round each, a row of flowers a step in from the coast,
 * and in the lawns the great sands and forests of the world and its two
 * longest rivers.
 * No React in here: only shapes.
 */
import * as THREE from "three";
import { distanceToSegment2D, lerp } from "@/game/core/math";
import { once } from "@/game/core/once";
import { createRng, randRange } from "@/game/core/rng";
import { pathsDistance } from "@/game/world/curves";
import { CONTINENTS, inGarden, inside, type ContinentId } from "@/game/world/airfield/continents";
import { KERB, SLAB_TOP } from "@/game/world/airfield/layout";
import type { Point2, Point3 } from "@/game/world/types";
import { at, cylinder, madeOf, merge, paint, skin, type Vec3 } from "../../lib/geometry";
import { GARDEN } from "./palette";

// ---------------------------------------------------------------------------
// The lands
// ---------------------------------------------------------------------------

/** How deep the walls under the kerbs go: under the bed of the lagoon, so that the water never shows a gap. */
const FOOT = -0.45;
/** How far one piece of a kerb's round corner turns, at the most; a corner that turns less than that has a point. */
const TURN = 0.55;
/** Less than this and three points of an outline are in one line, with no land between them. */
const NO_LAND = 1e-9;

/** The colour of a land: most are lawns, and Antarctica and Greenland lie under snow. */
function colourOf(continent: ContinentId, land: number): string {
  if (continent === "antarctica" || (continent === "north-america" && land === 1)) return GARDEN.snow;
  return GARDEN.lawns[continent];
}

/** An outline in the order in which its lawn is on the left as one walks along it, seen from above. */
function ordered(outline: readonly Point2[]): readonly Point2[] {
  let twice = 0;
  outline.forEach((a, i) => {
    const b = outline[(i + 1) % outline.length];
    twice += a.x * b.z - b.x * a.z;
  });
  return twice < 0 ? outline : [...outline].reverse();
}

/** The way out over the water from each edge of an outline, a metre long: that of the edge that begins at each corner. */
function outward(outline: readonly Point2[]): Point2[] {
  return outline.map((a, i) => {
    const b = outline[(i + 1) % outline.length];
    const long = Math.hypot(b.x - a.x, b.z - a.z);
    return { x: -(b.z - a.z) / long, z: (b.x - a.x) / long };
  });
}

/** One face of the lands: its three corners, and whether it is lawn or stone. */
interface LandFace {
  corners: readonly [THREE.Vector3, THREE.Vector3, THREE.Vector3];
  colour: string;
}

/** A land: its lawn, the kerb all round it and the wall under the kerb. */
function landFaces(raw: readonly Point2[], colour: string): LandFace[] {
  const outline = ordered(raw);
  const out = outward(outline);
  const faces: LandFace[] = [];
  const top = ({ x, z }: Point2) => new THREE.Vector3(x, SLAB_TOP, z);
  const foot = ({ x, z }: Point2) => new THREE.Vector3(x, FOOT, z);
  const step = (from: Point2, way: Point2, by = 1): Point2 => ({ x: from.x + way.x * by, z: from.z + way.z * by });

  for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(outline.map(({ x, z }) => new THREE.Vector2(x, -z)), [])) {
    const [a, b, c] = [outline[i], outline[j], outline[k]];
    if (Math.abs((b.x - a.x) * (c.z - a.z) - (b.z - a.z) * (c.x - a.x)) < NO_LAND) continue;
    faces.push({ corners: [top(a), top(b), top(c)], colour });
  }

  /** Where the outer edge of the kerb passes a corner of the land: round it where the land sticks out, and in one point where it hardly turns or the water bites in. */
  const round = outline.map((corner, i): Point2[] => {
    const [before, after] = [out[(i + outline.length - 1) % outline.length], out[i]];
    const bend = Math.atan2(before.x * after.z - before.z * after.x, before.x * after.x + before.z * after.z);
    if (bend > -TURN) {
      const share = KERB / (1 + before.x * after.x + before.z * after.z);
      return [step(corner, { x: before.x + after.x, z: before.z + after.z }, share)];
    }
    const pieces = Math.ceil(-bend / TURN);
    return Array.from({ length: pieces + 1 }, (_, k) => {
      const angle = Math.atan2(before.z, before.x) + (bend * k) / pieces;
      return step(corner, { x: Math.cos(angle), z: Math.sin(angle) }, KERB);
    });
  });
  const wall = (a: Point2, b: Point2) => {
    faces.push({ corners: [top(a), foot(a), foot(b)], colour: GARDEN.kerb }, { corners: [top(a), foot(b), top(b)], colour: GARDEN.kerb });
  };
  outline.forEach((corner, i) => {
    const next = (i + 1) % outline.length;
    const arc = round[i];
    for (let k = 0; k + 1 < arc.length; k++) {
      faces.push({ corners: [top(corner), top(arc[k]), top(arc[k + 1])], colour: GARDEN.kerb });
      wall(arc[k], arc[k + 1]);
    }
    const [from, to] = [arc[arc.length - 1], round[next][0]];
    faces.push(
      { corners: [top(corner), top(from), top(to)], colour: GARDEN.kerb },
      { corners: [top(corner), top(to), top(outline[next])], colour: GARDEN.kerb },
    );
    wall(from, to);
  });
  return faces;
}

let faces: readonly LandFace[] | null = null;
const allFaces = (): readonly LandFace[] => (faces ??= CONTINENTS.flatMap((c) => c.lands.flatMap((outline, i) => landFaces(outline, colourOf(c.id, i)))));

/** All the lands of the garden in one piece, where they lie. */
export function buildLands(): THREE.BufferGeometry {
  const all = allFaces();
  const geometry = new THREE.BufferGeometry();
  const [position, color] = [new Float32Array(all.length * 9), new Float32Array(all.length * 9)];
  const ink = new THREE.Color();
  all.forEach(({ corners, colour }, i) => {
    ink.set(colour);
    corners.forEach((corner, k) => {
      corner.toArray(position, i * 9 + k * 3);
      ink.toArray(color, i * 9 + k * 3);
    });
  });
  geometry.setAttribute("position", new THREE.BufferAttribute(position, 3));
  geometry.setAttribute("color", new THREE.BufferAttribute(color, 3));
  geometry.setAttribute("traits", new THREE.BufferAttribute(new Float32Array(all.length * 6), 2));
  geometry.computeVertexNormals();
  return geometry;
}

/** The lands as something to stand on: the very faces that are drawn, corners that meet made one. */
export function landsSolid(): { vertices: Float32Array; indices: Uint32Array } {
  const [vertices, indices]: [number[], number[]] = [[], []];
  const known = new Map<string, number>();
  for (const { corners } of allFaces()) {
    for (const { x, y, z } of corners) {
      const key = `${Math.round(x * 1e4)},${Math.round(y * 1e4)},${Math.round(z * 1e4)}`;
      let index = known.get(key);
      if (index === undefined) {
        index = vertices.length / 3;
        known.set(key, index);
        vertices.push(x, y, z);
      }
      indices.push(index);
    }
  }
  return { vertices: new Float32Array(vertices), indices: new Uint32Array(indices) };
}

// ---------------------------------------------------------------------------
// The flowers along the coasts
// ---------------------------------------------------------------------------

/** A clump of flowers: where it grows, and the colour of its blossoms. */
export interface FlowerSpot extends Point3 {
  colour: string;
  yaw: number;
  scale: number;
}

export const ROW = {
  /** How far in from the edge of the lawn the row stands, and how much less than that is still near enough to it. */
  inland: 0.4,
  least: 0.34,
  /** How far apart two clumps are. */
  apart: 0.74,
  /** How fine the steps are in which a place is looked for along the coast. */
  step: 0.08,
  /** How much room there is between its middle and that of a river. */
  river: 0.62,
} as const;

/** How far a point is from the edge of an outline. */
export function toEdge(outline: readonly Point2[], x: number, z: number): number {
  let best = Infinity;
  outline.forEach((a, i) => {
    const b = outline[(i + 1) % outline.length];
    best = Math.min(best, distanceToSegment2D(x, z, a.x, a.z, b.x, b.z));
  });
  return best;
}

/** The way along a coast a step in from its edge, in small steps: beside each edge, and round each corner where the water bites into the land. */
export function* alongCoast(raw: readonly Point2[]): Generator<Point2> {
  const outline = ordered(raw);
  const out = outward(outline);
  for (let i = 0; i < outline.length; i++) {
    const [a, b] = [outline[i], outline[(i + 1) % outline.length]];
    const before = out[(i + outline.length - 1) % outline.length];
    const bend = Math.atan2(before.x * out[i].z - before.z * out[i].x, before.x * out[i].x + before.z * out[i].z);
    for (let turned = 0; turned < bend; turned += ROW.step / ROW.inland) {
      const angle = Math.atan2(before.z, before.x) + turned;
      yield { x: a.x - Math.cos(angle) * ROW.inland, z: a.z - Math.sin(angle) * ROW.inland };
    }
    const long = Math.hypot(b.x - a.x, b.z - a.z);
    for (let s = 0; s < long; s += ROW.step) {
      yield { x: a.x + ((b.x - a.x) * s) / long - out[i].x * ROW.inland, z: a.z + ((b.z - a.z) * s) / long - out[i].z * ROW.inland };
    }
  }
}

/** The two longest rivers of the world, from their springs down to the sea, in degrees too: the Amazon and the Nile. */
export const RIVERS: readonly { continent: ContinentId; way: readonly (readonly [east: number, north: number])[] }[] = [
  { continent: "south-america", way: [[-75, -6], [-72.5, -4], [-69, -3], [-65, -3.4], [-60.5, -3], [-56, -2], [-52.5, -1.6], [-48.95, 0.85]] },
  { continent: "africa", way: [[32.5, 4], [31, 9], [32.4, 14.5], [34, 18.6], [31, 21.4], [32.8, 25], [31, 28.4], [31, 31.5]] },
];

const RIVER_LINES: readonly Point2[][] = RIVERS.map(({ way }) => way.map(([east, north]) => inGarden(east, north)));

function growBorder(): FlowerSpot[] {
  const rng = createRng(20261224);
  const spots: FlowerSpot[] = [];
  for (const continent of CONTINENTS) {
    continent.lands.forEach((outline, land) => {
      const colour = colourOf(continent.id, land) === GARDEN.snow ? null : GARDEN.flowers[continent.id];
      if (!colour) return;
      for (const { x, z } of alongCoast(outline)) {
        if (!inside(outline, x, z) || toEdge(outline, x, z) < ROW.least) continue;
        if (pathsDistance(RIVER_LINES, x, z) < ROW.river) continue;
        if (spots.some((other) => Math.hypot(other.x - x, other.z - z) < ROW.apart)) continue;
        spots.push({ x, z, y: SLAB_TOP, colour, yaw: randRange(rng, 0, Math.PI * 2), scale: randRange(rng, 0.92, 1.12) });
      }
    });
  }
  return spots;
}

/** The flowers along every green coast. */
export const border: () => readonly FlowerSpot[] = once(growBorder);

const LEAF = "#4fae4c";

/** One clump, a cushion of leaves with three open blossoms on it. The blossoms are white, for the colour of their continent to be laid over them. */
export function buildClump(): THREE.BufferGeometry {
  const parts = [paint(at(cylinder(0, 0.33, 0.2, 6, true), { p: [0, 0.1, 0] }), LEAF)];
  for (let i = 0; i < 3; i++) {
    const angle = (i / 3) * Math.PI * 2 + 0.4;
    const blossom = at(cylinder(0, 0.215, 0.07, 5, true), { p: [0, 0.035, 0], r: [0.34, 0, 0] });
    parts.push(madeOf(paint(at(blossom, { p: [Math.sin(angle) * 0.19, 0.16, Math.cos(angle) * 0.19], r: [0, angle, 0] }), "#ffffff", 1), "petal"));
  }
  return merge(parts);
}

/** Sets a clump where it grows, in the colour of its blossoms. */
export function placeClump(spot: FlowerSpot, object: THREE.Object3D, colour: THREE.Color): void {
  object.position.set(spot.x, spot.y, spot.z);
  object.rotation.y = spot.yaw;
  object.scale.setScalar(spot.scale);
  colour.set(spot.colour);
}

// ---------------------------------------------------------------------------
// The beds in the lawns
// ---------------------------------------------------------------------------

/** A bed laid in the lawn of a continent, by the corners of a smooth outline in degrees, as the atlas has them. */
export const BEDS: readonly { continent: ContinentId; colour: string; around: readonly (readonly [east: number, north: number])[] }[] = [
  { continent: "africa", colour: GARDEN.sand, around: [[-12, 19], [-10, 24], [-4, 29], [6, 31], [18, 28], [29, 27.5], [32, 22], [30, 17.5], [20, 16], [8, 17.5], [-3, 16]] },
  { continent: "south-america", colour: GARDEN.forest, around: [[-74, -2], [-68, 4], [-60, 4], [-54, 0], [-50, -4], [-54, -7], [-62, -7.5], [-71, -7]] },
  { continent: "australia", colour: GARDEN.redEarth, around: [[119, -24], [124, -20], [131, -16], [138, -20], [144, -24], [143, -30], [137, -29], [129, -28], [121, -30]] },
];

/** How high the beds lie over the lawn, and the rivers over the beds: coats of paint. */
const BED_LIFT = 0.012;
const RIVER_LIFT = 0.018;
const BED_PIECES = 3;
/** Half the width of a river where it springs and at its mouth. */
const RIVER_HALF = { spring: 0.07, mouth: 0.25 } as const;

/** A smooth line through places of the atlas, closed or not, on the ground of the garden. */
function smooth(places: readonly (readonly [east: number, north: number])[], closed: boolean): THREE.Vector3[] {
  const through = places.map(([east, north]) => inGarden(east, north)).map(({ x, z }) => new THREE.Vector3(x, 0, z));
  const line = new THREE.CatmullRomCurve3(through, closed, "centripetal").getPoints((closed ? through.length : through.length - 1) * BED_PIECES);
  return closed ? line.slice(0, -1) : line;
}

/** A river, flat, a ribbon that widens on its way. */
function buildRiver(way: (typeof RIVERS)[number]["way"]): THREE.BufferGeometry {
  const line = smooth(way, false);
  const rows = line.map((p, i): Vec3[] => {
    const [from, to] = [line[Math.max(0, i - 1)], line[Math.min(line.length - 1, i + 1)]];
    const half = lerp(RIVER_HALF.spring, RIVER_HALF.mouth, i / (line.length - 1)) / Math.hypot(to.x - from.x, to.z - from.z);
    const [rightX, rightZ] = [-(to.z - from.z) * half, (to.x - from.x) * half];
    return [
      [p.x - rightX, SLAB_TOP + RIVER_LIFT, p.z - rightZ],
      [p.x + rightX, SLAB_TOP + RIVER_LIFT, p.z + rightZ],
    ];
  });
  return paint(skin(rows, true).toNonIndexed(), GARDEN.river);
}

/** The beds in the lawns and the rivers that run through them, flat, where they lie. */
export function buildBeds(): THREE.BufferGeometry {
  const beds = BEDS.map(({ colour, around }) => {
    const bed = new THREE.ShapeGeometry(new THREE.Shape(smooth(around, true).map(({ x, z }) => new THREE.Vector2(x, -z)))).deleteAttribute("uv");
    return paint(at(bed, { p: [0, SLAB_TOP + BED_LIFT, 0], r: [-Math.PI / 2, 0, 0] }), colour);
  });
  return merge([...beds, ...RIVERS.map(({ way }) => buildRiver(way))]);
}
