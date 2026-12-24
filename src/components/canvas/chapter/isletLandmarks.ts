/**
 * What sticks out of the cloud on each of the little islands of the sea: a
 * rainbow, a snowman, a lighthouse. A child knows an island by it from far
 * off, so each has an outline and colours of its own. Most are the islands'
 * own models made bigger; the others are built here, in the islands' own
 * colours.
 *
 * Each stands with its foot on the origin and looks out along +z. No React in
 * here.
 */
import * as THREE from "three";
import type { GuestWorld } from "@/game/chapter/cast";
import { LANDMARKS, isletHeight, isletOf } from "@/game/chapter/sea";
import { TAU } from "@/game/core/math";
import { KAPOK } from "@/game/world/jungle/layout";
import { at, ball, box, capsule, cone, cylinder, extrude, heartShape, merge, paint, paintFaces, paintGradient, part, rod, sheet, starShape, torus, tube, turned, type Vec3 } from "../lib/geometry";
import { RAINBOW } from "../lib/palette";
import { buildLighthouse } from "../worlds/beach/models";
import { buildRockArch } from "../worlds/canyon/landmarks";
import { buildTower } from "../worlds/castle/castleModels";
import { buildCog, cogReach } from "../worlds/city/cogs";
import { BRASS, COPPER, ENAMEL, PANE, WALL } from "../worlds/city/palette";
import { CREAM, GOLD, LAMP, PAINT as FAIR } from "../worlds/funfair/palette";
import { buildFlowerHead } from "../worlds/garden/models";
import { FLOWER } from "../worlds/garden/palette";
import { PAINT as HARBOUR } from "../worlds/harbour/palette";
import { buildKapok } from "../worlds/jungle/models";
import { buildWindmill, buildWindmillSails, windmillHub } from "../worlds/meadow/models";
import { buildRocketHome } from "../worlds/moon/models";
import { buildSummitBell } from "../worlds/peaks/models";
import { SUMMIT } from "../worlds/peaks/palette";
import { buildClockTower } from "../worlds/railway/landmarks";
import { WRECK } from "../worlds/reef/palette";
import { buildBaobab } from "../worlds/savanna/models";
import { TREES as SAVANNA_TREES } from "../worlds/savanna/palette";
import { SNOWMAN } from "../worlds/snow/palette";
import { buildCraneCab, buildCraneMast, CRANE_CAB } from "../worlds/town/works";
import { BLOCKS, MACHINE } from "../worlds/town/palette";
import { GIANT_EGG, NEST } from "../worlds/valley/palette";

type Geo = THREE.BufferGeometry;

/** How high a shape reaches. */
function topOf(geometry: Geo): number {
  geometry.computeBoundingBox();
  return geometry.boundingBox!.max.y;
}

/** A model with its own colour baked in, that is otherwise given to each of its copies: it falls on what is painted to take it, and nothing of it takes another. */
export function tinted(geometry: Geo, color: string): Geo {
  const { color: colors, traits } = geometry.attributes as Record<string, THREE.BufferAttribute>;
  const [mine, tint, white] = [new THREE.Color(), new THREE.Color(), new THREE.Color("#ffffff")];
  for (let i = 0; i < colors.count; i++) {
    tint.copy(white).lerp(mine.set(color), traits.getX(i));
    mine.fromBufferAttribute(colors, i).multiply(tint).toArray(colors.array, i * 3);
    traits.setX(i, 0);
  }
  return geometry;
}

/** A model as high as it is asked to be, and so many times as wide as it was. */
const grown = (geometry: Geo, high: number, wide: number): Geo => at(geometry, { s: [wide, high / topOf(geometry), wide] });

// ---------------------------------------------------------------------------
// Built here
// ---------------------------------------------------------------------------

/** A rainbow, thick enough to be seen from the side, with either foot in a little cloud. */
function buildRainbow(high: number, radius: number): Geo {
  const wide = 0.46;
  const bands = RAINBOW.map((color, i) => paint(torus(radius - 0.3 - i * wide, wide * 0.56, 26, 5, Math.PI), color));
  const arch = at(merge(bands), { s: [1, (high - 0.1) / (radius + 0.02), 2.6] });
  const foot = (side: number): Geo[] =>
    [
      [0, 0.7, 1.9],
      [-1.5, 0.4, 1.2],
      [1.5, 0.45, 1.25],
      [0.3, 0.5, 1.4],
    ].map(([x, y, r], i) => paint(at(ball(r, 1), { p: [side * (radius - 1.8) + x, y, i === 3 ? 1.2 : 0], s: [1, 0.8, 1] }), "#ffffff"));
  return merge([arch, ...foot(-1), ...foot(1)]);
}

