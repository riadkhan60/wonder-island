/**
 * The friends of Dewdrop Garden, and Lacey's buglets: round little insects
 * who stand up like everyone else on the island, with big eyes, pink cheeks
 * and a pair of soft feelers. Nothing on any of them is sharp. Built the same
 * way as the friends of the other worlds (see friendParts, which lists them).
 */
import * as THREE from "three";
import { at, ball, capsule, cylinder, merge, paintGradient, part, rod, torus, tube, turnTo, turned, type Vec3 } from "../lib/geometry";
import { FRIENDS, MILO } from "../lib/palette";
import { lookingOut, lyingOn } from "./eggs";
import type { FriendModel } from "./friendParts";
import { littleEyes } from "./littleParts";

/** A round body part: its middle, and how far it reaches across, up and forward. */
export interface Round {
  centre: Vec3;
  radii: Vec3;
}

const FORWARD = new THREE.Vector3(0, 0, 1);

export const lump = ({ centre, radii }: Round, detail = 3) => at(ball(1, detail), { p: centre, s: radii });

/** How far forward a round part's front is at (x, y). */
export function frontOf({ centre, radii }: Round, x: number, y: number): number {
  return centre[2] + radii[2] * Math.sqrt(Math.max(0, 1 - ((x - centre[0]) / radii[0]) ** 2 - ((y - centre[1]) / radii[1]) ** 2));
}

/** A flat round spot on a round part, in the direction `way` from its middle. */
export function spot(on: Round, way: Vec3, size: number, color: string, detail = 1): THREE.BufferGeometry {
  const w = new THREE.Vector3(...way).normalize();
  const p: Vec3 = [on.centre[0] + w.x * on.radii[0], on.centre[1] + w.y * on.radii[1], on.centre[2] + w.z * on.radii[2]];
  const out = new THREE.Vector3(w.x / on.radii[0], w.y / on.radii[1], w.z / on.radii[2]).normalize();
  return part(ball(size, detail), color, { p, r: turnTo(out, FORWARD), s: [1, 1, 0.22] });
}

/** A level band round a body or a head, a little proud of it, from one height to another. */
export function bandOn({ centre, radii }: Round, low: number, high: number, color: string, { proud = 0.02, steps = 5, sides = 24 } = {}): THREE.BufferGeometry {
  const line = Array.from({ length: steps + 1 }, (_, i) => {
    const y = low + ((high - low) * i) / steps;
    return [(1 + proud) * Math.sqrt(Math.max(0, 1 - ((y - centre[1]) / radii[1]) ** 2)), y] as const;
  });
  return part(turned(line, sides), color, { p: [centre[0], 0, centre[2]], s: [radii[0], 1, radii[2]] });
}

/** Big dark eyes with a shine in each, centred on the eye line. */
export function bigEyes(across: number, forward: number, size: number): THREE.BufferGeometry {
  return merge(
    [-1, 1].flatMap((side) => [
      part(ball(size, 2), MILO.eye, { p: [side * across, 0, forward], s: [1, 1.15, 0.5] }),
      part(ball(size * 0.36, 1), "#ffffff", { p: [side * across + size * 0.3, size * 0.42, forward + size * 0.42] }),
    ]),
  );
}

/** A pair of feelers from the top of a head, bending out to a round soft end. */
function feelers(foot: Vec3, end: Vec3, thick: number, color: string, tip: string): THREE.BufferGeometry[] {
  return [-1, 1].flatMap((side) => {
    const middle: Vec3 = [side * (foot[0] * 0.7 + end[0] * 0.3), foot[1] * 0.35 + end[1] * 0.65, foot[2] * 0.6 + end[2] * 0.4];
    return [
      part(tube([{ p: [side * foot[0], foot[1], foot[2]], r: thick }, { p: middle, r: thick }, { p: [side * end[0], end[1], end[2]], r: thick * 0.9 }], 5, 3), color),
      part(ball(thick * 2.3, 1), tip, { p: [side * end[0], end[1], end[2]] }),
    ];
  });
}

/** Pink cheeks and a smile on a face. */
export function smile(face: Round, y: number, cheekX: number, cheek: string, mouth: string): THREE.BufferGeometry[] {
  const [, middle, forward] = face.centre;
  return [
    ...[-1, 1].map((side) => {
      const x = side * cheekX;
      const cy = y + 0.05;
      const way: Vec3 = [x / face.radii[0], (cy - middle) / face.radii[1], (frontOf(face, x, cy) - forward) / face.radii[2]];
      return spot(face, way, 0.06, cheek);
    }),
    part(torus(0.06, 0.013, 10, 4, Math.PI), mouth, { p: [0, y, frontOf(face, 0, y) + 0.002], r: [0.35, 0, Math.PI] }),
  ];
}

