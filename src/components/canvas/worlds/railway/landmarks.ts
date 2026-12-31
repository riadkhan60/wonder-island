/**
 * What stands once at Whistle Junction, as painted geometry: the station and
 * its platform, Gilbert's clock tower, the engine shed, the signal box, the
 * water tower, the hill with the tunnel through it, the viaduct, the seven
 * halts, the crossing's barriers, the bed of ferns, Milo's old carriage, the
 * travelling trunks and the mailbags. Each is built on the origin, its front
 * towards +z, and `buildLandmarks` stands the still ones where the map says.
 * Nothing here knows about React.
 */
import * as THREE from "three";
import {
  CLOCK_TOWER,
  ENGINE_SHED,
  FERN_BED,
  GATE_POSTS,
  HALTS,
  HOME,
  SIGNAL_BOX,
  STATION,
  WATER_TOWER,
} from "@/game/world/railway/layout";
import { lerp, smoothstep } from "@/game/core/math";
import { fbm2D } from "@/game/core/noise";
import { PLATFORM, TUNNEL } from "@/game/world/railway/sites";
import { BASE_HEIGHT, terrainHeight } from "@/game/world/railway/terrain";
import type { BouncerSpec, BridgeSpec, Point3, StepSpec } from "@/game/world/types";
import { at, ball, box, cone, cylinder, disc, merge, paint, paintGradient, part, rod, skin, softBox, torus, turned, type Vec3 } from "../../lib/geometry";
import { PROUD, turnedBy, upright } from "../canyon/landmarks";
import { lidless } from "../town/models";
import { Mason } from "./mason";
import { fernFronds, leafMat } from "./models";
import { BRICK, CARRIAGE, CLOCK_FACE, FERNS, GLASS, GROUND, IRON, LUGGAGE, PAINT, SLATE, STONE, TIMBER, TRACK } from "./palette";

type Piece = THREE.BufferGeometry;
const QUARTER = Math.PI / 2;

const both = (make: (side: number) => Piece[]): Piece[] => [...make(-1), ...make(1)];

/** A model where its landmark stands, turned the way it looks. */
export function standing(model: Piece, place: Point3 & { yaw?: number }): Piece {
  return at(model, { p: [place.x, place.y, place.z], r: [0, place.yaw ?? 0, 0] });
}

// ---------------------------------------------------------------------------
// Pieces the buildings share
// ---------------------------------------------------------------------------

/** A roof with two slopes, its ridge along x: half its length and depth, its eaves and its ridge, with pale boards at its ends. */
function gable(halfLong: number, halfDeep: number, eaves: number, ridge: number, colours: { light: string; dark: string }, trim: string, thick = 0.14): Piece {
  const m = new Mason();
  for (const side of [-1, 1]) {
    // Two bands of slates on each slope, the lower a shade darker.
    for (const [from, to, colour] of [[0, 0.5, colours.light], [0.5, 1, colours.dark]] as const) {
      const p = (t: number, x: number): Vec3 => [x, ridge + (eaves - ridge) * t, side * halfDeep * t];
      const [a, b, c, d] = [p(to, -halfLong), p(to, halfLong), p(from, halfLong), p(from, -halfLong)];
      if (side > 0) m.face(a, b, c, d, colour);
      else m.face(b, a, d, c, colour);
      // Its underside, seen from below the eaves.
      const low = (q: Vec3): Vec3 => [q[0], q[1] - thick, q[2]];
      if (side > 0) m.face(low(d), low(c), low(b), low(a), trim);
      else m.face(low(c), low(d), low(a), low(b), trim);
    }
    const e = (x: number, y: number): Vec3 => [x, y, side * halfDeep];
    if (side > 0) m.face(e(-halfLong, eaves - thick), e(halfLong, eaves - thick), e(halfLong, eaves), e(-halfLong, eaves), trim);
    else m.face(e(halfLong, eaves - thick), e(-halfLong, eaves - thick), e(-halfLong, eaves), e(halfLong, eaves), trim);
    for (const end of [-1, 1]) {
      const g = (z: number, y: number): Vec3 => [end * halfLong, y, z];
      const [a, b, c, d] = [g(side * halfDeep, eaves - thick), g(0, ridge - thick), g(0, ridge), g(side * halfDeep, eaves)];
      if (side * end > 0) m.face(a, b, c, d, trim);
      else m.face(b, a, d, c, trim);
    }
  }
  return m.build();
}

/** The two pointed ends of a house's wall under its roof. */
function gableEnds(halfLong: number, halfDeep: number, foot: number, peak: number, colour: string): Piece {
  const m = new Mason();
  for (const end of [-1, 1]) {
    const [a, b, c]: Vec3[] = [[end * halfLong, foot, end * halfDeep], [end * halfLong, foot, -end * halfDeep], [end * halfLong, peak, 0]];
    m.face(a, b, c, c, colour);
  }
  return m.build();
}

/** A window in a wall that looks out along +z: a pale frame, two panes and a sill. */
function pane(x: number, y: number, z: number, wide: number, high: number, frame: string, glass: string = GLASS.pane): Piece[] {
  return [
    part(box(wide + 0.16, high + 0.16, 0.06), frame, { p: [x, y, z] }),
    part(box(wide, high, 0.03), glass, { p: [x, y, z + 0.03] }),
    part(box(0.05, high, 0.03), frame, { p: [x, y, z + 0.04] }),
    part(box(wide, 0.05, 0.03), frame, { p: [x, y + high * 0.12, z + 0.04] }),
  ];
}

/** A hanging or standing lamp: a warm glass in an iron cap. */
const lamp = (x: number, y: number, z: number, size = 0.13): Piece[] => [
  part(ball(size, 1), GLASS.lit, { p: [x, y, z] }),
  part(cone(size * 1.25, size * 0.9, 8), PAINT.greenDark, { p: [x, y + size * 1.1, z] }),
];

/** A chimney with two pots. */
const chimney = (x: number, z: number, foot: number, top: number): Piece[] => [
  part(lidless(0.5, top - foot, 0.4), BRICK.light, { p: [x, (foot + top) / 2, z] }),
  part(lidless(0.6, 0.12, 0.5), BRICK.dark, { p: [x, top + 0.04, z] }),
  ...[-0.12, 0.12].map((dx) => part(cylinder(0.07, 0.09, 0.22, 7), "#d98a5f", { p: [x + dx, top + 0.2, z] })),
];

// ---------------------------------------------------------------------------
// The station
// ---------------------------------------------------------------------------

/** The station house: half its walls, how high they are, its ridge, and how far its awning reaches out over the platform side. */
export const STATION_SIZE = { half: 2.9, deep: 1.65, wall: 2.7, ridge: 4.25, awning: 2.55 } as const;

const STATION_SIGN = { size: 0.38, weight: 0.042 } as const;

/**
 * The junction station: cream boards over a skirt of brick, a slate roof with
 * a chimney at each end, a green door and four windows with flower boxes, and
 * an awning on green posts with a pointed edge all along it. Its name is on a
 * long board over the awning.
 */
