/**
 * The buildings of Cogwheel City: the Gear Works under a barrel roof with a
 * row of brass whistles, the Sorting House with a great funnel of toys on
 * top, Ada's workshop with its crow's nest, the Tower of Mirrors, the Letter
 * House, Jett's hangar, the wheelhouse and the little houses. Each is
 * modelled standing at nothing with its front to the south (+z), and turned
 * and put in its place by `districts.ts`. `SIZES` is how big each is; what
 * stops Milo at them goes by the same numbers (`solids.ts`).
 */
import * as THREE from "three";
import { GEAR_WORKS_WALLS, HOUSE_HALF, SORTING_WALLS, TOWER_SITE, WHEEL_SITE } from "@/game/world/city/sites";
import { BASE_HEIGHT } from "@/game/world/city/terrain";
import { TUBE } from "@/game/world/city/tube";
import { at, ball, box, cylinder, dome, extrude, merge, paint, paintFaces, paintGradient, part, rod, torus, tube, turned, type Vec3 } from "../../lib/geometry";
import { buildCog } from "./cogs";
import { arched, barrel, door, halfRound, hipped, moved, porthole, strap, tallWindow, type Geo } from "./kit";
import { BRASS, COPPER, ENAMEL, LEAF, PANE, PAVING, STEEL, WALL, WOOD } from "./palette";

const TO_SOUTH: Vec3 = [Math.PI / 2, 0, 0];

export const SIZES = {
  works: { ...GEAR_WORKS_WALLS, wall: 5.2, rise: 2.7 },
  sorting: { ...SORTING_WALLS, wall: 4.3, roof: 1.7 },
  workshop: { half: 2.6, back: -2.4, front: 2.3, rise: 3.8, nest: 5.2 },
  tower: { radius: TOWER_SITE.radius, balcony: TOWER_SITE.balcony, crown: TOWER_SITE.crown, head: TOWER_SITE.balcony + 3.6, rail: 0.95, gap: 0.27 },
  letters: { radius: 2.6, wall: 3.3, top: 4.7 },
  hangar: { half: 4.7, back: -4, front: 4, foot: 1.7, rise: 3.3, skin: 0.16, bench: 0.9 },
  wheelhouse: { half: 1.75, wall: 4.7, roof: 1.5 },
  house: { half: HOUSE_HALF, roof: 2.1 },
} as const;

/** Walls with a plinth of stone under them: a room `half` wide to either side, from `back` to `front`. */
function walls(half: number, back: number, front: number, height: number, colour: string, shade: string = WALL.shade): Geo[] {
  const [deep, middle] = [front - back, (front + back) / 2];
  return [
    part(box(half * 2 + 0.24, 0.75, deep + 0.24), WALL.plinth, { p: [0, 0.075, middle] }),
    paintGradient(at(box(half * 2, height, deep), { p: [0, height / 2, middle] }), shade, colour),
  ];
}

/** A strip of copper right round a room, like the hoop of a barrel. */
const belt = (half: number, back: number, front: number, y: number, high: number, colour: string = COPPER.mid, proud = 0.1): Geo =>
  part(box((half + proud) * 2, high, front - back + proud * 2), colour, { p: [0, y, (front + back) / 2] });

/** Copper straps up the four corners of a room. */
const corners = (half: number, back: number, front: number, height: number, wide = 0.36): Geo[] =>
  [-1, 1].flatMap((x) => [back, front].map((z) => part(box(wide, height, wide), COPPER.mid, { p: [x * (half - wide / 2 + 0.05), height / 2, z + (z > 0 ? -1 : 1) * (wide / 2 - 0.05)] })));

