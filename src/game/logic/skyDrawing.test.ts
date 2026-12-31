import { describe, expect, it } from "vitest";
import { HELD, LITTLE_HOLDS, LITTLE_TAPS, SLOW_HANDS, anyButton, pointAt, slowly, tapping } from "@/test/airfieldGames";
import { AIRFIELD_SKY } from "./airfieldSite";
import { LOW } from "./lowFlight";
import type { PlaneInput } from "./plane";
import { DRAWING, SKY_FIELD, SKY_FIGURES, drawingTo, litPuff, startSkyDrawing, tickSkyDrawing, type SkyDrawingEvent, type SkyDrawingState } from "./skyDrawing";

const SEEDS = Array.from({ length: 24 }, (_, i) => i * 13 + 1);
type Child = (s: SkyDrawingState) => PlaneInput | null;

const nextOf = (s: SkyDrawingState) => s.puffs.find((p) => p.step === s.next) ?? null;
/** Counts on, and flies to the number that comes next. */
const counts: Child = (s) => {
  const to = nextOf(s);
  return to ? pointAt(s.plane, to) : null;
};
/** The same with nothing but the arrow keys. */
const keys: Child = (s) => {
  const to = nextOf(s);
  return to ? pointAt(s.plane, to, true) : null;
};
/** Goes for a number that does not come next till the right one is lit. */
const guesses: Child = (s) => {
  const wrong = s.puffs.filter((p) => p.step === null || p.step > s.next + 1).sort((a, b) => Math.hypot(a.x - s.plane.x, a.z - s.plane.z) - Math.hypot(b.x - s.plane.x, b.z - s.plane.z));
  const to = litPuff(s) ?? wrong[s.tries % Math.max(1, wrong.length)] ?? nextOf(s);
  return to ? pointAt(s.plane, to) : null;
};
const nobody: Child = () => null;

function play(round: number, seed: number, child: Child, { fps = 60, most = 400, look }: { fps?: number; most?: number; look?: (s: SkyDrawingState, events: readonly SkyDrawingEvent[]) => void } = {}): { state: SkyDrawingState; events: SkyDrawingEvent[]; took: number } {
  let state = startSkyDrawing(round, seed, 0);
  const events: SkyDrawingEvent[] = [];
  let i = 0;
  while (state.phase !== "done" && i < most * fps) {
    const step = tickSkyDrawing(state, ++i / fps, child(state));
    state = step.state;
    events.push(...step.events);
    look?.(state, step.events);
  }
  return { state, events, took: i / fps };
}
const of = <T extends SkyDrawingEvent["type"]>(events: readonly SkyDrawingEvent[], type: T) => events.filter((e): e is Extract<SkyDrawingEvent, { type: T }> => e.type === type);

