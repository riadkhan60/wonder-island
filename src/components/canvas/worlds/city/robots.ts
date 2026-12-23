/**
 * What Robot Orders is played with: Tock and Tick, the two robots of the
 * yard, and all that lies and stands on its tiles. The robots are plainly
 * machines, round and slow, no taller than Milo, with a key at their backs
 * like any clockwork toy. Tock is orange and round, Tick is blue and square,
 * and their mats are of the same colour and shape, so that nobody has to go
 * by the colour alone. Everything is modelled standing on nothing and looking
 * south (+z).
 */
import * as THREE from "three";
import type { OrderCard } from "@/game/logic/robotOrders";
import { ORDER_SIGNS, type Outline } from "@/game/world/city/signs";
import { ROBOT_YARD } from "@/game/world/city/sites";
import { at, ball, box, cylinder, disc, extrude, merge, part, rod, softBox, torus, turned, type Vec3 } from "../../lib/geometry";
import { frontOf, withoutBack, type Geo } from "./kit";
import { BRASS, COPPER, ROBOT_PAINT, STEEL, WAY_PAINT, WOOD } from "./palette";

export type RobotId = "tock" | "tick";
export const ROBOTS: readonly RobotId[] = ["tock", "tick"];

/** How big a wheel is from its middle to its rim, how far out the chest comes, and where the top of the head is. */
export const ROBOT = { wheel: 0.2, chest: 0.45, head: { tock: 1.45, tick: 1.36 } } as const;
/** Where the two wheels are, and where the key goes into the back. */
export const WHEELS: readonly { x: number; y: number; z: number }[] = [{ x: -0.48, y: ROBOT.wheel, z: 0 }, { x: 0.48, y: ROBOT.wheel, z: 0 }];
export const KEY_SEAT = { x: 0, y: 0.56, z: -0.42 } as const;

const ALONG_X: Vec3 = [0, 0, Math.PI / 2];
const TO_SOUTH: Vec3 = [Math.PI / 2, 0, 0];
/** Turns what is drawn on the wall down on to the floor, its top to the south. */
const ON_THE_FLOOR: Vec3 = [Math.PI / 2, 0, 0];

const shapeOf = (outline: Outline, size: number) => new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x * size, y * size)));

/** An arrowhead with a notch behind: its tip `long` ahead of its notch, `half` to each side. */
const chevron = (half: number, long: number): Outline => [[0, long], [-half, -long * 0.35], [0, long * 0.1], [half, -long * 0.35]];

/** A flat piece lying on the floor and seen from above, half so wide and half so deep. */
const flatPiece = (halfX: number, halfZ: number): Geo => at(disc(Math.SQRT2, 4).rotateY(Math.PI / 4), { s: [halfX, 1, halfZ] });

/** Two dark eyes with a spark of light in each, and a small smile. */
function face(y: number, z: number): Geo[] {
  return [
    ...[-1, 1].flatMap((side) => [
      part(ball(0.066, 1), ROBOT_PAINT.eye, { p: [side * 0.115, y + 0.03, z], s: [1, 1.25, 0.6] }),
      part(ball(0.022, 0), ROBOT_PAINT.shine, { p: [side * 0.115 + 0.024, y + 0.066, z + 0.034] }),
    ]),
    part(torus(0.075, 0.014, 7, 4, Math.PI), ROBOT_PAINT.eye, { p: [0, y - 0.06, z - 0.005], r: [0, 0, Math.PI] }),
  ];
}

/** What both have alike: a roller under the front, a neck, a bolt at each side of the head, and two short arms. */
function frame(coat: string, headY: number, headHalf: number): Geo[] {
  return [
    part(ball(0.08, 1), STEEL.dark, { p: [0, 0.085, 0.27] }),
    part(ball(0.07, 0), STEEL.dark, { p: [0, 0.085, -0.27] }),
    part(cylinder(0.13, 0.17, 0.12, 10, true), STEEL.mid, { p: [0, 0.8, 0] }),
    ...[-1, 1].flatMap((side) => [
      part(cylinder(0.08, 0.1, 0.09, 8), STEEL.light, { p: [side * (headHalf + 0.03), headY, 0], r: [0, 0, (-side * Math.PI) / 2] }),
      part(rod([side * 0.4, 0.62, 0], [side * 0.55, 0.5, 0.13], 0.035, 5), STEEL.mid),
      part(ball(0.075, 1), coat, { p: [side * 0.57, 0.48, 0.17] }),
    ]),
  ];
}

