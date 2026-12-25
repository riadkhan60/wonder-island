/**
 * The great cloud as it lies across the runway at the party: broad soft steps
 * for everybody to stand on, big puffs down its sides and its back, and over
 * them all its head, with the face that looks at whoever comes in. It is one
 * model, set down where it lies. No React in here.
 */
import * as THREE from "three";
import { GREAT_CLOUD, GREAT_STEPS, type CloudStep } from "@/game/chapter/photo";
import { lerp, smoothstep } from "@/game/core/math";
import { createRng, randRange } from "@/game/core/rng";
import { at, ball, box, merge, paint, paintGradient, skin, type Vec3 } from "../lib/geometry";
import { block, type Solid } from "../lib/solids";
import { buildFace, type Face, type Puff } from "./clouds";
import { CLOUDS, STAIRS } from "./palette";

/** How high the runway is. */
const GROUND = 1.6;
const LAST = GREAT_STEPS[GREAT_STEPS.length - 1];
/** Where the body of the cloud ends behind the last step; what is further back is puffs. */
const REAR = -20.6;

/** What a step is painted in: where the light falls, and in the depth of a fold. */
interface Paint {
  light: THREE.Color;
  dim: THREE.Color;
}
const PAINTS: readonly Paint[] = STAIRS.map((tint) => ({ light: new THREE.Color(tint), dim: new THREE.Color(tint).lerp(new THREE.Color(CLOUDS.shade), 0.7) }));
const mixed = new THREE.Color();

/** Paints a surface corner by corner: 1 where the light falls, 0 in the depth of a fold. */
function shaded(geometry: THREE.BufferGeometry, { light, dim }: Paint, bright: readonly number[]): THREE.BufferGeometry {
  paint(geometry, CLOUDS.great);
  const { color } = geometry.attributes;
  bright.forEach((share, i) => {
    mixed.lerpColors(dim, light, share);
    color.setXYZ(i, mixed.r, mixed.g, mixed.b);
  });
  return geometry;
}

// ---------------------------------------------------------------------------
// The steps
// ---------------------------------------------------------------------------

/**
 * How the edge of a step is puffed up: about how wide one puff of it is and in
 * how many strips it is drawn, how far behind the front of the step its middle
 * is, how far it reaches back from there, how far it bulges over the front,
 * the least and the most, and how high it stands over the level part.
 */
const EDGE = {
  low: { wide: 1.5, across: 4, behind: 0.16, back: 0.3, out: [0.12, 0.26], lip: 0.12 },
  high: { wide: 2.15, across: 5, behind: 0.24, back: 0.44, out: [0.14, 0.4], lip: 0.24 },
} as const;
type Edge = (typeof EDGE)[keyof typeof EDGE];

/** Over a puff of the edge from its back, which is sunk into the level part, to where it is tucked in under itself: the angles round its middle. For the eye that is far off a few of them do, and fewer strips across. */
const OVER = [2.4, 1.85, 1.35, 0.85, 0.32, -0.3, -1.1] as const;
const SIMPLE_OVER = [2.4, 1.5, 0.75, 0, -1.1] as const;
const SIMPLE_ACROSS = 3;

/** One puff of an edge, between the two folds beside it. In a fold every puff is like the other, so that the two beside it meet there. */
function edgePuff(x: number, half: number, front: number, top: number, low: number, edge: Edge, own: { out: number; lip: number }, colours: Paint, simple: boolean): THREE.BufferGeometry {
  const { behind, back } = edge;
  const across = simple ? SIMPLE_ACROSS : edge.across;
  const fold = { out: (edge.out[0] + edge.out[1]) / 2, lip: edge.lip * 0.78 };
  const middle = lerp(low, top, 0.42);
  const under = (middle - low + 0.04) / Math.sin(-OVER[OVER.length - 1]);
  const bright: number[] = [];
  const rows = (simple ? SIMPLE_OVER : OVER).map((angle) =>
    Array.from({ length: across + 1 }, (_, i): Vec3 => {
      const u = (i / across) * 2 - 1;
      const deep = Math.sqrt(1 - (0.93 * u) ** 2);
      const [out, lip] = [lerp(own.out, fold.out, u * u), lerp(own.lip, fold.lip, u * u)];
      const high = top + lip * (1 - 2.4 * u * u) - middle;
      bright.push(smoothstep(-1.1, 0.7, angle) * lerp(0.5, 1, smoothstep(1.1, 0.5, Math.abs(u))));
      return [x + u * half, middle + Math.sin(angle) * (angle > 0 ? high : under), front - behind + Math.cos(angle) * deep * (angle > Math.PI / 2 ? back : behind + out)];
    }),
  );
  return shaded(skin(rows), colours, bright);
}

