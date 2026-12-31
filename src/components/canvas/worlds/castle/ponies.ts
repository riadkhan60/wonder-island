/**
 * The ponies of Storybook Castle and whoever rides them: Domino, black and
 * white, whom Milo rides, and a pony for each of the seven friends, who ride
 * against him in the Castle Gallop, Esme with her dragonets along.
 *
 * A pony is made in pieces, each about the joint it turns on, as `ponyPose`
 * turns them. She wears a soft saddle with a handle to hold on to, and has no
 * bit and no reins: nobody ever pulls at her. A friend is their own model from
 * home, made smaller, sat astride: their own feet are left off, and a leg
 * hangs down on each side instead.
 */
import * as THREE from "three";
import { clamp } from "@/game/core/math";
import type { CastleFriendId } from "@/game/world/castle/layout";
import { buildPeacock } from "../../characters/castleFriends";
import { getFriendModel, getLittleOneGeometry, type FriendModel } from "../../characters/friendParts";
import { at, ball, merge, mirrored, paint, paintGradient, part, torus, tube, turned, type TubeJoint, type Vec3 } from "../../lib/geometry";
import { FRIENDS } from "../../lib/palette";
import { COATS, HAY, TIMBER, type Coat } from "./palette";
import { LEGS, PONY_RIG, legJoint, legSide, type PonyPose } from "./ponyPose";

type Geo = THREE.BufferGeometry;
const BOTH = [-1, 1] as const;

export const PONIES: Readonly<Record<keyof typeof COATS, Coat>> = COATS;
export type PonyName = keyof typeof COATS;
export const PONY_NAMES = Object.keys(COATS) as PonyName[];

/** The pieces a pony is made of. Both legs of a pair are one shape. */
export type PonyPart = "body" | "neck" | "head" | "tail" | "foreThigh" | "foreShin" | "hindThigh" | "hindShin";
export type PonyModel = Readonly<Record<PonyPart, Geo>>;

// ---------------------------------------------------------------------------
// Shapes drawn through rings
// ---------------------------------------------------------------------------

/** One ring of a body: how far along it is, how high its middle, half its width and half its height. */
type Ring = readonly [along: number, y: number, wide: number, high: number];

/** What a body measures `along` it, smoothly from ring to ring. */
function ringAt(rings: readonly Ring[], along: number): { y: number; wide: number; high: number } {
  const last = rings.length - 1;
  const z = clamp(along, rings[0][0], rings[last][0]);
  let i = 0;
  while (i < last - 1 && z > rings[i + 1][0]) i++;
  const long = rings[i + 1][0] - rings[i][0];
  const u = (z - rings[i][0]) / long;
  const value = (k: 1 | 2 | 3) => {
    const slope = (j: number) => {
      const [before, after] = [rings[Math.max(0, j - 1)], rings[Math.min(last, j + 1)]];
      return (after[k] - before[k]) / (after[0] - before[0]);
    };
    const [u2, u3] = [u * u, u * u * u];
    return (2 * u3 - 3 * u2 + 1) * rings[i][k] + (3 * u2 - 2 * u3) * rings[i + 1][k] + ((u3 - 2 * u2 + u) * slope(i) + (u3 - u2) * slope(i + 1)) * long;
  };
  return { y: value(1), wide: Math.max(0.001, value(2)), high: Math.max(0.001, value(3)) };
}

/** A place on a body: `along` it, and `round` it from the top towards +x; `proud` stands out from it. */
function onLoft(rings: readonly Ring[], along: number, round: number, proud = 0): { p: THREE.Vector3; n: THREE.Vector3 } {
  const point = (z: number, a: number) => {
    const { y, wide, high } = ringAt(rings, z);
    return new THREE.Vector3(wide * Math.sin(a), y + high * Math.cos(a), clamp(z, rings[0][0], rings[rings.length - 1][0]));
  };
  const step = 0.004;
  const [low, top] = [rings[0][0] + step, rings[rings.length - 1][0] - step];
  const z = clamp(along, low, top);
  const n = new THREE.Vector3().subVectors(point(z + step, round), point(z - step, round)).cross(new THREE.Vector3().subVectors(point(z, round + 0.01), point(z, round - 0.01)));
  if (n.lengthSq() < 1e-16) n.set(0, 0, along < 0 ? -1 : 1);
  n.normalize();
  return { p: point(along, round).addScaledVector(n, proud), n };
}

/** A shape from corners and the way each faces. */
function lit(places: readonly { p: THREE.Vector3; n: THREE.Vector3 }[], index: number[]): Geo {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(places.flatMap(({ p }) => [p.x, p.y, p.z]), 3));
  geometry.setAttribute("normal", new THREE.Float32BufferAttribute(places.flatMap(({ n }) => [n.x, n.y, n.z]), 3));
  geometry.setIndex(index);
  return geometry;
}