export const feet = (color: string, x = 0.19, z = 0.1) => [-1, 1].map((side) => part(ball(0.13, 2), color, { p: [side * x, 0.065, z], s: [1, 0.5, 1.35] }));

/** A round hand, or a mitten, for an arm with eight sides that hangs straight down: turned round the middle of the arm, so that the two meet in a level cuff. */
export function palm(size: number, color: string, y: number): THREE.BufferGeometry {
  const outline = [[0, -1], [0.42, -0.91], [0.77, -0.64], [0.97, -0.26], [0.99, 0.14], [0.85, 0.53], [0.6, 0.8]].map(([out, up]) => [out * size, up * size] as const);
  return part(turned(outline, 8), color, { p: [0, y, 0] });
}

/** A soft arm with a round hand, or a mitten. */
export function softArm(color: string, hand: string, radius = 0.08): THREE.BufferGeometry {
  return merge([part(capsule(radius, 0.26, 8, 3), color, { p: [0, -0.21, 0] }), palm(radius * 1.2, hand, -0.4)]);
}

export function friend(parts: THREE.BufferGeometry[], face: Round, eye: { x: number; y: number; size: number }, arm: THREE.BufferGeometry, shoulder: Vec3, radius = 0.62): FriendModel {
  const body = merge(parts);
  body.computeBoundingBox();
  return {
    body,
    eyes: bigEyes(eye.x, frontOf(face, eye.x, eye.y) - 0.008, eye.size),
    arm,
    base: null,
    lift: 0,
    rig: { eyes: [0, eye.y, 0], armLeft: [-shoulder[0], shoulder[1], shoulder[2]], armRight: shoulder },
    height: body.boundingBox!.max.y,
    armRest: 0.22,
    radius,
  };
}

/** A pair of thin wings held out from the back: a round, flat blade on either side, from its root to its end. */
function wingPair(root: Vec3, end: Vec3, wide: number, color: string, tip?: string): THREE.BufferGeometry[] {
  return [-1, 1].flatMap((side) => {
    const from = new THREE.Vector3(side * root[0], root[1], root[2]);
    const to = new THREE.Vector3(side * end[0], end[1], end[2]);
    const middle = from.clone().add(to).multiplyScalar(0.5);
    const along = to.clone().sub(from);
    const tilt = Math.atan2(along.y, along.x);
    const back = -Math.atan2(along.z, Math.hypot(along.x, along.y));
    const blade = part(ball(1, 1), color, { p: [middle.x, middle.y, middle.z], r: [0, side > 0 ? back : -back, tilt], s: [along.length() / 2, wide, 0.018] });
    if (!tip) return [blade];
    const near = from.clone().lerp(to, 0.86);
    return [blade, part(ball(1, 1), tip, { p: [near.x, near.y + 0.02, near.z + 0.004], r: [0, side > 0 ? back : -back, tilt], s: [0.07, 0.035, 0.022] })];
  });
}

// ---------------------------------------------------------------------------
// Lacey the Ladybird: a round red coat with dark spots, a cream face and tummy
// ---------------------------------------------------------------------------

function buildLadybird(): FriendModel {
  const c = FRIENDS.ladybird;
  const coat: Round = { centre: [0, 0.68, -0.08], radii: [0.54, 0.6, 0.46] };
  const hood: Round = { centre: [0, 1.36, -0.03], radii: [0.4, 0.35, 0.32] };
  const head: Round = { centre: [0, 1.32, 0.06], radii: [0.36, 0.31, 0.32] };
  const spots: [Vec3, number][] = [
    [[0.62, 0.55, -0.5], 0.12],
    [[0.95, 0, -0.35], 0.11],
    [[0.65, -0.45, -0.7], 0.1],
    [[0.3, 0.2, -1], 0.12],
    [[0.98, 0.35, 0.25], 0.09],
    [[0.95, -0.42, 0.2], 0.08],
  ];
  return friend(
    [
      paintGradient(lump(coat), c.shellShade, c.shell),
      // The line down the middle of her back, where the two halves of the coat meet.
      ...[0.5, 0, -0.5].map((up) => spot(coat, [0, up, -1], 0.03, c.spot)),
      ...spots.flatMap(([[x, y, z], size]) => [-1, 1].map((side) => spot(coat, [side * x, y, z], size, c.spot))),
      lookingOut(coat, { centre: [0, 0.66, 0.16], radii: [0.37, 0.48, 0.28] }, c.belly, { sides: 20 }),
      // A dark hood round a cream face.
      part(lump(hood), c.hood),
      lookingOut(hood, head, c.face, { sides: 24 }),
      ...smile(head, 1.2, 0.25, c.cheek, c.mouth),
      ...feelers([0.14, 1.62, 0.02], [0.27, 1.9, 0.1], 0.02, c.hood, c.feelerTip),
      ...feet(c.hood),
    ],
    head,
    { x: 0.14, y: 1.36, size: 0.085 },
    softArm(c.hood, c.hood),
    [0.46, 0.98, 0.06],
    0.66,
  );
}

