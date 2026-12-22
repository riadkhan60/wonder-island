/**
 * The toys of the four games of Sunny Savanna: Gigi's giraffes of five
 * heights and the acacia trees just as tall as they are, Hugo's trays of
 * watermelons and the plates of melons that fill them, Zara's toy animals and
 * the boards of sand their footprints are pressed into, and Mika's wooden
 * blocks beside the things that have the same shapes. Every piece rests on
 * y = 0, and every animal faces +x, the way its footprints walk.
 */
import * as THREE from "three";
import { TRAY_HOLES, trayPlaceX, type SolidKind, type TrackKind } from "@/game/logic/minigames";
import {
  at,
  ball,
  cone,
  cylinder,
  disc,
  dome,
  extrude,
  merge,
  paint,
  paintFaces,
  paintGradient,
  part,
  rod,
  softBox,
  torus,
  tube,
  turnTo,
  turned,
  twoSided,
  type TubeJoint,
  type Vec3,
} from "../lib/geometry";
import { FRIENDS, GAME_SAVANNA, GAME_SOLIDS, MILO } from "../lib/palette";
import { cached } from "./pieceKit";

const S = GAME_SAVANNA;
const EYE = MILO.eye;
const UP = new THREE.Vector3(0, 1, 0);
const OUT = new THREE.Vector3(0, 0, 1);
/** The top corner of a twenty-sided ball is this far up, measured in its radius. */
const ICOSAHEDRON_TOP = 1.618034 / Math.hypot(1, 1.618034);

/** A corner of a flat outline: x along the walk (to the right on the mat), y to the walker's left (away from the child). */
export type Point = readonly [number, number];

/** The number in a kind, kept between 1 and `most`. */
const stepOf = (kind: string, most: number) => THREE.MathUtils.clamp(Math.round(Number(kind)) || 1, 1, most);

/** Points round an oval about (x, y), from one angle to another; all the way round if they are left out. */
function ellipse(x: number, y: number, rx: number, ry: number, corners: number, from = 0, to = Math.PI * 2): Point[] {
  const closed = Math.abs(to - from - Math.PI * 2) < 1e-9;
  return Array.from({ length: closed ? corners : corners + 1 }, (_, i): Point => {
    const angle = from + ((to - from) * i) / corners;
    return [x + Math.cos(angle) * rx, y + Math.sin(angle) * ry];
  });
}

function shapeOf(outline: readonly Point[]): THREE.Shape {
  return new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y)));
}

/** A flat outline lying face up at height `y`. Not painted yet. */
function inlay(outline: readonly Point[], y: number): THREE.BufferGeometry {
  const geometry = new THREE.ShapeGeometry(shapeOf(outline));
  geometry.deleteAttribute("uv");
  return at(geometry, { r: [-Math.PI / 2, 0, 0], p: [0, y, 0] });
}

/** An outline cut out of a thin board, lying flat with its foot on y = 0. Not painted yet. */
function slab(outline: readonly Point[], thickness: number): THREE.BufferGeometry {
  return at(extrude(shapeOf(outline), thickness, 0, 2), { r: [-Math.PI / 2, 0, 0], p: [0, thickness / 2, 0] });
}

/** An oval body: its middle and how far it reaches along x, y and z. */
interface Oval {
  centre: Vec3;
  radii: Vec3;
}

const egg = ({ centre, radii }: Oval, detail = 2) => at(ball(1, detail), { p: centre, s: radii });

/**
 * A point on the skin of an oval body, `round` turned from the side that
 * faces the child towards the front (+x), `up` raised from level; and which
 * way the skin faces there.
 */
function onOval({ centre, radii }: Oval, round: number, up: number): { p: THREE.Vector3; n: THREE.Vector3 } {
  const u = new THREE.Vector3(Math.sin(round) * Math.cos(up), Math.sin(up), Math.cos(round) * Math.cos(up));
  return {
    p: new THREE.Vector3(centre[0] + radii[0] * u.x, centre[1] + radii[1] * u.y, centre[2] + radii[2] * u.z),
    n: new THREE.Vector3(u.x / radii[0], u.y / radii[1], u.z / radii[2]).normalize(),
  };
}

/** The same turn round a body, on the side that faces the child (1) or on the far side (-1). */
const onSide = (round: number, side: number) => (side === 1 ? round : Math.PI - round);

/** A flat spot of colour on the skin: a giraffe's patch, a cheek. */
function spot(p: THREE.Vector3, n: THREE.Vector3, size: number, color: string, spin = 0): THREE.BufferGeometry {
  const sunk = p.clone().addScaledVector(n, -size * 0.1);
  return part(ball(size, 0), color, { p: [sunk.x, sunk.y, sunk.z], r: turnTo(n, OUT, spin), s: [1.15, 0.9, 0.3] });
}

/** A cone standing out of `root` towards `towards`: an ear, a tail, a toe. */
function prong(root: Vec3, towards: THREE.Vector3, radius: number, length: number, sides: number, color: string): THREE.BufferGeometry {
  const way = towards.clone().normalize();
  const middle = new THREE.Vector3(...root).addScaledVector(way, length / 2);
  return part(cone(radius, length, sides), color, { p: [middle.x, middle.y, middle.z], r: turnTo(way, UP) });
}

/** Moves a finished piece along the mat so that it is as long on one side of its middle as on the other. */
function centredAlong(geometry: THREE.BufferGeometry): THREE.BufferGeometry {
  geometry.computeBoundingBox();
  const box = geometry.boundingBox!;
  geometry.translate(-(box.min.x + box.max.x) / 2, 0, 0);
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  return geometry;
}

// ---------------------------------------------------------------------------
// Gigi's giraffes and trees
// ---------------------------------------------------------------------------

/** How tall the shortest giraffe and its tree are, and how much taller each next one is. */
const HEIGHT = { shortest: 0.55, step: 0.25 };

