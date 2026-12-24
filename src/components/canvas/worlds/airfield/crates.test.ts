import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { QUAY } from "@/game/logic/quayGame";
import { holdStep, type LevelLoadState, LOADING, type PlaneEnd, startLevelLoad, tapHold, tickLevelLoad, tipOf } from "@/game/logic/levelLoad";
import { CARGO_PLANE, supportHeight } from "@/game/world/airfield/layout";
import type { Point3 } from "@/game/world/types";
import { corners } from "@/test/models";
import { buildFreighter, CRATE, FREIGHTER, holdSpot, tiltFor } from "./cargo";
import { crateSpots, type CrateSpot, holdAt, holdMarks, hopAt, inHer, inWorld, LoadShown, RESTING, spotPoint, swayOn, SWAY_MOST } from "./crates";

const ENDS = ["nose", "tail"] as const;
const STEPS = Array.from({ length: LOADING.steps }, (_, i) => i + 1);
const { x: X, y: Y, z: Z } = CARGO_PLANE;
/** A game in the middle of its turn, as the test has it. */
const load = (more: Partial<LevelLoadState>): LevelLoadState => ({ ...startLevelLoad(1, 5, 0), side: "tail", theirs: [2], crates: 1, ours: [], ...more });
/** Lets time go by, frame by frame. */
const run = (shown: LoadShown, state: LevelLoadState, seconds: number, step = 1 / 60) => {
  for (let i = 0; i < Math.round(seconds / step); i++) shown.show(state, step);
};
const near = (a: Point3, b: Point3) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

describe("where the crates belong", () => {
  it("puts each where the rules have it, at its own end, two in a hold on top of each other", () => {
    const spots = crateSpots(load({ side: "nose", theirs: [2, 2], crates: 2, ours: [4, 4] }));
    expect(spots).toEqual([
      { whose: "rufus", spot: { on: "plane", end: "tail", step: 2, level: 0 } },
      { whose: "rufus", spot: { on: "plane", end: "tail", step: 2, level: 1 } },
      { whose: "milo", spot: { on: "plane", end: "nose", step: 4, level: 0 } },
      { whose: "milo", spot: { on: "plane", end: "nose", step: 4, level: 1 } },
    ]);
  });

  it("keeps those that wait on the ground at Milo's end, clear of each other and of her, in front of where she is loaded", () => {
    for (const side of ENDS) {
      const waiting = crateSpots(load({ side, crates: 2, ours: [] })).filter(({ spot }) => spot.on === "ground");
      expect(waiting).toHaveLength(2);
      const at = waiting.map(({ spot }) => spotPoint(spot, 0));
      for (const p of at) {
        expect(Math.sign(p.x - X)).toBe(side === "nose" ? -1 : 1);
        expect(p.y - CRATE.half).toBeCloseTo(supportHeight(p.x, p.z), 1);
        expect(p.z - CRATE.half).toBeGreaterThan(Z + FREIGHTER.halfWide + 0.4);
      }
      expect(Math.abs(at[0].x - at[1].x)).toBeGreaterThan(CRATE.half * 2 + 0.1);
    }
  });

  it("never has two crates in one place, whatever has been tapped", () => {
    for (let seed = 1; seed <= 30; seed++) {
      let state = startLevelLoad(3, seed, 0);
      for (let i = 0; i < 12; i++) {
        state = tapHold(state, (seed * 7 + i * 5) % 4).state;
        const keys = crateSpots(state).map(({ spot }) => JSON.stringify(spot));
        expect(new Set(keys).size).toBe(keys.length);
        expect(keys).toHaveLength(state.theirs.length + state.crates);
      }
    }
  });
});