export function buildStation(): Piece {
  const { half, deep, wall, ridge, awning } = STATION_SIZE;
  const parts: Piece[] = [
    part(lidless(half * 2 + 0.1, 0.7, deep * 2 + 0.1), BRICK.light, { p: [0, 0.25, 0] }),
    part(lidless(half * 2, wall - 0.5, deep * 2), PAINT.cream, { p: [0, 0.6 + (wall - 0.6) / 2, 0] }),
    gableEnds(half, deep, wall - 0.05, ridge - 0.12, PAINT.cream),
    gable(half + 0.3, deep + 0.35, wall - 0.25, ridge, SLATE, PAINT.white),
    ...both((side) => chimney(side * 2.2, 0, ridge - 0.5, ridge + 0.55)),
    // The door, with a brass knob and a lamp over it.
    part(box(1.05, 2.0, 0.08), PAINT.white, { p: [0, 1.05, deep + 0.02] }),
    part(box(0.85, 1.85, 0.08), PAINT.green, { p: [0, 1.0, deep + 0.05] }),
    part(box(0.55, 0.55, 0.04), GLASS.lit, { p: [0, 1.45, deep + 0.09] }),
    part(ball(0.05, 1), PAINT.brass, { p: [0.3, 0.95, deep + 0.12] }),
    ...[-2.05, -1.1, 1.1, 2.05].flatMap((x) => pane(x, 1.55, deep + 0.03, 0.55, 0.85, PAINT.white)),
    ...both((side) => pane(side * 1.2, 1.55, 0, 0.55, 0.85, PAINT.white).map((p) => at(p, { r: [0, Math.PI, 0], p: [0, 0, -deep - 0.03] }))),
    // The awning: a sloping green roof on four posts, with a pointed white edge.
  ];
  const slope = new Mason();
  const [inner, outer]: [number, number] = [2.62, 2.3];
  const reach = half + 0.1;
  slope.face([-reach, outer, awning], [reach, outer, awning], [reach, inner, deep], [-reach, inner, deep], PAINT.green);
  slope.face([-reach, inner - 0.05, deep], [reach, inner - 0.05, deep], [reach, outer - 0.05, awning], [-reach, outer - 0.05, awning], PAINT.cream);
  const teeth = 20;
  for (let i = 0; i < teeth; i++) {
    const x0 = -reach + (i * 2 * reach) / teeth;
    const x1 = x0 + (2 * reach) / teeth;
    slope.face([x0, outer - 0.12, awning], [x1, outer - 0.12, awning], [x1, outer + 0.02, awning], [x0, outer + 0.02, awning], PAINT.white);
    slope.face([(x0 + x1) / 2, outer - 0.3, awning], [x1, outer - 0.12, awning], [x0, outer - 0.12, awning], [(x0 + x1) / 2, outer - 0.3, awning], PAINT.white);
  }
  parts.push(slope.build());
  for (const x of [-2.7, -0.95, 0.95, 2.7]) {
    parts.push(part(cylinder(0.06, 0.07, outer, 7), PAINT.green, { p: [x, outer / 2, awning - 0.12] }));
    parts.push(part(cylinder(0.11, 0.13, 0.14, 7), PAINT.brass, { p: [x, 0.07, awning - 0.12] }));
  }
  for (const x of [-1.8, 1.8]) parts.push(...lamp(x, 2.05, 2.15));
  // Flower boxes under the front windows.
  for (const x of [-1.58, 1.58]) {
    parts.push(part(box(1.5, 0.2, 0.24), PAINT.green, { p: [x, 0.92, deep + 0.16] }));
    for (let i = 0; i < 6; i++) parts.push(part(ball(0.1, 0), ["#ff8fb1", "#fffaf0", "#ffd43b"][i % 3], { p: [x - 0.6 + i * 0.24, 1.07, deep + 0.17 + (i % 2) * 0.05] }));
  }
  // The name over the awning, on a green board.
  parts.push(part(box(4.5, 0.62, 0.08), PAINT.green, { p: [0, 3.0, deep + 0.42] }));
  parts.push(part(box(4.62, 0.74, 0.05), PAINT.brass, { p: [0, 3.0, deep + 0.4] }));
  // Its two words are written apart: there is no way to write a space.
  for (const [word, x] of [["WHISTLE", -1.1], ["JUNCTION", 1.0]] as const) parts.push(part(upright(word, STATION_SIGN), PAINT.white, { p: [x, 3.0, deep + 0.46 + PROUD] }));
  for (const x of [-1.7, 1.7]) parts.push(part(rod([x, 2.62, deep], [x, 2.75, deep + 0.4], 0.035, 5), PAINT.greenDark));
  return merge(parts);
}

/** The platform between the station and the line: pale slabs with darker joints and a white edge along the rails, level with the ground. */
export function buildPlatform(): Piece {
  const m = new Mason();
  const { west, east, north, south } = PLATFORM;
  const y = BASE_HEIGHT + 0.035;
  const [columns, rows] = [16, 3];
  const [w, d] = [(east - west) / columns, (south - 0.35 - north) / rows];
  const flat = (x0: number, x1: number, z0: number, z1: number, high: number, colour: string) => m.face([x0, high, z1], [x1, high, z1], [x1, high, z0], [x0, high, z0], colour);
  flat(west, east, north, south, y - 0.01, "#cdbfa5");
  for (let c = 0; c < columns; c++) {
    for (let r = 0; r < rows; r++) flat(west + c * w + 0.03, west + (c + 1) * w - 0.03, north + r * d + 0.03, north + (r + 1) * d - 0.03, y, (c + r) % 2 ? GROUND.paving : "#ece2cf");
  }
  flat(west, east, south - 0.32, south, y, PAINT.white);
  return m.build();
}

// ---------------------------------------------------------------------------
// The clock tower
// ---------------------------------------------------------------------------

/**
 * Gilbert's tower: half the width of its shaft and of the head that holds the
 * clock, how high the head begins and ends, its top, and the clock itself:
 * the middle of its face over the ground, how far out the face lies and how
 * big it is. The hands are drawn apart, as they turn.
 */
export const TOWER_SIZE = { shaft: 0.98, head: 1.24, from: 4.9, to: 7.7, top: 10.4, clock: { y: 6.3, out: 1.3, radius: 1.12 } } as const;

/** The face of a clock on the origin, looking out along +z: cream, with twelve numbers, a mark at every five minutes, and its quarters tinted. */
export function buildClockFace(radius: number): Piece {
  const { face, rim, ink, quarter } = CLOCK_FACE;
  const parts: Piece[] = [
    part(cylinder(radius * 1.1, radius * 1.1, 0.08, 32), rim, { r: [QUARTER, 0, 0], p: [0, 0, -0.02] }),
    part(cylinder(radius, radius, 0.02, 32), face, { r: [QUARTER, 0, 0], p: [0, 0, 0.025] }),
    part(cylinder(radius * 0.52, radius * 0.52, 0.01, 24), quarter, { r: [QUARTER, 0, 0], p: [0, 0, 0.034] }),
  ];
  for (let hour = 1; hour <= 12; hour++) {
    const angle = (hour / 12) * Math.PI * 2;
    const [s, c] = [Math.sin(angle), Math.cos(angle)];
    const long = hour % 3 === 0 ? 0.1 : 0.06;
    parts.push(part(box(hour % 3 === 0 ? 0.05 : 0.032, long * radius, 0.012), ink, { p: [s * radius * 0.93, c * radius * 0.93, 0.04], r: [0, 0, -angle] }));
    const size = radius * 0.21;
    parts.push(part(upright(String(hour), { size, weight: radius * 0.035 }), ink, { p: [s * radius * 0.74, c * radius * 0.74, 0.045] }));
  }
  return merge(parts);
}