/** The height of a giraffe, and of the tree it belongs by: "1" is the shortest, "5" the tallest. */
export function toyHeight(kind: string): number {
  return HEIGHT.shortest + HEIGHT.step * (stepOf(kind, 5) - 1);
}

/** Where the parts of one giraffe go. A taller giraffe grows a little all over, and a lot in its legs and neck. */
interface GiraffeShape {
  height: number;
  /** How big its body and head are. */
  size: number;
  legTop: number;
  body: Oval;
  neck: TubeJoint[];
  head: Vec3;
  /** How far the front of its muzzle reaches along the mat. */
  front: number;
}

function giraffeShape(kind: string): GiraffeShape {
  const step = stepOf(kind, 5) - 1;
  const height = toyHeight(kind);
  const g = 0.8 + 0.05 * step;
  const legTop = 0.16 + 0.07 * step;
  const bodyY = legTop + 0.06 * g;
  const headY = height - 0.1 * g;
  const foot: Vec3 = [0.12 * g, bodyY + 0.04 * g, 0];
  const topY = headY - 0.035 * g;
  // A long neck leans forward more than a short one, as a real giraffe's does.
  const top: Vec3 = [foot[0] + 0.2 * (topY - foot[1]) + 0.03, topY, 0];
  const headX = top[0] + 0.045 * g;
  return {
    height,
    size: g,
    legTop,
    body: { centre: [0, bodyY, 0], radii: [0.2 * g, 0.11 * g, 0.1 * g] },
    neck: [
      { p: foot, r: 0.06 * g },
      { p: [(foot[0] + top[0]) / 2 - 0.012, (foot[1] + topY) / 2, 0], r: 0.05 * g },
      { p: top, r: 0.042 * g },
    ],
    head: [headX, headY, 0],
    front: headX + 0.125 * g,
  };
}

/** A point part of the way up a giraffe's neck, and how thick the neck is there. */
function neckAt(neck: readonly TubeJoint[], t: number): { p: THREE.Vector3; r: number } {
  const along = THREE.MathUtils.clamp(t, 0, 1) * (neck.length - 1);
  const i = Math.min(neck.length - 2, Math.floor(along));
  const k = along - i;
  const p = new THREE.Vector3(...neck[i].p).lerp(new THREE.Vector3(...neck[i + 1].p), k);
  return { p, r: THREE.MathUtils.lerp(neck[i].r, neck[i + 1].r, k) };
}

/**
 * A mane along the back of a neck that leans forward: a joint behind each
 * joint of the neck, half sunk into it, each raised by as much as `lift` says.
 */
function maneAlong(neck: readonly TubeJoint[], radius: number, lift: readonly number[]): TubeJoint[] {
  const run = new THREE.Vector3(...neck[neck.length - 1].p).sub(new THREE.Vector3(...neck[0].p)).normalize();
  const back = new THREE.Vector3(-run.y, run.x, 0);
  return neck.map((joint, i): TubeJoint => {
    const p = new THREE.Vector3(...joint.p).addScaledVector(back, joint.r * 0.85);
    p.y += lift[i] ?? 0;
    return { p: [p.x, p.y, p.z], r: radius * (i === 1 ? 1.15 : 1) };
  });
}

/** Where a giraffe's patches lie on its body: turned round from its side, raised, and how big. Mirrored on its other side. */
const BODY_PATCHES: readonly [round: number, up: number, size: number][] = [
  [-1.05, 0.25, 1],
  [-0.45, -0.2, 1.1],
  [0.1, 0.35, 1],
  [0.65, -0.1, 0.95],
  [-0.2, 0.75, 0.85],
];

function giraffeParts(shape: GiraffeShape): THREE.BufferGeometry[] {
  const c = FRIENDS.giraffe;
  const { size: g, legTop, body, neck, head, height } = shape;
  const [hx, hy] = head;
  const parts: THREE.BufferGeometry[] = [
    paintGradient(egg(body), c.shade, c.coat),
    paint(tube(neck, 8, 3), c.coat),
    part(ball(1, 1), c.coat, { p: [hx, hy, 0], r: [0, 0, -0.2], s: [0.085 * g, 0.062 * g, 0.058 * g] }),
    part(ball(1, 1), c.muzzle, { p: [hx + 0.075 * g, hy - 0.025 * g, 0], s: [0.05 * g, 0.045 * g, 0.048 * g] }),
  ];

  for (const x of [-0.13 * g, 0.13 * g]) {
    for (const z of [-0.055 * g, 0.055 * g]) {
      parts.push(part(cylinder(0.032 * g, 0.03 * g, legTop - 0.03, 6), c.coat, { p: [x, 0.03 + (legTop - 0.03) / 2, z] }));
      parts.push(part(cylinder(0.031 * g, 0.034 * g, 0.03, 6), c.hoof, { p: [x, 0.015, z] }));
    }
  }

  parts.push(paint(tube(maneAlong(neck, 0.016 * g, [0.03 * g, 0, 0.02 * g]), 5, 3), c.mane));

  const tailRoot: Vec3 = [-0.19 * g, body.centre[1] + 0.03 * g, 0];
  const tailEnd: Vec3 = [-0.26 * g, body.centre[1] - 0.1 * g, 0];
  parts.push(paint(rod(tailRoot, tailEnd, 0.011 * g, 4), c.coat));
  parts.push(part(ball(0.026 * g, 0), c.mane, { p: tailEnd, s: [0.8, 1.2, 0.8] }));

  for (const side of [1, -1]) {
    parts.push(part(ball(0.016 * g, 0), EYE, { p: [hx + 0.012 * g, hy + 0.016 * g, side * 0.052 * g] }));
    parts.push(prong([hx - 0.05 * g, hy + 0.03 * g, side * 0.045 * g], new THREE.Vector3(-0.45, 0.35, side * 0.8), 0.02 * g, 0.065 * g, 5, c.coat));
    // The two horns, with a knob on each that is the very top of the giraffe.
    const knob = 0.02 * g;
    const knobY = height - knob * ICOSAHEDRON_TOP;
    const hornFoot = hy + 0.035 * g;
    parts.push(part(cylinder(0.011 * g, 0.015 * g, knobY - hornFoot, 5), c.horn, { p: [hx - 0.03 * g, (hornFoot + knobY) / 2, side * 0.024 * g] }));
    parts.push(part(ball(knob, 0), c.knob, { p: [hx - 0.03 * g, knobY, side * 0.024 * g] }));

    for (const [round, up, grow] of BODY_PATCHES) {
      const { p, n } = onOval(body, onSide(round, side), up);
      parts.push(spot(p, n, 0.045 * g * grow, c.patch, round * 1.7));
    }
    // Patches up the neck: more of them on a longer one.
    const rise = neck[neck.length - 1].p[1] - neck[0].p[1];
    const count = THREE.MathUtils.clamp(Math.round(rise / 0.2), 1, 4);
    for (let i = 0; i < count; i++) {
      const { p, r } = neckAt(neck, (i + 0.7) / (count + 0.6));
      p.z += side * r * 0.95;
      parts.push(spot(p, new THREE.Vector3(0, 0, side), 0.032 * g, c.patch, Math.PI / 2 + i * 0.5));
    }
  }
  return parts;
}