describe("her frame", () => {
  it("is the one she is drawn in: turned about the bar she rests on, and back again", () => {
    const tilt = 0.13;
    const group = new THREE.Matrix4().makeRotationY(CARGO_PLANE.yaw).setPosition(X, Y, Z);
    const tipped = new THREE.Matrix4().makeTranslation(0, FREIGHTER.foot, 0).multiply(new THREE.Matrix4().makeRotationX(tilt)).multiply(new THREE.Matrix4().makeTranslation(0, -FREIGHTER.foot, 0));
    for (const p of [new THREE.Vector3(0, 2.35, 5.4), new THREE.Vector3(1.2, 3, -4), new THREE.Vector3(-0.4, 1, 0.3)]) {
      const there = p.clone().applyMatrix4(group.clone().multiply(tipped));
      expect(near(inWorld(p, tilt), there)).toBeLessThan(1e-9);
      expect(near(inHer(there, tilt), p)).toBeLessThan(1e-9);
    }
  });
});

describe("a crate's hop", () => {
  const spots: CrateSpot[] = [
    ...ENDS.flatMap((end) => STEPS.flatMap((step) => [0, 1].map((level) => ({ on: "plane" as const, end, step, level })))),
    ...ENDS.flatMap((end) => [0, 1].map((step) => ({ on: "ground" as const, end, step, level: 0 }))),
  ];
  /** How far into something a crate would be there: her walls, floors and roofs, or the ground. */
  function stuck(p: Point3 & { tilt: number }, tilt: number): number {
    const { half } = CRATE;
    const at = inHer(p, tilt);
    let deep = supportHeight(p.x, p.z) - (p.y - half);
    // Whatever of it is within her has to be in one of her holds.
    if (at.x - half < FREIGHTER.halfWide - 0.005) {
      const step = Math.round(Math.abs(at.z) / FREIGHTER.step);
      const off = Math.abs(Math.abs(at.z) - step * FREIGHTER.step);
      const room = (FREIGHTER.hold - 2 * half) / 2;
      deep = Math.max(deep, off - room, FREIGHTER.floor - (at.y - half), at.y + half - FREIGHTER.ceiling);
      if (step < 1 || step > LOADING.steps) deep = 9;
    }
    return deep;
  }

  it("leads from any place to any other, out in front of her and in again, and through nothing on the way, however she tips", () => {
    const faults: string[] = [];
    for (const tilt of [0, SWAY_MOST, -SWAY_MOST]) {
      for (const from of spots) {
        for (const to of spots) {
          if (from === to) continue;
          for (let i = 0; i <= 40; i++) {
            const deep = stuck(hopAt(from, to, i / 40, tilt), tilt);
            if (deep > 0.03) {
              faults.push(`${JSON.stringify([from, to])} at ${i / 40}, tilt ${tilt.toFixed(2)}: ${deep.toFixed(2)}`);
              break;
            }
          }
        }
      }
    }
    expect(faults.slice(0, 6)).toEqual([]);
  });

  it("starts where the crate stands and ends where it belongs, turned with her where it is in her", () => {
    for (const tilt of [0, 0.1]) {
      for (const from of spots) {
        const to = spots[(spots.indexOf(from) + 5) % spots.length];
        const [start, end] = [hopAt(from, to, 0, tilt), hopAt(from, to, 1, tilt)];
        expect(near(start, spotPoint(from, tilt))).toBeLessThan(1e-6);
        expect(near(end, spotPoint(to, tilt))).toBeLessThan(1e-6);
        expect(start.tilt).toBeCloseTo(from.on === "plane" ? tilt : 0, 9);
        expect(end.tilt).toBeCloseTo(to.on === "plane" ? tilt : 0, 9);
      }
    }
  });

  it("goes up and comes down on its way from the ground to the ground, and passes behind where Milo stands", () => {
    const [from, to] = ENDS.map((end) => ({ on: "ground" as const, end, step: 0, level: 0 }));
    const ways = Array.from({ length: 21 }, (_, i) => hopAt(from, to, i / 20, 0));
    expect(Math.max(...ways.map((p) => p.y)) - ways[0].y).toBeGreaterThan(0.5);
    expect(ways[10].z).toBeLessThan(ways[0].z - 0.6);
  });
});

