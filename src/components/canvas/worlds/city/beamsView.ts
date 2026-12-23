/**
 * The light's court as it is to be seen, worked out afresh each frame from
 * the state of Bounce the Beam alone: the lantern and its light, bounced from
 * mirror to mirror and halved by the clear glass, the hedges that stop it,
 * the arrows round the mirror that is the child's to turn, and the sleepy
 * flowers, which hang their heads until the light has been on them. Between
 * games a small court of its own stands there, with two flowers awake.
 * Nothing here draws: it says what there is and where, things for one batch
 * and light for another (see `pieceKit.ts`).
 */
import * as THREE from "three";
import { expDamp, lerp } from "@/game/core/math";
import { beamsHint, beamsNow, startBeams, type BeamBoard, type BeamRay, type BeamState } from "@/game/logic/beamCourt";
import { COURT_REST } from "@/game/world/city/sites";
import { BEAM_HIGH, BLOOM, buildHeart, buildHedge, buildLantern, buildMirror, buildPetal, buildPickRing, buildSplitter, buildStalk, buildTub, buildTurnArrow, buildTurntable, LENS, PANE_SIZE, PETALS, petalPlace } from "./beamPieces";
import type { LightPiece } from "./lights";
import { COURT_PAINT } from "./palette";
import type { PieceKind, Put } from "./pieceKit";
import { courtSpot } from "./play";

/** Every piece of the court, and the most there are of it at once. */
export const BEAM_PIECES = {
  turntable: { build: buildTurntable, most: 4 },
  mirror: { build: buildMirror, most: 4 },
  splitter: { build: buildSplitter, most: 1 },
  pickRing: { build: buildPickRing, most: 1 },
  turnRight: { build: () => buildTurnArrow(1), most: 1, tinted: true },
  turnLeft: { build: () => buildTurnArrow(-1), most: 1, tinted: true },
  lantern: { build: buildLantern, most: 1 },
  hedge: { build: buildHedge, most: 3 },
  tub: { build: buildTub, most: 3 },
  stalk: { build: buildStalk, most: 3 },
  petal: { build: buildPetal, most: 3 * PETALS, tinted: true },
  heartAsleep: { build: () => buildHeart(false), most: 3 },
  heartAwake: { build: () => buildHeart(true), most: 3 },
} as const satisfies Record<string, PieceKind>;
export type BeamPiece = keyof typeof BEAM_PIECES;

/** What the drawing keeps from one frame to the next: the court it saw last, how much of its things has come up, from 0 to 1, and how far each flower is open. */
export interface BeamsView {
  board: BeamBoard | null;
  grown: number;
  open: number[];
}
export const newBeamsView = (): BeamsView => ({ board: null, grown: 1, open: [] });

/** The court that stands there while nobody plays. */
const REST_ANGLES = COURT_REST.mirrors.map((mirror) => mirror.angle);
const DEMO: BeamState = {
  ...startBeams(1, 1, 0),
  board: { lantern: COURT_REST.lantern, mirrors: COURT_REST.mirrors, hedges: COURT_REST.hedges, flowers: COURT_REST.flowers, start: REST_ANGLES, plan: [], together: false },
  angles: REST_ANGLES,
  glow: [1, 1],
  awake: [true, true],
};

/** How long the things of a new court take to come up, in seconds. */
const GROWS = 0.5;
/** How high what is flat lies over the floor: high enough that the floor's paint does not swallow it on a small screen. */
const FLAT = 0.05;

/** The light: its colours, how far it is seen to either side of its middle, whole and halved, and how strong. The faint light that it throws on the floor under it is wide and weak. */
const BEAM = { colour: new THREE.Color("#ffc04d"), core: new THREE.Color("#fff0c2"), floor: 0.06 } as const;
const WHOLE = { wide: 0.25, strong: 0.95 } as const;
const HALF = { wide: 0.16, strong: 0.52 } as const;
const POOL = { wide: 2.4, strong: 0.2 } as const;
/** How far into a thing it goes, and over how many metres it fades away at the edge of the court, from so far before it to so far beyond. */
const INTO: Readonly<Record<BeamRay["ends"]["kind"], number>> = { mirror: 0, flower: 0.5, hedge: 0.14, lantern: 0.1, edge: 0 };
const FADES = { before: 1.6, beyond: 0.9 } as const;
/** The clear pane's own colour. */
const PANE = new THREE.Color("#9fe8ff").multiplyScalar(0.5);
/** The arrows: as they are, and the one that is used or is to be. */
const ARROW = { plain: new THREE.Color("#fff3dc").multiplyScalar(0.85), golden: new THREE.Color("#ffc21f") } as const;

