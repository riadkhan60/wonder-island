/**
 * The pieces of Builder's Town's six games as they move in play: where the
 * crane's hook hangs and what it holds, how the weighbridge's beam tilts,
 * where the barrel is on its ramp, how far the water has run through the
 * pipes, where a ditch and its planks lie, what the digger's arm and the
 * truck are doing, and where the camera stands at each machine. It is plain
 * maths from the rules' states, with nothing drawn here, so that every bit
 * of it can be tested; the scene's pieces read it each frame. With it is the
 * store of the pieces that come in many forms.
 */
import type * as THREE from "three";
import { viewAngle } from "@/game/config/player";
import { TAU, clamp, lerp, smoothstep, wrapAngle } from "@/game/core/math";
import { BRIDGING, type BridgeCourse, type BridgeState, type Ditch } from "@/game/logic/bridgeBuilder";
import { STACKING, nextNeeded, type Block, type Hook, type StackState } from "@/game/logic/craneStack";
import { DIGGING, type Bucket, type DigCourse, type DigTruck } from "@/game/logic/diggerDig";
import { KART } from "@/game/logic/kart";
import { PIPING, joined, waterSteps, type PipeBoard, type PipeState } from "@/game/logic/pipeTunnels";
import { ROLLING, barrelAt, rollDistance, type RollState } from "@/game/logic/rampRoll";
import { CONTROL_SPOTS, TOWN_REST, TOWN_ROADS } from "@/game/logic/townSite";
import { WEIGHING } from "@/game/logic/weighbridge";
import type { CarryRuntime, ShotRuntime } from "@/game/state/runtime";
import { FOUNTAIN } from "@/game/world/town/layout";
import { CRANE_PLOT, PIPE_YARD, RAMP_RUN, SCALE_YARD } from "@/game/world/town/sites";
import type { Point2, Point3 } from "@/game/world/types";
import { carryInCabin } from "../peaks/carry";
import { BARREL, BLOCK_SIZE, CART, DITCH, HOOK, PIPE_TILE, PLAN_BOARD, RAMP_BOARD, TRUCK_SIZE, rampTilt, stackHeight } from "./pieces";
import { RAMP_FRAME, SCALE_FRAME } from "./works";

const DEGREE = Math.PI / 180;

/** Gently off and gently home: how far along something is that takes a share `t` of its time, from 0 to 1. */
const eased = (t: number) => smoothstep(0, 1, t);

// ---------------------------------------------------------------------------
// Pieces that come in many forms
// ---------------------------------------------------------------------------

/** A piece in every form it has been asked for: a truck for each count of boxes, a plank for each length. */
export interface Shapes<Form extends readonly (string | number | boolean)[]> {
  /** The piece in one form, built the first time it is asked for and kept. */
  of(...form: Form): THREE.BufferGeometry;
  /** Lets go of every form built so far. */
  dispose(): void;
}

export function shapesOf<Form extends readonly (string | number | boolean)[]>(build: (...form: Form) => THREE.BufferGeometry): Shapes<Form> {
  const built = new Map<string, THREE.BufferGeometry>();
  return {
    of(...form) {
      const key = form.join(" ");
      let geometry = built.get(key);
      if (!geometry) {
        geometry = build(...form);
        built.set(key, geometry);
      }
      return geometry;
    },
    dispose() {
      for (const geometry of built.values()) geometry.dispose();
      built.clear();
    },
  };
}

// ---------------------------------------------------------------------------
// Crane Stack: the hook
// ---------------------------------------------------------------------------

/**
 * How high the hook's lifting plate hangs while it travels: over the tallest
 * tower there can be, with room for the tallest block under it.
 */
export const CARRY = { hang: 5.2 } as const;

type Row = Pick<typeof CRANE_PLOT, "line" | "mast">;

/** Where a stop of the hook is on the ground: whole numbers are the stops themselves, and a number between two is on the line between them. */
export function stopSpot(stop: number, course: Row = CRANE_PLOT, out: Point2 = { x: 0, z: 0 }): Point2 {
  out.x = course.line.x + stop * course.line.step;
  out.z = course.line.z;
  return out;
}

/** How the crane reaches a place: how far its jib is turned, and how far out along it the trolley is. */
export interface Reach {
  yaw: number;
  out: number;
}

/** How the crane reaches over a stop: the jib turned to point at it from the mast, the trolley run out over it. */
export function hookAt(stop: number, course: Row = CRANE_PLOT, out: Reach = { yaw: 0, out: 0 }): Reach {
  const dx = course.line.x + stop * course.line.step - course.mast.x;
  const dz = course.line.z - course.mast.z;
  out.yaw = Math.atan2(dx, dz);
  out.out = Math.hypot(dx, dz);
  return out;
}

/** What the hook is doing: nothing, swinging to the next stop, lifting a block, setting one down, or carrying one back to its spot in the yard. */
export type HookMove = "still" | "swing" | "lift" | "set" | "back";

/**
 * What the drawing remembers of the crane from frame to frame. The rules
 * move a block the moment a lever is pressed; the hook takes its time, so
 * the drawing keeps what the hook was doing before, to show the way there.
 */
export interface CraneMemory {
  /** The picture being built: a new one starts the memory afresh. */
  plan: StackState["plan"] | null;
  /** The hook as the rules last had it. */
  hook: Hook | null;
  move: HookMove;
  /** The stop the hook left. */
  from: number;
  /** The block being lifted, set down or carried back. */
  block: Block | null;
  /** How high the plate is when it has come all the way down: on top of the block, wherever that stands. */
  low: number;
  /** When the move began and when it ends, in the game's seconds played. */
  began: number;
  ends: number;
  /** The last block set on a tower: which tower, how many blocks are under it, and when the hook let it go. Its wobble counts from then. */
  landed: { place: number; level: number; at: number } | null;
}

export function newCraneMemory(): CraneMemory {
  return { plan: null, hook: null, move: "still", from: 0, block: null, low: CARRY.hang, began: 0, ends: 0, landed: null };
}

/** How the carrying back is shared out: by `over` of its time the hook is over the spot, and by `down` the block stands on it. */
const BACK = { over: 0.55, down: 0.8 } as const;