describe("the pictures in the sky", () => {
  it("are a kite counted in twos from an odd number, a fish in threes and a rocket in fours", () => {
    const starts = [1, 2, 3].map(() => new Set<number>());
    for (const seed of SEEDS) {
      const rounds = [1, 2, 3].map((round) => startSkyDrawing(round, seed, 0));
      expect(rounds.map((s) => s.figure)).toEqual(["kite", "fish", "rocket"]);
      expect(rounds.map((s) => s.by)).toEqual([2, 3, 4]);
      rounds.forEach((s, i) => {
        const count = s.puffs.filter((p) => p.step !== null).sort((a, b) => a.step! - b.step!);
        expect(count.map((p) => p.step)).toEqual(SKY_FIGURES[s.figure].corners.map((_, k) => k));
        count.forEach((p, k) => expect(p.n).toBe(count[0].n + k * s.by));
        starts[i].add(count[0].n);
        // In twos it is the odd numbers; threes and fours are the ones a child knows them by.
        expect(count[0].n % s.by).toBe(i === 0 ? 1 : 0);
        expect(count[0].n).toBeGreaterThan(0);
        expect(count[count.length - 1].n).toBeLessThanOrEqual(50);
      });
    }
    for (const set of starts) expect(set.size).toBeGreaterThanOrEqual(3);
    expect(startSkyDrawing(0, 1, 0).figure).toBe("kite");
    expect(startSkyDrawing(8, 1, 0).figure).toBe("rocket");
  });

  it("have a few numbers among them that do not belong, each of them near the place where it could be taken for the next", () => {
    for (const round of [1, 2, 3]) {
      const others = new Set<string>();
      for (const seed of SEEDS) {
        const s = startSkyDrawing(round, seed, 0);
        const count = s.puffs.filter((p) => p.step !== null);
        const strange = s.puffs.filter((p) => p.step === null);
        expect(strange.length).toBeGreaterThanOrEqual(3);
        expect(new Set(s.puffs.map((p) => p.n)).size).toBe(s.puffs.length);
        const [first, last] = [Math.min(...count.map((p) => p.n)), Math.max(...count.map((p) => p.n))];
        for (const p of strange) {
          expect(p.n).toBeGreaterThan(first);
          expect(p.n).toBeLessThan(last);
          expect((p.n - first) % s.by).not.toBe(0);
          // It stands no further from the number before it than the picture is wide.
          const before = count.find((c) => c.n < p.n && c.n + s.by > p.n)!;
          expect(Math.hypot(before.x - p.x, before.z - p.z), `${round} ${seed} ${p.n}`).toBeLessThan(24);
          others.add(`${p.n}`);
        }
      }
      expect(others.size).toBeGreaterThan(5);
    }
  });

  it("have room to fly round every number, well inside the piece of sky they hang in, over the open sea", () => {
    for (const round of [1, 2, 3]) {
      for (const seed of SEEDS) {
        const { puffs } = startSkyDrawing(round, seed, 0);
        for (const [i, a] of puffs.entries()) {
          for (const b of puffs.slice(i + 1)) expect(Math.hypot(a.x - b.x, a.z - b.z), `${round}: ${a.n} and ${b.n}`).toBeGreaterThan(8.4);
          expect(Math.abs(a.x - SKY_FIELD.x)).toBeLessThan(SKY_FIELD.halfX - LOW.edge + 0.1);
          expect(Math.abs(a.z - SKY_FIELD.z)).toBeLessThan(SKY_FIELD.halfZ - LOW.edge + 0.1);
        }
      }
    }
    for (let x = -SKY_FIELD.halfX; x <= SKY_FIELD.halfX; x += 4) {
      for (let z = -SKY_FIELD.halfZ; z <= SKY_FIELD.halfZ; z += 4) expect(AIRFIELD_SKY.top(SKY_FIELD.x + x, SKY_FIELD.z + z)).toBeLessThan(SKY_FIELD.height - 2);
    }
  });

  it("are seen now one way round and now the other", () => {
    for (const round of [1, 2, 3]) {
      const firsts = SEEDS.map((seed) => startSkyDrawing(round, seed, 0).turned);
      expect(firsts.filter(Boolean).length).toBeGreaterThan(5);
      expect(firsts.filter((t) => !t).length).toBeGreaterThan(5);
      const s = startSkyDrawing(round, SEEDS[0], 0);
      const { corners } = SKY_FIGURES[s.figure];
      for (const p of s.puffs) if (p.step !== null) expect({ x: p.x, z: p.z }).toEqual({ x: SKY_FIELD.x + corners[p.step].x * (s.turned ? -1 : 1), z: SKY_FIELD.z + corners[p.step].z });
    }
  });
});

