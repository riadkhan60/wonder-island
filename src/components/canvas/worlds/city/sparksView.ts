/**
 * Greta's board as it is to be seen, worked out afresh each frame from the
 * state of Bright Sparks alone: the wires, golden where a spark has been; the
 * gaps, with what the child has put in them; the battery and the lamps; and
 * on the leaf beside it the big switch, the links that are left and pictures
 * of what is to light. Between games a finished board stands there, and now
 * and then a spark goes round it. Nothing here draws: it says what there is
 * and where, things for one batch and light for another (see `pieceKit.ts`).
 */
import * as THREE from "three";
import { expDamp } from "@/game/core/math";
import { lampsNow, linksLeft, pressSparks, SPARK_THINGS, SPARKS, sparksHint, sparksNow, startSparks, touchPlace, WIRE_EDGES, WIRE_NODES, type LampId, type SparkState, type SparkThing } from "@/game/logic/brightSparks";
import type { LightPiece } from "./lights";
import type { PieceKind, Put } from "./pieceKit";
import { sparkSpot, SWITCH, wireMiddle } from "./play";
import { ARM_OPEN, buildArm, buildBattery, buildGapPatch, buildGapRing, buildGoal, buildKnot, buildLamp, buildLever, buildLink, buildPost, buildSpark, buildSparkThing, buildTrail, buildWire, GAP, SPARK_OFF } from "./sparkPieces";

type ThingPiece = `thing:${SparkThing}`;
type LampPiece = LampId | `${LampId}Lit`;
type GoalPiece = `goal:${LampId}:${"lit" | "dark"}`;
const LAMPS: readonly LampId[] = ["lamp", "star", "moon"];

const THINGS = Object.fromEntries(SPARK_THINGS.map((kind) => [`thing:${kind}`, { build: () => buildSparkThing(kind), most: 1 }])) as Record<ThingPiece, PieceKind>;
const LIT_AND_DARK = Object.fromEntries(LAMPS.flatMap((id) => [[id, { build: () => buildLamp(id, false), most: 1 }], [`${id}Lit`, { build: () => buildLamp(id, true), most: 1 }]])) as Record<LampPiece, PieceKind>;
const GOALS = Object.fromEntries(LAMPS.flatMap((id) => [[`goal:${id}:lit`, { build: () => buildGoal(id, true), most: 1 }], [`goal:${id}:dark`, { build: () => buildGoal(id, false), most: 1 }]])) as Record<GoalPiece, PieceKind>;

/** Every piece of the board, and the most there are of it at once. */
export const SPARK_PIECES = {
  wire: { build: buildWire, most: 24 },
  trail: { build: buildTrail, most: 28 },
  knot: { build: buildKnot, most: 12 },
  patch: { build: buildGapPatch, most: 7 },
  post: { build: buildPost, most: 14 },
  gapRing: { build: buildGapRing, most: 1 },
  link: { build: buildLink, most: 4 },
  arm: { build: buildArm, most: 3 },
  battery: { build: buildBattery, most: 1 },
  spark: { build: buildSpark, most: 2 },
  lever: { build: buildLever, most: 1 },
  ...LIT_AND_DARK,
  ...GOALS,
  ...THINGS,
} as const satisfies Record<string, PieceKind>;
export type SparkPiece = keyof typeof SPARK_PIECES;

/** What the drawing keeps from one frame to the next: how the lever and the switches' arms are turned, and how brightly each lamp shines. */
export interface SparksView {
  lever: number | null;
  arms: number[];
  shine: Record<LampId, number>;
}
export const newSparksView = (): SparksView => ({ lever: null, arms: [], shine: { lamp: 0, star: 0, moon: 0 } });

/** The board that stands there while nobody plays: a finished one of the first round, the one with the longest way round of a few. */
const DEMO: SparkState = Array.from({ length: 12 }, (_, seed) => {
  let state = startSparks(1, seed + 1, 0);
  for (let hint = sparksHint(state); hint.kind === "place"; hint = sparksHint(state)) state = touchPlace(state, hint.place).state;
  return pressSparks(state, "go").state;
}).reduce((best, state) => (state.paths[0].end > best.paths[0].end ? state : best));
/** For how many seconds its lamp shines before the next spark sets out. */
const DEMO_REST = 9;

