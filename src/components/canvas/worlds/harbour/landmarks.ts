/**
 * What stands once in Puffin Harbour, as painted geometries: the clock tower,
 * Lottie's shop, the fish market, the harbour office, the boatyard, Sylvie's
 * chart room, Marnie's burrow and the pufflings' nest, the quay crane, the
 * five cottages, Milo's upside-down boat, the beacon on Puffin Rock, the
 * floats across the harbour mouth and the lightship outside it. Each is made
 * looking along +z, its foot on the ground, and put in its place at the end.
 */
import * as THREE from "three";
import {
  BOATYARD,
  BURROW,
  CARGO_CRANE,
  CHART_ROOM,
  CLOCK_TOWER,
  COTTAGES,
  HOME,
  MARKET,
  OFFICE,
  PUFFLING_BEDS,
  PUFFLING_NEST,
  SHOP,
} from "@/game/world/harbour/layout";
import { ROCK } from "@/game/world/harbour/sites";
import { terrainHeight } from "@/game/world/harbour/terrain";
import type { BouncerSpec, StepSpec } from "@/game/world/types";
import { at, ball, box, capsule, cone, cylinder, disc, dome, extrude, insideOut, madeOf, merge, paint, paintGradient, part, rod, sheet, skin, softBox, torus, type Vec3 } from "../../lib/geometry";
import { CARGO, CORK, COTTAGE_PAINTS, GROUND, METAL, PAINT, PLANKS, RING, ROOFS, ROPE, STONE, WINDOW } from "./palette";

type Geo = THREE.BufferGeometry;

// ---------------------------------------------------------------------------
// Pieces the buildings share
// ---------------------------------------------------------------------------

/** Puts a group of painted pieces somewhere, turned about the upright. */
const put = (parts: Geo[], x: number, y: number, z: number, yaw = 0): Geo[] => parts.map((g) => at(g, { p: [x, y, z], r: [0, yaw, 0] }));

/** A roof with two slopes: its ridge along z, its eaves out at either side. The gable ends are filled in with the wall's colour. */
function gable(half: number, deep: number, eaves: number, rise: number, roof: string, wall: string, over = 0.3): Geo[] {
  const shape = new THREE.Shape();
  shape.moveTo(-half, 0);
  shape.lineTo(half, 0);
  shape.lineTo(0, rise);
  shape.closePath();
  const slope = Math.atan2(rise, half);
  const long = Math.hypot(half, rise) + over;
  return [
    part(extrude(shape, deep * 2, 0), wall, { p: [0, eaves, 0] }),
    ...[-1, 1].map((side) =>
      part(box(long, 0.14, deep * 2 + over * 2), roof, {
        p: [side * (Math.cos(slope) * (long / 2)), eaves + rise + 0.05 - Math.sin(slope) * (long / 2), 0],
        r: [0, 0, -side * slope],
      }),
    ),
    part(box(0.2, 0.14, deep * 2 + over * 2 + 0.04), roof, { p: [0, eaves + rise + 0.08, 0] }),
  ];
}

/** A window in a wall that looks along +z: a white frame, a pane in four and a sill. */
function pane(wide: number, tall: number, glass: string = WINDOW.glass): Geo[] {
  return [
    part(box(wide + 0.16, tall + 0.16, 0.08), WINDOW.frame, {}),
    part(box(wide, tall, 0.06), glass, { p: [0, 0, 0.03] }),
    part(box(0.05, tall, 0.04), WINDOW.frame, { p: [0, 0, 0.05] }),
    part(box(wide, 0.05, 0.04), WINDOW.frame, { p: [0, 0, 0.05] }),
    part(box(wide + 0.3, 0.08, 0.2), WINDOW.frame, { p: [0, -tall / 2 - 0.1, 0.07] }),
  ];
}

/** A porthole: brass round glass. */
const porthole = (radius: number): Geo[] => [
  part(cylinder(radius, radius, 0.08, 14), WINDOW.glass, { r: [Math.PI / 2, 0, 0] }),
  part(torus(radius, 0.05, 16, 5), METAL.brass, { p: [0, 0, 0.03] }),
];

/** A plank door with a brass knob, its foot on the ground. */
function door(wide: number, tall: number, colour: string): Geo[] {
  return [
    part(box(wide + 0.2, tall + 0.1, 0.1), WINDOW.frame, { p: [0, (tall + 0.1) / 2, 0] }),
    part(box(wide, tall, 0.1), colour, { p: [0, tall / 2, 0.04] }),
    ...[-0.25, 0.25].map((x) => part(box(0.03, tall - 0.2, 0.02), PLANKS.dark, { p: [x * wide, tall / 2, 0.095] })),
    part(ball(0.06, 1), METAL.brass, { p: [wide * 0.34, tall * 0.5, 0.13] }),
  ];
}

/** A striped awning over the front of a shop: it hangs out along +z from the wall, its scalloped edge drooping. */
function awning(wide: number, out: number, colours: readonly [string, string], stripes = 8): Geo[] {
  const parts: Geo[] = [];
  const step = wide / stripes;
  for (let i = 0; i < stripes; i++) {
    const x0 = -wide / 2 + i * step;
    const x1 = x0 + step;
    const middle = (x0 + x1) / 2;
    parts.push(
      paint(sheet([[[x0, 0, 0], [middle, 0, 0], [x1, 0, 0]], [[x0, -0.55, out], [middle, -0.55, out], [x1, -0.55, out]], [[x0, -0.68, out + 0.02], [middle, -0.84, out + 0.02], [x1, -0.68, out + 0.02]]]), colours[i % 2]),
    );
  }
  return parts;
}

/** A small life-ring hung on a wall. */
const lifeRing = (radius: number): Geo[] => [
  part(torus(radius, radius * 0.27, 20, 6), RING.body),
  ...[0, 1, 2, 3].map((i) => part(torus(radius, radius * 0.29, 4, 6, Math.PI / 6), RING.band, { r: [0, 0, (i * Math.PI) / 2 + Math.PI / 6] })),
];

/** The stone foot a building stands on, reaching a little way into the ground. */
const footing = (halfWide: number, halfDeep: number, top = 0.25): Geo => part(box(halfWide * 2, top + 0.4, halfDeep * 2), STONE.mid, { p: [0, (top - 0.4) / 2, 0] });