/** One hand of the clock, pointing up from the origin, looking out along +z: long and slim for the minutes, short and broad for the hours. */
export function buildHand(kind: "hour" | "minute", radius: number): Piece {
  const hour = kind === "hour";
  const long = radius * (hour ? 0.47 : 0.8);
  const wide = radius * (hour ? 0.085 : 0.055);
  const shape = new Mason();
  const z = hour ? 0.06 : 0.085;
  const tip = long + wide * 1.6;
  shape.face([-wide, -wide * 2, z], [wide, -wide * 2, z], [wide, long, z], [-wide, long, z], CLOCK_FACE[kind]);
  shape.face([-wide * 2.1, long, z], [wide * 2.1, long, z], [0, tip, z], [0, tip, z], CLOCK_FACE[kind]);
  return merge([shape.build(), part(cylinder(radius * 0.09, radius * 0.09, 0.03, 14), CLOCK_FACE.hub, { r: [QUARTER, 0, 0], p: [0, 0, z + (hour ? 0 : 0.012)] })]);
}

/** The clock tower: a brick shaft on a stone foot, a cream head with the clock in it, an open belfry and a green pointed roof with a weather cock. */
export function buildClockTower(): Piece {
  const { shaft, head, from, to, top, clock } = TOWER_SIZE;
  const parts: Piece[] = [
    part(lidless(shaft * 2 + 0.4, 0.75, shaft * 2 + 0.4), STONE.light, { p: [0, 0.275, 0] }),
    paintGradient(at(lidless(shaft * 2, from, shaft * 2), { p: [0, from / 2, 0] }), BRICK.dark, BRICK.light),
    // A band of stone up each corner.
    ...both((x) => [-1, 1].map((z) => part(lidless(0.26, from, 0.26), STONE.light, { p: [x * (shaft - 0.08), from / 2, z * (shaft - 0.08)] }))),
    part(box(0.95, 1.8, 0.1), STONE.dark, { p: [0, 1.0, shaft + 0.02] }),
    part(box(0.75, 1.65, 0.08), PAINT.green, { p: [0, 0.95, shaft + 0.06] }),
    part(ball(0.045, 1), PAINT.brass, { p: [0.26, 0.95, shaft + 0.12] }),
    ...pane(0, 3.4, shaft + 0.03, 0.4, 0.8, PAINT.white),
    // The head, stepped out on a ledge.
    part(box(head * 2 + 0.24, 0.2, head * 2 + 0.24), STONE.light, { p: [0, from + 0.05, 0] }),
    part(lidless(head * 2, to - from, head * 2), PAINT.cream, { p: [0, (from + to) / 2, 0] }),
    part(box(head * 2 + 0.3, 0.18, head * 2 + 0.3), PAINT.green, { p: [0, to, 0] }),
    at(buildClockFace(clock.radius), { p: [0, clock.y, clock.out - 0.05] }),
    // The belfry, with a brass bell in it.
    ...both((x) => [-1, 1].map((z) => part(lidless(0.2, 1.1, 0.2), PAINT.cream, { p: [x * 0.8, to + 0.6, z * 0.8] }))),
    part(turned([[0, 0.02], [0.42, 0.0], [0.44, 0.06], [0.33, 0.22], [0.27, 0.5], [0.12, 0.62], [0, 0.64]], 14), PAINT.brass, { p: [0, to + 0.35, 0] }),
    part(box(2.1, 0.14, 2.1), PAINT.green, { p: [0, to + 1.18, 0] }),
    part(cone(1.6, top - to - 1.55, 4), PAINT.green, { p: [0, (top + to + 0.95) / 2, 0], r: [0, Math.PI / 4, 0] }),
    // The weather cock, side on to the line.
    part(rod([0, top - 0.5, 0], [0, top + 0.5, 0], 0.03, 5), PAINT.brassDark),
    part(ball(0.13, 1), PAINT.brass, { p: [0, top + 0.6, 0], s: [1.5, 0.9, 0.4] }),
    part(cone(0.1, 0.26, 5), PAINT.brass, { p: [-0.2, top + 0.72, 0], r: [0, 0, 0.7], s: [1, 1, 0.4] }),
    part(ball(0.075, 1), PAINT.brass, { p: [0.18, top + 0.76, 0], s: [1, 1, 0.5] }),
    part(cone(0.03, 0.1, 4), PAINT.red, { p: [0.27, top + 0.76, 0], r: [0, 0, -QUARTER] }),
  ];
  return merge(parts);
}

// ---------------------------------------------------------------------------
// The engine shed, the signal box and the water tower
// ---------------------------------------------------------------------------

/** The engine shed: half its width and depth, its walls and its ridge. */
export const SHED_SIZE = { half: 2.1, deep: 2.5, wall: 2.9, ridge: 4.3 } as const;

/** The engine shed: brick, with a round-topped doorway looking at the turntable, its green doors folded back, a slate roof and a smoke vent along the ridge. */
export function buildEngineShed(): Piece {
  const { half, deep, wall, ridge } = SHED_SIZE;
  // Its ridge runs front to back.
  const roof = at(gable(deep + 0.25, half + 0.3, wall - 0.15, ridge, SLATE, PAINT.white), { r: [0, QUARTER, 0] });
  const door = { half: 1.15, spring: 1.9 };
  const arch = Array.from({ length: 13 }, (_, i) => {
    const angle = (i / 12) * Math.PI;
    return [Math.cos(angle) * door.half, door.spring + Math.sin(angle) * door.half * 0.75] as const;
  });
  const hole = new Mason();
  const z = deep + 0.02;
  hole.face([-door.half, 0, z], [door.half, 0, z], [door.half, door.spring, z], [-door.half, door.spring, z], "#4a3a34");
  arch.forEach(([x, y], i) => {
    if (i) hole.face([0, door.spring, z], [arch[i - 1][0], arch[i - 1][1], z], [x, y, z], [x, y, z], "#4a3a34");
  });
  return merge([
    part(lidless(half * 2, wall, deep * 2), BRICK.light, { p: [0, wall / 2, 0] }),
    part(lidless(half * 2 + 0.16, 0.45, deep * 2 + 0.1), STONE.light, { p: [0, 0.12, -0.05] }),
    at(gableEnds(deep, half, wall - 0.05, ridge - 0.12, BRICK.light), { r: [0, QUARTER, 0] }),
    roof,
    hole.build(),
    // Stones round the arch.
    ...arch.map(([x, y], i) => part(box(0.3, 0.32, 0.12), i % 2 ? STONE.light : STONE.dark, { p: [x * 1.09, y + 0.06, z + 0.02], r: [0, 0, (i / 12) * Math.PI - QUARTER] })),
    // A lamp shines inside, so the doorway is warm and not a black hole.
    part(disc(0.42, 14), "#7a5a45", { p: [0, 1.9, z + 0.012], r: [QUARTER, 0, 0] }),
    part(ball(0.17, 1), GLASS.lit, { p: [0, 1.9, z + 0.02] }),
    ...both((side) => [
      part(box(0.7, 2.1, 0.08), PAINT.green, { p: [side * (door.half + 0.42), 1.08, z + 0.05] }),
      part(box(0.5, 0.08, 0.1), PAINT.brass, { p: [side * (door.half + 0.42), 1.6, z + 0.06] }),
      part(box(0.5, 0.08, 0.1), PAINT.brass, { p: [side * (door.half + 0.42), 0.6, z + 0.06] }),
      ...[-1.2, 0.2, 1.5].flatMap((along) => pane(0, 0, 0, 0.6, 0.9, PAINT.white, GLASS.dark).map((p) => at(at(p, { r: [0, side * QUARTER, 0] }), { p: [side * (half + 0.03), 1.6, along] }))),
    ]),
    part(box(0.7, 0.4, 3.2), PAINT.cream, { p: [0, ridge + 0.05, 0] }),
    part(box(0.95, 0.1, 3.5), SLATE.dark, { p: [0, ridge + 0.3, 0] }),
  ]);
}