/** Gordon's Gear Works. */
export function buildGearWorks(): Geo {
  const { half, back, front, wall, rise } = SIZES.works;
  return merge([
    ...walls(half, back, front, wall, WALL.cream),
    ...corners(half, back, front, wall, 0.42),
    paint(barrel(half + 0.18, rise, wall + 0.12, back - 0.2, front + 0.2, 16), COPPER.light),
    ...[back - 0.05, (back + front) / 2, front + 0.02].map((z) => strap(half + 0.18, rise, wall + 0.12, z, 0.36, 0.1, COPPER.dark, 16)),
    belt(half, back, front, wall, 0.34, COPPER.dark, 0.22),
    part(halfRound(half, rise - 0.1, wall + 0.1, front - 0.15, 0.3, 16), WALL.cream),
    part(halfRound(half, rise - 0.1, wall + 0.1, back + 0.15, 0.3, 16), WALL.cream),
    // Over the board: a half-moon of teal glass, and a brass cog in front of it.
    part(halfRound(half * 0.74, rise * 0.76, wall + 0.3, front + 0.02, 0.1, 14), PANE.deep),
    ...[0.5, 1.05, 2.09, 2.64].map((a) => paint(rod([Math.cos(a) * 0.4, wall + 0.32, front + 0.09], [Math.cos(a) * half * 0.72, wall + 0.3 + Math.sin(a) * rise * 0.74, front + 0.09], 0.055, 4), COPPER.mid)),
    ...moved([buildCog(12, 0.075, { face: BRASS.mid, side: BRASS.dark, hub: BRASS.light, spokes: 0, thick: 0.2 })], 0, wall + 1.02, front + 0.22),
    // Five brass whistles in a row on the roof, the longest in the west.
    part(box(3.9, 0.3, 0.8), COPPER.dark, { p: [0, wall + rise + 0.05, back + 1.4] }),
    ...[2.7, 2.3, 1.95, 1.65, 1.4].flatMap((high, i) => {
      const x = -1.5 + i * 0.75;
      const foot = wall + rise + 0.1;
      return [
        part(cylinder(0.25, 0.25, high, 10), BRASS.mid, { p: [x, foot + high / 2, back + 1.4] }),
        part(cylinder(0.31, 0.31, 0.16, 10), BRASS.light, { p: [x, foot + high, back + 1.4] }),
        part(box(0.24, 0.2, 0.12), COPPER.deep, { p: [x, foot + 0.55, back + 1.62] }),
      ];
    }),
    ...[-1, 1].flatMap((side) => [-1.9, 0.4].flatMap((z) => moved(porthole(0.62), side * (half + 0.04), 3.1, z, (side * Math.PI) / 2))),
    ...moved(door(1.5, 2.5, ENAMEL.green), half + 0.02, 0, 2.7, Math.PI / 2),
    ...[-1.8, 1.8].flatMap((x) => moved(porthole(0.62), x, 3.1, back - 0.04, Math.PI)),
    // A fat pipe up the back wall.
    paint(tube([{ p: [3.4, -0.2, back - 0.42], r: 0.28 }, { p: [3.4, 4.1, back - 0.42], r: 0.28 }, { p: [3.4, 5.6, back - 0.05], r: 0.28 }, { p: [3.1, 6.3, back + 0.8], r: 0.28 }], 9, 3), COPPER.mid),
    ...[0.6, 2.3, 4].map((y) => part(cylinder(0.35, 0.35, 0.18, 9), COPPER.deep, { p: [3.4, y, back - 0.42] })),
  ]);
}

/** The toys heaped in the funnel on top of the Sorting House, each its own shape and colour. */
function toys(y: number): Geo[] {
  const colours = [ENAMEL.red, ENAMEL.yellow, ENAMEL.blue, ENAMEL.teal, "#f08bb0", ENAMEL.green];
  return [
    part(ball(1, 1), WALL.shade, { p: [0, y - 0.55, 0], s: [1.7, 0.7, 1.7] }),
    ...Array.from({ length: 9 }, (_, i) => {
      const angle = i * 2.4;
      const out = i === 0 ? 0 : 0.75 + (i % 3) * 0.32;
      const p: Vec3 = [Math.cos(angle) * out, y + 0.42 - out * 0.34, Math.sin(angle) * out];
      return i % 3 === 1 ? part(box(0.72, 0.72, 0.72), colours[i % 6], { p, r: [0.4 + i, i, 0.3] }) : part(ball(0.46, 1), colours[i % 6], { p });
    }),
  ];
}

/** How high the round shapes over the Sorting House's front are: over the sign of the machine, and under the eaves. */
const EMBLEMS = 3.38;