/**
 * Looks at the game once a frame and remembers what the hook has just been
 * told to do, by what has changed since the last look: another stop is a
 * swing, or, if it let go of a block as well, that block carried back to the
 * yard; the same stop with a block newly held is a lift, and with a block
 * newly let go a setting down.
 */
export function watchCrane(memory: CraneMemory, state: StackState): CraneMemory {
  const now = state.hook;
  if (memory.plan !== state.plan || memory.hook === null) {
    memory.plan = state.plan;
    memory.hook = now;
    memory.move = "still";
    memory.from = now.stop;
    memory.block = null;
    memory.low = CARRY.hang;
    memory.began = 0;
    memory.ends = 0;
    memory.landed = null;
    return memory;
  }
  const before = memory.hook;
  if (before === now) return memory;
  memory.hook = now;
  memory.from = before.stop;
  memory.ends = now.busy;
  if (now.stop !== before.stop) {
    if (before.holding && !now.holding) {
      memory.move = "back";
      memory.block = before.holding;
      memory.low = BLOCK_SIZE.high[before.holding.shape];
      memory.began = now.busy - STACKING.back;
    } else {
      memory.move = "swing";
      memory.block = null;
      memory.low = CARRY.hang;
      memory.began = now.busy - STACKING.swing;
    }
    return memory;
  }
  memory.began = now.busy - STACKING.drop;
  if (!before.holding && now.holding) {
    memory.move = "lift";
    memory.block = now.holding;
    memory.low = BLOCK_SIZE.high[now.holding.shape];
  } else if (before.holding && !now.holding) {
    memory.move = "set";
    memory.block = before.holding;
    memory.low = BLOCK_SIZE.high[before.holding.shape];
    const place = now.stop - state.yard.length;
    if (place >= 0) {
      // On a tower it stands on the blocks under it, and it is let go half way through.
      const level = state.pad[place].length - 1;
      for (let under = 0; under < level; under++) memory.low += BLOCK_SIZE.high[state.pad[place][under].shape];
      memory.landed = { place, level, at: memory.began + STACKING.drop / 2 };
    }
  } else {
    memory.move = "still";
    memory.block = null;
  }
  return memory;
}

/** The hook this moment. */
export interface HookNow {
  /** The stop it hangs over: between two stops while it swings. */
  stop: number;
  /** How high its lifting plate hangs. */
  hang: number;
  /** The block under its plate. */
  block: Block | null;
  /** A block still waiting on its spot in the yard for the hook that is coming down to it, though the rules have it lifted already; and that spot. */
  waiting: Block | null;
  waitingAt: number;
}

export function newHookNow(): HookNow {
  return { stop: 0, hang: CARRY.hang, block: null, waiting: null, waitingAt: 0 };
}

/**
 * Where the hook is this moment and what hangs under it. A swing is eased
 * from stop to stop. A lift comes down empty on the block for the first half
 * of its time and goes up with it for the second; a setting down comes down
 * with the block and goes up without it; and a block carried back swings to
 * its spot, comes down with it, and goes up empty.
 */
export function hookNow(memory: CraneMemory, state: StackState, out: HookNow = newHookNow()): HookNow {
  const { hook } = state;
  out.stop = hook.stop;
  out.hang = CARRY.hang;
  out.block = hook.holding;
  out.waiting = null;
  out.waitingAt = hook.stop;
  if (memory.hook !== hook || memory.move === "still") return out;
  const takes = memory.ends - memory.began;
  const done = takes > 0 ? clamp((state.played - memory.began) / takes, 0, 1) : 1;
  if (done >= 1) return out;
  switch (memory.move) {
    case "swing":
      out.stop = lerp(memory.from, hook.stop, eased(done));
      break;
    case "lift":
      if (done < 0.5) {
        out.hang = lerp(CARRY.hang, memory.low, eased(done * 2));
        out.block = null;
        out.waiting = memory.block;
      } else {
        out.hang = lerp(memory.low, CARRY.hang, eased(done * 2 - 1));
      }
      break;
    case "set":
      if (done < 0.5) {
        out.hang = lerp(CARRY.hang, memory.low, eased(done * 2));
        out.block = memory.block;
      } else {
        out.hang = lerp(memory.low, CARRY.hang, eased(done * 2 - 1));
      }
      break;
    default:
      if (done < BACK.over) {
        out.stop = lerp(memory.from, hook.stop, eased(done / BACK.over));
        out.block = memory.block;
      } else if (done < BACK.down) {
        out.hang = lerp(CARRY.hang, memory.low, eased((done - BACK.over) / (BACK.down - BACK.over)));
        out.block = memory.block;
      } else {
        out.hang = lerp(memory.low, CARRY.hang, eased((done - BACK.down) / (1 - BACK.down)));
      }
  }
  return out;
}

/** How a block wobbles as it is let go on a tower: how far it leans at most, for how long, and how many times it rocks to and fro. */
export const WOBBLE = { most: 6 * DEGREE, time: 1.2, rocks: 3 } as const;

/** How far a block leans, `since` seconds after the hook let it go on a tower: it rocks to and fro, less each time, and is still for good after `WOBBLE.time`. */
export function blockWobble(since: number): number {
  if (since <= 0 || since >= WOBBLE.time) return 0;
  const share = since / WOBBLE.time;
  return WOBBLE.most * (1 - share) * (1 - share) * Math.sin(share * WOBBLE.rocks * TAU);
}

/**
 * How far a block that leans by `lean` has to be moved for it to rock on the
 * bottom edge of the side it leans to, and not through whatever it stands
 * on: `half` is half its width. A lean above 0 lifts its +x side.
 */
export function rockBlock(lean: number, half: number, out: { x: number; y: number } = { x: 0, y: 0 }): { x: number; y: number } {
  const slid = half * (1 - Math.cos(lean));
  out.x = lean > 0 ? -slid : lean < 0 ? slid : 0;
  out.y = half * Math.abs(Math.sin(lean));
  return out;
}

/** A block as it is drawn: over which stop, how high its base is, and how far it leans. */
export interface BlockPlace {
  block: Block;
  stop: number;
  base: number;
  lean: number;
}

