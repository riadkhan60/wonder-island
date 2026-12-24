/**
 * The big cargo plane of Skylark Airfield, the trestle she rests on with her
 * middle, and the crates of Level Load. She is loaded from both her sides:
 * four holds on either half of her go right through her like the compartments
 * of a shelf, each as far from the next as the first is from her middle, with
 * the number of its step under it. Her wings are above them, and her engines
 * on top of her wings, so that nothing hides what is in her.
 *
 * She looks towards +z and stands level at nothing. In the game she tips about
 * the bar of the trestle, with everything that is in her.
 */
import * as THREE from "three";
import { clamp } from "@/game/core/math";
import type { PlaneEnd } from "@/game/logic/levelLoad";
import type { Point3 } from "@/game/world/types";
import { at, box, disc, extrude, merge, mirrored, paintFaces, part, rod, skin, turned, type Vec3 } from "../../lib/geometry";
import { flatGlyph } from "../../minigames/glyphs";
import { bar, type Geo, glazed, rail, smooth, type Writing } from "./kit";
import { PAINT, PLANES, WOOD } from "./palette";
import { buildPropeller, buildWing } from "./planes";

/** Her measures: how high her underside, the floor and the roof of her holds and her back are, half her width, how far one hold is from the next, how wide each is, and where the straight part of her body ends. */
export const FREIGHTER = { foot: 1.1, floor: 1.9, ceiling: 3.8, top: 4.35, halfWide: 1.25, step: 1.35, hold: 1.1, straight: 6.17 } as const;

/** Half a crate's edge, how far out of her middle it stands in a hold, near the side that Milo loads it from, and the colour of the sign on it. */
export const CRATE = { half: 0.45, out: 0.62, sign: "#fffdf5" } as const;

/** The number under a hold: how tall it is, and half the width of a stroke. */
export const HOLD_SIGN: Omit<Writing, "text"> = { size: 0.4, weight: 0.055 };

/** How far she tips for one step too many at one end, and how far she can come to rest at most: she sways a little further, and may not touch the ground. */
export const TILT = { step: (1.85 * Math.PI) / 180, most: (7.4 * Math.PI) / 180 } as const;

/** How far she is turned about the bar she rests on, as a turn about x. Her tail goes down when `tip` is above nothing, as the rules have it, and then her nose goes up. */
export const tiltFor = (tip: number): number => (tip === 0 ? 0 : -clamp(tip * TILT.step, -TILT.most, TILT.most));

/** The middle of a crate in the hold so many steps from her middle, standing on so many others. */
export const holdSpot = (end: PlaneEnd, step: number, level: number): Point3 => ({ x: CRATE.out, y: FREIGHTER.floor + CRATE.half * (1 + 2 * level), z: (end === "nose" ? 1 : -1) * step * FREIGHTER.step });

// ---------------------------------------------------------------------------
// Her body
// ---------------------------------------------------------------------------

/** How round her edges are, below and above. */
const ROUND = { below: 0.22, above: 0.5, steps: 4 } as const;

/** Corners of a round edge, from one angle to another. */
const curve = (x: number, y: number, radius: number, from: number, to: number): [number, number][] =>
  Array.from({ length: ROUND.steps + 1 }, (_, i) => {
    const angle = from + ((to - from) * i) / ROUND.steps;
    return [x + Math.cos(angle) * radius, y + Math.sin(angle) * radius];
  });

/** Her body cut across, seen from ahead: from the floor of her holds at +x round below to -x, and from their roof at -x over the top to +x. */
const { foot, floor, ceiling, top, halfWide, straight } = FREIGHTER;
const QUARTER = Math.PI / 2;
const BELLY: readonly [number, number][] = [
  [halfWide, floor],
  ...curve(halfWide - ROUND.below, foot + ROUND.below, ROUND.below, 0, -QUARTER),
  ...curve(ROUND.below - halfWide, foot + ROUND.below, ROUND.below, -QUARTER, -2 * QUARTER),
  [-halfWide, floor],
];
const BACK: readonly [number, number][] = [
  [-halfWide, ceiling],
  ...curve(ROUND.above - halfWide, top - ROUND.above, ROUND.above, 2 * QUARTER, QUARTER),
  ...curve(halfWide - ROUND.above, top - ROUND.above, ROUND.above, QUARTER, 0),
  [halfWide, ceiling],
];

