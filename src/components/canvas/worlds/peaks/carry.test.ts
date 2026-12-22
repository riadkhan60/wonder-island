import { describe, expect, it } from "vitest";
import { CLIMB, pickHold, startClimb, tickClimb, type ClimbState } from "@/game/logic/abcClimb";
import { CLIMBING_WALL } from "@/game/world/peaks/courses";
import type { Point3 } from "@/game/world/types";
import { miloBody, STANDING } from "@/test/miloBody";
import { ARMS_UP, heldPose } from "../../characters/miloRide";
import { carryInCabin, carryOnRock, carryOnSkye, carryOnSled, newCarry } from "./carry";
import { SKYE_AIR, SLED_HANDS, SLED_SEAT } from "./creatures";
import { climberGrips, climberPlace, holdMiddle, HOLDS, LEDGE, placePoint, seatOn, sledPlace, slidingSled, type Place } from "./rides";

const gap = (a: Point3, b: Point3) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

/** The carry's place: where his feet or seat are, and how he is turned. */
const placeOf = (carry: ReturnType<typeof newCarry>): Place => ({ x: carry.x, y: carry.y, z: carry.z, yaw: carry.yaw, pitch: carry.pitch, roll: carry.roll });

/** A climb played right through, every hold picked right first time. */
function climbRight(seed: number): ClimbState[] {
  let state = startClimb(1, seed, 0);
  const states = [state];
  state = tickClimb(state, CLIMB.startTime).state;
  let now = CLIMB.startTime;
  while (state.phase === "choose") {
    states.push(state);
    now += 0.5;
    state = pickHold(state, state.rows[state.row].answer, now).state;
    states.push(state);
    now += CLIMB.climbTime;
    state = tickClimb(state, now).state;
  }
  states.push(state);
  const down = tickClimb(state, state.since + CLIMB.topTime).state;
  states.push(down, tickClimb(down, down.since + CLIMB.slideTime).state);
  return states;
}

/** Moments through each state of a climb, from its start until the next one begins. */
function* moments(states: readonly ClimbState[]): Generator<[ClimbState, number]> {
  for (let i = 0; i < states.length; i++) {
    const end = i + 1 < states.length ? states[i + 1].since : states[i].since + 2;
    for (let now = states[i].since; now < end; now += 0.05) yield [states[i], now];
  }
}

describe("carrying Milo in a cable-car cabin", () => {
  it("stands him in the middle of its floor, facing the way it goes", () => {
    const carry = carryInCabin({ x: 3, y: 40, z: -7, facing: 1.2 }, newCarry());
    expect(carry).toMatchObject({ x: 3, y: 40, z: -7, yaw: 1.2, pitch: 0, roll: 0, pose: "stand", steer: 0, speed: 0 });
  });
});

describe("carrying Milo on his sled", () => {
  // Sleds as they are drawn: going straight, and sliding either way across the run.
  const sleds = [
    { place: sledPlace({ along: 0, across: 0 }), speed: 0 },
    { place: slidingSled(sledPlace({ along: 40, across: 1.2 }), 2.5), speed: 6 },
    { place: slidingSled(sledPlace({ along: 95, across: -1.5 }), -1), speed: 9 },
  ];

  it("sits him on its seat, turned and tipped with it, however it is turned as it slides", () => {
    for (const { place, speed } of sleds) {
      const carry = carryOnSled(place, speed, 0.5, newCarry());
      const seat = seatOn(place, [0, SLED_SEAT.y, SLED_SEAT.z]);
      expect(gap(carry, seat)).toBeLessThan(1e-9);
      expect(carry.yaw).toBe(seat.yaw);
      expect(carry.pitch).toBe(seat.pitch);
      expect(carry.roll).toBe(seat.roll);
      expect(carry.pose).toBe("sit");
    }
  });

  it("puts his paws on the rope where the sled holds it out for him, the one on his -x side first", () => {
    for (const { place, speed } of sleds) {
      const carry = carryOnSled(place, speed, 0, newCarry());
      const [hx, hy, hz] = SLED_HANDS.milo;
      const rope = [placePoint(place, [-hx, hy, hz]), placePoint(place, [hx, hy, hz])];
      for (const i of [0, 1]) expect(gap(placePoint(placeOf(carry), carry.grips[i]), rope[i]), `paw ${i}`).toBeLessThan(1e-9);
      expect(carry.grips[0][0]).toBeLessThan(0);
    }
  });

  it("leans him with the steering and streams his ears back with the sled's speed", () => {
    const carry = carryOnSled(sleds[1].place, 6, -0.8, newCarry());
    expect(carry.steer).toBe(-0.8);
    expect(carry.speed).toBe(6);
  });
});

