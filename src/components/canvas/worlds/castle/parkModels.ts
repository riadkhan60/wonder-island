/**
 * What stands in the park round Storybook Castle: the thatched stables,
 * Esme's den, which is built to look like a dragon asleep, its pool of suds
 * and the dragonets' basket, Milo's house, which is a book stood open like a
 * tent, the hedges of the maze, the clipped bushes along the drive, and
 * everything there is to leap over and ride through. Each is made looking
 * along +z, its foot on the ground; `landmarks.ts` puts it in its place.
 */
import * as THREE from "three";
import { createRng, randRange } from "@/game/core/rng";
import { ARCH, type CourseArch, type HurdleSpec, MEADOW_FENCES } from "@/game/world/castle/layout";
import { NEST_SITE, POOL_SITE } from "@/game/world/castle/sites";
import { bridgeDeckHeight } from "@/game/world/props";
import type { BouncerSpec, BridgeSpec, StepSpec } from "@/game/world/types";
import { at, ball, box, capsule, cone, cylinder, disc, heartShape, moonShape, paint, paintGradient, part, rod, skin, starShape, torus, tube, turned, type Vec3 } from "../../lib/geometry";
import { nameBoard } from "./castleModels";
import { archDoor, archShape, archWindow, clump, cutOut, type Geo, patch, plaque, put, quiet, slab, slope, whole } from "./masonry";
import { CLOTH, FRUIT, GREY, HAY, LEAF, METAL, PAVING, ROOF, STONE, THATCH, TIMBER, WINDOW } from "./palette";
import { board } from "./signs";

/** A name to read on a board on a post, looking along +z. */
export function signPost(word: string, size = 0.55, edge: string = CLOTH.plum): Geo[] {
  return [at(nameBoard(word, size, edge), { p: [0, 1.28, 0.06] }), part(box(0.1, 1.5, 0.08), TIMBER.mid, { p: [0, 0.62, -0.06] }), part(ball(0.07, 0), ROOF.gold, { p: [0, 1.42 + size * 0.7, -0.03] })];
}

/** A horseshoe that looks along +z, open at the top, `size` metres high. */
export function horseshoe(size: number, colour: string = ROOF.gold): Geo[] {
  const r = size * 0.42;
  return quiet([
    part(torus(r, size * 0.11, 12, 4, Math.PI * 1.42), colour, { r: [0, 0, -Math.PI * 1.21], s: [1, 1.08, 0.7] }),
    ...[-1, 1].map((side) => part(ball(size * 0.13, 0), colour, { p: [side * r * 0.62, r * 0.9, 0], s: [1, 1, 0.7] })),
  ]);
}

// ---------------------------------------------------------------------------
// The stables
// ---------------------------------------------------------------------------

/** Half the stables' width and depth, how high the walls and the ridge are, and where the three doors stand. */
export const STABLES_SIZE = { half: 3.45, deep: 2.3, wall: 2.9, ridge: 5, doors: [-2.15, 0, 2.15] } as const;

/** The stables: plaster and timber under a deep thatched roof, with three half-doors, a horseshoe on each. */
export function buildStables(): Geo {
  const { half, deep, wall, ridge, doors } = STABLES_SIZE;
  const parts: Geo[] = [
    part(box(half * 2 + 0.24, 0.85, deep * 2 + 0.24), GREY.mid, { p: [0, 0.02, 0] }),
    paintGradient(at(box(half * 2, wall + 0.2, deep * 2), { p: [0, wall / 2 - 0.1, 0] }), STONE.light, STONE.pale),
  ];
  const gable = new THREE.Shape();
  gable.moveTo(-deep, 0);
  gable.lineTo(deep, 0);
  gable.lineTo(0, ridge - wall - 0.1);
  gable.closePath();
  for (const side of [-1, 1]) {
    parts.push(part(slab(gable, 0.24), STONE.pale, { p: [side * (half - 0.12), wall - 0.02, 0], r: [0, Math.PI / 2, 0] }));
    parts.push(...quiet([part(box(0.14, 0.2, deep * 2 + 0.1), TIMBER.mid, { p: [side * (half + 0.01), wall - 0.05, 0] }), part(box(0.14, ridge - wall - 0.3, 0.2), TIMBER.mid, { p: [side * (half + 0.01), (ridge + wall) / 2 - 0.15, 0] })]));
    parts.push(...put(archWindow(0.7, 1), side * (half + 0.02), 1.6, 0, (side * Math.PI) / 2));
  }
  // Timbers up the corners and between the doors.
  parts.push(...quiet([-half + 0.1, -1.08, 1.08, half - 0.1].map((x) => part(box(0.2, wall - 0.35, 0.12), TIMBER.mid, { p: [x, wall / 2 + 0.1, deep + 0.03] }))));
  parts.push(...quiet([part(box(half * 2 + 0.1, 0.2, 0.16), TIMBER.mid, { p: [0, wall - 0.3, deep + 0.03] })]));
  const front: Geo[] = [];
  doors.forEach((x, i) => {
    const leaf = [CLOTH.moss, CLOTH.plum, CLOTH.moss][i];
    front.push(...put([part(plaque(archShape(1.62, 2.24), 0.14, 5), TIMBER.dark), cutOut(archShape(1.4, 2.1), "#6b4a33", 5)], x, 0, deep + 0.05).map((g, k) => (k === 1 ? at(g, { p: [0, 0, 0.08] }) : g)));
    front.push(part(ball(0.5, 1), HAY.mid, { p: [x + (i - 1) * 0.12, 1.1, deep + 0.12], s: [1.15, 0.62, 0.14] }));
    front.push(part(box(1.42, 1.08, 0.12), leaf, { p: [x, 0.58, deep + 0.18] }), part(box(1.52, 0.12, 0.2), TIMBER.pale, { p: [x, 1.14, deep + 0.18] }));
    for (const side of [-1, 1]) front.push(part(box(0.08, 0.3, 0.05), ROOF.gold, { p: [x + side * 0.6, 0.86, deep + 0.26] }));
    front.push(...put(horseshoe(0.5), x, 0.55, deep + 0.27));
  });
  // The thatch: four thick rows a side, a roll along the ridge and pegs in it.
  const reach = 0.52;
  const rise = ((ridge - wall) * (deep + reach)) / deep;
  for (const turn of [0, Math.PI]) parts.push(...put(slope(half * 2 + 0.7, deep + reach, rise, [THATCH.light, THATCH.dark], 4, 0.3), 0, ridge - rise - 0.02, Math.cos(turn) * (deep + reach), turn));
  parts.push(part(capsule(0.3, half * 2 + 0.35, 8, 3), THATCH.dark, { p: [0, ridge + 0.06, 0], r: [0, 0, Math.PI / 2] }));
  for (let i = 0; i < 8; i++) for (const side of [-1, 1]) front.push(part(rod([-half + 0.2 + i * 0.93, ridge + 0.24, side * 0.12], [-half + 0.55 + i * 0.93, ridge - 0.2, side * 0.52], 0.03, 3), TIMBER.pale));
  // A lantern each side of the middle door, and a bucket of carrots.
  for (const x of [-1.08, 1.08]) front.push(part(ball(0.14, 0), WINDOW.lit, { p: [x, 1.9, deep + 0.28] }), part(cone(0.17, 0.16, 6), METAL.iron, { p: [x, 2.08, deep + 0.28] }), part(rod([x, 2.1, deep + 0.05], [x, 2.1, deep + 0.3], 0.025, 4), METAL.iron));
  parts.push(...quiet(front), ...put(bucket(), 1.12, 0, deep + 0.6));
  parts.push(at(nameBoard("pony", 0.62), { p: [0, wall + 0.12, deep + reach + 0.2] }));
  return whole(parts);
}