const prism = (outline: readonly [number, number][], long: number): Geo => extrude(new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y))), long, 0);

/** The red line along her keel, up to so high. */
const KEEL = foot + ROUND.below;

/** Where the walls between her holds are: their middles along her, and how thick each is. */
const WALLS: readonly (readonly [z: number, thick: number])[] = [
  [0, 2 * (FREIGHTER.step - FREIGHTER.hold / 2)],
  ...[-1, 1].flatMap((side) => [
    ...[1.5, 2.5, 3.5].map((step) => [side * step * FREIGHTER.step, FREIGHTER.step - FREIGHTER.hold] as const),
    [side * (4 * FREIGHTER.step + FREIGHTER.hold / 2 + straight) * 0.5, straight - 4 * FREIGHTER.step - FREIGHTER.hold / 2] as const,
  ]),
];

/** The straight part of her: her belly with a wooden floor on it, her back, and the walls between them. */
function buildHull(): Geo[] {
  return [
    paintFaces(prism(BELLY, straight * 2), ({ y }) => (y > floor - 0.001 ? WOOD.light : y < KEEL ? PAINT.red : PAINT.cream)),
    paintFaces(prism(BACK, straight * 2), ({ y }) => (y < ceiling + 0.001 ? PAINT.creamDeep : y > top - ROUND.above * 0.75 ? PAINT.red : PAINT.cream)),
    // A wall is as pale as she is outside, and a little darker where it looks into a hold.
    ...WALLS.map(([z, thick]) => paintFaces(at(box(halfWide * 2, ceiling - floor, thick), { p: [0, (floor + ceiling) / 2, z] }), (middle) => (Math.abs(Math.abs(middle.z - z) - thick / 2) < 0.001 ? PAINT.creamDeep : PAINT.cream))),
  ];
}

/** Both ends of her are round: how long each is, and how high its tip. Her tail sweeps up. */
const NOSE = { long: 2, tip: 2.3 } as const;
const TAIL = { long: 2, tip: 3.75 } as const;
/** How high the glass of her windscreen begins, where she is as deep as in her middle. */
const SILL = 2.9;
/** Her outline cut across, all the way round, with a corner on either side where the windscreen begins. */
const LOOP: readonly [number, number][] = [...BELLY, [-halfWide, SILL], ...BACK, [halfWide, SILL], BELLY[0]];
/** The first and the last corner of the glass on that way round. */
const GLASS = { from: BELLY.length, to: BELLY.length + 1 + BACK.length } as const;

/** Her outline so far round one of her ends: at 0 where that begins, at 1 on its tip. */
function cut(end: 1 | -1, long: number, tip: number, share: number): Vec3[] {
  const middle = (foot + top) / 2;
  const turn = share * QUARTER;
  const size = Math.cos(turn) ** 0.85;
  const height = middle + (tip - middle) * Math.sin(turn) ** 2;
  return LOOP.map(([x, y]) => [x * size, height + (y - middle) * size, end * (straight + Math.sin(turn) * long)]);
}

