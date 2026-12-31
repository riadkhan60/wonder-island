/**
 * The places of the helping jobs, each in three parts: what stays there all
 * along (the bed of earth, the snow, the sand), what a child finds there
 * before helping (wilted flowers, a lantern gone dark, a heap of sand, a
 * seed, a mound of earth, a birdhouse fallen to the ground, a toy rocket on
 * its pad, a clam shut and asleep), and what grows there after (flowers in
 * bloom, a lantern's glow, a sandcastle, a pumpkin, a fossil, a pool of water
 * with a bird come to drink, a birdhouse hung up with a bird on its roof, a
 * flag where a rocket went up, a clam wide awake with its pearl). A kite, a
 * race flag and a new door are there before and after: a kite lies in the
 * grass and then flies, a race flag has slid down its pole and then flies
 * from the top, and a door lies bare on its trestles and then shines in its
 * new paint. A brass bell hangs on its stand all along, dull and then
 * shining. A clockwork robot stands run down, and then tall and waving. A big
 * pinwheel is there all along, wound in ivy and then free to turn. Every part
 * is one geometry, so the six places of a world cost three draw calls.
 */
import * as THREE from "three";
import type { JobKind, JobSpec, JobSpotSpec } from "@/game/world/types";
import {
  at,
  ball,
  box,
  capsule,
  cone,
  cylinder,
  dome,
  extrude,
  madeOf,
  merge,
  paint,
  paintFaces,
  paintGradient,
  part,
  rod,
  skin,
  starShape,
  swayByHeight,
  topAt,
  torus,
  tube,
  turned,
  turnTo,
  twoSided,
  type Triangle,
  type Vec3,
} from "../lib/geometry";
import { layOn } from "../lib/settle";
import { GEM_RAINBOW } from "../lib/palette";
import { pumpkinParts } from "../lib/pumpkin";
import { TRACK } from "../worlds/canyon/palette";
import { GROUND, WATER } from "../worlds/savanna/palette";
import { SITE, TIMBER } from "../worlds/town/palette";
import { buildClockwork, CLOCKWORK } from "./clockworkModel";
import { FLAG_HOIST, flagMatrix } from "./flag";
import { KITE_LINE } from "./kite";
import { buildNetRack, NET } from "./netModel";
import { PINWHEEL } from "./pinwheel";
import { buildIvy, buildPole, buildWheel } from "./pinwheelModel";
import { buildSleepyWindow } from "./shutterModel";
import { buildFlatAnimal, buildFullAnimal, buildPump } from "./softAnimals";

export interface JobModels {
  /** Always there. */
  base: THREE.BufferGeometry;
  /** There until Milo helps. */
  before: THREE.BufferGeometry;
  /** Grows when Milo helps, and stays. */
  after: THREE.BufferGeometry;
  /** Where the eye should go: the height of the sparkle over a place that needs help, and of a lantern's flame. */
  focus: number;
}

/** How close Milo must come to a place to help there, measured on the ground from its middle. */
export const JOB_REACH = 2.3;

/**
 * Which way the thing at a job's place is turned: the way its world's breeze
 * blows, where there is one; else the way the place itself says (a new door
 * lies pointing at its house); else a way of its own, so no two look quite alike.
 */
export function placeTurn(job: JobSpec, index: number): number {
  return job.breeze ?? job.spots[index].turn ?? index * 2.4 + 0.6;
}

/** What lies flat on the ground: on a gentle slope one side of it would be under the grass if it did not lean. */
const LIES: readonly JobKind[] = ["water", "build", "plant", "dig", "fill", "wake"];
/** How far from its middle such a thing reaches. */
export const LIES_WIDE = 0.9;

/** How the thing at a job's place stands: upright and turned as it is, or, if it lies flat, leaning as the ground leans. */
export function stanceOf(kind: JobKind, spot: JobSpotSpec, turn: number, ground: (x: number, z: number) => number): THREE.Quaternion {
  const stance = new THREE.Object3D();
  stance.position.set(spot.x, spot.y, spot.z);
  if (LIES.includes(kind)) layOn(stance, ground, LIES_WIDE, turn);
  else stance.rotation.y = turn;
  return stance.quaternion;
}

/** Which way what waits at a job's place is turned until Milo helps: a race flag hangs its own way, and flies the way of the breeze. */
export function waitingTurn(job: JobSpec, index: number): number {
  return job.spots[index].turn ?? placeTurn(job, index);
}

/**
 * The colour each of a job's places takes, each of the six its own: for its
 * flag, its bird, its rocket and the star the rocket becomes, its kite, its
 * race flag, its door's new paint.
 */
export function placeColour(index: number, kind?: JobKind): string {
  return kind === "raise" ? RACE_FLAG.colours[index % RACE_FLAG.colours.length] : GEM_RAINBOW[(index * 3) % GEM_RAINBOW.length];
}

/**
 * What stops Milo at a job's place: a round post or heap `radius` across and
 * `height` high, or, for a long thing, a box that reaches `radius` to either
 * side of it and `length` along it, turned the way its place is.
 */
export interface JobSolid {
  radius: number;
  height: number;
  length?: number;
}

/**
 * What Milo bumps into at each job's place. It is the same before and after,
 * so nothing ever appears around him: only where something stands there all
 * along (a lantern, a heap of sand and then a castle, a sack of seeds and then
 * a pumpkin). He walks through flowers and over a mound of earth.
 */
export const JOB_SOLIDS: Record<JobKind, JobSolid | null> = {
  water: null,
  light: { radius: 0.42, height: 1.05 },
  build: { radius: 0.6, height: 0.8 },
  plant: { radius: 0.4, height: 0.6 },
  dig: null,
  // A drinking pool is shallow: he wades in, as he walks through a flower bed.
  fill: null,
  // Only the bamboo post a birdhouse hangs from: he walks under the house, as under a branch.
  hang: { radius: 0.16, height: 1.1 },
  // Only the very middle of a launch pad: the rocket, and then the pole of the flag it leaves. He walks over the pad.
  launch: { radius: 0.16, height: 1 },
  // A clam's shell, as high as its back when it lies shut: he walks round it, or swims over and lands on it.
  wake: { radius: 0.5, height: 0.4 },
  // Only the peg a kite is tied to: he steps over the kite in the grass, and its line once it flies.
  fly: { radius: 0.1, height: 0.45 },
  // Only a flag's pole and the middle of the old tyre it stands in: he steps over the tyre, and the flag is cloth.
  raise: { radius: 0.16, height: 1.1 },
  // A new door on its trestles: a box as long and as wide as the door (NEW_DOOR), up to its face.
  // He walks through the little tin of paint beside it.
  paint: { radius: 0.5, height: 0.55, length: 0.975 },
  // A bell on its stand, up to its beam: round, a little inside its posts, as he can brush past their ends.
  polish: { radius: 0.4, height: 1.05 },
  // A net on its rack: a thin fence as long as the rack.
  mend: { radius: 0.12, height: 1.1, length: NET.half },
  // A seedling, and the twig beside it: he brushes past, as through a flower bed.
  prop: null,
  // A clockwork robot, up to its head.
  wind: { radius: CLOCKWORK.radius, height: CLOCKWORK.solid },
  // The wall a sleepy window is in: he walks round it, and its shutters swing open past him.
  open: { radius: 0.5, height: 0.95 },
  // A soft animal lies flat, and he walks over it. Once it is full it is solid to him, which the fair sees to (PumpedAnimals).
  pump: null,
  // A pinwheel's flowerpot, up along its pole: the wheel goes round over his ears.
  spin: { radius: 0.3, height: 1.1 },
};

const SOIL = "#7a5235";
const SOIL_DARK = "#5e3f28";

/** Flowers in a bed: where they stand, how tall they grow, and the colour of their petals. */
const FLOWERS: readonly { x: number; z: number; height: number; petal: string }[] = [
  { x: 0, z: 0, height: 0.74, petal: "#ff8fb1" },
  { x: 0.36, z: 0.14, height: 0.58, petal: "#c59bff" },
  { x: -0.32, z: 0.24, height: 0.62, petal: "#ff9a76" },
  { x: -0.12, z: -0.38, height: 0.54, petal: "#fff1f6" },
  { x: 0.28, z: -0.32, height: 0.66, petal: "#8fc8ff" },
];

/** How far the head of a flower in bloom moves in the breeze. Its stem moves less, more and more towards the ground. */
const HEAD_SWAY = 0.035;
/** Flowers are drawn this much taller than FLOWERS says, so a child sees them from across a meadow. */
const GROWN = 1.2;

const DRY = new THREE.Color("#a08c6e");
const shade = new THREE.Color();

/** A flower's colour once it has gone thirsty: paler, and browner. */
function faded(hex: string): string {
  return `#${shade.set(hex).lerp(DRY, 0.32).getHexString()}`;
}

/** A round bed of earth with a ring of pale stones round it. */
function bed(radius: number, earth: string, stones: readonly string[]): THREE.BufferGeometry[] {
  const parts = [part(cylinder(radius * 0.92, radius, 0.34, 14), earth, { p: [0, -0.1, 0] })];
  const count = 9;
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2 + 0.2;
    parts.push(
      part(ball(0.12, 0), stones[i % stones.length], {
        p: [Math.cos(angle) * radius, 0.05, Math.sin(angle) * radius],
        r: [0, angle, 0],
        s: [1.1, 0.6, 0.9],
      }),
    );
  }
  return parts;
}

function flowerBed(): JobModels {
  const base = merge(bed(0.86, SOIL, ["#d9d0c2", "#c4b8a6"]));

  // Before: the earth dry and cracked, every stem bent over near its top, its flower hanging its head, the leaves gone yellow.
  const wilted: THREE.BufferGeometry[] = [part(cylinder(0.76, 0.78, 0.03, 14), "#b48f63", { p: [0, 0.08, 0] })];
  for (let k = 0; k < 6; k++) {
    const angle = (k / 6) * Math.PI * 2 + 0.5;
    const out = 0.42 + (k % 2) * 0.14;
    wilted.push(part(box(0.26, 0.012, 0.024), "#6f4d31", { p: [Math.cos(angle) * out, 0.1, Math.sin(angle) * out], r: [0, 0.5 - angle, 0] }));
  }
  FLOWERS.forEach(({ x, z, height, petal }, i) => {
    const tall = height * GROWN;
    const away = Math.atan2(z, x) + (i === 0 ? 0.8 : 0);
    const dx = Math.cos(away);
    const dz = Math.sin(away);
    const knee: Vec3 = [x + dx * 0.04, tall * 0.84, z + dz * 0.04];
    const tip: Vec3 = [x + dx * 0.21, tall * 0.76, z + dz * 0.21];
    const dry = faded(petal);
    wilted.push(paint(rod([x, 0.04, z], knee, 0.026, 4), "#9c9a5a"));
    wilted.push(paint(rod(knee, tip, 0.024, 4), "#9c9a5a"));
    // A shut flower hanging from the tip, with a limp petal on either side.
    wilted.push(part(ball(0.13, 0), dry, { p: [tip[0], tip[1] - 0.1, tip[2]], s: [0.85, 1.2, 0.85] }));
    for (const side of [-1, 1]) {
      wilted.push(part(ball(0.105, 0), dry, { p: [tip[0] - dz * side * 0.115, tip[1] - 0.15, tip[2] + dx * side * 0.115], s: [0.55, 1.3, 0.55] }));
    }
    wilted.push(part(ball(0.085, 0), "#b6a865", { p: [x - dz * 0.11, 0.15, z + dx * 0.11], r: [0, away, -0.4], s: [1.7, 0.25, 0.95] }));
  });

  // After: every stem straight, with an open flower on top.
  const blooming: THREE.BufferGeometry[] = [];
  FLOWERS.forEach(({ x, z, height, petal }, i) => {
    const tall = height * GROWN;
    const stem = paint(rod([0, 0, 0], [0, tall, 0], 0.03, 4), "#4fa85c");
    blooming.push(swayByHeight(stem, HEAD_SWAY).translate(x, 0.04, z));
    const top: Vec3 = [x, tall + 0.06, z];
    blooming.push(part(ball(0.075, 0), "#ffd43b", { p: top }, 0, HEAD_SWAY));
    for (let k = 0; k < 5; k++) {
      const angle = (k / 5) * Math.PI * 2 + i;
      blooming.push(
        part(ball(0.095, 0), petal, {
          p: [top[0] + Math.cos(angle) * 0.11, top[1] - 0.005, top[2] + Math.sin(angle) * 0.11],
          r: [0, -angle, 0.35],
          s: [1.1, 0.42, 0.7],
        }, 0, HEAD_SWAY),
      );
    }
    const leaf = 0.18 + (i % 2) * 0.12;
    blooming.push(part(ball(0.1, 0), "#5fb85a", { p: [x + 0.08, leaf, z], r: [0, i, 0.5], s: [1.4, 0.25, 0.6] }, 0, HEAD_SWAY * 0.3));
  });

  return { base, before: merge(wilted), after: merge(blooming), focus: 0.5 };
}

