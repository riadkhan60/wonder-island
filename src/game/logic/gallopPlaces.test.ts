/**
 * Who comes in where in the Castle Gallop. Whole races with pretend riders take a while, so they are in a file apart from the rules
 * (`gallopRace.test.ts`) and run beside them.
 */
import { describe, expect, it } from "vitest";
import { eager, halting, idle, rideRace, skilled, slow, steady, steerOn } from "@/test/castleGames";
import { courseGround } from "./castleSite";
import { GALLOP, placeNow, tickGallop } from "./gallopRace";
import { IDLE_REINS } from "./pony";

const SEEDS = [3, 17, 58, 104, 221, 390];

describe("the places in the Castle Gallop", () => {
  it("is won by a child who rides well, at whatever place they start", () => {
    for (const round of [1, 2, 3]) {
      const places = SEEDS.slice(0, 4).map((seed) => rideRace(round, seed, skilled).race.place!);
      expect(places.filter((p) => p === 1).length, `round ${round}: ${places}`).toBeGreaterThanOrEqual(3);
      expect(Math.max(...places), `round ${round}: ${places}`).toBeLessThan(4);
    }
  }, 30_000);

  it("is a race for a child who canters, or who holds Go and forgets a jump: near the front, and not always first", () => {
    for (const rider of [eager, steady]) {
      const places = [1, 2, 3].flatMap((round) => SEEDS.slice(0, 4).map((seed) => rideRace(round, seed, rider).race.place!));
      const mean = places.reduce((sum, p) => sum + p, 0) / places.length;
      expect(mean, places.join()).toBeGreaterThan(1.1);
      expect(mean, places.join()).toBeLessThan(4);
      expect(Math.max(...places), places.join()).toBeLessThan(6);
      expect(new Set(places).size, places.join()).toBeGreaterThan(1);
    }
  }, 60_000);

  it("can be won at a tenth of the speed, and standing still half the time, by the third race at the latest", () => {
    for (const [rider, seed] of [[slow, 3], [halting, 17], [halting, 104]] as const) {
      const places = [1, 2, 3].map((round) => rideRace(round, seed + round, rider, { fps: 20 }).race.place!);
      expect(Math.min(...places), `${seed}: ${places}`).toBe(1);
      expect(Math.max(...places), `${seed}: ${places}`).toBeLessThan(6);
    }
  }, 240_000);

  it("never lets the others get far ahead: they wait where they can be seen, and ride on as Milo comes up", () => {
    for (const rider of [slow, halting, idle]) {
      const { furthest } = rideRace(1, 17, rider, { fps: 30, most: 240 });
      expect(furthest).toBeLessThan(GALLOP.wait + 6);
    }
    // Left standing at the start, he sees them all stop up the road, and passes them when he goes on.
    let race = rideRace(1, 17, idle, { fps: 30, most: 60 }).race;
    for (const r of race.riders) {
      expect(r.speed).toBeLessThan(0.05);
      expect(r.leap).toBeNull();
    }
    expect(placeNow(race)).toBe(8);
    let best = 8;
    for (let i = 1; i < 60 * 25; i++) {
      race = tickGallop(race, 60 + i / 60, { ...IDLE_REINS, steer: steerOn(race), throttle: 1 }, courseGround(0)).state;
      best = Math.min(best, placeNow(race));
    }
    expect(best).toBeLessThan(4);
  });
});
