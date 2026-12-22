/**
 * Skye the eagle in flight, with Milo riding on her back. She is built round
 * the middle of her body, facing +z, so her flight path can place and turn
 * her as a whole, in four pieces: her body (with her head, tail and the
 * knot of her scarf), one wing (her +x one, hinged at the shoulder and
 * mirrored for her other side), her legs (hinged at the hip, standing
 * straight down, tucked back as she flies) and the loose end of her scarf
 * (hung from its knot, to flutter in the wind).
 */
import * as THREE from "three";
import { clamp, lerp } from "@/game/core/math";
import { FLIGHT } from "@/game/logic/eagleFlight";
import { ball, cylinder, merge, paint, paintFaces, paintGradient, part, torus, tube, turnTo, type Vec3 } from "../../lib/geometry";
import { FRIENDS } from "../../lib/palette";
import { egg, eyes, skinZ, type Egg } from "./creatures";

const c = FRIENDS.eagle;
const FORWARD = new THREE.Vector3(0, 0, 1);

/**
 * The round parts of her body: her brown trunk, the white neck in front of
 * Milo, her head, and the tuft of white feathers on her +x side that Milo's
 * paw holds (the other tuft is its mirror image).
 */
export const SKYE_BODY: Readonly<Record<"trunk" | "neck" | "head" | "tuft", Egg>> = {
  trunk: { centre: [0, 0, -0.04], radii: [0.42, 0.36, 0.66] },
  neck: { centre: [0, 0.4, 0.58], radii: [0.27, 0.3, 0.24] },
  head: { centre: [0, 0.7, 0.84], radii: [0.29, 0.28, 0.3] },
  tuft: { centre: [0.27, 0.56, 0.4], radii: [0.075, 0.09, 0.15] },
};

/** Where her pieces hang from her body: her +x wing's shoulder, her hip, and the knot of her scarf. */
export const SKYE_RIG: Readonly<Record<"shoulder" | "hip" | "knot", Vec3>> = {
  shoulder: [0.3, 0.16, 0.14],
  hip: [0, -0.2, -0.06],
  knot: [0.26, 0.29, 0.52],
};

/** How far her wings flap up and down at most (about the shoulder), and how far each turns back to fold along her side. */
export const SKYE_WING = { up: 0.75, down: -0.45, fold: 1.5 } as const;

/** Where her +x wing's shoulder moves to when the wing folds: out to the skin of her side. */
const FOLDED_SHOULDER: Vec3 = [0.4, 0.1, 0.08];

/** How far her legs swing back about the hip once she is flying, her feet tucked up under her. */
const LEG_TUCK = 1.6;

/**
 * How far any part of her, or of Milo on her back, ever reaches from the
 * middle of her body as she flies: out to either side (her wingtips), up
 * (Milo's ears), down (her wingtips at the bottom of a flap), and round the
 * line she flies along. The places in the sky are sized from these, so she
 * passes through, over and under them without touching.
 */
export const SKYE_REACH = { side: 1.66, up: 1.9, down: 0.39, radial: 1.93 } as const;

/** One wing's pose: where its shoulder is, and its twist (about the wing), fold (back along her side) and flap (up). */
export interface WingPose {
  x: number;
  y: number;
  z: number;
  twist: number;
  fold: number;
  flap: number;
}

export function newWingPose(): WingPose {
  return { x: 0, y: 0, z: 0, twist: 0, fold: 0, flap: 0 };
}

/**
 * Her +x wing, `spread` from folded (0) to spread wide (1), flapped up by
 * `flap` (in radians, below 0 for down). A folded wing does not flap.
 */
export function wingPose(spread: number, flap: number, out: WingPose = newWingPose()): WingPose {
  const open = clamp(spread, 0, 1);
  const folded = 1 - open;
  out.x = lerp(SKYE_RIG.shoulder[0], FOLDED_SHOULDER[0], folded);
  out.y = lerp(SKYE_RIG.shoulder[1], FOLDED_SHOULDER[1], folded);
  out.z = lerp(SKYE_RIG.shoulder[2], FOLDED_SHOULDER[2], folded);
  // Folded, the wing stands on its front edge along her side; spread, it lies flat.
  out.twist = (-Math.PI / 2) * folded;
  out.fold = SKYE_WING.fold * folded;
  out.flap = open * flap;
  return out;
}