/** The signal box: half its cabin, how high its brick foot and its cabin's roof are, and where its steps go. */
export const BOX_SIZE = { half: 1.25, deep: 0.95, floor: 2.0, roof: 3.7, ridge: 4.6 } as const;

/** Angus's signal box: a cabin with windows all round on a tall brick foot, so he can see down the line, with steps up its side and coloured levers behind the glass. */
export function buildSignalBox(): Piece {
  const { half, deep, floor, roof, ridge } = BOX_SIZE;
  const parts: Piece[] = [
    part(lidless(half * 2 - 0.16, floor, deep * 2 - 0.16), BRICK.light, { p: [0, floor / 2, 0] }),
    part(box(half * 2 + 0.2, 0.16, deep * 2 + 0.2), PAINT.white, { p: [0, floor, 0] }),
    part(lidless(half * 2, 0.72, deep * 2), PAINT.green, { p: [0, floor + 0.36, 0] }),
    part(lidless(half * 2 - 0.1, roof - floor - 0.7, deep * 2 - 0.1), GLASS.pane, { p: [0, (roof + floor + 0.7) / 2, 0] }),
    // Posts between the windows.
    ...[-1, -0.33, 0.33, 1].flatMap((x) => [-1, 1].map((z) => part(box(0.1, roof - floor, 0.1), PAINT.white, { p: [x * (half - 0.04), (roof + floor) / 2, z * (deep - 0.03)] }))),
    ...both((x) => [part(box(0.1, roof - floor, 0.1), PAINT.white, { p: [x * (half - 0.03), (roof + floor) / 2, 0] })]),
    part(box(half * 2 + 0.06, 0.1, deep * 2 + 0.06), PAINT.white, { p: [0, roof - 0.06, 0] }),
    gableEnds(half, deep, roof - 0.05, ridge - 0.12, PAINT.cream),
    gable(half + 0.28, deep + 0.32, roof - 0.12, ridge, SLATE, PAINT.white),
    // The levers in the front window, red, blue, yellow and white.
    ...["#dd4238", "#2f6fd0", "#ffc935", "#fffdf6", "#dd4238"].map((colour, i) => part(box(0.07, 0.5, 0.05), colour, { p: [-0.6 + i * 0.3, floor + 0.98, deep - 0.0] })),
    ...pane(0, 1.1, deep - 0.06, 0.6, 0.7, PAINT.white, GLASS.dark),
    ...chimney(-0.7, -0.35, ridge - 0.7, ridge + 0.25),
  ];
  // Steps up the side that looks away from the line, along +x.
  for (let i = 0; i < 7; i++) parts.push(part(box(0.42, 0.07, 0.3), TIMBER.light, { p: [half + 0.24, 0.26 + i * 0.27, 0.9 - i * 0.27] }));
  parts.push(part(rod([half + 0.44, 0.1, 1.0], [half + 0.44, floor, -0.75], 0.04, 5), TIMBER.dark));
  parts.push(part(rod([half + 0.44, 0.95, 1.0], [half + 0.44, floor + 0.85, -0.75], 0.035, 5), PAINT.white));
  return merge(parts);
}

/** The water tower: how far out its legs stand, the foot and top of its tank, and how wide the tank is. */
export const TANK_SIZE = { legs: 0.85, from: 2.9, to: 4.5, radius: 1.22, top: 5.3 } as const;

/** The water tower: a round tub of staves under a pointed lid, on four iron legs, with a leather hose to fill the engines' tanks. */
export function buildWaterTower(): Piece {
  const { legs, from, to, radius, top } = TANK_SIZE;
  const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const;
  return merge([
    ...corners.map(([x, z]) => part(rod([x * legs, -0.1, z * legs], [x * legs * 0.85, from, z * legs * 0.85], 0.085, 7), PAINT.green)),
    ...corners.flatMap(([x, z], i) => {
      const [nx, nz] = corners[(i + 1) % 4];
      return [part(rod([x * legs * 0.97, 0.7, z * legs * 0.97], [nx * legs * 0.88, 2.4, nz * legs * 0.88], 0.035, 5), IRON.light)];
    }),
    part(cylinder(radius + 0.05, radius + 0.05, 0.14, 16), IRON.dark, { p: [0, from, 0] }),
    paintGradient(at(cylinder(radius, radius * 0.97, to - from, 16), { p: [0, (from + to) / 2, 0] }), TIMBER.dark, TIMBER.light),
    ...[0.2, 0.55, 0.9].map((t) => part(cylinder(radius + 0.03, radius + 0.03, 0.07, 16, true), IRON.dark, { p: [0, from + (to - from) * t, 0] })),
    part(cone(radius + 0.16, top - to, 16), SLATE.light, { p: [0, (to + top) / 2, 0] }),
    part(ball(0.1, 1), PAINT.brass, { p: [0, top, 0] }),
    part(rod([0, from, 0], [0, 0.2, 0], 0.12, 8), IRON.light),
    // The hose hangs from an arm on the side of the line.
    part(rod([0, from + 0.1, radius * 0.8], [0, from + 0.1, 1.42], 0.06, 6), IRON.dark),
    part(rod([0, from + 0.1, 1.4], [0, 1.5, 1.36], 0.08, 7), "#7a4a2c"),
  ]);
}

// ---------------------------------------------------------------------------
// The tunnel and the viaduct
// ---------------------------------------------------------------------------

/** The way through the hill: how high its walls rise straight before the vault begins, and the top of the vault. */
export const BORE = { spring: 2.6, top: 5.6 } as const;
/** The walls at either end of the tunnel reach this far either side, and stand this far inside the hill's ends. */
const PORTAL = { half: 7, inset: 0.35 } as const;

/** How far along the tracks the hill reaches, either way from its middle: out to the portals over the tracks, and rounder and rounder beside them. */
function hillReach(x: number): number {
  const past = Math.max(0, (Math.abs(x) - PORTAL.half) / (TUNNEL.halfWidth - PORTAL.half));
  return (TUNNEL.halfLength - PORTAL.inset) * Math.sqrt(Math.max(0.0001, 1 - past * past * 0.9));
}

/** How high the hill over the tunnel is at a point, measured from its middle. */
export function hillHeight(x: number, z: number): number {
  const { halfWidth, height } = TUNNEL;
  const across = Math.min(1, Math.abs(x) / halfWidth);
  const crown = height * (1 - across ** 2.4);
  // Down to the wall over the tracks, then lower and lower behind the walls beside it, and right down to the grass past them.
  const past = Math.max(0, (Math.abs(x) - PORTAL.half) / (halfWidth - PORTAL.half));
  const along = Math.min(1, Math.abs(z) / hillReach(x));
  return crown * (1 - along ** (14 - 11 * Math.min(1, past * 2)) * lerp(0.22, 1, smoothstep(0, 0.62, past)));
}

/** The walls that hold the hill back at each side of the tunnel's mouth: from the side of the wall over the tracks out to where the hill has gone down to the grass, and how much of their thickness shows at the top before the turf begins. */
export const WING = { from: PORTAL.half + 0.3, to: 10.4, thick: 0.2 } as const;

/** Where the face of such a wall is along the tracks, this far out from the middle: it goes round with the end of the hill. */
export const wingFront = (x: number): number => hillReach(x) + PORTAL.inset;

/** How high its top is there: a little over the hill behind it. */
export const wingTop = (x: number): number => hillHeight(x, TUNNEL.halfLength) + 0.45;

