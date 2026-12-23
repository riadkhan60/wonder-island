/**
 * What Bright Sparks is played with, on Greta's board: the wires and the
 * knots they meet at, the gaps with a post at either side, the links, the
 * switches and the things out of the box that close them, the battery, the
 * three lamps, and the big switch with its pictures of what is to light. The
 * board's face is at z = 0, everything looks south (+z), towards the child,
 * and lies along x with its middle at nothing.
 */
import * as THREE from "three";
import type { LampId, SparkThing } from "@/game/logic/brightSparks";
import { LAMP_SIGNS, litSign, type Outline } from "@/game/world/city/signs";
import { at, ball, box, cylinder, extrude, faceted, merge, paint, paintFaces, part, rod, softBox, torus, tube, turned, type Vec3 } from "../../lib/geometry";
import { frontOf, towardsUs, type Geo } from "./kit";
import { BADGE_PAINT, BRASS, COPPER, ENAMEL, SPARK_PAINT, STEEL, WOOD } from "./palette";

/** How far from the middle of a gap its two posts are. */
export const GAP = 0.3;
/** How far in front of the board's face each thing has its middle; the light is laid over them all. */
export const SPARK_OFF = { patch: 0.012, ring: 0.02, wire: 0.07, battery: 0.1, lamp: 0.13, link: 0.2, thing: 0.24, lever: 0.2, goal: 0.02, spark: 0.46, glow: 0.6 } as const;

/** Something round that stands out from the board: `front` and `foot` are how wide it is there. */
const stud = (front: number, foot: number, long: number, sides: number) => cylinder(front, foot, long, sides).rotateX(Math.PI / 2);
const flat = (outline: Outline, size: number) => new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x * size, y * size)));

// ---------------------------------------------------------------------------
// Wires
// ---------------------------------------------------------------------------

/** A stretch of wire, one long, to be stretched to what is needed. */
export const buildWire = (): Geo => part(cylinder(0.052, 0.052, 1, 7, true).rotateZ(Math.PI / 2), SPARK_PAINT.wire);
/** The same where a spark has been along it, laid over the wire. */
export const buildTrail = (): Geo => part(cylinder(0.07, 0.07, 1, 7, true).rotateZ(Math.PI / 2), SPARK_PAINT.lit);
/** Where wires meet. */
export const buildKnot = (): Geo => towardsUs(part(stud(0.08, 0.11, 0.1, 12), BRASS.mid));
/** One of the two posts of a gap. */
export const buildPost = (): Geo => towardsUs(merge([part(stud(0.1, 0.12, 0.12, 12), BRASS.mid), part(stud(0.06, 0.08, 0.06, 10), BRASS.light, { p: [0, 0, 0.08] })]));
/** The round patch under a place that is the child's to touch. */
export const buildGapPatch = (): Geo => part(new THREE.CircleGeometry(0.5, 26).deleteAttribute("uv"), SPARK_PAINT.patch);
/** The ring round the one that is picked out. */
export const buildGapRing = (): Geo => part(new THREE.RingGeometry(0.515, 0.59, 32).deleteAttribute("uv"), "#ffffff");

// ---------------------------------------------------------------------------
// What closes a gap
// ---------------------------------------------------------------------------

/** A link: a bar over both posts, with a knob to take hold of. */
export function buildLink(): Geo {
  return towardsUs(
    merge([
      part(softBox(GAP * 2 + 0.24, 0.2, 0.12, 0.05, 1), SPARK_PAINT.child),
      ...[-1, 1].map((side) => part(stud(0.055, 0.055, 0.05, 10), SPARK_PAINT.childDark, { p: [side * GAP, 0, 0.07] })),
      part(stud(0.075, 0.09, 0.12, 10), ENAMEL.cream, { p: [0, 0, 0.1] }),
    ]),
  );
}

