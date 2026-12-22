/**
 * What runs on the rails of Whistle Junction, as painted geometry: the three
 * little tank engines with their wheels and rods, Maggie's coaches for ten and
 * trucks for one, the goods trucks with their crates, and the friends who
 * ride. Each stands on the origin at the height wheels run at, facing +z.
 * Nothing here knows about React.
 */
import * as THREE from "three";
import type { KartWorld } from "@/game/logic/kart";
import type { CarryRuntime, ShotRuntime } from "@/game/state/runtime";
import { getFriendModel } from "../../characters/friendParts";
import { at, ball, box, cone, cylinder, merge, paint, paintGradient, part, rod, softBox, torus, type Vec3 } from "../../lib/geometry";
import { chaseShot } from "../canyon/drive";
import { PROUD, turnedBy, upright } from "../canyon/landmarks";
import { lidless } from "../town/models";
import { ENGINE_PARTS, ENGINES, LUGGAGE, PAINT, SIGNALS, TENS_PAINT, TRACK, WHISTLE_SIGN, YARD_PAINT, type EnginePaint } from "./palette";
import { RAIL_TOP } from "./rails";

type Piece = THREE.BufferGeometry;
const QUARTER = Math.PI / 2;
const both = (make: (side: number) => Piece[]): Piece[] => [...make(-1), ...make(1)];

// ---------------------------------------------------------------------------
// The engines
// ---------------------------------------------------------------------------

export type EngineId = keyof typeof ENGINES;

/** An engine's sizes: how far it reaches ahead of its middle and behind, half its width, its two axles, its big wheels, where its smoke comes out, and the seat in its cab. */
export const ENGINE_SIZE = {
  front: 1.8,
  back: 1.75,
  half: 0.78,
  axles: [0.72, -0.62],
  wheel: 0.42,
  /** How far out from the middle the rods lie, and how far from the axle they are pinned. */
  rods: 0.72,
  crank: 0.2,
  funnel: { y: 2.2, z: 1.15 },
  seat: { y: 0.92, z: -1.02 },
  /** The two levers Milo holds, one either side. */
  hands: [0.27, 1.36, -0.62],
} as const satisfies Record<string, unknown>;