describe("carrying Milo on Skye's back", () => {
  const skye: Place = { x: 10, y: 60, z: -20, yaw: 2.1, pitch: -0.2, roll: 0.35 };

  it("sits him on the seat on her back, turned and tipped with her", () => {
    const carry = carryOnSkye(skye, 8, newCarry());
    const seat = seatOn(skye, SKYE_AIR.seat);
    expect(gap(carry, seat)).toBeLessThan(1e-9);
    expect([carry.yaw, carry.pitch, carry.roll]).toEqual([skye.yaw, skye.pitch, skye.roll]);
    expect(carry.pose).toBe("ride");
    expect(carry.speed).toBe(8);
    expect(carry.steer).toBe(0);
  });

  it("puts his paws in the feathers at the bottom of her neck, either side", () => {
    const carry = carryOnSkye(skye, 8, newCarry());
    const [sx, sy, sz] = SKYE_AIR.seat;
    const [gx, gy, gz] = SKYE_AIR.grip;
    const neck = [placePoint(skye, [sx - gx, sy + gy, sz + gz]), placePoint(skye, [sx + gx, sy + gy, sz + gz])];
    for (const i of [0, 1]) expect(gap(placePoint(placeOf(carry), carry.grips[i]), neck[i]), `paw ${i}`).toBeLessThan(1e-9);
  });
});