/** How far a switch's arm stands up from its line while it is open. */
export const ARM_OPEN = 0.8;
/** The arm of a switch, from the post it turns on, at nothing, to the other. */
export function buildArm(): Geo {
  return towardsUs(
    merge([
      part(softBox(GAP * 2, 0.12, 0.09, 0.03, 1), SPARK_PAINT.child, { p: [GAP, 0, 0] }),
      part(stud(0.09, 0.11, 0.14, 12), SPARK_PAINT.childDark, { p: [0, 0, 0.02] }),
      part(ball(0.13, 1), ENAMEL.cream, { p: [GAP * 2, 0, 0.05], s: [1, 1, 0.8] }),
    ]),
  );
}

/** Bright foil, crumpled. */
export const FOIL = "#f4f8fb";

const THINGS: Readonly<Record<SparkThing, () => Geo[]>> = {
  spoon: () => [
    part(ball(0.2, 2), STEEL.light, { p: [0.27, 0, 0], s: [1.05, 0.78, 0.34] }),
    part(ball(0.15, 1), STEEL.mid, { p: [0.27, 0, 0.035], s: [1.05, 0.74, 0.3] }),
    paint(rod([-0.42, 0, 0], [0.12, 0, 0], 0.038, 6), STEEL.light),
    part(ball(0.07, 1), STEEL.light, { p: [-0.42, 0, 0], s: [1.2, 1, 0.6] }),
  ],
  key: () => [
    part(torus(0.15, 0.05, 14, 6), BRASS.light, { p: [-0.27, 0, 0] }),
    paint(rod([-0.12, 0, 0], [0.45, 0, 0], 0.045, 6), BRASS.light),
    ...[0.24, 0.39].map((x, i) => part(box(0.075, i ? 0.19 : 0.14, 0.06), BRASS.mid, { p: [x, i ? -0.12 : -0.1, 0] })),
  ],
  coin: () => [
    part(stud(0.36, 0.36, 0.07, 22), BRASS.mid),
    part(stud(0.29, 0.29, 0.03, 20), BRASS.light, { p: [0, 0, 0.04] }),
    part(extrude(flat(LAMP_SIGNS.star[0], 0.2), 0.03, 0), BRASS.dark, { p: [0, -0.01, 0.06] }),
  ],
  clip: () => [
    paint(
      tube(
        ([[-0.12, 0.05], [0.24, 0.05], [0.33, -0.03], [0.24, -0.1], [-0.3, -0.1], [-0.42, 0.03], [-0.3, 0.17], [0.32, 0.17], [0.46, 0.0], [0.34, -0.19], [-0.16, -0.19]] as const).map(([x, y]) => ({ p: [x, y, 0] as Vec3, r: 0.03 })),
        5,
        2,
      ),
      STEEL.mid,
    ),
  ],
  foil: () => {
    // The corners of a ball pushed in and out, each always as far, and its faces bright and grey by turns.
    const lump = ball(0.36, 1);
    const { position } = lump.attributes;
    for (let i = 0; i < position.count; i++) {
      const [x, y, z] = [position.getX(i), position.getY(i), position.getZ(i)];
      const push = 1 + 0.16 * Math.sin(x * 31 + y * 17 + z * 23);
      position.setXYZ(i, x * push, y * push * 0.8, z * push * 0.6);
    }
    return [paintFaces(faceted(lump), ({ x, y, z }) => [FOIL, STEEL.light, STEEL.mid][Math.floor(Math.abs(x * 47 + y * 29 + z * 13)) % 3])];
  },
  cork: () => [
    part(cylinder(0.17, 0.23, 0.64, 14).rotateZ(Math.PI / 2), WOOD.light),
    part(cylinder(0.175, 0.175, 0.02, 14).rotateZ(Math.PI / 2), "#f6dcb0", { p: [-0.325, 0, 0] }),
    ...([[-0.18, 0.06], [0.02, -0.09], [0.1, 0.1], [0.24, -0.02], [-0.08, 0.0]] as const).map(([x, y]) => part(ball(0.028, 0), WOOD.dark, { p: [x, y, 0.17 + (x + 0.32) * 0.06], s: [1.3, 0.8, 0.5] })),
  ],
  ribbon: () => [
    ...[-1, 1].flatMap((side) => [
      part(torus(0.12, 0.06, 12, 5), "#ff86b4", { p: [side * 0.27, 0.07, 0], r: [0, 0, side * 0.35], s: [1.35, 0.95, 0.8] }),
      part(box(0.12, 0.34, 0.03), "#e8649a", { p: [side * 0.13, -0.2, -0.01], r: [0, 0, side * 0.5] }),
    ]),
    part(ball(0.1, 1), "#d94f87", { p: [0, 0.04, 0.04] }),
  ],
  peg: () => [
    part(ball(0.12, 1), WOOD.mid, { p: [-0.4, 0, 0] }),
    part(cylinder(0.09, 0.075, 0.16, 8).rotateZ(Math.PI / 2), WOOD.dark, { p: [-0.26, 0, 0] }),
    part(softBox(0.18, 0.24, 0.16, 0.05, 1), WOOD.mid, { p: [-0.12, 0, 0] }),
    ...[-1, 1].map((side) => part(softBox(0.56, 0.085, 0.13, 0.03, 1), WOOD.light, { p: [0.21, side * 0.085, 0], r: [0, 0, side * 0.05] })),
  ],
  duck: () => [
    part(ball(0.26, 2), "#ffd02e", { p: [-0.05, -0.1, 0], s: [1.2, 0.74, 0.8] }),
    part(ball(0.16, 1), "#ffd02e", { p: [0.17, 0.17, 0.02] }),
    part(ball(0.13, 1), "#f0b414", { p: [-0.1, -0.06, 0.17], s: [1.1, 0.62, 0.5] }),
    part(box(0.17, 0.075, 0.14), "#ff7d29", { p: [0.37, 0.14, 0.03] }),
    part(at(cylinder(0.02, 0.09, 0.2, 6), { r: [0, 0, 0.7] }), "#ffd02e", { p: [-0.36, 0.03, 0] }),
    part(ball(0.028, 0), "#2a2f45", { p: [0.22, 0.22, 0.15] }),
  ],
  marble: () => [
    part(ball(0.33, 2), "#58c79a"),
    part(torus(0.17, 0.045, 9, 5, Math.PI * 1.1), "#2a7fbf", { p: [0.02, 0, 0.27], r: [0, 0, 0.7] }),
    part(torus(0.09, 0.035, 7, 5, Math.PI), "#fff0f6", { p: [-0.02, -0.03, 0.31], r: [0, 0, 3.6] }),
    part(ball(0.05, 0), "#ffffff", { p: [-0.13, 0.15, 0.26], s: [1.3, 1, 0.4] }),
  ],
};

