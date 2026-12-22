/**
 * The toys of the four games of Sparkle Reef: Otis's two places, one full of
 * water and one cut open down to the sand, and the eight things that float or
 * sink; Opal's trays of pearls in pairs and her number tiles from 2 to 10;
 * Della's race cards with fish in single file and the rosettes for their
 * places; and Polly's trays of starfish and shells with her three signs.
 * Every piece rests on y = 0. A picture lying flat has its top pointing away
 * from the child, to -z, the way the camera sees it.
 */
import * as THREE from "three";
import {
  FLOAT_THINGS,
  MORE_KINDS,
  MOST_ON_TRAY,
  PAIR_NUMBERS,
  RACE_LANES,
  RACE_PLACES,
  ROSETTE_X,
  racerX,
  stageShape,
  type FloatThing,
  type MoreKind,
} from "@/game/logic/minigames";
import {
  at,
  ball,
  box,
  cone,
  cylinder,
  disc,
  dome,
  extrude,
  faceted,
  merge,
  normalsUp,
  paint,
  paintFaces,
  paintGradient,
  part,
  rod,
  softBox,
  starShape,
  torus,
} from "../lib/geometry";
import { GAME_REEF, GAME_TOYS } from "../lib/palette";
import { flatGlyph } from "./glyphs";
import { PANEL_TOP, ROW_HEIGHT, TILE_HEIGHT, cached, cutOut, onPicture, openPlace, settle, shade, type PicturePoint } from "./pieceKit";
import { thingGeometry } from "./things";

/** A spot on the mat, or on a tray lying on it. */
interface Spot {
  x: number;
  z: number;
}

/** Where a piece comes to rest on its target, and how big it is there. */
interface Rest {
  x: number;
  y: number;
  z: number;
  scale: number;
}

/** A tile for a sign or a number: its coloured foot and the pale panel on it. */
function tileBase(color: string): THREE.BufferGeometry[] {
  return [
    paintGradient(at(softBox(1.56, TILE_HEIGHT, 1.56, 0.07, 2), { p: [0, TILE_HEIGHT / 2, 0] }), shade(color, -0.18), color),
    part(softBox(1.36, 0.04, 1.36, 0.018, 1), GAME_TOYS.tilePanel, { p: [0, PANEL_TOP - 0.02, 0] }),
  ];
}

/** The pale place on a tile where its pieces come to rest: `wide` by `deep`, with its middle `z` in front of the tile's. */
function palePlace(color: string, wide: number, deep: number, z: number): THREE.BufferGeometry[] {
  return [
    part(box(wide + 0.04, 0.006, deep + 0.04), shade(color, 0.15), { p: [0, PANEL_TOP + 0.003, z] }),
    part(box(wide, 0.006, deep), shade(color, 0.6), { p: [0, PANEL_TOP + 0.006, z] }),
  ];
}

/** Settles a thing on the mat and makes it `across` from side to side or from back to front, whichever is more. */
function sized(geometry: THREE.BufferGeometry, across: number): THREE.BufferGeometry {
  settle(geometry);
  const bounds = geometry.boundingBox!;
  const size = Math.max(bounds.max.x - bounds.min.x, bounds.max.z - bounds.min.z);
  geometry.scale(across / size, across / size, across / size);
  return settle(geometry);
}

// ---------------------------------------------------------------------------
// Otis: float or sink
// ---------------------------------------------------------------------------

const F = GAME_REEF.floating;

/**
 * Otis's two places are the same size: how far the water and the sand reach
 * from the middle, how high the water stands in both, and how high the sand
 * lies in the one that is cut open.
 */
export const FLOAT_PLACE = { radius: 0.74, water: 0.42, sand: 0.12 } as const;
/** The round tray both places stand on. */
const FLOAT_TRAY = { radius: 0.8, height: 0.06 };
/**
 * The water that is left standing behind the sand: a piece of a ring, from
 * `inner` out to the edge of the place, reaching this far round to either
 * side of straight back. In front of it a child sees the sand.
 */
const WATER_WALL = { inner: 0.62, reach: (64 * Math.PI) / 180, steps: 16 };

/** The outline of a piece of a ring round the back of a place, seen from above. */
function ringPiece(inner: number, outer: number, reach: number, steps: number): PicturePoint[] {
  const along = (radius: number, i: number): PicturePoint => {
    const angle = Math.PI / 2 - reach + (i / steps) * reach * 2;
    return [Math.cos(angle) * radius, Math.sin(angle) * radius];
  };
  const points: PicturePoint[] = [];
  for (let i = 0; i <= steps; i++) points.push(along(outer, i));
  for (let i = steps; i >= 0; i--) points.push(along(inner, i));
  return points;
}

/** A ripple on the water or a mark in the sand: a piece of a thin ring lying flat, its middle at (x, z), opening the way `turn` says. */
function ripple(x: number, y: number, z: number, radius: number, arc: number, turn: number, color: string, thick = 0.009): THREE.BufferGeometry {
  return part(torus(radius, thick, 12, 4, arc), color, { p: [x, y, z], r: [Math.PI / 2, 0, turn], s: [1, 1, 0.5] });
}