/** One of Gigi's giraffes, side-on and facing right. "1" is the shortest. */
export function giraffePieceGeometry(kind: string): THREE.BufferGeometry {
  return cached(`giraffe-${stepOf(kind, 5)}`, () => merge(giraffeParts(giraffeShape(kind))));
}

/**
 * The flat lobes of an acacia's crown, measured from the top of the tree:
 * a darker underside, then three lobes of leaves, the first of them the top.
 * The crown leans to the right, leaving room on the left for a giraffe.
 */
const CROWN: readonly { x: number; down: number; z: number; radii: Vec3; under?: true }[] = [
  { x: 0.21, down: 0.125, z: 0, radii: [0.3, 0.05, 0.27], under: true },
  { x: 0.22, down: 0.085, z: 0, radii: [0.27, 0.085, 0.25] },
  { x: 0.03, down: 0.1, z: 0.03, radii: [0.17, 0.07, 0.17] },
  { x: 0.4, down: 0.11, z: -0.02, radii: [0.15, 0.065, 0.15] },
];
/** The left edge of the leaves, and how far into them a giraffe reaches to eat. */
const CROWN_LEFT = Math.min(...CROWN.map((lobe) => lobe.x - lobe.radii[0]));
const NIBBLE = 0.08;
/** Where an acacia's trunk stands. */
const TRUNK_X = 0.2;

/** An acacia, as tall as the giraffe that belongs by it. All are alike but for their height. */
export function acaciaGeometry(kind: string): THREE.BufferGeometry {
  return cached(`acacia-${stepOf(kind, 5)}`, () => {
    const height = toyHeight(kind);
    const trunkTop = height - 0.12;
    const parts: THREE.BufferGeometry[] = CROWN.map((lobe) =>
      part(ball(1, 1), lobe.under ? S.leavesUnder : S.leaves, { p: [lobe.x, height - lobe.down, lobe.z], s: lobe.radii }),
    );
    parts.push(
      paint(
        tube(
          [
            { p: [TRUNK_X, 0.03, 0], r: 0.05 },
            { p: [TRUNK_X - 0.02, trunkTop * 0.4, 0], r: 0.042 },
            { p: [TRUNK_X + 0.02, trunkTop * 0.75, 0], r: 0.036 },
            { p: [TRUNK_X + 0.07, trunkTop, 0], r: 0.03 },
          ],
          7,
          2,
        ),
        S.bark,
      ),
      // A branch up into the left of the crown.
      paint(
        tube(
          [
            { p: [TRUNK_X + 0.005, trunkTop * 0.68, 0], r: 0.026 },
            { p: [TRUNK_X - 0.08, trunkTop * 0.86, 0.01], r: 0.022 },
            { p: [TRUNK_X - 0.15, trunkTop + 0.005, 0.02], r: 0.018 },
          ],
          6,
          2,
        ),
        S.bark,
      ),
      part(dome(0.2, 12, 3), S.mound, { p: [TRUNK_X, 0, 0], s: [1, 0.32, 0.9] }),
    );
    for (const [dx, dz, lean] of [
      [-0.13, 0.06, 0.5],
      [0.12, 0.1, -0.45],
      [0.05, -0.12, 0.3],
    ] as const) {
      parts.push(prong([TRUNK_X + dx, 0.02, dz], new THREE.Vector3(-lean, 1, 0), 0.022, 0.11, 4, S.grass));
    }
    return merge(parts);
  });
}

/** Where a giraffe stands once it is by its tree: to the left of the trunk, its muzzle in the edge of the leaves. */
export function giraffeRestX(kind: string): number {
  return CROWN_LEFT + NIBBLE - giraffeShape(kind).front;
}

// ---------------------------------------------------------------------------
// Hugo's melon trays
// ---------------------------------------------------------------------------

const MELON = { radius: 0.15, sides: 10, rings: 6, squash: 0.94 };
const TRAY = { width: 2.04, height: 0.16, depth: 0.58, hole: 0.14 };
/** From the middle of one hole to the next: the melons on a plate are as far apart. */
const PITCH = trayPlaceX(1) - trayPlaceX(0);
/** How high the middle of a melon is when it sits in a hole of a tray. */
const MELON_IN_TRAY = TRAY.height + 0.09;
const PLATE = { depth: 0.52, base: 0.04, top: 0.05, margin: 0.02 };
/** How high the middle of a melon is on a plate. */
const MELON_ON_PLATE = PLATE.top + MELON.radius * MELON.squash - 0.01;
/** How far up a plate settles: down inside its tray, so that its melons sit in the holes just like the tray's own. */
export const PLATE_REST_Y = MELON_IN_TRAY - MELON_ON_PLATE;

