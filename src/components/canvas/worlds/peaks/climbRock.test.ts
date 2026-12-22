import type * as THREE from "three";
import { describe, expect, it } from "vitest";
import { CLIMB, climbHint, pickHold, startClimb, tickClimb, type ClimbState } from "@/game/logic/abcClimb";
import { CLIMBING_WALL } from "@/game/world/peaks/courses";
import { askedHolds, askedRow, bellRungAt, bellSwing, HOLD_MOTION, holdKit, holdLooks, holdPop, holdWobble } from "./climbRock";
import { buildHold, buildHoldWall, SUMMIT_BELL, type HoldLook } from "./models";
import { climberPlace, LEDGE } from "./rides";

const STEP = 1 / 60;

interface Moment {
  state: ClimbState;
  now: number;
}

/**
 * Every state a climb goes through, ticked 60 times a second, the right
 * hold picked half a second after each question; on the rows in `wrongOn`,
 * a wrong hold first.
 */
function climbThrough(seed: number, wrongOn: readonly number[] = []): Moment[] {
  let state = startClimb(1, seed, 0);
  const seen: Moment[] = [{ state, now: 0 }];
  for (let now = 0; now < 40 && state.phase !== "done"; now += STEP) {
    let next = tickClimb(state, now).state;
    if (next.phase === "choose" && now >= next.since + 0.5) {
      const { answer } = next.rows[next.row];
      const wrong = wrongOn.includes(next.row) && next.wrongs === 0;
      next = pickHold(next, wrong ? (answer + 1) % CLIMB.columns : answer, now).state;
    }
    if (next !== state) seen.push({ state: next, now });
    state = next;
  }
  return seen;
}

const climbs = [3, 8, 21].map((seed) => climbThrough(seed, [1, 4]));
const all = climbs.flat();
const inPhase = (phase: ClimbState["phase"]) => all.filter(({ state }) => state.phase === phase);

/** The look of the hold in `row` and `column`. */
function lookOf(looks: readonly HoldLook[], row: number, column: number): HoldLook {
  const found = looks.filter((look) => look.row === row && look.column === column);
  expect(found, `row ${row}, column ${column}`).toHaveLength(1);
  return found[0];
}

const blank = (look: HoldLook) => look.letter === null && !look.climbed;