/** Whether two are one and the same block: no two of a round are alike. */
export const sameBlock = (a: Block, b: Block | null) => b !== null && a.shape === b.shape && a.colour === b.colour;

function putBlock(out: BlockPlace[], at: number, block: Block, stop: number, base: number, lean: number): number {
  const place = out[at] ?? (out[at] = { block, stop, base, lean });
  place.block = block;
  place.stop = stop;
  place.base = base;
  place.lean = lean;
  return at + 1;
}

/**
 * Every block of the round as it is drawn this moment, written into `out`;
 * the count is handed back. Blocks stand where the rules have them, but for
 * the one the hook is busy with: that one hangs under the plate, or waits on
 * its spot for the plate, as `now` has it. The block last let go on a tower
 * wobbles a little.
 */
export function blocksNow(memory: CraneMemory, state: StackState, now: HookNow, out: BlockPlace[]): number {
  let count = 0;
  for (let spot = 0; spot < state.yard.length; spot++) {
    const block = state.yard[spot];
    if (block !== null && !sameBlock(block, now.block)) count = putBlock(out, count, block, spot, 0, 0);
  }
  if (now.waiting) count = putBlock(out, count, now.waiting, now.waitingAt, 0, 0);
  for (let place = 0; place < state.pad.length; place++) {
    const tower = state.pad[place];
    let base = 0;
    for (let level = 0; level < tower.length; level++) {
      const block = tower[level];
      if (!sameBlock(block, now.block)) {
        const landed = memory.landed !== null && memory.landed.place === place && memory.landed.level === level;
        count = putBlock(out, count, block, state.yard.length + place, base, landed ? blockWobble(state.played - memory.landed!.at) : 0);
      }
      base += BLOCK_SIZE.high[block.shape];
    }
  }
  if (now.block) count = putBlock(out, count, now.block, now.stop, now.hang - BLOCK_SIZE.high[now.block.shape], 0);
  return count;
}

/**
 * What is lit up to help at the crane, one thing at a time: the block wanted
 * next while it waits in the yard, and once it hangs on the hook the place it
 * goes. `middle` is how high the middle of it is over the ground, and `block`
 * the block itself, or null for the empty place. Null while nothing is lit.
 */
export function craneLight(state: StackState): { block: Block | null; stop: number; middle: number } | null {
  const need = state.lit ? nextNeeded(state) : null;
  if (!need) return null;
  const half = BLOCK_SIZE.high[need.block.shape] / 2;
  if (need.from !== null) return { block: need.block, stop: need.from, middle: half };
  return { block: null, stop: state.yard.length + need.place, middle: stackHeight(state.pad[need.place].map((block) => block.shape)) + half };
}

/** The round whose stops are marked on the crane's ground: the game's own while Crane Stack is on, and between games the one that waits. */
export function stackShown(game: StackState | null): StackState {
  return game ?? TOWN_REST.stacking;
}

/**
 * The crane between games, written into `out` as the one block there is to
 * draw; the count is handed back. It holds the first block the waiting
 * picture wants, under the plate at the height it travels at, over the first
 * spot of the yard: too high for Milo to jump to, and over the digger's roof.
 * The blocks of a game stand in the yard only while it is played, where
 * nobody walks: at rest nothing stands on the plot to be walked through.
 */
export function craneAtRest(out: BlockPlace[]): number {
  const wanted = nextNeeded(TOWN_REST.stacking);
  if (!wanted) return 0;
  return putBlock(out, 0, wanted.block, 0, CARRY.hang - BLOCK_SIZE.high[wanted.block.shape], 0);
}

/** How far north of the hook's row the board with the picture stands. */
const PLAN_BACK = 2.6;

/** Where the board with the picture stands: behind the middle of the yard, whose blocks are low, facing Milo at the controls. */
export function planBoardSpot(state: { yard: { readonly length: number } }, course: Row = CRANE_PLOT, out: Point2 & { yaw: number } = { x: 0, z: 0, yaw: 0 }): Point2 & { yaw: number } {
  out.x = course.line.x + ((state.yard.length - 1) / 2) * course.line.step;
  out.z = course.line.z - PLAN_BACK;
  out.yaw = 0;
  return out;
}

// ---------------------------------------------------------------------------
// Weighbridge: the beam
// ---------------------------------------------------------------------------

/** How far the beam tips: for a single brick too many or too few, for each brick more, and at most, where it rests on its stop. */
export const BEAM_TILT = { first: 6 * DEGREE, more: 3 * DEGREE, most: 12 * DEGREE } as const;

/**
 * How far the beam is tipped at rest with a load weighing `weight` bricks on
 * Mabel's pan, on the left, and `bricks` bricks on the truck's, on the
 * right: above 0 with Mabel's pan down, below it with the truck's down, and
 * level when they weigh the same. The further out the two are, the further
 * it tips, up to its stop.
 */
export function restTilt(weight: number, bricks: number): number {
  const over = weight - bricks;
  if (over === 0) return 0;
  const tilt = Math.min(BEAM_TILT.most, BEAM_TILT.first + BEAM_TILT.more * (Math.abs(over) - 1));
  return over > 0 ? tilt : -tilt;
}

/** How far the beam is tipped `since` seconds after the weights last changed, when it was tipped by `from`: eased to where it comes to rest, in the time the rules give it. */
export function beamTilt(weight: number, bricks: number, since: number, from = 0): number {
  const to = restTilt(weight, bricks);
  if (since <= 0) return from;
  if (since >= WEIGHING.swing) return to;
  return lerp(from, to, eased(since / WEIGHING.swing));
}

/** Where the pin a pan hangs from is, with the beam tipped by `tilt`: across from the pillar's middle and up from the ground. `side` is -1 for Mabel's pan and 1 for the truck's. */
export function panPin(side: -1 | 1, tilt: number, out: { x: number; y: number } = { x: 0, y: 0 }): { x: number; y: number } {
  out.x = side * SCALE_FRAME.beamHalf * Math.cos(tilt);
  out.y = SCALE_FRAME.pivot + side * SCALE_FRAME.beamHalf * Math.sin(tilt);
  return out;
}

// ---------------------------------------------------------------------------
// Ramp Roll: the barrel
// ---------------------------------------------------------------------------

