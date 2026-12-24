import { describe, expect, it } from "vitest";
import { smoothstep } from "@/game/core/math";
import { callPlane, planeUp, pressHighLow, rightPlane, SKY_HIGH, startHighLow, tickHighLow, type HighLowState } from "@/game/logic/highLow";
import { AIRFIELD_FRIENDS, MAST, supportHeight } from "@/game/world/airfield/layout";
import { WAITING_SKY } from "@/game/world/airfield/sites";
import { PLANE } from "@/game/logic/plane";
import type { Place } from "../peaks/rides";
import { CARD, cardMarks, CLOUD, columnsOf, crewOf, planeAt, SkyShown, turnOf } from "./waiting";

const place = (): Place => ({ x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0 });
/** Runs what is seen for so many seconds, with the rules standing still. */
function run(sky: SkyShown, state: HighLowState, seconds: number, { fps = 60, calm = true, look }: { fps?: number; calm?: boolean; look?: (t: number) => void } = {}): void {
  const steps = Math.round(seconds * fps);
  for (let i = 1; i <= steps; i++) {
    sky.show(state, 1 / fps, calm);
    look?.(i / fps);
  }
}
/** A round that has been going on for a while. */
function going(round: number, seed = 3): { sky: SkyShown; state: HighLowState } {
  const [sky, state] = [new SkyShown(), startHighLow(round, seed, 0)];
  run(sky, state, 4);
  return { sky, state };
}
/** The middle of a card that hangs as high as its number. */
const level = (n: number) => MAST.y + planeUp(n);

describe("the columns the planes wait in", () => {
  it("are as many as there are planes, in the sky that is kept free for them, with room for a plane and a card in each", () => {
    for (const round of [1, 2, 3]) {
      const columns = columnsOf(round);
      expect(columns).toHaveLength(startHighLow(round, 1, 0).planes.length);
      for (const x of columns) {
        expect(x).toBeGreaterThanOrEqual(WAITING_SKY.from);
        expect(x).toBeLessThanOrEqual(WAITING_SKY.to);
      }
      for (let i = 1; i < columns.length; i++) expect(columns[i] - columns[i - 1]).toBeGreaterThan(Math.max(CARD.halfWide * 2, PLANE.wing * 2) + 0.3);
      // And beside the numbers of the mast.
      expect(columns[0] - CARD.halfWide - MAST.x).toBeGreaterThan(1.6);
    }
  });

  it("leave room beside the mast in the last round, where the two numbers are written that a plane belongs between", () => {
    expect(columnsOf(3)[0] - CARD.halfWide - MAST.x).toBeGreaterThan(5);
  });
});

describe("who flies the planes", () => {
  it("are friends of the airfield, each once at a time, and never Yasmin, who calls from the tower", () => {
    const seen = new Set<string>();
    for (let seed = 0; seed < 40; seed++) {
      for (const round of [1, 2, 3]) {
        const crew = crewOf(startHighLow(round, seed, 0));
        expect(crew).toHaveLength(round === 3 ? 4 : 5);
        expect(new Set(crew).size).toBe(crew.length);
        for (const id of crew) {
          expect(AIRFIELD_FRIENDS).toContain(id);
          seen.add(id);
        }
      }
    }
    expect([...seen].sort()).toEqual(AIRFIELD_FRIENDS.filter((id) => id !== "yasmin").sort());
  });

  it("stay the same all through the first two rounds, and with every four new planes of the last another friend comes in every place", () => {
    for (let seed = 0; seed < 12; seed++) {
      for (const round of [1, 2, 3]) {
        let state = startHighLow(round, seed, 0);
        const first = crewOf(state);
        const crews = [first];
        for (let now = 0; state.phase !== "done" && now < 60; ) {
          state = tickHighLow(state, (now += 1 / 20)).state;
          const before = crewOf(state);
          if (state.phase === "play") state = callPlane(state, rightPlane(state)).state;
          // Whoever is called is still the same while the plane comes down.
          expect(crewOf(state)).toEqual(before);
          if (crewOf(state).join() !== crews[crews.length - 1].join()) crews.push(crewOf(state));
        }
        expect(crews).toHaveLength(round === 3 ? 4 : 1);
        for (let i = 1; i < crews.length; i++) crews[i].forEach((id, column) => expect(id).not.toBe(crews[i - 1][column]));
      }
    }
  });

  it("knows which question of the last round the planes belong to, also while the one that was called comes down", () => {
    const start = startHighLow(3, 2, 0);
    expect(turnOf(start)).toBe(0);
    expect(turnOf(callPlane(start, rightPlane(start)).state)).toBe(0);
    expect(turnOf({ ...start, phase: "play", right: 2 })).toBe(2);
    expect(turnOf({ ...start, phase: "done", right: 4 })).toBe(3);
    expect(turnOf(startHighLow(1, 2, 0))).toBe(0);
  });
});