/** A body drawn through its rings, closed at both ends. */
function loft(rings: readonly Ring[], sides: number): Geo {
  const places = rings.flatMap(([z]) => Array.from({ length: sides }, (_, j) => onLoft(rings, z, (j / sides) * Math.PI * 2)));
  const index: number[] = [];
  for (let i = 0; i < rings.length - 1; i++) {
    for (let j = 0; j < sides; j++) {
      const [a, b] = [i * sides + j, i * sides + ((j + 1) % sides)];
      index.push(a, a + sides, b, b, a + sides, b + sides);
    }
  }
  const last = rings.length - 1;
  const end = (i: number, way: number) => {
    const [z, y] = rings[i];
    places.push({ p: new THREE.Vector3(0, y, z), n: new THREE.Vector3(0, 0, way) });
    const middle = places.length - 1;
    for (let j = 0; j < sides; j++) {
      const [a, b] = [i * sides + j, i * sides + ((j + 1) % sides)];
      index.push(middle, ...(way < 0 ? [a, b] : [b, a]));
    }
  };
  end(0, -1);
  end(last, 1);
  return lit(places, index);
}

/** A patch lying on a body, its middle at a place on it and its edge as far out as `edge` says for each way from there (0 is along the body, a quarter turn is round it). */
function blotch(rings: readonly Ring[], along: number, round: number, edge: (a: number) => number, color: string, { sides = 14, rows = 2, proud = 0.008 } = {}): Geo {
  const { wide, high } = ringAt(rings, along);
  const across = Math.hypot(wide * Math.cos(round), high * Math.sin(round));
  const places = [onLoft(rings, along, round, proud)];
  for (let row = 1; row <= rows; row++) {
    for (let j = 0; j < sides; j++) {
      const a = (j / sides) * Math.PI * 2;
      const far = (edge(a) * row) / rows;
      places.push(onLoft(rings, along + far * Math.cos(a), round + (far * Math.sin(a)) / across, proud));
    }
  }
  const index: number[] = [];
  const own = (row: number, j: number) => (row === 0 ? 0 : 1 + (row - 1) * sides + (j % sides));
  for (let j = 0; j < sides; j++) {
    index.push(0, own(1, j), own(1, j + 1));
    for (let row = 1; row < rows; row++) index.push(own(row, j), own(row + 1, j), own(row + 1, j + 1), own(row, j), own(row + 1, j + 1), own(row, j + 1));
  }
  return paint(lit(places, index), color);
}

/** The edge of a pony's patch: round, but no two alike. */
const wavy = (size: number, seed: number) => (a: number) => size * (1 + 0.17 * Math.sin(2 * a + seed) + 0.1 * Math.sin(3 * a + seed * 2.3));
/** The edge of an oval, reaching so far along a body and so far round it. */
const oval = (along: number, round: number) => (a: number) => 1 / Math.hypot(Math.cos(a) / along, Math.sin(a) / round);
/** The edge of a star with five points, for a patch with ten sides. */
const starry = (size: number) => (a: number) => (Math.round((a / Math.PI) * 5) % 2 === 0 ? size : size * 0.45);

/** A piece of cloth lying over a body from `from` to `to` along it and as far down as `down` on each side. */
function draped(rings: readonly Ring[], from: number, to: number, down: number, proud: number, color: string, long = 3, wide = 10): Geo {
  const places = [];
  for (let i = 0; i <= long; i++) for (let j = 0; j <= wide; j++) places.push(onLoft(rings, from + ((to - from) * i) / long, down * ((2 * j) / wide - 1), proud));
  const index: number[] = [];
  for (let i = 0; i < long; i++) {
    for (let j = 0; j < wide; j++) {
      const a = i * (wide + 1) + j;
      index.push(a, a + wide + 1, a + 1, a + 1, a + wide + 1, a + wide + 2);
    }
  }
  return paint(lit(places, index), color);
}

/** A band all the way round a body. */
function hoop(rings: readonly Ring[], from: number, to: number, proud: number, color: string, sides = 12): Geo {
  return draped(rings, from, to, Math.PI, proud, color, 1, sides);
}

