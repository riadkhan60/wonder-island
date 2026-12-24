import { describe, expect, it } from "vitest";
import { CUB_BED } from "@/game/world/peaks/layout";
import { NEST } from "@/game/world/valley/layout";
import { WORLD_IDS } from "@/game/world/types";
import { getWorld } from "@/game/world/worlds";
import { cloudSpot, FLOAT_ABOVE, following, glideDown, restingSpot, ridesAlong, sailingSpot, sailOn, swimHeight, waitingSpot, type Following, type Sailor } from "./family";

/** Where every little one of a world ends up once its family is back together. */
function spotsOf(id: (typeof WORLD_IDS)[number]) {
  const world = getWorld(id);
  const grownUp = world.npc(world.mission.host);
  return { world, grownUp, spots: world.mission.littleOnes.map((_, i) => restingSpot(world.mission, grownUp, i)) };
}

describe("where the little ones settle once the family is back together", () => {
  it("gives every little one a place of its own, in every world", () => {
    for (const id of WORLD_IDS) {
      const { spots } = spotsOf(id);
      for (let a = 0; a < spots.length; a++) {
        for (let b = a + 1; b < spots.length; b++) {
          expect(Math.hypot(spots[a].x - spots[b].x, spots[a].z - spots[b].z), `${id}: ${a} and ${b}`).toBeGreaterThan(0.7);
        }
      }
    }
  });

  it("gathers them beside their grown-up, close but not underfoot, where there are no beds", () => {
    for (const id of ["forest", "snow", "beach", "meadow"] as const) {
      const { world, grownUp, spots } = spotsOf(id);
      expect(world.mission.beds, id).toBeUndefined();
      for (const spot of spots) {
        const away = Math.hypot(spot.x - grownUp.x, spot.z - grownUp.z);
        expect(away, id).toBeGreaterThan(0.9);
        expect(away, id).toBeLessThan(2);
      }
    }
  });

  it("stands the first three where they have always stood", () => {
    const { grownUp, spots } = spotsOf("forest");
    expect(spots[0]).toEqual({ x: grownUp.x - 1.25, z: grownUp.z + 0.75 });
    expect(spots[1]).toEqual({ x: grownUp.x - 0.2, z: grownUp.z + 1.5 });
    expect(spots[2]).toEqual({ x: grownUp.x + 1.05, z: grownUp.z + 1.1 });
  });

  it("tucks Tessa's five little ones into her nest", () => {
    const { spots } = spotsOf("valley");
    expect(spots).toHaveLength(5);
    for (const spot of spots) expect(Math.hypot(spot.x - NEST.x, spot.z - NEST.z)).toBeLessThan(NEST.radius - 0.4);
  });

  it("curls Ruby's five cubs up on their bed of leaves", () => {
    const { spots } = spotsOf("peaks");
    expect(spots).toHaveLength(5);
    for (const spot of spots) expect(Math.hypot(spot.x - CUB_BED.x, spot.z - CUB_BED.z)).toBeLessThan(CUB_BED.radius - 0.4);
  });
});

describe("where the little ones who come along wait while Milo is busy at a place of his own", () => {
  it("is a row that begins at the place they were given, and leaves each of them its room", () => {
    const row = Array.from({ length: 5 }, (_, i) => waitingSpot({ x: 10, y: 1, z: -4, row: { x: 0, z: -1 } }, i)!);
    expect(row[0]).toEqual({ x: 10, z: -4 });
    for (let i = 1; i < row.length; i++) {
      expect(row[i].x).toBe(10);
      expect(row[i - 1].z - row[i].z).toBeGreaterThan(0.7);
      expect(row[i - 1].z - row[i].z).toBeLessThan(1.1);
    }
  });

  it("is up to them where they wait for him to come back from a ride: one behind the other, as they came", () => {
    expect(waitingSpot({ x: 10, y: 1, z: -4 }, 0)).toBeNull();
    expect(waitingSpot(null, 2)).toBeNull();
  });
});

