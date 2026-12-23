/**
 * Gordon's board as it is to be seen, worked out afresh each frame from the
 * state of the Gear Train alone: the gears on their pegs, the handle, the
 * round arrows that say which way a gear turns, the bell with its pin and the
 * pictures that count it, and what the first round's trains set going on top
 * of the frame. Between games a finished train goes round there slowly.
 * Nothing here draws: it says what there is and where (see `pieceKit.ts`), so
 * that tests can look at it as well.
 */
import * as THREE from "three";
import { expDamp } from "@/game/core/math";
import { arrowsNow, dealGears, GEARS, gearsHint, gearsNow, type GearBoard, type GearSeen, type GearState } from "@/game/logic/gearTrain";
import { gearRadius } from "@/game/logic/gears";
import { cogReach } from "./cogs";
import {
  buildBadge, buildBell, buildBoardCog, buildBoardRail, buildBoardSign, buildClockHouse, buildCrank, buildCuckoo, buildMillSails, buildMillTower, buildPeg, buildPickRing, buildPin, buildRoundabout, buildRoundaboutTop, buildShelf, buildStrap, DOORWAY, OFF,
  SAILS_AT, SHELF, type GearSize,
} from "./gearPieces";
import type { PieceKind, Put } from "./pieceKit";
import { boardSpot, PRIZE_X } from "./play";

/** Every piece of the board, and the most there are of it at once. */
export const TRAIN_PIECES = {
  cog8: { build: () => buildBoardCog(8), most: 6 },
  cog12: { build: () => buildBoardCog(12), most: 6 },
  cog16: { build: () => buildBoardCog(16), most: 6 },
  cog32: { build: () => buildBoardCog(32), most: 2 },
  peg: { build: buildPeg, most: 3 },
  rail: { build: buildBoardRail, most: 1 },
  ring0: { build: () => buildPickRing(0), most: 1 },
  ring8: { build: () => buildPickRing(8), most: 1 },
  ring12: { build: () => buildPickRing(12), most: 1 },
  ring16: { build: () => buildPickRing(16), most: 1 },
  ring32: { build: () => buildPickRing(32), most: 1 },
  crank: { build: buildCrank, most: 1 },
  clockwise: { build: () => buildBadge("clockwise", "plain"), most: 6 },
  against: { build: () => buildBadge("against", "plain"), most: 6 },
  question: { build: () => buildBadge("question", "plain"), most: 1 },
  clockwiseSaid: { build: () => buildBadge("clockwise", "said"), most: 1 },
  againstSaid: { build: () => buildBadge("against", "said"), most: 1 },
  bell: { build: buildBell, most: 1 },
  pin: { build: buildPin, most: 1 },
  bellOn: { build: () => buildBoardSign("bell", "lit"), most: 4 },
  bellOff: { build: () => buildBoardSign("bell", "unlit"), most: 4 },
  handleOn: { build: () => buildBoardSign("handle", "lit"), most: 4 },
  handleOff: { build: () => buildBoardSign("handle", "unlit"), most: 4 },
  strap: { build: buildStrap, most: 1 },
  shelf: { build: buildShelf, most: 1 },
  tower: { build: buildMillTower, most: 1 },
  sails: { build: buildMillSails, most: 1 },
  clockHouse: { build: buildClockHouse, most: 1 },
  bird: { build: buildCuckoo, most: 1 },
  roundabout: { build: buildRoundabout, most: 1 },
  horses: { build: buildRoundaboutTop, most: 1 },
} as const satisfies Record<string, PieceKind>;
export type TrainPiece = keyof typeof TRAIN_PIECES;

/** What the drawing keeps from one frame to the next: where the bell hangs, how often it has rung, and for how long since. */
export interface TrainView {
  bell: { x: number; y: number } | null;
  rings: number;
  rung: number;
}
export const newTrainView = (): TrainView => ({ bell: null, rings: 0, rung: Infinity });

/** The train that goes round while nobody plays: a finished one of the first round, with a windmill. */
const DEMO: GearBoard = (() => {
  for (let seed = 1; ; seed++) {
    const board = dealGears(1, seed, 2);
    if (board.prize === "windmill") return board;
  }
})();
/** The teeth of it that go by in a second. */
const DEMO_PACE = 1.6;