/** The line of the vault, from the ground on one side over to the ground on the other. */
export const vault = (): readonly (readonly [x: number, y: number])[] => {
  const w = TUNNEL.halfBore;
  const arch = Array.from({ length: 15 }, (_, i) => {
    const angle = (i / 14) * Math.PI;
    return [-Math.cos(angle) * w, BORE.spring + Math.sin(angle) * (BORE.top - BORE.spring)] as const;
  });
  return [[-w, -0.1], ...arch, [w, -0.1]];
};

/** The two colours of the vault's stone, in bands along the tunnel. */
export const VAULT_STONE = ["#ded2bd", "#cfc2ab"] as const;

/** A few stones of the walls that show a little darker or lighter than the rest: the middle of each across and up from the middle of the tracks, and how wide and high it is. Those of the curved walls at the sides are narrow, so that none sinks into the curve. */
export const ODD_STONES: readonly (readonly [x: number, y: number, wide: number, high: number])[] = [
  [6.55, 0.62, 0.95, 0.44],
  [6.4, 2.75, 0.8, 0.42],
  [6.05, 4.35, 0.75, 0.4],
  [3.7, 6.35, 0.95, 0.42],
  [8.15, 1.6, 0.56, 0.38],
  [9.1, 0.5, 0.52, 0.36],
  [-6.4, 1.7, 0.85, 0.42],
  [-6.65, 3.75, 0.8, 0.44],
  [-5.2, 5.35, 0.85, 0.4],
  [-1.75, 7.0, 0.95, 0.4],
  [-7.95, 0.65, 0.56, 0.38],
  [-8.5, 1.75, 0.52, 0.36],
];

/** The stones round the tunnel's mouth: how wide their ring is, how far it stands out from the wall, how much of each is given up to the joints round it, how many go over the arch, and how many up each side of it. */
const RING = { wide: 0.78, out: 0.13, joint: 0.07, arch: 15, courses: 4 } as const;

/** The grass of the hill, in four tints. */
const TURF = ["#80c257", "#7bbd54", "#76b851", "#7cc056"] as const;

/**
 * One mouth of the tunnel, at the end of the hill `end` is on: a wall over
 * the tracks with a ring of red and cream stones round its arch, and a lower
 * wall at each side that holds the hill back. All of it is made of faces that
 * look outwards or up, and nothing has a back: a camera inside the hill looks
 * straight through them, as it does through the hill itself, and nothing is
 * left hanging in the air before it.
 */
function layMouth(m: Mason, end: number, line: ReturnType<typeof vault>): void {
  const front = TUNNEL.halfLength;
  /** A face laid as at the south end, its corners going round anticlockwise as seen from outside; at the north end it is turned to match. */
  const face = (a: Vec3, b: Vec3, c: Vec3, d: Vec3, colour: string) => {
    const [p, q, r, s] = [a, b, c, d].map(([x, y, z]): Vec3 => [x, y, z * end]);
    if (end > 0) m.face(p, q, r, s, colour);
    else m.face(q, p, s, r, colour);
  };

  // The wall over the tracks: strips from the line of the vault up to its top.
  const top = (x: number) => hillHeight(Math.min(Math.abs(x), PORTAL.half), 0) + 0.45 - Math.max(0, Math.abs(x) - TUNNEL.halfBore) * 0.3;
  const strips = [
    { x0: -WING.from, x1: -TUNNEL.halfBore, y0: -0.1, y1: -0.1 },
    ...line.slice(1).map(([x1, y1], i) => ({ x0: line[i][0], x1, y0: line[i][1], y1 })),
    { x0: TUNNEL.halfBore, x1: WING.from, y0: -0.1, y1: -0.1 },
  ];
  for (const { x0, x1, y0, y1 } of strips) if (x1 - x0 > 0.01) face([x0, y0, front], [x1, y1, front], [x1, top(x1), front], [x0, top(x0), front], STONE.light);

  /** The outer side of a wall, from its face back into the hill, between two heights. */
  const flank = (x: number, z: number, thick: number, low: number, high: number) => {
    const [a, b] = x > 0 ? [z, z - thick] : [z - thick, z];
    face([x, low, a], [x, low, b], [x, high, b], [x, high, a], STONE.dark);
  };
  for (const side of [-1, 1]) flank(side * WING.from, front, 0.35, wingTop(WING.from) - 0.3, top(WING.from));

  /** A course of flat stones along the top of a wall, a little proud of it, and turf from behind them down into the hill. */
  const coping = (points: readonly Vec3[], thick: number, turf: number) => {
    /** Where the turf goes into the hill: well under the lumps of its grass. */
    const under = ([x, , z]: Vec3): Vec3 => [x, hillHeight(x, z - thick - turf) - 0.2, z - thick - turf];
    for (let i = 0; i + 1 < points.length; i++) {
      const [[x0, y0, z0], [x1, y1, z1]] = [points[i], points[i + 1]];
      face([x0, y0 - 0.26, z0 + 0.1], [x1, y1 - 0.26, z1 + 0.1], [x1, y1, z1 + 0.1], [x0, y0, z0 + 0.1], PAINT.cream);
      face([x0, y0, z0 + 0.1], [x1, y1, z1 + 0.1], [x1, y1, z1 - thick], [x0, y0, z0 - thick], PAINT.cream);
      face([x0, y0, z0 - thick], [x1, y1, z1 - thick], under(points[i + 1]), under(points[i]), TURF[i % TURF.length]);
    }
  };
  coping(Array.from({ length: 13 }, (_, i): Vec3 => { const x = -WING.from + (i / 12) * 2 * WING.from; return [x, top(x), front]; }), 0.35, 2.4);

  // The walls at each side, going round and down with the hill.
  for (const side of [-1, 1]) {
    const row = Array.from({ length: 8 }, (_, i): Vec3 => { const x = WING.from + (i / 7) * (WING.to - WING.from); return [side * x, wingTop(x), wingFront(x)]; });
    if (side < 0) row.reverse();
    for (let i = 0; i + 1 < row.length; i++) {
      const [[x0, y0, z0], [x1, y1, z1]] = [row[i], row[i + 1]];
      face([x0, -0.1, z0], [x1, -0.1, z1], [x1, y1, z1], [x0, y0, z0], STONE.light);
    }
    coping(row, WING.thick, 1);
    flank(side * WING.to, wingFront(WING.to), WING.thick, -0.1, wingTop(WING.to));
  }

  // The odd stones, a hair in front of the walls they are in.
  ODD_STONES.forEach(([x, y, wide, high], i) => {
    const at = (dx: number, dy: number): Vec3 => {
      const across = x + dx * wide;
      return [across, y + dy * high, (Math.abs(across) > WING.from ? wingFront(Math.abs(across)) : front) + 0.02];
    };
    face(at(-0.5, -0.5), at(0.5, -0.5), at(0.5, 0.5), at(-0.5, 0.5), i % 3 ? "#bfb39f" : "#ded4c3");
  });

  /** A stone of the ring: its corners across and up, anticlockwise as seen from outside, with a joint of dark mortar round it. */
  const stone = (shape: readonly (readonly [number, number])[], colour: string) => {
    const [cx, cy] = [0, 1].map((k) => shape.reduce((sum, p) => sum + p[k], 0) / shape.length);
    const lay = (joint: number, z: number, paint: string) => {
      const [a, b, c, d] = shape.map(([x, y]): Vec3 => [lerp(x, cx, joint), lerp(y, cy, joint), z]);
      face(a, b, c, d, paint);
    };
    lay(0, front + RING.out - 0.02, STONE.mortar);
    lay(RING.joint, front + RING.out, colour);
  };
  const [w, rise] = [TUNNEL.halfBore, BORE.top - BORE.spring];
  const round = (angle: number, out: number) => [-Math.cos(angle) * (w + out), BORE.spring + Math.sin(angle) * (rise + out)] as const;
  for (let i = 0; i < RING.arch; i++) {
    const [a, b] = [(i / RING.arch) * Math.PI, ((i + 1) / RING.arch) * Math.PI];
    // The key stone in the middle is the biggest.
    const wide = RING.wide + (i === (RING.arch - 1) / 2 ? 0.3 : 0);
    stone([round(a, 0), round(b, 0), round(b, wide), round(a, wide)], i % 2 ? PAINT.cream : BRICK.light);
  }
  for (const side of [-1, 1]) {
    for (let i = 0; i < RING.courses; i++) {
      const [low, high] = [i === 0 ? -0.1 : (i / RING.courses) * BORE.spring, ((i + 1) / RING.courses) * BORE.spring];
      const [near, far] = [side * w, side * (w + RING.wide + (i % 2 ? 0 : 0.35))];
      const [left, right] = side > 0 ? [near, far] : [far, near];
      stone([[left, low], [right, low], [right, high], [left, high]], i % 2 ? BRICK.light : PAINT.cream);
    }
  }
}

