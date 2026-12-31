import { describe, expect, it } from "vitest";
import { mooredBoat, stepBoat, type BoatWater } from "./boat";
import { restingHover, stepHover, type HoverWorld } from "./hover";
import { KART, parkedKart, stepKart, wrapYaw, type Kart, type KartInput, type KartWorld, type Round } from "./kart";
import { NOSED } from "./nosedIn";
import { standingPony, stepPony, type PonyWorld } from "./pony";
import { boardVehicle, tickVehicle, vehicleIn, waitingVehicle, type DriverInput } from "./vehicles";
import type { WorldId } from "@/game/world/types";

const STEP = 1 / 60;
const GO: KartInput = { steer: 0, throttle: 1, brake: 0 };

/** A long straight wall of posts across the way south, ten metres on, from x = -40 to 40. */
const WALL: Round[] = Array.from({ length: 81 }, (_, i) => ({ x: i - 40, z: 10, reach: 0.6 }));
const FLAT = { support: () => 0, ground: () => 0, surface: () => "road" as const, deepWater: -0.75 };
/** The same wall as the edge of deep water, or as a step too high to climb. */
const SHORE = { ...FLAT, ground: (_: number, z: number) => (z > 9 ? -3 : 0) };
const LEDGE = { ...FLAT, support: (_: number, z: number) => (z > 9 ? 1.5 : 0) };

type Step = (kart: Kart, input: KartInput, world: KartWorld, helped: boolean, dt: number) => Kart;
const start = { x: 0, z: 0, yaw: 0 };
const water = (world: KartWorld): BoatWater => ({ ...world, edge: (_x, z) => (world.obstacles.length > 0 ? -100 : z - 9) });
const air = (world: KartWorld): HoverWorld => ({ ...world, floor: (x, z) => world.support(x, z), strip: () => -1, ledge: () => null, crossing: () => null });
const park = (world: KartWorld): PonyWorld => ({ ...world, hurdles: [] });
let mind = standingPony(start, FLAT).mind;

const VEHICLES: Record<string, { fresh: () => Kart; step: Step }> = {
  kart: { fresh: () => parkedKart(start, FLAT), step: (k, i, w, h, dt) => stepKart(k, i, dt, w, h).kart },
  boat: { fresh: () => mooredBoat(start), step: (k, i, w, h, dt) => stepBoat(k, i, dt, water(w), h).kart },
  hover: { fresh: () => restingHover(start, air({ ...FLAT, obstacles: [] })), step: (k, i, w, h, dt) => stepHover(k, i, dt, air(w), h).hover },
  pony: {
    fresh: () => ((mind = standingPony(start, FLAT).mind), standingPony(start, FLAT).kart),
    step: (k, i, w, h, dt) => {
      const { pony } = stepPony({ kart: k, mind }, { ...i, jump: false }, dt, park(w), h);
      mind = pony.mind;
      return pony.kart;
    },
  },
};
const WAYS: Record<string, KartWorld> = { posts: { ...FLAT, obstacles: WALL }, "deep water": { ...SHORE, obstacles: [] }, "a high step": { ...LEDGE, obstacles: [] } };

/** Drives on for a while and keeps every moment, so many of them a second as the picture is drawn. */
function drive(name: string, world: KartWorld, input: KartInput | ((t: number) => KartInput), seconds: number, helped = true, from?: Kart, dt = STEP): Kart[] {
  const { fresh, step } = VEHICLES[name];
  const path = [from ?? fresh()];
  for (let i = 0; i < seconds / dt; i++) path.push(step(path[path.length - 1], typeof input === "function" ? input(i * dt) : input, world, helped, dt));
  return path;
}
const gone = (a: Kart, b: Kart) => Math.hypot(a.x - b.x, a.z - b.z);

