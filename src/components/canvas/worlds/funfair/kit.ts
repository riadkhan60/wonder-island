/**
 * What the things at Lantern Fair are put together from: striped tent roofs
 * with scalloped edges, bunting, painted poles, windows with a light on and
 * lanterns in several shapes. Whatever is lit from inside is kept apart from
 * the rest, as it is drawn always bright. No React in here: only shapes.
 */
import * as THREE from "three";
import type { Point3 } from "@/game/world/types";
import { at, ball, box, cylinder, disc, extrude, insideOut, merge, paint, paintFaces, part, rod, starShape, torus, turned, twoSided, type Transform, type Triangle, type Vec3 } from "../../lib/geometry";
import { CREAM, GOLD, INSIDE, LAMP, LIT_WINDOW, WOOD, type LampTone } from "./palette";

/** Something that has been built: its parts in daylight, those that are lit from inside, and those that lie flat on the ground. */
export interface Built {
  solid: THREE.BufferGeometry[];
  glow: THREE.BufferGeometry[];
  flat: THREE.BufferGeometry[];
}

export const built = (solid: THREE.BufferGeometry[], glow: THREE.BufferGeometry[] = [], flat: THREE.BufferGeometry[] = []): Built => ({ solid, glow, flat });

/** Several built things as one. */
export const together = (...things: Built[]): Built => built(things.flatMap((t) => t.solid), things.flatMap((t) => t.glow), things.flatMap((t) => t.flat));

/** A built thing moved, turned and sized. */
export function moved(thing: Built, transform: Transform): Built {
  for (const parts of [thing.solid, thing.glow, thing.flat]) for (const geometry of parts) at(geometry, transform);
  return thing;
}

/** A built thing set down where it stands on the map, looking the way it looks. */
export const stood = (thing: Built, place: Point3 & { yaw?: number }): Built => moved(thing, { p: [place.x, place.y, place.z], r: [0, place.yaw ?? 0, 0] });

/** The parts of a built thing joined, those of each sort in one geometry; null where it has none of a sort. */
export function joined(thing: Built): { solid: THREE.BufferGeometry | null; glow: THREE.BufferGeometry | null; flat: THREE.BufferGeometry | null } {
  const join = (parts: THREE.BufferGeometry[]) => (parts.length > 0 ? merge(parts) : null);
  return { solid: join(thing.solid), glow: join(thing.glow), flat: join(thing.flat) };
}

const TURN = Math.PI * 2;
/** Which of so many equal slices round the upright line a point is in, the first beginning at the front and the rest following to the left of someone looking out. */
export const sliceOf = (point: THREE.Vector3, slices: number): number => Math.floor((((Math.atan2(point.x, point.z) / TURN) % 1) + 1) * slices + 1e-6) % slices;

// ---------------------------------------------------------------------------
// Cloth
// ---------------------------------------------------------------------------

/** A round tent roof in stripes, its eaves at the origin's height: cloth that hangs in a soft curve from its top. `inside` is what it is lined with. */
export function tentRoof(radius: number, height: number, stripes: readonly string[], slices: number, inside: string): THREE.BufferGeometry[] {
  const outline = [
    [radius, 0],
    [radius * 0.68, height * 0.27],
    [radius * 0.36, height * 0.6],
    [0.05, height],
  ] as const;
  return [
    paintFaces(turned(outline, slices), (p) => stripes[sliceOf(p, slices) % stripes.length]),
    part(insideOut(turned(outline.map(([r, y]): [number, number] => [r, y - 0.05]), slices)), inside),
  ];
}