/** A narrow strap lying on a body through a row of places, reaching `half` its width to each side of the line through them. */
function strap(rings: readonly Ring[], path: readonly (readonly [along: number, round: number])[], half: number, proud: number, color: string): Geo {
  const places = path.flatMap(([along, round], i) => {
    const [before, after] = [path[Math.max(0, i - 1)], path[Math.min(path.length - 1, i + 1)]];
    const { wide, high } = ringAt(rings, along);
    const across = Math.hypot(wide * Math.cos(round), high * Math.sin(round));
    // The way the strap runs, on the flat, and a step to each side of it.
    const [runs, turns] = [after[0] - before[0], (after[1] - before[1]) * across];
    const long = Math.hypot(runs, turns);
    return [1, -1].map((side) => onLoft(rings, along + (side * half * turns) / long, round - (side * half * runs) / long / across, proud));
  });
  const index: number[] = [];
  for (let i = 0; i < path.length - 1; i++) {
    const a = 2 * i;
    index.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
  }
  return paint(lit(places, index), color);
}

/** Paints a shape from bottom to top in colours at heights, going softly from each to the next. */
function banded(geometry: Geo, bands: readonly (readonly [height: number, color: string])[]): Geo {
  paint(geometry, bands[0][1]);
  const { position, color } = geometry.attributes;
  const mixed = new THREE.Color();
  const next = new THREE.Color();
  for (let i = 0; i < position.count; i++) {
    const y = position.getY(i);
    let k = 0;
    while (k < bands.length - 2 && y > bands[k + 1][0]) k++;
    const share = clamp((y - bands[k][0]) / (bands[k + 1][0] - bands[k][0]), 0, 1);
    mixed.set(bands[k][1]).lerp(next.set(bands[k + 1][1]), share);
    (color as THREE.BufferAttribute).setXYZ(i, mixed.r, mixed.g, mixed.b);
  }
  return geometry;
}

/** A soft drop reaching one unit each way: a lock of a mane or an ear. */
const lock = (color: string, p: Vec3, r: Vec3, s: Vec3) => part(turned([[0, -1], [0.7, -0.62], [1, 0.1], [0.62, 0.72], [0, 1]], 5), color, { p, r, s });

// ---------------------------------------------------------------------------
// A pony
// ---------------------------------------------------------------------------

/** Her body from tail to chest. */
const BARREL: readonly Ring[] = [
  [-0.665, 0.87, 0.03, 0.03],
  [-0.64, 0.862, 0.12, 0.125],
  [-0.565, 0.85, 0.21, 0.215],
  [-0.42, 0.832, 0.268, 0.266],
  [-0.22, 0.812, 0.274, 0.25],
  [0, 0.8, 0.27, 0.25],
  [0.18, 0.806, 0.262, 0.262],
  [0.34, 0.82, 0.244, 0.276],
  [0.47, 0.826, 0.19, 0.232],
  [0.55, 0.83, 0.105, 0.135],
  [0.58, 0.83, 0.02, 0.03],
];
/** Her neck from the chest up, lying along +z with its crest upward. */
const NECK: readonly Ring[] = [
  [-0.15, -0.03, 0.08, 0.1],
  [-0.09, -0.03, 0.17, 0.2],
  [0.02, -0.02, 0.182, 0.222],
  [0.16, 0, 0.148, 0.182],
  [0.32, 0.012, 0.118, 0.142],
  [0.47, 0.01, 0.1, 0.12],
  [0.57, 0, 0.07, 0.085],
  [0.6, 0, 0.02, 0.03],
];
/** Her head from behind the ears to the nose, lying along +z. */
const HEAD: readonly Ring[] = [
  [-0.125, 0.02, 0.025, 0.035],
  [-0.095, 0.02, 0.085, 0.1],
  [-0.025, 0.018, 0.118, 0.136],
  [0.07, 0.006, 0.116, 0.134],
  [0.16, -0.012, 0.098, 0.112],
  [0.25, -0.028, 0.082, 0.088],
  [0.33, -0.034, 0.08, 0.08],
  [0.39, -0.036, 0.062, 0.062],
  [0.42, -0.036, 0.02, 0.02],
];

/** Her head is a little bigger than a real pony's, for a friendly face. */
const HEAD_SIZE = 1.14;

/** Where hands and paws hold on: the handle in front of the saddle, on one side; the other is its mirror image. */
export const HANDLE: Readonly<Vec3> = [0.135, 1.265, 0.268];

const SEAT = PONY_RIG.seat;

/** The great patches on Domino: where the middle of each is on her body, how big it is, and how it is shaped. They keep clear of her neck and of the end of her back, where they would be cut off in jags. */
const PATCHES: readonly (readonly [along: number, round: number, size: number, seed: number])[] = [
  [-0.43, -0.5, 0.18, 0.4],
  [-0.5, 1, 0.12, 0.9],
  [0.31, 1.55, 0.15, 1.9],
  [-0.33, 1.75, 0.17, 3.1],
  [-0.02, -1.95, 0.2, 5.2],
  [0.31, -1.5, 0.12, 2.4],
];

