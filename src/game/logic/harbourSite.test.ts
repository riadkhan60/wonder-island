import { describe, expect, it } from "vitest";
import { JETTIES, ROCK_BRIDGE, STARS } from "@/game/world/harbour/layout";
import { CHART, ROCK } from "@/game/world/harbour/sites";
import { terrainHeight } from "@/game/world/harbour/terrain";
import { BOAT, mooredBoat, stepBoat } from "./boat";
import { hopIn, nearKart, waitingKart, type DriveEvent, type DriveState } from "./freeDrive";
import { leaveBoat, wayHome, tickSail } from "./freeSail";
import { BOAT_HOME, HARBOUR_WATER, MOORINGS, waterEdge } from "./harbourSite";
import { createRng, randRange } from "@/game/core/rng";

const STEP = 1 / 60;
const GO = { steer: 0, throttle: 1, brake: 0 };
const open = (x: number, z: number) => waterEdge(x, z) <= -BOAT.reach;

const aboard = (spot: { x: number; z: number; yaw: number }): DriveState => hopIn(waitingKart(spot, HARBOUR_WATER, 0), 0).state;

function run(state: DriveState, seconds: number, input: typeof GO | null): { state: DriveState; events: DriveEvent[]; took: number } {
  let s = state;
  const events: DriveEvent[] = [];
  const began = state.time;
  for (let i = 1; i <= seconds / STEP; i++) {
    const step = tickSail(s, began + i * STEP, input, HARBOUR_WATER, MOORINGS);
    s = step.state;
    events.push(...step.events);
    if (s.mode === "parked") break;
  }
  return { state: s, events, took: s.time - began };
}

describe("the water of Puffin Harbour", () => {
  it("is deep enough to float the boat everywhere it can go", () => {
    let count = 0;
    for (let x = -44; x <= 44; x += 1) {
      for (let z = -56; z <= 26; z += 1) {
        if (!open(x, z)) continue;
        count++;
        expect(terrainHeight(x, z), `${x},${z}`).toBeLessThan(-0.6);
      }
    }
    // Most of the bay: more than half of its rectangle.
    expect(count).toBeGreaterThan(3400);
  });

  it("is open at every star on the water, at every landing and in the middle of every square but Puffin Rock's", () => {
    for (const star of STARS) if (star.ride === "sailing") expect(open(star.x, star.z), star.id).toBe(true);
    for (const m of MOORINGS) expect(open(m.boat.x, m.boat.z), `${m.boat.x},${m.boat.z}`).toBe(true);
    for (const x of CHART.columns) for (const z of CHART.rows) expect(open(x, z), `${x},${z}`).toBe(Math.hypot(x - ROCK.x, z - ROCK.z) > 1);
  });

  it("is all one water: the boat can get from the jetty to every open spot", () => {
    const key = (x: number, z: number) => `${x},${z}`;
    const start = [Math.round(BOAT_HOME.x), Math.round(BOAT_HOME.z)] as const;
    const seen = new Set([key(...start)]);
    const queue: (readonly [number, number])[] = [start];
    while (queue.length) {
      const [x, z] = queue.pop()!;
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const next = [x + dx, z + dz] as const;
        if (seen.has(key(...next)) || !open(...next)) continue;
        seen.add(key(...next));
        queue.push(next);
      }
    }
    for (let x = -44; x <= 44; x++) for (let z = -56; z <= 26; z++) if (open(x, z)) expect(seen.has(key(x, z)), key(x, z)).toBe(true);
  });

  it("ends at Puffin Rock, at the footbridge to it and at every jetty, all the way along", () => {
    expect(waterEdge(ROCK.x, ROCK.z)).toBeGreaterThan(0);
    for (const deck of [ROCK_BRIDGE, ...JETTIES]) {
      for (let s = -deck.length / 2 + 0.2; s < deck.length / 2; s += 0.5) {
        expect(waterEdge(deck.x + deck.dirX * s, deck.z + deck.dirZ * s), `${deck.x},${deck.z} at ${s}`).toBeGreaterThan(0);
      }
    }
  });

  it("keeps the boat in, however it is sailed", () => {
    const rng = createRng(11);
    let boat = mooredBoat(BOAT_HOME);
    for (let i = 0; i < 2500; i++) {
      const input = { steer: randRange(rng, -1, 1), throttle: rng() < 0.8 ? 1 : 0, brake: rng() < 0.15 ? 1 : 0 };
      for (let k = 0; k < 20; k++) boat = stepBoat(boat, input, STEP, HARBOUR_WATER).kart;
      expect(waterEdge(boat.x, boat.z), `${boat.x.toFixed(1)},${boat.z.toFixed(1)}`).toBeLessThanOrEqual(-BOAT.reach + 0.05);
    }
  });

  it("is never a trap: from anywhere, pointing anywhere, the boat gets well away in a few seconds", () => {
    for (let x = -43; x <= 43; x += 4.3) {
      for (let z = -53; z <= 22; z += 4.1) {
        if (!open(x, z)) continue;
        for (const yaw of [0, 1.6, 3.1, -1.6]) {
          const best = [
            [{ ...GO }],
            [{ ...GO, steer: 1 }],
            [{ ...GO, steer: -1 }],
            [{ steer: 0, throttle: 0, brake: 1 }],
          ].map(([input]) => {
            let boat = mooredBoat({ x, z, yaw });
            for (let k = 0; k < 60 * 5; k++) boat = stepBoat(boat, input, STEP, HARBOUR_WATER).kart;
            return Math.hypot(boat.x - x, boat.z - z);
          });
          expect(Math.max(...best), `${x},${z} at ${yaw}`).toBeGreaterThan(4);
        }
      }
    }
  }, 30_000);
});

