/**
 * The hover racers of Cogwheel City, Milo's and the seven his friends race in,
 * with the friends sat in them, and the five little cups on Kora's for the
 * joeys to ride along in.
 *
 * A racer looks towards +z and has no wheels: its underside is at nothing and
 * floats over the road. Right round it goes a fat soft ring, as far out as the
 * racer bumps with, so that every bump is a soft one to look at too. It is
 * wound up with a key, like everything clever here, and the key turns at its
 * back as it goes.
 */
import * as THREE from "three";
import { clamp } from "@/game/core/math";
import type { HoverRacerId } from "@/game/logic/hoverCup";
import type { Species } from "@/game/world/types";
import { getWorld } from "@/game/world/worlds";
import { getFriendModel, getLittleOneGeometry, type FriendModel } from "../../characters/friendParts";
import { ball, box, clipBelow, cylinder, disc, dome, extrude, merge, mirrored, paint, part, rod, softBox, torus, tube, turned, type Vec3 } from "../../lib/geometry";
import { simplified, welded } from "../../lib/simplify";
import { cogOutline } from "./cogs";
import type { Geo } from "./kit";
import { BRASS, COPPER, RACER_TRIM, RACERS } from "./palette";

/** Whoever drives a racer. */
export type RacerDriver = "milo" | HoverRacerId;

export const RACER = {
  /** The soft ring: how far its middle is from the racer's, to the sides and to the front, how high it lies and how fat it is. */
  ring: { halfX: 0.75, halfZ: 0.85, y: 0.15, fat: 0.11 },
  /** The hole in the deck that the driver sits in: how far it reaches to the sides and to the front, the height of its rim and of its floor. */
  tub: { halfX: 0.51, halfZ: 0.578, rim: 0.35, floor: 0.1 },
} as const;
/** Everything round is modelled as a circle and drawn out to be a little longer than it is wide. */
const LONG = RACER.ring.halfZ / RACER.ring.halfX;

/** The top of the seat's cushion, and how far back the driver's middle is. */
export const RACER_SEAT = { y: 0.17, z: -0.14 } as const;
/** The grip on the +x side. */
export const RACER_HANDS: Vec3 = [0.27, 0.49, 0.2];
/** Where the key goes into the racer's back. */
export const KEY_AT: Vec3 = [0, 0.43, -0.83];

/** Something round, made longer than it is wide. */
const oval = (outline: [number, number][], sides: number): Geo => turned(outline, sides).scale(1, 1, LONG);
const ovalRing = (radius: number, fat: number, y: number, sides: number, round: number): Geo => torus(radius, fat, sides, round).rotateX(Math.PI / 2).scale(1, 1, LONG).translate(0, y, 0);