/** The tray under a place. */
function floatTray(): THREE.BufferGeometry[] {
  return [
    paintGradient(
      at(cylinder(FLOAT_TRAY.radius, FLOAT_TRAY.radius, FLOAT_TRAY.height, 36), { p: [0, FLOAT_TRAY.height / 2, 0] }),
      shade(F.tray, -0.22),
      F.tray,
    ),
    part(torus(FLOAT_TRAY.radius - 0.03, 0.028, 36, 6), F.trayRim, { p: [0, FLOAT_TRAY.height, 0], r: [Math.PI / 2, 0, 0] }),
  ];
}

/** The place where things float: water to the brim, with ripples on it. Things rest on top. */
function afloatParts(): THREE.BufferGeometry[] {
  const { radius, water } = FLOAT_PLACE;
  const deep = water - FLOAT_TRAY.height;
  return [
    ...floatTray(),
    paintGradient(at(cylinder(radius, radius, deep, 36), { p: [0, FLOAT_TRAY.height + deep / 2, 0] }), F.waterDeep, F.water),
    part(disc(radius - 0.02, 36), F.waterTop, { p: [0, water + 0.001, 0] }),
    part(torus(radius - 0.012, 0.016, 36, 6), F.foam, { p: [0, water - 0.004, 0], r: [Math.PI / 2, 0, 0] }),
    ripple(-0.02, water + 0.003, 0.02, 0.6, Math.PI * 0.5, 0.5, F.ripple),
    ripple(0.03, water + 0.003, -0.02, 0.6, Math.PI * 0.42, 3.5, F.ripple),
    ripple(0, water + 0.003, 0, 0.36, Math.PI * 0.55, 2.2, F.ripple),
    ripple(0, water + 0.003, 0, 0.36, Math.PI * 0.4, 5.2, F.ripple),
  ];
}

/**
 * The place where things sink: the same water, cut open in front so that the
 * sand at the bottom shows. What is left of the water stands round the back,
 * as high as in the other place. Things rest on the sand.
 */
function sunkParts(): THREE.BufferGeometry[] {
  const { radius, water, sand } = FLOAT_PLACE;
  const bed = sand - FLOAT_TRAY.height;
  const high = water - sand;
  const wall = new THREE.Shape(ringPiece(WATER_WALL.inner, radius, WATER_WALL.reach, WATER_WALL.steps).map(([u, v]) => new THREE.Vector2(u, v)));
  return [
    ...floatTray(),
    paintGradient(at(cylinder(radius, radius, bed, 36), { p: [0, FLOAT_TRAY.height + bed / 2, 0] }), F.sandShade, F.sand),
    paintGradient(at(extrude(wall, high, 0, 1), { r: [-Math.PI / 2, 0, 0], p: [0, sand + high / 2, 0] }), F.waterDeep, F.water),
    cutOut(ringPiece(WATER_WALL.inner + 0.012, radius - 0.012, WATER_WALL.reach - 0.02, WATER_WALL.steps), 0.004, water - 0.003, F.waterTop),
    // Marks the water left in the sand, and a few pebbles, all out of the way of what comes to lie here.
    ripple(-0.05, sand + 0.004, 0.52, 0.3, Math.PI * 0.5, 3.9, F.sandMark),
    ripple(0.12, sand + 0.004, 0.34, 0.5, Math.PI * 0.2, 4.4, F.sandMark),
    ripple(-0.34, sand + 0.004, -0.5, 0.2, Math.PI * 0.6, 0.6, F.sandMark),
    part(ball(0.04, 1), F.pebble, { p: [-0.62, sand + 0.012, 0.22], s: [1.2, 0.6, 1] }),
    part(ball(0.03, 1), F.pebble, { p: [-0.55, sand + 0.01, 0.34], s: [1, 0.6, 1.2] }),
    part(ball(0.035, 1), F.pebble, { p: [0.64, sand + 0.012, 0.08], s: [1, 0.6, 1.3] }),
  ];
}

/** One of Otis's two places: where things float, or where they sink. */
export function floatPlaceGeometry(kind: string): THREE.BufferGeometry {
  const sinks = kind === "sinks";
  return cached(`reef-place-${sinks ? "sinks" : "floats"}`, () => merge(sinks ? sunkParts() : afloatParts()));
}

/**
 * How Otis's things share a place. One has it to itself. Two lie side by
 * side. Three or four are smaller, two behind and the rest in front: on the
 * water in the middle, on the sand a little forward, clear of the water that
 * stands behind it.
 */
const FLOAT_REST = {
  lift: 0.006,
  alone: 0.8,
  pair: { x: 0.34, scale: 0.62 },
  crowd: { x: 0.3, scale: 0.5 },
  rows: { floats: [-0.25, 0.25], sinks: [-0.17, 0.31] },
} as const;

/** Where a thing comes to rest in its place: `slot` things are there already, and `sharing` will be in the end. */
export function floatRest(kind: string, slot: number, sharing: number): Rest {
  const sinks = kind === "sinks";
  const y = (sinks ? FLOAT_PLACE.sand : FLOAT_PLACE.water) + FLOAT_REST.lift;
  const [back, front] = sinks ? FLOAT_REST.rows.sinks : FLOAT_REST.rows.floats;
  const middle = (back + front) / 2;
  const side = slot % 2 === 0 ? -1 : 1;
  if (sharing <= 1) return { x: 0, y, z: middle, scale: FLOAT_REST.alone };
  if (sharing === 2) return { x: side * FLOAT_REST.pair.x, y, z: middle, scale: FLOAT_REST.pair.scale };
  const place = slot % 4;
  const behind = place < 2;
  // A third thing has the front to itself, and lies in the middle of it.
  const lone = !behind && sharing === 3;
  return { x: lone ? 0 : side * FLOAT_REST.crowd.x, y, z: behind ? back : front, scale: FLOAT_REST.crowd.scale };
}