function buildBody(c: Coat, detail: boolean): Geo {
  const under = (at: number) => at - 0.05;
  const handle: TubeJoint[] = [
    { p: [-0.18, 1.02, 0.15], r: 0.02 },
    { p: [-0.165, 1.19, 0.235], r: 0.022 },
    { p: [-0.09, 1.3, 0.285], r: 0.024 },
    { p: [0.09, 1.3, 0.285], r: 0.024 },
    { p: [0.165, 1.19, 0.235], r: 0.022 },
    { p: [0.18, 1.02, 0.15], r: 0.02 },
  ];
  return merge([
    paintGradient(loft(BARREL, 14), c.shade, c.coat),
    ...(c.patch ? PATCHES.map(([along, round, size, seed]) => blotch(BARREL, along, round, wavy(size, seed), c.patch!, { sides: 22 })) : []),
    draped(BARREL, -0.31, 0.19, 1.42, 0.011, c.trim),
    draped(BARREL, -0.28, 0.16, 1.32, 0.018, c.cloth),
    ...(detail ? BOTH.map((side) => blotch(BARREL, -0.06, side * 1.0, starry(0.065), c.trim, { sides: 10, rows: 1, proud: 0.024 })) : []),
    // The saddle: a soft pad with a low back to it, and the handle.
    part(ball(1, 2), TIMBER.mid, { p: [0, SEAT[1] - 0.05, SEAT[2]], s: [0.165, 0.05, 0.2] }),
    part(torus(0.125, 0.03, 7, 5, Math.PI), TIMBER.dark, { p: [0, under(SEAT[1]), SEAT[2] - 0.17], r: [-0.35, 0, 0], s: [1, 0.72, 1] }),
    paint(tube(handle, 5, 1), c.trim),
  ]);
}

/** How the neck lies when she stands: turned up from level, its crest behind. */
const neckUp = (parts: Geo[]) => at(merge(parts), { r: [-PONY_RIG.neckUp, 0, 0] });

function buildNeck(c: Coat, detail: boolean): Geo {
  const crest: TubeJoint[] = [0.03, 0.18, 0.34, 0.5].map((z) => {
    const { y, high } = ringAt(NECK, z);
    return { p: [0, y + high + 0.012, z], r: 0.036 };
  });
  // Locks one behind another down one side of her neck, and a few short ones down the other.
  const falling = [0.05, 0.15, 0.25, 0.35, 0.45].map((z, i) => {
    const { p } = onLoft(NECK, z, 0.62, 0.012);
    return lock(c.mane, [p.x, p.y, p.z], [0.12 * (i % 2 ? 1 : -1), 0, 0.72], [0.05, 0.115 - i * 0.006, 0.062]);
  });
  const other = (detail ? [0.12, 0.27, 0.42] : []).map((z) => {
    const { p } = onLoft(NECK, z, -0.42, 0.008);
    return lock(c.mane, [p.x, p.y, p.z], [0, 0, -0.62], [0.042, 0.07, 0.05]);
  });
  const bell = ringAt(NECK, 0.15);
  return neckUp([
    paintGradient(loft(NECK, 10), c.shade, c.coat),
    ...(c.patch ? [blotch(NECK, 0.34, 1.75, wavy(0.12, 1.2), c.patch, { sides: 18 }), blotch(NECK, 0.32, -1.7, wavy(0.1, 4), c.patch, { sides: 18 })] : []),
    paint(tube(crest, 5, 1), c.mane),
    ...falling,
    ...other,
    // A ribbon round her neck, with a little bell.
    hoop(NECK, 0.125, 0.165, 0.014, c.cloth, 10),
    part(ball(0.034, 1), c.trim, { p: [0, -bell.high - 0.02, 0.15] }),
  ]);
}

