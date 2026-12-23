/**
 * The robots' yard as it is to be seen, worked out afresh each frame from the
 * state of Robot Orders alone: crates, mats, the painted way home, Tock and
 * Tick with their wheels, keys and cards, and the low fence that comes up
 * round the yard while a game is on. Between games the two stand on their
 * mats and look at whoever comes. Nothing here draws: it says what there is
 * and where (see `pieceKit.ts`), so that tests can look at it as well.
 */
import * as THREE from "three";
import { angleDelta, clamp, smoothstep } from "@/game/core/math";
import { robotsNow, YARD, type OrdersState, type RobotId } from "@/game/logic/robotOrders";
import { ROBOT_REST, ROBOT_YARD } from "@/game/world/city/sites";
import type { PieceKind, Put } from "./pieceKit";
import { tileSpot, YARD_FLOOR } from "./play";
import { buildCrate, buildFence, buildFloorArrow, buildMat, buildOrderSign, buildRobot, buildRobotKey, buildWay, buildWayStep, buildWheel, KEY_SEAT, ROBOT, ROBOTS, WHEELS } from "./robots";

/** Every piece of the yard, and the most there are of it at once. */
export const YARD_PIECES = {
  tock: { build: () => buildRobot("tock"), most: 1 },
  tick: { build: () => buildRobot("tick"), most: 1 },
  wheel: { build: buildWheel, most: 4 },
  key: { build: buildRobotKey, most: 2 },
  matTock: { build: () => buildMat("tock"), most: 1 },
  matTick: { build: () => buildMat("tick"), most: 1 },
  arrowTock: { build: () => buildFloorArrow("tock"), most: 1 },
  arrowTick: { build: () => buildFloorArrow("tick"), most: 1 },
  crate: { build: buildCrate, most: 8 },
  step1: { build: () => buildWayStep(0), most: 6 },
  step2: { build: () => buildWayStep(1), most: 6 },
  step3: { build: () => buildWayStep(2), most: 6 },
  way1: { build: () => buildWay(0), most: 6 },
  way2: { build: () => buildWay(1), most: 6 },
  way3: { build: () => buildWay(2), most: 6 },
  forward: { build: () => buildOrderSign("forward"), most: 2 },
  left: { build: () => buildOrderSign("left"), most: 2 },
  right: { build: () => buildOrderSign("right"), most: 2 },
  until: { build: () => buildOrderSign("until"), most: 2 },
  fence: { build: buildFence, most: 1 },
} as const satisfies Record<string, PieceKind>;
export type YardPiece = keyof typeof YARD_PIECES;

/** Where the one who is not in the game looks on from, in tiles: beside the yard on the right, looking at it. */
export const ASIDE = { x: YARD.cols + 0.1, z: 1, yaw: -Math.PI / 2 } as const;

/** A place in the yard in tiles, and the way something there looks: 0 is towards the child. */
interface Spot {
  x: number;
  z: number;
  yaw: number;
}

/** What the drawing keeps of a robot from one frame to the next. */
interface RobotSeen extends Spot {
  /** Whether it has been seen at all. */
  there: boolean;
  /** A hop from where it was to where it is to be: how much of it is done, and how long it takes. */
  from: Spot;
  hop: number;
  takes: number;
  /** How far its wheels have rolled, left and right, and its key has turned. */
  wheels: [number, number];
  key: number;
}

export interface YardView {
  robots: Record<RobotId, RobotSeen>;
  /** How far up the fence is, from 0 to 1. */
  fence: number;
}

const unseen = (): RobotSeen => ({ x: 0, z: 0, yaw: 0, there: false, from: { x: 0, z: 0, yaw: 0 }, hop: 1, takes: 1, wheels: [0, 0], key: 0 });
export const newYardView = (): YardView => ({ robots: { tock: unseen(), tick: unseen() }, fence: 0 });

/** Further than this in one frame, in tiles or in radians, is no rolling: it hops there. */
const JUMP = 0.6;
/** How fast a key turns, and how fast the fence comes up and goes down. */
const KEY_SPEED = 3.2;
const FENCE_SPEED = 1.6;
/** How far under the floor the fence is when it is down. */
const FENCE_DEEP = 0.46;
/** How high the card over a robot's head is, and how far back it leans, so that it faces the child who looks down on the yard. */
const SIGN = { high: 2.12, lean: -0.6 } as const;

const spot = new THREE.Vector3();
const turn = new THREE.Euler();
const facing = new THREE.Quaternion();
const whole = new THREE.Vector3(1, 1, 1);
const matrix = new THREE.Matrix4();
const body = new THREE.Matrix4();
const place = { x: 0, y: 0, z: 0 };

/** A matrix for a place in the yard, `up` over its floor, turned to look a way and then leaning. */
function set(x: number, z: number, up: number, yaw: number, lean: number, out: THREE.Matrix4): THREE.Matrix4 {
  tileSpot(x, z, place);
  return out.compose(spot.set(place.x, YARD_FLOOR + up, place.z), facing.setFromEuler(turn.set(lean, yaw, 0, "YXZ")), whole);
}