/** A snowman who looks out of the cloud up to his middle, with a hat and a scarf. */
function buildSnowman(high: number): Geo {
  const snow = (r: number, y: number) => paintGradient(at(ball(r, 3), { p: [0, y, 0], s: [1, 0.94, 1] }), SNOWMAN.snowShade, SNOWMAN.snow);
  const [head, face] = [2.3, 11.35];
  const onFace = (x: number, y: number, r: number): Geo => {
    const z = Math.sqrt(Math.max(0, head * head - x * x - (y / 0.94) ** 2));
    return part(ball(r, 1), SNOWMAN.coal, { p: [x, face + y, z] });
  };
  const button = (y: number) => part(ball(0.34, 1), SNOWMAN.coal, { p: [0, 7.2 + y, Math.sqrt(3.2 ** 2 - (y / 0.94) ** 2) + 0.02] });
  const hat = "#4a5fc4";
  const scarf = "#ef4f6a";
  const model = merge([
    snow(4.5, 3.4),
    snow(3.2, 7.2),
    snow(head, face),
    ...[-0.8, 0.8].map((x) => onFace(x, 0.55, 0.3)),
    ...[-1.05, -0.55, 0, 0.55, 1.05].map((x) => onFace(x, -0.95 + 0.36 * (x / 1.05) ** 2, 0.19)),
    part(cone(0.42, 2.1, 9), SNOWMAN.carrot, { p: [0, face - 0.1, head + 0.85], r: [Math.PI / 2, 0, 0] }),
    ...[1.5, 0.3, -0.9].map(button),
    ...[-1, 1].flatMap((side) => [
      paint(rod([side * 2.6, 8.2, 0], [side * 4.45, 10.9, 0.4], 0.2, 6), SNOWMAN.twig),
      paint(rod([side * 3.9, 10.1, 0.3], [side * 3.6, 11.5, 0.3], 0.13, 5), SNOWMAN.twig),
    ]),
    part(torus(2.05, 0.5, 20, 7), scarf, { p: [0, 9.5, 0], r: [Math.PI / 2, 0, 0], s: [1, 1, 0.9] }),
    paint(at(box(0.95, 2.6, 0.36), { p: [1.15, 8.2, 2.55], r: [-0.12, 0.3, -0.14] }), scarf),
    part(cylinder(2.4, 2.4, 0.3, 18), hat, { p: [0, 13.05, 0], r: [0.02, 0, -0.08] }),
    part(cylinder(1.5, 1.65, 2.3, 16), hat, { p: [0.1, 14.2, 0], r: [0.02, 0, -0.08] }),
    part(cylinder(1.7, 1.72, 0.6, 16), "#ffd24a", { p: [0.02, 13.45, 0], r: [0.02, 0, -0.08] }),
  ]);
  return grown(model, high, 1);
}