/** The scalloped edge that hangs down all round a roof, a flap to every stripe. */
export function valance(radius: number, slices: number, drop: number, colours: readonly string[]): THREE.BufferGeometry[] {
  return Array.from({ length: slices }, (_, i) => {
    const [from, to] = [(i / slices) * TURN, ((i + 1) / slices) * TURN];
    const on = (t: number, y: number): Vec3 => [Math.sin(from + (to - from) * t) * radius, y, Math.cos(from + (to - from) * t) * radius];
    const edge = [on(0, -drop * 0.35), on(0.22, -drop * 0.85), on(0.5, -drop), on(0.78, -drop * 0.85), on(1, -drop * 0.35)];
    const top = on(0.5, 0.02);
    const faces: Triangle[] = [[on(0, 0.02), edge[0], top], [top, edge[4], on(1, 0.02)]];
    for (let k = 0; k + 1 < edge.length; k++) faces.push([edge[k], edge[k + 1], top]);
    return paint(twoSided(faces, "each"), colours[i % colours.length]);
  });
}

/** Little flags on a line that hangs between two points, one colour after another. */
export function bunting(from: Vec3, to: Vec3, sag: number, flags: number, colours: readonly string[], size = 0.34): THREE.BufferGeometry[] {
  const on = (t: number): Vec3 => [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t - 4 * sag * t * (1 - t), from[2] + (to[2] - from[2]) * t];
  const parts: THREE.BufferGeometry[] = [];
  const share = 1 / flags;
  for (let i = 0; i < flags; i++) {
    const [a, b, middle] = [on((i + 0.12) * share), on((i + 0.88) * share), on((i + 0.5) * share)];
    parts.push(paint(twoSided([[a, [middle[0], middle[1] - size, middle[2]], b]], "each"), colours[i % colours.length]));
  }
  const steps = Math.max(4, Math.round(flags / 2));
  for (let k = 0; k < steps; k++) parts.push(part(rod(on(k / steps), on((k + 1) / steps), 0.018, 3), WOOD.dark));
  return parts;
}

// ---------------------------------------------------------------------------
// Wood and paint
// ---------------------------------------------------------------------------

/**
 * A round wall in upright panels, seen from outside and from inside. Each
 * panel has a colour of its own; where `colour` answers null there is none,
 * and one can see and walk through.
 */
export function roundWall(radius: number, foot: number, top: number, panels: number, colour: (panel: number) => string | null, inside: string, first = 0): THREE.BufferGeometry[] {
  const on = (i: number, r: number, y: number): Vec3 => [Math.sin(((i + first) / panels) * TURN) * r, y, Math.cos(((i + first) / panels) * TURN) * r];
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < panels; i++) {
    const paintOf = colour(i);
    if (paintOf === null) continue;
    for (const [r, hex] of [[radius, paintOf], [radius - 0.05, inside]] as const) {
      const [a, b, c, d] = [on(i, r, foot), on(i + 1, r, foot), on(i + 1, r, top), on(i, r, top)];
      parts.push(paint(twoSided([[a, b, c], [a, c, d]], "each"), hex));
    }
  }
  return parts;
}

/** A flat ring lying down, its top at the origin's height: a counter, a rim, a round step. */
export const ring = (inner: number, outer: number, thick: number, sides: number): THREE.BufferGeometry =>
  turned([[inner, -thick], [outer, -thick], [outer, 0], [inner, 0], [inner, -thick]], sides);

/** An upright pole with a stripe winding up it, its foot on the origin. */
export function stripedPole(radius: number, height: number, colours: readonly [string, string], rows = Math.max(3, Math.round(height / 0.42))): THREE.BufferGeometry {
  const sides = 8;
  const outline = Array.from({ length: rows + 1 }, (_, i): [number, number] => [radius, (i / rows) * height]);
  return paintFaces(turned(outline, sides), (p) => colours[Math.floor((sliceOf(p, sides) + Math.floor((p.y / height) * rows) * 2) / 4) % 2]);
}

/** A round-topped opening or door leaf, its foot on the origin, looking along +z. */
export function archShape(half: number, high: number): THREE.Shape {
  const shape = new THREE.Shape();
  shape.moveTo(-half, 0);
  shape.lineTo(-half, high - half);
  shape.absarc(0, high - half, half, Math.PI, 0, true);
  shape.lineTo(half, 0);
  return shape;
}