/** Before its edge the level part of a step goes down under the puffs, so that no gap ever shows between them: from so far behind their middle to so far before it, and so deep. */
const DIPS = { from: 0.05, to: 0.05, by: 0.3 } as const;

/** The level part of a step, darker where the next one stands on it. */
function tread({ front, back, half, top }: CloudStep, { behind }: Edge, colours: Paint): THREE.BufferGeometry {
  const wide = half - 0.3;
  const lines = [
    { z: back - 0.6, y: top, bright: 0.2 },
    { z: back + 0.02, y: top, bright: 0.35 },
    { z: back + 0.4, y: top, bright: 1 },
    { z: front - behind - DIPS.from, y: top, bright: 1 },
    { z: front - behind + DIPS.to, y: top - DIPS.by, bright: 0.4 },
  ];
  const geometry = skin(lines.map(({ y, z }) => [-wide, wide].map((x): Vec3 => [x, y, z])));
  for (let i = 0; i < 8; i++) geometry.attributes.normal.setXYZ(i, 0, 1, 0);
  return shaded(geometry, colours, lines.flatMap(({ bright }) => [bright, bright]));
}

/** An upright wall inside the cloud that closes it behind its puffs, from corner to corner along its upper edge, seen from its right-hand side. */
function closing(...edge: Vec3[]): THREE.BufferGeometry {
  return paint(skin([edge, edge.map(([x, , z]): Vec3 => [x, GROUND - 0.2, z])]), CLOUDS.shade);
}

function buildStep(step: CloudStep, i: number, simple: boolean): THREE.BufferGeometry[] {
  const { front, back, half, top } = step;
  const low = i === 0 ? GROUND - 0.06 : GREAT_STEPS[i - 1].top;
  const shape = i < 3 ? EDGE.low : EDGE.high;
  const rng = createRng(4400 + i * 13);
  const count = Math.round((2 * half) / shape.wide);
  // Uneven ones, for a row of equals looks like a string of beads.
  const widths = Array.from({ length: count }, () => randRange(rng, 0.6, 1.4));
  const whole = widths.reduce((sum, w) => sum + w, 0);
  let x = -half;
  const edge = widths.map((w) => {
    const mine = (w / whole) * half;
    x += 2 * mine;
    return edgePuff(x - mine, mine, front, top, low, shape, { out: randRange(rng, shape.out[0], shape.out[1]), lip: shape.lip * randRange(rng, 0.45, 1.1) }, PAINTS[i], simple);
  });
  const behind = step === LAST ? REAR - 0.1 : back - 0.6;
  const side = half - 0.3;
  const dip = front - shape.behind;
  // It is wider than the step before it, and closed to the front as well where it stands out beside that.
  const right: Vec3[] = [
    ...(i > 0 ? [[GREAT_STEPS[i - 1].half - 0.3, top - DIPS.by, dip + DIPS.to] as Vec3] : []),
    [side, top - DIPS.by, dip + DIPS.to],
    [side, top, dip - DIPS.from],
    [side, top, behind],
  ];
  const left = right.map(([wide, y, z]): Vec3 => [-wide, y, z]).reverse();
  return [...edge, tread(step === LAST ? { ...step, back: REAR + 0.6 } : step, shape, PAINTS[i]), closing(...right), closing(...left)];
}

// ---------------------------------------------------------------------------
// The puffs round it
// ---------------------------------------------------------------------------

