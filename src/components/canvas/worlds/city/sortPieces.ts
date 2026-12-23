/**
 * What Pascal's Sorting Machine is played with: the things that come along
 * the belt, a ball, a block and one that comes to a point, each in the colour
 * it is given, with its stripes or its spots, and its bow; the pictures on
 * the sign; the lever; and the bench itself, with its belt, its two boxes and
 * the face between them, which stands before the Sorting House for good.
 *
 * A thing is one across, stands on the ground at nothing and looks south
 * (+z), towards the child, and so does every picture. The bench is measured
 * as `SORTER` has it, from the ground under its gate.
 */
import * as THREE from "three";
import type { SortCoat, SortFeature, SortShape } from "@/game/logic/sortMachine";
import { SORTING } from "@/game/logic/sortMachine";
import { SORT_BELT } from "@/game/world/city/sites";
import { featureSign, NOT_SIGN, PLUS_SIGN, QUESTION_SIGN, type Outline } from "@/game/world/city/signs";
import { ball, box, cylinder, disc, extrude, merge, paint, part, rod, sheet, skin, softBox, torus, turned, turnTo, type Vec3 } from "../../lib/geometry";
import { frontOf, towardsUs, withoutBack, type Geo } from "./kit";
import { BRASS, COPPER, SORT_PAINT } from "./palette";
import { SORTER, sorterSpot, thingSpot } from "./play";

const TO_SOUTH: Vec3 = [Math.PI / 2, 0, 0];
const UP = new THREE.Vector3(0, 1, 0);
const flat = (outline: Outline, size: number, up = 0) => new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x * size, (y + up) * size)));

// ---------------------------------------------------------------------------
// The things on the belt
// ---------------------------------------------------------------------------

/** Half of the block, and the cut corner of it. */
const BLOCK = { half: 0.46, corner: 0.09 } as const;
/** The side of the one that comes to a point: how far out it is at a height. */
const SLOPE = { foot: 0.13, from: 0.46, tip: 1, to: 0.035 } as const;
const slopeAt = (y: number) => SLOPE.from - ((SLOPE.from - SLOPE.to) * (y - SLOPE.foot)) / (SLOPE.tip - SLOPE.foot);

/** The body of a thing, white, for its colour. */
export function buildToy(shape: SortShape): Geo {
  if (shape === "round") return part(ball(0.5, 3), "#ffffff", { p: [0, 0.5, 0] });
  if (shape === "square") return part(softBox(BLOCK.half * 2, BLOCK.half * 2, BLOCK.half * 2, BLOCK.corner, 1), "#ffffff", { p: [0, BLOCK.half, 0] });
  return paint(turned([[0, 0], [0.43, 0], [0.48, 0.05], [SLOPE.from, SLOPE.foot], [SLOPE.to, SLOPE.tip], [0, 1.03]], 20), "#ffffff");
}

/** How far a coat lies over what it is on. */
const PROUD = 0.012;

/** Three stripes right round it, from one height to another. */
const STRIPES: Readonly<Record<SortShape, () => Geo[]>> = {
  round: () => [[-50, -28], [-9, 11], [31, 54]].map(([from, to]) => turned([from, (from + to) / 2, to].map((degrees) => (degrees * Math.PI) / 180).map((a) => [Math.cos(a) * (0.5 + PROUD), 0.5 + Math.sin(a) * (0.5 + PROUD)] as const), 20)),
  square: () =>
    [[0.1, 0.24], [0.4, 0.54], [0.7, 0.84]].map(([from, to]) => {
      const [far, near] = [BLOCK.half + PROUD, BLOCK.half - BLOCK.corner + PROUD];
      const round = ([[far, near], [near, far], [-near, far], [-far, near], [-far, -near], [-near, -far], [near, -far], [far, -near], [far, near]] as const).map(([x, z]) => [x, z] as const);
      return skin([round.map(([x, z]): Vec3 => [x, from, z]), round.map(([x, z]): Vec3 => [x, to, z])]);
    }),
  pointed: () => [[0.18, 0.33], [0.46, 0.6], [0.73, 0.85]].map(([from, to]) => turned([[slopeAt(from) + PROUD, from], [slopeAt(to) + PROUD, to]], 20)),
};

/** A round patch with its middle at a place, against a side that looks that way. */
const spot = (at: THREE.Vector3, looks: THREE.Vector3, radius: number, sides = 8) => ({ p: at.addScaledVector(looks, PROUD * 0.6).toArray() as Vec3, r: turnTo(looks, UP), disc: disc(radius, sides) });