function buildHead(c: Coat, detail: boolean): Geo {
  const eye = (side: number) => {
    const { p, n } = onLoft(HEAD, 0.062, side * 1.12);
    const look = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), n));
    const r: Vec3 = [look.x, look.y, look.z];
    const out = (far: number, up = 0, on = 0): Vec3 => [p.x + n.x * far, p.y + n.y * far + up, p.z + n.z * far + on];
    return [
      blotch(HEAD, 0.062, side * 1.12, oval(0.036, 0.045), "#fffdf8", { sides: 12, rows: 1, proud: 0.007 }),
      part(ball(1, 1), "#2b2430", { p: out(0.004, 0, 0.004), r, s: [0.029, 0.037, 0.0165] }),
      part(ball(0.0105, 0), "#ffffff", { p: out(0.02, 0.014, 0.01) }),
    ];
  };
  const ear = (side: number) => {
    const { p } = onLoft(HEAD, -0.05, side * 0.52);
    const r: Vec3 = [-0.1, 0, side * -0.24];
    return [lock(c.patch ?? c.coat, [p.x + side * 0.012, p.y + 0.055, p.z], r, [0.036, 0.085, 0.022]), ...(detail ? [lock(c.nose, [p.x + side * 0.012, p.y + 0.05, p.z + 0.016], r, [0.021, 0.058, 0.012])] : [])];
  };
  const { y: noseY } = ringAt(HEAD, 0.4);
  return at(
    merge([
      ...headSkin(c),
      ...(c.patch ? [blotch(HEAD, 0.02, 1.95, wavy(0.075, 0.6), c.patch, { sides: 14, proud: 0.006 })] : []),
      ...BOTH.flatMap(eye),
      ...BOTH.flatMap(ear),
      // Her forelock, falling between the ears over her brow.
      lock(c.mane, [0.012, 0.165, -0.045], [0.9, 0, 0.1], [0.048, 0.085, 0.045]),
      lock(c.mane, [-0.018, 0.142, 0.045], [1.75, 0, -0.2], [0.04, 0.085, 0.024]),
      ...BOTH.map((side) => part(ball(1, 0), c.hoof, { p: [side * 0.032, noseY + 0.018, 0.402], s: [0.011, 0.015, 0.009] })),
      // A soft halter: round her nose, and up behind her ears.
      hoop(HEAD, 0.2, 0.226, 0.008, c.cloth, 10),
      ...BOTH.map((side) => strap(HEAD, [[0.213, side * 1.75], [0.12, side * 1.72], [0.02, side * 1.62], [-0.06, side * 1.2]], 0.011, 0.009, c.cloth)),
    ]),
    { r: [PONY_RIG.headDown, 0, 0], s: [HEAD_SIZE, HEAD_SIZE, HEAD_SIZE] },
  );
}

/** Her face, going softly into the colour of her nose. */
function headSkin(c: Coat): Geo[] {
  const skin = loft(HEAD, 12);
  // Painted from the ears to the nose, as if it stood on its nose.
  skin.rotateX(Math.PI / 2);
  banded(skin, [[-0.42, c.nose], [-0.3, c.nose], [-0.21, c.coat], [0.125, c.coat]]);
  skin.rotateX(-Math.PI / 2);
  return [skin];
}

function buildTail(c: Coat): Geo {
  const joints: TubeJoint[] = [
    { p: [0, -0.01, 0.03], r: 0.045 },
    { p: [0, 0.025, -0.08], r: 0.062 },
    { p: [0, -0.1, -0.18], r: 0.086 },
    { p: [0, -0.31, -0.215], r: 0.08 },
    { p: [0, -0.5, -0.185], r: 0.05 },
    { p: [0, -0.62, -0.15], r: 0.016 },
  ];
  return banded(tube(joints, 7, 1), [[-0.64, c.tip], [-0.46, c.tip], [-0.34, c.mane], [0.09, c.mane]]);
}

function buildLeg(c: Coat, fore: boolean): { thigh: Geo; shin: Geo } {
  const { upper, lower } = PONY_RIG;
  const thigh: TubeJoint[] = fore
    ? [{ p: [0, 0.05, 0], r: 0.112 }, { p: [0, -0.16, 0.004], r: 0.086 }, { p: [0, -upper, 0], r: 0.058 }]
    : [{ p: [0, 0.03, 0.03], r: 0.15 }, { p: [0, -0.15, 0.018], r: 0.11 }, { p: [0, -upper, 0], r: 0.06 }];
  const sole = -lower;
  const cannon = turned([[0.05, sole + 0.055], [0.056, sole + 0.1], [0.042, sole + 0.16], [0.044, sole + 0.27], [0.058, sole + 0.345], [0.05, sole + 0.395], [0, sole + 0.415]], 7);
  return {
    thigh: at(banded(tube(thigh, 8, 1), [[-upper, c.shade], [-0.05, c.coat]]), { s: [fore ? 1 : 0.84, 1, 1] }),
    shin: merge([
      banded(cannon, [[sole + 0.05, c.sock], [sole + 0.17, c.sock], [sole + 0.23, c.shade], [sole + 0.4, c.shade]]),
      part(turned([[0, sole], [0.076, sole], [0.066, sole + 0.05], [0.048, sole + 0.072]], 7), c.hoof),
    ]),
  };
}