// ---------------------------------------------------------------------------
// Darcy the Dragonfly: turquoise, four long pale wings, a long ringed tail
// ---------------------------------------------------------------------------

function buildDragonfly(): FriendModel {
  const c = FRIENDS.dragonfly;
  const chest: Round = { centre: [0, 0.74, 0], radii: [0.36, 0.44, 0.34] };
  const head: Round = { centre: [0, 1.32, 0.08], radii: [0.38, 0.32, 0.33] };
  const tail: { p: Vec3; r: number }[] = [
    { p: [0, 0.52, -0.2], r: 0.17 },
    { p: [0, 0.3, -0.42], r: 0.13 },
    { p: [0, 0.2, -0.66], r: 0.11 },
    { p: [0, 0.24, -0.86], r: 0.08 },
  ];
  /** Which way the tail runs at one of its joints, for a ring to sit square on it. */
  const along = (i: number) => new THREE.Vector3(...tail[Math.min(i + 1, tail.length - 1)].p).sub(new THREE.Vector3(...tail[i - 1].p));
  return friend(
    [
      part(tube(tail, 9, 3), c.bodyShade),
      ...[1, 2, 3].map((i) => part(torus(tail[i].r * 0.98, 0.028, 10, 4), c.ring, { p: tail[i].p, r: turnTo(along(i), FORWARD) })),
      paintGradient(lump(chest), c.bodyShade, c.body),
      lookingOut(chest, { centre: [0, 0.7, 0.14], radii: [0.25, 0.35, 0.23] }, c.belly, { sides: 20 }),
      ...[-1, 1].map((side) => part(cylinder(0.055, 0.06, 0.3, 8), c.bodyShade, { p: [side * 0.15, 0.22, 0.02] })),
      ...wingPair([0.12, 1.0, -0.24], [1.02, 1.36, -0.36], 0.14, c.wing, c.wingTip),
      ...wingPair([0.12, 0.88, -0.26], [0.94, 0.72, -0.38], 0.12, c.wing, c.wingTip),
      paintGradient(lump(head), c.bodyShade, c.body),
      ...smile(head, 1.19, 0.27, c.cheek, c.mouth),
      // Flying goggles pushed up on the forehead.
      ...[-1, 1].flatMap((side) => [
        part(torus(0.085, 0.024, 12, 5), c.goggle, { p: [side * 0.1, 1.575, 0.265], r: [-0.75, 0, 0] }),
        part(ball(0.08, 1), c.lens, { p: [side * 0.1, 1.57, 0.255], r: [-0.75, 0, 0], s: [1, 1, 0.3] }),
      ]),
      ...feelers([0.16, 1.6, 0.05], [0.29, 1.84, 0.12], 0.018, c.bodyShade, c.feelerTip),
      ...feet(c.bodyShade, 0.15, 0.08),
    ],
    head,
    { x: 0.16, y: 1.35, size: 0.095 },
    softArm(c.body, c.bodyShade),
    [0.34, 0.98, 0.04],
    0.7,
  );
}

// ---------------------------------------------------------------------------
// Anton the Ant: chestnut, three round parts, a straw hat and green dungarees
// ---------------------------------------------------------------------------