/** A round, striped watermelon with its middle at (x, y). */
function melonParts(x: number, y: number): THREE.BufferGeometry[] {
  const { radius, sides, rings, squash } = MELON;
  const outline = Array.from({ length: rings + 1 }, (_, i): [number, number] => {
    const angle = (i / rings) * Math.PI;
    return [Math.sin(angle) * radius, -Math.cos(angle) * radius * squash];
  });
  const stripes = paintFaces(turned(outline, sides), (middle) => {
    const turn = Math.atan2(middle.z, middle.x) + Math.PI;
    return Math.floor((turn / (Math.PI * 2)) * sides) % 2 === 0 ? S.rindStripe : S.rind;
  });
  return [
    at(stripes, { p: [x, y, 0] }),
    part(cylinder(0.012, 0.018, 0.04, 5), S.melonStem, { p: [x, y + radius * squash + 0.012, 0], r: [0, 0, 0.3] }),
  ];
}

/** One of Hugo's wooden trays, with five holes; the first `had` of them, from the left, hold a melon. */
export function melonTrayGeometry(had: number): THREE.BufferGeometry {
  const filled = THREE.MathUtils.clamp(Math.floor(had) || 0, 0, TRAY_HOLES);
  return cached(`melon-tray-${filled}`, () => {
    const parts: THREE.BufferGeometry[] = [part(softBox(TRAY.width, TRAY.height, TRAY.depth, 0.05, 2), S.tray, { p: [0, TRAY.height / 2, 0] })];
    for (let hole = 0; hole < TRAY_HOLES; hole++) {
      const x = trayPlaceX(hole);
      parts.push(part(disc(TRAY.hole, 16), S.hole, { p: [x, TRAY.height + 0.003, 0] }));
      parts.push(part(torus(TRAY.hole + 0.008, 0.012, 14, 3), S.trayEdge, { p: [x, TRAY.height + 0.003, 0], r: [Math.PI / 2, 0, 0] }));
      if (hole < filled) parts.push(...melonParts(x, MELON_IN_TRAY));
    }
    return merge(parts);
  });
}

/** A blue plate with a row of melons on it, just as far apart as the holes of a tray, so they drop right in. */
export function melonPlateGeometry(kind: string): THREE.BufferGeometry {
  const melons = stepOf(kind, TRAY_HOLES);
  return cached(`melon-plate-${melons}`, () => {
    const length = melons * PITCH + PLATE.margin * 2;
    const parts: THREE.BufferGeometry[] = [
      part(softBox(length, PLATE.base, PLATE.depth, 0.02, 2), S.plate, { p: [0, PLATE.base / 2, 0] }),
      part(softBox(length - 0.07, PLATE.top - PLATE.base + 0.004, PLATE.depth - 0.07, 0.006, 1), S.plateInside, {
        p: [0, (PLATE.top + PLATE.base - 0.004) / 2, 0],
      }),
    ];
    for (let i = 0; i < melons; i++) parts.push(...melonParts((i - (melons - 1) / 2) * PITCH, MELON_ON_PLATE));
    return merge(parts);
  });
}

// ---------------------------------------------------------------------------
// Zara's animals and their tracks
// ---------------------------------------------------------------------------

/** A zebra's hoof: round, with a little notch at the heel. */
function roundHoof(): Point[] {
  const r = 0.09;
  const open = 0.45;
  return [...ellipse(0, 0, r, r, 18, -Math.PI + open, Math.PI - open), [-r * 0.35, 0]];
}

/** A giraffe's hoof, split in two: each half flat along the split, round on the outside and narrowing to the toe. */
function splitHoof(): Point[][] {
  const steps = 10;
  const left = Array.from({ length: steps + 1 }, (_, i): Point => {
    const angle = (i / steps) * Math.PI;
    return [0.01 + Math.cos(angle) * 0.1, 0.02 + Math.sin(angle) * 0.062 * (1 - 0.35 * Math.cos(angle))];
  });
  const right = left.map(([x, y]): Point => [x, -y]).reverse();
  return [left, right];
}

/** A hippo's foot: a round pad and four toes in an arc in front of it. */
function fourToes(): Point[][] {
  const pad = ellipse(-0.02, 0, 0.085, 0.095, 16);
  const toes = [-1.05, -0.35, 0.35, 1.05].map((angle) => ellipse(-0.02 + Math.cos(angle) * 0.145, Math.sin(angle) * 0.145, 0.034, 0.032, 10));
  return [pad, ...toes];
}

/** A duck's foot: three toes spreading forward, webbed between them. */
function webbedFoot(): Point[] {
  const palm: Point = [-0.03, 0];
  const toward = (angle: number, reach: number): Point => [palm[0] + Math.cos(angle) * reach, palm[1] + Math.sin(angle) * reach];
  return [[-0.075, 0], [-0.045, -0.032], toward(-0.58, 0.19), toward(-0.28, 0.12), toward(0, 0.2), toward(0.28, 0.12), toward(0.58, 0.19), [-0.045, 0.032]];
}

const FOOTPRINTS: Record<TrackKind, () => Point[][]> = {
  elephant: () => [ellipse(0, 0, 0.15, 0.14, 20)],
  duck: () => [webbedFoot()],
  zebra: () => [roundHoof()],
  hippo: fourToes,
  giraffe: splitHoof,
};

