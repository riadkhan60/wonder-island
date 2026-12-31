/**
 * The landmarks of Sparkle Reef, as painted geometries: the sunken ship and
 * its gangplank, Milo's submarine, the table corals, the giant clam, the
 * bubble vents, the hoops, the stone arch and the old things lying about.
 * Each comes with what stops Milo there, in its own frame. Nothing here
 * knows about React; Props.tsx puts them into the world.
 */
import * as THREE from "three";
import { smoothstep } from "@/game/core/math";
import { bridgeDeckHeight } from "@/game/world/props";
import {
  ARCH,
  ARCH_PILLARS,
  DEN,
  FINISH_FLAG,
  GANGPLANK,
  GIANT_CLAM,
  MAST,
  NURSERY,
  NURSERY_PLACES,
  SHIP,
  SHIP_DECK,
  STERN_DECK,
  type BrainCoralSpec,
  type RingSpec,
} from "@/game/world/reef/layout";
import { STATIONS } from "@/game/world/reef/sites";
import { terrainHeight } from "@/game/world/reef/terrain";
import type { BouncerSpec, BridgeSpec, StepSpec } from "@/game/world/types";
import {
  at,
  ball,
  box,
  capsule,
  cone,
  cylinder,
  disc,
  dome,
  faceted,
  insideOut,
  merge,
  paint,
  paintFaces,
  paintGradient,
  part,
  rod,
  sheet,
  skin,
  softBox,
  torus,
  turned,
  turnTo,
  twoSided,
  type Triangle,
  type Vec3,
} from "../../lib/geometry";
import { limb } from "./models";
import {
  BRAIN_TINTS,
  BRASS,
  DOORWAY,
  FLAG_CHECKS,
  HOOP,
  IRON,
  NURSERY_BED,
  PEARL_CLAM,
  ROCK,
  SHELLS,
  STONE,
  SUB,
  TABLE_TINTS,
  TREASURE,
  VENT_ROCK,
  WRECK,
} from "./palette";

/** A box that stops Milo, in a landmark's own frame: where its middle is, half its size each way, and how it is turned. */
export interface SolidBox {
  at: Vec3;
  half: Vec3;
  /** Turned about the upright. */
  yaw?: number;
  /** Tipped about the side to side line, after the turn. */
  pitch?: number;
}

/** An upright post that stops Milo, in a landmark's own frame: from `from` up to `to`. */
export interface SolidPost {
  x: number;
  z: number;
  radius: number;
  from: number;
  to: number;
}

const TURN = Math.PI * 2;
const UP = new THREE.Vector3(0, 1, 0);

/** Things that take their colour from the instance tint are painted in greys, as the scenery is. */
const TINT_LIGHT = new THREE.Color("#ffffff");
const TINT_PALE = new THREE.Color("#dedede");
const TINT_MID = new THREE.Color("#b8b8b8");

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** A number from -1 to 1 that looks random but is always the same for the same place and seed, so a rock keeps its shape. */
function noise(x: number, y: number, z: number, seed: number): number {
  const n = Math.sin(Math.round(x * 1000) * 12.9898 + Math.round(y * 1000) * 78.233 + Math.round(z * 1000) * 37.719 + seed * 0.6180339) * 43758.5453;
  return (n - Math.floor(n)) * 2 - 1;
}

/** A seed from a name, so two rocks built the same way are still each their own shape. */
function seedOf(name: string): number {
  let hash = 7;
  for (let i = 0; i < name.length; i++) hash = (hash * 31 + name.charCodeAt(i)) % 100_003;
  return hash;
}

/**
 * Pushes every corner a little out from or in towards the upright middle
 * line, and a little up or down: a rough rock rather than a smooth one.
 * Corners in the same place move together, so no cracks open.
 */
function roughen(geometry: THREE.BufferGeometry, seed: number, out: number, up: number): THREE.BufferGeometry {
  const positions = geometry.attributes.position;
  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i);
    const y = positions.getY(i);
    const z = positions.getZ(i);
    const scale = 1 + out * noise(x, y, z, seed);
    positions.setXYZ(i, x * scale, y + up * noise(x, y, z, seed + 17), z * scale);
  }
  return geometry;
}

/** Paints each corner by where it is, and says how far it moves in the current. Every corner takes the instance tint, or none does. */
function paintEach(
  geometry: THREE.BufferGeometry,
  colourAt: (point: THREE.Vector3, index: number) => THREE.ColorRepresentation,
  tint = 0,
  swayAt: (point: THREE.Vector3) => number = () => 0,
): THREE.BufferGeometry {
  const positions = geometry.attributes.position;
  const colours = new Float32Array(positions.count * 3);
  const traits = new Float32Array(positions.count * 2);
  const point = new THREE.Vector3();
  const colour = new THREE.Color();
  for (let i = 0; i < positions.count; i++) {
    point.fromBufferAttribute(positions, i);
    colour.set(colourAt(point, i)).toArray(colours, i * 3);
    traits[i * 2] = tint;
    traits[i * 2 + 1] = swayAt(point);
  }
  geometry.setAttribute("color", new THREE.BufferAttribute(colours, 3));
  geometry.setAttribute("traits", new THREE.BufferAttribute(traits, 2));
  return geometry;
}