/** The biggest egg in the valley, with spots, in its nest. */
function buildEgg(high: number, radius: number): Geo {
  const foot = 0.8;
  // Broader below than above.
  const outline: [number, number][] = Array.from({ length: 15 }, (_, i) => {
    const t = (i / 14) * Math.PI;
    const up = (1 - Math.cos(t)) / 2;
    return [Math.sin(t) * radius * (1 - 0.18 * up), foot + up * (high - foot)];
  });
  const spots: readonly [turn: number, up: number, size: number][] = [
    [0.1, 0.72, 0.17],
    [0.95, 0.6, 0.13],
    [1.75, 0.76, 0.15],
    [2.6, 0.62, 0.17],
    [3.5, 0.74, 0.14],
    [4.35, 0.6, 0.16],
    [5.35, 0.7, 0.15],
    [0.5, 0.9, 0.11],
    [2.4, 0.9, 0.12],
    [4.4, 0.91, 0.11],
    [0.4, 0.42, 0.18],
    [1.6, 0.4, 0.15],
    [2.9, 0.44, 0.17],
    [4.1, 0.4, 0.15],
    [5.5, 0.44, 0.18],
  ];
  const place = (turn: number, up: number): Vec3 => {
    const r = Math.sqrt(Math.max(0, up * (1 - up))) * 2 * radius * (1 - 0.18 * up);
    return [Math.sin(turn) * r, foot + up * (high - foot), Math.cos(turn) * r];
  };
  const middle = new THREE.Vector3(0, foot + 0.45 * (high - foot), 0);
  return merge([
    paintGradient(turned(outline, 22), GIANT_EGG.shellShade, GIANT_EGG.shell),
    ...spots.map(([turn, up, size], i) => {
      const [x, y, z] = place(turn, up);
      const spot = at(ball(size * radius, 1), { s: [1, 1.15, 0.24] });
      const out = new THREE.Matrix4().lookAt(new THREE.Vector3(x, y, z), middle, new THREE.Vector3(0, 1, 0)).setPosition(x * 0.985, y, z * 0.985);
      return paint(spot.applyMatrix4(out), GIANT_EGG.spots[i % GIANT_EGG.spots.length]);
    }),
    ...Array.from({ length: 14 }, (_, i) => {
      const [a, b] = [(i / 14) * TAU, ((i + 2.6) / 14) * TAU];
      const r = radius * 0.98;
      const y = 0.32 + (i % 3) * 0.45;
      return paint(rod([Math.cos(a) * r, y, Math.sin(a) * r], [Math.cos(b) * r, y + 0.35, Math.sin(b) * r], 0.36, 5), i % 2 === 0 ? NEST.twig : NEST.twigDark);
    }),
  ]);
}

/** A cloth with a belly, between a mast and a yard: points along its edge, and how far it is blown out. */
function buildSail(luff: Vec3, head: Vec3, clew: Vec3, belly: number, color: string, stripe: string): Geo {
  const steps = 7;
  const rows = Array.from({ length: steps + 1 }, (_, i) => {
    const up = i / steps;
    return Array.from({ length: 5 }, (_, k) => {
      const across = k / 4;
      const on = (axis: 0 | 1 | 2) => (luff[axis] + (clew[axis] - luff[axis]) * across) * (1 - up) + head[axis] * up;
      const out = belly * Math.sin(Math.PI * across) * (1 - up) * Math.sin(Math.PI * Math.min(1, up + 0.35));
      return [on(0) + out, on(1), on(2)] as Vec3;
    });
  });
  const low = Math.min(luff[1], clew[1]);
  return paintFaces(sheet(rows, "each"), (middle) => {
    const up = (middle.y - low) / (head[1] - low);
    return up > 0.3 && up < 0.44 ? stripe : color;
  });
}

/** The hull of a wooden ship, its bow towards +z: `half` as wide as it is from its middle line, `long` from stem to stern. */
function buildHull(half: number, long: number, high: number, side: string, dark: string, deck: string, trim: string): Geo[] {
  const ribs = 9;
  const wide = (t: number) => half * Math.sin(Math.PI * Math.min(1, 0.32 + 0.78 * t)) ** 0.75;
  const rim = (t: number) => high * (1 + 0.34 * (2 * t - 1) ** 2);
  const at3 = (t: number, side: number, up: number): Vec3 => [side * wide(1 - t) * (0.55 + 0.45 * up), up * rim(t), (t - 0.5) * long];
  const wall = (side: number) =>
    sheet(
      [0, 0.5, 1].map((up) => Array.from({ length: ribs }, (_, i) => at3(i / (ribs - 1), side, up))),
      "each",
    );
  const boards = sheet(
    [-1, 1].map((side) => Array.from({ length: ribs }, (_, i) => at3(i / (ribs - 1), side, 0.8))),
  );
  const rail = (side: number) => tube(Array.from({ length: ribs }, (_, i) => ({ p: at3(i / (ribs - 1), side, 1.02), r: 0.2 })), 5, 1);
  return [
    ...[-1, 1].map((s) => paintFaces(wall(s), (middle) => (middle.y < high * 0.45 ? dark : side))),
    paint(boards, deck),
    ...[-1, 1].map((s) => paint(rail(s), trim)),
    // The board across the stern.
    paint(sheet([0, 1].map((up) => [-1, 0, 1].map((s) => at3(0, s, up))), "each"), dark),
  ];
}

const flag = (from: Vec3, long: number, high: number, color: string): Geo =>
  paint(
    sheet(
      [0, 1].map((up) => Array.from({ length: 5 }, (_, k): Vec3 => [from[0] + 0.28 * Math.sin((k / 4) * TAU), from[1] - high + up * high, from[2] - (k / 4) * long])),
      "each",
    ),
    color,
  );