describe("how she sways", () => {
  it("goes to where she comes to rest a little too far, and back, within a second and a half", () => {
    const sway = { angle: 0, speed: 0 };
    const to = tiltFor(3);
    let furthest = 0;
    for (let i = 0; i < 90; i++) {
      swayOn(sway, to, 1 / 60);
      furthest = Math.max(furthest, sway.angle / to);
    }
    expect(furthest).toBeGreaterThan(1.03);
    expect(furthest).toBeLessThan(1.2);
    expect(Math.abs(sway.angle - to)).toBeLessThan(0.006);
  });

  it("does so the same at any number of frames a second, and does not overshoot for whoever wants less to move", () => {
    const ends = [1 / 24, 1 / 60, 1 / 144].map((step) => {
      const sway = { angle: tiltFor(-2), speed: 0 };
      for (let t = 0; t < 0.5 - step / 2; t += step) swayOn(sway, tiltFor(4), step);
      return sway.angle;
    });
    expect(Math.max(...ends) - Math.min(...ends)).toBeLessThan(1e-9);
    const calm = { angle: 0, speed: 0 };
    for (let i = 0; i < 200; i++) {
      swayOn(calm, 0.1, 1 / 60, true);
      expect(calm.angle).toBeLessThanOrEqual(0.1 + 1e-9);
    }
    expect(calm.angle).toBeCloseTo(0.1, 3);
  });

  it("never touches the ground with any part of her, however she is loaded and unloaded", () => {
    const tips = [-9, -4, -1, 0, 2, 4, 6, 9].map(tiltFor);
    let furthest = 0;
    for (const from of tips) {
      for (const to of tips) {
        const sway = { angle: from, speed: 0 };
        for (let i = 0; i < 120; i++) {
          swayOn(sway, to, 1 / 60);
          furthest = Math.max(furthest, Math.abs(sway.angle));
        }
      }
    }
    expect(furthest).toBeLessThanOrEqual(SWAY_MOST);
    const all = corners(buildFreighter());
    for (const tilt of [SWAY_MOST, -SWAY_MOST]) {
      for (const p of all) {
        const { x, y, z } = inWorld(p, tilt);
        expect(y - supportHeight(x, z)).toBeGreaterThan(0.05);
      }
    }
  });
});

