import { describe, expect, it } from "vitest";
import { PLAYER } from "@/game/config/player";
import { createRng } from "@/game/core/rng";
import { PADDOCK } from "@/game/world/peaks/courses";
import { MEADOW_FENCE, MEADOW_GATE } from "@/game/world/peaks/layout";
import {
  fenceSegments,
  HERD,
  herdCue,
  herdPlan,
  mouthOf,
  penCounts,
  startHerd,
  tickHerd,
  type HerdEvent,
  type HerdField,
  type HerdState,
  type Lamb,
} from "./lambRoundUp";

/** The lambs' meadow of Breezy Peaks: the west pen is for blue bells, the east one for yellow. */
const FIELD: HerdField = {
  x: PADDOCK.x,
  z: PADDOCK.z,
  halfWidth: PADDOCK.halfWidth,
  halfDepth: PADDOCK.halfDepth,
  pens: PADDOCK.pens.map((pen, i) => ({ ...pen, bell: i === 0 ? ("blue" as const) : ("yellow" as const) })),
  gate: { x: MEADOW_GATE.x, z: MEADOW_GATE.z },
};

type Spot = { x: number; z: number };
const DT = 1 / 30;
const WALK = 3.5;
const apart = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.z - b.z);
const free = (lamb: Lamb) => lamb.mode === "graze" || lamb.mode === "trot";
const outside = { x: FIELD.x + FIELD.halfWidth + 8, z: FIELD.z };

/** Where a lamb belongs: its pen's mouth, or (if `pen` is given) another pen's. */
function mouthFor(state: HerdState, lamb: Lamb, pen?: string): Spot {
  const target = pen ? FIELD.pens.find((p) => p.id === pen)! : FIELD.pens.find((p) => p.bell === lamb.bell)!;
  return mouthOf(target);
}

/**
 * A patient child: picks the free lamb closest to its pen, walks round behind
 * it, and walks it home. `send` sends chosen lambs to another pen instead.
 */
function shepherd(send: Record<string, string> = {}) {
  return (state: HerdState, milo: Spot): Spot => {
    const lambs = state.lambs.filter(free);
    if (lambs.length === 0) return milo;
    const lamb = lambs.reduce((best, l) => (apart(l, mouthFor(state, l, send[l.id])) < apart(best, mouthFor(state, best, send[best.id])) ? l : best));
    const mouth = mouthFor(state, lamb, send[lamb.id]);
    // Aim a little inside the pen, so the lamb goes right in.
    const goal = { x: mouth.x, z: mouth.z - 1.5 };
    const toGoal = { x: goal.x - lamb.x, z: goal.z - lamb.z };
    const length = Math.hypot(toGoal.x, toGoal.z) || 1;
    const dir = { x: toGoal.x / length, z: toGoal.z / length };
    const fromLamb = { x: milo.x - lamb.x, z: milo.z - lamb.z };
    const away = Math.hypot(fromLamb.x, fromLamb.z) || 1;
    const behindness = -(fromLamb.x * dir.x + fromLamb.z * dir.z) / away;
    let target: Spot;
    if (behindness > 0.8) {
      // Right behind it: keep walking it on.
      target = { x: lamb.x - dir.x * 1.6, z: lamb.z - dir.z * 1.6 };
    } else {
      // Circle round it, well clear, towards the side away from its pen.
      const now = Math.atan2(fromLamb.x, fromLamb.z);
      const want = Math.atan2(-dir.x, -dir.z);
      const turn = Math.atan2(Math.sin(want - now), Math.cos(want - now));
      const next = now + Math.sign(turn) * Math.min(Math.abs(turn), 0.5);
      const radius = HERD.push + 1;
      target = { x: lamb.x + Math.sin(next) * radius, z: lamb.z + Math.cos(next) * radius };
    }
    // Milo walks there, and stays in the meadow, out of the pens.
    const step = { x: target.x - milo.x, z: target.z - milo.z };
    const d = Math.hypot(step.x, step.z);
    const move = Math.min(d, WALK * DT);
    const x = milo.x + (d > 0 ? (step.x / d) * move : 0);
    const z = milo.z + (d > 0 ? (step.z / d) * move : 0);
    const north = FIELD.z - FIELD.halfDepth + 2 * FIELD.pens[0].halfDepth + 0.4;
    return {
      x: Math.max(FIELD.x - FIELD.halfWidth + 0.4, Math.min(FIELD.x + FIELD.halfWidth - 0.4, x)),
      z: Math.max(north, Math.min(FIELD.z + FIELD.halfDepth - 0.4, z)),
    };
  };
}