/** A bucket of carrots and apples. */
function bucket(): Geo[] {
  return [
    part(cylinder(0.25, 0.18, 0.4, 10), METAL.silver, { p: [0, 0.2, 0] }),
    ...quiet([
      part(torus(0.25, 0.025, 12, 3), METAL.silverDark, { p: [0, 0.4, 0], r: [Math.PI / 2, 0, 0] }),
      ...[-0.1, 0.09].map((x, i) => part(cone(0.07, 0.34, 6), FRUIT.pumpkin, { p: [x, 0.46, 0.05 - i * 0.12], r: [0.3 - i * 0.5, 0, x * 3] })),
      part(ball(0.11, 1), FRUIT.apple, { p: [0.04, 0.44, 0.12] }),
    ]),
  ];
}

// ---------------------------------------------------------------------------
// Esme's den, the pool and the basket
// ---------------------------------------------------------------------------

/** How big the den is: the round of its walls, how high the body stands, and how far out its nose reaches. */
export const DEN_SIZE = { round: 3.05, high: 4.05, nose: 4 } as const;

/** The den's slates, brighter than the moss on the castle's roofs, and the plates along its back. */
const SCALES = { light: "#8ec274", dark: "#7ab162", lid: "#a5d28b", plate: "#b06fb0", plateDark: "#9a5a9d" } as const;

/** Esme's den: a round stone house that looks like a dragon asleep. The slates are its scales, two big round lids its shut eyes, the porch its nose, with the door in it, and a row of plates goes over its back down to a tail that curls round the wall. */
export function buildDen(): Geo {
  const { round, high, nose } = DEN_SIZE;
  const parts: Geo[] = [
    paintGradient(at(cylinder(round, round + 0.12, 1.75, 20, true), { p: [0, 0.6, 0] }), GREY.mid, GREY.light),
  ];
  const rng = createRng(61);
  for (let i = 0; i < 20; i++) {
    const side = ((i + 0.5) / 20) * Math.PI * 2;
    if (Math.cos(side) > 0.6) continue;
    const y = 0.25 + (i % 3) * 0.36;
    parts.push(...quiet([part(box(randRange(rng, 0.45, 0.72), 0.27, 0.06), i % 2 ? GREY.dark : GREY.moss, { p: [Math.sin(side) * (round + 0.06), y, Math.cos(side) * (round + 0.06)], r: [0, side, 0] })]));
  }
  // The scales: rows of slates that lap over each other, up over the back.
  const rows = 7;
  const from = 1.25;
  const radiusAt = (y: number) => round * 1.05 * Math.sqrt(Math.max(0.0001, 1 - ((y - 0.75) / (high - 0.75)) ** 2.2));
  for (let i = 0; i < rows; i++) {
    const [t0, t1] = [i / rows, (i + 1) / rows].map((t) => Math.sin((t * Math.PI) / 2));
    const [low, top] = [from + (high - from) * t0, from + (high - from) * t1];
    parts.push(part(cylinder(Math.max(0.02, radiusAt(top) - 0.02), radiusAt(low) + 0.1, top - low + 0.02, 18, true), i % 2 ? SCALES.dark : SCALES.light, { p: [0, (low + top) / 2, 0], r: [0, (i % 2) * (Math.PI / 18), 0] }));
  }
  // The eyes are shut: a soft round lid each, and the curve of a smile where it closes, with three lashes.
  for (const side of [-1, 1]) {
    const eye = [part(ball(0.64, 2), SCALES.lid, { s: [1, 0.94, 0.42] }), part(torus(0.4, 0.05, 11, 4, Math.PI), CLOTH.ink, { p: [0, 0.02, 0.23], r: [0, 0, Math.PI] })];
    for (const k of [-1, 0, 1]) eye.push(part(rod([k * 0.27, -0.29 - (k ? 0 : 0.09), 0.22], [k * 0.41, -0.43 - (k ? 0 : 0.11), 0.2], 0.035, 4), CLOTH.ink));
    parts.push(...put(quiet(eye).map((g) => at(g, { r: [-0.42, 0, 0] })), side * 1.16, 2.72, 2.42, side * 0.36));
    // A rosy cheek under each, and a round window with the light on further round.
    parts.push(...put(quiet([part(ball(0.3, 1), "#f0a49a", { s: [1.2, 0.8, 0.3] })]), side * 1.86, 2.02, 2.46, side * 0.62));
    parts.push(...put(quiet([part(torus(0.42, 0.09, 13, 4), STONE.pale), part(disc(0.4, 13), WINDOW.lit, { p: [0, 0, 0.075], r: [Math.PI / 2, 0, 0] })]).map((g) => at(g, { r: [-0.3, 0, 0] })), side * 2.92, 2.05, -0.35, side * 1.69));
  }
  // The nose: a round-topped porch with the door in it, and two nostrils that puff bubbles.
  const porch = new THREE.Shape();
  porch.absellipse(0, 0.62, 1.42, 1.3, -0.25, Math.PI + 0.25, false);
  porch.lineTo(-1.36, -0.3);
  porch.lineTo(1.36, -0.3);
  porch.closePath();
  parts.push(part(slab(porch, 1.9, 12), SCALES.dark, { p: [0, 0, nose - 1.02] }));
  const face = new THREE.Shape();
  face.absellipse(0, 0.62, 1.3, 1.18, -0.2, Math.PI + 0.2, false);
  face.lineTo(-1.24, -0.3);
  face.lineTo(1.24, -0.3);
  face.closePath();
  const door: Geo[] = [part(plaque(face, 0.1, 12), GREY.light, { p: [0, 0, nose - 0.05] })];
  door.push(part(cylinder(0.86, 0.86, 0.1, 18), STONE.pale, { p: [0, 0.78, nose + 0.02], r: [Math.PI / 2, 0, 0] }), part(cylinder(0.74, 0.74, 0.1, 18), "#2f9a94", { p: [0, 0.78, nose + 0.05], r: [Math.PI / 2, 0, 0] }));
  for (const x of [-0.37, 0, 0.37]) door.push(part(box(0.03, 1.2 - Math.abs(x) * 0.5, 0.02), "#237a77", { p: [x, 0.78, nose + 0.105] }));
  door.push(part(ball(0.09, 1), ROOF.gold, { p: [0.36, 0.8, nose + 0.13] }));
  for (const side of [-1, 1]) door.push(part(torus(0.19, 0.08, 11, 4), SCALES.light, { p: [side * 0.62, 1.93, nose - 0.62], r: [Math.PI / 2 - 0.5, 0, 0] }), part(disc(0.17, 10), CLOTH.ink, { p: [side * 0.62, 1.92, nose - 0.62], r: [0.9, 0, 0] }));
  parts.push(...quiet(door));
  // Ears, and the plates over its back.
  for (const side of [-1, 1]) parts.push(part(tube([{ p: [side * 1.25, high - 0.7, 0.9], r: 0.3 }, { p: [side * 1.5, high - 0.12, 0.72], r: 0.24 }, { p: [side * 1.62, high + 0.38, 0.42], r: 0.13 }], 7, 1), STONE.pale));
  const plates = [
    [0.75, 0.85],
    [0.28, 1],
    [-0.22, 1.05],
    [-0.75, 1],
    [-1.35, 0.9],
    [-1.95, 0.75],
    [-2.5, 0.6],
  ] as const;
  plates.forEach(([z, size], i) => {
    const y = 0.75 + (high - 0.75) * Math.max(0, 1 - (Math.abs(z) / (round * 1.05)) ** 2.2) ** (1 / 2.2);
    // Each plate is round-topped, like a petal stood on end.
    const petal = turned([[0, -1], [0.72, -0.62], [1, 0], [0.72, 0.68], [0, 1]], 8);
    parts.push(part(petal, i % 2 ? SCALES.plate : SCALES.plateDark, { p: [0, y + 0.3 * size, z], r: [Math.atan2(z, 3.2) * 0.9, 0, 0], s: [0.16 * size, 0.73 * size, 0.46 * size] }));
  });
  // The tail, from the back round the west side of the wall to the front, with a leaf on its end.
  const tail = Array.from({ length: 9 }, (_, i) => {
    const angle = Math.PI + 0.25 + (i / 8) * 2.25;
    const r = 3.48;
    return { p: [Math.sin(angle) * r, 0.36 - i * 0.02, Math.cos(angle) * r] as Vec3, r: 0.56 - i * 0.045 };
  });
  parts.push(part(tube(tail, 8, 2), SCALES.light));
  for (let i = 1; i < 8; i++) parts.push(...quiet([part(cone(0.19 - i * 0.012, 0.42 - i * 0.02, 6), SCALES.plate, { p: [tail[i].p[0], tail[i].p[1] + tail[i].r + 0.06, tail[i].p[2]] })]));
  const tip = tail[8].p;
  parts.push(part(ball(0.36, 1), SCALES.plate, { p: [tip[0] + 0.12, 0.28, tip[2] + 0.22], s: [0.9, 0.7, 1.25] }));
  // Two big soft paws, one each side of the door.
  for (const side of [-1, 1]) {
    parts.push(part(ball(0.62, 1), SCALES.light, { p: [side * 1.98, 0.32, 2.78], s: [0.95, 0.75, 1.2] }));
    parts.push(...quiet([-1, 0, 1].map((k) => part(ball(0.17, 0), STONE.pale, { p: [side * 1.98 + k * 0.33, 0.17, 3.42 - Math.abs(k) * 0.12] }))));
  }
  return whole(parts);
}