const THINGS = F.things;

/** A beach ball in six wedges, tipped so that the child sees them meet. */
function beachBall(): THREE.BufferGeometry[] {
  const c = THINGS.ball;
  const radius = 0.42;
  const wedges = [c.red, c.white, c.blue, c.white, c.yellow, c.white];
  const round = new THREE.SphereGeometry(radius, 24, 12);
  round.deleteAttribute("uv");
  const skin = paintFaces(round, (middle) => {
    const turn = (Math.atan2(middle.z, middle.x) + Math.PI) / (Math.PI * 2);
    return wedges[Math.min(wedges.length - 1, Math.floor(turn * wedges.length))];
  });
  const cap = (y: number) => part(ball(0.085, 1), c.cap, { p: [0, y, 0], s: [1, 0.3, 1] });
  return [skin, cap(radius - 0.012), cap(-radius + 0.012)].map((piece) => at(piece, { r: [0.65, 0, 0.12], p: [0, radius, 0] }));
}

/** A rubber duck, seen from the side, beak to the right. */
function rubberDuck(): THREE.BufferGeometry[] {
  const c = THINGS.duck;
  const wing = (z: number) => part(ball(0.15, 1), c.wing, { p: [-0.07, 0.26, z], r: [0, 0, 0.3], s: [1.3, 0.75, 0.32] });
  const eye = (z: number) => part(ball(0.034, 1), c.eye, { p: [0.3, 0.57, z] });
  return [
    paintGradient(at(ball(0.27, 2), { p: [-0.03, 0.215, 0], s: [1.25, 0.8, 1] }), c.shade, c.body),
    // Its tail, turned up.
    part(cone(0.1, 0.22, 8), c.body, { p: [-0.33, 0.33, 0], r: [0, 0, 0.95], s: [1, 1, 0.8] }),
    wing(0.24),
    wing(-0.24),
    part(ball(0.185, 2), c.body, { p: [0.2, 0.5, 0] }),
    part(ball(0.1, 1), c.beak, { p: [0.4, 0.47, 0], s: [1.05, 0.42, 0.95] }),
    eye(0.14),
    eye(-0.14),
    part(ball(0.04, 1), c.cheek, { p: [0.27, 0.45, 0.16], s: [1, 0.8, 0.4] }),
  ];
}

/**
 * A flat piece of cloth standing in the plane that faces the child. It is lit
 * like the mat it stands on, so that a white sail is white from above too.
 */
function cloth(points: readonly PicturePoint[], color: string, thick = 0.02): THREE.BufferGeometry {
  const shape = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
  return paint(normalsUp(extrude(shape, thick, 0.005, 1)), color);
}

/** A toy boat with two sails, seen from the side, bow to the right. */
function toyBoat(): THREE.BufferGeometry[] {
  const c = THINGS.boat;
  const mast = 0.74;
  return [
    // The hull is a bowl with its flat side up.
    paintGradient(at(dome(0.5, 18, 5), { r: [Math.PI, 0, 0], s: [0.9, 0.46, 0.42] }), c.hullShade, c.hull),
    part(cylinder(0.5, 0.5, 0.02, 18), c.deck, { p: [0, 0.008, 0], s: [0.8, 1, 0.34] }),
    part(cylinder(0.02, 0.026, mast, 6), c.mast, { p: [0.02, mast / 2, 0] }),
    cloth(
      [
        [-0.02, 0.1],
        [-0.02, 0.66],
        [-0.37, 0.1],
      ],
      c.sail,
    ),
    cloth(
      [
        [-0.02, 0.2],
        [-0.02, 0.29],
        [-0.25, 0.29],
        [-0.307, 0.2],
      ],
      c.stripe,
      0.03,
    ),
    cloth(
      [
        [0.065, 0.12],
        [0.065, 0.56],
        [0.34, 0.12],
      ],
      c.sail,
    ),
    cloth(
      [
        [0.04, mast],
        [0.04, mast - 0.1],
        [0.18, mast - 0.05],
      ],
      c.flag,
    ),
  ];
}

/** A grey rock with flat sides, and a small one leaning on it. */
function rock(): THREE.BufferGeometry[] {
  const c = THINGS.rock;
  const lump = (radius: number, p: [number, number, number], s: [number, number, number], seed: number, low: string, high: string) => {
    const stone = ball(radius, 1);
    const positions = stone.attributes.position;
    // Every corner is pushed in or out a little, the same way each time.
    for (let i = 0; i < positions.count; i++) {
      const k = 1 + 0.13 * Math.sin(i * 12.9898 + seed * 4.1);
      positions.setXYZ(i, positions.getX(i) * k, positions.getY(i) * k, positions.getZ(i) * k);
    }
    return paintGradient(faceted(at(stone, { p, s })), low, high);
  };
  return [
    lump(0.4, [0, 0.27, 0], [1.05, 0.68, 0.86], 1, c.shade, c.stone),
    lump(0.19, [0.33, 0.13, 0.2], [1, 0.7, 1], 3, c.stone, c.speck),
  ];
}