/** Her nose: a red tip, and over it the glass her pilot looks out of, that goes from one side of her over the top to the other, in a navy frame. */
function buildNose(): Geo[] {
  const at = (share: number) => cut(1, NOSE.long, NOSE.tip, share);
  const [back, middle, front] = [0.26, 0.44, 0.62].map(at);
  const skinned = (shares: readonly number[], colourAt: (middle: THREE.Vector3) => string) => paintFaces(smooth(skin(shares.map(at))), colourAt);
  const hull = ({ y }: { y: number }) => (y < KEEL ? PAINT.red : PAINT.cream);
  const line = (points: readonly Vec3[], radius: number) => points.slice(1).map((p, i) => rail(points[i], p, radius, PAINT.navy));
  return [
    skinned([0, 0.13, 0.26], hull),
    // The windscreen, a hair's breadth proud of her, and what is under it.
    glazed(smooth(skin([back, middle, front].map((row) => row.slice(GLASS.from, GLASS.to + 1))))),
    ...[[0, GLASS.from + 1], [GLASS.to, LOOP.length]].map(([from, to]) => paintFaces(smooth(skin([back, middle, front].map((row) => row.slice(from, to)))), hull)),
    skinned([0.62, 0.78, 0.9, 0.97, 1], () => PAINT.red),
    ...[back, front].flatMap((row) => line(row.slice(GLASS.from, GLASS.to + 1), 0.05)),
    ...[GLASS.from, GLASS.from + 3, GLASS.to - 3, GLASS.to].flatMap((i) => line([back[i], middle[i], front[i]], 0.045)),
  ];
}

/** Her tail, that sweeps up, with a tall fin on it and a little wing at the top of that. */
function buildTail(): Geo[] {
  const outline = [[-5.85, 4.2], [-6.85, 5.95], [-8, 5.95], [-7.7, 4.1], [-7.6, 3.7], [-6.5, 3.7]] as const;
  // Drawn with her nose to the left, as one sees her from the south, and turned to look along her.
  const fin = extrude(new THREE.Shape(outline.map(([z, y]) => new THREE.Vector2(-z, y))), 0.16, 0.05).rotateY(QUARTER);
  const stabiliser = buildWing({ reach: 2.2, root: 1.05, end: 0.75, front: -6.85, back: 0.3, thick: 0.14, round: 0.5 }, 5.95, 0.05, [PAINT.cream, PAINT.cream, PAINT.red], [0.01, 0.4, 0.72, 0.721, 0.88, 0.97, 1]);
  return [
    paintFaces(smooth(skin([0, 0.18, 0.36, 0.54, 0.72, 0.88, 0.97, 1].map((share) => cut(-1, TAIL.long, TAIL.tip, share)), true)), ({ y }) => (y < KEEL ? PAINT.red : PAINT.cream)),
    paintFaces(fin, ({ y }) => (y > 5.05 && y < 5.5 ? PAINT.white : PAINT.red)),
    stabiliser,
    mirrored(stabiliser),
  ];
}

// ---------------------------------------------------------------------------
// Wings, engines and signs
// ---------------------------------------------------------------------------

/** Her engines: how far out on her wings, how high and how far ahead their middles are, and how big their propellers are beside those of the little planes. */
const ENGINE = { x: 2.55, y: 4.86, z: 0.1, fat: 0.4, propeller: 1.25 } as const;

/** Her wings, for whoever comes down on them: how far out they reach, half how deep they are, how high their tops are, and how thick they are. */
export const FREIGHTER_WINGS = { reach: 6.2, halfDeep: 0.85, top: 4.66, thick: 0.3 } as const;

function buildWings(): Geo[] {
  const wing = buildWing({ reach: FREIGHTER_WINGS.reach, root: 2, end: 1.45, front: 1, back: 0.2, thick: 0.34, round: 0.9 }, 4.42, 0.22, [PAINT.cream, PAINT.white, PAINT.red], [0.01, 0.5, 0.8, 0.82, 0.9, 0.97, 1]);
  const { x, y, z, fat, propeller } = ENGINE;
  const pod = turned([[0.02, -1], [fat * 0.7, -0.72], [fat, -0.1], [fat * 0.94, 0.62], [fat * 0.6, 0.82], [0.02, 0.86]], 12).rotateX(QUARTER);
  return [
    wing,
    mirrored(wing),
    ...[-1, 1].flatMap((side) => [
      paintFaces(at(pod.clone(), { p: [side * x, y, z] }), (middle) => (middle.z > z + 0.6 ? PAINT.navy : PAINT.red)),
      part(rod([side * x, 4.4, z], [side * x, y, z], 0.2, 8), PAINT.cream),
      // The propellers rest, for she never flies: she is loaded all day long.
      at(buildPropeller(), { p: [side * x, y, z + 0.92], s: [propeller, propeller, propeller] }),
    ]),
  ];
}

