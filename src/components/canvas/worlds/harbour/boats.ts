/**
 * The boats of Puffin Harbour: Milo's Bobbin and the three his friends sail,
 * the gulls at their tillers, the wake behind each, and the boats that lie at
 * the wharves, put together from as many lengths as they are long. A boat
 * points along +z, its keel under the water and the sea at y = 0. What takes
 * a boat's own colour is painted white and tinted when it is drawn.
 */
import * as THREE from "three";
import { BOAT_TOP } from "@/game/logic/boat";
import type { RegattaBoatId } from "@/game/logic/regatta";
import type { CarryRuntime } from "@/game/state/runtime";
import { at, ball, box, cone, cylinder, madeOf, merge, paint, part, rod, sheet, skin, torus, unmarked, type Vec3 } from "../../lib/geometry";
import { seatOn, type Place } from "../peaks/rides";
import { METAL, PAINT, PLANKS } from "./palette";

type Geo = THREE.BufferGeometry;

/** Each boat's colour: Milo's Bobbin is orange, and no other is near it. */
export const BOAT_COLOURS: Readonly<Record<"bobbin" | RegattaBoatId, string>> = { bobbin: "#ff8a3c", teacup: "#4fb8c9", custard: "#f4c431", plum: "#9b6fd0" };

/** Where Milo sits, and where his paw on the +x side holds the wheel. */
export const BOAT_SEAT = { y: 0.31, z: -0.36 } as const;
export const BOAT_HANDS: Vec3 = [0.25, 0.63, -0.02];
export const BOAT_SIZE = { half: 0.86, long: 3.1, rim: 0.52, keel: -0.32, floor: 0.15 } as const;

/** A hull from rim to rim at a share of its length, from the stern (0) to the bow (1); the inside (`inset` in from the outside) has a flat floor well over the water. */
function hullRow(t: number, inset: number): Vec3[] {
  const { half, long, rim, keel, floor } = BOAT_SIZE;
  const taper = Math.max(0, (t - 0.45) / 0.55);
  const wide = Math.max(0.001, (half - inset) * (1 - taper ** 2.6) * (0.86 + 0.14 * Math.min(1, t / 0.3)));
  const top = rim + taper ** 2 * 0.24;
  const foot = inset > 0 ? floor : keel + taper ** 2 * 0.3;
  const z = -long / 2 + inset * 0.6 + t * (long - inset * 1.2);
  const side = [
    [0, foot],
    [wide * 0.62, foot + 0.07],
    [wide * 0.94, foot + (top - foot) * 0.45],
    [wide, top],
  ];
  return [...side.slice(1).reverse().map(([x, y]): Vec3 => [-x, y, z]), ...side.map(([x, y]): Vec3 => [x, y, z])];
}

/** A little open boat with a wheel on a post, a seat across it, and a mast at the bow with a pennant in its own colour. */
export function buildBoat(): Geo {
  const steps = 9;
  const outside = Array.from({ length: steps + 1 }, (_, i) => hullRow(i / steps, 0));
  const inside = Array.from({ length: steps + 1 }, (_, i) => hullRow(i / steps, 0.09));
  const stern = outside[0];
  const middle = stern.map((p): Vec3 => [0, p[1], p[2]]);
  const [hx, hy, hz] = BOAT_HANDS;
  const rim = (side: 1 | -1) =>
    outside.slice(0, -1).map((row, i) => {
      const [a, b] = [row[side < 0 ? 0 : row.length - 1], outside[i + 1][side < 0 ? 0 : row.length - 1]];
      return paint(rod(a, b, 0.055, 6), PAINT.cream);
    });
  const mast = BOAT_SIZE.long / 2 - 0.5;
  return merge([
    madeOf(paint(skin(outside, true), "#ffffff", 1), "painted"),
    madeOf(paint(skin([middle, stern], true), "#ffffff", 1), "painted"),
    paint(skin(inside), PLANKS.light),
    paint(skin([inside[0].map((p): Vec3 => [0, p[1], p[2]]), inside[0]]), PLANKS.light),
    ...rim(1),
    ...rim(-1),
    paint(rod(stern[0], stern[stern.length - 1], 0.055, 6), PAINT.cream),
    part(box(1.1, 0.03, 2), PLANKS.mid, { p: [0, BOAT_SIZE.floor + 0.02, -0.4] }),
    // The seat, and a chest behind it.
    part(box(1.46, 0.09, 0.42), PLANKS.new, { p: [0, BOAT_SEAT.y - 0.05, BOAT_SEAT.z - 0.06] }),
    part(box(0.9, 0.3, 0.36), PLANKS.dark, { p: [0, 0.3, -1.15] }),
    // The foredeck, the post and the wheel.
    paint(sheet([[[-0.7, 0.55, 0.62], [0.7, 0.55, 0.62]], [[-0.45, 0.63, 1.06], [0.45, 0.63, 1.06]], [[-0.02, 0.73, 1.5], [0.02, 0.73, 1.5]]]), PLANKS.light),
    paint(rod([0, 0.15, hz + 0.24], [0, hy, hz + 0.03], 0.05, 6), PLANKS.dark),
    part(torus(hx, 0.03, 16, 5), METAL.brass, { p: [0, hy, hz], r: [-0.35, 0, 0] }),
    ...[0, 1, 2].map((i) => part(box(hx * 2.3, 0.035, 0.035), PLANKS.dark, { p: [0, hy, hz], r: [-0.35, 0, (i * Math.PI) / 3] })),
    part(ball(0.05, 1), METAL.brass, { p: [0, hy + 0.01, hz - 0.03] }),
    paint(rod([0, 0.5, mast], [0, 1.75, mast], 0.035, 6), PLANKS.dark),
    part(ball(0.055, 1), METAL.brass, { p: [0, 1.78, mast] }),
    madeOf(paint(sheet([[[0, 1.7, mast], [0, 1.36, mast]], [[0, 1.6, mast - 0.32], [0, 1.4, mast - 0.32]], [[0, 1.5, mast - 0.62], [0, 1.49, mast - 0.62]]], "each"), "#ffffff", 1), "cloth"),
    // A fat rubber ring at each side, for soft bumps.
    ...[-1, 1].map((side) => part(torus(0.15, 0.06, 12, 5), PAINT.navy.toUpperCase(), { p: [side * (BOAT_SIZE.half + 0.03), 0.2, -0.75], r: [0, Math.PI / 2, 0] })),
  ]);
}

