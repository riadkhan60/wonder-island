/**
 * The landmarks of Builder's Town, each built once as one painted piece: the
 * six half-built houses, with scaffolding up one side and a porch out to the
 * door each is waiting for; Milo's site hut; the digger's shed; Bea's lodge
 * of mud and sticks, and her dam across the stream; the fountain in the
 * square; the brick steps and the bouncy cushion; the fences and bollards of
 * the new road; and the road bridge. The still parts of the games' machines
 * have a file of their own (see works). Every model stands at the origin on
 * the ground, looking out along +z, unless it says it is built where it
 * stands; where it is put and what stops Milo there is for the scene to say
 * (see Props and solids).
 */
import * as THREE from "three";
import { bridgeDeckHeight, BRIDGE_RAIL_INSET } from "@/game/world/props";
import { CRANE, DIGGER_SHED, FOUNTAIN, HOME, HOUSES, LODGE, RAMP, ROAD_BOLLARDS, ROAD_FENCES, SCALE } from "@/game/world/town/layout";
import { STREAM } from "@/game/world/town/sites";
import { terrainHeight } from "@/game/world/town/terrain";
import type { BouncerSpec, BridgeSpec, Point3, StepSpec } from "@/game/world/types";
import type { BridgeColors } from "../../lib/bridge";
import { at, box, cylinder, disc, dome, extrude, faceted, merge, paint, paintFaces, paintGradient, rod, skin, torus, turned, type Vec3 } from "../../lib/geometry";
import { lidless } from "./models";
import { BARRIER, BASIN, BRICKS, BRICKWORK, CABIN, DECK, PADDING, SCAFFOLD, SHED, SITE, STICKS, TIMBER } from "./palette";
import { buildCraneMast, buildRampFrame, buildRampRun, buildScaleFrame, buildTrenchEdge } from "./works";

type Place = Point3 & { yaw: number };

// ---------------------------------------------------------------------------
// Building blocks
// ---------------------------------------------------------------------------

/** A finished piece stood at a place, turned the way the place looks. */
function standing(geometry: THREE.BufferGeometry, place: Place): THREE.BufferGeometry {
  return at(geometry, { p: [place.x, place.y, place.z], r: [0, place.yaw, 0] });
}

/** A box from one corner to the other. Not painted yet. */
function boxBetween(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): THREE.BufferGeometry {
  return at(box(x1 - x0, y1 - y0, z1 - z0), { p: [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2] });
}

/** The same without the face underneath, for what lies on the ground or on something else. Not painted yet. */
function lidlessBetween(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): THREE.BufferGeometry {
  return at(lidless(x1 - x0, y1 - y0, z1 - z0), { p: [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2] });
}

/** A sharp-edged piece the same all along: a shape drawn across (x) and up (y), pushed out along z from -length/2 to length/2. Not painted yet. */
function prism(points: readonly (readonly [number, number])[], length: number): THREE.BufferGeometry {
  return extrude(new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y))), length, 0);
}

/** An arch's outline, from the foot of its left side up, over its round top and down to the foot of its right side. */
function archPoints(half: number, spring: number, segments = 8): [number, number][] {
  const points: [number, number][] = [[-half, 0]];
  for (let i = 0; i <= segments; i++) {
    const angle = Math.PI - (i / segments) * Math.PI;
    points.push([half * Math.cos(angle), spring + half * Math.sin(angle)]);
  }
  points.push([half, 0]);
  return points;
}

// ---------------------------------------------------------------------------
// The half-built houses
// ---------------------------------------------------------------------------

/**
 * A half-built house: half its width and depth, how thick its walls are, how
 * high they are built at the front and at the back, the concrete slab inside
 * them, the door hole and the windows, the scaffolding up its +x side (from
 * its inner to its outer edge, half its length, the height of its poles and
 * the height of each deck of planks), and the porch of boards out to where its
 * door waits to be hung.
 */
export const HOUSE_SIZE = {
  half: 2.0,
  wall: 0.24,
  front: 2.5,
  back: 1.9,
  slab: 0.12,
  door: { half: 0.55, height: 2.0 },
  window: { half: 0.4, sill: 0.9, head: 1.6 },
  scaffold: { inner: 2.12, outer: 2.85, half: 1.4, top: 2.7, decks: [1.25, 2.45] },
  porch: { half: 0.75, to: 5.7, height: 0.04 },
} as const;

/** How deep the concrete lintel over a house's door hole is. */
const LINTEL = 0.2;
/** How many boards a porch is laid of, and the gap between them. */
const PORCH_BOARDS = 11;
const PORCH_GAP = 0.03;

/** A brick of a house's wall as it is drawn: how long and how high it is, and how far it stands out. */
export const WALL_BRICK = { long: 0.34, high: 0.145, proud: 0.008 } as const;

/**
 * Bricks that show in the walls of a house: a few in every course, each
 * where a brick would lie, every course half a brick further on than the one
 * below, in the lighter and the darker red. The rest of the wall stays smooth,
 * so that it reads as brick from the street and does not flicker from afar.
 */
