/**
 * What Bounce the Beam is played with, in the court below the Tower of
 * Mirrors: the lantern, the mirrors on their round tables and the one of
 * clear glass, the arrows that show how a mirror turns, the hedges, and the
 * sleepy flowers, which are put together from a tub, a stalk, seven petals
 * and a heart with a face, so that they can open. Everything stands on the
 * floor at y = 0 and looks south (+z).
 */
import * as THREE from "three";
import { BEAMS } from "@/game/logic/beamCourt";
import { ball, box, cylinder, disc, extrude, merge, paintFaces, paintGradient, part, rod, torus, turned } from "../../lib/geometry";
import type { Geo } from "./kit";
import { BRASS, COPPER, COURT_PAINT, ENAMEL, LEAF } from "./palette";

/** How high over the floor the light goes. */
export const BEAM_HIGH = 0.62;

// ---------------------------------------------------------------------------
// The mirrors
// ---------------------------------------------------------------------------

const WIDE = BEAMS.mirror;
/** The round table's reach and its height. */
export const TABLE = { reach: WIDE / 2 + 0.06, high: 0.13, ticks: 8 } as const;

/** The table a mirror stands on, with marks round its rim that show it turning. */
export function buildTurntable(): Geo {
  const { reach, high, ticks } = TABLE;
  return merge([
    paintFaces(turned([[reach - 0.04, 0], [reach, 0.04], [reach, high - 0.03], [reach - 0.07, high], [0, high]], 26), (p) => (Math.hypot(p.x, p.z) > reach - 0.05 ? BRASS.mid : COURT_PAINT.table)),
    ...Array.from({ length: ticks }, (_, i) => part(box(0.22, 0.04, 0.07), COURT_PAINT.tick, { p: [reach - 0.21, high, 0] }).rotateY(((i + 0.5) * Math.PI * 2) / ticks)),
  ]);
}

/** The pane in a mirror's frame: how wide and high it is, and how far its middle is over the light. */
export const PANE_SIZE = { wide: WIDE - 0.18, high: 0.84, off: 0.05 } as const;

/** The frame both kinds have: a broad rail along the top, which is what is seen of it from above, a lower one, two posts and two feet. */
function frame(rail: string, dark: string): Geo[] {
  const { high, off } = PANE_SIZE;
  const [low, top] = [BEAM_HIGH + off - high / 2, BEAM_HIGH + off + high / 2];
  return [
    part(box(WIDE, 0.12, 0.2), rail, { p: [0, top + 0.05, 0] }),
    part(box(WIDE, 0.08, 0.14), dark, { p: [0, low - 0.03, 0] }),
    ...[-1, 1].flatMap((side) => [
      part(box(0.1, top - low + 0.02, 0.14), dark, { p: [side * (WIDE / 2 - 0.05), (top + low) / 2, 0] }),
      part(box(0.16, low + 0.02, 0.2), dark, { p: [side * 0.62, (low + 0.02) / 2, 0] }),
    ]),
  ];
}

/** Two bright stripes aslant across a pane, on both of its faces. */
const STRIPES: readonly (readonly [left: number, wide: number])[] = [[-0.62, 0.3], [-0.14, 0.12]];
export function buildMirror(): Geo {
  const { wide, high, off } = PANE_SIZE;
  const stripe = ([left, across]: readonly [number, number]) => {
    const half = high / 2 - 0.02;
    return part(extrude(new THREE.Shape([[left, -half], [left + across, -half], [left + across + 0.3, half], [left + 0.3, half]].map(([x, y]) => new THREE.Vector2(x, y))), 0.06, 0), COURT_PAINT.shine, { p: [0, BEAM_HIGH + off, 0] });
  };
  return merge([part(box(wide, high, 0.05), COURT_PAINT.silver, { p: [0, BEAM_HIGH + off, 0] }), ...STRIPES.map(stripe), ...frame(COURT_PAINT.rail, BRASS.dark)]);
}

/** The frame of the clear one; its pane is drawn as light (see `lights.ts`). */
export const buildSplitter = (): Geo => merge(frame(COURT_PAINT.glassRail, COURT_PAINT.glassDark));

/** Something flat on the floor, seen from above: `x` is east and `y` is north. */
const onFloor = (shape: THREE.Shape, segments = 12): Geo => new THREE.ShapeGeometry(shape, segments).deleteAttribute("uv").rotateX(-Math.PI / 2);