/** The still part of an engine: a round boiler on a red frame between two side tanks, a tall funnel, brass dome and whistle, and an open cab with a seat, so whoever drives is seen from all round. */
export function buildEngine(paints: EnginePaint): Piece {
  const { seat, half } = ENGINE_SIZE;
  const p = ENGINE_PARTS;
  const boiler = 1.22;
  return merge([
    // The frame, with a beam and buffers at either end.
    part(box(1.0, 0.16, 3.3), p.frame, { p: [0, 0.66, 0] }),
    ...[1.68, -1.64].map((z) => part(box(half * 2, 0.32, 0.12), p.frame, { p: [0, 0.68, z] })),
    ...both((x) => [1.78, -1.7].map((z) => part(cylinder(0.12, 0.12, 0.08, 10), p.tyre, { p: [x * 0.52, 0.7, z], r: [QUARTER, 0, 0] }))),
    part(rod([0, 0.62, 1.7], [0, 0.55, 1.86], 0.04, 5), p.tyre),
    // The boiler, with its smokebox at the front and brass bands round it.
    part(cylinder(0.47, 0.47, 1.6, 16), paints.dark, { p: [0, boiler, 0.42], r: [QUARTER, 0, 0] }),
    part(cylinder(0.49, 0.49, 0.5, 16), p.boiler, { p: [0, boiler, 1.32], r: [QUARTER, 0, 0] }),
    part(cylinder(0.4, 0.4, 0.05, 16), p.face, { p: [0, boiler, 1.58], r: [QUARTER, 0, 0] }),
    part(torus(0.4, 0.025, 16, 5), p.brass, { p: [0, boiler, 1.6] }),
    part(ball(0.06, 1), p.brass, { p: [0, boiler, 1.62] }),
    part(torus(0.485, 0.028, 16, 4), p.brass, { p: [0, boiler, 1.06] }),
    // A lamp over the front beam.
    part(box(0.2, 0.24, 0.16), p.boiler, { p: [0, 0.96, 1.66] }),
    part(cylinder(0.085, 0.085, 0.04, 10), p.lamp, { p: [0, 0.96, 1.75], r: [QUARTER, 0, 0] }),
    // The tall funnel with its brass lip, the dome and the whistle.
    part(cylinder(0.17, 0.14, 0.55, 12), p.funnel, { p: [0, 1.93, 1.15] }),
    part(cylinder(0.24, 0.18, 0.14, 12), p.brass, { p: [0, 2.2, 1.15] }),
    part(ball(0.2, 2), p.brass, { p: [0, 1.76, 0.42], s: [1, 0.95, 1] }),
    part(cylinder(0.045, 0.045, 0.26, 7), p.brass, { p: [0.12, 1.78, -0.12] }),
    part(ball(0.06, 1), p.brass, { p: [0.12, 1.94, -0.12] }),
    // Side tanks in the engine's own colour, with a pale line round them.
    ...both((x) => [
      part(softBox(0.24, 0.72, 1.55, 0.05, 1), paints.body, { p: [x * 0.62, 1.12, 0.22] }),
      part(box(0.02, 0.05, 1.3), paints.line, { p: [x * 0.745, 1.36, 0.22] }),
      part(box(0.02, 0.05, 1.3), paints.line, { p: [x * 0.745, 0.9, 0.22] }),
      ...[-0.43, 0.87].map((z) => part(box(0.02, 0.5, 0.05), paints.line, { p: [x * 0.745, 1.13, z] })),
      // The cab's sides, low enough to see over, and a step up to it.
      part(softBox(0.1, 0.78, 1.0, 0.03, 1), paints.body, { p: [x * 0.72, 1.12, -1.1] }),
      part(box(0.13, 0.06, 1.04), paints.roof, { p: [x * 0.72, 1.53, -1.1] }),
      part(box(0.24, 0.05, 0.4), p.boiler, { p: [x * 0.7, 0.42, -1.1] }),
      part(box(0.06, 0.3, 0.06), p.boiler, { p: [x * 0.62, 0.56, -1.1] }),
      // The two levers, a brass knob on each.
      part(rod([x * 0.27, 0.8, -0.58], [x * ENGINE_SIZE.hands[0], ENGINE_SIZE.hands[1], ENGINE_SIZE.hands[2]], 0.025, 5), p.rod),
      part(ball(0.055, 1), p.frame, { p: [x * ENGINE_SIZE.hands[0], ENGINE_SIZE.hands[1], ENGINE_SIZE.hands[2]] }),
    ]),
    // The front of the cab: a low board with a round window either side of the boiler.
    part(box(1.46, 0.5, 0.07), paints.body, { p: [0, 1.5, -0.55] }),
    part(box(1.52, 0.07, 0.12), paints.roof, { p: [0, 1.77, -0.55] }),
    ...both((x) => [-0.52, -0.58].map((z) => part(cylinder(0.13, 0.13, 0.03, 12), "#d7eef6", { p: [x * 0.46, 1.55, z], r: [QUARTER, 0, 0] }))),
    // The floor, the seat and the coal bunker behind it.
    part(box(1.4, 0.08, 1.15), p.seat, { p: [0, 0.76, -1.08] }),
    part(softBox(0.62, 0.12, 0.42, 0.04, 1), p.frame, { p: [0, seat.y - 0.06, seat.z] }),
    part(box(1.46, 0.6, 0.12), paints.body, { p: [0, 1.03, -1.62] }),
    ...[-0.4, -0.13, 0.14, 0.41].map((x, i) => part(ball(0.15, 0), p.coal, { p: [x, 1.32, -1.56 + (i % 2) * 0.06] })),
  ]);
}