describe("carrying Milo up the climbing rock", () => {
  const states = climbRight(4);

  it("puts him where the climb has got to, holding himself the way it says", () => {
    for (const [state, now] of moments(states)) {
      const carry = carryOnRock(state, now, newCarry());
      const place = climberPlace(state, now);
      expect(gap(carry, place)).toBeLessThan(1e-9);
      expect([carry.yaw, carry.pitch, carry.roll]).toEqual([place.yaw, place.pitch, place.roll]);
      expect(carry.pose).toBe(place.pose);
    }
  });

  it("holds on whenever he climbs, and only then, with his paws on the rock where the climb puts them", () => {
    let held = 0;
    for (const [state, now] of moments(states)) {
      const carry = carryOnRock(state, now, newCarry());
      const grips = climberGrips(state, now);
      expect(grips !== null, `${state.phase} at ${(now - state.since).toFixed(2)}`).toBe(carry.pose === "climb");
      if (!grips) continue;
      held++;
      for (const i of [0, 1]) expect(gap(placePoint(placeOf(carry), carry.grips[i]), grips[i]), `paw ${i}`).toBeLessThan(1e-9);
    }
    expect(held).toBeGreaterThan(100);
  });

  it("throws his arms up in the air as he slides back down", () => {
    const down = states.find((state) => state.phase === "down")!;
    const carry = carryOnRock(down, down.since + CLIMB.slideTime / 2, newCarry());
    expect(carry.pose).toBe("sit");
    expect(carry.grips).toEqual(ARMS_UP);
    // And the wind of it streams his ears back.
    expect(carry.speed).toBeGreaterThan(3);
  });

  it("is still while he stands at the foot of the rock or on the deck", () => {
    for (const state of [states[0], states.at(-1)!]) {
      const carry = carryOnRock(state, state.since + 0.5, newCarry());
      expect(carry.pose).toBe("stand");
      expect(carry.speed).toBe(0);
    }
  });

  /** A point in the rock's own frame: x across its face (to the right of someone looking at it), y up from its foot, z out from its face. */
  const onWall = (p: Point3): Point3 => {
    const { x, z, yaw } = CLIMBING_WALL;
    const dx = p.x - x;
    const dz = p.z - z;
    return { x: dx * Math.cos(yaw) - dz * Math.sin(yaw), y: p.y - CLIMBING_WALL.y, z: dx * Math.sin(yaw) + dz * Math.cos(yaw) };
  };

  /** Something solid on the rock, as a box in its frame. */
  type Solid = { what: string; min: Point3; max: Point3 };
  const shelf = LEDGE.y - LEDGE.thick;
  /** The rock below the top of its face, the deck on the shelf there, and the rock rising again behind it. */
  const ROCK: Solid[] = [
    { what: "the face of the rock", min: { x: -4, y: -2, z: -5 }, max: { x: 4, y: shelf, z: 0 } },
    { what: "the deck", min: { x: -4, y: shelf, z: -LEDGE.depth }, max: { x: 4, y: LEDGE.y, z: LEDGE.lip } },
    { what: "the rock behind the deck", min: { x: -4, y: shelf, z: -5 }, max: { x: 4, y: 20, z: -LEDGE.back } },
  ];
  const HOLD_BOXES: Solid[] = Array.from({ length: CLIMB.rows * CLIMB.columns }, (_, i) => {
    const [x, y, z] = holdMiddle(Math.floor(i / CLIMB.columns), i % CLIMB.columns);
    const [w, h, d] = HOLDS.size;
    return { what: `the hold in row ${Math.floor(i / CLIMB.columns)}, column ${i % CLIMB.columns}`, min: { x: x - w, y: y - h, z: z - d }, max: { x: x + w, y: y + h, z: z + d } };
  });
  /** How far inside a solid a point is: 0 outside it. */
  const into = (p: Point3, { min, max }: Solid) => Math.max(0, Math.min(p.x - min.x, max.x - p.x, p.y - min.y, max.y - p.y, p.z - min.z, max.z - p.z));

  /** The deepest any part of Milo goes into any of `solids` at `now`, drawn as he is carried then (his arms aside: his paws hold on). */
  function deepest(state: ClimbState, now: number, solids: readonly Solid[]) {
    const carry = carryOnRock(state, now, newCarry());
    const pose = carry.pose === "stand" ? STANDING : heldPose(carry.pose, carry.grips, { steer: carry.steer, speed: carry.speed, time: now, cheer: 0 });
    let worst = { depth: 0, what: "", part: "" };
    for (const part of miloBody(pose)) {
      for (const point of part.points) {
        const p = onWall(placePoint(placeOf(carry), [point.x, point.y, point.z]));
        for (const solid of solids) {
          const depth = into(p, solid);
          if (depth > worst.depth) worst = { depth, what: solid.what, part: part.what };
        }
      }
    }
    return worst;
  }

  /** A climb that ends at the top of `column`, so each way up onto the deck is climbed. */
  function endingIn(column: number): ClimbState[] {
    for (let seed = 1; seed < 100; seed++) {
      const climb = climbRight(seed);
      if (climb.find((state) => state.phase === "top")!.rows.at(-1)!.answer === column) return climb;
    }
    throw new Error(`no climb ends in column ${column}`);
  }

  it("never puts any of him into the rock or the deck at its top, from its foot up to the bell and back down", () => {
    for (const column of [0, 1, 2]) {
      for (const [state, now] of moments(endingIn(column))) {
        const worst = deepest(state, now, ROCK);
        expect(worst.depth, `${state.phase} at ${(now - state.since).toFixed(2)} s: his ${worst.part} in ${worst.what}`).toBeLessThan(0.01);
      }
    }
  });

  it("slides him down clear of every hold, his back to the rock and his ears out of its way", () => {
    for (const column of [0, 1, 2]) {
      for (const [state, now] of moments(endingIn(column))) {
        if (state.phase !== "down" && state.phase !== "done") continue;
        const worst = deepest(state, now, HOLD_BOXES);
        expect(worst.depth, `${state.phase} at ${(now - state.since).toFixed(2)} s: his ${worst.part} in ${worst.what}`).toBeLessThan(0.01);
      }
    }
  });
});

describe("a carry made once and used every frame", () => {
  it("is filled in place, with nothing of the last game left behind", () => {
    const carry = newCarry();
    const out = carryOnSkye({ x: 0, y: 50, z: 0, yaw: 0, pitch: 0, roll: 0 }, 9, carry);
    expect(out).toBe(carry);
    carryInCabin({ x: 1, y: 2, z: 3, facing: 0 }, carry);
    expect(carry.speed).toBe(0);
    expect(carry.pose).toBe("stand");
    for (const value of carry.grips.flat()) expect(value === 0).toBe(true);
  });
});