/** An iron anchor lying flat, its ring away from the child. */
function anchor(): THREE.BufferGeometry[] {
  const c = THINGS.anchor;
  const y = 0.05;
  const iron = 0.045;
  const bar = (from: PicturePoint, to: PicturePoint, radius: number) =>
    part(rod(onPicture(from[0], from[1], y), onPicture(to[0], to[1], y), radius, 8), c.iron);
  const knob = (u: number, v: number, radius: number, color: string) => part(ball(radius, 1), color, { p: onPicture(u, v, y) });
  /** The pointed end of an arm, pointing up the picture and a little outward. */
  const fluke = (side: number) =>
    part(cone(0.1, 0.24, 4), c.shade, { p: onPicture(side * 0.315, 0.0, y), r: [-Math.PI / 2, 0, -side * 0.3], s: [1, 1, 0.5] });
  return [
    part(torus(0.078, 0.028, 14, 6), c.ring, { p: onPicture(0, 0.41, y), r: [Math.PI / 2, 0, 0] }),
    bar([0, 0.34], [0, -0.37], iron),
    bar([-0.21, 0.2], [0.21, 0.2], 0.036),
    knob(-0.21, 0.2, 0.052, c.shade),
    knob(0.21, 0.2, 0.052, c.shade),
    // Its two arms: half a ring, open towards the top.
    part(torus(0.3, iron, 18, 8, Math.PI), c.iron, { p: onPicture(0, -0.08, y), r: [Math.PI / 2, 0, 0] }),
    knob(0, -0.38, 0.06, c.iron),
    fluke(-1),
    fluke(1),
  ];
}

/** A golden key lying flat, its teeth towards the child. */
function key(): THREE.BufferGeometry[] {
  const c = THINGS.key;
  const y = 0.045;
  return [
    part(torus(0.15, 0.05, 18, 8), c.gold, { p: [-0.3, y, 0], r: [Math.PI / 2, 0, 0], s: [1, 1, 0.85] }),
    part(rod([-0.15, y, 0], [0.42, y, 0], 0.044, 8), c.gold),
    part(ball(0.05, 1), c.gold, { p: [0.42, y, 0] }),
    part(softBox(0.09, 0.07, 0.17, 0.02, 1), c.shade, { p: [0.36, 0.04, 0.1] }),
    part(softBox(0.075, 0.07, 0.12, 0.02, 1), c.shade, { p: [0.23, 0.04, 0.075] }),
    part(ball(0.03, 1), c.shine, { p: [-0.38, y + 0.04, -0.09], s: [1.4, 0.4, 0.8] }),
  ];
}

/** A gold coin lying flat, with a star on it. */
function coin(): THREE.BufferGeometry[] {
  const c = THINGS.coin;
  const thick = 0.07;
  return [
    paintGradient(at(cylinder(0.38, 0.38, thick, 28), { p: [0, thick / 2, 0] }), c.shade, c.gold),
    part(torus(0.345, 0.03, 28, 6), c.rim, { p: [0, thick, 0], r: [Math.PI / 2, 0, 0], s: [1, 1, 0.6] }),
    cutOut(starShape(0.19, 0.088, 5), 0.014, thick - 0.004, c.star, 0.008),
  ];
}

/** How far across each thing is. They are all about as big, so that size does not say which of them float. */
const THING_SIZE: Record<FloatThing, number> = { ball: 0.84, duck: 0.88, boat: 0.9, leaf: 0.9, rock: 0.86, anchor: 0.9, key: 0.88, coin: 0.78 };

const thingBuilders: Record<FloatThing, () => THREE.BufferGeometry> = {
  ball: () => merge(beachBall()),
  duck: () => merge(rubberDuck()),
  boat: () => merge(toyBoat()),
  // The maple leaf of Sadie's letter game: a copy, so that this one can be sized for Otis.
  leaf: () => thingGeometry("leaf").clone(),
  rock: () => merge(rock()),
  anchor: () => merge(anchor()),
  key: () => merge(key()),
  coin: () => merge(coin()),
};

const isFloatThing = (name: string): name is FloatThing => name in FLOAT_THINGS;

/** One of Otis's eight things, ready to be picked up. */
export function floatThingGeometry(name: string): THREE.BufferGeometry {
  const thing: FloatThing = isFloatThing(name) ? name : "ball";
  return cached(`reef-thing-${thing}`, () => sized(thingBuilders[thing](), THING_SIZE[thing]));
}

/** The colour of the sparkles when a thing finds its place: the blue of the water, or the yellow of the sand. */
export function floatColor(kind: string): string {
  return kind === "sinks" ? F.sand : F.water;
}

// ---------------------------------------------------------------------------
// Opal: counting in twos
// ---------------------------------------------------------------------------

const W = GAME_REEF.twos;

/**
 * One of Opal's trays: how big it is, how many pods it has, how far it is
 * from one pod to the next, how big a pearl is, and how far apart the two
 * pearls of a pair lie. The mat keeps this much room for each tray.
 */