describe("the planes as they are seen", () => {
  it("hang their cards as high as the same number on the mast, once they are shown", () => {
    const { sky, state } = going(1);
    sky.planes.forEach((plane, i) => {
      expect(plane.out).toBe(true);
      expect(plane.card).toBe(1);
      expect(plane.cloud).toBe(0);
      expect(plane.n).toBe(state.planes[i].n);
      expect(sky.cardAt(i).y).toBeCloseTo(level(plane.n), 6);
      expect(sky.cardAt(i).x).toBe(columnsOf(1)[i]);
      // The plane is over its card, and touches it nowhere.
      const at = sky.placeOf(i, place());
      expect(at.y).toBeGreaterThan(level(plane.n) + CARD.halfHigh + 0.1);
      expect(at.y).toBeLessThan(level(plane.n) + CARD.halfHigh + 0.8);
      expect(at.z).toBe(WAITING_SKY.z);
    });
  });

  it("start out on the ground and go up from there, one after another", () => {
    const sky = new SkyShown();
    const state = startHighLow(1, 5, 0);
    sky.show(state, 1 / 60, false);
    sky.planes.forEach((plane, i) => {
      const at = sky.placeOf(i, place());
      expect(plane.out).toBe(true);
      expect(at.y - supportHeight(at.x, at.z)).toBeLessThan(0.05);
      expect(plane.card).toBeLessThan(0.1);
    });
    const left = sky.planes.map(() => Infinity);
    run(sky, state, 2.4, {
      look: (t) => sky.planes.forEach((_, i) => sky.placeOf(i, place()).y - supportHeight(columnsOf(1)[i], WAITING_SKY.z) > 0.1 && (left[i] = Math.min(left[i], t))),
    });
    for (let i = 1; i < left.length; i++) expect(left[i]).toBeGreaterThan(left[i - 1]);
    sky.planes.forEach((plane, i) => expect(sky.cardAt(i).y).toBeCloseTo(level(plane.n), 2));
  });

  it("wait in clouds side by side at one height while nobody has called them: there is only the number to be seen", () => {
    for (const round of [2, 3]) {
      const { sky } = going(round);
      const heights = sky.planes.map((plane, i) => {
        expect(plane.out).toBe(false);
        expect(plane.cloud).toBe(1);
        expect(plane.card).toBe(1);
        return sky.cardAt(i).y;
      });
      for (const y of heights) {
        expect(y).toBeCloseTo(heights[0], 6);
        expect(y).toBeCloseTo(CLOUD.card, 6);
        // In the middle of the picture: neither high nor low.
        expect(y).toBeGreaterThan(level(300));
        expect(y).toBeLessThan(level(700));
      }
    }
  });

  it("change nothing before anybody's eyes, all through whole rounds: they look to the south, nose up on their way up and down on their way down", () => {
    for (const [round, seed] of [[1, 2], [2, 3], [3, 4], [3, 9]]) {
      const sky = new SkyShown();
      let state = startHighLow(round, seed, 0);
      let before: (Place & { pilot: string; n: number; card: number })[] = [];
      const faults = new Set<string>();
      let numbers = 0;
      for (let i = 1; i < 60 * 90 && state.phase !== "done"; i++) {
        state = tickHighLow(state, i / 60).state;
        // One is called too soon, and then the right one.
        if (state.phase === "play" && state.played - state.since > 2.2) {
          const right = rightPlane(state);
          const other = state.planes.some((p) => p.shown && !p.landed) ? -1 : state.planes.findIndex((p, at) => at !== right && !p.landed);
          state = callPlane(state, other < 0 ? right : other).state;
        }
        sky.show(state, 1 / 60, true);
        const now = sky.planes.map(({ pilot, n, card }, at) => ({ ...sky.placeOf(at, place()), pilot, n, card }));
        sky.planes.forEach((plane, at) => {
          const [is, was] = [now[at], before[at]];
          if (!plane.out && plane.cloud < 1) faults.add("hidden, but not by a cloud");
          if (sky.cloudAt(at).y - CLOUD.up !== CLOUD.card) faults.add("a cloud that is not over its card");
          if (is.y - (CARD.gap + 2 * CARD.halfHigh) * smoothstep(0, 1, plane.card) < supportHeight(is.x, is.z) - 0.02 && plane.card > 0) faults.add("a card that hangs into the ground");
          if (Math.cos(is.yaw) < 0.999) faults.add("a plane that looks away");
          if (!was) return;
          if (is.n !== was.n) numbers++;
          if (is.n !== was.n && (was.card > 0 || plane.out)) faults.add("another number on a card that is to be seen");
          if (is.pilot !== was.pilot && plane.out) faults.add("another friend in a plane that is to be seen");
          const rises = (is.y - was.y) * 60;
          if (Math.abs(rises) > 1 && is.pitch * rises > 0.001) faults.add(rises > 0 ? "nose down on the way up" : "nose up on the way down");
          if (Math.abs(rises) > 30) faults.add("a jump");
        });
        before = now;
      }
      expect([...faults], `round ${round} seed ${seed}`).toEqual([]);
      expect(state.phase).toBe("done");
      expect(numbers).toBe(round === 3 ? 12 : 0);
    }
  });

  it("fly up or down out of their cloud to where their number is when they are called too soon, and stay there", () => {
    const { sky, state: start } = going(2, 7);
    const wrong = start.planes.findIndex((_, i) => i !== rightPlane(start));
    const state = callPlane(start, wrong).state;
    const from = sky.cardAt(wrong).y;
    const to = level(start.planes[wrong].n);
    let before = from;
    run(sky, state, 1.4, {
      look: () => {
        const { y } = sky.cardAt(wrong);
        expect(Math.sign(to - from) * (y - before)).toBeGreaterThan(-1e-6);
        expect(sky.planes[wrong].out).toBe(true);
        before = y;
      },
    });
    expect(before).toBeCloseTo(to, 3);
    expect(sky.planes[wrong].cloud).toBe(0);
    expect(sky.planes[wrong].card).toBe(1);
    // The others wait on.
    sky.planes.forEach((plane, i) => i !== wrong && expect(plane.out).toBe(false));
    run(sky, state, 3);
    expect(sky.cardAt(wrong).y).toBeCloseTo(to, 6);
  });

  it("show how high they fly before they come down, when it is their turn, and stand on the grass under their place before the next question comes", () => {
    for (const round of [1, 2, 3]) {
      for (let seed = 1; seed < 8; seed++) {
        const { sky, state: start } = going(round, seed);
        const right = rightPlane(start);
        const state = callPlane(start, right).state;
        const floor = supportHeight(columnsOf(round)[right], WAITING_SKY.z);
        let nearest = Infinity;
        const label = `round ${round} seed ${seed}`;
        run(sky, state, 3.3, { look: () => (nearest = Math.min(nearest, Math.abs(sky.cardAt(right).y - level(start.planes[right].n)))) });
        expect(nearest, label).toBeLessThan(0.02);
        const at = sky.placeOf(right, place());
        expect(at.y, label).toBeCloseTo(floor, 3);
        for (const lean of [at.pitch, at.roll]) expect(Math.abs(lean), label).toBeLessThan(0.01);
        expect(at.x, label).toBeCloseTo(columnsOf(round)[right], 2);
        expect(sky.planes[right].card, label).toBe(0);
        expect(sky.planes[right].down, label).toBe(true);
        expect(sky.planes[right].cloud, label).toBe(0);
      }
    }
  });

  it("never touch the ground on their way, nor go through it, and fly neither fast nor head down", () => {
    for (const calm of [false, true]) {
      for (const round of [1, 2, 3]) {
        const { sky, state: start } = going(round, 11);
        const right = rightPlane(start);
        let before: Place | null = null;
        run(sky, callPlane(start, right).state, 3.4, {
          calm,
          fps: 60,
          look: () => {
            const at = sky.placeOf(right, place());
            expect(at.y).toBeGreaterThan(supportHeight(at.x, at.z) - 0.02);
            expect(Math.abs(at.pitch)).toBeLessThan(0.6);
            expect(Math.abs(at.roll)).toBeLessThan(calm ? 0.001 : 0.5);
            expect(Math.abs(at.x - columnsOf(round)[right])).toBeLessThan(calm ? 0.001 : 0.8);
            if (before) {
              expect(Math.hypot(at.x - before.x, at.y - before.y) * 60).toBeLessThan(30);
              // It leans the way it swings: its right side, which is lower with a roll above nothing, is towards -x.
              const aside = (at.x - before.x) * 60;
              if (Math.abs(aside) > 1.2) expect(Math.sign(at.roll)).toBe(-Math.sign(aside));
            }
            before = { ...at };
          },
        });
      }
    }
  });

  it("all come out one after another once the right one is lit", () => {
    const { sky, state: start } = going(2, 4);
    const state = { ...start, lit: true, planes: start.planes.map((p) => ({ ...p, shown: true })) };
    run(sky, state, 0.35);
    const ways = sky.planes.map((plane, i) => Math.abs((sky.cardAt(i).y - level(550)) / (level(plane.n) - level(550) || 1)));
    expect(sky.planes[0].out).toBe(true);
    expect(sky.planes[4].out).toBe(false);
    expect(ways).toHaveLength(5);
    run(sky, state, 2);
    sky.planes.forEach((plane, i) => expect(sky.cardAt(i).y).toBeCloseTo(level(plane.n), 3));
  });

  it("go up into the clouds again when there is a new question, and come back as others with other numbers: nobody sees them change", () => {
    const { sky, state: start } = going(3, 5);
    const right = rightPlane(start);
    const wrong = start.planes.findIndex((_, i) => i !== right);
    let state = callPlane(callPlane(start, wrong).state, right).state;
    run(sky, state, 3.4);
    const old = { crew: sky.planes.map((p) => p.pilot), numbers: sky.planes.map((p) => p.n) };
    state = { ...state, ...state.questions[1], phase: "play" };
    run(sky, state, 2, {
      look: () =>
        sky.planes.forEach((plane, i) => {
          // The number changes only while the card is rolled up, and the friend only while the cloud hides the plane.
          if (plane.n !== old.numbers[i] && plane.card > 0) expect(plane.n).toBe(state.planes[i].n);
          if (plane.out) expect(plane.pilot).toBe(old.crew[i]);
        }),
    });
    sky.planes.forEach((plane, i) => {
      expect(plane).toMatchObject({ pilot: crewOf(state)[i], n: state.planes[i].n, out: false, cloud: 1, card: 1 });
      expect(sky.cardAt(i).y).toBeCloseTo(sky.cardAt(0).y, 6);
    });
  });

  it("take off afresh when the round is played again or another begins", () => {
    const { sky, state } = going(1, 5);
    run(sky, { ...state, planes: state.planes.map((p) => ({ ...p, landed: true })) }, 4);
    const next = startHighLow(3, 6, 0);
    sky.show(next, 1 / 60, true);
    expect(sky.planes).toHaveLength(SKY_HIGH.four);
    run(sky, next, 3);
    sky.planes.forEach((plane, i) => expect(plane).toMatchObject({ n: next.planes[i].n, out: false, cloud: 1, card: 1 }));
  });

  it("look the same at any number of frames a second, and stand still while the game is paused", () => {
    const { state: start } = going(2, 7);
    const right = rightPlane(start);
    const state = callPlane(start, right).state;
    const after = [24, 60, 144].map((fps) => {
      const { sky } = going(2, 7);
      run(sky, state, 1.5, { fps });
      return { ...sky.placeOf(right, place()), card: sky.planes[right].card };
    });
    for (const at of after) {
      expect(Math.abs(at.y - after[1].y)).toBeLessThan(0.05);
      expect(Math.abs(at.card - after[1].card)).toBeLessThan(0.1);
    }
    const { sky } = going(2, 7);
    run(sky, state, 0.7, { calm: false });
    const before = sky.placeOf(right, place());
    sky.show(state, 0, false);
    expect(sky.placeOf(right, place())).toEqual(before);
  });

  it("bob a little on the air, together with their cards, but not for whoever wants less motion", () => {
    for (const calm of [false, true]) {
      const { sky, state } = going(1);
      const [heights, off]: number[][] = [[], []];
      run(sky, state, 8, {
        calm,
        look: () => {
          heights.push(sky.placeOf(2, place()).y);
          off.push(sky.placeOf(2, place()).y - sky.cardAt(2).y);
        },
      });
      const span = Math.max(...heights) - Math.min(...heights);
      if (calm) expect(span).toBeLessThan(1e-6);
      else expect(span).toBeGreaterThan(0.1);
      // Not so much that it would look like another number.
      expect(span).toBeLessThan(0.36);
      expect(Math.max(...off) - Math.min(...off)).toBeLessThan(1e-6);
    }
  });
});