/** A friendly gull at the wheel, sitting where Milo sits in his own boat, in a scarf of the boat's colour. */
export function buildGull(): Geo {
  const [hx, hy, hz] = BOAT_HANDS;
  const { y, z } = BOAT_SEAT;
  return unmarked(() =>
    merge([
      part(ball(0.3, 2), PAINT.white, { p: [0, y + 0.3, z], s: [0.92, 1.1, 1.05] }),
      part(ball(0.2, 2), PAINT.white, { p: [0, y + 0.76, z + 0.05] }),
      part(torus(0.17, 0.055, 14, 6), "#ffffff", { p: [0, y + 0.59, z + 0.03], r: [Math.PI / 2, 0, 0] }, 1),
      part(box(0.1, 0.26, 0.05), "#ffffff", { p: [0.12, y + 0.5, z - 0.26], r: [0.25, 0, 0.12] }, 1),
      part(cone(0.06, 0.2, 7), "#f5a623", { p: [0, y + 0.73, z + 0.31], r: [Math.PI / 2, 0, 0] }),
      ...[-1, 1].flatMap((side) => [
        part(ball(0.033, 1), PAINT.navy, { p: [side * 0.085, y + 0.81, z + 0.22] }),
        // A grey wing, its tip on the wheel.
        paint(rod([side * 0.25, y + 0.42, z + 0.02], [side * hx, hy + 0.02, hz - 0.02], 0.075, 7), "#a9b7c4"),
        part(ball(0.085, 1), "#e8edf1", { p: [side * hx, hy + 0.02, hz - 0.02] }),
        part(ball(0.2, 1), "#a9b7c4", { p: [side * 0.21, y + 0.32, z - 0.05], s: [0.45, 0.95, 1.05] }),
      ]),
      part(cone(0.16, 0.34, 5), "#a9b7c4", { p: [0, y + 0.18, z - 0.4], r: [-1.9, 0, 0], s: [1, 1, 0.4] }),
    ]),
  );
}

/** Two arms of white water spreading back from the bow and a patch of it at the stern: flat on the sea, for a boat going flat out. */
export function buildWake(): Geo {
  const arm = (side: number) =>
    sheet([
      [[side * 0.5, 0, 0.7], [side * 0.62, 0, 0.8]],
      [[side * 0.95, 0, -0.9], [side * 1.2, 0, -0.7]],
      [[side * 1.55, 0, -3.1], [side * 1.75, 0, -3]],
      [[side * 2.1, 0, -5.4], [side * 2.14, 0, -5.4]],
    ]);
  return merge([arm(1), arm(-1), sheet([[[-0.5, 0, -1.4], [0.5, 0, -1.4]], [[-0.6, 0, -2.5], [0.6, 0, -2.5]], [[-0.1, 0, -4.2], [0.1, 0, -4.2]]])].map((g) => paint(g, "#ffffff")));
}

/** How far a boat has to be going for its wake to show. */
const WAKE_FROM = 0.6;
/** How long a boat's wake is drawn, as a share of its whole: nothing while it lies still. */
export const wakeShare = (speed: number): number => (speed < WAKE_FROM ? 0 : Math.min(1, 0.25 + (0.75 * (speed - WAKE_FROM)) / (BOAT_TOP - WAKE_FROM)));