export const PEARL_TRAY = { width: 1.3, depth: 0.56, height: 0.07, pods: 5, pitch: 0.24, pearl: 0.085, apart: 0.18 } as const;
/** How far a pod reaches from its middle, to the side and to the back and front. */
const POD = { wide: 0.106, deep: 0.206 };

/**
 * Where the two pearls of a pair lie on their tray: one behind the other, in
 * the pod that is `pair` places from the left. The far one comes first.
 */
export function pearlSpots(pair: number): readonly [Spot, Spot] {
  const x = (pair - (PEARL_TRAY.pods - 1) / 2) * PEARL_TRAY.pitch;
  return [
    { x, z: -PEARL_TRAY.apart / 2 },
    { x, z: PEARL_TRAY.apart / 2 },
  ];
}

/** How many pairs a tray shows: a whole number from one to a full tray. */
function pairCount(shown: string): number {
  const count = Math.floor(Number(shown));
  return Number.isFinite(count) ? Math.max(1, Math.min(PEARL_TRAY.pods, count)) : 1;
}

/**
 * A tray lined with dark velvet, with five pods side by side. Each pod holds
 * two pearls, one behind the other, and the pods fill up from the left: so
 * many pairs, to be counted two, four, six.
 */
export function pearlTrayGeometry(pairs: string): THREE.BufferGeometry {
  const count = pairCount(pairs);
  return cached(`reef-pearls-${count}`, () => {
    const top = PEARL_TRAY.height;
    const parts: THREE.BufferGeometry[] = [
      paintGradient(at(softBox(PEARL_TRAY.width, top, PEARL_TRAY.depth, 0.06, 2), { p: [0, top / 2, 0] }), W.trayEdge, W.tray),
    ];
    for (let pod = 0; pod < PEARL_TRAY.pods; pod++) {
      parts.push(part(disc(1, 18), W.pod, { p: [pearlSpots(pod)[0].x, top + 0.003, 0], s: [POD.wide, 1, POD.deep] }));
    }
    for (let pair = 0; pair < count; pair++) {
      for (const spot of pearlSpots(pair)) {
        const y = top + PEARL_TRAY.pearl * 0.88;
        parts.push(
          part(ball(PEARL_TRAY.pearl, 2), W.pearl, { p: [spot.x, y, spot.z] }),
          // A glint of light on every pearl, towards the child.
          part(ball(0.02, 0), W.pearlShine, { p: [spot.x - 0.026, y + 0.058, spot.z + 0.03], s: [1, 0.5, 1] }),
        );
      }
    }
    return merge(parts);
  });
}

const isPairNumber = (kind: string) => (PAIR_NUMBERS as readonly string[]).includes(kind);

/** Where the number is written on one of Opal's tiles: across the far half, with room between the two numerals of a ten. */
const PAIR_WRITING = { z: -0.375, size: 0.46, weight: 0.04, space: 0.24 };
/** The pale place in front of the number where its tray comes to rest, and how big the tray is there. */
const PEARL_PLACE = { z: 0.31, scale: 0.85, margin: 0.014 };
/** A tray of pearls shrinks a little to lie on the pale place of its number tile. */
export const PEARL_TRAY_REST = { y: PANEL_TOP + 0.012, z: PEARL_PLACE.z, scale: PEARL_PLACE.scale } as const;

/**
 * A tile with 2, 4, 6, 8 or 10 across its far half, and a pale place in front
 * of it for the tray with that many pearls. Every tile is the same colour:
 * only the number tells them apart.
 */
export function pairTileGeometry(kind: string): THREE.BufferGeometry {
  const number = isPairNumber(kind) ? kind : PAIR_NUMBERS[0];
  return cached(`reef-pair-tile-${number}`, () =>
    merge([
      ...tileBase(W.tile),
      ...palePlace(
        W.tile,
        PEARL_TRAY.width * PEARL_PLACE.scale + PEARL_PLACE.margin * 2,
        PEARL_TRAY.depth * PEARL_PLACE.scale + PEARL_PLACE.margin * 2,
        PEARL_PLACE.z,
      ),
      part(flatGlyph(number, PAIR_WRITING.size, PAIR_WRITING.weight, PAIR_WRITING.space), GAME_TOYS.numeral, {
        p: [0, PANEL_TOP + 0.002, PAIR_WRITING.z],
      }),
    ]),
  );
}

/** The colour of Opal's tiles, and of the sparkles on them. */
export const PAIR_TILE_COLOR: string = W.tile;

// ---------------------------------------------------------------------------
// Della: first, second, third
// ---------------------------------------------------------------------------

const O = GAME_REEF.ordinals;

/** A fish on a race card: how long it is from nose to tail, how wide, and how thick it lies on the card. */
export const RACE_FISH = { length: 0.28, width: 0.13, thick: 0.05 } as const;
/** How far the dots round the rosette's place are from its middle: the place is at the end of the card, and smaller than in other rows. */
const ROSETTE_RING = 0.2;
/** The chequered line the fish swim towards, and the flag that stands behind it. */
const FINISH = { x: -1, square: 0.05, rows: 6, pole: { x: -1.125, z: -0.21, height: 0.38 } };