/** The colours of the light, as strong as they get. */
const GLOW = { spark: new THREE.Color("#ffb940"), core: new THREE.Color("#fff3cf"), lamp: new THREE.Color("#ffb52e") } as const;
/** How far each light reaches, in metres. */
const REACH = { spark: 0.75, core: 0.28, lamp: 1.3 } as const;
/** The links that are left hang one under the other, from this height, so far apart, and are drawn a little smaller. */
const SPARE = { top: 2.76, apart: 0.27, size: 0.82 } as const;

const spot = new THREE.Vector3();
const turn = new THREE.Euler();
const facing = new THREE.Quaternion();
const size = new THREE.Vector3();
const matrix = new THREE.Matrix4();
const place = { x: 0, y: 0, z: 0 };
const tint = new THREE.Color();

/** A matrix for a place on the board, turned against the way a clock goes. */
function set(x: number, y: number, off: number, angle = 0, long = 1, high = long): THREE.Matrix4 {
  sparkSpot(x, y, off, place);
  return matrix.compose(spot.set(place.x, place.y, place.z), facing.setFromEuler(turn.set(0, 0, angle)), size.set(long, high, 1));
}

/** One of the pieces of wire, from one spot of the board to another. */
function lay(put: Put<SparkPiece>, piece: "wire" | "trail", off: number, a: { x: number; y: number }, b: { x: number; y: number }): void {
  const [dx, dy] = [b.x - a.x, b.y - a.y];
  put(piece, set((a.x + b.x) / 2, (a.y + b.y) / 2, off, Math.atan2(dy, dx), Math.hypot(dx, dy), 1));
}