// ---------------------------------------------------------------------------
// The buildings
// ---------------------------------------------------------------------------

/** How big each building is, for what stops Milo: half across, half deep, and how high its walls go. */
export const SIZES = {
  clock: { half: 1.35, height: 9 },
  shop: { half: 2.7, deep: 1.75, wall: 2.9, counter: { out: 2.45, halfDeep: 0.35, half: 1.9, top: 1.0 } },
  market: { half: 3.5, deep: 1.9, eaves: 2.9, post: 0.14 },
  office: { half: 2.4, deep: 1.9, wall: 4.4 },
  boatyard: { half: 3.2, deep: 3, wall: 3.4 },
  chart: { radius: 2.5, wall: 3.6 },
  burrow: { radius: 3.1, height: 2.6 },
  crane: { radius: 0.55, height: 4.4 },
  cottage: { half: 1.75, deep: 1.4, wall: 2.3 },
  home: { half: 1.7, long: 2.6, height: 2.45 },
  beacon: { radius: 0.75, height: 4.2 },
} as const;

/** The clock tower: a stone foot, white walls, a big clock on every side, and a blue pointed roof. */
export function buildClockTower(): Geo {
  const { half } = SIZES.clock;
  const wall = half - 0.2;
  const clock = [
    part(cylinder(0.86, 0.86, 0.1, 20), METAL.brass, { r: [Math.PI / 2, 0, 0] }),
    part(cylinder(0.76, 0.76, 0.12, 20), PAINT.cream, { p: [0, 0, 0.01], r: [Math.PI / 2, 0, 0] }),
    ...Array.from({ length: 12 }, (_, i) => {
      const angle = (i * Math.PI) / 6;
      return part(box(i % 3 ? 0.04 : 0.07, i % 3 ? 0.08 : 0.14, 0.02), PAINT.navy, { p: [Math.sin(angle) * 0.62, Math.cos(angle) * 0.62, 0.075], r: [0, 0, -angle] });
    }),
    // Nine o'clock in the morning: a good time to sail.
    part(box(0.07, 0.56, 0.02), PAINT.navy, { p: [0, 0.22, 0.09] }),
    part(box(0.42, 0.09, 0.02), PAINT.navy, { p: [-0.16, 0, 0.095] }),
    part(ball(0.07, 1), METAL.brass, { p: [0, 0, 0.1] }),
  ];
  return merge([
    part(box(half * 2, 1.5, half * 2), STONE.mid, { p: [0, 0.45, 0] }),
    part(box(half * 2 + 0.16, 0.16, half * 2 + 0.16), STONE.light, { p: [0, 1.22, 0] }),
    part(box(wall * 2, 6.2, wall * 2), PAINT.white, { p: [0, 4.3, 0] }),
    ...[-1, 1].flatMap((x) => [-1, 1].map((z) => part(box(0.3, 6.2, 0.3), PAINT.sky, { p: [x * wall, 4.3, z * wall] }))),
    part(box(wall * 2 + 0.6, 0.22, wall * 2 + 0.6), PAINT.sky, { p: [0, 7.45, 0] }),
    part(box(wall * 2 + 0.36, 0.18, wall * 2 + 0.36), STONE.light, { p: [0, 4.4, 0] }),
    part(cylinder(0.04, (wall + 0.35) * Math.SQRT2, 1.9, 4), ROOFS.slate, { p: [0, 8.5, 0], r: [0, Math.PI / 4, 0] }),
    part(ball(0.16, 1), METAL.brass, { p: [0, 9.5, 0] }),
    ...[0, 1, 2, 3].flatMap((i) => put([...clock.map((g) => at(g.clone(), { p: [0, 0, wall + 0.03] }))], 0, 5.9, 0, (i * Math.PI) / 2)),
    ...put(door(0.9, 1.6, PAINT.navy), 0, 0, half),
    ...put(pane(0.5, 0.8), 0, 3.1, wall),
    ...put(pane(0.5, 0.8), 0, 3.1, -wall, Math.PI),
  ]);
}

/** Lottie's shop: coral walls, a red and white awning over a long counter, a shell on the sign, and jars in the window. */
export function buildShop(): Geo {
  const { half, deep, wall, counter } = SIZES.shop;
  const shell = Array.from({ length: 5 }, (_, i) => {
    const angle = (i - 2) * 0.36;
    return part(ball(0.17, 1), i % 2 ? PAINT.white : "#ffb9a3", { p: [Math.sin(angle) * 0.3, Math.cos(angle) * 0.3, 0], r: [0, 0, -angle], s: [0.62, 1.5, 0.45] });
  });
  return merge([
    footing(half + 0.1, deep + 0.1),
    part(box(half * 2, wall, deep * 2), PAINT.coral, { p: [0, wall / 2 + 0.05, 0] }),
    ...[-1, 1].flatMap((x) => [-1, 1].map((z) => part(box(0.22, wall, 0.22), PAINT.white, { p: [x * half, wall / 2 + 0.05, z * deep] }))),
    ...put(gable(deep + 0.02, half, wall, 1.35, ROOFS.slate, PAINT.coral), 0, 0, 0, Math.PI / 2),
    // The big open window over the counter, dark inside, with shelves of jars.
    part(box(3.5, 1.35, 0.06), PAINT.navy, { p: [0, 1.7, deep + 0.02] }),
    ...[1.5, 2.05].map((y) => part(box(3.4, 0.06, 0.12), PLANKS.light, { p: [0, y, deep + 0.08] })),
    ...Array.from({ length: 12 }, (_, i) =>
      part(cylinder(0.09, 0.1, 0.24, 7), [PAINT.mustard, PAINT.mint, PAINT.sky, PAINT.red][i % 4], { p: [-1.45 + (i % 6) * 0.58, i < 6 ? 1.65 : 2.2, deep + 0.1] }),
    ),
    ...put(awning(4.4, 1.15, [PAINT.red, PAINT.white]), 0, 3, deep + 0.05),
    ...[-1, 1].map((x) => paint(rod([x * 2.1, 0, deep + 1.14], [x * 2.1, 2.42, deep + 1.14], 0.05, 6), PAINT.white)),
    // The counter, with a shelf of planks for the coins.
    part(box(counter.half * 2, counter.top - 0.1, counter.halfDeep * 2 - 0.1), PAINT.sky, { p: [0, (counter.top - 0.1) / 2, counter.out] }),
    ...Array.from({ length: 5 }, (_, i) => part(box(0.08, counter.top - 0.16, 0.05), PAINT.white, { p: [(i - 2) * 0.88, (counter.top - 0.1) / 2, counter.out + counter.halfDeep - 0.04] })),
    part(softBox(counter.half * 2 + 0.2, 0.12, counter.halfDeep * 2 + 0.1, 0.04, 1), PLANKS.new, { p: [0, counter.top - 0.06, counter.out] }),
    // The sign over the awning.
    part(softBox(2.6, 0.62, 0.12, 0.08, 1), PAINT.navy, { p: [0, 3.35, deep + 0.32] }),
    ...put(shell, 0, 3.18, deep + 0.42),
    ...[-0.9, 0.9].map((x) => part(ball(0.13, 1), METAL.brass, { p: [x, 3.35, deep + 0.4], s: [1, 1, 0.4] })),
    ...put(pane(0.9, 0.9), half + 0.02, 1.7, 0, Math.PI / 2),
    ...put(door(0.85, 1.75, PAINT.navy), 0.9, 0.05, -deep - 0.02, Math.PI),
    ...put(pane(0.8, 0.8), -1, 1.65, -deep - 0.02, Math.PI),
  ]);
}