const isPlace = (kind: string) => (RACE_PLACES as readonly string[]).includes(kind);

/** One fish lying on a card at x, its nose to the left, where the finish is. */
function racer(x: number, top: number, color: string): THREE.BufferGeometry[] {
  const half = RACE_FISH.length / 2;
  const body = RACE_FISH.length * 0.73;
  const tail = cutOut(
    [
      [half - 0.095, 0],
      [half, RACE_FISH.width * 0.46],
      [half, -RACE_FISH.width * 0.46],
    ],
    0.016,
    top + 0.012,
    color,
  );
  return [
    part(ball(0.5, 1), color, { p: [x - half + body / 2, top + RACE_FISH.thick * 0.5, 0], s: [body, RACE_FISH.thick, RACE_FISH.width] }),
    at(tail, { p: [x, 0, 0] }),
    part(ball(0.024, 0), O.eyeWhite, { p: [x - half * 0.6, top + RACE_FISH.thick * 0.86, -0.02], s: [1, 0.5, 1] }),
    part(ball(0.014, 0), O.eye, { p: [x - half * 0.63, top + RACE_FISH.thick * 0.86 + 0.008, -0.02], s: [1, 0.5, 1] }),
  ];
}

/** The finish: two rows of light and dark squares across the card, and a little chequered flag on a pole behind them. */
function finish(top: number): THREE.BufferGeometry[] {
  const { x, square, rows, pole } = FINISH;
  const parts: THREE.BufferGeometry[] = [];
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < 2; column++) {
      const dark = (row + column) % 2 === 0;
      parts.push(
        part(box(square, 0.006, square), dark ? O.flagDark : O.flagLight, {
          p: [x + (column - 0.5) * square, top + 0.003, (row - (rows - 1) / 2) * square],
        }),
      );
    }
  }
  parts.push(
    part(cylinder(0.013, 0.016, pole.height, 6), O.pole, { p: [pole.x, top + pole.height / 2, pole.z] }),
    part(ball(0.024, 0), O.pole, { p: [pole.x, top + pole.height + 0.012, pole.z] }),
  );
  // The cloth flies from the pole towards the fish: three squares long and two high.
  const cloth = 0.058;
  for (let row = 0; row < 2; row++) {
    for (let column = 0; column < 3; column++) {
      const dark = (row + column) % 2 === 0;
      parts.push(
        part(box(cloth, cloth, 0.012), dark ? O.flagDark : O.flagLight, {
          p: [pole.x + 0.013 + (column + 0.5) * cloth, top + pole.height - (row + 0.5) * cloth, pole.z],
        }),
      );
    }
  }
  return parts;
}

/** How many fish swim on a card: a whole number, at least enough for the place the card asks about. */
function racerCount(racers: string, place: number): number {
  const count = Math.floor(Number(racers));
  return Math.max(place, Math.min(RACE_LANES, Number.isFinite(count) ? count : RACE_LANES));
}

/**
 * A card of pale water with a race on it. The finish is at the left end, and
 * the fish swim towards it in single file: the first on the left, where
 * counting starts. The fish in the place `place` is orange, the others are
 * blue. At the right end a dotted ring waits for the rosette.
 */
export function raceCardGeometry(place: string, racers: string): THREE.BufferGeometry {
  const orange = isPlace(place) ? Number(place) : 1;
  const count = racerCount(racers, orange);
  return cached(`reef-race-${count}-${orange}`, () => {
    const board = stageShape("ordinals");
    const top = ROW_HEIGHT;
    const from = racerX(1) - RACE_FISH.length * 0.7;
    const to = racerX(RACE_LANES) + RACE_FISH.length * 0.6;
    const lane = (z: number) => part(box(to - from, 0.004, 0.012), O.lane, { p: [(from + to) / 2, top + 0.002, z] });
    const parts: THREE.BufferGeometry[] = [
      paintGradient(at(softBox(board.targetWidth, ROW_HEIGHT, board.targetDepth, 0.07, 2), { p: [0, ROW_HEIGHT / 2, 0] }), O.boardEdge, O.board),
      lane(-0.13),
      lane(0.13),
      ...finish(top),
      ...openPlace(ROSETTE_X, top, O.board, ROSETTE_RING),
    ];
    for (let fish = 1; fish <= count; fish++) parts.push(...racer(racerX(fish), top, fish === orange ? O.racer : O.fish));
    return merge(parts);
  });
}

/** A rosette: how far its frilled edge reaches, and how big the pale face with the number is. */
const ROSETTE = { reach: 0.36, frills: 12, body: 0.29, face: 0.215, height: 0.04 };
/** How tall the number on a rosette is, and half the width of its strokes. */
const ROSETTE_WRITING = { size: 0.27, weight: 0.034 };
/** A rosette shrinks to lie in the ring at the end of its card. */
export const ROSETTE_REST = { y: ROW_HEIGHT + 0.008, scale: (ROSETTE_RING - 0.002) / ROSETTE.reach } as const;

/** One of the two ribbons that hang from a rosette, towards the child: a strip with a notch cut in its end. */
function ribbon(side: number): THREE.BufferGeometry {
  const points: PicturePoint[] = [
    [-0.137, -0.181],
    [-0.003, -0.219],
    [-0.103, -0.579],
    [-0.151, -0.493],
    [-0.237, -0.541],
  ];
  return cutOut(
    points.map(([u, v]): PicturePoint => [u * side, v]),
    0.012,
    0.004,
    O.ribbon,
  );
}