/** An old wooden ship that lies where it came to rest long ago, with its look-out basket high on the mast. */
function buildOldShip(high: number, radius: number): Geo {
  const long = radius * 2 - 1.7;
  const basket = high - 3.6;
  const yard = high - 6;
  const model = merge([
    ...buildHull(2.7, long, 2.9, WRECK.hull, WRECK.hullDark, WRECK.deck, WRECK.trim),
    paint(rod([0, 1, 0], [0, high - 0.3, 0], 0.34, 8), WRECK.mast),
    // The basket: a floor, a wall with a gap, and a rim.
    part(cylinder(1.35, 1.0, 0.3, 12), WRECK.hullDark, { p: [0, basket, 0] }),
    part(cylinder(1.5, 1.3, 1.1, 12, true), WRECK.hull, { p: [0, basket + 0.6, 0] }),
    part(torus(1.5, 0.14, 14, 5), WRECK.trim, { p: [0, basket + 1.15, 0], r: [Math.PI / 2, 0, 0] }),
    paint(rod([-3.6, yard, 0.1], [3.6, yard, 0.1], 0.2, 6), WRECK.mast),
    // Its sail is rolled up under the yard, and tied.
    paint(at(capsule(0.55, 5.4, 10, 3), { p: [0, yard - 0.55, 0.12], r: [0, 0, Math.PI / 2] }), WRECK.sail),
    ...[-2.1, -0.7, 0.7, 2.1].map((x) => part(torus(0.58, 0.1, 10, 4), WRECK.hullDark, { p: [x, yard - 0.55, 0.12], r: [0, Math.PI / 2, 0] })),
    ...[-1, 1].flatMap((side) => [paint(rod([side * 2.3, 2.9, -1.2], [side * 0.2, basket - 0.2, 0], 0.09, 4), WRECK.sailShade), paint(rod([side * 2.3, 2.9, 1.2], [side * 0.2, basket - 0.2, 0], 0.09, 4), WRECK.sailShade)]),
    flag([0, high - 0.1, 0], 2.7, 1.5, "#ff5fa8"),
    paint(rod([0, 3.2, long / 2 - 0.6], [0, 4.9, long / 2 + 0.7], 0.2, 6), WRECK.mast),
  ]);
  return grown(model, high, 1);
}

/** A trim little sailing ship with two bright sails and a pennant. */
function buildSailingShip(high: number, radius: number): Geo {
  const long = radius * 2 - 1.2;
  const [mast, foot, head] = [0.7, 4.1, high - 1.1];
  const model = merge([
    ...buildHull(2.5, long, 2.7, HARBOUR.red, HARBOUR.navy, "#e6c08c", HARBOUR.white),
    paint(rod([0, 1, mast], [0, high - 0.2, mast], 0.26, 8), "#b98350"),
    paint(rod([0, foot - 0.2, mast], [0, foot, mast - 5.6], 0.18, 6), "#b98350"),
    // The big sail behind the mast, the small one before it.
    buildSail([0, foot, mast - 0.35], [0, head, mast - 0.35], [0, foot + 0.15, mast - 5.5], 1.1, HARBOUR.white, HARBOUR.red),
    buildSail([0, foot - 0.2, mast + 0.5], [0, head - 2.2, mast + 0.35], [0, 3.6, long / 2 - 0.3], 0.9, HARBOUR.white, HARBOUR.mustard),
    flag([0, high, mast], 2.6, 1.1, HARBOUR.red),
    paint(at(box(1.9, 1.3, 2.3), { p: [0, 3.0, -3.1] }), HARBOUR.white),
    paint(at(box(2.2, 0.25, 2.6), { p: [0, 3.75, -3.1] }), HARBOUR.red),
  ]);
  return grown(model, high, 1);
}

/** The little bell on top of the snowy mountain, under its arch, with a pennant. */
function buildSummit(high: number): Geo {
  const post = high - 0.5;
  return merge([
    ...[-1, 1].map((side) => paint(rod([side * 1.25, 0, 0], [side * 1.05, post - 0.7, 0], 0.17, 6), SUMMIT.pole)),
    part(torus(1.05, 0.17, 12, 6, Math.PI), SUMMIT.pole, { p: [0, post - 0.7, 0] }),
    at(buildSummitBell(), { p: [0, post - 0.02, 0], s: 1.5 }),
    flag([0, high, 0], 1.9, 0.8, SUMMIT.pennant),
    paint(rod([0, post + 0.2, 0], [0, high, 0], 0.09, 5), SUMMIT.pole),
  ]);
}