/** A racer without its key, in its driver's colours. */
export function buildRacer(driver: RacerDriver): Geo {
  const { color, dark } = RACERS[driver];
  const { ring, tub } = RACER;
  const [hx, hy, hz] = RACER_HANDS;
  const bar = [-1, -0.45, 0, 0.45, 1].map((k) => ({ p: [k * (hx + 0.06), hy - 0.02 + 0.025 * k * k, hz + 0.15 * (1 - k * k) - 0.03 * k * k] as Vec3, r: 0.022 }));
  return merge([
    // The hull below the ring, and the brass hoop the light comes out of.
    paint(oval([[0.3, 0.02], [0.44, 0], [0.64, 0.06], [0.73, 0.13]], 16), RACER_TRIM.hull),
    part(ovalRing(0.42, 0.03, 0, 12, 3), BRASS.mid),
    part(ovalRing(ring.halfX, ring.fat, ring.y, 18, 6), RACER_TRIM.ring),
    // The deck, darker by the ring, up to the soft rim of the tub, and the inside of the tub.
    paint(oval([[0.73, 0.2], [0.68, 0.27]], 18), dark),
    paint(oval([[0.68, 0.27], [0.62, 0.32], [tub.halfX, tub.rim - 0.01]], 18), color),
    part(ovalRing(tub.halfX, 0.03, tub.rim - 0.01, 18, 3), dark),
    paint(oval([[tub.halfX, tub.rim - 0.01], [tub.halfX - 0.01, tub.floor]], 18), RACER_TRIM.floor),
    part(disc(tub.halfX, 14).scale(1, 1, LONG), RACER_TRIM.floor, { p: [0, tub.floor, 0] }),
    // The nose, with a big round lamp on it.
    part(ball(1, 1), color, { p: [0, 0.27, 0.68], s: [0.27, 0.13, 0.2] }),
    part(cylinder(0.12, 0.1, 0.12, 12).rotateX(Math.PI / 2), BRASS.mid, { p: [0, 0.37, 0.83] }),
    part(dome(0.095, 10, 2), RACER_TRIM.lamp, { p: [0, 0.37, 0.885], r: [Math.PI / 2, 0, 0], s: [1, 0.5, 1] }),
    // The seat: a cushion, and a back that leans a little.
    part(softBox(0.56, 0.08, 0.5, 0.03, 1), RACER_TRIM.seat, { p: [0, RACER_SEAT.y - 0.04, RACER_SEAT.z] }),
    part(softBox(0.56, 0.44, 0.1, 0.045, 1), RACER_TRIM.seat, { p: [0, 0.4, -0.5], r: [-0.14, 0, 0] }),
    part(box(0.6, 0.4, 0.05), color, { p: [0, 0.41, -0.555], r: [-0.14, 0, 0] }),
    // The barrel with the spring in it, that the key winds.
    part(cylinder(0.17, 0.17, 0.24, 12).rotateX(Math.PI / 2), COPPER.mid, { p: [0, KEY_AT[1], -0.68] }),
    ...[-0.6, -0.77].map((z) => part(torus(0.17, 0.022, 12, 3), BRASS.light, { p: [0, KEY_AT[1], z] })),
    // The wheel's bar on its post, and a grip at each end.
    part(tube(bar, 6, 1), BRASS.light),
    part(tube([{ p: [0, hy - 0.02, hz + 0.15], r: 0.03 }, { p: [0, 0.42, 0.46], r: 0.03 }, { p: [0, 0.3, 0.58], r: 0.034 }], 6, 1), BRASS.dark),
    ...[-1, 1].map((side) => part(rod([side * (hx - 0.055), hy, hz + 0.03], [side * (hx + 0.055), hy + 0.012, hz - 0.03], 0.036, 6), RACER_TRIM.grip)),
    // A little fin on either side of the back.
    ...[-1, 1].map((side) => part(box(0.05, 0.24, 0.26), dark, { p: [side * 0.47, 0.4, -0.56], r: [-0.5, 0, side * -0.3] })),
    // The sign it is known by from far off: a cog in its own colour, high on a pole.
    part(rod([-0.37, 0.3, -0.6], [-0.37, 1.42, -0.66], 0.016, 5), BRASS.mid),
    paint(extrude(new THREE.Shape(cogOutline(7, 0.034)), 0.05, 0).translate(-0.37, 1.5, -0.665), color),
    part(cylinder(0.05, 0.05, 0.09, 7).rotateX(Math.PI / 2), RACER_TRIM.ring, { p: [-0.37, 1.5, -0.665] }),
  ]);
}

/** The arrow that shows Milo the way back to the road: flat, pointing towards +z, with a dark rim that shows on grass and road alike. */
export function buildWayArrow(): Geo {
  const arrow = (out: number) => {
    const shape = new THREE.Shape();
    shape.moveTo(0, 0.72 + out * 1.7);
    shape.lineTo(-0.62 - out * 1.6, -0.02 - out * 0.4);
    shape.lineTo(-0.62 - out * 1.6, -0.12 - out);
    shape.lineTo(-0.24 - out, -0.12 - out);
    shape.lineTo(-0.24 - out, -0.62 - out);
    shape.lineTo(0.24 + out, -0.62 - out);
    shape.lineTo(0.24 + out, -0.12 - out);
    shape.lineTo(0.62 + out * 1.6, -0.12 - out);
    shape.lineTo(0.62 + out * 1.6, -0.02 - out * 0.4);
    shape.closePath();
    return shape;
  };
  // Drawn standing up, and laid down with its point ahead.
  const laid = (shape: THREE.Shape, thick: number) => extrude(shape, thick, 0).rotateX(Math.PI / 2);
  return merge([part(laid(arrow(0), 0.17), BRASS.light, {}), part(laid(arrow(0.08), 0.1), RACER_TRIM.floor, {})]);
}

