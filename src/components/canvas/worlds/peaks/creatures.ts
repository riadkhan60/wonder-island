/**
 * The lambs of Lola's round-up, and the marmots who race Milo down the sled
 * run, on their sleds. Every model faces +z and stands, sits or slides on
 * y = 0. A lamb shows the colour of its pen from every side: a bell under
 * its chin, a collar round its neck and a bow on its head. A marmot wears a
 * bobble hat in its own colour and rides a sled to match, so a child can
 * call each one by name.
 */
import * as THREE from "three";
import type { Bell } from "@/game/logic/lambRoundUp";
import { SLED, type MarmotId } from "@/game/logic/sledRace";
import { SKYE_STAND } from "@/game/world/peaks/skyPath";
import { at, ball, box, cylinder, disc, dome, merge, paint, paintGradient, part, rod, torus, tube, turnTo, turned, type Vec3 } from "../../lib/geometry";
import { MILO } from "../../lib/palette";
import { LAMB, LAMB_BELLS, MARMOT, RACERS, SLED_TRIM } from "./palette";

/** Whoever rides a sled: Milo, or one of the marmots. */
export type Racer = keyof typeof RACERS;

const FORWARD = new THREE.Vector3(0, 0, 1);

/** An egg-shaped part: where its middle is, and how far it reaches each way. */
export interface Egg {
  centre: Vec3;
  radii: Vec3;
}

export const egg = ({ centre, radii }: Egg, detail = 2) => at(ball(1, detail), { p: centre, s: radii });

/** How far forward the skin of an egg comes at (x, y), from the front. */
export function skinZ({ centre, radii }: Egg, x: number, y: number): number {
  const across = (x - centre[0]) / radii[0];
  const up = (y - centre[1]) / radii[1];
  return centre[2] + radii[2] * Math.sqrt(Math.max(0, 1 - across * across - up * up));
}

/** Repaints the forward-facing skin of a painted part between two heights: a pale tummy whose edge is soft. */
function paintFront(geometry: THREE.BufferGeometry, color: string, facing: number, from: number, to: number): THREE.BufferGeometry {
  const positions = geometry.attributes.position;
  const normals = geometry.attributes.normal;
  const colors = geometry.attributes.color;
  const pale = new THREE.Color(color);
  for (let i = 0; i < positions.count; i++) {
    const y = positions.getY(i);
    if (normals.getZ(i) > facing && y >= from && y <= to) colors.setXYZ(i, pale.r, pale.g, pale.b);
  }
  return geometry;
}

/** Two dark eyes, each with a spark of light, looking out of the skin of `head` at height y. */
export function eyes(head: Egg, x: number, y: number, size: number): THREE.BufferGeometry[] {
  return [-1, 1].flatMap((side) => {
    const z = skinZ(head, side * x, y) - size * 0.3;
    return [
      part(ball(size, 1), MILO.eye, { p: [side * x, y, z], s: [1, 1.15, 0.8] }),
      part(ball(size * 0.36, 0), "#ffffff", { p: [side * x + size * 0.35, y + size * 0.4, z + size * 0.7] }),
    ];
  });
}

// ---------------------------------------------------------------------------
// The sleds
// ---------------------------------------------------------------------------

/** Where a rider sits on a sled: the top of its seat, and how far behind the sled's middle the rider's own middle is. */
export const SLED_SEAT = { y: 0.26, z: -0.12 } as const;

/**
 * Where each rider's hand on the +x side holds the sled's rope; the other
 * hand holds it at the same place on the other side (x < 0). A marmot holds
 * it in front of its tummy. Milo is rounder, and his arms are short, so his
 * rope comes up either side of his tummy instead.
 */
export const SLED_HANDS: Record<Racer, Vec3> = {
  milo: [0.27, 0.58, 0.22],
  barley: [0.15, 0.58, 0.2],
  bramble: [0.15, 0.58, 0.2],
  clover: [0.15, 0.58, 0.2],
};

/**
 * Skye in flight, built round the middle of her body: how far above her
 * perch that middle is as she stands on it, where Milo sits on her back, and
 * where his paw on the +x side holds the feathers at the bottom of her neck,
 * measured from that seat (his other paw holds the same place on her -x side).
 */
export const SKYE_AIR = { stand: SKYE_STAND, seat: [0, 0.34, -0.06] as Vec3, grip: [0.24, 0.22, 0.34] as Vec3 } as const;