/** A thin wire on the head with a warm lamp at its end. */
const feeler = (x: number, from: number, to: number): Geo[] => [part(rod([x, from, -0.12], [x * 1.15, to, -0.16], 0.016, 4), STEEL.dark), part(ball(0.058, 1), ROBOT_PAINT.lamp, { p: [x * 1.15, to + 0.03, -0.16] })];

/** The arrowhead on top of the head, that shows from above which way it looks. */
const crown = (y: number): Geo => part(extrude(shapeOf(chevron(0.2, 0.2), 1), 0.05, 0), ROBOT_PAINT.face, { p: [0, y, 0.01], r: ON_THE_FLOOR });

/** One of the two robots, without its wheels and its key, which turn. */
export function buildRobot(id: RobotId): Geo {
  const { coat, dark } = ROBOT_PAINT[id];
  if (id === "tock") {
    return merge([
      ...frame(coat, 1.1, 0.36),
      part(turned([[0, 0.12], [0.34, 0.12], [0.4, 0.2], [0.4, 0.3]], 16), dark),
      part(turned([[0.38, 0.28], [0.43, 0.33], [0.43, 0.64], [0.37, 0.74], [0, 0.77]], 18), coat),
      part(cylinder(0.445, 0.445, 0.06, 18, true), COPPER.mid, { p: [0, 0.33, 0] }),
      // A round dial on the chest, and in it the round sign that is on the mat as well.
      part(withoutBack(cylinder(0.2, 0.2, 0.12, 14).rotateX(Math.PI / 2)), ROBOT_PAINT.face, { p: [0, 0.55, 0.395] }),
      part(withoutBack(cylinder(0.125, 0.125, 0.12, 16).rotateX(Math.PI / 2)), coat, { p: [0, 0.55, 0.42] }),
      part(ball(0.36, 2), coat, { p: [0, 1.1, 0], s: [1.04, 0.96, 1] }),
      part(ball(0.28, 2), ROBOT_PAINT.face, { p: [0, 1.1, 0.27], s: [1, 0.82, 0.42] }),
      ...face(1.12, 0.375),
      crown(ROBOT.head.tock),
      ...feeler(0, 1.4, 1.64),
    ]);
  }
  return merge([
    ...frame(coat, 1.1, 0.37),
    part(box(0.7, 0.16, 0.72), dark, { p: [0, 0.22, 0] }),
    part(softBox(0.8, 0.46, 0.84, 0.07, 1), coat, { p: [0, 0.53, 0] }),
    part(box(0.82, 0.06, 0.86), COPPER.mid, { p: [0, 0.34, 0] }),
    part(withoutBack(box(0.38, 0.32, 0.12)), ROBOT_PAINT.face, { p: [0, 0.56, 0.395] }),
    part(withoutBack(box(0.21, 0.21, 0.12)), coat, { p: [0, 0.56, 0.42] }),
    part(softBox(0.74, 0.5, 0.64, 0.09, 1), coat, { p: [0, 1.1, 0] }),
    part(softBox(0.56, 0.36, 0.1, 0.045, 1), ROBOT_PAINT.face, { p: [0, 1.1, 0.31] }),
    ...face(1.12, 0.365),
    crown(ROBOT.head.tick),
    ...feeler(-0.24, 1.3, 1.52),
    ...feeler(0.24, 1.3, 1.52),
  ]);
}

/** One of the wheels, its axle from side to side, with four spokes on each of its faces. */
export function buildWheel(): Geo {
  return merge([
    part(cylinder(ROBOT.wheel, ROBOT.wheel, 0.12, 16), STEEL.dark, { r: ALONG_X }),
    part(box(0.15, ROBOT.wheel * 1.6, 0.05), BRASS.light),
    part(box(0.15, 0.05, ROBOT.wheel * 1.6), BRASS.light),
  ]);
}