describe("a load, as it is seen", () => {
  it("shows every crate where it belongs from the first, growing, and she tips to Rufus's end", () => {
    const shown = new LoadShown();
    const state = load({ side: "tail", theirs: [3] });
    shown.show(state, 1 / 60);
    expect(shown.crates.map(({ whose }) => whose)).toEqual(["rufus", "milo"]);
    expect(shown.crates[0].size).toBeLessThan(0.4);
    run(shown, state, 2);
    for (const [i, { spot }] of crateSpots(state).entries()) {
      expect(near(shown.crates[i], spotPoint(spot, shown.angle))).toBeLessThan(0.01);
      expect(shown.crates[i].size).toBeCloseTo(1, 2);
    }
    expect(shown.angle).toBeCloseTo(tiltFor(tipOf(state)), 2);
    // His crate is at her nose, that is down now: lower than her tail.
    expect(shown.angle).toBeGreaterThan(0.05);
  });

  it("begins with everything in its place: nothing hops when a game is first seen", () => {
    const shown = new LoadShown();
    const state = load({ ours: [2] });
    shown.show(state, 1 / 60);
    expect(near(shown.crates[1], spotPoint(crateSpots(state)[1].spot, shown.angle))).toBeLessThan(0.05);
  });

  it("lets a crate hop in, and tips only once it is in her", () => {
    const shown = new LoadShown();
    let state = load({ side: "tail", theirs: [3] });
    run(shown, state, 2);
    const before = shown.angle;
    state = tapHold(state, 2).state;
    expect(holdStep(state, 2)).toBe(3);
    run(shown, state, 0.3);
    expect(shown.angle).toBeCloseTo(before, 2);
    const flying = shown.crates[1];
    expect(near(flying, spotPoint({ on: "ground", end: "tail", step: 0, level: 0 }, 0))).toBeGreaterThan(0.5);
    run(shown, state, QUAY.rest - 0.35);
    // Level before the next load is dealt.
    expect(Math.abs(shown.angle)).toBeLessThan(0.008);
    expect(near(flying, spotPoint({ on: "plane", end: "tail", step: 3, level: 0 }, shown.angle))).toBeLessThan(0.02);
  });

  it("stands in its hold just as it is heard to: no sooner and no later than the rules say that a hop takes", () => {
    for (let hold = 0; hold < LOADING.steps; hold++) {
      const shown = new LoadShown();
      let state = load({ side: "tail", theirs: [3] });
      run(shown, state, 2);
      state = tapHold(state, hold).state;
      const left = () => near(shown.crates[1], spotPoint({ on: "plane", end: "tail", step: holdStep(state, hold), level: 0 }, shown.angle));
      run(shown, state, LOADING.hop * 0.8);
      expect(left(), `hold ${hold}`).toBeGreaterThan(0.15);
      run(shown, state, LOADING.hop * 0.25);
      expect(left(), `hold ${hold}`).toBeLessThan(0.01);
    }
  });

  it("moves only the crate that was meant: of two in one hold the upper one leaves, and the other stays as it is", () => {
    const shown = new LoadShown();
    let state = load({ side: "tail", theirs: [4], crates: 2, ours: [2, 2] });
    run(shown, state, 2);
    const [, below, above] = shown.crates;
    expect(above.y).toBeGreaterThan(below.y + 0.5);
    state = { ...state, ours: [2] };
    const inside: Point3[] = [];
    for (let i = 0; i < 60; i++) {
      shown.show(state, 1 / 60);
      inside.push(inHer(below, shown.angle));
    }
    for (const at of inside) expect(near(at, inside[0])).toBeLessThan(0.01);
    expect(above.z).toBeGreaterThan(Z + FREIGHTER.halfWide);
    // Put in further out it is again the one from the ground that goes.
    state = { ...state, ours: [2, 3] };
    run(shown, state, 1.2);
    expect(near(inHer(above, shown.angle), holdSpot("tail", 3, 0))).toBeLessThan(0.03);
  });

  it("takes a crate on from wherever it is when another hold is tapped while it is in the air", () => {
    const shown = new LoadShown();
    let state = load({ side: "tail", theirs: [3] });
    run(shown, state, 1);
    state = { ...state, ours: [1] };
    run(shown, state, 0.35);
    const was = { ...shown.crates[1] };
    state = { ...state, ours: [4] };
    shown.show(state, 1 / 60);
    expect(near(shown.crates[1], was)).toBeLessThan(0.25);
    run(shown, state, 1);
    expect(near(shown.crates[1], spotPoint({ on: "plane", end: "tail", step: 4, level: 0 }, shown.angle))).toBeLessThan(0.02);
  });

  it("deals the next load by letting the crates change places, and is done with that before a child can have thought it over", () => {
    let state = startLevelLoad(2, 8, 0);
    const shown = new LoadShown();
    run(shown, state, 1.5);
    const next = { ...state, ...state.loads[1], ours: [] as number[] };
    state = next;
    run(shown, state, 1.3);
    expect(shown.crates).toHaveLength(3);
    for (const [i, { spot }] of crateSpots(state).entries()) expect(near(shown.crates[i], spotPoint(spot, shown.angle)), JSON.stringify(spot)).toBeLessThan(0.03);
  });

  it("brings a second crate for the third round and lets one of Rufus's go, each growing or shrinking where it stands", () => {
    const shown = new LoadShown();
    run(shown, load({ theirs: [1, 2], crates: 1 }), 1);
    run(shown, load({ theirs: [3], crates: 2 }), 0.05);
    expect(shown.crates.filter(({ whose }) => whose === "rufus")).toHaveLength(2);
    run(shown, load({ theirs: [3], crates: 2 }), 1.2);
    expect(shown.crates.map(({ whose }) => whose).sort()).toEqual(["milo", "milo", "rufus"]);
    for (const { size } of shown.crates) expect(size).toBeCloseTo(1, 2);
  });

  it("stands still while the game is paused", () => {
    const shown = new LoadShown();
    let state = load({ theirs: [3] });
    run(shown, state, 0.4);
    state = { ...state, ours: [2] };
    run(shown, state, 0.2);
    const before = JSON.stringify([shown.angle, shown.crates]);
    for (let i = 0; i < 30; i++) shown.show(state, 0);
    expect(JSON.stringify([shown.angle, shown.crates])).toBe(before);
  });

  it("plays a whole round without a crate standing still where it does not belong", () => {
    let state = startLevelLoad(3, 11, 0);
    const shown = new LoadShown();
    for (let i = 1; i < 60 * 40 && state.phase !== "done"; i++) {
      state = tickLevelLoad(state, i / 60).state;
      if (i % 110 === 0) state = tapHold(state, (i / 110) % 4).state;
      shown.show(state, 1 / 60);
      if (i % 110 === 100) {
        const spots = crateSpots(state).map(({ spot }) => spotPoint(spot, shown.angle));
        for (const crate of shown.crates) expect(Math.min(...spots.map((spot) => near(spot, crate)))).toBeLessThan(0.05);
      }
    }
  });
});