/** How far out from the middle the runners and the slats' ends go. */
export const RUNNER_X = SLED.halfWidth - 0.11;
const SLAT_HALF = SLED.halfWidth - 0.07;
/** The slats across the seat: where each one's middle is along the sled, and how long each is, front to back. */
const SLATS = [-0.56, -0.36, -0.16, 0.04, 0.24, 0.44];
const SLAT_DEPTH = 0.17;
const SLAT_THICK = 0.05;
/** The bar across the front, between the tops of the runners' curls: the rope is tied to it. */
const FRONT_BAR = { y: 0.34, z: SLED.halfLength - 0.1 } as const;

/** A sled for `rider`, sliding towards +z: a seat of slats in their colour, on runners a shade darker that curl up at the front, with a rope to hold. */
export function buildSled(rider: Racer): THREE.BufferGeometry {
  const { color, dark } = RACERS[rider];
  const runner = (side: number) =>
    paint(
      tube(
        [
          { p: [side * RUNNER_X, 0.035, -SLED.halfLength + 0.06], r: 0.035 },
          { p: [side * RUNNER_X, 0.035, -0.2], r: 0.035 },
          { p: [side * RUNNER_X, 0.035, 0.3], r: 0.035 },
          { p: [side * RUNNER_X, 0.075, 0.53], r: 0.035 },
          { p: [side * RUNNER_X, 0.21, SLED.halfLength - 0.07], r: 0.033 },
          { p: [side * RUNNER_X, FRONT_BAR.y + 0.02, FRONT_BAR.z - 0.04], r: 0.03 },
        ],
        6,
        2,
      ),
      dark,
    );
  // Little posts hold the seat up off the runners.
  const posts = [-1, 1].flatMap((side) =>
    [-0.46, -0.02, 0.38].map((z) => paint(rod([side * RUNNER_X, 0.05, z], [side * RUNNER_X, SLED_SEAT.y - SLAT_THICK, z], 0.025, 4), dark)),
  );
  const slats = SLATS.map((z) =>
    paintGradient(at(box(SLAT_HALF * 2, SLAT_THICK, SLAT_DEPTH), { p: [0, SLED_SEAT.y - SLAT_THICK / 2, z] }), dark, color),
  );
  // A rail along each edge of the seat, and the bar across the front.
  const rails = [-1, 1].map((side) =>
    paint(rod([side * SLAT_HALF, SLED_SEAT.y + 0.01, SLATS[0] - SLAT_DEPTH / 2], [side * SLAT_HALF, SLED_SEAT.y + 0.01, SLATS[SLATS.length - 1] + SLAT_DEPTH / 2], 0.028, 6), dark),
  );
  const bar = paint(rod([-RUNNER_X, FRONT_BAR.y, FRONT_BAR.z], [RUNNER_X, FRONT_BAR.y, FRONT_BAR.z], 0.03, 6), dark);
  // The rope goes from one end of the bar up to the rider's hand, across to their other hand, and back down to the bar.
  // Between Milo's hands it dips forward, clear of his tummy.
  const [handX, handY, handZ] = SLED_HANDS[rider];
  const across: Vec3 = rider === "milo" ? [0, handY - 0.03, handZ + 0.1] : [0, handY + 0.02, handZ + 0.03];
  const rope = paint(
    tube(
      [
        { p: [-RUNNER_X + 0.04, FRONT_BAR.y, FRONT_BAR.z], r: 0.018 },
        { p: [-0.3, 0.47, 0.44], r: 0.018 },
        { p: [-handX, handY, handZ], r: 0.018 },
        { p: across, r: 0.018 },
        { p: [handX, handY, handZ], r: 0.018 },
        { p: [0.3, 0.47, 0.44], r: 0.018 },
        { p: [RUNNER_X - 0.04, FRONT_BAR.y, FRONT_BAR.z], r: 0.018 },
      ],
      5,
      3,
    ),
    SLED_TRIM.rope,
  );
  return merge([runner(-1), runner(1), ...posts, ...slats, ...rails, bar, rope]);
}

// ---------------------------------------------------------------------------
// The marmots
// ---------------------------------------------------------------------------

/**
 * A marmot sitting down, with its seat at the origin, facing +z: round and
 * golden, with a pale tummy and muzzle, two white front teeth, and a bobble
 * hat in its own colour. Its paws reach forward to hold on where `hold` says,
 * measured from its seat, the paw on the -x side at the same place across
 * from it: the rope of its sled, unless it is given something else to hold.
 */