/** How a flower holds its head, from upright to hanging down before its tub, in the bud and wide awake, and how far each is turned from the south. */
const HANGS = { asleep: 1.75, awake: 0.42 } as const;
const ASIDE = [0.25, -0.3, 0.1] as const;
/** How far a flower opens that only has its light, and is not awake yet. */
const DROWSY = 0.62;
const PETAL_TINTS = COURT_PAINT.petals.map((colour) => new THREE.Color(colour));

const spot = new THREE.Vector3();
const turn = new THREE.Euler();
const facing = new THREE.Quaternion();
const size = new THREE.Vector3();
const matrix = new THREE.Matrix4();
const head = new THREE.Matrix4();
const petal = new THREE.Matrix4();
const place = { x: 0, y: 0, z: 0 };
const tint = new THREE.Color();
const [xAxis, yAxis, zAxis] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];

/** A matrix for something that stands in the court, `up` over its floor, turned to look a way: so wide, and so high. */
function set(x: number, z: number, up: number, yaw: number, wide: number, high = wide, out = matrix): THREE.Matrix4 {
  courtSpot(x, z, up, place);
  return out.compose(spot.set(place.x, place.y, place.z), facing.setFromEuler(turn.set(0, yaw, 0)), size.set(wide, high, wide));
}

/** Where the court is looked at from: the south, half way between the height the game is seen from and that of the eye behind Milo. */
const EYE = new THREE.Vector3(0, Math.sin(0.74), Math.cos(0.74));

/** A matrix for a piece of light that goes level, `long` along the way of an angle and `wide` across it: flat on the floor, or turned about that way to face whoever looks. */
function level(x: number, z: number, up: number, angle: number, long: number, wide: number, flat = false): THREE.Matrix4 {
  xAxis.set(Math.cos(angle), 0, Math.sin(angle));
  if (flat) zAxis.set(0, 1, 0);
  else zAxis.copy(EYE).addScaledVector(xAxis, -EYE.dot(xAxis)).normalize();
  yAxis.crossVectors(zAxis, xAxis).multiplyScalar(wide);
  courtSpot(x, z, up, place);
  return matrix.makeBasis(xAxis.multiplyScalar(long), yAxis, zAxis).setPosition(place.x, place.y, place.z);
}

/** How far open a flower is to be. */
const openness = (now: BeamState, i: number): number => (now.awake[i] ? 1 : now.glow[i] * DROWSY);

/** Which of the petals' colours a flower has: in the first round one each, the sisters of the third both the same, and in the second a new one every time. */
const colourOf = (now: BeamState, state: BeamState | null, i: number): THREE.Color => PETAL_TINTS[(state === null || now.board.together ? 0 : now.round === 1 ? i : now.turn) % PETAL_TINTS.length];