/** The big crane: its yellow mast, its cab, and its arm with a red block hanging from it. */
function buildCrane(high: number, radius: number): Geo {
  const wide = 1.55;
  const cab = 1.5;
  const mast = high - CRANE_CAB.apex * cab;
  const arm = mast + 1.15;
  const [front, back] = [radius - 0.2, -radius * 0.55];
  const apex: Vec3 = [0, high - 0.1, 0];
  const lattice: Geo[] = [];
  const bays = 8;
  const z = (i: number) => back + ((front - back) * i) / bays;
  for (let i = 0; i < bays; i++) {
    const up = i % 2 === 0;
    for (const side of [-1, 1]) lattice.push(paint(rod([side * 0.45, arm, z(i)], [side * 0.45 * (up ? 0 : 1), up ? arm + 0.8 : arm, z(i + 1)], 0.09, 4), MACHINE.shade));
  }
  const hook = front - 1.7;
  const { main, shade } = BLOCKS.red;
  return merge([
    at(buildCraneMast(), { s: [wide, mast / topOf(buildCraneMast()), wide] }),
    at(buildCraneCab(), { p: [0, mast, 0], s: cab }),
    ...[-1, 1].map((side) => paint(rod([side * 0.45, arm, back], [side * 0.45, arm, front], 0.13, 5), MACHINE.steel)),
    paint(rod([0, arm + 0.8, z(1)], [0, arm + 0.8, z(bays - 1)], 0.13, 5), MACHINE.steel),
    ...lattice,
    ...[z(1) + 0.4, z(bays - 2)].map((to) => paint(rod(apex, [0, arm + 0.8, to], 0.07, 4), MACHINE.weight)),
    paint(at(box(1.7, 1.5, 1.4), { p: [0, arm - 0.3, back + 0.7] }), MACHINE.weight),
    paint(rod([0, arm, hook], [0, arm - 3.4, hook], 0.07, 4), MACHINE.weight),
    paint(at(box(2, 1.7, 2), { p: [0, arm - 4.3, hook] }), main),
    ...[-0.5, 0.5].map((x) => part(cylinder(0.32, 0.32, 0.3, 10), shade, { p: [x, arm - 3.35, hook] })),
  ]);
}

/** A flower as high as a house, that has turned its face to whoever comes. */
function buildGiantFlower(high: number, radius: number): Geo {
  const size = radius / 2.45;
  const lean = 0.85;
  const [y, z] = [high - radius * Math.sin(lean) * 0.9 - 0.4, 1.1];
  const petals = tinted(buildFlowerHead("daisy"), "#ff7fb4");
  const leaf = (up: number, turn: number, long: number): Geo => {
    const rows = [0, 0.25, 0.5, 0.75, 1].map((t): Vec3[] => {
      const half = Math.sin(Math.PI * (0.08 + 0.9 * t)) * long * 0.24;
      const rise = Math.sin(t * Math.PI * 0.8) * long * 0.3;
      return [-1, 0, 1].map((side): Vec3 => [side * half, up + rise - (side === 0 ? long * 0.05 : 0), 0.3 + t * long]);
    });
    return at(paintGradient(sheet(rows), FLOWER.leafShade, FLOWER.leaf), { r: [0, turn, 0] });
  };
  return merge([
    paintGradient(tube([{ p: [0, -0.3, 0], r: 0.75 }, { p: [0.35, y * 0.4, -0.5], r: 0.6 }, { p: [0.1, y * 0.8, -0.4], r: 0.52 }, { p: [0, y, z - 0.3], r: 0.5 }], 9, 3), FLOWER.stemFoot, FLOWER.stem),
    leaf(y * 0.3, 2.2, radius * 0.95),
    leaf(y * 0.42, -1.9, radius * 0.9),
    leaf(y * 0.62, 1.2, radius * 0.75),
    leaf(y * 0.7, -1.1, radius * 0.7),
    at(petals, { p: [0, y, z], r: [lean, 0, 0], s: size }),
  ]);
}