/** The key at a robot's back, with its stem at nothing: it turns while the robot runs. */
export function buildRobotKey(): Geo {
  return merge([
    part(cylinder(0.035, 0.035, 0.16, 6, true), BRASS.dark, { p: [0, 0, -0.08], r: TO_SOUTH }),
    ...[-1, 1].map((side) => part(torus(0.085, 0.032, 10, 5), BRASS.light, { p: [side * 0.105, 0, -0.18], s: [1, 1.15, 1] })),
    part(ball(0.05, 0), BRASS.mid, { p: [0, 0, -0.17] }),
  ]);
}

/**
 * How far over the yard's floor the lowest of what is painted on it lies. The
 * floor's own paint is drawn as if it were a hair nearer than it is (see
 * `roadMaterial`), and seen from high up on a small screen that hair is some
 * four centimetres: what lies lower is lost in the floor.
 */
const PAINTED = 0.036;

/** A robot's mat, where it wants to end: round and orange for Tock, square and blue for Tick, with a pale line and the sign in its middle. */
export function buildMat(id: RobotId): Geo {
  const { coat } = ROBOT_PAINT[id];
  if (id === "tock") {
    const layer = (radius: number, y: number, colour: string) => part(disc(radius, 26), colour, { p: [0, y, 0] });
    return merge([
      part(cylinder(0.8, 0.8, 0.04, 26, true), ROBOT_PAINT.tock.dark, { p: [0, PAINTED - 0.02, 0] }),
      layer(0.8, PAINTED, coat),
      layer(0.62, PAINTED + 0.007, ROBOT_PAINT.face),
      layer(0.52, PAINTED + 0.014, coat),
      layer(0.24, PAINTED + 0.021, ROBOT_PAINT.face),
    ]);
  }
  const layer = (half: number, y: number, colour: string) => part(flatPiece(half, half), colour, { p: [0, y, 0] });
  return merge([
    part(box(1.5, 0.04, 1.5), ROBOT_PAINT.tick.dark, { p: [0, PAINTED - 0.024, 0] }),
    layer(0.75, PAINTED, coat),
    layer(0.58, PAINTED + 0.007, ROBOT_PAINT.face),
    layer(0.48, PAINTED + 0.014, coat),
    layer(0.2, PAINTED + 0.021, ROBOT_PAINT.face),
  ]);
}

export const CRATE = { half: 0.58, high: 0.98 } as const;

/** A crate of spare parts: whatever a robot rolls up to, it stops at. */
export function buildCrate(): Geo {
  const { half, high } = CRATE;
  const beam = 0.13;
  const out = half - beam / 2;
  return merge([
    part(box(half * 2 - 0.08, high - 0.06, half * 2 - 0.08), WOOD.mid, { p: [0, high / 2 - 0.01, 0] }),
    ...[-1, 1].flatMap((x) => [-1, 1].map((z) => part(box(beam, high, beam), WOOD.dark, { p: [x * out, high / 2, z * out] }))),
    ...[-1, 1].flatMap((side) => [
      part(box(half * 2, beam, beam), WOOD.dark, { p: [0, high - beam / 2 + 0.01, side * out] }),
      part(box(beam, beam, half * 2), WOOD.dark, { p: [side * out, high - beam / 2, 0] }),
    ]),
    // Two boards from corner to corner of its lid, and a copper strap round it.
    part(box(0.12, 0.05, half * 2.2), WOOD.light, { p: [0, high - 0.03, 0], r: [0, Math.PI / 4, 0] }),
    part(box(0.12, 0.05, half * 2.2), WOOD.light, { p: [0, high - 0.035, 0], r: [0, -Math.PI / 4, 0] }),
    part(box(half * 2 - 0.02, 0.1, half * 2 - 0.02), COPPER.mid, { p: [0, high * 0.45, 0] }),
  ]);
}

// ---------------------------------------------------------------------------
// The way home of the second round
// ---------------------------------------------------------------------------

/** Where the dots of a number lie on a round step, from its middle. */
const DOTS: readonly (readonly (readonly [number, number])[])[] = [[[0, 0]], [[-0.16, 0], [0.16, 0]], [[0, -0.19], [-0.17, 0.12], [0.17, 0.12]]];

