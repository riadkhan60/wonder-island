/**
 * The tracks of Whistle Junction as they are laid: a low bank of ballast,
 * dark sleepers across it and two bright rails along it, for both loops, the
 * branch and the shed line; the sidings of the goods yard; the timber deck of
 * the level crossing; and the buffers at the end of every line. All of it in
 * one piece, so the whole railway costs one draw call.
 */
import type * as THREE from "three";
import { CROSSING, GOODS_YARD, TURNTABLE } from "@/game/world/railway/sites";
import { BASE_HEIGHT } from "@/game/world/railway/terrain";
import { BALLAST, BRANCH_EDGES, GAUGE, HALT_IDS, INNER_LOOP, LOOP, OUTER_LOOP, RAILS, trackDistance } from "@/game/world/railway/tracks";
import { polylineDistance } from "@/game/world/curves";
import { groundTrack, poseAt, type Track } from "@/game/world/track";
import { YARD } from "@/game/logic/tenYard";
import { stillMaterial } from "../../lib/materials";
import { Mason } from "./mason";
import { BRICK, PAINT, STONE, TIMBER, TRACK } from "./palette";

/**
 * What the tracks are drawn with. Not what roads are drawn with, which pulls
 * a face the nearer the steeper its depth runs across the screen: far off on
 * a small screen that brought the level ballast metres nearer, over the
 * upright sides of the sleepers and rails that stand on it, and all that was
 * left of a track was a grey band. The tracks lie clear of the level ground,
 * so they need no such pull.
 */
export const trackMaterial = stillMaterial;

/** How a track is laid: heights over the level ground, and the sizes of its sleepers and rails. Milo walks over all of it. */
export const LAY = {
  /** The top of the ballast, and how far its flat top reaches from the middle. */
  ballast: 0.05,
  shoulder: BALLAST - 0.3,
  /** Sleepers: their top, half their length and width, and how far apart they lie. */
  sleeper: 0.085,
  sleeperHalf: 0.85,
  sleeperWide: 0.13,
  spacing: 0.95,
  /** The top of a rail, where wheels run, and half its width. */
  rail: 0.17,
  railHalf: 0.055,
} as const;

/** The height wheels run at. */
export const RAIL_TOP = BASE_HEIGHT + LAY.rail;

/** A place on a track, and which way the track runs there: 0 is south (+z), a quarter turn is east (+x). */
export interface RailSpot {
  x: number;
  z: number;
  yaw: number;
}

export function spotOn(track: Track, along: number): RailSpot {
  const { x, z, dirX, dirZ } = poseAt(track, along);
  return { x, z, yaw: Math.atan2(dirX, dirZ) };
}

/** A step along a track is as long as this where it runs straight, and turns no further than this in a bend. */
const LONGEST = 6;
const TURN = 0.045;

/** Places along a track, close together in its bends and far apart where it runs straight. */
export function stations(track: Track): RailSpot[] {
  const fine = 0.25;
  const steps = Math.ceil(track.length / fine);
  const all = Array.from({ length: steps + 1 }, (_, i) => spotOn(track, (track.length * i) / steps));
  const kept = [all[0]];
  let since = 0;
  for (let i = 1; i < all.length; i++) {
    const last = kept[kept.length - 1];
    since += track.length / steps;
    const turned = Math.abs(Math.atan2(Math.sin(all[i].yaw - last.yaw), Math.cos(all[i].yaw - last.yaw)));
    if (i === all.length - 1 || since >= LONGEST || turned >= TURN) {
      kept.push(all[i]);
      since = 0;
    }
  }
  return kept;
}

/** A point beside a track: `right` of it, at a height. */
const beside = (p: RailSpot, right: number, y: number): [number, number, number] => [p.x - Math.cos(p.yaw) * right, y, p.z + Math.sin(p.yaw) * right];