/** A tower with a glass dome, and the gears of the city round it, great and small. */
function buildGearTower(high: number, radius: number): Geo {
  const looks = [
    { face: BRASS.mid, side: BRASS.dark, hub: COPPER.mid, spokes: 5 },
    { face: COPPER.mid, side: COPPER.dark, hub: BRASS.light, spokes: 4 },
    { face: ENAMEL.teal, side: "#1f7a77", hub: BRASS.light, spokes: 5 },
    { face: ENAMEL.red, side: "#a93a2b", hub: BRASS.light, spokes: 4 },
  ] as const;
  const standing = (look: number, teeth: number, size: number, y: number, turn: number, out: number): Geo => {
    const tooth = size / cogReach(teeth, 1).tip;
    return at(at(buildCog(teeth, tooth, { ...looks[look], thick: 0.7 }), { p: [0, y, out] }), { r: [0, turn, 0] });
  };
  const wall = 1.75;
  const eaves = high - 4.2;
  const dome = eaves + 0.3;
  const model = merge([
    paintGradient(cylinder(wall, wall + 0.45, eaves, 14).translate(0, eaves / 2, 0), WALL.shade, WALL.cream),
    ...[0.2, 0.52, 0.86].map((up) => part(torus(wall + 0.45 * (1 - up) + 0.04, 0.2, 18, 5), BRASS.mid, { p: [0, eaves * up, 0], r: [Math.PI / 2, 0, 0] })),
    part(cylinder(wall + 0.5, wall + 0.25, 0.5, 14), COPPER.mid, { p: [0, eaves, 0] }),
    at(paintGradient(ball(wall + 0.12, 2), PANE.deep, PANE.glass), { p: [0, dome, 0], s: [1, 1.05, 1] }),
    part(torus(wall + 0.14, 0.16, 18, 5), BRASS.mid, { p: [0, dome + 0.25, 0], r: [Math.PI / 2, 0, 0] }),
    paint(rod([0, dome + wall, 0], [0, high - 1.1, 0], 0.18, 6), BRASS.dark),
    // A small cog on the very top, that looks both ways.
    standing(0, 10, 1.15, high - 1.15, 0, 0),
    standing(0, 14, 2.9, eaves - 1.7, 0, wall + 0.6),
    standing(2, 12, 2.2, eaves - 2.6, 2.1, wall + 0.6),
    standing(3, 12, 2.3, eaves - 1.9, -2.1, wall + 0.6),
    standing(1, 10, 1.8, eaves - 6, 0.55, wall + 0.85),
    standing(2, 10, 1.7, eaves - 6.6, -0.75, wall + 0.85),
  ]);
  const wide = Math.min(1, radius / 4.4);
  return grown(model, high, wide);
}

/** The big wheel with its lamps and a cabin of another colour on every spoke. */
function buildBigWheel(high: number, radius: number): Geo {
  const rim = radius - 1;
  const hub = high - rim - 0.35;
  const spokes = 8;
  const cabins = [FAIR.rose, FAIR.sun, FAIR.teal, FAIR.violet, FAIR.orange, FAIR.blue, FAIR.leaf, "#ff86ac"];
  const on = (k: number, r: number, z: number): Vec3 => [Math.sin((k / spokes) * TAU) * r, hub + Math.cos((k / spokes) * TAU) * r, z];
  const parts: Geo[] = [];
  for (const side of [-1, 1]) {
    const z = side * 0.75;
    parts.push(part(torus(rim, 0.24, 36, 6), CREAM, { p: [0, hub, z] }), part(torus(rim * 0.5, 0.14, 24, 5), GOLD, { p: [0, hub, z * 0.9] }));
    for (let k = 0; k < spokes; k++) parts.push(paint(rod(on(k, 0.4, side * 0.6), on(k, rim, z), 0.17, 5), k % 2 === 0 ? FAIR.rose : CREAM));
    // Its legs.
    for (const lean of [-1, 1]) parts.push(paint(rod([lean * 4.2, 0, side * 2.1], [0, hub + 0.2, side * 1.2], 0.34, 6), FAIR.violet));
    parts.push(paint(rod([-2.6, hub * 0.4, side * 1.75], [2.6, hub * 0.4, side * 1.75], 0.22, 5), FAIR.violet));
  }
  parts.push(part(cylinder(0.75, 0.75, 3, 12), GOLD, { p: [0, hub, 0], r: [Math.PI / 2, 0, 0] }));
  for (let k = 0; k < spokes; k++) {
    // The lamps between the cabins.
    const lamp = LAMP[(["gold", "aqua", "rose", "lilac"] as const)[k % 4]];
    parts.push(paintFaces(at(ball(0.42, 1), { p: on(k + 0.5, rim, 0) }), (middle) => (Math.abs(middle.z) < 0.2 ? lamp[0] : lamp[1])));
    // A cabin hangs straight down, whichever spoke it is on.
    const [x, y] = on(k, rim, 0);
    const color = cabins[k];
    parts.push(
      part(cylinder(0.78, 0.6, 0.85, 10), color, { p: [x, y - 1.25, 0] }),
      part(cone(0.95, 0.6, 10), color, { p: [x, y - 0.1, 0] }),
      paint(rod([x, y - 1.2, 0], [x, y, 0], 0.09, 4), CREAM),
      paint(rod([x, y, -0.8], [x, y, 0.8], 0.13, 5), GOLD),
    );
  }
  // A star in the middle, on either side.
  for (const side of [-1, 1]) parts.push(paint(at(extrude(starShape(1.15, 0.55), 0.2, 0.06), { p: [0, hub, side * 1.62] }), FAIR.sun));
  return merge(parts);
}