/** Pascal's Sorting House: things come in by the funnel on its roof, and go down a pipe to the belt in front of it. */
export function buildSortingHouse(): Geo {
  const { half, back, front, wall, roof } = SIZES.sorting;
  const middle = (back + front) / 2;
  const top = wall + 0.25 + roof;
  const emblem = (shape: Geo, colour: string, x: number) => [...moved(porthole(0.74, ENAMEL.cream, COPPER.dark), x, EMBLEMS, front + 0.03), part(shape, colour, { p: [x, EMBLEMS, front + 0.14] })];
  const triangle = new THREE.Shape([new THREE.Vector2(-0.46, -0.33), new THREE.Vector2(0.46, -0.33), new THREE.Vector2(0, 0.48)]);
  return merge([
    ...walls(half, back, front, wall, WALL.butter, "#efcf86"),
    ...corners(half, back, front, wall),
    belt(half, back, front, wall + 0.06, 0.32, ENAMEL.cream, 0.34),
    at(paint(hipped(half + 0.3, (front - back) / 2 + 0.3, roof, 0.42), ENAMEL.blue), { p: [0, wall + 0.2, middle] }),
    // The funnel, open at the top and heaped with toys.
    paint(turned([[0.95, top - 0.3], [0.95, top + 0.5], [2.3, top + 1.75], [2.42, top + 1.95], [2.24, top + 1.95], [1.7, top + 1.4]], 18), BRASS.mid),
    part(torus(2.34, 0.1, 20, 5), COPPER.dark, { p: [0, top + 1.95, 0], r: TO_SOUTH }),
    part(cylinder(1.06, 1.06, 0.3, 14), COPPER.dark, { p: [0, top + 0.32, 0] }),
    ...toys(top + 1.95),
    // A circle, a square and a triangle over the front: a house where things are sorted.
    ...emblem(cylinder(0.42, 0.42, 0.14, 16).rotateX(Math.PI / 2), ENAMEL.red, -2.75),
    ...emblem(box(0.72, 0.72, 0.14), ENAMEL.blue, 0),
    ...emblem(extrude(triangle, 0.14, 0), ENAMEL.green, 2.75),
    ...moved(door(1.4, 1.95, ENAMEL.red), -2.75, 0, front + 0.02),
    ...[-1, 1].flatMap((side) => [-1.8, 1.4].flatMap((z) => moved(tallWindow(0.8, 1.7), side * (half + 0.03), 1.5, z, (side * Math.PI) / 2))),
    ...[-2.4, 0, 2.4].flatMap((x) => moved(tallWindow(0.8, 1.7), x, 1.5, back - 0.03, Math.PI)),
    // The pipe that lets things down to the belt, its mouth over the belt's east end.
    paint(tube([{ p: [1.2, top + 0.3, 0.6], r: 0.4 }, { p: [3.6, top + 0.25, 1.6], r: 0.4 }, { p: [5.35, wall + 0.6, 3.6], r: 0.4 }, { p: [5.4, 3.1, 5.9], r: 0.4 }, { p: [5.4, 2, 6.4], r: 0.42 }], 10, 4), COPPER.light),
    part(cylinder(0.5, 0.56, 0.3, 12), BRASS.light, { p: [5.4, 1.88, 6.4] }),
    part(cylinder(0.4, 0.4, 0.02, 12), COPPER.deep, { p: [5.4, 1.72, 6.4] }),
    paint(rod([5.4, 2.9, 6], [4.3, 3.6, front - 0.1], 0.07, 5), COPPER.dark),
  ]);
}