/**
 * The hill with the tunnel through it: a long grassy mound with heather on
 * top, a stone mouth with a big round arch at either end, and a pale vault
 * inside, bright enough to be friendly, with a row of lamps along its top.
 */
export function buildTunnel(): Piece {
  const { halfWidth, halfLength } = TUNNEL;
  const m = new Mason();
  // The mound, finer at its ends, where it rounds off.
  const xs = Array.from({ length: 27 }, (_, i) => -halfWidth + (i / 26) * 2 * halfWidth);
  const ts = [-1, -0.97, -0.92, -0.85, -0.72, -0.5, -0.25, 0, 0.25, 0.5, 0.72, 0.85, 0.92, 0.97, 1];
  const lumpy = (x: number, z: number) => (Math.sin(x * 1.3 + z * 0.7) + Math.cos(z * 1.1 - x * 0.4)) * 0.09;
  const p = (x: number, t: number): Vec3 => {
    const z = t * hillReach(x);
    const h = hillHeight(x, z);
    return [x, h < 0.15 ? h - 0.12 : h + lumpy(x, z) * Math.min(1, h / 2), z];
  };
  const [grass, grassDeep, heather, heatherDeep] = [TURF[0], GROUND.grassDeep, GROUND.heather, GROUND.heatherDeep].map((hex) => new THREE.Color(hex));
  const [toEast, toSouth] = [new THREE.Vector3(), new THREE.Vector3()];
  /** What grows at a point of the hill, and which way the hill looks there: soft patches of grass, and heather over the top of it. */
  const growing = ([x, y, z]: Vec3, normal: THREE.Vector3, colour: THREE.Color): void => {
    const step = 0.4;
    toEast.set(2 * step, hillHeight(x + step, z) - hillHeight(x - step, z), 0);
    toSouth.set(0, hillHeight(x, z + step) - hillHeight(x, z - step), 2 * step);
    normal.crossVectors(toSouth, toEast).normalize();
    const patch = fbm2D(x * 0.3 + 11, z * 0.3 - 4, 7, 2);
    colour.copy(grass).lerp(grassDeep, smoothstep(0.35, 0.7, patch));
    // A little darker at its foot, where the hedge stands.
    colour.multiplyScalar(lerp(0.82, 1, smoothstep(0, 1.8, y)));
    const bloom = fbm2D(x * 0.45 - 6, z * 0.45 + 9, 23, 2);
    colour.lerp(patch > 0.5 ? heather : heatherDeep, smoothstep(5, 6.6, y + (bloom - 0.5) * 3.4) * 0.9);
  };
  for (let i = 0; i + 1 < xs.length; i++) {
    for (let k = 0; k + 1 < ts.length; k++) {
      const across = (xs[i] + xs[i + 1]) / 2;
      const middle = hillHeight(across, ((ts[k] + ts[k + 1]) / 2) * hillReach(across));
      if (middle < 0.02) continue;
      m.turf([p(xs[i], ts[k + 1]), p(xs[i + 1], ts[k + 1]), p(xs[i + 1], ts[k]), p(xs[i], ts[k])], growing);
    }
  }
  // Inside: the vault, seen from within, in bands of pale stone, out to the stones round its mouths.
  const line = vault();
  const bands = 9;
  const deep = halfLength + RING.out - 0.02;
  for (let b = 0; b < bands; b++) {
    const [z0, z1] = [-deep + (b / bands) * 2 * deep, -deep + ((b + 1) / bands) * 2 * deep];
    for (let i = 0; i + 1 < line.length; i++) {
      const [[x0, y0], [x1, y1]] = [line[i], line[i + 1]];
      m.face([x0, y0, z1], [x0, y0, z0], [x1, y1, z0], [x1, y1, z1], VAULT_STONE[(b + 1) % 2]);
    }
  }
  for (const end of [-1, 1]) layMouth(m, end, line);
  const parts: Piece[] = [];
  for (const z of [-6, -2, 2, 6]) parts.push(part(ball(0.2, 1), GLASS.lit, { p: [0, BORE.top - 0.32, z] }), part(cylinder(0.05, 0.05, 0.3, 5), IRON.dark, { p: [0, BORE.top - 0.08, z] }));
  return merge([m.build(), ...parts]);
}

/** How the viaduct stands: how thick its deck is, how high its parapets are, and how many arches it has. */
export const SPAN = { thick: 0.7, parapet: 0.8, arches: 4 } as const;

/** The viaduct: a wide stone deck on round arches over the stream, with a low wall along either side. Built on the bridge's own middle, its length along z. */
export function buildViaduct(bridge: BridgeSpec): Piece {
  const m = new Mason();
  const half = bridge.width / 2;
  const long = bridge.length / 2;
  // A finger over the ground it rests on at either end, so that neither shows through the other.
  const deck = bridge.startHeight + 0.03;
  m.face([-half, deck, long], [half, deck, long], [half, deck, -long], [-half, deck, -long], "#c3b9a8");
  // Arches: on each side a wall from the deck down to the line of the arches, and the vaults under it.
  const bed = -1.6;
  const steps = 10;
  const bay = bridge.length / SPAN.arches;
  const pier = 0.42;
  /** The underside of the arches at a point along the bridge. */
  const soffit = (z: number): number => {
    const inBay = ((((z + long) % bay) + bay) % bay) - bay / 2;
    const w = bay / 2 - pier;
    if (Math.abs(inBay) >= w - 1e-6) return bed;
    return Math.max(bed, deck - SPAN.thick - 1.5 + 1.5 * Math.sqrt(1 - (inBay / w) ** 2));
  };
  const cuts: number[] = [];
  for (let b = 0; b < SPAN.arches; b++) {
    const from = -long + b * bay;
    cuts.push(from, from + pier);
    for (let i = 1; i < steps; i++) cuts.push(from + pier + (i / steps) * (bay - 2 * pier));
    cuts.push(from + bay - pier);
  }
  cuts.push(long);
  for (let i = 0; i + 1 < cuts.length; i++) {
    const [z0, z1] = [cuts[i], cuts[i + 1]];
    const isPier = soffit((z0 + z1) / 2) === bed;
    const [y0, y1] = isPier ? [bed, bed] : [Math.max(soffit(z0), deck - SPAN.thick - 1.5), Math.max(soffit(z1), deck - SPAN.thick - 1.5)];
    const colour = isPier ? STONE.dark : i % 2 ? STONE.light : "#c8bca8";
    m.face([half, y1, z1], [half, y0, z0], [half, deck, z0], [half, deck, z1], colour);
    m.face([-half, y0, z0], [-half, y1, z1], [-half, deck, z1], [-half, deck, z0], colour);
    if (!isPier) m.face([-half, y0, z0], [half, y0, z0], [half, y1, z1], [-half, y1, z1], "#b8ac98");
  }
  // The two faces of every pier that look along the stream's way through.
  for (let b = 0; b <= SPAN.arches; b++) {
    const middle = -long + b * bay;
    const spring = deck - SPAN.thick - 1.5;
    if (b > 0) m.face([half, bed, middle - pier], [-half, bed, middle - pier], [-half, spring, middle - pier], [half, spring, middle - pier], STONE.dark);
    if (b < SPAN.arches) m.face([-half, bed, middle + pier], [half, bed, middle + pier], [half, spring, middle + pier], [-half, spring, middle + pier], STONE.dark);
  }
  // A low wall along either side, with a coping and a post over every pier.
  const wall = half - 0.18;
  for (const side of [-1, 1]) {
    m.block(side * wall, 0, 0.14, long, deck - 0.05, deck + SPAN.parapet - 0.1, 0, STONE.light);
    m.block(side * wall, 0, 0.2, long + 0.05, deck + SPAN.parapet - 0.1, deck + SPAN.parapet, 0, PAINT.cream);
    for (let b = 0; b <= SPAN.arches; b++) {
      const z = Math.max(-long + 0.25, Math.min(long - 0.25, -long + b * bay));
      m.block(side * wall, z, 0.26, 0.26, deck - 0.05, deck + SPAN.parapet + 0.22, 0, STONE.dark, PAINT.cream);
    }
  }
  return m.build();
}

