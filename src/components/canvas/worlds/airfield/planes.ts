/**
 * The planes of Skylark Airfield: Buttercup, which is Milo's, and the seven
 * that his friends race in, with the friends sat in them, and the five little
 * cups on Suki's for her gliders to ride along in.
 *
 * All of them are short and fat with round wings, set low, so that whoever
 * flies behind one looks down on its pilot. A plane looks towards +z and
 * stands on its wheels, level, at nothing. Buttercup has floats as well, to
 * come down on the sea; the others have a wheel in front and two behind. The
 * propeller is a piece of its own, as it turns, and so are Buttercup's wheels.
 */
import * as THREE from "three";
import { mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import { PLAYER } from "@/game/config/player";
import { clamp } from "@/game/core/math";
import { PLANE } from "@/game/logic/plane";
import type { AirfieldFriendId } from "@/game/world/airfield/layout";
import type { Species } from "@/game/world/types";
import { getWorld } from "@/game/world/worlds";
import { getFriendModel, getLittleOneGeometry } from "../../characters/friendParts";
import { seated, seatFor, type Cockpit, type DriverSeat } from "../../characters/seating";
import { at, ball, box, clipBelow, cylinder, disc, dome, extrude, merge, mirrored, paintFaces, part, rod, sheet, skin, topAt, torus, tube, type Vec3 } from "../../lib/geometry";
import { simplified, welded } from "../../lib/simplify";
import { emblem, type Pilot } from "./emblems";
import type { Geo } from "./kit";
import { PLANES, PLANE_TRIM } from "./palette";

export type { Pilot } from "./emblems";

/** The hole in a plane's back that the pilot sits in: its middle, how far it reaches to the sides and to front and back, the lowest its rim comes, its floor, and how much smaller it is down there. */
export const COCKPIT = { z: -0.13, halfX: 0.43, halfZ: 0.57, rim: 0.97, floor: 0.52, narrows: [0.8, 0.86] } as const;
/** The top of the seat's cushion, just as high as the rules have Milo sit, and how far back his middle is. */
export const PLANE_SEAT = { y: PLANE.seat - PLAYER.centerHeight, z: -0.16 } as const;
/** The grip on the +x side. */
export const PLANE_HANDS: Vec3 = [0.23, 0.98, 0.17];
/** Where the propeller turns, and how far its blades reach. */
export const PROPELLER = { at: [0, 0.84, 1.43] as Vec3, radius: 0.6 } as const;

/** Buttercup's floats: how far to either side they are, how high their middle is, and how fat they are. */
const FLOAT = { x: 0.62, y: 0.21, fat: 0.17 } as const;
/** A wheel, and where Buttercup's four are, on the outer side of her floats. */
export const WHEEL = { radius: 0.145, half: 0.05 } as const;
export const PLANE_WHEELS: readonly Vec3[] = [0.55, -0.45].flatMap((z) => [-1, 1].map((side): Vec3 => [side * (FLOAT.x + FLOAT.fat + 0.045), WHEEL.radius, z]));

// ---------------------------------------------------------------------------
// The body
// ---------------------------------------------------------------------------

/** The body from its nose to its tail: how far along, how far out to the sides, how high its waist is, and how far it reaches down and up from there. */
const BODY: readonly (readonly [z: number, wide: number, waist: number, down: number, up: number])[] = [
  [1.34, 0.3, 0.84, 0.3, 0.3],
  [1.26, 0.41, 0.84, 0.41, 0.39],
  [1.02, 0.48, 0.85, 0.48, 0.37],
  [0.7, 0.52, 0.88, 0.52, 0.28],
  [0.44, 0.54, 0.9, 0.55, 0.2],
  [0, 0.55, 0.91, 0.56, 0.13],
  [-0.4, 0.53, 0.92, 0.54, 0.14],
  [-0.7, 0.46, 0.94, 0.47, 0.22],
  [-1.02, 0.35, 0.97, 0.36, 0.24],
  [-1.36, 0.22, 1.02, 0.23, 0.18],
  [-1.68, 0.11, 1.06, 0.12, 0.1],
  [-1.86, 0.05, 1.08, 0.05, 0.05],
];

/** The body cut across at a place along it. */
function cutAt(z: number): { wide: number; waist: number; down: number; up: number } {
  const last = BODY.length - 1;
  let i = 0;
  while (i < last - 1 && z < BODY[i + 1][0]) i++;
  const [a, b] = [BODY[i], BODY[i + 1]];
  const [before, after] = [BODY[Math.max(0, i - 1)], BODY[Math.min(last, i + 2)]];
  const long = b[0] - a[0];
  const t = clamp((z - a[0]) / long, 0, 1);
  const value = (k: 1 | 2 | 3 | 4) => {
    // A smooth line through all of them, that leaves each the way its neighbours lie.
    const slopeA = ((b[k] - before[k]) / (b[0] - before[0])) * long;
    const slopeB = ((after[k] - a[k]) / (after[0] - a[0])) * long;
    const [t2, t3] = [t * t, t * t * t];
    return (2 * t3 - 3 * t2 + 1) * a[k] + (t3 - 2 * t2 + t) * slopeA + (3 * t2 - 2 * t3) * b[k] + (t3 - t2) * slopeB;
  };
  return { wide: value(1), waist: value(2), down: value(3), up: value(4) };
}

/** Steps round the hole, and the places along it that they come to. */
const ROUND = 12;
const HOLE = Array.from({ length: ROUND / 2 + 1 }, (_, i) => COCKPIT.z + COCKPIT.halfZ * Math.cos((i / (ROUND / 2)) * Math.PI));
/** How far out from the middle the deck begins: at once, but for the hole. */
const holeAt = (z: number) => COCKPIT.halfX * Math.sqrt(Math.max(0, 1 - ((z - COCKPIT.z) / COCKPIT.halfZ) ** 2));
/** How high the deck is, so far out from the middle. */
function deckAt(x: number, z: number): number {
  const { wide, waist, up } = cutAt(z);
  return waist + up * Math.sqrt(Math.max(0, 1 - (x / wide) ** 2));
}

/** One smooth skin out of faces that only touch: corners in the same place become one, and are lit as one. */
function smooth(geometry: Geo): Geo {
  const bare = new THREE.BufferGeometry();
  bare.setAttribute("position", geometry.attributes.position);
  bare.setIndex(geometry.index);
  const joined = mergeVertices(bare, 1e-4);
  const index = joined.index!;
  const kept: number[] = [];
  for (let i = 0; i < index.count; i += 3) {
    const [a, b, c] = [index.getX(i), index.getX(i + 1), index.getX(i + 2)];
    if (a !== b && b !== c && c !== a) kept.push(a, b, c);
  }
  joined.setIndex(kept);
  joined.computeVertexNormals();
  return joined;
}

/** Corners from the edge of the hole out to the waist, and round below from there to the other side. */
const OVER = 3;
const UNDER = 8;
/** Where the colour of the nose begins, how low on its sides the belly begins to be pale, and half the width of the pale line along the waist. */
const NOSE = 1.02;
const PALE = 0.5;
const LINE = 0.045;

function buildBody(pilot: Pilot): Geo[] {
  const { color, tip } = PLANES[pilot];
  const places = [1.34, 1.26, NOSE, 0.72, ...HOLE, -1.02, -1.36, -1.68, -1.86];
  const rows = places.map((z): Vec3[] => {
    const { wide, waist, down, up } = cutAt(z);
    const half = Math.min(LINE, down * 0.35, up * 0.35);
    const hole = Math.acos(clamp(holeAt(z) / wide, 0, 1));
    const [above, below] = [Math.asin(half / up), Math.asin(half / down)];
    // From the edge of the hole out to the line along the waist, and from under it round to the other side.
    const over = Array.from({ length: OVER + 1 }, (_, i): Vec3 => {
      const turn = hole + (above - hole) * (i / OVER);
      return [wide * Math.cos(turn), waist + up * Math.sin(turn), z];
    });
    const under = Array.from({ length: UNDER + 1 }, (_, i): Vec3 => {
      const turn = below + (Math.PI - 2 * below) * (i / UNDER);
      return [wide * Math.cos(turn), waist - down * Math.sin(turn), z];
    });
    return [...over, ...under, ...over.map(([x, y]): Vec3 => [-x, y, z]).reverse()];
  });
  return [
    paintFaces(smooth(skin(rows, true)), (middle) => {
      if (middle.z > NOSE) return tip;
      const { waist, down, up } = cutAt(middle.z);
      if (Math.abs(middle.y - waist) < Math.min(LINE, down * 0.35, up * 0.35) * 0.6 && middle.z > -1.5) return PLANE_TRIM.band;
      return middle.y < waist - down * PALE ? PLANE_TRIM.belly : color;
    }),
    // The nose: a dark mouth for the air, right across the front end of the skin, and the round cap the propeller sits on.
    part(smooth(skin([rows[0], rows[0].map((): Vec3 => [0, BODY[0][2], BODY[0][0]])])), PLANE_TRIM.inside),
    part(dome(0.15, 10, 3).rotateX(Math.PI / 2), tip, { p: [0, 0.84, 1.34], s: [1, 1, 1.35] }),
    // A little round lamp at the very end of the tail.
    part(ball(0.06, 0), PLANE_TRIM.band, { p: [0, 1.08, -1.88] }),
  ];
}

/** The hole: its soft rim, its sides, its floor, the seat, the stick with its two grips, and the windscreen. */
function buildCockpit(): Geo[] {
  const rim = Array.from({ length: ROUND }, (_, i): Vec3 => {
    const turn = (i / ROUND) * Math.PI * 2;
    const [x, z] = [COCKPIT.halfX * Math.sin(turn), COCKPIT.z + COCKPIT.halfZ * Math.cos(turn)];
    return [x, deckAt(x, z), z];
  });
  const [across, along] = COCKPIT.narrows;
  const floor = rim.map(([x, , z]): Vec3 => [x * across, COCKPIT.floor, COCKPIT.z + (z - COCKPIT.z) * along]);
  const closed = (loop: Vec3[]) => [...loop, loop[0]];
  const soft = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rim.map((p) => new THREE.Vector3(...p)), true), 18, 0.036, 4, true);
  soft.deleteAttribute("uv");
  const [hx, hy, hz] = PLANE_HANDS;
  // The windscreen stands on the deck round the front of the hole, and leans back.
  const glass = [-0.95, -0.5, 0, 0.5, 0.95].map((turn): [Vec3, Vec3] => {
    const [x, z] = [(COCKPIT.halfX - 0.01) * Math.sin(turn), COCKPIT.z + (COCKPIT.halfZ + 0.05) * Math.cos(turn)];
    return [[x, deckAt(x, z) - 0.03, z], [x * 0.94, deckAt(0, z) + 0.13 + 0.05 * Math.cos(turn), z - 0.09]];
  });
  const frame = glass.map(([, top]) => ({ p: top, r: 0.016 }));
  return [
    part(soft, PLANE_TRIM.leatherLight),
    part(skin([closed(rim), closed(floor)], true), PLANE_TRIM.inside),
    part(disc(1, ROUND), PLANE_TRIM.inside, { p: [0, COCKPIT.floor + 0.004, COCKPIT.z], s: [COCKPIT.halfX * across * 1.03, 1, COCKPIT.halfZ * along * 1.03] }),
    part(box(0.5, 0.06, 0.46), PLANE_TRIM.leather, { p: [0, PLANE_SEAT.y - 0.03, PLANE_SEAT.z - 0.02] }),
    part(box(0.42, 0.42, 0.07), PLANE_TRIM.leather, { p: [0, 0.76, -0.61], r: [-0.12, 0, 0] }),
    // The stick: a post out of the floor, a bar on it, and a grip at either end.
    part(rod([0, COCKPIT.floor, 0.34], [0, hy - 0.03, hz + 0.05], 0.026, 6), PLANE_TRIM.metal),
    part(rod([-hx, hy - 0.03, hz + 0.05], [hx, hy - 0.03, hz + 0.05], 0.022, 6), PLANE_TRIM.metal),
    ...[-1, 1].map((side) => part(rod([side * hx, hy - 0.06, hz + 0.02], [side * hx, hy + 0.06, hz - 0.02], 0.036, 6), PLANE_TRIM.grip)),
    part(sheet([glass.map(([foot]) => foot), glass.map(([, top]) => top)], "each"), PLANE_TRIM.glass),
    part(tube(frame, 4, 1), PLANE_TRIM.band),
  ];
}