describe("Sky Drawing", () => {
  it("is drawn from number to number in the order of the count, and nothing is lost on the way", () => {
    for (const round of [1, 2, 3]) {
      for (const seed of SEEDS.slice(0, 6)) {
        const { state, events } = play(round, seed, counts);
        expect(state.phase).toBe("done");
        const { corners } = SKY_FIGURES[state.figure];
        const taken = of(events, "puff").map((e) => e.n);
        expect(taken).toHaveLength(corners.length);
        taken.forEach((n, i) => expect(n).toBe(taken[0] + i * state.by));
        expect(of(events, "puff").map((e) => e.left)).toEqual(corners.map((_, i) => corners.length - 1 - i));
        // Only the first of them says that the count begins with it.
        expect(of(events, "puff").map((e) => e.first)).toEqual(corners.map((_, i) => i === 0));
        expect(events[0]).toEqual({ type: "ask", figure: state.figure, by: state.by, from: taken[0] });
        expect(of(events, "finish")).toHaveLength(1);
        expect(events[events.length - 1]).toEqual({ type: "done", passed: true });
      }
    }
  });

  it("takes well under two minutes to whoever counts on, with the stick or with the keys", () => {
    for (const round of [1, 2, 3]) {
      for (const child of [counts, keys]) {
        const { state, took } = play(round, 40, child);
        expect(state.phase).toBe("done");
        expect(took).toBeGreaterThan(18);
        expect(took).toBeLessThan(75);
      }
    }
  });

  it("is drawn by a child who sees everything late and seldom moves a hand, too: nobody circles round a number for ever", () => {
    const stuck: string[] = [];
    for (const [late, every] of SLOW_HANDS) {
      for (const child of [counts, keys]) {
        for (const round of [1, 2, 3]) {
          for (const seed of [40, 7]) {
            const { state, took } = play(round, seed, slowly(child, late, every), { most: 200 });
            if (state.phase !== "done" || took > 140) stuck.push(`${child === keys ? "keys" : "stick"}, ${late} s late, round ${round}: ${state.next} numbers in ${took.toFixed(0)} s`);
          }
        }
      }
    }
    expect(stuck).toEqual([]);
  });

  it("shows the first number, and every other once two tries have gone past it or a while has gone by", () => {
    const first = startSkyDrawing(2, 5, 0);
    expect(litPuff(first)).toEqual(nextOf(first));
    // With the first one taken nothing is lit.
    let s = first;
    let t = 0;
    const go = (child: Child, seconds: number, till: (s: SkyDrawingState) => boolean = () => false) => {
      const events: SkyDrawingEvent[] = [];
      for (let i = 0; i < seconds * 60 && !till(s); i++) {
        const step = tickSkyDrawing(s, (t += 1 / 60), child(s));
        s = step.state;
        events.push(...step.events);
      }
      return events;
    };
    go(counts, 30, (now) => now.next === 1);
    expect(litPuff(s)).toBeNull();
    const events = go(guesses, 40, (now) => now.lit);
    expect(of(events, "other")).toHaveLength(2);
    expect(of(events, "glow")).toHaveLength(1);
    expect(s.next).toBe(1);
    expect(litPuff(s)).toEqual(nextOf(s));
    // Taken, the light goes out again.
    go(counts, 30, (now) => now.next === 2);
    expect(litPuff(s)).toBeNull();
    // Round and round between the numbers: after a while the next one lights up by itself.
    const quiet = go((now) => pointAt(now.plane, { x: SKY_FIELD.x + 27 * Math.sin(now.played * 0.35), z: SKY_FIELD.z + 25 * Math.cos(now.played * 0.35) }), DRAWING.litTime + 1, (now) => now.lit || now.next !== 2);
    if (s.next === 2) {
      expect(s.lit).toBe(true);
      expect(of(quiet, "glow").length).toBe(1);
    }
  });

  it("names a number that does not come next, wherever it stands, once and not over and over", () => {
    for (const round of [1, 2, 3]) {
      const { state, events } = play(round, 77, guesses);
      expect(state.phase).toBe("done");
      const others = of(events, "other");
      expect(others.length).toBeGreaterThan(6);
      let last: number | null = null;
      for (const e of events) {
        if (e.type === "puff") last = e.n;
        if (e.type !== "other") continue;
        expect(e.after).toBe(last);
        expect(e.by).toBe(state.by);
        expect(e.next).toBe(last === null ? of(events, "puff")[0].n : last + state.by);
        expect(e.n).not.toBe(e.next);
      }
    }
    // Hanging about in one tells it once.
    let s = { ...startSkyDrawing(1, 3, 0) };
    const strange = s.puffs.find((p) => p.step === null)!;
    s = { ...s, plane: { ...s.plane, x: strange.x, z: strange.z } };
    let told = 0;
    for (let i = 1; i < 60; i++) {
      const step = tickSkyDrawing({ ...s, plane: { ...s.plane, x: strange.x, z: strange.z } }, i / 60, { steer: 1, throttle: 0, brake: 0 });
      s = step.state;
      told += of(step.events, "other").length;
    }
    expect(told).toBe(1);
  });

  it("draws itself for a child who touches nothing, one number after another with time in between to take over", () => {
    for (const [round, seed] of [[1, 12], [1, 5], [2, 12], [2, 5], [3, 12], [3, 31]]) {
      const at: number[] = [];
      const { state, took } = play(round, seed, nobody, { look: (s, told) => told.forEach((e) => e.type === "puff" && at.push(s.played)) });
      expect(state.phase).toBe("done");
      expect(took).toBeGreaterThan(34);
      expect(took).toBeLessThan(150);
      at.slice(1).forEach((time, i) => expect(time - at[i]).toBeGreaterThan(DRAWING.breath));
    }
  });

  it("never holds against a child what she flies through by herself, neither said nor counted", () => {
    for (const round of [1, 2, 3]) {
      for (const seed of SEEDS) {
        const { state, events } = play(round, seed, nobody, { fps: 30 });
        expect(state.phase).toBe("done");
        expect(of(events, "other"), `round ${round}, seed ${seed}`).toEqual([]);
        expect(state.tries).toBe(0);
      }
    }
  });

  it("holds nothing against a child who let go once a number was reached, and names what is steered into after that", () => {
    // Steers up to the second number and then leaves her to herself.
    let through = 0;
    for (const seed of SEEDS) {
      let hands: PlaneInput | null = null;
      const { events } = play(3, seed, (s) => (hands = s.next < 2 ? counts(s) : null), { fps: 30, look: (s) => (through += s.next >= 2 && s.inside !== null ? 1 : 0) });
      const second = events.findIndex((e) => e.type === "puff" && !e.first);
      expect(hands).toBeNull();
      expect(of(events.slice(second), "other"), `seed ${seed}`).toEqual([]);
    }
    // There was something in her way.
    expect(through).toBeGreaterThan(0);
    // Steered to the first number, and then into one that does not come next.
    const { events } = play(3, 5, (s) => (s.next < 1 ? counts(s) : guesses(s)), { most: 60 });
    expect(of(events, "other").filter((e) => e.after !== null).length).toBeGreaterThan(0);
  });

  it("goes by who flies her, not by what is pressed: led, going in or looking for it long enough, she is not the child's", () => {
    const start = startSkyDrawing(3, 5, 0);
    const strange = start.puffs.find((p) => p.step === null)!;
    // The number of the count that is nearest to it is the one asked for when she goes in.
    const next = start.puffs.filter((p) => p.step !== null).sort((a, b) => Math.hypot(a.x - strange.x, a.z - strange.z) - Math.hypot(b.x - strange.x, b.z - strange.z))[0];
    const into = { ...start.plane, x: strange.x - 1, z: strange.z, yaw: Math.PI / 2 };
    const told = (s: SkyDrawingState, hands: PlaneInput = { steer: 1, throttle: 0, brake: 0 }) => {
      const { state, events } = tickSkyDrawing(s, 1 / 60, hands);
      return [of(events, "other").length, state.tries];
    };
    expect(told({ ...start, plane: into })).toEqual([1, 1]);
    expect(told({ ...start, plane: { ...into, led: true, idle: LOW.quiet } })).toEqual([0, 0]);
    const going = { ...into, x: strange.x, about: { x: next.x, z: next.z } };
    expect(told({ ...start, next: next.step!, plane: { ...going, round: 1 } }, pointAt(going, next))).toEqual([1, 1]);
    expect(told({ ...start, next: next.step!, plane: { ...going, round: 7 } }, pointAt(going, next))).toEqual([0, 0]);
    expect(told({ ...start, plane: into, sought: -100 })).toEqual([0, 0]);
  });

  it("is drawn with nothing but taps as well, on the right keys or on any at all", () => {
    for (const round of [1, 2, 3]) {
      for (const [hold, every] of LITTLE_TAPS) {
        for (const child of [tapping(keys, hold, every, (s) => s.played), anyButton<SkyDrawingState>(hold, every, 7, (s) => s.played)]) {
          const { state, took } = play(round, 5, child, { fps: 30, most: 240 });
          expect(state.phase, `round ${round}, ${hold} of ${every}`).toBe("done");
          expect(took, `round ${round}, ${hold} of ${every}`).toBeLessThan(90);
        }
      }
    }
  });

  it("is drawn by whoever holds a button now and then, or one of them all the time: nobody looks for a number for long", () => {
    const clock = (s: SkyDrawingState) => s.played;
    const children: [string, Child][] = [
      ...LITTLE_HOLDS.flatMap(([hold, every]): [string, Child][] => [
        [`the right keys ${hold} of ${every}`, tapping(keys, hold, every, clock)],
        [`any key ${hold} of ${every}`, anyButton<SkyDrawingState>(hold, every, 7, clock)],
      ]),
      ...HELD.map((held): [string, Child] => [`${JSON.stringify(held)}`, () => held]),
    ];
    const wrong: string[] = [];
    for (const round of [1, 2, 3]) {
      for (const [name, child] of children) {
        let [last, longest] = [0, 0];
        const { state, took } = play(round, 5, child, {
          fps: 30,
          most: 400,
          look: (s, events) => {
            // Where she takes him is lit, so that he sees what it is about.
            if (s.late && !s.lit) wrong.push(`round ${round}, ${name}: nothing is lit`);
            if (!of(events, "puff").length) return;
            longest = Math.max(longest, s.played - last);
            last = s.played;
          },
        });
        if (state.phase !== "done" || took > 210 || longest > DRAWING.litTime + LOW.seeks + 8) wrong.push(`round ${round}, ${name}: ${state.phase} after ${took.toFixed(0)} s, ${longest.toFixed(0)} s for one number`);
      }
    }
    expect(wrong).toEqual([]);
  });

  it("tells again what to do after every quiet while, and not while the picture is being looked at", () => {
    // Round the outside, past every number.
    const round = (s: SkyDrawingState) => pointAt(s.plane, { x: SKY_FIELD.x + 30 * Math.sin(s.played * 0.33 + 0.5), z: SKY_FIELD.z + 28 * Math.cos(s.played * 0.33 + 0.5) });
    const { state, events } = play(3, 9, round, { most: 50 });
    expect(state.phase).toBe("play");
    expect(of(events, "remind").length).toBeGreaterThanOrEqual(2);
    expect(of(events, "remind").length).toBeLessThanOrEqual(5);
    const { events: whole } = play(1, 9, counts);
    const done = whole.findIndex((e) => e.type === "puff" && e.left === 0);
    expect(whole.slice(done + 1).map((e) => e.type)).toEqual(["finish", "done"]);
  });

  it("leads her round the finished picture by herself, and leaves time to look at it", () => {
    let drawn = 0;
    let nearest = Infinity;
    // Whatever is pressed then.
    const { state } = play(2, 30, (s) => counts(s) ?? { steer: 1, throttle: 1, brake: 0 }, {
      look: (s) => {
        if (s.phase === "play" || s.phase === "done") return;
        drawn += 1 / 60;
        expect(s.plane.led).toBe(true);
        if (drawn > 2.5) nearest = Math.min(nearest, Math.hypot(s.plane.x - SKY_FIELD.x, s.plane.z - SKY_FIELD.z));
      },
    });
    expect(drawn).toBeGreaterThan(4);
    expect(drawn).toBeLessThan(8);
    expect(nearest).toBeGreaterThan(14);
    expect(drawingTo(state)).not.toBeNull();
  });

  it("is the same from the same seed and at any number of pictures a second, and stands still while the game is paused", () => {
    expect(play(2, 5, counts)).toEqual(play(2, 5, counts));
    expect(startSkyDrawing(2, 6, 0).puffs).not.toEqual(startSkyDrawing(2, 5, 0).puffs);
    for (const child of [counts, nobody]) {
      const runs = [30, 45, 60, 90, 144].map((fps) => play(3, 21, child, { fps }));
      const took = runs.map((r) => r.took);
      expect(Math.max(...took) - Math.min(...took)).toBeLessThan(Math.max(...took) * 0.12);
      for (const r of runs) expect(of(r.events, "puff")).toEqual(of(runs[0].events, "puff"));
    }
    const s = play(1, 5, counts, { most: 5 }).state;
    expect(tickSkyDrawing(s, s.time, null)).toEqual({ state: s, events: [] });
    const later = tickSkyDrawing(s, s.time + 100, null).state;
    expect(later.played - s.played).toBeLessThan(0.11);
    expect(Math.hypot(later.plane.x - s.plane.x, later.plane.z - s.plane.z)).toBeLessThan(1.2);
  });
});