/** The outlines of one footprint of an animal, pointing the way it walks: one for each piece pressed into the sand. */
export function footprint(kind: string): Point[][] {
  return FOOTPRINTS[kind as TrackKind]?.() ?? [];
}

/** How many prints a trail has, how far apart they are along the walk, and how far apart the left and right feet are. */
const TRAILS: Record<TrackKind, { count: number; stride: number; apart: number }> = {
  elephant: { count: 4, stride: 0.3, apart: 0.36 },
  duck: { count: 6, stride: 0.17, apart: 0.2 },
  zebra: { count: 5, stride: 0.23, apart: 0.24 },
  hippo: { count: 4, stride: 0.3, apart: 0.36 },
  giraffe: { count: 5, stride: 0.23, apart: 0.26 },
};

const BOARD = { width: 1.5, height: 0.1, depth: 1.12 };
/** Where a trail begins: the heel of its first print. */
const TRAIL_START = -0.66;
/** Where an animal stands once it is on its tracks: at the end of the trail, shrunk to fit the board. */
export const TRACK_REST = { x: 0.28, y: BOARD.height, z: -0.1, scale: 0.7 };

/** A board of soft sand with a trail of an animal's footprints walking across it, from left to right. */
export function trackBoardGeometry(kind: string): THREE.BufferGeometry {
  return cached(`tracks-${kind}`, () => {
    const parts: THREE.BufferGeometry[] = [part(softBox(BOARD.width, BOARD.height, BOARD.depth, 0.05, 2), S.sand, { p: [0, BOARD.height / 2, 0] })];
    const pieces = footprint(kind);
    const trail = TRAILS[kind as TrackKind];
    if (trail && pieces.length > 0) {
      const heel = Math.min(...pieces.flat().map(([x]) => x));
      for (let i = 0; i < trail.count; i++) {
        const x = TRAIL_START - heel + i * trail.stride;
        // Left foot, right foot, left foot…
        const z = ((i % 2 === 0 ? 1 : -1) * trail.apart) / 2;
        for (const outline of pieces) parts.push(part(inlay(outline, BOARD.height + 0.003), S.print, { p: [x, 0, z] }));
      }
    }
    return merge(parts);
  });
}

/** Ellie's kind: grey-blue, with big round feet, flapping ears and a trunk curled up at the tip. */
function elephantParts(): THREE.BufferGeometry[] {
  const c = FRIENDS.elephant;
  const head: Oval = { centre: [0.33, 0.58, 0], radii: [0.2, 0.19, 0.19] };
  const parts: THREE.BufferGeometry[] = [
    paintGradient(egg({ centre: [0, 0.44, 0], radii: [0.33, 0.26, 0.25] }), c.shade, c.skin),
    paint(egg(head), c.skin),
    paint(
      tube(
        [
          { p: [0.47, 0.55, 0], r: 0.075 },
          { p: [0.56, 0.42, 0], r: 0.06 },
          { p: [0.58, 0.28, 0], r: 0.05 },
          { p: [0.62, 0.2, 0], r: 0.045 },
          { p: [0.68, 0.23, 0], r: 0.04 },
        ],
        10,
        2,
      ),
      c.skin,
    ),
    paint(rod([-0.31, 0.5, 0], [-0.37, 0.35, 0], 0.018, 5), c.skin),
    part(ball(0.035, 0), c.tuft, { p: [-0.375, 0.33, 0], s: [0.8, 1.3, 0.8] }),
  ];
  for (const x of [-0.17, 0.17]) {
    for (const z of [-0.12, 0.12]) {
      parts.push(part(cylinder(0.085, 0.095, 0.34, 10), c.skin, { p: [x, 0.17, z] }));
      // Three pale toenails at the front of each big round foot.
      for (const dz of [-0.045, 0, 0.045]) parts.push(part(ball(0.026, 0), c.toe, { p: [x + 0.082, 0.035, z + dz], s: [0.7, 1, 1] }));
    }
  }
  for (const side of [1, -1]) {
    parts.push(part(ball(1, 1), c.skin, { p: [0.27, 0.6, side * 0.18], r: [0, side * 0.9, 0], s: [0.15, 0.17, 0.045] }));
    parts.push(part(ball(1, 1), c.earInside, { p: [0.29, 0.6, side * 0.198], r: [0, side * 0.9, 0], s: [0.11, 0.12, 0.02] }));
    const eye = onOval(head, onSide(0.85, side), 0.32);
    parts.push(part(ball(0.026, 0), EYE, { p: [eye.p.x, eye.p.y, eye.p.z] }));
    const cheek = onOval(head, onSide(0.9, side), -0.12);
    parts.push(spot(cheek.p, cheek.n, 0.034, c.cheek));
  }
  return parts;
}