function layBricks(): THREE.BufferGeometry[] {
  const { half, wall, front, back, door, window } = HOUSE_SIZE;
  const { long, high, proud } = WALL_BRICK;
  const inner = half - wall;
  const topOfSide = (z: number) => (z > inner / 3 ? front : z > -inner / 3 ? (front + back) / 2 : back);
  // Each wall as seen from outside: how it is turned, how high it is at a place along it, and the hole in it with its concrete.
  const walls = [
    { turn: 0, top: () => front, hole: { from: -door.half - 0.2, to: door.half + 0.2, low: 0, high: door.height + LINTEL } },
    { turn: Math.PI, top: () => back, hole: { from: -window.half - 0.05, to: window.half + 0.05, low: window.sill - 0.06, high: window.head } },
    // Along the side on the right, seen from outside, z runs from the front to the back; along the other, from the back to the front.
    { turn: Math.PI / 2, top: (x: number) => topOfSide(-x), hole: { from: 0.65 - window.half, to: 0.75 + window.half, low: window.sill - 0.06, high: window.head } },
    { turn: -Math.PI / 2, top: (x: number) => topOfSide(x), hole: { from: -0.75 - window.half, to: -0.65 + window.half, low: window.sill - 0.06, high: window.head } },
  ];
  const bricks: THREE.BufferGeometry[] = [];
  walls.forEach(({ turn, top, hole }, w) => {
    for (let course = 0; course * high < front; course++) {
      const [low, up] = [course * high + 0.012, (course + 1) * high - 0.012];
      for (let k = -7; k < 7; k++) {
        const from = (k + (course % 2) / 2) * long + 0.012;
        const to = from + long - 0.024;
        const pick = (course * 7 + k * 11 + w * 5 + ((course * k) % 3) * 4 + 700) % 14;
        if (pick > 3 || from < -half + 0.02 || to > half - 0.02 || up > Math.min(top(from), top(to)) - 0.01) continue;
        if (to > hole.from && from < hole.to && up > hole.low && low < hole.high) continue;
        const edge = (y: number): Vec3[] => [[from, y, half + proud], [to, y, half + proud]];
        bricks.push(paint(at(skin([edge(up), edge(low)]), { r: [0, turn, 0] }), pick % 2 ? BRICKS[0] : BRICKWORK.pale));
      }
    }
  });
  return bricks;
}

/**
 * One half-built house, open to the sky: brick walls built up to their full
 * height at the front and three courses lower at the back, stepping down
 * along the sides between; a dark hole in the front wall where its door will
 * hang, boarded across, under a concrete lintel; dark window holes in the
 * sides and back; a concrete slab inside; scaffolding up its +x side; and a
 * porch of boards from its door hole out past where its new door waits.
 */
