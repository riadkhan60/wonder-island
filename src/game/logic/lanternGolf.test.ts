/** Lantern Golf at Lantern Fair: which way and how hard, off a wall, and through a mill that turns. */
import { describe, expect, it } from "vitest";
import { createRng, pick, randInt } from "@/game/core/rng";
import { playOut, typesOf, waitOn, waitUntil } from "@/test/fairPlay";
import {
  GREEN,
  SIDES,
  ballAt,
  golfFree,
  golfHelp,
  pressGolf,
  puttOf,
  startGolf,
  tapGolf,
  tickGolf,
  type GolfEvent,
  type GolfState,
} from "./lanternGolf";

const PRESSES = ["left", "right", "up", "down", "go"] as const;
const SEEDS = Array.from({ length: 40 }, (_, i) => 401 * i + 9);
const INNER = GREEN.half - GREEN.ball;

const helped = (state: GolfState) => {
  const next = golfHelp(state);
  return next ? pressGolf(state, next.press) : { state, events: [] as GolfEvent[] };
};
const play = (state: GolfState, step = 0.1) => playOut(tickGolf, state, golfFree, helped, step);
/** The ball rolled as things stand, until it rests or is in. */
const putted = (state: GolfState) => waitUntil(tickGolf, pressGolf(state, "go").state, (s) => !s.putt || s.phase !== "play");
/** The turns of a round, one after the other, as they come before the child. */
function turnsOf(round: number, seed: number): GolfState[] {
  const turns: GolfState[] = [];
  let s = startGolf(round, seed, 0);
  for (let i = 0; i < 4000 && s.phase !== "done"; i++) {
    if (s.phase === "play" && turns.length === s.right) turns.push(s);
    s = tickGolf(s, s.time + 0.1).state;
    if (golfFree(s) && s.right === turns.length - 1) s = { ...helped({ ...s, lit: true }).state, lit: false };
  }
  return turns;
}
/** As things would stand if this were chosen. */
const aimed = (state: GolfState, aim: number, strength = state.strength): GolfState => ({ ...state, aim, strength });
/** Everything that can be chosen, and whether it goes in. */
function chances(state: GolfState): { aim: number; strength: number; in: boolean }[] {
  const all: { aim: number; strength: number; in: boolean }[] = [];
  for (let aim = 0; aim < (state.round === 3 ? 4 : GREEN.lamps); aim++) {
    for (const strength of state.round === 2 ? [state.strength] : Array.from({ length: state.strongest }, (_, i) => i + 1)) {
      all.push({ aim, strength, in: puttOf(aimed(state, aim, strength)).result.type === "in" });
    }
  }
  return all;
}