/** The fish market: an open hall on eight posts with a teal striped roof, and trays of shells and seaweed along the back. */
export function buildMarket(): Geo {
  const { half, deep, eaves, post } = SIZES.market;
  const trays: Geo[] = [];
  for (let i = 0; i < 5; i++) {
    const x = (i - 2) * 1.25;
    trays.push(part(box(1.05, 0.2, 0.75), CARGO.crate, { p: [x, 0.92, -deep + 0.45], r: [0.24, 0, 0] }));
    for (let k = 0; k < 6; k++) {
      const [dx, dz] = [((k % 3) - 1) * 0.3, k < 3 ? 0.18 : -0.18];
      trays.push(part(ball(0.13, 0), [PAINT.coral, PAINT.mint, PAINT.mustard, PAINT.plum, PAINT.sky][i], { p: [x + dx, 1.05 - dz * 0.24, -deep + 0.45 + dz], s: [1, 0.6, 1] }));
    }
  }
  const slope = Math.atan2(1.3, deep + 0.05);
  const long = Math.hypot(deep, 1.3) + 0.4;
  return merge([
    part(box(half * 2 + 0.5, 0.5, deep * 2 + 0.5), STONE.light, { p: [0, -0.19, 0] }),
    ...[-1, -1 / 3, 1 / 3, 1].flatMap((x) => [-1, 1].map((z) => part(cylinder(post, post, eaves, 8), PAINT.white, { p: [x * half, eaves / 2, z * deep] }))),
    ...[-1, 1].map((z) => part(box(half * 2 + 0.3, 0.2, 0.2), PLANKS.dark, { p: [0, eaves, z * deep] })),
    ...[-1, 1].map((x) => part(box(0.2, 0.2, deep * 2), PLANKS.dark, { p: [x * half, eaves, 0] })),
    // The roof, in broad stripes.
    ...Array.from({ length: 8 }, (_, i) => i).flatMap((i) =>
      [-1, 1].map((side) =>
        part(box((half * 2 + 0.7) / 8, 0.13, long), i % 2 ? PAINT.white : PAINT.teal, {
          p: [((i + 0.5) / 8 - 0.5) * (half * 2 + 0.7), eaves + 1.4 - Math.sin(slope) * (long / 2), side * Math.cos(slope) * (long / 2)],
          r: [side * slope, 0, 0],
        }),
      ),
    ),
    part(box(half * 2 + 0.75, 0.16, 0.24), PAINT.teal, { p: [0, eaves + 1.43, 0] }),
    // A wooden fish over the front, and the table along the back.
    part(ball(0.4, 1), PAINT.sky, { p: [0, eaves + 0.62, deep + 0.32], s: [1.7, 0.8, 0.35] }),
    part(cone(0.32, 0.5, 4), PAINT.sky, { p: [-0.82, eaves + 0.62, deep + 0.32], r: [0, 0, -Math.PI / 2], s: [1, 1, 0.35] }),
    part(ball(0.07, 1), PAINT.navy, { p: [0.4, eaves + 0.7, deep + 0.45] }),
    part(box(half * 2 - 0.4, 0.1, 0.95), PLANKS.light, { p: [0, 0.76, -deep + 0.45] }),
    ...[-1, 0, 1].map((x) => part(box(0.12, 0.76, 0.7), PLANKS.dark, { p: [x * (half - 0.4), 0.38, -deep + 0.45] })),
    ...trays,
  ]);
}

/** A letter of the weather vane, in little bars, standing up in the xy plane and as tall as one. */
function letter(name: "N" | "E" | "S" | "W"): Geo[] {
  const bar = (x0: number, y0: number, x1: number, y1: number) => paint(rod([x0, y0, 0], [x1, y1, 0], 0.09, 5), METAL.brass);
  if (name === "N") return [bar(-0.3, -0.5, -0.3, 0.5), bar(0.3, -0.5, 0.3, 0.5), bar(-0.3, 0.5, 0.3, -0.5)];
  if (name === "E") return [bar(-0.3, -0.5, -0.3, 0.5), bar(-0.3, 0.5, 0.3, 0.5), bar(-0.3, 0, 0.2, 0), bar(-0.3, -0.5, 0.3, -0.5)];
  if (name === "S") return [bar(0.3, 0.5, -0.3, 0.5), bar(-0.3, 0.5, -0.3, 0), bar(-0.3, 0, 0.3, 0), bar(0.3, 0, 0.3, -0.5), bar(0.3, -0.5, -0.3, -0.5)];
  return [bar(-0.42, 0.5, -0.2, -0.5), bar(-0.2, -0.5, 0, 0.2), bar(0, 0.2, 0.2, -0.5), bar(0.2, -0.5, 0.42, 0.5)];
}