/** How big the pictures in the corners are, from the middle to the side, how far apart, and where the first of each row is. */
const COUNT = { size: 0.19, apart: 0.42, x: GEARS.board.width / 2 - 0.26, y: 0.25 } as const;
/** How big the plate with a round arrow is on a gear, by its teeth: the gear's teeth are seen going round it. */
const BADGE: Readonly<Record<number, number>> = { 8: 0.3, 12: 0.4, 16: 0.44 };
/** How far over the tips of the last gear the bell's nail is, and how far the bell swings, how fast, and how soon it hangs still again. */
const BELL = { over: 0.6, swing: 0.55, speed: 11, rest: 2.4 } as const;

const spot = new THREE.Vector3();
const turn = new THREE.Euler();
const facing = new THREE.Quaternion();
const size = new THREE.Vector3();
const matrix = new THREE.Matrix4();
const place = { x: 0, y: 0, z: 0 };

/** A matrix for a place on the board, turned against the way a clock goes, and leaning back from the child if `lean` is under 0. */
function set(x: number, y: number, off: number, angle = 0, scaleX = 1, scaleY = scaleX, lean = 0): THREE.Matrix4 {
  boardSpot(x, y, off, place);
  return matrix.compose(spot.set(place.x, place.y, place.z), facing.setFromEuler(turn.set(lean, 0, angle)), size.set(scaleX, scaleY, 1));
}

/** Which way the gear so many places from the handle turns: neighbours always turn opposite ways. */
const wayOf = (board: GearBoard, i: number) => (i % 2 === 0 ? board.way : -board.way);

/** What the first round's train sets going, on its shelf on the frame, and the belt to it from the last gear. `turned` is how far that gear has gone round. */
function drawPrize(put: Put<TrainPiece>, board: GearBoard, last: GearSeen, turned: number): void {
  const foot = GEARS.board.height + SHELF.up;
  const onTop = (at: { x: number; y: number; z: number }, angle = 0, about: "z" | "y" = "z") => {
    boardSpot(PRIZE_X + at.x, foot + at.y, SHELF.off + at.z, place);
    return matrix.compose(spot.set(place.x, place.y, place.z), facing.setFromEuler(turn.set(0, about === "y" ? angle : 0, about === "z" ? angle : 0)), size.set(1, 1, 1));
  };
  const nothing = { x: 0, y: 0, z: 0 };
  const [across, up] = [PRIZE_X - last.x, GEARS.board.height + 0.1 - last.y];
  put("strap", set(last.x, last.y, OFF.belt, Math.atan2(-across, up), 1, Math.hypot(across, up)));
  put("shelf", onTop(nothing));
  if (board.prize === "windmill") {
    put("tower", onTop(nothing));
    put("sails", onTop(SAILS_AT, turned * 0.6));
  } else if (board.prize === "cuckoo") {
    put("clockHouse", onTop(nothing));
    put("bird", onTop({ ...DOORWAY, z: DOORWAY.z + Math.abs(Math.sin(turned * 0.5)) * 0.32 }));
  } else {
    put("roundabout", onTop(nothing));
    put("horses", onTop(nothing, turned * 0.5, "y"));
  }
}

