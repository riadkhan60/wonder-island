/**
 * What Puffin Harbour's games are played with, as painted geometries: the
 * regatta's numbered buoys, the lines and letters of Sylvie's chart on the
 * water, and the quay's play coins, things for sale, crates and boxes, tally
 * marks, and what comes ashore: biscuits shaped like fish, shells and seaweed.
 */
import * as THREE from "three";
import { COINS, type Coin, type Ware } from "@/game/logic/harbourShop";
import type { Catch } from "@/game/logic/tallyCatch";
import { CHART } from "@/game/world/harbour/sites";
import { at, ball, box, capsule, cone, cylinder, dome, extrude, merge, paint, part, rod, softBox, torus, turned, twoSided, type Triangle, type Vec3 } from "../../lib/geometry";
import { flatGlyph } from "../../minigames/glyphs";
import { CARGO, METAL, PAINT, PLANKS, ROPE } from "./palette";

type Geo = THREE.BufferGeometry;

/** Writing that stands up and faces along +z, its middle at the origin. */
export function standingText(text: string, size: number, colour: string, tint = 0): Geo {
  return paint(at(flatGlyph(text, size, size * 0.09), { r: [Math.PI / 2, 0, 0] }), colour, tint);
}

// ---------------------------------------------------------------------------
// On the water
// ---------------------------------------------------------------------------

/** How high over the water the middle of a buoy's number is. */
export const BUOY_NUMBER = 1.75;

/** A buoy without its number: a fat orange float with a white band and a post for the number. */
export function buildBuoy(): Geo {
  return merge([
    paint(turned([[0.02, -0.5], [0.62, -0.25], [0.72, 0.05], [0.62, 0.3], [0.3, 0.75], [0.12, 0.9], [0.02, 0.92]], 14), "#ff7a3c"),
    part(torus(0.7, 0.07, 16, 5), PAINT.white, { p: [0, 0.1, 0], r: [Math.PI / 2, 0, 0] }),
    part(cylinder(0.05, 0.05, 0.5, 6), METAL.iron, { p: [0, 1.1, 0] }),
  ]);
}

/** A buoy's number on a round white board, both sides alike in shape; it is turned to face whoever looks. */
export function buildBuoyNumber(number: number): Geo {
  return merge([
    part(cylinder(0.62, 0.62, 0.08, 20), PAINT.navy, { r: [Math.PI / 2, 0, 0] }),
    part(cylinder(0.54, 0.54, 0.1, 20), PAINT.white, { r: [Math.PI / 2, 0, 0] }),
    at(standingText(String(number), 0.76, PAINT.navy), { p: [0, 0, 0.07] }),
  ]);
}

/** A fat arrow pointing down, to hang over what comes next. */
export function buildPointer(): Geo {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.lineTo(0.42, 0.45);
  shape.lineTo(0.17, 0.45);
  shape.lineTo(0.17, 0.95);
  shape.lineTo(-0.17, 0.95);
  shape.lineTo(-0.17, 0.45);
  shape.lineTo(-0.42, 0.45);
  shape.closePath();
  return paint(extrude(shape, 0.12, 0.05), "#ffd23f");
}

/** The edges of the chart's squares, from west to east and from south to north. */
export const CHART_EDGES = {
  x: Array.from({ length: CHART.columns.length + 1 }, (_, i) => CHART.columns[0] - CHART.size / 2 + i * CHART.size),
  z: Array.from({ length: CHART.rows.length + 1 }, (_, i) => CHART.rows[0] + CHART.size / 2 - i * CHART.size),
} as const;

/** The lines of the chart lying on the water: pale strips with a cork float wherever two cross. */
export function buildChartLines(): Geo {
  const { x, z } = CHART_EDGES;
  const [west, east, south, north] = [x[0], x[x.length - 1], z[0], z[z.length - 1]];
  const strip = (x0: number, z0: number, x1: number, z1: number) => part(box(x1 - x0 || 0.22, 0.02, Math.abs(z1 - z0) || 0.22), "#f4fffb", { p: [(x0 + x1) / 2, 0.05, (z0 + z1) / 2] });
  return merge([
    ...x.map((at) => strip(at, south, at, north)),
    ...z.map((at) => strip(west, at, east, at)),
    ...x.flatMap((px, i) => z.map((pz, k) => part(ball(0.32, 1), (i + k) % 2 ? PAINT.white : "#ff7a3c", { p: [px, 0.08, pz] }))),
  ]);
}