/** A round-topped door in its frame. An `open` one shows the dark inside; else it has a leaf with a knob. */
export function door(wide: number, tall: number, frame: string, leaf: string | "open"): THREE.BufferGeometry[] {
  const parts = [part(extrude(archShape(wide / 2 + 0.12, tall + 0.12), 0.14, 0.02, 5), frame), part(extrude(archShape(wide / 2, tall), 0.1, 0, 5), leaf === "open" ? INSIDE : leaf, { p: [0, 0, 0.1] })];
  if (leaf !== "open") parts.push(part(ball(0.07, 1), GOLD, { p: [wide * 0.32, tall * 0.45, 0.19] }));
  return parts;
}

/** A round window with a light on behind it, looking along +z. */
export function roundWindow(radius: number, frame: string): Built {
  const bar = radius * 0.09;
  return built(
    [part(torus(radius, radius * 0.2, 12, 4), frame), part(box(bar * 2, radius * 2, 0.03), frame, { p: [0, 0, 0.035] }), part(box(radius * 2, bar * 2, 0.03), frame, { p: [0, 0, 0.035] })],
    [part(disc(radius, 12), LIT_WINDOW, { p: [0, 0, 0.02], r: [Math.PI / 2, 0, 0] })],
  );
}

/**
 * Many things at once, for as few drawings as can be: what is in daylight stays
 * apart, one piece for each thing, so that whatever is out of sight is left out;
 * all that glows is one piece, and so is all that lies flat.
 */
export function gathered(things: readonly Built[]): { solids: THREE.BufferGeometry[]; glow: THREE.BufferGeometry | null; flat: THREE.BufferGeometry | null } {
  const { glow, flat } = joined({ ...together(...things), solid: [] });
  return { solids: things.flatMap(({ solid }) => (solid.length ? [merge(solid)] : [])), glow, flat };
}

/** A star cut from wood, looking along +z. Only a big one has its edges rounded. */
export const star = (size: number, colour: string, depth = 0.08): THREE.BufferGeometry => part(extrude(starShape(size, size * 0.5), depth, size < 0.35 ? 0 : 0.02, 2), colour);

/** A flight of plain wooden steps going up towards -z, its foot at the origin. */
export function steps(count: number, wide: number, rise: number, tread: number, colour: string): THREE.BufferGeometry[] {
  return Array.from({ length: count }, (_, i) => part(box(wide, rise * (i + 1), tread), colour, { p: [0, (rise * (i + 1)) / 2, -tread * (i + 0.5)] }));
}

// ---------------------------------------------------------------------------
// Lanterns
// ---------------------------------------------------------------------------

/** The shapes a lantern comes in. Each hangs from the origin, about `size` metres high. */
export type LanternShape = "round" | "long" | "star" | "tulip";

const OUTLINES: Record<Exclude<LanternShape, "star">, readonly (readonly [number, number])[]> = {
  round: [[0.18, -0.95], [0.42, -0.8], [0.52, -0.55], [0.42, -0.3], [0.18, -0.15]],
  long: [[0.16, -1.2], [0.3, -1.1], [0.36, -0.7], [0.3, -0.25], [0.16, -0.15]],
  tulip: [[0.04, -1.05], [0.24, -0.92], [0.42, -0.62], [0.3, -0.3], [0.14, -0.14]],
};

/** Paints a lantern the way paper with a light behind it looks: palest next to the light, deeper the further a point is from it, `off` telling how far, from 0 to 1. */
export function paperLight(geometry: THREE.BufferGeometry, tone: LampTone, off: (point: THREE.Vector3) => number): THREE.BufferGeometry {
  const [pale, deep] = LAMP[tone].map((hex) => new THREE.Color(hex));
  paint(geometry, LAMP[tone][0]);
  const { position, color } = geometry.attributes;
  const mixed = new THREE.Color();
  const point = new THREE.Vector3();
  for (let i = 0; i < position.count; i++) {
    mixed.copy(pale).lerp(deep, Math.min(1, off(point.fromBufferAttribute(position, i))));
    color.setXYZ(i, mixed.r, mixed.g, mixed.b);
  }
  return geometry;
}