// ---------------------------------------------------------------------------
// Wings and tail
// ---------------------------------------------------------------------------

/** A wing cut across, as shares of its length and of its thickness, from its thin back edge over the top to the front and back along underneath. */
const WING_CUT = [[1, 0], [0.7, 0.4], [0.34, 0.6], [0.08, 0.42], [0, 0], [0.1, -0.3], [0.42, -0.4], [1, 0]] as const;
/** The fin is the same on both sides. */
const FIN_CUT = [[1, 0], [0.55, 0.46], [0.16, 0.42], [0, 0], [0.16, -0.42], [0.55, -0.46], [1, 0]] as const;

/** How a wing or a fin is laid out: how far it reaches, how long it is from front to back at its root and at its end, where its front edge is at the root and how far that goes back towards the end, how thick it is, and over how long its end is rounded off. */
interface Plan {
  reach: number;
  root: number;
  end: number;
  front: number;
  back: number;
  thick: number;
  round: number;
}

/** How far from the root the wing is cut, as shares of its reach. */
const RIBS = [0.13, 0.4, 0.68, 0.76, 0.87, 0.95, 0.985, 1] as const;

/** Its front edge, its length and its thickness, so far from the root. */
function rib(plan: Plan, out: number): { front: number; long: number; thick: number } {
  const share = out / plan.reach;
  const straight = plan.root + (plan.end - plan.root) * share;
  const near = Math.max(0, out - (plan.reach - plan.round)) / plan.round;
  const left = Math.sqrt(Math.max(0, 1 - near * near));
  const long = straight * left;
  return { front: plan.front - plan.back * share - (straight - long) * 0.42, long, thick: plan.thick * (1 - 0.35 * share) * (0.25 + 0.75 * left) * (left > 0 ? 1 : 0) };
}