describe("the holds on Gus's climbing rock", () => {
  it("climbs every row in each of these climbs, some with a wrong pick first", () => {
    for (const climb of climbs) {
      expect(climb[climb.length - 1].state.phase).toBe("done");
      expect(climb.some(({ state }) => state.wrongs > 0)).toBe(true);
    }
  });

  it("are all there and all blank while nobody climbs", () => {
    const looks = holdLooks(null);
    expect(looks).toHaveLength(CLIMB.rows * CLIMB.columns);
    for (let row = 0; row < CLIMB.rows; row++) for (let column = 0; column < CLIMB.columns; column++) expect(blank(lookOf(looks, row, column))).toBe(true);
  });

  it("stay blank until Gus asks for the first letter", () => {
    for (const { state } of inPhase("ready")) expect(holdLooks(state).every(blank)).toBe(true);
  });

  it("show the letters of the row Gus asks about, and nothing yet on the rows above it", () => {
    for (const { state } of [...inPhase("choose"), ...inPhase("climbing")]) {
      const looks = holdLooks(state);
      expect(looks).toHaveLength(CLIMB.rows * CLIMB.columns);
      for (let column = 0; column < CLIMB.columns; column++) {
        expect(lookOf(looks, state.row, column).letter).toBe(state.rows[state.row].letters[column]);
        for (let row = state.row + 1; row < CLIMB.rows; row++) expect(blank(lookOf(looks, row, column))).toBe(true);
      }
    }
  });

  it("light up the right hold gold the moment it is picked, while Milo climbs up to it", () => {
    for (const { state } of inPhase("climbing")) {
      const looks = holdLooks(state);
      const { answer } = state.rows[state.row];
      for (let column = 0; column < CLIMB.columns; column++) expect(Boolean(lookOf(looks, state.row, column).climbed)).toBe(column === answer);
    }
    for (const { state } of inPhase("choose")) {
      for (let column = 0; column < CLIMB.columns; column++) expect(lookOf(holdLooks(state), state.row, column).climbed).toBeFalsy();
    }
  });

  it("keep every row he has climbed lettered, with the holds he climbed in gold", () => {
    for (const { state } of all) {
      const looks = holdLooks(state);
      for (let row = 0; row < Math.min(state.row, CLIMB.rows); row++) {
        for (let column = 0; column < CLIMB.columns; column++) {
          const look = lookOf(looks, row, column);
          expect(look.letter).toBe(state.rows[row].letters[column]);
          expect(Boolean(look.climbed)).toBe(column === state.rows[row].answer);
        }
      }
    }
  });

  it("show the whole climb at the top, on the way down and once it is done: a letter on every hold, a gold one on every row", () => {
    const after = [...inPhase("top"), ...inPhase("down"), ...inPhase("done")];
    expect(after.length).toBeGreaterThanOrEqual(9);
    for (const { state } of after) {
      const looks = holdLooks(state);
      expect(looks.every((look) => look.letter !== null)).toBe(true);
      for (let row = 0; row < CLIMB.rows; row++) expect(looks.filter((look) => look.row === row && look.climbed)).toHaveLength(1);
    }
  });

  it("change nothing when a wrong hold is picked", () => {
    for (const climb of climbs) {
      for (let i = 1; i < climb.length; i++) {
        if (climb[i].state.wrongs > climb[i - 1].state.wrongs) expect(holdLooks(climb[i].state)).toEqual(holdLooks(climb[i - 1].state));
      }
    }
  });

  it("draw the row Gus asks about on its own, from his question until Milo has climbed up to it", () => {
    expect(askedRow(null)).toBeNull();
    for (const { state } of all) {
      const drawnAlone = state.phase === "choose" || state.phase === "climbing";
      expect(askedRow(state)).toBe(drawnAlone ? state.row : null);
    }
  });
});

describe("the row of holds Gus asks about", () => {
  const asks = inPhase("choose").filter(({ state }) => state.wrongs === 0);

  it("pops a letter onto each hold in turn, left to right, all within half a second of the question", () => {
    for (const { state } of asks) {
      const at = (t: number) => askedHolds(state, state.since + t)!;
      const shown = (t: number) => at(t).map((hold) => hold.look.letter !== null);
      expect(shown(0)).toEqual([true, false, false]);
      expect(shown(HOLD_MOTION.stagger + 0.01)).toEqual([true, true, false]);
      expect(shown(2 * HOLD_MOTION.stagger + 0.01)).toEqual([true, true, true]);
      expect(2 * HOLD_MOTION.stagger + HOLD_MOTION.pop).toBeLessThan(0.5);
      // Each swells as its letter pops on, then settles.
      for (let column = 0; column < CLIMB.columns; column++) {
        expect(at(column * HOLD_MOTION.stagger + HOLD_MOTION.pop / 2)[column].scale).toBeGreaterThan(1.1);
        expect(at(0.5)[column].scale).toBe(1);
      }
    }
  });

  it("looks just as the whole rock says once its letters are on, so it joins the other rows without a jump", () => {
    for (const { state, now } of [...inPhase("choose"), ...inPhase("climbing")]) {
      const looks = holdLooks(state);
      const later = askedHolds(state, Math.max(now, state.since) + 0.5)!;
      expect(later).toHaveLength(CLIMB.columns);
      for (let column = 0; column < CLIMB.columns; column++) {
        expect(later[column].look).toEqual(lookOf(looks, state.row, column));
        expect(later[column].scale).toBe(1);
      }
    }
  });

  it("swells the hold that is picked right as it lights up gold, and nothing else", () => {
    for (const { state } of inPhase("climbing")) {
      const { answer } = state.rows[state.row];
      const swelling = askedHolds(state, state.since + HOLD_MOTION.pop / 2)!;
      for (let column = 0; column < CLIMB.columns; column++) {
        if (column === answer) expect(swelling[column].scale).toBeGreaterThan(1.1);
        else expect(swelling[column].scale).toBe(1);
        expect(Boolean(swelling[column].look.climbed)).toBe(column === answer);
      }
    }
  });

  it("is only drawn on its own while Gus waits for a pick and Milo climbs", () => {
    expect(askedHolds(null, 0)).toBeNull();
    for (const { state, now } of all) expect(askedHolds(state, now) === null).toBe(askedRow(state) === null);
  });

  it("glows on the right hold only after two wrong picks", () => {
    // The glow is the game's own hint; the rock draws it where the game says.
    for (const { state } of inPhase("choose")) {
      const hint = climbHint(state);
      if (state.wrongs >= CLIMB.hintAfter) expect(hint).toBe(state.rows[state.row].answer);
      else expect(hint).toBeNull();
    }
  });
});