/** The ring round the table of the mirror that is picked out. */
const RING = [TABLE.reach + 0.05, TABLE.reach + 0.16] as const;
export const buildPickRing = (): Geo => part(new THREE.RingGeometry(...RING, 40).deleteAttribute("uv").rotateX(-Math.PI / 2), COURT_PAINT.shine);

/** An arrow beside the table, along the way it turns: at its right the way a clock goes, seen from above, and at its left the other way. Both point south, towards the child. It is white, to be given a colour. */
export function buildTurnArrow(way: 1 | -1): Geo {
  const [inner, outer, from, to] = [TABLE.reach + 0.33, TABLE.reach + 0.54, 0.95, -0.24];
  const middle = (inner + outer) / 2;
  const spot = (radius: number, angle: number) => new THREE.Vector2(way * Math.cos(angle) * radius, Math.sin(angle) * radius);
  const steps = Array.from({ length: 11 }, (_, i) => from + ((to - from) * i) / 10);
  return part(onFloor(new THREE.Shape([...steps.map((a) => spot(outer, a)), spot(outer + 0.14, to), spot(middle, to - 0.32), spot(inner - 0.14, to), ...steps.reverse().map((a) => spot(inner, a))])), COURT_PAINT.shine);
}

// ---------------------------------------------------------------------------
// The lantern and the hedges
// ---------------------------------------------------------------------------

/** How far before the lantern's middle its lens is: there the light sets out. */
export const LENS = 0.46;
/** Something round that lies along the way the lantern looks. */
const along = (front: number, back: number, long: number, middle: number, sides = 14, open = false) => cylinder(front, back, long, sides, open).rotateX(Math.PI / 2).translate(0, BEAM_HIGH, middle);

export function buildLantern(): Geo {
  return merge([
    part(turned([[0.44, 0], [0.44, 0.07], [0.27, 0.14], [0.1, 0.2], [0.1, 0.34]], 14), COPPER.dark),
    part(along(0.3, 0.27, 0.66, -0.07, 14, true), BRASS.mid),
    // Its back, its hoops, and the collar that opens round its lens.
    part(along(0.27, 0.13, 0.12, -0.46), COPPER.mid),
    part(ball(0.08, 0), BRASS.light, { p: [0, BEAM_HIGH, -0.56] }),
    ...[-0.32, 0.02].map((z) => part(along(0.325, 0.325, 0.07, z), COPPER.dark)),
    part(along(0.43, 0.3, 0.26, 0.34), ENAMEL.red),
    part(torus(0.4, 0.045, 14, 4), BRASS.light, { p: [0, BEAM_HIGH, LENS + 0.01] }),
    part(along(0.38, 0.38, 0.02, LENS), COURT_PAINT.lens),
    // The little chimney on its top, and the handle behind that.
    part(cylinder(0.09, 0.11, 0.16, 10), COPPER.dark, { p: [0, BEAM_HIGH + 0.36, -0.06] }),
    part(cylinder(0.05, 0.16, 0.09, 10), BRASS.light, { p: [0, BEAM_HIGH + 0.48, -0.06] }),
  ]);
}

/** A round hedge, clipped smooth, one from its middle to its edge: it is made as wide as it has to be, and always as high. */
export function buildHedge(): Geo {
  const blossoms = [[0.3, 0.62], [1.15, 0.3], [2.05, 0.7], [2.9, 0.38], [3.8, 0.66], [4.6, 0.28], [5.5, 0.55]] as const;
  return merge([
    part(turned([[1, 0], [1.02, 0.05], [1.02, 0.16], [0.95, 0.2]], 20), COPPER.mid),
    paintGradient(turned([[0.92, 0.1], [0.99, 0.3], [0.99, 0.8], [0.93, 1], [0.76, 1.14], [0.45, 1.22], [0, 1.25]], 18), LEAF.deep, LEAF.mid),
    ...blossoms.map(([angle, out], i) => part(ball(0.085, 0), i % 2 ? COURT_PAINT.petals[0] : ENAMEL.cream, { p: [Math.cos(angle) * out, out > 0.6 ? 1.16 : 1.22, Math.sin(angle) * out], s: [1, 0.7, 1] })),
  ]);
}

// ---------------------------------------------------------------------------
// The flowers
// ---------------------------------------------------------------------------