/** The wing on the +x side: `rise` higher at its end than at its root, with a pale band and an end in another colour. */
function buildWing(plan: Plan, y: number, rise: number, colours: readonly [inner: string, band: string, end: string], ribs: readonly number[]): Geo {
  const rows = ribs.map((share) => {
    const { front, long, thick } = rib(plan, share * plan.reach);
    return WING_CUT.map(([u, v]): Vec3 => [share * plan.reach, y + rise * share + v * thick, front - u * long]);
  });
  const [band, end] = [ribs[2] * plan.reach, ribs[3] * plan.reach];
  return paintFaces(smooth(skin(rows, true)), (middle) => (middle.x < band ? colours[0] : middle.x < end ? colours[1] : colours[2]));
}

/** Every plane's own wings and fin: long and narrow, short and broad, straight or swept back. */
const WINGS: Record<Pilot, Omit<Plan, "reach">> = {
  milo: { root: 1.02, end: 0.86, front: 0.62, back: 0.06, thick: 0.17, round: 0.62 },
  suki: { root: 0.9, end: 0.5, front: 0.5, back: 0.04, thick: 0.15, round: 0.4 },
  amelia: { root: 0.98, end: 0.7, front: 0.6, back: 0.22, thick: 0.16, round: 0.3 },
  marco: { root: 0.96, end: 0.92, front: 0.56, back: 0, thick: 0.16, round: 0.24 },
  stefan: { root: 1, end: 0.58, front: 0.62, back: 0.36, thick: 0.15, round: 0.26 },
  quinn: { root: 0.9, end: 0.8, front: 0.5, back: -0.06, thick: 0.16, round: 0.5 },
  yasmin: { root: 1, end: 0.76, front: 0.58, back: 0.1, thick: 0.17, round: 0.7 },
  rufus: { root: 1.08, end: 0.94, front: 0.62, back: 0.08, thick: 0.19, round: 0.34 },
};
/** How high the wings are at their roots, and how much higher at their ends. */
const WING = { y: 0.6, rise: 0.2 } as const;