// ---------------------------------------------------------------------------
// Halts, barriers and ferns
// ---------------------------------------------------------------------------

/** The round sign of a halt: how high its middle is, and how big it is, so its number shows from the signal box. */
export const HALT_SIGN = { y: 2.35, radius: 0.72 } as const;

/** A halt's post, with its number on a big round board, on both sides. */
export function buildHalt(number: number): Piece {
  const { y, radius } = HALT_SIGN;
  const size = { size: radius * 1.05, weight: radius * 0.1 };
  const digit = () => at(upright(String(number), size), { p: [0, y, 0.075 + PROUD] });
  return merge([
    part(cylinder(0.09, 0.11, y - radius + 0.1, 8), PAINT.green, { p: [0, (y - radius) / 2, 0] }),
    part(cylinder(0.32, 0.4, 0.22, 10), STONE.light, { p: [0, 0.06, 0] }),
    part(cylinder(radius, radius, 0.1, 24), PAINT.green, { p: [0, y, 0], r: [QUARTER, 0, 0] }),
    part(cylinder(radius * 0.86, radius * 0.86, 0.15, 24), PAINT.white, { p: [0, y, 0], r: [QUARTER, 0, 0] }),
    paint(digit(), PAINT.ink),
    paint(turnedBy(digit(), Math.PI), PAINT.ink),
    ...lamp(0, y + radius + 0.16, 0),
  ]);
}

/** A barrier of the level crossing: a white post with a red and white pole standing nearly straight up, for the way is always open to Milo. `side` is the way it leans. */
export function buildBarrier(side: number): Piece {
  const lean = 0.2;
  const at0 = (t: number): Vec3 => [side * Math.sin(lean) * t, 0.95 + Math.cos(lean) * t, 0];
  return merge([
    part(cylinder(0.13, 0.15, 1.15, 8), PAINT.white, { p: [0, 0.5, 0] }),
    part(cylinder(0.17, 0.17, 0.1, 8), PAINT.green, { p: [0, 1.1, 0] }),
    ...Array.from({ length: 5 }, (_, i) => part(rod(at0(i * 0.52 - 0.35), at0((i + 1) * 0.52 - 0.35), 0.05, 6), i % 2 ? PAINT.red : PAINT.white)),
    part(ball(0.13, 1), PAINT.red, { p: at0(-0.42) }),
  ]);
}

/** The bed of ferns where the fawns curl up: soft leaves, with ferns arching over all round it. */
export function buildFernBed(): Piece {
  const { radius } = FERN_BED;
  return merge([
    at(leafMat(radius - 0.1, "#86ad55"), { p: [0, 0.03, 0] }),
    at(leafMat(radius * 0.62, "#9cc266"), { p: [0, 0.045, 0] }),
    ...Array.from({ length: 11 }, (_, i) => {
      const angle = (i / 11) * Math.PI * 2;
      const out = radius + (i % 2) * 0.18;
      return fernFronds(Math.cos(angle) * out, Math.sin(angle) * out, 0, 0.8 + (i % 3) * 0.14, i * 1.7, FERNS.light, FERNS.dark);
    }),
  ]);
}

// ---------------------------------------------------------------------------
// Milo's home, and things to climb and bounce on
// ---------------------------------------------------------------------------

/** Milo's carriage: half its length and width, the floor, the eaves and the top of its roof, and the step at its door. */
export const CARRIAGE_SIZE = { half: 2.45, deep: 1.02, floor: 0.55, eaves: 2.45, top: 2.95, step: { half: 0.55, out: 0.42, height: 0.28 } } as const;

