import { describe, expect, it } from "vitest";
import { PLAYER } from "@/game/config/player";
import type { BouncerSpec } from "../world/types";
import { ALL_WORLDS } from "../world/worlds";
import { bounceUp, createLocomotion, jumpHeightIn, stepLocomotion, tuningIn, type Pull } from "./locomotion";
import { landOnSpringy, pushesAgainst } from "./springyLanding";

const DT = 1 / 60;
/** The solid part of something springy is a little narrower than its top. */
const SOLID = 0.94;
const EARTH: Pull = {};

function mushroom(over: Partial<BouncerSpec> = {}): BouncerSpec {
  return { id: "mushroom", x: 0, z: 0, y: 0, capRadius: 1.25, capHeight: 1, bounceSpeed: 12.5, ...over };
}

/** How near its middle Milo gets when he pushes against it on the ground. */
const beside = (thing: BouncerSpec) => thing.capRadius * SOLID + PLAYER.radius;

interface Try {
  /** Where Milo stands to begin with, straight before its middle and as far to the side. */
  from: number;
  aside?: number;
  /** How hard the stick is pushed on, straight ahead. */
  push?: number;
  run?: boolean;
  pull?: Pull;
  /** He has just been thrown up by it. */
  thrown?: boolean;
  /** He is up to pace before he jumps, from running or from pushing against its side. */
  runUp?: boolean;
  eased?: boolean;
}

/** One hop at something springy with the stick held on: where he comes down, and whether that is on its top. */
function hop(thing: BouncerSpec, { from, aside = 0, push = 1, run = true, pull = EARTH, thrown = false, runUp = false, eased = true }: Try) {
  const tuning = tuningIn(pull);
  const state = createLocomotion(0);
  const top = thing.y + thing.capHeight;
  let [x, y, z] = [aside, thrown ? top : thing.y, -from];
  if (runUp) state.vz = (run ? tuning.runSpeed : tuning.walkSpeed) * push;
  if (thrown) bounceUp(state, thing.bounceSpeed);
  let slowest = Infinity;
  for (let i = 0; i < 600; i++) {
    const step = stepLocomotion(
      state,
      { moveX: 0, moveZ: push, run, jump: i === 0 && !thrown, grounded: i === 0 && !thrown, inWater: false },
      DT,
      tuning,
    );
    if (eased) landOnSpringy(state, { x, y, z }, [thing], tuning);
    const next = { x: x + state.vx * DT, y: y + step.dy, z: z + state.vz * DT };
    // Its side stops him for as long as his feet are lower than its top.
    const into = Math.hypot(next.x - thing.x, next.z - thing.z) < beside(thing);
    if (!(into && y < top - 0.05)) [x, z] = [next.x, next.z];
    slowest = Math.min(slowest, Math.hypot(state.vx, state.vz));
    const away = Math.hypot(x - thing.x, z - thing.z);
    if (state.vy <= 0 && y >= top - 0.05 && next.y <= top && away < thing.capRadius) return { on: true, away, x, z, slowest };
    y = next.y;
    if (y <= thing.y) return { on: false, away, x, z, slowest };
  }
  throw new Error("he never came down");
}

/** Every kind of springy thing in the game, with the pull of the world it stands in. The reef's are swum to. */
const KINDS = [
  ...new Map(
    ALL_WORLDS.filter((world) => !world.swim).flatMap((world) => {
      const helped = world.job.bounce ? [mushroom({ id: `${world.id} job`, ...world.job.bounce })] : [];
      return [...world.bouncers.map((b) => ({ ...b, x: 0, y: 0, z: 0 })), ...helped].map((thing) => {
        const key = `${world.gravity ?? 1} ${thing.capRadius} ${thing.capHeight}`;
        return [key, { name: `${world.id}: ${thing.id}`, thing, pull: { gravity: world.gravity } as Pull }] as const;
      });
    }),
  ).values(),
];