/** A tile on the painted way: a round spot in the colour of its third of the way, with as many dots as that third's number. */
export function buildWayStep(third: number): Geo {
  return merge([
    part(disc(0.42, 20), ROBOT_PAINT.shine, { p: [0, PAINTED + 0.014, 0] }),
    part(disc(0.37, 20), WAY_PAINT.parts[third], { p: [0, PAINTED + 0.021, 0] }),
    ...DOTS[third].map(([x, z]) => part(disc(0.085, 10), WAY_PAINT.dot, { p: [x, PAINTED + 0.028, z] })),
  ]);
}

/** The band from the middle of a tile to the middle of the next: it lies north to south, its own middle at nothing. */
export function buildWay(third: number): Geo {
  const strip = (width: number, y: number, colour: string) => part(flatPiece(width / 2, ROBOT_YARD.tile / 2), colour, { p: [0, y, 0] });
  return merge([strip(0.34, PAINTED, ROBOT_PAINT.shine), strip(0.25, PAINTED + 0.007, WAY_PAINT.parts[third])]);
}

// ---------------------------------------------------------------------------
// The cards, the arrows on the floor and the fence
// ---------------------------------------------------------------------------

/** How big the card over a robot's head is, from its middle to its side. */
export const SIGN_HALF = 0.42;

/** The card with the order a robot is carrying out, held up over its head: it stands up and looks south, its middle at nothing. */
export function buildOrderSign(card: OrderCard): Geo {
  const ink = ORDER_SIGNS[card].map((outline) => part(frontOf(extrude(shapeOf(outline, SIGN_HALF * 0.86), 0.02, 0, 1)), ROBOT_PAINT.eye, { p: [0, 0, 0.065] }));
  return merge([
    part(softBox(SIGN_HALF * 2 + 0.08, SIGN_HALF * 2 + 0.08, 0.06, 0.03, 1), COPPER.mid, { p: [0, 0, -0.01] }),
    part(withoutBack(box(SIGN_HALF * 2, SIGN_HALF * 2, 0.06)), ROBOT_PAINT.face, { p: [0, 0, 0.02] }),
    ...ink,
  ]);
}

/** The arrowhead on the floor before a robot, that points the way it looks. */
export function buildFloorArrow(id: RobotId): Geo {
  const flat = (outline: Outline, y: number, z: number, colour: string) => part(at(frontOf(extrude(shapeOf(outline, 1), 0.01, 0, 1)), { r: [-Math.PI / 2, 0, 0] }).rotateY(Math.PI), colour, { p: [0, y, z] });
  return merge([flat(chevron(0.36, 0.36), PAINTED + 0.02, 0.76, ROBOT_PAINT.shine), flat(chevron(0.27, 0.27), PAINTED + 0.028, 0.775, ROBOT_PAINT[id].coat)]);
}

/** The low rail that comes up round the yard while a game is on: there the robots stop as well. Its middle is the yard's. */
export function buildFence(): Geo {
  const { tile, cols, rows } = ROBOT_YARD;
  const [halfX, halfZ] = [(cols * tile) / 2 + 0.28, (rows * tile) / 2 + 0.28];
  const high = 0.38;
  const along = (count: number, half: number) => Array.from({ length: count + 1 }, (_, i) => -half + (i * half * 2) / count);
  const posts = [...along(cols, halfX).flatMap((x) => [-1, 1].map((side) => [x, side * halfZ])), ...along(rows, halfZ).slice(1, -1).flatMap((z) => [-1, 1].map((side) => [side * halfX, z]))];
  return merge([
    ...posts.map(([x, z]) => part(box(0.09, high, 0.09), COPPER.dark, { p: [x, high / 2, z] })),
    ...[-1, 1].flatMap((side) => [
      part(box(halfX * 2 + 0.16, 0.08, 0.13), COPPER.light, { p: [0, high, side * halfZ] }),
      part(box(0.13, 0.08, halfZ * 2 - 0.13), COPPER.light, { p: [side * halfX, high, 0] }),
    ]),
  ]);
}