/** The key at a racer's back, its shaft at nothing and pointing into the racer (+z): it turns about z. */
export function buildKey(): Geo {
  return merge([
    part(rod([0, 0, 0.06], [0, 0, -0.03], 0.034, 5), BRASS.dark),
    ...[-1, 1].map((side) => part(torus(0.074, 0.028, 9, 3), BRASS.light, { p: [side * 0.095, 0, -0.03] })),
  ]);
}

// ---------------------------------------------------------------------------
// The friends
// ---------------------------------------------------------------------------

/** How a friend is fitted into a tub. */
const FIT = {
  /** As big as they are drawn, as a share of their size at home; and the room there is for them, across, along and up over the rim. */
  most: 0.66,
  width: 1.04,
  length: 1.5,
  tall: 1.5,
  /** How high over the rim their eyes come, where that leaves enough of them inside the tub, and not too much. */
  eyes: 0.43,
  sunkFrom: 0.1,
  sunkTo: 0.34,
  /** How far below the rim they are cut off, out of sight. */
  dip: 0.05,
  /** How far from the middle anything of them may come: in front, and behind, where a long tail goes down through the deck and not out over the edge of it. */
  ahead: 0.94,
  behind: 0.64,
} as const;

const SPECIES = new Map(getWorld("city").npcs.map((npc) => [npc.id as string, npc.species]));
const speciesOf = (id: HoverRacerId): Species => SPECIES.get(id)!;

/** How a friend sits in their racer. */
export interface DriverSeat {
  scale: number;
  /** How far up them, as they stand at home, comes level with the rim of the tub. */
  sunk: number;
  /** How far in front of the racer's middle their feet are. */
  forward: number;
  /** Each arm: where its shoulder is, and where its hand gets to. */
  arms: { shoulder: THREE.Vector3; hand: THREE.Vector3 }[];
}

/** The middle of the end of an arm, away from its shoulder at nothing. */
function handOf(arm: Geo): THREE.Vector3 {
  const { position } = arm.attributes;
  const points = Array.from({ length: position.count }, (_, i) => new THREE.Vector3().fromBufferAttribute(position, i));
  const furthest = points.reduce((most, p) => Math.max(most, p.length()), 0);
  const end = points.filter((p) => p.length() > furthest * 0.9);
  return end.reduce((sum, p) => sum.add(p), new THREE.Vector3()).divideScalar(end.length);
}

/** A friend as they are at home, but with their arms swung forward to the grips, and how they are to be put into the tub. */
function fitted(model: FriendModel): { seat: DriverSeat; parts: Geo[] } {
  const eyes = model.eyes.clone().translate(...model.rig.eyes);
  const arms = [-1, 1].map((side) => ({
    arm: (side < 0 ? model.arm.clone() : mirrored(model.arm)).rotateZ(side * model.armRest),
    shoulder: new THREE.Vector3(...(side < 0 ? model.rig.armLeft : model.rig.armRight)),
  }));
  const home = new THREE.Box3();
  for (const geometry of [model.body, eyes, ...arms.map(({ arm, shoulder }) => arm.clone().translate(shoulder.x, shoulder.y, shoulder.z))]) {
    geometry.computeBoundingBox();
    home.union(geometry.boundingBox!);
  }
  const height = home.max.y;
  const fits = Math.min(FIT.most, FIT.width / (2 * Math.max(-home.min.x, home.max.x)), FIT.length / (home.max.z - home.min.z));
  const sunk = clamp(model.rig.eyes[1] - FIT.eyes / fits, FIT.sunkFrom * height, FIT.sunkTo * height);
  const scale = Math.min(fits, FIT.tall / (height - sunk));
  const forward = clamp(RACER_SEAT.z, -FIT.behind - scale * home.min.z, FIT.ahead - scale * home.max.z);
  const inRacer = (p: THREE.Vector3) => new THREE.Vector3(p.x * scale, (p.y - sunk) * scale + RACER.tub.rim, p.z * scale + forward);
  const swing = new THREE.Matrix4();
  const seat: DriverSeat = { scale, sunk, forward, arms: [] };
  const swung = arms.map(({ arm, shoulder }) => {
    const from = inRacer(shoulder);
    const hand = handOf(arm);
    const [up, ahead] = [RACER_HANDS[1] - from.y, RACER_HANDS[2] - from.z];
    // Turned about the shoulder until the hand points at the grip, and drawn in or out so that it gets just there.
    const long = clamp(Math.hypot(up, ahead) / (Math.hypot(hand.y, hand.z) * scale), 0.6, 1.25);
    swing.makeRotationX(Math.atan2(ahead, up) - Math.atan2(hand.z, hand.y)).scale(new THREE.Vector3(1, long, long));
    seat.arms.push({ shoulder: from, hand: inRacer(hand.applyMatrix4(swing).add(shoulder)) });
    return arm.applyMatrix4(swing).translate(shoulder.x, shoulder.y, shoulder.z);
  });
  return { seat, parts: [model.body, eyes, ...swung] };
}