/** Hugo's kind: plump and lavender, with a wide muzzle, eyes high on its head and four toes on every foot. */
function hippoParts(): THREE.BufferGeometry[] {
  const c = FRIENDS.hippo;
  const head: Oval = { centre: [0.33, 0.44, 0], radii: [0.17, 0.15, 0.17] };
  const parts: THREE.BufferGeometry[] = [
    paintGradient(egg({ centre: [0, 0.34, 0], radii: [0.36, 0.24, 0.27] }), c.shade, c.skin),
    paint(egg({ centre: [0, 0.27, 0], radii: [0.3, 0.15, 0.24] }, 1), c.belly),
    paint(egg(head), c.skin),
    paint(egg({ centre: [0.46, 0.39, 0], radii: [0.14, 0.12, 0.19] }), c.muzzle),
    prong([-0.33, 0.38, 0], new THREE.Vector3(-1, -0.4, 0), 0.04, 0.1, 6, c.skin),
  ];
  for (const x of [-0.2, 0.2]) {
    for (const z of [-0.14, 0.14]) {
      parts.push(part(cylinder(0.08, 0.085, 0.2, 10), c.skin, { p: [x, 0.1, z] }));
      for (const dz of [-0.045, -0.015, 0.015, 0.045]) parts.push(part(ball(0.022, 0), c.toe, { p: [x + 0.075, 0.03, z + dz] }));
    }
  }
  for (const side of [1, -1]) {
    parts.push(part(ball(0.022, 0), c.nostril, { p: [0.55, 0.47, side * 0.07], s: [1, 0.6, 1] }));
    const eye = onOval(head, onSide(0.3, side), 0.85);
    parts.push(part(ball(0.026, 0), EYE, { p: [eye.p.x, eye.p.y, eye.p.z] }));
    parts.push(part(ball(1, 0), c.skin, { p: [0.25, 0.575, side * 0.085], s: [0.03, 0.04, 0.03] }));
    parts.push(part(ball(1, 0), c.earInside, { p: [0.262, 0.578, side * 0.085], s: [0.012, 0.028, 0.02] }));
    const cheek = onOval({ centre: [0.46, 0.39, 0], radii: [0.14, 0.12, 0.19] }, onSide(0.55, side), 0.25);
    parts.push(spot(cheek.p, cheek.n, 0.03, c.cheek));
  }
  return parts;
}

/** Zara's kind: white with navy stripes, a dark muzzle and mane, one round hoof on each foot and a pink bow. */
function zebraParts(): THREE.BufferGeometry[] {
  const c = FRIENDS.zebra;
  const trunk: Oval = { centre: [0, 0.46, 0], radii: [0.3, 0.16, 0.15] };
  const rings = 16;
  const outline = Array.from({ length: rings + 1 }, (_, i): [number, number] => [Math.max(1e-4, Math.sin((Math.PI * i) / rings)), -Math.cos((Math.PI * i) / rings)]);
  const barrel = at(turned(outline, 10), { p: trunk.centre, r: [0, 0, -Math.PI / 2], s: [trunk.radii[1], trunk.radii[0], trunk.radii[2]] });
  // Stripes round the middle of the body; the chest and the rump are plain.
  const coat = paintFaces(barrel, (middle) => {
    const band = Math.floor((middle.x + 0.3) / 0.06);
    return band >= 1 && band <= 8 && band % 2 === 1 ? c.stripe : c.coat;
  });
  const neck: TubeJoint[] = [
    { p: [0.2, 0.52, 0], r: 0.085 },
    { p: [0.29, 0.67, 0], r: 0.07 },
    { p: [0.35, 0.8, 0], r: 0.062 },
  ];
  const neckCoat = paintFaces(tube(neck, 10, 3), (middle) => (Math.floor((middle.y - 0.47) / 0.06) % 2 === 1 ? c.stripe : c.coat));
  const head: Oval = { centre: [0.43, 0.82, 0], radii: [0.1, 0.085, 0.085] };
  const muzzle: Oval = { centre: [0.52, 0.77, 0], radii: [0.075, 0.06, 0.068] };
  const parts: THREE.BufferGeometry[] = [
    coat,
    neckCoat,
    paint(egg(head), c.coat),
    paint(egg(muzzle, 1), c.muzzle),
    paint(tube(maneAlong(neck, 0.028, [0.06, 0, 0.1]), 5, 3), c.stripe),
    paint(rod([-0.28, 0.5, 0], [-0.34, 0.34, 0], 0.014, 4), c.coat),
    part(ball(0.03, 0), c.stripe, { p: [-0.345, 0.32, 0], s: [0.8, 1.4, 0.8] }),
  ];
  for (const x of [-0.18, 0.18]) {
    for (const z of [-0.08, 0.08]) {
      parts.push(part(cylinder(0.042, 0.037, 0.33, 8), c.coat, { p: [x, 0.215, z] }));
      for (const y of [0.15, 0.27]) parts.push(part(cylinder(0.0425, 0.0415, 0.04, 8), c.stripe, { p: [x, y, z] }));
      parts.push(part(cylinder(0.037, 0.041, 0.05, 8), c.hoof, { p: [x, 0.025, z] }));
    }
  }
  for (const side of [1, -1]) {
    const eye = onOval(head, onSide(0.8, side), 0.35);
    parts.push(part(ball(0.022, 0), EYE, { p: [eye.p.x, eye.p.y, eye.p.z] }));
    parts.push(part(ball(0.014, 0), c.nostril, { p: [0.58, 0.79, side * 0.035] }));
    parts.push(prong([0.39, 0.89, side * 0.045], new THREE.Vector3(-0.2, 1, side * 0.45), 0.03, 0.1, 6, c.coat));
    const cheek = onOval(head, onSide(1.15, side), -0.25);
    parts.push(spot(cheek.p, cheek.n, 0.022, c.cheek));
    parts.push(part(ball(1, 1), c.bow, { p: [0.33, 0.93, side * 0.045], r: [side * 0.5, 0, 0], s: [0.035, 0.022, 0.04] }));
  }
  parts.push(part(ball(0.016, 0), c.bowDark, { p: [0.33, 0.935, 0] }));
  return parts;
}