/** Spots strewn over it on every side, of more than one size and in no order. */
const SPOTS: Readonly<Record<SortShape, () => ReturnType<typeof spot>[]>> = {
  round: () =>
    Array.from({ length: 15 }, (_, i) => {
      const y = 1 - (2 * (i + 0.5)) / 15;
      const angle = i * 2.39996;
      const looks = new THREE.Vector3(Math.cos(angle) * Math.sqrt(1 - y * y), y, Math.sin(angle) * Math.sqrt(1 - y * y));
      return spot(looks.clone().multiplyScalar(0.5).add(new THREE.Vector3(0, 0.5, 0)), looks, i % 3 === 0 ? 0.14 : 0.12);
    }),
  square: () => {
    const strewn = [[-0.28, 0.26, 0.1], [0.08, 0.3, 0.075], [0.3, 0.09, 0.1], [-0.07, 0.0, 0.1], [-0.31, -0.13, 0.075], [0.16, -0.25, 0.1], [-0.15, -0.32, 0.08]] as const;
    return [0, 1, 2, 3].flatMap((side) => strewn.map(([x, y, radius]) => spot(new THREE.Vector3(x, y + BLOCK.half, BLOCK.half).applyAxisAngle(UP, (side * Math.PI) / 2), new THREE.Vector3(0, 0, 1).applyAxisAngle(UP, (side * Math.PI) / 2), radius)))
      .concat(strewn.map(([x, z, radius]) => spot(new THREE.Vector3(x, BLOCK.half * 2, z), UP.clone(), radius)));
  },
  pointed: () =>
    ([[0.24, 6, 0.108, 0.3], [0.49, 5, 0.09, 0.75], [0.74, 4, 0.066, 0.1]] as const).flatMap(([y, many, radius, off]) =>
      Array.from({ length: many }, (_, i) => off + (i * Math.PI * 2) / many).map((angle) => {
        const lean = Math.atan((SLOPE.from - SLOPE.to) / (SLOPE.tip - SLOPE.foot));
        const looks = new THREE.Vector3(Math.sin(angle) * Math.cos(lean), Math.sin(lean), Math.cos(angle) * Math.cos(lean));
        return spot(new THREE.Vector3(Math.sin(angle) * slopeAt(y), y, Math.cos(angle) * slopeAt(y)), looks, radius, 9);
      }),
    ),
};

/** The stripes or the spots of a thing, laid over its body. */
export function buildCoat(shape: SortShape, coat: Exclude<SortCoat, "plain">): Geo {
  if (coat === "striped") return merge(STRIPES[shape]().map((band) => paint(band, SORT_PAINT.coat)));
  return merge(SPOTS[shape]().map(({ p, r, disc: patch }) => part(patch, SORT_PAINT.coat, { p, r })));
}

/** The knot of the bow in its picture, and how much smaller it is made for the bow to be one across. */
const KNOT = 0.15;
const BOW = 0.5 / 0.93;
/** A bow, one across, its knot at nothing: the loops of its picture, with shorter ends. */
export function buildToyBow(): Geo {
  const [loop, other] = featureSign("bow").ink;
  const end: Outline = [[0.2, -0.42], [0.32, -0.26], [0.52, -0.3], [0.16, 0.12], [0.02, 0.08]];
  const mirrored = end.map(([x, y]) => [-x, y] as const).reverse();
  return merge([
    ...[loop, other].map((outline) => part(extrude(flat(outline, BOW * 0.94, -KNOT), 0.06, 0.03, 1), SORT_PAINT.bow)),
    ...[end, mirrored].map((outline) => part(extrude(flat(outline, BOW, -KNOT), 0.05, 0), SORT_PAINT.bowKnot)),
    part(ball(0.12, 1), SORT_PAINT.bowKnot, { p: [0, 0, 0.02], s: [1, 1, 0.8] }),
  ]);
}
/** Where the bow is on a thing one across, and how far it leans back: on top, or under the tip. */
export const BOW_AT: Readonly<Record<SortShape, { y: number; z: number; lean: number }>> = {
  round: { y: 1.1, z: 0.08, lean: 0.3 },
  square: { y: 1.05, z: 0.16, lean: 0.3 },
  pointed: { y: 0.6, z: slopeAt(0.6) + 0.1, lean: 0.45 },
};
/** How wide a bow is: on a small thing it is nearly as wide as that. */
export const BOW_WIDE = { big: 0.52, small: 0.36 } as const;

// ---------------------------------------------------------------------------
// The sign, and what moves
// ---------------------------------------------------------------------------

/** How far the pictures are before the sign, and what is laid over them. */
export const SIGN_OFF = { picture: 0.012, no: 0.03 } as const;

/** A picture one across, as thin as paint. */
const picture = (outlines: readonly Outline[], colour: string): Geo[] => outlines.map((outline) => part(frontOf(extrude(flat(outline, 0.5), 0.01, 0)), colour, { p: [0, 0, -0.005] }));