/** A pony in her pieces, each about its own joint and as she holds it when she stands. */
export function buildPony(name: PonyName): PonyModel {
  const coat = PONIES[name];
  const detail = name === "domino";
  const [fore, hind] = [buildLeg(coat, true), buildLeg(coat, false)];
  return {
    body: buildBody(coat, detail),
    neck: buildNeck(coat, detail),
    head: buildHead(coat, detail),
    tail: buildTail(coat),
    foreThigh: fore.thigh,
    foreShin: fore.shin,
    hindThigh: hind.thigh,
    hindShin: hind.shin,
  };
}

/** Everything that is drawn of a pony, in the order `placeParts` places it: `side` is 1 for the leg on her +x side. */
export const PONY_PLACES: readonly { part: PonyPart; side: number }[] = [
  { part: "body", side: 0 },
  { part: "neck", side: 0 },
  { part: "head", side: 0 },
  { part: "tail", side: 0 },
  ...LEGS.flatMap((leg): { part: PonyPart; side: number }[] => [
    { part: leg < 2 ? "foreThigh" : "hindThigh", side: legSide(leg) },
    { part: leg < 2 ? "foreShin" : "hindShin", side: legSide(leg) },
  ]),
];

const step = new THREE.Matrix4();
const NECK_END: Vec3 = [0, PONY_RIG.neckLong * Math.sin(PONY_RIG.neckUp), PONY_RIG.neckLong * Math.cos(PONY_RIG.neckUp)];

/** `from`, moved to a joint and turned there about x. */
function jointed(out: THREE.Matrix4, from: THREE.Matrix4, [x, y, z]: readonly [number, number, number], turn: number): THREE.Matrix4 {
  return out.copy(from).multiply(step.makeTranslation(x, y, z)).multiply(step.makeRotationX(turn));
}

/** How far she turns her neck, and her head on top of it, when she looks right round to a side. */
const LOOKS_ROUND = { neck: 0.62, head: 0.8 } as const;

/** `from`, moved to a joint, turned to a side there, and then about x. */
function looking(out: THREE.Matrix4, from: THREE.Matrix4, [x, y, z]: readonly [number, number, number], side: number, turn: number): THREE.Matrix4 {
  return out.copy(from).multiply(step.makeTranslation(x, y, z)).multiply(step.makeRotationY(side)).multiply(step.makeRotationX(turn));
}

const placed = PONY_PLACES.map(() => new THREE.Matrix4());

/** Where the end of her nose is, her body being at `body`. */
export function noseAt(body: THREE.Matrix4, pose: PonyPose, out: THREE.Vector3): THREE.Vector3 {
  const { headLong, headDown } = PONY_RIG;
  return out.set(0, -headLong * Math.sin(headDown), headLong * Math.cos(headDown)).applyMatrix4(placeParts(body, pose, placed)[2]);
}

/** Where every part of a pony goes, her body being at `body`. */
export function placeParts(body: THREE.Matrix4, pose: PonyPose, out: THREE.Matrix4[]): THREE.Matrix4[] {
  out[0].copy(body);
  looking(out[1], body, PONY_RIG.neck, pose.turn * LOOKS_ROUND.neck, pose.neck);
  looking(out[2], out[1], NECK_END, pose.turn * LOOKS_ROUND.head, pose.head);
  jointed(out[3], body, PONY_RIG.tail, pose.tailLift).multiply(step.makeRotationZ(pose.tailSwing));
  for (const leg of LEGS) {
    const { thigh, shin } = pose.legs[leg];
    jointed(out[4 + 2 * leg], body, legJoint(leg), thigh);
    jointed(out[5 + 2 * leg], out[4 + 2 * leg], [0, -PONY_RIG.upper, 0], shin);
  }
  return out;
}

// ---------------------------------------------------------------------------
// Who rides
// ---------------------------------------------------------------------------

export type RiderName = CastleFriendId;

interface RiderLook {
  model: () => FriendModel;
  /** How far up them, as they stand at home, comes level with the saddle. */
  sunk: number;
  /** Their own feet, which are left off: everything below this height and further forward than this. */
  feet: { below: number; ahead: number };
  /** The leg that hangs down, and the foot at its end. */
  leg: string;
  foot: string;
  /** Birds have thin legs, and hold their wings out a little instead of holding on. */
  bird?: true;
}