/** Lays one track. Sleepers are left out where `bare` says something else lies there already. */
export function layTrack(mason: Mason, track: Track, bare: (x: number, z: number) => boolean = () => false): void {
  const ground = BASE_HEIGHT;
  const poses = stations(track);
  for (let i = 0; i + 1 < poses.length; i++) {
    const a = poses[i];
    const b = poses[i + 1];
    /** A strip along the track between two lines beside it, seen from above or from its right (in the way it runs). */
    const strip = (left: number, leftY: number, right: number, rightY: number, colour: string) =>
      mason.face(beside(a, right, ground + rightY), beside(b, right, ground + rightY), beside(b, left, ground + leftY), beside(a, left, ground + leftY), colour);
    strip(-LAY.shoulder, LAY.ballast, LAY.shoulder, LAY.ballast, TRACK.ballast);
    strip(LAY.shoulder, LAY.ballast, BALLAST, -0.02, TRACK.ballastDark);
    strip(-BALLAST, -0.02, -LAY.shoulder, LAY.ballast, TRACK.ballastDark);
    for (const side of [-GAUGE / 2, GAUGE / 2]) {
      strip(side - LAY.railHalf, LAY.rail, side + LAY.railHalf, LAY.rail, TRACK.rail);
      strip(side + LAY.railHalf, LAY.rail, side + LAY.railHalf, LAY.ballast, TRACK.railSide);
      strip(side - LAY.railHalf, LAY.ballast, side - LAY.railHalf, LAY.rail, TRACK.railSide);
    }
  }
  const count = Math.floor(track.length / LAY.spacing);
  for (let i = 0; i < count; i++) {
    const p = spotOn(track, ((i + 0.5) * track.length) / count);
    if (bare(p.x, p.z)) continue;
    mason.block(p.x, p.z, LAY.sleeperHalf, LAY.sleeperWide, ground, ground + LAY.sleeper, p.yaw, TRACK.sleeper);
  }
}

// ---------------------------------------------------------------------------
// The goods yard
// ---------------------------------------------------------------------------

const YARD_BEND = 1.7;

/** Where the trucks of the goods yard stand and run (see Ten Truck Yard). */
export const YARD_LINES = {
  /** The front track, west to east, and where the truck that waits on it stands. */
  front: { z: GOODS_YARD.z, west: GOODS_YARD.x - 7.2, east: GOODS_YARD.x + 7.6 },
  goalX: GOODS_YARD.x + 5.6,
  /** The sidings: where each lies, and how far north a truck stands in it. */
  sidings: Array.from({ length: YARD.sidings }, (_, i) => GOODS_YARD.x - 1.2 + (i - (YARD.sidings - 1) / 2) * GOODS_YARD.siding),
  back: 11.4,
  standZ: 14.4,
} as const;

/** The way a truck runs out of a siding: south to the front track, and round onto it to the east. */
export const YARD_RUNS: readonly Track[] = YARD_LINES.sidings.map((x) => {
  const z = YARD_LINES.front.z;
  const bend = Array.from({ length: 9 }, (_, k) => {
    const angle = (k / 8) * (Math.PI / 2);
    return { x: x + YARD_BEND * (1 - Math.cos(angle)), z: z - YARD_BEND + YARD_BEND * Math.sin(angle) };
  });
  return groundTrack([{ x, z: YARD_LINES.back }, { x, z: 13 }, { x, z: 15 }, ...bend, { x: YARD_LINES.front.east, z }], 1);
});

const YARD_FRONT = groundTrack([{ x: YARD_LINES.front.west, z: YARD_LINES.front.z }, { x: YARD_LINES.front.east, z: YARD_LINES.front.z }], 1);

/** The part of each siding's run that is its own, before it is the front track's. */
const YARD_SPURS = YARD_LINES.sidings.map((_, i) => {
  const run = YARD_RUNS[i];
  const points = Array.from(run.xs, (x, k) => ({ x, z: run.zs[k] })).slice(0, -1);
  return groundTrack(points, 1);
});

// ---------------------------------------------------------------------------
// Buffers, the crossing and the turntable
// ---------------------------------------------------------------------------

