/**
 * Where the cable car's two ropes run, and where each of its two cabins is at
 * any moment. The game's rules carry one cabin along the middle of the line
 * (CABIN_PATH); here there is a rope CABLE_SPREAD either side of the middle,
 * one cabin on each, so the two pass each other halfway. Pure, so the scene
 * and Milo's seat in his cabin always agree.
 */
import * as THREE from "three";
import { cabinAt, type CableRide } from "@/game/logic/cableRide";
import { CABIN_HANGER, CABIN_PATH } from "@/game/world/peaks/courses";
import { CABLE_STATIONS, CABLE_TOWERS } from "@/game/world/peaks/layout";
import type { Point3 } from "@/game/world/types";
import { at, ball, merge, paint, rod, torus, type Vec3 } from "../../lib/geometry";
import { BULL_WHEEL, bullWheelHeight, CABLE_SPREAD, cabinTurn, ROPE_RADIUS } from "./models";
import { CABLE } from "./palette";

/** A rope of the cable car: +1 on the side of +x of anything turned to LINE_YAW, -1 on the other. */
export type RopeSide = -1 | 1;

const FIRST = CABIN_PATH[0];
const LAST = CABIN_PATH[CABIN_PATH.length - 1];

const flat = (a: Point3, b: Point3) => Math.hypot(b.x - a.x, b.z - a.z);
const climb = (a: Point3, b: Point3) => (b.y - a.y) / flat(a, b);
const facing = (from: Point3, to: Point3) => Math.atan2(to.x - from.x, to.z - from.z);

/** Which way the line of the cable car runs, from the bottom station to the top one. The towers face this way. */
export const LINE_YAW = facing(FIRST, LAST);

/** The way across the line to the rope on side +1. */
export const ACROSS = { x: Math.cos(LINE_YAW), z: -Math.sin(LINE_YAW) } as const;

/** Which way each station faces: the way its ropes run out of it, towards the other station. */
export const STATION_YAW = {
  bottom: facing(FIRST, CABIN_PATH[1]),
  top: facing(LAST, CABIN_PATH[CABIN_PATH.length - 2]),
} as const;

/** How much the ropes climb for each metre they run out of each station, towards the other. */
export const STATION_RISE = {
  bottom: climb(FIRST, CABIN_PATH[1]),
  top: climb(LAST, CABIN_PATH[CABIN_PATH.length - 2]),
} as const;

/** How high the ropes run over each tower, above its foot. */
export const TOWER_HEIGHTS: readonly number[] = CABLE_TOWERS.map((tower, i) => CABIN_PATH[i + 1].y + CABIN_HANGER - tower.y);

/** The straight pieces of the middle of the line, each with how steeply it climbs from the bottom station towards the top. */
const PIECES = CABIN_PATH.slice(1).map((b, i) => {
  const a = CABIN_PATH[i];
  return { a, b, length: Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z), slope: climb(a, b) };
});

/** How far a cabin travels from one station to the other, along its rope. */
export const PATH_LENGTH = PIECES.reduce((sum, piece) => sum + piece.length, 0);

/** The point of the middle of the line `distance` metres from the bottom station, and how steeply it climbs there. */
function along(distance: number): Point3 & { slope: number } {
  let left = Math.min(Math.max(distance, 0), PATH_LENGTH);
  for (let i = 0; i < PIECES.length; i++) {
    const { a, b, length, slope } = PIECES[i];
    if (left <= length || i === PIECES.length - 1) {
      const t = length > 0 ? Math.min(1, left / length) : 1;
      return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t, slope };
    }
    left -= length;
  }
  return { ...FIRST, slope: PIECES[0].slope };
}

const across = (p: Point3, side: RopeSide, lift: number): Point3 => ({
  x: p.x + ACROSS.x * side * CABLE_SPREAD,
  y: p.y + lift,
  z: p.z + ACROSS.z * side * CABLE_SPREAD,
});

/**
 * The middle of the rope on one side, from the big wheel behind the bottom
 * station, through its dock, over both towers and through the top station's
 * dock to the big wheel behind it. Behind each dock the rope runs straight on
 * down (or up) to the wheel, which is set where the rope meets it.
 */
export function ropeLine(side: RopeSide): Point3[] {
  const middle = CABIN_PATH.map((p) => across(p, side, CABIN_HANGER));
  const behind = (dock: Point3, next: Point3): Point3 => {
    const run = flat(dock, next);
    const back = -BULL_WHEEL.z / run;
    return { x: dock.x - (next.x - dock.x) * back, y: dock.y - (next.y - dock.y) * back, z: dock.z - (next.z - dock.z) * back };
  };
  return [behind(middle[0], middle[1]), ...middle, behind(middle[middle.length - 1], middle[middle.length - 2])];
}