/** A thing out of the box, lying across a gap. */
export const buildSparkThing = (kind: SparkThing): Geo => towardsUs(merge(THINGS[kind]()));

// ---------------------------------------------------------------------------
// The battery, the lamps, and the spark
// ---------------------------------------------------------------------------

/** The little toy battery, its plus at the right. */
export function buildBattery(): Geo {
  const lying = (radius: number, from: number, to: number, colour: string) => part(cylinder(radius, radius, to - from, 16).rotateZ(Math.PI / 2), colour, { p: [(from + to) / 2, 0, 0] });
  return towardsUs(
    merge([
      lying(0.27, -0.54, 0.16, ENAMEL.red),
      lying(0.272, 0.16, 0.48, SPARK_PAINT.plusEnd),
      lying(0.11, 0.48, 0.6, BRASS.mid),
      lying(0.2, -0.58, -0.54, STEEL.mid),
      part(box(0.2, 0.065, 0.02), SPARK_PAINT.ink, { p: [0.32, 0, 0.275] }),
      part(box(0.065, 0.2, 0.02), SPARK_PAINT.ink, { p: [0.32, 0, 0.276] }),
      part(box(0.2, 0.065, 0.02), SPARK_PAINT.plusEnd, { p: [-0.36, 0, 0.275] }),
    ]),
  );
}