/** A folded paper star: its middle stands out at the front and at the back, its five points are thin. */
function paperStar(out: number, inner: number, deep: number): THREE.BufferGeometry {
  const points = [0, 0, deep, 0, 0, -deep];
  const index: number[] = [];
  for (let i = 0; i < 10; i++) {
    const angle = (i / 10) * TURN;
    const r = i % 2 ? inner : out;
    points.push(Math.sin(angle) * r, Math.cos(angle) * r, 0);
    const [here, next] = [2 + i, 2 + ((i + 1) % 10)];
    index.push(0, next, here, 1, here, next);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

/**
 * A paper lantern, its loop on the origin and the rest of it hanging below: a
 * round one, a long one, a tulip or a star. It is made of parts that are always
 * bright, never of a real light.
 */
export function lantern(shape: LanternShape, tone: LampTone, size: number, sides = 8): THREE.BufferGeometry[] {
  const [, deep] = LAMP[tone];
  if (shape === "star") {
    const body = paperLight(at(paperStar(0.56, 0.27, 0.17), { p: [0, -0.6, 0] }), tone, (p) => Math.hypot(p.x, p.y + 0.6) / 0.56);
    return [at(body, { s: size }), part(cylinder(0.02, 0.02, 0.2, 3, true), WOOD.dark, { p: [0, -0.04 * size, 0], s: size })];
  }
  const outline = OUTLINES[shape];
  const [foot, top] = [outline[0], outline[outline.length - 1]];
  const [light, reach] = [(foot[1] + top[1]) / 2, (top[1] - foot[1]) / 2];
  const body = paperLight(turned(outline, sides), tone, (p) => Math.abs(p.y - light) / reach);
  return [
    at(body, { s: size }),
    part(cylinder(0, top[0] * 1.25, 0.15, sides, true), WOOD.dark, { p: [0, (top[1] + 0.06) * size, 0], s: size }),
    part(cylinder(foot[0] * 1.2, 0, 0.12, sides, true), deep, { p: [0, (foot[1] - 0.05) * size, 0], s: size }),
  ];
}

/** A little paper lamp on a wooden foot, no higher than Milo's knee, standing on the origin. */
export function footLamp(tone: LampTone): Built {
  const paper = paperLight(turned([[0.12, 0.08], [0.17, 0.18], [0.17, 0.33], [0.12, 0.43]], 7), tone, (p) => Math.abs(p.y - 0.25) / 0.19);
  return built([part(turned([[0.18, -0.12], [0.18, 0.05], [0.12, 0.09], [0, 0.09]], 7), WOOD.deep), part(turned([[0.14, 0.42], [0.05, 0.5], [0, 0.5]], 7), GOLD)], [paper]);
}

/** A row of little bulbs, each sitting where it is put. They are always bright, so nobody sees how few faces the small ones have. */
export const bulbs = (places: readonly Vec3[], radius: number, tones: readonly LampTone[]): THREE.BufferGeometry[] =>
  places.map((p, i) => part(ball(radius, radius < 0.1 ? 0 : 1), LAMP[tones[i % tones.length]][i % 2], { p }));

/** Places evenly round a circle at a height, the first `first` of the way on from the front. */
export const ringOf = (count: number, radius: number, y: number, first = 0): Vec3[] =>
  Array.from({ length: count }, (_, i): Vec3 => [Math.sin(((i + first) / count) * TURN) * radius, y, Math.cos(((i + first) / count) * TURN) * radius]);

export const STRIPES = { rose: ["#ef4f7d", CREAM], orange: ["#ff8a2e", CREAM], teal: ["#16a0a6", CREAM], violet: ["#8a4fd6", CREAM], blue: ["#3f7fe4", CREAM] } as const;
