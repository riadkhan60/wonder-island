/**
 * The big pinwheels of Skylark Airfield, taller than Milo's ears: a wheel of
 * four paper sails on a white pole with a red band wound round it, in a
 * flowerpot. Ivy has grown up the pole and over the wheel, and holds it until
 * Milo helps. The wheel is there all along (see pinwheel for how it turns);
 * only the ivy goes.
 */
import * as THREE from "three";
import { ball, cylinder, disc, merge, paint, part, skin, tube, turned, twoSided, type Triangle, type Vec3 } from "../lib/geometry";
import { PAINT } from "../worlds/airfield/palette";
import { onThePole, PINWHEEL } from "./pinwheel";

const { cos, PI, sin } = Math;
type Geo = THREE.BufferGeometry;

/** How round the fold of a sail is. */
const ROUND = PINWHEEL.reach * 0.1;
/** How much of the paper lies flat behind before the fold begins, and as much again in front after it. */
const FLAT = (PINWHEEL.reach - PI * ROUND) / 2;

export const SAIL = {
  /** The paper that does not take its place's colour. */
  plain: "#fffaf0",
  cap: PAINT.red,
  /** How far the corner that is folded to the middle lies in front of the rest, and how far the fold stands out from the row of its tip. */
  deep: ROUND * 2,
  pocket: FLAT + ROUND,
  /** Which way the first tip points while the wheel stands still. */
  rest: 0.32,
} as const;

/** The pole and the flowerpot it stands in. */
export const POLE = { white: "#fdfdfa", band: PAINT.red, pot: "#c26a42", rim: "#e08e63", soil: "#7a583d", pebble: "#ded6c8" } as const;

export const IVY = { leaf: "#2f8745", young: "#4ea24c", stem: "#5d6b35" } as const;

/** How many flat strips make the round of a fold. */
const STRIPS = 4;

/**
 * One sail, its tip along `tip`. It is a quarter of a square of paper, cut
 * from its corner nearly to the middle. One of its two corners stays where it
 * is, and is the tip; the other is curled over and pinned to the hub. So the
 * paper lies flat for a while, goes round in a fold, and comes back.
 */
function sail(tip: number, tintedInFront: boolean): Geo[] {
  // Across the fold, the way the wheel turns, and along it.
  const across = (x: number, along: number, z: number): Vec3 => [sin(tip) * x + cos(tip) * along, -cos(tip) * x + sin(tip) * along, z];
  /** Where the paper is, so far from the row of the tip along the paper. */
  const at = (s: number): [x: number, z: number] => {
    if (s <= FLAT) return [s, 0];
    const round = (s - FLAT) / ROUND;
    return round < PI ? [FLAT + ROUND * sin(round), ROUND * (1 - cos(round))] : [FLAT - (s - FLAT - PI * ROUND), SAIL.deep];
  };
  const steps = [0, FLAT, ...Array.from({ length: STRIPS }, (_, i) => FLAT + ((i + 1) / STRIPS) * PI * ROUND), PINWHEEL.reach];
  const rows = steps.map((s) => {
    const [x, z] = at(s);
    return [across(x, 0, z), across(x, PINWHEEL.reach - s, z)];
  });
  // The side of the paper that looks forwards where it lies flat behind, and the other, which shows in front once it is folded.
  // The colours change about where it folds, so both are to be seen from behind as well.
  const flat = rows.slice(0, 2);
  const folded = rows.slice(1);
  const own = (geometry: Geo) => paint(geometry, "#ffffff", 1);
  const plain = (geometry: Geo) => paint(geometry, SAIL.plain);
  const [first, second] = tintedInFront ? [own, plain] : [plain, own];
  return [first(skin(flat)), first(skin(flat, true)), first(skin(folded)), second(skin(folded, true))];
}