function buildAnt(): FriendModel {
  const c = FRIENDS.ant;
  const behind: Round = { centre: [0, 0.52, -0.38], radii: [0.34, 0.33, 0.4] };
  const chest: Round = { centre: [0, 0.82, 0], radii: [0.3, 0.32, 0.27] };
  const trousers: Round = { centre: [0, 0.6, 0.02], radii: [0.33, 0.27, 0.3] };
  const head: Round = { centre: [0, 1.34, 0.06], radii: [0.36, 0.31, 0.32] };
  return friend(
    [
      // The big round part behind.
      paintGradient(lump(behind), c.shade, c.body),
      paintGradient(lump(chest), c.shade, c.body),
      // Dungarees: trousers, a bib and two straps with buttons.
      lookingOut([chest, behind], trousers, c.dungarees, { sides: 24 }),
      lookingOut([chest, trousers], { centre: [0, 0.8, 0.2], radii: [0.19, 0.19, 0.1] }, c.dungarees),
      ...[-1, 1].flatMap((side) => [
        part(rod([side * 0.14, 0.9, 0.26], [side * 0.19, 1.08, 0.06], 0.03, 6), c.dungarees),
        part(ball(0.03, 1), c.button, { p: [side * 0.13, 0.91, 0.29], s: [1, 1, 0.6] }),
        part(cylinder(0.1, 0.13, 0.32, 10), c.dungarees, { p: [side * 0.16, 0.28, 0.03] }),
      ]),
      paintGradient(lump(head), c.shade, c.body),
      ...smile(head, 1.21, 0.25, c.cheek, c.mouth),
      // A straw hat, its feelers coming up either side of the crown.
      part(
        turned(
          [
            [0.5, 1.53],
            [0.51, 1.55],
            [0.27, 1.6],
            [0.24, 1.76],
            [0.16, 1.82],
            [0, 1.83],
          ],
          18,
        ),
        c.hat,
        { p: [0, 0.015, 0.05], r: [-0.06, 0, 0] },
      ),
      part(torus(0.262, 0.03, 18, 5), c.dungarees, { p: [0, 1.635, -0.05], r: [Math.PI / 2 - 0.06, 0, 0] }),
      ...feelers([0.28, 1.56, 0.08], [0.46, 1.8, 0.2], 0.02, c.shade, c.feelerTip),
      ...feet(c.shade, 0.17, 0.08),
    ],
    head,
    { x: 0.145, y: 1.37, size: 0.08 },
    softArm(c.body, c.shade, 0.07),
    [0.28, 1.0, 0.03],
    0.66,
  );
}

// ---------------------------------------------------------------------------
// Ember the Firefly: soft violet, with a tummy that glows like a lamp
// ---------------------------------------------------------------------------

function buildFirefly(): FriendModel {
  const c = FRIENDS.firefly;
  const trunk: Round = { centre: [0, 0.62, 0], radii: [0.42, 0.55, 0.4] };
  const head: Round = { centre: [0, 1.32, 0.05], radii: [0.37, 0.32, 0.33] };
  /** How far the lamp reaches to the side at a height; it is as much flatter from front to back as she is. */
  const lamp = (y: number) => 0.44 * Math.sqrt(Math.max(0, 1 - ((y - 0.42) / 0.33) ** 2));
  const flat = trunk.radii[2] / trunk.radii[0];
  return friend(
    [
      paintGradient(lump(trunk), c.glow, c.body),
      // The lamp: a bright round tummy with two brighter bands, the upper one over its level edge.
      part(turned([0.09, 0.11, 0.17, 0.26, 0.36, 0.45, 0.535].map((y) => [lamp(y), y] as const), 22), c.glow, { s: [1, 1, flat] }),
      ...[0.36, 0.52].map((y) => part(torus(lamp(y), 0.021, 22, 5), c.glowBand, { p: [0, y, 0], r: [Math.PI / 2, 0, 0], s: [1, flat, 1] })),
      ...wingPair([0.12, 0.98, -0.27], [0.7, 0.6, -0.52], 0.2, c.wing),
      paintGradient(lump(head), c.shade, c.body),
      ...smile(head, 1.19, 0.26, c.cheek, c.mouth),
      ...feelers([0.15, 1.6, 0.03], [0.3, 1.86, 0.1], 0.02, c.shade, c.feelerTip),
      // A yellow scarf.
      part(torus(0.27, 0.07, 18, 7), c.scarf, { p: [0, 1.05, 0.02], r: [Math.PI / 2, 0, 0], s: [1.05, 1, 1] }),
      part(capsule(0.06, 0.14, 8, 3), c.scarf, { p: [0.14, 0.93, 0.31], r: [-0.15, 0, 0.2], s: [1, 1, 0.6] }),
      ...feet(c.shade, 0.18, 0.12),
    ],
    head,
    { x: 0.15, y: 1.35, size: 0.09 },
    softArm(c.body, c.shade),
    [0.38, 0.94, 0.04],
  );
}