/** An ice lantern on a mound of snow: frosted glass while it is dark, glass that glows once it is lit. */
function iceLantern(): JobModels {
  const ice = "#cfe8ff";
  const pillar = "#b4d8fb";
  const parts: THREE.BufferGeometry[] = [
    part(dome(0.58, 10, 4), "#f6f9ff", { s: [1, 0.42, 1] }),
    part(box(0.6, 0.08, 0.6), ice, { p: [0, 0.24, 0] }),
    part(box(0.66, 0.09, 0.66), ice, { p: [0, 0.82, 0] }),
    part(cone(0.3, 0.2, 4), pillar, { p: [0, 0.96, 0], r: [0, Math.PI / 4, 0] }),
  ];
  for (const [x, z] of [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ]) {
    parts.push(part(box(0.09, 0.52, 0.09), pillar, { p: [x * 0.25, 0.53, z * 0.25] }));
  }

  /** A pane of glass on each side, between the pillars, from one colour at the bottom to another at the top. */
  const panes = (bottom: string, top: string) =>
    [0, 1, 2, 3].map((k) => paintGradient(box(0.42, 0.48, 0.03), bottom, top).translate(0, 0.53, 0.235).rotateY((k * Math.PI) / 2));

  // Before: frosted glass, and a wisp of smoke over the roof where the flame went out.
  const dark = merge([
    ...panes("#c2d4e6", "#dce8f5"),
    part(ball(0.045, 0), "#b9bcc8", { p: [0.02, 1.1, 0] }),
    part(ball(0.055, 0), "#cdd0da", { p: [-0.03, 1.17, 0.02] }),
  ]);

  // After: the glass glows with the flame behind it. It is drawn unlit (see Jobs), so it is bright on every side.
  const lit = merge(panes("#fff4c4", "#ffc35c"));

  return { base: merge(parts), before: dark, after: lit, focus: 0.55 };
}

/** A patch of damp sand with a bucket and spade: a heap of sand before, a sandcastle after. */
function sandcastle(): JobModels {
  const sand = "#f2cf86";
  const base = merge([
    part(cylinder(0.86, 0.95, 0.22, 14), "#e2c07e", { p: [0, -0.06, 0] }),
    part(cylinder(0.15, 0.12, 0.24, 10), "#ff6b6b", { p: [0.78, 0.15, 0.36] }),
    part(torus(0.135, 0.014, 10, 4, Math.PI), "#ffd43b", { p: [0.78, 0.26, 0.36], r: [0, 0.4, 0] }),
    paint(rod([0.68, 0.05, -0.5], [0.34, 0.05, -0.74], 0.025, 5), "#ffd43b"),
    part(box(0.14, 0.03, 0.18), "#ffd43b", { p: [0.754, 0.04, -0.448], r: [0, Math.atan2(0.34, 0.24), 0] }),
  ]);

  const heap = merge([
    part(dome(0.56, 12, 5), "#f0d391", { p: [0, 0.03, 0], s: [1, 0.95, 1] }),
    part(ball(0.14, 0), "#e9c77f", { p: [0.48, 0.07, 0.2], s: [1, 0.55, 1] }),
    part(ball(0.11, 0), "#e9c77f", { p: [-0.42, 0.06, 0.32], s: [1, 0.55, 1] }),
  ]);

  const castle: THREE.BufferGeometry[] = [
    // The keep, with its battlements.
    part(cylinder(0.24, 0.28, 0.72, 10), sand, { p: [0, 0.41, 0] }),
    // Four towers with pointed roofs, and the walls between them.
    part(box(0.62, 0.26, 0.12), sand, { p: [0, 0.17, 0.36] }),
    part(box(0.62, 0.26, 0.12), sand, { p: [0, 0.17, -0.36] }),
    part(box(0.12, 0.26, 0.62), sand, { p: [0.36, 0.17, 0] }),
    part(box(0.12, 0.26, 0.62), sand, { p: [-0.36, 0.17, 0] }),
    // The door, and a little flag that takes the colour of its place.
    part(box(0.13, 0.17, 0.03), "#c08a45", { p: [0, 0.12, 0.43] }),
    paint(rod([0, 0.76, 0], [0, 1.02, 0], 0.014, 4), "#8a5a3b"),
    part(box(0.2, 0.12, 0.015), "#ffffff", { p: [0.1, 0.95, 0] }, 1, 0.02),
  ];
  for (let k = 0; k < 5; k++) {
    const angle = (k / 5) * Math.PI * 2;
    castle.push(part(box(0.09, 0.09, 0.09), sand, { p: [Math.cos(angle) * 0.2, 0.81, Math.sin(angle) * 0.2], r: [0, -angle, 0] }));
  }
  for (const [x, z] of [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ]) {
    castle.push(part(cylinder(0.12, 0.14, 0.48, 8), sand, { p: [x * 0.36, 0.29, z * 0.36] }));
    castle.push(part(cone(0.15, 0.22, 8), "#e8b867", { p: [x * 0.36, 0.64, z * 0.36] }));
  }

  // Drawn a fifth bigger than the numbers above, so it stands a little taller than Milo's knees.
  return { base, before: heap, after: merge(castle).scale(1.2, 1.2, 1.2), focus: 0.45 };
}

/** A patch of dug earth in rows: a sack of seeds and a marker before, a pumpkin with its vine after. */
function pumpkinPatch(): JobModels {
  const base = merge([
    part(cylinder(0.72, 0.82, 0.26, 12), "#6d4a30", { p: [0, -0.08, 0] }),
    part(capsule(0.05, 0.9, 6, 2), SOIL_DARK, { p: [0, 0.06, -0.28], r: [0, 0, Math.PI / 2] }),
    part(capsule(0.05, 0.9, 6, 2), SOIL_DARK, { p: [0, 0.06, 0.28], r: [0, 0, Math.PI / 2] }),
  ]);

  const seed = merge([
    // A little wooden marker with a picture of what will grow.
    paint(rod([0.42, 0, 0.42], [0.42, 0.55, 0.42], 0.02, 5), "#b98863"),
    part(box(0.26, 0.2, 0.03), "#ffe0b0", { p: [0.42, 0.55, 0.44], r: [0, Math.PI / 4, 0] }),
    part(ball(0.06, 0), "#ff9a3a", { p: [0.42, 0.55, 0.465], r: [0, Math.PI / 4, 0], s: [1, 0.85, 0.4] }),
    // A little sack of seeds, open at the top, with a few spilled beside it.
    part(cylinder(0.2, 0.26, 0.3, 10), "#d9b98a", { p: [0, 0.2, 0] }),
    part(torus(0.18, 0.04, 10, 5), "#c9a674", { p: [0, 0.35, 0], r: [Math.PI / 2, 0, 0] }),
    part(cylinder(0.16, 0.16, 0.02, 10), "#fff4dc", { p: [0, 0.34, 0] }),
    part(ball(0.035, 0), "#fff4dc", { p: [0.3, 0.07, -0.08], s: [1, 0.5, 0.7] }),
    part(ball(0.035, 0), "#fff4dc", { p: [0.36, 0.07, 0.02], r: [0, 1, 0], s: [1, 0.5, 0.7] }),
    part(ball(0.035, 0), "#fff4dc", { p: [0.27, 0.07, 0.1], r: [0, 2, 0], s: [1, 0.5, 0.7] }),
  ]);

  const leaf = (x: number, z: number, turn: number) =>
    part(ball(0.2, 1), "#5fb85a", { p: [x, 0.09, z], r: [0, turn, 0.12], s: [1.25, 0.16, 0.85] }, 0, 0.015);
  const pumpkin = merge([
    ...pumpkinParts(
      { radius: 0.42, squash: 0.8, ribs: 8, crease: 0.1, aroundPerRib: 2, rings: 6 },
      { bottom: "#f57f2e", top: "#ffa94d", creaseShade: 0.2, stalk: "#7c9a48" },
    ).map((piece) => piece.translate(0, 0.04, 0)),
    leaf(-0.52, 0.2, 0.6),
    leaf(0.5, -0.32, -0.4),
    paint(
      tube(
        [
          { p: [0.04, 0.74, 0], r: 0.022 },
          { p: [-0.22, 0.52, 0.17], r: 0.024 },
          { p: [-0.42, 0.18, 0.24], r: 0.024 },
          { p: [-0.62, 0.12, -0.04], r: 0.02 },
        ],
        5,
        2,
      ),
      "#6fa847",
    ),
  ]);

  return { base, before: seed, after: pumpkin, focus: 0.45 };
}

/** A patch of earth: a mound with the end of a bone poking out before, the bone dug up beside its hole after. */
function fossilDig(): JobModels {
  const bone = "#f6ead0";
  const base = merge(bed(0.84, "#8b5e3c", ["#b8a48c", "#9d8a73"]));

  const mound = merge([
    part(dome(0.5, 10, 4), "#7a5232", { p: [0, 0.03, 0], s: [1, 0.62, 1] }),
    part(capsule(0.045, 0.16, 6, 2), bone, { p: [0.17, 0.3, 0.06], r: [0.3, 0, -0.9] }),
    part(ball(0.065, 0), bone, { p: [0.26, 0.37, 0.09] }),
    part(ball(0.065, 0), bone, { p: [0.23, 0.4, 0.0] }),
  ]);

  // The bone lies across the hole it came out of; the earth from the hole is heaped beside it.
  const shaft = 0.78;
  const found = merge([
    part(cylinder(0.4, 0.34, 0.04, 12), "#3f2a1a", { p: [0, 0.06, 0] }),
    part(dome(0.3, 10, 4), "#7a5232", { p: [-0.5, 0.03, -0.32], s: [1, 0.6, 1] }),
    part(capsule(0.08, shaft, 8, 2), bone, { p: [0.08, 0.18, 0.3], r: [0, 0.35, Math.PI / 2] }),
    ...[-1, 1].flatMap((end) =>
      [-1, 1].map((side) => {
        const along = end * (shaft / 2 + 0.05);
        return part(ball(0.11, 1), bone, {
          p: [0.08 + Math.cos(0.35) * along - Math.sin(0.35) * side * 0.085, 0.18, 0.3 - Math.sin(0.35) * along - Math.cos(0.35) * side * 0.085],
        });
      }),
    ),
    // A little flag in the heap: found!
    paint(rod([-0.5, 0.12, -0.32], [-0.5, 0.62, -0.32], 0.014, 4), "#8a5a3b"),
    part(box(0.18, 0.11, 0.015), "#ffffff", { p: [-0.41, 0.56, -0.32] }, 1, 0.015),
  ]);

  return { base, before: mound, after: found, focus: 0.4 };
}


/**
 * The savanna's drinking pools: how high the water stands once Milo has
 * filled one, how far out it reaches before it meets the bank, the flat top
 * of the bank all round, and the colours a child tells them apart by.
 */
export const POOL = {
  level: 0.11,
  reach: 0.6,
  bank: 0.17,
  water: WATER.shallow,
  deep: "#62c3c9",
  mud: "#e6cb9b",
  beak: "#ffb33f",
  legs: "#f28c38",
} as const;

/**
 * The bank of a pool, turned round its middle: from under the grass outside,
 * up to a flat top, down to where the water will meet it, and in across the
 * floor of the pool. (Turned from the outside in, so every face looks out and up.)
 */