describe.each([1, 2, 3])("round %i of Lantern Golf", (round) => {
  it("starts by saying what to do, once, and ends done and passed by following the help, with nothing to put right", () => {
    for (const seed of SEEDS) {
      const { state, events } = play(startGolf(round, seed, 0));
      const types = typesOf(events);
      expect(state.phase, `${seed}`).toBe("done");
      expect(state.right).toBe(state.need);
      expect(types[0]).toBe("ask");
      expect((events as GolfEvent[]).filter((e) => e.type === "ask" && e.first)).toHaveLength(1);
      expect(types.filter((t) => t === "right")).toHaveLength(state.need);
      for (const word of ["short", "past", "wide", "bump", "along", "side", "nudge", "remind"]) expect(types, word).not.toContain(word);
      expect(types.slice(-2)).toEqual(["finish", "done"]);
    }
  });

  it("is the same from the same seed, and not from every other", () => {
    expect(startGolf(round, 5, 0)).toEqual(startGolf(round, 5, 0));
    expect(new Set(SEEDS.map((seed) => JSON.stringify({ ...startGolf(round, seed, 0), seed: 0 }))).size).toBeGreaterThan(12);
  });

  it("has just one way of doing it in every turn, never chosen already, and another one the next time", () => {
    for (const seed of SEEDS) {
      const turns = turnsOf(round, seed);
      expect(turns).toHaveLength(turns[0].need);
      const answers = turns.map((state) => {
        const right = chances(state).filter((c) => c.in);
        expect(right, `${seed} ${JSON.stringify(state)}`).toHaveLength(1);
        expect(puttOf(state).result.type, `${seed}`).not.toBe("in");
        return `${right[0].aim} ${right[0].strength}`;
      });
      if (round !== 2) expect(new Set(answers).size, `${seed}`).toBe(answers.length);
    }
  });

  it("keeps the ball on the green and out of the mill, wherever it is rolled, without a jump", () => {
    for (const seed of SEEDS.slice(0, 12)) {
      const state = startGolf(round, seed, 0);
      for (const { aim, strength } of chances(state)) {
        const putt = puttOf(aimed(state, aim, strength));
        let before = ballAt(putt, 0);
        expect(before.x).toBeCloseTo(state.ball.x, 6);
        expect(before.z).toBeCloseTo(state.ball.z, 6);
        for (let t = 0; t <= putt.total + 0.2; t += 1 / 40) {
          const now = ballAt(putt, t);
          expect(Math.max(Math.abs(now.x), Math.abs(now.z))).toBeLessThan(INNER + 1e-6);
          if (round < 3) expect(Math.hypot(now.x, now.z)).toBeGreaterThan(GREEN.mill + GREEN.ball - 1e-6);
          else expect(now.inside).toBe(Math.hypot(now.x, now.z) < GREEN.mill);
          expect(Math.hypot(now.x - before.x, now.z - before.z)).toBeLessThan(0.2);
          before = now;
        }
        // It rests where what is told says it does.
        const { result } = putt;
        const left = Math.hypot(before.x - state.hole.x, before.z - state.hole.z);
        if (result.type === "in") expect(left).toBeLessThan(0.05);
        else expect(left).toBeGreaterThan(GREEN.catch);
        if (result.type === "short" || result.type === "past") expect(left).toBeCloseTo(result.by * GREEN.step, 5);
      }
    }
  });

  it("tells truly what to change, whatever was chosen: done as it is told, the ball comes nearer and goes in", () => {
    for (const seed of SEEDS) {
      const state = startGolf(round, seed, 0);
      const right = chances(state).find((c) => c.in)!;
      for (const { aim, strength } of chances(state)) {
        const { result } = puttOf(aimed(state, aim, strength));
        if (result.type === "in") continue;
        if (result.type === "short") expect({ aim, strength: strength + result.by }).toEqual({ aim: right.aim, strength: right.strength });
        else if (result.type === "past") expect({ aim, strength: strength - result.by }).toEqual({ aim: right.aim, strength: right.strength });
        else if (result.type === "wide") expect(Math.sign(right.aim - aim)).toBe(result.turn === "right" ? 1 : -1);
        else if (result.type === "along") {
          // Along the wall: further up the green, or nearer to Milo.
          const [mine, want] = [state.lamps[aim].z, state.lamps[right.aim].z];
          expect(Math.sign(want - mine)).toBe(result.go === "nearer" ? 1 : -1);
        } else if (result.type === "side") {
          expect(result.quarters).toBeGreaterThan(0);
          const to = (aim + (result.turn === "right" ? 1 : -1) * result.quarters + 4) % 4;
          expect(to).toBe(right.aim);
          expect(result.came).toBe(SIDES[(aim + state.spin + 4) % 4]);
        } else {
          expect(result.type).toBe("bump");
          expect(Math.sign(right.aim - aim)).toBe(result.turn === "right" ? 1 : -1);
        }
      }
    }
  });

  it("helps truly from every state it can be in", () => {
    for (const seed of SEEDS) {
      const start = tickGolf(startGolf(round, seed, 0), 0.1).state;
      for (const { aim, strength } of chances(start)) {
        let state: GolfState = { ...aimed(start, aim, strength), lit: true };
        let steps = 0;
        while (!state.putt && steps < 30) {
          const next = helped(state);
          expect(typesOf(next.events)).not.toContain("nudge");
          state = { ...next.state, lit: true };
          steps++;
        }
        expect(state.putt?.result.type).toBe("in");
        // By the shorter way round, and with nothing pressed twice over.
        expect(steps).toBeLessThanOrEqual(round === 1 ? 13 : round === 2 ? 7 : 5);
      }
    }
  });

  it("can be finished after three thousand presses of anything", () => {
    const rng = createRng(round);
    let state = startGolf(round, 77, 0);
    for (let i = 0; i < 3000 && state.phase === "play"; i++) {
      state = (rng() < 0.7 ? pressGolf(state, pick(rng, PRESSES)) : tapGolf(state, randInt(rng, -1, 8))).state;
      state = tickGolf(state, state.time + 0.1).state;
      expect(state.aim).toBeGreaterThanOrEqual(0);
      expect(state.aim).toBeLessThan(round === 3 ? 4 : GREEN.lamps);
      expect(state.strength).toBeGreaterThanOrEqual(1);
    }
    expect(play(state).state.phase).toBe("done");
  });

  it("says again what to do after a quiet while, and lights the way in time", () => {
    const { at } = waitOn(tickGolf, startGolf(round, 9, 0), 60);
    const reminds = at.filter((e) => e.type === "remind").map((e) => e.at);
    expect(reminds[0]).toBeGreaterThanOrEqual(8);
    expect(reminds[0]).toBeLessThanOrEqual(14);
    expect(reminds.length).toBeGreaterThanOrEqual(4);
    expect(at.filter((e) => e.type === "glow")).toHaveLength(1);
  });

  it("goes the same at any number of frames a second", () => {
    const told = [30, 60, 90, 120, 144].map((fps) => JSON.stringify(play(startGolf(round, 21, 0), 1 / fps).events));
    expect(new Set(told).size).toBe(1);
  });
});