/** How a boat sits on the water: riding up a little with speed, leaning into its turns, and bobbing gently all the while. */
export function boatPlace(boat: { x: number; z: number; yaw: number; speed: number; steer: number }, time: number, out: Place): Place {
  const way = Math.max(-0.4, Math.min(1, boat.speed / BOAT_TOP));
  const phase = time * 1.5 + boat.x * 0.3 + boat.z * 0.2;
  out.x = boat.x;
  out.y = Math.sin(phase) * 0.03 + Math.max(0, way) * 0.05;
  out.z = boat.z;
  out.yaw = boat.yaw;
  // A pitch above nothing puts the bow down.
  out.pitch = -0.05 * way + Math.sin(phase * 0.8 + 1) * 0.012;
  out.roll = boat.steer * way * 0.13 + Math.sin(phase * 0.7) * 0.02;
  return out;
}

/** Milo at the wheel of his boat: on its seat, both paws on the wheel. */
export function carryInBoat(place: Place, boat: { steer: number; speed: number }, out: CarryRuntime): CarryRuntime {
  Object.assign(out, seatOn(place, [0, BOAT_SEAT.y, BOAT_SEAT.z]));
  out.pose = "sit";
  out.steer = boat.steer;
  out.speed = boat.speed;
  const [x, y, z] = BOAT_HANDS;
  [-x, x].forEach((side, i) => {
    out.grips[i][0] = side;
    out.grips[i][1] = y - BOAT_SEAT.y;
    out.grips[i][2] = z - BOAT_SEAT.z;
  });
  return out;
}

// ---------------------------------------------------------------------------
// The boats at the wharves
// ---------------------------------------------------------------------------

/** One length of a wharf boat: half its width, its rim over the water, and its floor, where crates stand. */
export const WHARF_BOAT = { half: 0.86, rim: 0.52, floor: 0.14, keel: -0.3 } as const;

/** One length of a boat, one long and floored over the water: its bow, its stern with a little cabin, or a stretch between them. */
export function buildBoatLength(which: "bow" | "middle" | "stern"): Geo {
  const { half, rim, keel, floor } = WHARF_BOAT;
  const row = (t: number, inset: number): Vec3[] => {
    const taper = which === "bow" ? t ** 2.4 : 0;
    const wide = Math.max(0.001, (half - inset) * (1 - taper));
    const top = rim + (which === "bow" ? t * t * 0.2 : 0);
    const foot = inset > 0 ? floor : keel + taper * 0.35;
    const side = [[0, foot], [wide * 0.7, foot + 0.05], [wide * 0.97, foot + (top - foot) * 0.45], [wide, top]];
    const z = -0.5 + t;
    return [...side.slice(1).reverse().map(([x, y]): Vec3 => [-x, y, z]), ...side.map(([x, y]): Vec3 => [x, y, z])];
  };
  const steps = which === "bow" ? 5 : 1;
  const shares = Array.from({ length: steps + 1 }, (_, i) => i / steps);
  const outside = shares.map((t) => row(t, 0));
  const parts = [madeOf(paint(skin(outside, true), "#ffffff", 1), "painted"), paint(skin(shares.map((t) => row(t * (which === "bow" ? 0.93 : 1), 0.08))), PLANKS.light)];
  for (const end of [0, 6]) {
    for (let i = 0; i < steps; i++) parts.push(paint(rod(outside[i][end], outside[i + 1][end], 0.05, 5), PAINT.cream));
  }
  if (which !== "bow") parts.push(part(box(half * 1.7, 0.05, 1), PLANKS.mid, { p: [0, floor - 0.025, 0] }));
  else parts.push(paint(sheet([outside[1], outside[3], outside[5]].map((r): Vec3[] => [r[0], r[6]])), PLANKS.light));
  if (which === "stern") {
    const back = outside[0];
    parts.push(madeOf(paint(skin([back.map((p): Vec3 => [0, p[1], p[2]]), back], true), "#ffffff", 1), "painted"));
    parts.push(paint(rod(back[0], back[6], 0.05, 5), PAINT.cream));
    // A low cabin, all within the length.
    parts.push(part(box(1, 0.62, 0.52), PAINT.white, { p: [0, floor + 0.31, -0.16] }), part(box(1.12, 0.08, 0.64), PAINT.navy, { p: [0, floor + 0.65, -0.16] }));
    for (const x of [-0.27, 0.27]) parts.push(part(cylinder(0.12, 0.12, 0.03, 10), "#bfe6f2", { p: [x, floor + 0.38, 0.11], r: [Math.PI / 2, 0, 0] }));
  }
  return merge(parts.map((g) => at(g, {})));
}