describe("how high a little one swims, in a world under the sea", () => {
  it("floats one that follows no one just above the floor", () => {
    expect(swimHeight(2, null, 14)).toBeCloseTo(2 + FLOAT_ABOVE);
    // Clear of the sand, but close enough to look settled.
    expect(FLOAT_ABOVE).toBeGreaterThan(0.1);
    expect(FLOAT_ABOVE).toBeLessThan(0.6);
  });

  it("swims level with whoever it follows when they swim up", () => {
    expect(swimHeight(1, 6.5, 14)).toBeCloseTo(6.5);
    expect(swimHeight(1, 12, 14)).toBeCloseTo(12);
  });

  it("never sinks into the floor when whoever it follows is lower down", () => {
    expect(swimHeight(3, 1, 14)).toBeCloseTo(3 + FLOAT_ABOVE);
    expect(swimHeight(3, 3.1, 14)).toBeCloseTo(3 + FLOAT_ABOVE);
  });

  it("never swims higher than Milo can", () => {
    expect(swimHeight(1, 20, 14)).toBeCloseTo(14);
  });
});

describe("who rides along, in a race or with Milo", () => {
  it("is every little one that is home, in any world where everyone races", () => {
    expect(ridesAlong("home", { racing: true, foundRide: false })).toBe(true);
    expect(ridesAlong("home", { racing: true, foundRide: true })).toBe(true);
    expect(ridesAlong("following", { racing: true, foundRide: false })).toBe(false);
  });

  it("is also one that has been found, where the race says so, and never one that still waits to be found", () => {
    expect(ridesAlong("following", { racing: true, foundRide: true })).toBe(true);
    expect(ridesAlong("hiding", { racing: true, foundRide: true })).toBe(false);
  });

  it("is, without a race, only one that has been found and that Milo takes along on his own ride", () => {
    expect(ridesAlong("following", { racing: false, foundRide: true })).toBe(true);
    for (const mode of ["home", "hiding"] as const) expect(ridesAlong(mode, { racing: false, foundRide: true })).toBe(false);
    for (const mode of ["home", "following", "hiding"] as const) expect(ridesAlong(mode, { racing: false, foundRide: false })).toBe(false);
  });
});