/** A child wandering about the meadow at random. */
function wanderer(seed: number) {
  const rng = createRng(seed);
  let goal = { x: FIELD.x, z: FIELD.z };
  return (_state: HerdState, milo: Spot): Spot => {
    if (apart(milo, goal) < 0.3) goal = { x: FIELD.x + (rng() * 2 - 1) * (FIELD.halfWidth - 0.5), z: FIELD.z + (rng() * 2 - 1) * (FIELD.halfDepth - 0.5) };
    const d = apart(milo, goal);
    const move = Math.min(d, 4 * DT);
    return { x: milo.x + ((goal.x - milo.x) / d) * move, z: milo.z + ((goal.z - milo.z) / d) * move };
  };
}

function play(policy: (state: HerdState, milo: Spot) => Spot, options: { round?: number; seed?: number; seconds?: number; start?: Spot } = {}) {
  let state = startHerd(options.round ?? 1, options.seed ?? 5, 0, FIELD);
  let milo = options.start ?? { x: FIELD.gate.x - 1, z: FIELD.gate.z };
  const states: HerdState[] = [state];
  const milos: Spot[] = [milo];
  const events: (HerdEvent & { at: number })[] = [];
  for (let now = DT; now < (options.seconds ?? 400); now += DT) {
    milo = policy(state, milo);
    const result = tickHerd(state, now, milo, FIELD);
    state = result.state;
    states.push(state);
    milos.push(milo);
    for (const event of result.events) events.push({ ...event, at: now });
    if (state.phase === "done") break;
  }
  return { state, states, milos, events };
}

const ofType = <T extends HerdEvent["type"]>(events: readonly (HerdEvent & { at: number })[], type: T) =>
  events.filter((e): e is Extract<HerdEvent, { type: T }> & { at: number } => e.type === type);

describe("the lambs of each round", () => {
  it("brings three lambs to one pen, then five, then six to sort into both pens by their bells", () => {
    expect(herdPlan(1)).toEqual({ bells: ["blue", "blue", "blue"], open: ["blue"] });
    expect(herdPlan(2)).toEqual({ bells: ["blue", "blue", "blue", "blue", "blue"], open: ["blue"] });
    const third = herdPlan(3);
    expect(third.bells).toHaveLength(6);
    expect(third.bells.filter((b) => b === "blue")).toHaveLength(3);
    expect(third.open.sort()).toEqual(["blue", "yellow"]);
    expect(herdPlan(4)).toEqual(third);
  });

  it("starts the lambs grazing in the open meadow, spread out, away from the pens and the gate", () => {
    for (let seed = 0; seed < 20; seed++) {
      for (const round of [1, 2, 3]) {
        const state = startHerd(round, seed, 0, FIELD);
        expect(state.lambs).toHaveLength(herdPlan(round).bells.length);
        for (const [i, lamb] of state.lambs.entries()) {
          expect(Math.abs(lamb.x - FIELD.x)).toBeLessThan(FIELD.halfWidth - 1);
          expect(lamb.z).toBeGreaterThan(mouthOf(FIELD.pens[0]).z + 2);
          expect(lamb.z).toBeLessThan(FIELD.z + FIELD.halfDepth - 0.5);
          expect(apart(lamb, FIELD.gate)).toBeGreaterThan(3);
          for (const other of state.lambs.slice(i + 1)) expect(apart(lamb, other)).toBeGreaterThan(1.8);
        }
        expect(startHerd(round, seed, 0, FIELD).lambs).toEqual(state.lambs);
      }
    }
  });
});