/** Says what there is to be seen on the board this frame. `state` is that of the game, if it is on; `time` is the clock of the scenery, and `still` keeps the train of the pauses from turning. */
export function drawTrain(put: Put<TrainPiece>, state: GearState | null, view: TrainView, dt: number, time: number, still = false): void {
  const now = state ?? { board: DEMO, gears: DEMO.right, gone: still ? 0 : time * DEMO_PACE };
  const { board, gears } = now;
  const seen = gearsNow(now);
  const last = seen[seen.length - 1];
  const start = gearsNow({ board, gears, gone: 0 });
  const turned = last.angle - start[start.length - 1].angle;

  // --- The gears on their pegs, and the handle. ---
  if (board.wish) {
    const peg = board.pegs[board.pegs.length - 1];
    put("rail", set(peg.x - 0.2, peg.y, 0, 0, gearRadius(32 - 8, GEARS.per) + 0.45, 1));
  }
  seen.forEach((gear, i) => {
    if (gear.teeth === 0) put("peg", set(board.pegs[i].x, board.pegs[i].y, 0));
    // One that is too big for its place leans on the others, in front of them.
    else put(`cog${gear.teeth as GearSize}`, gear.sits ? set(gear.x, gear.y, OFF.gear, gear.angle) : set(gear.x, gear.y, OFF.big, 0, 1, 1, -0.2));
  });
  put("crank", set(seen[0].x, seen[0].y, OFF.crank, seen[0].angle));
  if (!state) {
    drawPrize(put, board, last, turned);
    return;
  }
  const { phase, round } = state;
  if (phase === "play" && round !== 2) {
    const on = seen[state.pick];
    put(`ring${on.teeth as GearSize | 0}`, set(on.x, on.y, on.sits ? OFF.ring : OFF.big));
  }

  // --- The second round: which way they turn. ---
  if (round === 2) {
    const told = arrowsNow(state);
    seen.forEach((gear, i) => {
      const at = () => set(gear.x, gear.y, OFF.arrow, 0, BADGE[gear.teeth]);
      if (i < told) put(wayOf(board, i) === 1 ? "clockwise" : "against", at());
      else if (i === seen.length - 1) put(state.guess === 0 ? "question" : state.guess === 1 ? "clockwiseSaid" : "againstSaid", at());
    });
  }

  // --- The third: the bell, the pin that rings it, and how often it is to be rung and has been. ---
  if (board.wish) {
    const reach = cogReach(last.teeth || 8, GEARS.per).tip;
    const home = { x: last.x, y: last.y + reach + BELL.over };
    view.bell = view.bell && dt > 0 ? { x: expDamp(view.bell.x, home.x, 9, dt), y: expDamp(view.bell.y, home.y, 9, dt) } : (view.bell ?? home);
    view.rung = state.rings > view.rings ? 0 : view.rung + dt;
    view.rings = state.rings;
    const swing = Number.isFinite(view.rung) ? BELL.swing * Math.sin((view.rung + 0.05) * BELL.speed) * Math.exp(-view.rung * BELL.rest) : 0;
    put("bell", set(view.bell.x, view.bell.y, OFF.gear, swing));
    if (last.teeth > 0) {
      // Just past the bell when the train sets off, so that the first ring is a whole turn away.
      const at = Math.PI / 2 + (wayOf(board, seen.length - 1) === 1 ? -0.06 : 0.06) + turned;
      put("pin", set(last.x + Math.cos(at) * (reach - 0.05), last.y + Math.sin(at) * (reach - 0.05), OFF.gear, at - Math.PI / 2));
    }
    const { turns, rings } = board.wish;
    for (let i = 0; i < Math.max(turns, state.rounds); i++) put(i < state.rounds ? "handleOn" : "handleOff", set(-COUNT.x + i * COUNT.apart, COUNT.y, OFF.sign, 0, COUNT.size, COUNT.size));
    const shown = Math.max(rings, state.rings);
    for (let i = 0; i < shown; i++) put(i < state.rings ? "bellOn" : "bellOff", set(COUNT.x - (shown - 1 - i) * COUNT.apart, COUNT.y, OFF.sign, 0, COUNT.size, COUNT.size));
  } else {
    view.bell = null;
    view.rings = 0;
    view.rung = Infinity;
  }

  if (board.prize) drawPrize(put, board, last, turned);
}

/** Where the light that helps is on the board, and how wide, once the next step is lit: round the peg that wants a gear, the arrow to be said, or the handle. */
export function trainGlow(state: GearState): { x: number; y: number; size: number } | null {
  if (!state.lit || state.phase !== "play") return null;
  const hint = gearsHint(state);
  const seen = gearsNow(state);
  const at = hint.kind === "gear" ? seen[hint.peg] : hint.kind === "way" ? seen[seen.length - 1] : seen[0];
  const teeth = hint.kind === "gear" ? Math.max(hint.teeth, at.teeth) : at.teeth;
  return { x: at.x, y: at.y, size: cogReach(teeth, GEARS.per).tip * 4.8 };
}