/** How a friend sits in their racer. */
export const driverSeat = (id: HoverRacerId): DriverSeat => fitted(getFriendModel(speciesOf(id))).seat;

/** A friend at the wheel, where they are in their racer: themselves, made smaller to fit, down in the tub to their middle. */
export function buildDriver(id: HoverRacerId): Geo {
  const { seat, parts } = fitted(getFriendModel(speciesOf(id)));
  return clipBelow(merge(parts), seat.sunk - FIT.dip / seat.scale)
    .translate(0, -seat.sunk, 0)
    .scale(seat.scale, seat.scale, seat.scale)
    .translate(0, RACER.tub.rim, seat.forward);
}

// ---------------------------------------------------------------------------
// The joeys
// ---------------------------------------------------------------------------

/** The cups the joeys ride in: how wide they are at the rim and how deep, and how big a joey is in one, cut off how high up it. */
const CUP = { radius: 0.15, deep: 0.17, blanket: 0.03, joey: 0.54, cut: 0.22 } as const;

/** Where the joeys sit on Kora's racer, on the rims of their cups: two on either side and one on the nose, behind the lamp. */
export const JOEY_SEATS: readonly Vec3[] = [
  [0.7, 0.42, 0.18],
  [-0.7, 0.42, 0.18],
  [0.7, 0.42, -0.2],
  [-0.7, 0.42, -0.2],
  [0, 0.5, 0.64],
];

/** Five little cups with a blanket in each. They are there from the start, empty, and wait for the joeys to come home. */
export function buildNest(): Geo {
  return merge(
    JOEY_SEATS.flatMap(([x, y, z]) => [
      part(cylinder(CUP.radius - 0.01, CUP.radius - 0.04, CUP.deep, 10, true), COPPER.mid, { p: [x, y - CUP.deep / 2 - 0.01, z] }),
      part(torus(CUP.radius - 0.012, 0.018, 10, 4), BRASS.light, { p: [x, y - 0.01, z], r: [Math.PI / 2, 0, 0] }),
      part(disc(CUP.radius - 0.015, 10), RACER_TRIM.ring, { p: [x, y - CUP.blanket, z] }),
    ]),
  );
}

/** A joey riding along, with the rim of its cup at nothing: as much of it as looks out, and a little that is down in the cup. */
export function buildJoeyRider(): Geo {
  const joey = clipBelow(getLittleOneGeometry("joey"), CUP.cut);
  joey.computeBoundingBox();
  const { min, max } = joey.boundingBox!;
  return joey.translate(0, -CUP.cut - CUP.blanket / CUP.joey, -(min.z + max.z) / 2).scale(CUP.joey, CUP.joey, CUP.joey);
}

// ---------------------------------------------------------------------------
// Everybody at once, simpler the further off
// ---------------------------------------------------------------------------

/** How far the surface of a racer and its driver may be moved to make them simpler, in metres: nothing close up, and more the further off they are drawn. */
export const RACER_DETAIL = [0, 0.008, 0.025, 0.05] as const;
const DRAWN_WITH = ["position", "normal", "color"] as const;

/** A friend in their racer at each of the levels of detail, nearest first, a short step at a time; just as they are made where the browser cannot make shapes `simpler`. */
export function* racerSteps(id: HoverRacerId, simpler = true): Generator<void, Geo[], void> {
  getFriendModel(speciesOf(id));
  yield;
  const racer = buildRacer(id);
  yield;
  const driver = buildDriver(id);
  yield;
  const whole = welded(merge(id === "kora" ? [racer, driver, buildNest()] : [racer, driver]), DRAWN_WITH);
  const shapes = [whole];
  for (const error of simpler ? RACER_DETAIL.slice(1) : []) {
    yield;
    shapes.push(simplified(whole, error));
  }
  return shapes;
}
