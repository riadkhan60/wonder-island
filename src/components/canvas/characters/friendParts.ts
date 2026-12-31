/**
 * The animal friends of every world as painted geometries. Like Milo, each
 * one is modelled facing +z with its feet on the origin, and the parts that
 * move on their own (eyes, wings or arms) are kept separate.
 */
import * as THREE from "three";
import type { LittleKind, Species } from "@/game/world/types";
import {
  at,
  ball,
  box,
  capsule,
  cone,
  cylinder,
  disc,
  dome,
  extrude,
  heartShape,
  merge,
  mirrored,
  moonShape,
  paint,
  paintFaces,
  paintGradient,
  part,
  tube,
  turned,
  rod,
  sheet,
  skin,
  softBox,
  starShape,
  torus,
  turnTo,
  unmarked,
  type TubeJoint,
  type Vec3,
} from "../lib/geometry";
import { type ColoursOf, FRIENDS, MILO, WOOD } from "../lib/palette";
import { blob, egg, type Egg, lookingOut, lyingOn, patch, type PatchLook, type Place, placeAt, skinZ, towards } from "./eggs";
import { littleEyes, softLeg } from "./littleParts";
import { buildDeer, buildFawn, buildFerret, buildHorse, buildMagpie, buildMoose, buildPorcupine, buildRooster } from "./railwayFriends";
import { buildAlbatross, buildFlamingo, buildHeron, buildLobster, buildManatee, buildPuffin, buildPuffling, buildSeal } from "./harbourFriends";
import { GARDEN_FRIENDS, buildBuglet } from "./gardenFriends";
import { buildJoey, cityFriends } from "./cityFriends";
import { CASTLE_FRIENDS_BY_ANIMAL, buildDragonet } from "./castleFriends";
import { AIRFIELD_FRIENDS_BY_ANIMAL, buildGlider } from "./airfieldFriends";
import { FUNFAIR_FRIENDS, buildBatling } from "./funfairFriends";

export { egg, skinZ, type Egg };

const EYE = MILO.eye;

/** A pale tummy, or a bib: an oval painted on the front of a body, `wide` and `high` either way from (0, y). */
const tummy = (on: Egg, y: number, wide: number, high: number, color: string) => patch(on, placeAt(on, 0, y), wide, high, color, { sides: 20, rings: 4 });

export interface FriendModel {
  /** Everything that does not move on its own. */
  body: THREE.BufferGeometry;
  /** Both eyes, centred on the eye line so they can squash shut to blink. */
  eyes: THREE.BufferGeometry;
  /** The left wing or arm, hanging from its shoulder at the origin. The right one is its mirror image. */
  arm: THREE.BufferGeometry;
  /** Something to stand on (Olive's perch), or null. */
  base: THREE.BufferGeometry | null;
  /** Height of the top of the base; the friend stands on it. */
  lift: number;
  rig: {
    eyes: Vec3;
    armLeft: Vec3;
    armRight: Vec3;
  };
  /** Height of the top of the head above the feet. */
  height: number;
  /** How far the wings or arms sit from the body when resting, in radians. */
  armRest: number;
  /** Radius of the space the friend takes up on the ground. */
  radius: number;
  /** How far a friend who floats in the water bobs up and down. Friends who stand on the ground leave it out. */
  hover?: number;
}

export function eyePair(spread: number, forward: number, radius: number): THREE.BufferGeometry {
  const shine = radius * 0.36;
  return merge([
    part(ball(radius, 2), EYE, { p: [-spread, 0, forward], s: [1, 1.15, 0.55] }),
    part(ball(radius, 2), EYE, { p: [spread, 0, forward], s: [1, 1.15, 0.55] }),
    part(ball(shine, 1), "#ffffff", { p: [-spread + radius * 0.3, radius * 0.45, forward + radius * 0.45] }),
    part(ball(shine, 1), "#ffffff", { p: [spread + radius * 0.3, radius * 0.45, forward + radius * 0.45] }),
  ]);
}

// ---------------------------------------------------------------------------
// Olive the Owl: round, lavender, and perched on a little log
// ---------------------------------------------------------------------------

function buildOwl(): FriendModel {
  const c = FRIENDS.owl;
  const trunk = blob(0.5, { p: [0, 0.56, 0], s: [1, 1.12, 0.92] });
  const marks: [x: number, y: number][] = [[-0.13, 0.48], [0.13, 0.48], [0, 0.39], [-0.13, 0.3], [0.13, 0.3]];

  const body = merge([
    paintGradient(egg(trunk, 3), c.wing, c.body),
    tummy(trunk, 0.37, 0.36, 0.32, c.belly),
    ...marks.map(([x, y]) => lyingOn(trunk, x, y, 0.06, c.wing, { high: 0.42, sides: 8, proud: 0.014 })),
    // Big pale discs around the eyes.
    lookingOut(trunk, blob(0.21, { p: [-0.17, 0.82, 0.35], s: [1, 1, 0.38] }), c.belly),
    lookingOut(trunk, blob(0.21, { p: [0.17, 0.82, 0.35], s: [1, 1, 0.38] }), c.belly),
    // Beak and feathery ear tufts.
    part(cone(0.07, 0.15, 8), c.beak, { p: [0, 0.72, 0.45], r: [Math.PI / 2 + 0.55, 0, 0] }),
    part(cone(0.1, 0.26, 8), c.wing, { p: [-0.27, 1.1, 0.02], r: [0, 0, 0.5] }),
    part(cone(0.1, 0.26, 8), c.wing, { p: [0.27, 1.1, 0.02], r: [0, 0, -0.5] }),
    part(ball(0.09, 1), c.feet, { p: [-0.15, 0.04, 0.22], s: [1, 0.55, 1.5] }),
    part(ball(0.09, 1), c.feet, { p: [0.15, 0.04, 0.22], s: [1, 0.55, 1.5] }),
  ]);

  const arm = merge([part(ball(0.2, 2), c.wing, { p: [-0.04, -0.25, 0], s: [0.42, 1.5, 0.95] })]);

  const base = merge([
    paintGradient(at(cylinder(0.44, 0.5, 0.5, 14), { p: [0, 0.25, 0] }), WOOD.trunkDark, WOOD.trunk),
    part(disc(0.4, 14), WOOD.plank, { p: [0, 0.503, 0] }),
    part(torus(0.24, 0.02, 14, 4), WOOD.plankDark, { p: [0, 0.506, 0], r: [Math.PI / 2, 0, 0] }),
    part(torus(0.11, 0.018, 10, 4), WOOD.plankDark, { p: [0, 0.506, 0], r: [Math.PI / 2, 0, 0] }),
  ]);

  return {
    body,
    eyes: eyePair(0.17, 0.44, 0.085),
    arm,
    base,
    lift: 0.5,
    rig: { eyes: [0, 0.82, 0], armLeft: [-0.47, 0.8, 0.02], armRight: [0.47, 0.8, 0.02] },
    height: 1.25,
    armRest: 0.12,
    radius: 0.6,
  };
}

// ---------------------------------------------------------------------------
// Dottie the Duck: white, with a pink bow
// ---------------------------------------------------------------------------

function buildDuck(): FriendModel {
  const c = FRIENDS.duck;
  const head = blob(0.3, { p: [0, 0.96, 0.22] });
  const body = merge([
    paintGradient(at(ball(0.42, 3), { p: [0, 0.42, -0.05], s: [0.95, 0.9, 1.25] }), c.wing, c.body),
    part(cone(0.16, 0.32, 8), c.body, { p: [0, 0.62, -0.55], r: [-0.9, 0, 0] }),
    part(cylinder(0.17, 0.22, 0.34, 10), c.body, { p: [0, 0.72, 0.15], r: [0.2, 0, 0] }),
    part(egg(head, 3), c.body),
    // A flat, friendly bill.
    part(ball(0.13, 2), c.beak, { p: [0, 0.9, 0.5], s: [1.15, 0.5, 1.25] }),
    lyingOn(head, -0.2, 0.87, 0.07, "#ffc9d9"),
    lyingOn(head, 0.2, 0.87, 0.07, "#ffc9d9"),
    // Bow.
    part(ball(0.1, 1), c.bow, { p: [-0.11, 1.27, 0.2], s: [1.2, 0.9, 0.55] }),
    part(ball(0.1, 1), c.bow, { p: [0.11, 1.27, 0.2], s: [1.2, 0.9, 0.55] }),
    part(ball(0.055, 1), "#ff6f9f", { p: [0, 1.26, 0.22] }),
    part(ball(0.1, 1), c.feet, { p: [-0.15, 0.035, 0.12], s: [1.2, 0.35, 1.6] }),
    part(ball(0.1, 1), c.feet, { p: [0.15, 0.035, 0.12], s: [1.2, 0.35, 1.6] }),
  ]);

  const arm = merge([part(ball(0.2, 2), c.wing, { p: [-0.02, -0.1, -0.16], s: [0.35, 0.85, 1.5] })]);

  return {
    body,
    eyes: eyePair(0.14, 0.265, 0.055),
    arm,
    base: null,
    lift: 0,
    rig: { eyes: [0, 1.0, 0.22], armLeft: [-0.39, 0.56, 0.05], armRight: [0.39, 0.56, 0.05] },
    height: 1.36,
    armRest: 0.1,
    radius: 0.55,
  };
}

// ---------------------------------------------------------------------------
// Bruno the Bear: big, brown and gentle, with a blue scarf
// ---------------------------------------------------------------------------

function buildBear(): FriendModel {
  const c = FRIENDS.bear;
  const trunk = blob(0.62, { p: [0, 0.74, 0], s: [1, 1.1, 0.92] });
  const head = blob(0.46, { p: [0, 1.6, 0.04], s: [1.08, 0.95, 0.98] });
  /** A short, sturdy leg with a pale paw pad, a round ear and a rosy cheek. */
  const side = (x: number): THREE.BufferGeometry[] => {
    const leg = blob(0.24, { p: [x * 0.3, 0.16, 0.14], s: [1, 0.7, 1.3] });
    const ear = blob(0.17, { p: [x * 0.36, 1.98, 0], s: [1, 1, 0.6] });
    return [
      part(egg(leg, 2), c.body),
      lookingOut(leg, blob(0.1, { p: [x * 0.3, 0.15, 0.42], s: [1, 0.85, 0.4] }), c.belly, { sides: 12 }),
      part(egg(ear, 2), c.body),
      lookingOut(ear, blob(0.1, { p: [x * 0.36, 1.98, 0.07], s: [1, 1, 0.5] }), c.ear, { sides: 12 }),
      lyingOn(head, x * 0.31, 1.5, 0.08, "#f2a88a"),
    ];
  };
  const body = merge([
    paintGradient(egg(trunk, 3), c.ear, c.body),
    tummy(trunk, 0.66, 0.38, 0.44, c.belly),
    part(ball(0.13, 1), c.body, { p: [0, 0.5, -0.56] }),
    paintGradient(egg(head, 3), c.ear, c.body),
    ...side(-1),
    ...side(1),
    lookingOut(head, blob(0.2, { p: [0, 1.5, 0.4], s: [1.1, 0.8, 0.8] }), c.belly),
    part(ball(0.07, 1), c.nose, { p: [0, 1.57, 0.56], s: [1.3, 0.9, 0.8] }),
    part(torus(0.05, 0.012, 8, 4, Math.PI), c.nose, { p: [0, 1.48, 0.553], r: [0, 0, Math.PI] }),
    // Scarf.
    part(torus(0.34, 0.085, 16, 6), c.scarf, { p: [0, 1.25, 0.02], r: [Math.PI / 2, 0, 0] }),
    part(ball(0.09, 1), c.scarf, { p: [0.17, 1.2, 0.34] }),
    part(softBox(0.15, 0.3, 0.06, 0.025, 1), "#4fb2f5", { p: [0.2, 1.04, 0.39], r: [0.16, 0, -0.2] }),
  ]);

  const paw = blob(0.15, { p: [0, -0.5, 0.02] });
  const arm = merge([
    part(capsule(0.14, 0.34, 8, 3), c.body, { p: [0, -0.26, 0] }),
    part(egg(paw, 1), c.body),
    lookingOut(paw, blob(0.075, { p: [0, -0.52, 0.15], s: [1, 1, 0.4] }), c.belly, { sides: 10, proud: 0.01 }),
  ]);

  return {
    body,
    eyes: eyePair(0.17, 0.445, 0.052),
    arm,
    base: null,
    lift: 0,
    rig: { eyes: [0, 1.66, 0], armLeft: [-0.6, 1.12, 0.04], armRight: [0.6, 1.12, 0.04] },
    height: 2.15,
    armRest: 0.22,
    radius: 0.75,
  };
}

// ---------------------------------------------------------------------------
// Penny the Penguin: a blue egg of a bird in a pink bobble hat
// ---------------------------------------------------------------------------

export function buildPenguin(c: ColoursOf<"penguin"> = FRIENDS.penguin): FriendModel {
  const trunk = blob(0.48, { p: [0, 0.62, 0], s: [1, 1.28, 0.95] });
  const face = (side: number): THREE.BufferGeometry[] => [
    lookingOut(trunk, blob(0.17, { p: [side * 0.13, 0.9, 0.335], s: [1, 1, 0.45] }), c.belly),
    lyingOn(trunk, side * 0.25, 0.8, 0.06, c.cheek, { proud: 0.012 }),
  ];
  const body = merge([
    paintGradient(egg(trunk, 3), c.wing, c.body),
    // White tummy, and a white heart of a face under a blue hood.
    tummy(trunk, 0.41, 0.35, 0.36, c.belly),
    ...face(-1),
    ...face(1),
    part(cone(0.075, 0.17, 8), c.beak, { p: [0, 0.8, 0.46], r: [Math.PI / 2, 0, 0], s: [1.2, 1, 0.7] }),
    part(ball(0.11, 1), c.feet, { p: [-0.17, 0.035, 0.22], s: [1.2, 0.35, 1.6] }),
    part(ball(0.11, 1), c.feet, { p: [0.17, 0.035, 0.22], s: [1.2, 0.35, 1.6] }),
    // A woolly hat with a bobble on top.
    part(dome(0.34, 12, 5), c.hat, { p: [0, 1.07, 0], s: [1, 0.95, 1] }),
    part(torus(0.335, 0.065, 16, 6), c.hatTrim, { p: [0, 1.08, 0], r: [Math.PI / 2, 0, 0] }),
    part(ball(0.1, 1), c.hatTrim, { p: [0, 1.44, 0] }),
  ]);

  const arm = merge([part(ball(0.2, 2), c.wing, { p: [-0.03, -0.27, 0], s: [0.3, 1.5, 0.8] })]);

  return {
    body,
    eyes: eyePair(0.13, 0.41, 0.055),
    arm,
    base: null,
    lift: 0,
    rig: { eyes: [0, 0.92, 0], armLeft: [-0.44, 0.84, 0], armRight: [0.44, 0.84, 0] },
    height: 1.54,
    armRest: 0.14,
    radius: 0.58,
  };
}

// ---------------------------------------------------------------------------
// Finn the Fox: orange and clever, with a mint scarf and a bushy tail
// ---------------------------------------------------------------------------

/** A round hand in a colour of its own on an arm `wrist` thick, its middle at `y` from the shoulder. It ends in a cuff just outside the arm and has the arm's eight sides, so the line between the two is even. */
function handOn(y: number, radius: number, wrist: number, color: string): THREE.BufferGeometry {
  const ball = [[0, -1], [0.5, -0.87], [0.87, -0.5], [1, 0], [0.94, 0.34]].map(([wide, high]) => [wide * radius, high * radius] as const);
  return part(turned([...ball, [wrist + 0.003, Math.sqrt(radius * radius - wrist * wrist)]], 8), color, { p: [0, y, 0] });
}

function buildFox(): FriendModel {
  const c = FRIENDS.fox;
  const trunk = blob(0.42, { p: [0, 0.56, 0], s: [1, 1.22, 0.9] });
  const head = blob(0.4, { p: [0, 1.3, 0.05], s: [1.15, 0.92, 1] });
  /** One big ear: orange, with a cream inside and a dark tip. `side` is -1 for his left. */
  const ear = (side: number): THREE.BufferGeometry[] => [
    part(cone(0.16, 0.38, 8), c.body, { p: [side * 0.27, 1.74, 0.02], r: [0, 0, -side * 0.3], s: [1, 1, 0.55] }),
    part(cone(0.1, 0.25, 8), c.cream, { p: [side * 0.265, 1.71, 0.055], r: [0, 0, -side * 0.3], s: [1, 1, 0.5] }),
    part(cone(0.067, 0.157, 8), c.paw, { p: [side * 0.304, 1.85, 0.02], r: [0, 0, -side * 0.3], s: [1, 1, 0.55] }),
  ];
  /** A foot in a dark sock. */
  const foot = (side: number): THREE.BufferGeometry[] => {
    const own = blob(0.17, { p: [side * 0.22, 0.12, 0.2], s: [1, 0.7, 1.4] });
    return [part(egg(own, 2), c.body), lookingOut(own, blob(0.09, { p: [side * 0.22, 0.09, 0.4], s: [1.1, 0.8, 0.7] }), c.paw, { sides: 12 })];
  };
  const cheek = (side: number) => lookingOut(head, blob(0.2, { p: [side * 0.22, 1.2, 0.26], s: [1.1, 0.8, 0.7] }), c.cream);
  /** The tail curls up behind him and out to one side, so it shows from the front. */
  const tail = blob(0.25, { p: [0, 0, 0], s: [0.9, 1.5, 0.9] });
  const tailPlace = (piece: THREE.BufferGeometry) => at(piece, { p: [0.285, 0.525, -0.35], r: [-0.21, 0, -0.46] });

  const body = merge([
    paintGradient(egg(trunk, 3), c.shade, c.body),
    tummy(trunk, 0.56, 0.26, 0.32, c.cream),
    ...foot(-1),
    ...foot(1),
    // Tail, with a cream tip.
    paintGradient(tailPlace(egg(tail, 2)), c.shade, c.body),
    tailPlace(lookingOut(tail, blob(0.19, { p: [0, 0.3, 0], s: [0.9, 1.15, 0.9] }), c.cream)),
    // Head, with fluffy cream cheeks and a pointed muzzle.
    paintGradient(egg(head, 3), c.shade, c.body),
    cheek(-1),
    cheek(1),
    lookingOut(head, blob(0.17, { p: [0, 1.2, 0.42], s: [1.1, 0.8, 0.9] }), c.cream),
    part(ball(0.055, 1), c.nose, { p: [0, 1.25, 0.57], s: [1.3, 0.9, 0.8] }),
    part(torus(0.045, 0.011, 8, 4, Math.PI), c.nose, { p: [0, 1.17, 0.565], r: [0, 0, Math.PI] }),
    ...ear(-1),
    ...ear(1),
    // Scarf.
    part(torus(0.27, 0.085, 16, 6), c.scarf, { p: [0, 0.99, 0.02], r: [Math.PI / 2, 0, 0] }),
    part(ball(0.09, 1), c.scarf, { p: [-0.15, 0.95, 0.32] }),
    part(softBox(0.15, 0.3, 0.06, 0.025, 1), c.scarfDark, { p: [-0.17, 0.78, 0.37], r: [-0.12, 0, 0.15] }),
  ]);

  const arm = merge([part(capsule(0.1, 0.32, 8, 3), c.body, { p: [0, -0.24, 0] }), handOn(-0.46, 0.115, 0.1, c.paw)]);

  return {
    body,
    eyes: eyePair(0.16, 0.425, 0.05),
    arm,
    base: null,
    lift: 0,
    rig: { eyes: [0, 1.36, 0], armLeft: [-0.38, 0.9, 0.03], armRight: [0.38, 0.9, 0.03] },
    height: 1.9,
    armRest: 0.2,
    radius: 0.66,
  };
}

// ---------------------------------------------------------------------------
// Wally the Walrus: big and round, with two tusks and a yellow rain hat
// ---------------------------------------------------------------------------

function buildWalrus(): FriendModel {
  const c = FRIENDS.walrus;
  const trunk = blob(0.72, { p: [0, 0.7, -0.05], s: [1, 0.98, 0.95] });
  const head = blob(0.46, { p: [0, 1.52, 0.12], s: [1.1, 0.95, 1] });
  /** A whiskery pad on one side of the muzzle, with a tusk hanging below it. */
  const muzzle = (side: number): THREE.BufferGeometry[] => [
    lookingOut(head, blob(0.2, { p: [side * 0.15, 1.38, 0.5], s: [1.05, 0.85, 0.75] }), c.muzzle),
    part(ball(0.017, 1), c.shade, { p: [side * 0.11, 1.41, 0.645] }),
    part(ball(0.017, 1), c.shade, { p: [side * 0.2, 1.42, 0.641] }),
    part(ball(0.017, 1), c.shade, { p: [side * 0.16, 1.33, 0.643] }),
    part(cone(0.055, 0.3, 8), c.tusk, { p: [side * 0.13, 1.19, 0.6], r: [Math.PI - 0.15, 0, 0] }),
  ];

  const body = merge([
    paintGradient(egg(trunk, 3), c.shade, c.body),
    tummy(trunk, 0.63, 0.5, 0.43, c.muzzle),
    // Tail flippers, splayed out in front of him from under his tummy.
    part(ball(0.2, 1), c.shade, { p: [-0.335, 0.06, 0.43], r: [0, -0.35, 0], s: [1.1, 0.3, 1.65] }),
    part(ball(0.2, 1), c.shade, { p: [0.335, 0.06, 0.43], r: [0, 0.35, 0], s: [1.1, 0.3, 1.65] }),
    // Head.
    paintGradient(egg(head, 3), c.shade, c.body),
    ...muzzle(-1),
    ...muzzle(1),
    part(ball(0.075, 1), c.nose, { p: [0, 1.47, 0.6], s: [1.3, 0.9, 0.8] }),
    lyingOn(head, -0.36, 1.45, 0.08, "#f2a88a"),
    lyingOn(head, 0.36, 1.45, 0.08, "#f2a88a"),
    // A fisherman's rain hat: short brim at the front, long flap at the back, and a band round the crown that lies on the brim.
    part(dome(0.4, 12, 5), c.hat, { p: [0, 1.885, 0.08], r: [-0.12, 0, 0], s: [1.05, 0.69, 1.05] }),
    part(cylinder(1, 1, 0.05, 18), c.hat, { p: [0, 1.876, -0.075], r: [-0.12, 0, 0], s: [0.6, 1, 0.675] }),
    part(torus(0.415, 0.035, 16, 5), c.hatBand, { p: [0, 1.935, 0.08], r: [Math.PI / 2 - 0.12, 0, 0] }),
  ]);

  const arm = merge([part(ball(0.22, 2), c.shade, { p: [-0.03, -0.3, 0.02], s: [0.4, 1.5, 0.9] })]);

  return {
    body,
    eyes: eyePair(0.19, 0.54, 0.05),
    arm,
    base: null,
    lift: 0,
    rig: { eyes: [0, 1.62, 0], armLeft: [-0.66, 1.0, 0.05], armRight: [0.66, 1.0, 0.05] },
    height: 2.16,
    armRest: 0.2,
    radius: 0.85,
  };
}

// ---------------------------------------------------------------------------
// Tilly the Turtle: mint green, with a honey shell and a flower behind her ear
// ---------------------------------------------------------------------------

function buildTurtle(): FriendModel {
  const c = FRIENDS.turtle;
  const shell: Egg = { centre: [0, 0.72, -0.16], radii: [0.58, 0.59, 0.42] };
  const plate: Egg = { centre: [0, 0.7, 0.08], radii: [0.46, 0.5, 0.3] };
  const head = blob(0.37, { p: [0, 1.5, 0.14], s: [1.08, 0.94, 1] });
  // The shell is turned on a lathe, with as many sides as its rim, so that the two meet in an even line. Under her tummy plate nobody sees how coarse it is.
  const halfRound = [180, 130, 110, 90, 72, 54, 36, 18, 0].map((degrees) => (degrees * Math.PI) / 180).map((turn) => [Math.sin(turn), Math.cos(turn)] as const);
  const shellShape = at(turned(halfRound, 20), { p: shell.centre, r: [-Math.PI / 2, 0, 0], s: [shell.radii[0], shell.radii[2], shell.radii[1]] });
  /** A lighter plate on the back of the shell. */
  const scute = (x: number, y: number, size: number): THREE.BufferGeometry => {
    // The back of the shell at that spot.
    const z = 2 * shell.centre[2] - skinZ(shell, x, y);
    return lookingOut(shell, blob(size, { p: [x, y, z + 0.015], r: [(y - 0.72) * 0.9, -x * 1.1, 0], s: [1, 1, 0.3] }), c.scute, { sides: 12, rings: 3 });
  };
  /** A flower with five round petals, facing along `normal`. */
  const flower = (centre: Vec3, normal: Vec3): THREE.BufferGeometry[] => {
    const n = new THREE.Vector3(...normal).normalize();
    const u = new THREE.Vector3(0, 1, 0).cross(n).normalize();
    const v = n.clone().cross(u);
    const petals: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 5; i++) {
      const angle = (i / 5) * Math.PI * 2;
      const p = new THREE.Vector3(...centre)
        .addScaledVector(u, Math.cos(angle) * 0.1)
        .addScaledVector(v, Math.sin(angle) * 0.1);
      petals.push(part(ball(0.078, 1), c.flower, { p: [p.x, p.y, p.z] }));
    }
    const heart = new THREE.Vector3(...centre).addScaledVector(n, 0.05);
    petals.push(part(ball(0.055, 1), c.flowerHeart, { p: [heart.x, heart.y, heart.z] }));
    return petals;
  };

  const body = merge([
    // The shell, a rim all the way round it, and a creamy tummy plate.
    paintGradient(shellShape, c.shellShade, c.shell),
    scute(0, 1.0, 0.15),
    scute(-0.28, 0.8, 0.14),
    scute(0.28, 0.8, 0.14),
    scute(-0.19, 0.48, 0.13),
    scute(0.19, 0.48, 0.13),
    part(torus(0.53, 0.075, 20, 6), c.scute, { p: [0, 0.72, -0.03], s: [1, 1.02, 1] }),
    lookingOut(shell, plate, c.belly, { sides: 20 }),
    // Short legs and a little tail.
    paintGradient(at(ball(0.2, 2), { p: [-0.27, 0.13, 0.16], s: [1, 0.68, 1.35] }), c.shade, c.skin),
    paintGradient(at(ball(0.2, 2), { p: [0.27, 0.13, 0.16], s: [1, 0.68, 1.35] }), c.shade, c.skin),
    part(cone(0.075, 0.22, 6), c.skin, { p: [0, 0.23, -0.475], r: [-Math.PI / 2 - 0.3, 0, 0] }),
    // Neck and head.
    lookingOut([shell, plate], { centre: [0, 1.24, 0.09], radii: [0.2, 0.3, 0.2] }, c.skin, { proud: 0.012 }),
    paintGradient(egg(head, 3), c.shade, c.skin),
    lyingOn(head, -0.27, 1.41, 0.07, c.cheek),
    lyingOn(head, 0.27, 1.41, 0.07, c.cheek),
    part(torus(0.07, 0.014, 8, 4, Math.PI), EYE, { p: [0, 1.41, 0.478], r: [0.3, 0, Math.PI] }),
    part(ball(0.013, 1), EYE, { p: [-0.04, 1.5, 0.508] }),
    part(ball(0.013, 1), EYE, { p: [0.04, 1.5, 0.508] }),
    ...flower([0.25, 1.8, 0.2], [0.55, 0.7, 0.45]),
  ]);

  // Flippers.
  const arm = merge([paintGradient(at(ball(0.2, 2), { p: [-0.03, -0.3, 0.03], s: [0.42, 1.5, 0.95] }), c.shade, c.skin)]);

  return {
    body,
    eyes: eyePair(0.16, 0.462, 0.052),
    arm,
    base: null,
    lift: 0,
    rig: { eyes: [0, 1.57, 0], armLeft: [-0.52, 1.0, 0.08], armRight: [0.52, 1.0, 0.08] },
    height: 1.88,
    armRest: 0.24,
    radius: 0.72,
  };
}

// ---------------------------------------------------------------------------
// Coral the Crab: wide and coral red, with eyes on stalks and two big claws
// ---------------------------------------------------------------------------

function buildCrab(): FriendModel {
  const c = FRIENDS.crab;
  const trunk = blob(0.56, { p: [0, 0.56, 0], s: [1.28, 0.8, 0.95] });
  /** A walking leg: out from the side of the shell and down to the sand. */
  const leg = (side: number, z: number): THREE.BufferGeometry[] => {
    const knee: Vec3 = [side * 0.86, 0.36, z * 1.3];
    return [
      paintGradient(rod([side * 0.58, 0.42, z], knee, 0.06, 6), c.leg, c.body),
      part(ball(0.07, 1), c.leg, { p: knee }),
      part(rod(knee, [side * 0.98, 0.02, z * 1.7], 0.05, 6), c.leg),
    ];
  };
  /** An eye on a stalk; the dark of the eye is drawn separately, so it can blink. */
  const stalk = (side: number): THREE.BufferGeometry[] => [
    part(cylinder(0.05, 0.065, 0.3, 7), c.body, { p: [side * 0.21, 1.02, 0.06] }),
    part(ball(0.135, 2), c.eyeWhite, { p: [side * 0.21, 1.2, 0.08] }),
  ];

  const body = merge([
    paintGradient(egg(trunk, 3), c.shade, c.body),
    tummy(trunk, 0.285, 0.5, 0.2, c.belly),
    ...leg(-1, -0.2),
    ...leg(-1, 0.02),
    ...leg(-1, 0.24),
    ...leg(1, -0.2),
    ...leg(1, 0.02),
    ...leg(1, 0.24),
    ...stalk(-1),
    ...stalk(1),
    // A big smile over her tummy, rosy cheeks, and a starfish for a hair clip.
    part(torus(0.11, 0.018, 10, 4, Math.PI), EYE, { p: [0, 0.6, 0.527], r: [0.06, 0, Math.PI] }),
    lyingOn(trunk, -0.36, 0.6, 0.085, c.cheek),
    lyingOn(trunk, 0.36, 0.6, 0.085, c.cheek),
    part(extrude(starShape(0.13, 0.065), 0.04, 0.02, 2), c.star, { p: [0.46, 0.9, 0.19], r: [-0.75, 0.3, -0.5] }),
  ]);

  // A claw on a short arm. The pincer's small finger is on the inside.
  const arm = merge([
    part(capsule(0.075, 0.2, 8, 3), c.body, { p: [0, -0.18, 0] }),
    paintGradient(at(ball(0.21, 2), { p: [0, -0.52, 0.03], s: [0.85, 1.3, 0.72] }), c.body, c.shade),
    part(ball(0.11, 1), c.shade, { p: [0.15, -0.6, 0.03], r: [0, 0, 0.5], s: [0.6, 1.5, 0.65] }),
  ]);

  return {
    body,
    eyes: eyePair(0.21, 0.125, 0.06),
    arm,
    base: null,
    lift: 0,
    rig: { eyes: [0, 1.2, 0.08], armLeft: [-0.68, 0.74, 0.14], armRight: [0.68, 0.74, 0.14] },
    height: 1.36,
    armRest: 0.6,
    radius: 0.85,
  };
}

// ---------------------------------------------------------------------------
// Mango the Monkey: cocoa brown, with big round ears, a curly tail and a flower garland
// ---------------------------------------------------------------------------

function buildMonkey(): FriendModel {
  const c = FRIENDS.monkey;
  const trunk = blob(0.42, { p: [0, 0.58, 0], s: [1, 1.2, 0.9] });
  const head = blob(0.42, { p: [0, 1.32, 0.04], s: [1.1, 0.95, 1] });
  const muzzle = blob(0.25, { p: [0, 1.2, 0.35], s: [1, 0.7, 0.72] });
  const ear = (side: number): THREE.BufferGeometry[] => {
    const own = blob(0.18, { p: [side * 0.49, 1.36, 0], s: [1, 1, 0.5] });
    return [part(egg(own, 2), c.fur), lookingOut(own, blob(0.11, { p: [side * 0.5, 1.36, 0.06], s: [1, 1, 0.45] }), c.cream, { sides: 14 })];
  };
  /** The pale patch round an eye, and a rosy cheek half on his muzzle. */
  const face = (side: number): THREE.BufferGeometry[] => [
    lookingOut(head, blob(0.2, { p: [side * 0.15, 1.4, 0.3], s: [1, 1.05, 0.85] }), c.cream),
    lookingOut([head, muzzle], blob(0.07, { p: [side * 0.25, 1.22, 0.4], r: [0, side * 0.6, 0], s: [1, 0.7, 0.45] }), c.cheek, { sides: 14, rings: 4, proud: 0.012 }),
  ];
  /** The curl of his tail: most of a hoop, round at its end. */
  const curl = Array.from({ length: 8 }, (_, i): TubeJoint => {
    const turn = (i / 7) * Math.PI * 1.45;
    return { p: [Math.cos(turn) * 0.3, Math.sin(turn) * 0.3, 0], r: 0.055 };
  });
  // A garland of flowers round the neck.
  const garland: THREE.BufferGeometry[] = [];
  const blooms = [c.leiPink, c.leiYellow, c.leiWhite];
  for (let i = 0; i < 11; i++) {
    const angle = (i / 11) * Math.PI * 2;
    // It hangs lower at the front.
    const y = 0.99 - Math.max(0, Math.cos(angle)) * 0.09;
    garland.push(part(ball(0.075, 1), blooms[i % blooms.length], { p: [Math.sin(angle) * 0.32, y, Math.cos(angle) * 0.3 + 0.02] }));
  }

  const body = merge([
    paintGradient(egg(trunk, 3), c.shade, c.fur),
    tummy(trunk, 0.52, 0.258, 0.334, c.cream),
    // Feet like hands.
    part(ball(0.17, 2), c.cream, { p: [-0.23, 0.1, 0.22], s: [1, 0.6, 1.45] }),
    part(ball(0.17, 2), c.cream, { p: [0.23, 0.1, 0.22], s: [1, 0.6, 1.45] }),
    // The tail comes up behind him and curls over to one side.
    part(tube(curl, 6, 2), c.fur, { p: [0.5, 0.6, -0.26], r: [0, -0.5, -0.9] }),
    // Head, ears, and a cream face.
    paintGradient(egg(head, 3), c.shade, c.fur),
    ...ear(-1),
    ...ear(1),
    ...face(-1),
    ...face(1),
    lookingOut(head, muzzle, c.cream, { sides: 20 }),
    part(ball(0.016, 1), c.nose, { p: [-0.035, 1.25, 0.522] }),
    part(ball(0.016, 1), c.nose, { p: [0.035, 1.25, 0.522] }),
    part(torus(0.085, 0.014, 10, 4, Math.PI), c.nose, { p: [0, 1.19, 0.52], r: [0.2, 0, Math.PI] }),
    // A tuft of hair.
    part(cone(0.07, 0.2, 6), c.fur, { p: [0.02, 1.76, 0.06], r: [0.2, 0, -0.25] }),
    part(cone(0.06, 0.16, 6), c.fur, { p: [-0.08, 1.74, 0.05], r: [0.15, 0, 0.3] }),
    ...garland,
  ]);

  // Long arms with cream hands.
  const arm = merge([part(capsule(0.085, 0.42, 8, 3), c.fur, { p: [0, -0.28, 0] }), handOn(-0.56, 0.115, 0.085, c.cream)]);

  return {
    body,
    eyes: eyePair(0.15, 0.464, 0.05),
    arm,
    base: null,
    lift: 0,
    rig: { eyes: [0, 1.41, 0], armLeft: [-0.4, 0.9, 0.03], armRight: [0.4, 0.9, 0.03] },
    height: 1.86,
    armRest: 0.2,
    radius: 0.66,
  };
}

// ---------------------------------------------------------------------------
// Prickles, for Hattie the Hedgehog and her hoglets
// ---------------------------------------------------------------------------

/** Where a point is, measured from the middle of an egg: under 1 is inside it, 1 is on its skin. */
function reachIn({ centre, radii }: Egg, point: THREE.Vector3): number {
  return Math.hypot((point.x - centre[0]) / radii[0], (point.y - centre[1]) / radii[1], (point.z - centre[2]) / radii[2]);
}

/** Directions spread evenly over a ball, the same on the left as on the right. */
function evenDirections(count: number): THREE.Vector3[] {
  const golden = Math.PI * (3 - Math.sqrt(5));
  const directions: THREE.Vector3[] = [];
  for (let i = 0; i < count; i++) {
    const y = 1 - ((i + 0.5) / count) * 2;
    const ring = Math.sqrt(1 - y * y);
    const x = Math.cos(golden * i) * ring;
    const z = Math.sin(golden * i) * ring;
    // One down the middle, or one on the right with its mirror image on the left.
    if (Math.abs(x) < 0.07) directions.push(new THREE.Vector3(0, y, z).normalize());
    else if (x > 0) directions.push(new THREE.Vector3(x, y, z), new THREE.Vector3(-x, y, z));
  }
  return directions;
}

interface PrickleStyle {
  /** About how many there would be if the whole coat were covered. */
  count: number;
  radius: number;
  length: number;
  sides: number;
  /** Prickles lean this way: up and back, like hair that has been combed. */
  sweep: Vec3;
  foot: string;
  tip: string;
}

const UP = new THREE.Vector3(0, 1, 0);
const NO_SCALE = new THREE.Vector3(1, 1, 1);

/** Prickles all over a coat, except where `bare` says a face, an arm or the ground is in the way. */
function prickles(coat: Egg, style: PrickleStyle, bare: (foot: THREE.Vector3) => boolean): THREE.BufferGeometry[] {
  const sweep = new THREE.Vector3(...style.sweep);
  const spikes: THREE.BufferGeometry[] = [];
  for (const d of evenDirections(style.count)) {
    const foot = new THREE.Vector3(
      coat.centre[0] + d.x * coat.radii[0],
      coat.centre[1] + d.y * coat.radii[1],
      coat.centre[2] + d.z * coat.radii[2],
    );
    if (bare(foot)) continue;
    // Straight out of the coat, then combed back.
    const out = new THREE.Vector3(d.x / coat.radii[0], d.y / coat.radii[1], d.z / coat.radii[2]).normalize().add(sweep).normalize();
    // No two neighbours are quite the same length, but left and right match.
    const length = style.length * (0.85 + 0.3 * (Math.abs(d.y * 7.3 + d.z * 3.1) % 1));
    const spike = paintGradient(cylinder(0, style.radius, length, style.sides, true), style.foot, style.tip);
    // Its foot is a little way inside the coat, so no gap shows.
    const middle = foot.addScaledVector(out, length / 2 - style.radius * 0.5);
    spikes.push(spike.applyMatrix4(new THREE.Matrix4().compose(middle, new THREE.Quaternion().setFromUnitVectors(UP, out), NO_SCALE)));
  }
  return spikes;
}

// ---------------------------------------------------------------------------
// Hattie the Hedgehog: round and prickly, with an apple she is carrying home
// ---------------------------------------------------------------------------

function buildHedgehog(): FriendModel {
  const c = FRIENDS.hedgehog;
  const coat: Egg = { centre: [0, 0.62, -0.1], radii: [0.56, 0.63, 0.52] };
  const face: Egg = { centre: [0, 0.56, 0.16], radii: [0.45, 0.5, 0.4] };
  const shoulder: Vec3 = [0.45, 0.7, 0.22];
  /** Little ears peep out where her face meets her prickles. */
  const ear = (side: number): THREE.BufferGeometry[] => {
    const own = blob(0.1, { p: [side * 0.28, 0.97, 0.27], s: [1, 1, 0.5] });
    return [part(egg(own, 1), c.faceShade), lookingOut(own, blob(0.06, { p: [side * 0.28, 0.965, 0.305], s: [1, 1, 0.4] }), c.earInside, { sides: 10 })];
  };
  /** The apple sits on top of her, where her prickles hold it. */
  const apple: Vec3 = [0.13, 1.38, -0.12];

  const spikes = prickles(
    coat,
    { count: 170, radius: 0.07, length: 0.24, sides: 5, sweep: [0, 0.25, -0.3], foot: c.spike, tip: c.spikeTip },
    (foot) =>
      // None in the ground, in her face, where her arms hang, or under the apple.
      foot.y < 0.16 ||
      reachIn(face, foot) < 1.12 ||
      (Math.hypot(Math.abs(foot.x) - shoulder[0], foot.z - shoulder[2]) < 0.2 && foot.y > 0.3 && foot.y < shoulder[1] + 0.12) ||
      (Math.hypot(foot.x - apple[0], foot.z - apple[2]) < 0.17 && foot.y > 1),
  );

  const body = merge([
    paintGradient(egg(coat, 3), c.coatShade, c.coat),
    ...spikes,
    // Her face and tummy are one soft, bare egg.
    paintGradient(lookingOut(coat, face, c.face, { sides: 24, rings: 6 }), c.faceShade, c.face),
    lookingOut(face, { centre: [0, 0.34, 0.2], radii: [0.35, 0.28, 0.37] }, c.belly, { sides: 20, proud: 0.013 }),
    ...ear(-1),
    ...ear(1),
    // A pointed snout, turned up a little, with a round nose on the end.
    at(paintGradient(cone(0.15, 0.3, 16), c.face, c.faceShade), { p: [0, 0.71, 0.62], r: [Math.PI / 2 - 0.18, 0, 0] }),
    part(ball(0.055, 1), c.nose, { p: [0, 0.745, 0.765], s: [1.1, 0.95, 0.9] }),
    lyingOn(face, -0.29, 0.7, 0.075, c.cheek, { proud: 0.013 }),
    lyingOn(face, 0.29, 0.7, 0.075, c.cheek, { proud: 0.013 }),
    part(ball(0.13, 1), c.paw, { p: [-0.2, 0.06, 0.36], s: [1, 0.5, 1.4] }),
    part(ball(0.13, 1), c.paw, { p: [0.2, 0.06, 0.36], s: [1, 0.5, 1.4] }),
    // The apple, with its stalk and a leaf.
    paintGradient(at(ball(0.15, 2), { p: apple, s: [1, 0.92, 1] }), c.appleShade, c.apple),
    part(cylinder(0.012, 0.016, 0.09, 5), c.stalk, { p: [apple[0] + 0.005, apple[1] + 0.165, apple[2]], r: [0, 0, -0.2] }),
    part(ball(0.06, 1), c.leaf, { p: [apple[0] + 0.065, apple[1] + 0.165, apple[2]], r: [0, 0, 0.35], s: [1.3, 0.25, 0.7] }),
  ]);

  // Short arms with round hands.
  const arm = merge([
    part(capsule(0.07, 0.16, 8, 3), c.paw, { p: [0, -0.13, 0] }),
    part(ball(0.085, 1), c.paw, { p: [0, -0.28, 0.01] }),
  ]);

  return {
    body,
    eyes: eyePair(0.17, 0.43, 0.056),
    arm,
    base: null,
    lift: 0,
    rig: { eyes: [0, 0.88, 0], armLeft: [-shoulder[0], shoulder[1], shoulder[2]], armRight: shoulder },
    height: 1.55,
    armRest: 0.3,
    radius: 0.64,
  };
}

// ---------------------------------------------------------------------------
// Sadie the Squirrel: russet, with an acorn cap for a hat and a tail taller than she is
// ---------------------------------------------------------------------------

function buildSquirrel(): FriendModel {
  const c = FRIENDS.squirrel;
  const trunk = blob(0.38, { p: [0, 0.52, 0], s: [1, 1.22, 0.9] });
  const head = blob(0.38, { p: [0, 1.2, 0.05], s: [1.12, 0.94, 1] });
  /** A pointed ear with a tuft on its tip. */
  const ear = (side: number): THREE.BufferGeometry[] => [
    part(cone(0.12, 0.3, 8), c.fur, { p: [side * 0.26, 1.62, 0.02], r: [0, 0, -side * 0.28], s: [1, 1, 0.55] }),
    part(cone(0.07, 0.19, 8), c.earInside, { p: [side * 0.255, 1.6, 0.055], r: [0, 0, -side * 0.28], s: [1, 1, 0.5] }),
    part(cone(0.039, 0.212, 8), c.shade, { p: [side * 0.306, 1.78, 0.02], r: [0, 0, -side * 0.28], s: [1, 1, 0.58] }),
  ];
  /** A long foot with dark toes. */
  const foot = (side: number): THREE.BufferGeometry[] => {
    const own = blob(0.16, { p: [side * 0.2, 0.1, 0.2], s: [1, 0.62, 1.5] });
    return [part(egg(own, 2), c.fur), lookingOut(own, blob(0.08, { p: [side * 0.2, 0.08, 0.42], s: [1.1, 0.8, 0.7] }), c.paw, { sides: 12 })];
  };
  /** A chubby cream cheek with a rosy one on it. */
  const cheek = (side: number): THREE.BufferGeometry[] => {
    const chubby = blob(0.19, { p: [side * 0.2, 1.1, 0.25], s: [1.1, 0.85, 0.75] });
    return [lookingOut(head, chubby, c.cream), lyingOn(chubby, side * 0.3, 1.12, 0.065, c.cheek, { proud: 0.012 })];
  };
  // The tail stands up behind her like a question mark, and leans out to one side so it shows from the front.
  const tail = [
    blob(0.19, { p: [0.14, 0.34, -0.36] }),
    blob(0.25, { p: [0.24, 0.66, -0.52] }),
    blob(0.29, { p: [0.33, 1.0, -0.58] }),
    blob(0.3, { p: [0.4, 1.36, -0.52] }),
  ];
  // An acorn's cap for a hat, worn a little crooked.
  const cap = [
    part(dome(0.21, 12, 4), c.cap, { s: [1, 0.78, 1] }),
    part(torus(0.21, 0.04, 14, 5), c.capRim, { r: [Math.PI / 2, 0, 0] }),
    part(cylinder(0.022, 0.03, 0.11, 6), c.capRim, { p: [0, 0.2, 0] }),
  ].map((piece) => at(piece, { p: [-0.07, 1.515, 0.04], r: [0.1, 0, 0.2] }));

  const body = merge([
    paintGradient(egg(trunk, 3), c.shade, c.fur),
    tummy(trunk, 0.52, 0.24, 0.326, c.cream),
    ...foot(-1),
    ...foot(1),
    // Each round of her tail looks out of the one below it.
    ...tail.map((own, i) => paintGradient(i === 0 ? egg(own, 2) : lookingOut(tail[i - 1], own, c.tail, { rings: 6 }), c.tailShade, c.tail)),
    lookingOut(tail[3], blob(0.25, { p: [0.43, 1.66, -0.38] }), c.tailTip, { rings: 6 }),
    // Head, with chubby cream cheeks, a little muzzle and two front teeth.
    paintGradient(egg(head, 3), c.shade, c.fur),
    ...cheek(-1),
    ...cheek(1),
    lookingOut(head, blob(0.14, { p: [0, 1.12, 0.38], s: [1.1, 0.8, 0.85] }), c.cream),
    part(ball(0.045, 1), c.nose, { p: [0, 1.18, 0.495], s: [1.3, 0.9, 0.8] }),
    part(torus(0.04, 0.011, 8, 4, Math.PI), c.nose, { p: [0, 1.1, 0.49], r: [0, 0, Math.PI] }),
    part(box(0.056, 0.05, 0.02), c.tooth, { p: [0, 1.045, 0.476] }),
    ...ear(-1),
    ...ear(1),
    ...cap,
  ]);

  const arm = merge([part(capsule(0.085, 0.28, 8, 3), c.fur, { p: [0, -0.21, 0] }), handOn(-0.41, 0.1, 0.085, c.paw)]);

  return {
    body,
    eyes: eyePair(0.155, 0.39, 0.052),
    arm,
    base: null,
    lift: 0,
    rig: { eyes: [0, 1.27, 0], armLeft: [-0.34, 0.84, 0.04], armRight: [0.34, 0.84, 0.04] },
    height: 1.9,
    armRest: 0.2,
    radius: 0.62,
  };
}

// ---------------------------------------------------------------------------
// Rosie the Raccoon: grey, with a mask, a ringed tail and a pink neckerchief
// ---------------------------------------------------------------------------

export function buildRaccoon(c: ColoursOf<"raccoon"> = FRIENDS.raccoon): FriendModel {
  const trunk = blob(0.44, { p: [0, 0.58, 0], s: [1, 1.2, 0.92] });
  const head = blob(0.41, { p: [0, 1.34, 0.05], s: [1.16, 0.92, 1] });
  const ear = (side: number): THREE.BufferGeometry[] => {
    const own = blob(0.15, { p: [side * 0.33, 1.7, 0], s: [1, 1.05, 0.5] });
    return [part(egg(own, 2), c.fur), lookingOut(own, blob(0.09, { p: [side * 0.33, 1.69, 0.05], s: [1, 1.05, 0.45] }), c.earInside, { sides: 14 })];
  };
  /** The soft point of her cheek fur: a cone that touches the fluff all round, so that the one runs into the other. */
  const point = (fluff: Egg, side: number): THREE.BufferGeometry => {
    const out = new THREE.Vector3(side * 0.89, -0.4, -0.2).normalize();
    const [tip, foot] = [1.39, 1 / 1.39];
    const own = at(cone(Math.sqrt(1 - foot * foot), tip - foot, 10), { p: out.clone().multiplyScalar((tip + foot) / 2).toArray(), r: turnTo(out, UP) });
    return part(own, c.light, { p: fluff.centre, s: fluff.radii });
  };
  /** One side of her face: the dark patch round the eye, a white brow over it, and fluffy white cheek fur with a rosy cheek on it. */
  const cheek = (side: number): THREE.BufferGeometry[] => {
    const fluff = blob(0.2, { p: [side * 0.26, 1.2, 0.24], s: [1.1, 0.75, 0.7] });
    return [
      lookingOut(head, blob(0.17, { p: [side * 0.2, 1.39, 0.385], r: [-0.15, side * 0.4, -side * 0.25], s: [1.3, 0.72, 0.42] }), c.mask, { rings: 3 }),
      lookingOut(head, blob(0.14, { p: [side * 0.18, 1.55, 0.325], r: [-0.5, side * 0.4, -side * 0.1], s: [1.25, 0.4, 0.4] }), c.light, { sides: 14, rings: 3 }),
      lookingOut(head, fluff, c.light),
      point(fluff, side),
      lyingOn(fluff, side * 0.35, 1.18, 0.065, c.cheek, { proud: 0.012 }),
    ];
  };
  // Dark rings and light ones take turns along the tail, which curls up beside her.
  const tail = [
    blob(0.18, { p: [0.22, 0.31, -0.37] }),
    blob(0.21, { p: [0.42, 0.45, -0.43] }),
    blob(0.22, { p: [0.57, 0.67, -0.44] }),
    blob(0.21, { p: [0.65, 0.91, -0.41] }),
    blob(0.17, { p: [0.66, 1.13, -0.36] }),
  ];

  const body = merge([
    paintGradient(egg(trunk, 3), c.shade, c.fur),
    tummy(trunk, 0.53, 0.235, 0.349, c.light),
    // Dark little feet.
    part(ball(0.17, 1), c.paw, { p: [-0.23, 0.11, 0.2], s: [1, 0.65, 1.4] }),
    part(ball(0.17, 1), c.paw, { p: [0.23, 0.11, 0.2], s: [1, 0.65, 1.4] }),
    ...tail.map((own, i) => {
      const color = i % 2 === 0 ? c.tailLight : c.ring;
      return i === 0 ? part(egg(own, 2), color) : lookingOut(tail[i - 1], own, color, { rings: 4 });
    }),
    // Head.
    paintGradient(egg(head, 3), c.shade, c.fur),
    ...cheek(-1),
    ...cheek(1),
    // The mask runs across the bridge of her nose, above a white muzzle.
    lookingOut(head, blob(0.1, { p: [0, 1.385, 0.43], s: [1.2, 0.7, 0.42] }), c.mask, { sides: 12 }),
    lookingOut(head, blob(0.19, { p: [0, 1.2, 0.38], s: [1.15, 0.8, 0.9] }), c.light),
    part(ball(0.055, 1), c.nose, { p: [0, 1.27, 0.545], s: [1.3, 0.9, 0.8] }),
    part(torus(0.045, 0.011, 8, 4, Math.PI), c.nose, { p: [0, 1.185, 0.548], r: [0, 0, Math.PI] }),
    ...ear(-1),
    ...ear(1),
    // A neckerchief, knotted at the front.
    part(torus(0.28, 0.075, 16, 6), c.scarf, { p: [0, 1.02, 0.02], r: [Math.PI / 2, 0, 0] }),
    part(cone(0.24, 0.32, 3), c.scarf, { p: [0, 0.85, 0.36], r: [Math.PI - 0.46, 0, 0], s: [1, 1, 0.3] }),
    part(ball(0.07, 0), c.scarfDark, { p: [0, 0.99, 0.34] }),
  ]);

  const arm = merge([part(capsule(0.1, 0.32, 8, 3), c.fur, { p: [0, -0.24, 0] }), handOn(-0.46, 0.115, 0.1, c.paw)]);

  return {
    body,
    eyes: eyePair(0.18, 0.456, 0.055),
    arm,
    base: null,
    lift: 0,
    rig: { eyes: [0, 1.4, 0], armLeft: [-0.4, 0.94, 0.03], armRight: [0.4, 0.94, 0.03] },
    height: 1.86,
    armRest: 0.2,
    radius: 0.68,
  };
}

// ---------------------------------------------------------------------------
// The dinosaurs of Dino Valley: big, round and gentle. All but Rory stand on
// four stout legs, and their front legs do the waving.
// ---------------------------------------------------------------------------

/** How high the skin of an egg is at (x, z): where plates, knobs and spots sit. */
function skinY({ centre, radii }: Egg, x: number, z: number): number {
  const inside = 1 - ((x - centre[0]) / radii[0]) ** 2 - ((z - centre[2]) / radii[2]) ** 2;
  return centre[1] + radii[1] * Math.sqrt(Math.max(0, inside));
}

/** A round spot lying on the back of an egg, above (x, z), however steep its skin is there. */
function backSpot(on: Egg, x: number, z: number, size: number, color: string, sides = 12): THREE.BufferGeometry {
  const { centre, radii } = on;
  const { p, n } = towards(on, new THREE.Vector3((x - centre[0]) / radii[0], (skinY(on, x, z) - centre[1]) / radii[1], (z - centre[2]) / radii[2]));
  return lookingOut(on, blob(size, { p: p.toArray(), r: turnTo(n, UP), s: [1, 0.35, 1] }), color, { sides, rings: 3 });
}

/** Three pale toes at the front of a round foot. */
function toes(x: number, z: number, footRadius: number, color: string): THREE.BufferGeometry[] {
  return [-1, 0, 1].map((i) =>
    part(ball(footRadius * 0.3, 0), color, {
      p: [x + i * footRadius * 0.55, footRadius * 0.27, z + footRadius * (0.8 - Math.abs(i) * 0.14)],
    }),
  );
}

/** A stout front leg hanging from its shoulder, toes and all: what a dinosaur on four legs waves with. */
function frontLeg(length: number, radius: number, skin: string, shade: string, toe: string): THREE.BufferGeometry {
  return merge([
    paintGradient(at(capsule(radius, Math.max(0.01, length - radius * 2), 10, 4), { p: [0, -length / 2, 0] }), shade, skin),
    ...toes(0, 0, radius, toe).map((piece) => piece.translate(0, -length, 0)),
  ]);
}

/** A hind leg: a round thigh that goes down into a foot with three toes. */
function hindLeg(side: number, z: number, radius: number, height: number, skin: string, shade: string, toe: string): THREE.BufferGeometry[] {
  return [
    paintGradient(at(ball(1, 2), { p: [side, height / 2, z], s: [radius, height / 2, radius * 1.1] }), shade, skin),
    ...toes(side, z, radius, toe),
  ];
}

/** A smile, two nostrils and two rosy cheeks on the front of a face. */
function dinoFace(face: Egg, y: number, smile: number, cheek: string): THREE.BufferGeometry[] {
  const front = (x: number, at: number) => skinZ(face, x, at);
  const cheekX = face.radii[0] * 0.66;
  return [
    part(torus(smile, 0.016, 10, 4, Math.PI), EYE, { p: [0, y, front(0, y - smile * 0.5) + 0.004], r: [0.25, 0, Math.PI] }),
    part(ball(0.018, 0), EYE, { p: [-smile * 0.45, y + smile * 1.15, front(smile * 0.45, y + smile * 1.15)] }),
    part(ball(0.018, 0), EYE, { p: [smile * 0.45, y + smile * 1.15, front(smile * 0.45, y + smile * 1.15)] }),
    lyingOn(face, -cheekX, y + 0.03, 0.075, cheek),
    lyingOn(face, cheekX, y + 0.03, 0.075, cheek),
  ];
}

/** The top of a model, to the nearest centimetre: where the sign over a friend's head floats. */
export function topOf(body: THREE.BufferGeometry): number {
  body.computeBoundingBox();
  return Math.round(body.boundingBox!.max.y * 100) / 100;
}

/** A flower with five round petals, facing along `normal`. */
function bloom(centre: Vec3, normal: Vec3, size: number, petal: string, heart: string): THREE.BufferGeometry[] {
  const n = new THREE.Vector3(...normal).normalize();
  const u = new THREE.Vector3(0, 1, 0).cross(n).normalize();
  const v = n.clone().cross(u);
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 5; i++) {
    const angle = (i / 5) * Math.PI * 2;
    const p = new THREE.Vector3(...centre).addScaledVector(u, Math.cos(angle) * size).addScaledVector(v, Math.sin(angle) * size);
    parts.push(part(ball(size * 0.78, 1), petal, { p: [p.x, p.y, p.z] }));
  }
  const middle = new THREE.Vector3(...centre).addScaledVector(n, size * 0.5);
  parts.push(part(ball(size * 0.55, 1), heart, { p: [middle.x, middle.y, middle.z] }));
  return parts;
}

// ---------------------------------------------------------------------------
// Tessa the Triceratops: coral pink, with a wide frill, three horns and a bow
// ---------------------------------------------------------------------------

function buildTriceratops(): FriendModel {
  const c = FRIENDS.triceratops;
  const trunk: Egg = { centre: [0, 0.72, -0.22], radii: [0.6, 0.5, 0.78] };
  const head: Egg = { centre: [0, 1.0, 0.56], radii: [0.44, 0.4, 0.44] };
  // The frill stands up behind her head like a big round collar, leaning back a little.
  const frill: Egg = { centre: [0, 0, 0], radii: [0.64, 0.64, 0.12] };
  const frillLean = -0.32;
  const frillAt: Vec3 = [0, 1.34, 0.3];
  const onFrill = (x: number, y: number, z: number): Vec3 => [
    frillAt[0] + x,
    frillAt[1] + y * Math.cos(frillLean) - z * Math.sin(frillLean),
    frillAt[2] + y * Math.sin(frillLean) + z * Math.cos(frillLean),
  ];
  const scallops: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 9; i++) {
    const angle = -0.25 + (i / 8) * (Math.PI + 0.5);
    scallops.push(part(ball(0.085, 1), c.frillSpot, { p: onFrill(Math.cos(angle) * 0.6, Math.sin(angle) * 0.6, 0.02) }));
  }
  /** A horn that grows out of her face and points forward and up. */
  const horn = (x: number, y: number, radius: number, length: number, tip: number): THREE.BufferGeometry => {
    const z = skinZ(head, x, y);
    return paintGradient(
      at(cone(radius, length, 10), { p: [x, y + Math.cos(tip) * length * 0.4, z + Math.sin(tip) * length * 0.4], r: [tip, 0, 0] }),
      c.frillSpot,
      c.horn,
    );
  };
  const eyeY = 1.06;
  const eyeX = 0.2;

  const body = merge([
    paintGradient(egg(trunk, 3), c.shade, c.skin),
    lookingOut(trunk, { centre: [0, 0.52, 0.1], radii: [0.46, 0.3, 0.46] }, c.belly, { sides: 20 }),
    ...hindLeg(-0.4, -0.62, 0.21, 0.62, c.skin, c.shade, c.toe),
    ...hindLeg(0.4, -0.62, 0.21, 0.62, c.skin, c.shade, c.toe),
    // A short tail that curls round to her side.
    paintGradient(
      tube([
        { p: [0.06, 0.68, -0.78], r: 0.26 },
        { p: [0.4, 0.52, -0.96], r: 0.18 },
        { p: [0.68, 0.42, -0.76], r: 0.11 },
        { p: [0.76, 0.38, -0.5], r: 0.05 },
      ]),
      c.shade,
      c.skin,
    ),
    // The frill: a paler middle, and a row of round studs along its edge.
    paintGradient(at(egg(frill, 3), { p: frillAt, r: [frillLean, 0, 0] }), c.shade, c.skin),
    at(lookingOut(frill, { centre: [0, 0.02, 0.07], radii: [0.5, 0.5, 0.08] }, c.frill, { sides: 24 }), { p: frillAt, r: [frillLean, 0, 0] }),
    ...scallops,
    paintGradient(egg(head, 3), c.shade, c.skin),
    // A beak like a parrot's, and a horn on her nose.
    paintGradient(at(cone(0.21, 0.34, 10), { p: [0, 0.84, 0.92], r: [Math.PI / 2 + 0.42, 0, 0], s: [1, 1, 0.8] }), c.beak, c.frillSpot),
    horn(0, 1.02, 0.08, 0.24, 0.75),
    // Two long horns over her eyes.
    horn(-0.2, 1.3, 0.09, 0.5, 0.95),
    horn(0.2, 1.3, 0.09, 0.5, 0.95),
    ...dinoFace(head, 0.86, 0.085, c.cheek).slice(3),
    // A bow on the edge of her frill.
    part(ball(0.12, 1), c.bow, { p: onFrill(0.3, 0.6, 0.1), r: [0, 0, 0.5], s: [1.25, 0.8, 0.5] }),
    part(ball(0.12, 1), c.bow, { p: onFrill(0.52, 0.42, 0.1), r: [0, 0, 0.5], s: [1.25, 0.8, 0.5] }),
    part(ball(0.07, 1), c.bowDark, { p: onFrill(0.41, 0.51, 0.13) }),
  ]);

  return {
    body,
    eyes: eyePair(eyeX, skinZ(head, eyeX, eyeY) - 0.012, 0.06),
    arm: frontLeg(0.6, 0.19, c.skin, c.shade, c.toe),
    base: null,
    lift: 0,
    rig: { eyes: [0, eyeY, 0], armLeft: [-0.4, 0.6, 0.26], armRight: [0.4, 0.6, 0.26] },
    height: topOf(body),
    armRest: 0.08,
    radius: 0.9,
  };
}

// ---------------------------------------------------------------------------
// Stella the Stegosaurus: lilac, with two rows of sunny plates and a flower
// ---------------------------------------------------------------------------

const PLATE_OUTLINE = [
  [0.08, 0],
  [0.21, 0.22],
  [0.1, 0.42],
  [0, 0.5],
] as const;

function buildStegosaurus(): FriendModel {
  const c = FRIENDS.stegosaurus;
  const trunk: Egg = { centre: [0, 0.84, -0.2], radii: [0.56, 0.6, 0.82] };
  const head: Egg = { centre: [0, 0.9, 0.7], radii: [0.37, 0.34, 0.4] };
  const snout: Egg = { centre: [0, 0.8, 0.98], radii: [0.24, 0.19, 0.2] };
  // Two rows of pointed plates run along her back and lean apart like a V, so they show from the front and from the side.
  const plates: THREE.BufferGeometry[] = [];
  const row: [z: number, size: number][] = [
    [0.38, 0.56],
    [0.1, 0.84],
    [-0.2, 1],
    [-0.5, 0.84],
    [-0.78, 0.56],
  ];
  for (const [z, size] of row) {
    for (const side of [-1, 1]) {
      // The rows take turns: a plate on one side stands between two on the other.
      const along = z - (side === 1 ? 0.14 : 0);
      const x = side * 0.17;
      const y = skinY(trunk, x, along) - 0.06;
      // A plate is a plump kite: narrow at the foot, widest a little way up, with a blunt point on top.
      const plate = at(turned(PLATE_OUTLINE, 8), { s: [0.42, 1, 1] });
      plates.push(paintGradient(at(plate, { p: [x, y, along], r: [0, side * 0.25, -side * 0.42], s: size }), c.plate, c.plateTip));
    }
  }
  /** A blunt little spike that stands out of her tail, up and to one side: its middle is `off` from the middle of the tail. */
  const spike = (tail: Vec3, side: number, off: number): THREE.BufferGeometry => {
    const out = new THREE.Vector3(side * 0.74, 0.6, side * -0.28).normalize();
    return part(cone(0.05, 0.15, 8), c.spike, { p: new THREE.Vector3(...tail).addScaledVector(out, off).toArray(), r: turnTo(out, UP) });
  };
  const eyeY = 0.98;
  const eyeX = 0.17;

  const body = merge([
    paintGradient(egg(trunk, 3), c.shade, c.skin),
    lookingOut(trunk, { centre: [0, 0.56, 0.08], radii: [0.44, 0.3, 0.5] }, c.belly, { sides: 20 }),
    ...hindLeg(-0.37, -0.62, 0.21, 0.66, c.skin, c.shade, c.toe),
    ...hindLeg(0.37, -0.62, 0.21, 0.66, c.skin, c.shade, c.toe),
    // The tail swings round to her side, with two pairs of little spikes on its end.
    paintGradient(
      tube([
        { p: [0.06, 0.76, -0.8], r: 0.28 },
        { p: [0.42, 0.58, -0.98], r: 0.19 },
        { p: [0.68, 0.48, -0.78], r: 0.12 },
        { p: [0.78, 0.44, -0.52], r: 0.08 },
      ]),
      c.shade,
      c.skin,
    ),
    ...[-1, 1].flatMap((side) => [spike([0.72, 0.465, -0.68], side, 0.14), spike([0.775, 0.442, -0.53], side, 0.12)]),
    ...plates,
    paintGradient(egg(head, 3), c.shade, c.skin),
    lookingOut(head, snout, c.skin),
    ...dinoFace(snout, 0.78, 0.075, c.cheek).slice(0, 3),
    ...dinoFace(head, 0.8, 0.075, c.cheek).slice(3),
    ...bloom([0.24, 1.2, 0.74], [0.5, 0.75, 0.5], 0.085, c.flower, c.flowerHeart),
  ]);

  return {
    body,
    eyes: eyePair(eyeX, skinZ(head, eyeX, eyeY) - 0.008, 0.056),
    arm: frontLeg(0.58, 0.18, c.skin, c.shade, c.toe),
    base: null,
    lift: 0,
    rig: { eyes: [0, eyeY, 0], armLeft: [-0.38, 0.58, 0.28], armRight: [0.38, 0.58, 0.28] },
    height: topOf(body),
    armRest: 0.08,
    radius: 0.9,
  };
}

// ---------------------------------------------------------------------------
// Rory the Rex: green, up on two big feet, with a huge smile and two tiny arms
// ---------------------------------------------------------------------------

function buildTrex(): FriendModel {
  const c = FRIENDS.trex;
  const trunk: Egg = { centre: [0, 0.95, -0.06], radii: [0.6, 0.74, 0.56] };
  const head: Egg = { centre: [0, 1.98, 0.16], radii: [0.5, 0.42, 0.52] };
  const snout: Egg = { centre: [0, 1.84, 0.56], radii: [0.4, 0.25, 0.42] };
  const foot = (side: number): THREE.BufferGeometry[] => [
    paintGradient(at(ball(1, 2), { p: [side * 0.42, 0.44, -0.02], s: [0.27, 0.42, 0.36] }), c.shade, c.skin),
    part(ball(1, 2), c.skin, { p: [side * 0.42, 0.11, 0.24], s: [0.23, 0.11, 0.34] }),
    ...[-1, 0, 1].map((i) => part(ball(0.06, 0), c.toe, { p: [side * 0.42 + i * 0.13, 0.08, 0.54 - Math.abs(i) * 0.04] })),
  ];
  // A row of small round teeth along his smile: more of a grin than a bite.
  const teeth: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 6; i++) {
    const x = (i - 2.5) * 0.105;
    teeth.push(part(ball(0.04, 0), c.tooth, { p: [x, 1.705, skinZ(snout, x, 1.75) - 0.03], s: [1, 1.25, 0.8] }));
  }
  // Darker patches down his back and along his tail.
  const patches = [0.72, 1.02, 1.3].map((y, i) => patch(trunk, [Math.PI, placeAt(trunk, 0, y)[1]], 0.18 - i * 0.025, 0.11 - i * 0.015, c.back, { sides: 12, rings: 2 }));
  const eyeY = 2.13;
  const eyeX = 0.25;

  const body = merge([
    paintGradient(egg(trunk, 3), c.shade, c.skin),
    tummy(trunk, 0.86, 0.41, 0.57, c.belly),
    ...foot(-1),
    ...foot(1),
    // A thick tail that rests on the ground and curls round beside him.
    paintGradient(
      tube([
        { p: [0, 0.58, -0.44], r: 0.34 },
        { p: [0.3, 0.38, -0.8], r: 0.25 },
        { p: [0.62, 0.26, -0.72], r: 0.16 },
        { p: [0.78, 0.2, -0.44], r: 0.08 },
      ]),
      c.shade,
      c.skin,
    ),
    ...patches,
    part(ball(0.13, 1), c.back, { p: [0.16, 0.78, -0.74], s: [1.2, 0.5, 1] }),
    part(ball(0.1, 1), c.back, { p: [0.5, 0.52, -0.82], s: [1.2, 0.5, 1] }),
    // A big head with a long snout and a brow over each eye.
    paintGradient(egg(head, 3), c.shade, c.skin),
    paintGradient(egg(snout, 3), c.shade, c.skin),
    lookingOut([head, snout], { centre: [0, 1.66, 0.46], radii: [0.33, 0.13, 0.4] }, c.belly, { sides: 20 }),
    ...[-1, 1].map((side) => lookingOut(head, blob(0.14, { p: [side * 0.25, 2.3, 0.36], s: [1.15, 0.5, 0.9] }), c.back, { sides: 14 })),
    part(ball(0.022, 0), EYE, { p: [-0.1, 1.98, skinZ(snout, 0.1, 1.98) + 0.004] }),
    part(ball(0.022, 0), EYE, { p: [0.1, 1.98, skinZ(snout, 0.1, 1.98) + 0.004] }),
    ...teeth,
    ...[-1, 1].map((side) => lookingOut([head, snout], blob(0.085, { p: [side * 0.4, 1.86, 0.5], r: [0, side * 1.1, 0], s: [1, 0.7, 0.3] }), c.cheek, { sides: 10 })),
    // A neckerchief, knotted at the front.
    part(torus(0.4, 0.08, 16, 6), c.scarf, { p: [0, 1.58, 0.06], r: [Math.PI / 2 - 0.12, 0, 0] }),
    part(cone(0.24, 0.34, 3), c.scarf, { p: [0, 1.36, 0.43], r: [Math.PI - 0.5, 0, 0], s: [1, 1, 0.3] }),
    part(ball(0.075, 0), c.scarfDark, { p: [0, 1.52, 0.47] }),
  ]);

  // Two tiny arms with two tiny claws each.
  const arm = merge([
    part(capsule(0.07, 0.2, 8, 3), c.skin, { p: [0, -0.16, 0.02] }),
    part(ball(0.035, 0), c.toe, { p: [-0.03, -0.34, 0.05] }),
    part(ball(0.035, 0), c.toe, { p: [0.04, -0.34, 0.05] }),
  ]);

  return {
    body,
    eyes: eyePair(eyeX, skinZ(head, eyeX, eyeY) - 0.008, 0.062),
    arm,
    base: null,
    lift: 0,
    rig: { eyes: [0, eyeY, 0], armLeft: [-0.52, 1.28, 0.26], armRight: [0.52, 1.28, 0.26] },
    height: topOf(body),
    armRest: 0.5,
    radius: 0.88,
  };
}

// ---------------------------------------------------------------------------
// Benny the Brontosaurus: sky blue and very tall, munching a leaf
// ---------------------------------------------------------------------------

/** A tube with so many `sides` that grows out of a body: what would be inside the body is drawn up onto the skin, and so it ends there in an even line. */
function growingOut(body: Egg, grown: THREE.BufferGeometry, sides: number): THREE.BufferGeometry {
  const { position } = grown.attributes;
  const corner = (ring: number, side: number) => new THREE.Vector3().fromBufferAttribute(position, ring * sides + side);
  const inside = ({ x, y, z }: THREE.Vector3) =>
    Math.hypot((x - body.centre[0]) / body.radii[0], (y - body.centre[1]) / body.radii[1], (z - body.centre[2]) / body.radii[2]) < 1;
  for (let side = 0; side < sides; side++) {
    let ring = 1;
    while (inside(corner(ring, side))) ring++;
    let [under, over] = [corner(ring - 1, side), corner(ring, side)];
    for (let i = 0; i < 12; i++) {
      const half = under.clone().lerp(over, 0.5);
      if (inside(half)) under = half;
      else over = half;
    }
    for (let hidden = 0; hidden < ring; hidden++) position.setXYZ(hidden * sides + side, over.x, over.y, over.z);
  }
  grown.computeVertexNormals();
  return grown;
}

function buildBrontosaurus(): FriendModel {
  const c = FRIENDS.brontosaurus;
  const trunk: Egg = { centre: [0, 0.88, -0.24], radii: [0.62, 0.6, 0.82] };
  const head: Egg = { centre: [0, 3.0, 0.82], radii: [0.36, 0.3, 0.44] };
  // Pale round spots on his back.
  const spots: THREE.BufferGeometry[] = (
    [
      [0, -0.2, 0.15],
      [-0.26, -0.44, 0.12],
      [0.26, -0.44, 0.12],
      [-0.24, 0.04, 0.11],
      [0.24, 0.04, 0.11],
      [0, -0.7, 0.1],
    ] as const
  ).map(([x, z, size]) => backSpot(trunk, x, z, size, c.spot));
  const eyeY = 3.06;
  const eyeX = 0.17;

  const body = merge([
    paintGradient(egg(trunk, 3), c.shade, c.skin),
    lookingOut(trunk, { centre: [0, 0.6, 0.06], radii: [0.48, 0.32, 0.5] }, c.belly, { sides: 20 }),
    ...hindLeg(-0.4, -0.66, 0.23, 0.7, c.skin, c.shade, c.toe),
    ...hindLeg(0.4, -0.66, 0.23, 0.7, c.skin, c.shade, c.toe),
    ...spots,
    // The long neck goes up and up, and bends forward at the top. It starts in the colour his chest has there.
    paintGradient(
      growingOut(
        trunk,
        tube(
          [
            { p: [0, 1.02, 0.12], r: 0.42 },
            { p: [0, 1.66, 0.44], r: 0.3 },
            { p: [0, 2.24, 0.54], r: 0.25 },
            { p: [0, 2.8, 0.66], r: 0.23 },
          ],
          16,
          3,
        ),
        16,
      ),
      new THREE.Color(c.shade).lerp(new THREE.Color(c.skin), 0.7),
      c.skin,
    ),
    // The tail curls round to his side.
    paintGradient(
      tube([
        { p: [0.06, 0.82, -0.82], r: 0.3 },
        { p: [0.44, 0.6, -1.0], r: 0.2 },
        { p: [0.7, 0.46, -0.78], r: 0.13 },
        { p: [0.8, 0.38, -0.5], r: 0.06 },
      ]),
      c.shade,
      c.skin,
    ),
    paintGradient(egg(head, 3), c.shade, c.skin),
    ...dinoFace(head, 2.9, 0.085, c.cheek),
    // A leaf he is still munching, sticking out of the corner of his mouth.
    part(cylinder(0.012, 0.012, 0.16, 5), c.leafDark, { p: [0.2, 2.86, 1.16], r: [Math.PI / 2, 0, -0.5] }),
    part(ball(0.13, 1), c.leaf, { p: [0.32, 2.84, 1.26], r: [0.2, 0.5, 0.3], s: [1.25, 0.2, 0.75] }),
    part(ball(0.1, 1), c.leafDark, { p: [0.22, 2.8, 1.3], r: [0.3, -0.3, -0.2], s: [1.2, 0.2, 0.7] }),
  ]);

  return {
    body,
    eyes: eyePair(eyeX, skinZ(head, eyeX, eyeY) - 0.012, 0.056),
    arm: frontLeg(0.64, 0.2, c.skin, c.shade, c.toe),
    base: null,
    lift: 0,
    rig: { eyes: [0, eyeY, 0], armLeft: [-0.42, 0.64, 0.22], armRight: [0.42, 0.64, 0.22] },
    height: topOf(body),
    armRest: 0.08,
    radius: 0.9,
  };
}

// ---------------------------------------------------------------------------
// Annie the Ankylosaurus: orange, low and wide, with knobbly teal armour and a club on her tail
// ---------------------------------------------------------------------------

function buildAnkylosaurus(): FriendModel {
  const c = FRIENDS.ankylosaurus;
  const trunk: Egg = { centre: [0, 0.68, -0.2], radii: [0.78, 0.5, 0.86] };
  const shell: Egg = { centre: [0, 0.8, -0.24], radii: [0.74, 0.5, 0.8] };
  const head: Egg = { centre: [0, 0.86, 0.72], radii: [0.4, 0.34, 0.38] };
  const muzzle: Egg = { centre: [0, 0.76, 0.98], radii: [0.22, 0.16, 0.16] };
  const club = blob(0.2, { p: [0.86, 0.5, -0.56], s: [0.95, 0.85, 1.2] });
  // Rows of round knobs all over her armour.
  const knobs: THREE.BufferGeometry[] = [];
  for (const z of [0.2, -0.08, -0.36, -0.64, -0.88]) {
    const across = z === 0.2 || z === -0.88 ? [-0.3, 0, 0.3] : [-0.5, -0.25, 0, 0.25, 0.5];
    for (const x of across) {
      knobs.push(part(ball(0.09, 0), c.knob, { p: [x, skinY(shell, x, z) - 0.015, z], s: [1, 0.75, 1] }));
    }
  }
  // Blunt little spikes along the edge of the armour.
  const edge: THREE.BufferGeometry[] = [];
  for (const side of [-1, 1]) {
    for (const z of [0.06, -0.26, -0.58]) {
      const x = shell.radii[0] * Math.sqrt(1 - ((z - shell.centre[2]) / shell.radii[2]) ** 2) * 0.97;
      edge.push(part(cone(0.07, 0.19, 8), c.horn, { p: [side * (x + 0.05), 0.845, z], r: [0, 0, -side * 1.35] }));
    }
  }
  const eyeY = 0.93;
  const eyeX = 0.19;

  const body = merge([
    paintGradient(egg(trunk, 3), c.shade, c.skin),
    lookingOut(trunk, { centre: [0, 0.5, 0.16], radii: [0.56, 0.3, 0.5] }, c.belly, { sides: 20 }),
    paintGradient(lookingOut(trunk, shell, c.armour, { sides: 28, rings: 6 }), c.armourShade, c.armour),
    ...knobs,
    ...edge,
    ...hindLeg(-0.5, -0.6, 0.21, 0.52, c.skin, c.shade, c.toe),
    ...hindLeg(0.5, -0.6, 0.21, 0.52, c.skin, c.shade, c.toe),
    // The tail swings round to her side, with a round club on its end.
    paintGradient(
      tube([
        { p: [0.08, 0.6, -0.84], r: 0.22 },
        { p: [0.5, 0.54, -1.0], r: 0.15 },
        { p: [0.78, 0.5, -0.8], r: 0.11 },
      ]),
      c.shade,
      c.skin,
    ),
    paintGradient(egg(club, 2), c.armourShade, c.club),
    lookingOut(club, blob(0.1, { p: [0.95, 0.56, -0.48] }), c.knob, { sides: 12 }),
    lookingOut(club, blob(0.1, { p: [0.8, 0.58, -0.44] }), c.knob, { sides: 12 }),
    // Her head wears a cap of armour too, with a little horn at each corner.
    paintGradient(egg(head, 3), c.shade, c.skin),
    paintGradient(lookingOut(head, { centre: [0, 0.98, 0.66], radii: [0.37, 0.24, 0.36] }, c.armour, { sides: 20 }), c.armourShade, c.armour),
    part(cone(0.07, 0.18, 8), c.horn, { p: [-0.34, 1.06, 0.52], r: [-0.3, 0, 0.9] }),
    part(cone(0.07, 0.18, 8), c.horn, { p: [0.34, 1.06, 0.52], r: [-0.3, 0, -0.9] }),
    lookingOut(head, muzzle, c.belly),
    ...dinoFace(muzzle, 0.74, 0.07, c.cheek).slice(0, 3),
    ...dinoFace(head, 0.78, 0.07, c.cheek).slice(3),
  ]);

  return {
    body,
    eyes: eyePair(eyeX, skinZ(head, eyeX, eyeY) - 0.008, 0.056),
    arm: frontLeg(0.46, 0.18, c.skin, c.shade, c.toe),
    base: null,
    lift: 0,
    rig: { eyes: [0, eyeY, 0], armLeft: [-0.52, 0.46, 0.3], armRight: [0.52, 0.46, 0.3] },
    height: topOf(body),
    armRest: 0.08,
    radius: 0.9,
  };
}

// ---------------------------------------------------------------------------
// The friends of Sunny Savanna. Ellie, Gigi and Zara stand on four legs and
// wave a front leg; Hugo and Mika stand up on their back legs.
// ---------------------------------------------------------------------------

const FORWARD = new THREE.Vector3(0, 0, 1);

/** A point on the skin of an egg, `round` turned from straight ahead towards its right and `up` raised from level, and which way the skin faces there. */
function onEgg({ centre, radii }: Egg, round: number, up: number): { p: THREE.Vector3; n: THREE.Vector3 } {
  const x = Math.cos(up) * Math.sin(round);
  const y = Math.sin(up);
  const z = Math.cos(up) * Math.cos(round);
  return {
    p: new THREE.Vector3(centre[0] + radii[0] * x, centre[1] + radii[1] * y, centre[2] + radii[2] * z),
    n: new THREE.Vector3(x / radii[0], y / radii[1], z / radii[2]).normalize(),
  };
}

/**
 * A point on the skin of a tube that runs through `joints` (taken as straight
 * pieces): `along` goes from 0 at the first joint to 1 at the last, and `round`
 * turns from the tube's right side towards its front.
 */
function onTube(joints: readonly TubeJoint[], along: number, round: number): { p: THREE.Vector3; n: THREE.Vector3 } {
  const points = joints.map((joint) => new THREE.Vector3(...joint.p));
  const lengths = points.slice(1).map((point, i) => point.distanceTo(points[i]));
  let left = along * lengths.reduce((sum, each) => sum + each, 0);
  let i = 0;
  while (i < lengths.length - 1 && left > lengths[i]) left -= lengths[i++];
  const t = Math.min(1, left / lengths[i]);
  const centre = points[i].clone().lerp(points[i + 1], t);
  const radius = joints[i].r + (joints[i + 1].r - joints[i].r) * t;
  const runs = points[i + 1].clone().sub(points[i]).normalize();
  const front = new THREE.Vector3(0, -runs.z, runs.y).normalize();
  const n = new THREE.Vector3(Math.cos(round), 0, 0).addScaledVector(front, Math.sin(round)).normalize();
  return { p: centre.addScaledVector(n, radius), n };
}

/** How far along a tube through `joints` a point on its skin is: 0 at the first joint, 1 at the last. */
function alongTube(joints: readonly TubeJoint[]): (point: THREE.Vector3) => number {
  const curve = new THREE.CatmullRomCurve3(
    joints.map((joint) => new THREE.Vector3(...joint.p)),
    false,
    "centripetal",
  );
  const samples = curve.getPoints(240);
  return (point) => {
    let best = 0;
    let nearest = Infinity;
    samples.forEach((sample, i) => {
      const distance = sample.distanceToSquared(point);
      if (distance < nearest) {
        nearest = distance;
        best = i;
      }
    });
    return best / 240;
  };
}

/**
 * A round body made on a lathe that runs along z, out of `rings` rings: unlike
 * a ball, its triangles line up in rings, so stripes painted across it have
 * clean edges.
 */
function barrel({ centre, radii }: Egg, rings: number, sides: number): THREE.BufferGeometry {
  const outline: [number, number][] = [];
  for (let i = 0; i <= rings; i++) {
    const angle = (i / rings) * Math.PI;
    outline.push([Math.sin(angle), -Math.cos(angle)]);
  }
  return at(turned(outline, sides), { p: centre, r: [Math.PI / 2, 0, 0], s: [radii[0], radii[2], radii[1]] });
}

/** A flat patch of many sides lying on the skin at `p`, which faces along `n`. */
function patchAt(p: THREE.Vector3, n: THREE.Vector3, size: number, spin: number, color: string): THREE.BufferGeometry {
  const sunk = p.clone().addScaledVector(n, -size * 0.1);
  return part(ball(size, 0), color, { p: [sunk.x, sunk.y, sunk.z], r: turnTo(n, FORWARD, spin), s: [1.15, 0.9, 0.3] });
}

/**
 * A long leg hanging from its hip or shoulder at the origin, down to a hoof on
 * the ground `length` below. `rings` is how many rings the leg has from top to
 * bottom; `coat` paints it, knowing where its top and bottom rings are.
 */
export function longLeg(
  length: number,
  radius: number,
  rings: number,
  coat: (leg: THREE.BufferGeometry, top: number, bottom: number) => THREE.BufferGeometry,
  hoof: string,
): THREE.BufferGeometry {
  const hoofHeight = radius * 1.15;
  const top = -radius * 0.3;
  const bottom = -length + hoofHeight;
  return merge([
    coat(tube([{ p: [0, top, 0], r: radius }, { p: [0, bottom, 0], r: radius * 0.92 }], 8, rings), top, bottom),
    part(cylinder(radius * 1.04, radius * 1.2, hoofHeight, 10), hoof, { p: [0, -length + hoofHeight / 2, 0] }),
  ]);
}

/**
 * A patch that swells softly from its edge towards its middle. Somebody further
 * off is drawn with fewer corners, each surface a centimetre or so from where it
 * was, and their coat would come up through a thin patch in flecks. `swell` says
 * how far it rises, from its middle (0) to its edge (1).
 */
function plump(on: Egg, place: Place, wide: number, high: number, color: string, { sides = 10, rings = 1, swell, ...look }: PatchLook & { swell?: (out: number) => number } = {}): THREE.BufferGeometry {
  const most = Math.min(0.02, 0.12 * Math.min(wide, high));
  const rise = swell ?? ((out: number) => most * (1 - out * out));
  const geometry = patch(on, place, wide, high, color, { ...look, sides, rings });
  const { position, normal } = geometry.attributes;
  for (let i = 0; i < position.count; i++) {
    // Its middle comes first, then one ring after another.
    const up = rise(Math.ceil(i / sides) / rings);
    position.setXYZ(i, position.getX(i) + normal.getX(i) * up, position.getY(i) + normal.getY(i) * up, position.getZ(i) + normal.getZ(i) * up);
  }
  return geometry;
}

/** A pale tummy that stays whole from further off as well. */
const plumpTummy = (on: Egg, y: number, wide: number, high: number, color: string) => plump(on, placeAt(on, 0, y), wide, high, color, { sides: 20, rings: 4 });

/** A wide smile lying on the skin of a face, from cheek to cheek: its corners are at height `y`, its middle `deep` below them. */
function wideSmile(face: Egg, y: number, wide: number, deep: number, thick: number, color: string): THREE.BufferGeometry {
  const joints = Array.from({ length: 7 }, (_, i): TubeJoint => {
    const turn = (i / 6) * Math.PI;
    const [x, down] = [-Math.cos(turn) * wide, Math.sin(turn) * deep];
    return { p: [x, y - down, skinZ(face, x, y - down)], r: thick };
  });
  return paint(tube(joints, 5, 2), color);
}

/**
 * A rosy cheek on either side of a face, at (±x, y). Their rims go a little way
 * into the skin, so that no light shows under them where they are seen from the
 * side. A skin that itself stands off its egg needs them that much further out.
 */
const rosyCheeks = (face: Egg, x: number, y: number, size: number, color: string, proud = -0.004) =>
  [-1, 1].map((side) => lyingOn(face, side * x, y, size, color, { proud }));

/**
 * A paw or a hoof at the end of a straight arm that hangs from its shoulder at
 * the origin. Its upper rim closes round the arm in a clean line, where a ball
 * pushed over the arm's end would meet it in a jagged one.
 */
function cuffedPaw(armRadius: number, [, y, z]: Vec3, [wide, high, deep]: Vec3, color: string): THREE.BufferGeometry {
  const rim = Math.PI - Math.asin((armRadius * 1.06) / wide);
  const outline = Array.from({ length: 5 }, (_, i): [number, number] => [Math.sin((rim * i) / 4), -Math.cos((rim * i) / 4)]);
  const paw = at(turned([...outline, [(armRadius * 0.9) / wide, -Math.cos(rim)]], 10), { s: [wide, high, deep] });
  // It reaches a little forward, but its rim stays round the arm.
  const rimY = -Math.cos(rim) * high;
  const { position } = paw.attributes;
  for (let i = 0; i < position.count; i++) position.setZ(i, position.getZ(i) + z * Math.min(1, (rimY - position.getY(i)) / rimY));
  return part(paw, color, { p: [0, y, 0] });
}

/** The tip of a tail in a colour of its own: it closes round the tail's last joint as a paw does round an arm. */
function tipOn(tail: readonly TubeJoint[], wide: number, long: number, color: string): THREE.BufferGeometry {
  const [before, last] = tail.slice(-2);
  const middle = new THREE.Vector3(...last.p);
  const ahead = middle.clone().sub(new THREE.Vector3(...before.p)).normalize();
  // Its rim lies on the last ring of the tail.
  middle.addScaledVector(ahead, long * Math.sqrt(1 - ((last.r * 1.06) / wide) ** 2) - last.r * 0.1);
  return at(cuffedPaw(last.r, [0, 0, 0], [wide, long, wide], color), { p: [middle.x, middle.y, middle.z], r: turnTo(ahead.negate(), UP) });
}

// ---------------------------------------------------------------------------
// Ellie the Elephant: soft blue-grey, with great big ears and a straw sun hat
// ---------------------------------------------------------------------------

function buildElephant(): FriendModel {
  const c = FRIENDS.elephant;
  const trunk: Egg = { centre: [0, 1.0, -0.22], radii: [0.66, 0.6, 0.82] };
  const head: Egg = { centre: [0, 1.62, 0.55], radii: [0.5, 0.48, 0.46] };
  const eyeY = 1.72;
  const eyeX = 0.21;
  const leg = (x: number, z: number) => frontLeg(0.84, 0.22, c.skin, c.shade, c.toe).translate(x, 0.84, z);
  // Big round ears, turned a little out to the sides, pink on the inside.
  const flap: Egg = { centre: [0, 0, 0], radii: [0.46, 0.52, 0.09] };
  const ear = (side: number): THREE.BufferGeometry[] => {
    const place = { p: [side * 0.76, 1.62, 0.36], r: [0, side * 0.4, side * 0.12] } satisfies { p: Vec3; r: Vec3 };
    return [
      paintGradient(at(egg(flap, 2), place), c.shade, c.skin),
      at(plump(flap, placeAt(flap, 0, -0.02), 0.34, 0.41, c.earInside, { sides: 20, rings: 3 }), place),
    ];
  };
  // The straw hat is made level, then tipped a little to one side. Its brim fits in between her ears.
  const hat = at(
    merge([
      part(cylinder(0.42, 0.44, 0.035, 20), c.hat),
      paintGradient(at(dome(0.27, 14, 5), { s: [1, 0.95, 1] }), c.hatShade, c.hat),
      part(torus(0.268, 0.035, 18, 4), c.hatBand, { p: [0, 0.035, 0], r: [Math.PI / 2, 0, 0] }),
      ...bloom([0.22, 0.09, 0.19], [0.64, 0.2, 0.74], 0.055, c.flower, c.flowerHeart),
    ]),
    { p: [0, 2.07, 0.5], r: [-0.12, 0, -0.1] },
  );

  const body = merge([
    paintGradient(egg(trunk, 3), c.shade, c.skin),
    leg(-0.38, -0.62),
    leg(0.38, -0.62),
    // A thin tail with a tuft on its end.
    paint(
      tube(
        [
          { p: [0, 1.18, -1.0], r: 0.05 },
          { p: [0.05, 0.96, -1.1], r: 0.04 },
          { p: [0.1, 0.74, -1.08], r: 0.032 },
        ],
        6,
        3,
      ),
      c.shade,
    ),
    part(ball(0.07, 1), c.tuft, { p: [0.11, 0.68, -1.07], s: [0.8, 1.3, 0.8] }),
    paintGradient(egg(head, 3), c.shade, c.skin),
    ...ear(-1),
    ...ear(1),
    // Her trunk hangs down in front and curls up at the tip.
    paintGradient(
      tube(
        [
          { p: [0, 1.5, 0.92], r: 0.16 },
          { p: [0, 1.24, 1.06], r: 0.13 },
          { p: [0, 0.98, 1.12], r: 0.105 },
          { p: [0, 0.76, 1.17], r: 0.09 },
          { p: [0, 0.64, 1.3], r: 0.08 },
          { p: [0, 0.68, 1.43], r: 0.075 },
        ],
        10,
        2,
      ),
      c.shade,
      c.skin,
    ),
    // A pink lip under her trunk, and rosy cheeks either side of it.
    lookingOut(head, blob(0.09, { p: [0, 1.3, skinZ(head, 0, 1.3) - 0.02], s: [2, 0.55, 0.9] }), c.mouth),
    ...rosyCheeks(head, 0.3, 1.5, 0.08, c.cheek),
    hat,
  ]);

  return {
    body,
    eyes: eyePair(eyeX, skinZ(head, eyeX, eyeY) - 0.012, 0.06),
    arm: frontLeg(0.84, 0.22, c.skin, c.shade, c.toe),
    base: null,
    lift: 0,
    rig: { eyes: [0, eyeY, 0], armLeft: [-0.38, 0.84, 0.24], armRight: [0.38, 0.84, 0.24] },
    height: topOf(body),
    armRest: 0.08,
    radius: 0.9,
  };
}

// ---------------------------------------------------------------------------
// Gigi the Giraffe: sunny yellow with orange patches, a long neck, and a flower
// ---------------------------------------------------------------------------

/** Where the patches on Gigi's back and sides are: turned round from straight ahead, and raised from level. No two of them touch. */
const GIRAFFE_PATCHES: readonly (readonly [round: number, up: number])[] = [
  [1.25, 0.11],
  [1.6, 0.4],
  [2.05, 0.08],
  [2.45, 0.45],
  [1.85, 0.85],
  [2.85, 0.15],
  [1.2, 0.62],
  [-1.3, 0.3],
  [-1.7, -0.05],
  [-2.1, 0.55],
  [-2.47, 0.08],
  [-1.6, 0.8],
  [-2.84, 0.45],
  [-1.13, -0.17],
  [3.32, 0.91],
  [2.55, 1.05],
];

export function buildGiraffe(c: ColoursOf<"giraffe"> = FRIENDS.giraffe): FriendModel {
  const trunk: Egg = { centre: [0, 1.62, -0.12], radii: [0.42, 0.4, 0.66] };
  const head: Egg = { centre: [0, 3.3, 0.74], radii: [0.28, 0.27, 0.3] };
  const muzzle: Egg = { centre: [0, 3.12, 1.0], radii: [0.19, 0.15, 0.18] };
  const neck: TubeJoint[] = [
    { p: [0, 1.86, 0.28], r: 0.2 },
    { p: [0, 2.36, 0.45], r: 0.155 },
    { p: [0, 2.86, 0.58], r: 0.13 },
    { p: [0, 3.16, 0.66], r: 0.12 },
  ];
  const eyeY = 3.36;
  const eyeX = 0.13;
  const shoulder = 1.5;
  // Her legs are paler towards the hooves.
  const leg = () => longLeg(shoulder, 0.115, 3, (piece) => paintGradient(piece, c.muzzle, c.coat), c.hoof);
  // Soft cushions, not paint: she is also clipped out of a hedge, whose rough leaves would come up through flat patches.
  const patches = GIRAFFE_PATCHES.map(([round, up], i) => {
    const { p, n } = onEgg(trunk, round, up);
    p.addScaledVector(n, -0.008);
    return lookingOut(trunk, { centre: [p.x, p.y, p.z], radii: [0.112, 0.095, 0.033], turn: turnTo(n, FORWARD, i * 1.7) }, c.patch, { sides: 8, rings: 2, proud: -0.002 });
  });
  // Up both sides of her neck, in turn a little to the front and a little to the back.
  for (let k = 0; k < 6; k++) {
    const along = 0.15 + k * 0.15;
    const lean = k % 2 === 0 ? 0.3 : -0.4;
    for (const round of [lean, Math.PI - lean - 0.1]) {
      const { p, n } = onTube(neck, along, round);
      patches.push(patchAt(p, n, 0.075, k + round, c.patch));
    }
  }

  const body = merge([
    paintGradient(egg(trunk, 3), c.shade, c.coat),
    // Underneath she is pale, from her chest to her back legs.
    lookingOut(trunk, { centre: [0, 1.595, -0.12], radii: [0.4, 0.39, 0.62] }, c.muzzle, { sides: 20 }),
    leg().translate(-0.2, shoulder, -0.5),
    leg().translate(0.2, shoulder, -0.5),
    ...patches,
    paintGradient(tube(neck, 12, 3), c.shade, c.coat),
    // A short brown mane down the back of her neck.
    paint(
      tube(
        [
          { p: [0, 3.2, 0.53], r: 0.05 },
          { p: [0, 2.86, 0.45], r: 0.06 },
          { p: [0, 2.36, 0.3], r: 0.065 },
          { p: [0, 1.96, 0.13], r: 0.06 },
        ],
        6,
        3,
      ),
      c.mane,
    ),
    // A thin tail with a brown tuft.
    paint(
      tube(
        [
          { p: [0, 1.75, -0.74], r: 0.04 },
          { p: [0.04, 1.45, -0.84], r: 0.03 },
          { p: [0.07, 1.16, -0.82], r: 0.025 },
        ],
        6,
        3,
      ),
      c.shade,
    ),
    part(ball(0.07, 1), c.mane, { p: [0.08, 1.08, -0.81], s: [0.8, 1.4, 0.8] }),
    paintGradient(egg(head, 3), c.shade, c.coat),
    lookingOut(head, muzzle, c.muzzle),
    lyingOn(muzzle, -0.075, 3.18, 0.022, c.nose, { high: 1, thick: 0.8, rings: 2 }),
    lyingOn(muzzle, 0.075, 3.18, 0.022, c.nose, { high: 1, thick: 0.8, rings: 2 }),
    part(torus(0.055, 0.012, 8, 4, Math.PI), c.nose, { p: [0, 3.1, skinZ(muzzle, 0, 3.07) + 0.008], r: [0.35, 0, Math.PI] }),
    ...rosyCheeks(head, 0.2, 3.22, 0.06, c.cheek),
    // Two little horns with round brown knobs on top.
    part(cylinder(0.035, 0.045, 0.2, 6), c.horn, { p: [-0.1, 3.6, 0.66], r: [0, 0, 0.12] }),
    part(cylinder(0.035, 0.045, 0.2, 6), c.horn, { p: [0.1, 3.6, 0.66], r: [0, 0, -0.12] }),
    part(ball(0.055, 1), c.knob, { p: [-0.112, 3.71, 0.66] }),
    part(ball(0.055, 1), c.knob, { p: [0.112, 3.71, 0.66] }),
    // Ears that stick out sideways and droop a little.
    part(cone(0.065, 0.2, 6), c.coat, { p: [-0.31, 3.44, 0.66], r: [0, 0, Math.PI / 2 + 0.35], s: [1, 1, 0.55] }),
    part(cone(0.065, 0.2, 6), c.coat, { p: [0.31, 3.44, 0.66], r: [0, 0, -(Math.PI / 2 + 0.35)], s: [1, 1, 0.55] }),
    ...bloom([-0.22, 3.5, 0.84], [-0.45, 0.45, 1], 0.05, c.flower, c.flowerHeart),
  ]);

  return {
    body,
    eyes: eyePair(eyeX, skinZ(head, eyeX, eyeY) - 0.012, 0.055),
    arm: leg(),
    base: null,
    lift: 0,
    rig: { eyes: [0, eyeY, 0], armLeft: [-0.2, shoulder, 0.24], armRight: [0.2, shoulder, 0.24] },
    height: topOf(body),
    armRest: 0.08,
    radius: 0.7,
  };
}

// ---------------------------------------------------------------------------
// Hugo the Hippo: round and purple, in a striped swim ring, with a lily pad for a hat
// ---------------------------------------------------------------------------

function buildHippo(): FriendModel {
  const c = FRIENDS.hippo;
  const trunk: Egg = { centre: [0, 0.8, 0], radii: [0.66, 0.72, 0.58] };
  const head: Egg = { centre: [0, 1.64, 0.04], radii: [0.46, 0.4, 0.42] };
  const muzzle: Egg = { centre: [0, 1.42, 0.36], radii: [0.48, 0.3, 0.3] };
  const eyeY = 1.82;
  const eyeX = 0.17;
  // The swim ring, coral and white by turns, all the way round his middle.
  const ring: THREE.BufferGeometry[] = [];
  for (let k = 0; k < 8; k++) {
    ring.push(
      part(torus(0.63, 0.13, 4, 6, Math.PI / 4), k % 2 === 0 ? c.ring : c.ringLight, {
        p: [0, 0.46, 0],
        r: [Math.PI / 2, 0, (k * Math.PI) / 4],
      }),
    );
  }
  const foot = (x: number): THREE.BufferGeometry[] => [
    paintGradient(at(ball(0.25, 2), { p: [x, 0.17, 0.1], s: [1, 0.68, 1.25] }), c.shade, c.skin),
    ...toes(x, 0.18, 0.25, c.toe),
  ];
  const ear = (side: number): THREE.BufferGeometry[] => {
    const shell = blob(0.1, { p: [side * 0.3, 1.98, -0.04], s: [1, 1.1, 0.6] });
    return [part(egg(shell, 1), c.skin), lookingOut(shell, blob(0.06, { p: [side * 0.3, 1.98, 0], s: [1, 1.1, 0.5] }), c.earInside, { sides: 12, rings: 2 })];
  };

  const body = merge([
    paintGradient(egg(trunk, 3), c.shade, c.skin),
    plumpTummy(trunk, 0.8, 0.385, 0.385, c.belly),
    ...ring,
    ...foot(-0.3),
    ...foot(0.3),
    part(cone(0.05, 0.14, 6), c.shade, { p: [0, 0.76, -0.62], r: [-Math.PI / 2 - 0.5, 0, 0] }),
    // A big head with a wide muzzle, two nostrils on top and a wide smile.
    paintGradient(egg(head, 3), c.shade, c.skin),
    lookingOut(head, muzzle, c.muzzle, { sides: 28 }),
    lyingOn(muzzle, -0.15, 1.64, 0.06, c.nostril, { thick: 0.5 }),
    lyingOn(muzzle, 0.15, 1.64, 0.06, c.nostril, { thick: 0.5 }),
    wideSmile(muzzle, 1.4, 0.15, 0.145, 0.018, c.mouth),
    ...rosyCheeks(muzzle, 0.36, 1.46, 0.08, c.cheek, 0.002),
    // Little round ears.
    ...ear(-1),
    ...ear(1),
    // A lily pad hat with a water lily on it.
    part(cylinder(0.17, 0.17, 0.025, 14), c.pad, { p: [-0.1, 2.02, 0.04], r: [0.1, 0, 0.25] }),
    ...bloom([-0.12, 2.08, 0.06], [-0.25, 1, 0.1], 0.07, c.lily, c.lilyHeart),
  ]);

  const arm = merge([
    part(capsule(0.13, 0.26, 10, 3), c.skin, { p: [0, -0.22, 0] }),
    part(ball(0.14, 1), c.skin, { p: [0, -0.46, 0.02] }),
    ...[-1, 0, 1].map((i) => part(ball(0.035, 0), c.toe, { p: [i * 0.06, -0.52, 0.12 - Math.abs(i) * 0.02] })),
  ]);

  return {
    body,
    eyes: eyePair(eyeX, skinZ(head, eyeX, eyeY) - 0.008, 0.06),
    arm,
    base: null,
    lift: 0,
    rig: { eyes: [0, eyeY, 0], armLeft: [-0.6, 1.18, 0.04], armRight: [0.6, 1.18, 0.04] },
    height: topOf(body),
    armRest: 0.24,
    radius: 0.75,
  };
}

// ---------------------------------------------------------------------------
// Zara the Zebra: white with soft navy stripes, a stripy mane and a pink bow
// ---------------------------------------------------------------------------

function buildZebra(): FriendModel {
  const c = FRIENDS.zebra;
  const trunk: Egg = { centre: [0, 1.1, -0.18], radii: [0.4, 0.43, 0.68] };
  const head: Egg = { centre: [0, 2.06, 0.7], radii: [0.27, 0.27, 0.3] };
  const muzzle: Egg = { centre: [0, 1.88, 0.96], radii: [0.19, 0.15, 0.18] };
  const neck: TubeJoint[] = [
    { p: [0, 1.28, 0.3], r: 0.21 },
    { p: [0, 1.62, 0.5], r: 0.17 },
    { p: [0, 1.94, 0.62], r: 0.15 },
  ];
  const eyeY = 2.12;
  const eyeX = 0.13;
  const shoulder = 0.95;
  // Her barrel is made of rings; two dark rings, then two light ones, above her pale tummy.
  // Her chest and the very end of her rump stay white, so the rings never close up into a target.
  const rings = 32;
  const coat = paintFaces(barrel(trunk, rings, 12), (middle) => {
    const along = Math.acos(THREE.MathUtils.clamp(-(middle.z - trunk.centre[2]) / trunk.radii[2], -1, 1));
    const ringIndex = Math.floor((along / Math.PI) * rings);
    const dark = ringIndex >= 3 && ringIndex <= rings - 7 && ringIndex % 4 >= 2;
    return dark && middle.y > trunk.centre[1] - trunk.radii[1] * 0.35 ? c.stripe : c.coat;
  });
  // One dark ring, one light ring, all the way up her neck and down each leg. Both ends of
  // her neck stay light, as her chest and her head are where it goes into them.
  const neckSteps = 5;
  const neckAlong = alongTube(neck);
  const neckBands = (neck.length - 1) * neckSteps;
  const neckCoat = paintFaces(tube(neck, 12, neckSteps), (middle) => {
    const band = Math.floor(neckAlong(middle) * neckBands);
    return band > 0 && band < neckBands && band % 2 === 0 ? c.stripe : c.coat;
  });
  const legRings = 10;
  const leg = () =>
    longLeg(
      shoulder,
      0.1,
      legRings,
      (piece, top, bottom) =>
        paintFaces(piece, (middle) => {
          const band = Math.floor(((top - middle.y) / (top - bottom)) * legRings);
          return band >= 0 && band < legRings - 1 && band % 2 === 0 ? c.stripe : c.coat;
        }),
      c.hoof,
    );
  // A stripy mane stands up along the back of her neck and over her head.
  const tuft = (p: THREE.Vector3, n: THREE.Vector3, size: number, color: string) => {
    const foot = p.clone().addScaledVector(n, size * 0.35);
    return part(cone(size * 0.4, size, 6), color, { p: [foot.x, foot.y, foot.z], r: turnTo(n, UP), s: [0.45, 1, 1] });
  };
  const mane: THREE.BufferGeometry[] = [];
  for (let k = 0; k < 6; k++) {
    const { p, n } = onTube(neck, 0.08 + k * 0.17, -Math.PI / 2);
    mane.push(tuft(p, n, 0.2, k % 2 === 0 ? c.stripe : c.coat));
  }
  [0.45, 0.85, 1.25].forEach((up, k) => {
    const { p, n } = onEgg(head, Math.PI, up);
    mane.push(tuft(p, n, 0.2 - k * 0.02, k % 2 === 0 ? c.coat : c.stripe));
  });

  const body = merge([
    coat,
    leg().translate(-0.2, shoulder, -0.55),
    leg().translate(0.2, shoulder, -0.55),
    neckCoat,
    ...mane,
    // A white tail with a dark tuft.
    paint(
      tube(
        [
          { p: [0, 1.28, -0.84], r: 0.04 },
          { p: [0.05, 1.02, -0.93], r: 0.032 },
          { p: [0.08, 0.8, -0.92], r: 0.028 },
        ],
        6,
        3,
      ),
      c.coat,
    ),
    part(ball(0.07, 1), c.stripe, { p: [0.085, 0.72, -0.91], s: [0.75, 1.4, 0.75] }),
    // A white face with a dark muzzle.
    paintGradient(egg(head, 3), c.shade, c.coat),
    lookingOut(head, muzzle, c.muzzle),
    lyingOn(muzzle, -0.08, 1.94, 0.028, c.nostril, { thick: 0.6, rings: 2 }),
    lyingOn(muzzle, 0.08, 1.94, 0.028, c.nostril, { thick: 0.6, rings: 2 }),
    ...rosyCheeks(head, 0.19, 1.99, 0.06, c.cheek),
    // Tall ears with dark tips.
    paintGradient(at(cone(0.07, 0.24, 8), { p: [-0.15, 2.38, 0.64], r: [0.1, 0, 0.3] }), c.coat, c.stripe),
    paintGradient(at(cone(0.07, 0.24, 8), { p: [0.15, 2.38, 0.64], r: [0.1, 0, -0.3] }), c.coat, c.stripe),
    part(cone(0.04, 0.15, 6), c.earInside, { p: [-0.152, 2.36, 0.67], r: [0.1, 0, 0.3], s: [1, 1, 0.5] }),
    part(cone(0.04, 0.15, 6), c.earInside, { p: [0.152, 2.36, 0.67], r: [0.1, 0, -0.3], s: [1, 1, 0.5] }),
    // A pink bow on top of her head.
    part(ball(0.07, 1), c.bow, { p: [-0.08, 2.33, 0.82], r: [0.3, 0, -0.3], s: [1.25, 0.8, 0.5] }),
    part(ball(0.07, 1), c.bow, { p: [0.08, 2.33, 0.82], r: [0.3, 0, 0.3], s: [1.25, 0.8, 0.5] }),
    part(ball(0.04, 1), c.bowDark, { p: [0, 2.33, 0.84] }),
  ]);

  return {
    body,
    eyes: eyePair(eyeX, skinZ(head, eyeX, eyeY) - 0.012, 0.055),
    arm: leg(),
    base: null,
    lift: 0,
    rig: { eyes: [0, eyeY, 0], armLeft: [-0.2, shoulder, 0.24], armRight: [0.2, shoulder, 0.24] },
    height: topOf(body),
    armRest: 0.08,
    radius: 0.7,
  };
}

// ---------------------------------------------------------------------------
// Mika the Meerkat: sandy and slim, standing up tall on look-out, binoculars ready
// ---------------------------------------------------------------------------

function buildMeerkat(): FriendModel {
  const c = FRIENDS.meerkat;
  const trunk: Egg = { centre: [0, 0.8, 0], radii: [0.3, 0.56, 0.27] };
  const head: Egg = { centre: [0, 1.5, 0.04], radii: [0.27, 0.25, 0.26] };
  const snout: Egg = { centre: [0, 1.405, 0.2], radii: [0.105, 0.09, 0.285] };
  const eyeY = 1.56;
  const eyeX = 0.105;
  // A dark patch round each eye, slanting down and out like a teardrop.
  const mask = (side: number) =>
    lookingOut(
      head,
      blob(0.09, {
        p: [side * 0.112, eyeY - 0.012, skinZ(head, 0.112, eyeY - 0.012) - 0.02],
        r: [0, side * 0.3, side * 0.45],
        s: [1, 1.3, 0.42],
      }),
      c.mask,
    );
  // A strong back leg to sit up on, standing on a long foot.
  const leg = (side: number): THREE.BufferGeometry[] => {
    const thigh = blob(0.21, { p: [side * 0.16, 0.28, -0.02], s: [1, 1, 1.15] });
    return [paintGradient(egg(thigh, 2), c.shade, c.fur), lookingOut(thigh, blob(0.1, { p: [side * 0.15, 0.065, 0.12], s: [0.95, 0.68, 1.85] }), c.paw, { sides: 12, rings: 5, proud: -0.005 })];
  };
  const tail: TubeJoint[] = [
    { p: [0, 0.34, -0.22], r: 0.065 },
    { p: [0.04, 0.12, -0.4], r: 0.05 },
    { p: [0.14, 0.05, -0.58], r: 0.04 },
    { p: [0.28, 0.045, -0.7], r: 0.034 },
  ];

  const body = merge([
    paintGradient(egg(trunk, 3), c.shade, c.fur),
    // It stands a little further off so slim a body, whose coat would come up through it first.
    plump(trunk, placeAt(trunk, 0, 0.7), 0.19, 0.43, c.cream, { sides: 20, rings: 4, proud: 0.01 }),
    ...leg(-1),
    ...leg(1),
    // A long thin tail lies along the ground behind her, dark at the tip.
    paintGradient(tube(tail, 8, 3), c.shade, c.fur),
    tipOn(tail, 0.039, 0.12, c.tailTip),
    // Binoculars on a strap round her neck: she is the look-out.
    part(torus(0.24, 0.012, 20, 3), c.strap, { p: [0, 1.17, 0.07], r: [Math.PI / 2 + 0.75, 0, 0] }),
    part(cylinder(0.05, 0.05, 0.13, 10), c.binoculars, { p: [-0.062, 1.02, 0.31], r: [Math.PI / 2, 0, 0] }),
    part(cylinder(0.05, 0.05, 0.13, 10), c.binoculars, { p: [0.062, 1.02, 0.31], r: [Math.PI / 2, 0, 0] }),
    part(box(0.07, 0.05, 0.06), c.binocularsDark, { p: [0, 1.02, 0.31] }),
    part(disc(0.038, 10), c.lens, { p: [-0.062, 1.02, 0.377], r: [Math.PI / 2, 0, 0] }),
    part(disc(0.038, 10), c.lens, { p: [0.062, 1.02, 0.377], r: [Math.PI / 2, 0, 0] }),
    // Head, with a pointed snout and little dark ears.
    paintGradient(egg(head, 3), c.shade, c.fur),
    mask(-1),
    mask(1),
    lookingOut(head, snout, c.cream),
    lookingOut(snout, blob(0.04, { p: [0, 1.41, 0.49], s: [1.2, 0.9, 0.8] }), c.nose, { sides: 12 }),
    ...rosyCheeks(head, 0.17, 1.42, 0.055, c.cheek),
    part(ball(0.07, 1), c.ear, { p: [-0.255, 1.56, -0.03], s: [0.55, 0.9, 0.9] }),
    part(ball(0.07, 1), c.ear, { p: [0.255, 1.56, -0.03], s: [0.55, 0.9, 0.9] }),
  ]);

  const arm = merge([
    part(capsule(0.06, 0.28, 8, 3), c.fur, { p: [0, -0.2, 0] }),
    cuffedPaw(0.06, [0, -0.37, 0.02], [0.07, 0.07, 0.07], c.paw),
  ]);

  return {
    body,
    // The eyes sit on top of the dark patches.
    eyes: eyePair(eyeX, skinZ(head, eyeX, eyeY) + 0.016, 0.05),
    arm,
    base: null,
    lift: 0,
    rig: { eyes: [0, eyeY, 0], armLeft: [-0.27, 1.12, 0.05], armRight: [0.27, 1.12, 0.05] },
    height: topOf(body),
    armRest: 0.2,
    radius: 0.65,
  };
}

// ---------------------------------------------------------------------------
// The friends of Jungle Falls. Lulu stands on four legs and waves a front leg;
// Cleo, Toby, Fern and Sasha stand up on their back legs.
// ---------------------------------------------------------------------------

// ---------------------------------------------------------------------------
// Lulu the Capybara: a calm caramel loaf of a mum, with a little orange on her head
// ---------------------------------------------------------------------------

function buildCapybara(): FriendModel {
  const c = FRIENDS.capybara;
  const trunk: Egg = { centre: [0, 0.78, -0.18], radii: [0.52, 0.46, 0.74] };
  const head: Egg = { centre: [0, 1.18, 0.5], radii: [0.34, 0.32, 0.38] };
  const snout: Egg = { centre: [0, 1.02, 0.78], radii: [0.26, 0.22, 0.22] };
  const eyeY = 1.3;
  const eyeX = 0.2;
  const shoulder = 0.46;
  const leg = () => frontLeg(shoulder, 0.13, c.fur, c.shade, c.toe);
  const ear = (side: number): THREE.BufferGeometry[] => {
    const shell = blob(0.085, { p: [side * 0.25, 1.46, 0.34], s: [1, 1.05, 0.6] });
    return [part(egg(shell, 1), c.ear), lookingOut(shell, blob(0.05, { p: [side * 0.25, 1.46, 0.375], s: [1, 1.05, 0.45] }), c.earInside, { sides: 12, rings: 2 })];
  };
  const noseY = 1.12;

  const body = merge([
    paintGradient(egg(trunk, 3), c.shade, c.fur),
    // Her tummy is pale all along underneath, and further up in front.
    lookingOut(trunk, { centre: [0, 0.735, -0.16], radii: [0.49, 0.435, 0.7] }, c.belly, { sides: 20, rings: 4 }),
    leg().translate(-0.3, shoulder, -0.62),
    leg().translate(0.3, shoulder, -0.62),
    // A big blunt head, a darker snout with a wide nose, and a calm little smile.
    paintGradient(egg(head, 3), c.shade, c.fur),
    lookingOut([head, trunk], snout, c.muzzle, { sides: 20 }),
    lookingOut(snout, blob(0.075, { p: [0, noseY, skinZ(snout, 0, noseY) - 0.029], r: [0.5, 0, 0], s: [1.6, 0.75, 0.8] }), c.nose),
    part(torus(0.07, 0.014, 10, 4, Math.PI), c.mouth, { p: [0, 0.99, skinZ(snout, 0, 0.95) + 0.008], r: [0.2, 0, Math.PI] }),
    ...rosyCheeks(head, 0.27, 1.14, 0.075, c.cheek),
    ...ear(-1),
    ...ear(1),
    // A little orange balanced on top of her head, with a leaf on its stalk.
    paintGradient(at(ball(0.13, 2), { p: [0, 1.59, 0.44], s: [1, 0.9, 1] }), c.orangeShade, c.orange),
    part(cylinder(0.012, 0.016, 0.05, 5), c.toe, { p: [0, 1.73, 0.44] }),
    part(ball(0.05, 1), c.leaf, { p: [0.06, 1.75, 0.45], r: [0, 0, -0.5], s: [1.4, 0.35, 0.8] }),
  ]);

  return {
    body,
    eyes: eyePair(eyeX, skinZ(head, eyeX, eyeY) - 0.004, 0.058),
    arm: leg(),
    base: null,
    lift: 0,
    rig: { eyes: [0, eyeY, 0], armLeft: [-0.3, shoulder, 0.22], armRight: [0.3, shoulder, 0.22] },
    height: topOf(body),
    armRest: 0.08,
    radius: 0.8,
  };
}

// ---------------------------------------------------------------------------
// Cleo the Chameleon: mint green, with a helmet of a crest, eyes on little
// turrets and a tail curled up in rings of light and dark
// ---------------------------------------------------------------------------

function buildChameleon(): FriendModel {
  const c = FRIENDS.chameleon;
  const trunk: Egg = { centre: [0, 0.72, -0.02], radii: [0.34, 0.5, 0.32] };
  const head: Egg = { centre: [0, 1.36, 0.06], radii: [0.3, 0.27, 0.32] };
  const eyeY = 1.42;
  const eyeX = 0.21;
  const turret = (side: number): Egg => ({ centre: [side * eyeX, eyeY, 0.2], radii: [0.12, 0.12, 0.12] });
  // The tail rolls up into a curl behind her, getting thinner as it goes.
  const curl: TubeJoint[] = [
    { p: [0, 0.42, -0.26], r: 0.1 },
    { p: [0, 0.3, -0.44], r: 0.085 },
  ];
  for (let k = 0; k <= 10; k++) {
    const turn = (k / 10) * Math.PI * 1.75;
    const reach = 0.22 * (1 - k / 15);
    curl.push({ p: [0, 0.5 - reach * Math.cos(turn), -0.66 - reach * Math.sin(turn)], r: 0.075 - k * 0.0045 });
  }
  // Nine bands, each made of whole rings of the tail, so that their edges run straight round it.
  const tailAlong = alongTube(curl);
  const tailRings = (curl.length - 1) * 2;
  const tail = paintFaces(tube(curl, 8, 2), (middle) => {
    const ring = Math.min(tailRings - 1, Math.floor(tailAlong(middle) * tailRings));
    return Math.floor(((ring + 0.5) / tailRings) * 9) % 2 === 0 ? c.skin : c.band;
  });
  const foot = (side: number): THREE.BufferGeometry[] => [
    paintGradient(at(ball(0.16, 2), { p: [side * 0.2, 0.24, 0], s: [0.9, 1.1, 1] }), c.shade, c.skin),
    part(ball(0.1, 1), c.shade, { p: [side * 0.19, 0.05, 0.12], s: [1.1, 0.55, 1.5] }),
  ];
  // Two yellow spots on each side, behind her arms, where they are seen: turned round from straight ahead, and raised from level.
  const spots = [-1, 1].flatMap((side) => [[side * 1.95, 0.1], [side * 1.85, 0.6]] as const);

  const body = merge([
    paintGradient(egg(trunk, 3), c.shade, c.skin),
    plumpTummy(trunk, 0.66, 0.2, 0.4, c.belly),
    ...spots.map((place) => patch(trunk, place, 0.055, 0.055, c.spot, { rings: 2 })),
    ...foot(-1),
    ...foot(1),
    tail,
    // A big head with a crest at the back like a helmet, and a wide smile.
    paintGradient(egg(head, 3), c.shade, c.skin),
    paintGradient(at(cone(0.2, 0.36, 10), { p: [0, 1.62, -0.08], r: [-0.65, 0, 0], s: [0.55, 1, 1] }), c.skin, c.casque),
    paintGradient(egg(turret(-1), 2), c.shade, c.skin),
    paintGradient(egg(turret(1), 2), c.shade, c.skin),
    wideSmile(head, 1.29, 0.15, 0.135, 0.015, c.mouth),
    part(ball(0.016, 0), c.nostril, { p: [-0.05, 1.37, skinZ(head, 0.05, 1.37)] }),
    part(ball(0.016, 0), c.nostril, { p: [0.05, 1.37, skinZ(head, 0.05, 1.37)] }),
    ...rosyCheeks(head, 0.2, 1.28, 0.06, c.cheek),
    // A pink flower tucked against her crest.
    ...bloom([0.1, 1.66, -0.02], [0.7, 0.4, 0.6], 0.05, c.flower, c.flowerHeart),
  ]);

  const arm = merge([
    paintGradient(at(capsule(0.065, 0.26, 8, 3), { p: [0, -0.18, 0] }), c.shade, c.skin),
    part(ball(0.08, 1), c.shade, { p: [0, -0.36, 0.02], s: [1, 0.85, 1.1] }),
  ]);

  return {
    body,
    // Each eye looks out from the front of its turret.
    eyes: eyePair(eyeX, skinZ(turret(1), eyeX, eyeY) - 0.012, 0.06),
    arm,
    base: null,
    lift: 0,
    rig: { eyes: [0, eyeY, 0], armLeft: [-0.3, 0.98, 0.04], armRight: [0.3, 0.98, 0.04] },
    height: topOf(body),
    armRest: 0.22,
    radius: 0.6,
  };
}

// ---------------------------------------------------------------------------
// Toby the Toucan: deep blue, with a sunny bib, a great rainbow beak and a
// yellow rain hat, ready for any weather
// ---------------------------------------------------------------------------

function buildToucan(): FriendModel {
  const c = FRIENDS.toucan;
  const trunk: Egg = { centre: [0, 0.68, -0.04], radii: [0.38, 0.56, 0.36] };
  const head: Egg = { centre: [0, 1.4, 0.02], radii: [0.32, 0.31, 0.3] };
  const eyeY = 1.47;
  const eyeX = 0.17;
  // The beak is twelve rings long: two at its base, five in its middle and the rest at its tip.
  const beakBends: TubeJoint[] = [
    { p: [0, 1.34, 0.22], r: 0.14 },
    { p: [0, 1.31, 0.46], r: 0.125 },
    { p: [0, 1.24, 0.68], r: 0.095 },
    { p: [0, 1.13, 0.84], r: 0.06 },
    { p: [0, 1.03, 0.9], r: 0.03 },
  ];
  const beakAlong = alongTube(beakBends);
  const beak = at(
    paintFaces(tube(beakBends, 10, 3), (middle) => {
      const ring = Math.floor(beakAlong(middle) * 12);
      return ring < 2 ? c.beakBase : ring < 7 ? c.beak : c.beakTip;
    }),
    { s: [0.82, 1, 1] },
  );
  // The rain hat is made level, then tipped back a little.
  const hat = at(
    merge([
      paintGradient(at(cylinder(0.32, 0.34, 0.03, 18), { p: [0, 0, -0.04] }), c.hatShade, c.hat),
      paintGradient(at(dome(0.22, 14, 5), { s: [1, 0.85, 1] }), c.hatShade, c.hat),
    ]),
    { p: [0, 1.68, -0.02], r: [-0.22, 0, 0.1] },
  );

  const body = merge([
    paintGradient(egg(trunk, 3), c.shade, c.body),
    paintGradient(lookingOut(trunk, { centre: [0, 0.98, 0.2], radii: [0.26, 0.3, 0.17] }, c.bib, { sides: 24, proud: 0.002 }), c.bibShade, c.bib),
    // A flat tail with red feathers under it.
    part(ball(1, 2), c.body, { p: [0, 0.4, -0.42], r: [0.55, 0, 0], s: [0.17, 0.4, 0.07] }),
    part(ball(1, 1), c.tail, { p: [0, 0.3, -0.3], r: [0.55, 0, 0], s: [0.13, 0.12, 0.07] }),
    // Short blue legs and wide blue feet.
    part(cylinder(0.04, 0.045, 0.2, 6), c.feet, { p: [-0.14, 0.13, 0.06] }),
    part(cylinder(0.04, 0.045, 0.2, 6), c.feet, { p: [0.14, 0.13, 0.06] }),
    part(ball(0.09, 1), c.feet, { p: [-0.14, 0.04, 0.14], s: [1.2, 0.45, 1.6] }),
    part(ball(0.09, 1), c.feet, { p: [0.14, 0.04, 0.14], s: [1.2, 0.45, 1.6] }),
    paintGradient(egg(head, 3), c.shade, c.body),
    // Sky-blue rings round his eyes, pink cheeks, and the beak.
    patch(head, placeAt(head, -eyeX, eyeY), 0.1, 0.1, c.eyeRing, { sides: 16, rings: 2 }),
    patch(head, placeAt(head, eyeX, eyeY), 0.1, 0.1, c.eyeRing, { sides: 16, rings: 2 }),
    ...rosyCheeks(head, 0.22, 1.3, 0.06, c.cheek),
    beak,
    hat,
  ]);

  const arm = merge([part(ball(0.2, 2), c.body, { p: [-0.03, -0.27, -0.02], s: [0.3, 1.45, 0.85] })]);

  return {
    body,
    eyes: eyePair(eyeX, skinZ(head, eyeX, eyeY) + 0.015, 0.055),
    arm,
    base: null,
    lift: 0,
    rig: { eyes: [0, eyeY, 0], armLeft: [-0.36, 0.96, -0.02], armRight: [0.36, 0.96, -0.02] },
    height: topOf(body),
    armRest: 0.12,
    radius: 0.6,
  };
}

// ---------------------------------------------------------------------------
// Fern the Frog: round and spring green, with big eyes on top of her head,
// the widest smile on the island and a flower by one eye
// ---------------------------------------------------------------------------

function buildFrog(): FriendModel {
  const c = FRIENDS.frog;
  const trunk: Egg = { centre: [0, 0.5, 0], radii: [0.48, 0.48, 0.42] };
  const head: Egg = { centre: [0, 0.98, 0.06], radii: [0.46, 0.32, 0.4] };
  const eyeY = 1.24;
  const eyeX = 0.22;
  const bump = (side: number): Egg => ({ centre: [side * eyeX, eyeY, 0.12], radii: [0.15, 0.15, 0.15] });
  const bumpFront = skinZ(bump(1), eyeX, eyeY);
  // Big back legs folded at her sides, and long webbed feet.
  const leg = (side: number): THREE.BufferGeometry[] => [
    paintGradient(at(ball(1, 2), { p: [side * 0.4, 0.22, -0.04], s: [0.2, 0.2, 0.34] }), c.shade, c.skin),
    part(ball(0.12, 1), c.shade, { p: [side * 0.42, 0.035, 0.28], r: [0, side * 0.3, 0], s: [1, 0.3, 1.8] }),
    ...[-1, 0, 1].map((i) =>
      part(ball(0.045, 0), c.toe, { p: [side * 0.42 + i * 0.075 + side * 0.06, 0.035, 0.48 - Math.abs(i) * 0.03], s: [1, 0.6, 1] }),
    ),
  ];
  const spot = (on: Egg, round: number, up: number, size: number) => patch(on, [round, up], size * 1.1, size * 0.9, c.spot, { spin: round, proud: 0.004 });
  // White round each eye, so her eyes look big and bright.
  const white = (side: number) => lookingOut([bump(side), head], blob(0.11, { p: [side * eyeX, eyeY, bumpFront - 0.03], s: [1, 1, 0.4] }), c.eyeWhite);

  const body = merge([
    paintGradient(egg(trunk, 3), c.shade, c.skin),
    plumpTummy(trunk, 0.4, 0.355, 0.34, c.belly),
    ...leg(-1),
    ...leg(1),
    paintGradient(egg(head, 3), c.shade, c.skin),
    paintGradient(egg(bump(-1), 2), c.skin, c.skin),
    paintGradient(egg(bump(1), 2), c.skin, c.skin),
    white(-1),
    white(1),
    spot(trunk, Math.PI * 0.75, 0.3, 0.07),
    spot(trunk, -Math.PI * 0.75, 0.3, 0.07),
    spot(trunk, Math.PI, 0.1, 0.08),
    spot(head, Math.PI * 0.8, 0.7, 0.06),
    spot(head, -Math.PI * 0.8, 0.7, 0.06),
    wideSmile(head, 0.97, 0.24, 0.17, 0.018, c.mouth),
    part(ball(0.018, 0), c.nostril, { p: [-0.06, 1.06, skinZ(head, 0.06, 1.06)] }),
    part(ball(0.018, 0), c.nostril, { p: [0.06, 1.06, skinZ(head, 0.06, 1.06)] }),
    ...rosyCheeks(head, 0.33, 0.96, 0.075, c.cheek),
    ...bloom([0.4, 1.17, 0.0], [0.5, 1, 0.3], 0.06, c.flower, c.flowerHeart),
  ]);

  const arm = merge([
    paintGradient(at(capsule(0.07, 0.22, 8, 3), { p: [0, -0.18, 0] }), c.shade, c.skin),
    part(ball(0.08, 1), c.skin, { p: [0, -0.35, 0.03], s: [1.2, 0.55, 1] }),
    ...[-1, 0, 1].map((i) => part(ball(0.03, 0), c.toe, { p: [i * 0.06, -0.37, 0.1 - Math.abs(i) * 0.02] })),
  ]);

  return {
    body,
    eyes: eyePair(eyeX, bumpFront + 0.002, 0.07),
    arm,
    base: null,
    lift: 0,
    rig: { eyes: [0, eyeY, 0], armLeft: [-0.42, 0.72, 0.12], armRight: [0.42, 0.72, 0.12] },
    height: topOf(body),
    armRest: 0.3,
    radius: 0.65,
  };
}

// ---------------------------------------------------------------------------
// Sasha the Sloth: soft and shaggy, with a pale face, a sleepy smile, long
// arms with gentle claws, and a nightcap, as she is always ready for a nap
// ---------------------------------------------------------------------------

function buildSloth(): FriendModel {
  const c = FRIENDS.sloth;
  const trunk: Egg = { centre: [0, 0.76, 0], radii: [0.4, 0.56, 0.36] };
  const head: Egg = { centre: [0, 1.52, 0.04], radii: [0.34, 0.31, 0.32] };
  const face: Egg = { centre: [0, 1.5, 0.22], radii: [0.27, 0.23, 0.16] };
  const eyeY = 1.55;
  const eyeX = 0.13;
  // The dark stripe that runs down and out from each eye.
  const stripe = (side: number) =>
    lookingOut(
      [face, head],
      blob(0.075, {
        p: [side * 0.135, eyeY - 0.035, skinZ(face, 0.135, eyeY - 0.035) - 0.012],
        r: [0, side * 0.35, side * 0.55],
        s: [1, 1.5, 0.4],
      }),
      c.mask,
    );
  const claws = (x: number, y: number, z: number, size: number): THREE.BufferGeometry[] =>
    [-1, 0, 1].map((i) => part(cone(size * 0.35, size, 5), c.claw, { p: [x + i * size * 0.6, y, z], r: [1.2, 0, 0] }));
  const cap = merge([
    paintGradient(
      tube(
        [
          { p: [0, 1.73, 0.02], r: 0.28 },
          { p: [0.04, 1.96, 0], r: 0.17 },
          { p: [0.2, 2.1, -0.02], r: 0.08 },
          { p: [0.38, 2.04, -0.02], r: 0.035 },
        ],
        12,
        3,
      ),
      c.capShade,
      c.cap,
    ),
    part(torus(0.28, 0.05, 18, 5), c.capTrim, { p: [0, 1.73, 0.02], r: [Math.PI / 2 - 0.08, 0, 0] }),
    part(ball(0.075, 1), c.capTrim, { p: [0.42, 2.0, -0.02] }),
    part(extrude(starShape(0.06, 0.028), 0.02, 0.006, 2), c.star, { p: [-0.12, 1.9, 0.19], r: [-0.4, -0.3, 0.2] }),
    part(extrude(starShape(0.045, 0.021), 0.02, 0.006, 2), c.star, { p: [0.12, 2.02, 0.1], r: [-0.6, 0.4, -0.2] }),
  ]);

  const body = merge([
    paintGradient(egg(trunk, 3), c.shade, c.fur),
    plumpTummy(trunk, 0.66, 0.256, 0.4, c.belly),
    // Short legs with long, gentle claws.
    paintGradient(at(ball(0.16, 2), { p: [-0.2, 0.14, 0.06], s: [1, 0.85, 1.1] }), c.shade, c.fur),
    paintGradient(at(ball(0.16, 2), { p: [0.2, 0.14, 0.06], s: [1, 0.85, 1.1] }), c.shade, c.fur),
    ...claws(-0.2, 0.05, 0.22, 0.09),
    ...claws(0.2, 0.05, 0.22, 0.09),
    // A round head with a pale face, a dark stripe from each eye, a big nose and a sleepy smile.
    paintGradient(egg(head, 3), c.shade, c.fur),
    lookingOut(head, face, c.face, { sides: 20 }),
    stripe(-1),
    stripe(1),
    part(ball(0.05, 1), c.nose, { p: [0, 1.47, skinZ(face, 0, 1.47) - 0.006], s: [1.4, 0.9, 0.8] }),
    part(torus(0.06, 0.012, 10, 4, Math.PI), c.mouth, { p: [0, 1.4, skinZ(face, 0, 1.37) + 0.008], r: [0.3, 0, Math.PI] }),
    ...rosyCheeks(face, 0.205, 1.4, 0.055, c.cheek, 0.002),
    cap,
  ]);

  // Long arms, for hugging branches, with three claws on each hand.
  const arm = merge([
    paintGradient(at(capsule(0.085, 0.46, 8, 3), { p: [0, -0.3, 0] }), c.shade, c.fur),
    cuffedPaw(0.085, [0, -0.6, 0.02], [0.1, 0.1, 0.1], c.fur),
    ...claws(0, -0.66, 0.08, 0.08),
  ]);

  return {
    body,
    eyes: eyePair(eyeX, skinZ(face, eyeX, eyeY) + 0.022, 0.05),
    arm,
    base: null,
    lift: 0,
    rig: { eyes: [0, eyeY, 0], armLeft: [-0.38, 1.14, 0.02], armRight: [0.38, 1.14, 0.02] },
    height: topOf(body),
    armRest: 0.16,
    radius: 0.62,
  };
}

// ---------------------------------------------------------------------------
// The friends of Stardust Moon. All five stand up on their back legs.
// ---------------------------------------------------------------------------

// ---------------------------------------------------------------------------
// Mimi the Mouse: small and lilac, with two big round ears, a long pink tail
// and a bow as yellow as cheese
// ---------------------------------------------------------------------------

function buildMouse(): FriendModel {
  const c = FRIENDS.mouse;
  const trunk = blob(0.4, { p: [0, 0.5, 0], s: [1, 1.15, 0.92] });
  const head: Egg = { centre: [0, 1.12, 0.05], radii: [0.4, 0.36, 0.38] };
  const snout: Egg = { centre: [0, 1.04, 0.36], radii: [0.19, 0.14, 0.17] };
  const eyeY = 1.17;
  const eyeX = 0.16;
  const noseY = 1.08;
  /** One big round ear: a saucer of fur, pink inside. */
  const ear = (side: number): THREE.BufferGeometry[] => {
    const saucer = blob(0.27, { p: [side * 0.4, 1.52, -0.02], s: [1, 1, 0.22] });
    return [part(egg(saucer, 2), c.ear), plump(saucer, [0, 0], 0.21, 0.21, c.earInside, { sides: 20, rings: 3 })];
  };

  const body = merge([
    paintGradient(egg(trunk, 3), c.shade, c.fur),
    plumpTummy(trunk, 0.44, 0.23, 0.295, c.belly),
    part(ball(0.14, 2), c.paw, { p: [-0.2, 0.08, 0.2], s: [1, 0.55, 1.5] }),
    part(ball(0.14, 2), c.paw, { p: [0.2, 0.08, 0.2], s: [1, 0.55, 1.5] }),
    // A long tail that trails over the ground and curls up at one side of her.
    part(
      tube(
        [
          { p: [0.05, 0.28, -0.32], r: 0.045 },
          { p: [0.3, 0.1, -0.52], r: 0.04 },
          { p: [0.6, 0.08, -0.4], r: 0.034 },
          { p: [0.76, 0.2, -0.2], r: 0.028 },
          { p: [0.7, 0.4, -0.1], r: 0.022 },
        ],
        6,
        3,
      ),
      c.tail,
    ),
    // A round head with a pale, pointed snout and a pink nose.
    paintGradient(egg(head, 3), c.shade, c.fur),
    lookingOut(head, snout, c.belly),
    part(ball(0.05, 1), c.nose, { p: [0, noseY, skinZ(snout, 0, noseY) + 0.008], s: [1.2, 0.95, 0.9] }),
    part(torus(0.045, 0.011, 8, 4, Math.PI), c.mouth, { p: [0, 0.99, skinZ(snout, 0, 0.97) + 0.01], r: [0.2, 0, Math.PI] }),
    ...rosyCheeks(head, 0.27, 1.06, 0.065, c.cheek),
    ...ear(-1),
    ...ear(1),
    // Her bow, between her ears.
    part(ball(0.1, 1), c.bow, { p: [-0.1, 1.52, 0.1], r: [0, 0, 0.35], s: [1.15, 0.75, 0.45] }),
    part(ball(0.1, 1), c.bow, { p: [0.1, 1.52, 0.1], r: [0, 0, -0.35], s: [1.15, 0.75, 0.45] }),
    part(ball(0.05, 1), c.bowKnot, { p: [0, 1.52, 0.13] }),
  ]);

  const arm = merge([
    paintGradient(at(capsule(0.085, 0.26, 8, 3), { p: [0, -0.2, 0] }), c.shade, c.fur),
    cuffedPaw(0.085, [0, -0.39, 0.02], [0.095, 0.095, 0.095], c.paw),
  ]);

  return {
    body,
    eyes: eyePair(eyeX, skinZ(head, eyeX, eyeY) - 0.012, 0.052),
    arm,
    base: null,
    lift: 0,
    rig: { eyes: [0, eyeY, 0], armLeft: [-0.36, 0.78, 0.03], armRight: [0.36, 0.78, 0.03] },
    height: topOf(body),
    armRest: 0.2,
    radius: 0.62,
  };
}

/** A long round foot at one side of Luna or Cosmo, with a pale sock on its toes. */
function sockedFoot(x: number, fur: string, sock: string): THREE.BufferGeometry[] {
  const foot = blob(0.17, { p: [x, 0.12, 0.2], s: [1, 0.7, 1.4] });
  return [part(egg(foot, 2), fur), lookingOut(foot, blob(0.09, { p: [x, 0.09, 0.4], s: [1.1, 0.8, 0.7] }), sock, { rings: 2 })];
}

// ---------------------------------------------------------------------------
// Luna the Cat: as blue as the night sky, with a crescent moon on her
// forehead, a gold star on her collar and a pale tip to her tail
// ---------------------------------------------------------------------------

function buildCat(): FriendModel {
  const c = FRIENDS.cat;
  const trunk = blob(0.42, { p: [0, 0.56, 0], s: [1, 1.22, 0.9] });
  const head: Egg = { centre: [0, 1.3, 0.05], radii: [0.44, 0.37, 0.39] };
  const eyeY = 1.34;
  const eyeX = 0.18;
  const ear = (side: number): THREE.BufferGeometry[] => [
    // Its foot is deep in her head, or a corner of it would stand out at the side.
    part(cone(0.196, 0.415, 8), c.fur, { p: [side * 0.2624, 1.6936, 0.02], r: [0, 0, -side * 0.28], s: [1, 1, 0.55] }),
    part(cone(0.1, 0.22, 8), c.earInside, { p: [side * 0.265, 1.69, 0.065], r: [0, 0, -side * 0.28], s: [1, 1, 0.45] }),
  ];
  const whiskers = (side: number) => lookingOut(head, blob(0.13, { p: [side * 0.09, 1.19, 0.37], s: [1.15, 0.85, 0.8] }), c.muzzle);
  // The moon on her forehead lies on the slope of her brow, a little way proud of her fur.
  const markY = 1.52;
  const brow = new THREE.Vector3(0, markY, skinZ(head, 0, markY));
  const browOut = new THREE.Vector3(0, (brow.y - head.centre[1]) / head.radii[1] ** 2, (brow.z - head.centre[2]) / head.radii[2] ** 2).normalize();
  const markAt = brow.addScaledVector(browOut, 0.012);
  const mark = part(extrude(moonShape(0.085, 0.3, "right"), 0.02, 0.006, 2).translate(-0.04, 0, 0), c.moon, {
    p: [markAt.x, markAt.y, markAt.z],
    r: turnTo(browOut, FORWARD, 0.35),
  });

  /** A long tail that curls up beside her. */
  const tail: TubeJoint[] = [
    { p: [0.1, 0.32, -0.36], r: 0.085 },
    { p: [0.42, 0.24, -0.48], r: 0.08 },
    { p: [0.68, 0.45, -0.38], r: 0.075 },
    { p: [0.72, 0.8, -0.3], r: 0.07 },
    { p: [0.6, 1.02, -0.26], r: 0.065 },
  ];

  const body = merge([
    paintGradient(egg(trunk, 3), c.shade, c.fur),
    plumpTummy(trunk, 0.56, 0.22, 0.29, c.belly),
    ...sockedFoot(-0.22, c.fur, c.paw),
    ...sockedFoot(0.22, c.fur, c.paw),
    paintGradient(tube(tail, 8, 3), c.shade, c.fur),
    tipOn(tail, 0.085, 0.095, c.tailTip),
    // A wide head with two pale whisker pads, a pink nose and pointed ears.
    paintGradient(egg(head, 3), c.shade, c.fur),
    whiskers(-1),
    whiskers(1),
    part(ball(0.045, 1), c.nose, { p: [0, 1.255, 0.488], s: [1.3, 0.85, 0.8] }),
    part(torus(0.04, 0.01, 8, 4, Math.PI), c.mouth, { p: [0, 1.17, 0.474], r: [0, 0, Math.PI] }),
    ...rosyCheeks(head, 0.3, 1.2, 0.07, c.cheek),
    ...ear(-1),
    ...ear(1),
    mark,
    // A pink collar with a little gold star.
    part(torus(0.27, 0.05, 16, 6), c.collar, { p: [0, 0.99, 0.02], r: [Math.PI / 2, 0, 0] }),
    part(extrude(starShape(0.075, 0.035), 0.03, 0.01, 2), c.charm, { p: [0, 0.92, 0.33], r: [-0.2, 0, 0] }),
  ]);

  const arm = merge([
    paintGradient(at(capsule(0.1, 0.32, 8, 3), { p: [0, -0.24, 0] }), c.shade, c.fur),
    cuffedPaw(0.1, [0, -0.46, 0.02], [0.115, 0.115, 0.115], c.paw),
  ]);

  return {
    body,
    eyes: eyePair(eyeX, skinZ(head, eyeX, eyeY) - 0.012, 0.052),
    arm,
    base: null,
    lift: 0,
    rig: { eyes: [0, eyeY, 0], armLeft: [-0.38, 0.9, 0.03], armRight: [0.38, 0.9, 0.03] },
    height: topOf(body),
    armRest: 0.2,
    radius: 0.66,
  };
}

// ---------------------------------------------------------------------------
// Cosmo the Dog: a golden pup with floppy brown ears, a patch round one eye,
// a happy tail and a star on his blue collar
// ---------------------------------------------------------------------------

function buildDog(): FriendModel {
  const c = FRIENDS.dog;
  const trunk = blob(0.42, { p: [0, 0.56, 0], s: [1, 1.2, 0.9] });
  const head: Egg = { centre: [0, 1.28, 0.05], radii: [0.42, 0.38, 0.4] };
  const muzzle: Egg = { centre: [0, 1.15, 0.4], radii: [0.21, 0.155, 0.17] };
  const eyeY = 1.35;
  const eyeX = 0.17;
  /** How far the brown patch round his eye rises: only beside the eye, for under it the patch would swallow it. */
  const besideTheEye = (out: number) => (out > 0.6 && out < 1 ? 0.0125 : 0);
  /** One floppy ear, hanging down beside his face. */
  const ear = (side: number) => part(ball(0.15, 2), c.ear, { p: [side * 0.45, 1.2, 0.02], r: [0, 0, side * 0.16], s: [0.5, 1.7, 0.85] });
  const noseY = 1.22;
  /** A happy tail, up and out to one side. */
  const tail: TubeJoint[] = [
    { p: [-0.12, 0.42, -0.34], r: 0.075 },
    { p: [-0.42, 0.62, -0.42], r: 0.065 },
    { p: [-0.56, 0.9, -0.36], r: 0.05 },
  ];

  const body = merge([
    paintGradient(egg(trunk, 3), c.shade, c.fur),
    plumpTummy(trunk, 0.5, 0.24, 0.31, c.belly),
    ...sockedFoot(-0.22, c.fur, c.paw),
    ...sockedFoot(0.22, c.fur, c.paw),
    paintGradient(tube(tail, 8, 3), c.shade, c.fur),
    tipOn(tail, 0.065, 0.075, c.tailTip),
    // A round head, a pale muzzle with a big dark nose, and a patch round one eye.
    paintGradient(egg(head, 3), c.shade, c.fur),
    plump(head, placeAt(head, eyeX, eyeY + 0.01), 0.135, 0.151, c.patch, { sides: 20, rings: 4, proud: 0.005, swell: besideTheEye }),
    lookingOut(head, muzzle, c.muzzle),
    part(ball(0.07, 1), c.nose, { p: [0, noseY, skinZ(muzzle, 0, noseY)], s: [1.3, 0.9, 0.85] }),
    part(torus(0.05, 0.012, 8, 4, Math.PI), c.mouth, { p: [0, 1.125, skinZ(muzzle, 0, 1.1) + 0.009], r: [0.15, 0, Math.PI] }),
    part(ball(0.04, 1), c.tongue, { p: [0, 1.06, skinZ(muzzle, 0, 1.06) + 0.006], s: [0.85, 1, 0.4] }),
    ...rosyCheeks(head, 0.3, 1.18, 0.07, c.cheek),
    ear(-1),
    ear(1),
    // A blue collar with a gold star for a tag.
    part(torus(0.27, 0.05, 16, 6), c.collar, { p: [0, 0.98, 0.02], r: [Math.PI / 2, 0, 0] }),
    part(extrude(starShape(0.075, 0.035), 0.03, 0.01, 2), c.tag, { p: [0, 0.91, 0.33], r: [-0.2, 0, 0] }),
  ]);

  const arm = merge([
    paintGradient(at(capsule(0.1, 0.32, 8, 3), { p: [0, -0.24, 0] }), c.shade, c.fur),
    cuffedPaw(0.1, [0, -0.46, 0.02], [0.115, 0.115, 0.115], c.paw),
  ]);

  return {
    body,
    // Far enough forward to sit on the patch as well as on his fur.
    eyes: eyePair(eyeX, skinZ(head, eyeX, eyeY) + 0.007, 0.052),
    arm,
    base: null,
    lift: 0,
    rig: { eyes: [0, eyeY, 0], armLeft: [-0.38, 0.9, 0.03], armRight: [0.38, 0.9, 0.03] },
    height: topOf(body),
    armRest: 0.2,
    radius: 0.66,
  };
}

// ---------------------------------------------------------------------------
// Nova the Cow: white with plum patches, a wide pink muzzle, two little horns
// and a golden bell. She is the cow who jumps over things
// ---------------------------------------------------------------------------

function buildCow(): FriendModel {
  const c = FRIENDS.cow;
  const trunk: Egg = { centre: [0, 0.7, 0], radii: [0.5, 0.62, 0.46] };
  const head: Egg = { centre: [0, 1.52, 0.06], radii: [0.42, 0.37, 0.38] };
  const muzzle: Egg = { centre: [0, 1.36, 0.34], radii: [0.3, 0.18, 0.2] };
  const eyeY = 1.62;
  const eyeX = 0.17;
  /** A round patch on her coat: `round` turns from her front towards her right side, `up` from her middle towards her top. */
  const blotch = (on: Egg, round: number, up: number, size: number, spin: number) =>
    plump(on, [round, up], size * 1.1, size * 0.78, c.patch, { spin, sides: 16, rings: size > 0.2 ? 3 : 2, proud: 0.005 });
  const ear = (side: number): THREE.BufferGeometry[] => {
    const flap = blob(0.13, { p: [0, 0, 0], s: [1.5, 0.7, 0.45] });
    const inside = lookingOut(flap, blob(0.08, { p: [side * 0.01, 0, 0.045], s: [1.5, 0.7, 0.4] }), c.earInside, { sides: 14, rings: 2 });
    return [part(egg(flap, 2), c.coat), inside].map((piece) => at(piece, { p: [side * 0.5, 1.66, 0], r: [0, 0, -side * 0.15] }));
  };
  /** A short leg that ends in a dark hoof. */
  const leg = (side: number): THREE.BufferGeometry[] => {
    const own = blob(0.2, { p: [side * 0.24, 0.17, 0.08], s: [1, 0.85, 1.15] });
    return [part(egg(own, 2), c.coat), lookingOut(own, blob(0.15, { p: [side * 0.24, 0.076, 0.2], s: [1.1, 0.5, 1.15] }), c.hoof, { proud: 0.003 })];
  };
  const horn = (side: number) => part(cone(0.055, 0.2, 8), c.horn, { p: [side * 0.22, 1.93, 0.02], r: [0, 0, -side * 0.4] });
  const nostril = (side: number) => lyingOn(muzzle, side * 0.1, 1.41, 0.03, c.nostril, { high: 1.2, rings: 2 });

  const body = merge([
    paintGradient(egg(trunk, 3), c.shade, c.coat),
    blotch(trunk, 1.35, 0.25, 0.24, 0.14),
    blotch(trunk, 2.3, -0.25, 0.2, 1.56),
    blotch(trunk, -1.2, -0.2, 0.22, 0.69),
    blotch(trunk, -2.2, 0.4, 0.24, 0.84),
    blotch(trunk, 3.1, 0.2, 0.2, 1),
    blotch(trunk, 0.75, -0.55, 0.15, 0.57),
    ...leg(-1),
    ...leg(1),
    // A thin tail with a dark tuft at its end.
    part(
      tube(
        [
          { p: [0, 0.5, -0.42], r: 0.03 },
          { p: [-0.3, 0.32, -0.56], r: 0.028 },
          { p: [-0.55, 0.42, -0.4], r: 0.026 },
        ],
        6,
        3,
      ),
      c.coat,
    ),
    part(ball(0.07, 1), c.patch, { p: [-0.58, 0.46, -0.38], s: [0.9, 1.2, 0.9] }),
    // Her head: a wide pink muzzle, ears out to the sides, two little horns and a dark tuft between them.
    paintGradient(egg(head, 3), c.shade, c.coat),
    blotch(head, -1.15, 0.9, 0.15, 1.22),
    blotch(head, 1.6, 0.1, 0.14, 0.78),
    lookingOut(head, muzzle, c.muzzle, { sides: 20 }),
    nostril(-1),
    nostril(1),
    part(torus(0.07, 0.014, 10, 4, Math.PI), c.mouth, { p: [0, 1.31, skinZ(muzzle, 0, 1.28) + 0.008], r: [0.2, 0, Math.PI] }),
    ...rosyCheeks(head, 0.3, 1.52, 0.07, c.cheek),
    ...ear(-1),
    ...ear(1),
    horn(-1),
    horn(1),
    part(ball(0.1, 1), c.patch, { p: [0, 1.88, 0.12], s: [1.2, 0.7, 1] }),
    // A blue collar, and a golden bell under her chin.
    part(torus(0.3, 0.045, 16, 6), c.collar, { p: [0, 1.2, 0.03], r: [Math.PI / 2, 0, 0] }),
    part(ball(0.03, 0), c.bell, { p: [0, 1.15, 0.4] }),
    part(dome(0.095, 10, 4), c.bell, { p: [0, 1.04, 0.45] }),
    part(ball(0.035, 1), c.bellShade, { p: [0, 1.03, 0.46] }),
  ]);

  const arm = merge([
    paintGradient(at(capsule(0.115, 0.36, 8, 3), { p: [0, -0.27, 0] }), c.shade, c.coat),
    cuffedPaw(0.115, [0, -0.52, 0.01], [0.13, 0.104, 0.13], c.hoof),
  ]);

  return {
    body,
    eyes: eyePair(eyeX, skinZ(head, eyeX, eyeY) - 0.012, 0.055),
    arm,
    base: null,
    lift: 0,
    rig: { eyes: [0, eyeY, 0], armLeft: [-0.47, 1.12, 0.03], armRight: [0.47, 1.12, 0.03] },
    height: topOf(body),
    armRest: 0.18,
    radius: 0.75,
  };
}

// ---------------------------------------------------------------------------
// Dusty the Sheep: a cloud of cream wool on two thin legs, with a mop of wool
// on his head and a red bow tie
// ---------------------------------------------------------------------------

function buildSheep(): FriendModel {
  const c = FRIENDS.sheep;
  const fleece: Egg = { centre: [0, 0.7, 0], radii: [0.42, 0.48, 0.4] };
  const head: Egg = { centre: [0, 1.36, 0.08], radii: [0.3, 0.31, 0.3] };
  const muzzle: Egg = { centre: [0, 1.25, 0.28], radii: [0.17, 0.13, 0.14] };
  const eyeY = 1.4;
  const eyeX = 0.13;
  /** One curl of wool. Light curls and shaded ones take turns. */
  const curl = (x: number, y: number, z: number, size: number, light: boolean) => part(ball(size, 1), light ? c.wool : c.woolShade, { p: [x, y, z] });
  // Curls all over his fleece, the same on the left as on the right, and none where his legs come out.
  const coat: THREE.BufferGeometry[] = [];
  for (const d of evenDirections(22)) {
    const y = fleece.centre[1] + d.y * fleece.radii[1];
    if (y < 0.36) continue;
    const mix = Math.abs(d.y * 7.3 + d.z * 3.1) % 1;
    coat.push(curl(d.x * fleece.radii[0], y, fleece.centre[2] + d.z * fleece.radii[2], 0.17 + 0.05 * mix, mix > 0.45));
  }
  const ear = (side: number): THREE.BufferGeometry[] => {
    const flap = blob(0.1, { p: [0, 0, 0], s: [1.5, 0.6, 0.5] });
    const inside = lookingOut(flap, blob(0.06, { p: [side * 0.011, -0.001, 0.035], s: [1.5, 0.6, 0.4] }), c.earInside, { sides: 12, rings: 2 });
    return [part(egg(flap, 1), c.ear), inside].map((piece) => at(piece, { p: [side * 0.36, 1.42, 0.05], r: [0, 0, -side * 0.35] }));
  };
  const leg = (side: number): THREE.BufferGeometry[] => [
    part(cylinder(0.085, 0.095, 0.32, 8), c.leg, { p: [side * 0.18, 0.22, 0.05] }),
    part(ball(0.12, 1), c.hoof, { p: [side * 0.18, 0.06, 0.09], s: [1, 0.5, 1.25] }),
  ];
  const noseY = 1.3;

  const body = merge([
    part(egg(fleece, 1), c.woolShade),
    ...coat,
    ...leg(-1),
    ...leg(1),
    // His bare face, with a paler muzzle and ears that stick out sideways.
    part(egg(head, 3), c.face),
    lookingOut(head, muzzle, c.muzzle),
    part(ball(0.04, 1), c.nose, { p: [0, noseY, skinZ(muzzle, 0, noseY)], s: [1.4, 0.8, 0.7] }),
    part(torus(0.04, 0.01, 8, 4, Math.PI), c.mouth, { p: [0, 1.225, skinZ(muzzle, 0, 1.2) + 0.008], r: [0.2, 0, Math.PI] }),
    ...rosyCheeks(head, 0.2, 1.3, 0.055, c.cheek),
    ...ear(-1),
    ...ear(1),
    // A mop of wool on top of his head and down the back of it.
    curl(0, 1.7, 0.04, 0.15, true),
    curl(0, 1.645, 0.2, 0.11, false),
    curl(-0.17, 1.66, 0.08, 0.13, false),
    curl(0.17, 1.66, 0.08, 0.13, false),
    curl(0, 1.5, -0.2, 0.17, true),
    curl(-0.2, 1.48, -0.12, 0.14, false),
    curl(0.2, 1.48, -0.12, 0.14, false),
    // A red bow tie, in front of his wool.
    part(ball(0.085, 1), c.tie, { p: [-0.09, 1.08, 0.44], r: [0, 0, 0.3], s: [1.1, 0.8, 0.5] }),
    part(ball(0.085, 1), c.tie, { p: [0.09, 1.08, 0.44], r: [0, 0, -0.3], s: [1.1, 0.8, 0.5] }),
    part(ball(0.045, 0), c.tieKnot, { p: [0, 1.08, 0.46] }),
  ]);

  // A thin arm with a hoof, and a cuff of wool at the shoulder.
  const arm = merge([
    part(capsule(0.07, 0.3, 8, 3), c.leg, { p: [0, -0.25, 0] }),
    cuffedPaw(0.07, [0, -0.46, 0.01], [0.095, 0.076, 0.095], c.hoof),
    part(ball(0.11, 1), c.wool, { p: [0, -0.03, 0] }),
  ]);

  return {
    body,
    eyes: eyePair(eyeX, skinZ(head, eyeX, eyeY) - 0.012, 0.048),
    arm,
    base: null,
    lift: 0,
    rig: { eyes: [0, eyeY, 0], armLeft: [-0.46, 1, 0.03], armRight: [0.46, 1, 0.03] },
    height: topOf(body),
    armRest: 0.2,
    radius: 0.66,
  };
}

// ---------------------------------------------------------------------------
// The friends of Sparkle Reef. Simon, Otis, Della and Polly float a little
// way above the sand and bob in the water; Opal sits on the sea floor.
// ---------------------------------------------------------------------------

// ---------------------------------------------------------------------------
// Simon the Seahorse: sunny orange, with a long snout, a little crown, a fin
// on his back and a tail that curls forward under him
// ---------------------------------------------------------------------------

function buildSeahorse(): FriendModel {
  const c = FRIENDS.seahorse;
  const trunk: Egg = { centre: [0, 0.92, 0], radii: [0.29, 0.4, 0.29] };
  const belly = { y: 0.91, wide: 0.17, high: 0.26 };
  const head: Egg = { centre: [0, 1.5, 0.05], radii: [0.26, 0.24, 0.26] };
  const eyeY = 1.56;
  const eyeX = 0.15;
  /** One of the ridges that go across his belly, at this height: a bow that runs out into his skin just where the pale belly ends. */
  const ridge = (y: number) => {
    const skin = trunk.radii[0] * Math.sqrt(1 - ((y - trunk.centre[1]) / trunk.radii[1]) ** 2);
    const front = skin + 0.022;
    const turn = (belly.wide / skin) * Math.sqrt(1 - ((y - belly.y) / belly.high) ** 2);
    const middle = (front ** 2 - skin ** 2) / 2 / (front - skin * Math.cos(turn));
    const reach = Math.atan2(skin * Math.sin(turn), skin * Math.cos(turn) - middle) + 0.1;
    return part(torus(front - middle - 0.013, 0.013, 10, 4, reach * 2), c.ridge, { p: [0, y, middle], r: [Math.PI / 2, 0, Math.PI / 2 - reach] });
  };
  /** One point of his crown: a soft little cone with a round tip. */
  const point = (y: number, z: number, lean: number, tall: number): THREE.BufferGeometry[] => [
    part(cone(0.055, tall, 6), c.crest, { p: [0, y, z], r: [lean, 0, 0] }),
    part(ball(0.03, 0), c.crest, { p: [0, y + (Math.cos(lean) * tall) / 2, z + (Math.sin(lean) * tall) / 2] }),
  ];
  const cheek = (side: number) => lyingOn(head, side * 0.2, 1.45, 0.06, c.cheek, { rings: 2 });

  const body = merge([
    // His tail goes down behind him, turns under him and curls forward and up, like a spring.
    part(
      tube(
        [
          { p: [0, 0.62, -0.05], r: 0.15 },
          { p: [0, 0.4, -0.15], r: 0.125 },
          { p: [0, 0.2, -0.1], r: 0.1 },
          { p: [0, 0.1, 0.06], r: 0.08 },
          { p: [0, 0.15, 0.23], r: 0.062 },
          { p: [0, 0.3, 0.27], r: 0.048 },
          { p: [0, 0.38, 0.17], r: 0.038 },
          { p: [0, 0.31, 0.1], r: 0.03 },
        ],
        8,
        3,
      ),
      c.tail,
    ),
    paintGradient(egg(trunk, 3), c.shade, c.body),
    tummy(trunk, belly.y, belly.wide, belly.high, c.belly),
    ridge(0.72),
    ridge(0.84),
    ridge(0.96),
    ridge(1.08),
    // The fin on his back: a thin fan with three ribs.
    part(ball(0.2, 1), c.fin, { p: [0, 0.98, -0.34], s: [0.06, 1, 0.8] }),
    part(rod([0, 0.98, -0.24], [0, 1.12, -0.46], 0.016, 4), c.finRib),
    part(rod([0, 0.98, -0.24], [0, 0.98, -0.49], 0.016, 4), c.finRib),
    part(rod([0, 0.98, -0.24], [0, 0.84, -0.46], 0.016, 4), c.finRib),
    // A round head with a long snout, like a little trumpet.
    paintGradient(egg(head, 3), c.shade, c.body),
    part(
      tube(
        [
          { p: [0, 1.46, 0.24], r: 0.1 },
          { p: [0, 1.43, 0.46], r: 0.072 },
          { p: [0, 1.42, 0.6], r: 0.08 },
        ],
        12,
        3,
      ),
      c.snout,
    ),
    part(ball(0.036, 1), c.mouth, { p: [0, 1.42, 0.672], s: [1, 1, 0.45] }),
    cheek(-1),
    cheek(1),
    // His crown: three points, the middle one the tallest.
    ...point(1.8, 0.03, 0, 0.2),
    ...point(1.76, 0.14, 0.55, 0.15),
    ...point(1.77, -0.09, -0.55, 0.15),
  ]);

  // The little fins at his sides, which flutter as he talks.
  const arm = merge([part(ball(0.16, 1), c.fin, { p: [-0.03, -0.17, 0], s: [0.28, 1.15, 0.8] })]);

  return {
    body,
    eyes: eyePair(eyeX, skinZ(head, eyeX, eyeY) - 0.008, 0.055),
    arm,
    base: null,
    lift: 0.35,
    rig: { eyes: [0, eyeY, 0], armLeft: [-0.22, 1.15, 0.04], armRight: [0.22, 1.15, 0.04] },
    height: topOf(body),
    armRest: 0.5,
    radius: 0.5,
    hover: 0.07,
  };
}

// ---------------------------------------------------------------------------
// Otis the Otter: brown, with a pale face, round ears, whiskers and a thick
// tail, bobbing along in his orange-and-white swim ring
// ---------------------------------------------------------------------------

function buildOtter(): FriendModel {
  const c = FRIENDS.otter;
  const trunk: Egg = { centre: [0, 0.54, 0], radii: [0.34, 0.48, 0.32] };
  const head: Egg = { centre: [0, 1.2, 0.04], radii: [0.36, 0.31, 0.33] };
  const face: Egg = { centre: [0, 1.15, 0.19], radii: [0.3, 0.24, 0.23] };
  const muzzle: Egg = { centre: [0, 1.1, 0.36], radii: [0.16, 0.115, 0.11] };
  const eyeY = 1.25;
  const eyeX = 0.14;
  // The swim ring: eight stripes, white at the front and at the back.
  const ring = paintFaces(at(torus(0.4, 0.125, 32, 8), { p: [0, 0.48, 0], r: [Math.PI / 2, 0, 0] }), (middle) => {
    const stripe = Math.floor((Math.atan2(middle.x, middle.z) / (Math.PI * 2) + 1 + 1 / 16) * 8) % 2;
    return stripe === 0 ? c.ringStripe : c.ring;
  });
  const whiskers = (side: number): THREE.BufferGeometry[] =>
    [-1, 0, 1].map((i) => part(rod([side * 0.09, 1.09 + i * 0.018, 0.44], [side * 0.31, 1.1 + i * 0.06, 0.4], 0.007, 4), c.whisker));
  const cheek = (side: number) => lyingOn(face, side * 0.21, 1.1, 0.06, c.cheek, { rings: 2, proud: 0.012 });

  const body = merge([
    paintGradient(egg(trunk, 3), c.shade, c.fur),
    tummy(trunk, 0.6, 0.25, 0.36, c.belly),
    // Two webbed feet dangle under him.
    part(ball(0.14, 2), c.paw, { p: [-0.15, 0.1, 0.1], s: [1, 0.7, 1.45] }),
    part(ball(0.14, 2), c.paw, { p: [0.15, 0.1, 0.1], s: [1, 0.7, 1.45] }),
    // His thick tail trails behind him, under the ring.
    part(
      tube(
        [
          { p: [0, 0.3, -0.22], r: 0.15 },
          { p: [0, 0.17, -0.44], r: 0.135 },
          { p: [0, 0.17, -0.66], r: 0.11 },
          { p: [0, 0.3, -0.82], r: 0.075 },
        ],
        8,
        3,
      ),
      c.tail,
    ),
    ring,
    // A wide head with a pale face, a big dark nose and whiskers.
    paintGradient(egg(head, 3), c.shade, c.fur),
    lookingOut(head, face, c.face, { sides: 24 }),
    lookingOut([head, face], muzzle, c.face, { proud: 0.01 }),
    part(ball(0.055, 1), c.nose, { p: [0, 1.15, skinZ(muzzle, 0, 1.15)], s: [1.35, 0.95, 0.8] }),
    part(torus(0.05, 0.011, 8, 4, Math.PI), c.mouth, { p: [0, 1.07, skinZ(muzzle, 0, 1.05) + 0.004], r: [0.2, 0, Math.PI] }),
    ...whiskers(-1),
    ...whiskers(1),
    cheek(-1),
    cheek(1),
    part(ball(0.08, 1), c.ear, { p: [-0.27, 1.45, 0.02], s: [1, 1, 0.6] }),
    part(ball(0.08, 1), c.ear, { p: [0.27, 1.45, 0.02], s: [1, 1, 0.6] }),
  ]);

  // Short arms: his paws rest on the ring.
  const arm = merge([
    paintGradient(at(capsule(0.075, 0.12, 8, 3), { p: [0, -0.12, 0] }), c.shade, c.fur),
    part(ball(0.085, 1), c.paw, { p: [0, -0.26, 0.02] }),
  ]);

  return {
    body,
    eyes: eyePair(eyeX, skinZ(face, eyeX, eyeY) - 0.003, 0.052),
    arm,
    base: null,
    lift: 0.3,
    rig: { eyes: [0, eyeY, 0], armLeft: [-0.29, 0.86, 0.05], armRight: [0.29, 0.86, 0.05] },
    height: topOf(body),
    armRest: 0.65,
    radius: 0.6,
    hover: 0.06,
  };
}

// ---------------------------------------------------------------------------
// Opal the Octopus: pink, with a big round head, six arms spread over the
// sand, two more to wave with, and a starfish for a hair clip
// ---------------------------------------------------------------------------

function buildOctopus(): FriendModel {
  const c = FRIENDS.octopus;
  const head: Egg = { centre: [0, 0.86, -0.02], radii: [0.46, 0.52, 0.44] };
  const eyeY = 0.8;
  const eyeX = 0.17;
  /**
   * One arm lying on the sand, `angle` round from straight ahead: it runs out
   * from under her and its tip curls up and a little to one side, so the pale
   * suckers under it show.
   */
  const groundArm = (angle: number): THREE.BufferGeometry[] => {
    const sin = Math.sin(angle);
    const cos = Math.cos(angle);
    const curl = Math.sign(angle);
    const spot = (out: number, up: number, aside = 0): Vec3 => [sin * out + cos * aside * curl, up, cos * out - sin * aside * curl];
    return [
      paintGradient(
        tube(
          [
            { p: spot(0.22, 0.22), r: 0.14 },
            { p: spot(0.5, 0.11), r: 0.105 },
            { p: spot(0.76, 0.075), r: 0.075 },
            { p: spot(0.9, 0.1, 0.03), r: 0.055 },
            { p: spot(0.92, 0.2, 0.08), r: 0.04 },
          ],
          8,
          3,
        ),
        c.under,
        c.skin,
      ),
      part(ball(0.024, 0), c.sucker, { p: spot(0.952, 0.1, 0.03) }),
      part(ball(0.021, 0), c.sucker, { p: spot(0.962, 0.16, 0.06) }),
      part(ball(0.018, 0), c.sucker, { p: spot(0.955, 0.215, 0.085) }),
    ];
  };
  const dot = (round: number, up: number, size: number) => patch(head, [round, up], size * 1.15, size * 0.9, c.spot, { sides: 12 });
  const cheek = (side: number) => lyingOn(head, side * 0.3, 0.7, 0.075, c.cheek, { rings: 2 });
  // The starfish clip, on one side of her head.
  const clipOn = onEgg(head, 0.62, 0.75);
  const clipAt = clipOn.p.clone().addScaledVector(clipOn.n, 0.012);
  const clipHeart = clipOn.p.clone().addScaledVector(clipOn.n, 0.032);

  const body = merge([
    ...[45, 105, 155].flatMap((degrees) => [...groundArm((degrees * Math.PI) / 180), ...groundArm((-degrees * Math.PI) / 180)]),
    // Where her arms meet, under her head.
    paintGradient(at(ball(1, 2), { p: [0, 0.3, 0], s: [0.4, 0.24, 0.38] }), c.shade, c.skin),
    paintGradient(egg(head, 3), c.shade, c.skin),
    dot(2.2, 0.55, 0.075),
    dot(-2.2, 0.55, 0.075),
    dot(1.25, 0.95, 0.06),
    dot(-1.25, 0.95, 0.06),
    dot(Math.PI, 0.9, 0.07),
    dot(-0.55, 1.1, 0.05),
    part(torus(0.085, 0.014, 10, 4, Math.PI), c.mouth, { p: [0, 0.68, skinZ(head, 0, 0.65) + 0.004], r: [0.25, 0, Math.PI] }),
    cheek(-1),
    cheek(1),
    part(extrude(starShape(0.1, 0.052), 0.03, 0.012, 2), c.clip, {
      p: [clipAt.x, clipAt.y, clipAt.z],
      r: turnTo(clipOn.n, FORWARD, 0.3),
    }),
    part(ball(0.03, 0), c.clipHeart, { p: [clipHeart.x, clipHeart.y, clipHeart.z] }),
  ]);

  // The two arms she waves with: they hang from her sides and curl in at the tip.
  const arm = merge([
    paintGradient(
      tube(
        [
          { p: [0, -0.04, 0], r: 0.1 },
          { p: [-0.03, -0.26, 0.02], r: 0.08 },
          { p: [-0.02, -0.46, 0.05], r: 0.055 },
          { p: [0.05, -0.56, 0.08], r: 0.04 },
        ],
        8,
        3,
      ),
      c.under,
      c.skin,
    ),
    part(ball(0.022, 0), c.sucker, { p: [0.045, -0.36, 0.035] }),
    part(ball(0.02, 0), c.sucker, { p: [0.04, -0.45, 0.05] }),
    part(ball(0.018, 0), c.sucker, { p: [0.07, -0.53, 0.07] }),
  ]);

  return {
    body,
    eyes: eyePair(eyeX, skinZ(head, eyeX, eyeY) - 0.012, 0.065),
    arm,
    base: null,
    lift: 0,
    rig: { eyes: [0, eyeY, 0], armLeft: [-0.3, 0.46, 0.18], armRight: [0.3, 0.46, 0.18] },
    height: topOf(body),
    armRest: 0.85,
    radius: 0.72,
  };
}

// ---------------------------------------------------------------------------
// Della the Dolphin: blue, with a pale belly, a smiling beak, a fin on her
// back, and a gold whistle on a red ribbon for starting the fish races
// ---------------------------------------------------------------------------

function buildDolphin(): FriendModel {
  const c = FRIENDS.dolphin;
  const head: Egg = { centre: [0, 1.42, 0.08], radii: [0.33, 0.3, 0.33] };
  const eyeY = 1.47;
  const eyeX = 0.2;
  const fluke = (side: number) =>
    part(ball(0.2, 1), c.fluke, { p: [side * 0.2, 0.07, -0.08], r: [0, side * 0.5, 0], s: [1.1, 0.28, 0.62] });
  const cheek = (side: number) => lyingOn(head, side * 0.25, 1.36, 0.06, c.cheek, { rings: 2 });
  const trunk: TubeJoint[] = [
    { p: [0, 0.1, -0.06], r: 0.07 },
    { p: [0, 0.3, -0.1], r: 0.13 },
    { p: [0, 0.58, -0.05], r: 0.25 },
    { p: [0, 0.9, 0], r: 0.33 },
    { p: [0, 1.22, 0.03], r: 0.31 },
  ];
  const neck: Egg = { centre: [0, 1.22, 0.03], radii: [0.31, 0.31, 0.31] };
  /** A point of her neck or her chin, whichever is farther out, at this height and `turn` round from straight ahead. */
  const throat = (y: number, turn: number): THREE.Vector3 => {
    const [x, z] = [Math.sin(turn), Math.cos(turn)];
    const far = [neck, head].map(({ centre, radii }) => {
      const back = neck.centre[2] - centre[2];
      return Math.sqrt((back * z) ** 2 - back ** 2 + radii[0] ** 2 * (1 - ((y - centre[1]) / radii[1]) ** 2)) - back * z;
    });
    return new THREE.Vector3(x, 0, z).multiplyScalar(Math.max(...far) + 0.011).add(new THREE.Vector3(0, y, neck.centre[2]));
  };
  // Her pale belly: one strip laid on her front, from above her flukes to under her beak, `wide` round to either side.
  const strip = (wide: number, point: (turn: number) => THREE.Vector3) => Array.from({ length: 7 }, (_, j) => point(wide * (1 - j / 3)).toArray() as Vec3);
  const belly = [
    ...[0.35, 0.8, 0.92, 0.94, 0.94, 0.92, 0.9, 0.88].map((wide, i) =>
      strip(wide, (turn) => {
        const { p, n } = aroundTube(trunk, 0.125 * (i + 1), turn);
        return p.addScaledVector(n, 0.011);
      }),
    ),
    ...([[1.255, 0.83], [1.3, 0.72], [1.335, 0.54], [1.36, 0.3]] as const).map(([y, wide]) => strip(wide, (turn) => throat(y, turn))),
  ];

  const body = merge([
    // She stands on her tail in the water: her flukes are spread under her.
    fluke(-1),
    fluke(1),
    paintGradient(tube(trunk, 12, 3), c.shade, c.skin),
    paint(skin(belly), c.belly),
    part(cone(0.17, 0.34, 8), c.fin, { p: [0, 0.98, -0.42], r: [-1.1, 0, 0], s: [0.3, 1, 1] }),
    paintGradient(egg(head, 3), c.shade, c.skin),
    // Her beak: blue on top and pale underneath, and where the two meet is her smile.
    part(
      tube(
        [
          { p: [0, 1.34, 0.32], r: 0.11 },
          { p: [0, 1.3, 0.62], r: 0.07 },
        ],
        10,
        3,
      ),
      c.beak,
    ),
    part(
      tube(
        [
          { p: [0, 1.27, 0.3], r: 0.1 },
          { p: [0, 1.25, 0.6], r: 0.062 },
        ],
        10,
        3,
      ),
      c.belly,
    ),
    cheek(-1),
    cheek(1),
    // The ribbon round her neck, and the whistle that hangs from it.
    part(torus(0.345, 0.02, 20, 5), c.ribbon, { p: [0, 1.17, 0.03], r: [Math.PI / 2 + 0.3, 0, 0] }),
    part(cylinder(0.05, 0.05, 0.07, 10), c.whistle, { p: [0, 1.0, 0.385], r: [0, 0, Math.PI / 2] }),
    part(box(0.05, 0.034, 0.07), c.whistle, { p: [0, 1.035, 0.4], r: [0.5, 0, 0] }),
    part(ball(0.016, 0), c.whistleShade, { p: [0, 1.0, 0.438] }),
  ]);

  // Her flippers.
  const arm = merge([paintGradient(at(ball(0.2, 1), { p: [-0.02, -0.2, 0.02], s: [0.32, 1.15, 0.7] }), c.shade, c.skin)]);

  return {
    body,
    eyes: eyePair(eyeX, skinZ(head, eyeX, eyeY) - 0.007, 0.055),
    arm,
    base: null,
    lift: 0.3,
    rig: { eyes: [0, eyeY, 0], armLeft: [-0.29, 1.0, 0.06], armRight: [0.29, 1.0, 0.06] },
    height: topOf(body),
    armRest: 0.5,
    radius: 0.55,
    hover: 0.07,
  };
}

// ---------------------------------------------------------------------------
// Polly the Pufferfish: as round as a ball and as yellow as a lemon, with
// soft little spikes all over, big eyes and a pink bow
// ---------------------------------------------------------------------------

function buildPufferfish(): FriendModel {
  const c = FRIENDS.pufferfish;
  const coat: Egg = { centre: [0, 0.52, 0], radii: [0.5, 0.5, 0.5] };
  const eyeY = 0.64;
  const eyeX = 0.2;
  const shoulder: Vec3 = [0.47, 0.5, 0.06];
  const bow: Vec3 = [0, 1.02, 0.12];
  // Soft spikes all over her, but none on her face, under her, or where her fins, tail and bow are.
  const spikes: THREE.BufferGeometry[] = [];
  for (const d of evenDirections(72)) {
    const foot = new THREE.Vector3(...coat.centre).addScaledVector(d, coat.radii[0]);
    const bare =
      d.z > 0.64 ||
      d.z < -0.93 ||
      foot.y < 0.13 ||
      Math.hypot(Math.abs(foot.x) - shoulder[0], foot.y - shoulder[1], foot.z - shoulder[2]) < 0.17 ||
      Math.hypot(foot.x - bow[0], foot.y - bow[1], foot.z - bow[2]) < 0.2;
    if (bare) continue;
    const middle = foot.addScaledVector(d, 0.03);
    spikes.push(part(ball(1, 0), c.spike, { p: [middle.x, middle.y, middle.z], r: turnTo(d, UP), s: [0.05, 0.09, 0.05] }));
  }
  const cheek = (side: number) => lyingOn(coat, side * 0.3, 0.48, 0.07, c.cheek, { rings: 2 });

  const body = merge([
    paintGradient(egg(coat, 3), c.belly, c.body),
    ...spikes,
    // White round each eye, so her eyes look big and bright.
    lyingOn(coat, -eyeX, eyeY, 0.115, c.eyeWhite, { high: 1, sides: 20, rings: 3 }),
    lyingOn(coat, eyeX, eyeY, 0.115, c.eyeWhite, { high: 1, sides: 20, rings: 3 }),
    part(torus(0.06, 0.013, 10, 4, Math.PI), c.mouth, { p: [0, 0.46, skinZ(coat, 0, 0.43) + 0.004], r: [0.2, 0, Math.PI] }),
    cheek(-1),
    cheek(1),
    // Her tail fin: two lobes, like a little fan.
    part(ball(0.17, 1), c.fin, { p: [0, 0.6, -0.6], r: [0.5, 0, 0], s: [0.16, 0.55, 1] }),
    part(ball(0.17, 1), c.fin, { p: [0, 0.44, -0.6], r: [-0.5, 0, 0], s: [0.16, 0.55, 1] }),
    // Her bow.
    part(ball(0.09, 1), c.bow, { p: [bow[0] - 0.09, bow[1], bow[2]], r: [-0.25, 0, 0.35], s: [1.15, 0.75, 0.45] }),
    part(ball(0.09, 1), c.bow, { p: [bow[0] + 0.09, bow[1], bow[2]], r: [-0.25, 0, -0.35], s: [1.15, 0.75, 0.45] }),
    part(ball(0.045, 1), c.bowKnot, { p: [bow[0], bow[1], bow[2] + 0.025] }),
  ]);

  // The little fins at her sides.
  const arm = merge([part(ball(0.15, 1), c.fin, { p: [-0.02, -0.14, 0], s: [0.3, 1.1, 0.9] })]);

  // She is so round that eyes looking straight ahead would be half sunk into the white: hers face the way her skin does.
  const eyes = merge(
    [-1, 1].map((side) => {
      const { p, n } = onEgg(coat, ...placeAt(coat, side * eyeX, eyeY));
      const eye = merge([part(ball(0.07, 2), EYE, { s: [1, 1.15, 0.55] }), part(ball(0.025, 1), "#ffffff", { p: [0.021, 0.032, 0.032] })]);
      return at(eye, { p: [p.x + n.x * 0.026, 0, p.z + n.z * 0.026], r: turnTo(n, FORWARD) });
    }),
  );

  return {
    body,
    eyes,
    arm,
    base: null,
    lift: 0.45,
    rig: { eyes: [0, eyeY, 0], armLeft: [-shoulder[0], shoulder[1], shoulder[2]], armRight: shoulder },
    height: topOf(body),
    armRest: 1,
    radius: 0.6,
    hover: 0.08,
  };
}

// ---------------------------------------------------------------------------
// The friends of Breezy Peaks. Ruby, Yuki and Skye stand up like Milo; Gus
// and Lola stand on four legs and wave a front one.
// ---------------------------------------------------------------------------

/**
 * A tube painted in `bands` rings from its first joint to its last: `even` on
 * the first and on every other one after it, `odd` on the rest. Each band is
 * a whole number of the tube's own rings of triangles, so the edges between
 * colours run straight round it instead of zigzagging.
 */
function ringedTube(joints: readonly TubeJoint[], bands: number, even: string, odd: string, sides = 10, steps = 6): THREE.BufferGeometry {
  const rings = (joints.length - 1) * steps;
  if (rings % bands !== 0) throw new Error(`A tube of ${rings} rings cannot be painted in ${bands} equal bands.`);
  const along = alongTube(joints);
  return paintFaces(tube(joints, sides, steps), (middle) => (Math.min(bands - 1, Math.floor(along(middle) * bands)) % 2 === 0 ? even : odd));
}

// ---------------------------------------------------------------------------
// Ruby the Red Panda: rusty red with a white face, dark arms and legs, a big
// ringed tail and a green kerchief
// ---------------------------------------------------------------------------

function buildRedPanda(): FriendModel {
  const c = FRIENDS.redpanda;
  const head: Egg = { centre: [0, 1.36, 0.05], radii: [0.46, 0.38, 0.4] };
  const eyeY = 1.4;
  const eyeX = 0.17;
  const cheek = (side: number) => whiteCheek(head, side, [0.652, -0.316, 0.69], 0.15, c.face, c.cheek);
  const ear = (side: number): THREE.BufferGeometry[] => [
    part(cone(0.17, 0.3, 8), c.ear, { p: [side * 0.32, 1.72, 0], r: [0, 0, -side * 0.42], s: [1, 1, 0.5] }),
    part(cone(0.11, 0.21, 8), c.earInside, { p: [side * 0.315, 1.7, 0.045], r: [0, 0, -side * 0.42], s: [1, 1, 0.42] }),
  ];
  // Her big bushy tail curls up beside her, ringed red and pale by turns, and ends in red.
  const tail: TubeJoint[] = [
    { p: [0.16, 0.36, -0.36], r: 0.12 },
    { p: [0.44, 0.44, -0.46], r: 0.18 },
    { p: [0.66, 0.66, -0.48], r: 0.21 },
    { p: [0.76, 0.94, -0.45], r: 0.21 },
    { p: [0.73, 1.2, -0.4], r: 0.18 },
    { p: [0.62, 1.38, -0.34], r: 0.11 },
  ];
  /** Rusty fur on the shoulder, dark brown from the elbow down. */
  const twoTone = (geometry: THREE.BufferGeometry, elbow: number) => paintFaces(geometry, (middle) => (middle.y > elbow ? c.fur : c.leg));

  const body = merge([
    paintGradient(at(ball(1, 3), { p: [0, 0.6, 0], s: [0.44, 0.54, 0.4] }), c.shade, c.fur),
    // Dark legs and feet.
    part(ball(0.17, 1), c.leg, { p: [-0.2, 0.23, 0.05], s: [1, 1, 1.05] }),
    part(ball(0.17, 1), c.leg, { p: [0.2, 0.23, 0.05], s: [1, 1, 1.05] }),
    part(ball(0.16, 1), c.leg, { p: [-0.21, 0.11, 0.18], s: [1, 0.65, 1.4] }),
    part(ball(0.16, 1), c.leg, { p: [0.21, 0.11, 0.18], s: [1, 0.65, 1.4] }),
    ringedTube(tail, 9, c.fur, c.tailRing, 10, 9),
    // A wide head: white brows, a white muzzle and white cheeks, a dark nose and pink blush.
    paintGradient(egg(head, 3), c.shade, c.fur),
    lyingOn(head, -eyeX, eyeY + 0.11, 0.095, c.face, { high: 0.58, sides: 14, rings: 3 }),
    lyingOn(head, eyeX, eyeY + 0.11, 0.095, c.face, { high: 0.58, sides: 14, rings: 3 }),
    lookingOut(head, blob(0.17, { p: [0, 1.22, 0.36], s: [1.2, 0.8, 0.85] }), c.face, { sides: 20 }),
    ...cheek(-1),
    ...cheek(1),
    part(ball(0.055, 1), c.nose, { p: [0, 1.3, 0.5], s: [1.3, 0.9, 0.8] }),
    part(torus(0.045, 0.011, 8, 4, Math.PI), c.mouth, { p: [0, 1.205, 0.5], r: [0.2, 0, Math.PI] }),
    ...ear(-1),
    ...ear(1),
    // A green kerchief, knotted at the front.
    part(torus(0.29, 0.07, 16, 6), c.kerchief, { p: [0, 1.02, 0.02], r: [Math.PI / 2, 0, 0] }),
    part(cone(0.24, 0.32, 3), c.kerchief, { p: [0, 0.86, 0.34], r: [Math.PI - 0.46, 0, 0], s: [1, 1, 0.3] }),
    part(ball(0.07, 1), c.kerchiefDark, { p: [0, 0.99, 0.34] }),
  ]);

  const arm = merge([
    twoTone(at(capsule(0.1, 0.32, 8, 3), { p: [0, -0.24, 0] }), -0.14),
    part(ball(0.115, 1), c.leg, { p: [0, -0.46, 0.02] }),
  ]);

  return {
    body,
    eyes: eyePair(eyeX, skinZ(head, eyeX, eyeY) - 0.012, 0.055),
    arm,
    base: null,
    lift: 0,
    rig: { eyes: [0, eyeY, 0], armLeft: [-0.4, 0.94, 0.03], armRight: [0.4, 0.94, 0.03] },
    height: topOf(body),
    armRest: 0.2,
    radius: 0.68,
  };
}

/**
 * A point on the skin of a tube through `joints`: `along` of the way from its
 * first joint to its last, measured as the tube's own rings are, and `turn`
 * round it from its top. Also which way the skin faces there.
 */
function aroundTube(joints: readonly TubeJoint[], along: number, turn: number): { p: THREE.Vector3; n: THREE.Vector3 } {
  const curve = new THREE.CatmullRomCurve3(
    joints.map((joint) => new THREE.Vector3(...joint.p)),
    false,
    "centripetal",
  );
  const last = joints.length - 1;
  const i = Math.min(last - 1, Math.floor(along * last));
  const weight = along * last - i;
  const radius = joints[i].r + (joints[i + 1].r - joints[i].r) * weight;
  const runs = curve.getTangent(along).normalize();
  // The top of the tube: straight up, square to the way it runs (or forward, where it runs straight up).
  const top = new THREE.Vector3(0, 1, 0);
  if (Math.abs(runs.y) > 0.9) top.set(0, 0, 1);
  top.addScaledVector(runs, -top.dot(runs)).normalize();
  const side = new THREE.Vector3().crossVectors(runs, top);
  const n = top.multiplyScalar(Math.cos(turn)).addScaledVector(side, Math.sin(turn)).normalize();
  return { p: curve.getPoint(along).addScaledVector(n, radius), n };
}

/** Which way the skin of an egg faces at a point on it. */
function outOf({ centre, radii }: Egg, p: THREE.Vector3): THREE.Vector3 {
  return new THREE.Vector3((p.x - centre[0]) / radii[0] ** 2, (p.y - centre[1]) / radii[1] ** 2, (p.z - centre[2]) / radii[2] ** 2).normalize();
}

/** The skin round a place on an animal: the point of it `x` metres to the right and `y` metres up from there, and which way the skin faces. */
type SkinNear = (x: number, y: number) => { p: THREE.Vector3; n: THREE.Vector3 };

const nearEgg = (on: Egg, round: number, up: number): SkinNear => {
  const size = (on.radii[0] + on.radii[1] + on.radii[2]) / 3;
  const out = new THREE.Vector3(Math.cos(up) * Math.sin(round), Math.sin(up), Math.cos(up) * Math.cos(round));
  const right = new THREE.Vector3(Math.cos(round), 0, -Math.sin(round));
  const above = new THREE.Vector3().crossVectors(out, right);
  return (x, y) => towards(on, out.clone().addScaledVector(right, x / size).addScaledVector(above, y / size));
};

/** The same on a tube, where "up" is along it and `turn` goes round it as in `aroundTube`. */
const nearTube = (joints: readonly TubeJoint[], along: number, turn: number): SkinNear => {
  const curve = new THREE.CatmullRomCurve3(
    joints.map((joint) => new THREE.Vector3(...joint.p)),
    false,
    "centripetal",
  );
  const [long, last] = [curve.getLength(), joints.length - 1];
  const { n: middle } = aroundTube(joints, along, turn);
  return (x, y) => {
    const t = Math.max(0, Math.min(1, along + y / long));
    const i = Math.min(last - 1, Math.floor(t * last));
    const radius = joints[i].r + (joints[i + 1].r - joints[i].r) * (t * last - i);
    // Turned from the middle of the place, and not from the tube's top, which jumps where the tube turns upright.
    const runs = curve.getTangent(t).normalize();
    const n = middle.clone().addScaledVector(runs, -middle.dot(runs)).normalize().applyAxisAngle(runs, x / radius);
    return { p: curve.getPoint(t).addScaledVector(n, radius), n };
  };
};

/** A round spot painted on a skin: a solid one, or a ring that the fur shows in the middle of. */
function spotOn(on: SkinNear, size: number, spin: number, color: string, hollow = false): THREE.BufferGeometry {
  const spot = hollow ? new THREE.RingGeometry(0.58, 1, 12) : new THREE.CircleGeometry(1, 9);
  const { position, normal } = spot.attributes;
  for (let i = 0; i < position.count; i++) {
    const [x, y] = [position.getX(i) * size, position.getY(i) * size * 0.85];
    const { p, n } = on(x * Math.cos(spin) - y * Math.sin(spin), x * Math.sin(spin) + y * Math.cos(spin));
    // Highest in its middle and down on the skin at its edge, so that it does not stand off a side seen edge-on.
    p.addScaledVector(n, 0.006 * (1 - position.getX(i) ** 2 - position.getY(i) ** 2));
    position.setXYZ(i, p.x, p.y, p.z);
    normal.setXYZ(i, n.x, n.y, n.z);
  }
  spot.deleteAttribute("uv");
  return paint(spot, color);
}

/** A tube as a row of close-set balls, for what is to look out of it. */
function beads(joints: readonly TubeJoint[], count: number): Egg[] {
  const curve = new THREE.CatmullRomCurve3(
    joints.map((joint) => new THREE.Vector3(...joint.p)),
    false,
    "centripetal",
  );
  const last = joints.length - 1;
  return Array.from({ length: count }, (_, k) => {
    const t = k / (count - 1);
    const i = Math.min(last - 1, Math.floor(t * last));
    const { x, y, z } = curve.getPoint(t);
    const r = joints[i].r + (joints[i + 1].r - joints[i].r) * (t * last - i);
    return { centre: [x, y, z], radii: [r, r, r] };
  });
}

/** A smile drawn on a face: half a circle `wide` either way, hanging from the height `y`, that lies on the skin from one corner to the other, `off` it at its edges. */
function smileOn(face: Egg, y: number, wide: number, color: string, thick = 0.011, off = 0.0075): THREE.BufferGeometry {
  const rows = [-1.09, -1, -0.75, -0.5, -0.25, 0, 0.25, 0.5, 0.75, 1, 1.09].map((share) => {
    const turn = (share * Math.PI) / 2;
    const half = Math.abs(share) > 1 ? thick * 0.4 : thick;
    // Thickest along its middle, so that it is as broad from the side as from the front.
    return [1, 0, -1].map((across): Vec3 => {
      const [x, up] = [Math.sin(turn) * (wide + across * half), y - Math.cos(turn) * (wide + across * half)];
      const skinned = new THREE.Vector3(x, up, skinZ(face, x, up));
      const { x: right, y: high, z } = skinned.addScaledVector(outOf(face, skinned), across === 0 ? off + half * 0.7 : off);
      return [right, high, z];
    });
  });
  return paint(skin(rows), color);
}

/** A white cheek that stands out a little from a face and faces the way the skin does there, with blush on it. `way` is where on the head it is, and `rosy` where on it the blush is. */
function whiteCheek(head: Egg, side: number, way: Vec3, radius: number, white: string, pink: string, rosy: Place = [0.1, -0.15]): THREE.BufferGeometry[] {
  const { p, n } = towards(head, new THREE.Vector3(side * way[0], way[1], way[2]));
  p.addScaledVector(n, -radius * 0.3);
  const fluff = blob(radius, { p: [p.x, p.y, p.z], r: turnTo(n, FORWARD), s: [1, 0.8, 0.5] });
  const blush = patch({ centre: [0, 0, 0], radii: fluff.radii }, [side * rosy[0], rosy[1]], radius * 0.4, radius * 0.28, pink, { proud: 0.013, sides: 12 });
  return [lookingOut(head, fluff, white), at(blush, { p: fluff.centre, r: fluff.turn })];
}

/** An ear that is a flat ball turned about its middle, with a pale inside looking out of its front. `inside` is where that is in the ear standing upright. */
function ballEar(p: Vec3, turn: Vec3, radii: Vec3, color: string, inside: Egg, insideColor: string): THREE.BufferGeometry[] {
  const upright: Egg = { centre: [0, 0, 0], radii };
  return [part(egg(upright, 1), color), lookingOut(upright, inside, insideColor, { sides: 14, rings: 3 })].map((piece) => at(piece, { p, r: turn }));
}

/** A paw at the lower end of an arm that hangs straight down: its edge runs evenly round the arm. */
function pawOn(end: TubeJoint, paw: Egg, color: string): THREE.BufferGeometry {
  const { p, r } = end;
  return lookingOut(beads([end, { p: [p[0], p[1] + r * 1.4, p[2]], r }], 3), paw, color, { sides: 12, rings: 4 });
}

/**
 * A neck that grows out of a chest, or out of a chest and the trunk behind it:
 * a tube of which every side ends on their skin, painted there in the colour
 * the skin has at that height and lit as it is, so that no hard edge shows
 * between the two. `bottom` and `top` are the colours the chest is painted in,
 * and `end` is the one it turns into on its way, if it has a colour of its own.
 * The other end is open, and belongs inside a head. Legs and tails grow the same way.
 */
function neckFrom(chest: Egg | readonly Egg[], joints: readonly TubeJoint[], bottom: string, top: string, sides = 12, rings = 6, end?: string): THREE.BufferGeometry {
  const bodies = "centre" in chest ? [chest] : chest;
  const curve = new THREE.CatmullRomCurve3(
    joints.map((joint) => new THREE.Vector3(...joint.p)),
    false,
    "centripetal",
  );
  const last = joints.length - 1;
  const across = new THREE.Vector3(1, 0, 0);
  /** The neck's own skin, `t` of the way up it and `turn` round it, and which way it faces. */
  const skinAt = (t: number, turn: number) => {
    const i = Math.min(last - 1, Math.floor(t * last));
    const other = new THREE.Vector3().crossVectors(curve.getTangent(t).normalize(), across);
    const n = across.clone().multiplyScalar(Math.cos(turn)).addScaledVector(other, Math.sin(turn));
    return { p: curve.getPoint(t).addScaledVector(n, joints[i].r + (joints[i + 1].r - joints[i].r) * (t * last - i)), n };
  };
  /** The body a point lies in, if any. */
  const bodyAt = ({ x, y, z }: THREE.Vector3) => bodies.find(({ centre, radii }) => Math.hypot((x - centre[0]) / radii[0], (y - centre[1]) / radii[1], (z - centre[2]) / radii[2]) < 1);

  const rows = Array.from({ length: rings + 1 }, (): { p: THREE.Vector3; n: THREE.Vector3; color: THREE.Color }[] => []);
  const [low, high] = [new THREE.Color(bottom), new THREE.Color(top)];
  for (let side = 0; side < sides; side++) {
    const turn = (side / sides) * Math.PI * 2;
    // Down from the head to the skin of the body.
    let [sunk, seen] = [1, 1];
    while (sunk > 0 && !bodyAt(skinAt(sunk, turn).p)) [sunk, seen] = [Math.max(0, sunk - 0.04), sunk];
    for (let i = 0; i < 20; i++) {
      const half = (sunk + seen) / 2;
      if (bodyAt(skinAt(half, turn).p)) sunk = half;
      else seen = half;
    }
    const body = bodyAt(skinAt(sunk, turn).p);
    if (!body) throw new Error("A neck has to begin inside the chest it grows out of.");
    const foot = skinAt(seen, turn).p;
    const out = outOf(body, foot);
    rows.forEach((row, ring) => {
      const { p, n } = skinAt(seen + (1 - seen) * (ring / rings) ** 1.4, turn);
      const near = Math.max(0, 1 - p.distanceTo(foot) / (joints[0].r * 0.9));
      const up = (p.y - body.centre[1] + body.radii[1]) / (2 * body.radii[1]);
      const color = low.clone().lerp(high, Math.max(0, Math.min(1, up)));
      if (end) color.lerp(new THREE.Color(end), Math.min(1, p.distanceTo(foot) / (joints[0].r * 1.4)));
      // Its very edge dips into the body, which is drawn with flat sides and lies a little inside its round skin.
      row.push({ p: p.addScaledVector(out, ring === 0 ? -0.008 : 0.005 * near), n: n.lerp(out, near).normalize(), color });
    });
  }

  const neck = paint(
    skin(
      rows.map((row) => [...row, row[0]].map(({ p }): Vec3 => [p.x, p.y, p.z])),
      true,
    ),
    top,
  );
  const { normal, color } = neck.attributes;
  rows.forEach((row, ring) =>
    [...row, row[0]].forEach((each, side) => {
      normal.setXYZ(ring * (sides + 1) + side, each.n.x, each.n.y, each.n.z);
      color.setXYZ(ring * (sides + 1) + side, each.color.r, each.color.g, each.color.b);
    }),
  );
  return neck;
}

// ---------------------------------------------------------------------------
// Yuki the Snow Leopard: pale and spotted, with a long thick tail, ski
// goggles pushed up on her forehead and a blue scarf
// ---------------------------------------------------------------------------

function buildSnowLeopard(): FriendModel {
  const c = FRIENDS.snowleopard;
  const trunk: Egg = { centre: [0, 0.58, 0], radii: [0.43, 0.53, 0.4] };
  const head: Egg = { centre: [0, 1.34, 0.05], radii: [0.44, 0.37, 0.39] };
  const eyeY = 1.38;
  const eyeX = 0.17;
  /** The big spots are rings with fur in the middle (rosettes), the small ones solid. */
  const spot = (on: SkinNear, size: number, spin: number) => spotOn(on, size, spin, c.spot, size >= 0.07);
  // Spots all round her, but for her pale tummy: [round, up, size].
  const coat: readonly (readonly [number, number, number])[] = [
    [0.78, 0.18, 0.07],
    [-0.74, 0.12, 0.072],
    [0.86, -0.32, 0.06],
    [-0.9, -0.28, 0.062],
    [0.7, 0.52, 0.06],
    [-0.68, 0.5, 0.058],
    [1.45, 0.22, 0.08],
    [-1.5, 0.18, 0.08],
    [1.38, -0.28, 0.075],
    [-1.42, -0.3, 0.072],
    [1.6, 0.6, 0.062],
    [-1.56, 0.56, 0.066],
    [2.2, 0.3, 0.08],
    [-2.25, 0.26, 0.078],
    [2.42, -0.2, 0.075],
    [-2.38, -0.24, 0.074],
    [Math.PI, 0.1, 0.085],
    [Math.PI, 0.52, 0.07],
    [Math.PI, -0.38, 0.075],
  ];
  // And on her head, behind her goggles and on her cheeks.
  const crown: readonly (readonly [number, number, number])[] = [
    [0.55, 1.12, 0.05],
    [-0.55, 1.12, 0.05],
    [0, 1.3, 0.05],
    [1.3, -0.05, 0.045],
    [-1.3, -0.05, 0.045],
    [2.3, 0.95, 0.06],
    [-2.3, 0.95, 0.06],
    [Math.PI, 0.15, 0.07],
  ];
  // Her long, thick tail curls up beside her, spotted all the way.
  const tail: TubeJoint[] = [
    { p: [-0.12, 0.32, -0.34], r: 0.12 },
    { p: [-0.42, 0.21, -0.5], r: 0.14 },
    { p: [-0.7, 0.33, -0.46], r: 0.145 },
    { p: [-0.84, 0.62, -0.38], r: 0.14 },
    { p: [-0.8, 0.94, -0.3], r: 0.13 },
    { p: [-0.64, 1.12, -0.24], r: 0.11 },
  ];
  const tailSpots = Array.from({ length: 10 }, (_, k) => spot(nearTube(tail, 0.1 + k * 0.09, k * 2.1 - 0.6), k === 1 || k === 4 ? 0.075 : 0.055, k));
  // Yellow ski goggles pushed up on her forehead, on a dark strap.
  const lensY = eyeY + 0.17;
  const lens = (side: number): THREE.BufferGeometry[] => {
    const x = side * 0.155;
    const skin = new THREE.Vector3(x, lensY, skinZ(head, x, lensY));
    const n = outOf(head, skin);
    const p = skin.addScaledVector(n, 0.012);
    const r = turnTo(n, FORWARD);
    return [
      part(torus(0.085, 0.022, 10, 3), c.strap, { p: [p.x, p.y, p.z], r, s: [1.1, 0.85, 1] }),
      part(ball(0.085, 1), c.goggles, { p: [p.x, p.y, p.z], r, s: [1.1, 0.85, 0.35] }),
    ];
  };
  const ear = (side: number): THREE.BufferGeometry[] => {
    const outer = blob(0.12, { p: [side * 0.29, 1.67, 0], s: [1, 1, 0.5] });
    return [part(egg(outer, 2), c.ear), lookingOut(outer, blob(0.07, { p: [side * 0.29, 1.66, 0.045], s: [1, 1, 0.45] }), c.earInside, { sides: 12, rings: 2 })];
  };
  const cheek = (side: number) => lyingOn(head, side * 0.3, 1.21, 0.07, c.cheek, { rings: 2 });
  /** A big soft foot with pale toes. */
  const foot = (side: number): THREE.BufferGeometry[] => {
    const fur = blob(0.17, { p: [side * 0.22, 0.12, 0.2], s: [1, 0.7, 1.4] });
    return [part(egg(fur, 2), c.fur), lookingOut(fur, blob(0.09, { p: [side * 0.22, 0.09, 0.4], s: [1.1, 0.8, 0.7] }), c.belly, { sides: 12, rings: 2 })];
  };

  const body = merge([
    paintGradient(egg(trunk, 3), c.shade, c.fur),
    tummy(trunk, 0.48, 0.25, 0.33, c.belly),
    ...coat.map(([round, up, size], i) => spot(nearEgg(trunk, round, up), size, i * 0.9)),
    ...foot(-1),
    ...foot(1),
    paintGradient(tube(tail, 8, 3), c.shade, c.fur),
    ...tailSpots,
    // A wide head with pale whisker pads, a pink nose and small round ears.
    paintGradient(egg(head, 3), c.shade, c.fur),
    ...crown.map(([round, up, size], i) => spot(nearEgg(head, round, up), size, i * 1.3)),
    lookingOut(head, blob(0.13, { p: [-0.09, 1.21, 0.37], s: [1.15, 0.85, 0.8] }), c.belly, { rings: 3 }),
    lookingOut(head, blob(0.13, { p: [0.09, 1.21, 0.37], s: [1.15, 0.85, 0.8] }), c.belly, { rings: 3 }),
    part(ball(0.045, 1), c.nose, { p: [0, 1.275, 0.485], s: [1.3, 0.85, 0.8] }),
    // Drawn over the fold between the two pads, as if they were one.
    smileOn({ centre: [0, 1.21, 0.37], radii: [0.21, 0.108, 0.102] }, 1.195, 0.038, c.mouth),
    cheek(-1),
    cheek(1),
    ...ear(-1),
    ...ear(1),
    ...lens(-1),
    ...lens(1),
    headBand(head, lensY - 0.022, lensY + 0.022, c.strap),
    // A blue scarf round her neck, one end hanging down her front with a dark stripe across its foot.
    part(torus(0.29, 0.075, 14, 5), c.scarf, { p: [0, 0.99, 0.02], r: [Math.PI / 2, 0, 0] }),
    part(capsule(0.075, 0.26, 8, 2), c.scarf, { p: [0.15, 0.8, 0.382], r: [-0.12, 0, -0.1], s: [1, 1, 0.32] }),
    part(cylinder(0.078, 0.078, 0.07, 8), c.scarfDark, { p: [0.17, 0.62, 0.407], r: [-0.12, 0, -0.1], s: [1, 1, 0.36] }),
  ]);

  const sleeve: TubeJoint[] = [{ p: [0, -0.08, 0], r: 0.105 }, { p: [0, -0.4, 0], r: 0.105 }];
  const arm = merge([
    paintGradient(at(capsule(0.105, 0.32, 8, 3), { p: [0, -0.24, 0] }), c.shade, c.fur),
    spot(nearTube(sleeve, 0.19, 1.37), 0.05, 0.4),
    spot(nearTube(sleeve, 0.69, 1.86), 0.045, 1.3),
    pawOn(sleeve[1], blob(0.115, { p: [0, -0.46, 0.02] }), c.belly),
  ]);

  return {
    body,
    eyes: eyePair(eyeX, skinZ(head, eyeX, eyeY) - 0.012, 0.055),
    arm,
    base: null,
    lift: 0,
    rig: { eyes: [0, eyeY, 0], armLeft: [-0.4, 0.94, 0.03], armRight: [0.4, 0.94, 0.03] },
    height: topOf(body),
    armRest: 0.2,
    radius: 0.7,
  };
}

// ---------------------------------------------------------------------------
// Skye the Eagle: brown, with a white head and tail, a hooked yellow beak,
// long wings and an orange scarf. She stands in her nest of twigs.
// ---------------------------------------------------------------------------

/** How high the soft floor of Skye's nest is where she stands: her feet go there. */
const NEST_FLOOR = 0.18;

function buildEagle(): FriendModel {
  const c = FRIENDS.eagle;
  const trunk: Egg = { centre: [0, 0.68, -0.02], radii: [0.4, 0.58, 0.37] };
  const head: Egg = { centre: [0, 1.38, 0.04], radii: [0.33, 0.32, 0.31] };
  const eyeY = 1.44;
  const eyeX = 0.15;
  // The beak sticks out and hooks down, darker at the tip.
  const beak = paintFaces(
    tube(
      [
        { p: [0, 1.33, 0.26], r: 0.085 },
        { p: [0, 1.33, 0.42], r: 0.068 },
        { p: [0, 1.27, 0.53], r: 0.048 },
        { p: [0, 1.17, 0.55], r: 0.024 },
      ],
      10,
      3,
    ),
    (middle) => (middle.z > 0.47 ? c.beakTip : c.beak),
  );
  // White tail feathers, fanned out low behind her.
  const tail = [-0.6, -0.3, 0, 0.3, 0.6].map((spread) => {
    const out = new THREE.Vector3(Math.sin(spread), -0.35, -Math.cos(spread)).normalize();
    const p = new THREE.Vector3(0, 0.34, -0.3).addScaledVector(out, 0.2);
    return part(ball(0.1, 1), c.tail, { p: [p.x, p.y, p.z], r: turnTo(out, FORWARD), s: [0.6, 0.28, 2] });
  });
  const foot = (side: number): THREE.BufferGeometry[] => [
    part(cylinder(0.04, 0.045, 0.16, 6), c.feet, { p: [side * 0.14, 0.1, 0.05] }),
    part(ball(0.09, 1), c.feet, { p: [side * 0.14, 0.04, 0.13], s: [1.2, 0.45, 1.6] }),
  ];
  const cheek = (side: number) => lyingOn(head, side * 0.22, 1.33, 0.06, c.cheek, { rings: 2 });

  const body = merge([
    paintGradient(egg(trunk, 3), c.shade, c.body),
    ...foot(-1),
    ...foot(1),
    ...tail,
    // Her white head, and white feathers down the back of her neck.
    paintGradient(egg(head, 3), c.headShade, c.head),
    part(ball(0.3, 2), c.head, { p: [0, 1.13, -0.02], s: [1.1, 0.45, 1.0] }),
    beak,
    part(ball(0.06, 1), c.beak, { p: [0, 1.26, 0.37], s: [1, 0.6, 1.4] }),
    cheek(-1),
    cheek(1),
    // An orange scarf, its ends streaming out behind her as if she had just landed.
    part(torus(0.27, 0.07, 16, 6), c.scarf, { p: [0, 1.04, 0.0], r: [Math.PI / 2, 0, 0] }),
    part(
      tube(
        [
          { p: [0.08, 1.02, -0.26], r: 0.05 },
          { p: [0.22, 0.96, -0.45], r: 0.045 },
          { p: [0.34, 1.0, -0.62], r: 0.035 },
        ],
        6,
        3,
      ),
      c.scarf,
    ),
  ]);

  // A long wing, folded at her side, with dark feathers spread at its tip.
  const finger = (i: number) => part(ball(0.1, 1), c.wingTip, { p: [-0.03, -0.72 - 0.03 * Math.abs(i), 0.08 * i], r: [i * 0.25, 0, 0], s: [0.3, 1.6, 0.6] });
  const arm = merge([part(ball(0.2, 3), c.wing, { p: [-0.03, -0.33, -0.02], s: [0.4, 1.95, 1.1] }), finger(-1), finger(0), finger(1)]);

  return {
    body,
    eyes: eyePair(eyeX, skinZ(head, eyeX, eyeY) - 0.012, 0.055),
    arm,
    base: null,
    lift: NEST_FLOOR,
    rig: { eyes: [0, eyeY, 0], armLeft: [-0.38, 1.0, -0.02], armRight: [0.38, 1.0, -0.02] },
    height: topOf(body),
    armRest: 0.12,
    radius: 0.62,
  };
}

// ---------------------------------------------------------------------------
// Gus the Goat: white and sure-footed, with big ridged horns, a beard and a
// red climbing rope over his shoulders
// ---------------------------------------------------------------------------

function buildGoat(): FriendModel {
  const c = FRIENDS.goat;
  const trunk: Egg = { centre: [0, 0.95, -0.15], radii: [0.4, 0.4, 0.62] };
  const head: Egg = { centre: [0, 1.6, 0.58], radii: [0.26, 0.26, 0.29] };
  const muzzle: Egg = { centre: [0, 1.45, 0.8], radii: [0.17, 0.13, 0.16] };
  const neck: TubeJoint[] = [
    { p: [0, 1.08, 0.28], r: 0.2 },
    { p: [0, 1.35, 0.46], r: 0.16 },
    { p: [0, 1.5, 0.55], r: 0.15 },
  ];
  const eyeY = 1.65;
  const eyeX = 0.12;
  const shoulder = 0.8;
  const leg = () => longLeg(shoulder, 0.1, 3, (piece) => paintGradient(piece, c.shade, c.coat), c.hoof);
  // Ridged horns that sweep back over his head and curl down at the ends.
  const horn = (side: number) =>
    ringedTube(
      [
        { p: [side * 0.09, 1.8, 0.62], r: 0.06 },
        { p: [side * 0.14, 1.97, 0.52], r: 0.054 },
        { p: [side * 0.19, 2.04, 0.34], r: 0.045 },
        { p: [side * 0.23, 1.97, 0.17], r: 0.036 },
        { p: [side * 0.25, 1.84, 0.12], r: 0.026 },
      ],
      8,
      c.horn,
      c.hornDark,
      8,
      6,
    );
  const ear = (side: number): THREE.BufferGeometry[] => [
    part(cone(0.07, 0.22, 6), c.coat, { p: [side * 0.3, 1.64, 0.52], r: [0, 0, -side * (Math.PI / 2 + 0.4)], s: [1, 1, 0.5] }),
    part(cone(0.042, 0.15, 6), c.earInside, { p: [side * 0.3, 1.63, 0.548], r: [0, 0, -side * (Math.PI / 2 + 0.4)], s: [1, 1, 0.4] }),
  ];
  const brown = (round: number, up: number, size: number, spin: number) => patch(trunk, [round, up], size, size * 0.8, c.patch, { spin, sides: 14, rings: 2 });
  const cheek = (side: number) => lyingOn(head, side * 0.19, 1.55, 0.055, c.cheek, { rings: 2 });
  const nostril = (side: number) => lyingOn(muzzle, side * 0.06, 1.5, 0.022, c.nose, { sides: 8, rings: 2, proud: 0.01 });
  // A loop of rope round his chest and over his shoulders, and a coil of it lying against his side.
  const loop = part(torus(0.36, 0.035, 28, 5), c.rope, { p: [0, 1.1, 0.25], r: turnTo(new THREE.Vector3(0, 0.7, 0.714), FORWARD) });
  const flank = onEgg(trunk, 1.155, -0.075);
  const coil = [0, 1, 2].map((k) => {
    const p = flank.p.clone().addScaledVector(flank.n, k * 0.036 - 0.012);
    return part(torus(0.19, 0.03, 20, 5), k === 1 ? c.ropeDark : c.rope, { p: [p.x, p.y - k * 0.02, p.z + k * 0.01], r: turnTo(flank.n, FORWARD) });
  });

  const body = merge([
    paintGradient(egg(trunk, 3), c.shade, c.coat),
    brown(1.7, 0.45, 0.17, 0.4),
    brown(-1.75, 0.4, 0.16, 1.2),
    brown(2.6, 0.55, 0.15, 2.1),
    brown(-2.5, 0.6, 0.16, 0.7),
    leg().translate(-0.2, shoulder, -0.55),
    leg().translate(0.2, shoulder, -0.55),
    // A little tail that sticks up.
    part(cone(0.06, 0.16, 6), c.coat, { p: [0, 1.26, -0.76], r: [-0.6, 0, 0] }),
    neckFrom(trunk, neck, c.shade, c.coat),
    paintGradient(egg(head, 3), c.shade, c.coat),
    lookingOut(head, muzzle, c.muzzle, { sides: 20 }),
    nostril(-1),
    nostril(1),
    smileOn(muzzle, 1.41, 0.05, c.mouth, 0.012),
    cheek(-1),
    cheek(1),
    ...ear(-1),
    ...ear(1),
    horn(-1),
    horn(1),
    // A pointy white beard under his chin.
    part(cone(0.075, 0.26, 6), c.beard, { p: [0, 1.27, 0.79], r: [Math.PI + 0.15, 0, 0] }),
    part(cone(0.05, 0.18, 6), c.beard, { p: [-0.05, 1.3, 0.77], r: [Math.PI + 0.1, 0, 0.25] }),
    part(cone(0.05, 0.18, 6), c.beard, { p: [0.05, 1.3, 0.77], r: [Math.PI + 0.1, 0, -0.25] }),
    loop,
    ...coil,
  ]);

  return {
    body,
    eyes: eyePair(eyeX, skinZ(head, eyeX, eyeY) - 0.012, 0.05),
    arm: leg(),
    base: null,
    lift: 0,
    rig: { eyes: [0, eyeY, 0], armLeft: [-0.2, shoulder, 0.24], armRight: [0.2, shoulder, 0.24] },
    height: topOf(body),
    armRest: 0.08,
    radius: 0.7,
  };
}

// ---------------------------------------------------------------------------
// Lola the Llama: tall and woolly, with long banana ears, a fluffy topknot
// and a pink blanket striped in yellow and teal, with orange tassels
// ---------------------------------------------------------------------------

export function buildLlama(c: ColoursOf<"llama"> = FRIENDS.llama): FriendModel {
  const trunk: Egg = { centre: [0, 1.2, -0.15], radii: [0.37, 0.38, 0.6] };
  const chest: Egg = { centre: [0, 1.4, 0.36], radii: [0.27, 0.3, 0.22] };
  const head: Egg = { centre: [0, 2.42, 0.58], radii: [0.21, 0.22, 0.26] };
  const muzzle: Egg = { centre: [0, 2.3, 0.78], radii: [0.14, 0.11, 0.13] };
  const neck: TubeJoint[] = [
    { p: [0, 1.35, 0.3], r: 0.19 },
    { p: [0, 1.8, 0.42], r: 0.15 },
    { p: [0, 2.2, 0.5], r: 0.14 },
    { p: [0, 2.36, 0.53], r: 0.14 },
  ];
  const eyeY = 2.47;
  const eyeX = 0.11;
  const shoulder = 1.0;
  const leg = () => longLeg(shoulder, 0.085, 3, (piece) => paintGradient(piece, c.shade, c.wool), c.hoof);
  // The blanket: rows of points across her back from the back of it to the front, each
  // running down her left side, over her back and down her right side, to a hem below her middle.
  const from = -0.55;
  const to = 0.22;
  const bands = 9;
  const drop = 0.14;
  const rows: Vec3[][] = [];
  for (let i = 0; i <= bands; i++) {
    const z = from + ((to - from) * i) / bands;
    const k = Math.sqrt(Math.max(0, 1 - ((z - trunk.centre[2]) / trunk.radii[2]) ** 2));
    const rx = trunk.radii[0] * k + 0.03;
    const ry = trunk.radii[1] * k + 0.03;
    const row: Vec3[] = [[-rx, trunk.centre[1] - drop, z]];
    for (let j = 0; j <= 8; j++) {
      const angle = -Math.PI / 2 + (Math.PI * j) / 8;
      row.push([rx * Math.sin(angle), trunk.centre[1] + ry * Math.cos(angle), z]);
    }
    row.push([rx, trunk.centre[1] - drop, z]);
    rows.push(row);
  }
  const blanket = paintFaces(sheet(rows, "each"), (middle) => {
    const stripe = Math.floor(((middle.z - from) / (to - from)) * bands);
    return stripe === 2 || stripe === 6 ? c.blanketStripe : stripe === 4 ? c.blanketStripeTwo : c.blanket;
  });
  const hem = trunk.centre[1] - drop;
  const tassels: THREE.BufferGeometry[] = [];
  for (let k = 0; k < 5; k++) {
    const z = from + 0.07 + ((to - from - 0.14) * k) / 4;
    const k2 = Math.sqrt(Math.max(0, 1 - ((z - trunk.centre[2]) / trunk.radii[2]) ** 2));
    const x = trunk.radii[0] * k2 + 0.03;
    for (const side of [-1, 1]) {
      tassels.push(
        paint(rod([side * x, hem, z], [side * x, hem - 0.06, z], 0.01, 4), c.tassel),
        part(ball(0.035, 0), c.tassel, { p: [side * x, hem - 0.085, z], s: [1, 1.2, 1] }),
      );
    }
  }
  const earTube = (side: number): TubeJoint[] => [
    { p: [side * 0.1, 2.56, 0.52], r: 0.045 },
    { p: [side * 0.15, 2.75, 0.52], r: 0.05 },
    { p: [side * 0.14, 2.92, 0.47], r: 0.03 },
  ];
  const ear = (side: number): THREE.BufferGeometry[] => [
    paint(tube(earTube(side), 8, 3), c.ear),
    lookingOut(beads(earTube(side), 13), blob(0.04, { p: [side * 0.148, 2.76, 0.56], r: [-0.1, 0, side * 0.1], s: [0.8, 3.2, 0.35] }), c.earInside, { sides: 14, rings: 3 }),
  ];
  const lashes = (side: number): THREE.BufferGeometry[] =>
    [0.2, 0.75].map((tilt) =>
      part(cone(0.012, 0.05, 4), c.nose, {
        p: [side * (eyeX + 0.03 * tilt), eyeY + 0.06, skinZ(head, eyeX, eyeY + 0.06) + 0.006],
        r: [0.3, 0, -side * tilt],
      }),
    );
  const cheek = (side: number) => lyingOn(head, side * 0.16, 2.36, 0.05, c.cheek, { rings: 2 });
  const nostril = (side: number) => lyingOn(muzzle, side * 0.045, 2.34, 0.018, c.nose, { high: 0.6, sides: 8, rings: 2, proud: 0.01 });

  const body = merge([
    paintGradient(egg(trunk, 3), c.shade, c.wool),
    blanket,
    ...tassels,
    leg().translate(-0.18, shoulder, -0.5),
    leg().translate(0.18, shoulder, -0.5),
    part(ball(0.1, 1), c.wool, { p: [0, 1.33, -0.76], s: [1, 1.2, 0.9] }),
    // A woolly neck that swells into a round, fluffy chest.
    neckFrom([chest, trunk], neck, c.shade, c.wool),
    paintGradient(egg(chest, 2), c.shade, c.wool),
    // Her face, a soft muzzle, long lashes, and a fluffy topknot between her tall ears.
    paintGradient(egg(head, 3), c.shade, c.face),
    lookingOut(head, muzzle, c.muzzle, { sides: 20 }),
    nostril(-1),
    nostril(1),
    part(torus(0.035, 0.009, 8, 4, Math.PI), c.mouth, { p: [0, 2.27, skinZ(muzzle, 0, 2.27) + 0.001], r: [0.3, 0, Math.PI] }),
    ...lashes(-1),
    ...lashes(1),
    cheek(-1),
    cheek(1),
    part(ball(0.075, 1), c.wool, { p: [0, 2.63, 0.55] }),
    part(ball(0.065, 1), c.wool, { p: [-0.065, 2.61, 0.62] }),
    part(ball(0.065, 1), c.wool, { p: [0.065, 2.61, 0.62] }),
    ...ear(-1),
    ...ear(1),
  ]);

  return {
    body,
    eyes: eyePair(eyeX, skinZ(head, eyeX, eyeY) - 0.008, 0.05),
    arm: leg(),
    base: null,
    lift: 0,
    rig: { eyes: [0, eyeY, 0], armLeft: [-0.18, shoulder, 0.22], armRight: [0.18, shoulder, 0.22] },
    height: topOf(body),
    armRest: 0.08,
    radius: 0.7,
  };
}

// ---------------------------------------------------------------------------
// The friends of Turbo Canyon
// ---------------------------------------------------------------------------

/**
 * A tube painted in two colours: `tip` from `from` of the way along it to its
 * end, and `rest` before that. A dark-tipped tail.
 */
function tippedTube(joints: readonly TubeJoint[], from: number, rest: string, tip: string, sides = 10, steps = 4): THREE.BufferGeometry {
  const along = alongTube(joints);
  return paintFaces(tube(joints, sides, steps), (middle) => (along(middle) >= from ? tip : rest));
}

/**
 * A kerchief hanging down in a point at the front, in squares like the flag at
 * the finish: rows of `widths[i]` squares from the top down, each `size` wide,
 * dark and light by turns. Each row is two squares narrower than the one above,
 * so the squares of every row line up with those above them. `top` is the
 * middle of the top edge; the kerchief leans back by `lean` as it rises, and
 * its sides curve back round the chest by `wrap`.
 */
function chequer(top: Vec3, widths: readonly number[], size: number, lean: number, wrap: number, dark: string, light: string): THREE.BufferGeometry[] {
  const squares: THREE.BufferGeometry[] = [];
  const widest = widths[0];
  widths.forEach((width, row) => {
    const skip = (widest - width) / 2;
    for (let k = 0; k < width; k++) {
      const column = skip + k;
      const x = (column - widest / 2 + 0.5) * size;
      const down = (row + 0.5) * size;
      const y = top[1] - down * Math.cos(lean);
      const z = top[2] + down * Math.sin(lean) - wrap * x * x;
      squares.push(part(box(size, size, 0.012), (row + column) % 2 === 0 ? dark : light, { p: [top[0] + x, y, z], r: [-lean, Math.atan(2 * wrap * x), 0] }));
    }
  });
  return squares;
}

// ---------------------------------------------------------------------------
// Juno the Fennec Fox: pale sand, with great big ears, a dark-tipped tail and
// a kerchief chequered like the flag at the finish
// ---------------------------------------------------------------------------

function buildFennec(): FriendModel {
  const c = FRIENDS.fennec;
  const trunk: Egg = { centre: [0, 0.58, 0], radii: [0.4, 0.5, 0.37] };
  const head: Egg = { centre: [0, 1.3, 0.06], radii: [0.4, 0.33, 0.36] };
  const muzzle: Egg = { centre: [0, 1.19, 0.3], radii: [0.17, 0.12, 0.2] };
  const eyeY = 1.34;
  const eyeX = 0.15;
  const shoulder: Vec3 = [0.38, 0.92, 0.03];
  const cheek = (side: number) => whiteCheek(head, side, [0.625, -0.303, 0.72], 0.14, c.face, c.cheek, [0.35, 0.1]);
  /** One great big ear, leaning out a little, pink inside. `side` is -1 for her left. */
  const ear = (side: number): THREE.BufferGeometry[] => [
    part(cone(0.2, 0.62, 10), c.ear, { p: [side * 0.27, 1.78, 0], r: [0, 0, -side * 0.32], s: [1, 1, 0.45] }),
    part(cone(0.14, 0.48, 10), c.earInside, { p: [side * 0.268, 1.76, 0.045], r: [0, 0, -side * 0.32], s: [1, 1, 0.4] }),
  ];
  // Her bushy tail sweeps round beside her, out to her right, and ends in a dark tip.
  const tail: TubeJoint[] = [
    { p: [0.12, 0.3, -0.32], r: 0.09 },
    { p: [0.4, 0.27, -0.42], r: 0.15 },
    { p: [0.62, 0.34, -0.3], r: 0.17 },
    { p: [0.72, 0.5, -0.08], r: 0.16 },
    { p: [0.7, 0.66, 0.08], r: 0.11 },
  ];

  const body = merge([
    paintGradient(egg(trunk, 3), c.shade, c.fur),
    // A pale chest and tummy.
    tummy(trunk, 0.6, 0.25, 0.34, c.face),
    // Feet.
    part(ball(0.16, 2), c.paw, { p: [-0.2, 0.11, 0.17], s: [1, 0.65, 1.4] }),
    part(ball(0.16, 2), c.paw, { p: [0.2, 0.11, 0.17], s: [1, 0.65, 1.4] }),
    tippedTube(tail, 0.75, c.tail, c.tailTip, 10, 4),
    // A wide head with pale cheeks, a pointed pale muzzle, a dark nose and pink blush.
    paintGradient(egg(head, 3), c.shade, c.fur),
    ...cheek(-1),
    ...cheek(1),
    lookingOut(head, muzzle, c.face, { sides: 20 }),
    part(ball(0.05, 1), c.nose, { p: [0, 1.24, 0.495], s: [1.3, 0.9, 0.8] }),
    smileOn(muzzle, 1.145, 0.04, c.mouth),
    ...ear(-1),
    ...ear(1),
    // A kerchief round her neck, chequered like the flag at the finish, with its point at the front.
    paintFaces(at(torus(0.25, 0.055, 20, 6), { p: [0, 1.0, 0.02], r: [Math.PI / 2, 0, 0] }), (middle) =>
      Math.floor(((Math.atan2(middle.z - 0.02, middle.x) + Math.PI * 2) % (Math.PI * 2)) / (Math.PI / 10)) % 2 === 0 ? c.check : c.checkLight,
    ),
    ...chequer([0, 0.98, 0.25], [6, 4, 2], 0.075, 0.62, 1.6, c.check, c.checkLight),
  ]);

  const arm = merge([
    part(capsule(0.095, 0.3, 8, 3), c.fur, { p: [0, -0.24, 0] }),
    pawOn({ p: [0, -0.39, 0], r: 0.095 }, blob(0.11, { p: [0, -0.46, 0.02] }), c.paw),
  ]);

  return {
    body,
    eyes: eyePair(eyeX, skinZ(head, eyeX, eyeY) - 0.012, 0.055),
    arm,
    base: null,
    lift: 0,
    rig: { eyes: [0, eyeY, 0], armLeft: [-shoulder[0], shoulder[1], shoulder[2]], armRight: shoulder },
    height: topOf(body),
    armRest: 0.2,
    radius: 0.62,
  };
}

/** How far forward the front-most of some eggs is at (x, y), or -Infinity where none of them is. */
function frontOf(eggs: readonly Egg[], x: number, y: number): number {
  let front = -Infinity;
  for (const { centre, radii } of eggs) {
    const inside = 1 - ((x - centre[0]) / radii[0]) ** 2 - ((y - centre[1]) / radii[1]) ** 2;
    if (inside > 0) front = Math.max(front, centre[2] + radii[2] * Math.sqrt(inside));
  }
  return front;
}

/**
 * A band that hugs a head shaped like `head`, from `low` up to `high`: a
 * sweatband, or the band of a sun visor.
 */
function headBand(head: Egg, low: number, high: number, color: string): THREE.BufferGeometry {
  const reach = (y: number) => Math.sqrt(Math.max(0, 1 - ((y - head.centre[1]) / head.radii[1]) ** 2)) * head.radii[0];
  const middle = (low + high) / 2;
  const outline: [number, number][] = [
    [reach(low) - 0.01, low],
    [reach(low) + 0.018, low],
    [reach(middle) + 0.024, middle],
    [reach(high) + 0.018, high],
    [reach(high) - 0.01, high],
  ];
  return part(turned(outline, 24), color, { p: [0, 0, head.centre[2]], s: [1, 1, head.radii[2] / head.radii[0]] });
}

// ---------------------------------------------------------------------------
// Zola the Cheetah: golden, with round dark spots, a dark tear line under each
// eye, a ringed tail with a white tip, and a red sweatband for racing
// ---------------------------------------------------------------------------

function buildCheetah(): FriendModel {
  const c = FRIENDS.cheetah;
  const trunk: Egg = { centre: [0, 0.58, 0], radii: [0.38, 0.52, 0.36] };
  const head: Egg = { centre: [0, 1.33, 0.05], radii: [0.38, 0.33, 0.36] };
  const pad = (side: number): Egg => ({ centre: [side * 0.075, 1.2, 0.34], radii: [0.138, 0.102, 0.096] });
  const eyeY = 1.37;
  const eyeX = 0.15;
  const shoulder: Vec3 = [0.37, 0.93, 0.03];
  const spot = (on: SkinNear, size: number, spin: number) => spotOn(on, size, spin, c.spot);
  // Round dark spots all over her, but for her pale tummy: [round, up, size].
  const coat: readonly (readonly [number, number, number])[] = [
    [0.95, 0.3, 0.05],
    [-0.92, 0.25, 0.048],
    [1.0, -0.25, 0.05],
    [-1.05, -0.2, 0.05],
    [0.9, 0.7, 0.045],
    [-0.88, 0.66, 0.046],
    [1.4, 0.05, 0.055],
    [-1.45, 0.1, 0.055],
    [1.5, 0.48, 0.05],
    [-1.52, 0.45, 0.05],
    [1.35, -0.5, 0.05],
    [-1.4, -0.52, 0.05],
    [1.9, -0.1, 0.055],
    [-1.95, -0.05, 0.055],
    [2.0, 0.35, 0.05],
    [-2.05, 0.3, 0.05],
    [2.3, 0.7, 0.045],
    [-2.25, 0.72, 0.045],
    [2.45, -0.35, 0.055],
    [-2.5, -0.3, 0.055],
    [2.7, 0.15, 0.05],
    [-2.75, 0.2, 0.05],
    [Math.PI, -0.1, 0.055],
    [Math.PI, 0.45, 0.05],
  ];
  // And on the top and back of her head.
  const crown: readonly (readonly [number, number, number])[] = [
    [0.45, 1.15, 0.035],
    [-0.45, 1.15, 0.035],
    [0, 1.3, 0.035],
    [1.45, 0.42, 0.035],
    [-1.45, 0.42, 0.035],
    [2.4, 0.95, 0.04],
    [-2.4, 0.95, 0.04],
    [Math.PI, 0.3, 0.045],
  ];
  // Her long tail rises up beside her: golden and spotted, then ringed dark by turns, and white at its tip.
  const tail: TubeJoint[] = [
    { p: [0.1, 0.32, -0.32], r: 0.085 },
    { p: [0.4, 0.22, -0.46], r: 0.095 },
    { p: [0.66, 0.3, -0.42], r: 0.095 },
    { p: [0.78, 0.56, -0.3], r: 0.09 },
    { p: [0.8, 0.9, -0.28], r: 0.085 },
    { p: [0.78, 1.2, -0.27], r: 0.08 },
  ];
  // Each of its bands is two of the tube's own thirty rings, so their edges run straight round it.
  const along = alongTube(tail);
  const tailCoat = paintFaces(tube(tail, 8, 6), (middle) => {
    const ring = Math.floor(along(middle) * 30);
    if (ring >= 27) return c.tailTip;
    return ring >= 17 && Math.floor((ring - 17) / 2) % 2 === 0 ? c.ring : c.fur;
  });
  const tailSpots = Array.from({ length: 6 }, (_, k) => spot(nearTube(tail, 0.1 + k * 0.08, k * 2.3 - 0.4), 0.04, k));
  // A dark tear line from the inside corner of each eye, down past her nose to the corner of her mouth.
  const face = [head, pad(-1), pad(1)];
  const tear = (side: number) =>
    paint(
      tube(
        ([
          [0.095, 1.31],
          [0.105, 1.26],
          [0.1, 1.2],
          [0.085, 1.15],
        ] as const).map(([x, y]) => ({ p: [side * x, y, frontOf(face, side * x, y) + 0.004] as Vec3, r: 0.017 })),
        6,
        3,
      ),
      c.tear,
    );
  const ear = (side: number): THREE.BufferGeometry[] => {
    const outer = blob(0.11, { p: [side * 0.27, 1.6, 0], s: [1, 1, 0.5] });
    return [part(egg(outer, 2), c.ear), lookingOut(outer, blob(0.065, { p: [side * 0.27, 1.59, 0.04], s: [1, 1, 0.45] }), c.earInside, { sides: 12, rings: 2 })];
  };
  const cheek = (side: number) => lyingOn(head, side * 0.27, 1.22, 0.06, c.cheek, { rings: 2 });
  /** A foot with pale toes. */
  const foot = (side: number): THREE.BufferGeometry[] => {
    const fur = blob(0.16, { p: [side * 0.2, 0.11, 0.19], s: [1, 0.7, 1.4] });
    return [part(egg(fur, 2), c.fur), lookingOut(fur, blob(0.085, { p: [side * 0.2, 0.085, 0.38], s: [1.1, 0.8, 0.7] }), c.belly, { sides: 12, rings: 2 })];
  };

  const body = merge([
    paintGradient(egg(trunk, 3), c.shade, c.fur),
    tummy(trunk, 0.5, 0.24, 0.36, c.belly),
    ...coat.map(([round, up, size], i) => spot(nearEgg(trunk, round, up), size, i * 0.9)),
    ...foot(-1),
    ...foot(1),
    tailCoat,
    ...tailSpots,
    paintGradient(egg(head, 3), c.shade, c.fur),
    ...crown.map(([round, up, size], i) => spot(nearEgg(head, round, up), size, i * 1.3)),
    lookingOut(head, pad(-1), c.belly, { sides: 14, rings: 3 }),
    lookingOut(head, pad(1), c.belly, { sides: 14, rings: 3 }),
    part(ball(0.045, 1), c.nose, { p: [0, 1.27, 0.45], s: [1.3, 0.85, 0.8] }),
    // Drawn over the fold between the two pads, as if they were one.
    smileOn({ centre: [0, 1.2, 0.34], radii: [0.2, 0.1, 0.094] }, 1.185, 0.036, c.mouth),
    tear(-1),
    tear(1),
    cheek(-1),
    cheek(1),
    ...ear(-1),
    ...ear(1),
    // A red sweatband round her head, above her eyes.
    headBand(head, eyeY + 0.12, eyeY + 0.22, c.band),
  ]);

  const sleeve: TubeJoint[] = [{ p: [0, -0.08, 0], r: 0.1 }, { p: [0, -0.4, 0], r: 0.1 }];
  const arm = merge([
    paintGradient(at(capsule(0.1, 0.32, 8, 3), { p: [0, -0.24, 0] }), c.shade, c.fur),
    spot(nearTube(sleeve, 0.16, 1.37), 0.035, 0.4),
    spot(nearTube(sleeve, 0.53, 1.86), 0.032, 1.3),
    part(torus(0.1, 0.03, 12, 4), c.band, { p: [0, -0.36, 0], r: [Math.PI / 2, 0, 0] }),
    pawOn(sleeve[1], blob(0.11, { p: [0, -0.46, 0.02] }), c.belly),
  ]);

  return {
    body,
    eyes: eyePair(eyeX, skinZ(head, eyeX, eyeY) - 0.012, 0.055),
    arm,
    base: null,
    lift: 0,
    rig: { eyes: [0, eyeY, 0], armLeft: [-shoulder[0], shoulder[1], shoulder[2]], armRight: shoulder },
    height: topOf(body),
    armRest: 0.2,
    radius: 0.7,
  };
}

// ---------------------------------------------------------------------------
// Ozzie the Ostrich: a round body of dark feathers high on long bare legs, a
// long neck, a broad beak, white plumes, and running shoes
// ---------------------------------------------------------------------------

function buildOstrich(): FriendModel {
  const c = FRIENDS.ostrich;
  const trunk: Egg = { centre: [0, 1.38, -0.05], radii: [0.46, 0.4, 0.56] };
  const head: Egg = { centre: [0, 2.44, 0.3], radii: [0.225, 0.215, 0.225] };
  const beak: Egg = { centre: [0, 2.35, 0.5], radii: [0.125, 0.055, 0.165] };
  const eyeY = 2.49;
  const eyeX = 0.095;
  const shoulder: Vec3 = [0.44, 1.52, 0];
  const leg = (side: number) =>
    paint(
      tube(
        [
          { p: [side * 0.16, 1.12, 0], r: 0.075 },
          { p: [side * 0.17, 0.62, 0.08], r: 0.065 },
          { p: [side * 0.17, 0.14, 0.06], r: 0.05 },
        ],
        8,
        3,
      ),
      c.leg,
    );
  /** A running shoe: blue, on a white sole, with three yellow laces across its top. */
  const shoe = (side: number): THREE.BufferGeometry[] => [
    part(box(0.21, 0.04, 0.37), c.sole, { p: [side * 0.17, 0.02, 0.1] }),
    part(softBox(0.2, 0.13, 0.36, 0.05, 2), c.shoe, { p: [side * 0.17, 0.095, 0.1] }),
    ...[0.08, 0.14, 0.2].map((z) => paint(rod([side * 0.17 - 0.05, 0.165, z], [side * 0.17 + 0.05, 0.165, z], 0.012, 4), c.lace)),
  ];
  // A fluffy skirt of feathers round the bottom of his body, a white ruff where his neck begins, and a white tail.
  const skirt = Array.from({ length: 8 }, (_, k) => {
    const round = (k / 8) * Math.PI * 2 + 0.3;
    return part(ball(0.13, 1), c.feathers, { p: [Math.sin(round) * 0.4, 1.06, -0.05 + Math.cos(round) * 0.48] });
  });
  const ruff = Array.from({ length: 7 }, (_, k) => {
    const round = (k / 7) * Math.PI * 2;
    return part(ball(0.075, 0), c.plume, { p: [Math.sin(round) * 0.13, 1.66, 0.28 + Math.cos(round) * 0.12] });
  });
  const tail = [-0.22, -0.11, 0, 0.11, 0.22].map((x, k) =>
    part(ball(0.12, 1), c.plume, { p: [x, 1.52 + (k % 2) * 0.08, -0.62 - Math.abs(x) * 0.3], r: [-0.5, 0, x * 1.2], s: [0.8, 1.35, 0.8] }),
  );
  const lashes = (side: number): THREE.BufferGeometry[] =>
    [0.1, 0.45, 0.8].map((tilt) =>
      part(cone(0.012, 0.055, 4), c.lash, {
        p: [side * (eyeX + 0.04 * tilt), eyeY + 0.078, skinZ(head, eyeX, eyeY + 0.078) + 0.004],
        r: [0.3, 0, -side * tilt],
      }),
    );
  const cheek = (side: number) => lyingOn(head, side * 0.165, 2.4, 0.05, c.cheek, { rings: 2 });

  const body = merge([
    part(egg(trunk, 3), c.feathers),
    ...skirt,
    ...ruff,
    ...tail,
    leg(-1),
    leg(1),
    ...shoe(-1),
    ...shoe(1),
    paint(
      tube(
        [
          { p: [0, 1.6, 0.28], r: 0.11 },
          { p: [0, 1.9, 0.33], r: 0.085 },
          { p: [0, 2.15, 0.31], r: 0.075 },
          { p: [0, 2.32, 0.29], r: 0.08 },
        ],
        10,
        4,
      ),
      c.skin,
    ),
    part(egg(head, 2), c.skin),
    // A little tuft of feathers on top of his head.
    part(ball(0.055, 1), c.feathers, { p: [0, 2.66, 0.28] }),
    part(ball(0.045, 1), c.feathers, { p: [-0.05, 2.645, 0.32] }),
    part(ball(0.045, 1), c.feathers, { p: [0.05, 2.645, 0.32] }),
    lookingOut(head, beak, c.beak, { sides: 20 }),
    part(ball(0.013, 0), c.nostril, { p: [-0.04, 2.39, 0.6] }),
    part(ball(0.013, 0), c.nostril, { p: [0.04, 2.39, 0.6] }),
    ...lashes(-1),
    ...lashes(1),
    cheek(-1),
    cheek(1),
  ]);

  // A small dark wing that ends in white plumes.
  const arm = merge([
    part(ball(1, 2), c.feathers, { p: [0, -0.2, -0.02], s: [0.1, 0.24, 0.22] }),
    part(ball(0.07, 0), c.plume, { p: [0, -0.42, -0.1] }),
    part(ball(0.075, 0), c.plume, { p: [0, -0.44, 0] }),
    part(ball(0.07, 0), c.plume, { p: [0, -0.42, 0.1] }),
  ]);

  return {
    body,
    eyes: eyePair(eyeX, skinZ(head, eyeX, eyeY) - 0.012, 0.066),
    arm,
    base: null,
    lift: 0,
    rig: { eyes: [0, eyeY, 0], armLeft: [-shoulder[0], shoulder[1], shoulder[2]], armRight: shoulder },
    height: topOf(body),
    armRest: 0.15,
    radius: 0.6,
  };
}

// ---------------------------------------------------------------------------
// Roxy the Kangaroo: warm brown, with long feet, a thick tail, a pouch, tall
// ears and a green sun visor
// ---------------------------------------------------------------------------

export function buildKangaroo(c: ColoursOf<"kangaroo"> = FRIENDS.kangaroo): FriendModel {
  const trunk: Egg = { centre: [0, 0.66, -0.04], radii: [0.4, 0.56, 0.36] };
  const pouch: Egg = { centre: [0, 0.5, 0.22], radii: [0.24, 0.17, 0.16] };
  const head: Egg = { centre: [0, 1.5, 0.06], radii: [0.29, 0.27, 0.3] };
  const muzzle: Egg = { centre: [0, 1.4, 0.3], radii: [0.15, 0.12, 0.17] };
  const neck: TubeJoint[] = [
    { p: [0, 0.98, 0], r: 0.24 },
    { p: [0, 1.22, 0.02], r: 0.17 },
    { p: [0, 1.38, 0.04], r: 0.16 },
  ];
  const eyeY = 1.56;
  const eyeX = 0.12;
  const shoulder: Vec3 = [0.3, 1.0, 0.1];
  // The rim along the top of her pouch dips a little in the middle, and lies on her tummy.
  const rim = paint(
    tube(
      [-0.2, -0.1, 0, 0.1, 0.2].map((x) => {
        const y = 0.58 + 0.04 * (x / 0.2) ** 2;
        return { p: [x, y, frontOf([trunk, pouch], x, y) + 0.004] as Vec3, r: 0.025 };
      }),
      8,
      3,
    ),
    c.pouchRim,
  );
  // Her thick tail rests on the ground behind her.
  const tail = paint(
    tube(
      [
        { p: [0, 0.5, -0.3], r: 0.15 },
        { p: [0, 0.26, -0.52], r: 0.13 },
        { p: [0, 0.12, -0.75], r: 0.09 },
        { p: [0, 0.075, -0.95], r: 0.06 },
      ],
      10,
      4,
    ),
    c.tail,
  );
  const ear = (side: number) =>
    ballEar([side * 0.14, 1.88, 0.02], [0, 0, -side * 0.2], [0.075, 0.2, 0.045], c.shade, { centre: [0, -0.01, 0.025], radii: [0.045, 0.14, 0.03] }, c.earInside);
  // A green sun visor: a band round her head, and a peak out over her eyes.
  const brim = eyeY + 0.11;
  const reach = Math.sqrt(1 - ((brim - head.centre[1]) / head.radii[1]) ** 2);
  const peak: Vec3[][] = [[], []];
  for (let k = 0; k <= 12; k++) {
    const a = -Math.PI / 2 + (Math.PI * k) / 12;
    peak[0].push([Math.sin(a) * (head.radii[0] * reach + 0.01), brim, head.centre[2] + Math.cos(a) * (head.radii[2] * reach + 0.01)]);
    peak[1].push([Math.sin(a) * (head.radii[0] * reach + 0.04), brim - 0.04, head.centre[2] + Math.cos(a) * (head.radii[2] * reach + 0.17)]);
  }
  const cheek = (side: number) => lyingOn(head, side * 0.2, 1.44, 0.055, c.cheek, { rings: 2 });

  const body = merge([
    paintGradient(egg(trunk, 3), c.shade, c.fur),
    tummy(trunk, 0.62, 0.26, 0.4, c.belly),
    lookingOut(trunk, pouch, c.pouch, { sides: 20, proud: 0.012 }),
    rim,
    // Strong haunches, and long feet.
    paintGradient(at(ball(0.24, 2), { p: [-0.26, 0.36, -0.06], s: [0.9, 1.1, 1.15] }), c.shade, c.fur),
    paintGradient(at(ball(0.24, 2), { p: [0.26, 0.36, -0.06], s: [0.9, 1.1, 1.15] }), c.shade, c.fur),
    part(ball(1, 2), c.foot, { p: [-0.22, 0.072, 0.16], s: [0.12, 0.075, 0.33] }),
    part(ball(1, 2), c.foot, { p: [0.22, 0.072, 0.16], s: [0.12, 0.075, 0.33] }),
    tail,
    neckFrom(trunk, neck, c.shade, c.fur),
    paintGradient(egg(head, 3), c.shade, c.fur),
    lookingOut(head, muzzle, c.belly, { sides: 20 }),
    part(ball(0.045, 1), c.nose, { p: [0, 1.45, 0.455], s: [1.3, 0.85, 0.8] }),
    smileOn(muzzle, 1.355, 0.04, c.mouth),
    cheek(-1),
    cheek(1),
    ...ear(-1),
    ...ear(1),
    headBand(head, brim, brim + 0.08, c.visor),
    paint(sheet(peak, "each"), c.visorDark),
  ]);

  const arm = merge([
    paintGradient(at(capsule(0.075, 0.22, 8, 3), { p: [0, -0.18, 0] }), c.shade, c.fur),
    pawOn({ p: [0, -0.29, 0], r: 0.075 }, blob(0.085, { p: [0, -0.33, 0.02] }), c.shade),
  ]);

  return {
    body,
    eyes: eyePair(eyeX, skinZ(head, eyeX, eyeY) - 0.012, 0.055),
    arm,
    base: null,
    lift: 0,
    rig: { eyes: [0, eyeY, 0], armLeft: [-shoulder[0], shoulder[1], shoulder[2]], armRight: shoulder },
    height: topOf(body),
    armRest: 0.15,
    radius: 0.76,
  };
}

// ---------------------------------------------------------------------------
// Humphrey the Camel: sandy, with two humps, a postman's blue cap and a red
// mailbag with letters peeping out
// ---------------------------------------------------------------------------

function buildCamel(): FriendModel {
  const c = FRIENDS.camel;
  const trunk: Egg = { centre: [0, 1.28, -0.15], radii: [0.42, 0.36, 0.68] };
  const head: Egg = { centre: [0, 2.2, 0.8], radii: [0.22, 0.21, 0.26] };
  const muzzle: Egg = { centre: [0, 2.07, 1.02], radii: [0.16, 0.13, 0.15] };
  const neck: TubeJoint[] = [
    { p: [0, 1.29, 0.32], r: 0.2 },
    { p: [0, 1.55, 0.66], r: 0.16 },
    { p: [0, 1.92, 0.78], r: 0.14 },
    { p: [0, 2.12, 0.78], r: 0.14 },
  ];
  const eyeY = 2.26;
  const eyeX = 0.11;
  const shoulder = 1.05;
  const leg = () => longLeg(shoulder, 0.1, 3, (piece) => paintGradient(piece, c.shade, c.coat), c.hoof);
  const humps = [0.1, -0.42].map((z): Egg => ({ centre: [0, 1.55, z], radii: [0.3, 0.32, 0.27] }));
  // The strap runs from the bag up over his back, between his humps, down his other side and on under his belly.
  const strap = paint(
    tube(
      Array.from({ length: 15 }, (_, k) => {
        const turn = 0.15 + ((Math.PI + 1.05) * k) / 14;
        // Its end is tucked into his coat, where nobody sees that it stops.
        const out = k === 14 ? -0.03 : 0.025;
        return { p: [Math.cos(turn) * (trunk.radii[0] + out), trunk.centre[1] + Math.sin(turn) * (trunk.radii[1] + out), -0.16] as Vec3, r: 0.025 };
      }),
      6,
      1,
    ),
    c.strap,
  );
  // A blue cap with a dark band and peak, and a yellow badge on its front.
  const capY = 2.43;
  const peak: Vec3[][] = [[], []];
  for (let k = 0; k <= 12; k++) {
    const a = -Math.PI / 2 + (Math.PI * k) / 12;
    peak[0].push([Math.sin(a) * 0.19, 2.37, 0.78 + Math.cos(a) * 0.19]);
    peak[1].push([Math.sin(a) * 0.21, 2.35, 0.78 + Math.cos(a) * 0.33]);
  }
  const ear = (side: number) =>
    ballEar([side * 0.2, 2.34, 0.7], [0, 0, -side * 0.6], [0.05, 0.1, 0.035], c.coat, { centre: [0, 0, 0.02], radii: [0.03, 0.07, 0.02] }, c.earInside);
  const lashes = (side: number): THREE.BufferGeometry[] =>
    [0.2, 0.75].map((tilt) =>
      part(cone(0.012, 0.05, 4), c.lash, {
        p: [side * (eyeX + 0.03 * tilt), eyeY + 0.06, skinZ(head, eyeX, eyeY + 0.06) + 0.005],
        r: [0.3, 0, -side * tilt],
      }),
    );
  const nostril = (side: number) => patch(muzzle, placeAt(muzzle, side * 0.06, 2.1), 0.028, 0.012, c.nose, { spin: side * 0.5, proud: 0.011 });
  const cheek = (side: number) => lyingOn(head, side * 0.17, 2.16, 0.05, c.cheek, { rings: 2 });

  const body = merge([
    paintGradient(egg(trunk, 3), c.shade, c.coat),
    ...humps.map((hump) => paintGradient(egg(hump, 2), c.shade, c.coat)),
    leg().translate(-0.22, shoulder, -0.62),
    leg().translate(0.22, shoulder, -0.62),
    // A short tail with a tuft.
    paintGradient(tube([{ p: [0, 1.3, -0.8], r: 0.045 }, { p: [0, 1.05, -0.88], r: 0.035 }], 6, 2), c.shade, c.coat),
    part(ball(0.06, 1), c.shade, { p: [0, 1.0, -0.89], s: [0.9, 1.4, 0.9] }),
    neckFrom([trunk, humps[0]], neck, c.shade, c.coat),
    paintGradient(egg(head, 3), c.shade, c.coat),
    lookingOut(head, muzzle, c.muzzle, { sides: 20 }),
    nostril(-1),
    nostril(1),
    smileOn(muzzle, 2.015, 0.05, c.mouth),
    ...lashes(-1),
    ...lashes(1),
    cheek(-1),
    cheek(1),
    ...ear(-1),
    ...ear(1),
    part(cylinder(0.16, 0.19, 0.12, 16), c.cap, { p: [0, capY, 0.78] }),
    part(cylinder(0.195, 0.195, 0.035, 16), c.capBand, { p: [0, 2.385, 0.78] }),
    paint(sheet(peak, "each"), c.capBand),
    part(ball(0.035, 1), c.badge, { p: [0, 2.44, 0.78 + 0.1725 + 0.004], s: [1, 1, 0.4] }),
    // The mailbag at his right side, with its flap, and two letters peeping out of the top.
    part(softBox(0.12, 0.34, 0.38, 0.05, 2), c.bag, { p: [0.44, 1.12, -0.16] }),
    part(softBox(0.13, 0.12, 0.39, 0.04, 2), c.bagFlap, { p: [0.445, 1.25, -0.16] }),
    part(box(0.015, 0.16, 0.13), c.letter, { p: [0.43, 1.33, -0.24], r: [0.12, 0, 0] }),
    part(box(0.015, 0.16, 0.13), c.letter, { p: [0.43, 1.31, -0.08], r: [-0.1, 0, 0] }),
    strap,
  ]);

  return {
    body,
    eyes: eyePair(eyeX, skinZ(head, eyeX, eyeY) - 0.008, 0.055),
    arm: leg(),
    base: null,
    lift: 0,
    rig: { eyes: [0, eyeY, 0], armLeft: [-0.22, shoulder, 0.28], armRight: [0.22, shoulder, 0.28] },
    height: topOf(body),
    armRest: 0.08,
    radius: 0.7,
  };
}

// ---------------------------------------------------------------------------
// Daisy the Donkey: soft grey, with long ears, a pale muzzle, a dark mane and
// a straw sun hat with a pink ribbon and a daisy
// ---------------------------------------------------------------------------

function buildDonkey(): FriendModel {
  const c = FRIENDS.donkey;
  const trunk: Egg = { centre: [0, 0.98, -0.12], radii: [0.38, 0.38, 0.6] };
  const head: Egg = { centre: [0, 1.62, 0.58], radii: [0.25, 0.25, 0.3] };
  const muzzle: Egg = { centre: [0, 1.45, 0.82], radii: [0.18, 0.15, 0.17] };
  const neck: TubeJoint[] = [
    { p: [0, 1.12, 0.3], r: 0.19 },
    { p: [0, 1.36, 0.45], r: 0.16 },
    { p: [0, 1.52, 0.53], r: 0.15 },
  ];
  const eyeY = 1.68;
  const eyeX = 0.12;
  const shoulder = 0.85;
  const leg = () => longLeg(shoulder, 0.095, 3, (piece) => paintGradient(piece, c.shade, c.coat), c.hoof);
  const ear = (side: number) =>
    ballEar([side * 0.14, 2.0, 0.54], [0, 0, -side * 0.25], [0.07, 0.25, 0.05], c.coat, { centre: [0, 0, 0.03], radii: [0.042, 0.19, 0.03] }, c.earInside);
  const lashes = (side: number): THREE.BufferGeometry[] =>
    [0.2, 0.75].map((tilt) =>
      part(cone(0.012, 0.05, 4), c.lash, {
        p: [side * (eyeX + 0.03 * tilt), eyeY + 0.06, skinZ(head, eyeX, eyeY + 0.06) + 0.005],
        r: [0.3, 0, -side * tilt],
      }),
    );
  const nostril = (side: number) => lyingOn(muzzle, side * 0.065, 1.48, 0.022, c.nose, { sides: 8, rings: 2, proud: 0.01 });
  const cheek = (side: number) => lyingOn(head, side * 0.19, 1.57, 0.055, c.cheek, { rings: 2 });

  const body = merge([
    paintGradient(egg(trunk, 3), c.shade, c.coat),
    leg().translate(-0.2, shoulder, -0.52),
    leg().translate(0.2, shoulder, -0.52),
    // A thin tail that ends in a dark tuft.
    paintGradient(tube([{ p: [0, 1.12, -0.7], r: 0.035 }, { p: [0, 0.75, -0.78], r: 0.03 }], 6, 2), c.shade, c.coat),
    part(ball(0.08, 1), c.mane, { p: [0, 0.66, -0.8], s: [0.8, 1.3, 0.8] }),
    neckFrom(trunk, neck, c.shade, c.coat),
    // The mane runs up the back of her neck and head, to under her hat.
    paint(
      tube(
        [
          { p: [0, 1.18, 0.17], r: 0.06 },
          { p: [0, 1.4, 0.3], r: 0.065 },
          { p: [0, 1.6, 0.31], r: 0.065 },
          { p: [0, 1.8, 0.37], r: 0.055 },
        ],
        8,
        3,
      ),
      c.mane,
    ),
    paintGradient(egg(head, 3), c.shade, c.coat),
    lookingOut(head, muzzle, c.muzzle, { sides: 20 }),
    nostril(-1),
    nostril(1),
    smileOn(muzzle, 1.39, 0.05, c.mouth),
    ...lashes(-1),
    ...lashes(1),
    cheek(-1),
    cheek(1),
    ...ear(-1),
    ...ear(1),
    // A straw sun hat with a pink ribbon, and a daisy tucked in at the side.
    part(cylinder(0.33, 0.33, 0.022, 20), c.hat, { p: [0, 1.85, 0.56] }),
    part(cylinder(0.15, 0.19, 0.12, 14), c.hat, { p: [0, 1.9, 0.56] }),
    part(cylinder(0.192, 0.19, 0.035, 14), c.ribbon, { p: [0, 1.875, 0.56] }),
    ...bloom([0.2, 1.91, 0.62], [1, 0.25, 0.35], 0.055, c.petal, c.heart),
  ]);

  return {
    body,
    eyes: eyePair(eyeX, skinZ(head, eyeX, eyeY) - 0.012, 0.055),
    arm: leg(),
    base: null,
    lift: 0,
    rig: { eyes: [0, eyeY, 0], armLeft: [-0.2, shoulder, 0.25], armRight: [0.2, shoulder, 0.25] },
    height: topOf(body),
    armRest: 0.08,
    radius: 0.7,
  };
}

// ---------------------------------------------------------------------------
// Arlo the Armadillo: pink and soft at the front, with a banded shell on his
// back, a long snout, a ringed tail and a pink bow tie for the skittle lane
// ---------------------------------------------------------------------------

function buildArmadillo(): FriendModel {
  const c = FRIENDS.armadillo;
  const trunk: Egg = { centre: [0, 0.6, -0.02], radii: [0.4, 0.52, 0.38] };
  const head: Egg = { centre: [0, 1.25, 0.06], radii: [0.3, 0.28, 0.3] };
  const eyeY = 1.3;
  const eyeX = 0.12;
  const shoulder: Vec3 = [0.38, 0.9, 0.05];
  // The shell: rows of points round his back and sides, from low down to his shoulders, in bands light and dark by turns.
  // It wraps far enough round that from the front it frames his bare tummy.
  const low = 0.2;
  const high = 1.02;
  const bands = 8;
  const rows: Vec3[][] = [];
  for (let i = 0; i <= bands; i++) {
    const y = low + ((high - low) * i) / bands;
    const k = Math.sqrt(Math.max(0, 1 - ((y - trunk.centre[1]) / trunk.radii[1]) ** 2));
    const row: Vec3[] = [];
    for (let j = 0; j <= 18; j++) {
      const a = -2.65 + (5.3 * j) / 18;
      // The shell stands a little proud of his body, but its front edges tuck in to meet his tummy, leaving no gap.
      const proud = j === 0 || j === 18 ? 0.004 : 0.035;
      const rx = trunk.radii[0] * k + proud;
      const rz = trunk.radii[2] * k + proud;
      row.push([rx * Math.sin(a), y, trunk.centre[2] - rz * Math.cos(a)]);
    }
    rows.push(row);
  }
  const shell = paintFaces(skin(rows), (middle) => (Math.floor(((middle.y - low) / (high - low)) * bands) % 2 === 0 ? c.shell : c.shellBand));
  const claws = (x: number, z: number, y: number): THREE.BufferGeometry[] =>
    [-1, 0, 1].map((i) => part(cone(0.018, 0.06, 4), c.claw, { p: [x + i * 0.05, y, z], r: [Math.PI / 2, 0, 0] }));
  // The cap on his head: rings hugging the top of his head, from just above his eyes to the crown, light and dark by turns.
  const capFrom = Math.asin((eyeY + 0.06 - head.centre[1]) / head.radii[1]);
  const capRings = 5;
  const cap = Array.from({ length: capRings }, (_, i) => {
    const outline: [number, number][] = [0, 0.5, 1].map((k) => {
      const angle = capFrom + ((Math.PI / 2 - capFrom) * (i + k)) / capRings;
      return [(head.radii[0] + 0.02) * Math.cos(angle), head.centre[1] + (head.radii[1] + 0.02) * Math.sin(angle)];
    });
    return part(turned(outline, 24), i % 2 === 0 ? c.shell : c.shellBand, { p: [0, 0, head.centre[2]], s: [1, 1, head.radii[2] / head.radii[0]] });
  });

  const body = merge([
    paintGradient(egg(trunk, 3), c.shade, c.skin),
    shell,
    // A ringed tail down to the ground behind him.
    ringedTube(
      [
        { p: [0, 0.3, -0.34], r: 0.09 },
        { p: [0, 0.14, -0.56], r: 0.065 },
        { p: [0, 0.05, -0.72], r: 0.04 },
      ],
      4,
      c.tail,
      c.tailBand,
      8,
      6,
    ),
    // Round feet with dark claws.
    part(ball(0.15, 1), c.shade, { p: [-0.2, 0.1, 0.17], s: [1, 0.65, 1.3] }),
    part(ball(0.15, 1), c.shade, { p: [0.2, 0.1, 0.17], s: [1, 0.65, 1.3] }),
    ...claws(-0.2, 0.36, 0.06),
    ...claws(0.2, 0.36, 0.06),
    // His head, with a cap of shell in bands pulled down to just above his eyes, tall ears standing up through it,
    // and a long snout that dips forward and down to a little nose.
    paintGradient(egg(head, 3), c.shade, c.skin),
    ...cap,
    ...[-1, 1].flatMap((side) =>
      ballEar([side * 0.16, 1.56, -0.02], [0, 0, -side * 0.35], [0.065, 0.13, 0.03], c.skin, { centre: [0, 0, 0.016], radii: [0.04, 0.09, 0.02] }, c.earInside),
    ),
    paintGradient(
      tube(
        [
          { p: [0, 1.2, 0.28], r: 0.11 },
          { p: [0, 1.16, 0.47], r: 0.075 },
          { p: [0, 1.07, 0.63], r: 0.048 },
        ],
        10,
        3,
      ),
      c.shade,
      c.skin,
    ),
    part(ball(0.042, 1), c.nose, { p: [0, 1.053, 0.66], r: [-0.5, 0, 0], s: [1.2, 1, 0.8] }),
    lyingOn(head, -0.21, 1.2, 0.05, c.cheek, { rings: 2 }),
    lyingOn(head, 0.21, 1.2, 0.05, c.cheek, { rings: 2 }),
    // A pink bow tie under his chin.
    part(ball(1, 1), c.bow, { p: [-0.075, 0.97, 0.27], r: [0, 0, -0.25], s: [0.075, 0.05, 0.03] }),
    part(ball(1, 1), c.bow, { p: [0.075, 0.97, 0.27], r: [0, 0, 0.25], s: [0.075, 0.05, 0.03] }),
    part(ball(0.03, 1), c.bowKnot, { p: [0, 0.97, 0.282] }),
  ]);

  // His paws have three little claws each, pointing down and forward from their tips.
  const paw = blob(0.095, { p: [0, -0.38, 0.02] });
  const arm = merge([
    paintGradient(at(capsule(0.085, 0.26, 8, 3), { p: [0, -0.2, 0] }), c.shade, c.skin),
    pawOn({ p: [0, -0.33, 0], r: 0.085 }, paw, c.shade),
    ...[-1, 0, 1].map((i) => {
      const { p, n } = towards(paw, new THREE.Vector3(i * 0.42, -0.75, 0.62));
      return part(cone(0.018, 0.055, 4), c.claw, { p: [p.x + n.x * 0.012, p.y + n.y * 0.012, p.z + n.z * 0.012], r: turnTo(n, UP) });
    }),
  ]);

  return {
    body,
    eyes: eyePair(eyeX, skinZ(head, eyeX, eyeY) - 0.012, 0.055),
    arm,
    base: null,
    lift: 0,
    rig: { eyes: [0, eyeY, 0], armLeft: [-shoulder[0], shoulder[1], shoulder[2]], armRight: shoulder },
    height: topOf(body),
    armRest: 0.2,
    radius: 0.62,
  };
}

// ---------------------------------------------------------------------------
// Bea the Beaver: brown, with a pale muzzle, two big front teeth, small round
// ears, a broad flat tail criss-crossed with scales, and a yellow hard hat
// ---------------------------------------------------------------------------

function buildBeaver(): FriendModel {
  const c = FRIENDS.beaver;
  const trunk: Egg = { centre: [0, 0.62, -0.02], radii: [0.46, 0.56, 0.42] };
  const head: Egg = { centre: [0, 1.38, 0.04], radii: [0.38, 0.33, 0.35] };
  const muzzle: Egg = { centre: [0, 1.25, 0.31], radii: [0.21, 0.15, 0.17] };
  const eyeY = 1.42;
  const eyeX = 0.14;
  const shoulder: Vec3 = [0.42, 0.98, 0.02];
  const cheek = (side: number) => lyingOn(head, side * 0.26, 1.3, 0.055, c.cheek, { rings: 2 });
  // Her tail is a flat paddle lying on the ground behind her, round at its edge.
  const tail = { halfWidth: 0.17, middle: -0.56, halfLength: 0.27, top: 0.067 };
  const paddle = part(
    turned(
      [
        [0, 0],
        [0.85, 0],
        [0.97, 0.012],
        [1, 0.032],
        [0.95, 0.052],
        [0.8, 0.06],
        [0, 0.065],
      ],
      24,
    ),
    c.tail,
    { p: [0, 0.002, tail.middle], s: [tail.halfWidth, 1, tail.halfLength] },
  );
  // Fine lines criss-crossing its flat top, slanting both ways, inside its round edge.
  const scales: THREE.BufferGeometry[] = [];
  const across = tail.halfWidth * 0.85;
  const along = tail.halfLength * 0.85;
  for (const slant of [-1, 1]) {
    for (let k = -3; k <= 3; k++) {
      // The line x = offset - slant * t, z = middle + t, where it crosses the flat top.
      const offset = k * 0.1;
      const a = 1 / across ** 2 + 1 / along ** 2;
      const b = (-2 * slant * offset) / across ** 2;
      const cc = offset ** 2 / across ** 2 - 1;
      const room = b * b - 4 * a * cc;
      if (room <= 0) continue;
      const [from, to] = [(-b - Math.sqrt(room)) / (2 * a), (-b + Math.sqrt(room)) / (2 * a)];
      if ((to - from) * Math.SQRT2 < 0.05) continue;
      const end = (t: number): Vec3 => [offset - slant * t, tail.top, tail.middle + t];
      scales.push(part(rod(end(from), end(to), 0.006, 4), c.tailScale));
    }
  }
  const ear = (side: number): THREE.BufferGeometry[] => {
    const outside: Egg = { centre: [side * 0.37, 1.47, 0.05], radii: [0.075, 0.075, 0.045] };
    const inside: Egg = { centre: [side * 0.37, 1.465, 0.082], radii: [0.048, 0.048, 0.02] };
    return [part(egg(outside, 2), c.shade), lookingOut(outside, inside, c.earInside, { rings: 2 })];
  };
  // The crown of her hard hat, and the ridge that runs along the top of it from the front to the back.
  const crown: Egg = { centre: [0, 1.56, 0.04], radii: [0.37, 0.25, 0.37] };
  const ridge = skin(
    Array.from({ length: 13 }, (_, k) => {
      const turn = (Math.PI * k) / 12;
      return [-1, -0.6, 0.6, 1].map((across): Vec3 => {
        const { p, n } = towards(crown, new THREE.Vector3(across * 0.13, Math.sin(turn), Math.cos(turn)));
        const { x, y, z } = p.addScaledVector(n, Math.abs(across) < 1 ? 0.018 : -0.004);
        return [x, y, z];
      });
    }),
    true,
  );

  const body = merge([
    paintGradient(egg(trunk, 3), c.shade, c.fur),
    // A paler tummy, and dark webbed feet.
    tummy(trunk, 0.62, 0.27, 0.35, c.face),
    part(ball(0.17, 2), c.paw, { p: [-0.22, 0.08, 0.16], s: [1, 0.5, 1.4] }),
    part(ball(0.17, 2), c.paw, { p: [0.22, 0.08, 0.16], s: [1, 0.5, 1.4] }),
    // Where her tail joins her, furred, and then the bare paddle.
    part(
      tube(
        [
          { p: [0, 0.32, -0.16], r: 0.11 },
          { p: [0, 0.13, -0.3], r: 0.08 },
          { p: [0, 0.055, -0.34], r: 0.045 },
        ],
        10,
        3,
      ),
      c.shade,
    ),
    paddle,
    ...scales,
    // A round head with a pale muzzle, a dark nose and two big front teeth under it.
    paintGradient(egg(head, 3), c.shade, c.fur),
    lookingOut(head, muzzle, c.face, { sides: 20 }),
    part(ball(0.06, 1), c.nose, { p: [0, 1.34, skinZ(muzzle, 0, 1.34) - 0.006], s: [1.3, 0.85, 0.8] }),
    smileOn(muzzle, 1.215, 0.035, c.mouth, 0.01),
    part(softBox(0.048, 0.085, 0.03, 0.012, 1), c.teeth, { p: [-0.026, 1.135, 0.446] }),
    part(softBox(0.048, 0.085, 0.03, 0.012, 1), c.teeth, { p: [0.026, 1.135, 0.446] }),
    cheek(-1),
    cheek(1),
    ...ear(-1),
    ...ear(1),
    // A yellow hard hat: a round crown with a ridge along its top, and a brim all the way round.
    part(dome(1, 16, 6), c.hat, { p: crown.centre, s: crown.radii }),
    part(ridge, c.hatShade),
    // The brim is turned half a step round its middle, so no seam of it runs down the middle of her face.
    paintGradient(at(at(cylinder(1, 1, 0.025, 24), { r: [0, Math.PI / 24, 0] }), { p: [0, 1.565, 0.08], s: [0.43, 1, 0.47] }), c.hatShade, c.hat),
  ]);

  const arm = merge([
    part(capsule(0.1, 0.3, 8, 3), c.fur, { p: [0, -0.25, 0] }),
    pawOn({ p: [0, -0.4, 0], r: 0.1 }, blob(0.11, { p: [0, -0.48, 0.02] }), c.paw),
  ]);

  return {
    body,
    eyes: eyePair(eyeX, skinZ(head, eyeX, eyeY) - 0.012, 0.055),
    arm,
    base: null,
    lift: 0,
    rig: { eyes: [0, eyeY, 0], armLeft: [-shoulder[0], shoulder[1], shoulder[2]], armRight: shoulder },
    height: topOf(body),
    armRest: 0.2,
    radius: 0.68,
  };
}

// ---------------------------------------------------------------------------
// Digby the Badger: grey, with a white face, a dark stripe through each eye
// and over his head, a dark front, and orange ear defenders
// ---------------------------------------------------------------------------

function buildBadger(): FriendModel {
  const c = FRIENDS.badger;
  const trunk: Egg = { centre: [0, 0.6, -0.02], radii: [0.44, 0.55, 0.4] };
  const head: Egg = { centre: [0, 1.3, 0.06], radii: [0.36, 0.3, 0.36] };
  const muzzle: Egg = { centre: [0, 1.2, 0.34], radii: [0.16, 0.13, 0.18] };
  const eyeY = 1.36;
  const eyeX = 0.13;
  const shoulder: Vec3 = [0.4, 0.95, 0.02];
  // How far the stripes stand off his white face: less than the muzzle, whose edge crosses them.
  const lift = 0.003;
  /** A point on his head at the side-to-side `x`, turned `turn` up and over from straight ahead, lifted off it by `off`. */
  const overHead = (x: number, turn: number, off: number): Vec3 => {
    const k = Math.sqrt(Math.max(0, 1 - (x / head.radii[0]) ** 2));
    const p = new THREE.Vector3(x, head.centre[1] + head.radii[1] * k * Math.sin(turn), head.centre[2] + head.radii[2] * k * Math.cos(turn));
    p.addScaledVector(outOf(head, p), off);
    return [p.x, p.y, p.z];
  };
  /**
   * A dark stripe from beside his muzzle up through his eye, and on over the
   * top of his head to the back of it, widening as it goes. `side` is -1 for
   * his left.
   */
  const stripe = (side: number) => {
    const rows: Vec3[][] = [];
    for (let i = 0; i <= 16; i++) {
      const along = i / 16;
      const turn = -0.45 + along * 2.75;
      const middle = eyeX + 0.05 * THREE.MathUtils.smoothstep(along, 0.3, 1);
      const half = 0.055 + 0.02 * along;
      const row: Vec3[] = [];
      for (let j = 0; j <= 3; j++) row.push(overHead(side * (middle - half + (2 * half * j) / 3), turn, lift));
      rows.push(row);
    }
    return part(skin(rows, side > 0), c.stripe);
  };
  /** An orange ear defender over his ear, on a dark cushion. */
  const cup = (side: number): THREE.BufferGeometry[] => [
    part(cylinder(0.11, 0.11, 0.08, 16), c.muff, { p: [side * 0.39, 1.4, -0.02], r: [0, 0, Math.PI / 2] }),
    part(cylinder(0.1, 0.1, 0.035, 16), c.cushion, { p: [side * 0.345, 1.4, -0.02], r: [0, 0, Math.PI / 2] }),
  ];
  const cheek = (side: number) => lyingOn(head, side * 0.25, 1.22, 0.055, c.cheek, { rings: 2 });

  const body = merge([
    paintGradient(egg(trunk, 3), c.shade, c.coat),
    // A dark front, dark feet and a short grey tail.
    tummy(trunk, 0.6, 0.26, 0.35, c.belly),
    part(ball(0.16, 2), c.paw, { p: [-0.2, 0.08, 0.16], s: [1, 0.55, 1.35] }),
    part(ball(0.16, 2), c.paw, { p: [0.2, 0.08, 0.16], s: [1, 0.55, 1.35] }),
    part(ball(1, 1), c.shade, { p: [0, 0.36, -0.42], r: [0.5, 0, 0], s: [0.09, 0.09, 0.15] }),
    // A white head and muzzle, a black nose, and a dark stripe through each eye.
    part(egg(head, 3), c.blaze),
    lookingOut(head, muzzle, c.blaze, { sides: 20 }),
    part(ball(0.055, 1), c.nose, { p: [0, 1.25, skinZ(muzzle, 0, 1.25) - 0.006], s: [1.3, 0.9, 0.8] }),
    smileOn(muzzle, 1.145, 0.035, c.mouth, 0.01),
    stripe(-1),
    stripe(1),
    cheek(-1),
    cheek(1),
    // Orange ear defenders, joined by a band that arches over his head.
    ...cup(-1),
    ...cup(1),
    part(torus(0.39, 0.024, 20, 6, Math.PI), c.band, { p: [0, 1.4, -0.02], s: [1, 0.564, 1] }),
  ]);

  const arm = merge([
    part(capsule(0.095, 0.3, 8, 3), c.paw, { p: [0, -0.24, 0] }),
    pawOn({ p: [0, -0.39, 0], r: 0.095 }, blob(0.105, { p: [0, -0.46, 0.02] }), c.paw),
  ]);

  return {
    body,
    eyes: eyePair(eyeX, skinZ(head, eyeX, eyeY) - 0.006, 0.05),
    arm,
    base: null,
    lift: 0,
    rig: { eyes: [0, eyeY, 0], armLeft: [-shoulder[0], shoulder[1], shoulder[2]], armRight: shoulder },
    height: topOf(body),
    armRest: 0.2,
    radius: 0.62,
  };
}

// ---------------------------------------------------------------------------
// Nell the Pelican: white, with dark wing tips, a long orange beak folded down
// her chest over her pouch, and a crane driver's cap
// ---------------------------------------------------------------------------

function buildPelican(): FriendModel {
  const c = FRIENDS.pelican;
  const trunk: Egg = { centre: [0, 0.64, -0.06], radii: [0.4, 0.5, 0.42] };
  const head: Egg = { centre: [0, 1.55, 0.02], radii: [0.25, 0.24, 0.26] };
  const eyeY = 1.6;
  const eyeX = 0.11;
  const shoulder: Vec3 = [0.33, 1.0, -0.04];
  // Her beak rests folded down her chest, as a pelican's does, with the pouch under it.
  const bill: TubeJoint[] = [
    { p: [0, 1.5, 0.27], r: 0.055 },
    { p: [0, 1.36, 0.36], r: 0.052 },
    { p: [0, 1.15, 0.4], r: 0.048 },
    { p: [0, 0.97, 0.405], r: 0.042 },
    { p: [0, 0.87, 0.39], r: 0.032 },
  ];
  const pouch: TubeJoint[] = [
    { p: [0, 1.45, 0.22], r: 0.05 },
    { p: [0, 1.32, 0.29], r: 0.085 },
    { p: [0, 1.12, 0.33], r: 0.09 },
    { p: [0, 0.97, 0.345], r: 0.065 },
    { p: [0, 0.89, 0.35], r: 0.03 },
  ];
  // A crane driver's cap: a round crown, a band, a peak out over her eyes and a button on top.
  const peak: Vec3[][] = [[], []];
  for (let k = 0; k <= 12; k++) {
    const a = -Math.PI / 2 + (Math.PI * k) / 12;
    peak[0].push([Math.sin(a) * 0.22, 1.685, Math.cos(a) * 0.24]);
    peak[1].push([Math.sin(a) * 0.24, 1.668, Math.cos(a) * 0.42]);
  }
  const foot = (side: number): THREE.BufferGeometry[] => [
    part(cylinder(0.04, 0.045, 0.18, 8), c.feet, { p: [side * 0.15, 0.12, 0] }),
    part(ball(1, 1), c.feet, { p: [side * 0.16, 0.025, 0.1], s: [0.12, 0.025, 0.16] }),
  ];
  const cheek = (side: number) => lyingOn(head, side * 0.17, 1.53, 0.045, c.cheek, { rings: 2 });

  const body = merge([
    paintGradient(egg(trunk, 3), c.shade, c.body),
    ...foot(-1),
    ...foot(1),
    // A short tail of white feathers.
    part(cone(0.14, 0.18, 8), c.body, { p: [0, 0.42, -0.5], r: [-2.0, 0, 0], s: [1, 1, 0.4] }),
    // A short thick neck up to a round head.
    neckFrom(
      trunk,
      [
        { p: [0, 0.95, -0.04], r: 0.2 },
        { p: [0, 1.25, -0.02], r: 0.15 },
        { p: [0, 1.48, 0], r: 0.14 },
      ],
      c.shade,
      c.body,
    ),
    paintGradient(egg(head, 3), c.shade, c.body),
    cheek(-1),
    cheek(1),
    at(part(tube(pouch, 10, 4), c.pouch), { s: [1.3, 1, 1] }),
    at(tippedTube(bill, 0.875, c.beak, c.beakTip, 10, 4), { s: [1.3, 1, 1] }),
    part(dome(1, 14, 5), c.cap, { p: [0, 1.67, 0], s: [0.255, 0.17, 0.27] }),
    part(cylinder(0.262, 0.262, 0.03, 20), c.capDark, { p: [0, 1.68, 0], s: [1, 1, 1.06] }),
    paint(sheet(peak, "each"), c.capDark),
    part(ball(0.035, 1), c.button, { p: [0, 1.84, 0] }),
  ]);

  // A long white wing folded at her side, with dark feathers spread at its tip.
  const finger = (i: number) =>
    part(ball(0.09, 1), c.wingTip, { p: [-0.02, -0.6 - 0.025 * Math.abs(i), 0.07 * i], r: [i * 0.25, 0, 0], s: [0.3, 1.5, 0.6] });
  const arm = merge([part(ball(0.18, 2), c.wing, { p: [-0.02, -0.29, -0.02], s: [0.4, 1.75, 1.1] }), finger(-1), finger(0), finger(1)]);

  return {
    body,
    eyes: eyePair(eyeX, skinZ(head, eyeX, eyeY) - 0.012, 0.05),
    arm,
    base: null,
    lift: 0,
    rig: { eyes: [0, eyeY, 0], armLeft: [-shoulder[0], shoulder[1], shoulder[2]], armRight: shoulder },
    height: topOf(body),
    armRest: 0.12,
    radius: 0.6,
  };
}

// ---------------------------------------------------------------------------
// Hazel the Woodpecker: a dark back and wings with white spots, a white face
// and chest, a red crest, a long pointed beak, a stiff tail to lean on, and a
// pencil tucked behind her crest
// ---------------------------------------------------------------------------

function buildWoodpecker(): FriendModel {
  const c = FRIENDS.woodpecker;
  const trunk: Egg = { centre: [0, 0.66, -0.04], radii: [0.36, 0.54, 0.36] };
  const head: Egg = { centre: [0, 1.36, 0.03], radii: [0.3, 0.29, 0.3] };
  const eyeY = 1.42;
  const eyeX = 0.12;
  const shoulder: Vec3 = [0.32, 1.0, -0.04];
  /** One feather of her crest, leaning back. */
  const tuft = (x: number, height: number, lean: number) =>
    part(cone(0.055, height, 8), c.crest, { p: [x, 1.64 + height * 0.4, 0.03], r: [-lean, 0, -x * 1.5] });
  /** A piece of the pencil, turned to lie along x with its top towards +x, moved along to `x`. */
  const along = (geometry: THREE.BufferGeometry, x: number) => at(geometry, { p: [x, 0, 0], r: [0, 0, -Math.PI / 2] });
  const pencil = at(
    merge([
      part(along(cylinder(0.028, 0.028, 0.42, 6), 0), c.pencil),
      part(along(cylinder(0.012, 0.028, 0.07, 6), 0.245), c.wood),
      part(along(cone(0.012, 0.03, 6), 0.295), c.lead),
      part(along(cylinder(0.03, 0.03, 0.03, 8), -0.225), c.ferrule),
      part(along(cylinder(0.027, 0.027, 0.04, 8), -0.26), c.rubber),
    ]),
    { p: [0, 1.675, -0.12], r: [0, 0, 0.12] },
  );
  const cheek = (side: number) => lyingOn(head, side * 0.2, 1.3, 0.045, c.cheek, { rings: 2 });

  const body = merge([
    paintGradient(egg(trunk, 3), c.shade, c.back),
    tummy(trunk, 0.66, 0.24, 0.41, c.chest),
    // Thin legs, down to her long feet.
    part(cylinder(0.022, 0.026, 0.15, 8), c.feet, { p: [-0.13, 0.135, 0.02] }),
    part(cylinder(0.022, 0.026, 0.15, 8), c.feet, { p: [0.13, 0.135, 0.02] }),
    part(ball(0.1, 1), c.feet, { p: [-0.13, 0.04, 0.1], s: [1, 0.4, 1.4] }),
    part(ball(0.1, 1), c.feet, { p: [0.13, 0.04, 0.1], s: [1, 0.4, 1.4] }),
    // Three stiff tail feathers, fanned a little, reaching down to the ground behind her.
    ...[-1, 0, 1].map((i) => part(ball(1, 1), c.tail, { p: [i * 0.065, 0.2, -0.43], r: [0.6, 0, i * 0.12], s: [0.05, 0.22, 0.025] })),
    // A white head, red on top, with a long pointed beak.
    part(egg(head, 3), c.chest),
    lookingOut(head, { centre: [0, 1.5, 0.03], radii: [0.25, 0.17, 0.27] }, c.crest, { sides: 20 }),
    tuft(0, 0.22, 0.3),
    tuft(-0.06, 0.16, 0.45),
    tuft(0.06, 0.16, 0.45),
    part(cone(0.06, 0.34, 10), c.beak, { p: [0, 1.31, 0.46], r: [Math.PI / 2, 0, 0], s: [1, 1, 0.8] }),
    cheek(-1),
    cheek(1),
    pencil,
  ]);

  // A dark wing with white spots down its side.
  const wing = blob(0.16, { p: [-0.02, -0.27, -0.02], s: [0.4, 1.8, 1.1] });
  const arm = merge([
    part(egg(wing, 2), c.back),
    ...[0, 1, 2].map((i) => {
      const up = (0.1 - 0.1 * i) / wing.radii[1];
      return patch(wing, [-Math.PI / 2 + (0.03 * (i - 1)) / wing.radii[2], up], 0.028, 0.028, c.spot);
    }),
  ]);

  return {
    body,
    eyes: eyePair(eyeX, skinZ(head, eyeX, eyeY) - 0.012, 0.05),
    arm,
    base: null,
    lift: 0,
    rig: { eyes: [0, eyeY, 0], armLeft: [-shoulder[0], shoulder[1], shoulder[2]], armRight: shoulder },
    height: topOf(body),
    armRest: 0.12,
    radius: 0.6,
  };
}

// ---------------------------------------------------------------------------
// Mabel the Pig: pink and round, with a flat round snout, ears that flop
// forward, a curly tail, and a high-vis vest with two silver bands
// ---------------------------------------------------------------------------

function buildPig(): FriendModel {
  const c = FRIENDS.pig;
  const trunk: Egg = { centre: [0, 0.66, 0], radii: [0.48, 0.6, 0.44] };
  const head: Egg = { centre: [0, 1.4, 0.04], radii: [0.38, 0.33, 0.35] };
  const eyeY = 1.5;
  const eyeX = 0.15;
  const shoulder: Vec3 = [0.44, 1.0, 0.02];
  /** How far out her side is at the height y, and `out` more. */
  const around = (y: number, out: number) => trunk.radii[0] * Math.sqrt(Math.max(0, 1 - ((y - trunk.centre[1]) / trunk.radii[1]) ** 2)) + out;
  /** Something worn round her body from `from` up to `to`, `out` off it, its edges tucked in against her. */
  const wrapped = (from: number, to: number, out: number, color: string) => {
    const outline: [number, number][] = [[around(from, -0.01), from]];
    for (let i = 0; i <= 8; i++) {
      const y = from + ((to - from) * i) / 8;
      outline.push([around(y, out), y]);
    }
    outline.push([around(to, -0.01), to]);
    return part(turned(outline, 22), color, { s: [1, 1, trunk.radii[2] / trunk.radii[0]] });
  };
  const ear = (side: number): THREE.BufferGeometry[] => [
    part(cone(0.13, 0.26, 8), c.skin, { p: [side * 0.25, 1.7, 0.06], r: [0.55, 0, -side * 0.45], s: [1, 1, 0.4] }),
    part(cone(0.09, 0.19, 8), c.earInside, { p: [side * 0.25, 1.69, 0.085], r: [0.55, 0, -side * 0.45], s: [1, 1, 0.35] }),
  ];
  const leg = (side: number): THREE.BufferGeometry[] => [
    neckFrom(
      trunk,
      [
        { p: [side * 0.2, 0.3, 0.08], r: 0.08 },
        { p: [side * 0.2, 0.04, 0.08], r: 0.085 },
      ],
      c.shade,
      c.skin,
      12,
      4,
      c.skin,
    ),
    part(cylinder(0.09, 0.095, 0.05, 10), c.trotter, { p: [side * 0.2, 0.025, 0.08] }),
  ];
  const cheek = (side: number) => lyingOn(head, side * 0.26, 1.36, 0.06, c.cheek, { rings: 2 });

  const body = merge([
    paintGradient(egg(trunk, 3), c.shade, c.skin),
    ...leg(-1),
    ...leg(1),
    // A curly tail, twisting round on itself behind her.
    part(
      tube(
        [
          { p: [0, 0.6, -0.4], r: 0.03 },
          { p: [0, 0.66, -0.5], r: 0.028 },
          { p: [0.06, 0.72, -0.53], r: 0.026 },
          { p: [0.09, 0.66, -0.55], r: 0.025 },
          { p: [0.05, 0.6, -0.56], r: 0.024 },
          { p: [0, 0.64, -0.57], r: 0.022 },
          { p: [0.03, 0.7, -0.58], r: 0.02 },
        ],
        6,
        3,
      ),
      c.tail,
    ),
    // A high-vis vest with two silver bands round it.
    wrapped(0.42, 1.06, 0.018, c.vest),
    wrapped(0.58, 0.66, 0.03, c.band),
    wrapped(0.8, 0.88, 0.03, c.band),
    // A round head with a flat round snout, two nostrils and a smile under it.
    paintGradient(egg(head, 3), c.shade, c.skin),
    part(cylinder(0.13, 0.13, 0.2, 18), c.snout, { p: [0, 1.32, 0.384], r: [Math.PI / 2, 0, 0] }),
    part(ball(0.03, 1), c.nostril, { p: [-0.045, 1.32, 0.484], s: [0.65, 1.1, 0.35] }),
    part(ball(0.03, 1), c.nostril, { p: [0.045, 1.32, 0.484], s: [0.65, 1.1, 0.35] }),
    smileOn(head, 1.185, 0.05, c.mouth, 0.01, 0.002),
    cheek(-1),
    cheek(1),
    ...ear(-1),
    ...ear(1),
  ]);

  const arm = merge([
    part(capsule(0.1, 0.28, 8, 3), c.skin, { p: [0, -0.24, 0] }),
    part(cylinder(0.1, 0.09, 0.07, 10), c.trotter, { p: [0, -0.47, 0] }),
  ]);

  return {
    body,
    eyes: eyePair(eyeX, skinZ(head, eyeX, eyeY) - 0.012, 0.055),
    arm,
    base: null,
    lift: 0,
    rig: { eyes: [0, eyeY, 0], armLeft: [-shoulder[0], shoulder[1], shoulder[2]], armRight: shoulder },
    height: topOf(body),
    armRest: 0.2,
    radius: 0.66,
  };
}

// ---------------------------------------------------------------------------
// Sprout the Hamster: golden, with pale puffed-out cheeks, little round ears,
// a pale tummy, and a tool belt with a hammer hanging from it
// ---------------------------------------------------------------------------

function buildHamster(): FriendModel {
  const c = FRIENDS.hamster;
  const trunk: Egg = { centre: [0, 0.6, 0], radii: [0.46, 0.56, 0.42] };
  const head: Egg = { centre: [0, 1.3, 0.04], radii: [0.4, 0.34, 0.36] };
  const muzzle: Egg = { centre: [0, 1.2, 0.28], radii: [0.2, 0.13, 0.14] };
  const eyeY = 1.36;
  const eyeX = 0.15;
  const shoulder: Vec3 = [0.42, 0.95, 0.02];
  /** How far out her side is at the height y, and `out` more. */
  const around = (y: number, out: number) => trunk.radii[0] * Math.sqrt(Math.max(0, 1 - ((y - trunk.centre[1]) / trunk.radii[1]) ** 2)) + out;
  const belt: [number, number][] = [[around(0.42, -0.01), 0.42]];
  for (let i = 0; i <= 4; i++) belt.push([around(0.42 + 0.03 * i, 0.04), 0.42 + 0.03 * i]);
  belt.push([around(0.54, -0.01), 0.54]);
  const ear = (side: number): THREE.BufferGeometry[] => {
    const outside: Egg = { centre: [side * 0.27, 1.58, 0], radii: [0.09, 0.09, 0.04] };
    const inside: Egg = { centre: [side * 0.27, 1.575, 0.03], radii: [0.06, 0.06, 0.018] };
    return [part(egg(outside, 2), c.fur), lookingOut(outside, inside, c.earInside, { rings: 2 })];
  };
  /** A pale cheek puffed out wide, with blush on the front of it. */
  const puffed = (side: number): THREE.BufferGeometry[] => {
    const cheek = blob(0.17, { p: [side * 0.27, 1.22, 0.16], s: [1, 0.9, 1] });
    return [
      lookingOut(head, cheek, c.face, { sides: 18 }),
      patch(cheek, placeAt(cheek, side * 0.3, 1.185), 0.05, 0.034, c.cheek, { proud: 0.012, sides: 12, rings: 2 }),
    ];
  };

  const body = merge([
    paintGradient(egg(trunk, 3), c.shade, c.fur),
    tummy(trunk, 0.62, 0.28, 0.36, c.face),
    part(ball(0.13, 2), c.paw, { p: [-0.2, 0.07, 0.16], s: [1, 0.55, 1.35] }),
    part(ball(0.13, 2), c.paw, { p: [0.2, 0.07, 0.16], s: [1, 0.55, 1.35] }),
    // A tool belt with a brass buckle, a pouch on her left and a hammer hanging head up on her right.
    part(turned(belt, 22), c.belt, { s: [1, 1, trunk.radii[2] / trunk.radii[0]] }),
    part(softBox(0.1, 0.09, 0.03, 0.012, 1), c.buckle, { p: [0, 0.48, 0.455] }),
    part(softBox(0.12, 0.13, 0.07, 0.025, 1), c.pouch, { p: [-0.3, 0.43, 0.33], r: [0, -0.6, 0] }),
    part(torus(0.035, 0.012, 10, 4), c.pouch, { p: [0.31, 0.47, 0.37], r: [Math.PI / 2, 0, 0] }),
    part(rod([0.31, 0.52, 0.38], [0.32, 0.22, 0.4], 0.018, 6), c.handle),
    part(box(0.16, 0.055, 0.055), c.hammer, { p: [0.31, 0.535, 0.38] }),
    // A round head with a pale muzzle, a pink nose, and pale cheeks puffed out wide.
    paintGradient(egg(head, 3), c.shade, c.fur),
    lookingOut(head, muzzle, c.face, { sides: 20 }),
    ...puffed(-1),
    ...puffed(1),
    part(ball(0.035, 1), c.nose, { p: [0, 1.27, skinZ(muzzle, 0, 1.27) - 0.003], s: [1.3, 0.9, 1] }),
    smileOn(muzzle, 1.18, 0.03, c.mouth, 0.009),
    ...ear(-1),
    ...ear(1),
  ]);

  const arm = merge([
    part(capsule(0.09, 0.26, 8, 3), c.fur, { p: [0, -0.22, 0] }),
    pawOn({ p: [0, -0.35, 0], r: 0.09 }, blob(0.095, { p: [0, -0.42, 0.02] }), c.paw),
  ]);

  return {
    body,
    eyes: eyePair(eyeX, skinZ(head, eyeX, eyeY) - 0.012, 0.055),
    arm,
    base: null,
    lift: 0,
    rig: { eyes: [0, eyeY, 0], armLeft: [-shoulder[0], shoulder[1], shoulder[2]], armRight: shoulder },
    height: topOf(body),
    armRest: 0.2,
    radius: 0.62,
  };
}

// ---------------------------------------------------------------------------
// Wilf the Mole: soft grey-violet, with a long snout and a pink nose, big pink
// digging paws with claws, round glasses and a head torch
// ---------------------------------------------------------------------------

function buildMole(): FriendModel {
  const c = FRIENDS.mole;
  const trunk: Egg = { centre: [0, 0.6, 0], radii: [0.44, 0.58, 0.4] };
  const head: Egg = { centre: [0, 1.22, 0.08], radii: [0.34, 0.3, 0.36] };
  const eyeY = 1.27;
  const eyeX = 0.12;
  const shoulder: Vec3 = [0.4, 0.95, 0.04];
  // Round glasses, standing a little out in front of his eyes.
  const rim = { radius: 0.085, z: 0.445 };
  const lens = (side: number) => part(torus(rim.radius, 0.012, 16, 6), c.rims, { p: [side * eyeX, eyeY, rim.z] });
  /** An arm of his glasses, bent round the side of his head, its end tucked into the fur. */
  const temple = (side: number) => {
    const bends: Vec3[] = [
      [side * (eyeX + rim.radius), eyeY + 0.01, rim.z - 0.01],
      [side * 0.292, eyeY + 0.02, 0.27],
      [side * 0.327, eyeY + 0.03, 0.1],
    ];
    return part(tube(bends.map((p) => ({ p, r: 0.01 })), 5, 1), c.rims);
  };
  const cheek = (side: number) => lyingOn(head, side * 0.22, 1.17, 0.05, c.cheek, { rings: 2 });

  const body = merge([
    paintGradient(egg(trunk, 3), c.shade, c.fur),
    part(ball(0.14, 2), c.paw, { p: [-0.2, 0.06, 0.14], s: [1, 0.5, 1.4] }),
    part(ball(0.14, 2), c.paw, { p: [0.2, 0.06, 0.14], s: [1, 0.5, 1.4] }),
    part(
      tube(
        [
          { p: [0, 0.3, -0.33], r: 0.035 },
          { p: [0, 0.24, -0.45], r: 0.025 },
          { p: [0, 0.2, -0.52], r: 0.015 },
        ],
        6,
        3,
      ),
      c.tail,
    ),
    // A head that runs forward into a long snout, with a pink nose at its end.
    paintGradient(egg(head, 3), c.shade, c.fur),
    neckFrom(
      head,
      [
        { p: [0, 1.16, 0.36], r: 0.1 },
        { p: [0, 1.15, 0.5], r: 0.075 },
        { p: [0, 1.14, 0.6], r: 0.055 },
        { p: [0, 1.14, 0.66], r: 0.042 },
      ],
      c.shade,
      c.fur,
    ),
    part(ball(0.06, 2), c.nose, { p: [0, 1.14, 0.68], s: [1.2, 1, 0.8] }),
    smileOn(head, 1.04, 0.035, c.mouth, 0.009, 0.002),
    cheek(-1),
    cheek(1),
    lens(-1),
    lens(1),
    part(rod([-(eyeX - rim.radius), eyeY + 0.01, rim.z], [eyeX - rim.radius, eyeY + 0.01, rim.z], 0.01, 6), c.rims),
    temple(-1),
    temple(1),
    // A head torch on his forehead, on a strap round his head.
    headBand(head, 1.38, 1.44, c.strap),
    part(cylinder(0.06, 0.07, 0.07, 12), c.torch, { p: [0, 1.42, 0.38], r: [Math.PI / 2 - 0.3, 0, 0] }),
    part(cylinder(0.05, 0.05, 0.012, 12), c.lens, { p: [0, 1.4307, 0.4134], r: [Math.PI / 2 - 0.3, Math.PI / 12, 0] }),
  ]);

  // A big pink spade of a paw, turned out to the side for digging, with pale claws at its end.
  const arm = merge([
    part(capsule(0.085, 0.22, 8, 3), c.fur, { p: [0, -0.2, 0] }),
    lookingOut(beads([{ p: [0, -0.31, 0], r: 0.08 }, { p: [0, -0.2, 0], r: 0.08 }], 3), { centre: [0, -0.42, 0.02], radii: [0.06, 0.12, 0.13] }, c.paw, { sides: 20 }),
    ...[-1.5, -0.5, 0.5, 1.5].map((i) => part(cone(0.018, 0.07, 5), c.claw, { p: [0, -0.55, 0.02 + 0.046 * i], r: [Math.PI, 0, 0] })),
  ]);

  return {
    body,
    eyes: eyePair(eyeX, skinZ(head, eyeX, eyeY) - 0.008, 0.045),
    arm,
    base: null,
    lift: 0,
    rig: { eyes: [0, eyeY, 0], armLeft: [-shoulder[0], shoulder[1], shoulder[2]], armRight: shoulder },
    height: topOf(body),
    armRest: 0.2,
    radius: 0.62,
  };
}

const builders: Record<Species, () => FriendModel> = {
  owl: buildOwl,
  duck: buildDuck,
  bear: buildBear,
  penguin: buildPenguin,
  fox: buildFox,
  walrus: buildWalrus,
  turtle: buildTurtle,
  crab: buildCrab,
  monkey: buildMonkey,
  hedgehog: buildHedgehog,
  squirrel: buildSquirrel,
  raccoon: buildRaccoon,
  triceratops: buildTriceratops,
  stegosaurus: buildStegosaurus,
  trex: buildTrex,
  brontosaurus: buildBrontosaurus,
  ankylosaurus: buildAnkylosaurus,
  elephant: buildElephant,
  giraffe: buildGiraffe,
  hippo: buildHippo,
  zebra: buildZebra,
  meerkat: buildMeerkat,
  capybara: buildCapybara,
  chameleon: buildChameleon,
  toucan: buildToucan,
  frog: buildFrog,
  sloth: buildSloth,
  mouse: buildMouse,
  cat: buildCat,
  dog: buildDog,
  cow: buildCow,
  sheep: buildSheep,
  seahorse: buildSeahorse,
  otter: buildOtter,
  octopus: buildOctopus,
  dolphin: buildDolphin,
  pufferfish: buildPufferfish,
  redpanda: buildRedPanda,
  snowleopard: buildSnowLeopard,
  eagle: buildEagle,
  goat: buildGoat,
  llama: buildLlama,
  fennec: buildFennec,
  cheetah: buildCheetah,
  ostrich: buildOstrich,
  kangaroo: buildKangaroo,
  camel: buildCamel,
  donkey: buildDonkey,
  armadillo: buildArmadillo,
  beaver: buildBeaver,
  badger: buildBadger,
  pelican: buildPelican,
  woodpecker: buildWoodpecker,
  pig: buildPig,
  hamster: buildHamster,
  mole: buildMole,
  // The friends of the railway are in a file of their own, and are asked for only once both files are loaded.
  deer: () => buildDeer(),
  moose: () => buildMoose(),
  magpie: () => buildMagpie(),
  horse: () => buildHorse(),
  rooster: () => buildRooster(),
  porcupine: () => buildPorcupine(),
  ferret: () => buildFerret(),
  puffin: buildPuffin,
  albatross: buildAlbatross,
  heron: buildHeron,
  lobster: buildLobster,
  manatee: buildManatee,
  seal: buildSeal,
  flamingo: buildFlamingo,
  ...GARDEN_FRIENDS,
  ...cityFriends(),
  ...CASTLE_FRIENDS_BY_ANIMAL,
  ...FUNFAIR_FRIENDS,
  ...AIRFIELD_FRIENDS_BY_ANIMAL,
};
const models = new Map<Species, FriendModel>();

export function getFriendModel(species: Species): FriendModel {
  let model = models.get(species);
  if (!model) {
    model = unmarked(builders[species]);
    models.set(species, model);
  }
  return model;
}

/** An arm of a friend (side -1 for the left, 1 for the right) as it hangs from its shoulder at the origin, turned out from the body as it is at rest; the right one is the left's mirror image. */
export function restingArm(model: FriendModel, side: number): THREE.BufferGeometry {
  return (side < 0 ? model.arm.clone() : mirrored(model.arm)).rotateZ(side * model.armRest);
}

/** A friend in one piece: the body, with both eyes in the face and both arms at rest. What somebody sits or stands on is not part of it. */
export function inOnePiece(model: FriendModel): THREE.BufferGeometry {
  const { eyes, armLeft, armRight } = model.rig;
  return merge([model.body, model.eyes.clone().translate(...eyes), restingArm(model, -1).translate(...armLeft), restingArm(model, 1).translate(...armRight)]);
}

// ---------------------------------------------------------------------------
// Little ones: the babies Milo helps to find
// ---------------------------------------------------------------------------

/** One fluffy duckling in a single piece. */
function buildDuckling(): THREE.BufferGeometry {
  const c = FRIENDS.duckling;
  return merge([
    paintGradient(at(ball(0.2, 2), { p: [0, 0.2, -0.02], s: [0.95, 0.9, 1.15] }), c.wing, c.body),
    part(cone(0.07, 0.15, 6), c.body, { p: [0, 0.3, -0.24], r: [-0.9, 0, 0] }),
    part(ball(0.16, 2), c.body, { p: [0, 0.45, 0.1] }),
    part(cone(0.03, 0.1, 5), c.wing, { p: [0, 0.62, 0.08], r: [-0.3, 0, 0] }),
    part(ball(0.06, 1), c.beak, { p: [0, 0.42, 0.26], s: [1.1, 0.5, 1.2] }),
    ...littleEyes(0.075, 0.49, 0.232, 0.028),
    part(ball(0.09, 1), c.wing, { p: [-0.19, 0.22, -0.02], s: [0.35, 0.8, 1.3] }),
    part(ball(0.09, 1), c.wing, { p: [0.19, 0.22, -0.02], s: [0.35, 0.8, 1.3] }),
    part(ball(0.05, 1), c.beak, { p: [-0.08, 0.02, 0.06], s: [1.2, 0.4, 1.5] }),
    part(ball(0.05, 1), c.beak, { p: [0.08, 0.02, 0.06], s: [1.2, 0.4, 1.5] }),
  ]);
}

/** A penguin chick: grey fluff, a dark cap, a white face and a scarf like mum's hat. */
function buildChick(): THREE.BufferGeometry {
  const c = FRIENDS.chick;
  const trunk = blob(0.21, { p: [0, 0.22, 0], s: [1, 1.08, 0.95] });
  const head = blob(0.17, { p: [0, 0.5, 0.03] });
  return merge([
    paintGradient(egg(trunk, 2), c.shade, c.body),
    patch(trunk, placeAt(trunk, 0, 0.18), 0.14, 0.14, c.face, { sides: 16, rings: 3, proud: 0.004 }),
    part(egg(head, 2), c.cap),
    lookingOut(head, blob(0.13, { p: [0, 0.48, 0.115], s: [1.05, 0.95, 0.75] }), c.face, { sides: 20 }),
    part(cone(0.035, 0.09, 6), c.beak, { p: [0, 0.46, 0.225], r: [Math.PI / 2, 0, 0] }),
    ...littleEyes(0.06, 0.51, 0.2, 0.024),
    part(torus(0.162, 0.042, 16, 6), FRIENDS.penguin.hat, { p: [0, 0.36, 0.008], r: [Math.PI / 2, 0, 0] }),
    part(ball(0.085, 1), c.shade, { p: [-0.2, 0.22, 0], s: [0.35, 1.1, 0.9] }),
    part(ball(0.085, 1), c.shade, { p: [0.2, 0.22, 0], s: [0.35, 1.1, 0.9] }),
    part(ball(0.05, 1), c.beak, { p: [-0.08, 0.02, 0.07], s: [1.2, 0.4, 1.5] }),
    part(ball(0.05, 1), c.beak, { p: [0.08, 0.02, 0.07], s: [1.2, 0.4, 1.5] }),
  ]);
}

/** A baby turtle: a sunny little shell on four flippers, with its head held high. */
function buildHatchling(): THREE.BufferGeometry {
  const c = FRIENDS.hatchling;
  const shell = blob(0.22, { p: [0, 0.2, -0.04], s: [1, 0.8, 1.12] });
  const head = blob(0.145, { p: [0, 0.34, 0.29] });
  const flipper = (x: number, z: number, turn: number, size: number) =>
    part(ball(size, 1), c.shade, { p: [x, 0.05, z], r: [0, turn, 0], s: [1.7, 0.35, 0.9] });
  const spot = (x: number, z: number) => backSpot(shell, x, z, 0.055, c.rim, 10);
  return merge([
    paintGradient(egg(shell, 2), c.shellShade, c.shell),
    part(torus(0.215, 0.04, 20, 6), c.rim, { p: [0, 0.13, -0.04], r: [Math.PI / 2, 0, 0], s: [1, 1, 1.12] }),
    spot(0, -0.04),
    spot(-0.1, 0.07),
    spot(0.1, 0.07),
    spot(-0.1, -0.16),
    spot(0.1, -0.16),
    // Head and a stubby neck.
    part(ball(0.1, 1), c.skin, { p: [0, 0.22, 0.2], s: [1, 1, 1.2] }),
    paintGradient(egg(head, 2), c.shade, c.skin),
    ...littleEyes(0.07, 0.38, 0.405, 0.03),
    lyingOn(head, -0.11, 0.32, 0.03, FRIENDS.turtle.cheek, { rings: 3 }),
    lyingOn(head, 0.11, 0.32, 0.03, FRIENDS.turtle.cheek, { rings: 3 }),
    flipper(-0.23, 0.12, 0.5, 0.085),
    flipper(0.23, 0.12, -0.5, 0.085),
    flipper(-0.2, -0.2, -0.6, 0.065),
    flipper(0.2, -0.2, 0.6, 0.065),
    part(cone(0.035, 0.1, 5), c.skin, { p: [0, 0.08, -0.31], r: [-Math.PI / 2 - 0.2, 0, 0] }),
  ]);
}

/** A hoglet: a ball of soft prickles with a bare little face and a pointed nose. */
function buildHoglet(): THREE.BufferGeometry {
  const c = FRIENDS.hoglet;
  const coat: Egg = { centre: [0, 0.2, -0.05], radii: [0.21, 0.2, 0.25] };
  const face: Egg = { centre: [0, 0.16, 0.14], radii: [0.15, 0.13, 0.16] };
  const foot = (x: number, z: number) => part(ball(0.045, 1), c.paw, { p: [x, 0.02, z], s: [1, 0.45, 1.3] });
  return merge([
    part(egg(coat, 2), c.coat),
    ...prickles(
      coat,
      { count: 70, radius: 0.042, length: 0.12, sides: 4, sweep: [0, 0.3, -0.35], foot: c.spike, tip: c.spikeTip },
      (spot) => spot.y < 0.08 || reachIn(face, spot) < 1.18,
    ),
    lookingOut(coat, face, c.face, { sides: 20 }),
    at(part(cone(0.06, 0.13, 12), c.face), { p: [0, 0.165, 0.33], r: [Math.PI / 2 - 0.2, 0, 0] }),
    part(ball(0.028, 1), c.nose, { p: [0, 0.182, 0.392] }),
    ...littleEyes(0.065, 0.215, 0.262, 0.027),
    lyingOn(face, -0.1, 0.15, 0.03, c.cheek, { proud: 0.01, rings: 3 }),
    lyingOn(face, 0.1, 0.15, 0.03, c.cheek, { proud: 0.01, rings: 3 }),
    part(ball(0.04, 1), c.paw, { p: [-0.1, 0.285, 0.15], s: [1, 1, 0.5] }),
    part(ball(0.04, 1), c.paw, { p: [0.1, 0.285, 0.15], s: [1, 1, 0.5] }),
    foot(-0.1, 0.12),
    foot(0.1, 0.12),
    foot(-0.11, -0.15),
    foot(0.11, -0.15),
  ]);
}

/** A baby triceratops: a round little body on four stubby legs, with a frill and three tiny horns of its own. */
function buildTrike(): THREE.BufferGeometry {
  const c = FRIENDS.trike;
  const trunk: Egg = { centre: [0, 0.24, -0.1], radii: [0.2, 0.185, 0.27] };
  const head: Egg = { centre: [0, 0.33, 0.19], radii: [0.19, 0.17, 0.19] };
  const frill: Egg = { centre: [0, 0, 0], radii: [0.27, 0.25, 0.06] };
  const frillPlace = (piece: THREE.BufferGeometry) => at(piece, { p: [0, 0.47, 0.06], r: [-0.3, 0, 0] });
  const leg = (x: number, z: number) => part(ball(0.075, 1), c.shade, { p: [x, 0.07, z], s: [1, 0.95, 1.1] });
  const horn = (x: number, y: number, length: number) =>
    part(cone(0.03, length, 6), c.horn, { p: [x, y + length * 0.3, skinZ(head, x, y) + length * 0.28], r: [0.85, 0, 0] });
  return merge([
    paintGradient(egg(trunk, 2), c.shade, c.skin),
    lookingOut(trunk, { centre: [0, 0.166, 0.011], radii: [0.153, 0.111, 0.159] }, c.belly),
    leg(-0.12, 0.04),
    leg(0.12, 0.04),
    leg(-0.12, -0.24),
    leg(0.12, -0.24),
    part(cone(0.07, 0.17, 6), c.skin, { p: [0, 0.2, -0.38], r: [-Math.PI / 2 - 0.35, 0, 0] }),
    // The frill, with a paler middle.
    part(frillPlace(egg(frill, 2)), c.skin),
    frillPlace(lookingOut(frill, { centre: [0, 0.002, 0.027], radii: [0.2, 0.19, 0.04] }, c.frill, { sides: 20 })),
    paintGradient(egg(head, 2), c.shade, c.skin),
    part(cone(0.085, 0.14, 8), c.beak, { p: [0, 0.27, 0.36], r: [Math.PI / 2 + 0.45, 0, 0], s: [1, 1, 0.8] }),
    horn(-0.085, 0.44, 0.1),
    horn(0.085, 0.44, 0.1),
    horn(0, 0.345, 0.06),
    ...littleEyes(0.085, 0.37, skinZ(head, 0.085, 0.37) - 0.004, 0.03),
    lyingOn(head, -0.14, 0.3, 0.032, c.cheek, { rings: 3 }),
    lyingOn(head, 0.14, 0.3, 0.032, c.cheek, { rings: 3 }),
  ]);
}

/** An elephant calf: a little blue-grey barrel on stubby legs, with flappy ears and a trunk of its own. */
function buildCalf(): THREE.BufferGeometry {
  const c = FRIENDS.calf;
  const head: Egg = { centre: [0, 0.42, 0.14], radii: [0.17, 0.16, 0.16] };
  const leg = (x: number, z: number) => softLeg(x, z, 0.24, 0.062, c.shade, { foot: 0.068 });
  const toe = (x: number, z: number) => part(ball(0.022, 0), c.toe, { p: [x, 0.02, z] });
  const flap: Egg = { centre: [0, 0, 0], radii: [0.12, 0.14, 0.03] };
  const ear = (side: number): THREE.BufferGeometry[] => {
    const place = (piece: THREE.BufferGeometry) => at(piece, { p: [side * 0.18, 0.45, 0.07], r: [0, side * 0.45, 0] });
    const inside = lookingOut(flap, { centre: [0, -0.005, 0.018], radii: [0.085, 0.1, 0.02] }, c.earInside, { rings: 2, proud: 0.003 });
    return [paintGradient(place(egg(flap, 1)), c.shade, c.skin), place(inside)];
  };
  return merge([
    paintGradient(at(ball(1, 2), { p: [0, 0.27, -0.06], s: [0.2, 0.17, 0.24] }), c.shade, c.skin),
    leg(-0.1, 0.06),
    leg(0.1, 0.06),
    leg(-0.1, -0.18),
    leg(0.1, -0.18),
    toe(-0.125, 0.118),
    toe(-0.075, 0.118),
    toe(0.075, 0.118),
    toe(0.125, 0.118),
    part(cone(0.022, 0.09, 5), c.shade, { p: [0, 0.29, -0.32], r: [-Math.PI / 2 - 0.6, 0, 0] }),
    paintGradient(egg(head, 2), c.shade, c.skin),
    ...ear(-1),
    ...ear(1),
    paintGradient(
      tube(
        [
          { p: [0, 0.385, 0.3], r: 0.055 },
          { p: [0, 0.3, 0.355], r: 0.046 },
          { p: [0, 0.22, 0.38], r: 0.04 },
          { p: [0, 0.18, 0.44], r: 0.035 },
        ],
        8,
        3,
      ),
      c.shade,
      c.skin,
    ),
    part(cone(0.03, 0.07, 5), c.shade, { p: [0, 0.6, 0.12], r: [0.25, 0, 0] }),
    ...littleEyes(0.068, 0.47, skinZ(head, 0.068, 0.47) - 0.004, 0.03),
    ...rosyCheeks(head, 0.12, 0.39, 0.032, c.cheek, -0.002),
  ]);
}

/** A capybara pup: a little caramel loaf on short legs, with a tiny orange like mum's. */
function buildPup(): THREE.BufferGeometry {
  const c = FRIENDS.pup;
  const head: Egg = { centre: [0, 0.39, 0.15], radii: [0.135, 0.125, 0.15] };
  const snout: Egg = { centre: [0, 0.34, 0.26], radii: [0.095, 0.08, 0.085] };
  const leg = (x: number, z: number) => softLeg(x, z, 0.22, 0.05, c.shade, { foot: 0.055 });
  return merge([
    paintGradient(at(ball(1, 2), { p: [0, 0.26, -0.06], s: [0.18, 0.16, 0.25] }), c.shade, c.fur),
    leg(-0.1, 0.06),
    leg(0.1, 0.06),
    leg(-0.1, -0.18),
    leg(0.1, -0.18),
    paintGradient(egg(head, 2), c.shade, c.fur),
    lookingOut(head, snout, c.muzzle, { proud: 0.003 }),
    part(ball(0.03, 1), c.nose, { p: [0, 0.385, skinZ(snout, 0, 0.385) - 0.009], r: [0.5, 0, 0], s: [1.6, 0.75, 0.8] }),
    part(ball(0.035, 1), c.ear, { p: [-0.1, 0.5, 0.08], s: [1, 1.05, 0.6] }),
    part(ball(0.035, 1), c.ear, { p: [0.1, 0.5, 0.08], s: [1, 1.05, 0.6] }),
    ...littleEyes(0.072, 0.44, skinZ(head, 0.072, 0.44) - 0.004, 0.026),
    ...rosyCheeks(head, 0.1, 0.37, 0.03, c.cheek, -0.002),
    part(ball(0.05, 1), c.orange, { p: [0, 0.555, 0.12], s: [1, 0.9, 1] }),
    part(ball(0.022, 0), c.leaf, { p: [0.025, 0.6, 0.12], s: [1.5, 0.4, 0.8] }),
  ]);
}

/** A baby mouse: a little lilac ball with big round ears and a thin tail. */
function buildMouseling(): THREE.BufferGeometry {
  const c = FRIENDS.mouseling;
  const head: Egg = { centre: [0, 0.36, 0.1], radii: [0.15, 0.14, 0.15] };
  const snout: Egg = { centre: [0, 0.32, 0.22], radii: [0.075, 0.06, 0.075] };
  const ear = (side: number): THREE.BufferGeometry[] => {
    const saucer = blob(0.1, { p: [side * 0.14, 0.52, 0.06], s: [1, 1, 0.25] });
    return [part(egg(saucer, 1), c.ear), patch(saucer, [0, 0], 0.077, 0.077, c.earInside, { sides: 16, rings: 2, proud: 0.004 })];
  };
  const foot = (x: number, z: number) => part(ball(0.05, 1), c.ear, { p: [x, 0.04, z], s: [1, 0.8, 1.35] });
  return merge([
    paintGradient(at(ball(1, 2), { p: [0, 0.2, -0.06], s: [0.16, 0.17, 0.2] }), c.shade, c.fur),
    foot(-0.075, 0.035),
    foot(0.075, 0.035),
    foot(-0.075, -0.14),
    foot(0.075, -0.14),
    // Its tail trails behind it and curls up at the tip.
    part(
      tube(
        [
          { p: [0, 0.14, -0.24], r: 0.02 },
          { p: [0, 0.06, -0.36], r: 0.017 },
          { p: [0, 0.1, -0.46], r: 0.013 },
          { p: [0, 0.2, -0.5], r: 0.01 },
        ],
        5,
        2,
      ),
      c.tail,
    ),
    paintGradient(egg(head, 2), c.shade, c.fur),
    lookingOut(head, snout, c.muzzle, { sides: 14, proud: 0.003 }),
    part(ball(0.022, 0), c.nose, { p: [0, 0.335, skinZ(snout, 0, 0.335) + 0.007] }),
    ...ear(-1),
    ...ear(1),
    ...littleEyes(0.07, 0.4, skinZ(head, 0.07, 0.4) - 0.004, 0.026),
    ...rosyCheeks(head, 0.105, 0.33, 0.028, c.cheek, -0.002),
  ]);
}

/** A baby seahorse: coral red, with a little snout, a yellow crest and a curled tail, just like dad. */
function buildSeafoal(): THREE.BufferGeometry {
  const c = FRIENDS.seafoal;
  const trunk: Egg = { centre: [0, 0.36, 0], radii: [0.13, 0.17, 0.13] };
  const head: Egg = { centre: [0, 0.54, 0.03], radii: [0.125, 0.115, 0.125] };
  const eyeY = 0.57;
  const eyeX = 0.065;
  // Its tail grows out of its body and curls forward under it, with a round end to it.
  const tail: TubeJoint[] = [
    { p: [0, 0.27, -0.03], r: 0.07 },
    { p: [0, 0.14, -0.07], r: 0.055 },
    { p: [0, 0.055, 0], r: 0.042 },
    { p: [0, 0.07, 0.09], r: 0.032 },
    { p: [0, 0.15, 0.1], r: 0.024 },
    { p: [0, 0.166, 0.1], r: 0.018 },
    { p: [0, 0.174, 0.1], r: 0 },
  ];
  return merge([
    neckFrom(trunk, tail, c.shade, c.body, 8, 16, c.tail),
    paintGradient(egg(trunk, 2), c.shade, c.body),
    patch(trunk, placeAt(trunk, 0, 0.35), 0.068, 0.1, c.belly, { sides: 16, rings: 2, proud: 0.005 }),
    part(ball(0.09, 1), c.fin, { p: [0, 0.38, -0.15], s: [0.1, 1, 0.75] }),
    paintGradient(egg(head, 2), c.shade, c.body),
    part(
      tube(
        [
          { p: [0, 0.52, 0.12], r: 0.05 },
          { p: [0, 0.505, 0.24], r: 0.038 },
        ],
        6,
        2,
      ),
      c.snout,
    ),
    part(cone(0.035, 0.09, 5), c.crest, { p: [0, 0.685, 0.02] }),
    part(cone(0.03, 0.07, 5), c.crest, { p: [0, 0.665, -0.045], r: [-0.6, 0, 0] }),
    ...littleEyes(eyeX, eyeY, skinZ(head, eyeX, eyeY) - 0.004, 0.026),
    lyingOn(head, -0.09, 0.52, 0.028, c.cheek, { rings: 2, thick: 0.15, proud: 0.003 }),
    lyingOn(head, 0.09, 0.52, 0.028, c.cheek, { rings: 2, thick: 0.15, proud: 0.003 }),
    part(ball(0.06, 1), c.fin, { p: [-0.125, 0.4, 0.01], s: [0.3, 0.9, 0.7] }),
    part(ball(0.06, 1), c.fin, { p: [0.125, 0.4, 0.01], s: [0.3, 0.9, 0.7] }),
  ]);
}

/** A red panda cub: Ruby in little, on four dark legs, with a white face and a ringed tail held up behind it. */
function buildCub(): THREE.BufferGeometry {
  const c = FRIENDS.cub;
  const head: Egg = { centre: [0, 0.42, 0.14], radii: [0.15, 0.13, 0.14] };
  const muzzle: Egg = { centre: [0, 0.37, 0.25], radii: [0.085, 0.06, 0.06] };
  const leg = (x: number, z: number) => softLeg(x, z, 0.22, 0.045, c.leg, { foot: 0.05 });
  const ear = (side: number): THREE.BufferGeometry[] => [
    part(cone(0.06, 0.11, 6), c.ear, { p: [side * 0.11, 0.56, 0.1], r: [0, 0, -side * 0.45], s: [1, 1, 0.5] }),
    part(cone(0.038, 0.075, 6), c.earInside, { p: [side * 0.108, 0.55, 0.118], r: [0, 0, -side * 0.45], s: [1, 1, 0.4] }),
  ];
  const brow = (side: number) => lyingOn(head, side * 0.065, 0.5, 0.034, c.face, { high: 0.58, rings: 2, thick: 0.2, proud: 0.003 });
  return merge([
    paintGradient(at(ball(1, 2), { p: [0, 0.27, -0.05], s: [0.17, 0.16, 0.24] }), c.shade, c.fur),
    leg(-0.1, 0.07),
    leg(0.1, 0.07),
    leg(-0.1, -0.17),
    leg(0.1, -0.17),
    // Its tail is held up behind it, ringed like its mum's.
    ringedTube(
      [
        { p: [0, 0.3, -0.25], r: 0.055 },
        { p: [0, 0.36, -0.37], r: 0.07 },
        { p: [0, 0.47, -0.43], r: 0.065 },
        { p: [0, 0.57, -0.42], r: 0.045 },
      ],
      7,
      c.fur,
      c.tailRing,
      8,
      7,
    ),
    paintGradient(egg(head, 2), c.shade, c.fur),
    lookingOut(head, muzzle, c.face, { rings: 3, proud: 0.003 }),
    part(ball(0.022, 1), c.nose, { p: [0, 0.39, skinZ(muzzle, 0, 0.39) + 0.006], s: [1.3, 0.9, 1] }),
    brow(-1),
    brow(1),
    ...ear(-1),
    ...ear(1),
    ...littleEyes(0.065, 0.45, skinZ(head, 0.065, 0.45) - 0.004, 0.026),
    lyingOn(head, -0.11, 0.38, 0.028, c.cheek, { rings: 2, thick: 0.15, proud: 0.003 }),
    lyingOn(head, 0.11, 0.38, 0.028, c.cheek, { rings: 2, thick: 0.15, proud: 0.003 }),
  ]);
}

/** A fennec kit: pale sand, with ears nearly as big as its head, a dark-tipped tail, and a racing cap and scarf to be found by. */
function buildKit(): THREE.BufferGeometry {
  const c = FRIENDS.kit;
  const head: Egg = { centre: [0, 0.38, 0.13], radii: [0.13, 0.115, 0.12] };
  const muzzle: Egg = { centre: [0, 0.34, 0.23], radii: [0.065, 0.05, 0.06] };
  const leg = (x: number, z: number) => softLeg(x, z, 0.22, 0.04, c.fur, { foot: 0.045 });
  const capped = (piece: THREE.BufferGeometry) => at(piece, { p: [0, 0.425, 0.12], r: [-0.12, 0, 0], s: [0.142, 0.115, 0.13] });
  const ear = (side: number): THREE.BufferGeometry[] => [
    part(cone(0.065, 0.2, 8), c.ear, { p: [side * 0.105, 0.53, 0.1], r: [0, 0, -side * 0.35], s: [1, 1, 0.45] }),
    part(cone(0.045, 0.15, 8), c.earInside, { p: [side * 0.104, 0.52, 0.116], r: [0, 0, -side * 0.35], s: [1, 1, 0.4] }),
  ];
  return merge([
    paintGradient(at(ball(1, 2), { p: [0, 0.25, -0.04], s: [0.15, 0.14, 0.22] }), c.shade, c.fur),
    leg(-0.09, 0.08),
    leg(0.09, 0.08),
    leg(-0.09, -0.15),
    leg(0.09, -0.15),
    // Its tail hangs out behind it, dark at the tip like its mum's.
    tippedTube(
      [
        { p: [0, 0.25, -0.24], r: 0.04 },
        { p: [0, 0.27, -0.35], r: 0.055 },
        { p: [0, 0.33, -0.43], r: 0.05 },
        { p: [0, 0.4, -0.45], r: 0.035 },
      ],
      2 / 3,
      c.tail,
      c.tailTip,
      8,
      4,
    ),
    paintGradient(egg(head, 2), c.shade, c.fur),
    lookingOut(head, muzzle, c.face, { rings: 3, proud: 0.003 }),
    part(ball(0.02, 1), c.nose, { p: [0, 0.355, skinZ(muzzle, 0, 0.355) + 0.006], s: [1.3, 0.9, 1] }),
    ...ear(-1),
    ...ear(1),
    ...littleEyes(0.055, 0.4, skinZ(head, 0.055, 0.4) - 0.004, 0.024),
    // Its cap, tipped back between the ears, with a pale peak at the front.
    part(capped(dome(1, 12, 4)), c.cap),
    part(cylinder(1, 1, 0.014, 10), c.capPeak, { p: [0, 0.452, 0.225], r: [0.25, 0, 0], s: [0.085, 1, 0.075] }),
    // Its scarf, wound round once, with one end flying out behind.
    part(torus(0.115, 0.042, 11, 5), c.scarf, { p: [0, 0.3, 0.075], r: [Math.PI / 2 - 0.45, 0, 0], s: [1.05, 1, 1] }),
    part(box(0.095, 0.022, 0.2), c.scarf, { p: [0.03, 0.39, -0.11], r: [0.06, -0.2, -0.12] }),
    lyingOn(head, -0.095, 0.35, 0.026, c.cheek, { rings: 2, thick: 0.15, proud: 0.003 }),
    lyingOn(head, 0.095, 0.35, 0.026, c.cheek, { rings: 2, thick: 0.15, proud: 0.003 }),
  ]).scale(1.12, 1.12, 1.12);
}

/** A beaver kit: Bea in little, with small round ears, two front teeth and a flat tail on the ground. */
function buildBeaverKit(): THREE.BufferGeometry {
  const c = FRIENDS.beaverkit;
  const head: Egg = { centre: [0, 0.42, 0.13], radii: [0.14, 0.125, 0.13] };
  const muzzle: Egg = { centre: [0, 0.375, 0.23], radii: [0.07, 0.05, 0.055] };
  const leg = (x: number, z: number) => softLeg(x, z, 0.24, 0.045, c.fur, { foot: 0.05 });
  const ear = (side: number): THREE.BufferGeometry[] => {
    const outside: Egg = { centre: [side * 0.115, 0.52, 0.1], radii: [0.04, 0.04, 0.025] };
    const inside: Egg = { centre: [side * 0.115, 0.518, 0.117], radii: [0.026, 0.026, 0.01] };
    return [part(egg(outside, 1), c.shade), lookingOut(outside, inside, c.earInside, { sides: 12, rings: 2, proud: 0.003 })];
  };
  return merge([
    paintGradient(at(ball(1, 2), { p: [0, 0.29, -0.04], s: [0.17, 0.18, 0.19] }), c.shade, c.fur),
    leg(-0.09, 0.08),
    leg(0.09, 0.08),
    leg(-0.09, -0.15),
    leg(0.09, -0.15),
    // Its flat tail lies on the ground behind it, as its mum's does.
    part(tube([{ p: [0, 0.18, -0.2], r: 0.045 }, { p: [0, 0.06, -0.27], r: 0.03 }], 8, 2), c.shade),
    part(ball(1, 1), c.tail, { p: [0, 0.035, -0.36], s: [0.09, 0.025, 0.12] }),
    paintGradient(egg(head, 2), c.shade, c.fur),
    lookingOut(head, muzzle, c.face, { rings: 3, proud: 0.003 }),
    part(ball(0.022, 1), c.nose, { p: [0, 0.4, skinZ(muzzle, 0, 0.4) + 0.004], s: [1.3, 0.9, 1] }),
    part(box(0.018, 0.03, 0.016), c.teeth, { p: [-0.0105, 0.345, 0.277] }),
    part(box(0.018, 0.03, 0.016), c.teeth, { p: [0.0105, 0.345, 0.277] }),
    ...ear(-1),
    ...ear(1),
    ...littleEyes(0.055, 0.45, skinZ(head, 0.055, 0.45) - 0.004, 0.024),
    lyingOn(head, -0.095, 0.38, 0.026, c.cheek, { rings: 2, thick: 0.15, proud: 0.003 }),
    lyingOn(head, 0.095, 0.38, 0.026, c.cheek, { rings: 2, thick: 0.15, proud: 0.003 }),
  ]);
}

const littleBuilders: Record<LittleKind, () => THREE.BufferGeometry> = {
  duckling: buildDuckling,
  chick: buildChick,
  hatchling: buildHatchling,
  hoglet: buildHoglet,
  trike: buildTrike,
  calf: buildCalf,
  pup: buildPup,
  mouseling: buildMouseling,
  seafoal: buildSeafoal,
  cub: buildCub,
  kit: buildKit,
  beaverkit: buildBeaverKit,
  fawn: () => buildFawn(),
  puffling: buildPuffling,
  buglet: buildBuglet,
  joey: buildJoey,
  dragonet: buildDragonet,
  batling: buildBatling,
  glider: () => buildGlider(),
};
const littleOnes = new Map<LittleKind, THREE.BufferGeometry>();

/** The single-piece model of a little one. Built once, and shared by all of that kind. */
export function getLittleOneGeometry(kind: LittleKind): THREE.BufferGeometry {
  let geometry = littleOnes.get(kind);
  if (!geometry) {
    geometry = unmarked(littleBuilders[kind]);
    littleOnes.set(kind, geometry);
  }
  return geometry;
}

// ---------------------------------------------------------------------------
// Signs that float above a friend's head
// ---------------------------------------------------------------------------

export interface MarkerGeometries {
  /** A speech bubble with "!": this friend has something to ask. */
  asking: THREE.BufferGeometry;
  /** A speech bubble with three dots: this friend is waiting for Milo. */
  waiting: THREE.BufferGeometry;
  /** A heart: this friend's task is done. */
  happy: THREE.BufferGeometry;
}

let markers: MarkerGeometries | null = null;

function bubble(): THREE.BufferGeometry[] {
  return [
    part(ball(0.44, 2), "#ffffff", { s: [1.12, 0.92, 0.32] }),
    part(cone(0.13, 0.3, 6), "#ffffff", { p: [-0.14, -0.44, 0], r: [0, 0, Math.PI + 0.35], s: [1, 1, 0.5] }),
  ];
}

export function getMarkerGeometries(): MarkerGeometries {
  if (markers) return markers;
  const ink = "#ff7a66";
  markers = {
    asking: merge([
      ...bubble(),
      part(capsule(0.065, 0.2, 6, 3), ink, { p: [0, 0.09, 0.13] }),
      part(ball(0.075, 1), ink, { p: [0, -0.2, 0.13] }),
    ]),
    waiting: merge([
      ...bubble(),
      part(ball(0.07, 1), "#9aa5b8", { p: [-0.2, 0, 0.13] }),
      part(ball(0.07, 1), "#9aa5b8", { p: [0, 0, 0.14] }),
      part(ball(0.07, 1), "#9aa5b8", { p: [0.2, 0, 0.13] }),
    ]),
    happy: merge([part(extrude(heartShape(0.26), 0.1, 0.05, 8), "#ff8fb3", { p: [0, 0.02, 0] })]),
  };
  return markers;
}

let note: THREE.BufferGeometry | undefined;

/** The small note that rises over a little one who calls from its hiding place: two heads and a beam, dark round the edge so that it shows before grass and sky alike. */
export function getNoteGeometry(): THREE.BufferGeometry {
  if (note) return note;
  const shape = (color: string, more: number, z: number) => [
    part(ball(0.13 + more, 1), color, { p: [-0.2, -0.22, z], s: [1.15, 0.85, 0.5] }),
    part(ball(0.13 + more, 1), color, { p: [0.22, -0.14, z], s: [1.15, 0.85, 0.5] }),
    part(capsule(0.035 + more, 0.44, 6, 3), color, { p: [-0.09, 0.02, z] }),
    part(capsule(0.035 + more, 0.44, 6, 3), color, { p: [0.33, 0.1, z] }),
    part(capsule(0.06 + more, 0.4, 6, 3), color, { p: [0.12, 0.29, z], r: [0, 0, -Math.PI / 2 + 0.19] }),
  ];
  note = merge([...shape("#ffffff", 0.05, -0.05), ...shape("#ff7a66", 0, 0.05)]);
  return note;
}