/** A paper plane on its way up, and the fold in it: what she has for a sign. */
const PAPER_PLANE = { whole: [[-0.42, 0.02], [0.44, 0.36], [0.14, -0.4], [0, -0.08]], fold: [[0.44, 0.36], [0, -0.08], [0.02, -0.3], [0.1, -0.16]] } as const;
const drawn = (points: readonly (readonly [number, number])[]) => new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));

/** What is painted on the side that looks along `side`: a frame round every hold, its number under it, and her sign in her middle. */
function buildSide(side: 1 | -1): Geo[] {
  /** Something drawn looking along +z, put on that side of her. */
  const on = (parts: Geo[], y: number, z: number, off: number) => parts.map((g) => at(g, { p: [side * (halfWide + off), y, z], r: [0, side * QUARTER, 0] }));
  const [half, high, edge] = [FREIGHTER.hold / 2, (ceiling - floor) / 2, 0.07];
  const frame = () => [
    ...[-1, 1].map((end) => part(box(edge, high * 2 + edge * 2, 0.06), PAINT.navy, { p: [end * (half + edge / 2), 0, 0] })),
    ...[-1, 1].map((end) => part(box(half * 2, edge, 0.06), PAINT.navy, { p: [0, end * (high + edge / 2), 0] })),
  ];
  const sign = [
    part(disc(0.64, 20).rotateX(QUARTER), PAINT.navy),
    part(disc(0.57, 20).rotateX(QUARTER), PAINT.sky, { p: [0, 0, 0.01] }),
    part(flat(drawn(PAPER_PLANE.whole)), PAINT.white, { p: [0, 0, 0.02] }),
    part(flat(drawn(PAPER_PLANE.fold)), "#c9dcf0", { p: [0, 0, 0.03] }),
  ];
  return [
    ...(["nose", "tail"] as const).flatMap((end) =>
      [1, 2, 3, 4].flatMap((step) => {
        const { z } = holdSpot(end, step, 0);
        const number = flatGlyph(String(step), HOLD_SIGN.size, HOLD_SIGN.weight).rotateX(QUARTER);
        return [...on(frame(), (floor + ceiling) / 2, z, 0.02), ...on([part(number, PAINT.ink)], (KEEL + floor) / 2, z, 0.012)];
      }),
    ),
    ...on(sign, (floor + ceiling) / 2, 0, 0.012),
  ];
}

/** A flat shape that looks along +z. */
function flat(shape: THREE.Shape): Geo {
  const face = new THREE.ShapeGeometry(shape, 4);
  face.deleteAttribute("uv");
  return face;
}

export const buildFreighter = (): Geo => merge([...buildHull(), ...buildNose(), ...buildTail(), ...buildWings(), ...buildSide(1), ...buildSide(-1)]);

/** How broad the frame round a hold that is picked out or lit is, and how far it reaches into her side and out of it. */
const MARK = { broad: 0.17, under: 0.05, out: 0.12 } as const;

/** A frame round a hold and the number under it, on the side of her that looks along +x: the middle of the hold at z 0, and as high as it is in her. */
export function buildHoldFrame(colour: string): Geo {
  const [half, low, high] = [FREIGHTER.hold / 2, (foot + floor) / 2 - HOLD_SIGN.size / 2 - 0.05, ceiling];
  const { broad, under, out } = MARK;
  const [thick, x] = [under + out, halfWide + (out - under) / 2];
  return merge([
    ...[-1, 1].map((end) => part(box(thick, high - low + broad * 2, broad), colour, { p: [x, (low + high) / 2, end * (half + broad / 2)] })),
    ...[low - broad / 2, high + broad / 2].map((y) => part(box(thick, broad, half * 2), colour, { p: [x, y, 0] })),
  ]);
}