/** Moves what is seen of a robot on to where it is to be: rolling there, or in a hop if that is far. */
function follow(seen: RobotSeen, to: Spot, dt: number): void {
  if (!seen.there) {
    Object.assign(seen, to, { there: true });
    return;
  }
  const [dx, dz, dyaw] = [to.x - seen.x, to.z - seen.z, angleDelta(seen.yaw, to.yaw)];
  const far = Math.hypot(dx, dz);
  if (seen.hop >= 1 && (far > JUMP || Math.abs(dyaw) > JUMP)) {
    seen.from = { x: seen.x, z: seen.z, yaw: seen.yaw };
    seen.hop = 0;
    seen.takes = clamp(0.5 + far * 0.07, 0.5, 1);
  }
  if (seen.hop < 1) {
    seen.hop = Math.min(1, seen.hop + dt / seen.takes);
    const part = smoothstep(0, 1, seen.hop);
    const { from } = seen;
    seen.x = from.x + (to.x - from.x) * part;
    seen.z = from.z + (to.z - from.z) * part;
    seen.yaw = from.yaw + angleDelta(from.yaw, to.yaw) * part;
    if (seen.hop >= 1) Object.assign(seen, to);
    return;
  }
  // On its wheels: they roll as far as it goes, and against each other when it turns on the spot.
  const on = (dx * Math.sin(to.yaw) + dz * Math.cos(to.yaw)) * ROBOT_YARD.tile;
  WHEELS.forEach((wheel, i) => (seen.wheels[i] += (on - dyaw * wheel.x) / ROBOT.wheel));
  Object.assign(seen, to);
}

const cellAt = ({ col, row }: { col: number; row: number }) => row * YARD.cols + col;
const restSpot = ({ col, row }: { col: number; row: number }): Spot => ({ x: col, z: row, yaw: 0 });
const REST: Readonly<Record<RobotId, Spot>> = { tock: restSpot(ROBOT_REST.tock), tick: restSpot(ROBOT_REST.tick) };
const REST_CRATES = ROBOT_REST.crates.map(cellAt);
const MATS = { tock: "matTock", tick: "matTick" } as const;
const ARROWS = { tock: "arrowTock", tick: "arrowTick" } as const;
const STEPS = ["step1", "step2", "step3"] as const;
const WAYS = ["way1", "way2", "way3"] as const;

/** Says what there is to be seen of the yard this frame. `state` is that of the game, if it is on; `time` is the clock of the scenery, and `still` keeps the dance out. */
export function drawYard(put: Put<YardPiece>, state: OrdersState | null, view: YardView, dt: number, time: number, still = false): void {
  const cell = (at: number, up = 0) => set(at % YARD.cols, Math.floor(at / YARD.cols), up, 0, 0, matrix);

  // --- The yard: its fence, its crates, and the way home. ---
  view.fence = clamp(view.fence + (state ? dt : -dt) * FENCE_SPEED, 0, 1);
  if (view.fence > 0) put("fence", set((YARD.cols - 1) / 2, (YARD.rows - 1) / 2, (smoothstep(0, 1, view.fence) - 1) * FENCE_DEEP, 0, 0, matrix));
  for (const at of state ? state.board.crates : REST_CRATES) put("crate", cell(at));
  const trail = state?.board.trail ?? [];
  for (let i = 1; i < trail.length; i++) {
    const third = Math.floor(((i - 1) * 3) / (trail.length - 1));
    const [from, to] = [trail[i - 1], trail[i]];
    const [col, row, nextCol, nextRow] = [from % YARD.cols, Math.floor(from / YARD.cols), to % YARD.cols, Math.floor(to / YARD.cols)];
    put(WAYS[third], set((col + nextCol) / 2, (row + nextRow) / 2, 0, nextCol === col ? 0 : Math.PI / 2, 0, matrix));
    // The last tile is the mat's.
    if (i < trail.length - 1) put(STEPS[third], cell(to));
  }

  // --- Tock and Tick. ---
  const now = state ? robotsNow(state) : [];
  const doing = state !== null && state.phase === "run" && state.at >= 0 ? state.row[state.steps[state.at].card] : null;
  for (const id of ROBOTS) {
    const index = state ? state.board.robots.findIndex((robot) => robot.id === id) : -1;
    const mine = index >= 0 ? now[index] : null;
    const seen = view.robots[id];
    follow(seen, mine ?? (state ? ASIDE : REST[id]), dt);
    const hopping = seen.hop < 1;
    const busy = mine !== null && doing !== null && mine.move !== null && mine.move !== "wait";
    if (busy) seen.key += dt * KEY_SPEED;
    // Home, and glad of it.
    const glad = !still && !hopping && mine !== null && state!.good && state!.phase !== "run" && state!.phase !== "play";
    const up = hopping ? Math.sin(seen.hop * Math.PI) * seen.takes * 0.9 : glad ? Math.abs(Math.sin(time * 6 + index)) * 0.1 : 0;
    const lean = busy && mine.move === "bump" ? Math.sin(mine.part * Math.PI) * 0.14 : 0;
    set(seen.x, seen.z, up, seen.yaw + (glad ? Math.sin(time * 3 + index * 2) * 0.3 : 0), lean, body);
    put(id, body);
    WHEELS.forEach((wheel, i) => put("wheel", matrix.makeRotationX(seen.wheels[i]).setPosition(wheel.x, wheel.y, wheel.z).premultiply(body)));
    put("key", matrix.makeRotationZ(seen.key).setPosition(KEY_SEAT.x, KEY_SEAT.y, KEY_SEAT.z).premultiply(body));
    if (state === null) put(MATS[id], cell(cellAt(ROBOT_REST[id])));
    if (mine === null) continue;
    put(MATS[id], cell(state!.board.robots[index].home));
    if (!hopping && (state!.phase === "play" || state!.phase === "run")) put(ARROWS[id], set(seen.x, seen.z, 0.045, seen.yaw, 0, matrix));
    if (busy) put(doing!, set(seen.x, seen.z, SIGN.high, 0, SIGN.lean, matrix));
  }
}