const FIN = { y: 0.98, x: 0, thick: 0.12 } as const;
const FINS: Record<Pilot, Omit<Plan, "thick">> = {
  milo: { reach: 0.84, root: 0.82, end: 0.6, front: -1.06, back: 0.2, round: 0.44 },
  suki: { reach: 0.86, root: 0.8, end: 0.46, front: -1.08, back: 0.34, round: 0.24 },
  amelia: { reach: 0.8, root: 0.86, end: 0.6, front: -1.02, back: 0.3, round: 0.2 },
  marco: { reach: 0.78, root: 0.8, end: 0.7, front: -1.08, back: 0.14, round: 0.16 },
  stefan: { reach: 0.88, root: 0.88, end: 0.5, front: -1, back: 0.42, round: 0.18 },
  quinn: { reach: 0.8, root: 0.78, end: 0.66, front: -1.08, back: 0.14, round: 0.4 },
  yasmin: { reach: 0.82, root: 0.84, end: 0.62, front: -1.04, back: 0.2, round: 0.5 },
  rufus: { reach: 0.84, root: 0.88, end: 0.72, front: -1.02, back: 0.16, round: 0.24 },
};

/** Where the signs are: on each wing, so far out and so far ahead, and on the fin so high; and how far each reaches from its middle. */
export const SIGN_AT = { wing: { x: 1.02, z: 0.13, size: 0.29 }, fin: { y: 1.43, z: -1.52, size: 0.2 } } as const;