/** The wheel on its pole, not yet turned: four sails, by turns in the colour of their place and plain, and a red cap that pins them. */
export function buildWheel(): Geo {
  const { deep, rest } = SAIL;
  return onThePole(
    merge([
      ...[0, 1, 2, 3].flatMap((k) => sail(rest + (k * PI) / 2, k % 2 === 0)),
      part(cylinder(0.1, 0.12, 0.05, 10), SAIL.cap, { p: [0, 0, deep + 0.02], r: [PI / 2, 0, 0] }),
      part(ball(0.085, 1), SAIL.cap, { p: [0, 0, deep + 0.045], s: [1, 1, 0.6] }),
      // The axle it goes round, back into the pole, and a washer behind the paper.
      part(cylinder(0.024, 0.024, deep + 0.2, 6), PAINT.metal, { p: [0, 0, (deep - 0.2) / 2], r: [PI / 2, 0, 0] }),
      part(cylinder(0.06, 0.06, 0.03, 8), PAINT.metal, { p: [0, 0, -0.025], r: [PI / 2, 0, 0] }),
    ]),
  );
}

/** How thick the pole is at a height. */
const poleAt = (y: number) => 0.058 - 0.014 * (y / PINWHEEL.axle);
const POLE_TOP = PINWHEEL.axle + 0.04;

/** What is always there: the flowerpot, the pole and its band. */
export function buildPole(): Geo {
  const [turns, around] = [5, 8];
  const [from, to, high] = [0.42, POLE_TOP - 0.24, 0.15];
  const band = Array.from({ length: turns * around + 1 }, (_, i) => {
    const angle = (i / around) * PI * 2;
    const y = from + (i / (turns * around)) * (to - from);
    const edge = (at: number): Vec3 => [cos(angle) * (poleAt(at) + 0.006), at, sin(angle) * (poleAt(at) + 0.006)];
    return [edge(y), edge(y + high)];
  });
  return merge([
    paint(turned([[0.2, -0.06], [0.285, 0.24], [0.27, 0.24]], 14), POLE.pot),
    paint(turned([[0.285, 0.2], [0.32, 0.2], [0.33, 0.3], [0.275, 0.3], [0.265, 0.22]], 14), POLE.rim),
    part(disc(0.275, 12), POLE.soil, { p: [0, 0.245, 0] }),
    ...[0.5, 2.3, 3.9, 5.3].map((angle, i) => part(ball(0.05 + (i % 2) * 0.012, 0), POLE.pebble, { p: [cos(angle) * 0.18, 0.255, sin(angle) * 0.18], s: [1, 0.7, 1] })),
    paint(turned([[poleAt(0.2), 0.2], [poleAt(1.3), 1.3], [poleAt(POLE_TOP), POLE_TOP], [0, POLE_TOP + 0.025]], 8), POLE.white),
    paint(skin(band, true), POLE.band),
  ]);
}

/** A leaf shaped like a heart, its stalk at the origin and its tip along +y, facing +z, folded a little along the middle. One long. */
const LEAF: readonly (readonly [number, number])[] = [[0.3, -0.16], [0.5, 0.14], [0.36, 0.55], [0, 1]];
const leaf = (() => {
  const triangles: Triangle[] = [];
  for (const side of [1, -1]) {
    const outline: Vec3[] = [[0, 0, 0], ...LEAF.map(([x, y]): Vec3 => [x * side, y, -0.22 * x])];
    const rib: Vec3 = [0, 0.5, 0];
    for (let i = 0; i + 1 < outline.length; i++) triangles.push(side > 0 ? [rib, outline[i], outline[i + 1]] : [rib, outline[i + 1], outline[i]]);
  }
  return triangles;
})();

/** A leaf at a place, so big: its tip leans out so far, it points the way `spin` turns it, and its face looks the way `turn` does. */
const leafAt = (i: number, [x, y, z]: Vec3, { size, lean, spin, turn }: { size: number; lean: number; spin: number; turn: number }): Geo =>
  paint(twoSided(leaf, "each"), i % 3 === 0 ? IVY.young : IVY.leaf)
    .scale(size, size, size)
    .rotateX(lean)
    .rotateZ(spin)
    .rotateY(turn)
    .translate(x, y, z);