/** The windmill with its sails. */
function buildMill(high: number, radius: number): Geo {
  const wide = 2.2;
  const hub = windmillHub(1.5);
  const sails = buildWindmillSails();
  sails.computeBoundingBox();
  const reach = sails.boundingBox!.max.y;
  // The tips of its sails, which turn a little before the mill, go round just inside the radius.
  const before = hub[2] * wide + 0.2;
  at(sails, { r: [0, 0, Math.PI / 5], s: (Math.sqrt(radius ** 2 - before ** 2) - 0.1) / reach });
  const mill = buildWindmill(1.5);
  const tall = Math.min((high - topOf(sails)) / hub[1], high / topOf(mill));
  return merge([at(mill, { s: [wide, tall, wide] }), at(sails, { p: [0, hub[1] * tall, before] })]);
}

/** A rocket that stands ready, with a star on it for a child to know it by. */
const buildRocket = (high: number): Geo => grown(buildRocketHome(), high, 1.45);

/** A heart on a tall pole: nobody's landmark, but the flag of the party on the island in the middle. */
export const buildPartyFlag = (high: number): Geo => merge([paint(rod([0, 0, 0], [0, high - 0.6, 0], 0.18, 6), "#fff6e8"), paint(at(extrude(heartShape(1.1), 0.3, 0.08), { p: [0, high - 1, 0] }), "#ff5f8a")]);

// ---------------------------------------------------------------------------
// One for each island
// ---------------------------------------------------------------------------

const MODELS: Readonly<Record<GuestWorld, (high: number, radius: number) => Geo>> = {
  forest: buildRainbow,
  snow: buildSnowman,
  beach: (high) => grown(buildLighthouse(1.5), high, 2.1),
  meadow: buildMill,
  valley: buildEgg,
  savanna: (high, radius) => grown(buildBaobab({ trunkRadius: 2.3, reach: radius - 0.4, height: high }, SAVANNA_TREES[0]), high, 1),
  jungle: (high, radius) => grown(buildKapok(KAPOK), high, (radius - 0.2) / KAPOK.reach),
  moon: buildRocket,
  reef: buildOldShip,
  peaks: buildSummit,
  canyon: (high, radius) => at(grown(buildRockArch(), high, 1), { s: [radius / 10.4, 1, 1.25] }),
  town: buildCrane,
  railway: (high) => grown(buildClockTower(), high, 1.55),
  harbour: buildSailingShip,
  garden: buildGiantFlower,
  city: buildGearTower,
  castle: (high) => grown(buildTower(0), high, 1.2),
  funfair: buildBigWheel,
};

/** How far each is turned from the way she comes, so that more than its front is to be seen. */
const TURNED: Readonly<Partial<Record<GuestWorld, number>>> = { forest: 0.25, reef: 1.2, harbour: 1.35, canyon: 0.2, town: 1.0, funfair: 0.3, meadow: 0.35 };

/** An island's landmark where it stands, from the middle of the island, with its front to the airfield. */
export function buildLandmark(world: GuestWorld): Geo {
  const { x, z, radius, top } = LANDMARKS[world];
  const islet = isletOf(world);
  const ground = isletHeight(islet, x, z);
  const front = Math.atan2(-islet.x, -islet.z) + (TURNED[world] ?? 0);
  return at(MODELS[world](top - ground, radius), { p: [x, ground, z], r: [0, front, 0] });
}