/** A soft patch of paint in the shape of suds: white balls of every size. */
function suds(rng: () => number, x: number, y: number, z: number, count: number, spread: number): Geo[] {
  return quiet(
    Array.from({ length: count }, () => {
      const [angle, r] = [rng() * Math.PI * 2, Math.sqrt(rng()) * spread];
      const size = randRange(rng, 0.12, 0.34);
      return part(ball(size, size > 0.27 ? 1 : 0), rng() < 0.3 ? "#dff1fb" : "#ffffff", { p: [x + Math.sin(angle) * r, y + size * 0.3, z + Math.cos(angle) * r] });
    }),
  );
}

/** The bubble pool: a ring of smooth stones round warm soapy water, with suds heaped along one side. */
export function buildPool(): Geo {
  const rng = createRng(77);
  const parts: Geo[] = [part(disc(POOL_SITE.radius - 0.3, 24), "#a9dcef", { p: [0, 0.2, 0] }), part(disc(POOL_SITE.radius - 1.1, 20), "#c7ebf6", { p: [0.1, 0.206, 0.15] })];
  const stones = 15;
  for (let i = 0; i < stones; i++) {
    const angle = (i / stones) * Math.PI * 2;
    const size = randRange(rng, 0.52, 0.66);
    parts.push(part(ball(size, 1), [GREY.light, GREY.mid, STONE.light][i % 3], { p: [Math.sin(angle) * (POOL_SITE.radius - 0.24), 0.14, Math.cos(angle) * (POOL_SITE.radius - 0.24)], s: [1.05, randRange(rng, 0.55, 0.72), 0.85], r: [0, angle, 0] }));
  }
  parts.push(...suds(rng, -1.1, 0.3, -1, 13, 1.05), ...suds(rng, 1.35, 0.25, -0.5, 7, 0.6), ...suds(rng, 0.2, 0.2, 1.5, 6, 0.55));
  // A cake of soap on the biggest stone.
  parts.push(part(box(0.42, 0.18, 0.28), CLOTH.rose, { p: [1.95, 0.6, 1.95], r: [0, 0.6, 0.06] }), ...suds(rng, 1.95, 0.68, 1.95, 3, 0.16));
  return whole(parts);
}

/** The dragonets' basket: plaited straw with a blanket in it and five cushions, one for each of them. */
export function buildNest(beds: readonly { x: number; z: number }[] = []): Geo {
  const r = NEST_SITE.radius;
  const parts: Geo[] = quiet([part(disc(r - 0.2, 20), CLOTH.rose, { p: [0, 0.05, 0] }), part(cylinder(r - 0.24, r - 0.18, 0.12, 20, true), CLOTH.cream, { p: [0, 0.04, 0] })]);
  for (const [y, thick, colour] of [[0.1, 0.2, HAY.dark], [0.32, 0.18, HAY.light], [0.5, 0.16, HAY.mid]] as const) {
    const roll = [part(torus(r - 0.2, thick, 20, 5), colour, { p: [0, y, 0], r: [Math.PI / 2, 0, 0] })];
    parts.push(...(y > 0.4 ? roll : quiet(roll)));
  }
  for (let i = 0; i < 22; i++) {
    const angle = (i / 22) * Math.PI * 2;
    parts.push(...quiet([part(box(0.09, 0.62, 0.06), HAY.dark, { p: [Math.sin(angle) * (r - 0.02), 0.28, Math.cos(angle) * (r - 0.02)], r: [0, angle, i % 2 ? 0.5 : -0.5] })]));
  }
  const covers = [CLOTH.plum, CLOTH.gold, CLOTH.sky, CLOTH.moss, CLOTH.coral];
  parts.push(...quiet(beds.map((bed, i) => part(turned([[0.27, -0.6], [0.36, 0], [0.24, 0.8], [0.001, 1]], 9), covers[i % 5], { p: [bed.x - NEST_SITE.x, 0.09, bed.z - NEST_SITE.z], s: [1, 0.086, 1] }))));
  return whole(parts);
}

/** The hoop a soap bubble is blown through, on its post: a gold ring with pearls round it, over a dish of suds. It looks along +z. */
export function buildHoop(): Geo {
  const rng = createRng(8);
  const [y, r] = [2.4, 1.45];
  const parts: Geo[] = [
    part(torus(r, 0.075, 24, 4), ROOF.gold, { p: [0, y, 0] }),
    part(cylinder(0.07, 0.1, y - r + 0.05, 8), CLOTH.plum, { p: [0, (y - r) / 2, 0] }),
    part(cylinder(0.34, 0.42, 0.16, 12), STONE.pale, { p: [0, 0.06, 0] }),
    ...quiet([part(ball(0.13, 0), ROOF.gold, { p: [0, y - r - 0.02, 0] })]),
    ...suds(rng, 0, 0.13, 0, 5, 0.22),
  ];
  for (let i = 0; i < 10; i++) {
    const angle = (i / 10) * Math.PI * 2;
    parts.push(...quiet([part(ball(0.1, 0), i % 2 ? "#ffffff" : "#ffd9ea", { p: [Math.sin(angle) * r, y + Math.cos(angle) * r, 0] })]));
  }
  return whole(parts);
}