/**
 * A rosette for a place in the race: a frilled badge with the number of the
 * place on its pale face, and two ribbons. Every rosette is the same colour:
 * only the number tells them apart.
 */
export function rosetteGeometry(kind: string): THREE.BufferGeometry {
  const place = isPlace(kind) ? kind : RACE_PLACES[0];
  return cached(`reef-rosette-${place}`, () => {
    const frill = ROSETTE.reach - ROSETTE.body + 0.015;
    const parts: THREE.BufferGeometry[] = [ribbon(-1), ribbon(1)];
    for (let i = 0; i < ROSETTE.frills; i++) {
      const angle = (i / ROSETTE.frills) * Math.PI * 2;
      const ring = ROSETTE.reach - frill;
      parts.push(part(cylinder(frill, frill, 0.03, 12), O.rosette, { p: [Math.cos(angle) * ring, 0.015, Math.sin(angle) * ring] }));
    }
    parts.push(
      paintGradient(at(cylinder(ROSETTE.body, ROSETTE.body, ROSETTE.height, 28), { p: [0, ROSETTE.height / 2, 0] }), O.rosetteShade, O.rosette),
      part(cylinder(ROSETTE.face, ROSETTE.face, 0.012, 28), O.face, { p: [0, ROSETTE.height + 0.006, 0] }),
      part(flatGlyph(place, ROSETTE_WRITING.size, ROSETTE_WRITING.weight), GAME_TOYS.numeral, { p: [0, ROSETTE.height + 0.0135, 0] }),
    );
    return merge(parts);
  });
}

/** The colour of the rosettes, and of the sparkles when one finds its card. */
export const ROSETTE_COLOR: string = O.rosette;

// ---------------------------------------------------------------------------
// Polly: which has more
// ---------------------------------------------------------------------------

const C = GAME_REEF.comparing;

/**
 * One of Polly's trays: how big it is, how far a starfish or a shell on it
 * reaches from its middle, and how they are laid out: three side by side in
 * each of two rows, in either half of the tray.
 */
export const HEAP_TRAY = { width: 1.3, depth: 0.54, height: 0.07, thing: 0.085, columns: 3, pitch: { x: 0.195, z: 0.22 }, middle: 0.3125 } as const;

/**
 * Where the i-th thing of a heap lies on its tray: the starfish in the left
 * half (side -1), the shells in the right (side 1). Both heaps fill up the
 * same way, the far row first and from the left, so that a child can match
 * them one to one.
 */
export function heapSpot(i: number, side: -1 | 1): Spot {
  const column = i % HEAP_TRAY.columns;
  const row = Math.floor(i / HEAP_TRAY.columns);
  return {
    x: side * HEAP_TRAY.middle + (column - (HEAP_TRAY.columns - 1) / 2) * HEAP_TRAY.pitch.x,
    z: (row - 0.5) * HEAP_TRAY.pitch.z,
  };
}

/** How many there are of one thing on a tray: a whole number from one to as many as fit. */
function heapCount(shown: string): number {
  const count = Math.floor(Number(shown));
  return Number.isFinite(count) ? Math.max(1, Math.min(MOST_ON_TRAY, count)) : 1;
}

/** A starfish lying at a spot, reaching `reach` from its middle, its foot at height y. A big one is drawn finer. */
function starfish(spot: Spot, y: number, reach: number, big: boolean): THREE.BufferGeometry[] {
  const bevel = big ? 0.014 : 0.008;
  const thick = big ? 0.022 : 0.016;
  const outer = reach - bevel;
  const top = y + thick + bevel * 2;
  const dot = (u: number, v: number, radius: number) =>
    part(disc(radius, big ? 10 : 6), C.starfishDot, { p: [spot.x + u, top + 0.0012, spot.z - v] });
  const parts = [at(cutOut(starShape(outer, outer * 0.5, 5), thick, y, C.starfish, bevel), { p: [spot.x, 0, spot.z] }), dot(0, 0, outer * 0.14)];
  for (let arm = 0; arm < 5; arm++) {
    const angle = Math.PI / 2 + (arm / 5) * Math.PI * 2;
    parts.push(dot(Math.cos(angle) * outer * 0.52, Math.sin(angle) * outer * 0.52, outer * 0.1));
    if (big) parts.push(dot(Math.cos(angle) * outer * 0.3, Math.sin(angle) * outer * 0.3, outer * 0.085));
  }
  return parts;
}

/** How far to either side of straight up the picture the five ribs of a scallop shell fan out from its hinge. */
const SHELL_RIBS: readonly number[] = [-0.92, -0.46, 0, 0.46, 0.92];

/**
 * A scallop shell lying at a spot, reaching `reach` from its middle, its foot
 * at height y: a low round back with five ribs that fan out from the hinge,
 * which is towards the child. A big one is drawn finer.
 */