/** The ivy that holds the wheel: up the pole, and crosswise over the wheel like the ribbon round a present, through the gaps between its sails. */
export function buildIvy(): Geo {
  // Round the pole, against the band.
  const [turns, around] = [3.2, 5];
  const steps = Math.round(turns * around);
  const climb = (k: number): { p: Vec3; angle: number } => {
    const angle = 0.6 - k * turns * PI * 2;
    const y = 0.24 + k * (PINWHEEL.axle - 0.42);
    const far = poleAt(y) + 0.028 + (k === 0 ? 0.07 : 0);
    return { p: [cos(angle) * far, y, sin(angle) * far], angle };
  };
  const onPole = Array.from({ length: 10 }, (_, i) => {
    const { p, angle } = climb(0.03 + (i / 9) * 0.93);
    // Each leaf looks away from the pole, its tip to one side or hanging down.
    return leafAt(i, [p[0] * 1.15, p[1], p[2] * 1.15], { size: 0.17 + (i % 2) * 0.025, lean: 0.25, spin: [2.1, -1.8, 2.9][i % 3], turn: PI / 2 - angle });
  });

  // Over the wheel: where it goes round the edge, and where it passes the hub.
  const gap = (tip: number, z: number, far = SAIL.pocket + 0.05): Vec3 => [cos(tip) * far, sin(tip) * far, z];
  const [front, back, edge] = [SAIL.deep + 0.035, -0.045, SAIL.deep / 2];
  const gaps = [0, 1, 2, 3].map((k) => SAIL.rest + 0.2 + (k * PI) / 2);
  const over = new THREE.CatmullRomCurve3(
    (
      [
        [0, -0.3, back - 0.07],
        [0.13, -0.33, back],
        gap(gaps[3], edge),
        [0.2, -0.24, front],
        [0.12, 0.1, front + 0.015],
        [-0.1, 0.26, front],
        gap(gaps[1], edge),
        [-0.24, 0.2, back],
        [-0.33, -0.06, back],
        gap(gaps[2], edge),
        [-0.26, -0.2, front],
        [0.02, -0.15, front + 0.02],
        [0.26, 0.04, front],
        gap(gaps[0], edge),
        [0.3, 0.26, back],
        [0.1, 0.3, back],
      ] as const
    ).map((p) => new THREE.Vector3(...p)),
  );
  const last = over.points.length - 1;
  // Its leaves grow out of it, each from its own place on the vine (which of its joints, and how far on to the next): those in front face
  // forwards, those behind backwards, their tips to either side of the vine.
  const wound = [2.2, 2.75, 3.3, 3.9, 4.45, 5, 5.5, 6.1, 7.2, 8, 9.1, 9.65, 10.2, 10.8, 11.4, 11.95, 12.6, 13.2, 14.4].map((joint, i) => {
    const p = over.getPoint(joint / last);
    const ahead = over.getTangent(joint / last);
    const side = p.z > edge ? 1 : -1;
    const spin = Math.atan2(ahead.y, ahead.x * side) - PI / 2 + (i % 2 ? 1 : -1) * (0.9 + (i % 3) * 0.2);
    return leafAt(i, [p.x, p.y, p.z + side * 0.012], { size: 0.19 + (i % 3) * 0.025, lean: -0.1, spin, turn: side > 0 ? 0 : PI });
  });
  return merge([
    paint(tube(Array.from({ length: steps + 1 }, (_, i) => ({ p: climb(i / steps).p, r: 0.02 - 0.006 * (i / steps) })), 4, 1), IVY.stem),
    ...onPole,
    onThePole(merge([paint(tube(over.points.map((p) => ({ p: p.toArray() as Vec3, r: 0.024 })), 4, 1), IVY.stem), ...wound])),
  ]);
}