/**
 * The harbour office: mustard walls on two floors, a balcony to look out
 * from, and a weather vane whose letters stand the way the compass does.
 * `yaw` is the way the whole house is turned, so the vane can be turned back.
 */
export function buildOffice(yaw: number): Geo {
  const { half, deep, wall } = SIZES.office;
  const vane: Geo[] = [
    paint(rod([0, 0, 0], [0, 1.9, 0], 0.05, 6), METAL.iron),
    ...(["N", "E", "S", "W"] as const).flatMap((name, i) => {
      const angle = (i * Math.PI) / 2;
      const [x, z] = [Math.sin(angle) * 0.85, -Math.cos(angle) * 0.85];
      // Every letter faces west and east, or south and north, along its own arm, so that one is always seen square.
      return [paint(rod([0, 1.1, 0], [x * 0.7, 1.1, z * 0.7], 0.035, 5), METAL.iron), ...letter(name).map((g) => at(g, { p: [x, 1.12, z], r: [0, -Math.PI / 2, 0], s: [0.42, 0.42, 0.42] }))];
    }),
    // A little brass boat that points into the wind.
    part(cone(0.16, 0.5, 5), METAL.brass, { p: [0.55, 1.95, 0], r: [0, 0, -Math.PI / 2] }),
    part(box(0.95, 0.09, 0.05), METAL.brass, { p: [0, 1.95, 0] }),
    part(box(0.34, 0.4, 0.05), METAL.brass, { p: [-0.5, 1.98, 0] }),
  ];
  return merge([
    footing(half + 0.1, deep + 0.1),
    part(box(half * 2, wall, deep * 2), PAINT.mustard, { p: [0, wall / 2 + 0.05, 0] }),
    ...[-1, 1].flatMap((x) => [-1, 1].map((z) => part(box(0.22, wall, 0.22), PAINT.white, { p: [x * half, wall / 2 + 0.05, z * deep] }))),
    part(box(half * 2 + 0.16, 0.16, deep * 2 + 0.16), PAINT.white, { p: [0, 2.3, 0] }),
    part(cylinder(1.0, (half + 0.3) * Math.SQRT2, 1.2, 4), ROOFS.teal, { p: [0, wall + 0.62, 0], r: [0, Math.PI / 4, 0], s: [1, 1, (deep + 0.3) / (half + 0.3)] }),
    part(box(1.5, 0.12, 1.2), PAINT.white, { p: [0, wall + 1.26, 0] }),
    ...put(vane, 0, wall + 1.25, 0, -yaw),
    ...put(door(1, 1.8, PAINT.teal), 0, 0.05, deep + 0.02),
    ...[-1.5, 1.5].flatMap((x) => put(pane(0.8, 0.9), x, 1.35, deep + 0.02)),
    ...[-1.45, 1.45].flatMap((x) => put(pane(0.8, 0.95), x, 3.45, deep + 0.02)),
    ...put(door(0.8, 1.55, PAINT.teal), 0, 2.45, deep + 0.02),
    // The balcony.
    part(box(2.3, 0.12, 0.9), PLANKS.light, { p: [0, 2.42, deep + 0.45] }),
    ...Array.from({ length: 8 }, (_, i) => paint(rod([-1.1 + i * 0.314, 2.45, deep + 0.86], [-1.1 + i * 0.314, 3.1, deep + 0.86], 0.03, 4), PAINT.white)),
    part(box(2.3, 0.08, 0.08), PAINT.white, { p: [0, 3.12, deep + 0.86] }),
    ...[-1, 1].map((x) => paint(rod([x * 0.95, 1.75, deep], [x * 0.95, 2.38, deep + 0.75], 0.05, 5), PAINT.white)),
    ...[-1, 1].flatMap((side) => put(pane(0.9, 0.95), side * (half + 0.02), 3.4, 0, (side * Math.PI) / 2)),
    ...put(lifeRing(0.34), half + 0.1, 1.4, 0, Math.PI / 2),
  ]);
}

/** The outline of half a hull at a share of its length: `[out, up]` from its keel to its rim. */
function rib(t: number, half: number, deep: number): [number, number][] {
  // Pointed at the bow (t = 1), broad and flat at the stern (t = 0).
  const wide = half * Math.pow(Math.max(0, 1 - Math.pow(Math.max(0, (t - 0.35) / 0.65), 2.4)), 0.8) * (0.82 + 0.18 * Math.min(1, t / 0.35));
  const keel = Math.pow(Math.max(0, (t - 0.55) / 0.45), 2) * deep * 0.75;
  return [0, 0.35, 0.7, 1].map((k) => [wide * Math.sin((k * Math.PI) / 2) ** 0.75, keel + (deep - keel) * (1 - Math.cos((k * Math.PI) / 2)) ** 1.1]);
}

/** A small open hull along z, bow at +z, its keel at 0: used right way up and upside down. */
export function hull(half: number, long: number, deep: number): Geo {
  const rows = Array.from({ length: 11 }, (_, i): Vec3[] => {
    const t = i / 10;
    const ribs = rib(t, half, deep);
    const z = -long / 2 + t * long;
    return [...ribs.slice(1).reverse().map(([x, y]): Vec3 => [-x, y, z]), ...ribs.map(([x, y]): Vec3 => [x, y, z])];
  });
  const stern = rows[0];
  const middle = stern.map((p): Vec3 => [0, p[1], p[2]]);
  return merge([paint(skin(rows, true), PAINT.white), paint(skin([middle, stern], true), PAINT.white)]);
}

/** Paints a geometry over again in one colour. */
const repaint = (geometry: Geo, colour: string) => paint(geometry, colour);