/** A flat face through a ring of points, seen from the side `facing` points to. */
function polygon(points: readonly Vec3[], facing: Vec3): THREE.BufferGeometry {
  const middle = new THREE.Vector3();
  for (const p of points) middle.add(new THREE.Vector3(...p));
  middle.divideScalar(points.length);
  const want = new THREE.Vector3(...facing).normalize();
  const positions: number[] = [];
  const normals: number[] = [];
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  for (let i = 0; i < points.length; i++) {
    a.set(...points[i]).sub(middle);
    b.set(...points[(i + 1) % points.length]).sub(middle);
    const turn = a.clone().cross(b);
    if (turn.lengthSq() < 1e-12) continue;
    const [first, second] = turn.dot(want) > 0 ? [points[i], points[(i + 1) % points.length]] : [points[(i + 1) % points.length], points[i]];
    positions.push(middle.x, middle.y, middle.z, ...first, ...second);
    for (let k = 0; k < 3; k++) normals.push(want.x, want.y, want.z);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  return geometry;
}

/** A box with rows of faces along its height, without the texture coordinates nothing here uses. */
function bandedBox(width: number, height: number, depth: number, rows: number): THREE.BufferGeometry {
  const geometry = new THREE.BoxGeometry(width, height, depth, 1, rows, 1);
  geometry.deleteAttribute("uv");
  return geometry;
}

/** How far a point is from the upright middle line. */
const out = (point: THREE.Vector3) => Math.hypot(point.x, point.z);

/** A round window: a lens of glass in a ring, facing along `facing` (+z unless turned). */
function roundWindow(centre: Vec3, size: number, glass: string, ring: string, turn: Vec3 = [0, 0, 0]): THREE.BufferGeometry[] {
  return [
    part(ball(1, 0), glass, { p: centre, r: turn, s: [size, size, 0.05] }),
    part(torus(size + 0.03, 0.045, 8, 3), ring, { p: centre, r: turn }),
  ];
}

// ---------------------------------------------------------------------------
// The sunken ship
// ---------------------------------------------------------------------------

/** How high Milo walks on the main deck and on the stern deck, above the sand the ship lies on. */
const DECK = bridgeDeckHeight(SHIP_DECK, 0) - SHIP.y;
const STERN = bridgeDeckHeight(STERN_DECK, 0) - SHIP.y;

/** A point on the reef in the ship's own frame: its length runs along +z from bow to stern, and its north side is +x. */
function shipFrame(x: number, z: number): { x: number; z: number } {
  const dx = x - SHIP.x;
  const dz = z - SHIP.z;
  const c = Math.cos(SHIP.yaw);
  const s = Math.sin(SHIP.yaw);
  return { x: dx * c - dz * s, z: dx * s + dz * c };
}

const MAST_AT = shipFrame(MAST.x, MAST.z);
/** Where the gangplank comes aboard, on the south side. */
const BOARDING = shipFrame(GANGPLANK.x + (GANGPLANK.dirX * GANGPLANK.length) / 2, GANGPLANK.z + (GANGPLANK.dirZ * GANGPLANK.length) / 2);
/** Half the width of the gap in the south wall that the gangplank comes through. */
const BOARDING_GAP = GANGPLANK.width / 2 + 0.05;

/** Half the width of the hull where it meets the deck, along its straight middle. */
const HULL_TOP = SHIP.halfBeam + 0.05;

/** One side of the hull across its middle, from the deck edge down to the keel: [out from the middle, height]. */
const HULL_SIDE: readonly (readonly [number, number])[] = [
  [HULL_TOP, DECK],
  [2.52, 2.1],
  [2.36, 1.1],
  [1.85, 0.25],
  [1, -0.38],
  [0, -0.6],
];

/** How far the hull goes down below the sand. */
const KEEL = HULL_SIDE[HULL_SIDE.length - 1][1];

/** Where the hull is measured across, from the tip of the bow to where it stops narrowing. */
const BOW_STATIONS = [SHIP.bow, SHIP.bow + 0.4, SHIP.bow + 1, SHIP.bow + 2, SHIP.deckFrom];

/** How far into the bow a place along the ship is: 0 where the bow begins to narrow, 1 at its tip. */
function intoBow(z: number): number {
  return z >= SHIP.deckFrom ? 0 : Math.min(1, (SHIP.deckFrom - z) / (SHIP.deckFrom - SHIP.bow));
}

/** Half the width of the deck a place along the ship: the full width, narrowing in the bow to a point. */
function beamAt(z: number): number {
  const t = intoBow(z);
  return HULL_TOP * (1 - t * t);
}

/** How far out the side of the hull is at a height, along its straight middle. */
function hullOut(y: number): number {
  for (let i = 0; i + 1 < HULL_SIDE.length; i++) {
    const [x0, y0] = HULL_SIDE[i];
    const [x1, y1] = HULL_SIDE[i + 1];
    if (y <= y0 && y >= y1) return x0 + ((x1 - x0) * (y - y0)) / (y1 - y0);
  }
  return y > DECK ? HULL_TOP : 0;
}

/**
 * The hull across the ship, a place along it: from the top of its north side
 * down round the keel and up to the top of its south side. In the bow it
 * narrows and its keel rises, so the bow comes to a point.
 */
function hullAcross(z: number, top: number): Vec3[] {
  const t = intoBow(z);
  const narrow = 1 - t * t;
  const deep = 1 - 0.45 * t * t;
  const north: Vec3[] = HULL_SIDE.map(([x, y]): Vec3 => [x * narrow, DECK - (DECK - y) * deep, z]);
  if (top > DECK) north.unshift([HULL_TOP * narrow, top, z]);
  const south = north
    .slice(0, -1)
    .reverse()
    .map(([x, y]): Vec3 => [-x, y, z]);
  return [...north, ...south];
}

/** The walls round the decks: how thick, how high above the deck they stand, and how far down into the hull they go. */
const WALL = { half: 0.12, rail: 0.62, sink: 0.25 };

/** A wall along one side of the ship, from one place along it to another. */
function sideWall(side: number, from: number, to: number, deck: number): SolidBox {
  return {
    at: [side * (HULL_TOP - WALL.half), deck + (WALL.rail - WALL.sink) / 2, (from + to) / 2],
    half: [WALL.half, (WALL.rail + WALL.sink) / 2, (to - from) / 2],
  };
}

/** A wall along the edge of the deck from one point to another, each [across, along], with its outside on that edge. */
function edgeWall(from: readonly [number, number], to: readonly [number, number], deck: number): SolidBox {
  const dx = to[0] - from[0];
  const dz = to[1] - from[1];
  const length = Math.hypot(dx, dz);
  // Of the two ways across the wall, the one towards the middle of the ship.
  let inX = dz / length;
  let inZ = -dx / length;
  if (inX * (from[0] + to[0]) > 0) {
    inX = -inX;
    inZ = -inZ;
  }
  return {
    at: [(from[0] + to[0]) / 2 + inX * WALL.half, deck + (WALL.rail - WALL.sink) / 2, (from[1] + to[1]) / 2 + inZ * WALL.half],
    half: [WALL.half, (WALL.rail + WALL.sink) / 2, length / 2],
    yaw: Math.atan2(dx, dz),
  };
}

/** Where the walls of the bow bend on their way to its tip. */
const BOW_BEND = SHIP.bow + 1.5;

const SHIP_WALLS: readonly SolidBox[] = [
  sideWall(1, SHIP.deckFrom, SHIP.deckTo, DECK),
  sideWall(-1, SHIP.deckFrom, BOARDING.z - BOARDING_GAP, DECK),
  sideWall(-1, BOARDING.z + BOARDING_GAP, SHIP.deckTo, DECK),
  sideWall(1, SHIP.deckTo, SHIP.sternTo, STERN),
  sideWall(-1, SHIP.deckTo, SHIP.sternTo, STERN),
  {
    at: [0, STERN + (WALL.rail - WALL.sink) / 2, SHIP.sternTo - WALL.half],
    half: [HULL_TOP, (WALL.rail + WALL.sink) / 2, WALL.half],
  },
  ...[1, -1].flatMap((side) => {
    const start: [number, number] = [side * HULL_TOP, SHIP.deckFrom];
    const bend: [number, number] = [side * beamAt(BOW_BEND), BOW_BEND];
    return [edgeWall(start, bend, DECK), edgeWall(bend, [0, SHIP.bow], DECK)];
  }),
];

/** Where the ship's wheel stands on the stern deck, and how high its hub is. */
const WHEEL = { z: 6.6, hub: STERN + 1.1 };
/** How wide the lookout's basket at the top of the mast is. */
const NEST_RADIUS = 0.72;

/**
 * What stops Milo at the ship, in its own frame: a hull as high as the main
 * deck (seen from above, an outline that only ever turns one way), a box
 * under the stern deck, the walls round both decks, the mast, the floor of
 * the lookout's basket, and the wheel.
 */
export const SHIP_SOLID: {
  hull: { outline: readonly (readonly [x: number, z: number])[]; bottom: number; top: number };
  stern: SolidBox;
  walls: readonly SolidBox[];
  mast: SolidPost;
  nest: SolidPost;
  wheel: SolidPost;
} = {
  hull: {
    outline: [
      [0, SHIP.bow],
      ...BOW_STATIONS.slice(1).map((z): [number, number] => [beamAt(z), z]),
      [HULL_TOP, SHIP.sternTo + 0.04],
      [-HULL_TOP, SHIP.sternTo + 0.04],
      ...BOW_STATIONS.slice(1)
        .reverse()
        .map((z): [number, number] => [-beamAt(z), z]),
    ],
    bottom: KEEL,
    top: DECK,
  },
  stern: {
    at: [0, (DECK - 0.1 + STERN) / 2, (SHIP.deckTo + SHIP.sternTo) / 2],
    half: [HULL_TOP, (STERN - DECK + 0.1) / 2, (SHIP.sternTo - SHIP.deckTo) / 2],
  },
  walls: SHIP_WALLS,
  mast: { x: MAST_AT.x, z: MAST_AT.z, radius: MAST.radius, from: DECK - 0.2, to: MAST.height },
  nest: { x: MAST_AT.x, z: MAST_AT.z, radius: NEST_RADIUS - 0.02, from: MAST.nest - 0.25, to: MAST.nest },
  wheel: { x: 0, z: WHEEL.z, radius: 0.3, from: STERN - 0.05, to: STERN + 1 },
};

/** The boards of a deck, side by side along the ship, every other one a shade darker, between places along it where its width is known. */
function deckBoards(stations: readonly number[], height: number, halfAt: (z: number) => number): THREE.BufferGeometry[] {
  const BOARDS = 14;
  return Array.from({ length: BOARDS }, (_, j) => {
    const rows = stations.map((z): Vec3[] => {
      const w = halfAt(z);
      return [
        [-w + (2 * w * j) / BOARDS, height, z],
        [-w + (2 * w * (j + 1)) / BOARDS, height, z],
      ];
    });
    return paint(skin(rows), j % 2 === 0 ? WRECK.deck : WRECK.deckDark);
  });
}

/** A wall round the deck, drawn as the box that stops Milo there, with a golden rail along its top. */
function drawnWall(wall: SolidBox): THREE.BufferGeometry[] {
  const TRIM = 0.08;
  const [x, y, z] = wall.at;
  const [hx, hy, hz] = wall.half;
  const turn: Vec3 = [wall.pitch ?? 0, wall.yaw ?? 0, 0];
  // The rail sits on the top of the wall, in the wall's own frame.
  const up = new THREE.Vector3(0, hy - TRIM / 2, 0).applyEuler(new THREE.Euler(...turn));
  const down = new THREE.Vector3(0, -TRIM / 2, 0).applyEuler(new THREE.Euler(...turn));
  return [
    part(box(hx * 2, hy * 2 - TRIM, hz * 2), WRECK.hull, { p: [x + down.x, y + down.y, z + down.z], r: turn }),
    part(box(hx * 2 + 0.06, TRIM, hz * 2), WRECK.trim, { p: [x + up.x, y + up.y, z + up.z], r: turn }),
  ];
}

/** A long blade of weed growing up the side of the hull from the sand. */
function weedBlade(side: number, z: number, height: number, lean: number): THREE.BufferGeometry {
  const STEPS = 4;
  const rows: Vec3[][] = [];
  for (let k = 0; k <= STEPS; k++) {
    const y = -0.05 + ((height + 0.05) * k) / STEPS;
    const x = side * (Math.max(hullOut(y), 1.55) + 0.1);
    const half = 0.13 * (1 - k / STEPS) + 0.02;
    const along = z + lean * (k / STEPS) ** 2 + 0.06 * Math.sin(k * 1.7);
    rows.push([
      [x, y, along - half],
      [x, y, along + half],
    ]);
  }
  return paint(sheet(rows, "each"), WRECK.weed);
}

/** The sail, hanging in tatters from the yard: a ragged foot, a rip or two, panels of two pales. */
function tatteredSail(yardY: number, z: number): THREE.BufferGeometry {
  const COLUMNS = 8;
  const WIDTH = 4.3;
  /** Where the cloth ends, down each line of it. */
  const FOOT = [5, 4.72, 4.95, 5.25, 4.8, 5.12, 4.68, 4.9, 5.2];
  const rows: Vec3[][] = [[], [], []];
  for (let j = 0; j <= COLUMNS; j++) {
    const x = -WIDTH / 2 + (WIDTH * j) / COLUMNS;
    const middle = (j - COLUMNS / 2) / (COLUMNS / 2);
    rows[0].push([x, yardY - 0.1, z]);
    rows[1].push([x, (yardY - 0.1 + FOOT[j]) / 2, z - 0.28 * (1 - middle * middle)]);
    rows[2].push([x, FOOT[j], z - 0.12 * (1 - middle * middle)]);
  }
  // The rips: a few pieces of the cloth missing.
  const torn = new Set(["0:6:b", "1:2:a", "1:5:b"]);
  const triangles: Triangle[] = [];
  for (let i = 0; i < rows.length - 1; i++) {
    for (let j = 0; j < COLUMNS; j++) {
      if (!torn.has(`${i}:${j}:a`)) triangles.push([rows[i][j], rows[i + 1][j], rows[i + 1][j + 1]]);
      if (!torn.has(`${i}:${j}:b`)) triangles.push([rows[i][j], rows[i + 1][j + 1], rows[i][j + 1]]);
    }
  }
  return paintFaces(twoSided(triangles, "each"), (m) => (Math.floor(((m.x + WIDTH / 2) / WIDTH) * COLUMNS) % 2 === 0 ? WRECK.sail : WRECK.sailShade));
}

/** The ship's wheel on the stern deck: a post, the wheel on it facing the bow, and a brass hub. */
function shipsWheel(): THREE.BufferGeometry[] {
  const hub: Vec3 = [0, WHEEL.hub, WHEEL.z - 0.2];
  const spokes = [0, 1, 2, 3].map((k) => {
    const a = (k * Math.PI) / 4;
    const reach = 0.66;
    return part(rod([Math.cos(a) * reach, hub[1] + Math.sin(a) * reach, hub[2]], [-Math.cos(a) * reach, hub[1] - Math.sin(a) * reach, hub[2]], 0.035, 4), WRECK.mast);
  });
  return [
    part(box(0.22, WHEEL.hub - STERN, 0.22), WRECK.mast, { p: [0, (STERN + WHEEL.hub) / 2, WHEEL.z] }),
    part(torus(0.5, 0.05, 12, 3), WRECK.mast, { p: hub }),
    ...spokes,
    part(ball(0.11, 0), WRECK.brass, { p: hub }),
  ];
}

/**
 * The sunken ship, in its own frame: its length runs along +z from the bow
 * to the stern, its north side is +x, and the sand it lies on is at 0. A
 * fat wooden hull, flat decks of boards with walls round them, a mast with
 * a lookout's basket and a tattered sail, the wheel on the stern deck, round
 * portholes, a dark hole in its side and weed growing up from the sand.
 */
export function buildShip(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  // The hull: the long middle and the bow, then the higher stern, closed at the back.
  parts.push(
    paintGradient(skin([...BOW_STATIONS, SHIP.deckTo].map((z) => hullAcross(z, DECK))), WRECK.hullDark, WRECK.hull),
    paintGradient(skin([SHIP.deckTo, SHIP.sternTo].map((z) => hullAcross(z, STERN))), WRECK.hullDark, WRECK.hull),
    paintGradient(polygon(hullAcross(SHIP.sternTo, STERN), [0, 0, 1]), WRECK.hullDark, WRECK.hull),
  );
  // A dark band along each side, below the deck.
  for (const side of [1, -1]) {
    parts.push(part(box(0.1, 0.14, SHIP.sternTo - SHIP.deckFrom), WRECK.hullDark, { p: [side * 2.47, 2.7, (SHIP.deckFrom + SHIP.sternTo) / 2] }));
  }
  // The decks: boards along the main deck up into the bow, with one small board filling its very tip, and the stern deck.
  const [tip, ...bowRows] = BOW_STATIONS;
  const tipWidth = beamAt(bowRows[0]);
  parts.push(
    ...deckBoards([...bowRows, SHIP.deckTo], DECK, beamAt),
    paint(
      polygon(
        [
          [0, DECK, tip],
          [tipWidth, DECK, bowRows[0]],
          [-tipWidth, DECK, bowRows[0]],
        ],
        [0, 1, 0],
      ),
      WRECK.deckDark,
    ),
    ...deckBoards([SHIP.deckTo, SHIP.sternTo], STERN, () => HULL_TOP),
  );
  // The front of the stern deck, where Milo hops up: planks, a door and two round windows.
  parts.push(
    paint(
      polygon(
        [
          [-HULL_TOP, DECK, SHIP.deckTo],
          [HULL_TOP, DECK, SHIP.deckTo],
          [HULL_TOP, STERN, SHIP.deckTo],
          [-HULL_TOP, STERN, SHIP.deckTo],
        ],
        [0, 0, -1],
      ),
      WRECK.deckDark,
    ),
    paint(
      polygon(
        [
          [-0.38, DECK, SHIP.deckTo - 0.02],
          [0.38, DECK, SHIP.deckTo - 0.02],
          [0.38, DECK + 1.05, SHIP.deckTo - 0.02],
          [-0.38, DECK + 1.05, SHIP.deckTo - 0.02],
        ],
        [0, 0, -1],
      ),
      WRECK.hullDark,
    ),
    ...[-1.35, 1.35].flatMap((x) => roundWindow([x, DECK + 0.72, SHIP.deckTo - 0.03], 0.2, WRECK.glass, WRECK.brass)),
  );
  // The walls round the decks.
  for (const wall of SHIP_WALLS) parts.push(...drawnWall(wall));
  // Round portholes along both sides, and two windows in the stern.
  const PORT_Y = 2.15;
  const portX = hullOut(PORT_Y) + 0.01;
  for (const [side, z] of [
    [1, -3.6],
    [1, -0.2],
    [1, 5.6],
    [-1, -2.6],
    [-1, 2.4],
    [-1, 5.6],
  ]) {
    parts.push(...roundWindow([side * portX, PORT_Y, z], 0.19, WRECK.glass, WRECK.brass, [0, Math.PI / 2, 0]));
  }
  for (const x of [-1, 1]) parts.push(...roundWindow([x, 3.5, SHIP.sternTo + 0.02], 0.22, WRECK.glass, WRECK.brass));
  // The dark hole in its side, towards the trail.
  parts.push(part(ball(1, 1), WRECK.hole, { p: [-hullOut(1.35), 1.35, -4.6], s: [0.1, 0.42, 0.58] }));
  // The mast, with its yard, its sail and the ropes that hold it up.
  const { x: mastX, z: mastZ } = MAST_AT;
  const yardY = 6.75;
  const sailZ = mastZ - 0.38;
  parts.push(
    part(cylinder(MAST.radius * 0.85, MAST.radius, MAST.height - DECK + 0.05, 8), WRECK.mast, { p: [mastX, (MAST.height + DECK - 0.05) / 2, mastZ] }),
    part(rod([mastX - 2.3, yardY, sailZ + 0.02], [mastX + 2.3, yardY, sailZ + 0.02], 0.09, 6), WRECK.mast),
    at(tatteredSail(yardY, sailZ), { p: [mastX, 0, 0] }),
    ...[1, -1].flatMap((side) =>
      [0.3, 0.5].map((back) => part(rod([mastX + side * 0.2, MAST.height - 0.5, mastZ + 0.1], [side * (HULL_TOP - WALL.half), DECK + WALL.rail, mastZ + back], 0.03, 4), WRECK.mast)),
    ),
  );
  // The lookout's basket near the top: a floor, a low wall round it, and a golden rim.
  parts.push(
    part(disc(NEST_RADIUS, 12), WRECK.mast, { p: [mastX, MAST.nest, mastZ] }),
    part(disc(NEST_RADIUS, 12), WRECK.mast, { p: [mastX, MAST.nest - 0.12, mastZ], r: [Math.PI, 0, 0] }),
    part(cylinder(NEST_RADIUS, NEST_RADIUS * 0.94, 0.6, 12, true), WRECK.mast, { p: [mastX, MAST.nest + 0.18, mastZ] }),
    paint(at(insideOut(cylinder(NEST_RADIUS - 0.05, NEST_RADIUS * 0.94 - 0.05, 0.6, 12, true)), { p: [mastX, MAST.nest + 0.18, mastZ] }), WRECK.mast),
    part(torus(NEST_RADIUS - 0.02, 0.045, 14, 3), WRECK.trim, { p: [mastX, MAST.nest + 0.48, mastZ], r: [Math.PI / 2, 0, 0] }),
  );
  // The bowsprit, pointing on ahead from the bow.
  parts.push(paint(limb([0, DECK + 0.3, SHIP.bow + 0.4], [0, DECK + 1.4, SHIP.bow - 1.8], 0.13, 0.07, 6), WRECK.mast));
  parts.push(...shipsWheel());
  // Weed up both sides, clear of the gangplank and the hole.
  for (const [side, z, height, lean] of [
    [1, -5.2, 1.7, 0.3],
    [1, -2.2, 1.3, -0.25],
    [1, 1.3, 1.9, 0.2],
    [1, 4.4, 1.5, -0.3],
    [1, 6.9, 1.8, 0.25],
    [-1, -5.6, 1.6, -0.2],
    [-1, -3.3, 1.9, 0.3],
    [-1, 2, 1.4, -0.25],
    [-1, 4.9, 1.8, 0.2],
    [-1, 7.2, 1.3, -0.3],
  ]) {
    parts.push(weedBlade(side, z, height, lean));
  }
  return merge(parts);
}

// ---------------------------------------------------------------------------
// The gangplank
// ---------------------------------------------------------------------------

/** How high the handrail along the gangplank is. */
export const GANGPLANK_RAIL = 1;

/**
 * The gangplank, in its bridge's own frame: across is x, along is z from its
 * foot on the sand to its head at the deck, and heights are the reef's own.
 * Three long boards with cleats across them, and a rail of posts and a
 * handrail along each side, where the bridge's rails stop Milo.
 */
export function buildGangplank(bridge: BridgeSpec): THREE.BufferGeometry {
  const half = bridge.length / 2;
  const deckAt = (s: number) => bridgeDeckHeight(bridge, s);
  const rise = (deckAt(half) - deckAt(-half)) / bridge.length;
  const angle = Math.atan(rise);
  /** Out of the top of the boards. */
  const up = new THREE.Vector3(0, Math.cos(angle), -Math.sin(angle));
  /** A box lying along the boards from one place along them to another, its top `lift` above the line Milo walks along. */
  const lying = (x: number, width: number, thick: number, from: number, to: number, lift: number, colour: string) => {
    const middle = (from + to) / 2;
    const centre = new THREE.Vector3(x, deckAt(0) + middle * rise, middle).addScaledVector(up, lift - thick / 2);
    return part(box(width, thick, (to - from) / Math.cos(angle)), colour, { p: centre.toArray() as Vec3, r: [-angle, 0, 0] });
  };
  const parts: THREE.BufferGeometry[] = [];
  const BOARDS = 3;
  const boardWidth = bridge.width / BOARDS;
  for (let i = 0; i < BOARDS; i++) {
    parts.push(lying(-bridge.width / 2 + boardWidth * (i + 0.5), boardWidth - 0.02, 0.14, -half - 0.25, half, 0, i % 2 === 0 ? WRECK.deck : WRECK.deckDark));
  }
  for (let s = -half + 0.6; s < half - 0.3; s += 0.8) parts.push(lying(0, bridge.width - 0.1, 0.04, s - 0.05, s + 0.05, 0.04, WRECK.deckDark));
  const railX = bridge.width / 2 - 0.14;
  for (const side of [-1, 1]) {
    for (const s of [-half + 0.3, -half / 3, half / 3, half - 0.4]) {
      parts.push(part(box(0.09, 1.02, 0.09), WRECK.mast, { p: [side * railX, deckAt(s) + 0.49, s] }));
    }
    const [from, to] = [-half + 0.3, half - 0.4];
    parts.push(part(rod([side * railX, deckAt(from) + GANGPLANK_RAIL - 0.02, from], [side * railX, deckAt(to) + GANGPLANK_RAIL - 0.02, to], 0.045, 5), WRECK.mast));
  }
  return merge(parts);
}

// ---------------------------------------------------------------------------
// Milo's submarine
// ---------------------------------------------------------------------------

/** The body of Milo's submarine: a pill lying along x, its round middle this high above the sand. */
const SUB_BODY = { radius: 1.15, halfLength: 0.95, y: 1.5 };
/** The round door, on the front of the body. */
const SUB_DOOR = { x: -0.05, y: 1.35, radius: 0.45, z: 1.04, depth: 0.36 };
const SUB_TOWER = { x: 0.25, y: 2.85, half: [0.5, 0.475, 0.4] as Vec3 };

/** What stops Milo at the submarine: its round body, the tower on top, and the low ramp up to its door. */
export const SUB_SOLID: { body: { radius: number; halfLength: number; y: number }; tower: SolidBox; ramp: SolidBox } = {
  body: SUB_BODY,
  tower: { at: [SUB_TOWER.x, SUB_TOWER.y, 0], half: SUB_TOWER.half },
  ramp: { at: [SUB_DOOR.x, 0.1, 1.7], half: [0.45, 0.2, 0.7] },
};

/**
 * Milo's submarine, in its own frame: it lies along x with its round door
 * facing +z, resting on its skids on the sand. Sunshine yellow, with an
 * orange stripe, blue round windows, a tower with a periscope, fins and a
 * propeller at its tail, and a ramp up to the door.
 */
export function buildSubmarine(): THREE.BufferGeometry {
  const { radius: R, halfLength, y: Y } = SUB_BODY;
  const parts: THREE.BufferGeometry[] = [];
  parts.push(paintFaces(at(capsule(R, halfLength * 2, 16, 5), { p: [0, Y, 0], r: [0, 0, Math.PI / 2] }), (m) =>
      // By the way round its length, along a row of its corners: by height alone the seam would have teeth.
      Math.atan2(m.y - Y, Math.abs(m.z)) > -Math.PI / 8 ? SUB.body : SUB.bodyShade,
    ));
  parts.push(part(cylinder(R + 0.02, R + 0.02, 0.26, 16, true), SUB.stripe, { p: [-0.8, Y, 0], r: [0, 0, Math.PI / 2] }));
  // The door: a round hatch standing out from the front, with a handle.
  const doorFace = SUB_DOOR.z + SUB_DOOR.depth / 2;
  parts.push(
    paintFaces(at(cylinder(SUB_DOOR.radius, SUB_DOOR.radius, SUB_DOOR.depth, 14), { p: [SUB_DOOR.x, SUB_DOOR.y, SUB_DOOR.z], r: [Math.PI / 2, 0, 0] }), (m) =>
      m.z > doorFace - 0.02 ? SUB.door : SUB.doorDark,
    ),
    part(torus(0.13, 0.035, 8, 3), SUB.rim, { p: [SUB_DOOR.x, SUB_DOOR.y, doorFace + 0.02] }),
  );
  // Round windows along both sides, each turned to lie on the curve of the body.
  const WINDOW_Y = 1.78;
  const tilt = Math.asin((WINDOW_Y - Y) / R);
  for (const [x, side] of [
    [0.85, 1],
    [-0.45, -1],
    [0.65, -1],
  ]) {
    const z = side * (Math.sqrt(R * R - (WINDOW_Y - Y) ** 2) + 0.02);
    const turn: Vec3 = [-side * tilt, 0, 0];
    parts.push(
      part(ball(1, 0), SUB.window, { p: [x, WINDOW_Y, z], r: turn, s: [0.22, 0.22, 0.05] }),
      part(ball(1, 0), SUB.windowShine, { p: [x - 0.07, WINDOW_Y + 0.07, z + side * 0.04], r: turn, s: [0.06, 0.06, 0.02] }),
      part(torus(0.25, 0.05, 10, 3), SUB.rim, { p: [x, WINDOW_Y, z], r: turn }),
    );
  }
  // The tower on top, with a little window and the periscope looking ahead.
  const towerTop = SUB_TOWER.y + SUB_TOWER.half[1];
  parts.push(
    part(softBox(SUB_TOWER.half[0] * 2, SUB_TOWER.half[1] * 2, SUB_TOWER.half[2] * 2, 0.18, 1), SUB.body, { p: [SUB_TOWER.x, SUB_TOWER.y, 0] }),
    part(ball(1, 0), SUB.window, { p: [SUB_TOWER.x, SUB_TOWER.y + 0.08, SUB_TOWER.half[2] + 0.01], s: [0.15, 0.15, 0.03] }),
    part(cylinder(0.07, 0.07, 0.75, 8), SUB.skid, { p: [SUB_TOWER.x + 0.3, towerTop + 0.375, 0] }),
    part(box(0.16, 0.16, 0.3), SUB.skid, { p: [SUB_TOWER.x + 0.3, towerTop + 0.68, 0.12] }),
  );
  // Fins and a propeller at the tail.
  parts.push(
    part(box(0.6, 0.6, 0.07), SUB.rim, { p: [-2, Y + 0.85, 0] }),
    part(box(0.6, 0.55, 0.07), SUB.rim, { p: [-2, Y - 0.8, 0] }),
    part(box(0.6, 0.07, 0.5), SUB.rim, { p: [-2, Y, 0.72] }),
    part(box(0.6, 0.07, 0.5), SUB.rim, { p: [-2, Y, -0.72] }),
    part(cone(0.16, 0.3, 8), SUB.skid, { p: [-2.32, Y, 0], r: [0, 0, Math.PI / 2] }),
    ...[0, 1, 2].map((k) => {
      const a = (k * TURN) / 3 + 0.3;
      return part(box(0.05, 0.4, 0.15), SUB.skid, { p: [-2.28, Y + Math.cos(a) * 0.26, Math.sin(a) * 0.26], r: [a, 0, 0] });
    }),
  );
  // Skids to rest on.
  for (const side of [-1, 1]) {
    parts.push(part(box(2.7, 0.14, 0.16), SUB.skid, { p: [0, 0.05, side * 0.62] }));
    for (const x of [-0.8, 0.8]) parts.push(part(rod([x, 0.1, side * 0.62], [x, 0.6, side * 0.42], 0.06, 5), SUB.skid));
  }
  // The ramp: a landing in front of the door and a slope down to the sand.
  const ramp = SUB_SOLID.ramp;
  parts.push(
    part(box(0.9, 0.36, 0.85), SUB.skid, { p: [SUB_DOOR.x, 0.12, 1.45] }),
    part(box(0.9, 0.06, 0.66), SUB.skid, { p: [SUB_DOOR.x, 0.14, 2.15], r: [Math.atan2(0.28, 0.6), 0, 0] }),
  );
  void ramp;
  return merge(parts);
}

// ---------------------------------------------------------------------------
// Table corals
// ---------------------------------------------------------------------------

/** What stops Milo at a table coral: its stem, and its plate this thick under the top. */
export const TABLE_SOLID = { stemRadius: 0.36, plate: 0.32 };

/**
 * A table coral: a slender stem from a pale foot in the sand, flaring into a
 * wide flat plate as high as its step. Its top is paler than its sides, and
 * each of the four is a colour of its own.
 */
export function buildTableCoral(step: StepSpec, tint: number): THREE.BufferGeometry {
  const { height: top, radius } = step;
  const under = top - TABLE_SOLID.plate;
  const colours = TABLE_TINTS[tint % TABLE_TINTS.length];
  const coral = turned(
    [
      [0.62, -0.25],
      [0.5, 0.05],
      [0.4, 0.4],
      [0.38, under - 0.5],
      [0.55, under - 0.15],
      [1, under - 0.02],
      [radius, under],
      [radius, top - 0.04],
      [radius - 0.04, top],
      [0, top],
    ],
    14,
  );
  return paintFaces(coral, (m) => (m.y > top - 0.005 ? colours.top : m.y < 0.05 ? ROCK.foot : colours.side));
}

// ---------------------------------------------------------------------------
// The giant clam
// ---------------------------------------------------------------------------

/** The clam is turned to face Simon, so its way in is wide open towards him. */
export const CLAM_YAW = Math.atan2(STATIONS.simon.x - GIANT_CLAM.x, STATIONS.simon.z - GIANT_CLAM.z);

/** How many ribs run up the clam's shell; each is two faces of its turned shape, one rising and one falling. */
const CLAM_RIBS = 10;
const CLAM_SIDES = CLAM_RIBS * 2;
/**
 * The clam's lid: how wide, where along the back it is hinged, how far above
 * the rim its hinge is (so its back edge stays over the shell as it swings
 * up), and how far it stands open.
 */
const LID = { radius: 1.9, hinge: -1.85, lift: 0.12, open: (100 * Math.PI) / 180 };
const PEARL = { y: GIANT_CLAM.height + 0.38, radius: 0.45 };

/** Turns a shape built with the clam's lid shut into the lid standing open, hinged along the back of the rim. */
function openLid(height: number): THREE.Matrix4 {
  return new THREE.Matrix4()
    .makeTranslation(0, height + LID.lift, LID.hinge)
    .multiply(new THREE.Matrix4().makeRotationX(-LID.open))
    .multiply(new THREE.Matrix4().makeTranslation(0, 0, -LID.hinge));
}

/** What stops Milo at the clam, besides its round step: the pearl, and the lid standing open behind. */
export const CLAM_SOLID: { pearl: { y: number; radius: number }; lid: SolidBox } = {
  pearl: PEARL,
  lid: {
    at: new THREE.Vector3(0, 0.35, 0).applyMatrix4(openLid(GIANT_CLAM.height)).toArray() as Vec3,
    half: [1.45, 0.3, 1.45],
    pitch: -LID.open,
  },
};

/** Pushes a round shape in and out in ribs all the way round, as a clam's shell is. */
function fluted(geometry: THREE.BufferGeometry): THREE.BufferGeometry {
  const positions = geometry.attributes.position;
  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i);
    const z = positions.getZ(i);
    const scale = 1 + 0.025 * Math.cos(CLAM_RIBS * Math.atan2(z, x));
    positions.setXYZ(i, x * scale, positions.getY(i), z * scale);
  }
  return geometry;
}