/** How far along the ramp's own frame its foot lies: the frame is built round the middle of the ramp. */
const FOOT_AT = RAMP_RUN.foot / 2;

/** How far the barrel's middle is from the line of the board's underside, lying on the board. */
const ON_BOARD = RAMP_BOARD.thick + BARREL.radius;

/** How far past the foot of the ramp the barrel comes down off the end of the board onto the ground, and how far inside each end of the cart it has climbed onto the floor. */
const SETTLES = { ground: 0.5, cart: 0.15 } as const;

/**
 * How many of the post's notches are numbered: the ones the ramp can be set
 * on in the round being played, and every one of them while no game is on.
 */
export function notchesShown(game: RollState | null): number {
  const all = RAMP_FRAME.notches.length;
  return game ? Math.min(all, ROLLING.rounds[game.round - 1].notches) : all;
}

/** The barrel in the ramp's frame: how high its middle is, how far along the run, and how far it has turned over, forwards above 0. */
export interface BarrelPose {
  y: number;
  z: number;
  spin: number;
}

/**
 * Where the barrel is, in the ramp's own frame, with the board tilted by
 * `tilt`: lying on the board as far up it as the rules have it; then off the
 * end of the board and along the ground; and over the floor of the cart
 * while it is inside. It turns over as far as it has rolled.
 */
export function barrelPose(state: RollState, tilt: number = rampTilt(state.notch), out: BarrelPose = { y: 0, z: 0, spin: 0 }): BarrelPose {
  const { along, turn } = barrelAt(state);
  const sin = Math.sin(tilt);
  const cos = Math.cos(tilt);
  out.spin = turn / BARREL.radius;
  if (along <= 0) {
    out.z = FOOT_AT + along * cos + ON_BOARD * sin;
    out.y = -along * sin + ON_BOARD * cos;
    return out;
  }
  // Off the end of the board: from where the slope leaves it, gently down to the ground and on.
  const still = 1 - smoothstep(0, SETTLES.ground, along);
  const inCart = CART.long / 2 - Math.abs(along - rollDistance(state.target));
  out.z = FOOT_AT + along + ON_BOARD * sin * still;
  out.y = BARREL.radius + Math.max(0, ON_BOARD * cos - BARREL.radius) * still + CART.floor * smoothstep(0, SETTLES.cart, inCart);
  return out;
}

// ---------------------------------------------------------------------------
// Pipe Tunnels: the tiles and the water
// ---------------------------------------------------------------------------

/** The yard of pipes that lies in the square: the game's own while Pipe Tunnels is on, and between games the one that waits to be turned. */
export function yardShown(game: Pick<PipeState, "board"> | null): PipeBoard {
  return game ? game.board : TOWN_REST.piping.board;
}

/** Where the middle of a tile lies: the yard square about its own middle, the first tile at the north-west corner, a row running east. */
export function tileSpot(board: Pick<PipeBoard, "across" | "down">, cell: number, out: Point2 = { x: 0, z: 0 }): Point2 {
  out.x = PIPE_YARD.x + ((cell % board.across) - (board.across - 1) / 2) * PIPE_YARD.cell;
  out.z = PIPE_YARD.z + (Math.floor(cell / board.across) - (board.down - 1) / 2) * PIPE_YARD.cell;
  return out;
}

/** The tile under a point of the yard, for a tap on it: none (-1) off the yard. */
export function tileAt(board: Pick<PipeBoard, "across" | "down">, x: number, z: number): number {
  const column = Math.floor((x - PIPE_YARD.x) / PIPE_YARD.cell + board.across / 2);
  const row = Math.floor((z - PIPE_YARD.z) / PIPE_YARD.cell + board.down / 2);
  if (!(column >= 0 && column < board.across && row >= 0 && row < board.down)) return -1;
  return row * board.across + column;
}

/**
 * How far round a tile is drawn, in quarter turns clockwise, a moment after
 * it was drawn at `drawn` and with the rules having it at `turn`: it goes on
 * clockwise to the nearest place that is `turn`, a quarter turn in the time
 * the rules give one, and never back.
 */
export function tileTurn(drawn: number, turn: number, dt: number): number {
  // The first place at or past where it is drawn that lies the way the rules have it; a hair past such a place is at it.
  const to = turn + 4 * Math.ceil((drawn - turn) / 4 - 1e-9);
  return Math.min(to, drawn + Math.max(0, dt) / PIPING.turn);
}

/** The water in a yard as it is drawn: which yard, how its tiles lay at the last look, how many tiles the water runs through to reach each, and how many it has run through so far. */
export interface Water {
  path: PipeBoard["path"] | null;
  tiles: PipeBoard["tiles"] | null;
  steps: readonly number[];
  /** The most tiles it can run through, as the pipes lie. */
  most: number;
  front: number;
}

export function newWater(): Water {
  return { path: null, tiles: null, steps: [], most: 0, front: 0 };
}

/**
 * The water a moment on: it runs from the tap a tile every `PIPING.flow`
 * seconds, as far as the pipes carry it. A new yard starts dry. When a tile
 * is turned, the water falls back to just before it, so that the tiles
 * beyond dry at once and fill again, tile by tile, if the pipe now carries
 * the water on.
 */
export function waterReach(water: Water, board: PipeBoard, dt: number): Water {
  if (water.path !== board.path) {
    water.path = board.path;
    water.tiles = board.tiles;
    water.steps = waterSteps(board);
    water.most = Math.max(0, ...water.steps);
    water.front = 0;
  } else if (water.tiles !== board.tiles) {
    const before = water.tiles;
    const steps = waterSteps(board);
    let front = water.front;
    for (let cell = 0; cell < steps.length; cell++) {
      if (before === null || before[cell].turn === board.tiles[cell].turn) continue;
      const reached = steps[cell] > 0 ? steps[cell] : water.steps[cell];
      if (reached > 0) front = Math.min(front, reached - 1);
    }
    water.tiles = board.tiles;
    water.steps = steps;
    water.most = Math.max(0, ...steps);
    water.front = Math.min(front, water.most);
  }
  water.front = Math.min(water.most, water.front + Math.max(0, dt) / PIPING.flow);
  return water;
}