/** What a rule goes by, in ink, and paler what is there to tell it by. */
export function buildFeature(feature: SortFeature): Geo {
  const { ink, pale } = featureSign(feature);
  return merge([...picture(ink, SORT_PAINT.ink), ...picture(pale, SORT_PAINT.pale)]);
}
export const buildNotSign = (): Geo => merge(picture(NOT_SIGN, SORT_PAINT.no));
export const buildPlusSign = (): Geo => merge(picture(PLUS_SIGN, SORT_PAINT.ink));
/** What the sign says while the machine keeps its rule to itself. */
export const buildAskSign = (): Geo => merge(picture(QUESTION_SIGN, SORT_PAINT.ink));

/** One of the bars across the belt, which show that it moves. Its top is at nothing. */
export const buildSlat = (): Geo => part(box(0.06, 0.016, SORTER.belt.half * 2 - 0.14), SORT_PAINT.slat, { p: [0, -0.008, 0] });

/** What the machine looks with, before either eye. */
export const buildPupil = (): Geo =>
  towardsUs(merge([part(cylinder(0.07, 0.078, 0.03, 16).rotateX(Math.PI / 2), SORT_PAINT.pupil), part(cylinder(0.024, 0.024, 0.02, 8).rotateX(Math.PI / 2), "#ffffff", { p: [0.026, 0.03, 0.012] })]));

/** The lever, upright, from what it turns on. */
export const buildSortLever = (): Geo =>
  merge([
    paint(rod([0, 0, 0], [0, SORTER.lever.long, 0], 0.045, 7), COPPER.light),
    part(ball(0.13, 1), SORT_PAINT.no, { p: [0, SORTER.lever.long, 0] }),
    part(cylinder(0.1, 0.1, 0.24, 10), BRASS.mid, { r: TO_SOUTH }),
  ]);

// ---------------------------------------------------------------------------
// The bench
// ---------------------------------------------------------------------------

/** A chute as one sees it from its end: how far to either side its floor and the edges of its two sides are, and how high those stand. */
const CHUTE = [[-0.3, 0.13], [-0.25, 0], [0.25, 0], [0.3, 0.13]] as const;
/** The chute from the belt's edge up to the near corner of a box, in the colour of that box: the way that things take, a little lower. `side` is -1 for the left one and 1 for the right. */
export function buildRamp(side: 1 | -1): Geo {
  const origin = sorterSpot(0, 0, 0);
  const steps = 7;
  const [first, last] = [0.29, SORTING.reach];
  const middles = Array.from({ length: steps }, (_, i) => {
    const p = thingSpot({ on: "way", at: first + ((last - first) * i) / (steps - 1), yes: side < 0 }, 0);
    return new THREE.Vector3(p.x - origin.x, p.y - origin.y - 0.025, p.z - origin.z);
  });
  const rows = middles.map((middle, i) => {
    const along = middles[Math.min(steps - 1, i + 1)].clone().sub(middles[Math.max(0, i - 1)]);
    const across = new THREE.Vector3(-along.z, 0, along.x).normalize();
    return CHUTE.map(([out, up]) => middle.clone().addScaledVector(across, out).add(new THREE.Vector3(0, up, 0)).toArray() as Vec3);
  });
  return paint(sheet(rows, "each"), side < 0 ? SORT_PAINT.boxes.yes : SORT_PAINT.boxes.no);
}

/** One of the two boxes: a front in its own colour, two broad steps inside, and a low rim. */
function sortBox(side: 1 | -1): Geo[] {
  const { out, half, front, end, rows } = SORTER.box;
  const colour = side < 0 ? SORT_PAINT.boxes.yes : SORT_PAINT.boxes.no;
  const step = (rows[0].back + rows[1].back) / 2;
  const [near, far] = [rows[0].up + 0.12, rows[1].up + 0.12];
  const x = side * out;
  return [
    part(box(half * 2, rows[0].up - 0.02, end - front), colour, { p: [x, rows[0].up / 2 - 0.01, -(front + end) / 2] }),
    part(box(half * 2 - 0.1, 0.06, step - front), SORT_PAINT.inside, { p: [x, rows[0].up - 0.03, -(front + step) / 2] }),
    part(box(half * 2 - 0.1, 0.2, end - step), SORT_PAINT.inside, { p: [x, rows[1].up - 0.1, -(step + end) / 2] }),
    // The rim: along the front, up either side in two steps, and along the back.
    part(box(half * 2, near - rows[0].up + 0.06, 0.07), colour, { p: [x, (near + rows[0].up - 0.06) / 2, -front - 0.035] }),
    ...[-1, 1].flatMap((edge) => [
      part(box(0.07, near - rows[0].up + 0.06, step - front), colour, { p: [x + edge * (half - 0.035), (near + rows[0].up - 0.06) / 2, -(front + step) / 2] }),
      part(box(0.07, far - rows[0].up + 0.06, end - step), colour, { p: [x + edge * (half - 0.035), (far + rows[0].up - 0.06) / 2, -(step + end) / 2] }),
    ]),
    part(box(half * 2, far - rows[0].up + 0.06, 0.07), colour, { p: [x, (far + rows[0].up - 0.06) / 2, -end + 0.035] }),
  ];
}