/** Ada's workshop: sheets of copper bent over hoops, with a crow's nest on a mast. */
export function buildWorkshop(): Geo {
  const { half, back, front, rise, nest } = SIZES.workshop;
  const mast = back + 1.2;
  return merge([
    part(box(half * 2 + 0.3, 0.42, front - back + 0.3), WALL.plinth, { p: [0, -0.09, (front + back) / 2] }),
    paint(barrel(half, rise, 0, back, front, 14), COPPER.mid),
    ...[back + 0.1, -0.05, front - 0.02].map((z) => strap(half, rise, 0, z, 0.3, 0.1, COPPER.deep, 14)),
    part(halfRound(half - 0.04, rise - 0.04, 0, front, 0.16, 14), WALL.cream),
    part(halfRound(half - 0.04, rise - 0.04, 0, back, 0.16, 14), WALL.cream),
    // Two blue doors under one round top, a round window over them, and a spanner over that.
    ...moved(arched(2.3, 2.35, 0.14, COPPER.dark), 0, 0, front + 0.1),
    ...moved(arched(2.08, 2.24, 0.2, ENAMEL.blue), 0, 0, front + 0.1),
    part(box(0.05, 2.2, 0.24), COPPER.deep, { p: [0, 1.1, front + 0.1] }),
    ...[-1, 1].flatMap((side) => [part(cylinder(0.26, 0.26, 0.24, 10), PANE.warm, { p: [side * 0.5, 1.5, front + 0.1], r: TO_SOUTH }), part(ball(0.07, 0), BRASS.light, { p: [side * 0.16, 1.0, front + 0.24] })]),
    part(box(0.95, 0.13, 0.1), BRASS.mid, { p: [0, 2.86, front + 0.13], r: [0, 0, 0.22] }),
    part(torus(0.15, 0.06, 8, 4, 4.6), BRASS.mid, { p: [0.6, 3.0, front + 0.13], r: [0, 0, 1.0] }),
    part(ball(0.13, 0), BRASS.mid, { p: [-0.5, 2.74, front + 0.13], s: [1, 1, 0.6] }),
    // One of her drawings pinned up beside the door: a robot, in white on blue.
    part(box(0.72, 0.92, 0.05), "#2f5fa8", { p: [1.72, 1.35, front + 0.11] }),
    part(box(0.26, 0.2, 0.03), ENAMEL.cream, { p: [1.72, 1.55, front + 0.14] }),
    part(box(0.34, 0.32, 0.03), ENAMEL.cream, { p: [1.72, 1.22, front + 0.14] }),
    ...[-1, 1].map((side) => part(box(0.05, 0.2, 0.03), ENAMEL.cream, { p: [1.72 + side * 0.24, 1.26, front + 0.14] })),
    ...moved(porthole(0.45), 0, 2.2, back - 0.08, Math.PI),
    // The crow's nest, with a ladder, a spyglass and a flag.
    paint(rod([0, rise - 0.3, mast], [0, nest + 2.1, mast], 0.1, 6), WOOD.dark),
    paint(turned([[0.45, nest - 0.1], [0.85, nest + 0.05], [1, nest + 0.6], [0.9, nest + 0.62], [0.75, nest + 0.14], [0, nest + 0.08]], 12), WOOD.mid),
    part(torus(0.95, 0.07, 14, 4), WOOD.dark, { p: [0, nest + 0.6, mast], r: TO_SOUTH }),
    ...[-0.24, 0.24].map((x) => paint(rod([x, rise - 0.05, mast + 0.95], [x, nest + 0.5, mast + 0.95], 0.04, 4), WOOD.dark)),
    ...[0.3, 0.65, 1.0, 1.35].map((up) => paint(rod([-0.24, rise + up, mast + 0.95], [0.24, rise + up, mast + 0.95], 0.032, 4), WOOD.light)),
    paint(rod([0.42, nest + 0.68, mast + 0.55], [0.75, nest + 0.98, mast + 1.35], 0.1, 7), BRASS.mid),
    paint(rod([0.72, nest + 0.95, mast + 1.28], [0.8, nest + 1.02, mast + 1.46], 0.14, 7), COPPER.dark),
    part(extrude(new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(1, 0.24), new THREE.Vector2(0, 0.52)]), 0.05, 0), ENAMEL.red, { p: [0.08, nest + 1.52, mast] }),
  ]);
}

/** A ring's worth of angles, evenly spread. */
const around = (count: number, from = 0) => Array.from({ length: count }, (_, i) => from + (i * Math.PI * 2) / count);