/** One of the lamps on its round plate, dark or lit. */
export function buildLamp(id: LampId, lit: boolean): Geo {
  const glass = lit ? SPARK_PAINT.shine : SPARK_PAINT.dark;
  const shape =
    id === "lamp"
      ? [
          part(turned([[0.115, -0.2], [0.15, -0.12], [0.235, -0.01], [0.265, 0.12], [0.225, 0.25], [0.13, 0.335], [0, 0.36]], 16), glass, { s: [1, 1, 0.7] }),
          part(cylinder(0.12, 0.12, 0.08, 10), BRASS.mid, { p: [0, -0.24, 0] }),
          part(cylinder(0.1, 0.05, 0.08, 10), BRASS.dark, { p: [0, -0.32, 0] }),
        ]
      : [part(extrude(flat(LAMP_SIGNS[id][0], id === "star" ? 0.4 : 0.42), 0.08, 0.035), glass, { p: [id === "moon" ? -0.02 : 0, 0, 0.06] })];
  return towardsUs(
    merge([
      part(stud(0.42, 0.44, 0.06, 24), SPARK_PAINT.plate, { p: [0, 0, -0.07] }),
      part(torus(0.43, 0.028, 20, 3), COPPER.light, { p: [0, 0, -0.05] }),
      ...shape,
      ...(lit ? Array.from({ length: 8 }, (_, i) => ((i + 0.5) * Math.PI) / 4).map((angle) => part(at(box(0.13, 0.055, 0.03), { p: [0.565, 0, 0] }), glass, { r: [0, 0, angle] })) : []),
    ]),
  );
}

/** The spark itself: a small star with four points. */
export function buildSpark(): Geo {
  const points: Outline = Array.from({ length: 8 }, (_, i) => [Math.cos((i * Math.PI) / 4) * (i % 2 ? 0.1 : 0.24), Math.sin((i * Math.PI) / 4) * (i % 2 ? 0.1 : 0.24)] as const);
  return towardsUs(merge([part(extrude(flat(points, 1), 0.05, 0), SPARK_PAINT.spark), part(ball(0.11, 1), SPARK_PAINT.spark)]));
}

// ---------------------------------------------------------------------------
// The big switch
// ---------------------------------------------------------------------------

/** How long its lever is, from what it turns on, at nothing, up to the middle of its knob. */
export const LEVER_ARM = 0.72;

export function buildLever(): Geo {
  return towardsUs(
    merge([
      paint(rod([0, 0, 0], [0, LEVER_ARM, 0], 0.06, 8), STEEL.light),
      part(stud(0.13, 0.17, 0.16, 14), BRASS.mid),
      part(ball(0.17, 2), ENAMEL.red, { p: [0, LEVER_ARM, 0.02] }),
    ]),
  );
}

/** A round picture of a lamp as it is to be, one from its middle to its rim: lit, with rays, or dark. */
export function buildGoal(id: LampId, lit: boolean): Geo {
  const { plate, ink } = BADGE_PAINT.plain;
  const shapes = lit ? litSign(id) : LAMP_SIGNS[id].map((outline) => outline.map(([x, y]) => [x * 0.72, y * 0.72] as const));
  return merge([
    part(new THREE.CircleGeometry(1, 28).deleteAttribute("uv"), ink),
    part(new THREE.CircleGeometry(0.93, 28).deleteAttribute("uv"), plate, { p: [0, 0, 0.012] }),
    ...shapes.map((outline) => part(frontOf(extrude(flat(outline, 0.86), 0.01, 0, 1)), lit ? SPARK_PAINT.shine : SPARK_PAINT.dark, { p: [0, 0, 0.02] })),
  ]);
}