describe("the frames round the cards", () => {
  it("show whoever plays with the keys which plane they would call, and everybody the one that is lit up to help", () => {
    const start = startHighLow(2, 5, 0);
    expect(cardMarks(start, true)).toEqual({ pick: start.pick, lit: null });
    const next = pressHighLow(start, start.pick === 0 ? "right" : "left").state;
    expect(cardMarks(next, true).pick).not.toBe(start.pick);
    expect(cardMarks(next, false)).toEqual({ pick: null, lit: null });
    const lit = { ...next, lit: true };
    expect(cardMarks(lit, false)).toEqual({ pick: null, lit: rightPlane(lit) });
    // While a landing is cheered there is nothing to call.
    expect(cardMarks({ ...lit, phase: "rest" }, true)).toEqual({ pick: null, lit: null });
  });
});

describe("a finger on the sky", () => {
  const z = WAITING_SKY.z;
  it("calls the plane it lands on, or the cloud, or the card", () => {
    const flying = startHighLow(1, 3, 0);
    flying.planes.forEach(({ n }, i) => {
      const x = columnsOf(1)[i];
      for (const [across, up] of [[0, 0], [CARD.halfWide, -CARD.halfHigh], [-CARD.halfWide, CARD.halfHigh], [1.5, CARD.halfHigh + 1.8]]) expect(planeAt(flying, { x: x + across, y: level(n) + up, z })).toBe(i);
    });
    const hidden = startHighLow(3, 3, 0);
    columnsOf(3).forEach((x, i) => {
      for (const up of [-CARD.halfHigh, 0, CLOUD.up, CLOUD.up + 1]) expect(planeAt(hidden, { x: x + 1.5, y: CLOUD.card + up, z })).toBe(i);
    });
  });

  it("means nothing far from all of them, where a plane has been called away, or beside the row", () => {
    const state = startHighLow(1, 3, 0);
    const low = state.planes.findIndex(({ n }) => n <= 500);
    expect(planeAt(state, { x: columnsOf(1)[low], y: level(1000) + 3, z })).toBe(-1);
    expect(planeAt(state, { x: WAITING_SKY.from - 5, y: level(state.planes[0].n), z })).toBe(-1);
    const landed = callPlane(state, rightPlane(state)).state;
    const right = rightPlane(state);
    expect(planeAt(landed, { x: columnsOf(1)[right], y: level(state.planes[right].n), z })).toBe(-1);
  });
});