describe("the lambs' fences", () => {
  const length = (r: { ax: number; az: number; bx: number; bz: number }) => Math.hypot(r.bx - r.ax, r.bz - r.az);
  const onRun = (x: number, z: number, r: { ax: number; az: number; bx: number; bz: number }) => {
    const cross = (r.bx - r.ax) * (z - r.az) - (r.bz - r.az) * (x - r.ax);
    const dot = (x - r.ax) * (r.bx - r.ax) + (z - r.az) * (r.bz - r.az);
    return Math.abs(cross) < 1e-6 && dot >= -1e-6 && dot <= length(r) ** 2 + 1e-6;
  };

  it("are the meadow's own fence, with the gate shut behind Milo", () => {
    const lambs = fenceSegments(FIELD, ["blue", "yellow"]);
    for (const run of MEADOW_FENCE) {
      expect(lambs.some((f) => onRun(run.ax, run.az, f) && onRun(run.bx, run.bz, f))).toBe(true);
    }
    const total = (runs: readonly { ax: number; az: number; bx: number; bz: number }[]) => runs.reduce((sum, r) => sum + length(r), 0);
    expect(total(lambs)).toBeCloseTo(total(MEADOW_FENCE) + MEADOW_GATE.width, 6);
  });

  it("shut the gate of a pen nobody is bringing lambs to", () => {
    const shut = fenceSegments(FIELD, ["blue"]);
    const yellow = FIELD.pens[1];
    const mouth = mouthOf(yellow);
    expect(shut.some((f) => onRun(yellow.x - yellow.halfWidth, mouth.z, f) && onRun(yellow.x + yellow.halfWidth, mouth.z, f))).toBe(true);
    expect(shut.length).toBe(fenceSegments(FIELD, ["blue", "yellow"]).length + 1);
  });
});