export function buildHouse(): THREE.BufferGeometry {
  const { half, wall, front, back, slab: floor, door, window, scaffold, porch } = HOUSE_SIZE;
  const inner = half - wall;
  const between = (front + back) / 2;

  // The brick walls, shaded from their foot to their top.
  const walls = [
    boxBetween(-half, -door.half, 0, front, inner, half),
    boxBetween(door.half, half, 0, front, inner, half),
    boxBetween(-door.half, door.half, door.height + LINTEL, front, inner, half),
    boxBetween(-half, half, 0, back, -half, -inner),
    ...[-1, 1].flatMap((side) =>
      [
        [inner / 3, inner, front],
        [-inner / 3, inner / 3, between],
        [-inner, -inner / 3, back],
      ].map(([z0, z1, top]) => boxBetween(side > 0 ? inner : -half, side > 0 ? half : -inner, 0, top, z0, z1)),
    ),
    // A lone brick or two laid on the lower walls, as if the builders stopped for lunch.
    boxBetween(inner, half, between, between + 0.1, 0.05, 0.4),
    boxBetween(-half, -inner, between, between + 0.1, -0.45, -0.1),
  ];
  const parts = [paintGradient(merge(walls.map((piece) => paint(piece, BRICKS[1]))), BRICKS[2], SITE.brick), ...layBricks()];

  // The door hole, dark behind the boards nailed across it, on a concrete threshold under a concrete lintel.
  for (const [y0, y1] of [
    [floor, door.height / 2],
    [door.height / 2, door.height],
  ]) {
    parts.push(paint(boxBetween(-door.half, door.half, y0, y1, inner + 0.02, inner + 0.08), BRICKWORK.hole));
  }
  parts.push(paint(boxBetween(-door.half, door.half, 0, floor, inner, half), BRICKWORK.slab));
  parts.push(paint(boxBetween(-door.half - 0.2, door.half + 0.2, door.height, door.height + LINTEL, inner - 0.02, half + 0.02), BRICKWORK.lintel));
  for (const y of [0.55, 1.15, 1.7]) parts.push(paint(boxBetween(-door.half - 0.13, door.half + 0.13, y - 0.09, y + 0.09, half, half + 0.04), BRICKWORK.board));
  parts.push(paint(at(box(0.16, 1.88, 0.04), { p: [0, 1.125, half + 0.06], r: [0, 0, -0.692] }), BRICKWORK.board));

  // Window holes through the side walls and the back, each on a concrete sill.
  for (const side of [-1, 1]) {
    const [x0, x1] = side > 0 ? [inner - 0.01, half + 0.01] : [-half - 0.01, -inner + 0.01];
    parts.push(paint(boxBetween(x0, x1, window.sill, window.head, -0.7 - window.half, -0.7 + window.half), BRICKWORK.hole));
    const [s0, s1] = side > 0 ? [half - 0.01, half + 0.06] : [-half - 0.06, -half + 0.01];
    parts.push(paint(boxBetween(s0, s1, window.sill - 0.06, window.sill, -0.75 - window.half, -0.65 + window.half), BRICKWORK.lintel));
  }
  parts.push(paint(boxBetween(-window.half, window.half, window.sill, window.head, -half - 0.01, -inner + 0.01), BRICKWORK.hole));
  parts.push(paint(boxBetween(-window.half - 0.05, window.half + 0.05, window.sill - 0.06, window.sill, -half - 0.06, -half + 0.01), BRICKWORK.lintel));

  // The slab inside, and a few bricks waiting on it.
  parts.push(paint(lidlessBetween(-inner, inner, 0, floor, -inner, inner), BRICKWORK.slab));
  parts.push(paint(lidlessBetween(-1.2, -0.5, floor, floor + 0.15, -1.3, -0.95), BRICKS[0]));
  parts.push(paint(lidlessBetween(-1.15, -0.55, floor + 0.15, floor + 0.3, -1.3, -0.95), BRICKS[2]));

  // The porch: boards laid across, from the door hole out past where the door waits.
  const board = (porch.to - half - (PORCH_BOARDS - 1) * PORCH_GAP) / PORCH_BOARDS;
  for (let i = 0; i < PORCH_BOARDS; i++) {
    const z0 = half + i * (board + PORCH_GAP);
    parts.push(paint(lidlessBetween(-porch.half, porch.half, 0, porch.height, z0, z0 + board), BRICKWORK.porch));
  }

  // The scaffolding: poles in two rows, planks at two heights on ledgers between them, and rails and braces up its outer face.
  const { inner: near, outer: far, half: length, top, decks } = scaffold;
  const rows = [near + 0.08, far - 0.07];
  const ends = [-(length - 0.1), length - 0.1];
  for (const x of rows) for (const z of [ends[0], 0, ends[1]]) parts.push(paint(at(cylinder(0.04, 0.04, top, 5), { p: [x, top / 2, z] }), SCAFFOLD.pole));
  const plank = (far - near - 2 * 0.03) / 3;
  for (const deck of decks) {
    for (let k = 0; k < 3; k++) {
      const x0 = near + k * (plank + 0.03);
      parts.push(paint(boxBetween(x0, x0 + plank, deck - 0.05, deck, -length, length), SCAFFOLD.plank));
    }
    for (const z of ends) parts.push(paint(rod([rows[0], deck - 0.08, z], [rows[1], deck - 0.08, z], 0.025, 4), SCAFFOLD.pole));
  }
  const outer = rows[1];
  for (const y of [decks[0] + 0.6, top - 0.08]) parts.push(paint(rod([outer, y, ends[0]], [outer, y, ends[1]], 0.03, 4), SCAFFOLD.pole));
  for (const [from, to] of [
    [
      [outer, 0.1, ends[0]],
      [outer, decks[0] - 0.05, 0],
    ],
    [
      [outer, 0.1, ends[1]],
      [outer, decks[0] - 0.05, 0],
    ],
    [
      [outer, decks[0] + 0.05, 0],
      [outer, decks[1] - 0.05, ends[0]],
    ],
    [
      [outer, decks[0] + 0.05, 0],
      [outer, decks[1] - 0.05, ends[1]],
    ],
  ] as [Vec3, Vec3][]) {
    parts.push(paint(rod(from, to, 0.025, 4), SCAFFOLD.pole));
  }
  return merge(parts);
}

/** All six houses as one model, each on its plot and turned the way its door looks. */
export function buildHouses(): THREE.BufferGeometry {
  const house = buildHouse();
  return merge(HOUSES.map((plot) => standing(house.clone(), plot)));
}

// ---------------------------------------------------------------------------
// Milo's site hut and the digger's shed
// ---------------------------------------------------------------------------

/**
 * Milo's site hut: half its length and width, the sleepers it stands on, the
 * height of its walls, of its roof's ridge and of its roof's flat edge, its
 * yellow door (where it is across the front, half its width, how tall), and
 * the step up to the door (where it is across the front and out from it, half
 * its width and depth, and how high).
 */
export const CABIN_SIZE = {
  halfLength: 2.1,
  halfWidth: 1.2,
  sleepers: 0.3,
  wall: 2.45,
  top: 2.75,
  eave: 0.15,
  door: { across: -0.8, half: 0.45, height: 1.9 },
  step: { across: -0.8, out: 1.45, halfWide: 0.5, halfDeep: 0.25, height: 0.18 },
} as const;

/** A window: a darker frame and a pane of glass, looking out along +z from a wall at z = 0. Not placed yet. */
function hutWindow(width: number, height: number): THREE.BufferGeometry[] {
  return [paint(at(box(width + 0.1, height + 0.1, 0.03), { p: [0, 0, 0.015] }), CABIN.shade), paint(at(box(width, height, 0.03), { p: [0, 0, 0.03] }), CABIN.window)];
}

/** Moves and turns a set of finished parts together. */
function placed(parts: THREE.BufferGeometry[], transform: { p?: Vec3; r?: Vec3 }): THREE.BufferGeometry[] {
  return parts.map((geometry) => at(geometry, transform));
}