/** Where the letters of the columns and the numbers of the rows float: just off the sides of the chart, letters at both ends and numbers at both sides. */
export function chartSigns(): { text: string; x: number; z: number }[] {
  const { x, z } = CHART_EDGES;
  const signs: { text: string; x: number; z: number }[] = [];
  CHART.columns.forEach((cx, i) => {
    for (const edge of [z[0] - 0.8, z[z.length - 1] + 0.8]) signs.push({ text: "ABCD"[i], x: cx, z: edge });
  });
  CHART.rows.forEach((cz, i) => {
    for (const edge of [x[0] + 0.8, x[x.length - 1] - 0.8]) signs.push({ text: String(i + 1), x: edge, z: cz });
  });
  return signs;
}

/** A letter or a number of the chart on a floating board. */
export function buildChartSign(text: string): Geo {
  return merge([
    part(softBox(1.7, 1.7, 0.14, 0.2, 1), PAINT.teal, {}),
    part(softBox(1.46, 1.46, 0.18, 0.16, 1), PAINT.cream, {}),
    at(standingText(text, 1.1, PAINT.navy), { p: [0, 0, 0.12] }),
  ]);
}

// ---------------------------------------------------------------------------
// On the quay
// ---------------------------------------------------------------------------

/** Each play coin: how big it is, and its two colours. They are the harbour's own, like no real money. */
export const COIN_LOOK: Readonly<Record<Coin, { radius: number; face: string; rim: string }>> = {
  1: { radius: 0.15, face: "#e39a62", rim: "#b86f3c" },
  2: { radius: 0.17, face: "#8fd0b4", rim: "#4f9c80" },
  5: { radius: 0.19, face: "#9cc6ee", rim: "#5587bd" },
  10: { radius: 0.21, face: "#ffd45c", rim: "#d79a1d" },
  20: { radius: 0.23, face: "#e6a4d2", rim: "#ae5f97" },
};

/** A play coin lying flat, its number up, the top of it pointing to -z. */
export function buildCoin(value: Coin): Geo {
  const { radius, face, rim } = COIN_LOOK[value];
  return merge([
    part(cylinder(radius, radius, 0.05, 18), rim, { p: [0, 0.025, 0] }),
    part(cylinder(radius * 0.86, radius * 0.86, 0.06, 18), face, { p: [0, 0.03, 0] }),
    paint(at(flatGlyph(String(value), radius * 1.1, radius * 0.11), { p: [0, 0.064, 0] }), PAINT.navy),
  ]);
}
export const COIN_VALUES = COINS;

/** The tray the coins lie on: how much it slopes, its middle over the counter, and half its size. It is lower along its +z side. */
export const COIN_TRAY = { slope: 0.55, middle: 0.27, half: 1.12, deep: 0.44 } as const;
export function buildCoinTray(): Geo {
  const { slope, middle, half, deep } = COIN_TRAY;
  const board = merge([
    part(box(half * 2, 0.06, deep * 2), "#2f6f8f", { p: [0, -0.03, 0] }),
    part(box(half * 2 + 0.1, 0.12, 0.06), PLANKS.dark, { p: [0, -0.02, deep] }),
    part(box(half * 2 + 0.1, 0.12, 0.06), PLANKS.dark, { p: [0, -0.02, -deep] }),
    ...[-1, 1].map((x) => part(box(0.06, 0.12, deep * 2), PLANKS.dark, { p: [x * (half + 0.02), -0.02, 0] })),
  ]);
  return merge([at(board, { p: [0, middle, 0], r: [slope, 0, 0] }), part(box(half * 1.8, 0.4, 0.06), PLANKS.dark, { p: [0, 0.2, -deep * 0.62] })]);
}

