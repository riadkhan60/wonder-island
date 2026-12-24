/**
 * Seats a friend at the wheel of something with a hole to sit in: made smaller
 * to fit, down in it to their middle, their eyes well over the rim and their
 * hands swung forward to the grips. What of them would be below the rim is cut
 * off, out of sight.
 */
import * as THREE from "three";
import { clamp } from "@/game/core/math";
import { clipBelow, merge, mirrored, type Vec3 } from "../lib/geometry";
import type { FriendModel } from "./friendParts";

/** The hole a driver sits in, with the middle of what they drive at nothing, and how they are fitted into it. */
export interface Cockpit {
  /** How high its rim is, how far back the driver's middle is, and the grip on the +x side. */
  rim: number;
  seatZ: number;
  hands: Readonly<Vec3>;
  /** As big as they are drawn, as a share of their size at home; and the room there is for them, across, along and up over the rim. */
  most: number;
  width: number;
  length: number;
  tall: number;
  /** How high over the rim their eyes come, where that leaves enough of them inside the hole, and not too much. */
  eyes: number;
  sunkFrom: number;
  sunkTo: number;
  /** How far below the rim they are cut off, out of sight. */
  dip: number;
  /** How far from the middle anything of them may come: in front, and behind, where a long tail goes down through the deck and not out over the edge of it. */
  ahead: number;
  behind: number;
  /** How far an arm that sticks out sideways may be drawn in towards the grip before it is swung forward, in radians: not at all, if it is not said. */
  drawnIn?: number;
}

/** How a friend sits at the wheel. */
export interface DriverSeat {
  scale: number;
  /** How far up them, as they stand at home, comes level with the rim. */
  sunk: number;
  /** How far in front of the middle their feet are. */
  forward: number;
  /** Each arm: where its shoulder is, and where its hand gets to. */
  arms: { shoulder: THREE.Vector3; hand: THREE.Vector3 }[];
}

/** The middle of the end of an arm, away from its shoulder at nothing. */
function handOf(arm: THREE.BufferGeometry): THREE.Vector3 {
  const { position } = arm.attributes;
  const points = Array.from({ length: position.count }, (_, i) => new THREE.Vector3().fromBufferAttribute(position, i));
  const furthest = points.reduce((most, p) => Math.max(most, p.length()), 0);
  const end = points.filter((p) => p.length() > furthest * 0.9);
  return end.reduce((sum, p) => sum.add(p), new THREE.Vector3()).divideScalar(end.length);
}

/** A friend as they are at home, but with their arms swung forward to the grips, and how they are to be put into the hole. */
function fitted(model: FriendModel, hole: Cockpit): { seat: DriverSeat; parts: THREE.BufferGeometry[] } {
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
  const fits = Math.min(hole.most, hole.width / (2 * Math.max(-home.min.x, home.max.x)), hole.length / (home.max.z - home.min.z));
  const sunk = clamp(model.rig.eyes[1] - hole.eyes / fits, hole.sunkFrom * height, hole.sunkTo * height);
  const scale = Math.min(fits, hole.tall / (height - sunk));
  const forward = clamp(hole.seatZ, -hole.behind - scale * home.min.z, hole.ahead - scale * home.max.z);
  const seated = (p: THREE.Vector3) => new THREE.Vector3(p.x * scale, (p.y - sunk) * scale + hole.rim, p.z * scale + forward);
  const swing = new THREE.Matrix4();
  const seat: DriverSeat = { scale, sunk, forward, arms: [] };
  const swung = arms.map(({ arm, shoulder }) => {
    const from = seated(shoulder);
    let hand = handOf(arm);
    if (hole.drawnIn) {
      const side = Math.sign(shoulder.x);
      const reach = Math.hypot(hand.x, hand.y);
      const wanted = Math.asin(clamp((hole.hands[0] - Math.abs(from.x)) / (reach * scale), -0.5, 0.5));
      const out = Math.atan2(hand.x * side, -hand.y);
      arm.rotateZ(side * clamp(wanted - out, -hole.drawnIn, 0));
      hand = handOf(arm);
    }
    const [up, ahead] = [hole.hands[1] - from.y, hole.hands[2] - from.z];
    // Turned about the shoulder until the hand points at the grip, and drawn in or out so that it gets just there.
    const long = clamp(Math.hypot(up, ahead) / (Math.hypot(hand.y, hand.z) * scale), 0.6, 1.25);
    swing.makeRotationX(Math.atan2(ahead, up) - Math.atan2(hand.z, hand.y)).scale(new THREE.Vector3(1, long, long));
    seat.arms.push({ shoulder: from, hand: seated(hand.applyMatrix4(swing).add(shoulder)) });
    return arm.applyMatrix4(swing).translate(shoulder.x, shoulder.y, shoulder.z);
  });
  return { seat, parts: [model.body, eyes, ...swung] };
}

/** How a friend sits at the wheel. */
export const seatFor = (model: FriendModel, hole: Cockpit): DriverSeat => fitted(model, hole).seat;

/** A friend at the wheel, where they are in what they drive. */
export function seated(model: FriendModel, hole: Cockpit): THREE.BufferGeometry {
  const { seat, parts } = fitted(model, hole);
  return clipBelow(merge(parts), seat.sunk - hole.dip / seat.scale)
    .translate(0, -seat.sunk, 0)
    .scale(seat.scale, seat.scale, seat.scale)
    .translate(0, hole.rim, seat.forward);
}