describe("how the little gliders come along when Milo is up in the air", () => {
  const { mission } = getWorld("airfield");

  const airfield = getWorld("airfield");
  const ground = airfield.supportHeight(0, 30);
  /** How they come along as he is so high over the grass one time after another. */
  const over = (...heights: number[]) => heights.reduce<Following[]>((all, high) => [...all, following(airfield, { x: 0, y: ground + high, z: 30 }, all[all.length - 1] ?? "walk")], []);

  it("sail behind him while he is up in the air, in a world where he floats under a parachute, and nowhere else", () => {
    // Not for a hop. And once they sail they go on till he is nearly down, or they would land and start all the time as he flies low.
    expect(over(0, 1.6, 6, 2.5, 1.6, 0.55, 1.6)).toEqual(["walk", "walk", "sail", "sail", "sail", "walk", "walk"]);
    for (const id of WORLD_IDS) if (!getWorld(id).chute) expect(following(getWorld(id), { x: 0, y: 60, z: 0 }, "walk"), id).toBe("walk");
  });

  it("sit round him on a cloud he stands on, stay there while he hops, and are off again when he steps off it", () => {
    const cloud = airfield.clouds![1];
    const at = (up: number, out = 0) => ({ x: cloud.x + out, y: cloud.y + up, z: cloud.z });
    expect(following(airfield, at(4), "sail")).toBe("sail");
    expect(following(airfield, at(0), "sail")).toBe(cloud);
    expect(following(airfield, at(1.8), cloud)).toBe(cloud);
    expect(following(airfield, at(-0.5, cloud.radius + 0.3), cloud)).toBe("sail");
    // Wherever he goes on it, right to where each of them sits.
    const seats = mission.littleOnes.map((_, i) => cloudSpot(cloud, i, { x: cloud.x, z: cloud.z }));
    const walks = [[0, 0], [1.4, 0.6], [-2.6, 0], [0.3, 2.8], ...seats.flatMap((seat) => [[seat.x - cloud.x, seat.z - cloud.z], [seat.x - cloud.x + 0.3, seat.z - cloud.z - 0.2]])];
    for (const [x, z] of walks) {
      const milo = { x: cloud.x + x, y: cloud.y, z: cloud.z + z };
      const spots = mission.littleOnes.map((_, i) => cloudSpot(cloud, i, milo));
      for (const [i, spot] of spots.entries()) {
        expect(Math.hypot(spot.x - cloud.x, spot.z - cloud.z), `${i} on it`).toBeLessThan(cloud.radius - 0.2);
        expect(Math.hypot(spot.x - milo.x, spot.z - milo.z), `${i} clear of him`).toBeGreaterThan(0.85);
        for (const [j, other] of spots.entries()) if (j > i) expect(Math.hypot(spot.x - other.x, spot.z - other.z), `${i} and ${j}`).toBeGreaterThan(0.8);
      }
    }
  });

  it("each has a place of its own there, in a line that opens out to both sides like geese, clear of him, of his plane and of each other", () => {
    const spots = mission.littleOnes.map((_, i) => sailingSpot(i, { x: 10, y: 20, z: -5, yaw: 0 }));
    for (const [i, spot] of spots.entries()) {
      // Behind him, beside the tail of his plane or further back, and never right behind the propeller's wind.
      expect(spot.z, `${i}`).toBeLessThan(-5 - 1);
      expect(spot.z, `${i}`).toBeGreaterThan(-5 - 7);
      expect(Math.hypot(spot.x - 10, spot.z + 5), `${i}`).toBeGreaterThan(2.6);
      expect(Math.abs(spot.y - 20), `${i}`).toBeLessThan(1.2);
      for (const [j, other] of spots.entries()) if (j > i) expect(Math.hypot(spot.x - other.x, spot.y - other.y, spot.z - other.z), `${i} and ${j}`).toBeGreaterThan(1.1);
    }
    // As many on one side as on the other, but for the odd one.
    const left = spots.filter((spot) => spot.x > 10.2).length;
    const right = spots.filter((spot) => spot.x < 9.8).length;
    expect(Math.abs(left - right)).toBeLessThanOrEqual(1);
    // None of them between him and the camera, which looks at him from behind.
    for (const [i, spot] of spots.entries()) expect(Math.abs(spot.x - 10), `${i}`).toBeGreaterThan(1.5);
  });

  /** Flies all five along behind Milo, from wherever they were, and gives how it came out: how far each is from its place, and what they were like on the way. */
  function flown(speed: number, turning: number, seconds: number, rate: number, from = { behind: 12, down: 5 }) {
    const milo = { x: 0, y: 30, z: 0, yaw: 0.4 };
    const flock: Sailor[] = mission.littleOnes.map((_, i) => ({ x: i * 0.8, y: milo.y - from.down, z: -from.behind, yaw: 0, lean: 0, sails: 0 }));
    const seen = { quickest: 0, lean: [0, 0], off: [] as number[] };
    for (let k = 0; k < seconds * rate; k++) {
      const moved = { x: (Math.sin(milo.yaw) * speed) / rate, y: 0, z: (Math.cos(milo.yaw) * speed) / rate };
      milo.x += moved.x;
      milo.z += moved.z;
      milo.yaw += turning / rate;
      flock.forEach((one, i) => {
        const before = { x: one.x + moved.x, y: one.y, z: one.z + moved.z };
        sailOn(one, { ...sailingSpot(i, milo), yaw: milo.yaw }, moved, 0, 1 / rate);
        seen.quickest = Math.max(seen.quickest, Math.hypot(one.x - before.x, one.y - before.y, one.z - before.z) * rate);
        seen.lean = [Math.min(seen.lean[0], one.lean), Math.max(seen.lean[1], one.lean)];
      });
    }
    seen.off = flock.map((one, i) => {
      const to = sailingSpot(i, milo);
      return Math.hypot(one.x - to.x, one.y - to.y, one.z - to.z);
    });
    return { flock, seen };
  }

  it("catch up with him however fast he flies, stretch out as they go, and then keep to their places", () => {
    for (const speed of [0, 9, 21]) {
      const { flock, seen } = flown(speed, 0, 4, 60);
      expect(Math.max(...seen.off), `${speed}`).toBeLessThan(0.25);
      // Not in one jump.
      expect(seen.quickest).toBeLessThan(16);
      expect(Math.max(...flown(speed, 0, 0.3, 60).seen.off)).toBeGreaterThan(4);
      for (const one of flock) {
        expect(one.sails).toBe(1);
        expect(one.yaw).toBeCloseTo(0.4, 2);
      }
    }
  });

  it("swing round after him in a turn, and lean into it", () => {
    // The yaw goes down as he turns to the right, and what leans to the right leans more than nothing.
    for (const [turning, most] of [[-1.15, 1], [1.15, 0]]) {
      const { flock, seen } = flown(14, turning, 5, 60);
      expect(Math.max(...seen.off)).toBeLessThan(2.6);
      expect(Math.abs(seen.lean[most])).toBeGreaterThan(0.3);
      expect(Math.abs(seen.lean[most])).toBeLessThan(0.75);
      expect(Math.abs(flock[0].lean - seen.lean[most])).toBeLessThan(0.15);
    }
  });

  it("do so at any number of pictures a second", () => {
    const [slow, quick] = [30, 144].map((rate) => flown(14, 0.6, 1.5, rate).flock);
    slow.forEach((one, i) => expect(Math.hypot(one.x - quick[i].x, one.y - quick[i].y, one.z - quick[i].z), `${i}`).toBeLessThan(0.6));
  });

  it("keep out of the hills and the roofs beside him", () => {
    const one: Sailor = { x: 0, y: 6, z: 0, yaw: 0, lean: 0, sails: 1 };
    for (let k = 0; k < 120; k++) sailOn(one, { x: 2, y: 4, z: 0, yaw: 0 }, { x: 0, y: 0, z: 0 }, 5, 1 / 60);
    expect(one.y).toBeGreaterThan(5.3);
  });

  it("glide down softly when he has landed, and are on their feet when they touch the ground", () => {
    const one: Sailor = { x: 0, y: 4, z: 0, yaw: 0, lean: 0.4, sails: 1 };
    let long = 0;
    while (one.y > 1 && long < 5) {
      const was = one.y;
      glideDown(one, 1, 1 / 60);
      expect((was - one.y) * 60).toBeLessThan(6);
      if (one.y > 2.4) expect(one.sails).toBeGreaterThan(0.6);
      long += 1 / 60;
    }
    expect(long).toBeGreaterThan(0.4);
    expect(long).toBeLessThan(2.5);
    expect(one).toEqual({ ...one, y: 1, sails: 0, lean: expect.closeTo(0, 1) });
  });

  it("turns with him", () => {
    const straight = sailingSpot(2, { x: 0, y: 10, z: 0, yaw: 0 });
    const turned = sailingSpot(2, { x: 0, y: 10, z: 0, yaw: Math.PI / 2 });
    // Ahead was +z and is +x now, and his left was +x and is -z now.
    expect(turned.x).toBeCloseTo(straight.z, 9);
    expect(turned.z).toBeCloseTo(-straight.x, 9);
    expect(turned.y).toBe(straight.y);
  });
});