/** Says what there is to be seen on the board this frame: things by `put`, and light by `shine`. `state` is that of the game, if it is on; `time` is the clock of the scenery, and `still` keeps sparks from going round in the pauses. */
export function drawSparks(put: Put<SparkPiece>, shine: Put<LightPiece>, state: SparkState | null, view: SparksView, dt: number, time: number, still = false): void {
  const [{ end }] = DEMO.paths;
  const now = state ?? { ...DEMO, gone: still ? end : (time % (end / SPARKS.pace + DEMO_REST)) * SPARKS.pace };
  const { board, round, phase } = now;
  /** Moves something a part of the way to where it is to be, or sets it there if nothing of it has been seen yet. */
  const towards = (was: number | null | undefined, to: number, rate: number) => (was === null || was === undefined || dt <= 0 ? to : expDamp(was, to, rate, dt));

  // --- The wires, whole or up to the posts of a gap, and the knots they meet at. ---
  const knots = new Set<number>();
  const stretch = (edge: number, gap: number) => {
    const [p, q] = WIRE_EDGES[edge];
    knots.add(p).add(q);
    const [a, b] = [WIRE_NODES[p], WIRE_NODES[q]];
    if (gap === 0) lay(put, "wire", SPARK_OFF.wire, a, b);
    else {
      const { x, y, up } = wireMiddle(edge);
      const [gx, gy] = up ? [0, gap] : [gap, 0];
      lay(put, "wire", SPARK_OFF.wire, a, { x: x - gx, y: y - gy });
      lay(put, "wire", SPARK_OFF.wire, { x: x + gx, y: y + gy }, b);
    }
  };
  for (const edge of [board.battery, ...board.wires, ...board.lamps.map((lamp) => lamp.edge)]) stretch(edge, 0);
  for (const edge of board.places) stretch(edge, GAP);
  for (const knot of knots) put("knot", set(WIRE_NODES[knot].x, WIRE_NODES[knot].y, SPARK_OFF.wire));
  for (const path of now.paths) {
    const gone = Math.min(now.gone, path.end);
    for (let i = 1; i < path.points.length && path.points[i - 1].at < gone; i++) {
      const [a, b] = [path.points[i - 1], path.points[i]];
      const part = Math.min(1, (gone - a.at) / (b.at - a.at));
      lay(put, "trail", SPARK_OFF.wire + 0.005, a, { x: a.x + (b.x - a.x) * part, y: a.y + (b.y - a.y) * part });
    }
  }

  // --- The places that are the child's, and what is in them. ---
  view.arms.length = round === 3 ? board.places.length : 0;
  board.places.forEach((edge, i) => {
    const { x, y, up } = wireMiddle(edge);
    const line = up ? Math.PI / 2 : 0;
    const [gx, gy] = up ? [0, GAP] : [GAP, 0];
    put("patch", set(x, y, SPARK_OFF.patch));
    for (const side of [-1, 1]) put("post", set(x + side * gx, y + side * gy, SPARK_OFF.wire));
    if (round === 1 && now.closed[i]) put("link", set(x, y, SPARK_OFF.link, line));
    if (round === 3) {
      view.arms[i] = towards(view.arms[i], now.closed[i] ? 0 : ARM_OPEN, 14);
      put("arm", set(x - gx, y - gy, SPARK_OFF.link, line + view.arms[i]));
    }
    const thing = now.slots[i];
    if (round === 2 && thing !== null && thing !== undefined) put(`thing:${board.things[thing]}`, set(x, y, SPARK_OFF.thing));
  });
  if (state && phase === "play" && round !== 2) {
    const { x, y } = wireMiddle(board.places[now.pick]);
    put("gapRing", set(x, y, SPARK_OFF.ring));
  }

  // --- The battery, its plus at the knot the spark leaves by, and the lamps. ---
  const battery = wireMiddle(board.battery);
  put("battery", set(battery.x, battery.y, SPARK_OFF.battery, WIRE_NODES[board.plus].x > battery.x ? 0 : Math.PI));
  for (const id of LAMPS) if (!board.lamps.some((lamp) => lamp.id === id)) view.shine[id] = 0;
  lampsNow(now).forEach(({ id, lit }, i) => {
    const { x, y } = wireMiddle(board.lamps[i].edge);
    put(lit ? `${id}Lit` : id, set(x, y, SPARK_OFF.lamp));
    const strong = still ? +lit : towards(view.shine[id], lit ? 1 : 0, 5);
    view.shine[id] = strong < 0.02 ? 0 : strong;
    if (view.shine[id] > 0) shine("glow", set(x, y, SPARK_OFF.glow, 0, REACH.lamp), tint.copy(GLOW.lamp).multiplyScalar(0.75 * strong));
  });

  // --- The sparks; one that has come home is the light of its lamp from then on. ---
  sparksNow(now).forEach(({ x, y, home, stopped }, i) => {
    if (home) return;
    // One that waits at a gap glows up and down slowly.
    const strong = stopped && !still ? 0.75 + 0.2 * Math.sin(time * 5) : 0.95;
    put("spark", set(x, y, SPARK_OFF.spark + i * 0.004));
    shine("glow", set(x, y, SPARK_OFF.glow, 0, REACH.spark), tint.copy(GLOW.spark).multiplyScalar(strong));
    shine("glow", set(x, y, SPARK_OFF.glow, 0, REACH.core), tint.copy(GLOW.core).multiplyScalar(strong));
  });

  // --- The leaf: the lever, the links that are left, and what is to light. ---
  view.lever = towards(view.lever, now.paths.length > 0 ? -SWITCH.swing : SWITCH.swing, 12);
  put("lever", set(SWITCH.x, SWITCH.y, SPARK_OFF.lever, view.lever));
  for (let i = 0; i < linksLeft(now); i++) put("link", set(SWITCH.x, SPARE.top - i * SPARE.apart, SPARK_OFF.wire, 0, SPARE.size));
  board.lamps.forEach(({ id }, i) => {
    const lit = board.wish ? board.wish.includes(id) : !board.dark;
    put(`goal:${id}:${lit ? "lit" : "dark"}`, set(SWITCH.x, SWITCH.goals[i], SPARK_OFF.goal, 0, SWITCH.goal));
  });
}

/** Where the light that helps is on the board, and how wide, once the next step is lit: on the place to touch, or on the big switch. A thing to take out of the box is lit among the buttons instead. */
export function sparksGlow(state: SparkState): { x: number; y: number; size: number } | null {
  if (!state.lit || state.phase !== "play") return null;
  const hint = sparksHint(state);
  if (hint.kind === "thing") return null;
  if (hint.kind === "go") return { x: SWITCH.x, y: SWITCH.y + 0.3, size: 2.6 };
  const { x, y } = wireMiddle(state.board.places[hint.place]);
  return { x, y, size: 2.3 };
}