describe("a nose against something, with only Go held", () => {
  for (const name of Object.keys(VEHICLES)) {
    for (const [what, world] of Object.entries(WAYS)) {
      it(`the ${name} comes round and goes on, off ${what}`, () => {
        const path = drive(name, world, GO, 14);
        // Left alone it stands there to the end.
        const alone = drive(name, world, GO, 14, false);
        expect(gone(alone[alone.length - 1], alone[alone.length - 200]), "as it was").toBeLessThan(0.5);
        expect(gone(path[path.length - 1], path[0])).toBeGreaterThan(15);
        // And it never goes into what it was up against.
        for (const at of path) if (Math.abs(at.x) < 38) expect(at.z).toBeLessThan(9.1);
      });
    }

    it(`the ${name} turns gently: never faster than the rule says, and not before it has stood a moment`, () => {
      const path = drive(name, WAYS.posts, GO, 8);
      const turns = path.slice(1).map((now, i) => Math.abs(wrapYaw(now.yaw - path[i].yaw)) / STEP);
      expect(Math.max(...turns)).toBeLessThanOrEqual(NOSED.turn + 1e-6);
      const first = turns.findIndex((t) => t > 1e-6);
      const met = path.findIndex((now) => now.touching);
      expect((first - met) * STEP).toBeGreaterThan(NOSED.after - 0.05);
      // It eases into the turn: no jerk of the nose.
      const jerk = Math.max(...turns.slice(1).map((t, i) => t - turns[i]));
      expect(jerk).toBeLessThan(NOSED.turn * 0.2);
    });

    it(`the ${name} comes round to the side its wheel is held to`, () => {
      for (const steer of [-0.4, 0.4]) {
        const path = drive(name, WAYS.posts, (t) => ({ ...GO, steer: t > 5 ? steer : 0 }), 5, false);
        const on = drive(name, WAYS.posts, { ...GO, steer }, 2.5, true, path[path.length - 1]);
        // The wheel to the left takes the heading up.
        const turned = wrapYaw(on[on.length - 1].yaw - on[0].yaw);
        expect(Math.sign(turned), `wheel ${steer}`).toBe(-Math.sign(steer));
      }
    });

    it(`the ${name} does nothing of the kind with Go up, with Brake down, or out in the open`, () => {
      const pressed = drive(name, WAYS.posts, GO, 4, false);
      const at = pressed[pressed.length - 1];
      for (const input of [{ ...GO, throttle: 0 }, { ...GO, brake: 1 }]) for (const now of drive(name, WAYS.posts, input, 2, true, at)) expect(now.yaw).toBe(at.yaw);
      // From rolling backwards it is slow for a moment as well: nothing is in its way there.
      const back = drive(name, WAYS.posts, (t) => (t < 3 ? { ...GO, throttle: 0, brake: 1 } : GO), 5);
      for (const now of back) expect(now.yaw).toBe(0);
    });
  }

  // Turned back by water a racer touches it at every other one of its short steps, and a picture may be drawn after two of them;
  // and a picture a little longer than one short step ends with a tiny one, in which nothing gets as far as what is in its way.
  it.each(Object.keys(VEHICLES))("the %s comes round and goes on however often the picture is drawn", (name) => {
    for (const [what, world] of Object.entries(WAYS)) {
      for (const rate of [10, 15, 20, 30, 40, 50, 59.9, 90, 120]) {
        const path = drive(name, world, GO, 14, true, undefined, 1 / rate);
        const last = path[path.length - 1];
        expect(gone(last, path[path.length - 1 - Math.round(rate)]), `off ${what}, ${rate} pictures a second`).toBeGreaterThan(2);
        // It has begun to come round a moment after it got there.
        const met = path.findIndex((now, i) => i > 0 && now.z > 7 && gone(now, path[i - 1]) < NOSED.slow / rate);
        const turns = path.findIndex((now) => Math.abs(now.yaw) > 0.01);
        expect((turns - met) / rate, `off ${what}, ${rate} pictures a second`).toBeLessThan(NOSED.after + 0.45 + 2 / rate);
      }
    }
  });

  it("keeps on the way the wheel says, though the other way is nearer", () => {
    // Pointing a little to the left of a wall, the free way to the left is near: a child who holds right is taken right.
    const from = { ...parkedKart({ x: 0, z: 8.4, yaw: 0.9 }, FLAT) };
    const on = drive("kart", WAYS.posts, { ...GO, steer: 1 }, 1.5, true, from);
    let last = 0;
    for (const now of on) {
      const turned = wrapYaw(now.yaw - 0.9);
      expect(turned).toBeLessThanOrEqual(last + 1e-9);
      last = turned;
    }
  });

  it("gets out of a corner, and out of a pocket it has to turn right round in", () => {
    const pocket: Round[] = [...WALL];
    for (let z = 2; z < 10; z++) pocket.push({ x: -1.8, z, reach: 0.6 }, { x: 1.8, z, reach: 0.6 });
    for (const name of ["kart", "hover", "pony"]) {
      const path = drive(name, { ...FLAT, obstacles: pocket }, GO, 14);
      expect(gone(path[path.length - 1], path[0]), name).toBeGreaterThan(12);
    }
  });
});

/** A child who only ever holds Go, on a free ride for three minutes, with so many pictures a second: the share of the time it stands, and the longest it stands in one place. */
function onlyGo(world: WorldId, rate = 60): { stands: number; longest: number } {
  const vehicle = vehicleIn(world)!;
  let drive = boardVehicle(waitingVehicle(vehicle, 0), vehicle, 0).state;
  const input = { steer: 0, throttle: 1, brake: 0 } as DriverInput;
  let at = { x: drive.kart.x, z: drive.kart.z, since: 0 };
  let stands = 0;
  let longest = 0;
  const seconds = 180;
  for (let i = 1; i <= seconds * rate; i++) {
    const now = i / rate;
    drive = tickVehicle(drive, now, input, vehicle).state;
    if (Math.hypot(drive.kart.x - at.x, drive.kart.z - at.z) > 2) {
      longest = Math.max(longest, now - at.since);
      at = { x: drive.kart.x, z: drive.kart.z, since: now };
    } else if (now - at.since > 1) stands += 1 / rate;
  }
  return { stands: stands / seconds, longest: Math.max(longest, seconds - at.since) };
}

it("counts scraping along a coast at a crawl as standing", () => {
  expect(NOSED.slow).toBeGreaterThan(KART.crawl);
});

describe("a small child who never lets go of Go", () => {
  for (const world of ["canyon", "town", "harbour", "castle", "city", "funfair"] as const) {
    it(`gets about in ${world}, and never stands anywhere for long`, () => {
      for (const rate of [60, 50, 30]) {
        const { stands, longest } = onlyGo(world, rate);
        expect(longest, `${rate} pictures a second`).toBeLessThan(6);
        expect(stands, `${rate} pictures a second`).toBeLessThan(0.3);
      }
    }, 60_000);
  }
});