describe("Lantern Golf", () => {
  it("has the hole in the first round on the way to a lamp, as many rings off as the push that sinks it", () => {
    for (const seed of SEEDS) {
      for (const state of turnsOf(1, seed)) {
        const right = chances(state).find((c) => c.in)!;
        const far = Math.hypot(state.hole.x - state.ball.x, state.hole.z - state.ball.z);
        expect(far / GREEN.step).toBeCloseTo(right.strength, 6);
        const lamp = state.lamps[right.aim];
        expect(Math.atan2(lamp.x - state.ball.x, lamp.z - state.ball.z)).toBeCloseTo(Math.atan2(state.hole.x - state.ball.x, state.hole.z - state.ball.z), 6);
      }
    }
  });

  it("never has the hole right behind the mill, where it could not be seen from over the near edge", () => {
    for (const round of [1, 2]) {
      for (const seed of SEEDS) {
        for (const { hole } of turnsOf(round, seed)) expect(hole.z >= 0 || Math.hypot(hole.x, hole.z) > 2.6, `${round} ${seed}: ${hole.x.toFixed(1)},${hole.z.toFixed(1)}`).toBe(true);
      }
    }
  });

  it("points the right way to begin with, so that the first turn is only about how hard", () => {
    for (const seed of SEEDS) {
      const [first, ...others] = turnsOf(1, seed);
      expect(chances(first).find((c) => c.in)!.aim).toBe(first.aim);
      for (const state of others) expect(chances(state).find((c) => c.in)!.aim).not.toBe(state.aim);
    }
  });

  it("has the mill in the way in the second round, and the ball leave the wall as it came", () => {
    for (const seed of SEEDS) {
      for (const state of turnsOf(2, seed)) {
        // Rolled straight at the hole it would come to the mill.
        const [dx, dz] = [state.hole.x - state.ball.x, state.hole.z - state.ball.z];
        const off = Math.abs(state.ball.x * dz - state.ball.z * dx) / Math.hypot(dx, dz);
        expect(off).toBeLessThan(GREEN.mill);
        const right = chances(state).find((c) => c.in)!;
        const { corners } = puttOf(aimed(state, right.aim));
        expect(corners).toHaveLength(3);
        const [from, wall, to] = corners;
        expect(Math.abs(wall.x)).toBeCloseTo(INNER, 6);
        expect(wall.z).toBeCloseTo(state.lamps[right.aim].z, 6);
        // As steep away from the wall as towards it, and on up the green.
        expect((from.z - wall.z) / Math.abs(from.x - wall.x)).toBeCloseTo((wall.z - to.z) / Math.abs(to.x - wall.x), 6);
        expect(to.z).toBeLessThan(wall.z);
      }
    }
  });

  it("sends the ball in the last round out of the side the chute has come to, a quarter turn on", () => {
    const start = startGolf(3, 4, 0);
    for (const spin of [1, -1] as const) {
      for (let aim = 0; aim < 4; aim++) {
        const { corners } = puttOf({ ...start, spin, aim, strength: 2 });
        const end = corners[corners.length - 1];
        const side = SIDES[(aim + spin + 4) % 4];
        const out = GREEN.mill + GREEN.ball + 2 * GREEN.step;
        const want = { far: [0, -out], right: [out, 0], near: [0, out], left: [-out, 0] }[side];
        expect(end.x).toBeCloseTo(want[0], 6);
        expect(end.z).toBeCloseTo(want[1], 6);
      }
    }
    // One way round in the first turn and the other in the next.
    for (const seed of SEEDS) {
      const spins = turnsOf(3, seed).map((s) => s.spin);
      expect(spins[1]).toBe(-spins[0]);
    }
  });

  it("aims by the buttons as an arrow turns, and by a touch on a lamp", () => {
    const first = { ...startGolf(1, 3, 0), aim: 3, strength: 4 };
    expect(pressGolf(first, "left").state.aim).toBe(2);
    expect(pressGolf(first, "right").events).toEqual([{ type: "aim", lamp: 4 }]);
    expect(pressGolf({ ...first, aim: 0 }, "left").events).toEqual([{ type: "nudge", why: "end" }]);
    expect(tapGolf(first, 6).state.aim).toBe(6);
    expect(tapGolf(first, 9).state).toBe(first);
    expect(pressGolf(first, "up").events).toEqual([{ type: "strength", strength: 5 }]);
    expect(pressGolf(first, "down").state.strength).toBe(3);
    expect(pressGolf({ ...first, strength: first.strongest }, "up").events).toEqual([{ type: "nudge", why: "hard" }]);
    expect(pressGolf({ ...first, strength: 1 }, "down").events).toEqual([{ type: "nudge", why: "soft" }]);
    // On the wall to the right the arrow goes up the green as it turns to the left, on the other one as it turns to the right; and up is up the green on both.
    for (const seed of SEEDS) {
      const state = { ...startGolf(2, seed, 0), aim: 3 };
      const up = pressGolf(state, state.lamps[0].x > 0 ? "left" : "right").state;
      expect(state.lamps[up.aim].z).toBeLessThan(state.lamps[3].z);
      expect(pressGolf(state, "up").state.aim).toBe(up.aim);
      expect(state.lamps[pressGolf(state, "down").state.aim].z).toBeGreaterThan(state.lamps[3].z);
    }
    const mill = { ...startGolf(3, 3, 0), aim: 0 };
    expect(pressGolf(mill, "right").events).toEqual([{ type: "turn", side: "right" }]);
    expect(pressGolf(mill, "left").events).toEqual([{ type: "turn", side: "left" }]);
    expect(tapGolf(mill, 2).state.aim).toBe(2);
  });

  it("does nothing while the ball rolls, and has it back for another go, with nothing taken away", () => {
    const state = { ...startGolf(1, 3, 0), strength: 1 };
    const rolling = pressGolf(state, "go");
    expect(rolling.events).toEqual([{ type: "putt" }]);
    for (const press of PRESSES) expect(pressGolf(rolling.state, press)).toEqual({ state: rolling.state, events: [] });
    expect(tapGolf(rolling.state, 2).state).toBe(rolling.state);
    expect(golfHelp({ ...rolling.state, lit: true })).toBeNull();
    const after = putted(state);
    expect(typesOf(after.events)).toContain("short");
    expect(after.state).toMatchObject({ putt: null, right: 0, tries: 1, aim: state.aim, strength: 1, phase: "play" });
    // The way it took stays to be seen until the next one.
    expect(after.state.trail).not.toBeNull();
    const twice = putted(after.state);
    expect(twice.state.lit).toBe(true);
    expect(typesOf(twice.events)).toContain("glow");
  });

  it("does not take long to roll", () => {
    for (const round of [1, 2, 3]) {
      for (const seed of SEEDS) {
        const state = startGolf(round, seed, 0);
        for (const { aim, strength } of chances(state)) {
          const { total } = puttOf(aimed(state, aim, strength));
          expect(total).toBeGreaterThan(0.6);
          expect(total).toBeLessThan(5.5);
        }
      }
    }
  });

  it("does not give the answer away by where things stand", () => {
    const count = (round: number, of: (state: GolfState) => (number | string)[]) => {
      const seen: Record<string, number> = {};
      for (let seed = 0; seed < 400; seed++) for (const key of of(startGolf(round, seed, 0))) seen[key] = (seen[key] ?? 0) + 1;
      return seen;
    };
    const answer = (state: GolfState) => chances(state).find((c) => c.in)!;
    const lamps = count(1, (s) => [answer(s).aim]);
    expect(Object.keys(lamps)).toHaveLength(GREEN.lamps);
    for (const n of Object.values(lamps)) expect(n).toBeGreaterThan(400 / 7 / 2);
    const pushes = count(1, (s) => [answer(s).strength]);
    expect(Object.keys(pushes)).toHaveLength(5);
    for (const n of Object.values(pushes)) expect(n).toBeGreaterThan(400 / 5 / 2);
    const walls = count(2, (s) => [answer(s).aim]);
    expect(Object.keys(walls)).toHaveLength(5);
    for (const n of Object.values(walls)) expect(n).toBeGreaterThan(400 / 5 / 2);
    const sides = count(2, (s) => [s.lamps[0].x > 0 ? "right" : "left"]);
    for (const n of Object.values(sides)) expect(n).toBeGreaterThan(140);
    const chutes = count(3, (s) => [answer(s).aim]);
    expect(Object.keys(chutes)).toHaveLength(4);
    for (const n of Object.values(chutes)) expect(n).toBeGreaterThan(78);
    const outs = count(3, (s) => [`x${answer(s).strength}`]);
    expect(Object.keys(outs)).toHaveLength(3);
    for (const n of Object.values(outs)) expect(n).toBeGreaterThan(400 / 3 / 2);
  });
});
