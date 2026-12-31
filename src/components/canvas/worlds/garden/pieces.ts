/**
 * What the garden's six games are played with: the rings of reed over the
 * pond and the arrow that shows the way back to them, the furrows, holes, seeds
 * and sprouts of the patch, Ember's two leaves and their drops, Bert's board and
 * its paper butterfly, Barnaby's table and cake, and Griff's drum with the
 * band. Where each is comes from play.ts and the rules.
 */
import * as THREE from "three";
import { LAPS } from "@/game/logic/pondLaps";
import { PLANTING } from "@/game/logic/seedRows";
import { at, ball, box, capsule, cone, cylinder, disc, dome, extrude, merge, paint, paintGradient, part, rod, softBox, torus, tube, turned, type Vec3 } from "../../lib/geometry";
import { blade } from "./models";
import { DEW, FLOWER, PAINTS, PLAY, RINGS, ROCKS, SILK, TWIG } from "./palette";
import { BOARD, CAKE, DEW_LEAF, SEED_GAP, SQUARE, type CakePart, type Corner } from "./play";
import { THING_HEIGHT } from "./solids";

// --- Pond Laps ---------------------------------------------------------------

/** A ring of bent reed, standing across the way it is flown through (+z), with a bow at the bottom. It takes its colour from whether it is next. */
export function buildRing(): THREE.BufferGeometry {
  return merge([
    part(torus(LAPS.ring + 0.1, 0.15, 28, 6), "#ffffff", {}, 1),
    ...[0.5, 1.6, 2.7, 3.8, 5.9].map((a) => part(capsule(0.19, 0.12, 6, 2), "#ffffff", { p: [Math.cos(a) * (LAPS.ring + 0.1), Math.sin(a) * (LAPS.ring + 0.1), 0], r: [0, 0, a] })),
    ...[-1, 1].map((side) => part(cone(0.24, 0.5, 6), RINGS.bow, { p: [side * 0.3, -LAPS.ring - 0.15, 0], r: [0, 0, side * (Math.PI / 2)] })),
    part(ball(0.16, 1), RINGS.bow, { p: [0, -LAPS.ring - 0.15, 0] }),
  ]);
}