/** A white duck with an orange beak, and orange feet just like its prints. */
function duckParts(): THREE.BufferGeometry[] {
  const c = FRIENDS.duck;
  const head: Oval = { centre: [0.14, 0.41, 0], radii: [0.1, 0.1, 0.1] };
  const foot = webbedFoot().map(([x, y]): Point => [x * 0.7, y * 0.7]);
  const parts: THREE.BufferGeometry[] = [
    paintGradient(egg({ centre: [0, 0.22, 0], radii: [0.21, 0.15, 0.16] }), c.wing, c.body),
    paint(egg(head), c.body),
    prong([-0.17, 0.25, 0], new THREE.Vector3(-0.8, 0.6, 0), 0.07, 0.13, 8, c.body),
    part(ball(1, 1), c.beak, { p: [0.25, 0.39, 0], s: [0.075, 0.03, 0.055] }),
    part(ball(1, 1), c.beak, { p: [0.24, 0.372, 0], s: [0.06, 0.018, 0.045] }),
  ];
  for (const side of [1, -1]) {
    parts.push(part(ball(1, 1), c.wing, { p: [-0.02, 0.25, side * 0.14], r: [0, 0, 0.3], s: [0.13, 0.08, 0.04] }));
    const eye = onOval(head, onSide(0.95, side), 0.25);
    parts.push(part(ball(0.018, 0), EYE, { p: [eye.p.x, eye.p.y, eye.p.z] }));
    parts.push(paint(rod([0.02, 0.1, side * 0.06], [0.04, 0.015, side * 0.06], 0.014, 5), c.feet));
    parts.push(part(slab(foot, 0.02), c.feet, { p: [0.05, 0, side * 0.06] }));
  }
  parts.push(part(ball(1, 1), c.bow, { p: [0.08, 0.32, 0.075], r: [0.4, 0, 0], s: [0.035, 0.025, 0.02] }));
  return parts;
}

const TRACK_ANIMAL_PARTS: Record<TrackKind, () => THREE.BufferGeometry[]> = {
  elephant: elephantParts,
  duck: duckParts,
  zebra: zebraParts,
  hippo: hippoParts,
  // Zara's giraffe is one of Gigi's, of the middle height.
  giraffe: () => [giraffePieceGeometry("3").clone()],
};

/** One of Zara's toy animals, side-on and facing right, the way its tracks walk. */
export function trackAnimalGeometry(kind: string): THREE.BufferGeometry {
  return cached(`track-animal-${kind}`, () => {
    const build = TRACK_ANIMAL_PARTS[kind as TrackKind] ?? elephantParts;
    return centredAlong(merge(build()));
  });
}

/** The colour of the sparkles when an animal finds its tracks: one of its own. */
export function trackColor(kind: string): string {
  switch (kind as TrackKind) {
    case "elephant":
      return FRIENDS.elephant.skin;
    case "duck":
      return FRIENDS.duck.beak;
    case "zebra":
      return FRIENDS.zebra.stripe;
    case "hippo":
      return FRIENDS.hippo.skin;
    case "giraffe":
      return FRIENDS.giraffe.coat;
    default:
      return "#ffd84a";
  }
}

// ---------------------------------------------------------------------------
// Mika's blocks and things
// ---------------------------------------------------------------------------

/** How wide every block is. */
const BLOCK = 0.54;
const RUG = { radius: 0.74, inner: 0.62, edge: 0.04, top: 0.042 };
/** Where on its rug a thing stands, and where its block goes. */
const THING_X = -0.34;
export const SOLID_SPOT = { x: 0.36, y: RUG.top };

function isSolid(kind: string): kind is SolidKind {
  return kind in GAME_SOLIDS;
}

/** The bare shape of a block, standing on y = 0. Not painted yet. */
function solidShape(kind: SolidKind): THREE.BufferGeometry {
  switch (kind) {
    case "sphere":
      return at(ball(BLOCK / 2, 3), { p: [0, BLOCK / 2, 0] });
    case "cube":
      return at(softBox(BLOCK, BLOCK, BLOCK, 0.04, 2), { p: [0, BLOCK / 2, 0] });
    case "cone":
      return at(cone(BLOCK / 2, BLOCK * 1.05, 20), { p: [0, BLOCK * 0.525, 0] });
    case "cylinder":
      return at(cylinder(BLOCK / 2, BLOCK / 2, BLOCK, 20), { p: [0, BLOCK / 2, 0] });
    case "pyramid":
      // Four sides, turned so its square foot lines up with the mat.
      return at(cone(BLOCK / Math.SQRT2, BLOCK * 0.9, 4), { p: [0, BLOCK * 0.45, 0], r: [0, Math.PI / 4, 0] });
  }
}

/** One of Mika's wooden blocks. Every block is the same pale wood: only its shape tells it apart. */
export function solidBlockGeometry(kind: string): THREE.BufferGeometry {
  return cached(`block-${kind}`, () => merge([paint(solidShape(isSolid(kind) ? kind : "cube"), S.block)]));
}

/** A beach ball in six bright segments, tipped over a little. */
function beachBall(): THREE.BufferGeometry[] {
  const c = GAME_SOLIDS.sphere;
  const radius = 0.28;
  const segments = [c.main, c.second, c.third, c.second, c.fourth, c.second];
  const shell = paintFaces(ball(radius, 3), (middle) => {
    if (Math.abs(middle.y) > radius * 0.93) return c.second;
    const turn = Math.atan2(middle.z, middle.x) + Math.PI;
    return segments[Math.floor((turn / (Math.PI * 2)) * segments.length) % segments.length];
  });
  return [at(shell, { p: [THING_X, RUG.top + radius, 0], r: [0.3, 0, 0.45] })];
}

/** A present wrapped in lilac, with a golden ribbon round it both ways and a bow on top. */
function present(): THREE.BufferGeometry[] {
  const c = GAME_SOLIDS.cube;
  const size = 0.5;
  const y = RUG.top + size / 2;
  const top = RUG.top + size;
  return [
    part(softBox(size, size, size, 0.03, 2), c.main, { p: [THING_X, y, 0] }),
    part(box3(0.09, size + 0.012, size + 0.012), c.ribbon, { p: [THING_X, y, 0] }),
    part(box3(size + 0.012, size + 0.012, 0.09), c.ribbon, { p: [THING_X, y, 0] }),
    part(torus(0.07, 0.022, 12, 5), c.ribbon, { p: [THING_X - 0.06, top + 0.05, 0], r: [0, 0, 0.5], s: [1, 0.75, 0.7] }),
    part(torus(0.07, 0.022, 12, 5), c.ribbon, { p: [THING_X + 0.06, top + 0.05, 0], r: [0, 0, -0.5], s: [1, 0.75, 0.7] }),
    part(ball(0.04, 1), c.ribbon, { p: [THING_X, top + 0.03, 0] }),
  ];
}