/**
 * Milo's site hut: a steel cabin up on timber sleepers, with darker bands and
 * corner posts, a flat roof with a low ridge, windows front, back and at one
 * end, and a safety-yellow door on its front, up a timber step.
 */
export function buildCabin(): THREE.BufferGeometry {
  const { halfLength: long, halfWidth: wide, sleepers, wall, top, eave, door, step } = CABIN_SIZE;
  const over = 0.15;
  const windowHeight = 1.55;
  return merge([
    ...[-1.7, 0, 1.7].map((x) => paint(lidlessBetween(x - 0.15, x + 0.15, 0, sleepers, -wide - 0.1, wide + 0.1), CABIN.sleeper)),
    paint(boxBetween(-long, long, sleepers, wall, -wide, wide), CABIN.wall),
    paint(boxBetween(-long - 0.02, long + 0.02, sleepers, sleepers + 0.15, -wide - 0.02, wide + 0.02), CABIN.shade),
    paint(boxBetween(-long - 0.02, long + 0.02, wall - 0.15, wall, -wide - 0.02, wide + 0.02), CABIN.shade),
    ...[-1, 1].flatMap((sx) => [-1, 1].map((sz) => paint(boxBetween(sx * long - 0.05, sx * long + 0.05, sleepers, wall, sz * wide - 0.05, sz * wide + 0.05), CABIN.shade))),
    paint(boxBetween(-long - over, long + over, wall, wall + eave, -wide - over, wide + over), CABIN.roof),
    paint(
      at(
        prism(
          [
            [-wide, 0],
            [wide, 0],
            [0, top - wall - eave],
          ],
          2 * long,
        ),
        { p: [0, wall + eave, 0], r: [0, Math.PI / 2, 0] },
      ),
      CABIN.roof,
    ),
    paint(boxBetween(door.across - door.half, door.across + door.half, sleepers, sleepers + door.height, wide, wide + 0.04), CABIN.door),
    paint(boxBetween(door.across + door.half - 0.15, door.across + door.half - 0.09, sleepers + 0.9, sleepers + 1.0, wide + 0.04, wide + 0.07), CABIN.roof),
    paint(lidlessBetween(step.across - step.halfWide, step.across + step.halfWide, 0, step.height, step.out - step.halfDeep, step.out + step.halfDeep), CABIN.sleeper),
    ...placed(hutWindow(1.0, 0.65), { p: [1.0, windowHeight, wide] }),
    ...[-1, 1].flatMap((x) => placed(hutWindow(0.8, 0.65), { p: [x, windowHeight, -wide], r: [0, Math.PI, 0] })),
    ...placed(hutWindow(0.7, 0.6), { p: [long, windowHeight, 0], r: [0, Math.PI / 2, 0] }),
  ]);
}

/**
 * The digger's shed: half its width and depth, the height of its walls and
 * of its roof's ridge, how thick its roof is at the eaves, and its wide
 * doorway (half its width, and how tall).
 */
export const SHED_SIZE = { halfWidth: 2.9, halfDepth: 2.3, wall: 3.3, ridge: 4.2, eave: 0.15, door: { half: 1.9, height: 2.9 } } as const;

/**
 * The digger's shed: concrete walls with a darker plinth and corner
 * pilasters, a wide doorway in its front framed in safety yellow under a
 * rolled-up shutter, and an orange roof up to its ridge. Inside it is a warm
 * grey room, with a shelf along its back wall and a bucket on the floor.
 */
export function buildShed(): THREE.BufferGeometry {
  const { halfWidth: wide, halfDepth: deep, wall, ridge, eave, door } = SHED_SIZE;
  /** The room: where its back wall is, and how far in from the doorway's sides everything in it stands. */
  const back = -deep + 0.3;
  const over = 0.15;
  // The roof's underside rests on the side walls' tops and rises to the ridge; its eaves reach out past the walls.
  const rise = (ridge - eave - wall) / wide;
  const low = wall - rise * over;
  return merge([
    // Every face that looks into the room has the colour of the room.
    ...[
      boxBetween(-door.half, door.half, 0, door.height, -deep, back),
      boxBetween(door.half, wide, 0, wall, -deep, deep),
      boxBetween(-wide, -door.half, 0, wall, -deep, deep),
      boxBetween(-door.half, door.half, door.height, wall, -deep, deep),
    ].map((part) => paintFaces(part, ({ x, y, z }) => (Math.abs(x) < door.half + 0.01 && y < door.height + 0.01 && z > back - 0.01 && z < deep - 0.01 ? SHED.inside : SHED.wall))),
    paint(boxBetween(-door.half, door.half, -0.1, 0.03, back, deep), SHED.floor),
    paint(boxBetween(-door.half + 0.2, door.half - 0.2, 1.55, 1.65, back, back + 0.5), SHED.shelf),
    paint(at(cylinder(0.24, 0.17, 0.42, 7), { p: [-1.15, 0.24, back + 0.9] }), SHED.bucket),
    paint(boxBetween(door.half, door.half + 0.12, 0, door.height, deep, deep + 0.04), SHED.frame),
    paint(boxBetween(-door.half - 0.12, -door.half, 0, door.height, deep, deep + 0.04), SHED.frame),
    paint(boxBetween(-door.half - 0.08, door.half + 0.08, door.height, door.height + 0.35, deep, deep + 0.18), SHED.shutter),
    paint(lidlessBetween(-wide - 0.03, wide + 0.03, 0, 0.4, -deep - 0.03, -deep), SHED.shade),
    paint(lidlessBetween(wide, wide + 0.03, 0, 0.4, -deep, deep), SHED.shade),
    paint(lidlessBetween(-wide - 0.03, -wide, 0, 0.4, -deep, deep), SHED.shade),
    ...[-1, 1].flatMap((sx) =>
      [-1, 1].map((sz) => paint(lidlessBetween(sx * wide - 0.08, sx * wide + 0.05, 0, wall, sz * deep - (sz > 0 ? 0.08 : 0.05), sz * deep + (sz > 0 ? 0.05 : 0.08)), SHED.shade)),
    ),
    paint(
      prism(
        [
          [-wide, wall],
          [wide, wall],
          [0, ridge - eave],
        ],
        2 * deep,
      ),
      SHED.wall,
    ),
    paint(
      prism(
        [
          [-wide - over, low],
          [0, ridge - eave],
          [wide + over, low],
          [wide + over, low + eave],
          [0, ridge],
          [-wide - over, low + eave],
        ],
        2 * (deep + over),
      ),
      SHED.roof,
    ),
  ]);
}