describe("hopping onto something springy", () => {
  it("knows of springy things in many worlds", () => {
    expect(KINDS.length).toBeGreaterThan(8);
  });

  // This is what a small child does: walk up against it, press Hop and keep pushing. He used to sail just over it.
  it.each(KINDS)("lands on it from right beside it with the stick held on: $name", ({ thing, pull }) => {
    for (const runUp of [true, false]) {
      for (const run of [true, false]) {
        for (const push of [1, 0.75]) {
          const { on, away } = hop(thing, { from: beside(thing) + 0.02, push, run, runUp, pull });
          const how = `${runUp ? "pushing against it" : "from standing"}, run ${run}, push ${push}`;
          expect(on, `${how}: came down ${away.toFixed(2)} from its middle`).toBe(true);
        }
      }
    }
  });

  it("would sail over it if nothing held him back", () => {
    expect(hop(mushroom(), { from: beside(mushroom()) + 0.02, runUp: true, eased: false }).on).toBe(false);
  });

  it.each(KINDS)("lands on it, or before it, from any run-up straight at it: $name", ({ thing, pull }) => {
    for (let from = beside(thing); from < beside(thing) + 4; from += 0.1) {
      const { on, z } = hop(thing, { from, runUp: true, pull });
      expect(on || z < 0, `jumped ${from.toFixed(1)} before its middle and came down ${z.toFixed(2)} past it`).toBe(true);
    }
  });

  it("lands on it when he comes at it a little to one side", () => {
    for (const aside of [-0.6, -0.3, 0.3, 0.6]) expect(hop(mushroom(), { from: 2, aside, runUp: true }).on, `${aside}`).toBe(true);
  });

  it("does the same up on a hill", () => {
    const here = { from: beside(mushroom()) + 0.02, runUp: true };
    const up = hop(mushroom({ y: 6 }), here);
    expect(up.on).toBe(true);
    expect(up.z).toBeCloseTo(hop(mushroom(), here).z, 6);
  });

  it("never stops him dead in the air: he keeps a good part of his pace", () => {
    for (const { thing, pull, name } of KINDS) {
      const { slowest } = hop(thing, { from: beside(thing) + 0.02, runUp: true, pull });
      expect(slowest, name).toBeGreaterThan(1.2);
    }
  });
});