/** The Tower of Mirrors up to its head: a wide drum with a balcony on top, and a narrower crown in the middle of that. */
export function buildTower(): Geo {
  const { radius, balcony, crown, head, rail, gap } = SIZES.tower;
  const ring = radius - 0.12;
  // The rail is open to the east (+x), where the letter tube comes in.
  const posts = around(22, Math.PI / 22).filter((a) => Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) > gap);
  return merge([
    paint(turned([[radius + 0.12, -0.4], [radius + 0.12, 0.6], [radius - 0.12, 0.72]], 28), WALL.plinth),
    paintGradient(turned([[radius - 0.14, 0.6], [radius - 0.34, 4], [radius - 0.34, 6.4], [radius - 0.02, balcony - 0.35]], 28), WALL.shade, WALL.cream),
    ...[1.1, 4].map((y, i) => part(cylinder(radius - 0.12 - i * 0.17, radius - 0.1 - i * 0.17, 0.3, 28), COPPER.mid, { p: [0, y, 0] })),
    paint(turned([[radius - 0.08, balcony - 0.42], [radius, balcony - 0.36], [radius, balcony - 0.02], [radius - 0.05, balcony], [0, balcony]], 28), COPPER.dark),
    part(cylinder(radius - 0.35, radius - 0.35, 0.02, 28), PAVING.tiles[1], { p: [0, balcony + 0.001, 0] }),
    ...moved(door(1.9, 3, ENAMEL.teal), 0, 0, radius - 0.14),
    ...around(8, Math.PI / 8).flatMap((a) => moved(tallWindow(0.95, 1.8, PANE.glass), Math.sin(a) * (radius - 0.36), 4.5, Math.cos(a) * (radius - 0.36), a)),
    ...around(8, Math.PI / 8).flatMap((a) => moved(porthole(0.5, PANE.deep), Math.sin(a) * (radius - 0.24), 2.6, Math.cos(a) * (radius - 0.24), a)),
    // The rail.
    ...posts.map((a) => part(cylinder(0.055, 0.07, rail, 5), BRASS.dark, { p: [Math.cos(a) * ring, balcony + rail / 2, Math.sin(a) * ring] })),
    ...[rail, rail * 0.5].map((up) => part(torus(ring, 0.06, 40, 5, Math.PI * 2 - gap * 2), up === rail ? BRASS.mid : BRASS.dark, { p: [0, balcony + up, 0], r: [Math.PI / 2, 0, gap] })),
    // The crown, up to where its head turns.
    paintGradient(turned([[crown + 0.12, balcony], [crown + 0.12, balcony + 0.4], [crown, balcony + 0.46], [crown - 0.12, head - 0.3], [crown + 0.15, head - 0.1], [crown + 0.15, head], [0, head]], 20), WALL.shade, WALL.cream),
    part(cylinder(crown + 0.04, crown + 0.08, 0.24, 20), COPPER.mid, { p: [0, balcony + 2.2, 0] }),
    ...moved(door(1.1, 1.8, ENAMEL.blue), 0, balcony, crown + 0.02),
    ...[Math.PI / 2, Math.PI, -Math.PI / 2].flatMap((a) => moved(porthole(0.42, PANE.warm), Math.sin(a) * crown, balcony + 1.5, Math.cos(a) * crown, a)),
  ]);
}

/** The Letter House: a round house with the letter tube going in at the front and out through the top, and a great envelope over it. */
export function buildLetterHouse(): Geo {
  const { radius, wall, top } = SIZES.letters;
  const collar = TUBE.radius + 0.12;
  const middle = TUBE.lip + TUBE.radius;
  const flap = new THREE.Shape([new THREE.Vector2(-0.92, 0.62), new THREE.Vector2(0.92, 0.62), new THREE.Vector2(0, -0.12)]);
  return merge([
    part(cylinder(radius + 0.14, radius + 0.14, 0.75, 22), WALL.plinth, { p: [0, 0.075, 0] }),
    paintGradient(at(cylinder(radius, radius, wall, 22, true), { p: [0, wall / 2, 0] }), WALL.shade, WALL.cream),
    ...[0.7, wall - 0.1].map((y) => part(cylinder(radius + 0.07, radius + 0.07, 0.26, 22), ENAMEL.red, { p: [0, y, 0] })),
    paint(turned([[radius + 0.38, wall - 0.04], [radius + 0.4, wall + 0.1], [radius - 0.15, wall + 0.75], [collar + 0.25, top - 0.2], [collar, top]], 22), ENAMEL.red),
    // Copper collars where the glass goes in and comes out.
    part(torus(collar, 0.13, 20, 6), COPPER.mid, { p: [0, middle, radius + 0.12] }),
    part(cylinder(collar + 0.1, collar + 0.1, 0.5, 20), PANE.deep, { p: [0, middle, radius - 0.05], r: TO_SOUTH }),
    part(torus(collar, 0.13, 20, 6), COPPER.mid, { p: [0, top, 0], r: TO_SOUTH }),
    part(cylinder(collar, collar, 0.1, 20), PANE.deep, { p: [0, top - 0.06, 0] }),
    // The envelope, leaning a little so that it is seen from the street.
    ...[
      part(box(2, 1.36, 0.16), ENAMEL.cream),
      part(extrude(flap, 0.05, 0), "#ead9b8", { p: [0, 0, 0.1] }),
      part(cylinder(0.24, 0.24, 0.08, 10), ENAMEL.red, { p: [0, 0.02, 0.15], r: TO_SOUTH }),
    ].map((piece) => at(piece, { p: [0, wall + 0.62, radius + 0.42], r: [-0.12, 0, 0] })),
    ...[-1, 1].map((side) => paint(rod([side * 0.6, wall + 0.1, radius + 0.3], [side * 0.6, wall + 0.5, radius - 0.2], 0.05, 4), COPPER.dark)),
    ...[1.25, Math.PI, -1.25].flatMap((a) => moved(porthole(0.5), Math.sin(a) * radius, 1.9, Math.cos(a) * radius, a)),
    ...moved(door(1.1, 1.95, ENAMEL.teal), Math.sin(2.2) * (radius + 0.02), 0, Math.cos(2.2) * (radius + 0.02), 2.2),
  ]);
}