/** How many sides the rope has, and how many pieces it is bent in round a big wheel. */
const ROPE_SIDES = 5;
const ROPE_BEND = 16;

/**
 * Both ropes as one loop, in the world's own coordinates: up one side of the
 * line, round the back of the big wheel in the top station, down the other
 * side and round the back of the wheel in the bottom station.
 */
export function buildRopes(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const point = (p: Point3): Vec3 => [p.x, p.y, p.z];
  for (const side of [-1, 1] as const) {
    const line = ropeLine(side);
    for (let i = 1; i < line.length; i++) parts.push(rod(point(line[i - 1]), point(line[i]), ROPE_RADIUS, ROPE_SIDES));
    // A round joint wherever the rope bends, over a tower or onto a wheel, so no gap opens on the outside of the bend.
    for (const joint of line) parts.push(at(ball(ROPE_RADIUS, 0), { p: point(joint) }));
  }
  const stations = [
    { at: CABLE_STATIONS[0], yaw: STATION_YAW.bottom, rise: STATION_RISE.bottom },
    { at: CABLE_STATIONS[1], yaw: STATION_YAW.top, rise: STATION_RISE.top },
  ];
  for (const { at: station, yaw, rise } of stations) {
    // Half a ring in the station's own frame, from its +x side round behind the wheel (-z) to its other side.
    const bend = at(torus(BULL_WHEEL.radius, ROPE_RADIUS, ROPE_BEND, ROPE_SIDES, Math.PI), { r: [-Math.PI / 2, 0, 0], p: [0, bullWheelHeight(rise), BULL_WHEEL.z] });
    parts.push(at(bend, { r: [0, yaw, 0], p: [station.x, station.y, station.z] }));
  }
  return merge(parts.map((part) => paint(part, CABLE.rope)));
}

/** A cabin on its rope. */
export interface CabinPose extends Point3 {
  side: RopeSide;
  /** How far along its rope from the bottom station, in metres. */
  distance: number;
  /** How the cabin is turned: its arm reaches out away from the middle of the line. */
  yaw: number;
  /** How its grip is tipped, once turned by `yaw`, to lie along the rope. */
  pitch: number;
}

/** The cabin on one rope `distance` metres along the line from the bottom station: the middle of its floor, its turn and its grip's tip. */
export function cabinPose(side: RopeSide, distance: number): CabinPose {
  const p = along(distance);
  const turn = cabinTurn(side, p.slope);
  return { ...across(p, side, 0), side, distance: Math.min(Math.max(distance, 0), PATH_LENGTH), yaw: LINE_YAW + turn.yaw, pitch: turn.pitch };
}

/**
 * Both cabins, the one on rope +1 first: one waiting in each station, or both
 * on their way while Milo rides, his up and the other down or the other way
 * round. `bottomSide` is the rope of the cabin that waited at the bottom
 * station when the ride began.
 */
export function cabinPoses(ride: CableRide | null, bottomSide: RopeSide, now: number): [CabinPose, CabinPose] {
  // Whichever way Milo goes, the cabin that started at the bottom goes up as far as his has gone.
  const up = ride ? cabinAt(ride, CABIN_PATH, now).along * PATH_LENGTH : 0;
  const bottom = cabinPose(bottomSide, up);
  const top = cabinPose(-bottomSide as RopeSide, PATH_LENGTH - up);
  return bottomSide > 0 ? [bottom, top] : [top, bottom];
}

/** Milo's cabin while he rides, and which way he faces in it: the way it is going. */
export function riderPose(ride: CableRide, bottomSide: RopeSide, now: number): CabinPose & { facing: number } {
  const side = ride.from === "bottom" ? bottomSide : (-bottomSide as RopeSide);
  const [plus, minus] = cabinPoses(ride, bottomSide, now);
  return { ...(side > 0 ? plus : minus), facing: cabinAt(ride, CABIN_PATH, now).yaw };
}

/**
 * Which rope's cabin waits at the bottom station. Each ride swaps the cabins
 * over, so the scene turns this over whenever a ride ends, and Milo's seat
 * reads it while he rides. It starts afresh each time the mountain is loaded.
 */
export const cableCar: { bottomSide: RopeSide } = { bottomSide: 1 };