/** The ribs in two shades: every other face round the shell, so each rib is pale on one side and dark on the other. */
function ribbed(middle: THREE.Vector3): string {
  const side = Math.floor(((Math.atan2(middle.z, middle.x) / TURN + 1) % 1) * CLAM_SIDES);
  return side % 2 === 0 ? PEARL_CLAM.shell : PEARL_CLAM.shellDark;
}

/**
 * The giant clam, facing +z: a ribbed lilac shell as wide as its step, with
 * a pale lip at the rim, soft pink inside level with the rim, a big pearl in
 * the middle, and its lid standing wide open at the back.
 */
export function buildGiantClam(step: StepSpec): THREE.BufferGeometry {
  const rim = step.height;
  const shell = paintFaces(
    fluted(
      turned(
        [
          [1.15, -0.3],
          [1.62, 0.08],
          [1.9, rim * 0.53],
          [1.97, rim - 0.06],
        ],
        CLAM_SIDES,
      ),
    ),
    ribbed,
  );
  const lip = paint(
    fluted(
      turned(
        [
          [1.97, rim - 0.06],
          [1.95, rim],
          [1.86, rim],
        ],
        CLAM_SIDES,
      ),
    ),
    PEARL_CLAM.lip,
  );
  const inside = paint(
    fluted(
      turned(
        [
          [1.86, rim],
          [1.8, rim - 0.03],
          [1.2, rim - 0.04],
          [0, rim - 0.04],
        ],
        CLAM_SIDES,
      ),
    ),
    PEARL_CLAM.inside,
  );
  const pearl = paintEach(at(ball(PEARL.radius, 1), { p: [0, PEARL.y, 0] }), (p) => (p.y > PEARL.y - 0.1 ? PEARL_CLAM.pearl : PEARL_CLAM.pearlShade));
  // The lid, built shut on the rim and then swung open about its hinge.
  const lidOutside = paintFaces(
    fluted(
      turned(
        [
          [LID.radius, 0],
          [1.75, 0.3],
          [1.3, 0.6],
          [0.6, 0.77],
          [0, 0.8],
        ],
        CLAM_SIDES,
      ),
    ),
    ribbed,
  );
  const lidInside = paintFaces(
    fluted(
      turned(
        [
          [0, 0.72],
          [0.6, 0.69],
          [1.3, 0.53],
          [1.72, 0.26],
          [1.86, 0.03],
          [LID.radius, 0],
        ],
        CLAM_SIDES,
      ),
    ),
    (m) => (out(m) > 1.8 ? PEARL_CLAM.lip : PEARL_CLAM.inside),
  );
  const lid = merge([lidOutside, lidInside]).applyMatrix4(openLid(rim));
  // The hinge that holds the lid to the back of the rim.
  const hinge = part(capsule(LID.lift / 2 + 0.04, 0.9, 8, 2), PEARL_CLAM.shellDark, { p: [0, rim + LID.lift / 2, LID.hinge], r: [0, 0, Math.PI / 2] });
  return merge([shell, lip, inside, pearl, lid, hinge]);
}