/** A flat shape that looks along +z, with its edges going so far back from it: none, for one that lies on another. */
function plate(shape: THREE.Shape, color: string, size: number, deep: number): Geo {
  const { shape: points } = shape.extractPoints(4);
  const outline = THREE.ShapeUtils.isClockWise(points) ? [...points].reverse() : points;
  const face = new THREE.ShapeGeometry(shape, 4).scale(size, size, 1);
  face.deleteAttribute("uv");
  if (deep === 0) return part(face, color);
  const round = [...outline, outline[0]].map(({ x, y }) => [x * size, y * size] as const);
  return merge([part(face, color), part(skin([round.map(([x, y]): Vec3 => [x, y, 0]), round.map(([x, y]): Vec3 => [x, y, -deep])]), color)]);
}

/**
 * A sign laid on both wings, its top ahead, and on either side of the fin. The
 * wings are round on top, so what lies lowest has edges that go down into
 * them, and the fin is thin, so there it goes right through.
 */
function buildSigns(pilot: Pilot, wing: Geo): Geo[] {
  const { wing: onWing, fin: onFin } = SIGN_AT;
  const top = topAt(wing, onWing.x, onWing.z)!;
  return emblem(pilot).flatMap(({ shape, color, over = 0 }) => {
    const [high, deep] = [0.012 + over * 0.009, over === 0 ? 0.07 : 0];
    const beside = FIN.thick * 0.46 + 0.008 + over * 0.007;
    return [-1, 1].flatMap((side) => [
      // Upright it looks at whoever is before it; laid down with its top ahead, it is read by whoever flies behind.
      at(plate(shape, color, onWing.size, deep).rotateX(-Math.PI / 2).rotateY(Math.PI), { p: [side * onWing.x, top + high, onWing.z], r: [0, 0, side * Math.atan(WING.rise / PLANE.wing)] }),
      at(plate(shape, color, onFin.size, over === 0 && side > 0 ? 2 * beside : 0).rotateY((side * Math.PI) / 2), { p: [side * beside, onFin.y, onFin.z] }),
    ]);
  });
}

