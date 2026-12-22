/**
 * Small helpers shared by the toys of every mini-game: each piece is built
 * once and kept, colours are shaded from the one colour a piece stands for,
 * the long rows of four games mark their open place alike, and the tiles
 * with a number or a letter and a spot beside it are all cut from one mould.
 */
import * as THREE from "three";
import { at, ball, cylinder, extrude, merge, paint, paintGradient, part, softBox, torus, type Vec3 } from "../lib/geometry";
import { GAME_TOYS } from "../lib/palette";
import { raisedGlyph } from "./glyphs";

/** How high the boards of the long rows are: Coral's shells, Rosie's pumpkins and Fern's growing things. */
export const ROW_HEIGHT = 0.16;

const cache = new Map<string, THREE.BufferGeometry>();

/** Builds a piece the first time it is asked for, and hands out the same one from then on. */
export function cached(key: string, build: () => THREE.BufferGeometry): THREE.BufferGeometry {
  let geometry = cache.get(key);
  if (!geometry) {
    geometry = build();
    cache.set(key, geometry);
  }
  return geometry;
}

const scratch = new THREE.Color();
const WHITE = new THREE.Color("#ffffff");
const DARK = new THREE.Color("#3a2a33");

/** A lighter or darker version of a colour: positive amounts mix in white, negative ones black. */
export function shade(color: string, amount: number): string {
  scratch.set(color);
  if (amount >= 0) scratch.lerp(WHITE, amount);
  else scratch.lerp(DARK, -amount);
  return `#${scratch.getHexString()}`;
}

/** A point of a flat picture: u to the right, v up the picture, which is away from the child once it lies flat. */
export type PicturePoint = readonly [number, number];

/** Where a point (u, v) of a flat picture lies, at height y. */
export const onPicture = (u: number, v: number, y: number): Vec3 => [u, y, -v];

/**
 * A flat cut-out lying face up with its foot at height y: an outline of a
 * picture, `thickness` thick, its edges rounded off by `bevel`. Painted.
 */
export function cutOut(
  outline: THREE.Shape | readonly PicturePoint[],
  thickness: number,
  y: number,
  color: string,
  bevel = 0,
): THREE.BufferGeometry {
  const shape = outline instanceof THREE.Shape ? outline : new THREE.Shape(outline.map(([u, v]) => new THREE.Vector2(u, v)));
  return paint(at(extrude(shape, thickness, bevel, 1), { r: [-Math.PI / 2, 0, 0], p: [0, y + bevel + thickness / 2, 0] }), color);
}

/** Centres a piece over the origin and rests it on the mat. */
export function settle(geometry: THREE.BufferGeometry): THREE.BufferGeometry {
  geometry.computeBoundingBox();
  const box = geometry.boundingBox!;
  geometry.translate(-(box.min.x + box.max.x) / 2, -box.min.y, -(box.min.z + box.max.z) / 2);
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  return geometry;
}

/**
 * The open place of a row on a board of colour `board` whose top is at `top`:
 * a darker hollow inside a dotted white ring, as wide as the piece that
 * belongs there. `ring` is how far the dots are from its middle.
 */
export function openPlace(x: number, top: number, board: string, ring = 0.24): THREE.BufferGeometry[] {
  const parts = [part(cylinder(ring, ring, 0.012, 20), shade(board, -0.3), { p: [x, top + 0.004, 0] })];
  const dots = 12;
  for (let i = 0; i < dots; i++) {
    const angle = (i / dots) * Math.PI * 2;
    parts.push(part(ball(0.03, 0), GAME_TOYS.gap, { p: [x + Math.cos(angle) * ring, top + 0.012, Math.sin(angle) * ring], s: [1, 0.5, 1] }));
  }
  return parts;
}

/** How high a tile with a number or a letter on it is, and how high its pale panel reaches. */
export const TILE_HEIGHT = 0.14;
export const PANEL_TOP = TILE_HEIGHT + 0.02;
/** The round spot on such a tile where whatever belongs to it comes to rest. */
export const PLATE_SPOT = { x: 0.36, radius: 0.3 } as const;

/**
 * A tile with a big number or letter on the left and a round spot on the right
 * for whatever belongs to it. `lift` raises the writing a little further.
 */
export function tile(color: string, sign: string, lift = 0): THREE.BufferGeometry {
  return merge([
    paintGradient(at(softBox(1.56, TILE_HEIGHT, 1.56, 0.07, 2), { p: [0, TILE_HEIGHT / 2, 0] }), shade(color, -0.18), color),
    part(softBox(1.36, 0.04, 1.36, 0.018, 1), GAME_TOYS.tilePanel, { p: [0, PANEL_TOP - 0.02, 0] }),
    part(cylinder(PLATE_SPOT.radius, PLATE_SPOT.radius, 0.015, 20), shade(color, 0.6), { p: [PLATE_SPOT.x, PANEL_TOP + 0.0075, 0] }),
    part(torus(PLATE_SPOT.radius, 0.018, 20, 4), shade(color, 0.15), { p: [PLATE_SPOT.x, PANEL_TOP + 0.012, 0], r: [Math.PI / 2, 0, 0] }),
    ...raisedGlyph(sign, 0.9, GAME_TOYS.numeral, -0.34, PANEL_TOP + lift, 0),
  ]);
}