// ---------------------------------------------------------------------------
// Bubble vents
// ---------------------------------------------------------------------------

/** A bubble vent: a low, rough ring of rock with a dark mouth in the middle. No two are quite the same shape. */
export function buildVent(spec: BouncerSpec): THREE.BufferGeometry {
  const r = spec.capRadius;
  const top = spec.capHeight;
  const rock = turned(
    [
      [r * 1.08, -0.25],
      [r * 1.03, top * 0.4],
      [r * 0.82, top],
      [r * 0.52, top * 0.9],
      [r * 0.38, top * 0.3],
    ],
    12,
  );
  const rough = paintGradient(faceted(roughen(rock, seedOf(spec.id), 0.045, 0.04)), VENT_ROCK.dark, VENT_ROCK.light);
  return merge([rough, part(disc(r * 0.45, 10), VENT_ROCK.mouth, { p: [0, 0.1, 0] })]);
}

// ---------------------------------------------------------------------------
// Hoops
// ---------------------------------------------------------------------------

/**
 * A hoop of woven sea grass hanging in the water, facing along the trail:
 * an orange float on top, and a pale line down to a stone on the sand.
 * Nothing at all is in the opening.
 */
export function buildHoop(ring: RingSpec): THREE.BufferGeometry {
  const hover = ring.y - terrainHeight(ring.x, ring.z);
  const TUBE = 0.12;
  const middle = ring.radius + TUBE - 0.02;
  const STRANDS = 22;
  const hoop = paintFaces(torus(middle, TUBE, STRANDS, 5), (m) => {
    const along = ((Math.atan2(m.y, m.x) / TURN + 1) % 1) * STRANDS;
    return Math.floor(along + (m.z > 0 ? 0.5 : 0)) % 2 === 0 ? HOOP.weave : HOOP.weaveDark;
  });
  const bottom = -(middle + TUBE);
  return merge([
    hoop,
    part(ball(0.28, 1), HOOP.float, { p: [0, middle + TUBE + 0.24, 0] }),
    part(rod([0, bottom + 0.02, 0], [0, -hover - 0.2, 0], 0.025, 5), HOOP.line),
    part(faceted(roughen(ball(0.22, 0), 3, 0.15, 0)), STONE.dark, { p: [0, -hover - 0.02, 0], s: [1, 0.6, 1] }),
  ]);
}