export const RIDERS: Readonly<Record<RiderName, RiderLook>> = {
  esme: { model: () => getFriendModel("dragon"), sunk: 0.3, feet: { below: 0.36, ahead: 0.02 }, leg: FRIENDS.dragon.skin, foot: FRIENDS.dragon.toe },
  leo: { model: () => getFriendModel("lion"), sunk: 0.24, feet: { below: 0.3, ahead: 0 }, leg: FRIENDS.lion.fur, foot: FRIENDS.lion.pale },
  tabitha: { model: () => getFriendModel("tiger"), sunk: 0.24, feet: { below: 0.3, ahead: 0 }, leg: FRIENDS.tiger.fur, foot: FRIENDS.tiger.pale },
  cordelia: { model: () => getFriendModel("swan"), sunk: 0.42, feet: { below: 0.42, ahead: -2 }, leg: FRIENDS.swan.feet, foot: FRIENDS.swan.feet, bird: true },
  percy: { model: () => buildPeacock("train"), sunk: 0.5, feet: { below: 0.48, ahead: -0.3 }, leg: FRIENDS.peacock.feet, foot: FRIENDS.peacock.feet, bird: true },
  walter: { model: () => getFriendModel("wolf"), sunk: 0.24, feet: { below: 0.3, ahead: 0 }, leg: FRIENDS.wolf.fur, foot: FRIENDS.wolf.pale },
  pandora: { model: () => getFriendModel("panda"), sunk: 0.22, feet: { below: 0.32, ahead: 0 }, leg: FRIENDS.panda.black, foot: FRIENDS.panda.white },
};

/** The most a friend is shrunk to, and half the widest they may be. */
const FIT = { most: 0.56, half: 0.522 } as const;

/** How a friend is made to fit their pony: how much smaller they are than at home, and how far up them the saddle comes. */
export function riderFit(name: RiderName, model: FriendModel = RIDERS[name].model()): { scale: number; sunk: number } {
  model.body.computeBoundingBox();
  const box = model.body.boundingBox!;
  return { scale: Math.min(FIT.most, FIT.half / Math.max(-box.min.x, box.max.x)), sunk: RIDERS[name].sunk };
}

/** A shape without the triangles all of whose corners are left out. */
function without(geometry: Geo, leftOut: (p: THREE.Vector3) => boolean): Geo {
  const flat = geometry.index ? geometry.toNonIndexed() : geometry.clone();
  const { position } = flat.attributes;
  const kept: number[] = [];
  const corner = new THREE.Vector3();
  for (let i = 0; i < position.count; i += 3) if (![0, 1, 2].every((k) => leftOut(corner.fromBufferAttribute(position, i + k)))) kept.push(i, i + 1, i + 2);
  const out = new THREE.BufferGeometry();
  for (const [name, attribute] of Object.entries(flat.attributes)) {
    const size = attribute.itemSize;
    const values = new Float32Array(kept.length * size);
    kept.forEach((from, to) => {
      for (let k = 0; k < size; k++) values[to * size + k] = attribute.getComponent(from, k);
    });
    out.setAttribute(name, new THREE.BufferAttribute(values, size));
  }
  return out;
}

/** The end of an arm, away from its shoulder at the origin: the middle of what of it is furthest off. */
function farEnd(arm: Geo): THREE.Vector3 {
  const { position } = arm.attributes;
  const corner = new THREE.Vector3();
  let furthest = 0;
  for (let i = 0; i < position.count; i++) furthest = Math.max(furthest, corner.fromBufferAttribute(position, i).length());
  const end = new THREE.Vector3();
  let count = 0;
  for (let i = 0; i < position.count; i++) {
    if (corner.fromBufferAttribute(position, i).length() < furthest * 0.88) continue;
    end.add(corner);
    count++;
  }
  return end.divideScalar(count);
}

/** The leg that hangs down on one side of a pony, from the saddle, with its foot. */
function astride({ leg, foot, bird }: RiderLook, side: number, size: number): Geo[] {
  const thick = bird ? 0.024 : 0.066 * size;
  const joints: TubeJoint[] = [
    { p: [side * 0.12, 0.015, 0.03], r: thick * 1.15 },
    { p: [side * 0.272, -0.03, 0.12], r: thick * 1.1 },
    { p: [side * 0.312, -0.2, 0.09], r: thick * 0.85 },
  ];
  return [
    paint(tube(joints, 6, 1), leg),
    ...(bird
      ? [part(turned([[0, 0], [1, 0.1], [0.75, 0.6], [0, 1]], 6), foot, { p: [side * 0.314, -0.225, 0.07], r: [Math.PI / 2, 0, 0], s: [0.05, 0.13, 0.014] })]
      : [part(ball(1, 1), leg, { p: [side * 0.314, -0.232, 0.125], s: [0.058 * size, 0.05 * size, 0.095 * size] }), part(ball(1, 0), foot, { p: [side * 0.314, -0.236, 0.125 + 0.07 * size], s: [0.05 * size, 0.04 * size, 0.038 * size] })]),
  ];
}