/** Jett's hangar: a long round roof, open at the front, with a bench along the back. */
export function buildHangar(): Geo {
  const { half, back, front, foot, rise, skin: thick, bench } = SIZES.hangar;
  const inner = half - thick;
  const stripes = 5;
  const deep = (front - back) / stripes;
  const colours = [ENAMEL.cream, ENAMEL.blue, ENAMEL.cream, ENAMEL.blue, ENAMEL.cream];
  return merge([
    // The roof in broad stripes outside, and pale all over inside.
    ...colours.map((colour, i) => paint(barrel(half, rise, foot, back + deep * i, back + deep * (i + 1), 14), colour)),
    paint(barrel(inner, rise - thick, foot, back, front, 12, true), WALL.sky),
    ...[-1, 1].flatMap((side) => [
      ...colours.map((colour, i) => part(box(thick, foot + 0.4, deep), colour, { p: [side * (half - thick / 2), foot / 2 - 0.2, back + deep * (i + 0.5)] })),
      part(box(thick + 0.1, 0.5, front - back), WALL.plinth, { p: [side * (half - thick / 2), 0, (front + back) / 2] }),
      // One leaf of the big door, slid back beside the opening.
      part(box(0.75, 3.3, 0.14), COPPER.light, { p: [side * (half - 0.35), 1.65, front + 0.1] }),
      ...[0.7, 2.6].map((y) => part(box(0.79, 0.16, 0.18), COPPER.dark, { p: [side * (half - 0.35), y, front + 0.1] })),
    ]),
    strap(half, rise, foot, front, 0.4, 0.14, COPPER.dark, 16, thick + 0.02),
    strap(half, rise, foot, back + 0.1, 0.4, 0.14, COPPER.dark, 16, thick + 0.02),
    // The back wall.
    part(halfRound(inner, rise - thick, foot, back + 0.08, 0.16, 14), WALL.mint),
    part(box(inner * 2, foot + 0.4, 0.16), WALL.mint, { p: [0, foot / 2 - 0.2, back + 0.08] }),
    ...moved(porthole(0.85), 0, foot + 1.35, back + 0.17),
    ...moved(porthole(0.85), 0, foot + 1.35, back - 0.01, Math.PI),
    // A pale floor, just over the grass.
    part(box(inner * 2, 0.4, front - back - 0.1), PAVING.tiles[1], { p: [0, -0.155, (front + back) / 2] }),
    // The bench with its cupboards, and an oil can, a helmet and three jars of paint on it.
    part(box(inner * 2 - 0.5, 0.12, bench), WOOD.light, { p: [0, 0.98, back + 0.16 + bench / 2] }),
    part(box(inner * 2 - 0.6, 0.92, bench - 0.12), ENAMEL.teal, { p: [0, 0.46, back + 0.16 + bench / 2 - 0.02] }),
    ...[-3, -1, 1, 3].flatMap((x) => [part(box(1.7, 0.68, 0.06), ENAMEL.cream, { p: [x, 0.47, back + 0.1 + bench] }), part(ball(0.07, 0), BRASS.mid, { p: [x + 0.6, 0.6, back + 0.16 + bench] })]),
    part(cylinder(0.05, 0.2, 0.4, 8), BRASS.mid, { p: [-2.6, 1.23, back + 0.6] }),
    paint(rod([-2.55, 1.35, back + 0.6], [-2.2, 1.55, back + 0.6], 0.03, 4), BRASS.dark),
    part(dome(0.3, 10, 4), ENAMEL.red, { p: [-1.2, 1.04, back + 0.6] }),
    ...[ENAMEL.yellow, ENAMEL.blue, ENAMEL.teal].map((colour, i) => part(cylinder(0.16, 0.16, 0.34, 8), colour, { p: [1.6 + i * 0.5, 1.2, back + 0.6] })),
    // Two spare hover pads leaning on the wall: round, and smooth as plates.
    ...[-1, 1].flatMap((side) => [
      part(torus(0.5, 0.17, 14, 6), STEEL.dark, { p: [side * 3.75, 0.66, -0.6], r: [0, (Math.PI / 2) * side, 0], s: [1, 1, 0.8] }),
      part(cylinder(0.42, 0.42, 0.12, 12), ENAMEL.yellow, { p: [side * 3.75, 0.66, -0.6], r: [0, 0, Math.PI / 2] }),
    ]),
    // Over the opening: a pair of golden wings.
    ...[-1, 1].flatMap((side) =>
      [0, 1, 2].map((i) => part(ball(1, 1), i === 1 ? BRASS.light : BRASS.mid, { p: [side * (0.62 + i * 0.12), foot + rise + 0.62 - i * 0.22, front + 0.12], r: [0, 0, side * (0.42 - i * 0.16)], s: [0.72 - i * 0.16, 0.14, 0.08] })),
    ),
    part(ball(0.3, 1), ENAMEL.red, { p: [0, foot + rise + 0.42, front + 0.12], s: [1, 1, 0.6] }),
  ]);
}