const BANK: readonly (readonly [radius: number, height: number])[] = [
  [0.95, -0.12],
  [0.9, 0.04],
  [0.84, 0.13],
  [0.76, POOL.bank],
  [0.66, POOL.bank],
  [POOL.reach, 0.13],
  [0.52, 0.02],
  [0, 0.02],
];

/** How high the bank stands this far out from the middle. */
function bankHeight(out: number): number {
  for (let i = 1; i < BANK.length; i++) {
    const [r0, y0] = BANK[i - 1];
    const [r1, y1] = BANK[i];
    if (out <= r0 && out >= r1) return y0 + ((out - r0) / (r1 - r0)) * (y1 - y0);
  }
  return BANK[BANK.length - 1][1];
}

/** Where the bird drinks and the jug stands, on opposite sides; the stones keep clear of the jug. The bird is drawn a quarter bigger than its numbers, so a child spots it. */
const BIRD = { angle: 0.6, out: 0.62, size: 1.25 };
/** How the bird bends to drink: its head, and its beak pointing down at the water. */
const SIP = { head: [0.09, 0.05, 0] as Vec3, down: -0.87, beak: 0.065 };
/** Where the bird's beak starts, on the front of its head. */
const BEAK_FOOT: Vec3 = [SIP.head[0] + 0.05 * Math.cos(-0.6), SIP.head[1] + 0.05 * Math.sin(-0.6), 0];
const JUG = { angle: 0.6 + Math.PI, out: 0.72 };
const STONE_ANGLES = [0.15, 1.05, 1.8, 2.55, 4.4, 5.2, 5.95];
const STONES = ["#f1e6d2", "#dccbb0", "#e8d9bf"];

/** A clay jug, turned: a flat foot, a round belly with a pale band round it, a narrow neck and a lip. */
const JUG_OUTLINE: readonly (readonly [number, number])[] = [
  [0, 0],
  [0.09, 0],
  [0.135, 0.07],
  [0.152, 0.14],
  [0.152, 0.19],
  [0.118, 0.27],
  [0.07, 0.32],
  [0.068, 0.35],
  [0.088, 0.38],
  [0.074, 0.39],
];

/** A crack in dried mud, from one point to another, lying just on top of it. */
function crack(from: readonly [number, number], to: readonly [number, number]): THREE.BufferGeometry {
  const dx = to[0] - from[0];
  const dz = to[1] - from[1];
  return part(box(Math.hypot(dx, dz) + 0.02, 0.012, 0.022), "#a8744a", {
    p: [(from[0] + to[0]) / 2, 0.044, (from[1] + to[1]) / 2],
    r: [0, -Math.atan2(dz, dx), 0],
  });
}

/**
 * A little bird bent over to drink, facing +x with its feet at the origin:
 * its body takes each place's own colour (tint 1), so the six pools have six
 * different birds.
 */
function drinkingBird(): THREE.BufferGeometry {
  const { head, down, beak } = SIP;
  const parts: THREE.BufferGeometry[] = [
    part(ball(0.085, 1), "#ffffff", { p: [-0.015, 0.105, 0], r: [0, 0, -0.45], s: [1.3, 0.95, 1] }, 1),
    part(ball(0.07, 1), "#ffffff", { p: [0.012, 0.085, 0], r: [0, 0, -0.45], s: [1.15, 0.8, 0.9] }, 0.3),
    part(ball(0.06, 1), "#ffffff", { p: head }, 1),
    part(ball(0.05, 0), "#d6d6d6", { p: [-0.13, 0.15, 0], r: [0, 0, 0.55], s: [1.7, 0.3, 0.9] }, 1),
    part(cone(0.02, beak, 4), POOL.beak, {
      p: [BEAK_FOOT[0] + (beak / 2) * Math.cos(down), BEAK_FOOT[1] + (beak / 2) * Math.sin(down), 0],
      r: turnTo(new THREE.Vector3(Math.cos(down), Math.sin(down), 0), new THREE.Vector3(0, 1, 0)),
    }),
  ];
  for (const side of [-1, 1]) {
    parts.push(part(ball(0.06, 0), "#e2e2e2", { p: [-0.03, 0.12, side * 0.072], r: [-side * 0.3, 0, -0.45], s: [1.5, 0.5, 0.45] }, 1));
    parts.push(part(ball(0.013, 0), "#2d2433", { p: [0.112, 0.072, side * 0.047] }));
    parts.push(paint(rod([0, 0, side * 0.022], [-0.005, 0.07, side * 0.022], 0.008, 4), POOL.legs));
  }
  return merge(parts).scale(BIRD.size, BIRD.size, BIRD.size);
}

/**
 * A drinking pool in the savanna: a bank of red earth ringed with pale stones.
 * Before, its floor is dry, cracked mud, with a clay jug of water waiting on
 * the bank; after, it is full of still water, with a lily, a ripple or two and
 * a bird bent over the edge to drink.
 */
function drinkingPool(): JobModels {
  const base: THREE.BufferGeometry[] = [paintGradient(turned(BANK, 14), "#b8714a", GROUND.trail)];
  STONE_ANGLES.forEach((angle, i) => {
    const size = i % 2 === 0 ? 0.12 : 0.1;
    base.push(
      part(ball(size, 0), STONES[i % STONES.length], {
        p: [Math.cos(angle) * 0.8, bankHeight(0.8) + 0.02, Math.sin(angle) * 0.8],
        r: [0, -angle, 0],
        s: [1.3, 0.75, 1.1],
      }),
    );
  });
  // Two tufts of green reeds on the outside of the bank, leaning out.
  for (const angle of [2.95, 4.75]) {
    for (let k = -1; k <= 1; k++) {
      const turn = angle + k * 0.12;
      base.push(
        part(cone(0.026, 0.36 - Math.abs(k) * 0.06, 3), GROUND.grassGreen, {
          p: [Math.cos(turn) * 0.88, bankHeight(0.88) + 0.14, Math.sin(turn) * 0.88],
          r: [Math.sin(turn) * 0.25 + k * 0.1, 0, -Math.cos(turn) * 0.25],
        }),
      );
    }
  }

  // Before: the floor of the pool dried to pale mud and cracked into plates, a dry leaf or two, and a jug of water on the bank.
  const dry: THREE.BufferGeometry[] = [part(turned([[0.55, 0.04], [0, 0.04]], 14), POOL.mud)];
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * Math.PI * 2 + 0.3;
    const at = (radius: number, turn: number) => [Math.cos(a + turn) * radius, Math.sin(a + turn) * radius] as const;
    dry.push(crack(at(0.07, 0), at(0.27, 0.18)), crack(at(0.27, 0.18), at(0.5, -0.06)), crack(at(0.27, 0.18), at(0.42, 0.63)));
  }
  for (const [x, z, turn] of [
    [0.2, 0.25, 0.4],
    [-0.28, -0.1, 2.1],
  ]) {
    dry.push(part(ball(0.05, 0), "#c99a5c", { p: [x, 0.05, z], r: [0, turn, 0.1], s: [1.6, 0.25, 0.8] }));
  }
  const jugAt: Vec3 = [Math.cos(JUG.angle) * JUG.out, bankHeight(JUG.out) - 0.015, Math.sin(JUG.angle) * JUG.out];
  const jug = merge([
    paintFaces(turned(JUG_OUTLINE, 10), (middle) => (middle.y > 0.14 && middle.y < 0.19 ? "#fbe3bd" : "#d9773f")),
    part(turned([[0.07, 0.37], [0, 0.37]], 8), POOL.water),
    part(torus(0.07, 0.016, 8, 4, Math.PI), "#d9773f", { p: [0.13, 0.22, 0], r: [0, 0, -Math.PI / 2] }),
  ]);
  // The handle turned away from the pool, so a child sees the jug side on.
  dry.push(jug.rotateY(-JUG.angle + Math.PI / 2).translate(...jugAt));

  // After: still water to the bank, deeper in the middle; a lily; and a bird drinking, with ripples round its beak.
  const water = paintFaces(turned([[POOL.reach, POOL.level], [0.4, POOL.level], [0, POOL.level]], 20), (middle) =>
    Math.hypot(middle.x, middle.z) < 0.4 ? POOL.deep : POOL.water,
  );
  const full: THREE.BufferGeometry[] = [water];
  // The ripples spread from where the tip of the beak touches the water.
  const sip = BIRD.out - (BEAK_FOOT[0] + SIP.beak * Math.cos(SIP.down)) * BIRD.size;
  for (const ring of [0.045, 0.09]) {
    full.push(
      part(torus(ring, 0.006, 14, 3), "#f2fffb", {
        p: [Math.cos(BIRD.angle) * sip, POOL.level + 0.002, Math.sin(BIRD.angle) * sip],
        r: [Math.PI / 2, 0, 0],
      }),
    );
  }
  const lily: Vec3 = [Math.cos(2.2) * 0.3, POOL.level + 0.004, Math.sin(2.2) * 0.3];
  const pad = new THREE.Shape();
  pad.moveTo(0, 0);
  pad.absarc(0, 0, 0.11, 0.4, Math.PI * 2 - 0.1, false);
  pad.lineTo(0, 0);
  const padGeometry = new THREE.ShapeGeometry(pad, 10);
  padGeometry.deleteAttribute("uv");
  full.push(part(padGeometry.rotateX(-Math.PI / 2), "#78b956", { p: lily }));
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * Math.PI * 2;
    full.push(
      part(ball(0.035, 0), "#ff9cc4", {
        p: [lily[0] - 0.02 + Math.cos(a) * 0.035, lily[1] + 0.02, lily[2] + 0.02 + Math.sin(a) * 0.035],
        r: [0, -a, 0.4],
        s: [1.5, 0.55, 0.8],
      }),
    );
  }
  full.push(part(ball(0.025, 0), "#ffe066", { p: [lily[0] - 0.02, lily[1] + 0.035, lily[2] + 0.02] }));
  for (const [x, z] of [
    [0.1, -0.25],
    [-0.3, -0.05],
  ]) {
    full.push(part(ball(0.025, 0), "#ffffff", { p: [x, POOL.level + 0.003, z], r: [0, 0.6, 0], s: [2.2, 0.15, 0.7] }));
  }
  full.push(
    drinkingBird()
      .rotateY(Math.PI - BIRD.angle)
      .translate(Math.cos(BIRD.angle) * BIRD.out, bankHeight(BIRD.out), Math.sin(BIRD.angle) * BIRD.out),
  );

  return { base: merge(base), before: merge(dry), after: merge(full), focus: 0.3 };
}

// ---------------------------------------------------------------------------
// The birdhouses of the jungle
// ---------------------------------------------------------------------------

/** A bamboo post: how thick, how tall, and its arm, how high and how far out it reaches. */
const POST = { radius: 0.055, top: 1.2, arm: 1.12, armRadius: 0.035, reach: 0.4 };
/** The ring of vine that hangs under the end of the arm. */
const HOOK_RING = { radius: 0.022, tube: 0.007 };

/** The birdhouses of the jungle: where each hangs from, how far it swings, and the colours a test tells apart. */
export const BIRDHOUSE = {
  /** The bottom of the ring at the end of the arm, where the string of a hung house loops over it. */
  hook: [0.32, POST.arm - POST.armRadius + 0.004 - 2 * HOOK_RING.radius, 0] as Vec3,
  /** How far a hung house, and the bird on it, swing to and fro in the breeze. */
  swing: 0.03,
  post: "#dcc46e",
  arm: "#cfb560",
  walls: "#86cdf0",
  roof: "#7a4b35",
  string: "#f4e7c8",
  beak: "#ffb33f",
} as const;

const BAMBOO_KNOT = "#b8994a";
const VINE = "#5e9e44";
const PLANK = "#a77449";

/**
 * A birdhouse, its round door to +x, its floor on y = 0 and its middle on x = z = 0:
 * walls with a pointed gable, a roof of two boards and a ridge, a perch under
 * the door, and a loop of string on the ridge to hang it by.
 */
const HOUSE = { half: 0.15, wall: 0.26, apex: 0.42, depth: 0.24, bevel: 0.012, floor: 0.025, board: 0.03, eave: 0.05 };