/** Its head: round from the front, and flat enough for its face to look ahead and not up into the sky. */
export const GREAT_HEAD: Puff = { x: 0, y: 13, z: -21, sx: 6.6, sy: GREAT_CLOUD.top - 13, sz: 1.7 };

/** A puff given by where its top is. */
const topped = (x: number, top: number, z: number, sx: number, sy: number, sz: number): Puff => ({ x, y: top - sy, z, sx, sy, sz });

function puffsRound(): Puff[] {
  const rng = createRng(777);
  const puffs: Puff[] = [GREAT_HEAD];
  const both = (puff: Puff) => puffs.push(puff, { ...puff, x: -puff.x });
  // Beside its head, lower and lower towards the ends.
  both(topped(6.4, 15.1, -20.9, 2.6, 2.6, 1.6));
  both(topped(9.6, 13.8, -20.8, 2.4, 2.4, 1.6));
  both(topped(12.3, 13, -20.7, 2.1, 2.2, 1.6));
  both(topped(14.6, 12.2, -20.4, 2, 2.2, 1.7));
  // A round end to every step.
  GREAT_STEPS.forEach(({ front, back, half, top }, i) => {
    const tall = Math.min(1.25, (top - GROUND + 0.5) / 2);
    both(topped(half - 0.35, top + 0.1 + 0.08 * (i % 2), (front + back) / 2, 0.95, tall, (front - back) / 2 + 0.32));
  });
  // Down both sides, but nowhere higher than the steps beside them, where somebody stands.
  for (let level = 0; level < 4; level++) {
    const y = GROUND + 0.8 + level * 2.15;
    for (let z = REAR + 0.9 + (level % 2) * 1.1; z < GREAT_STEPS[2].front; z += 2.9) {
      // The further back the bigger, for they are the foot of all the rest.
      const size = randRange(rng, 0.92, 1.08) * lerp(1.25, 2.15, smoothstep(GREAT_STEPS[2].front, REAR, z));
      const beside = GREAT_STEPS.filter(({ front, back }) => back < z + size * 0.8 && front > z - size * 0.8);
      if (Math.min(...beside.map((step) => step.top)) < y + size * 0.75) continue;
      both({ x: Math.max(...beside.map((step) => step.half)) - 0.4, y, z, sx: size * 0.92, sy: size * 0.88, sz: size });
    }
  }
  // And all over its back.
  for (let level = 0; level < 3; level++) {
    const y = GROUND + 1.2 + level * 3.2;
    for (let i = 0; i < 7; i++) {
      const size = randRange(rng, 2.5, 2.9);
      puffs.push({ x: (i - 3) * 4.4 + (level % 2) * 1.6 - 0.8, y, z: REAR, sx: size, sy: size * 0.88, sz: 1.75 });
    }
  }
  return puffs;
}

const PUFFS = puffsRound();

/** Whether a point is inside the body of the cloud, or in the ground. */
function inTheBody(x: number, y: number, z: number): boolean {
  if (y < GROUND - 0.05) return true;
  if (z < REAR + 0.05) return false;
  const step = z < LAST.back ? LAST : GREAT_STEPS.find(({ front, back }) => z <= front - 0.55 && z > back - 0.55);
  return step !== undefined && Math.abs(x) < step.half - 0.35 && y < step.top - 0.05;
}

/** Inside another puff by so much that not even its flat faces leave it in sight; and the same for the simplest of balls. */
const DEEP = 0.92;
const SIMPLE_DEEP = 0.86;
const inPuff = (puff: Puff, x: number, y: number, z: number, deep: number): boolean => ((x - puff.x) / puff.sx) ** 2 + ((y - puff.y) / puff.sy) ** 2 + ((z - puff.z) / puff.sz) ** 2 < deep;

/** Where to look at a face to know whether all of it is hidden: at its corners, in the middle of its sides and in its own. */
const SHARES: readonly Vec3[] = [[1, 0, 0], [0, 1, 0], [0, 0, 1], [0.5, 0.5, 0], [0, 0.5, 0.5], [0.5, 0, 0.5], [1 / 3, 1 / 3, 1 / 3]];