/** A stop at the end of a line: two posts and a red beam with white ends, across the rails, facing back down the line. */
function buffer(mason: Mason, x: number, z: number, yaw: number): void {
  const sin = Math.sin(yaw);
  const cos = Math.cos(yaw);
  const at = (across: number, out: number) => [x + across * cos + out * sin, z - across * sin + out * cos] as const;
  for (const side of [-0.55, 0.55]) mason.block(...at(side, 0), 0.09, 0.12, BASE_HEIGHT, BASE_HEIGHT + 0.72, yaw, TIMBER.dark);
  for (const [side, half, colour] of [[0, 0.5, TRACK.buffer], [-0.65, 0.15, PAINT.white], [0.65, 0.15, PAINT.white]] as const) {
    mason.block(...at(side, 0.16), half, 0.08, BASE_HEIGHT + 0.42, BASE_HEIGHT + 0.68, yaw, colour);
  }
}

/** How far past the end of a line its buffer stands: just past where an engine stops by itself. */
export const BUFFER_OUT = 0.5;

/** The boards of the crossing: their top, a little under that of the rails, and how far out of the middle of a track they go. */
const BOARDS = { high: LAY.rail - 0.02, out: GAUGE / 2 + LAY.railHalf + 0.75 } as const;

/** The timber deck of the level crossing: boards between the rails of each track and up to them on both sides, wide enough for the path. */
function crossing(mason: Mason): void {
  const half = CROSSING.halfWidth;
  const inner = GAUGE / 2 - LAY.railHalf - 0.05;
  const outer = GAUGE / 2 + LAY.railHalf + 0.05;
  for (const z of [LOOP.south, LOOP.south + LOOP.gap]) {
    for (const [from, to] of [[-BOARDS.out, -outer], [-inner, 0], [0, inner], [outer, BOARDS.out]]) {
      const boards = 4;
      for (let i = 0; i < boards; i++) {
        const x = CROSSING.x - half + ((i + 0.5) * 2 * half) / boards;
        mason.block(x, z + (from + to) / 2, half / boards - 0.02, (to - from) / 2 - 0.015, BASE_HEIGHT, BASE_HEIGHT + BOARDS.high, 0, TIMBER.dark, (i + (from < 0 ? 0 : 1)) % 2 ? TIMBER.light : "#a97546");
      }
    }
  }
}

/** The stone rim of the turntable's pit: its top, and how wide it is. The beams of the table are as high. */
const PIT = { high: 0.13, rim: 0.35 } as const;

/** The turntable's round pit: a ring of brick with a stone rim, sunk to its top, for the table to turn in. */
function pit(mason: Mason): void {
  const sides = 28;
  const { x, z, radius } = TURNTABLE;
  const at = (k: number, r: number, y: number): [number, number, number] => [x + Math.sin((k / sides) * Math.PI * 2) * r, BASE_HEIGHT + y, z + Math.cos((k / sides) * Math.PI * 2) * r];
  for (let k = 0; k < sides; k++) {
    mason.face(at(k, 0, 0.03), at(k, radius, 0.03), at(k + 1, radius, 0.03), at(k + 1, 0, 0.03), "#8a7d74");
    mason.face(at(k, radius, 0.12), at(k, radius + PIT.rim, 0.12), at(k + 1, radius + PIT.rim, 0.12), at(k + 1, radius, 0.12), k % 2 ? STONE.light : STONE.dark);
    mason.face(at(k, radius + PIT.rim, -0.02), at(k + 1, radius + PIT.rim, -0.02), at(k + 1, radius + PIT.rim, 0.12), at(k, radius + PIT.rim, 0.12), BRICK.dark);
    mason.face(at(k + 1, radius, 0.03), at(k, radius, 0.03), at(k, radius, 0.12), at(k + 1, radius, 0.12), BRICK.dark);
  }
}

/** Whether a sleeper would lie where boards or the turntable are. */
const taken = (x: number, z: number) => (Math.abs(x - CROSSING.x) < CROSSING.halfWidth + 0.15 && z > LOOP.south - 1 && z < LOOP.south + LOOP.gap + 1) || Math.hypot(x - TURNTABLE.x, z - TURNTABLE.z) < TURNTABLE.radius + 0.5;