function birdhouse(swing: number): { geometry: THREE.BufferGeometry; ridge: number; loop: number } {
  const { half, wall, apex, depth, bevel, floor, board, eave } = HOUSE;
  // The walls stand on the floor board.
  const lift = floor + bevel;
  const outline = new THREE.Shape();
  outline.moveTo(-half, 0);
  outline.lineTo(half, 0);
  outline.lineTo(half, wall);
  outline.lineTo(0, apex);
  outline.lineTo(-half, wall);
  outline.lineTo(-half, 0);
  // Built with its door to +z, then turned to face +x.
  const parts: THREE.BufferGeometry[] = [
    part(extrude(outline, depth, bevel, 1), BIRDHOUSE.walls, { p: [0, lift, 0] }, 0, swing),
    part(box(half * 2 + 0.06, floor, depth + 0.06), PLANK, { p: [0, floor / 2, 0] }, 0, swing),
  ];
  // A board down each slope of the roof, from the ridge to past the eaves.
  const run = half;
  const rise = apex - wall;
  const slope = Math.hypot(run, rise);
  const down = [run / slope, -rise / slope] as const;
  const outward = [rise / slope, run / slope] as const;
  const from = -0.02;
  const to = slope + eave;
  const along = (from + to) / 2;
  const off = bevel + board / 2;
  const roofDepth = depth + bevel * 2 + 0.07;
  for (const side of [-1, 1]) {
    parts.push(
      part(
        box(to - from, board, roofDepth),
        BIRDHOUSE.roof,
        {
          p: [side * (down[0] * along + outward[0] * off), lift + apex + down[1] * along + outward[1] * off, 0],
          r: [0, 0, side * Math.atan2(down[1], down[0])],
        },
        0,
        swing,
      ),
    );
  }
  // Where the outsides of the two boards meet, over the apex: a round ridge covers the join.
  const ridgeLine = lift + apex + (bevel + board) * (slope / run);
  const ridgeRadius = 0.02;
  parts.push(part(rod([0, ridgeLine - 0.006, -roofDepth / 2], [0, ridgeLine - 0.006, roofDepth / 2], ridgeRadius, 6), BIRDHOUSE.roof, {}, 0, swing));
  const ridge = ridgeLine - 0.006 + ridgeRadius;
  // The round door, and a perch under it.
  const front = depth / 2 + bevel;
  parts.push(part(cylinder(0.052, 0.052, 0.006, 14), "#3a2a22", { p: [0, lift + 0.17, front], r: [Math.PI / 2, 0, 0] }, 0, swing));
  parts.push(part(rod([0, lift + 0.075, front - 0.01], [0, lift + 0.075, front + 0.07], 0.011, 6), PLANK, {}, 0, swing));
  // A loop of string standing on the ridge, along it.
  const ring = 0.022;
  parts.push(part(torus(ring, 0.006, 8, 3), BIRDHOUSE.string, { p: [0, ridge + ring - 0.006, 0], r: [0, Math.PI / 2, 0] }, 0, swing));
  const loop = ridge + ring * 2 - 0.006;
  return { geometry: at(merge(parts), { r: [0, Math.PI / 2, 0] }), ridge, loop };
}

/** A little bird sitting with its feet on the origin, facing +z: its feathers take each place's own colour. */
function sittingBird(swing: number): THREE.BufferGeometry[] {
  const parts = [
    part(ball(0.055, 1), "#ffffff", { p: [0, 0.048, -0.005], s: [0.92, 0.82, 1.18] }, 1, swing),
    // A paler breast.
    part(ball(0.04, 0), "#ffffff", { p: [0, 0.042, 0.032], s: [0.85, 0.85, 0.9] }, 0.25, swing),
    part(ball(0.042, 1), "#ffffff", { p: [0, 0.1, 0.045] }, 1, swing),
    part(ball(0.04, 0), "#d6d6d6", { p: [0, 0.068, -0.088], r: [0.45, 0, 0], s: [0.55, 0.22, 1.35] }, 1, swing),
    part(cone(0.014, 0.04, 4), BIRDHOUSE.beak, { p: [0, 0.096, 0.1], r: [Math.PI / 2, 0, 0] }, 0, swing),
  ];
  for (const side of [-1, 1]) {
    parts.push(part(ball(0.045, 0), "#d6d6d6", { p: [side * 0.047, 0.055, -0.012], r: [0, 0, side * 0.2], s: [0.32, 0.68, 1.25] }, 1, swing));
    parts.push(part(ball(0.009, 0), "#2d2433", { p: [side * 0.027, 0.11, 0.077] }, 0, swing));
  }
  return parts;
}

/** Makes a string sway more and more from where it is tied at the top, not at all, down to `swing` at the bottom. */
function swayDown(geometry: THREE.BufferGeometry, top: number, bottom: number, swing: number): THREE.BufferGeometry {
  const positions = geometry.attributes.position;
  const traits = geometry.attributes.traits as THREE.BufferAttribute;
  for (let i = 0; i < positions.count; i++) {
    const k = Math.min(1, Math.max(0, (top - positions.getY(i)) / (top - bottom)));
    traits.setY(i, k * swing);
  }
  return geometry;
}

/**
 * A birdhouse in the jungle: a post of golden bamboo with an arm held out and
 * a ring of vine at its end. Before, the birdhouse lies fallen on its back at
 * the foot of the post, with its straw spilt; after, it hangs from the ring,
 * swinging a little in the breeze, and a bird sits on its roof.
 */
function hangingBirdhouse(): JobModels {
  const { radius, top, arm, armRadius, reach } = POST;
  const [hookX, hookY] = BIRDHOUSE.hook;
  const base: THREE.BufferGeometry[] = [
    // A mound of dark jungle earth round the foot of the post.
    part(dome(0.26, 9, 2), "#6b4a32", { s: [1, 0.32, 1] }),
    part(cylinder(radius, radius * 1.1, top + 0.08, 8), BIRDHOUSE.post, { p: [0, (top - 0.08) / 2, 0] }),
    part(rod([-0.03, arm, 0], [reach, arm, 0], armRadius, 6), BIRDHOUSE.arm),
    part(ball(0.04, 0), BIRDHOUSE.arm, { p: [reach, arm, 0] }),
    // Lashed to the post with a twist of vine, and a ring of vine at its end to hang a house from.
    part(torus(radius * 1.2, 0.014, 8, 3), VINE, { p: [0, arm, 0], r: [Math.PI / 2, 0, 0] }),
    part(torus(HOOK_RING.radius, HOOK_RING.tube, 8, 3), VINE, { p: [hookX, hookY + HOOK_RING.radius, 0] }),
  ];
  // The knots of the bamboo.
  for (const y of [0.34, 0.68, 1.0]) base.push(part(cylinder(radius * 1.15, radius * 1.15, 0.035, 8, true), BAMBOO_KNOT, { p: [0, y, 0] }));
  // Ferns and two stones at its foot.
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI * 2 + 0.4;
    base.push(part(ball(0.1, 0), "#4f9a45", { p: [Math.cos(a) * 0.19, 0.05, Math.sin(a) * 0.19], r: [0, -a, 0.35], s: [1.6, 0.18, 0.55] }));
  }
  for (const [x, z, size] of [
    [-0.2, 0.12, 0.06],
    [0.05, -0.23, 0.05],
  ]) {
    base.push(part(ball(size, 0), "#a59f94", { p: [x, size * 0.4, z], s: [1.2, 0.75, 1] }));
  }

  // Before: the house lies fallen at the foot of the post, its straw spilt.
  const fallen = birdhouse(0).geometry;
  // On its back, its round door to the sky, where a child sees it from every side; its roof points along the ground.
  fallen.rotateZ(Math.PI / 2).rotateY(0.5);
  fallen.computeBoundingBox();
  const lying = fallen.boundingBox!;
  const lieAt: Vec3 = [0.5, 0, 0.18];
  fallen.translate(lieAt[0] - (lying.min.x + lying.max.x) / 2, -lying.min.y, lieAt[2] - (lying.min.z + lying.max.z) / 2);
  const dropped: THREE.BufferGeometry[] = [fallen];
  const straw = "#e9cf7a";
  for (const [x, z, turn] of [
    [0.72, 0.02, 0.3],
    [0.78, 0.12, 1.4],
    [0.68, -0.08, 2.3],
    [0.62, 0.42, 0.9],
  ]) {
    dropped.push(part(rod([-0.06, 0, 0], [0.06, 0, 0], 0.008, 4), straw, { p: [x, 0.01, z], r: [0, turn, 0] }));
  }

  // After: the house hangs from the ring by its string, with a bird on the roof.
  const { swing } = BIRDHOUSE;
  const house = birdhouse(swing);
  const stringLength = 0.07;
  const floorAt = hookY - stringLength - house.loop;
  const hung: THREE.BufferGeometry[] = [house.geometry.translate(hookX, floorAt, 0)];
  const loopTop = floorAt + house.loop;
  hung.push(swayDown(part(rod([hookX, loopTop - 0.006, 0], [hookX, hookY + HOOK_RING.tube, 0], 0.006, 4), BIRDHOUSE.string, {}, 0, swing), hookY, loopTop, swing));
  // The bird sits astride the ridge, towards the door end, clear of the string.
  const bird = merge(sittingBird(swing));
  hung.push(bird.translate(hookX + 0.09, floorAt + house.ridge - 0.006, 0));

  return { base: merge(base), before: merge(dropped), after: merge(hung), focus: floorAt + house.ridge / 2 };
}

// ---------------------------------------------------------------------------
// The toy rockets of the moon
// ---------------------------------------------------------------------------

/** The toy rockets of the moon: the pad each one stands on, and the colours a test tells apart. */
export const TOY_ROCKET = {
  /** The flat top of the launch pad: how high it lies, and how far it reaches from its middle. */
  padTop: 0.07,
  padRadius: 0.8,
  pad: "#8b92ba",
  padEdge: "#6f76a3",
  ring: "#ffd43b",
  body: "#fffaf0",
  glass: "#7cc7ff",
  pole: "#d5daf0",
} as const;

const ROCKET_TRIM = "#454a7a";
/** Between these distances from its middle, a ring is painted on the pad. */
const PAD_RING = [0.56, 0.68] as const;

/** The pad, turned from the outside in: a skirt down into the dust, a sloping edge, and a flat top. */
const PAD_OUTLINE: readonly (readonly [number, number])[] = [
  [0.86, -0.12],
  [0.84, 0.03],
  [TOY_ROCKET.padRadius, TOY_ROCKET.padTop],
  [PAD_RING[1], TOY_ROCKET.padTop],
  [PAD_RING[0], TOY_ROCKET.padTop],
  [0, TOY_ROCKET.padTop],
];

/** A toy rocket from its fins up, as high above its pad as each part is: the bell it flies on, its plump body, its pointed nose. */
const ROCKET_BELL: readonly (readonly [number, number])[] = [
  [0, 0.075],
  [0.12, 0.06],
  [0.08, 0.17],
];
const ROCKET_BODY: readonly (readonly [number, number])[] = [
  [0, 0.16],
  [0.13, 0.16],
  [0.185, 0.3],
  [0.2, 0.44],
  [0.19, 0.58],
  [0.15, 0.72],
];
const ROCKET_NOSE: readonly (readonly [number, number])[] = [
  [0.15, 0.72],
  [0.11, 0.84],
  [0.06, 0.94],
  [0, 0.99],
];
/** One fin, seen from the side: how far out, how high. It sweeps down and out to a foot the rocket stands on. */
const ROCKET_FIN: readonly (readonly [number, number])[] = [
  [0.12, 0.42],
  [0.24, 0.34],
  [0.36, 0.1],
  [0.37, 0],
  [0.29, 0],
  [0.25, 0.14],
  [0.12, 0.2],
];
/** The round window: how high on the body, and how big. */
const ROCKET_WINDOW = { height: 0.54, radius: 0.065, out: 0.196 };