/** Says what there is to be seen of the court this frame: things by `put`, and light by `shine`. `state` is that of the game, if it is on; `time` is the clock of the scenery, and `still` keeps everything from moving by itself. */
export function drawBeams(put: Put<BeamPiece>, shine: Put<LightPiece>, state: BeamState | null, view: BeamsView, dt: number, time: number, still = false): void {
  const now = state ?? DEMO;
  const { board, angles } = now;
  if (view.board !== board) {
    // The things of a new court come up; the very first is simply there.
    view.grown = view.board === null || still || dt <= 0 ? 1 : 0;
    view.board = board;
    view.open = board.flowers.map((_, i) => openness(now, i));
  }
  view.grown = Math.min(1, view.grown + dt / GROWS);
  // A little beyond its size, and back to it.
  const back = 1 - view.grown;
  const grown = Math.max(0.02, 1 - back * back * (1 - 2.4 * view.grown));
  const playing = state !== null && now.phase === "play";

  // --- The lantern, the mirrors and the hedges. ---
  put("lantern", set(board.lantern.x, board.lantern.z, 0, Math.PI / 2 - board.lantern.angle, grown));
  board.mirrors.forEach(({ x, z, glass }, i) => {
    const yaw = Math.PI / 2 - angles[i];
    put("turntable", set(x, z, 0, yaw, grown));
    put(glass ? "splitter" : "mirror", set(x, z, 0, yaw, grown));
    if (!glass) return;
    courtSpot(x, z, (BEAM_HIGH + PANE_SIZE.off) * grown, place);
    matrix.compose(spot.set(place.x, place.y, place.z), facing.setFromEuler(turn.set(0, yaw, 0)), size.set(PANE_SIZE.wide * grown, PANE_SIZE.high * grown, 1));
    shine("pane", matrix, PANE);
  });
  for (const { x, z, radius } of board.hedges) put("hedge", set(x, z, 0, 0, radius * grown, grown));

  // --- The mirror that is the child's to turn. ---
  if (playing) {
    const { x, z } = board.mirrors[now.pick];
    put("pickRing", set(x, z, FLAT, 0, 1));
    const hint = now.lit ? beamsHint(now) : null;
    for (const way of [1, -1] as const) {
      // Once the help is lit, only the way that is right is shown.
      if (hint?.kind === "turn" && hint.way !== way) continue;
      put(way === 1 ? "turnRight" : "turnLeft", set(x, z, FLAT, 0, 1), hint?.kind === "turn" || now.way === way ? ARROW.golden : ARROW.plain);
    }
  }

  // --- The light. ---
  const { lantern } = board;
  shine("glow", level(lantern.x + Math.cos(lantern.angle) * LENS, lantern.z + Math.sin(lantern.angle) * LENS, BEAM_HIGH, 0, 0.62, 0.62), tint.copy(BEAM.core).multiplyScalar(0.8 * grown));
  beamsNow(now).forEach(({ x0, z0, x1, z1, angle, half, ends }, i) => {
    const { wide, strong } = half ? HALF : WHOLE;
    const far = Math.hypot(x1 - x0, z1 - z0);
    const from = i === 0 ? LENS : 0;
    const [dx, dz] = [Math.cos(angle), Math.sin(angle)];
    // At the edge of the court it fades away; anywhere else it goes right up to what it comes to.
    const whole = ends.kind === "edge" ? Math.max(from, far - FADES.before) : far + INTO[ends.kind];
    const band = (piece: "beam" | "fade", start: number, end: number) => {
      const [x, z] = [x0 + dx * start, z0 + dz * start];
      shine(piece, level(x, z, BEAM.floor, angle, end - start, wide * POOL.wide, true), tint.copy(BEAM.colour).multiplyScalar(strong * POOL.strong * grown));
      shine(piece, level(x, z, BEAM_HIGH, angle, end - start, wide), tint.copy(BEAM.colour).multiplyScalar(strong * grown));
    };
    if (whole > from) band("beam", from, whole);
    if (ends.kind === "edge") band("fade", whole, far + FADES.beyond);
    if (ends.kind === "mirror" || ends.kind === "hedge") {
      const reach = half ? 0.4 : 0.52;
      shine("glow", level(x1, z1, BEAM_HIGH + 0.02, 0, reach, reach), tint.copy(ends.kind === "mirror" ? BEAM.core : BEAM.colour).multiplyScalar(strong * 0.7 * grown));
    }
  });

  // --- The flowers. ---
  const glad = state !== null && (now.phase === "finish" || now.phase === "done");
  board.flowers.forEach(({ x, z }, i) => {
    const target = openness(now, i);
    view.open[i] = still || dt <= 0 ? target : expDamp(view.open[i] ?? target, target, 7, dt);
    const open = view.open[i];
    put("tub", set(x, z, 0, ASIDE[i], grown));
    put("stalk", set(x, z, 0, 0, grown));
    // Asleep it breathes slowly; awake it looks about, and dances when all is done.
    const sway = still ? 0 : open < 0.5 ? Math.sin(time * 1.4 + i * 2) * 0.05 : Math.sin(time * (glad ? 5 : 1.7) + i * 2) * (glad ? 0.16 : 0.05);
    courtSpot(x, z, BLOOM.high * grown, place);
    turn.set(lerp(HANGS.asleep, HANGS.awake, open), ASIDE[i] * (1 - open) + sway, glad ? sway : 0, "YXZ");
    head.compose(spot.set(place.x, place.y, place.z), facing.setFromEuler(turn), size.setScalar(grown));
    turn.order = "XYZ";
    const colour = colourOf(now, state, i);
    for (let k = 0; k < PETALS; k++) put("petal", petalPlace(k, open, petal).premultiply(head), colour);
    // In the bud there is only room for a small heart.
    const heart = 0.3 + 0.7 * open;
    put(now.awake[i] ? "heartAwake" : "heartAsleep", petal.makeScale(heart, heart, heart).setPosition(0, 0.06 + 0.06 * open, 0).premultiply(head));
    const strong = (0.4 * now.glow[i] + (now.awake[i] ? 0.1 : 0)) * grown;
    if (strong > 0) shine("glow", level(x, z + 0.2 * open, BLOOM.high + 0.45, 0, 1.25, 1.25), tint.copy(BEAM.colour).multiplyScalar(strong));
  });
}

/** Where the light that helps is on the court's floor, and how wide, once the next step is lit: round the mirror to press, or the one to turn. Nothing while a flower is waking. */
export function beamsGlow(state: BeamState): { x: number; z: number; size: number } | null {
  if (!state.lit || state.phase !== "play") return null;
  const hint = beamsHint(state);
  if (hint.kind === "wait") return null;
  const { x, z } = state.board.mirrors[hint.kind === "pick" ? hint.mirror : state.pick];
  return { x, z, size: 4.6 };
}