function buildWings(pilot: Pilot): Geo[] {
  const { color, tip } = PLANES[pilot];
  const wing = buildWing({ ...WINGS[pilot], reach: PLANE.wing }, WING.y, WING.rise, [color, PLANE_TRIM.band, tip], RIBS);
  const stabiliser = buildWing({ reach: 0.86, root: 0.5, end: 0.4, front: -1.36, back: 0.08, thick: 0.09, round: 0.34 }, 1.05, 0.03, [color, color, tip], [0.05, 0.5, 0.72, 0.721, 0.88, 0.97, 1]);
  const fin = { ...FINS[pilot], thick: FIN.thick };
  const rows = [0, 0.3, 0.6, 0.8, 0.92, 0.98, 1].map((share) => {
    const { front, long, thick } = rib(fin, share * fin.reach);
    return FIN_CUT.map(([u, v]): Vec3 => [v * thick, FIN.y + share * fin.reach, front - u * long]);
  });
  return [
    wing,
    mirrored(wing),
    stabiliser,
    mirrored(stabiliser),
    paintFaces(smooth(skin(rows)), (middle) => (middle.y > FIN.y + fin.reach * 0.8 ? tip : color)),
    ...buildSigns(pilot, wing),
  ];
}

// ---------------------------------------------------------------------------
// What they stand on
// ---------------------------------------------------------------------------

/** Buttercup's floats, white with red toes, on their struts. */
function buildFloats(): Geo[] {
  const { x, y, fat } = FLOAT;
  const hull = tube([{ p: [x, y + 0.05, 1.12], r: 0.07 }, { p: [x, y, 0.66], r: fat }, { p: [x, y, -0.3], r: fat }, { p: [x, y + 0.07, -0.98], r: 0.07 }], 8, 2);
  const painted = paintFaces(hull, (middle) => (middle.z > 0.86 ? PLANES.milo.tip : PLANE_TRIM.float));
  const strut = (from: Vec3, to: Vec3) => part(rod(from, to, 0.03, 5), PLANE_TRIM.metal);
  return [
    painted,
    mirrored(painted),
    ...[0.5, -0.36].map((z) => strut([-x, y + 0.08, z], [x, y + 0.08, z])),
    ...[-1, 1].flatMap((side) => [strut([side * x, y + 0.1, 0.5], [side * 0.34, 0.6, 0.36]), strut([side * x, y + 0.1, -0.36], [side * 0.34, 0.6, -0.22])]),
    // The stubs the wheels are on.
    ...PLANE_WHEELS.map(([wx, wy, wz]) => strut([Math.sign(wx) * x, wy, wz], [wx, wy, wz])),
  ];
}

/** Where the friends' planes touch the ground: one wheel ahead, and one below each wing. */
export const LEGS: readonly (readonly [x: number, z: number])[] = [[0, 0.92], [0.58, -0.2], [-0.58, -0.2]];

/** Those wheels, under round covers. */
function buildLegs(pilot: Pilot): Geo[] {
  const { tip } = PLANES[pilot];
  const leg = (x: number, z: number, top: number): Geo[] => [
    part(cylinder(WHEEL.radius, WHEEL.radius, WHEEL.half * 2, 12).rotateZ(Math.PI / 2), PLANE_TRIM.tyre, { p: [x, WHEEL.radius, z] }),
    part(ball(1, 1), tip, { p: [x, WHEEL.radius + 0.07, z - 0.03], s: [0.1, 0.14, 0.24] }),
    part(rod([x, WHEEL.radius + 0.12, z], [x * 0.86, top, z], 0.036, 6), PLANE_TRIM.metal),
  ];
  return LEGS.flatMap(([x, z]) => leg(x, z, x === 0 ? 0.5 : 0.62));
}