// ---------------------------------------------------------------------------
// Bea's lodge and dam
// ---------------------------------------------------------------------------

/**
 * Bea's lodge: how far its heap of mud reaches out, how high it stands, how
 * far out what stops Milo reaches (inside the mud's sloping foot), and its
 * doorway (half its width, and how tall).
 */
export const LODGE_SIZE = { radius: 3.0, height: 2.1, solid: 2.85, door: { half: 0.5, height: 0.9 } } as const;

/** How thick the lodge's and the dam's sticks are. */
const STICK = 0.05;

/**
 * A stick laid on the lodge's mud: its middle on the mud `turn` round from
 * the doorway and `up` the mound (an angle, from its foot to its top), lying
 * up the slope but for a `twist`, `length` long. Not painted yet.
 */
function stickOnMud(turn: number, up: number, length: number, twist: number): THREE.BufferGeometry {
  const { radius, height } = LODGE_SIZE;
  const middle = new THREE.Vector3(radius * Math.cos(up) * Math.sin(turn), height * Math.sin(up), radius * Math.cos(up) * Math.cos(turn));
  const upSlope = new THREE.Vector3(-radius * Math.sin(up) * Math.sin(turn), height * Math.cos(up), -radius * Math.sin(up) * Math.cos(turn)).normalize();
  const round = new THREE.Vector3(Math.cos(turn), 0, -Math.sin(turn));
  middle.addScaledVector(new THREE.Vector3().crossVectors(round, upSlope).normalize(), STICK);
  const way = upSlope.multiplyScalar(Math.cos(twist)).addScaledVector(round, Math.sin(twist)).multiplyScalar(length / 2);
  return rod([middle.x - way.x, middle.y - way.y, middle.z - way.z], [middle.x + way.x, middle.y + way.y, middle.z + way.z], STICK, 5);
}

/** The sticks on the lodge: a ring of long ones low down, clear of the doorway, shorter ones higher up, and a few poking out of its top. */
const LODGE_STICKS: { turn: number; up: number; length: number; twist: number }[] = [
  ...[0.9, 1.55, 2.2, 2.85, 3.5, 4.15, 4.8, 5.45].map((turn, i) => ({ turn, up: 0.42, length: 1.5, twist: i % 2 === 0 ? 0.35 : -0.35 })),
  ...[0.3, 1.5, 2.7, 3.9, 5.1].map((turn, i) => ({ turn, up: 0.95, length: 1.2, twist: i % 2 === 0 ? 0.7 : -0.7 })),
];

/**
 * Bea's lodge: a heap of mud with sticks laid all over it and poking out of
 * its top, and an arched doorway in its side looking out along +z, dark
 * inside, under a frame of darker mud.
 */
export function buildLodge(): THREE.BufferGeometry {
  const { radius, height, door } = LODGE_SIZE;
  const spring = door.height - door.half;
  const front = radius + 0.12;
  const parts = [
    paintGradient(faceted(at(dome(radius, 10, 4), { s: [1, height / radius, 1] })), STICKS.dark, STICKS.mud),
    paint(at(prism([...archPoints(door.half + 0.25, spring), ...archPoints(door.half, spring).reverse()], 0.7), { p: [0, 0, front - 0.35] }), STICKS.dark),
    paint(at(prism(archPoints(door.half, spring), 0.02), { p: [0, 0, front - 0.09] }), STICKS.door),
    ...LODGE_STICKS.map(({ turn, up, length, twist }, i) => paint(stickOnMud(turn, up, length, twist), i % 2 === 0 ? STICKS.light : STICKS.dark)),
  ];
  for (const [from, to] of [
    [
      [0.3, height - 0.15, 0.15],
      [-0.1, height + 0.35, -0.3],
    ],
    [
      [-0.25, height - 0.15, 0.2],
      [0.2, height + 0.3, 0.35],
    ],
    [
      [0.1, height - 0.15, -0.3],
      [-0.3, height + 0.25, 0.1],
    ],
  ] as [Vec3, Vec3][]) {
    parts.push(paint(rod(from, to, STICK, 5), parts.length % 2 === 0 ? STICKS.light : STICKS.dark));
  }
  return merge(parts);
}