/** Whether the water has run into a tile. */
export function wet(water: Water, cell: number): boolean {
  const reached = water.steps[cell] ?? 0;
  return reached > 0 && water.front >= reached - 1e-9;
}

/** Whether the fountain sprays: the pipes are joined all the way, and the water has run out of the last of them. */
export function sprayOn(water: Water, board: PipeBoard): boolean {
  return water.path === board.path && wet(water, board.to.cell) && joined(board);
}

// ---------------------------------------------------------------------------
// Bridge Builder: the ditches, the rod and the planks
// ---------------------------------------------------------------------------

/** A place on the new road, and the way the road runs there. */
export interface RoadSpot extends Point3 {
  yaw: number;
}

/**
 * The middle of the new road `along` it from its start, with the road's own
 * heading: a ditch is built from its near edge there, and a plank from where
 * the planks laid before it end.
 */
export function ditchFrame(course: BridgeCourse, along: number, out: RoadSpot = { x: 0, y: 0, z: 0, yaw: 0 }): RoadSpot {
  const { road } = course;
  out.x = road.x + Math.sin(road.yaw) * along;
  out.z = road.z + Math.cos(road.yaw) * along;
  out.y = course.world.support(out.x, out.z);
  out.yaw = road.yaw;
  return out;
}

/** By what share of her measuring Hazel has the whole gap measured: the rules', so that each band is heard as it shows. */
const RODDED = BRIDGING.rodded;

/**
 * Hazel's rod over the ditch the digger is at: how much of the ditch is
 * covered by planks already, where the rod begins, and how many bands of it
 * show. It grows a band at a time while she measures, lies whole across the
 * gap while the planks are offered, and is taken up at any other time.
 */
export function rodNow(state: BridgeState, out: { covered: number; bands: number } = { covered: 0, bands: 0 }): { covered: number; bands: number } {
  const ditch = state.ditches[state.at];
  let covered = 0;
  for (const length of ditch.laid) covered += length;
  const gap = ditch.width - covered;
  out.covered = covered;
  if (state.phase === "choose") out.bands = gap;
  else if (state.phase === "measure") out.bands = Math.min(gap, 1 + Math.floor(clamp((state.played - state.since) / (BRIDGING.measure * RODDED), 0, 1) * gap));
  else out.bands = 0;
  return out;
}

/** How a plank goes down: from how high over its place, and by what share of the laying it is down (the rules', so that it is heard as it lies). */
const PLANK_DROP = { from: 1.6, by: BRIDGING.lands } as const;

/** How high over its place a plank still is, `since` seconds after it was chosen: lowered gently, and lying for good well before the digger may drive on. */
export function plankDrop(since: number): number {
  return PLANK_DROP.from * (1 - eased(clamp(since / (BRIDGING.lay * PLANK_DROP.by), 0, 1)));
}

// ---------------------------------------------------------------------------
// Digger Dig: the arm, the sand and the truck
// ---------------------------------------------------------------------------

/**
 * How far round the digger's house is turned on its tracks, to the left
 * above 0: with the bucket empty, towards the pile when it is within reach;
 * with it full, towards the truck when that is; and straight ahead anywhere
 * else. It is the short way round from the way the tracks point.
 */
export function slewFor(digger: { x: number; z: number; yaw: number }, bucket: Bucket, course: DigCourse): number {
  const to = bucket === "empty" || bucket === "scooping" ? course.pile : course.truck;
  const dx = to.x - digger.x;
  const dz = to.z - digger.z;
  if (Math.hypot(dx, dz) > to.reach) return 0;
  return wrapAngle(Math.atan2(dx, dz) - digger.yaw);
}

/**
 * The work view. From behind its tracks the digger's cab hides its own arm,
 * so while it works the camera stands `side` round from behind the arm
 * instead, where the bucket shows past the cab. The digger is at work while
 * its bucket is in the sand or over the truck, and while it stands, or
 * crawls slower than `slow`, within reach of either of them.
 */
export const WORK_VIEW = { side: 0.7, slow: 1 } as const;

const inReach = (digger: { x: number; z: number }, place: { x: number; z: number; reach: number }) => Math.hypot(place.x - digger.x, place.z - digger.z) <= place.reach;

/** Whether the digger is at work, and its arm the thing to show: see `WORK_VIEW`. */
export function atWork(digger: { x: number; z: number; speed: number }, bucket: Bucket, course: DigCourse): boolean {
  if (bucket === "scooping" || bucket === "tipping") return true;
  if (Math.abs(digger.speed) >= WORK_VIEW.slow) return false;
  return inReach(digger, course.pile) || inReach(digger, course.truck);
}

/**
 * The way the camera looks at the digger at work, its tracks pointing `yaw`
 * and its house turned `slew` on them: `WORK_VIEW.side` round from the way
 * the arm points, from the arm's left with `side` 1 and from its right
 * with -1.
 */
export function workHeading(yaw: number, slew: number, side: -1 | 1): number {
  return wrapAngle(yaw + slew - side * WORK_VIEW.side);
}

/** The side of the arm to look from that turns the camera less far from behind the tracks. */
export function workSide(slew: number): -1 | 1 {
  return slew >= 0 ? 1 : -1;
}

/** The share of a scoop by which the bucket has curled up full through the sand, and of a tip by which it has poured out: the rules', so that the sand is heard as it lands. */
export const POUR = DIGGING.pour;

/** How many of a truck's boxes are drawn full, `busy` seconds before the bucket stops moving: the rules count a scoop as soon as the bucket starts to tip, and the box fills when the sand pours. */
export function shownLoad(truck: DigTruck, bucket: Bucket, busy: number): number {
  return bucket === "tipping" && busy > DIGGING.tipTime * (1 - POUR) ? truck.load - 1 : truck.load;
}

/** Whether there is sand in the bucket, `busy` seconds before it stops moving: from when it has curled up through the pile until it has poured out over the truck. */
export function sandInBucket(bucket: Bucket, busy: number): boolean {
  if (bucket === "full") return true;
  if (bucket === "scooping") return busy < DIGGING.scoopTime * (1 - POUR);
  if (bucket === "tipping") return busy > DIGGING.tipTime * (1 - POUR);
  return false;
}