// ---------------------------------------------------------------------------
// The stone arch
// ---------------------------------------------------------------------------

/** The stone colour of a rough face of rock: mostly mid, some pale, some dark, darker low down. */
function stoneAt(seed: number, low: number, high: number) {
  return (m: THREE.Vector3) => {
    const pick = noise(m.x, m.y, m.z, seed) - (high - m.y) / (high - low) * 0.5;
    return pick > 0.2 ? STONE.light : pick > -0.55 ? STONE.mid : STONE.dark;
  };
}

/** What stops Milo at the arch, in its own frame: its two legs, and the span across the top. */
export const ARCH_SOLID: { pillars: readonly SolidPost[]; span: SolidBox } = {
  pillars: ARCH_PILLARS.map((pillar, i) => ({
    x: ((i === 0 ? -1 : 1) * ARCH.span) / 2,
    z: 0,
    radius: 1.05,
    from: Math.min(0, pillar.y - ARCH.y) - 0.5,
    to: ARCH.height + 0.4,
  })),
  span: { at: [0, ARCH.height + ARCH.thickness / 2, 0], half: [ARCH.span / 2 + 1.1, ARCH.thickness / 2, 1] },
};

/**
 * The stone arch, in its own frame: the way through runs along z, its legs
 * stand either side of it on x, each reaching down into the sand where the
 * sand dips, and a rough span crosses the top with moss along it.
 */