/** A party hat in blue and yellow stripes, with a frill round its brim and a pompom on its point. */
function partyHat(): THREE.BufferGeometry[] {
  const c = GAME_SOLIDS.cone;
  const radius = 0.27;
  const height = 0.62;
  const hat = paintFaces(at(cone(radius, height, 16), { p: [THING_X, RUG.top + height / 2, 0] }), (middle) => {
    const turn = Math.atan2(middle.z, middle.x - THING_X) + Math.PI;
    return Math.floor((turn / (Math.PI * 2)) * 8) % 2 === 0 ? c.main : c.stripe;
  });
  return [
    hat,
    part(torus(radius, 0.03, 16, 4), c.frill, { p: [THING_X, RUG.top + 0.03, 0], r: [Math.PI / 2, 0, 0] }),
    part(ball(0.065, 1), c.pompom, { p: [THING_X, RUG.top + height + 0.03, 0] }),
  ];
}

/** A drum with a cream top, golden rims, and white cords zigzagging round its side. */
function drum(): THREE.BufferGeometry[] {
  const c = GAME_SOLIDS.cylinder;
  const radius = 0.26;
  const height = 0.4;
  const low = RUG.top + 0.03;
  const high = RUG.top + height - 0.03;
  const parts: THREE.BufferGeometry[] = [
    part(cylinder(radius, radius, height, 18, true), c.main, { p: [THING_X, RUG.top + height / 2, 0] }),
    part(disc(radius - 0.004, 18), c.skin, { p: [THING_X, RUG.top + height - 0.004, 0] }),
    part(torus(radius, 0.026, 18, 4), c.rim, { p: [THING_X, RUG.top + height - 0.01, 0], r: [Math.PI / 2, 0, 0] }),
    part(torus(radius, 0.026, 18, 4), c.rim, { p: [THING_X, RUG.top + 0.02, 0], r: [Math.PI / 2, 0, 0] }),
  ];
  const cords = 12;
  const out = radius + 0.012;
  for (let i = 0; i < cords; i++) {
    const a = (i / cords) * Math.PI * 2;
    const b = ((i + 1) / cords) * Math.PI * 2;
    const from: Vec3 = [THING_X + Math.cos(a) * out, i % 2 === 0 ? low : high, Math.sin(a) * out];
    const to: Vec3 = [THING_X + Math.cos(b) * out, i % 2 === 0 ? high : low, Math.sin(b) * out];
    parts.push(paint(rod(from, to, 0.009, 4), c.cord));
  }
  return parts;
}

/** A square tent with its door open, and a little flag on its point. */
function tent(): THREE.BufferGeometry[] {
  const c = GAME_SOLIDS.pyramid;
  const half = 0.27;
  const height = 0.56;
  const top = RUG.top + height;
  // The door lies on the side that faces the child, a hair out from it.
  const slope = half / height;
  const doorTop = 0.3;
  const zAt = (y: number) => half - y * slope + 0.004;
  return [
    part(cone(half * Math.SQRT2, height, 4), c.main, { p: [THING_X, RUG.top + height / 2, 0], r: [0, Math.PI / 4, 0] }),
    paint(
      twoSided([
        [
          [THING_X - 0.11, RUG.top + 0.002, zAt(0.002)],
          [THING_X + 0.11, RUG.top + 0.002, zAt(0.002)],
          [THING_X, RUG.top + doorTop, zAt(doorTop)],
        ],
      ]),
      c.door,
    ),
    paint(rod([THING_X, top - 0.02, 0], [THING_X, top + 0.16, 0], 0.01, 4), c.pole),
    paint(
      twoSided(
        [
          [
            [THING_X, top + 0.16, 0],
            [THING_X, top + 0.08, 0],
            [THING_X + 0.11, top + 0.12, 0],
          ],
        ],
        "each",
      ),
      c.flag,
    ),
  ];
}

/** A box with sharp edges, for ribbons. */
function box3(width: number, height: number, depth: number): THREE.BufferGeometry {
  return softBox(width, height, depth, 0.004, 1);
}

const THINGS: Record<SolidKind, () => THREE.BufferGeometry[]> = {
  sphere: beachBall,
  cube: present,
  cone: partyHat,
  cylinder: drum,
  pyramid: tent,
};

/**
 * A round rug with one of Mika's things standing on its left, and a ring of
 * white dots on its right that keeps a place for the block of the same shape.
 */
export function solidThingGeometry(kind: string): THREE.BufferGeometry {
  return cached(`solid-thing-${kind}`, () => {
    const parts: THREE.BufferGeometry[] = [
      part(cylinder(RUG.radius, RUG.radius, RUG.edge, 28), S.rugEdge, { p: [0, RUG.edge / 2, 0] }),
      part(disc(RUG.inner, 28), S.rug, { p: [0, RUG.top, 0] }),
    ];
    const dots = 14;
    for (let i = 0; i < dots; i++) {
      const angle = (i / dots) * Math.PI * 2;
      parts.push(part(ball(0.03, 0), S.spot, { p: [SOLID_SPOT.x + Math.cos(angle) * 0.31, RUG.top + 0.004, Math.sin(angle) * 0.31], s: [1, 0.4, 1] }));
    }
    if (isSolid(kind)) parts.push(...THINGS[kind]());
    return merge(parts);
  });
}

/** The colour of the sparkles when a block finds its thing: the thing's own. */
export function solidColor(kind: string): string {
  return isSolid(kind) ? GAME_SOLIDS[kind].main : "#ffd84a";
}