/** A big soft arrow lying level and pointing along +z: the way on. */
export function buildWayArrow(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  for (const [i, [x, y]] of ([[-0.35, -0.9], [0.35, -0.9], [0.35, 0.1], [0.85, 0.1], [0, 1.1], [-0.85, 0.1], [-0.35, 0.1]] as const).entries()) {
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  return paint(at(extrude(shape, 0.22, 0.05), { r: [Math.PI / 2, 0, 0] }), RINGS.next);
}

// --- Seed Rows ---------------------------------------------------------------

/** One furrow, a ridge of dug earth along +x, one unit long. */
export function buildFurrow(): THREE.BufferGeometry {
  return paintGradient(at(cylinder(0.62, 0.62, 1, 8), { r: [0, 0, Math.PI / 2], s: [0.3, 1, 1] }), PLAY.furrow, PLAY.mound);
}

/** A seed, big and pale, lying in the furrow where it is easily counted. */
export function buildSeed(): THREE.BufferGeometry {
  return merge([part(ball(1, 1), PLAY.seed, { p: [0, 0.32, 0], s: [0.36, 0.3, 0.46] }), part(ball(1, 0), "#d2b06a", { p: [0, 0.5, 0.18], s: [0.07, 0.08, 0.2] })]);
}

/** A hole pressed in the furrow for a seed that is still in Anton's hand: dark, in a rim of the earth pushed up round it. */
export function buildHole(): THREE.BufferGeometry {
  return merge([part(cylinder(0.36, 0.44, 0.12, 9), PLAY.holeRim, { p: [0, 0.15, 0] }), part(cylinder(0.26, 0.26, 0.03, 9), PLAY.hole, { p: [0, 0.205, 0] })]);
}

/** The little plant a counted seed becomes. */
export function buildSprout(): THREE.BufferGeometry {
  return merge([
    part(rod([0, 0.1, 0], [0, 0.95, 0], 0.07, 6), PLAY.sprout),
    ...[0, Math.PI].map((turn) => at(paint(blade([[0, 0, 0.05], [0.3, 0.2, 0.22], [0.6, 0.28, 0.17], [0.78, 0.22, 0]], 0.1), PLAY.sproutTop), { p: [0, 0.8, 0], r: [0, turn + 0.5, 0] })),
    part(ball(0.12, 1), PLAY.sprout, { p: [0, 1.0, 0] }),
  ]);
}

// --- Double Dew --------------------------------------------------------------

/** Ember's two leaves on one stalk, side by side, their faces up. */
export function buildDewLeaves(): THREE.BufferGeometry {
  const { out, reach, high } = DEW_LEAF;
  const leaf = (side: number) => [
    at(turned([[0.3, high - 0.35], [reach * 0.8, high - 0.12], [reach + 0.12, high + 0.08], [reach, high + 0.06], [0, high]], 28), { p: [side * out, 0, 0] }),
  ];
  return merge([
    ...[-1, 1].flatMap((side) => [
      ...leaf(side).map((g) => paint(g, PLAY.dewLeaf)),
      part(torus(reach + 0.06, 0.09, 32, 5), PLAY.dewLeafRim, { p: [side * out, high + 0.07, 0], r: [Math.PI / 2, 0, 0] }),
      ...[0.5, 1.4, 2.4, 3.6, 4.6, 5.7].map((a) => part(rod([side * out, high + 0.01, 0], [side * out + Math.cos(a) * reach * 0.92, high + 0.03, Math.sin(a) * reach * 0.92], 0.028, 4), PLAY.dewLeafVein)),
      // Each on a stout pale stalk of its own that bends up out of the ground, with a small leaf at its foot: so nobody takes the two for plates in the air.
      part(tube([{ p: [side * (out - 1.5), -0.15, 1.5], r: 0.46 }, { p: [side * (out - 1.35), 0.22, 1.25], r: 0.36 }, { p: [side * (out - 0.6), 0.5, 0.5], r: 0.3 }, { p: [side * out, high - 0.28, 0], r: 0.42 }], 8, 6), PLAY.dewStalk),
      ...[0.4, 2.2].map((turn, i) => at(paint(blade([[0.2, 0, 0.12], [0.6, 0.24, 0.36], [1.05, 0.3, 0.32], [1.45, 0.16, 0]], 0.18), i ? PLAY.dewLeaf : PLAY.dewLeafRim), { p: [side * (out - 1.5), 0.02, 1.55], r: [0, side * turn, 0] })),
    ]),
  ]);
}

/** One drop of dew to count: round, bright and big. */
export function buildDrop(): THREE.BufferGeometry {
  return merge([
    paintGradient(at(ball(0.42, 2), { p: [0, 0.3, 0], s: [1, 0.85, 1] }), "#2f97d8", "#8fdcff"),
    part(ball(0.12, 1), DEW.shine, { p: [-0.14, 0.58, 0.16], r: [0.5, 0, 0.4], s: [1.2, 0.5, 0.9] }),
  ]);
}

// --- Matching Wings ----------------------------------------------------------

/** What is painted on the back of Bert's board, flat round its middle and looking along +z: a wing in two halves with its spots, a body, and splashes. */
function boardBack(): THREE.BufferGeometry[] {
  const [yellow, red, blue] = PAINTS;
  const spot = (x: number, y: number, r: number, colour: string, out: number, wide = 1, turn = 0) => part(disc(r, 14), colour, { p: [x, y, out], r: [Math.PI / 2, turn, 0], s: [wide, 1, 1] });
  const splash = (x: number, y: number, r: number, colour: string) => [spot(x, y, r, colour, 0.008), ...[0.4, 1.7, 2.9, 4.3, 5.4].map((a, i) => spot(x + Math.cos(a) * r * (1.3 + (i % 3) * 0.18), y + Math.sin(a) * r * (1.3 + (i % 3) * 0.18), r * (0.2 + (i % 2) * 0.12), colour, 0.008))];
  return [
    part(box(BOARD.halfWide * 2 - 0.25, BOARD.halfHigh * 2 - 0.25, 0.01), PLAY.board),
    spot(1.12, 0.62, 0.86, red, 0.012, 1.25, 0.55),
    spot(0.92, -0.72, 0.62, yellow, 0.012, 1.25, -0.6),
    spot(1.32, 0.76, 0.36, yellow, 0.018, 1.2, 0.55),
    spot(1.0, -0.78, 0.26, blue, 0.018, 1.2, -0.6),
    part(capsule(0.16, 1.9, 8, 2), PLAY.butterfly, { p: [0, -0.05, 0.02], s: [1, 1, 0.3] }),
    spot(0, 1.2, 0.24, PLAY.butterfly, 0.02),
    ...[-1, 1].map((side) => part(rod([side * 0.06, 1.35, 0.02], [side * 0.36, 1.68, 0.02], 0.03, 4), PLAY.butterfly)),
    ...splash(-1.75, 0.85, 0.42, blue),
    ...splash(-1.05, -0.95, 0.36, yellow),
    ...splash(-2.35, -0.75, 0.27, red),
  ];
}

/** Bert's board between two twigs, a sheet of paper on it, and his pots of paint below. */
export function buildBoard(): THREE.BufferGeometry {
  const { halfWide: w, halfHigh: h, face } = BOARD;
  const middle = 2.55;
  return merge([
    ...[-1, 1].map((side) => part(cylinder(0.13, 0.17, middle + h + 0.45, 8), TWIG.wood, { p: [side * (w - 0.05), (middle + h + 0.25) / 2, -0.12] })),
    part(softBox(w * 2 + 0.1, h * 2 + 0.1, 0.14, 0.05), PLAY.boardRim, { p: [0, middle, 0] }),
    part(box(w * 2 - 0.25, h * 2 - 0.25, 0.02), PLAY.board, { p: [0, middle, face - 0.05] }),
    part(softBox(w * 1.5, 0.12, 0.5, 0.04), TWIG.light, { p: [0, middle - h - 0.12, 0.25] }),
    // Its back, which the path looks at: half a butterfly somebody has begun there, and splashes of paint.
    ...boardBack().map((piece) => at(piece, { p: [0, middle, -0.075], r: [0, Math.PI, 0] })),
  ]);
}

/** The butterfly's body, a paper roll with two feelers, on the middle of the board. */
export function buildButterflyBody(): THREE.BufferGeometry {
  return merge([
    part(capsule(0.17, 2.3, 10, 3), PLAY.butterfly, { p: [0, -0.05, 0.05], s: [1, 1, 0.7] }),
    part(ball(0.25, 2), PLAY.butterfly, { p: [0, 1.4, 0.07], s: [1, 1, 0.8] }),
    ...[-1, 1].flatMap((side) => [
      part(rod([side * 0.07, 1.55, 0.05], [side * 0.34, 1.86, 0.05], 0.025, 5), PLAY.butterfly),
      part(ball(0.06, 1), RINGS.bow, { p: [side * 0.34, 1.86, 0.05] }),
      part(ball(0.04, 0), "#ffffff", { p: [side * 0.09, 1.45, 0.25] }),
    ]),
  ]);
}

/** The paper of one wing behind its squares, for a wing of so many: its rounded edge shows all round them. On the +x side. */
export function buildWingPaper(rows: number, cols: number): THREE.BufferGeometry {
  const wide = cols * SQUARE.size;
  const high = rows * SQUARE.size;
  const r = 0.26;
  const [x0, x1, y0, y1] = [SQUARE.body - 0.1, SQUARE.body + wide + 0.13, -high / 2 - 0.13, high / 2 + 0.13];
  const shape = new THREE.Shape();
  shape.moveTo(x0, y0);
  shape.lineTo(x1 - r, y0);
  shape.quadraticCurveTo(x1, y0, x1, y0 + r);
  shape.lineTo(x1, y1 - r);
  shape.quadraticCurveTo(x1, y1, x1 - r, y1);
  shape.lineTo(x0, y1);
  return paint(extrude(shape, 0.03, 0), PLAY.grid);
}

/** One square of a wing, that takes the colour it is painted. */
export function buildSquare(): THREE.BufferGeometry {
  return paint(softBox(SQUARE.size - 0.08, SQUARE.size - 0.08, 0.05, 0.02), "#ffffff", 1);
}

/** A square frame to put round the square under the brush, and round one lit to help. */
export function buildSquareFrame(): THREE.BufferGeometry {
  const half = SQUARE.size / 2;
  return merge(
    ([[0, half, 1, 0], [0, -half, 1, 0], [half, 0, 0, 1], [-half, 0, 0, 1]] as const).map(([x, y, h, v]) =>
      part(softBox(h ? SQUARE.size + 0.14 : 0.13, v ? SQUARE.size + 0.14 : 0.13, 0.1, 0.03), "#ffffff", { p: [x, y, 0] }, 1),
    ),
  );
}

// --- Petal Cake --------------------------------------------------------------

/** Barnaby's table: a broad flat mushroom under a cloth of petals. */
export function buildCakeTable(): THREE.BufferGeometry {
  const h = THING_HEIGHT.table;
  return merge([
    paintGradient(cylinder(0.75, 0.95, h, 14).translate(0, h / 2 - 0.05, 0), "#cdb893", PLAY.mushroom),
    paint(turned([[1.0, h - 0.38], [2.15, h - 0.2], [2.12, h - 0.06], [1.9, h], [0, h]], 32), PLAY.mushroomTop),
    part(cylinder(1.98, 1.98, 0.03, 32), PLAY.cloth, { p: [0, h + 0.01, 0] }),
    part(torus(1.98, 0.05, 32, 4), PLAY.clothEdge, { p: [0, h + 0.01, 0], r: [Math.PI / 2, 0, 0] }),
  ]);
}

/** A solid slice through a cake: an outline (across, and towards the back) from one height up to another. */
function slab(outline: readonly Corner[], from: number, to: number, grow = 1): THREE.BufferGeometry {
  const shape = new THREE.Shape(outline.map(([x, z]) => new THREE.Vector2(x * grow, z * grow)));
  // Drawn flat with the back of the cake up the page, and as deep below the page as above it; then laid down.
  return at(extrude(shape, to - from, 0), { r: [-Math.PI / 2, 0, 0], p: [0, (from + to) / 2, 0] });
}

/** A part of a cake: two layers of sponge with cream between, and pink icing. */
export function buildCakePart({ outline }: Pick<CakePart, "outline">): THREE.BufferGeometry {
  const h = CAKE.high;
  return merge([
    paint(slab(outline, 0, h * 0.36), PLAY.sponge),
    paint(slab(outline, h * 0.36, h * 0.48), PLAY.cream),
    paint(slab(outline, h * 0.48, h * 0.8), PLAY.sponge),
    paint(slab(outline, h * 0.8, h), PLAY.icing),
  ]);
}

/** The cutter: a bright blade over the cake with a green knob at either end, so that nothing hides the line it will cut. Its edge runs from front to back. */
export function buildCutter(): THREE.BufferGeometry {
  return merge([
    part(box(0.075, 0.22, 3.5), PLAY.cutter, { p: [0, 0.86, 0] }),
    part(box(0.03, 0.12, 3.5), PLAY.cutterEdge, { p: [0, 0.71, 0] }),
    ...[-1, 1].map((side) => part(capsule(0.12, 0.34, 10, 3), PLAY.cutterGrip, { p: [0, 0.98, side * 1.78] })),
  ]);
}

/** A plate for the quarters that are served. */
export function buildPlate(): THREE.BufferGeometry {
  return merge([
    paint(turned([[0.6, 0], [0.98, 0.07], [0.96, 0.1], [0.62, 0.045], [0, 0.045]], 28), PLAY.plate),
    part(torus(0.97, 0.03, 28, 4), PLAY.plateRim, { p: [0, 0.085, 0], r: [Math.PI / 2, 0, 0] }),
  ]);
}

// --- Beat and Rest -----------------------------------------------------------

/** Griff's drum: a leaf stretched over half a nutshell, tied round with silk. */
export function buildLeafDrum(): THREE.BufferGeometry {
  const h = THING_HEIGHT.drum;
  return merge([
    paintGradient(turned([[0.7, 0], [1.2, 0.18], [1.47, 0.55], [1.5, h - 0.06]], 26), PLAY.drumShellShade, PLAY.drumShell),
    paint(turned([[1.55, h - 0.14], [1.54, h - 0.02], [1.42, h], [0, h]], 26), PLAY.drumSkin),
    part(torus(0.75, 0.05, 26, 4), PLAY.drumSkinRing, { p: [0, h, 0], r: [Math.PI / 2, 0, 0], s: [1, 1, 0.4] }),
    part(torus(1.54, 0.05, 28, 5), SILK.strand, { p: [0, h - 0.13, 0], r: [Math.PI / 2, 0, 0] }),
    ...Array.from({ length: 10 }, (_, i) => {
      const a = (i / 10) * Math.PI * 2;
      return part(rod([Math.cos(a) * 1.54, h - 0.13, Math.sin(a) * 1.54], [Math.cos(a + 0.3) * 1.3, 0.24, Math.sin(a + 0.3) * 1.3], 0.022, 4), SILK.strand);
    }),
  ]);
}

/** The two twigs and the strand of silk that the places of a row hang on: half its length either way. */
export function buildRowLine(half: number, high: number): THREE.BufferGeometry {
  const line = Array.from({ length: 7 }, (_, i): { p: Vec3; r: number } => {
    const t = -1 + (2 * i) / 6;
    return { p: [t * half, high + 0.6 - 0.16 * (1 - t * t), -0.06], r: 0.035 };
  });
  return merge([
    ...[-1, 1].flatMap((side) => [part(cylinder(0.1, 0.14, high + 0.85, 8), TWIG.wood, { p: [side * half, (high + 0.65) / 2, -0.06] }), part(dome(0.17, 8, 3), TWIG.light, { p: [side * half, high + 1.05, -0.06] })]),
    part(tube(line, 5, 2), SILK.strand),
  ]);
}

/** A beat: a round orange flower. */
export function buildBeat(): THREE.BufferGeometry {
  return merge([
    ...Array.from({ length: 7 }, (_, i) => {
      const a = (i / 7) * Math.PI * 2;
      return part(ball(0.17, 1), PLAY.beat, { p: [Math.cos(a) * 0.25, Math.sin(a) * 0.25, 0], s: [1, 1, 0.5] });
    }),
    part(ball(0.2, 1), PLAY.beatHeart, { p: [0, 0, 0.06], s: [1, 1, 0.6] }),
    part(rod([0, 0.3, -0.05], [0, 0.6, -0.06], 0.02, 4), SILK.strand),
  ]);
}

/** A rest: a small quiet ring of white with nothing in it. */
export function buildRest(): THREE.BufferGeometry {
  return merge([part(torus(0.2, 0.05, 16, 5), PLAY.rest), part(rod([0, 0.22, -0.02], [0, 0.6, -0.06], 0.02, 4), SILK.strand)]);
}

/** A place that does not tell yet: a leaf bud, shut. */
export function buildBud(): THREE.BufferGeometry {
  return merge([part(ball(1, 1), PLAY.unknown, { p: [0, 0.02, 0], s: [0.19, 0.27, 0.15] }), part(rod([0, 0.24, -0.02], [0, 0.6, -0.06], 0.02, 4), SILK.strand)]);
}

/** A flat round disc behind a place: the light as it runs along, or a tap that was good. */
export function buildPlaceLight(): THREE.BufferGeometry {
  return part(at(cylinder(0.47, 0.47, 0.03, 20), { r: [Math.PI / 2, 0, 0] }), "#ffffff", { p: [0, 0, -0.13] }, 1);
}

/** The band: an acorn drum, a bell flower, and a seed pod that rattles. */
export function buildBand(which: 0 | 1 | 2): THREE.BufferGeometry {
  if (which === 0) {
    return merge([
      paintGradient(turned([[0.2, 0], [0.42, 0.2], [0.47, 0.62]], 16), PLAY.drumShellShade, PLAY.drumShell),
      paint(turned([[0.52, 0.55], [0.52, 0.7], [0, 0.72]], 16), PLAY.beatHeart),
    ]);
  }
  if (which === 1) {
    return merge([
      part(tube([{ p: [0, 0, 0], r: 0.05 }, { p: [0, 0.9, 0], r: 0.045 }, { p: [0.3, 1.1, 0], r: 0.04 }], 6, 4), FLOWER.stem),
      paint(turned([[0.36, 0.5], [0.27, 0.66], [0.22, 0.88], [0, 1.02]], 12).translate(0.32, 0, 0), "#a883ec"),
      part(ball(0.08, 1), PLAY.beatHeart, { p: [0.32, 0.5, 0] }),
      part(cylinder(0.3, 0.34, 0.1, 10), ROCKS.light, { p: [0, 0.03, 0] }),
    ]);
  }
  return merge([
    part(capsule(0.05, 0.4, 6, 2), TWIG.wood, { p: [0, 0.28, 0] }),
    part(ball(0.3, 2), "#ee5a7c", { p: [0, 0.78, 0], s: [1, 1.15, 1] }),
    ...[0, 1, 2, 3, 4].map((i) => part(ball(0.06, 0), "#ffe27a", { p: [Math.cos(i * 1.257) * 0.27, 0.8 + (i % 2) * 0.12, Math.sin(i * 1.257) * 0.27] })),
  ]);
}

/** A row's furrow is as long as its seeds need, and half a gap more at either end. */
export const furrowLength = (each: number) => Math.min(each, PLANTING.mostEach) * SEED_GAP.along + 0.4;