describe("how a hold moves", () => {
  const times = Array.from({ length: 200 }, (_, i) => -0.2 + i * 0.01);

  it("swells a little and settles back, smoothly", () => {
    for (const t of times) {
      const scale = holdPop(t);
      if (t <= 0 || t >= HOLD_MOTION.pop) expect(scale).toBe(1);
      else expect(scale).toBeGreaterThan(1);
      expect(scale).toBeLessThanOrEqual(1.3);
      expect(Math.abs(holdPop(t + STEP) - scale)).toBeLessThan(0.08);
    }
  });

  it("wobbles both ways after a wrong pick, dying away within a second, smoothly", () => {
    let most = 0;
    let least = 0;
    for (const t of times) {
      const turn = holdWobble(t);
      if (t <= 0 || t >= HOLD_MOTION.wobble) expect(turn).toBe(0);
      expect(Math.abs(turn)).toBeLessThanOrEqual(0.35);
      expect(Math.abs(holdWobble(t + STEP) - turn)).toBeLessThan(0.12);
      most = Math.max(most, turn);
      least = Math.min(least, turn);
    }
    expect(most).toBeGreaterThan(0.15);
    expect(least).toBeLessThan(-0.15);
    expect(HOLD_MOTION.wobble).toBeLessThanOrEqual(1);
  });
});

describe("the summit bell", () => {
  const tops = inPhase("top");

  it("is not rung until Milo is at the top", () => {
    for (const { state } of [...inPhase("ready"), ...inPhase("choose"), ...inPhase("climbing")]) expect(bellRungAt(state)).toBeNull();
  });

  it("rings as Milo steps up onto the deck, with time to swing while he is up there", () => {
    expect(tops.length).toBe(climbs.length);
    const deck = CLIMBING_WALL.y + LEDGE.y;
    for (const { state } of tops) {
      const rung = bellRungAt(state)!;
      expect(rung - state.since).toBeGreaterThan(0.3);
      expect(rung - state.since).toBeLessThan(CLIMB.topTime - 1);
      const there = climberPlace(state, rung);
      expect(there.pose).toBe("stand");
      expect(there.y).toBeCloseTo(deck, 6);
      // Still pulling himself up a moment before.
      expect(Math.abs(climberPlace(state, rung - 0.15).y - deck)).toBeGreaterThan(0.005);
    }
  });

  it("keeps ringing from the same moment as he slides down and once he is at the foot", () => {
    for (const climb of climbs) {
      const rung = bellRungAt(climb.find(({ state }) => state.phase === "top")!.state)!;
      for (const { state } of climb.filter(({ state }) => state.phase === "down" || state.phase === "done")) {
        expect(Math.abs(bellRungAt(state)! - rung)).toBeLessThan(3 * STEP);
      }
    }
  });

  it("swings to and fro once it rings, never further than it can swing clear, and dies away smoothly", () => {
    let most = 0;
    let least = 0;
    for (let t = -1; t < 8; t += STEP / 2) {
      const swing = bellSwing(t);
      if (t <= 0) expect(swing).toBe(0);
      expect(Math.abs(swing)).toBeLessThanOrEqual(SUMMIT_BELL.swing);
      expect(Math.abs(bellSwing(t + STEP) - swing)).toBeLessThan(0.06);
      if (t < 1.5) {
        most = Math.max(most, swing);
        least = Math.min(least, swing);
      }
      if (t > 5) expect(Math.abs(swing)).toBeLessThan(0.05 * SUMMIT_BELL.swing);
    }
    expect(most).toBeGreaterThan(0.5 * SUMMIT_BELL.swing);
    expect(least).toBeLessThan(-0.5 * SUMMIT_BELL.swing);
  });
});