function scallop(spot: Spot, y: number, reach: number, big: boolean): THREE.BufferGeometry[] {
  const round = reach * 0.94;
  const high = reach * 0.34;
  const hinge = { x: spot.x, z: spot.z + round };
  const parts = [
    part(dome(1, big ? 20 : 10, big ? 5 : 3), C.shell, { p: [spot.x, y, spot.z], s: [round, high, round] }),
    part(box(round * 0.62, high * 0.7, round * 0.3), C.shellRib, { p: [hinge.x, y + high * 0.35, hinge.z - round * 0.06] }),
  ];
  for (const lean of SHELL_RIBS) {
    // A rib runs from the hinge straight across the shell. Its top follows the round back, a little proud of it.
    const half = Math.cos(lean) * round;
    parts.push(
      part(ball(1, big ? 2 : 0), C.shellRib, {
        p: [hinge.x + Math.sin(lean) * half, y, hinge.z - Math.cos(lean) * half],
        r: [0, -lean, 0],
        s: [round * 0.075, Math.cos(lean) * high * 1.14, half * 1.05],
      }),
    );
  }
  return parts;
}

/**
 * A tray with two pale fields: so many starfish on the left, and so many
 * shells on the right. Which are there more of?
 */
export function heapTrayGeometry(starfishShown: string, shellsShown: string): THREE.BufferGeometry {
  const counts = [heapCount(starfishShown), heapCount(shellsShown)];
  return cached(`reef-heaps-${counts.join("-")}`, () => {
    const top = HEAP_TRAY.height;
    const field = { wide: HEAP_TRAY.middle * 2 - 0.04, deep: HEAP_TRAY.depth - 0.08 };
    const parts: THREE.BufferGeometry[] = [
      paintGradient(at(softBox(HEAP_TRAY.width, top, HEAP_TRAY.depth, 0.06, 2), { p: [0, top / 2, 0] }), C.trayEdge, C.tray),
      part(box(field.wide, 0.008, field.deep), C.floor, { p: [-HEAP_TRAY.middle, top + 0.002, 0] }),
      part(box(field.wide, 0.008, field.deep), C.floor, { p: [HEAP_TRAY.middle, top + 0.002, 0] }),
    ];
    for (let i = 0; i < counts[0]; i++) parts.push(...starfish(heapSpot(i, -1), top + 0.006, HEAP_TRAY.thing - 0.004, false));
    for (let i = 0; i < counts[1]; i++) parts.push(...scallop(heapSpot(i, 1), top + 0.006, HEAP_TRAY.thing - 0.004, false));
    return merge(parts);
  });
}

const isMoreKind = (kind: string): kind is MoreKind => (MORE_KINDS as readonly string[]).includes(kind);

/** The picture on a sign: in the middle of the far half of its tile, reaching this far. */
const SIGN_PICTURE = { z: -0.4, reach: 0.235 };
/** The two lines that say "just as many": how long and how thick they are, and how far apart. */
const SAME_LINES = { long: 0.5, thick: 0.075, apart: 0.165 };
/**
 * The pale place in front of the picture where the trays for a sign come to
 * rest: how big a tray is there, and where the far one and the near one lie.
 */
const HEAP_PLACE = { scale: 0.66, z: [0.076, 0.452], margin: 0.012 } as const;

/** Where a tray comes to rest on its sign: the first behind, the second in front of it. One alone lies between the two. */
export function heapTrayRest(slot: number, sharing: number): Rest {
  const [far, near] = HEAP_PLACE.z;
  const z = sharing <= 1 ? (far + near) / 2 : slot % 2 === 0 ? far : near;
  return { x: 0, y: PANEL_TOP + 0.012, z, scale: HEAP_PLACE.scale };
}

/**
 * The tile of one of Polly's signs: a big starfish for "more starfish", a big
 * shell for "more shells", or two lines of the same length for "just as
 * many". In front of the picture is a pale place for two trays.
 */
export function moreSignGeometry(kind: string): THREE.BufferGeometry {
  const sign: MoreKind = isMoreKind(kind) ? kind : "same";
  return cached(`reef-sign-${sign}`, () => {
    const y = PANEL_TOP + 0.002;
    const [far, near] = HEAP_PLACE.z;
    const deep = HEAP_TRAY.depth * HEAP_PLACE.scale;
    const spot = { x: 0, z: SIGN_PICTURE.z };
    const picture =
      sign === "starfish"
        ? starfish(spot, y, SIGN_PICTURE.reach, true)
        : sign === "shells"
          ? scallop(spot, y, SIGN_PICTURE.reach, true)
          : [-1, 1].map((side) =>
              part(softBox(SAME_LINES.long, 0.024, SAME_LINES.thick, 0.012, 1), GAME_TOYS.numeral, {
                p: [0, y + 0.012, SIGN_PICTURE.z + (side * SAME_LINES.apart) / 2],
              }),
            );
    return merge([
      ...tileBase(C.tile),
      ...palePlace(C.tile, HEAP_TRAY.width * HEAP_PLACE.scale + HEAP_PLACE.margin * 2, near - far + deep + HEAP_PLACE.margin * 2, (far + near) / 2),
      ...picture,
    ]);
  });
}

/** The colour of the sparkles when a tray finds its sign: that of what there is more of, or of the tile for "just as many". */
export function moreColor(kind: string): string {
  if (kind === "starfish") return C.starfish;
  if (kind === "shells") return C.shell;
  return C.tile;
}
