import { describe, expect, it } from "vitest";
import { getWorld } from "@/game/world/worlds";
import { DRIFTING, adriftAt, littleOnesOf, peeping } from "./adrift";
import { GUEST_WORLDS, passengersOf } from "./cast";
import { BOAT, CANOPY, ISLETS, LANDMARKS, boatPlace, isletHeight, seaSky } from "./sea";

const AWAKE = seaSky({ asleep: () => false, boat: () => true });
const away = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
const each = (look: (islet: (typeof ISLETS)[number], i: number, time: number, name: string) => void) => {
  for (const islet of ISLETS) {
    for (let i = 0; i < littleOnesOf(islet.world).length; i++) {
      for (let time = 0; time < 60; time += 1.7) look(islet, i, time, `${islet.world} ${i} at ${time.toFixed(1)}`);
    }
  }
};

describe("the little ones on their puffs of cloud", () => {
  it("are all the little ones of the island, three of them or five: as many as Buttercup has cups for", () => {
    for (const world of GUEST_WORLDS) {
      expect(littleOnesOf(world).map((one) => one.id), world).toEqual(getWorld(world).mission.littleOnes.map((one) => one.id));
      expect(littleOnesOf(world), world).toEqual(passengersOf(world).filter((one) => one.kind === "little"));
      expect([3, 5], world).toContain(littleOnesOf(world).length);
    }
  });

  it("drift in six different ways, three islands each, and never the same on two islands one after the other", () => {
    const ways = GUEST_WORLDS.map((world) => DRIFTING[world]);
    expect(new Set(ways).size).toBe(6);
    for (const way of new Set(ways)) expect(ways.filter((one) => one === way), way).toHaveLength(3);
    ways.forEach((way, i) => i > 0 && expect(way, GUEST_WORLDS[i]).not.toBe(ways[i - 1]));
  });

  it("are where she can fly up to them: never lower than she can come, never too high, and near the island", () => {
    each((islet, i, time, name) => {
      const at = adriftAt(islet.world, i, time);
      expect(at.y + 0.6, name).toBeGreaterThan(Math.max(0.8, isletHeight(islet, at.x - islet.x, at.z - islet.z) + 1));
      expect(at.y, name).toBeLessThan(AWAKE.ceiling - 10);
      expect(away(at, islet), name).toBeLessThan(40);
    });
  });

  it("are clear of the cloud that takes everybody aboard, and of whatever is tall, but for those who sit on top of it", () => {
    each((islet, i, time, name) => {
      const at = adriftAt(islet.world, i, time);
      expect(away(at, boatPlace(islet)), name).toBeGreaterThan(BOAT.radius + 2);
      const mark = LANDMARKS[islet.world];
      const beside = away(at, { x: islet.x + mark.x, z: islet.z + mark.z }) - mark.radius;
      expect(beside > 3.4 || at.y > mark.top + 0.5, name).toBe(true);
    });
  });

  it("are never on top of each other", () => {
    for (const { world } of ISLETS) {
      for (let time = 0; time < 40; time += 2.3) {
        const all = littleOnesOf(world).map((_, i) => adriftAt(world, i, time));
        all.forEach((a, i) => all.slice(i + 1).forEach((b) => expect(Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z), world).toBeGreaterThan(6)));
      }
    }
  });

  it("move no faster than a child can follow, and never jump", () => {
    each((islet, i, time, name) => {
      const [a, b] = [adriftAt(islet.world, i, time), adriftAt(islet.world, i, time + 0.05)];
      expect(Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) / 0.05, name).toBeLessThan(4);
    });
  });

  it("some of them skim the water, some sit on the roofs, and some go round and round", () => {
    for (const islet of ISLETS) {
      const at = littleOnesOf(islet.world).map((_, i) => adriftAt(islet.world, i, 5));
      const later = littleOnesOf(islet.world).map((_, i) => adriftAt(islet.world, i, 15));
      switch (DRIFTING[islet.world]) {
        case "skimming":
          for (const one of at) expect(one.y, islet.world).toBeLessThan(4);
          break;
        case "heights":
          expect(Math.max(...at.map((one) => one.y)) - Math.min(...at.map((one) => one.y)), islet.world).toBeGreaterThan(15);
          break;
        case "roofs":
          expect(at.filter((one) => one.y > LANDMARKS[islet.world].top), islet.world).toHaveLength(1);
          break;
        case "roundabout":
          at.forEach((one, i) => expect(away(one, later[i]), islet.world).toBeGreaterThan(15));
          break;
        case "row": {
          // One after another along a straight line.
          const [first, last] = [at[0], at[at.length - 1]];
          const along = away(first, last);
          at.forEach((one, i) => {
            const share = i / (at.length - 1);
            expect(Math.hypot(one.x - (first.x + (last.x - first.x) * share), one.z - (first.z + (last.z - first.z) * share)), islet.world).toBeLessThan(0.5);
          });
          expect(along / (at.length - 1), islet.world).toBeLessThan(11);
          break;
        }
        case "hiding":
          for (const one of at) expect(away(one, islet), islet.world).toBeLessThan(islet.radius);
          break;
      }
    }
  });

  it("who hide among the trees come up for a look around, again and again, and go down again", () => {
    for (const world of GUEST_WORLDS.filter((id) => DRIFTING[id] === "hiding")) {
      // One of them is up at any time, so that there is always somebody to be seen.
      for (let t = 0; t < 30; t += 0.1) expect(Math.max(...littleOnesOf(world).map((_, i) => peeping(world, i, t))), `${world} at ${t}`).toBeGreaterThan(0.5);
      const islet = ISLETS.find((one) => one.world === world)!;
      littleOnesOf(world).forEach((_, i) => {
        const seen = Array.from({ length: 200 }, (_, k) => peeping(world, i, k / 10));
        expect(Math.min(...seen), world).toBe(0);
        expect(Math.max(...seen), world).toBe(1);
        // Up for at least a third of the time.
        expect(seen.filter((up) => up > 0.9).length, world).toBeGreaterThan(66);
        const up = seen.indexOf(1) / 10;
        const at = adriftAt(world, i, up);
        expect(at.y, world).toBeGreaterThan(isletHeight(islet, at.x - islet.x, at.z - islet.z) + CANOPY);
      });
    }
  });
});