describe("getting in and out of the boat", () => {
  it("waits at the end of the harbour jetty, within a step of where Milo stands", () => {
    const waiting = waitingKart(BOAT_HOME, HARBOUR_WATER, 0);
    expect(nearKart(waiting, MOORINGS[0].stand)).toBe(true);
    expect(waiting.kart.y).toBe(0);
  });

  it("sails itself to a landing from anywhere on the water, always in a few seconds, and sets Milo down dry", () => {
    let furthest = 0;
    for (let x = -43; x <= 43; x += 3) {
      for (let z = -54; z <= 22; z += 3) {
        if (!open(x, z)) continue;
        const landing = wayHome({ x, z }, HARBOUR_WATER, MOORINGS);
        expect(landing.clear, `${x},${z}`).toBe(true);
        const asked = leaveBoat(aboard({ x, z, yaw: 1 }), HARBOUR_WATER, MOORINGS);
        const home = run(asked.state, 20, GO);
        furthest = Math.max(furthest, home.took);
        expect(home.state.mode, `${x},${z}`).toBe("parked");
        const out = home.events.find((e) => e.type === "out");
        expect(out).toEqual({ type: "out", ...MOORINGS[landing.index].stand });
        expect(home.state.kart).toMatchObject(MOORINGS[landing.index].boat);
        expect(nearKart(home.state, MOORINGS[landing.index].stand)).toBe(true);
      }
    }
    expect(furthest).toBeLessThan(10);
  });

  it("never sails itself through a jetty or over land, though it lay hard up against one when Milo asked to get out", () => {
    let boats = 0;
    for (let x = -42; x <= 42; x += 6) {
      for (let z = -52; z <= 22; z += 6) {
        if (!open(x, z)) continue;
        for (let h = 0; h < 12; h++) {
          // Sailed straight on until it is up against something, and held there a little longer.
          let boat = mooredBoat({ x, z, yaw: (h * Math.PI) / 6 });
          let held = 0;
          for (let k = 0; k < 30 * 8 && held < 15; k++) {
            boat = stepBoat(boat, GO, 1 / 30, HARBOUR_WATER).kart;
            if (held > 0 || waterEdge(boat.x, boat.z) > -(BOAT.reach + 0.05)) held++;
          }
          if (held < 15) continue;
          boats++;
          const nearest = Math.max(-BOAT.reach, waterEdge(boat.x, boat.z)) + 0.1;
          let s = leaveBoat({ ...aboard(boat), kart: boat }, HARBOUR_WATER, MOORINGS).state;
          while (s.mode !== "parked") {
            s = tickSail(s, s.time + 1 / 30, null, HARBOUR_WATER, MOORINGS).state;
            expect(waterEdge(s.kart.x, s.kart.z), `from ${boat.x.toFixed(1)},${boat.z.toFixed(1)}, at ${s.kart.x.toFixed(1)},${s.kart.z.toFixed(1)}`).toBeLessThan(nearest);
          }
          expect(s.time).toBeLessThan(10);
        }
      }
    }
    expect(boats).toBeGreaterThan(1000);
  }, 60_000);

  it("turns smoothly on its way in, never with a jump", () => {
    let s = leaveBoat(aboard({ x: 20, z: -30, yaw: 2.8 }), HARBOUR_WATER, MOORINGS).state;
    while (s.mode !== "parked") {
      const next = tickSail(s, s.time + STEP, null, HARBOUR_WATER, MOORINGS).state;
      const turn = Math.abs(Math.atan2(Math.sin(next.kart.yaw - s.kart.yaw), Math.cos(next.kart.yaw - s.kart.yaw)));
      expect(turn).toBeLessThan(0.12);
      expect(Math.hypot(next.kart.x - s.kart.x, next.kart.z - s.kart.z)).toBeLessThan(0.25);
      s = next;
    }
  });

  it("glides to a stop while the child's hands are busy, and goes on afterwards", () => {
    const under = run(aboard({ x: 0, z: 0, yaw: Math.PI }), 3, GO).state;
    expect(under.kart.speed).toBeGreaterThan(4);
    const busy = run(under, 4, null).state;
    expect(busy.kart.speed).toBe(0);
    expect(busy.mode).toBe("driving");
    expect(run(busy, 2, GO).state.kart.speed).toBeGreaterThan(3);
  });

  it("does nothing when nobody is in it", () => {
    const waiting = waitingKart(BOAT_HOME, HARBOUR_WATER, 0);
    expect(leaveBoat(waiting, HARBOUR_WATER, MOORINGS)).toEqual({ state: waiting, events: [] });
    expect(tickSail(waiting, 5, GO, HARBOUR_WATER, MOORINGS).state.kart).toEqual(waiting.kart);
  });
});