/** The wheelhouse: the shaft of the water wheel goes in at the back and comes out at the front, to the first of the gears. */
export function buildWheelhouse(): Geo {
  const { half, wall, roof } = SIZES.wheelhouse;
  const shaft = WHEEL_SITE.y - BASE_HEIGHT;
  return merge([
    ...walls(half, -half, half, wall, WALL.mint, "#aed0b8"),
    ...corners(half, -half, half, wall, 0.3),
    belt(half, -half, half, wall, 0.26, COPPER.dark, 0.2),
    at(paint(hipped(half + 0.3, half + 0.3, roof, 0.05), COPPER.light), { p: [0, wall + 0.1, 0] }),
    part(ball(0.2, 1), BRASS.light, { p: [0, wall + roof + 0.15, 0] }),
    ...[0, Math.PI].flatMap((turn) => moved([part(torus(0.42, 0.13, 14, 5), BRASS.mid), part(cylinder(0.4, 0.4, 0.1, 14), COPPER.deep, { r: TO_SOUTH })], 0, shaft, Math.cos(turn) * (half + 0.06), turn)),
    ...moved(door(1.05, 1.85, ENAMEL.yellow), half + 0.02, 0, 0.3, Math.PI / 2),
    ...moved(porthole(0.42), half + 0.02, 3.3, 0, Math.PI / 2),
    ...moved(porthole(0.42), -half - 0.02, 3.1, 0, -Math.PI / 2),
  ]);
}

/** The colours of the little houses, walls and then door and trimmings, by which house it is. */
export const HOUSE_PAINTS: readonly { wall: string; trim: string }[] = [
  { wall: WALL.cream, trim: ENAMEL.red },
  { wall: WALL.sky, trim: ENAMEL.yellow },
  { wall: WALL.peach, trim: ENAMEL.teal },
  { wall: WALL.butter, trim: ENAMEL.blue },
  { wall: WALL.mint, trim: ENAMEL.red },
  { wall: WALL.rose, trim: ENAMEL.blue },
  { wall: WALL.cream, trim: ENAMEL.green },
];