/** One puff, without the faces that nobody can see. */
function buildRound(puff: Puff, simple: boolean): THREE.BufferGeometry {
  const { x, y, z, sx, sy, sz } = puff;
  const detail = sx > 4 ? 4 : sx < 1 ? 2 : 3;
  const deep = simple ? SIMPLE_DEEP : DEEP;
  const geometry = paintGradient(at(ball(1, simple ? detail - 1 : detail), { p: [x, y, z], s: [sx, sy, sz] }), CLOUDS.shade, CLOUDS.great);
  const { array } = geometry.attributes.position;
  const others = PUFFS.filter((other) => other !== puff);
  const isHidden = (px: number, py: number, pz: number) => inTheBody(px, py, pz) || others.some((other) => inPuff(other, px, py, pz, deep));
  const index = geometry.index!;
  const kept: number[] = [];
  for (let i = 0; i < index.count; i += 3) {
    const corners = [index.getX(i), index.getX(i + 1), index.getX(i + 2)];
    const between = (axis: number, shares: Vec3) => shares.reduce((sum, share, k) => sum + share * array[corners[k] * 3 + axis], 0);
    if (!SHARES.every((shares) => isHidden(between(0, shares), between(1, shares), between(2, shares)))) kept.push(...corners);
  }
  geometry.setIndex(kept);
  return geometry;
}

/** All of the great cloud but its face; `simple` is how it is drawn for the eye that is far off, with half as many corners. */
export const buildGreatSteps = (simple = false): THREE.BufferGeometry =>
  merge([...GREAT_STEPS.flatMap((step, i) => buildStep(step, i, simple)), closing([14.9, LAST.top, REAR], [-14.9, LAST.top, REAR]), ...PUFFS.map((puff) => buildRound(puff, simple))]);

/** What the sun is shown of it instead: a plain block for every step and the roughest of balls for every puff, all of them inside what the eye sees. */
export const buildGreatShade = (): THREE.BufferGeometry =>
  merge(
    [
      ...GREAT_STEPS.map(({ front, half, top }) => {
        const [low, before] = [GROUND - 0.2, front - 0.3];
        return at(box(2 * (half - 0.35), top - 0.05 - low, before - REAR), { p: [0, (top - 0.05 + low) / 2, (before + REAR) / 2] });
      }),
      ...PUFFS.map(({ x, y, z, sx, sy, sz }) => at(ball(0.97, 0), { p: [x, y, z], s: [sx, sy, sz] })),
    ].map((shape) => paint(shape, CLOUDS.shade)),
  );

/** Its face, on its head: over the heads of everybody in the photograph. */
const FACE = { size: 1.3, y: 15.5 } as const;
export const buildGreatFace = (face: Face): THREE.BufferGeometry =>
  at(buildFace(face, { sx: GREAT_HEAD.sx, sy: GREAT_HEAD.sy, up: (FACE.y - GREAT_HEAD.y) / GREAT_HEAD.sy, size: FACE.size }), { p: [GREAT_HEAD.x, GREAT_HEAD.y, GREAT_HEAD.z], s: [GREAT_HEAD.sx, GREAT_HEAD.sy, GREAT_HEAD.sz] });

// ---------------------------------------------------------------------------
// What carries Milo
// ---------------------------------------------------------------------------

/** Every step carries him; its back is too high to hop on, so that he never falls down behind it. */
export function greatSolids(): Solid[] {
  const place = { x: 0, y: GROUND, z: 0, yaw: 0 };
  return [
    ...GREAT_STEPS.map(({ front, back, half, top }) => block("great-cloud", place, 0, (front + back) / 2, half, (front - back) / 2, top - GROUND)),
    block("great-cloud", place, 0, (LAST.back + GREAT_CLOUD.back) / 2 + 0.2, 15.2, (LAST.back - GREAT_CLOUD.back) / 2 - 0.2, 12.4 - GROUND),
    block("great-cloud", place, 0, GREAT_HEAD.z, 6, 1.2, 16 - GROUND),
  ];
}