/** How a full truck leaves: how far it has driven when it is gone, and the share of its leaving for which it stays whole. */
const LEAVES = { far: 6.5, whole: 0.5 } as const;

/** Whether the digger stands before the truck, where it would be driven through: then the truck backs out. */
export function backsOut(kart: Readonly<Point2>, truck: Readonly<Point2 & { yaw: number }>): boolean {
  const [dx, dz] = [kart.x - truck.x, kart.z - truck.z];
  const [sin, cos] = [Math.sin(truck.yaw), Math.cos(truck.yaw)];
  return dx * sin + dz * cos > 0 && Math.abs(dx * cos - dz * sin) < TRUCK_SIZE.half + KART.radius;
}

/**
 * A truck `since` seconds after it filled up and set off, or one still
 * waiting (`null`): how far forward it has driven, or `back`, gathering
 * speed, and how big it is drawn, which is nothing by the time the next truck
 * is dealt.
 */
export function truckAway(since: number | null, back = false, out: { along: number; scale: number } = { along: 0, scale: 1 }): { along: number; scale: number } {
  const done = since === null ? 0 : clamp(since / DIGGING.leave, 0, 1);
  out.along = LEAVES.far * done * done * (back ? -1 : 1);
  out.scale = 1 - smoothstep(LEAVES.whole, 1, done);
  return out;
}

// ---------------------------------------------------------------------------
// The cameras
// ---------------------------------------------------------------------------

/** The four games played standing at a machine's controls. */
export type MachineGame = "stacking" | "weighing" | "rolling" | "piping";

/**
 * How a shot is fitted: the way it looks and how far down it is tipped, and
 * the share of the screen what is played with may take: from the middle to
 * either side, up to under the card at the top, and down to over the buttons
 * at the bottom, with the middle of the screen at 0 and its edges at 1.
 */
export interface Frame {
  yaw: number;
  pitch: number;
  across: number;
  top: number;
  bottom: number;
}

/** The share of the screen anything else in the picture may take: all of it, but for a rim. */
const WHOLE = { across: 0.97, top: 0.97, bottom: -0.97 } as const;

/**
 * A shot that looks the way `frame` says, from as near as it can be for
 * every one of `played` to lie inside the frame and every one of `also` on
 * the screen at all. On a narrow screen that is further back.
 *
 * With the way it looks fixed, where the camera is comes to three numbers:
 * how far to its right, how far up its screen and how far along its line of
 * sight. A point is in view when it is no further to the side, or up or
 * down, than its distance ahead of the camera times the share of the view
 * it may take; so every two points together say how far forward the camera
 * may come before one of them leaves by one edge or the other by the edge
 * across from it. The camera comes forward as far as the tightest of those
 * pairs allows, and sits in the middle of what room is left the other way.
 */
export function fitShot(played: readonly Point3[], also: readonly Point3[], aspect: number, frame: Frame, out: ShotRuntime): ShotRuntime {
  const level = Math.cos(frame.pitch);
  const down = Math.sin(frame.pitch);
  const inX = Math.sin(frame.yaw);
  const inZ = Math.cos(frame.yaw);
  // The way the camera looks, to its right, and up the screen.
  const look = { x: inX * level, y: -down, z: inZ * level };
  const right = { x: -inZ, z: inX };
  const up = { x: inX * down, y: level, z: inZ * down };
  const tall = Math.tan((viewAngle(aspect) * Math.PI) / 360);
  const wide = tall * aspect;

  // Each point: how far to the right, up and ahead it is, and how far from the middle of the view it may be each way for every metre it is ahead of the camera.
  const count = played.length + also.length;
  const points: { side: number; rise: number; ahead: number; across: number; top: number; bottom: number }[] = [];
  for (let i = 0; i < count; i++) {
    const p = i < played.length ? played[i] : also[i - played.length];
    const share = i < played.length ? frame : WHOLE;
    points.push({
      side: p.x * right.x + p.z * right.z,
      rise: p.x * up.x + p.y * up.y + p.z * up.z,
      ahead: p.x * look.x + p.y * look.y + p.z * look.z,
      across: share.across * wide,
      top: share.top * tall,
      bottom: -share.bottom * tall,
    });
  }

  // How far forward the camera may come: no further than any two points allow, from side to side and from top to bottom.
  let forward = Infinity;
  for (const a of points) {
    for (const b of points) {
      forward = Math.min(forward, (b.side - a.side + a.across * a.ahead + b.across * b.ahead) / (a.across + b.across));
      forward = Math.min(forward, (b.rise - a.rise + a.top * a.ahead + b.bottom * b.ahead) / (a.top + b.bottom));
    }
  }
  // From there, the room it has to either side and up and down, and the middle of that.
  let leftmost = -Infinity;
  let rightmost = Infinity;
  let lowest = -Infinity;
  let highest = Infinity;
  let near = Infinity;
  let far = -Infinity;
  for (const p of points) {
    const before = p.ahead - forward;
    leftmost = Math.max(leftmost, p.side - p.across * before);
    rightmost = Math.min(rightmost, p.side + p.across * before);
    lowest = Math.max(lowest, p.rise - p.top * before);
    highest = Math.min(highest, p.rise + p.bottom * before);
  }
  for (let i = 0; i < played.length; i++) {
    near = Math.min(near, points[i].ahead);
    far = Math.max(far, points[i].ahead);
  }
  const across = (leftmost + rightmost) / 2;
  const rise = (lowest + highest) / 2;
  out.x = right.x * across + up.x * rise + look.x * forward;
  out.y = up.y * rise + look.y * forward;
  out.z = right.z * across + up.z * rise + look.z * forward;
  // It looks at the middle of what is played with, as far ahead as that is.
  const reach = (near + far) / 2 - forward;
  out.lookX = out.x + look.x * reach;
  out.lookY = out.y + look.y * reach;
  out.lookZ = out.z + look.z * reach;
  return out;
}

/** What a machine's shot is fitted to: what is played with, which must lie inside the frame, and what else must be on the screen. */
export interface Sights {
  played: readonly Point3[];
  also: readonly Point3[];
}