describe("while nobody loads her", () => {
  it("she is loaded evenly, so that she stands level: her crates make as many steps at one end as at the other", () => {
    const steps = (end: PlaneEnd) => RESTING.filter(({ spot }) => spot.end === end).reduce((all, { spot }) => all + spot.step, 0);
    expect(steps("nose")).toBe(steps("tail"));
    expect(steps("nose")).toBeGreaterThan(0);
    expect(new Set(RESTING.map(({ spot }) => JSON.stringify(spot))).size).toBe(RESTING.length);
    expect(new Set(RESTING.map(({ whose }) => whose)).size).toBe(2);
  });
});

describe("a tap on her", () => {
  /** A point on the side of her that one looks at. */
  const on = (state: LevelLoadState, along: number, up: number) => inWorld({ x: FREIGHTER.halfWide, y: up, z: along }, tiltFor(tipOf(state)));
  const middle = (FREIGHTER.floor + FREIGHTER.ceiling) / 2;

  it("is meant for the hold it lands on, from her keel to her back, and for the last one also a little beyond it", () => {
    for (const side of ENDS) {
      for (const theirs of [[1], [4], [2, 2]]) {
        const state = load({ side, theirs, ours: [] });
        const way = side === "nose" ? 1 : -1;
        for (let hold = 0; hold < LOADING.steps; hold++) {
          const step = holdStep(state, hold);
          for (const up of [FREIGHTER.foot + 0.1, middle, FREIGHTER.top - 0.1]) {
            for (const off of [-0.6, 0, 0.6]) expect(holdAt(state, on(state, way * (step * FREIGHTER.step + off), up)), `${side} ${step} ${up} ${off}`).toBe(hold);
          }
        }
        const last = side === "nose" ? 0 : LOADING.steps - 1;
        expect(holdAt(state, on(state, way * (LOADING.steps * FREIGHTER.step + 1), middle))).toBe(last);
      }
    }
  });

  it("is for nothing in her middle, at Rufus's end, on her tail or beside her", () => {
    for (const side of ENDS) {
      const state = load({ side });
      const way = side === "nose" ? 1 : -1;
      expect(holdAt(state, on(state, 0.1, middle))).toBe(-1);
      for (const step of STEPS) expect(holdAt(state, on(state, -way * step * FREIGHTER.step, middle))).toBe(-1);
      expect(holdAt(state, on(state, way * 7.6, middle))).toBe(-1);
      expect(holdAt(state, on(state, way * 2 * FREIGHTER.step, FREIGHTER.top + 1.2))).toBe(-1);
      expect(holdAt(state, on(state, way * 2 * FREIGHTER.step, 0.1))).toBe(-1);
    }
  });
});

describe("the frames round her holds", () => {
  it("show what the arrow keys have picked out, for whoever plays with them, and the hold that is lit to help for everybody", () => {
    const state = load({ side: "nose", theirs: [2], pick: 3 });
    expect(holdMarks(state, true)).toEqual({ pick: { end: "nose", step: 1 }, lit: null });
    expect(holdMarks(state, false)).toEqual({ pick: null, lit: null });
    const lit = { ...state, lit: true };
    expect(holdMarks(lit, false).lit).toEqual({ end: "nose", step: 2 });
    // While a turn's cheer is heard there is nothing to do.
    expect(holdMarks({ ...lit, phase: "rest" }, true)).toEqual({ pick: null, lit: null });
  });
});