/** The tub a flower grows in, with its leaves. */
export function buildTub(): Geo {
  const reach = BEAMS.flower - 0.06;
  return merge([
    paintFaces(turned([[reach * 0.8, -0.02], [reach * 0.94, 0.22], [reach, 0.24], [reach, 0.32], [reach * 0.88, 0.32], [reach * 0.84, 0.25], [0, 0.27]], 14), (p) => (Math.hypot(p.x, p.z) < reach * 0.82 && p.y > 0.24 ? COURT_PAINT.earth : p.y > 0.23 ? COPPER.light : COPPER.mid)),
    ...Array.from({ length: 5 }, (_, i) =>
      part(ball(1, 0), i % 2 ? LEAF.mid : LEAF.light, { p: [0, 0.33, 0.44], r: [-0.22, 0, 0], s: [0.17, 0.045, 0.31] }).rotateY(0.35 + (i * Math.PI * 2) / 5),
    ),
  ]);
}

/** Where a flower's head sits on its stalk, how far from its middle its petals are hinged, and how far they lean out: in the bud a little inwards, and wide awake nearly flat. */
export const BLOOM = { high: 0.76, hinge: 0.09, shut: -0.1, wide: 1.22 } as const;
export const buildStalk = (): Geo => merge([part(rod([0, 0.2, 0], [0, BLOOM.high, 0], 0.06, 8), LEAF.mid), part(ball(0.15, 1), LEAF.deep, { p: [0, BLOOM.high - 0.09, 0], s: [1, 0.8, 1] })]);

export const PETALS = 7;
/** One petal, upright from its hinge at nothing, its inner side towards the middle of the flower (-z). It is white, to be given the flower's own colour. */
export function buildPetal(): Geo {
  const petal = ball(1, 1);
  const { position } = petal.attributes;
  // A long drop, widest in its upper half, and hollow like a spoon.
  for (let i = 0; i < position.count; i++) {
    const [x, y, z] = [position.getX(i), position.getY(i), position.getZ(i)];
    const up = (y + 1) / 2;
    position.setXYZ(i, x * (0.13 + 0.15 * up), up * 0.78, z * 0.04 + 0.13 * Math.sin(up * Math.PI) * (1 - 0.8 * x * x));
  }
  petal.computeVertexNormals();
  return paintGradient(petal, "#cdbfc6", "#ffffff");
}

/** Where a petal of the flower's head is, by its number and by how far the flower is open, from 0 to 1. The head's own middle line is upright. */
export function petalPlace(k: number, open: number, out: THREE.Matrix4): THREE.Matrix4 {
  const lean = BLOOM.shut + (BLOOM.wide - BLOOM.shut) * open;
  return out.makeRotationY((k * Math.PI * 2) / PETALS).multiply(shift.makeTranslation(0, 0, BLOOM.hinge)).multiply(tilt.makeRotationX(lean));
}
const shift = new THREE.Matrix4();
const tilt = new THREE.Matrix4();

/** The heart of a flower, with a face that looks up its middle line: asleep its eyes are shut, and awake it smiles. */
export function buildHeart(awake: boolean): Geo {
  const [half, top] = [0.32, 0.2];
  /** Something small on the round of it, a little proud of that. */
  const upon = (x: number, z: number) => top * Math.sqrt(Math.max(0, 1 - (x * x + z * z) / (half * half)));
  const { ink, cheek, heart } = COURT_PAINT;
  // A mouth or a closed eye is a bow, open towards the forehead (-z).
  const bow = (x: number, z: number, wide: number, thick: number) =>
    part(torus(wide, thick, 6, 4, Math.PI).rotateX(Math.PI / 2), ink, { p: [x, upon(x, z) + 0.008, z] });
  return merge([
    part(ball(1, 1), heart, { s: [half, top, half] }),
    ...[-1, 1].flatMap((side) => [
      awake ? part(ball(1, 1), ink, { p: [side * 0.115, upon(0.115, -0.05) + 0.004, -0.05], s: [0.045, 0.02, 0.068] }) : bow(side * 0.115, -0.05, 0.052, 0.015),
      part(disc(0.045, 8), cheek, { p: [side * 0.19, upon(0.19, 0.06) + 0.018, 0.06], r: [0.3, 0, -side * 0.62] }),
    ]),
    bow(0, awake ? 0.06 : 0.07, awake ? 0.095 : 0.04, awake ? 0.02 : 0.014),
  ]);
}