/** The boatyard: a big shed open to the water, its roof bowed like a hull, with a new boat half planked inside. */
export function buildBoatyard(): Geo {
  const { half, deep, wall } = SIZES.boatyard;
  const arch = Array.from({ length: 9 }, (_, i) => {
    const angle = (i / 8) * Math.PI;
    return [-Math.cos(angle) * (half + 0.35), wall + Math.sin(angle) * 1.7] as const;
  });
  const roof = [-deep - 0.3, deep + 0.3].map((z) => arch.map(([x, y]): Vec3 => [x, y, z]));
  const end = arch.map(([x, y]): Vec3 => [x * 0.94, y - 0.04, -deep]);
  const boat = [
    repaint(hull(0.95, 4.2, 1), PLANKS.new),
    repaint(insideOut(at(hull(0.95, 4.2, 1), { s: [0.96, 1, 0.98] })), PLANKS.light),
    ...[-1.3, -0.5, 0.3, 1.0].map((z) => part(torus(0.82, 0.05, 10, 4, Math.PI), PLANKS.dark, { p: [0, 1.0, z], r: [0, 0, Math.PI], s: [1, 1.05, 1] })),
    part(box(1.7, 0.08, 0.3), PLANKS.light, { p: [0, 0.8, -0.6] }),
  ];
  return merge([
    part(box(half * 2 + 0.4, 0.4, deep * 2 + 0.6), STONE.mid, { p: [0, -0.13, 0] }),
    ...[-1, 1].map((x) => part(box(0.22, wall, deep * 2), PAINT.mint, { p: [x * half, wall / 2, 0] })),
    part(box(half * 2, wall, 0.22), PAINT.mint, { p: [0, wall / 2, -deep] }),
    ...[-2, -1, 0, 1, 2].map((i) => part(box(0.1, wall, 0.06), PAINT.white, { p: [i * 1.25, wall / 2, -deep - 0.13] })),
    paint(sheet([end, end.map((p): Vec3 => [p[0], wall, p[2]])], "each"), PAINT.mint),
    paint(sheet(roof, "each"), ROOFS.tile),
    ...[-deep - 0.25, 0, deep + 0.25].map((z) => part(torus(half + 0.33, 0.1, 14, 5, Math.PI), PAINT.white, { p: [0, wall, z], s: [1, 1.7 / (half + 0.33), 1] })),
    ...[-1, 1].map((x) => part(box(0.3, wall, 0.3), PAINT.white, { p: [x * half, wall / 2, deep] })),
    // The new boat on its cradle, and the rails it will slide down.
    ...put(boat, 0, 0.45, 0),
    ...[-1.2, 1.1].flatMap((z) => [part(box(1.9, 0.16, 0.2), PLANKS.dark, { p: [0, 0.32, z] }), ...[-1, 1].map((x) => paint(rod([x * 0.85, 0.3, z], [x * 0.72, 1.05, z], 0.06, 5), PLANKS.dark))]),
    ...[-0.6, 0.6].map((x) => part(box(0.12, 0.1, deep * 2 + 2.4), METAL.iron, { p: [x, 0.14, 1.3] })),
    ...put(lifeRing(0.42), half + 0.2, 1.7, 1.6, Math.PI / 2),
  ]);
}

/** Sylvie's chart room: a white eight-sided tower with windows all round and a brass telescope on its roof. */
export function buildChartRoom(): Geo {
  const { radius, wall } = SIZES.chart;
  const face = radius * Math.cos(Math.PI / 8);
  return merge([
    part(cylinder(radius + 0.12, radius + 0.12, 0.65, 8), STONE.mid, { p: [0, -0.07, 0], r: [0, Math.PI / 8, 0] }),
    part(cylinder(radius, radius, wall, 8), PAINT.white, { p: [0, wall / 2, 0], r: [0, Math.PI / 8, 0] }),
    part(cylinder(radius + 0.06, radius + 0.06, 0.5, 8), PAINT.sky, { p: [0, 0.6, 0], r: [0, Math.PI / 8, 0] }),
    part(cylinder(radius + 0.35, radius + 0.2, 0.2, 8), PAINT.sky, { p: [0, wall + 0.05, 0], r: [0, Math.PI / 8, 0] }),
    part(cylinder(0.9, radius + 0.3, 1.1, 8), ROOFS.slate, { p: [0, wall + 0.65, 0], r: [0, Math.PI / 8, 0] }),
    part(cylinder(0.95, 0.95, 0.12, 8), PAINT.white, { p: [0, wall + 1.22, 0], r: [0, Math.PI / 8, 0] }),
    ...put(door(0.95, 1.75, PAINT.teal), 0, 0, face + 0.02),
    ...put(porthole(0.36), 0, 2.6, face + 0.05),
    ...[1, 2, 3, 5, 6, 7].flatMap((i) => put(pane(0.85, 1.05), Math.sin((i * Math.PI) / 4) * (face + 0.01), 2.15, Math.cos((i * Math.PI) / 4) * (face + 0.01), (i * Math.PI) / 4)),
    // The telescope on its three legs, looking out over the bay.
    ...[0, 2.1, 4.2].map((a) => paint(rod([0, wall + 1.95, 0], [Math.cos(a) * 0.4, wall + 1.27, Math.sin(a) * 0.4], 0.04, 5), PLANKS.dark)),
    paint(rod([0, wall + 1.85, -0.5], [0, wall + 2.15, 0.35], 0.11, 8), METAL.brass),
    paint(rod([0, wall + 2.15, 0.35], [0, wall + 2.35, 0.95], 0.15, 8), PAINT.navy),
    paint(rod([0, wall + 2.34, 0.92], [0, wall + 2.37, 1.02], 0.18, 8), METAL.brass),
  ]);
}

