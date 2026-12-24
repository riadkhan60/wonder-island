/**
 * What World Post is played with, over the World Garden: the parcels on their
 * rope under Buttercup, the parachute they come down on, and the round mark
 * on the ground under them. No React in here: only shapes.
 */
import * as THREE from "three";
import type { Point3 } from "@/game/world/types";
import { ball, box, cylinder, merge, paint, paintFaces, part, at as placed } from "../../lib/geometry";
import type { Geo } from "./kit";
import { PAINT, POSTAGE } from "./palette";
import { HARNESS, parachuteAt } from "./parachute";

// ---------------------------------------------------------------------------
// The parcel
// ---------------------------------------------------------------------------

/** A parcel: half as wide and half as deep as this, so high, and so high the knot is that it hangs by. */
export const PARCEL = { halfWide: 1.2, halfDeep: 1, high: 1.45, tied: 2 } as const;
/** The colours of their ribbons: that of the first, and that of the second where two go in one flight. */
export const RIBBONS = POSTAGE.ribbons;
const RIBBON = { half: 0.17, over: 0.035 } as const;

/** A parcel on its foot at the origin: a box of brown paper, a ribbon round it both ways, white, to be tinted, and a bow on top with a loop to hang it by. */
export function buildPostParcel(): Geo {
  const { halfWide, halfDeep, high, tied } = PARCEL;
  const { half, over } = RIBBON;
  const ribbon = (geometry: Geo, p: readonly [number, number, number], s?: readonly [number, number, number], r?: readonly [number, number, number]) =>
    part(geometry, "#ffffff", { p: [...p], ...(s && { s: [...s] }), ...(r && { r: [...r] }) }, 1);
  return merge([
    paintFaces(placed(box(halfWide * 2, high, halfDeep * 2), { p: [0, high / 2, 0] }), (middle) => (middle.y > high - 1e-4 ? POSTAGE.paper : POSTAGE.paperDark)),
    ribbon(box((halfWide + over) * 2, high + over, half * 2), [0, (high + over) / 2, 0]),
    ribbon(box(half * 2, high + over, (halfDeep + over) * 2), [0, (high + over) / 2, 0]),
    ...[-1, 1].map((side) => ribbon(ball(1, 1), [side * 0.42, high + 0.2, 0], [0.42, 0.2, 0.24], [0, 0, side * 0.35])),
    ribbon(cylinder(0.1, 0.17, tied - high, 6), [0, (tied + high) / 2, 0]),
  ]);
}

/** One metre of the rope it hangs on, upwards from the origin. */
export const buildRope = (): Geo => part(cylinder(0.085, 0.085, 1, 5, true), POSTAGE.rope, { p: [0, 0.5, 0] });

// ---------------------------------------------------------------------------
// Its parachute
// ---------------------------------------------------------------------------

/** A parcel comes down on a parachute like Milo's, so many times as wide and as high. */
export const CLOTH = { wide: 1.75, high: 1.15 } as const;
const cloth = new THREE.Matrix4();
const step = new THREE.Matrix4();

/** Where the parachute is drawn, tied to a parcel whose foot is there: `open` from 0 to 1. It sways as it hangs, but for whoever wants less motion. */
export function parcelChute({ x, y, z }: Point3, yaw: number, open: number, now: number, out: THREE.Matrix4, calm = false): THREE.Matrix4 {
  const [, shoulder] = HARNESS[0];
  parachuteAt({ open, leanX: 0, leanZ: 0 }, { x: 0, y: 0, z: 0, yaw }, now, calm, cloth);
  return out
    .makeTranslation(x, y + PARCEL.tied - 0.12, z)
    .multiply(step.makeScale(CLOTH.wide, CLOTH.high, CLOTH.wide))
    .multiply(step.makeTranslation(0, -shoulder, 0))
    .multiply(cloth);
}

// ---------------------------------------------------------------------------
// The mark on the ground, and rings on the water
// ---------------------------------------------------------------------------

/** The mark: how far it reaches, how wide it is open in the middle, how far out its red band runs and half how broad that is, and how many teeth its edge has. */
export const MARK = { radius: 2.65, hole: 1.7, band: 2.06, half: 0.15, teeth: 22, deep: 0.17 } as const;

/** Points on circles round the origin, as far out as each is to be. */
const circle = (count: number, far: (i: number) => number) =>
  Array.from({ length: count }, (_, i) => {
    const way = (i / count) * Math.PI * 2;
    return new THREE.Vector2(Math.cos(way) * far(i), Math.sin(way) * far(i));
  });

/** A flat piece that looks up, between two outlines. */
function between(outer: THREE.Vector2[], inner: THREE.Vector2[], colour: string, y: number): Geo {
  const shape = new THREE.Shape(outer);
  shape.holes.push(new THREE.Path(inner.reverse()));
  const flat = new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2).translate(0, y, 0);
  flat.deleteAttribute("uv");
  return paint(flat, colour);
}

/** The mark, its middle at the origin: a ring like a postmark, with an edge of round teeth like a stamp's and a red band in it, open in the middle. */
export function buildMark(): Geo {
  const { radius, hole, band, half, teeth, deep } = MARK;
  // Four points to a tooth: down between two, half way up, its tip, and half way down.
  const edge = circle(teeth * 4, (i) => radius - deep * [1, 0.18, 0, 0.18][i % 4]);
  const ring = (inner: number, outer: number, colour: string, y: number) => between(circle(44, () => outer), circle(44, () => inner), colour, y);
  return merge([between(edge, circle(44, () => hole), PAINT.white, 0), ring(band - half, band + half, PAINT.red, 0.03)]);
}

/** A thin white ring, one metre to its outer edge, that goes out over the water where something has fallen in. */
export const buildRipple = (): Geo => between(circle(40, () => 1), circle(40, () => 0.86), PAINT.white, 0);