/**
 * Bea's dam: half its length from bank to bank; the height of its top and of
 * its foot, deep in the stream's bed; and how far its mud reaches either side
 * of its middle line at its top (its crest) and at its foot.
 */
export const DAM_SIZE = { half: 2.6, top: 0.35, base: -1.3, crest: 0.35, spread: 1.0 } as const;

/** How far below the pond, down the stream, the dam lies. */
const DAM_BELOW_POND = 4;

/** Where the dam lies: right across the stream a little way below where it leaves Bea's pond, its length (+x) across the stream. Its heights are the world's own. */
function damPlace(): Place {
  const [pond, next] = STREAM.points;
  const length = Math.hypot(next.x - pond.x, next.z - pond.z);
  const down = { x: (next.x - pond.x) / length, z: (next.z - pond.z) / length };
  return { x: pond.x + down.x * DAM_BELOW_POND, y: 0, z: pond.z + down.z * DAM_BELOW_POND, yaw: Math.atan2(-down.x, -down.z) };
}

export const DAM_PLACE: Place = damPlace();

/** The sticks on the dam: laid along its top and both its faces, and a few poking up out of them. */
const DAM_STICKS: [Vec3, Vec3][] = [
  [
    [-2.36, 0.39, -0.2],
    [2.19, 0.41, -0.12],
  ],
  [
    [-2.11, 0.4, 0.12],
    [2.4, 0.38, 0.22],
  ],
  [
    [-2.4, -0.1, 0.55],
    [2.27, 0.0, 0.53],
  ],
  [
    [-2.27, -0.05, -0.55],
    [2.36, -0.12, -0.58],
  ],
  [
    [-1.79, -0.5, 0.82],
    [-0.73, 0.5, 0.2],
  ],
  [
    [0.81, -0.45, -0.8],
    [1.87, 0.45, -0.25],
  ],
  [
    [0.24, -0.4, 0.8],
    [1.14, 0.55, 0.3],
  ],
  [
    [-1.3, -0.35, -0.78],
    [-0.33, 0.6, -0.3],
  ],
];

/** Bea's dam: a bank of mud right across the stream from bank to bank, its foot under the bed, its top out of the water, with sticks laid along it. */
export function buildDam(): THREE.BufferGeometry {
  const { half, top, base, crest, spread } = DAM_SIZE;
  return merge([
    paint(
      at(
        prism(
          [
            [-spread, base],
            [spread, base],
            [crest, top],
            [-crest, top],
          ],
          2 * half,
        ),
        { r: [0, Math.PI / 2, 0] },
      ),
      STICKS.mud,
    ),
    ...DAM_STICKS.map(([from, to], i) => paint(rod(from, to, STICK, 5), i % 2 === 0 ? STICKS.light : STICKS.dark)),
  ]);
}

// ---------------------------------------------------------------------------
// The fountain
// ---------------------------------------------------------------------------

/**
 * The fountain in the square: how far its brick wall reaches out and how
 * thick it is, the height of its coping, of its still water and of the floor
 * under the water that Milo wades on, how far its bowl reaches out from the
 * middle and the height of the bowl's lip, and how high its spout stands.
 */
export const FOUNTAIN_SIZE = { rim: 2.4, wall: 0.25, coping: 0.55, water: 0.42, floor: 0.12, bowl: 0.9, lip: 1.37, top: 1.6 } as const;

/** How many sides the fountain's round parts have: the water's edge meets the wall corner for corner. */
const FOUNTAIN_SIDES = 20;

/** The fountain: a round brick wall under a concrete coping, still water inside it, and a column in the middle carrying a bowl and a spout. */
export function buildFountain(): THREE.BufferGeometry {
  const { rim, wall, coping, water, floor, bowl, lip, top } = FOUNTAIN_SIZE;
  const inner = rim - wall;
  const ledge = coping - 0.08;
  // The column carries the bowl, which reaches up from its top to its lip.
  const column = lip - 0.17;
  return merge([
    paintGradient(
      turned(
        [
          [rim, 0],
          [rim, ledge],
          [inner, ledge],
          [inner, water - 0.06],
        ],
        FOUNTAIN_SIDES,
      ),
      BASIN.foot,
      BASIN.wall,
    ),
    paint(
      turned(
        [
          [rim + 0.05, ledge],
          [rim + 0.05, coping],
          [inner - 0.05, coping],
          [inner - 0.05, ledge],
        ],
        FOUNTAIN_SIDES,
      ),
      BASIN.coping,
    ),
    paint(at(disc(inner, FOUNTAIN_SIDES), { p: [0, water, 0] }), BASIN.water),
    paint(at(cylinder(0.2, 0.26, column - (water - floor), 10), { p: [0, (column + water - floor) / 2, 0] }), BASIN.column),
    paint(
      turned(
        [
          [0.18, column - 0.08],
          [bowl, lip - 0.07],
          [bowl, lip],
          [bowl - 0.1, lip],
          [0.2, column + 0.04],
        ],
        FOUNTAIN_SIDES,
      ),
      BASIN.column,
    ),
    paint(at(cylinder(0.06, 0.09, top - column, 8), { p: [0, (top + column) / 2, 0] }), BASIN.column),
  ]);
}