/** Marnie's burrow: a green mound with a round orange door, a round window and a crooked chimney. */
export function buildBurrow(): Geo {
  const { radius, height } = SIZES.burrow;
  return merge([
    madeOf(paintGradient(at(dome(1, 16, 6), { s: [radius, height, radius], p: [0, -0.1, 0] }), GROUND.grassShade, GROUND.grass), "moss"),
    ...[0.4, 1.3, 2.4, 3.6, 4.8, 5.6].flatMap((a, i) => {
      const lift = 0.5 + (i % 3) * 0.17;
      const out = Math.cos(lift * 1.2) * radius * 1.02;
      return [part(ball(0.15, 0), i % 2 ? "#f08db4" : "#f7b7cf", { p: [Math.cos(a) * out, Math.sin(lift * 1.2) * height, Math.sin(a) * out] })];
    }),
    // The front: a stone arch round the door.
    part(cylinder(1.02, 1.1, 1.0, 16), STONE.light, { p: [0, 0.9, radius - 0.55], r: [Math.PI / 2, 0, 0] }),
    part(cylinder(0.8, 0.8, 1.06, 16), PAINT.coral, { p: [0, 0.9, radius - 0.53], r: [Math.PI / 2, 0, 0] }),
    part(torus(0.8, 0.05, 18, 4), METAL.brass, { p: [0, 0.9, radius + 0.0] }),
    ...[-0.3, 0, 0.3].map((x) => part(box(0.03, 1.4 - Math.abs(x), 0.02), PAINT.red, { p: [x, 0.9, radius + 0.01] })),
    part(ball(0.08, 1), METAL.brass, { p: [0.5, 0.9, radius + 0.06] }),
    part(box(1.6, 0.14, 0.7), STONE.mid, { p: [0, 0.02, radius + 0.05] }),
    ...put(porthole(0.3), 1.62, 1.15, 2.25, 0.62),
    ...put(porthole(0.3), -1.62, 1.15, 2.25, -0.62),
    paint(rod([-0.9, height * 0.7, -0.8], [-1.05, height + 0.65, -0.85], 0.2, 8), STONE.mid),
    part(cylinder(0.27, 0.24, 0.12, 8), STONE.dark, { p: [-1.06, height + 0.68, -0.86] }),
  ]);
}

/** The nest of driftwood and down by the burrow, with a cushion in it for each puffling. */
export function buildNest(): Geo {
  const { x, z, radius } = PUFFLING_NEST;
  return merge([
    part(cylinder(radius - 0.05, radius, 0.14, 18), "#efe2bf", { p: [0, 0.03, 0] }),
    ...Array.from({ length: 20 }, (_, i) => {
      const angle = (i / 20) * Math.PI * 2;
      const next = angle + 0.5;
      // Open to the door of the burrow, for a small puffling to walk in by.
      if (angle > 4.2 && angle < 5.3) return null;
      const ring = radius - 0.08;
      return paint(rod([Math.cos(angle) * ring, 0.09 + (i % 2) * 0.1, Math.sin(angle) * ring], [Math.cos(next) * ring, 0.14 + (i % 3) * 0.06, Math.sin(next) * ring], 0.065, 5), [PLANKS.light, PLANKS.mid, PLANKS.dark][i % 3]);
    }).filter((g): g is Geo => g !== null),
    ...PUFFLING_BEDS.map((bed, i) => part(ball(0.34, 1), [PAINT.coral, PAINT.sky, PAINT.mustard, PAINT.mint, PAINT.plum][i], { p: [bed.x - x, 0.11, bed.z - z], s: [1, 0.22, 1] })),
  ]);
}

/** The little crane on the quay, with a crate on its hook. */
export function buildCrane(): Geo {
  const { height } = SIZES.crane;
  const tip: Vec3 = [0, height + 0.5, 2.9];
  return merge([
    part(cylinder(0.7, 0.8, 0.5, 10), STONE.mid, { p: [0, 0.05, 0] }),
    part(cylinder(0.2, 0.26, height, 8), PAINT.teal, { p: [0, height / 2, 0] }),
    paint(rod([0, 1.7, 0.1], tip, 0.12, 6), PAINT.teal),
    paint(rod([0, height, 0], tip, 0.04, 5), METAL.iron),
    part(cylinder(0.34, 0.34, 0.5, 10), PAINT.mustard, { p: [0, 1.1, -0.32], r: [0, 0, Math.PI / 2] }),
    part(torus(0.26, 0.035, 12, 4), METAL.iron, { p: [0.34, 1.1, -0.32], r: [0, Math.PI / 2, 0] }),
    part(cylinder(0.2, 0.2, 0.14, 10), METAL.brass, { p: tip, r: [0, 0, Math.PI / 2] }),
    paint(rod([tip[0], tip[1], tip[2] + 0.05], [0, 3.3, 2.95], 0.025, 4), ROPE.dark),
    // The crate hangs well over a child's head, and never moves.
    ...[-1, 1].map((x) => paint(rod([0, 3.35, 2.95], [x * 0.38, 2.96, 2.95], 0.022, 4), ROPE.dark)),
    part(box(0.76, 0.6, 0.76), CARGO.crateDark, { p: [0, 2.66, 2.95] }),
    ...[2.42, 2.66, 2.9].map((y) => part(box(0.8, 0.15, 0.8), CARGO.crate, { p: [0, y, 2.95] })),
  ]);
}

/** A fisherman's cottage in a colour of its own: a door in the middle, two windows, a window box and a chimney. */
export function buildCottage(index: number): Geo {
  const { half, deep, wall } = SIZES.cottage;
  const colour = COTTAGE_PAINTS[index % COTTAGE_PAINTS.length];
  const roof = index % 2 ? ROOFS.tile : ROOFS.slate;
  return merge([
    footing(half + 0.08, deep + 0.08, 0.2),
    part(box(half * 2, wall, deep * 2), colour, { p: [0, wall / 2 + 0.02, 0] }),
    ...[-1, 1].flatMap((x) => [-1, 1].map((z) => part(box(0.18, wall, 0.18), PAINT.white, { p: [x * half, wall / 2 + 0.02, z * deep] }))),
    ...put(gable(deep, half, wall, 1.25, roof, colour, 0.25), 0, 0, 0, Math.PI / 2),
    ...put(door(0.8, 1.55, [PAINT.teal, PAINT.red, PAINT.navy, PAINT.coral, PAINT.mustard][index % 5]), 0, 0.02, deep + 0.02),
    ...[-1.15, 1.15].flatMap((x) => [
      ...put(pane(0.55, 0.65), x, 1.35, deep + 0.02),
      part(box(0.75, 0.16, 0.2), PLANKS.dark, { p: [x, 0.86, deep + 0.14] }),
      ...[-0.24, 0, 0.24].map((dx, i) => part(ball(0.1, 0), ["#f08db4", "#ffd84d", "#fff0f3"][i], { p: [x + dx, 0.99, deep + 0.14] })),
    ]),
    ...put(pane(0.6, 0.65), 0, 1.4, -deep - 0.02, Math.PI),
    part(box(0.42, 1.2, 0.42), STONE.mid, { p: [half - 0.45, wall + 0.95, -0.25] }),
    part(box(0.54, 0.12, 0.54), STONE.dark, { p: [half - 0.45, wall + 1.55, -0.25] }),
  ]);
}