/** Hangs a wing on `object`: her +x wing for side 1, or its mirror image on her -x side for side -1. */
export function applyWing(object: THREE.Object3D, side: 1 | -1, pose: WingPose): void {
  object.position.set(side * pose.x, pose.y, pose.z);
  object.rotation.set(pose.twist, side * pose.fold, side * pose.flap, "YZX");
  object.scale.set(side, 1, 1);
}

/** How far her legs swing back about the hip, her wings `spread` from folded (0) to spread wide (1). */
export function legTuck(spread: number): number {
  return clamp(spread, 0, 1) * LEG_TUCK;
}

/** Hangs her legs on `object`: from her hip, swung back under her tummy as her wings spread. */
export function applyLegs(object: THREE.Object3D, spread: number): void {
  object.position.set(...SKYE_RIG.hip);
  object.rotation.set(legTuck(spread), 0, 0);
}

/** The most her scarf's tail swings to either side as it flutters. */
export const SKYE_SCARF = { wave: 0.4 } as const;

/** Hangs her scarf's tail on `object`: from its knot, swung `wave` to one side and lifting a little as it goes. */
export function applyScarf(object: THREE.Object3D, wave: number): void {
  object.position.set(...SKYE_RIG.knot);
  object.rotation.set(0, wave, wave * 0.5);
}

/** How far her scarf's tail swings at `time`, flying at `speed`: a quick flutter in the wind, dying down as she slows. */
export function scarfWave(time: number, speed: number): number {
  const fast = clamp(speed / FLIGHT.speed, 0, 1);
  const flutter = Math.sin(time * (2.2 + 5 * fast)) * 0.75 + Math.sin(time * (3.7 + 7 * fast) + 1.3) * 0.25;
  return SKYE_SCARF.wave * (0.3 + 0.7 * fast) * flutter;
}

/**
 * How hard Skye works her wings, from 0 as she glides down to 1 as she hovers
 * or climbs hard, from how fast she goes along (on the flat) and up, in
 * metres a second.
 */
export function flapEffort(along: number, up: number): number {
  const slow = 1 - clamp(along / FLIGHT.speed, 0, 1);
  return clamp(0.3 + 0.7 * slow + 0.25 * up, 0, 1);
}

/** How her wings beat, working as hard as `effort`: beats a second, the flap they beat about, and how far each way. */
export function wingBeat(effort: number): { rate: number; middle: number; sweep: number } {
  const e = clamp(effort, 0, 1);
  return {
    rate: 1.2 + 2 * e,
    middle: (SKYE_WING.up + SKYE_WING.down) / 2,
    sweep: ((SKYE_WING.up - SKYE_WING.down) / 2) * (0.2 + 0.8 * e),
  };
}

/** Her wings' flap `phase` radians into a beat, working as hard as `effort`. */
export function flapAt(effort: number, phase: number): number {
  const { middle, sweep } = wingBeat(effort);
  return middle + sweep * Math.sin(phase);
}

export interface SkyeAir {
  body: THREE.BufferGeometry;
  wing: THREE.BufferGeometry;
  legs: THREE.BufferGeometry;
  scarf: THREE.BufferGeometry;
}

const mirrored = ({ centre, radii }: Egg, side: number): Egg => ({ centre: [side * centre[0], centre[1], centre[2]], radii });