/**
 * A launch pad on the moon: a round plate with a yellow ring painted on it
 * and four little lamps. Before, a toy rocket stands on it, on three fins,
 * its nose and fins in a colour of its own; Milo sends it up (see Jobs: it
 * does not shrink away like the other jobs' things, it flies). After, a star
 * is painted where it stood, and a flag flies from a pole, both in the
 * rocket's colour. Nothing sways: there is no breeze on the moon.
 */
function launchPad(): JobModels {
  const { padTop, padRadius } = TOY_ROCKET;
  const base: THREE.BufferGeometry[] = [
    paintFaces(turned(PAD_OUTLINE, 16), (middle) => {
      if (middle.y < padTop - 1e-4) return TOY_ROCKET.padEdge;
      const from = Math.hypot(middle.x, middle.z);
      return from > PAD_RING[0] && from < PAD_RING[1] ? TOY_ROCKET.ring : TOY_ROCKET.pad;
    }),
  ];
  for (let k = 0; k < 4; k++) {
    const angle = Math.PI / 4 + (k * Math.PI) / 2;
    base.push(part(ball(0.05, 0), "#ff8787", { p: [Math.cos(angle) * (padRadius - 0.06), padTop + 0.012, Math.sin(angle) * (padRadius - 0.06)] }));
  }

  // Before: the rocket, standing on the pad. Its window looks out to +x, with a fin either side of it and one behind.
  const rocket: THREE.BufferGeometry[] = [
    part(turned(ROCKET_BELL, 12), ROCKET_TRIM),
    part(turned(ROCKET_BODY, 12), TOY_ROCKET.body),
    part(turned(ROCKET_NOSE, 12), "#ffffff", {}, 1),
    part(cylinder(ROCKET_WINDOW.radius, ROCKET_WINDOW.radius, 0.02, 12), TOY_ROCKET.glass, {
      p: [ROCKET_WINDOW.out, ROCKET_WINDOW.height, 0],
      r: [0, 0, Math.PI / 2],
    }),
    part(torus(ROCKET_WINDOW.radius + 0.006, 0.014, 12, 4), ROCKET_TRIM, { p: [ROCKET_WINDOW.out, ROCKET_WINDOW.height, 0], r: [0, Math.PI / 2, 0] }),
  ];
  const fin = new THREE.Shape();
  ROCKET_FIN.forEach(([out, up], i) => (i === 0 ? fin.moveTo(out, up) : fin.lineTo(out, up)));
  fin.closePath();
  for (let k = 0; k < 3; k++) {
    rocket.push(part(extrude(fin, 0.035, 0.008, 1), "#ffffff", { r: [0, Math.PI / 3 + (k * Math.PI * 2) / 3, 0] }, 1));
  }

  // After: a star painted on the pad where the rocket stood, and a flag on a pole in the middle of it.
  const poleTop = 1.14;
  const cloth = new THREE.Shape();
  cloth.moveTo(0.02, poleTop - 0.02);
  cloth.lineTo(0.42, poleTop - 0.17);
  cloth.lineTo(0.02, poleTop - 0.32);
  cloth.closePath();
  const gone = [
    part(extrude(starShape(0.36, 0.17, 5), 0.008, 0, 1), "#ffffff", { p: [0, padTop + 0.006, 0], r: [-Math.PI / 2, 0, 0] }, 1),
    part(rod([0, padTop, 0], [0, poleTop, 0], 0.02, 6), TOY_ROCKET.pole),
    part(ball(0.035, 0), TOY_ROCKET.ring, { p: [0, poleTop + 0.015, 0] }),
    madeOf(part(extrude(cloth, 0.016, 0, 1), "#ffffff", {}, 1), "cloth"),
  ];

  return { base: merge(base), before: merge(rocket).translate(0, padTop, 0), after: merge(gone), focus: 0.6 };
}

// ---------------------------------------------------------------------------
// The sleepy clams of the reef
// ---------------------------------------------------------------------------

/** The sleepy clams of the reef: the size of the shell, how far it opens, and the colours a test tells apart. */
export const CLAM = {
  /** How far the shell reaches from its middle: to either side, and to its front and to its hinge at the back (-z). */
  halfWidth: 0.62,
  halfDepth: 0.5,
  /** How high above the sand its two halves meet. */
  lip: 0.16,
  /** How far each half bulges out from where they meet. */
  bulge: 0.3,
  /** How far back the upper half tips on its hinge when the clam wakes. */
  open: (78 * Math.PI) / 180,
  shell: "#b79cf0",
  rib: "#d9c8fb",
  nacre: "#ffe9f3",
  cushion: "#ff9ec4",
  eye: "#2b2540",
  eyeWhite: "#fffdf8",
  smile: "#c2477d",
} as const;

/** The lip of the shell is drawn in this many pieces, from one side of the hinge round the front to the other: seven ribs, each four pieces wide. */
const CLAM_PIECES = 28;
/** In the groove between two ribs, the shell is this much shorter from hinge to lip, and this much lower. */
const CLAM_GROOVE = { shorter: 0.05, lower: 0.12 } as const;
/** The soft pink middle of the clam: a cushion in the lower half. Where its foot is, how far it reaches, and how high it rises. */
const CLAM_CUSHION = { foot: CLAM.lip - 0.06, halfWidth: 0.5, halfDepth: 0.4, height: 0.16 } as const;
const CLAM_PEARL = { radius: 0.16, back: 0.08, sunk: 0.04 } as const;
const CLAM_EYE = { radius: 0.085, apart: 0.2, forward: 0.17 } as const;
/** A closed eye is a line drawn on the shell with a thick brush: how thick, and how much of that stands out of the shell. */
const CLAM_LID = { radius: 0.02, proud: 0.4 } as const;

/** How far round the shell a piece of its lip begins: nothing at the hinge, half a turn at the front, a whole turn back at the hinge. */
const clamAround = (piece: number) => (piece / CLAM_PIECES) * Math.PI * 2;
/** 1 on the crest of a rib, 0 at the bottom of a groove. The hinge lies in a groove, and the front of the shell on a crest. */
const clamRib = (piece: number) => (1 - Math.cos((piece / 4) * Math.PI * 2)) / 2;
/** Which way each line from the hinge to the lip runs, seen from above: a quarter turn to one side at the first, straight ahead in the middle. */
const CLAM_BEARINGS = Array.from({ length: CLAM_PIECES + 1 }, (_, piece) =>
  Math.atan2(CLAM.halfWidth * Math.cos(clamAround(piece) / 2), CLAM.halfDepth * Math.sin(clamAround(piece) / 2)),
);

/**
 * Which piece of the fan a point of the shut shell lies in, seen from above: 0
 * is next to the hinge on the +x side. The first and the last piece have no
 * width (their lines both start and end at the hinge): a point right on the
 * line where one of them ends belongs to the piece next to it, on either side
 * alike.
 */
function clamPieceAt(x: number, z: number): number {
  const bearing = Math.abs(Math.atan2(x, z + CLAM.halfDepth));
  let piece = 0;
  while (piece < CLAM_PIECES / 2 - 1 && bearing <= CLAM_BEARINGS[piece + 1] + 1e-6) piece++;
  return x < 0 ? CLAM_PIECES - 1 - piece : piece;
}

/**
 * A point on one half of the shell as it lies shut, with the lip at height 0
 * and the hinge at the back: on the line from the hinge to the lip that
 * begins piece `piece`, `along` of the way there (0 at the hinge, 1 at the
 * lip). `height` scales how far the half bulges, upwards if positive.
 */
function clamPoint(piece: number, along: number, height: number): Vec3 {
  const around = clamAround(piece);
  const rib = clamRib(piece);
  const reach = along * (1 - CLAM_GROOVE.shorter * (1 - rib));
  // Along a straight line from the hinge to a point on the shell's round outline, a ball-shaped back rises like half a circle.
  const rise = 2 * Math.sin(around / 2) * Math.sqrt(along * (1 - along)) * (1 - CLAM_GROOVE.lower * (1 - rib));
  return [CLAM.halfWidth * Math.sin(around) * reach, height * rise, -CLAM.halfDepth + CLAM.halfDepth * (1 - Math.cos(around)) * reach];
}

const sliverA = new THREE.Vector3();
const sliverB = new THREE.Vector3();
const sliverC = new THREE.Vector3();

/** Drops the triangles of a skin that are squeezed to nothing, where its lines meet in one point. */
function withoutSlivers(geometry: THREE.BufferGeometry): THREE.BufferGeometry {
  const index = geometry.index!;
  const positions = geometry.attributes.position;
  const kept: number[] = [];
  for (let i = 0; i < index.count; i += 3) {
    sliverA.fromBufferAttribute(positions, index.getX(i));
    sliverB.fromBufferAttribute(positions, index.getX(i + 1)).sub(sliverA);
    sliverC.fromBufferAttribute(positions, index.getX(i + 2)).sub(sliverA);
    if (sliverB.cross(sliverC).lengthSq() > 1e-16) kept.push(index.getX(i), index.getX(i + 1), index.getX(i + 2));
  }
  geometry.setIndex(kept);
  return geometry;
}

/**
 * One half of the shell as it lies shut, its lip at height 0: a skin over the
 * lines from the hinge to the lip, with a point on each line at every one of
 * `steps`. `height` is how far it bulges (downwards if negative), and
 * `outside` says whether it is seen from outside the shell or from within.
 */
function clamSkin(steps: readonly number[], height: number, outside: boolean): THREE.BufferGeometry {
  const rows = steps.map((along) => Array.from({ length: CLAM_PIECES + 1 }, (_, piece) => clamPoint(piece, along, height)));
  // Left as it is, a skin over these rows is seen from below: turn it over for the back of the upper half and the hollow of the lower.
  return withoutSlivers(skin(rows, height > 0 === outside));
}

/** The ribbed back of one half of the shell: light ribs and darker grooves from the hinge to the lip. */
function clamBack(steps: readonly number[], height: number): THREE.BufferGeometry {
  return paintFaces(clamSkin(steps, height, true), (middle) => (clamRib(clamPieceAt(middle.x, middle.z) + 0.5) > 0.5 ? CLAM.rib : CLAM.shell));
}

/** How high the cushion is over a point: where the pearl, the eyes and the smile sit. */
function clamCushionAt(x: number, z: number): number {
  const { foot, halfWidth, halfDepth, height } = CLAM_CUSHION;
  return foot + height * Math.sqrt(Math.max(0, 1 - (x / halfWidth) ** 2 - (z / halfDepth) ** 2));
}

const leaning = new THREE.Vector3();

/**
 * Lights a part as if it leaned back towards the sky: the hollow of an open
 * shell faces the front and a little down, where little light falls, and
 * would look dull. `lean` is how much of "straight up" is mixed into every
 * normal; the part keeps the shading of its shape.
 */
function leanedToSky(geometry: THREE.BufferGeometry, lean: number): THREE.BufferGeometry {
  const normals = geometry.attributes.normal;
  for (let i = 0; i < normals.count; i++) {
    leaning.fromBufferAttribute(normals, i);
    leaning.y += lean;
    leaning.normalize();
    normals.setXYZ(i, leaning.x, leaning.y, leaning.z);
  }
  return geometry;
}

/** How flat a little round thing is pressed against a ball, and how far its edge stands out from the ball so that all of it shows. */
const PRESSED = { flat: 0.45, proud: 0.004 } as const;

/**
 * A little round thing pressed flat against a ball of radius `on` round
 * `middle`, on the side `towards`: the dark of an eye, a glint. It is drawn
 * with twenty faces, whose upper ring of corners (0.894 of its radius out,
 * 0.447 of it up) is what must clear the ball.
 */
function pressedOn(middle: Vec3, on: number, towards: THREE.Vector3, radius: number, colour: string): THREE.BufferGeometry {
  const way = towards.clone().normalize();
  const out = Math.sqrt((on + PRESSED.proud) ** 2 - (0.894 * radius) ** 2) - 0.447 * PRESSED.flat * radius;
  return part(ball(radius, 0), colour, {
    p: [middle[0] + way.x * out, middle[1] + way.y * out, middle[2] + way.z * out],
    r: turnTo(way, new THREE.Vector3(0, 1, 0)),
    s: [1, PRESSED.flat, 1],
  });
}