/** Milo's house: an old fishing boat turned upside down on a low stone wall, with a door in its side. The keel runs along x. */
export function buildHome(): Geo {
  const { half, long, height } = SIZES.home;
  const base = 0.5;
  const shell = hull(half, long * 2, height - base);
  // Keel up: turned over about the way it points, then across.
  at(shell, { r: [0, 0, Math.PI] });
  at(shell, { p: [0, height, 0], r: [0, Math.PI / 2, 0] });
  const front = half * 0.94;
  return merge([
    ...[-1, 1].map((z) => part(box(long * 1.62, base + 0.35, 0.34), STONE.light, { p: [-0.35, (base - 0.3) / 2, z * (half - 0.2)] })),
    part(box(0.34, base + 0.35, half * 1.9), STONE.light, { p: [-long + 0.18, (base - 0.3) / 2, 0] }),
    part(box(long * 1.5, 0.4, half * 1.5), STONE.mid, { p: [-0.3, base - 0.25, 0] }),
    repaint(shell, PAINT.sky),
    // Its keel along the top, and a white stripe round what was its rim.
    part(box(long * 1.55, 0.16, 0.12), PAINT.white, { p: [-0.5, height + 0.04, 0] }),
    part(box(long * 1.45, 0.12, 0.1), PAINT.white, { p: [-0.55, base + 0.06, half - 0.05] }),
    part(box(long * 1.45, 0.12, 0.1), PAINT.white, { p: [-0.55, base + 0.06, -half + 0.05] }),
    // The way in: a little porch with a gable, big enough for ears.
    part(box(1.3, 1.75, 0.9), PAINT.sky, { p: [0, 0.87, front - 0.3] }),
    ...put(gable(0.68, 0.5, 1.72, 0.5, ROOFS.tile, PAINT.white, 0.16), 0, 0, front - 0.28),
    ...put(door(0.85, 1.5, PAINT.coral), 0, 0.02, front + 0.17),
    part(box(1.3, 0.12, 0.6), PLANKS.light, { p: [0, 0.04, front + 0.4] }),
    ...[-1.55, 1.25].flatMap((x) => put(porthole(0.28), x, 1.25, half * 0.86, 0).map((g) => at(g, {}))),
    paint(rod([-1.7, height - 0.5, -0.3], [-1.7, height + 0.55, -0.3], 0.13, 8), METAL.iron),
    part(cone(0.24, 0.2, 8), METAL.iron, { p: [-1.7, height + 0.68, -0.3] }),
    ...put(lifeRing(0.28), -0.95, 1.05, half * 0.9 + 0.06),
  ]);
}

/** The red and white beacon on Puffin Rock. */
export function buildBeacon(): Geo {
  const { radius, height } = SIZES.beacon;
  const top = height - 1.1;
  return merge([
    part(cylinder(radius + 0.12, radius + 0.25, 0.55, 12), STONE.mid, { p: [0, 0.05, 0] }),
    ...[0, 1, 2, 3].map((i) => {
      const [low, high] = [0.3 + (i * (top - 0.3)) / 4, 0.3 + ((i + 1) * (top - 0.3)) / 4];
      const wide = (y: number) => radius - (y / top) * 0.25;
      return part(cylinder(wide(high), wide(low), high - low, 14, true), i % 2 ? PAINT.white : PAINT.red, { p: [0, (low + high) / 2, 0] });
    }),
    part(cylinder(0.74, 0.62, 0.16, 14), PAINT.navy, { p: [0, top + 0.05, 0] }),
    part(cylinder(0.38, 0.38, 0.6, 10), WINDOW.lit, { p: [0, top + 0.42, 0] }),
    part(cone(0.58, 0.45, 12), PAINT.red, { p: [0, top + 0.93, 0] }),
    part(ball(0.09, 1), METAL.brass, { p: [0, top + 1.18, 0] }),
  ]);
}

/** Where the beacon stands on the Rock: clear of the footbridge, the jetty and everything hidden there. */
const BEACON_AT = { x: ROCK.x + 3.4, z: ROCK.z - 3.6 };
export const BEACON = { ...BEACON_AT, y: terrainHeight(BEACON_AT.x, BEACON_AT.z), yaw: 0, radius: SIZES.beacon.radius + 0.25 };

// ---------------------------------------------------------------------------
// The harbour mouth and beyond
// ---------------------------------------------------------------------------

/** The line of cork floats that closes the harbour to the boat: where it runs, and how many floats are on it. */
export const FLOAT_LINE = { z: -55, half: 8.2, count: 17 } as const;

/** Orange and white floats on a rope across the harbour mouth. */
export function buildFloatLine(): Geo {
  const { half, count } = FLOAT_LINE;
  return merge([
    paint(rod([-half, 0.06, 0], [half, 0.06, 0], 0.035, 5), ROPE.dark),
    ...Array.from({ length: count }, (_, i) => part(capsule(0.17, 0.3, 8, 3), i % 2 ? CORK.white : CORK.orange, { p: [-half + 0.3 + (i * (half * 2 - 0.6)) / (count - 1), 0.08, 0], r: [0, 0, Math.PI / 2] })),
  ]);
}