// ---------------------------------------------------------------------------
// Milo's house
// ---------------------------------------------------------------------------

/** Milo's house here: half its width and depth, and how high the back of the book stands. */
export const BOOK_HOUSE = { half: 2.05, deep: 1.7, ridge: 4 } as const;

/** A big book stood open on its edges like a tent, with a door in the end of it, a round window, and a ribbon to keep the place. */
export function buildHome(): Geo {
  const { half, deep, ridge } = BOOK_HOUSE;
  const lean = Math.atan2(half, ridge);
  const long = Math.hypot(half, ridge);
  const parts: Geo[] = [];
  for (const side of [-1, 1]) {
    // A cover with a block of pages under it, leaning in to the ridge.
    const leaf = [
      part(box(0.14, long, deep * 2), CLOTH.plum),
      part(box(0.3, long - 0.35, deep * 2 - 0.26), CLOTH.cream, { p: [-side * 0.2, -0.05, 0] }),
      ...quiet([
        ...[-0.09, 0.03, 0.14].map((k) => part(box(0.02, long - 0.36, deep * 2 - 0.25), "#e2d3b3", { p: [-side * (0.2 + k), -0.05, 0] })),
        // Gold corners and a gold line round the cover.
        ...[-1, 1].flatMap((k) => [-1, 1].map((j) => part(box(0.05, 0.5, 0.5), ROOF.gold, { p: [side * 0.07, k * (long / 2 - 0.24), j * (deep - 0.24)] }))),
        ...[-1, 1].map((k) => part(box(0.03, 0.06, deep * 2 - 1.1), ROOF.gold, { p: [side * 0.075, k * (long / 2 - 0.62), 0] })),
      ]),
      ...put([at(board("milo", { size: 0.95, weight: 0.075, ink: CLOTH.ink, face: CLOTH.cream, edge: ROOF.gold, margin: 0.12 }), { p: [0, 0, 0] })], side * 0.13, 0.35, 0, (side * Math.PI) / 2),
    ].map((g) => at(g, { r: [0, 0, side * lean] }));
    parts.push(...put(leaf, side * (half / 2 + 0.02), ridge / 2 - 0.02, 0));
  }
  // The back of the book along the ridge, with raised gold bands.
  parts.push(part(capsule(0.2, deep * 2 - 0.4, 10, 3), CLOTH.plum, { p: [0, ridge - 0.02, 0], r: [Math.PI / 2, 0, 0] }));
  for (const z of [-1.1, 0, 1.1]) parts.push(...quiet([part(torus(0.21, 0.045, 10, 4), ROOF.gold, { p: [0, ridge - 0.02, z] })]));
  // The two ends, each a page.
  const end = new THREE.Shape();
  end.moveTo(-half + 0.3, -0.25);
  end.lineTo(half - 0.3, -0.25);
  end.lineTo(0, ridge - 0.45);
  end.closePath();
  for (const side of [-1, 1]) parts.push(part(slab(end, 0.12), STONE.pale, { p: [0, 0, side * (deep - 0.3)] }));
  const front = deep - 0.24;
  parts.push(...put(archDoor(1.05, 1.62, CLOTH.moss), 0, 0, front + 0.04));
  parts.push(...quiet([part(torus(0.27, 0.06, 14, 4), WINDOW.frame, { p: [0, 2.3, front + 0.04] }), part(disc(0.26, 14), WINDOW.lit, { p: [0, 2.3, front + 0.055], r: [Math.PI / 2, 0, 0] })]));
  parts.push(...put(archWindow(0.6, 0.95, true), 0, 1.5, -front - 0.02, Math.PI));
  // The ribbon, out over the door, with a notch in its end.
  parts.push(...ribbon(ridge - 0.12, deep));
  // A step, a mat, and a pot of flowers.
  parts.push(part(box(1.3, 0.12, 0.55), STONE.mid, { p: [0, 0.03, deep + 0.12] }));
  for (const [x, colour] of [[-0.98, CLOTH.rose], [0.98, CLOTH.gold]] as const) {
    parts.push(part(cylinder(0.2, 0.14, 0.3, 8), "#c9764f", { p: [x, 0.14, deep + 0.02] }));
    for (const [dx, dy, dz] of [[-0.09, 0.4, 0], [0.1, 0.44, 0.04], [0, 0.5, -0.08]]) parts.push(...quiet([part(ball(0.12, dy > 0.43 ? 1 : 0), dy > 0.43 ? colour : LEAF.hedge, { p: [x + dx, dy, deep + 0.02 + dz] })]));
  }
  return whole(parts);
}

/** A ribbon that comes out of the top of a book and hangs down in front of it. */
function ribbon(top: number, deep: number): Geo[] {
  const w = 0.13;
  const row = (y: number, z: number): Vec3[] => [
    [-w, y, z],
    [w, y, z],
  ];
  const rows = [row(top, deep - 0.3), row(top - 0.02, deep + 0.12), row(top - 0.3, deep + 0.22), row(top - 0.85, deep + 0.2)];
  return quiet([paint(skin(rows, true), CLOTH.coral), paint(skin(rows), CLOTH.coral)]);
}

// ---------------------------------------------------------------------------
// Hedges and clipped bushes
// ---------------------------------------------------------------------------