/** What she rests on: two wooden frames, one below either side of her, with a round bar across them that she tips on. */
export function buildTrestle(): Geo {
  const [bearing, spread, side] = [0.1, 0.72, 0.85];
  const high = foot - bearing;
  return merge([
    part(rod([-side - 0.3, high, 0], [side + 0.3, high, 0], bearing, 10), PAINT.navy),
    ...[-1, 1].flatMap((x) => [
      ...[-1, 1].map((z) => part(box(0.16, 1.24, 0.16), WOOD.mid, { p: [x * side, high / 2 - 0.06, (z * spread) / 2], r: [-z * Math.atan2(spread, high), 0, 0] })),
      bar([x * side, 0.36, -spread * 0.72], [x * side, 0.36, spread * 0.72], 0.055, WOOD.dark),
    ]),
    ...[-1, 1].map((z) => bar([-side, 0.36, z * spread * 0.66], [side, 0.36, z * spread * 0.66], 0.055, WOOD.dark)),
  ]);
}

// ---------------------------------------------------------------------------
// The crates
// ---------------------------------------------------------------------------

export type Loader = "milo" | "rufus";

/** What the crates are painted: Rufus's as his plane is, and Milo's blue. */
export const CRATE_PAINTS: Readonly<Record<Loader, { wood: string; edge: string }>> = {
  milo: { wood: PAINT.sky, edge: PAINT.skyDeep },
  rufus: { wood: PLANES.rufus.color, edge: "#c8640c" },
};

/** The sign on a crate, seen from ahead: a rabbit's head with its two long ears, or a rhino's horn. */
function crateSign(whose: Loader): THREE.Shape[] {
  if (whose === "rufus") return [new THREE.Shape([[-0.24, -0.2], [0.25, -0.2], [0.2, -0.02], [0.13, 0.1], [0.02, 0.2], [-0.13, 0.27], [-0.05, 0.12], [-0.08, -0.02], [-0.16, -0.12]].map(([x, y]) => new THREE.Vector2(x, y)))];
  const oval = (x: number, y: number, wide: number, high: number, lean: number) =>
    new THREE.Shape(Array.from({ length: 12 }, (_, i) => {
      const [u, v] = [Math.cos((i / 12) * Math.PI * 2) * wide, Math.sin((i / 12) * Math.PI * 2) * high];
      return new THREE.Vector2(x + u * Math.cos(lean) - v * Math.sin(lean), y + u * Math.sin(lean) + v * Math.cos(lean));
    }));
  return [oval(0, -0.11, 0.17, 0.14, 0), oval(-0.085, 0.13, 0.055, 0.15, 0.16), oval(0.085, 0.13, 0.055, 0.15, -0.16)];
}

/** A crate, its middle at nothing: battens along its edges, and the sign of whoever it belongs to on the two sides that are seen in the plane. */
export function buildCrate(whose: Loader): Geo {
  const { half } = CRATE;
  const { wood, edge } = CRATE_PAINTS[whose];
  const [thick, inset] = [0.1, 0.03];
  const inner = half - inset;
  /** Two battens up and two across, on the side that looks along +z before it is turned. */
  const battens = () => [
    ...[-1, 1].map((x) => part(box(thick, half * 2, inset), edge, { p: [x * (half - thick / 2), 0, half - inset / 2] })),
    ...[-1, 1].map((y) => part(box(half * 2 - thick * 2, thick, inset), edge, { p: [0, y * (half - thick / 2), half - inset / 2] })),
  ];
  const sides: Vec3[] = [[0, 0, 0], [0, QUARTER, 0], [0, 2 * QUARTER, 0], [0, -QUARTER, 0], [-QUARTER, 0, 0]];
  return merge([
    part(box(inner * 2, inner * 2, inner * 2), wood),
    // Its foot, which nobody sees, is plain.
    part(box(half * 2, 0.04, half * 2), edge, { p: [0, 0.02 - half, 0] }),
    ...sides.flatMap((r) => battens().map((g) => at(g, { r }))),
    ...[-1, 1].flatMap((side) => crateSign(whose).map((shape) => at(part(flat(shape), CRATE.sign, { p: [0, 0, inner + 0.008] }), { r: [0, side * QUARTER, 0] }))),
  ]);
}