export function buildArch(): THREE.BufferGeometry {
  const seed = seedOf("reef-arch");
  const inner = ARCH.span / 2 - ARCH.pillarRadius;
  const top = ARCH.height + ARCH.thickness;
  const parts: THREE.BufferGeometry[] = ARCH_PILLARS.map((pillar, i) => {
    const side = i === 0 ? -1 : 1;
    const ground = pillar.y - ARCH.y;
    const leg = turned(
      [
        [1.1, Math.min(0, ground) - 0.6],
        [1.12, ground + 0.3],
        [1, ground + 1.6],
        [1.05, 3.4],
        [0.92, 5.2],
        [0.98, 6.6],
        [1.05, 7.9],
        [0.6, 8.7],
      ],
      10,
    );
    const rough = faceted(roughen(leg, seed + i, 0.06, 0.12));
    return paintFaces(at(rough, { p: [(side * ARCH.span) / 2, 0, 0] }), stoneAt(seed + i, ground, top));
  });
  // The span: a long block of rock, arched underneath towards the legs, rough everywhere but the middle of its underside.
  const length = ARCH.span + 2.6;
  const span = new THREE.BoxGeometry(length, ARCH.thickness, 2.2, 12, 2, 2);
  span.deleteAttribute("uv");
  const positions = span.attributes.position;
  for (let i = 0; i < positions.count; i++) {
    let x = positions.getX(i);
    let y = positions.getY(i) + ARCH.height + ARCH.thickness / 2;
    let z = positions.getZ(i);
    const underneath = y < ARCH.height + 0.01;
    const across = Math.abs(x);
    if (underneath && across > inner) y -= ((across - inner) / (length / 2 - inner)) ** 2 * 0.8;
    if (underneath && across < inner + 0.1) {
      y += Math.abs(noise(x, y, z, seed + 5)) * 0.05;
    } else {
      const [nx, ny, nz] = [noise(x, y, z, seed + 6), noise(x, y, z, seed + 7), noise(x, y, z, seed + 8)];
      x += nx * 0.08;
      y += ny * 0.1;
      z += nz * 0.1;
    }
    positions.setXYZ(i, x, y, z);
  }
  const mossy = stoneAt(seed + 9, ARCH.height, top);
  parts.push(
    paintFaces(faceted(span), (m) => (m.y > top - 0.15 && noise(m.x, m.y, m.z, seed + 10) > -0.4 ? STONE.moss : mossy(m))),
  );
  return merge(parts);
}

// ---------------------------------------------------------------------------
// The old anchor
// ---------------------------------------------------------------------------

/** The anchor's shank, from its foot in the sand up to where its ring hangs, leaning back. */
const SHANK = { foot: [0, -0.25, 0.3] as Vec3, top: [0, 2.45, -0.68] as Vec3 };

/** What stops Milo at the anchor: its shank, and a box across its arms. */
export const ANCHOR_SOLID: { shank: { from: Vec3; to: Vec3; radius: number }; arms: SolidBox } = {
  shank: { from: SHANK.foot, to: SHANK.top, radius: 0.2 },
  arms: { at: [0, 0.33, 0.2], half: [1, 0.33, 0.18] },
};

/**
 * A big old anchor stuck in the sand, leaning back with its ring up in the
 * water: dark iron, its two arms curving up either side at its foot, each
 * ending in a rusty point, a bar across near its top, and its chain trailing
 * from the ring down to the sand.
 */
export function buildAnchor(): THREE.BufferGeometry {
  const foot = new THREE.Vector3(...SHANK.foot);
  const top = new THREE.Vector3(...SHANK.top);
  const along = top.clone().sub(foot).normalize();
  /** How far it leans back from upright. */
  const lean = Math.atan2(-along.z, along.y);
  const point = (from: THREE.Vector3, distance: number) => from.clone().addScaledVector(along, distance).toArray() as Vec3;
  const parts: THREE.BufferGeometry[] = [part(rod(SHANK.foot, SHANK.top, 0.15, 6), IRON.iron)];
  // The ring at the top, in the same plane as the arms.
  parts.push(part(torus(0.3, 0.07, 12, 4), IRON.iron, { p: point(top, 0.36), r: [-lean, 0, 0] }));
  // The bar across near the top, at right angles to the arms as on a real
  // anchor, so one or the other is across the view from every side; a knob at each end.
  const bar = new THREE.Vector3(...point(top, -0.32));
  const crossways = new THREE.Vector3(1, 0, 0).cross(along).normalize();
  const barAt = (reach: number) => bar.clone().addScaledVector(crossways, reach).toArray() as Vec3;
  parts.push(part(rod(barAt(-0.62), barAt(0.62), 0.09, 6), IRON.iron));
  for (const side of [-1, 1]) parts.push(part(ball(0.12, 0), IRON.ironDark, { p: barAt(side * 0.66) }));
  // The arms: a curve through the crown at the foot of the shank, up to a point on each side.
  const R = 0.95;
  const spread = 1.15;
  const crown = foot.clone().addScaledVector(along, 0.28);
  const centre = crown.clone().addScaledVector(along, R);
  parts.push(part(torus(R, 0.12, 12, 5, spread * 2), IRON.ironDark, { p: centre.toArray() as Vec3, r: [-lean, 0, -Math.PI / 2 - spread] }));
  const across = new THREE.Vector3(1, 0, 0);
  for (const side of [-1, 1]) {
    const angle = -Math.PI / 2 + side * spread;
    const tip = centre.clone().addScaledVector(across, R * Math.cos(angle)).addScaledVector(along, R * Math.sin(angle));
    // On along the curve beyond the tip.
    const onward = across
      .clone()
      .multiplyScalar(-Math.sin(angle) * side)
      .addScaledVector(along, Math.cos(angle) * side)
      .normalize();
    parts.push(part(at(cone(0.24, 0.42, 4), { s: [1, 1, 0.35] }), IRON.rust, { p: tip.addScaledVector(onward, 0.12).toArray() as Vec3, r: turnTo(onward, UP) }));
  }
  // An iron chain, hanging from the side of the ring down to the sand, where
  // it lies a little way out from the foot: each link a quarter turn from the
  // last, so they hook through one another.
  const ringSide = new THREE.Vector3(...point(top, 0.36)).add(new THREE.Vector3(0.3, 0, 0));
  const chain = new THREE.CatmullRomCurve3([
    ringSide,
    new THREE.Vector3(0.6, 1.7, -0.86),
    new THREE.Vector3(0.84, 0.6, -0.82),
    new THREE.Vector3(0.97, 0.1, -0.55),
    new THREE.Vector3(1.08, 0.07, -0.05),
  ]);
  const LINK = { radius: 0.12, tube: 0.035, stretch: 1.5, spacing: 0.36 };
  const links = Math.round(chain.getLength() / LINK.spacing);
  for (let i = 0; i <= links; i++) {
    const spot = chain.getPointAt(i / links);
    const link = at(torus(LINK.radius, LINK.tube, 5, 3), { s: [1, LINK.stretch, 1] });
    parts.push(part(link, IRON.chain, { p: spot.toArray() as Vec3, r: turnTo(chain.getTangentAt(i / links), UP, ((i % 2) * Math.PI) / 2) }));
  }
  // Patches of rust.
  for (const [distance, size] of [
    [0.9, 0.12],
    [1.9, 0.1],
  ]) {
    const spot = new THREE.Vector3(...point(foot, distance)).add(new THREE.Vector3(0.06, 0.03, 0.12));
    parts.push(part(ball(1, 0), IRON.rust, { p: spot.toArray() as Vec3, s: [size * 1.2, size, size * 0.7] }));
  }
  return merge(parts);
}

// ---------------------------------------------------------------------------
// The treasure chest and the diving helmet
// ---------------------------------------------------------------------------

/** What stops Milo at the treasure chest: its box. */
export const CHEST_SOLID: SolidBox = { at: [0, 0.275, -0.125], half: [0.65, 0.375, 0.425] };

/**
 * A treasure chest, facing +z: a box of dark wood with gold bands, its lid
 * standing open at the back over a heap of gold with a pink gem on top, and
 * a few coins spilled on the sand in front.
 */