/**
 * The band of the screen a machine is played in. On a screen wider than it
 * is tall that is under the friend's card, which is under the game's plate
 * in the middle of the screen, and over a row of buttons in the bottom
 * corners; on one taller than it is wide the friend's words take more of
 * the top, and the buttons more of the bottom.
 */
const BAND = {
  wide: { top: 0.42, bottom: -0.45 },
  tall: { top: 0.3, bottom: -0.5 },
} as const;

/** How far up a wide screen a machine may reach where the friend's card is not in its way: to under the game's plate. */
const BESIDE_CARD = 0.55;

/**
 * How each machine is looked at, on a screen wider than it is tall and on
 * one taller than it is wide. The crane's row and the scale are seen from
 * the south, where Milo stands, a little from above. The barrel's run is
 * seen from beside the ramp, looking along it: round to the side on a wide
 * screen, where the run lies across the picture, and nearly straight down it
 * on a tall one, where it runs up the picture. The pipe yard is seen from
 * high up, so that no pipe hides another and each is big under a finger; it
 * is tapped, not worked with buttons, so on a wide screen it may reach
 * further down.
 *
 * On a wide screen the barrel's run keeps under the card, for its far end,
 * where the cart may stand, reaches up behind it. The scale's highest points
 * are the two ends of its beam, out to either side of the card, and the
 * crane's and the pipes' cards are at the bottom, so those three reach up as
 * far as the plate and are drawn the bigger for it.
 */
const FRAMES: Readonly<Record<MachineGame, { wide: Frame; tall: Frame }>> = {
  stacking: { wide: { yaw: Math.PI, pitch: 0.3, across: 0.9, top: BESIDE_CARD, bottom: BAND.wide.bottom }, tall: { yaw: Math.PI, pitch: 0.3, across: 0.92, ...BAND.tall } },
  weighing: { wide: { yaw: Math.PI, pitch: 0.3, across: 0.86, ...BAND.wide, top: BESIDE_CARD }, tall: { yaw: Math.PI, pitch: 0.3, across: 0.9, ...BAND.tall } },
  rolling: { wide: { yaw: RAMP_RUN.yaw + 1, pitch: 0.42, across: 0.9, ...BAND.wide }, tall: { yaw: RAMP_RUN.yaw + 0.3, pitch: 0.42, across: 0.9, ...BAND.tall } },
  piping: { wide: { yaw: Math.PI, pitch: 1, across: 0.9, top: BESIDE_CARD, bottom: -0.6 }, tall: { yaw: Math.PI, pitch: 1, across: 0.92, ...BAND.tall } },
};

const at = (x: number, y: number, z: number): Point3 => ({ x, y, z });

/** How high the fountain's spray is taken to reach, for a camera that is to show it. */
const SPRAY_TOP = 2.5;

function sightsOf(id: MachineGame, round: number, done: boolean): Sights {
  const plan = Math.max(1, Math.min(3, round)) - 1;
  if (id === "stacking") {
    const { heights, spare } = STACKING.rounds[plan];
    const blocks = heights.reduce((sum, height) => sum + height, 0) + spare;
    // Half a block's room past the first stop and the last, and up to where the hook rides.
    const first = stopSpot(-0.6);
    const last = stopSpot(blocks + heights.length - 1 + 0.6);
    const ground = TOWN_ROADS.support(first.x, first.z);
    const board = planBoardSpot({ yard: { length: blocks } });
    return {
      played: [
        at(first.x, ground, first.z),
        at(last.x, ground, last.z),
        // The foot of a block on Milo's side, as low on the screen as any: right over the card with the picture to build.
        at(first.x, ground, first.z + BLOCK_SIZE.deep / 2),
        at(first.x, ground + CARRY.hang + HOOK.drop, first.z),
        at(last.x, ground + CARRY.hang + HOOK.drop, last.z),
        at(board.x - PLAN_BOARD.wide / 2, ground + PLAN_BOARD.foot, board.z),
        at(board.x + PLAN_BOARD.wide / 2, ground + PLAN_BOARD.foot + PLAN_BOARD.high, board.z),
      ],
      also: [],
    };
  }
  if (id === "weighing") {
    const { x, z } = SCALE_YARD.scale;
    const ground = TOWN_ROADS.support(x, z);
    const { beamHalf, pivot, hang, pan } = SCALE_FRAME;
    const swing = beamHalf * Math.sin(BEAM_TILT.most);
    return {
      // The pans at their lowest and the beam's ends at their highest.
      played: [
        at(x - beamHalf - pan - 0.1, ground + pivot - swing - hang - 0.1, z),
        at(x + beamHalf + pan + 0.1, ground + pivot - swing - hang - 0.1, z),
        at(x - beamHalf, ground + pivot + swing + 0.25, z),
        at(x + beamHalf, ground + pivot + swing + 0.25, z),
      ],
      also: [at(x, ground, z)],
    };
  }
  if (id === "rolling") {
    const { notches } = ROLLING.rounds[plan];
    const ground = TOWN_ROADS.support(RAMP_RUN.x, RAMP_RUN.z);
    const alongX = Math.sin(RAMP_RUN.yaw);
    const alongZ = Math.cos(RAMP_RUN.yaw);
    // A point of the run: metres past the ramp's foot, up, and out to the side the numbers are painted on.
    const run = (metres: number, y: number, side: number) => at(RAMP_RUN.x + alongX * (RAMP_RUN.foot + metres) - alongZ * side, ground + y, RAMP_RUN.z + alongZ * (RAMP_RUN.foot + metres) + alongX * side);
    const far = rollDistance(notches) + CART.long / 2 + 0.3;
    return {
      played: [
        run(-RAMP_RUN.foot - 0.5, 0, 0),
        run(-RAMP_RUN.foot, RAMP_FRAME.posts + 0.3, 0),
        run(far, 0, -1),
        run(far, CART.floor + CART.side + 2 * BARREL.radius, 0),
        run(0, 0, 2),
        run(far, 0, 2),
      ],
      also: [],
    };
  }
  const { across, down } = PIPING.rounds[plan];
  const ground = TOWN_ROADS.support(PIPE_YARD.x, PIPE_YARD.z);
  // The tiles, with the tap to the west of them and the outlet to the east.
  const reach = (across * PIPE_YARD.cell) / 2 + 0.9;
  const deep = (down * PIPE_YARD.cell) / 2;
  // The pipes stand up from their tiles: along the far edge the yard is taken as high as the collars round them, so that the far row's pipes too are under the game's plate and not behind it.
  const crown = ground + PIPE_TILE.high + PIPE_TILE.collar;
  const yard = [at(PIPE_YARD.x - reach, crown, PIPE_YARD.z - deep), at(PIPE_YARD.x + reach, crown, PIPE_YARD.z - deep), at(PIPE_YARD.x - reach, ground, PIPE_YARD.z + deep), at(PIPE_YARD.x + reach, ground, PIPE_YARD.z + deep)];
  // Once the water is through, the fountain it runs to, from rim to rim and to the top of its spray. It stands behind the middle of the yard, where the game's plate is on the screen, so it too must be in the band under the plate to be seen.
  const fountain = [at(FOUNTAIN.x - FOUNTAIN.radius, ground, FOUNTAIN.z), at(FOUNTAIN.x + FOUNTAIN.radius, ground, FOUNTAIN.z), at(FOUNTAIN.x, ground + SPRAY_TOP, FOUNTAIN.z)];
  return { played: done ? [...yard, ...fountain] : yard, also: [] };
}