/** Milo's home: an old railway carriage in maroon and cream on a last length of rail, with a red door, curtains, a stove pipe and a pot of flowers. */
export function buildCarriageHome(): Piece {
  const { half, deep, floor, eaves, top, step } = CARRIAGE_SIZE;
  const c = CARRIAGE;
  const wheel = (x: number, z: number): Piece[] => [
    part(cylinder(0.36, 0.36, 0.12, 14), c.wheel, { p: [x, 0.42, z], r: [QUARTER, 0, 0] }),
    part(cylinder(0.12, 0.12, 0.16, 8), PAINT.brass, { p: [x, 0.42, z], r: [QUARTER, 0, 0] }),
  ];
  const rows = Array.from({ length: 9 }, (_, i) => {
    const angle = (i / 8) * Math.PI;
    return [Math.cos(angle) * (deep + 0.14), eaves + Math.sin(angle) * (top - eaves)] as const;
  });
  const roof = paint(skin([-half - 0.12, half + 0.12].map((x) => rows.map(([z, y]): Vec3 => [x, y, z]))), c.roof);
  const ends = new Mason();
  for (const end of [-1, 1]) {
    rows.forEach(([z, y], i) => {
      if (!i) return;
      const [pz, py] = rows[i - 1];
      const x = end * (half + 0.12);
      if (end > 0) ends.face([x, eaves, 0], [x, y, z], [x, py, pz], [x, py, pz], PAINT.cream);
      else ends.face([x, eaves, 0], [x, py, pz], [x, y, z], [x, y, z], PAINT.cream);
    });
  }
  const window = (x: number): Piece[] => [
    part(box(0.72, 0.8, 0.05), c.frame, { p: [x, 1.78, deep + 0.01] }),
    part(box(0.6, 0.68, 0.05), GLASS.lit, { p: [x, 1.78, deep + 0.03] }),
    ...both((side) => [part(box(0.16, 0.68, 0.05), "#ff9db0", { p: [x + side * 0.22, 1.78, deep + 0.045] })]),
  ];
  return merge([
    ...both((z) => [part(box(half * 2 + 0.6, 0.09, 0.09), TRACK.rail, { p: [0, 0.05, z * 0.6] })]),
    ...[-1.9, -1.2, -0.5, 0.2, 0.9, 1.6].map((x) => part(lidless(0.22, 0.1, 1.7), TRACK.sleeper, { p: [x + 0.15, 0.0, 0] })),
    ...[-1.55, 1.55].flatMap((x) => [...wheel(x - 0.42, 0.72), ...wheel(x + 0.42, 0.72), ...wheel(x - 0.42, -0.72), ...wheel(x + 0.42, -0.72)]),
    part(box(half * 2 + 0.1, 0.14, deep * 2 + 0.08), c.frame, { p: [0, floor, 0] }),
    part(box(half * 2, 0.78, deep * 2), c.lower, { p: [0, floor + 0.45, 0] }),
    part(box(half * 2 + 0.03, 0.06, deep * 2 + 0.03), PAINT.brass, { p: [0, floor + 0.86, 0] }),
    part(box(half * 2, eaves - floor - 0.84, deep * 2), c.upper, { p: [0, (eaves + floor + 0.84) / 2, 0] }),
    roof,
    ends.build(),
    // The red door in the middle, with a round window, and a brass 13.
    part(box(0.88, 1.72, 0.05), c.frame, { p: [0, floor + 0.92, deep + 0.02] }),
    part(box(0.76, 1.62, 0.05), c.door, { p: [0, floor + 0.9, deep + 0.045] }),
    part(cylinder(0.2, 0.2, 0.04, 14), GLASS.lit, { p: [0, 1.92, deep + 0.075], r: [QUARTER, 0, 0] }),
    part(torus(0.2, 0.03, 14, 5), PAINT.brass, { p: [0, 1.92, deep + 0.09] }),
    part(ball(0.05, 1), PAINT.brass, { p: [0.26, 1.35, deep + 0.1] }),
    ...[-1.85, -0.98, 0.98, 1.85].flatMap(window),
    ...[-1.7, 0, 1.7].flatMap((x) => pane(x, 1.78, 0, 0.6, 0.6, c.frame, GLASS.lit).map((p) => at(p, { r: [0, Math.PI, 0], p: [0, 0, -deep - 0.01] }))),
    // A step up to the door, and a pot of heather beside it.
    part(softBox(step.half * 2, step.height + 0.1, step.out * 2, 0.04), TIMBER.light, { p: [0, step.height / 2 - 0.05, deep + step.out] }),
    part(cylinder(0.17, 0.12, 0.28, 10), "#d98a5f", { p: [1.0, 0.14, deep + 0.3] }),
    ...[0, 1, 2, 3].map((i) => part(ball(0.11, 1), i % 2 ? "#c58be0" : "#ff9dbb", { p: [1.0 + Math.cos(i * 1.7) * 0.09, 0.36, deep + 0.3 + Math.sin(i * 1.7) * 0.09] })),
    // The stove pipe, with its little hat.
    part(cylinder(0.1, 0.1, 0.65, 8), c.chimney, { p: [-1.4, top + 0.15, -0.2] }),
    part(cone(0.2, 0.16, 8), c.chimney, { p: [-1.4, top + 0.55, -0.2] }),
  ]);
}

/** A pile of travelling trunks, one on another, as high as its step: each in a colour of its own, with leather straps and brass corners. */
export function buildTrunks(step: StepSpec): Piece {
  const high = 0.6;
  const count = Math.round(step.height / high);
  const parts: Piece[] = [];
  for (let i = 0; i < count; i++) {
    // Whichever pile it is in, the top trunk's lid is flat and square to the next.
    const turn = i === count - 1 ? 0 : (i % 2 ? -1 : 1) * 0.06;
    const colour = LUGGAGE.trunks[(i + count) % LUGGAGE.trunks.length];
    const wide = 1.32;
    const y = i * high;
    const one = merge([
      part(softBox(wide, high - 0.03, 1.26, 0.05, 1), colour, { p: [0, high / 2, 0] }),
      part(box(wide + 0.02, 0.035, 1.28), LUGGAGE.strap, { p: [0, high * 0.66, 0] }),
      ...[-0.38, 0.38].map((x) => part(box(0.12, high + 0.004, 1.29), LUGGAGE.strap, { p: [x, high / 2, 0] })),
      ...both((x) => [-1, 1].map((z) => part(box(0.13, 0.13, 0.13), LUGGAGE.corner, { p: [x * (wide / 2 - 0.05), high - 0.095, z * 0.575] }))),
      part(box(0.2, 0.12, 0.05), LUGGAGE.corner, { p: [0, high * 0.66, 0.65] }),
    ]);
    parts.push(at(one, { p: [0, y, 0], r: [0, turn, 0] }));
  }
  return merge(parts);
}

/** A heap of soft mailbags, plump and tied, one lying across the top to land on. */
export function buildMailbags({ capRadius, capHeight }: BouncerSpec): Piece {
  const sack = (x: number, z: number, size: number, turn: number, colour: string): Piece[] => [
    paintGradient(at(ball(1, 2), { p: [x, size * 0.42, z], r: [0, turn, 0], s: [size * 1.1, size * 0.5, size * 0.85] }), LUGGAGE.bagDark, colour),
    part(cone(size * 0.22, size * 0.3, 7), colour, { p: [x + Math.cos(turn) * size * 1.12, size * 0.5, z - Math.sin(turn) * size * 1.12], r: [0, turn, QUARTER] }),
    part(torus(size * 0.13, 0.03, 8, 4), LUGGAGE.tie, { p: [x + Math.cos(turn) * size * 1.02, size * 0.48, z - Math.sin(turn) * size * 1.02], r: [0, turn + QUARTER, 0] }),
  ];
  const parts: Piece[] = [];
  for (let i = 0; i < 6; i++) {
    const angle = (i / 6) * Math.PI * 2;
    parts.push(...sack(Math.cos(angle) * capRadius * 0.56, Math.sin(angle) * capRadius * 0.56, 0.52, -angle + 0.3, i % 2 ? LUGGAGE.bag : "#dfcb9b"));
  }
  parts.push(paintGradient(at(ball(1, 2), { p: [0, capHeight * 0.55, 0], s: [capRadius * 0.98, capHeight * 0.5, capRadius * 0.96] }), LUGGAGE.bagDark, "#f3e6c4"));
  // An envelope printed on the top bag.
  parts.push(part(box(0.7, 0.012, 0.46), PAINT.white, { p: [0, capHeight * 1.045, 0] }), part(rod([-0.33, capHeight * 1.06, -0.2], [0, capHeight * 1.06, 0.06], 0.016, 4), LUGGAGE.tie), part(rod([0.33, capHeight * 1.06, -0.2], [0, capHeight * 1.06, 0.06], 0.016, 4), LUGGAGE.tie));
  return merge(parts);
}

// ---------------------------------------------------------------------------
// All of it
// ---------------------------------------------------------------------------

/** Every building and landmark that stands still, as one model, each where it stands. The tunnel is a model of its own, as Milo goes inside it. */
export function buildLandmarks(): Piece {
  return merge([
    standing(buildStation(), STATION),
    buildPlatform(),
    standing(buildClockTower(), CLOCK_TOWER),
    standing(buildEngineShed(), ENGINE_SHED),
    standing(buildSignalBox(), SIGNAL_BOX),
    standing(buildWaterTower(), WATER_TOWER),
    ...HALTS.map((halt) => standing(buildHalt(halt.number), halt)),
    ...GATE_POSTS.map((post) => standing(buildBarrier(Math.sign(post.x)), post)),
    standing(buildFernBed(), { ...FERN_BED, y: terrainHeight(FERN_BED.x, FERN_BED.z) }),
    standing(buildCarriageHome(), HOME),
  ]);
}

/** The tunnel's hill where it stands. */
export const buildTunnelHill = (): Piece => standing(buildTunnel(), { x: TUNNEL.x, y: BASE_HEIGHT, z: TUNNEL.z });