export function buildChest(): THREE.BufferGeometry {
  const [x0, y0, z0] = CHEST_SOLID.at;
  const [hx, hy, hz] = CHEST_SOLID.half;
  const rim = y0 + hy;
  const back = z0 - hz;
  const parts: THREE.BufferGeometry[] = [];
  parts.push(paintFaces(at(bandedBox(hx * 2, hy * 2, hz * 2, 4), { p: [x0, y0, z0] }), (m) => (Math.floor((m.y - (y0 - hy)) / ((hy * 2) / 4)) % 2 === 0 ? TREASURE.woodDark : TREASURE.wood)));
  for (const x of [-0.38, 0.38]) parts.push(part(box(0.1, hy * 2 + 0.02, hz * 2 + 0.03), TREASURE.band, { p: [x, y0, z0] }));
  parts.push(part(box(hx * 2 + 0.02, 0.08, hz * 2 + 0.02), TREASURE.band, { p: [x0, rim - 0.05, z0] }));
  parts.push(part(box(0.2, 0.22, 0.05), TREASURE.gold, { p: [0, rim - 0.18, z0 + hz + 0.02] }));
  // The heap of gold, rising over the rim, with the gem on top.
  parts.push(paintFaces(at(dome(0.58, 12, 4), { p: [x0, rim - 0.07, z0], s: [1, 0.5, 0.68] }), (m) => (noise(m.x, m.y, m.z, 41) > 0 ? TREASURE.gold : TREASURE.goldDark)));
  parts.push(part(new THREE.OctahedronGeometry(0.14).deleteAttribute("uv"), TREASURE.gem, { p: [0.08, rim + 0.33, z0 + 0.02], s: [1, 1.3, 1] }));
  // The lid, built shut and then swung open about its hinge at the back of the rim.
  const lidHalf = new THREE.CylinderGeometry(hz, hz, hx * 2 + 0.02, 10, 1, false, 0, Math.PI);
  lidHalf.deleteAttribute("uv");
  const lid = merge([
    part(box(hx * 2 + 0.02, 0.06, hz * 2 + 0.02), TREASURE.woodDark, { p: [x0, rim + 0.03, z0] }),
    part(lidHalf, TREASURE.wood, { p: [x0, rim + 0.06, z0], r: [0, 0, Math.PI / 2], s: [0.65, 1, 1] }),
    ...[-0.38, 0.38].map((x) => part(new THREE.CylinderGeometry(hz + 0.02, hz + 0.02, 0.1, 10, 1, false, 0, Math.PI).deleteAttribute("uv"), TREASURE.band, { p: [x, rim + 0.06, z0], r: [0, 0, Math.PI / 2], s: [0.65, 1, 1] })),
  ]);
  const hinge = new THREE.Matrix4()
    .makeTranslation(0, rim, back)
    .multiply(new THREE.Matrix4().makeRotationX(-(110 * Math.PI) / 180))
    .multiply(new THREE.Matrix4().makeTranslation(0, -rim, -back));
  parts.push(lid.applyMatrix4(hinge));
  // Coins spilled on the sand in front.
  for (const [x, z, tilt, colour] of [
    [0.2, 0.55, 0, TREASURE.gold],
    [-0.28, 0.68, 0.25, TREASURE.goldDark],
    [0.45, 0.82, 0, TREASURE.gold],
    [-0.02, 0.95, -0.2, TREASURE.gold],
  ] as const) {
    parts.push(part(cylinder(0.1, 0.1, 0.03, 8), colour, { p: [x, 0.02, z], r: [tilt, 0, tilt * 0.5] }));
  }
  return merge(parts);
}

/** What stops Milo at the diving helmet. */
export const HELMET_SOLID: SolidPost = { x: 0, z: 0, radius: 0.62, from: -0.2, to: 1.3 };

/**
 * An old brass diving helmet sitting on its collar in the sand, as tall as
 * Milo, facing +z: round windows of blue glass at the front and on both
 * sides, bolts round its collar, and a little valve on top.
 */
export function buildHelmet(): THREE.BufferGeometry {
  const HEAD = { y: 0.82, radius: 0.55 };
  const parts: THREE.BufferGeometry[] = [
    paint(
      turned(
        [
          [0.8, -0.12],
          [0.78, 0.06],
          [0.62, 0.24],
          [0.5, 0.36],
        ],
        14,
      ),
      BRASS.brassDark,
    ),
    part(torus(0.48, 0.06, 12, 3), BRASS.brass, { p: [0, 0.36, 0], r: [Math.PI / 2, 0, 0] }),
    paintGradient(at(ball(HEAD.radius, 1), { p: [0, HEAD.y, 0] }), BRASS.brassDark, BRASS.brass),
    part(cylinder(0.08, 0.1, 0.12, 8), BRASS.brassDark, { p: [0, HEAD.y + HEAD.radius + 0.02, 0] }),
    part(rod([0, HEAD.y + 0.05, -HEAD.radius + 0.05], [0, HEAD.y - 0.05, -HEAD.radius - 0.2], 0.07, 6), BRASS.brassDark),
  ];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TURN + 0.26;
    parts.push(part(ball(0.05, 0), BRASS.bolt, { p: [Math.cos(a) * 0.7, 0.13, Math.sin(a) * 0.7] }));
  }
  // The windows: the big one at the front with a shine on it, and one on each side.
  parts.push(...roundWindow([0, HEAD.y, HEAD.radius + 0.01], 0.22, BRASS.glass, BRASS.brass));
  parts.push(part(ball(1, 0), BRASS.glassShine, { p: [-0.07, HEAD.y + 0.08, HEAD.radius + 0.05], s: [0.06, 0.06, 0.02] }));
  for (const side of [-1, 1]) parts.push(...roundWindow([side * (HEAD.radius + 0.01), HEAD.y + 0.02, 0.04], 0.16, BRASS.glass, BRASS.brass, [0, Math.PI / 2, 0]));
  return merge(parts);
}

// ---------------------------------------------------------------------------
// Brain corals
// ---------------------------------------------------------------------------

/**
 * A brain coral: a round boulder as tall and as wide as the layout says,
 * sunk a little into the sand, with winding grooves cut all over it like a
 * walnut, darker than the ridges between them, in a colour of its own.
 */
export function buildBrainCoral(spec: BrainCoralSpec, tint: number): THREE.BufferGeometry {
  const SIDES = 26;
  const ROWS = 12;
  /** How far round from the top the boulder goes before it meets the sand. */
  const FOOT = 2.35;
  const outline: [number, number][] = [];
  for (let k = 0; k <= ROWS; k++) {
    const a = FOOT * (1 - k / ROWS);
    outline.push([Math.sin(a), Math.cos(a)]);
  }
  const geometry = turned(outline, SIDES);
  const seed = tint * 1.7;
  /** Near 0 along the middle of a groove: waves across the boulder, bent this way and that. */
  const wave = (n: THREE.Vector3) =>
    Math.sin(5.2 * n.x + 1.6 * Math.sin(3.1 * n.z + 1.3 * n.y + seed) + 1.2 * n.y + 0.8 * Math.sin(4.3 * n.y - 2.2 * n.z + seed * 2));
  const positions = geometry.attributes.position;
  const n = new THREE.Vector3();
  for (let i = 0; i < positions.count; i++) {
    n.fromBufferAttribute(positions, i).normalize();
    const deep = Math.max(0, 1 - Math.abs(wave(n)) / 0.5);
    n.multiplyScalar(1 - 0.22 * deep);
    positions.setXYZ(i, n.x, n.y, n.z);
  }
  // How much of a groove each corner is, judged before the boulder is stretched to its size.
  const depth = Array.from({ length: positions.count }, (_, i) => smoothstep(0.6, 0.25, Math.abs(wave(n.fromBufferAttribute(positions, i).normalize()))));
  // As tall as the layout says from just under the sand, and exactly as wide.
  let low = Infinity;
  let high = -Infinity;
  let wide = 0;
  for (let i = 0; i < positions.count; i++) {
    low = Math.min(low, positions.getY(i));
    high = Math.max(high, positions.getY(i));
    wide = Math.max(wide, Math.hypot(positions.getX(i), positions.getZ(i)));
  }
  const SUNK = 0.12;
  for (let i = 0; i < positions.count; i++) {
    positions.setXYZ(
      i,
      (positions.getX(i) / wide) * spec.radius,
      -SUNK + ((positions.getY(i) - low) / (high - low)) * (spec.height + SUNK),
      (positions.getZ(i) / wide) * spec.radius,
    );
  }
  geometry.computeVertexNormals();
  const ridge = BRAIN_TINTS[tint % BRAIN_TINTS.length];
  // The corners are painted, not the faces: the grooves wind over the boulder with soft edges.
  const coral = paint(geometry, ridge);
  const { color } = coral.attributes;
  for (let i = 0; i < color.count; i++) {
    const share = depth[i] < 0.27 ? 1 : 1 - 0.38 * depth[i];
    color.setXYZ(i, color.getX(i) * share, color.getY(i) * share, color.getZ(i) * share);
  }
  return coral;
}

// ---------------------------------------------------------------------------
// Giant anemones
// ---------------------------------------------------------------------------

/** One giant anemone as it is built, before each is scaled to its own height: how tall, how wide its column, how far its arms reach. */
export const ANEMONE_SIZE = { height: 2.4, column: 0.6, crown: 1.25 };

/**
 * A giant anemone: a thick column with a dozen and more soft arms spreading
 * up and out from the top. It is painted in greys that take the garden's
 * colour, paler towards the tips of its arms, and only its arms wave.
 */