// ---------------------------------------------------------------------------
// Bert the Beetle: a shiny blue coat, a pink painter's beret and paint spots
// ---------------------------------------------------------------------------

function buildBeetle(): FriendModel {
  const c = FRIENDS.beetle;
  const coat: Round = { centre: [0, 0.66, -0.06], radii: [0.52, 0.62, 0.46] };
  const belly: Round = { centre: [0, 0.64, 0.16], radii: [0.36, 0.5, 0.28] };
  const head: Round = { centre: [0, 1.32, 0.08], radii: [0.36, 0.3, 0.32] };
  return friend(
    [
      paintGradient(lump(coat), c.shellShade, c.shell),
      ...[0.6, 0.2, -0.2, -0.6].map((up) => spot(coat, [0, up, -1], 0.03, c.shellShade)),
      // A soft shine on each half of the coat.
      ...[-1, 1].map((side) => part(ball(1, 1), c.shine, { p: [side * 0.36, 0.98, -0.27], r: [0.5, side * 0.9, side * -0.4], s: [0.05, 0.13, 0.02] })),
      lookingOut(coat, belly, c.belly, { sides: 20 }),
      // Dabs of paint on his front: he has been busy.
      ...([[-0.4, 0.3, 1, c.paintA], [0.45, 0.05, 1, c.paintB], [-0.15, -0.35, 1, c.paintC]] as const).map(([x, y, z, color]) => spot(belly, [x, y, z], 0.055, color)),
      paintGradient(lump(head), c.shellShade, c.face),
      ...smile(head, 1.2, 0.25, c.cheek, c.mouth),
      // The beret, tipped to one side.
      part(ball(1, 2), c.beret, { p: [0, 1.64, -0.06], r: [0, 0, -0.2], s: [0.36, 0.12, 0.34] }),
      part(ball(0.035, 1), c.beret, { p: [0.03, 1.78, -0.06] }),
      ...feelers([0.27, 1.5, 0.14], [0.45, 1.74, 0.24], 0.022, c.shellShade, c.feelerTip),
      ...feet(c.shellShade),
    ],
    head,
    { x: 0.14, y: 1.35, size: 0.082 },
    softArm(c.shell, c.shellShade),
    [0.45, 0.96, 0.05],
    0.66,
  );
}

// ---------------------------------------------------------------------------
// Barnaby the Bee: fluffy yellow and brown, small round wings, a baker's hat
// ---------------------------------------------------------------------------

function buildBee(): FriendModel {
  const c = FRIENDS.bee;
  const trunk: Round = { centre: [0, 0.62, 0], radii: [0.5, 0.56, 0.46] };
  const head: Round = { centre: [0, 1.32, 0.06], radii: [0.37, 0.31, 0.32] };
  return friend(
    [
      paintGradient(lump(trunk), c.shade, c.fluff),
      bandOn(trunk, 0.3, 0.46, c.stripe),
      bandOn(trunk, 0.64, 0.8, c.stripe),
      ...wingPair([0.14, 1.02, -0.32], [0.74, 1.3, -0.5], 0.21, c.wing),
      ...wingPair([0.14, 0.86, -0.38], [0.62, 0.8, -0.56], 0.14, c.wing),
      paintGradient(lump(head), c.shade, c.fluff),
      ...smile(head, 1.2, 0.26, c.cheek, c.mouth),
      // The baker's hat: a band, and a soft puffed top.
      part(cylinder(0.24, 0.23, 0.13, 16), c.hatBand, { p: [0, 1.62, 0] }),
      part(ball(1, 2), c.hat, { p: [0, 1.76, 0], s: [0.29, 0.14, 0.29] }),
      ...[0, 1, 2, 3, 4].map((i) => part(ball(0.12, 1), c.hat, { p: [Math.cos(i * 1.257) * 0.17, 1.82, Math.sin(i * 1.257) * 0.17] })),
      ...feelers([0.27, 1.52, 0.14], [0.43, 1.76, 0.25], 0.02, c.stripe, c.feelerTip),
      ...feet(c.stripe),
    ],
    head,
    { x: 0.145, y: 1.35, size: 0.082 },
    softArm(c.fluff, c.stripe),
    [0.44, 0.96, 0.05],
    0.66,
  );
}

// ---------------------------------------------------------------------------
// Griff the Grasshopper: lime green, long folded legs, a drummer's headband
// ---------------------------------------------------------------------------