/** One axle with its two big wheels, about its own middle: red spokes in a bright tyre, so that they are seen turning. */
export function buildAxle(): Piece {
  const { wheel, crank } = ENGINE_SIZE;
  const p = ENGINE_PARTS;
  return merge([
    part(cylinder(0.05, 0.05, 1.3, 6), p.rod, { r: [0, 0, QUARTER] }),
    ...both((x) => [
      part(torus(wheel - 0.045, 0.05, 18, 5), p.tyre, { p: [x * 0.57, 0, 0], r: [0, QUARTER, 0] }),
      ...[0, 1, 2, 3].map((i) => part(box(0.06, (wheel - 0.05) * 2, 0.07), p.wheel, { p: [x * 0.57, 0, 0], r: [(i * Math.PI) / 4, 0, 0] })),
      part(cylinder(0.12, 0.12, 0.1, 10), p.wheel, { p: [x * 0.58, 0, 0], r: [0, 0, QUARTER] }),
      part(cylinder(0.05, 0.05, 0.16, 7), p.rod, { p: [x * 0.64, crank, 0], r: [0, 0, QUARTER] }),
    ]),
  ]);
}

/** The two rods that join the wheels, one either side, about the middle of the pins they hang on. */
export function buildRods(): Piece {
  const [front, back] = ENGINE_SIZE.axles;
  return merge(both((x) => [part(box(0.05, 0.09, front - back + 0.14), ENGINE_PARTS.rod, { p: [x * ENGINE_SIZE.rods, 0, (front + back) / 2] })]));
}

/** Where the rods are when the wheels have turned through an angle: carried round on their pins, always level. */
export function rodPlace(turned: number, out: { y: number; z: number }): { y: number; z: number } {
  out.y = ENGINE_SIZE.wheel + Math.cos(turned) * ENGINE_SIZE.crank;
  out.z = Math.sin(turned) * ENGINE_SIZE.crank;
  return out;
}

/** One of Freddie's cousins at the levers of an engine, about the engine's own middle. */
export function buildCousin(): Piece {
  const model = getFriendModel("ferret");
  const size = 1.02 / model.height;
  const arm = (side: number) => {
    const [x, y, z] = side < 0 ? model.rig.armLeft : model.rig.armRight;
    const limb = model.arm.clone();
    if (side > 0) limb.applyMatrix4(new THREE.Matrix4().makeRotationY(Math.PI));
    return at(limb, { p: [x, y, z], r: [-1.1, 0, 0] });
  };
  const whole = merge([model.body.clone(), model.eyes.clone().translate(...model.rig.eyes), arm(-1), arm(1)]);
  return at(whole, { p: [0, 0.92, ENGINE_SIZE.seat.z], s: [size, size, size] });
}

// ---------------------------------------------------------------------------
// Coaches and trucks
// ---------------------------------------------------------------------------

/** How long each is from coupling to coupling; ten seats in two rows of five, and one seat. */
export const COACH = { pitch: 2.3, half: 0.74, seats: 10, seatY: 0.82 } as const;
export const SMALL_TRUCK = { pitch: 1.12, half: 0.6, seatY: 0.74 } as const;

const PLATE = { size: 0.4, weight: 0.05 } as const;

const running = (half: number, axles: readonly number[]): Piece[] => [
  part(box(1.0, 0.12, half * 2), TENS_PAINT.frame, { p: [0, 0.42, 0] }),
  ...axles.flatMap((z) => both((x) => [part(cylinder(0.24, 0.24, 0.09, 12), TENS_PAINT.wheel, { p: [x * 0.56, 0.24, z], r: [0, 0, QUARTER] })])),
  part(rod([0, 0.42, -half - 0.12], [0, 0.42, half + 0.12], 0.045, 5), TENS_PAINT.wheel),
];

/** A number written on both sides of a coach or a truck. */
const sides = (text: string, out: number, y: number, sign: { size: number; weight: number }, colour: string): Piece[] =>
  both((x) => [paint(at(turnedBy(upright(text, sign), x * QUARTER), { p: [x * (out + PROUD), y, 0] }), colour)]);

/** Where each of the ten sits in a coach, front row by front row. */
export const coachSeat = (i: number): Vec3 => [i % 2 ? 0.32 : -0.32, COACH.seatY, 0.78 - Math.floor(i / 2) * 0.39];