export function buildMarmot(id: MarmotId, hold: Vec3 = [SLED_HANDS[id][0], SLED_HANDS[id][1] - SLED_SEAT.y, SLED_HANDS[id][2] - SLED_SEAT.z]): THREE.BufferGeometry {
  const { color, dark } = RACERS[id];
  const trunk: Egg = { centre: [0, 0.24, 0], radii: [0.22, 0.25, 0.19] };
  const head: Egg = { centre: [0, 0.6, 0.03], radii: [0.18, 0.16, 0.165] };
  const muzzle: Egg = { centre: [0, 0.545, 0.15], radii: [0.095, 0.07, 0.065] };
  const eyeY = 0.62;
  const brim = 0.705;
  // Where its paws hold on, measured from its seat.
  const hand = (side: number): Vec3 => [side * hold[0], hold[1], hold[2]];
  const arm = (side: number) => {
    const [x, y, z] = hand(side);
    return [
      paintGradient(
        tube(
          [
            { p: [side * 0.17, 0.37, 0.03], r: 0.055 },
            { p: [side * 0.19, 0.31, 0.15], r: 0.05 },
            { p: [x, y, z - 0.03], r: 0.042 },
          ],
          6,
          2,
        ),
        MARMOT.furShade,
        MARMOT.fur,
      ),
      part(ball(0.05, 1), MARMOT.paw, { p: [x, y, z], s: [1, 0.9, 1.1] }),
    ];
  };
  const ear = (side: number) => [
    part(ball(0.05, 1), MARMOT.furShade, { p: [side * 0.165, 0.665, 0.0], s: [1, 1, 0.55] }),
    part(ball(0.03, 0), MARMOT.earInside, { p: [side * 0.18, 0.66, 0.022], r: [0, side * 0.5, 0], s: [1, 1, 0.4] }),
  ];
  const cheek = (side: number) =>
    part(ball(0.04, 0), MARMOT.cheek, { p: [side * 0.12, 0.565, skinZ(head, 0.12, 0.565) - 0.012], r: [0, side * 0.6, 0], s: [1, 0.7, 0.35] });
  return merge([
    paintFront(paintGradient(egg(trunk), MARMOT.furShade, MARMOT.fur), MARMOT.belly, 0.55, 0.04, 0.42),
    // Its feet stick out in front of it, on the seat, and its short tail lies behind.
    part(ball(0.06, 0), MARMOT.paw, { p: [-0.1, 0.035, 0.2], s: [0.95, 0.6, 1.4] }),
    part(ball(0.06, 0), MARMOT.paw, { p: [0.1, 0.035, 0.2], s: [0.95, 0.6, 1.4] }),
    part(ball(0.07, 1), MARMOT.furShade, { p: [0, 0.06, -0.2], s: [0.9, 0.65, 1.6] }),
    ...arm(-1),
    ...arm(1),
    paintGradient(egg(head), MARMOT.furShade, MARMOT.fur),
    part(egg(muzzle, 1), MARMOT.muzzle),
    part(ball(0.028, 0), MARMOT.nose, { p: [0, 0.585, skinZ(muzzle, 0, 0.585)], s: [1.3, 0.9, 0.9] }),
    // Two white front teeth under its nose.
    part(box(0.028, 0.045, 0.014), MARMOT.teeth, { p: [-0.016, 0.49, 0.198] }),
    part(box(0.028, 0.045, 0.014), MARMOT.teeth, { p: [0.016, 0.49, 0.198] }),
    ...eyes(head, 0.075, eyeY, 0.03),
    cheek(-1),
    cheek(1),
    ...ear(-1),
    ...ear(1),
    // A bobble hat pulled down over the top of its head, with a band round it, a shade darker.
    part(dome(0.172, 12, 4), color, { p: [0, brim, 0.025], s: [1.02, 0.92, 1] }),
    part(torus(0.15, 0.035, 14, 4), dark, { p: [0, brim + 0.005, 0.025], r: [Math.PI / 2, 0, 0], s: [1.06, 1.08, 1] }),
    part(ball(0.055, 1), SLED_TRIM.bobble, { p: [0, brim + 0.17, 0.025] }),
  ]);
}

/** A marmot sitting on its sled, holding the rope. */
export function buildRacer(id: MarmotId): THREE.BufferGeometry {
  return merge([buildSled(id), buildMarmot(id).translate(0, SLED_SEAT.y, SLED_SEAT.z)]);
}

// ---------------------------------------------------------------------------
// The lambs
// ---------------------------------------------------------------------------

/** A little round bell, from its lip up to its top: its sides curve in and round over, rather than coming to a point. */
const BELL_OUTLINE: readonly (readonly [radius: number, height: number])[] = [
  [0.052, 0],
  [0.046, 0.016],
  [0.036, 0.04],
  [0.031, 0.058],
  [0.02, 0.072],
  [0, 0.077],
];