/** One of Buttercup's wheels, its middle at nothing. It turns about x. */
export function buildWheel(): Geo {
  const { radius, half } = WHEEL;
  return merge([
    part(cylinder(radius, radius, half * 2, 12).rotateZ(Math.PI / 2), PLANE_TRIM.tyre),
    // A star of five on either side, so that one sees it roll.
    ...[-1, 1].flatMap((side) => Array.from({ length: 5 }, (_, i) => part(box(0.02, 0.075, 0.036), PLANE_TRIM.hub, { p: [side * half, 0, 0] }).translate(0, 0.045, 0).rotateX((i / 5) * Math.PI * 2))),
  ]);
}

// ---------------------------------------------------------------------------
// All of it
// ---------------------------------------------------------------------------

/** A plane in its pilot's colours, without its propeller, and Buttercup without her wheels. */
export function buildPlane(pilot: Pilot): Geo {
  return merge([...buildBody(pilot), ...buildCockpit(), ...buildWings(pilot), ...(pilot === "milo" ? buildFloats() : buildLegs(pilot))]);
}

/** Three blades of wood with pale ends round a hub at nothing, looking along +z. They turn about z. */
export function buildPropeller(): Geo {
  const outline = new THREE.Shape([[-0.045, 0.08], [-0.085, 0.3], [-0.08, 0.5], [-0.035, PROPELLER.radius], [0.035, PROPELLER.radius], [0.075, 0.5], [0.06, 0.3], [0.045, 0.08]].map(([x, y]) => new THREE.Vector2(x, y)));
  const blade = (turn: number) =>
    at(paintFaces(extrude(outline, 0.024, 0, 1).rotateY(0.42), (middle) => (middle.y > 0.47 ? PLANE_TRIM.bladeTip : PLANE_TRIM.blade)), { r: [0, 0, turn] });
  return merge([part(cylinder(0.09, 0.09, 0.12, 9).rotateX(Math.PI / 2), PLANE_TRIM.metal), ...[0, 1, 2].map((i) => blade((i / 3) * Math.PI * 2))]);
}

/** A friend's plane as it stands about near them, without its propeller, and Suki's with the cups for her gliders. */
export const buildEmptyPlane = (id: AirfieldFriendId): Geo => (id === "suki" ? merge([buildPlane(id), buildNest()]) : buildPlane(id));

// ---------------------------------------------------------------------------
// The friends
// ---------------------------------------------------------------------------

const SPECIES = new Map(getWorld("airfield").npcs.map((npc) => [npc.id as string, npc.species]));
const speciesOf = (id: AirfieldFriendId): Species => SPECIES.get(id)!;

const HOLE_FOR_A_FRIEND: Cockpit = {
  rim: COCKPIT.rim,
  seatZ: PLANE_SEAT.z,
  hands: PLANE_HANDS,
  most: 0.66,
  width: 1.2,
  length: 1.6,
  tall: 1.45,
  eyes: 0.42,
  sunkFrom: 0.1,
  sunkTo: 0.4,
  dip: 0.06,
  ahead: 0.94,
  behind: 1.2,
  drawnIn: 1.2,
};

/** Suki's tail curls up beside her, and has to stay over the deck: she sits there a little smaller than the others, as gliders are. */
const holeFor = (id: AirfieldFriendId): Cockpit => (id === "suki" ? { ...HOLE_FOR_A_FRIEND, width: 0.92 } : HOLE_FOR_A_FRIEND);