/** An open blue coach with ten seats, two by two, and a big 10 on either side. */
export function buildCoach(): Piece {
  const { body, dark, roof, number } = TENS_PAINT.coach;
  const long = COACH.pitch / 2 - 0.11;
  return merge([
    ...running(long - 0.05, [0.68, -0.68]),
    part(box(COACH.half * 2, 0.1, long * 2), dark, { p: [0, 0.54, 0] }),
    ...both((x) => [part(softBox(0.09, 0.62, long * 2, 0.03, 1), body, { p: [x * (COACH.half - 0.045), 0.82, 0] }), part(box(0.13, 0.05, long * 2 + 0.04), roof, { p: [x * (COACH.half - 0.045), 1.14, 0] })]),
    ...both((z) => [part(softBox(COACH.half * 2, 0.62, 0.09, 0.03, 1), body, { p: [0, 0.82, z * (long - 0.045)] })]),
    ...Array.from({ length: COACH.seats }, (_, i) => {
      const [x, y, z] = coachSeat(i);
      return part(box(0.46, 0.08, 0.28), dark, { p: [x, y - 0.06, z] });
    }),
    ...sides("10", COACH.half, 0.83, { size: 0.46, weight: 0.055 }, number),
  ]);
}

/** A little yellow truck with one seat, and a 1 on either side. */
export function buildSmallTruck(): Piece {
  const { body, dark, number } = TENS_PAINT.truck;
  const long = SMALL_TRUCK.pitch / 2 - 0.1;
  return merge([
    ...running(long - 0.04, [0.24, -0.24]),
    part(box(SMALL_TRUCK.half * 2, 0.08, long * 2), dark, { p: [0, 0.52, 0] }),
    ...both((x) => [part(softBox(0.08, 0.5, long * 2, 0.03, 1), body, { p: [x * (SMALL_TRUCK.half - 0.04), 0.76, 0] })]),
    ...both((z) => [part(softBox(SMALL_TRUCK.half * 2, 0.5, 0.08, 0.03, 1), body, { p: [0, 0.76, z * (long - 0.04)] })]),
    part(box(0.5, 0.08, 0.36), dark, { p: [0, SMALL_TRUCK.seatY - 0.06, 0] }),
    ...sides("1", SMALL_TRUCK.half, 0.77, PLATE, number),
  ]);
}

/** A little friend going for a ride: a round chick-sized somebody with two ears, in the instance's own colour, standing on the origin. */
export function buildPassenger(): Piece {
  return merge([
    part(ball(0.15, 1), "#ffffff", { p: [0, 0.15, 0], s: [1, 1.05, 0.95] }, 1),
    part(ball(0.13, 1), "#ffffff", { p: [0, 0.36, 0.01] }, 1),
    ...both((x) => [part(ball(0.045, 0), "#ffffff", { p: [x * 0.085, 0.48, 0] }, 1), part(ball(0.022, 0), "#2c2430", { p: [x * 0.05, 0.38, 0.12] })]),
    part(ball(0.02, 0), "#ff8a5c", { p: [0, 0.345, 0.137] }),
  ]);
}
/** Passengers' colours, by turns: soft ones, so that a crowd is seen as many and not as one. */
export const PASSENGERS = ["#ffd9a8", "#f4a988", "#e9e4f5", "#c9a37e", "#b8d8ee", "#ffe9a3", "#d9b7e8", "#f7c6cf"] as const;

// ---------------------------------------------------------------------------
// The goods yard's trucks
// ---------------------------------------------------------------------------

export const GOODS = { half: 0.8, pitch: 1.9, floor: 0.6 } as const;

/** Where the crates stand in a truck, three by three, filling from the south-facing side: a count to nine is a picture a child knows. */
export const cratePlace = (i: number): Vec3 => [((i % 3) - 1) * 0.46, GOODS.floor, (1 - Math.floor(i / 3)) * 0.46];

/** An open goods truck in its own colour. */
export function buildGoodsTruck(paints: { body: string; dark: string }): Piece {
  const { half, floor } = GOODS;
  return merge([
    ...running(half, [0.44, -0.44]),
    part(box(half * 2, 0.1, half * 2), paints.dark, { p: [0, floor - 0.05, 0] }),
    ...both((x) => [part(box(0.07, 0.26, half * 2 + 0.07), paints.body, { p: [x * half, floor + 0.05, 0] })]),
    ...both((z) => [part(box(half * 2, 0.26, 0.07), paints.body, { p: [0, floor + 0.05, z * half] })]),
  ]);
}