describe("herding", () => {
  it("leaves the lambs grazing quietly while Milo is away: they never wander into a pen or out of the meadow", () => {
    const { states, events } = play(() => outside, { round: 3, seconds: 180 });
    expect(ofType(events, "in")).toHaveLength(0);
    expect(ofType(events, "trot")).toHaveLength(0);
    const first = states[0];
    for (const s of states) {
      for (const [i, lamb] of s.lambs.entries()) {
        expect(lamb.mode).toBe("graze");
        expect(apart(lamb, first.lambs[i])).toBeLessThan(4);
      }
    }
  });

  it("sends a lamb trotting away from Milo when he walks up behind it, faster the closer he comes", () => {
    const state = startHerd(1, 5, 0, FIELD);
    const lamb = state.lambs[0];
    const speedFrom = (gap: number) => {
      let s: HerdState = { ...state, phase: "herd" };
      const milo = { x: lamb.x, z: lamb.z + gap };
      let moved = s.lambs[0];
      for (let now = DT; now < 0.5; now += DT) {
        s = tickHerd(s, now, milo, FIELD).state;
        moved = s.lambs[0];
      }
      return { dz: moved.z - lamb.z, dx: moved.x - lamb.x, distance: apart(moved, lamb) };
    };
    const near = speedFrom(1.5);
    const middling = speedFrom(3);
    const far = speedFrom(HERD.push + 2);
    expect(near.dz).toBeLessThan(-0.4);
    expect(near.distance).toBeGreaterThan(middling.distance);
    expect(middling.distance).toBeGreaterThan(far.distance);
    expect(far.distance).toBeLessThan(0.3);
  });

  it("keeps every lamb inside the meadow and clear of every fence, however Milo runs about, and never through the gate", () => {
    for (let seed = 1; seed <= 6; seed++) {
      for (const round of [1, 3]) {
        const { states } = play(wanderer(seed), { round, seed, seconds: 120 });
        const fences = fenceSegments(FIELD, herdPlan(round).open);
        let nearest = Infinity;
        let furthest = -Infinity;
        for (const s of states) {
          for (const lamb of s.lambs) {
            furthest = Math.max(furthest, Math.abs(lamb.x - FIELD.x) - FIELD.halfWidth, Math.abs(lamb.z - FIELD.z) - FIELD.halfDepth);
            for (const f of fences) {
              const t = Math.max(0, Math.min(1, ((lamb.x - f.ax) * (f.bx - f.ax) + (lamb.z - f.az) * (f.bz - f.az)) / ((f.bx - f.ax) ** 2 + (f.bz - f.az) ** 2)));
              nearest = Math.min(nearest, Math.hypot(lamb.x - (f.ax + (f.bx - f.ax) * t), lamb.z - (f.az + (f.bz - f.az) * t)));
            }
          }
        }
        expect(furthest, `seed ${seed}, round ${round}`).toBeLessThanOrEqual(-HERD.lambRadius + 1e-6);
        expect(nearest, `seed ${seed}, round ${round}`).toBeGreaterThanOrEqual(HERD.lambRadius - 1e-6);
      }
    }
  });

  it("keeps the lambs from bumping into each other or into Milo", () => {
    // Milo walks faster than a lamb trots, so when he walks along a fence a lamb
    // trotting beside it can be squeezed between them for a moment: but never
    // so close that they touch.
    const touch = HERD.lambRadius + PLAYER.radius;
    let nearMilo = Infinity;
    let nearLamb = Infinity;
    let squeezed = 0;
    let seen = 0;
    for (let seed = 1; seed <= 4; seed++) {
      const { states, milos } = play(wanderer(seed), { round: 3, seed, seconds: 90 });
      states.forEach((s, k) => {
        const loose = s.lambs.filter(free);
        for (let i = 0; i < loose.length; i++) {
          const d = apart(loose[i], milos[k]);
          nearMilo = Math.min(nearMilo, d);
          seen++;
          if (d < HERD.miloGap - 0.05) squeezed++;
          for (let j = i + 1; j < loose.length; j++) nearLamb = Math.min(nearLamb, apart(loose[i], loose[j]));
        }
      });
    }
    expect(nearMilo).toBeGreaterThan(touch + 0.1);
    expect(squeezed / seen).toBeLessThan(0.001);
    expect(nearLamb).toBeGreaterThanOrEqual(2 * HERD.lambRadius - 0.05);
  });
});