/** How a friend sits in their plane. */
export const pilotSeat = (id: AirfieldFriendId): DriverSeat => seatFor(getFriendModel(speciesOf(id)), holeFor(id));
/** A friend at the stick, where they are in their plane. */
export const buildPilot = (id: AirfieldFriendId): Geo => seated(getFriendModel(speciesOf(id)), holeFor(id));

// ---------------------------------------------------------------------------
// The little gliders
// ---------------------------------------------------------------------------

/** The cups the gliders ride in: how wide they are at the rim and how deep, and how big a glider is in one, cut off how high up it. */
const CUP = { radius: 0.15, deep: 0.17, blanket: 0.03, glider: 0.5, cut: 0.2 } as const;

/** Where the gliders sit on Suki's plane, on the rims of their cups: two on either wing and one behind her. */
export const GLIDER_SEATS: readonly Vec3[] = [
  [0.72, 0.85, 0.06],
  [-0.72, 0.85, 0.06],
  [1.4, 0.9, 0.06],
  [-1.4, 0.9, 0.06],
  [0, 1.28, -0.92],
];

/** Five little cups with a blanket in each. They are there from the start, empty, and wait for the gliders to come home. */
export function buildNest(): Geo {
  return merge(
    GLIDER_SEATS.flatMap(([x, y, z]) => [
      part(cylinder(CUP.radius - 0.01, CUP.radius - 0.04, CUP.deep, 10, true), PLANE_TRIM.leatherLight, { p: [x, y - CUP.deep / 2 - 0.01, z] }),
      part(torus(CUP.radius - 0.012, 0.018, 10, 3), PLANE_TRIM.belly, { p: [x, y - 0.01, z], r: [Math.PI / 2, 0, 0] }),
      part(disc(CUP.radius - 0.015, 10), PLANES.suki.tip, { p: [x, y - CUP.blanket, z] }),
    ]),
  );
}

/** A glider riding along, with the rim of its cup at nothing: as much of it as looks out, and a little that is down in the cup. */
export function buildGliderRider(): Geo {
  const glider = clipBelow(getLittleOneGeometry("glider"), CUP.cut);
  glider.computeBoundingBox();
  const { min, max } = glider.boundingBox!;
  return glider.translate(0, -CUP.cut - CUP.blanket / CUP.glider, -(min.z + max.z) / 2).scale(CUP.glider, CUP.glider, CUP.glider);
}

// ---------------------------------------------------------------------------
// Everybody at once, simpler the further off
// ---------------------------------------------------------------------------

/** How far the surface of a plane and its pilot may be moved to make them simpler, in metres: nothing close up, and more the further off they are drawn. */
export const PLANE_DETAIL = [0, 0.008, 0.025, 0.05, 0.1] as const;
const DRAWN_WITH = ["position", "normal", "color"] as const;

/** Adds a model at each of the simpler levels of detail to the one as it is, nearest first; none where the browser cannot make shapes `simpler`. */
function* levelSteps(levels: Geo[], simpler: boolean): Generator<void, Geo[], void> {
  for (const error of simpler ? PLANE_DETAIL.slice(1) : []) {
    yield;
    levels.push(simplified(levels[0], error));
  }
  return levels;
}

/** A friend's plane as it is, with nobody in it. */
export const wholePlane = (id: AirfieldFriendId): Geo => welded(buildEmptyPlane(id), DRAWN_WITH);

/** And at each of the levels of detail, a short step at a time: they join it in the list it is given in. */
export const planeSteps = (id: AirfieldFriendId, simpler = true, levels = [wholePlane(id)]): Generator<void, Geo[], void> => levelSteps(levels, simpler);

/** And whoever flies it, where they sit in it. */
export function* pilotSteps(id: AirfieldFriendId, simpler = true): Generator<void, Geo[], void> {
  getFriendModel(speciesOf(id));
  yield;
  const pilot = buildPilot(id);
  yield;
  return yield* levelSteps([welded(pilot, DRAWN_WITH)], simpler);
}