/** One crate, on the origin. */
export function buildGoodsCrate(): Piece {
  return merge([
    paintGradient(at(lidless(0.38, 0.36, 0.38), { p: [0, 0.18, 0] }), YARD_PAINT.crateDark, YARD_PAINT.crate),
    part(box(0.4, 0.05, 0.08), YARD_PAINT.crateDark, { p: [0, 0.365, 0.11] }),
    part(box(0.4, 0.05, 0.08), YARD_PAINT.crateDark, { p: [0, 0.365, -0.11] }),
  ]);
}

// ---------------------------------------------------------------------------
// Boards and signs, which say something different from one moment to the next
// ---------------------------------------------------------------------------

/** A number on a white board with a green rim, one unit high and facing +z, its middle at the origin. */
export function buildPlate(text: string, round = false): Piece {
  const wide = round ? 1 : Math.max(1, 0.45 + text.length * 0.42);
  const ink = part(upright(text, { size: 0.62, weight: 0.07 }), YARD_PAINT.ink, { p: [0, 0, 0.05 + PROUD] });
  if (round) {
    return merge([
      part(cylinder(0.56, 0.56, 0.06, 24), PAINT.green, { r: [QUARTER, 0, 0] }),
      part(cylinder(0.5, 0.5, 0.1, 24), YARD_PAINT.board, { r: [QUARTER, 0, 0] }),
      ink,
    ]);
  }
  return merge([part(softBox(wide + 0.12, 1.12, 0.06, 0.03, 1), PAINT.green), part(box(wide, 1, 0.1), YARD_PAINT.board), ink]);
}