/** What Lottie sells, each about half as tall as Milo and standing on the counter. */
export function buildWare(ware: Ware): Geo {
  switch (ware) {
    case "bread":
      return merge([
        part(capsule(0.17, 0.4, 10, 4), "#d9964a", { p: [0, 0.17, 0], r: [0, 0, Math.PI / 2] }),
        ...[-0.18, 0, 0.18].map((x) => part(box(0.05, 0.03, 0.24), "#f6d9a0", { p: [x, 0.33, 0], r: [0, 0.5, 0] })),
      ]);
    case "apple":
      return merge([
        part(ball(0.2, 2), "#e0473d", { p: [0, 0.19, 0], s: [1.05, 0.95, 1.05] }),
        paint(rod([0, 0.36, 0], [0.03, 0.48, 0], 0.02, 5), PLANKS.post),
        part(ball(0.08, 1), "#5fae4f", { p: [0.1, 0.44, 0], s: [1, 0.35, 0.6], r: [0, 0, 0.4] }),
      ]);
    case "hat":
      return merge([
        part(cylinder(0.36, 0.38, 0.05, 16), "#f4d35e", { p: [0, 0.03, 0] }),
        part(dome(0.22, 14, 5), "#f4d35e", { p: [0, 0.05, 0], s: [1, 1.05, 1] }),
        part(cylinder(0.225, 0.23, 0.07, 14), PAINT.navy, { p: [0, 0.09, 0] }),
      ]);
    case "bucket":
      return merge([
        paint(turned([[0.15, 0], [0.22, 0.34], [0.19, 0.34], [0.14, 0.05], [0, 0.05]], 14), PAINT.sky),
        part(cylinder(0.212, 0.2, 0.05, 14, true), PAINT.white, { p: [0, 0.25, 0] }),
        part(torus(0.2, 0.017, 12, 4, Math.PI), METAL.iron, { p: [0, 0.33, 0], r: [0.5, 0, 0] }),
      ]);
    case "lantern":
      return merge([
        part(cylinder(0.17, 0.19, 0.07, 10), PAINT.navy, { p: [0, 0.035, 0] }),
        part(cylinder(0.13, 0.13, 0.26, 10), "#ffe9a8", { p: [0, 0.2, 0] }),
        part(cone(0.18, 0.13, 10), PAINT.navy, { p: [0, 0.4, 0] }),
        part(torus(0.07, 0.016, 10, 4), METAL.brass, { p: [0, 0.51, 0] }),
      ]);
    case "rope":
      return merge([0, 1, 2].map((i) => part(torus(0.2 - i * 0.02, 0.055, 14, 6), i % 2 ? ROPE.dark : ROPE.light, { p: [0, 0.05 + i * 0.09, 0], r: [Math.PI / 2, 0, 0] })));
  }
}

/** The board the price is written on: a cream card on a stand, looking along +z. Its number goes in front of it, at `PRICE_AT`. */
export const PRICE_AT: Vec3 = [0, 0.42, 0.05];
export function buildPriceBoard(): Geo {
  return merge([
    part(softBox(0.82, 0.62, 0.06, 0.06, 1), PAINT.navy, { p: [0, 0.42, 0] }),
    part(softBox(0.72, 0.52, 0.08, 0.05, 1), PAINT.cream, { p: [0, 0.42, 0] }),
    part(box(0.5, 0.12, 0.16), PLANKS.dark, { p: [0, 0.06, -0.02] }),
  ]);
}

/** A crate one across each way (`long` along x), made with its foot on y = 0: the unit boats are measured and loaded in; and a box half as long. */
export function buildUnit(unit: "crate" | "box"): Geo {
  const long = unit === "crate" ? 1 : 0.5;
  const tall = unit === "crate" ? 0.62 : 0.42;
  const [light, dark] = unit === "crate" ? [CARGO.crate, CARGO.crateDark] : [PAINT.mint, "#4f9c86"];
  return merge([
    part(box(long - 0.09, tall - 0.04, 0.62), dark, { p: [0, tall / 2, 0] }),
    ...[0.18, 0.5, 0.82].map((level) => part(box(long - 0.03, tall * 0.23, 0.68), light, { p: [0, tall * level, 0] })),
    ...[-1, 1].map((side) => part(box(0.07, tall, 0.7), light, { p: [side * (long / 2 - 0.05), tall / 2, 0] })),
  ]);
}

/** A striped pole that shows where a boat ends. */
export function buildEndPole(): Geo {
  return merge([0, 1, 2, 3, 4].map((i) => part(cylinder(0.05, 0.05, 0.3, 7), i % 2 ? PAINT.white : PAINT.red, { p: [0, 0.15 + i * 0.3, 0] })));
}

/** A rope one long, from the origin along +z. */
export const buildLine = (): Geo => paint(rod([0, 0, 0], [0, 0, 1], 0.035, 5), ROPE.light);

/** One mark of a tally: a stroke of chalk as tall as one, standing up. */
export const buildMark = (): Geo => part(capsule(0.09, 0.82, 6, 2), "#fdf9ee");