// ---------------------------------------------------------------------------
// The brick steps and the cushion
// ---------------------------------------------------------------------------

/** The pallet under each brick step: how far it reaches out from its middle each way, and how high it stands. */
const STEP_PALLET = { half: 0.66, high: 0.15 } as const;
/** About how high each course of bricks on a step is. */
const COURSE = 0.2;
/** The gap between bricks side by side. */
const SEAM = 0.02;

/** A brick step: bricks stacked on a pallet in courses of three, each course lying across the one below, its flat top at the step's height. */
export function buildBrickStep(step: StepSpec): THREE.BufferGeometry {
  const { half, high } = STEP_PALLET;
  const parts = [
    ...[-1, 0, 1].map((k) => paint(lidlessBetween(k * (half - 0.1) - 0.07, k * (half - 0.1) + 0.07, 0, 0.09, -half, half), TIMBER.dark)),
    ...[-2, -1, 0, 1, 2].map((k) => paint(lidlessBetween(-half, half, 0.09, high, k * 0.28 - 0.1, k * 0.28 + 0.1), TIMBER.light)),
  ];
  const courses = Math.max(1, Math.round((step.height - high) / COURSE));
  const course = (step.height - high) / courses;
  const width = (2 * half - 2 * SEAM) / 3;
  for (let i = 0; i < courses; i++) {
    const y0 = high + i * course;
    const y1 = i === courses - 1 ? step.height : high + (i + 1) * course;
    for (let k = -1; k <= 1; k++) {
      const middle = k * (width + SEAM);
      const [x0, x1, z0, z1] = i % 2 === 0 ? [-half, half, middle - width / 2, middle + width / 2] : [middle - width / 2, middle + width / 2, -half, half];
      parts.push(paint(lidlessBetween(x0, x1, y0, y1, z0, z1), BRICKS[(i + k + 3) % BRICKS.length]));
    }
  }
  return merge(parts);
}

/** How many sides the cushion's round parts have. */
const CUSHION_SIDES = 20;

/** The bouncy cushion: an orange padded drum with a pale, gently domed top, its middle at the height it bounces from, and a seam round its shoulder. */
export function buildCushion(spec: BouncerSpec): THREE.BufferGeometry {
  const { capRadius: radius, capHeight: height } = spec;
  const shoulder = height - 0.08;
  return merge([
    paint(at(cylinder(radius, radius, shoulder, CUSHION_SIDES, true), { p: [0, shoulder / 2, 0] }), PADDING.side),
    paint(
      turned(
        [
          [radius, shoulder],
          [radius - 0.1, shoulder + 0.045],
          [radius * 0.7, height - 0.012],
          [radius * 0.35, height],
        ],
        CUSHION_SIDES,
      ),
      PADDING.top,
    ),
    paint(at(disc(radius * 0.35, CUSHION_SIDES), { p: [0, height, 0] }), PADDING.top),
    paint(at(torus(radius - 0.03, 0.03, CUSHION_SIDES, 4), { p: [0, shoulder, 0], r: [Math.PI / 2, 0, 0] }), PADDING.seam),
  ]);
}

// ---------------------------------------------------------------------------
// The new road's fences and bollards, and the bridges
// ---------------------------------------------------------------------------

/** The fences along the new road: how far apart their posts are, how tall, and the height of each of their two rails. */
export const FENCE_SIZE = { span: 2.5, height: 1.0, rails: [0.45, 0.85] } as const;

/** Both fences along the new road: yellow posts on dark feet all along each run, a white rail and an orange one between them. Built where they stand. */
export function buildFences(): THREE.BufferGeometry {
  const { span, height, rails } = FENCE_SIZE;
  const parts: THREE.BufferGeometry[] = [];
  for (const run of ROAD_FENCES) {
    const length = Math.hypot(run.bx - run.ax, run.bz - run.az);
    const along = { x: (run.bx - run.ax) / length, z: (run.bz - run.az) / length };
    const yaw = Math.atan2(along.x, along.z);
    const point = (s: number) => {
      const x = run.ax + along.x * s;
      const z = run.az + along.z * s;
      return { x, y: terrainHeight(x, z), z };
    };
    const posts: number[] = [];
    for (let s = 0; s < length - span / 2; s += span) posts.push(s);
    posts.push(length);
    for (const s of posts) {
      const { x, y, z } = point(s);
      parts.push(paint(at(lidless(0.12, height, 0.12), { p: [x, y + height / 2, z], r: [0, yaw, 0] }), BARRIER.post));
      parts.push(paint(at(lidless(0.24, 0.12, 0.24), { p: [x, y + 0.06, z], r: [0, yaw, 0] }), BARRIER.foot));
    }
    // The rails, in two lengths that meet at the post nearest the run's middle.
    const middle = posts[Math.floor(posts.length / 2)];
    for (const [from, to] of [
      [0, middle],
      [middle, length],
    ]) {
      const { x, y, z } = point((from + to) / 2);
      rails.forEach((lift, k) => parts.push(paint(at(box(0.06, 0.12, to - from), { p: [x, y + lift, z], r: [0, yaw, 0] }), k === 0 ? BARRIER.band : BARRIER.rail)));
    }
  }
  return merge(parts);
}

/** How tall the bollards across the end of the new road stand. */
export const BOLLARD_SIZE = { height: 0.9 } as const;