const SIGHTS = new Map<string, Sights>();

/** What the shot of a machine in a round is fitted to; `done` once the round's job is done and there is something more to show for it. */
export function machineSights(id: MachineGame, round: number, done = false): Sights {
  const key = `${id} ${round} ${done}`;
  let sights = SIGHTS.get(key);
  if (!sights) {
    sights = sightsOf(id, round, done);
    SIGHTS.set(key, sights);
  }
  return sights;
}

const reading: ShotRuntime = { x: 0, y: 0, z: 0, lookX: 0, lookY: 0, lookZ: 1 };

/**
 * Where the numbers painted on the barrel's run are read from in the game's
 * view of a round on a screen of this shape: the spot on the ground, in the
 * run's own frame measured from the foot of the ramp (+z down the run, +x to
 * the north), that every line running straight up the screen points away
 * from. `buildRollMarks` paints each number with its top away from it, and
 * so each stands upright on the screen wherever on the run it lies.
 */
export function marksReader(round: number, aspect: number, out: [x: number, z: number] = [0, 0]): [x: number, z: number] {
  const shot = machineShot("rolling", round, aspect, reading);
  // The line through the camera along its own upward lean meets the ground behind it; lines on the ground through that point are the ones seen upright.
  const aheadX = shot.lookX - shot.x;
  const aheadY = shot.lookY - shot.y;
  const aheadZ = shot.lookZ - shot.z;
  const flat = Math.hypot(aheadX, aheadZ);
  const high = shot.y - TOWN_ROADS.support(RAMP_RUN.x, RAMP_RUN.z);
  const back = flat > 1e-6 ? (high * -aheadY) / flat : 0;
  const x = shot.x - (flat > 1e-6 ? (aheadX / flat) * back : 0);
  const z = shot.z - (flat > 1e-6 ? (aheadZ / flat) * back : 0);
  out[0] = -(z - RAMP_RUN.z);
  out[1] = x - (RAMP_RUN.x + RAMP_RUN.foot);
  return out;
}

/**
 * The camera at a machine: a still view from the side Milo stands on, set
 * back just far enough for everything the round is played with to be seen
 * in the band of the screen kept clear for it. Once the pipes are joined
 * (`done`) it draws back to take in the fountain too.
 */
export function machineShot(id: MachineGame, round: number, aspect: number, out: ShotRuntime, done = false): ShotRuntime {
  const sights = machineSights(id, round, done);
  return fitShot(sights.played, sights.also, aspect, aspect >= 1 ? FRAMES[id].wide : FRAMES[id].tall, out);
}

/**
 * How the camera looks down on a ditch: up the road, tipped well down, with
 * the ditch in the part of the screen between Hazel's card and words and the
 * planks to choose from. On a screen wider than it is tall the words are
 * beside the card and the planks are one row along the bottom; on one taller
 * than it is wide the words are under the card and the planks one over
 * another, which leaves the ditch a band not far below the middle.
 */
const DITCH_FRAME = {
  wide: { pitch: 0.85, across: 0.9, top: 0.32, bottom: -0.5 },
  tall: { pitch: 0.85, across: 0.9, top: 0.15, bottom: -0.25 },
} as const;

/**
 * The camera over a ditch while Hazel measures it and the planks are chosen
 * and laid: from behind and above the digger, looking up the road, with the
 * whole of the ditch from fence to fence in view and the digger under it.
 */
export function ditchShot(course: BridgeCourse, ditch: Ditch, aspect: number, out: ShotRuntime): ShotRuntime {
  const near = ditchFrame(course, ditch.along - 0.4);
  const far = ditchFrame(course, ditch.along + ditch.width + 0.6);
  const digger = ditchFrame(course, ditch.along - BRIDGING.edge - KART.radius - 0.4);
  const acrossX = -Math.cos(course.road.yaw) * DITCH.half;
  const acrossZ = Math.sin(course.road.yaw) * DITCH.half;
  const played = [at(near.x - acrossX, near.y, near.z - acrossZ), at(near.x + acrossX, near.y, near.z + acrossZ), at(far.x - acrossX, far.y, far.z - acrossZ), at(far.x + acrossX, far.y, far.z + acrossZ)];
  const also = [at(digger.x - acrossX, digger.y, digger.z - acrossZ), at(digger.x + acrossX, digger.y, digger.z + acrossZ)];
  return fitShot(played, also, aspect, { yaw: course.road.yaw, ...(aspect >= 1 ? DITCH_FRAME.wide : DITCH_FRAME.tall) }, out);
}

// ---------------------------------------------------------------------------
// Milo at the controls
// ---------------------------------------------------------------------------

/** Milo standing at a machine's controls, facing it, his paws free. */
export function carryAtControls(id: MachineGame, out: CarryRuntime): CarryRuntime {
  const spot = CONTROL_SPOTS[id];
  return carryInCabin({ x: spot.x, y: TOWN_ROADS.support(spot.x, spot.z), z: spot.z, facing: spot.yaw }, out);
}