describe("finding the way in", () => {
  /** One lamb, alone in the meadow, with Milo walking along right behind it, always sending it straight north. */
  function nudge(from: Spot, seconds: number) {
    const start = startHerd(1, 1, 0, FIELD);
    let state: HerdState = { ...start, phase: "herd", lambs: [{ ...start.lambs[0], ...from, homeX: from.x, homeZ: from.z, goalX: from.x, goalZ: from.z }] };
    let milo = { x: from.x, z: from.z + 2 };
    const events: HerdEvent[] = [];
    for (let now = DT; now < seconds; now += DT) {
      const lamb = state.lambs[0];
      const to = { x: lamb.x, z: Math.max(mouthOf(FIELD.pens[0]).z + 0.6, lamb.z + 1.6) };
      const d = apart(milo, to);
      const go = Math.min(d, WALK * DT);
      if (d > 1e-9) milo = { x: milo.x + ((to.x - milo.x) / d) * go, z: milo.z + ((to.z - milo.z) / d) * go };
      const result = tickHerd(state, now, milo, FIELD);
      state = result.state;
      events.push(...result.events);
    }
    return { state, events };
  }

  it("lets a lamb walked roughly towards its pen find the opening by itself", () => {
    const pen = FIELD.pens[0];
    const mouth = mouthOf(pen);
    // Walked straight north from here, a lamb would miss the opening and come up against the fence beside it.
    for (const x of [pen.x + pen.halfWidth + 1.2, pen.x - pen.halfWidth - 0.9]) {
      const { events, state } = nudge({ x, z: mouth.z + 2.5 }, 6);
      expect(ofType(events.map((e) => ({ ...e, at: 0 })), "in"), `from x ${x}`).toHaveLength(1);
      expect(state.lambs[0].mode).toBe("penned");
    }
  });

  it("never counts in a lamb nobody is herding, even jostled at a pen's opening by another lamb", () => {
    const start = startHerd(1, 1, 0, FIELD);
    const mouth = mouthOf(FIELD.pens[0]);
    const at = (x: number, z: number) => ({ ...start.lambs[0], x, z, homeX: x, homeZ: z, goalX: x, goalZ: z, restUntil: 1e9 });
    let state: HerdState = { ...start, phase: "herd", lambs: [{ ...at(mouth.x, mouth.z + HERD.lambRadius + 0.01), id: "a" }, { ...at(mouth.x, mouth.z + 0.7), id: "b" }] };
    const events: HerdEvent[] = [];
    for (let now = DT; now < 20; now += DT) {
      const result = tickHerd(state, now, outside, FIELD);
      state = result.state;
      events.push(...result.events);
    }
    expect(events.filter((e) => e.type === "in")).toEqual([]);
    for (const lamb of state.lambs) {
      expect(lamb.mode).toBe("graze");
      expect(lamb.z).toBeGreaterThanOrEqual(mouth.z + HERD.lambRadius - 1e-6);
    }
  });
});

describe("penning and counting", () => {
  it("counts each lamb in as it goes into its pen: one, two, three", () => {
    const { events, state } = play(shepherd(), { round: 1 });
    expect(ofType(events, "in").map((e) => e.count)).toEqual([1, 2, 3]);
    for (const e of ofType(events, "in")) expect(e.pen).toBe("pen-west");
    expect(ofType(events, "all")).toHaveLength(1);
    expect(state.phase).toBe("done");
  });

  it("counts each pen's lambs in separately when there are two, and all the lambs home together", () => {
    const { events, state } = play(shepherd(), { round: 3, seed: 2, seconds: 600 });
    const ins = ofType(events, "in");
    for (const pen of FIELD.pens) {
      const here = ins.filter((e) => e.pen === pen.id);
      expect(here.map((e) => e.count)).toEqual([1, 2, 3]);
      for (const e of here) expect(e.bell).toBe(pen.bell);
    }
    expect(ins.map((e) => e.home)).toEqual([1, 2, 3, 4, 5, 6]);
    for (const e of ins) expect(e.of).toBe(6);
    expect(penCounts(state)).toEqual({ "pen-west": 3, "pen-east": 3 });
    expect(ofType(events, "all")).toEqual([expect.objectContaining({ home: 6 })]);
  });

  it("can bring every lamb home in every round", () => {
    for (const round of [1, 2, 3]) {
      for (const seed of [1, 2, 3]) {
        const { events, state } = play(shepherd(), { round, seed, seconds: 600 });
        expect(state.phase, `round ${round}, seed ${seed}`).toBe("done");
        expect(ofType(events, "in")).toHaveLength(herdPlan(round).bells.length);
        expect(ofType(events, "wrong")).toHaveLength(0);
      }
    }
  });

  it("gives each lamb in a pen its own place there, and keeps it there", () => {
    const { states } = play(shepherd(), { round: 2, seed: 2, seconds: 600 });
    const last = states[states.length - 1];
    const pen = FIELD.pens[0];
    for (const [i, lamb] of last.lambs.entries()) {
      expect(lamb.mode).toBe("penned");
      expect(Math.abs(lamb.x - pen.x)).toBeLessThan(pen.halfWidth - HERD.lambRadius);
      expect(Math.abs(lamb.z - pen.z)).toBeLessThan(pen.halfDepth - HERD.lambRadius);
      for (const other of last.lambs.slice(i + 1)) expect(apart(lamb, other)).toBeGreaterThan(1);
    }
    // Once in, a lamb never comes out again.
    for (let k = 1; k < states.length; k++) {
      states[k].lambs.forEach((lamb, i) => {
        if (states[k - 1].lambs[i].mode === "penned") expect(lamb.mode).toBe("penned");
      });
    }
  });

  it("gently turns a lamb out of the wrong pen, uncounted, to be brought round to its own", () => {
    const blue = startHerd(3, 4, 0, FIELD).lambs.find((l) => l.bell === "blue")!;
    let sent = false;
    const policy = shepherd({ [blue.id]: "pen-east" });
    const { events, state } = play(
      (s, milo) => {
        if (!sent && ofTypeIn(s, blue.id) === "leaving") sent = true;
        return sent ? shepherd()(s, milo) : policy(s, milo);
      },
      { round: 3, seed: 4, seconds: 900 },
    );
    const wrong = ofType(events, "wrong");
    expect(wrong.length).toBeGreaterThanOrEqual(1);
    expect(wrong[0]).toMatchObject({ lamb: blue.id, pen: "pen-east", bell: "blue" });
    // It was never counted in the yellow pen, and it ends up in its own.
    expect(ofType(events, "in").filter((e) => e.lamb === blue.id).map((e) => e.pen)).toEqual(["pen-west"]);
    expect(state.phase).toBe("done");
  });

  it("waits for as long as it takes, with no clock", () => {
    const { state, events } = play(() => outside, { round: 2, seconds: 600 });
    expect(state.phase).toBe("herd");
    expect(events.filter((e) => e.type !== "go")).toEqual([]);
  });
});