describe("building the holds as a climb goes on", () => {
  const sameArrays = (a: THREE.BufferGeometry, b: THREE.BufferGeometry) => {
    expect(Object.keys(a.attributes).sort()).toEqual(Object.keys(b.attributes).sort());
    for (const name of Object.keys(a.attributes)) expect(Array.from(a.attributes[name].array), name).toEqual(Array.from(b.attributes[name].array));
  };
  const disposed = (geometry: THREE.BufferGeometry) => {
    const seen = { disposed: false };
    geometry.addEventListener("dispose", () => (seen.disposed = true));
    return seen;
  };

  it("builds a hold just as the models do, once for each look, and keeps it", () => {
    const kit = holdKit();
    const looks: HoldLook[] = [
      { row: 2, column: 0, letter: null },
      { row: 5, column: 1, letter: "W" },
      { row: 6, column: 2, letter: "G", climbed: true },
    ];
    for (const look of looks) {
      const hold = kit.hold(look);
      sameArrays(hold, buildHold(look.row, look.letter, look.climbed));
      expect(kit.hold({ ...look })).toBe(hold);
      // Only where it is on the rock differs from the same look in another column.
      expect(kit.hold({ ...look, column: (look.column + 1) % CLIMB.columns })).toBe(hold);
    }
    expect(kit.hold({ row: 5, column: 1, letter: "W", climbed: true })).not.toBe(kit.hold(looks[1]));
    expect(kit.hold({ row: 5, column: 1, letter: "V" })).not.toBe(kit.hold(looks[1]));
    kit.dispose();
  });

  it("puts holds in their places on the rock all in one, just as the models do", () => {
    const kit = holdKit();
    for (const { state } of [all[0], ...inPhase("choose").slice(0, 3), ...inPhase("top")]) {
      const looks = holdLooks(state);
      const wall = kit.wall(looks);
      sameArrays(wall, buildHoldWall(looks));
      // A new one each time, for whoever draws it to let go of.
      expect(kit.wall(looks)).not.toBe(wall);
    }
    kit.dispose();
  });

  it("lets go of the lettered holds once a climb is over, keeping the blank ones", () => {
    const kit = holdKit();
    const plain = kit.hold({ row: 3, column: 0, letter: null });
    const lettered = kit.hold({ row: 3, column: 1, letter: "K" });
    const gold = kit.hold({ row: 4, column: 2, letter: "L", climbed: true });
    const watched = [plain, lettered, gold].map(disposed);
    kit.forgetLetters();
    expect(watched.map((seen) => seen.disposed)).toEqual([false, true, true]);
    expect(kit.hold({ row: 3, column: 2, letter: null })).toBe(plain);
    expect(kit.hold({ row: 3, column: 1, letter: "K" })).not.toBe(lettered);
    const again = disposed(plain);
    kit.dispose();
    expect(again.disposed).toBe(true);
  });
});