/** How many sides a bollard has. */
const BOLLARD_SIDES = 8;

/** The bollards across the end of the new road: yellow, with a dark band round each and a dark foot. Built where they stand. */
export function buildBollards(): THREE.BufferGeometry {
  const { height } = BOLLARD_SIZE;
  return merge(
    ROAD_BOLLARDS.flatMap(({ x, z }) => {
      const y = terrainHeight(x, z);
      return [
        paint(at(cylinder(0.15, 0.15, height, BOLLARD_SIDES, true), { p: [x, y + height / 2, z] }), BARRIER.post),
        paint(at(disc(0.15, BOLLARD_SIDES), { p: [x, y + height, z] }), BARRIER.post),
        paint(at(cylinder(0.16, 0.16, 0.1, BOLLARD_SIDES, true), { p: [x, y + height - 0.25, z] }), BARRIER.foot),
        paint(at(cylinder(0.17, 0.17, 0.06, BOLLARD_SIDES, true), { p: [x, y + 0.03, z] }), BARRIER.foot),
      ];
    }),
  );
}

/** The footbridge's colours: planks in the two timbers by turns, and a safety-yellow knob on every post. */
export const FOOTBRIDGE_COLOURS: BridgeColors = {
  plank: (index) => (index % 2 === 0 ? TIMBER.light : TIMBER.dark),
  knob: () => SITE.yellow,
};

/** How many rows the road bridge's deck is laid in, from end to end, and how many posts each of its railings has. */
const DECK_ROWS = 12;
const RAILING_POSTS = 9;
/** How deep the road bridge's deck is. */
const DECK_DEPTH = 0.4;

/**
 * The road bridge, in the bridge's own space (z along the deck, x across it,
 * y the world's own height): a concrete deck with tarmac on top and a white
 * line near each edge, following the height Milo walks at all the way over,
 * and a railing along each edge where the rails that stop him stand, with a
 * yellow hand rail along its top.
 */
export function buildRoadBridge(bridge: BridgeSpec): THREE.BufferGeometry {
  const half = bridge.width / 2;
  const line = half - BRIDGE_RAIL_INSET;
  const deckAt = (s: number) => bridgeDeckHeight(bridge, s);
  const along = Array.from({ length: DECK_ROWS + 1 }, (_, i) => -bridge.length / 2 + (i / DECK_ROWS) * bridge.length);
  const across = [-half, -(half - 0.3), -(half - 0.45), -(half - 0.6), half - 0.6, half - 0.45, half - 0.3, half];
  const top = paintFaces(skin(along.map((s) => across.map((x): Vec3 => [x, deckAt(s), s]))), (middle) => {
    const out = Math.abs(middle.x);
    if (out > half - 0.3) return DECK.slab;
    if (out > half - 0.6 && out < half - 0.45) return DECK.line;
    return DECK.top;
  });
  const parts = [
    top,
    ...[-1, 1].map((side) =>
      paint(
        skin(
          along.map((s): Vec3[] => [
            [side * half, deckAt(s), s],
            [side * half, deckAt(s) - DECK_DEPTH, s],
          ]),
          side < 0,
        ),
        DECK.slab,
      ),
    ),
    paint(
      skin(
        along.map((s): Vec3[] => [
          [-half, deckAt(s) - DECK_DEPTH, s],
          [half, deckAt(s) - DECK_DEPTH, s],
        ]),
        true,
      ),
      DECK.slab,
    ),
  ];
  const stations = Array.from({ length: RAILING_POSTS }, (_, i) => -(bridge.length / 2 - 0.25) + (i / (RAILING_POSTS - 1)) * (bridge.length - 0.5));
  for (const side of [-1, 1]) {
    const x = side * line;
    for (const s of stations) parts.push(paint(at(lidless(0.1, 1.0, 0.1), { p: [x, deckAt(s) + 0.5, s] }), DECK.rail));
    // The hand rail along the posts' tops, and a rail halfway down, each from every other post to the next but one.
    for (let i = 0; i + 2 < RAILING_POSTS; i += 2) {
      const a = stations[i];
      const b = stations[i + 2];
      parts.push(paint(rod([x, deckAt(a) + 0.98, a], [x, deckAt(b) + 0.98, b], 0.04, 4), DECK.handrail));
      parts.push(paint(rod([x, deckAt(a) + 0.5, a], [x, deckAt(b) + 0.5, b], 0.03, 4), DECK.rail));
    }
  }
  return merge(parts);
}

// ---------------------------------------------------------------------------
// All of it
// ---------------------------------------------------------------------------

/** Every landmark that stands still, as one model, each where it stands: drawn in one go. The crane's cab turns, and is drawn on its own. */
export function buildLandmarks(): THREE.BufferGeometry {
  return merge([
    buildHouses(),
    standing(buildCabin(), HOME),
    standing(buildShed(), DIGGER_SHED),
    standing(buildLodge(), LODGE),
    standing(buildDam(), DAM_PLACE),
    standing(buildFountain(), FOUNTAIN),
    standing(buildCraneMast(), CRANE),
    standing(buildScaleFrame(), SCALE),
    standing(buildRampFrame(), RAMP),
    buildFences(),
    buildBollards(),
    buildTrenchEdge(),
    buildRampRun(),
  ]);
}