/** A friend sat astride, the middle of the saddle's top at the origin. */
export function buildRider(name: RiderName): Geo {
  const look = RIDERS[name];
  const model = look.model();
  const { scale, sunk } = riderFit(name, model);
  const { below, ahead } = look.feet;
  const body = without(model.body, (p) => p.y < below && p.z > ahead && Math.abs(p.x) < 0.5);
  const hold = new THREE.Vector3();
  const arms = BOTH.map((side) => {
    const shoulder = new THREE.Vector3(...(side < 0 ? model.rig.armLeft : model.rig.armRight));
    const arm = (side < 0 ? model.arm.clone() : mirrored(model.arm)).rotateZ(side * model.armRest);
    if (look.bird) arm.rotateZ(side * 0.3).rotateX(0.15);
    else {
      // Turned about the shoulder until its hand is on the handle, and made as long as that takes.
      const [x, y, z] = HANDLE;
      hold.set((side * x) / scale, (y - SEAT[1]) / scale + sunk, (z - SEAT[2]) / scale).sub(shoulder);
      const end = farEnd(arm);
      const long = clamp(hold.length() / end.length(), 0.7, 1.35);
      arm.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(end.normalize(), hold.clone().normalize())).scale(long, long, long);
    }
    return arm.translate(...shoulder.toArray());
  });
  const eyes = model.eyes.clone().translate(...model.rig.eyes);
  const sat = merge([body, eyes, ...arms]).translate(0, -sunk, 0).scale(scale, scale, scale);
  return merge([sat, ...BOTH.flatMap((side) => astride(look, side, scale / FIT.most))]);
}

// ---------------------------------------------------------------------------
// The dragonets
// ---------------------------------------------------------------------------

/** How much smaller they are than at home. */
const SMALL = 0.5;

/** Where each dragonet that is home rides, in the frame of Esme's pony's body: the first behind her on the pony's back, the others in the baskets. */
export const PASSENGER_SEATS: readonly Readonly<Vec3>[] = [
  [0, 1.06, -0.52],
  [0.395, 0.78, -0.14],
  [-0.395, 0.78, -0.14],
  [0.395, 0.78, -0.42],
  [-0.395, 0.78, -0.42],
];

/** A dragonet as it rides along, its feet at the origin. */
export function buildPassenger(): Geo {
  return getLittleOneGeometry("dragonet").clone().scale(SMALL, SMALL, SMALL);
}

const BASKET = { x: 0.395, half: 0.105, from: -0.58, to: 0.02, low: 0.72, high: 0.94 } as const;

/** The two long baskets on Esme's pony, woven of straw, hung over her back. */
export function buildBaskets(): Geo {
  const { x, half, from, to, low, high } = BASKET;
  const [middle, long] = [(from + to) / 2, (to - from) / 2];
  const wall = (y: number, k: number): Vec3[] =>
    Array.from({ length: 11 }, (_, j) => {
      const a = (j / 10) * Math.PI * 2;
      const [c, s] = [Math.cos(a), Math.sin(a)];
      // A long round: a circle with its sides drawn out.
      return [half * k * Math.sign(c) * Math.abs(c) ** 0.7, y, middle + long * k * Math.sign(s) * Math.abs(s) ** 0.7];
    });
  const rows = [wall(low, 0.02), wall(low, 0.82), wall((low + high) / 2, 0.96), wall(high, 1)];
  const outside = (side: number) => rows.map((row) => row.map(([px, y, z]): Vec3 => [px + side * x, y, z]));
  // A bed of hay in each, up to the rim: a gap would show the far side of the basket from behind, where nothing is drawn.
  const hay = (side: number) => {
    const edge = wall(high - 0.018, 0.98);
    return skinned([edge.map(([px, y, z]): Vec3 => [px + side * x, y, z]), edge.map((): Vec3 => [side * x, high, middle])]);
  };
  const rim = (side: number): TubeJoint[] => wall(high, 1).map(([px, y, z]) => ({ p: [px + side * x, y, z], r: 0.018 }));
  return merge(
    BOTH.flatMap((side) => [
      paint(skinned(outside(side)), HAY.mid),
      paint(tube(rim(side), 4, 1), HAY.dark),
      paint(hay(side), HAY.light),
    ]),
  );
}

/** A smooth skin through rows going up, seen from outside; or from above, through rows going in to the middle. */
function skinned(rows: readonly (readonly Vec3[])[]): Geo {
  const width = rows[0].length;
  const positions = rows.flat().flat();
  const index: number[] = [];
  for (let i = 0; i < rows.length - 1; i++) {
    for (let j = 0; j < width - 1; j++) {
      const a = i * width + j;
      index.push(a, a + width, a + 1, a + 1, a + width, a + width + 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}
