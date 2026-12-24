/**
 * What Sky Drawing is played with, over the sea south of the airfield: the
 * numbers on their puffs of cloud, the gold ring round the one that comes next,
 * the badge that stays where a number was, and what the picture is drawn and
 * filled in with. Everything lies flat and is looked down on, the top of its
 * writing to the north. No React in here: only shapes.
 */
import * as THREE from "three";
import type { Point2 } from "@/game/world/types";
import { at, ball, disc, extrude, merge, paint, paintGradient, part } from "../../lib/geometry";
import { flatGlyph } from "../../minigames/glyphs";
import type { Geo } from "./kit";
import { MARK_FRAME, PAINT, PUFF as CLOUD } from "./palette";

// ---------------------------------------------------------------------------
// The puffs
// ---------------------------------------------------------------------------

/** A puff: half as wide and half as high as this, so thick from its middle to the number on it, and how tall and how heavy its digits are. */
export const PUFF = { halfWide: 3.9, halfHigh: 3.15, thick: 0.95, digits: 3.4, weight: 0.36 } as const;
/** The round lumps along its edge, big ones and smaller ones in turn: the big ones at the corners, behind the ends of the digits. */
const LUMPS = [1.15, 1.35] as const;
/** How flat a lump and the middle of a puff are. */
const FLAT = 0.6;

/** A number on its puff. */
export function buildPuff(n: number): Geo {
  const { halfWide, halfHigh, thick, digits, weight } = PUFF;
  const lumps = Array.from({ length: 8 }, (_, i) => {
    const radius = LUMPS[i % 2];
    const way = (i / 8) * Math.PI * 2;
    return at(ball(radius, 1), { p: [(halfWide - radius) * Math.cos(way), 0, (halfHigh - radius) * Math.sin(way)], r: [i, i * 2, 0], s: 1 });
  });
  const middle = at(ball(1, 2), { s: [halfWide - 0.8, 1.3, halfHigh - 0.75] });
  const cloud = merge([...lumps, middle].map((lump) => paint(lump, CLOUD.top))).scale(1, FLAT, 1);
  return merge([paintGradient(cloud, CLOUD.below, CLOUD.top), part(flatGlyph(String(n), digits, weight), PAINT.ink, { p: [0, thick, 0] })]);
}

/** How far the ring goes out round a puff; and how near it comes to it, and how thick it is. */
export const RING_ROUND = 0.75;
const RING = { from: 0.15, thick: 0.3, parts: 28 } as const;

/** The gold ring round the puff that comes next. */
export function buildPuffRing(): Geo {
  const oval = (grown: number) => new THREE.Path(new THREE.Path().absellipse(0, 0, PUFF.halfWide + grown, PUFF.halfHigh + grown, 0, Math.PI * 2).getPoints(RING.parts));
  const shape = new THREE.Shape(oval(RING_ROUND).getPoints().slice(1));
  shape.holes.push(new THREE.Path(oval(RING.from).getPoints().slice(1).reverse()));
  return part(extrude(shape, RING.thick, 0), MARK_FRAME.lit, { r: [-Math.PI / 2, 0, 0] });
}

// ---------------------------------------------------------------------------
// The badges
// ---------------------------------------------------------------------------

/** A badge: how big, how broad its white rim, and how tall and how heavy its digits are. */
export const BADGE = { radius: 2.1, rim: 0.26, digits: 1.75, weight: 0.2 } as const;

/** What stays where a number was that has been flown through, in the colour of the pen. */
export function buildBadge(n: number, pen: string): Geo {
  const { radius, rim, digits, weight } = BADGE;
  return merge([
    part(disc(radius, 28), PAINT.white),
    part(disc(radius - rim, 28), pen, { p: [0, 0.1, 0] }),
    part(flatGlyph(String(n), digits, weight), PAINT.white, { p: [0, 0.2, 0] }),
  ]);
}

// ---------------------------------------------------------------------------
// Lines and patches
// ---------------------------------------------------------------------------

/** A straight piece of a line, two metres wide and one long, from nothing on to the south, for every line to be made of. */
export function buildDash(): Geo {
  const flat = new THREE.PlaneGeometry(2, 1).rotateX(-Math.PI / 2).translate(0, 0, 0.5).toNonIndexed();
  flat.deleteAttribute("uv");
  return paint(flat, PAINT.white);
}

/** And a round dab as wide as that, for its ends and its bends. */
export const buildDab = (): Geo => part(disc(1, 14), PAINT.white);

/** A patch of a picture, in its colour. */
export function buildPatch(points: readonly Point2[], colour: string): Geo {
  const outline = points.map(({ x, z }) => new THREE.Vector2(x, -z));
  const position = THREE.ShapeUtils.triangulateShape(outline, []).flatMap((face) => face.flatMap((i) => [outline[i].x, 0, -outline[i].y]));
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
  geometry.computeVertexNormals();
  return part(geometry, colour);
}