export function buildGiantAnemone(): THREE.BufferGeometry {
  const { height: H, column: C, crown: K } = ANEMONE_SIZE;
  const DISC = 1.5;
  const stalk = turned(
    [
      [C, -0.2],
      [C * 0.97, 0.3],
      [C * 0.86, 0.85],
      [C * 0.92, 1.25],
      [C * 1.25, DISC],
      [C * 0.6, DISC + 0.1],
      [0, DISC + 0.05],
    ],
    12,
  );
  const arms: THREE.BufferGeometry[] = [];
  const OUTER = 16;
  for (let i = 0; i < OUTER; i++) {
    const a = (i / OUTER) * TURN;
    const reach = K - 0.05 * (i % 2);
    const tipY = H - 0.18 * ((i * 5) % 3) * 0.5;
    const base: Vec3 = [Math.cos(a) * 0.68, DISC + 0.02, Math.sin(a) * 0.68];
    const bend: Vec3 = [Math.cos(a + 0.08) * 0.98, DISC + 0.45 + 0.05 * (i % 3), Math.sin(a + 0.08) * 0.98];
    const tip: Vec3 = [Math.cos(a + 0.12) * reach, tipY, Math.sin(a + 0.12) * reach];
    arms.push(limb(base, bend, 0.1, 0.075), limb(bend, tip, 0.075, 0));
  }
  const INNER = 8;
  for (let i = 0; i < INNER; i++) {
    const a = ((i + 0.5) / INNER) * TURN;
    arms.push(limb([Math.cos(a) * 0.38, DISC + 0.08, Math.sin(a) * 0.38], [Math.cos(a) * 0.78, DISC + 0.75, Math.sin(a) * 0.78], 0.075, 0));
  }
  const column = paintEach(stalk, (p) => TINT_MID.clone().lerp(TINT_PALE, Math.min(1, Math.max(0, p.y / DISC))), 1);
  const soft = paintEach(
    merge(arms.map((arm) => paint(arm, TINT_PALE))),
    (p) => TINT_PALE.clone().lerp(TINT_LIGHT, Math.min(1, Math.max(0, (out(p) - 0.6) / (K - 0.6)))),
    1,
    (p) => Math.min(1, Math.max(0.05, (p.y - DISC) / (H - DISC))),
  );
  return merge([column, soft]);
}

// ---------------------------------------------------------------------------
// Opal's den
// ---------------------------------------------------------------------------

/** What stops Milo at Opal's den. */
export const DEN_SOLID: SolidPost = { x: 0, z: 0, radius: 1, from: -0.3, to: 1.5 };

/**
 * Opal's den, facing +z: a snug dome of stones as tall as the layout says,
 * with a little stone porch round a dark doorway down at the sand, and shells
 * laid all round it.
 */
export function buildDen(): THREE.BufferGeometry {
  const seed = seedOf("opal-den");
  const top = DEN.height;
  const stones = stoneAt(seed, 0, top);
  const domeOfStones = turned(
    [
      [1.05, -0.15],
      [1.08, 0.35],
      [0.98, 0.85],
      [0.72, 1.35],
      [0.38, top - 0.08],
      [0, top],
    ],
    12,
  );
  const parts: THREE.BufferGeometry[] = [paintFaces(faceted(roughen(domeOfStones, seed, 0.05, 0)), stones)];
  // The porch: an arch of stones over the doorway, on two low walls.
  const PORCH = { from: 0.55, to: 1.18, radius: 0.58, rise: 0.25 };
  const roof = new THREE.CylinderGeometry(PORCH.radius, PORCH.radius, PORCH.to - PORCH.from, 8, 1, true, -Math.PI / 2, Math.PI);
  roof.deleteAttribute("uv");
  parts.push(paintFaces(faceted(at(roof, { p: [0, PORCH.rise, (PORCH.from + PORCH.to) / 2], r: [-Math.PI / 2, 0, 0] })), stones));
  for (const side of [-1, 1]) {
    parts.push(paintFaces(faceted(at(box(0.14, PORCH.rise + 0.1, PORCH.to - PORCH.from), { p: [side * (PORCH.radius - 0.07), (PORCH.rise - 0.1) / 2, (PORCH.from + PORCH.to) / 2] })), stones));
  }
  // The doorway: a dark arch, square at its foot and round at its top.
  const DOOR = { half: 0.4, spring: 0.3 };
  const outline: Vec3[] = [
    [-DOOR.half, -0.02, PORCH.to + 0.01],
    [DOOR.half, -0.02, PORCH.to + 0.01],
  ];
  for (let k = 0; k <= 8; k++) {
    const a = (k / 8) * Math.PI;
    outline.push([Math.cos(a) * DOOR.half, DOOR.spring + Math.sin(a) * DOOR.half, PORCH.to + 0.01]);
  }
  parts.push(paint(polygon(outline, [0, 0, 1]), DOORWAY));
  // Shells all round, but not in front of the door.
  for (const [k, a] of [-2.6, -1.35, -0.35, 0.45, 1.05, 2.25, 2.95].entries()) {
    parts.push(part(dome(0.13, 6, 2), SHELLS[k % SHELLS.length], { p: [Math.cos(a) * 1.22, 0, Math.sin(a) * 1.22], r: [0, a, 0], s: [1, 0.45, 0.8] }));
  }
  return merge(parts);
}

// ---------------------------------------------------------------------------
// Della's finish flag
// ---------------------------------------------------------------------------

/** What stops Milo at the finish flag: its pole. */
export const FLAG_SOLID: SolidPost = { x: 0, z: 0, radius: 0.12, from: -0.3, to: FINISH_FLAG.height - 0.1 };

/** Della's finish flag: a pale pole with a knob on top, flying a cloth of light and dark checks high over Milo's head. */
export function buildFinishFlag(): THREE.BufferGeometry {
  const top = FINISH_FLAG.height;
  const KNOB = 0.1;
  const CLOTH = { from: 0.06, length: 1.2, low: 1.65, high: 2.4, columns: 4, rows: 3 };
  const rows: Vec3[][] = [];
  const STEPS = CLOTH.columns * 2;
  for (let r = 0; r <= CLOTH.rows; r++) {
    const y = CLOTH.high - ((CLOTH.high - CLOTH.low) * r) / CLOTH.rows;
    const row: Vec3[] = [];
    for (let j = 0; j <= STEPS; j++) {
      const x = CLOTH.from + (CLOTH.length * j) / STEPS;
      row.push([x, y - 0.05 * (x / CLOTH.length), 0.07 * Math.sin(x * 4)]);
    }
    rows.push(row);
  }
  const square = CLOTH.length / CLOTH.columns;
  const band = (CLOTH.high - CLOTH.low) / CLOTH.rows;
  const cloth = paintFaces(sheet(rows, "each"), (m) => {
    const column = Math.floor((m.x - CLOTH.from) / square);
    const row = Math.floor((CLOTH.high - m.y) / band);
    return (column + row) % 2 === 0 ? FLAG_CHECKS.light : FLAG_CHECKS.dark;
  });
  return merge([
    part(cylinder(0.05, 0.06, top - KNOB + 0.3, 6), FLAG_CHECKS.pole, { p: [0, (top - KNOB - 0.3) / 2, 0] }),
    part(ball(KNOB, 1), FLAG_CHECKS.pole, { p: [0, top - KNOB, 0] }),
    cloth,
    part(faceted(roughen(ball(0.3, 0), 11, 0.12, 0)), STONE.mid, { p: [0, 0, 0], s: [1, 0.55, 1] }),
  ]);
}

// ---------------------------------------------------------------------------
// Simon's nursery
// ---------------------------------------------------------------------------

/**
 * Simon's nursery: a round bed of soft green sea grass lying low on the
 * sand, with a little pink coral cradle at each of the five places where his
 * babies sleep, and tufts of grass between them.
 */
export function buildNursery(): THREE.BufferGeometry {
  const R = NURSERY.radius;
  const parts: THREE.BufferGeometry[] = [
    paintFaces(
      turned(
        [
          [R, -0.12],
          [R - 0.04, 0.06],
          [R - 0.3, 0.12],
          [0, 0.14],
        ],
        16,
      ),
      (m) => (out(m) > R - 0.25 ? NURSERY_BED.bedEdge : NURSERY_BED.bed),
    ),
  ];
  for (const place of NURSERY_PLACES) {
    const cradle = turned(
      [
        [0.2, 0.08],
        [0.3, 0.14],
        [0.34, 0.3],
        [0.3, 0.32],
        [0.24, 0.2],
        [0, 0.17],
      ],
      10,
    );
    parts.push(paintFaces(at(cradle, { p: [place.x - NURSERY.x, 0, place.z - NURSERY.z] }), (m) => (m.y > 0.28 || m.y < 0.2 ? NURSERY_BED.cradle : NURSERY_BED.cradleDark)));
  }
  // Tufts of sea grass between the cradles, and one in the middle.
  const tufts: Vec3[] = NURSERY_PLACES.map((_, i): Vec3 => {
    const a = 0.5 + ((i + 0.5) * TURN) / NURSERY_PLACES.length;
    return [Math.cos(a) * 1.55, 0.1, Math.sin(a) * 1.55];
  });
  tufts.push([0, 0.12, 0]);
  for (const [k, [x, y, z]] of tufts.entries()) {
    const blades: Triangle[] = [];
    for (let b = 0; b < 3; b++) {
      const a = (b / 3) * TURN + k;
      const lean = 0.08;
      blades.push([
        [x + Math.cos(a + 1.6) * 0.05, y, z + Math.sin(a + 1.6) * 0.05],
        [x - Math.cos(a + 1.6) * 0.05, y, z - Math.sin(a + 1.6) * 0.05],
        [x + Math.cos(a) * lean, y + 0.3 + 0.05 * b, z + Math.sin(a) * lean],
      ]);
    }
    parts.push(paint(twoSided(blades, "each"), k % 2 === 0 ? NURSERY_BED.bed : NURSERY_BED.bedEdge));
  }
  return merge(parts);
}