/** A lamb, standing, facing +z: a fluffy fleece on four taupe legs, with a collar, bell and bow in the colour of `bell`. */
export function buildLamb(bell: Bell): THREE.BufferGeometry {
  const ribbon = LAMB_BELLS[bell];
  const head: Egg = { centre: [0, 0.64, 0.25], radii: [0.12, 0.12, 0.13] };
  const eyeY = 0.665;
  // Puffs of wool all over its back, its sides, its rump and its chest.
  const puffs: [Vec3, number][] = [
    [[0, 0.6, -0.02], 0.12],
    [[0, 0.6, -0.2], 0.12],
    [[-0.17, 0.5, 0.04], 0.11],
    [[0.17, 0.5, 0.04], 0.11],
    [[-0.17, 0.49, -0.17], 0.11],
    [[0.17, 0.49, -0.17], 0.11],
    [[0, 0.47, -0.27], 0.11],
    [[0, 0.43, 0.15], 0.1],
  ];
  // Open-ended: the top of each leg is inside the fleece, its foot inside the hoof, and the hoof's sole on the ground.
  const leg = (x: number, z: number) => [
    part(cylinder(0.05, 0.045, 0.28, 5, true), LAMB.face, { p: [x, 0.2, z] }),
    part(cylinder(0.055, 0.058, 0.06, 5, true), LAMB.hoof, { p: [x, 0.03, z] }),
  ];
  const ear = (side: number) => [
    part(ball(0.055, 0), LAMB.face, { p: [side * 0.155, 0.65, 0.2], r: [0, 0, -side * 0.35], s: [1.8, 0.55, 1] }),
    part(ball(0.035, 0), LAMB.earInside, { p: [side * 0.16, 0.649, 0.222], r: [0, 0, -side * 0.35], s: [1.6, 0.4, 0.5] }),
  ];
  const cheek = (side: number) =>
    part(ball(0.03, 0), LAMB.cheek, { p: [side * 0.085, 0.61, skinZ(head, 0.085, 0.61) - 0.008], r: [0, side * 0.6, 0], s: [1, 0.7, 0.4] });
  // The collar goes round its neck, square to it.
  const neck = new THREE.Vector3(0, 0.785, 0.62).normalize();
  // The bell's rounded top touches the front of the collar.
  const bellLip = 0.466 - BELL_OUTLINE[BELL_OUTLINE.length - 1][1];
  // The bow is tied on the top of its head, tipped back so that it shows to anyone behind.
  const bowAt: Vec3 = [0, 0.8, 0.12];
  const loop = (side: number) =>
    part(ball(0.05, 0), ribbon.bell, { p: [bowAt[0] + side * 0.065, bowAt[1], bowAt[2]], r: [-0.5, 0, side * 0.35], s: [1.5, 0.9, 0.5] });
  return merge([
    part(at(ball(1, 2), { p: [0, 0.44, -0.04], s: [0.23, 0.19, 0.27] }), LAMB.woolShade),
    ...puffs.map(([p, r]) => part(ball(r, 1), LAMB.wool, { p })),
    part(ball(0.075, 0), LAMB.wool, { p: [0, 0.5, -0.33] }),
    ...leg(-0.11, 0.13),
    ...leg(0.11, 0.13),
    ...leg(-0.11, -0.17),
    ...leg(0.11, -0.17),
    part(egg(head), LAMB.face),
    // A tuft of wool on top of its head.
    part(ball(0.085, 1), LAMB.wool, { p: [0, 0.745, 0.21] }),
    part(ball(0.05, 0), LAMB.wool, { p: [0, 0.72, 0.29] }),
    ...ear(-1),
    ...ear(1),
    ...eyes(head, 0.055, eyeY, 0.024),
    part(ball(0.02, 0), LAMB.nose, { p: [0, 0.615, skinZ(head, 0, 0.615) - 0.004], s: [1.4, 0.8, 0.6] }),
    cheek(-1),
    cheek(1),
    // Its collar, spun so that one of its corners is right at the front, under its chin, where the bell hangs from it.
    part(torus(0.115, 0.022, 10, 3), ribbon.shade, { p: [0, 0.54, 0.17], r: turnTo(neck, FORWARD, Math.PI / 10) }),
    part(turned(BELL_OUTLINE, 8), ribbon.bell, { p: [0, bellLip, 0.265] }),
    part(at(disc(0.048, 8), { r: [Math.PI, 0, 0] }), ribbon.shade, { p: [0, bellLip + 0.003, 0.265] }),
    part(ball(0.018, 0), ribbon.shade, { p: [0, bellLip - 0.004, 0.265] }),
    loop(-1),
    loop(1),
    part(ball(0.03, 0), ribbon.shade, { p: bowAt }),
  ]);
}