/** The tracks of the goods yard, on its own ground. */
const YARD_TRACKS = [YARD_FRONT, ...YARD_SPURS].map((track) => ({ minX: track.minX, maxX: track.maxX, minZ: track.minZ, maxZ: track.maxZ, points: Array.from(track.xs, (x, i) => ({ x, z: track.zs[i] })) }));

/**
 * How high over the level ground the railway is laid at a place: the boards
 * of the crossing, the turntable, the sleepers of a track, or nothing. Only
 * the rails stand out of what lies on that. Whoever wants to lie on it whole
 * asks for some room round the place, in metres.
 */
export function laidHigh(x: number, z: number, room = 0): number {
  if (Math.abs(x - CROSSING.x) < CROSSING.halfWidth + room && z > LOOP.south - BOARDS.out - room && z < LOOP.south + LOOP.gap + BOARDS.out + room) return BOARDS.high;
  if (Math.hypot(x - TURNTABLE.x, z - TURNTABLE.z) < TURNTABLE.radius + PIT.rim + room) return PIT.high;
  const out = BALLAST + room;
  if (trackDistance(x, z, out) < out) return LAY.sleeper;
  for (const { minX, maxX, minZ, maxZ, points } of YARD_TRACKS) {
    if (x > minX - out && x < maxX + out && z > minZ - out && z < maxZ + out && polylineDistance(points, x, z) < out) return LAY.sleeper;
  }
  return 0;
}

/** A track without its last few steps. */
function shortened(track: Track, by: number): Track {
  const to = track.length - by;
  const steps = Math.ceil(to / 0.5);
  return groundTrack(Array.from({ length: steps + 1 }, (_, i) => spotOn(track, (to * i) / steps)), 1);
}

/** Everything that is laid on the ground of the railway, where it lies. */
export function buildRailway(): THREE.BufferGeometry {
  const mason = new Mason();
  /** The middles of the sleepers already laid at the points, so two tracks that part do not lay theirs through each other. */
  const laid: { x: number; z: number }[] = [];
  const once = (x: number, z: number) => {
    if (taken(x, z)) return true;
    for (const s of laid) if (Math.abs(s.x - x) < 0.5 && Math.abs(s.z - z) < 0.5 && Math.hypot(s.x - x, s.z - z) < 0.42) return true;
    laid.push({ x, z });
    return false;
  };
  // The shed line runs to the middle of the turntable, but is laid only as far as its pit: the table has rails of its own.
  const lines = BRANCH_EDGES.map((edge) => (RAILS.nodes[edge.to.node].turntable ? shortened(edge.track, TURNTABLE.radius) : edge.track));
  for (const track of [INNER_LOOP, OUTER_LOOP, ...lines]) layTrack(mason, track, once);
  for (const track of [YARD_FRONT, ...YARD_SPURS]) layTrack(mason, track, once);
  crossing(mason);
  pit(mason);
  for (const id of HALT_IDS) buffer(mason, RAILS.nodes[id].x, RAILS.nodes[id].z - BUFFER_OUT, 0);
  for (const x of YARD_LINES.sidings) buffer(mason, x, YARD_LINES.back - 0.25, 0);
  buffer(mason, YARD_LINES.front.east + 0.25, YARD_LINES.front.z, -Math.PI / 2);
  buffer(mason, YARD_LINES.front.west - 0.25, YARD_LINES.front.z, Math.PI / 2);
  return mason.build();
}

/** The table itself, on its own so that it can turn: a deck of planks with the rails across it, lying along +z, its middle at the origin on the ground. */
export function buildTurntable(): THREE.BufferGeometry {
  const mason = new Mason();
  const reach = TURNTABLE.radius - 0.08;
  mason.block(0, 0, 0.95, reach - 0.1, 0, 0.085, 0, TIMBER.dark, TIMBER.light);
  for (const side of [-GAUGE / 2, GAUGE / 2]) mason.block(side, 0, LAY.railHalf, reach, 0.05, LAY.rail, 0, TRACK.railSide, TRACK.rail);
  for (const side of [-0.95, 0.95]) mason.block(side, 0, 0.06, reach - 0.15, 0, 0.13, 0, PAINT.greenDark, PAINT.green);
  return mason.build();
}