/**
 * A giant clam on the sea bed, its hinge at the back. The lower half of its
 * ribbed shell lies in the sand all along, with a pearly floor. Before, the
 * upper half is shut down on it, and two closed eyes are drawn on its front:
 * it is asleep. After, the upper half stands open on its hinge, pearly
 * inside; in the lower half lies the clam's soft pink middle, with two open
 * eyes and a smile, and on it a pearl in the place's own colour.
 */
function sleepyClam(): JobModels {
  const { lip, bulge, halfDepth } = CLAM;
  // The lower half: only its lip shows above the sand, so its bowl is drawn in fewer steps.
  const base: THREE.BufferGeometry[] = [
    clamBack([0, 0.1, 0.5, 0.9, 1], -bulge).translate(0, lip, 0),
    // Its floor, a shallow pearly dish from the lip down to the middle.
    paint(
      withoutSlivers(
        skin(
          [
            Array.from({ length: CLAM_PIECES + 1 }, (): Vec3 => [0, -0.07, 0]),
            Array.from({ length: CLAM_PIECES + 1 }, (_, piece) => clamPoint(piece, 1, 0)),
          ],
          true,
        ),
      ).translate(0, lip, 0),
      CLAM.nacre,
    ),
  ];
  // Three pebbles beside it on the sand.
  for (const [x, z, size, colour] of [
    [-0.74, 0.2, 0.07, "#cfc4b4"],
    [0.72, -0.3, 0.06, "#b7a58f"],
    [0.38, 0.58, 0.05, "#cfc4b4"],
  ] as const) {
    base.push(part(ball(size, 0), colour, { p: [x, size * 0.35, z], s: [1.2, 0.7, 1] }));
  }

  // The upper half's back: more steps where it curves most, near the hinge and the lip.
  const back = () => clamBack([0, 1, 2, 3, 4, 5, 6].map((step) => (1 - Math.cos((step / 6) * Math.PI)) / 2), bulge);

  // Before: shut and asleep. Two closed eyes on the front of its back, each a curved line that dips in the middle.
  const shut = back().translate(0, lip, 0);
  const asleep: THREE.BufferGeometry[] = [shut];
  for (const side of [-1, 1]) {
    const lid = [-1, -0.5, 0, 0.5, 1].map((across) => {
      const x = side * CLAM_EYE.apart + across * 0.1;
      const z = 0.2 + 0.045 * (1 - across * across);
      // The line follows the shell over rib and groove alike, so it neither sinks out of sight nor floats.
      return { p: [x, (topAt(shut, x, z) ?? lip) + CLAM_LID.radius * CLAM_LID.proud, z] as Vec3, r: CLAM_LID.radius };
    });
    asleep.push(paint(tube(lid, 5, 2), CLAM.eye));
  }

  // After: awake. The upper half tips back on its hinge, and shows its pearly inside.
  const tipped = (geometry: THREE.BufferGeometry) => at(geometry.translate(0, 0, halfDepth), { p: [0, lip, -halfDepth], r: [-CLAM.open, 0, 0] });
  const pearlAt: Vec3 = [0, clamCushionAt(0, -CLAM_PEARL.back) + CLAM_PEARL.radius - CLAM_PEARL.sunk, -CLAM_PEARL.back];
  const awake: THREE.BufferGeometry[] = [
    tipped(back()),
    // Its inside is smooth, and lies a little way within its back all over.
    leanedToSky(tipped(paint(clamSkin([0, 0.5, 1], bulge * 0.72 * (1 - CLAM_GROOVE.lower), false), CLAM.nacre)), 1.2),
    part(dome(1, 12, 3), CLAM.cushion, { p: [0, CLAM_CUSHION.foot, 0], s: [CLAM_CUSHION.halfWidth, CLAM_CUSHION.height, CLAM_CUSHION.halfDepth] }),
    // The pearl takes its place's own colour; the glint on it stays white.
    part(ball(CLAM_PEARL.radius, 2), "#ffffff", { p: pearlAt }, 1),
    pressedOn(pearlAt, CLAM_PEARL.radius, new THREE.Vector3(0.35, 0.75, 0.55), 0.04, "#ffffff"),
  ];
  // Two eyes at the front of the cushion, looking ahead and a little up, to where Milo stands.
  for (const side of [-1, 1]) {
    const x = side * CLAM_EYE.apart;
    const eyeAt: Vec3 = [x, clamCushionAt(x, CLAM_EYE.forward) + CLAM_EYE.radius * 0.55, CLAM_EYE.forward];
    awake.push(part(ball(CLAM_EYE.radius, 1), CLAM.eyeWhite, { p: eyeAt }));
    awake.push(pressedOn(eyeAt, CLAM_EYE.radius, new THREE.Vector3(0, 0.5, 0.87), 0.043, CLAM.eye));
  }
  // And a smile between them, lower down the cushion: a line that dips in the middle, its corners turned up.
  const smile = [-1, 0, 1].map((across) => {
    const x = across * 0.075;
    const z = 0.31 - 0.03 * across * across;
    return { p: [x, clamCushionAt(x, z) + 0.008, z] as Vec3, r: 0.014 };
  });
  awake.push(paint(tube(smile, 4, 2), CLAM.smile));

  return { base: merge(base), before: merge(asleep), after: merge(awake), focus: pearlAt[1] };
}

// ---------------------------------------------------------------------------
// The kites of the mountain
// ---------------------------------------------------------------------------

/** The kites of the mountain: the peg each is tied to, the kite and its tail, and the colours a test tells apart. */
export const KITE = {
  /** The peg, with a red knob on top. */
  peg: "#b07a4f",
  knob: "#ff6b6b",
  /** The line: wound round the peg just under the knot it is tied at (see kite), and out to the kite. */
  line: "#f4e7c9",
  lineRadius: 0.016,
  /** The sail, flat in its own frame: how far its nose is above where the spars cross, its tip below, and its corners to either side. */
  nose: 0.38,
  tip: 0.82,
  half: 0.47,
  /** Two panels across from each other take the place's own colour; the other two are white. */
  sail: "#ffffff",
  white: "#fffdf6",
  /** The spars behind the sail, and the edging round it. */
  spar: "#7a4e36",
  /** How far the face of a flying kite leans down from upright, towards its peg (radians). */
  lean: 0.45,
  /** Its tail, and the bows tied along it. */
  tail: "#fff2d0",
  bows: ["#ffd43b", "#7cc7ff", "#ff8fb1", "#8fdc7a"],
  /** How far a flying kite drifts to and fro in the breeze, and how much further the end of its tail flutters. */
  drift: 0.28,
  flutter: 0.4,
} as const;

/** Sets how far each corner of a painted geometry sways in the breeze, by where it is. */
function swayBy(geometry: THREE.BufferGeometry, swayAt: (corner: THREE.Vector3) => number): THREE.BufferGeometry {
  const positions = geometry.attributes.position;
  const traits = geometry.attributes.traits as THREE.BufferAttribute;
  const corner = new THREE.Vector3();
  for (let i = 0; i < positions.count; i++) traits.setY(i, swayAt(corner.fromBufferAttribute(positions, i)));
  return geometry;
}

/**
 * A kite's sail in its own flat frame: across x and up y, its face to -z,
 * its nose up, the spars crossing at the origin behind it. Two panels across
 * from each other take the place's colour and two stay white, with dark
 * edging all round so its diamond shows against the sky.
 */
function kiteSail(): THREE.BufferGeometry[] {
  const { nose, tip, half } = KITE;
  const top: Vec3 = [0, nose, 0];
  const left: Vec3 = [-half, 0, 0];
  const right: Vec3 = [half, 0, 0];
  const bottom: Vec3 = [0, -tip, 0];
  const middle: Vec3 = [0, 0, 0];
  const coloured: Triangle[] = [
    [top, left, middle],
    [middle, right, bottom],
  ];
  const white: Triangle[] = [
    [top, middle, right],
    [middle, left, bottom],
  ];
  const back = 0.014;
  const parts = [
    madeOf(paint(twoSided(coloured, "each"), KITE.sail, 1), "cloth"),
    paint(twoSided(white, "each"), KITE.white),
    part(rod([0, nose, back], [0, -tip, back], 0.013, 5), KITE.spar),
    part(rod([-half, 0, back], [half, 0, back], 0.013, 5), KITE.spar),
  ];
  const edge = [top, right, bottom, left];
  for (let k = 0; k < 4; k++) parts.push(part(rod(edge[k], edge[(k + 1) % 4], 0.009, 4), KITE.spar));
  return parts;
}

/** A kite's tail through these points, with a bow tied at each of the joints `bowsAt`, the bows spread across `across` at each. */
function kiteTail(points: readonly Vec3[], bowsAt: readonly number[], across: (along: THREE.Vector3) => THREE.Vector3): THREE.BufferGeometry[] {
  const parts = [paint(tube(points.map((p) => ({ p, r: 0.011 })), 4, 2), KITE.tail)];
  bowsAt.forEach((joint, k) => {
    const knot = new THREE.Vector3(...points[joint]);
    const along = new THREE.Vector3(...points[joint + 1]).sub(new THREE.Vector3(...points[joint - 1])).normalize();
    const side = across(along).normalize();
    const wing = (sign: number): Triangle => {
      const out = knot.clone().addScaledVector(side, sign * 0.1);
      const a = out.clone().addScaledVector(along, 0.05);
      const b = out.clone().addScaledVector(along, -0.05);
      return [knot.toArray() as Vec3, a.toArray() as Vec3, b.toArray() as Vec3];
    };
    parts.push(paint(twoSided([wing(1), wing(-1)], "each"), KITE.bows[k % KITE.bows.length]));
  });
  return parts;
}

/**
 * A kite on the mountain, tied to a peg. Before, it lies face up in the
 * grass beside its peg, its nose downwind and its tail curled behind it, its
 * line running from the peg to the middle of it. After, it flies high and
 * out downwind on its line, its face leaning down to its peg, its tail and
 * bows streaming below it; it drifts to and fro in the breeze, the end of
 * its tail most of all. The breeze blows along +z: the jobs turn each place
 * to the way their world's breeze blows. Two panels of each kite take the
 * colour of its place; see kite for how it gets up there.
 */