function buildGrasshopper(): FriendModel {
  const c = FRIENDS.grasshopper;
  const trunk: Round = { centre: [0, 0.68, 0], radii: [0.35, 0.56, 0.33] };
  const head: Round = { centre: [0, 1.38, 0.07], radii: [0.34, 0.34, 0.32] };
  return friend(
    [
      paintGradient(lump(trunk), c.shade, c.body),
      lookingOut(trunk, { centre: [0, 0.64, 0.12], radii: [0.24, 0.45, 0.24] }, c.belly, { sides: 20 }),
      // Long wing cases folded down his back.
      ...[-1, 1].map((side) => part(ball(1, 2), c.shade, { p: [side * 0.12, 0.7, -0.29], r: [0.2, 0, side * 0.12], s: [0.14, 0.5, 0.07] })),
      // His jumping legs: up to a high knee and down to the ground again.
      ...[-1, 1].flatMap((side) => [
        part(tube([{ p: [side * 0.26, 0.42, -0.08], r: 0.1 }, { p: [side * 0.44, 0.68, -0.16], r: 0.085 }, { p: [side * 0.5, 0.82, -0.2], r: 0.055 }], 8, 3), c.body),
        part(ball(0.075, 1), c.knee, { p: [side * 0.5, 0.83, -0.2] }),
        part(rod([side * 0.5, 0.82, -0.2], [side * 0.46, 0.06, 0.02], 0.035, 7), c.shade),
        part(ball(0.1, 1), c.shade, { p: [side * 0.45, 0.05, 0.08], s: [0.8, 0.5, 1.4] }),
      ]),
      paintGradient(lump(head), c.shade, c.body),
      ...smile(head, 1.24, 0.24, c.cheek, c.mouth),
      // The headband, with a knot at the side.
      bandOn(head, 1.54, 1.63, c.band, { proud: 0.03, steps: 3, sides: 20 }),
      part(ball(0.055, 1), c.band, { p: [0.32, 1.58, 0.0] }),
      ...feelers([0.12, 1.68, 0.1], [0.36, 2.0, -0.12], 0.018, c.shade, c.feelerTip),
      ...feet(c.shade, 0.14, 0.12),
    ],
    head,
    { x: 0.14, y: 1.4, size: 0.085 },
    softArm(c.body, c.shade, 0.07),
    [0.32, 1.02, 0.05],
    0.66,
  );
}

/** The garden's seven friends, for the list in friendParts. */
export const GARDEN_FRIENDS = {
  ladybird: buildLadybird,
  dragonfly: buildDragonfly,
  ant: buildAnt,
  firefly: buildFirefly,
  beetle: buildBeetle,
  bee: buildBee,
  grasshopper: buildGrasshopper,
} as const;

/** A buglet: Lacey in little, a round red coat with spots on six stubby feet. */
export function buildBuglet(): THREE.BufferGeometry {
  const c = FRIENDS.buglet;
  const coat: Round = { centre: [0, 0.24, -0.07], radii: [0.24, 0.21, 0.27] };
  const hood: Round = { centre: [0, 0.36, 0.12], radii: [0.175, 0.16, 0.15] };
  const head: Round = { centre: [0, 0.34, 0.17], radii: [0.16, 0.145, 0.14] };
  return merge([
    ...[-0.2, -0.03, 0.12].flatMap((z) => [-1, 1].map((side) => part(ball(0.05, 0), c.hood, { p: [side * 0.16, 0.035, z], s: [1, 0.7, 1.1] }))),
    paintGradient(lump(coat, 2), c.shellShade, c.shell),
    ...([[0.55, 0.75, 0.1], [0.75, 0.45, -0.5], [0.3, 0.7, -0.75]] as Vec3[]).flatMap(([x, y, z]) => [-1, 1].map((side) => spot(coat, [side * x, y, z], 0.055, c.spot, 0))),
    ...[0.35, -0.1, -0.55].map((z) => spot(coat, [0, 1, z], 0.018, c.spot, 0)),
    part(lump(hood, 2), c.hood),
    lookingOut(hood, head, c.face, { sides: 20 }),
    ...littleEyes(0.065, 0.37, frontOf(head, 0.065, 0.37) - 0.012, 0.038),
    ...[-1, 1].map((side) => lyingOn(head, side * 0.11, 0.305, 0.028, c.cheek, { proud: 0.009 })),
    ...feelers([0.06, 0.47, 0.14], [0.13, 0.6, 0.2], 0.01, c.hood, c.feelerTip),
  ]);
}