/** What comes ashore: a biscuit shaped like a fish, a shell, or a sprig of seaweed. Each stands up facing +z, about as tall as one, its middle at the origin. */
export function buildCatch(item: Catch): Geo {
  if (item === "biscuit") {
    return merge([
      part(ball(0.36, 2), "#e2a75a", { p: [0.08, 0, 0], s: [1.15, 0.78, 0.32] }),
      paint(at(extrude(tail(), 0.12, 0.03), { p: [-0.42, 0, 0] }), "#e2a75a"),
      part(ball(0.045, 1), "#6d4426", { p: [0.3, 0.07, 0.1] }),
      part(torus(0.12, 0.018, 8, 4, 1.6), "#6d4426", { p: [0.27, -0.02, 0.105], r: [0, 0, -1.9] }),
      ...[-0.08, 0.06].flatMap((x) => [-0.09, 0.09].map((y) => part(ball(0.03, 0), "#fff1d0", { p: [x, y, 0.115] }))),
    ]);
  }
  if (item === "shell") {
    const ribs = 7;
    return merge([
      ...Array.from({ length: ribs }, (_, i) => {
        const angle = (i / (ribs - 1) - 0.5) * 2.1;
        return part(capsule(0.085, 0.48, 7, 2), i % 2 ? "#ffd9cf" : "#ff9d8a", { p: [Math.sin(angle) * 0.24, Math.cos(angle) * 0.24 - 0.2, 0.02], r: [0, 0, -angle] });
      }),
      part(ball(0.14, 1), "#ff9d8a", { p: [0, -0.32, 0], s: [1.3, 0.7, 0.8] }),
    ]);
  }
  const fronds: Triangle[] = [];
  for (const [x, lean, tall] of [[-0.12, -0.3, 0.75], [0, 0.05, 1], [0.12, 0.34, 0.8]]) {
    for (let k = 0; k < 4; k++) {
      const [y0, y1] = [-0.45 + (k / 4) * tall, -0.45 + ((k + 1) / 4) * tall];
      const sway = (y: number) => x + lean * (y + 0.45) * 0.7 + Math.sin((y + x) * 7) * 0.05;
      const wide = (y: number) => 0.105 * (1 - ((y + 0.45) / tall) ** 3 * 0.8);
      const corner = (y: number, side: number): Vec3 => [sway(y) + side * wide(y), y, 0.02 * k];
      fronds.push([corner(y0, -1), corner(y0, 1), corner(y1, 1)], [corner(y0, -1), corner(y1, 1), corner(y1, -1)]);
    }
  }
  return merge([paint(twoSided(fronds), "#3f9a5a"), ...[[-0.25, 0.1], [0.05, 0.3], [0.3, 0.05]].map(([x, y]) => part(ball(0.06, 1), "#8ccf5e", { p: [x, y, 0.06] })), part(ball(0.13, 1), "#2f7d49", { p: [0, -0.44, 0], s: [1.3, 0.5, 0.8] })]);
}

function tail(): THREE.Shape {
  const shape = new THREE.Shape();
  shape.moveTo(0.18, 0);
  shape.lineTo(-0.12, 0.24);
  shape.lineTo(-0.04, 0);
  shape.lineTo(-0.12, -0.24);
  shape.closePath();
  return shape;
}

/** Flora's tally board, looking along +z with its foot on the ground: its size, and the height of each of its three rows. */
export const TALLY_BOARD = { half: 2.7, low: 0.55, high: 3.05, rows: [2.63, 1.8, 0.97], first: -2.2, icon: 0.66 } as const;
export function buildTallyBoard(): Geo {
  const { half, low, high, rows } = TALLY_BOARD;
  const middle = (low + high) / 2;
  return merge([
    part(box(half * 2 + 0.2, high - low + 0.2, 0.12), PLANKS.dark, { p: [0, middle, 0] }),
    part(box(half * 2, high - low, 0.14), "#33545a", { p: [0, middle, 0.01] }),
    ...[(rows[0] + rows[1]) / 2, (rows[1] + rows[2]) / 2].map((y) => part(box(half * 2 - 0.1, 0.03, 0.02), "#6f9296", { p: [0, y, 0.085] })),
    part(box(0.03, high - low - 0.1, 0.02), "#6f9296", { p: [-1.72, middle, 0.085] }),
    ...[-1, 1].map((side) => part(box(0.16, high + 0.35, 0.16), PLANKS.dark, { p: [side * (half + 0.12), high / 2, -0.02] })),
  ]);
}

/** The little table what comes ashore is put on, beside the board. */
export const CATCH_TABLE = { half: 0.62, top: 0.85 } as const;
export function buildCatchTable(): Geo {
  const { half, top } = CATCH_TABLE;
  return merge([
    part(softBox(half * 2, 0.1, half * 1.7, 0.04, 1), PAINT.mint, { p: [0, top - 0.05, 0] }),
    ...[-1, 1].flatMap((x) => [-1, 1].map((z) => part(box(0.1, top - 0.05, 0.1), PAINT.white, { p: [x * (half - 0.12), (top - 0.05) / 2, z * (half - 0.22)] }))),
  ]);
}