function kitePeg(): JobModels {
  const { knot, length, rise } = KITE_LINE;

  // The peg, knocked into a little mound of earth, with its line wound round it under the knot.
  const base = [
    part(dome(0.15, 10, 3), SOIL, { p: [0, -0.01, 0], s: [1, 0.35, 1] }),
    part(cylinder(0.04, 0.05, 0.52, 8), KITE.peg, { p: [0, 0.14, 0] }),
    part(ball(0.065, 1), KITE.knob, { p: [0, 0.42, 0] }),
    part(torus(0.055, 0.026, 12, 4), KITE.line, { p: [0, knot - 0.03, 0], r: [Math.PI / 2, 0, 0] }),
  ];

  // Before: lying face up beside the peg, its nose downwind, its tail curled round behind it.
  const lyingAt: Vec3 = [0.42, 0.045, 0.5];
  const lying = kiteSail().map((piece) => at(piece, { p: lyingAt, r: [Math.PI / 2, 0, 0] }));
  const lyingTail: Vec3[] = [
    [0.42, 0.03, 0.5 - KITE.tip],
    [0.5, 0.025, -0.55],
    [0.64, 0.025, -0.7],
    [0.8, 0.025, -0.63],
    [0.84, 0.025, -0.43],
    [0.77, 0.025, -0.26],
  ];
  const before = [
    ...lying,
    ...kiteTail(lyingTail, [2, 3, 4], (along) => new THREE.Vector3(along.z, 0, -along.x)),
    paint(
      tube(
        [[0, knot, 0], [0.06, 0.13, 0.06], [0.16, 0.035, 0.18], [0.3, 0.03, 0.34], [lyingAt[0], lyingAt[1] + 0.015, lyingAt[2]]].map((p) => ({ p: p as Vec3, r: KITE.lineRadius })),
        4,
        2,
      ),
      KITE.line,
    ),
  ];

  // After: flying at the end of its line, where the spars cross, its face leaning down towards the peg.
  const tied = new THREE.Vector3(0, knot, 0);
  const end = new THREE.Vector3(0, knot + Math.sin(rise) * length, Math.cos(rise) * length);
  const flying = kiteSail().map((piece) => at(piece, { p: end.toArray() as Vec3, r: [-KITE.lean, 0, 0] }));
  const spine = new THREE.Vector3(0, Math.cos(KITE.lean), -Math.sin(KITE.lean));
  const bottom = end.clone().addScaledVector(spine, -KITE.tip);
  const tailPoints: Vec3[] = [
    [0, 0, 0],
    [0.05, -0.3, 0.2],
    [-0.04, -0.55, 0.5],
    [0.05, -0.72, 0.85],
    [-0.02, -0.82, 1.2],
    [0.03, -0.85, 1.55],
  ].map(([x, y, z]) => [bottom.x + x, bottom.y + y, bottom.z + z]);
  const tailReach = bottom.distanceTo(new THREE.Vector3(...tailPoints[tailPoints.length - 1]));
  const tail = kiteTail(tailPoints, [1, 2, 3, 4], (along) => new THREE.Vector3(1, 0, 0).addScaledVector(along, -along.x));
  // The line sags a little under its own weight, most of all halfway along.
  const chord = end.clone().sub(tied);
  const down = new THREE.Vector3(0, -chord.z, chord.y).normalize();
  const pull = tied.clone().add(end).multiplyScalar(0.5).addScaledVector(down, 2 * 0.2);
  const line = paint(
    tube(
      Array.from({ length: 9 }, (_, k) => {
        const t = k / 8;
        const p = tied.clone().multiplyScalar((1 - t) * (1 - t)).addScaledVector(pull, 2 * t * (1 - t)).addScaledVector(end, t * t);
        return { p: p.toArray() as Vec3, r: KITE.lineRadius };
      }),
      4,
      1,
    ),
    KITE.line,
  );

  // In the breeze, the kite drifts as one; its line swings with it round the knot, and its tail moves more and more towards its end.
  const along = chord.clone().normalize();
  swayBy(line, (corner) => KITE.drift * Math.min(1, Math.max(0, corner.clone().sub(tied).dot(along) / chord.length())));
  for (const piece of flying) swayBy(piece, () => KITE.drift);
  for (const piece of tail) swayBy(piece, (corner) => KITE.drift + KITE.flutter * Math.min(1, corner.distanceTo(bottom) / tailReach));

  return { base: merge(base), before: merge(before), after: merge([line, ...flying, ...tail]), focus: 0.3 };
}

// ---------------------------------------------------------------------------
// The race flags of the canyon
// ---------------------------------------------------------------------------

/** The race flags of the canyon: the pole each flies from, the flag, and the colours a test tells apart. */
export const RACE_FLAG = {
  /** The pole: how high its top is, with a ball on it, and its paint. */
  height: 3,
  pole: TRACK.white,
  band: TRACK.red,
  ball: TRACK.gold,
  /** The old tyre it stands in, filled with concrete. */
  tyre: TRACK.rubber,
  concrete: "#b9b2a6",
  /** The flag: how long its edge along the pole is, and how far it flies out from it. */
  hoist: 0.8,
  fly: 1.2,
  /** Its chequers: how many along it and how many up it. Every other one takes its place's own colour; the rest are white. */
  across: 6,
  up: 4,
  check: "#ffffff",
  white: "#fffdf6",
  /** The colours of the six: none of them orange or pink, which are lost against the canyon's sand. */
  colours: ["#d22f45", "#8a63f0", "#14a8ac", "#3f8cf0", "#2447b8", "#2fa866"],
  /** How far its folds stand out to either side at most, and how far its free end flutters to and fro in the breeze. */
  ripple: 0.07,
  flutter: 0.12,
} as const;

/** Each chequer is drawn in this many strips along the flag, so its folds are round. */
const FLAG_STRIPS = 2;

/**
 * A race flag flying along +z from the top of a pole that stands up through
 * the origin: chequered, rippled like cloth in the wind (not at all at the
 * pole, more and more towards its free end), and drawn from both sides.
 */
function raceFlag(): THREE.BufferGeometry {
  const { hoist, fly, across, up, ripple } = RACE_FLAG;
  const columns = across * FLAG_STRIPS;
  const bottom = FLAG_HOIST.high - hoist / 2;
  const corner = (column: number, row: number): Vec3 => {
    const along = column / columns;
    const above = row / up;
    // The folds run up the flag at a slant, as they do when the wind blows along it.
    return [ripple * along ** 0.7 * Math.sin(Math.PI * 2 * 1.3 * along - 0.9 * above), bottom + above * hoist, along * fly];
  };
  const coloured: Triangle[] = [];
  const white: Triangle[] = [];
  for (let column = 0; column < columns; column++) {
    for (let row = 0; row < up; row++) {
      const chequer = (Math.floor(column / FLAG_STRIPS) + row) % 2 === 0 ? coloured : white;
      const [a, b, c, d] = [corner(column, row), corner(column + 1, row), corner(column + 1, row + 1), corner(column, row + 1)];
      chequer.push([a, b, c], [a, c, d]);
    }
  }
  const flag = merge([madeOf(paint(twoSided(coloured, "each"), RACE_FLAG.check, 1), "cloth"), paint(twoSided(white, "each"), RACE_FLAG.white)]);
  return swayBy(flag, (at) => RACE_FLAG.flutter * (at.z / fly));
}

/**
 * A race flag beside the canyon's circuit. Its tall white pole stands in an
 * old tyre filled with concrete, with a gold ball on top. Before, the flag
 * has slid down to the foot of the pole and hangs there limp and half
 * furled. After, it flies from the top, chequered in its place's own colour
 * and white, streaming out and fluttering in the breeze. The breeze blows
 * along +z: the jobs turn each place to the way their world's breeze blows.
 * See flag for how it gets up there.
 */
function flagPole(): JobModels {
  const { height } = RACE_FLAG;
  const base = [
    // The old tyre lies on the sand, sunk in a little, and the concrete in it holds the pole.
    part(torus(0.25, 0.1, 12, 6), RACE_FLAG.tyre, { p: [0, 0.06, 0], r: [Math.PI / 2, 0, 0] }),
    part(cylinder(0.17, 0.17, 0.3, 8), RACE_FLAG.concrete),
    // The pole, thinner towards its top, with a red band above the tyre and another under where the flag flies.
    paint(turned([[0.045, 0], [0.04, height / 2], [0.03, height], [0, height]], 6), RACE_FLAG.pole),
    part(cylinder(0.052, 0.052, 0.12, 6), RACE_FLAG.band, { p: [0, 0.3, 0] }),
    part(cylinder(0.046, 0.046, 0.1, 6), RACE_FLAG.band, { p: [0, FLAG_HOIST.high - RACE_FLAG.hoist / 2 - 0.12, 0] }),
    part(ball(0.07, 1), RACE_FLAG.ball, { p: [0, height + 0.04, 0] }),
  ];
  const flying = raceFlag();
  // Before: the same flag just as it is drawn the moment Milo takes hold of it, with no wind in it yet.
  const limp = swayBy(flying.clone().applyMatrix4(flagMatrix(new THREE.Matrix4(), { x: 0, y: 0, z: 0 }, 0, 0)), () => 0);
  return { base: merge(base), before: limp, after: flying, focus: FLAG_HOIST.low };
}

// ---------------------------------------------------------------------------
// The new doors of the town
// ---------------------------------------------------------------------------

/** The new doors of the town: the door, the trestles it lies on, the tin of paint beside it, and the colours a test tells apart. */
export const NEW_DOOR = {
  /** The door: how wide, how long (as tall as it will stand once hung) and how thick. */
  width: 1.0,
  length: 1.95,
  thick: 0.05,
  /** How high the trestles hold it: the tops of their beams, where its back lies. */
  rest: 0.5,
  /** Where its knob is on its face: out from its middle towards its +x edge, and along it, on its lock rail. */
  knob: { across: 0.42, along: -0.105 },
  /** New pine, bare, with darker grooves round its panels. */
  bare: TIMBER.light,
  grain: TIMBER.dark,
  /** Painted: white where it takes its place's colour true, light grey in its grooves. */
  coat: "#ffffff",
  groove: "#d0d0d0",
  brass: "#d9a62e",
  hinge: "#5a5e66",
  /** The trestles, of old weathered wood. */
  trestle: "#9c6b3f",
  /** The tin of paint on the porch beside the door: where it stands, how wide and tall it is, its steel and its label. */
  tin: { x: 0.66, z: 0.15, radius: 0.09, height: 0.15, colour: "#c3c7cf", label: SITE.yellow },
  /** The paint in the tin, which takes its place's colour, and the brush: its bristles dipped in the paint, and its handle. */
  paint: "#ffffff",
  bristles: "#e6e6e6",
  ferrule: "#aeb3bc",
  handle: SITE.brick,
} as const;

/**
 * The panels of a door, from its middle across and from its middle along: the
 * stiles and rails are what lies between them. Round each is a groove, this
 * wide; the groove stands this far on the door's face, and the panel further.
 */
const DOOR_PANELS = {
  across: [
    [-0.37, -0.07],
    [0.07, 0.37],
  ],
  along: [
    [-0.755, -0.205],
    [-0.005, 0.775],
  ],
  groove: 0.015,
  grooveRise: 0.004,
  panelRise: 0.008,
} as const;

/**
 * A new door lying face up on its trestles, its length along z: its slab, four
 * panels raised inside their grooves, a brass knob on its lock rail by its +x
 * edge, and two hinges on its -x edge. `wood` paints the slab and the panels,
 * `groove` the grooves, and `tint` says whether they take the place's colour.
 */
function doorLeaf(wood: string, groove: string, tint: number): THREE.BufferGeometry {
  const { width, length, thick, rest, knob } = NEW_DOOR;
  const face = rest + thick;
  const { grooveRise, panelRise } = DOOR_PANELS;
  const parts = [paint(at(box(width, thick, length), { p: [0, rest + thick / 2, 0] }), wood, tint)];
  for (const [x0, x1] of DOOR_PANELS.across) {
    for (const [z0, z1] of DOOR_PANELS.along) {
      const middle = { x: (x0 + x1) / 2, z: (z0 + z1) / 2 };
      const edge = DOOR_PANELS.groove * 2;
      parts.push(paint(at(box(x1 - x0 + edge, grooveRise, z1 - z0 + edge), { p: [middle.x, face + grooveRise / 2, middle.z] }), groove, tint));
      parts.push(paint(at(box(x1 - x0, panelRise, z1 - z0), { p: [middle.x, face + panelRise / 2, middle.z] }), wood, tint));
    }
  }
  parts.push(
    part(
      turned(
        [
          [0.022, 0],
          [0.022, 0.03],
          [0.035, 0.042],
          [0.03, 0.058],
          [0, 0.063],
        ],
        8,
      ),
      NEW_DOOR.brass,
      { p: [knob.across, face, knob.along] },
    ),
  );
  for (const end of [-1, 1]) {
    parts.push(part(box(0.006, 0.036, 0.1), NEW_DOOR.hinge, { p: [-width / 2 - 0.001, rest + thick / 2, end * (length / 2 - 0.3)] }));
  }
  return merge(parts);
}

/** A trestle across under the door: a beam, its top where the door's back lies, on four legs splayed out to the porch. */
function trestle(z: number): THREE.BufferGeometry[] {
  const { rest } = NEW_DOOR;
  const parts = [part(box(0.9, 0.07, 0.08), NEW_DOOR.trestle, { p: [0, rest - 0.035, z] })];
  for (const side of [-1, 1]) {
    for (const lean of [-1, 1]) parts.push(paint(rod([side * 0.36, rest - 0.06, z + lean * 0.03], [side * 0.44, 0, z + lean * 0.17], 0.025, 5), NEW_DOOR.trestle));
  }
  return parts;
}

/** A paintbrush with its bristles at `foot`, its handle running along `along` (a unit direction): bristles, a steel ferrule, then the handle. */
function paintbrush(foot: THREE.Vector3, along: THREE.Vector3): THREE.BufferGeometry[] {
  const point = (distance: number) => foot.clone().addScaledVector(along, distance).toArray() as Vec3;
  return [
    paint(rod(point(0), point(0.045), 0.02, 4), NEW_DOOR.bristles, 1),
    paint(rod(point(0.045), point(0.075), 0.016, 6), NEW_DOOR.ferrule),
    paint(rod(point(0.075), point(0.27), 0.012, 6), NEW_DOOR.handle),
  ];
}