/** A clipped hedge along x, its middle at the origin: dark at the foot, light on its rounded top, with clumps of leaves standing out of it, and flowers if it has any. */
export function buildHedge(long: number, deep: number, high: number, seed: number, flowers?: readonly string[]): Geo {
  const rng = createRng(seed);
  const d = deep / 2;
  const outline: readonly (readonly [number, number])[] = [
    [d + 0.02, -0.25],
    [d, high * 0.7],
    [d * 0.74, high * 0.93],
    [0, high],
    [-d * 0.74, high * 0.93],
    [-d, high * 0.7],
    [-d - 0.02, -0.25],
  ];
  const ring = (x: number): Vec3[] => outline.map(([z, y]) => [x, y, z]);
  const half = long / 2;
  const parts: Geo[] = [paintGradient(skin([ring(-half), ring(half)]), LEAF.hedgeDark, LEAF.hedgeTop)];
  // The two ends, as fans about their middles.
  for (const side of [-1, 1]) {
    const corners: number[] = [];
    outline.forEach(([z, y], i) => {
      const [nz, ny] = outline[(i + 1) % outline.length];
      const two = side > 0 ? [[z, y], [nz, ny]] : [[nz, ny], [z, y]];
      corners.push(side * half, high * 0.4, 0, side * half, two[1][1], two[1][0], side * half, two[0][1], two[0][0]);
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(corners, 3));
    g.computeVertexNormals();
    parts.push(paintGradient(g, LEAF.hedgeDark, LEAF.hedge));
  }
  const clumps = Math.round(long * 1.7);
  for (let i = 0; i < clumps; i++) {
    const side = i % 2 ? 1 : -1;
    const y = randRange(rng, 0.14, high * 0.78);
    const size = randRange(rng, 0.2, 0.3);
    const leaves = at(clump(size, y > high * 0.5 ? LEAF.hedgeTop : LEAF.hedge, 4, 0.3), { r: [0, 0, rng() * 3] });
    parts.push(...quiet(put([leaves], randRange(rng, -half + 0.2, half - 0.2), y, side * (d + 0.012), side > 0 ? 0 : Math.PI)));
  }
  if (flowers) {
    for (let i = 0; i < Math.round(long * 1.3); i++) {
      const side = i % 2 ? 1 : -1;
      const y = randRange(rng, 0.25, high * 0.86);
      parts.push(...quiet([part(ball(0.09, 0), flowers[i % flowers.length], { p: [randRange(rng, -half + 0.2, half - 0.2), y, side * (d + 0.03 - Math.max(0, y - high * 0.7) * 0.7)] })]));
    }
  }
  return whole(parts);
}

/** A bush clipped into three balls, one on top of the other, in a stone pot; every other one is clipped into a twist. */
export function buildTopiary(index: number): Geo {
  const parts: Geo[] = [
    part(cylinder(0.46, 0.34, 0.5, 12, true), STONE.light, { p: [0, 0.24, 0] }),
    ...quiet([part(torus(0.45, 0.06, 12, 4), STONE.pale, { p: [0, 0.49, 0], r: [Math.PI / 2, 0, 0] }), part(disc(0.42, 12), "#7d5539", { p: [0, 0.48, 0] })]),
    part(cylinder(0.08, 0.1, 0.6, 6, true), TIMBER.mid, { p: [0, 0.75, 0] }),
  ];
  if (index % 2 === 0) {
    for (const [y, r] of [[1.32, 0.55], [2.05, 0.38], [2.58, 0.24]]) parts.push(paintGradient(at(ball(r, r > 0.5 ? 2 : 1), { p: [0, y, 0] }), LEAF.hedgeDark, LEAF.hedgeTop));
  } else {
    // A twist: one long roll of leaves that winds up to a point.
    const joints = Array.from({ length: 15 }, (_, i) => {
      const t = i / 14;
      const angle = t * Math.PI * 6;
      const r = 0.34 * (1 - t);
      return { p: [Math.sin(angle) * r, 0.98 + t * 1.72, Math.cos(angle) * r] as Vec3, r: 0.23 * (1 - t * 0.72) };
    });
    parts.push(paintGradient(tube(joints, 6, 2), LEAF.hedgeDark, LEAF.hedgeTop), part(cone(0.4, 1.7, 9), LEAF.hedgeDark, { p: [0, 1.72, 0] }));
  }
  return whole(parts);
}

// ---------------------------------------------------------------------------
// What is leapt
// ---------------------------------------------------------------------------

/** The post at each end of a jump: white with a gold ball, and a little flag, so that a jump is seen from far down the course. */
function endPost(x: number, tall: number, flag: string): Geo[] {
  return [
    part(cylinder(0.075, 0.085, tall + 0.3, 8), CLOTH.cream, { p: [x, tall / 2 - 0.15, 0] }),
    ...quiet([part(cylinder(0.082, 0.084, 0.22, 8, true), flag, { p: [x, tall * 0.55, 0] }), part(ball(0.13, 1), ROOF.gold, { p: [x, tall + 0.08, 0] })]),
  ];
}

const BIRCH = { bark: "#efe6d6", mark: "#6d5a4e", cut: "#e8c795", ring: "#c99a63" } as const;

/** A birch log laid across the course, with a thinner one beside it. */
function logs(half: number, deep: number, high: number, seed: number): Geo[] {
  const rng = createRng(seed);
  const parts: Geo[] = [];
  for (const [r, z, long] of [[high / 2, -0.06, half * 2 - 0.1], [high * 0.34, deep / 2 - 0.12, half * 2 - 0.9]] as const) {
    parts.push(part(cylinder(r, r, long, 12, true), BIRCH.bark, { p: [0, r, z], r: [0, 0, Math.PI / 2] }));
    const marks: Geo[] = [];
    // The cut ends: pale wood, with one ring of a year in each, drawn as rounds that lie one on another.
    for (const side of [-1, 1]) {
      for (const [share, colour] of [[1, BIRCH.bark], [0.93, BIRCH.cut], [0.58, BIRCH.ring], [0.46, BIRCH.cut]] as const) {
        marks.push(part(disc(r * share, 12), colour, { p: [side * (long / 2 + (1 - share) * 0.03), r, z], r: [0, 0, (-side * Math.PI) / 2] }));
      }
    }
    for (let i = 0; i < Math.round(long * 1.6); i++) {
      const angle = randRange(rng, -1.4, 1.4);
      const [half, deepHalf] = [randRange(rng, 0.06, 0.17), 0.03];
      const mark = patch([[-half, 0, deepHalf], [half, 0, deepHalf], [half, 0, -deepHalf], [-half, 0, -deepHalf]], BIRCH.mark);
      marks.push(at(mark, { p: [randRange(rng, -long / 2 + 0.3, long / 2 - 0.3), r + Math.cos(angle) * (r + 0.008), z + Math.sin(angle) * (r + 0.008)], r: [angle, 0, 0] }));
    }
    parts.push(...quiet(marks));
  }
  return parts;
}

/** The shape on the sign of a fence, about a metre across and looking along +z. */
function signShape(sign: (typeof MEADOW_FENCES)[number]["sign"]): Geo[] {
  if (sign === "star") return [part(slab(starShape(0.44, 0.2), 0.14), ROOF.gold)];
  if (sign === "moon") return [part(slab(moonShape(0.46, 0.32, "left"), 0.14, 10), "#f3f0ff", { p: [0.2, 0, 0] })];
  return [part(cylinder(0.27, 0.27, 0.15, 16), "#ffab3d", { r: [Math.PI / 2, 0, 0] }), ...Array.from({ length: 8 }, (_, i) => part(cone(0.1, 0.2, 4), "#ffab3d", { p: [Math.sin((i / 8) * Math.PI * 2) * 0.36, Math.cos((i / 8) * Math.PI * 2) * 0.36, 0], r: [0, 0, -(i / 8) * Math.PI * 2] }))];
}

/** A low fence of two striped rails, with its sign held up at both ends on a plum round, to be seen from both sides. */
function fence(h: HurdleSpec): Geo[] {
  const sign = MEADOW_FENCES.find((f) => f.id === h.id)?.sign ?? "star";
  const parts: Geo[] = [];
  for (const y of [h.high * 0.45, h.high - 0.07]) {
    const stripes = 8;
    for (let i = 0; i < stripes; i++) parts.push(part(cylinder(0.07, 0.07, (h.half * 2) / stripes, 7, true), i % 2 ? CLOTH.cream : CLOTH.rose, { p: [-h.half + ((i + 0.5) * h.half * 2) / stripes, y, 0], r: [0, 0, Math.PI / 2] }));
  }
  for (const side of [-1, 1]) {
    const x = side * (h.half + 0.12);
    parts.push(part(cylinder(0.09, 0.1, 1.75, 8), CLOTH.cream, { p: [x, 0.65, 0] }));
    parts.push(part(cylinder(0.55, 0.55, 0.08, 18), CLOTH.plum, { p: [x, 1.72, 0], r: [Math.PI / 2, 0, 0] }));
    parts.push(...quiet([part(torus(0.55, 0.045, 18, 4), CLOTH.cream, { p: [x, 1.72, 0] }), ...put(signShape(sign), x, 1.72, 0)]));
  }
  return parts;
}

/** Something the pony leaps: a hedge with flowers in it, birch logs, or a striped fence with its sign. It lies along x and is leapt along z. The brooks are part of the ground. */
export function buildHurdle(h: HurdleSpec): Geo {
  const seed = Math.round(Math.abs(h.x * 7 + h.z * 13)) + 1;
  if (h.kind === "fence") return whole(fence(h));
  const posts = [-1, 1].flatMap((side) => endPost(side * (h.half + 0.24), 1.35, h.kind === "log" ? CLOTH.sky : CLOTH.rose));
  if (h.kind === "log") return whole([...logs(h.half, h.deep, h.high, seed), ...posts]);
  return whole([buildHedge(h.half * 2, h.deep, h.high, seed, [CLOTH.cream, CLOTH.rose, CLOTH.gold]), ...posts]);
}

// ---------------------------------------------------------------------------
// What is ridden through
// ---------------------------------------------------------------------------

/** How big the word on an arch is written. */
const ARCH_WORD = 1.12;

/** An arch over the course: two striped poles with a line between them, and in the middle a board with the pace to take from here on, to be read from both sides. The first arch is the start, and has a horseshoe between two stars. It is ridden through along +z. */
export function buildArch(arch: Pick<CourseArch, "word">): Geo {
  const top = ARCH.high + 0.78;
  const gallop = arch.word === "gallop";
  const band = arch.word === null ? CLOTH.gold : gallop ? CLOTH.moss : CLOTH.plum;
  const parts: Geo[] = [];
  for (const side of [-1, 1]) {
    const x = side * ARCH.half;
    parts.push(part(cylinder(ARCH.post * 0.62, ARCH.post * 0.85, top + 0.3, 8), CLOTH.cream, { p: [x, top / 2 - 0.15, 0] }));
    for (let i = 0; i < 5; i++) parts.push(...quiet([part(cylinder(ARCH.post * 0.86, ARCH.post * 0.9, 0.42, 8, true), band, { p: [x, 0.55 + i * 1.15, 0] })]));
    parts.push(...quiet([part(ball(0.2, 1), ROOF.gold, { p: [x, top + 0.16, 0] }), part(cylinder(0.3, 0.34, 0.24, 8), STONE.mid, { p: [x, 0.06, 0] })]));
  }
  // The board hangs from a beam that goes from pole to pole.
  parts.push(part(rod([-ARCH.half, top - 0.05, 0], [ARCH.half, top - 0.05, 0], 0.055, 6), TIMBER.pale));
  const y = ARCH.high - 0.02;
  let reach = 2.6;
  if (arch.word === null) {
    parts.push(part(box(5.2, 1.36, 0.14), CLOTH.plum, { p: [0, y, 0] }), ...[-1, 1].map((k) => part(box(5.36, 0.12, 0.2), ROOF.gold, { p: [0, y + k * 0.68, 0] })), ...[-1, 1].map((k) => part(box(0.12, 1.46, 0.2), ROOF.gold, { p: [k * 2.62, y, 0] })));
    for (const turn of [0, Math.PI]) {
      parts.push(...put(horseshoe(1.06), 0, y, 0, 0).map((g) => at(g, { p: [0, 0, turn ? 0.11 : -0.11] })));
      for (const x of [-1.6, 1.6]) parts.push(...put([cutOut(starShape(0.42, 0.2), CLOTH.gold)], turn ? x : -x, y, turn ? 0.08 : -0.08, turn ? 0 : Math.PI).flatMap((g) => quiet([g])));
    }
  } else {
    const face = () => board(arch.word!, { size: ARCH_WORD, weight: 0.075, ink: CLOTH.ink, face: CLOTH.cream, edge: band, margin: 0.09, least: 4.3 });
    // Its rider comes from -z, so the front of the board looks that way; the other side can be read as well.
    parts.push(...put([face()], 0, y, -0.13, Math.PI), ...put([face()], 0, y, 0.13));
    reach = 2.3;
  }
  // Bunting from the board out to the poles.
  const flags = [CLOTH.rose, CLOTH.gold, CLOTH.sky, CLOTH.moss, CLOTH.cream];
  for (const side of [-1, 1]) {
    const run = ARCH.half - reach - 0.55;
    for (let i = 0; i < 5; i++) {
      const x = side * (reach + 0.45 + (run * (i + 0.5)) / 5);
      const drop = top - 0.1;
      for (const flip of [1, -1]) {
        const g = new THREE.BufferGeometry();
        g.setAttribute("position", new THREE.Float32BufferAttribute([-0.24 * flip, 0, 0, 0, -0.62, 0, 0.24 * flip, 0, 0], 3));
        g.computeVertexNormals();
        parts.push(at(paint(g, flags[(i + (side > 0 ? 2 : 0)) % 5]), { p: [x, drop, 0] }));
      }
    }
  }
  return whole(parts);
}

/** The arch of roses in the riding meadow, `half` metres from each post to its middle; ridden through along z. */
export function buildGardenArch(half: number): Geo {
  const rng = createRng(29);
  const spring = 2.35;
  const parts: Geo[] = [-1, 1].map((side) => part(cylinder(0.09, 0.12, spring + 0.3, 8), TIMBER.pale, { p: [side * half, spring / 2 - 0.15, 0] }));
  parts.push(part(torus(half, 0.09, 16, 5, Math.PI), TIMBER.pale, { p: [0, spring, 0] }));
  const roses = [CLOTH.rose, CLOTH.cream, CLOTH.coral];
  const clump = (x: number, y: number, i: number) => {
    const size = randRange(rng, 0.2, 0.3);
    parts.push(part(ball(size, 0), i % 2 ? LEAF.hedge : LEAF.hedgeTop, { p: [x, y, randRange(rng, -0.1, 0.1)], r: [rng() * 3, rng() * 3, 0] }));
    if (i % 2 === 0) for (const z of [-1, 1]) parts.push(...quiet([part(ball(0.11, 0), roses[i % 3], { p: [x + randRange(rng, -0.1, 0.1), y + randRange(rng, -0.1, 0.1), z * (size + 0.02)] })]));
  };
  for (let i = 0; i < 6; i++) for (const side of [-1, 1]) clump(side * half, 0.2 + i * 0.4, i + (side > 0 ? 1 : 0));
  for (let i = 0; i <= 14; i++) {
    const angle = (i / 14) * Math.PI;
    clump(Math.cos(angle) * half, spring + Math.sin(angle) * half, i);
  }
  return whole(parts);
}

// ---------------------------------------------------------------------------
// The other things of the riding meadow
// ---------------------------------------------------------------------------

/** The little shed: blue boards, a door with a heart in it in front, and nothing but boards behind. */
export function buildShed(): Geo {
  const [half, wall, ridge] = [1.25, 2, 3.1];
  const parts: Geo[] = [part(box(half * 2, wall + 0.3, half * 2), "#6f9fbd", { p: [0, wall / 2 - 0.15, 0] })];
  const trim: Geo[] = [];
  for (let i = 0; i < 6; i++) for (const side of [-1, 1]) trim.push(part(box(0.04, wall, 0.03), "#5a86a3", { p: [-half + 0.22 + i * 0.41, wall / 2, side * (half + 0.01)] }), part(box(0.03, wall, 0.04), "#5a86a3", { p: [side * (half + 0.01), wall / 2, -half + 0.22 + i * 0.41] }));
  const gable = new THREE.Shape();
  gable.moveTo(-half, 0);
  gable.lineTo(half, 0);
  gable.lineTo(0, ridge - wall - 0.08);
  gable.closePath();
  for (const side of [-1, 1]) parts.push(part(slab(gable, 0.1), "#7fadc9", { p: [0, wall - 0.01, side * (half - 0.04)] }));
  // The ridge goes from front to back.
  const rise = ((ridge - wall) * (half + 0.24)) / half;
  for (const side of [-1, 1]) parts.push(...slope(half * 2 + 0.32, half + 0.24, rise, ROOF.plum, 3).map((g) => at(g, { p: [0, 0, half + 0.24] })).map((g) => at(g, { p: [0, ridge - rise, 0], r: [0, (side * Math.PI) / 2, 0] })));
  parts.push(part(box(0.2, 0.14, half * 2 + 0.4), ROOF.gold, { p: [0, ridge + 0.1, 0] }));
  trim.push(part(box(1.16, 1.72, 0.08), CLOTH.cream, { p: [0, 0.84, half + 0.02] }), part(box(0.98, 1.6, 0.08), CLOTH.coral, { p: [0, 0.8, half + 0.06] }), part(ball(0.06, 1), ROOF.gold, { p: [0.34, 0.82, half + 0.13] }));
  trim.push(at(cutOut(heartShape(0.17), CLOTH.cream), { p: [0, 1.2, half + 0.105] }));
  parts.push(...quiet(trim));
  return whole(parts);
}

/** A pole for a flag, in a round stone foot, with a gold ball on its top. */
export const FLAG_POLE = { high: 4.7 } as const;
export function buildFlagPole(): Geo {
  const { high } = FLAG_POLE;
  return whole([
    part(cylinder(0.045, 0.06, high + 0.2, 7, true), TIMBER.pale, { p: [0, (high - 0.2) / 2, 0] }),
    ...quiet([part(cylinder(0.2, 0.26, 0.42, 9), STONE.light, { p: [0, 0, 0] }), part(ball(0.11, 1), ROOF.gold, { p: [0, high + 0.05, 0] })]),
  ]);
}

/** A barrel of apples. */
export function buildBarrel(): Geo {
  const outline = [[0.45, -0.2], [0.47, 0.02], [0.57, 0.36], [0.58, 0.62], [0.5, 1.02], [0.42, 1.02], [0.42, 0.94], [0.01, 0.94]] as const;
  const parts: Geo[] = [part(turned(outline, 14), TIMBER.light)];
  for (const [y, r] of [[0.18, 0.525], [0.86, 0.545]]) parts.push(...quiet([part(torus(r, 0.032, 14, 3), METAL.iron, { p: [0, y, 0], r: [Math.PI / 2, 0, 0] })]));
  for (const [x, z, y] of [[0.2, 0.04, 1.03], [-0.17, 0.13, 1.03], [-0.05, -0.2, 1.03], [0.02, 0.02, 1.2], [0.13, 0.25, 1.02], [-0.25, -0.1, 1.02]]) parts.push(...quiet([part(ball(0.15, 1), y > 1.1 ? FRUIT.appleDark : FRUIT.apple, { p: [x, y, z] })]));
  return whole(parts);
}

/** Three bales of hay, one on top of two. */
export function buildHay(): Geo {
  const bale = (): Geo[] => [
    paintGradient(box(1.3, 0.6, 0.72), HAY.mid, HAY.light),
    ...quiet([
      ...[-0.36, 0.36].map((x) => part(box(0.05, 0.63, 0.75), HAY.dark, { p: [x, 0, 0] })),
      ...[-0.5, -0.1, 0.24, 0.52].map((x, i) => part(rod([x, 0.28, (i % 2 ? 1 : -1) * 0.34], [x + 0.16, 0.4, (i % 2 ? 1 : -1) * 0.46], 0.022, 3), HAY.light)),
    ]),
  ];
  return whole([...put(bale(), 0, 0.28, -0.37), ...put(bale(), 0, 0.28, 0.37), ...put(bale(), 0.05, 0.88, 0, 1.45)]);
}

// ---------------------------------------------------------------------------
// What holds Milo up
// ---------------------------------------------------------------------------

const COVERS = [CLOTH.plum, CLOTH.moss, CLOTH.rose, CLOTH.sky, CLOTH.gold, CLOTH.coral] as const;

/** A stack of giant books, one for every sixty centimetres of its height, each turned a little from the one under it. */
export function buildBookStack(step: Pick<StepSpec, "height" | "radius">): Geo {
  const count = Math.max(1, Math.round(step.height / 0.6));
  const thick = step.height / count;
  const parts: Geo[] = [];
  for (let i = 0; i < count; i++) {
    const cover = COVERS[(i * 2 + count) % COVERS.length];
    const [half, deep] = [step.radius * 0.94, step.radius * 0.68];
    const book = [
      part(box(half * 2, 0.09, deep * 2), cover, { p: [0, 0.045, 0] }),
      part(box(half * 2, 0.09, deep * 2), cover, { p: [0, thick - 0.045, 0] }),
      part(box(half * 2 - 0.16, thick - 0.17, deep * 2 - 0.14), CLOTH.cream, { p: [0.05, thick / 2, 0] }),
      ...[0.32, 0.5, 0.68].map((t) => part(box(half * 2 - 0.15, 0.018, deep * 2 - 0.13), "#dccdab", { p: [0.05, thick * t, 0] })),
      // The rounded back, with gold bands on it.
      part(cylinder(thick / 2, thick / 2, deep * 2, 10), cover, { p: [-half + 0.02, thick / 2, 0], r: [Math.PI / 2, 0, 0], s: [0.62, 1, 1] }),
      ...[-0.5, 0.5].map((k) => part(cylinder(thick / 2 + 0.014, thick / 2 + 0.014, 0.09, 10, true), ROOF.gold, { p: [-half + 0.02, thick / 2, k * deep], r: [Math.PI / 2, 0, 0], s: [0.66, 1, 0.955] })),
    ];
    parts.push(...put(book, 0, i * thick, 0, [0.12, -0.2, 0.3, -0.08, 0.2][i % 5] + (i % 2 ? Math.PI : 0)));
  }
  // The lowest book goes a little way into the grass.
  parts.push(part(box(step.radius * 1.6, 0.3, step.radius * 1.1), STONE.dark, { p: [0, -0.14, 0] }));
  return whole(parts);
}

/** A stepping stone: a flat-topped boulder that stands on the bed of the moat, green where the water reaches it, with moss on its rim. */
export function buildStone(step: Pick<StepSpec, "height" | "radius" | "id">): Geo {
  const { height: h, radius: r } = step;
  const seed = [...step.id].reduce((sum, letter) => sum + letter.charCodeAt(0), 0);
  const rng = createRng(seed);
  const shade = [GREY.light, STONE.light, GREY.light][seed % 3];
  const parts: Geo[] = [
    part(turned([[r * 0.72, -0.3], [r * 0.82, h - 0.75], [r * 0.95, h - 0.4]], 14), GREY.moss),
    part(turned([[r * 0.95, h - 0.4], [r, h - 0.22], [r * 0.97, h - 0.07], [r * 0.86, h]], 14), GREY.mid),
    part(turned([[r * 0.86, h], [0.001, h + 0.001]], 14), shade),
  ];
  for (let i = 0; i < 5; i++) {
    const angle = randRange(rng, 0, 1) + (i / 5) * Math.PI * 2;
    parts.push(part(ball(0.17, 0), i % 2 ? GREY.moss : LEAF.hedge, { p: [Math.sin(angle) * r * 0.93, h - 0.16, Math.cos(angle) * r * 0.93], s: [1.1, 0.5, 0.55], r: [0, angle, 0] }));
  }
  return whole(parts);
}

/** The haystack behind the stables: round, tied about with twine, with a springy top. */
export function buildHaystack(spec: Pick<BouncerSpec, "capRadius" | "capHeight">): Geo {
  const { capRadius: r, capHeight: h } = spec;
  const parts: Geo[] = [
    part(turned([[r * 1.04, -0.2], [r * 1.05, h * 0.3], [r * 0.98, h * 0.55]], 18), HAY.mid),
    part(turned([[r * 0.98, h * 0.55], [r * 0.86, h * 0.8], [r * 0.6, h * 0.95], [0.001, h]], 18), HAY.light),
    part(torus(r * 1.03, 0.045, 18, 3), HAY.dark, { p: [0, h * 0.33, 0], r: [Math.PI / 2, 0, 0] }),
  ];
  const rng = createRng(31);
  for (let i = 0; i < 26; i++) {
    const angle = (i / 26) * Math.PI * 2 + rng() * 0.2;
    const y = randRange(rng, 0.05, h * 0.62);
    const [sx, cz] = [Math.sin(angle), Math.cos(angle)];
    parts.push(part(rod([sx * r * 0.98, y, cz * r * 0.98], [sx * (r + 0.07), y - 0.16, cz * (r + 0.07)], 0.025, 3), i % 2 ? HAY.dark : HAY.light));
  }
  for (let i = 0; i < 30; i++) {
    // Loose straws lying every way on top.
    const [angle, d] = [i * 2.4, 0.16 + 0.68 * Math.sqrt(i / 30)];
    const [x, z] = [Math.sin(angle) * r * d, Math.cos(angle) * r * d];
    const y = h * (1.0 - 0.16 * d ** 3) - 0.012;
    const straw = patch([[-0.17, 0, 0.02], [0.17, 0, 0.02], [0.17, 0, -0.02], [-0.17, 0, -0.02]], i % 3 ? HAY.mid : HAY.dark);
    parts.push(at(straw, { p: [x, Math.min(y + 0.012, h - 0.002), z], r: [0, angle * 1.7, 0] }));
  }
  return whole(parts);
}

/** The great bridge up to the gate: honey stone on three round arches, paved, with a wall on each side and a lamp at both ends and in the middle. In its own space z runs along the deck, x across it, and y is the real height. */
export function buildGreatBridge(bridge: BridgeSpec): Geo {
  const half = bridge.length / 2;
  const wide = bridge.width;
  const deck = (s: number) => bridgeDeckHeight(bridge, s);
  // Its side, drawn along x with the deck on top, and then pushed out to the bridge's whole width.
  const side = new THREE.Shape();
  side.moveTo(-half, deck(-half) - 0.06);
  for (let i = 1; i <= 20; i++) {
    const s = -half + (i / 20) * bridge.length;
    side.lineTo(s, deck(s) - 0.06);
  }
  const bottom = -2.2;
  side.lineTo(half, bottom + 1.6);
  side.lineTo(5.1, bottom);
  // The three arches, from the far one back.
  const [span, spring] = [1.22, -0.25];
  for (const middle of [3, 0, -3]) {
    side.lineTo(middle + span, bottom);
    side.lineTo(middle + span, spring);
    side.absarc(middle, spring, span, 0, Math.PI, false);
    side.lineTo(middle - span, bottom);
  }
  side.lineTo(-5.1, bottom);
  side.lineTo(-half, bottom + 1.6);
  side.closePath();
  const parts: Geo[] = [paintGradient(at(slab(side, wide - 0.1, 7), { r: [0, -Math.PI / 2, 0] }), STONE.dark, STONE.light)];
  for (const x of [-1, 1]) {
    for (const s of [-3, 0, 3]) parts.push(part(torus(span + 0.1, 0.13, 10, 3, Math.PI), STONE.pale, { p: [x * (wide / 2 - 0.06), spring, s], r: [0, Math.PI / 2, 0] }));
    // The wall along the side, stone by stone, and a paler course on top.
    const pieces = 14;
    const step = bridge.length / pieces;
    for (let i = 0; i < pieces; i++) {
      const s = -half + (i + 0.5) * step;
      const slope = Math.atan((deck(s + 0.1) - deck(s - 0.1)) / 0.2);
      parts.push(part(box(0.28, 0.72, step + 0.01), i % 2 ? STONE.light : STONE.mid, { p: [x * (wide / 2 - 0.15), deck(s) + 0.28, s], r: [-slope, 0, 0] }));
      parts.push(part(box(0.4, 0.14, step + 0.02), STONE.pale, { p: [x * (wide / 2 - 0.15), deck(s) + 0.7, s], r: [-slope, 0, 0] }));
    }
    for (const s of [-half + 0.3, 0, half - 0.3]) {
      const y = deck(s);
      const px = x * (wide / 2 - 0.13);
      parts.push(part(box(0.5, 1.3, 0.5), STONE.light, { p: [px, y + 0.5, s] }), part(box(0.62, 0.14, 0.62), STONE.pale, { p: [px, y + 1.2, s] }));
      parts.push(part(ball(0.2, 1), WINDOW.lit, { p: [px, y + 1.52, s] }), part(cone(0.24, 0.24, 6), ROOF.gold, { p: [px, y + 1.8, s] }), part(cylinder(0.13, 0.17, 0.1, 6), METAL.iron, { p: [px, y + 1.32, s] }));
    }
  }
  // The paving, a row of stones at a time.
  const rows = 22;
  const row = bridge.length / rows;
  for (let i = 0; i < rows; i++) {
    const s = -half + (i + 0.5) * row;
    const slope = Math.atan((deck(s + 0.1) - deck(s - 0.1)) / 0.2);
    const cut = i % 2 ? 0.55 : -0.55;
    for (const [from, to, k] of [[-wide / 2 + 0.28, cut, 0], [cut, wide / 2 - 0.28, 1]] as const) parts.push(part(box(to - from - 0.04, 0.12, row - 0.04), PAVING.stones[(i + k) % 3], { p: [(from + to) / 2, deck(s) - 0.06, s], r: [-slope, 0, 0] }));
  }
  parts.push(...[-1, 1].map((k) => patch([[-wide / 2 + 0.2, deck(k * half) - 0.05, k * half], [wide / 2 - 0.2, deck(k * half) - 0.05, k * half], [wide / 2 - 0.2, deck(k * half) - 0.6, k * half + 0.01 * k], [-wide / 2 + 0.2, deck(k * half) - 0.6, k * half + 0.01 * k]], STONE.dark)));
  return whole(parts);
}