describe("where nothing holds him back", () => {
  it("leaves a hop alone that passes it by", () => {
    const past = { from: 2, aside: 1.2, runUp: true };
    const free = hop(mushroom(), { ...past, eased: false });
    expect(hop(mushroom(), past)).toEqual(free);
    expect(free.slowest).toBeCloseTo(PLAYER.runSpeed, 5);
  });

  it("lets him fly off as far as he likes once it has thrown him up", () => {
    const thrown = { from: 0, thrown: true };
    const free = hop(mushroom(), { ...thrown, eased: false });
    expect(hop(mushroom(), thrown)).toEqual(free);
    expect(free.z).toBeGreaterThan(4);
  });

  it("holds him back again on his next hop after that", () => {
    const state = createLocomotion(0);
    bounceUp(state, 12.5);
    stepLocomotion(state, { moveX: 0, moveZ: 1, run: true, jump: false, grounded: false, inWater: false }, DT);
    // Down again, and up with a hop of his own.
    state.vy = -3;
    stepLocomotion(state, { moveX: 0, moveZ: 1, run: true, jump: false, grounded: true, inWater: false }, DT);
    state.vz = PLAYER.runSpeed;
    stepLocomotion(state, { moveX: 0, moveZ: 1, run: true, jump: true, grounded: true, inWater: false }, DT);
    landOnSpringy(state, { x: 0, y: 0, z: -1.6 }, [mushroom()], PLAYER);
    expect(state.vz).toBeLessThan(PLAYER.runSpeed * 0.9);
  });

  it("does not slow his walk on a step beside it that is higher than its top", () => {
    const state = createLocomotion(0);
    for (let i = 0; i < 60; i++) {
      stepLocomotion(state, { moveX: 0, moveZ: 1, run: true, jump: false, grounded: true, inWater: false }, DT);
      landOnSpringy(state, { x: 0, y: 3, z: -0.9 }, [mushroom()], PLAYER);
    }
    expect(state.vz).toBeCloseTo(PLAYER.runSpeed, 5);
  });

  it("lets him go once he has all but passed it", () => {
    const state = createLocomotion(0);
    stepLocomotion(state, { moveX: 0, moveZ: 1, run: true, jump: true, grounded: true, inWater: false }, DT);
    state.vz = PLAYER.runSpeed;
    landOnSpringy(state, { x: 0, y: 1.2, z: 0.8 }, [mushroom()], PLAYER);
    expect(state.vz).toBe(PLAYER.runSpeed);
  });

  it("leaves him alone where he swims", () => {
    const sea = tuningIn({ swim: { ceiling: 9 } });
    const state = createLocomotion(0);
    stepLocomotion(state, { moveX: 0, moveZ: 1, run: true, jump: true, grounded: true, inWater: false }, DT, sea);
    state.vz = PLAYER.runSpeed;
    landOnSpringy(state, { x: 0, y: 0, z: -1.6 }, [mushroom()], sea);
    expect(state.vz).toBe(PLAYER.runSpeed);
  });

  it("has nothing to do when he hops on the spot, or where nothing is springy", () => {
    const state = createLocomotion(0);
    stepLocomotion(state, { moveX: 0, moveZ: 0, run: false, jump: true, grounded: true, inWater: false }, DT);
    landOnSpringy(state, { x: 0, y: 0, z: -1.6 }, [mushroom()], PLAYER);
    expect([state.vx, state.vz]).toEqual([0, 0]);
    state.vz = 3;
    landOnSpringy(state, { x: 0, y: 0, z: -1.6 }, [], PLAYER);
    expect(state.vz).toBe(3);
  });
});

describe("walking against the side of something springy", () => {
  const hopHeight = jumpHeightIn(EARTH);
  const at = { x: 0, y: 0, z: -beside(mushroom()) - 0.02 };
  const held = { x: 0, z: 1, speed: 0.1, wanted: PLAYER.walkSpeed };

  it("is noticed, for a hop onto it, on every island", () => {
    expect(pushesAgainst(at, held, [mushroom()], hopHeight)).toBe(true);
    for (const world of ALL_WORLDS.filter((one) => !one.swim)) {
      for (const thing of world.bouncers.filter((one) => one.capHeight > 0.4)) {
        const from = { x: thing.x, y: thing.y, z: thing.z - beside(thing) - 0.02 };
        expect(pushesAgainst(from, held, world.bouncers, jumpHeightIn(world)), `${world.id} ${thing.id}`).toBe(true);
      }
    }
  });

  it("is not meant by one who stands there, walks past it, or gets on", () => {
    expect(pushesAgainst(at, { ...held, z: 0 }, [mushroom()], hopHeight)).toBe(false);
    expect(pushesAgainst(at, { ...held, x: 1, z: 0 }, [mushroom()], hopHeight)).toBe(false);
    expect(pushesAgainst(at, { ...held, z: -1 }, [mushroom()], hopHeight)).toBe(false);
    expect(pushesAgainst(at, { ...held, speed: PLAYER.walkSpeed * 0.8 }, [mushroom()], hopHeight)).toBe(false);
    expect(pushesAgainst({ ...at, z: -3 }, held, [mushroom()], hopHeight)).toBe(false);
  });

  it("does not send him at what no hop reaches, or what he walks onto anyway", () => {
    expect(pushesAgainst(at, held, [mushroom({ capHeight: 2.5 })], hopHeight)).toBe(false);
    expect(pushesAgainst(at, held, [mushroom({ capHeight: 0.3 })], hopHeight)).toBe(false);
  });
});