/**
 * A new door for a house of the town, waiting on its porch to be painted
 * before it is hung. It lies face up on two trestles, its length along +z,
 * pointing at the house; an open tin of paint stands on the porch beside it.
 * Before, the door is bare new pine and the brush lies across the top of the
 * tin, ready; after, the door is painted all over in its place's own colour,
 * the colour of the paint in the tin, and the brush stands in the paint.
 */
function newDoor(): JobModels {
  const { rest, thick, tin } = NEW_DOOR;
  const can = [
    // The tin: up its outside, over its rim, and down the inside to under the paint. No lid: it is open.
    paint(
      at(
        turned(
          [
            [tin.radius, 0],
            [tin.radius, tin.height],
            [tin.radius - 0.008, tin.height],
            [tin.radius - 0.008, tin.height - 0.035],
          ],
          12,
        ),
        { p: [tin.x, 0, tin.z] },
      ),
      tin.colour,
    ),
    paint(at(cylinder(tin.radius + 0.002, tin.radius + 0.002, 0.07, 12, true), { p: [tin.x, 0.075, tin.z] }), tin.label),
  ];
  // The paint, nearly up to the rim, in the colour the door will be.
  const paintInTin = () =>
    paint(
      at(
        turned(
          [
            [tin.radius - 0.008, 0],
            [0, 0],
          ],
          12,
        ),
        { p: [tin.x, tin.height - 0.02, tin.z] },
      ),
      NEW_DOOR.paint,
      1,
    );
  // Across the top of the tin, its bristles over the paint and its handle out past the rim; then standing in the paint.
  const across = paintbrush(new THREE.Vector3(tin.x - 0.1, tin.height + 0.017, tin.z), new THREE.Vector3(1, 0, 0));
  const standing = paintbrush(new THREE.Vector3(tin.x - 0.01, tin.height - 0.07, tin.z + 0.01), new THREE.Vector3(0.25, 1, -0.1).normalize());
  return {
    base: merge([...trestle(-0.62), ...trestle(0.62), ...can]),
    before: merge([doorLeaf(NEW_DOOR.bare, NEW_DOOR.grain, 0), paintInTin(), ...across]),
    after: merge([doorLeaf(NEW_DOOR.coat, NEW_DOOR.groove, 1), paintInTin(), ...standing]),
    focus: rest + thick,
  };
}

// ---------------------------------------------------------------------------
// The brass bells of the railway
// ---------------------------------------------------------------------------

/** A bell on its stand: how far out its posts are, how high its beam is, and the colours of the wood, of dull brass and of brass that shines. */
export const BELL_STAND = {
  post: 0.42,
  beam: 1.02,
  wood: "#a5683c",
  woodDark: "#7f4c2a",
  iron: "#5a6170",
  dull: "#6f6a50",
  dullDark: "#57533f",
  bright: "#ffc93c",
  brightDark: "#e09a1f",
  shine: "#fff6cf",
} as const;

/** The outside of a bell, from its lip up to its crown, and the thick lip round its foot. */
const BELL_OUTLINE: readonly (readonly [radius: number, height: number])[] = [
  [0.0, 0.42],
  [0.27, 0.42],
  [0.3, 0.45],
  [0.25, 0.53],
  [0.2, 0.68],
  [0.17, 0.8],
  [0.1, 0.87],
  [0, 0.89],
];

/** A bell hanging from the beam by an iron ring, with its clapper showing under it. */
function hangingBell(metal: string, dark: string): THREE.BufferGeometry[] {
  return [
    part(turned(BELL_OUTLINE, 16), metal),
    part(torus(0.215, 0.014, 16, 4), dark, { p: [0, 0.645, 0], r: [Math.PI / 2, 0, 0] }),
    part(ball(0.065, 1), dark, { p: [0, 0.39, 0] }),
    part(torus(0.045, 0.015, 10, 5), BELL_STAND.iron, { p: [0, 0.925, 0] }),
  ];
}

/**
 * A brass bell by the line, on a wooden stand of two posts and a beam. Before,
 * it has gone dull, with dust on its shoulders; after, it shines like gold,
 * with a glint down its side and a bow in its place's own colour over it.
 */
function brassBell(): JobModels {
  const { post, beam, wood, woodDark, dull, dullDark, bright, brightDark, shine } = BELL_STAND;
  const leg = (side: number) => [
    paintGradient(at(box(0.1, beam, 0.12), { p: [side * post, beam / 2, 0] }), woodDark, wood),
    part(box(0.16, 0.1, 0.6), woodDark, { p: [side * post, 0.02, 0] }),
    part(rod([side * post, 0.32, 0.0], [side * post, 0.05, 0.25], 0.03, 5), wood),
    part(rod([side * post, 0.32, 0.0], [side * post, 0.05, -0.25], 0.03, 5), wood),
  ];
  const loop = (side: number) => paint(at(ball(1, 1), { p: [side * 0.085, 0.93, 0.085], r: [0, 0, side * 0.5], s: [0.085, 0.05, 0.03] }), "#ffffff", 1);
  const ribbon = (side: number) => paint(at(box(0.04, 0.16, 0.012), { p: [side * 0.05, 0.86, 0.125], r: [-0.35, 0, side * 0.3] }), "#ffffff", 1);
  return {
    base: merge([
      ...leg(-1),
      ...leg(1),
      part(box(post * 2 + 0.24, 0.11, 0.14), wood, { p: [0, beam + 0.04, 0] }),
      part(ball(0.06, 1), woodDark, { p: [-post - 0.13, beam + 0.04, 0] }),
      part(ball(0.06, 1), woodDark, { p: [post + 0.13, beam + 0.04, 0] }),
    ]),
    before: merge([
      ...hangingBell(dull, dullDark),
      ...[0.4, 1.9, 3.3, 4.8].map((angle) => part(ball(0.05, 0), "#a39c86", { p: [Math.cos(angle) * 0.15, 0.8, Math.sin(angle) * 0.15], s: [1.3, 0.45, 1.3] })),
    ]),
    after: merge([
      ...hangingBell(bright, brightDark),
      ...[0, Math.PI].map((turn) => part(ball(1, 1), shine, { p: [Math.sin(turn + 0.5) * 0.205, 0.7, Math.cos(turn + 0.5) * 0.205], r: [0, turn + 0.5, 0], s: [0.025, 0.1, 0.012] })),
      loop(-1),
      loop(1),
      ribbon(-1),
      ribbon(1),
      paint(at(ball(0.035, 1), { p: [0, 0.93, 0.1] }), "#ffffff", 1),
    ]),
    focus: 0.65,
  };
}

// ---------------------------------------------------------------------------
// The drooping seedlings of the garden
// ---------------------------------------------------------------------------

/** A seedling of the garden: how high it stands once it is propped up, and the colours a test tells apart. */
export const SEEDLING = { tall: 1.0, stem: "#6cb84f", limp: "#a9b55a", twig: "#9a7048", string: "#ff8f7a" } as const;

/** A leaf of a seedling at a point: a flat round blade held out one way and tilted. */
function seedlingLeaf(p: Vec3, turn: number, tilt: number, size: number, color: string, sway: number): THREE.BufferGeometry {
  return at(at(part(ball(1, 1), color, { p: [size, 0, 0], s: [size, 0.02, size * 0.55] }, 0, sway), { r: [0, 0, tilt] }), { p, r: [0, turn, 0] });
}

/**
 * A seedling in a round of dug earth. Before Milo helps, its stem has bent
 * right over and its bud hangs its head, with a twig lying beside it. Once he
 * has propped it up, it stands straight beside the twig, tied to it with a
 * soft string, and its flower is open in its place's own colour.
 */
function droopingSeedling(): JobModels {
  const base = merge([
    paintGradient(at(dome(1, 14, 4), { s: [0.72, 0.12, 0.72] }), "#6f4d31", "#8a6243"),
    ...[0.4, 1.7, 2.9, 4.2, 5.4].map((a, i) => part(ball(0.085 + (i % 2) * 0.03, 0), i % 2 ? "#c9c2b4" : "#b1aa9e", { p: [Math.cos(a) * 0.72, 0.02, Math.sin(a) * 0.72] })),
  ]);
  const { tall, stem, limp, twig, string } = SEEDLING;
  const before = merge([
    paint(tube([{ p: [0, 0, 0], r: 0.05 }, { p: [0.03, 0.42, 0], r: 0.045 }, { p: [0.26, 0.56, 0.02], r: 0.04 }, { p: [0.46, 0.34, 0.04], r: 0.035 }], 6, 4), limp),
    part(ball(0.1, 1), "#ffffff", { p: [0.48, 0.25, 0.04], s: [0.85, 1.25, 0.85] }, 1),
    part(cone(0.09, 0.1, 6), limp, { p: [0.47, 0.35, 0.04] }),
    seedlingLeaf([0.02, 0.26, 0], 0.7, -0.85, 0.14, limp, 0),
    seedlingLeaf([0.02, 0.34, 0], 3.6, -0.95, 0.13, limp, 0),
    // The twig, waiting on the ground.
    paint(rod([-0.55, 0.12, 0.42], [0.42, 0.12, 0.52], 0.035, 6), twig),
    paint(rod([0.05, 0.12, 0.47], [0.2, 0.15, 0.62], 0.022, 5), twig),
  ]);
  const petals = Array.from({ length: 6 }, (_, k) => {
    const a = (k / 6) * Math.PI * 2;
    return part(ball(0.12, 0), "#ffffff", { p: [Math.cos(a) * 0.15, tall, Math.sin(a) * 0.15], r: [0, -a, 0.3], s: [1.1, 0.4, 0.75] }, 1, 0.02);
  });
  const after = merge([
    // The twig stands beside it, forked at the top.
    paint(rod([-0.13, 0, -0.03], [-0.1, 0.92, -0.03], 0.035, 6), twig),
    paint(rod([-0.11, 0.66, -0.03], [-0.27, 0.86, -0.06], 0.022, 5), twig),
    swayByHeight(paint(rod([0, 0, 0], [0, tall - 0.04, 0], 0.045, 6), stem), 0.02),
    ...[0.38, 0.66].map((y) => part(torus(0.095, 0.022, 10, 4), string, { p: [-0.055, y, -0.015], r: [Math.PI / 2, 0, 0], s: [1.25, 1, 1] })),
    seedlingLeaf([0, 0.28, 0], 0.7, 0.4, 0.17, stem, 0.004),
    seedlingLeaf([0, 0.48, 0], 2.7, 0.45, 0.16, stem, 0.008),
    seedlingLeaf([0, 0.62, 0], 5.0, 0.5, 0.14, stem, 0.012),
    ...petals,
    part(ball(0.095, 1), "#ffd43b", { p: [0, tall + 0.03, 0], s: [1, 0.7, 1] }, 0, 0.02),
  ]);
  return { base, before, after, focus: 0.6 };
}

const BUILDERS: Record<JobKind, () => JobModels> = {
  water: flowerBed,
  light: iceLantern,
  build: sandcastle,
  plant: pumpkinPatch,
  dig: fossilDig,
  fill: drinkingPool,
  hang: hangingBirdhouse,
  launch: launchPad,
  wake: sleepyClam,
  fly: kitePeg,
  raise: flagPole,
  paint: newDoor,
  polish: brassBell,
  mend: buildNetRack,
  prop: droopingSeedling,
  wind: buildClockwork,
  open: buildSleepyWindow,
  pump: () => ({ base: buildPump(), before: buildFlatAnimal(), after: buildFullAnimal(), focus: 0.7 }),
  // The wheel is there before Milo helps as well: only the ivy that holds it goes.
  spin: () => ({ base: buildPole(), before: buildIvy(), after: buildWheel(), focus: PINWHEEL.axle }),
};

export function buildJobModels(kind: JobKind): JobModels {
  return BUILDERS[kind]();
}