/** A little house, by which it is in the row: its walls `height` high and its roof flat, to walk on, or in a point. */
export function buildHouse(index: number, height: number, roof: "flat" | "point"): Geo {
  const { half, roof: rise } = SIZES.house;
  const { wall, trim } = HOUSE_PAINTS[index % HOUSE_PAINTS.length];
  const pointed = roof === "point";
  const doorX = index % 2 ? 0.95 : -0.95;
  const pieces = [
    ...walls(half, -half, half, height - 0.02, wall),
    ...moved(door(1.15, 1.95, trim), doorX, 0, half + 0.02),
    ...moved(porthole(0.46, index % 3 ? PANE.glass : PANE.warm), -doorX, 1.55, half + 0.02),
    ...[-0.95, 0.95].flatMap((x) => moved(tallWindow(0.62, 1.05, PANE.glass), x, height - 1.55, half + 0.02)),
    ...[Math.PI / 2, Math.PI, -Math.PI / 2].flatMap((turn) => moved(porthole(0.5), Math.sin(turn) * (half + 0.02), height - 1.4, Math.cos(turn) * (half + 0.02), turn)),
  ];
  if (pointed) {
    const x = index % 2 ? -1.15 : 1.15;
    pieces.push(
      belt(half, -half, half, height, 0.26, COPPER.dark, 0.28),
      at(paint(hipped(half + 0.4, half + 0.4, rise, 0.04), trim), { p: [0, height + 0.1, 0] }),
      part(ball(0.2, 1), BRASS.light, { p: [0, height + rise + 0.18, 0] }),
      // A copper pipe out of the roof, bent over at the top like a cane.
      paint(tube([{ p: [x, height + 0.3, -1], r: 0.2 }, { p: [x, height + 1.9, -1], r: 0.2 }, { p: [x + Math.sign(x) * 0.25, height + 2.35, -1], r: 0.2 }, { p: [x + Math.sign(x) * 0.75, height + 2.3, -1], r: 0.22 }], 8, 3), COPPER.mid),
      part(cylinder(0.28, 0.28, 0.14, 8), COPPER.deep, { p: [x, height + 1.35, -1] }),
    );
  } else {
    // A flat roof of pale slabs in a copper frame, all at one height, so that nothing trips anybody up there.
    pieces.push(
      part(box(half * 2 + 0.3, 0.3, half * 2 + 0.3), COPPER.dark, { p: [0, height - 0.17, 0] }),
      paintFaces(at(new THREE.PlaneGeometry(half * 2, half * 2, 4, 4).rotateX(-Math.PI / 2), { p: [0, height, 0] }), (p) => PAVING.tiles[(Math.floor(p.x / 1.1 + 40) + Math.floor(p.z / 1.1 + 40)) % 2 ? 0 : 1]),
    );
    pieces[pieces.length - 1].deleteAttribute("uv");
  }
  // An awning over every other door.
  if (index % 2 === 0) {
    pieces.push(...[-2, -1, 0, 1, 2].map((k) => part(box(0.33, 0.07, 0.85), k % 2 ? ENAMEL.cream : trim, { p: [doorX + k * 0.33, 2.42, half + 0.42], r: [0.42, 0, 0] })));
  }
  return merge(pieces);
}

/** A copper box of flowers, longer than it is deep. */
export function buildFlowerBox(half: number, deep: number): Geo {
  const petals = [ENAMEL.red, ENAMEL.yellow, "#f59ac0", ENAMEL.cream, "#b68be0"];
  return merge([
    part(box(half * 2, 0.75, deep * 2), COPPER.mid, { p: [0, 0.225, 0] }),
    part(box(half * 2 + 0.12, 0.12, deep * 2 + 0.12), COPPER.dark, { p: [0, 0.6, 0] }),
    part(box(half * 2 - 0.14, 0.06, deep * 2 - 0.14), WOOD.dark, { p: [0, 0.65, 0] }),
    ...Array.from({ length: 9 }, (_, i) => {
      const x = -half + 0.22 + (i * (half * 2 - 0.44)) / 8;
      const z = (i % 2 ? 0.45 : -0.4) * deep;
      return [part(ball(0.2, 0), i % 2 ? LEAF.mid : LEAF.light, { p: [x, 0.74, z], s: [1, 0.8, 1] }), part(ball(0.12, 0), petals[i % 5], { p: [x, 0.95 + (i % 3) * 0.05, z + 0.03] })];
    }).flat(),
  ]);
}