/** The bench as it stands before the Sorting House, but for what moves on it. */
export function buildSorter(): Geo {
  const { belt, sign, lever, face } = SORTER;
  const [west, east] = [-0.5, SORT_BELT.from - SORT_BELT.gate + 0.5];
  const [long, middle] = [east - west, (east + west) / 2];
  const top = sign.up + sign.high;
  return merge([
    // The belt on its legs, between two rails, with a roller at either end and the round plate of the gate.
    part(box(long, 0.04, belt.half * 2 - 0.08), SORT_PAINT.belt, { p: [middle, belt.up - 0.036, 0] }),
    ...[-1, 1].map((side) => part(box(long, 0.2, 0.07), COPPER.mid, { p: [middle, belt.up - 0.085, side * (belt.half - 0.035)] })),
    ...[west, east].map((x) => part(cylinder(0.1, 0.1, belt.half * 2 + 0.06, 12), BRASS.mid, { p: [x, belt.up - 0.1, 0], r: TO_SOUTH })),
    ...[west + 0.35, middle, east - 0.35].map((x) => part(box(0.16, belt.up - 0.1, belt.half * 2 - 0.16), COPPER.dark, { p: [x, (belt.up - 0.1) / 2, 0] })),
    part(cylinder(0.41, 0.43, 0.05, 22), BRASS.light, { p: [0, belt.up - 0.025, 0] }),
    ...sortBox(-1),
    ...sortBox(1),
    buildRamp(-1),
    buildRamp(1),
    // Between the boxes the machine itself: a body, and a head with two round eyes, a smile, and a little lamp on top.
    part(softBox(0.7, 1.24, 0.9, 0.12, 1), SORT_PAINT.body, { p: [0, 0.62, -face.back - 0.5] }),
    part(softBox(0.8, 0.74, 0.74, 0.2, 2), SORT_PAINT.head, { p: [0, face.up, -face.back - 0.4] }),
    ...[-1, 1].flatMap((side) => [
      part(withoutBack(cylinder(0.165, 0.175, 0.07, 18).rotateX(Math.PI / 2)), COPPER.dark, { p: [side * face.apart, face.up + 0.04, -face.back - 0.03] }),
      part(withoutBack(cylinder(0.135, 0.135, 0.05, 18).rotateX(Math.PI / 2)), SORT_PAINT.eye, { p: [side * face.apart, face.up + 0.04, -face.back + 0.005] }),
      part(cylinder(0.1, 0.12, 0.08, 10), COPPER.mid, { p: [side * 0.4, face.up, -face.back - 0.4], r: [0, 0, Math.PI / 2] }),
    ]),
    part(torus(0.11, 0.02, 10, 4, Math.PI), SORT_PAINT.pupil, { p: [0, face.up - 0.18, -face.back - 0.025], r: [0, 0, Math.PI] }),
    part(cylinder(0.05, 0.07, 0.2, 8), COPPER.mid, { p: [0, face.up + 0.44, -face.back - 0.4] }),
    part(ball(0.11, 1), BRASS.light, { p: [0, face.up + 0.58, -face.back - 0.4] }),
    // The sign with the rule, on a board that goes down to the ground behind the left box.
    part(box(sign.half * 2 + 0.16, top + 0.08, 0.12), COPPER.mid, { p: [-sign.out, (top + 0.08) / 2, -sign.back - 0.09] }),
    part(box(sign.half * 2, sign.high * 2, 0.06), SORT_PAINT.sign, { p: [-sign.out, sign.up, -sign.back - 0.03] }),
    // The lever's box, before the left one.
    part(softBox(1.24, lever.up - 0.02, 0.68, 0.06, 1), SORT_PAINT.bench, { p: [-lever.out, (lever.up - 0.02) / 2, 0] }),
    part(box(0.94, 0.03, 0.14), SORT_PAINT.pupil, { p: [-lever.out, lever.up - 0.015, 0] }),
    ...[-0.36, 0.36].map((x) => part(withoutBack(cylinder(0.14, 0.15, 0.05, 14).rotateX(Math.PI / 2)), BRASS.mid, { p: [-lever.out + x, 0.3, 0.35] })),
  ]);
}