function buildBody(): THREE.BufferGeometry {
  const { trunk, neck, head, tuft } = SKYE_BODY;
  // Her beak sticks out in front and hooks down, darker at the tip.
  const front = head.centre[2] + head.radii[2];
  const beak = paintFaces(
    tube(
      [
        { p: [0, 0.66, front - 0.1], r: 0.09 },
        { p: [0, 0.66, front + 0.06], r: 0.072 },
        { p: [0, 0.6, front + 0.17], r: 0.05 },
        { p: [0, 0.5, front + 0.19], r: 0.025 },
      ],
      8,
      3,
    ),
    (middle) => (middle.z > front + 0.11 ? c.beakTip : c.beak),
  );
  // Her white tail, fanned wide behind her to steer.
  const tail = [-0.5, -0.25, 0, 0.25, 0.5].map((spread) => {
    const out = new THREE.Vector3(Math.sin(spread), 0.06, -Math.cos(spread)).normalize();
    const p = new THREE.Vector3(0, 0.03, trunk.centre[2] - trunk.radii[2] + 0.1).addScaledVector(out, 0.2);
    return part(ball(0.1, 1), c.tail, { p: [p.x, p.y, p.z], r: turnTo(out, FORWARD), s: [0.9, 0.28, 2.4] });
  });
  const cheek = (side: number) =>
    part(ball(0.06, 0), c.cheek, { p: [side * 0.2, 0.63, skinZ(head, 0.2, 0.63) - 0.01], r: [0, side * 0.7, 0], s: [1, 0.7, 0.3] });
  // White feathers at the bottom of her neck, one tuft either side, for Milo to hold on to.
  const tufts = [-1, 1].map((side) => {
    const { centre, radii } = mirrored(tuft, side);
    const back = new THREE.Vector3(side * 0.3, 0.05, -1).normalize();
    return part(ball(1, 1), c.head, { p: centre, r: turnTo(back, new THREE.Vector3(0, 0, -1)), s: radii });
  });
  return merge([
    paintGradient(egg(trunk, 3), c.shade, c.body),
    ...tail,
    paint(egg(neck, 2), c.head),
    ...tufts,
    paintGradient(egg(head, 3), c.headShade, c.head),
    beak,
    ...eyes(head, 0.15, 0.76, 0.055),
    cheek(-1),
    cheek(1),
    // Her orange scarf, round the bottom of her neck below Milo's paws.
    part(torus(0.255, 0.065, 16, 6), c.scarf, { p: [0, 0.28, neck.centre[2] - 0.02], r: [Math.PI / 2 + 0.35, 0, 0] }),
  ]);
}

/** Her +x wing, spread flat from the shoulder (at the origin) along +x, its front edge towards +z. */
function buildWing(): THREE.BufferGeometry {
  // Five dark feathers spread like fingers at the tip, tilted up a little as she soars.
  const finger = (i: number) => {
    const turn = 0.2 - 0.2 * i;
    const along = new THREE.Vector3(Math.cos(turn), 0.12, Math.sin(turn)).normalize();
    const base = new THREE.Vector3(1.0 - 0.04 * i, 0.01, 0.01 - 0.085 * i);
    const p = base.addScaledVector(along, 0.18);
    return part(ball(0.18, 1), c.wingTip, { p: [p.x, p.y, p.z], r: turnTo(along, new THREE.Vector3(1, 0, 0)), s: [1, 0.14, 0.34] });
  };
  return merge([
    paintGradient(egg({ centre: [0.32, 0, -0.13], radii: [0.4, 0.065, 0.27] }, 2), c.shade, c.wing),
    paintGradient(egg({ centre: [0.86, 0.005, -0.1], radii: [0.3, 0.05, 0.2] }, 1), c.shade, c.wing),
    ...[0, 1, 2, 3, 4].map(finger),
  ]);
}

/** Her legs, from the hip (at the origin) straight down to her yellow feet. */
function buildLegs(): THREE.BufferGeometry {
  const sole = -(SKYE_RIG.hip[1] + 0.6);
  return merge(
    [-1, 1].flatMap((side) => [
      // Feathered brown trousers, then bare yellow legs and feet.
      paintGradient(egg({ centre: [side * 0.14, -0.08, 0], radii: [0.1, 0.14, 0.1] }, 1), c.shade, c.body),
      part(cylinder(0.035, 0.04, 0.2, 6), c.feet, { p: [side * 0.14, sole + 0.14, 0.01] }),
      part(ball(1, 1), c.feet, { p: [side * 0.14, sole + 0.035, 0.05], s: [0.075, 0.035, 0.11] }),
    ]),
  );
}

/** The loose end of her scarf, streaming back from its knot (at the origin) along her side. */
function buildScarf(): THREE.BufferGeometry {
  return merge([
    part(ball(0.065, 0), c.scarf),
    part(
      tube(
        [
          { p: [0, 0, 0], r: 0.05 },
          { p: [0.06, -0.02, -0.2], r: 0.045 },
          { p: [0.12, 0.01, -0.42], r: 0.04 },
          { p: [0.16, -0.02, -0.6], r: 0.03 },
        ],
        6,
        3,
      ),
      c.scarf,
    ),
  ]);
}

export function buildSkyeAir(): SkyeAir {
  return { body: buildBody(), wing: buildWing(), legs: buildLegs(), scarf: buildScarf() };
}

let cached: SkyeAir | null = null;

/** Skye's flying pieces, built once and shared. */
export function getSkyeAir(): SkyeAir {
  cached ??= buildSkyeAir();
  return cached;
}