function ofTypeIn(state: HerdState, id: string) {
  return state.lambs.find((l) => l.id === id)!.mode;
}

describe("the look at the lambs as a round begins", () => {
  /** A round with Milo outside the fence, standing where `where` has him at each time. */
  const looks = (where: (now: number) => Spot, seconds: number, round = 1) => {
    let state = startHerd(round, 5, 0, FIELD);
    const shown: { at: number; shown: boolean }[] = [{ at: 0, shown: state.shown }];
    for (let now = DT; now < seconds; now += DT) {
      state = tickHerd(state, now, where(now), FIELD).state;
      shown.push({ at: now, shown: state.shown });
    }
    return shown;
  };

  it("shows them for a moment to a child who stands still, in every round, and then goes back to Milo", () => {
    for (const round of [1, 2, 3]) {
      for (const { at, shown } of looks(() => outside, HERD.shows + 3, round)) {
        if (Math.abs(at - HERD.shows) > 2 * DT) expect(shown, `round ${round} at ${at.toFixed(2)}`).toBe(at < HERD.shows);
      }
    }
  });

  it("is over as soon as Milo sets off, whether or not Lola has said all she has to say, and does not come back when he stands still again", () => {
    for (const setsOff of [0.4, HERD.readyTime + 0.5]) {
      const walks = (now: number) => ({ x: outside.x - Math.max(0, Math.min(0.5, now - setsOff)) * WALK, z: outside.z });
      for (const { at, shown } of looks(walks, HERD.shows)) {
        if (at < setsOff) expect(shown, at.toFixed(2)).toBe(true);
        if (at > setsOff + 0.25) expect(shown, at.toFixed(2)).toBe(false);
      }
    }
  });

  it("goes on for a moment after Lola's word to go, long enough to see where they are and never long enough to wait for", () => {
    expect(HERD.shows).toBeGreaterThan(HERD.readyTime + 1);
    expect(HERD.shows).toBeLessThanOrEqual(4);
  });
});

describe("help", () => {
  it("shows each lamb the way to its pen in the first round, lights the pen in the second, and leaves the child to it in the third", () => {
    expect(herdCue(1)).toBe(2);
    expect(herdCue(2)).toBe(1);
    expect(herdCue(3)).toBe(0);
    expect(startHerd(2, 1, 0, FIELD).cue).toBe(1);
  });
});