/** An arrow lying on the ground, pointing along +z, its middle at the origin: white in a green edge. */
export function buildArrow(): Piece {
  const flat = (grow: number, y: number, colour: string): Piece[] => {
    const head = new THREE.BufferGeometry();
    const w = 0.85 + grow * 1.6;
    head.setAttribute("position", new THREE.Float32BufferAttribute([-w, y, 0.1 - grow, w, y, 0.1 - grow, 0, y, 1.25 + grow * 1.6], 3));
    head.setAttribute("normal", new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
    const reversed = head.clone();
    const p = reversed.attributes.position;
    // Wound so that it is seen from above.
    p.setXYZ(0, w, y, 0.1 - grow);
    p.setXYZ(1, -w, y, 0.1 - grow);
    return [paint(reversed, colour), part(box(0.62 + grow * 2, 0.04, 1.3 + grow * 2), colour, { p: [0, y - 0.02, -0.5] })];
  };
  return merge([...flat(0.14, 0.04, SIGNALS.arrowEdge), ...flat(0, 0.07, SIGNALS.arrow)]);
}

/** A trestle across a line that is closed for mending: orange and white, on two pairs of legs. */
export function buildClosed(): Piece {
  return merge([
    ...both((x) => [part(rod([x * 0.8, 0, 0.3], [x * 0.8, 1.05, 0], 0.05, 5), "#8a5f38"), part(rod([x * 0.8, 0, -0.3], [x * 0.8, 1.05, 0], 0.05, 5), "#8a5f38")]),
    ...Array.from({ length: 6 }, (_, i) => part(box(0.36, 0.4, 0.1), i % 2 ? SIGNALS.closedBand : SIGNALS.closed, { p: [-0.9 + i * 0.36, 0.95, 0] })),
  ]);
}

/** The parcel: pink paper, tied with a yellow ribbon, standing on the origin. */
export function buildParcel(): Piece {
  return merge([
    part(softBox(0.8, 0.62, 0.8, 0.05, 1), SIGNALS.target, { p: [0, 0.31, 0] }),
    part(box(0.82, 0.63, 0.14), PAINT.brass, { p: [0, 0.31, 0] }),
    part(box(0.14, 0.63, 0.82), PAINT.brass, { p: [0, 0.31, 0] }),
    ...both((x) => [part(ball(0.13, 1), PAINT.brass, { p: [x * 0.13, 0.7, 0], s: [1.2, 0.7, 0.6] })]),
  ]);
}

/** A whistle board beside the line: a round yellow sign on a post, with the whistle that is on the button drawn on both its sides. */
export function buildWhistleBoard(): Piece {
  const { y, face, board, rim, ink, hole, post } = WHISTLE_SIGN;
  const edge = face + 0.12;
  // The post ends under the sign, so that it never stands before the picture.
  const foot = y - edge + 0.04;
  /** A flat round on one side of the sign, its middle across and up from the sign's own. */
  const round = (radius: number, colour: string, side: number, across: number, up: number, out: number) =>
    part(cylinder(radius, radius, 0.02, 18), colour, { p: [across * side, y + up, side * out], r: [QUARTER, 0, 0] });
  return merge([
    part(cylinder(0.08, 0.1, foot, 8), post, { p: [0, foot / 2, 0] }),
    part(cylinder(edge, edge, 0.08, 24), rim, { p: [0, y, 0], r: [QUARTER, 0, 0] }),
    part(cylinder(face, face, 0.12, 24), board, { p: [0, y, 0], r: [QUARTER, 0, 0] }),
    ...both((side) => [
      round(0.21, ink, side, -0.08, -0.1, 0.06),
      part(box(0.36, 0.17, 0.02), ink, { p: [0.1 * side, y + 0.025, side * 0.06] }),
      round(0.085, hole, side, -0.08, -0.1, 0.064),
      // Its breath: three short lines over it, spread like a fan.
      ...[-0.6, 0, 0.6].map((a) => part(box(0.05, 0.13, 0.02), ink, { p: [(-0.08 + Math.sin(a) * 0.33) * side, y - 0.1 + Math.cos(a) * 0.33 + 0.02, side * 0.06], r: [0, 0, -a * side] })),
    ]),
  ]);
}

/** A pointer that goes along beside an engine at its very middle, down to the numbers: a red arrow head on a stalk. It hangs from the origin, facing south for an engine that runs east. */
export function buildPointer(): Piece {
  return merge([part(cone(0.24, 0.45, 4), PAINT.red, { p: [0, 0.23, 0], r: [Math.PI, QUARTER / 2, 0] }), part(box(0.1, 0.5, 0.1), PAINT.red, { p: [0, 0.66, 0] })]);
}

/** A ring on the ground round what to do next. */
export const buildRing = (radius: number): Piece => part(torus(radius, 0.09, 28, 6), SIGNALS.glow, { r: [QUARTER, 0, 0] });

/** The parcel train's own truck. */
export const buildPostTruck = (): Piece => buildGoodsTruck({ body: LUGGAGE.trunks[0], dark: TRACK.sleeper });

// ---------------------------------------------------------------------------
// Milo in the cab, and the camera behind him
// ---------------------------------------------------------------------------

/** Milo on the seat of an engine, a paw on each lever. */
export function carryInCab(engine: { x: number; z: number; yaw: number; sway: number; speed: number }, out: CarryRuntime): CarryRuntime {
  const { seat, hands } = ENGINE_SIZE;
  out.x = engine.x + Math.sin(engine.yaw) * seat.z;
  out.z = engine.z + Math.cos(engine.yaw) * seat.z;
  out.y = RAIL_TOP + seat.y;
  out.yaw = engine.yaw;
  out.pitch = 0;
  out.roll = engine.sway;
  out.pose = "sit";
  out.steer = 0;
  out.speed = engine.speed;
  for (const side of [0, 1]) {
    const grip = out.grips[side];
    grip[0] = (side ? 1 : -1) * hands[0];
    grip[1] = hands[1] - seat.y;
    grip[2] = hands[2] - seat.z;
  }
  return out;
}

/** The camera behind an engine: further back and higher than behind a kart, for the engine is longer; low enough for the tunnel. */
export const ENGINE_SHOT = { back: 7.2, up: 3.1, clear: 1.5, ahead: 6, lookUp: 1.1, room: 0.4, nearest: 4, rise: 0.3, over: 6, turn: 2.6 } as const;

export function engineShot(engine: { x: number; z: number }, heading: number, world: KartWorld, out: ShotRuntime): ShotRuntime {
  return chaseShot({ x: engine.x, y: RAIL_TOP, z: engine.z }, heading, world, out, ENGINE_SHOT);
}