/** The red lightship outside the mouth, with a tall lamp amidships and big white portholes. */
export function buildLightship(): Geo {
  const [half, long, deep] = [2, 11, 2.6];
  // Her deck goes from rim to rim and right into the bow, a hand's breadth down: nobody looks into the empty hull.
  const deck = Array.from({ length: 11 }, (_, i): Vec3[] => [-1, 1].map((side) => [side * rib(i / 10, half, deep)[3][0] * 0.99, deep - 0.98, (i / 10 - 0.5) * long]));
  return merge([
    repaint(at(hull(half, long, deep), { p: [0, -0.9, 0] }), PAINT.red),
    paint(skin(deck), PLANKS.light),
    part(softBox(2.3, 1.4, 3.4, 0.15, 1), PAINT.white, { p: [0, 2.3, -2] }),
    part(box(2.6, 0.14, 3.7), PAINT.red, { p: [0, 3.05, -2] }),
    ...[-1, 1].flatMap((x) => [-3, -2, -1].map((z) => part(cylinder(0.24, 0.24, 0.06, 10), WINDOW.glass, { p: [x * 1.17, 2.4, z], r: [0, 0, Math.PI / 2] }))),
    part(cylinder(0.2, 0.32, 5, 8), PAINT.white, { p: [0, 4, 0.6] }),
    part(cylinder(0.75, 0.55, 0.2, 10), PAINT.red, { p: [0, 6.5, 0.6] }),
    part(cylinder(0.48, 0.48, 0.9, 10), WINDOW.lit, { p: [0, 7, 0.6] }),
    part(cone(0.75, 0.6, 10), PAINT.red, { p: [0, 7.75, 0.6] }),
    ...[-4.6, 4.6].map((z) => paint(rod([0, 6.4, 0.6], [0, 1.9, z], 0.035, 4), METAL.iron)),
  ]);
}

/** A sailing boat far out to sea, where nobody can go. */
function buildFarSail(colour: string): Geo {
  return merge([
    repaint(at(hull(1, 5, 1.2), { p: [0, -0.35, 0] }), PAINT.white),
    paint(rod([0, 0.4, 0.3], [0, 6, 0.3], 0.07, 5), PLANKS.dark),
    paint(sheet([[[0, 5.8, 0.2], [0, 5.8, 0.2]], [[0.35, 3.2, 0.15], [0.5, 3.2, -1.2]], [[0, 1, 0.1], [0.15, 1, -2.2]]], "each"), colour),
    paint(sheet([[[0, 5.4, 0.4], [0, 5.4, 0.4]], [[0.1, 1, 0.5], [0.25, 1, 2.3]]], "each"), PAINT.white),
  ]);
}

/** Where the lightship and the far sails lie, all beyond the shore. */
export const AT_SEA = {
  lightship: { x: 7, z: -112, yaw: 1.2 },
  sails: [
    { x: 70, z: -118, yaw: 0.7, colour: PAINT.coral },
    { x: -92, z: -96, yaw: 2.2, colour: PAINT.mustard },
    { x: 126, z: 28, yaw: 1.9, colour: PAINT.sky },
    { x: -128, z: 22, yaw: -0.8, colour: PAINT.plum },
    { x: 42, z: 124, yaw: 2.9, colour: PAINT.mint },
  ],
} as const;

/** A crate pile to hop onto: wide planked crates, one for every 0.6 of its height. */
export function buildCrateStep(step: StepSpec): Geo {
  const layers = Math.round(step.height / 0.6);
  // Square crates whose corners reach the round that holds Milo up.
  const side = step.radius * 2 * 0.86;
  return merge(
    Array.from({ length: layers }, (_, i) => {
      const low = i * 0.6;
      const yaw = i % 2 ? 0.09 : -0.05;
      const parts = [part(box(side - 0.08, 0.58, side - 0.08), CARGO.crateDark, { p: [0, low + 0.29 - (i ? 0 : 0.05), 0], r: [0, yaw, 0] })];
      for (const level of [0.1, 0.3, 0.5]) parts.push(part(box(side, 0.15, side), CARGO.crate, { p: [0, low + level, 0], r: [0, yaw, 0] }));
      parts.push(part(box(side, 0.05, side), PLANKS.new, { p: [0, low + 0.575, 0], r: [0, yaw, 0] }));
      return parts;
    }).flat(),
  );
}

/** The big blown-up life-ring to bounce on: fat, red and white, with a rope round it and a taut middle. */
export function buildBounceRing(spec: BouncerSpec): Geo {
  const tubeWide = spec.capHeight / 2;
  const middle = spec.capRadius - tubeWide;
  return merge([
    part(torus(middle, tubeWide, 28, 9), RING.body, { p: [0, tubeWide, 0], r: [Math.PI / 2, 0, 0] }),
    ...[0, 1, 2, 3].map((i) => part(torus(middle, tubeWide * 1.03, 5, 9, Math.PI / 5), RING.band, { p: [0, tubeWide, 0], r: [Math.PI / 2, 0, (i * Math.PI) / 2 + 0.3] })),
    part(torus(middle + tubeWide, 0.035, 28, 4), RING.rope, { p: [0, tubeWide, 0], r: [Math.PI / 2, 0, 0] }),
    part(disc(middle, 20), PAINT.sky, { p: [0, spec.capHeight * 0.78, 0] }),
  ]);
}

// ---------------------------------------------------------------------------
// All of it, in its place
// ---------------------------------------------------------------------------

type Stand = { x: number; y: number; z: number; yaw: number };
const standing = (geometry: Geo, place: Stand): Geo => at(geometry, { p: [place.x, place.y, place.z], r: [0, place.yaw, 0] });

/** Everything that stands still in the harbour, in one piece. */
export function buildLandmarks(): Geo {
  return merge([
    standing(buildClockTower(), CLOCK_TOWER),
    standing(buildShop(), SHOP),
    standing(buildMarket(), MARKET),
    standing(buildOffice(OFFICE.yaw), OFFICE),
    standing(buildBoatyard(), BOATYARD),
    standing(buildChartRoom(), CHART_ROOM),
    standing(buildBurrow(), BURROW),
    standing(buildNest(), { ...PUFFLING_NEST, y: terrainHeight(PUFFLING_NEST.x, PUFFLING_NEST.z), yaw: 0 }),
    standing(buildCrane(), CARGO_CRANE),
    ...COTTAGES.map((cottage, i) => standing(buildCottage(i), cottage)),
    standing(buildHome(), HOME),
    standing(buildBeacon(), BEACON),
    standing(buildFloatLine(), { x: 0, y: 0, z: FLOAT_LINE.z, yaw: 0 }),
    standing(buildLightship(), { ...AT_SEA.lightship, y: 0 }),
    ...AT_SEA.sails.map((sail) => standing(buildFarSail(sail.colour), { ...sail, y: 0 })),
  ]);
}
