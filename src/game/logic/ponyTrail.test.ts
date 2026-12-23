import { describe, expect, it } from "vitest";
import { wrapYaw } from "./kart";
import { IDLE_REINS, PONY, standingPony, stepPony, type PonyWorld } from "./pony";
import { comesOut, follow, headFor, scout, straightOn, trailTo, trailToRoad } from "./ponyTrail";

type Spot = { x: number; z: number };

/** Flat ground with walls on it, from one place to another, reaching so far to either side, and deep water where `wet` says so. It counts how often it is asked how deep the ground is. */
function field(walls: readonly [number, number, number, number][], wet: (x: number, z: number) => boolean = () => false, reach = 0.4) {
  const asked = { ground: 0 };
  const obstacles = walls.flatMap(([ax, az, bx, bz]) => {
    const pieces = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / 0.5));
    return Array.from({ length: pieces + 1 }, (_, i) => ({ x: ax + ((bx - ax) * i) / pieces, z: az + ((bz - az) * i) / pieces, reach }));
  });
  const world: PonyWorld = {
    support: () => 0,
    ground: (x, z) => {
      asked.ground++;
      return wet(x, z) || Math.hypot(x, z) > 60 ? -2 : 0;
    },
    deepWater: -0.75,
    surface: () => "road",
    obstacles,
    hurdles: [],
  };
  return { world, asked };
}

/** Rides after the trail at an easy canter. How long it took to come within `near` of the spot, and how often she ran into something; or null if she never came. */
function ride(world: PonyWorld, from: Spot, spot: Spot, { yaw = 0, near = 1.5, most = 60 } = {}): { took: number; bumps: number } | null {
  const trail = trailTo(world, spot);
  let pony = standingPony({ ...from, yaw }, world);
  let bumps = 0;
  for (let t = 0; t < most; t += 1 / 30) {
    const { kart } = pony;
    if (Math.hypot(kart.x - spot.x, kart.z - spot.z) < near) return { took: t, bumps };
    const to = headFor(trail, kart);
    const turn = wrapYaw(Math.atan2(to.x - kart.x, to.z - kart.z) - kart.yaw);
    const step = stepPony(pony, { ...IDLE_REINS, throttle: 0.5, steer: Math.max(-1, Math.min(1, -turn * 2.6)) }, 1 / 30, world);
    pony = step.pony;
    bumps += step.events.filter((e) => e.type === "bump" || e.type === "shy").length;
  }
  return null;
}

/** A house with one door, in its north side. */
const HOUSE: [number, number, number, number][] = [
  [-8, -8, -1.6, -8],
  [1.6, -8, 8, -8],
  [8, -8, 8, 8],
  [8, 8, -8, 8],
  [-8, 8, -8, -8],
];

describe("the way for a pony", () => {
  it("is straight on when nothing stands in between, however far off the spot is", () => {
    const { world } = field([[-3, 5, 3, 5]]);
    const spot = { x: 40, z: -30 };
    expect(headFor(trailTo(world, spot), { x: 0, z: 0 })).toEqual(spot);
    // A pony who is there already is pointed at it still.
    expect(headFor(trailTo(world, spot), spot)).toEqual(spot);
  });

  it("goes round a wall, whichever way is shorter", () => {
    const { world } = field([[-6, 5, 14, 5]]);
    const spot = { x: 0, z: 12 };
    const to = headFor(trailTo(world, spot), { x: 0, z: 0 });
    expect(to.x).toBeLessThan(-6);
    expect(ride(world, { x: 0, z: 0 }, spot)).toMatchObject({ bumps: 0 });
    const other = headFor(trailTo(world, { x: 9, z: 12 }), { x: 9, z: 0 });
    expect(other.x).toBeGreaterThan(14);
  });

  it("goes round a post, whichever way she comes and wherever in a square it stands", () => {
    for (const [x, z] of [[0, 0], [0.5, 0.5], [0, 0.5], [0.3, 0.1], [-0.2, 0.45]]) {
      const { world } = field([[x, z, x, z]]);
      for (let i = 0; i < 8; i++) {
        const [outX, outZ] = [6 * Math.sin((i * Math.PI) / 4), 6 * Math.cos((i * Math.PI) / 4)];
        const rode = ride(world, { x: x + outX, z: z + outZ }, { x: x - outX, z: z - outZ }, { yaw: 1, most: 12 });
        expect(rode, `a post at ${x}, ${z}, from ${outX.toFixed(1)}, ${outZ.toFixed(1)}`).toMatchObject({ bumps: 0 });
      }
    }
  });

  it("goes round a thin fence, and not up to it, to a spot that is close by on the other side", () => {
    const { world } = field([[-9, 0, 9, 0]], undefined, 0.15);
    for (let x = -8; x <= 8; x += 0.9) for (const gap of [0.15 + PONY.radius, 1.1]) {
      const rode = ride(world, { x, z: gap }, { x, z: -3 }, { most: 30 });
      expect(rode, `from ${x.toFixed(1)}, ${gap}`).not.toBeNull();
    }
  });

  it("leads out of a house by its only door and into it again, without a bump on the way", () => {
    const { world } = field(HOUSE);
    for (const inside of [{ x: 0, z: 0 }, { x: -6, z: 6 }, { x: 6, z: -6 }, { x: 5, z: 5 }]) {
      for (const outside of [{ x: 0, z: 14 }, { x: -15, z: 0 }, { x: 20, z: 3 }, { x: 0, z: -20 }]) {
        for (const yaw of [0, 2.5]) {
          expect(ride(world, inside, outside, { yaw }), JSON.stringify([inside, outside])).not.toBeNull();
          expect(ride(world, outside, inside, { yaw }), JSON.stringify([outside, inside])).not.toBeNull();
        }
      }
    }
    expect(ride(world, { x: 0, z: 0 }, { x: 0, z: 14 }, { yaw: Math.PI })!.bumps).toBe(0);
  });

  it("goes round deep water and over the only bridge", () => {
    // A river from west to east, four metres wide, with a bridge at x = 20 that is just wide enough.
    const { world } = field([[18, 3, 18, 9], [22, 3, 22, 9]], (x, z) => z > 4 && z < 8 && (x < 18 || x > 22));
    const spot = { x: 0, z: 15 };
    const crossed = ride(world, { x: 0, z: -3 }, spot);
    expect(crossed).not.toBeNull();
    expect(crossed!.took).toBeGreaterThan(40 / PONY.tops.gallop / 0.5);
  });

  it("ends beside a spot that is something solid", () => {
    const { world } = field([[0, 20, 0, 20], [-5, 10, 5, 10]]);
    const trail = trailTo(world, { x: 0, z: 20 });
    expect(headFor(trail, { x: 0, z: 14 })).toEqual({ x: 0, z: 20 });
    expect(ride(world, { x: 0, z: 0 }, { x: 0, z: 20 }, { near: 2.2 })).not.toBeNull();
  });

  it("brings one away who is pressed against a wall, and one in a corner", () => {
    const { world } = field(HOUSE);
    const room = 0.4 + PONY.radius;
    for (const from of [{ x: 0, z: 8 - room }, { x: -8 + room, z: 8 - room }, { x: 8 - room, z: 0 }, { x: 0, z: 8 + room }]) {
      expect(ride(world, from, { x: 3, z: 20 }), JSON.stringify(from)).not.toBeNull();
      expect(ride(world, from, { x: 0, z: -14 }), JSON.stringify(from)).not.toBeNull();
    }
  });

  it("points straight at a spot that no way leads to", () => {
    const { world } = field(HOUSE.map(([ax, az, bx, bz]) => (az === -8 && bz === -8 ? [-8, -8, 8, -8] : [ax, az, bx, bz])));
    const spot = { x: 0, z: 0 };
    expect(headFor(trailTo(world, spot), { x: 0, z: 20 })).toEqual(spot);
    // And from out in the deep water, where she never is.
    expect(headFor(trailTo(world, { x: 20, z: 20 }), { x: 80, z: 0 })).toEqual({ x: 20, z: 20 });
  });

  it("is looked for a little at a time, and no further than it has to be", () => {
    const { world, asked } = field([[-6, 5, 6, 5]]);
    const trail = trailTo(world, { x: 0, z: 9 });
    const from = { x: 0, z: 0 };
    let goes = 0;
    while (!scout(trail, from, 20)) {
      goes++;
      expect(asked.ground).toBeLessThan(200 + goes * 200);
    }
    expect(goes).toBeGreaterThan(3);
    // It went only as far as she is: not over the whole of a wide island.
    expect(asked.ground).toBeLessThan(1200);
    const had = asked.ground;
    expect(headFor(trail, from).x).not.toBe(0);
    expect(asked.ground - had).toBeLessThan(60);
    // The same spot again is the same trail, with all that is known of it.
    expect(trailTo(world, { x: 0, z: 9 })).toBe(trail);
    expect(scout(trail, from, 1)).toBe(true);
  });
});

describe("the way to a road", () => {
  /** A road from west to east, far to the north; and a long wall before it, open only at its east end. */
  const ROAD = Array.from({ length: 101 }, (_, i) => ({ x: i - 50, z: 12 }));
  const WALL: [number, number, number, number][] = [[-40, 6, 20, 6]];

  it("leads to wherever on it is nearest by riding, which is not always the nearest place of it", () => {
    const { world } = field(WALL);
    const trail = trailToRoad(world, ROAD);
    // From in front of the wall it goes round the end that is nearer, and comes out there.
    for (const [x, side] of [[10, 1], [-30, -1]]) {
      expect(scout(trail, { x, z: 0 })).toBe(true);
      const to = follow(trail, { x, z: 0 })!;
      expect(Math.sign(to.x - x), `from ${x}`).toBe(side);
      // The middle of a square that the road goes through.
      const out = comesOut(trail, { x, z: 0 })!;
      expect(Math.abs(out.z - 12)).toBeLessThanOrEqual(0.5);
      expect(side * (out.x - (side > 0 ? 20 : -40)), `from ${x}`).toBeGreaterThan(0);
    }
    // With nothing in between it is the place straight on.
    const open = follow(trail, { x: 35, z: 0 })!;
    expect(Math.abs(open.z - 12)).toBeLessThanOrEqual(0.5);
    expect(Math.abs(open.x - 35)).toBeLessThan(2);
  });

  it("says nothing of a way that has not been found yet, nor where there is none", () => {
    const { world } = field(WALL);
    const trail = trailToRoad(world, ROAD);
    const from = { x: 0, z: 0 };
    expect(follow(trail, from)).toBeNull();
    expect(comesOut(trail, from)).toBeNull();
    while (!scout(trail, from, 200)) expect(follow(trail, from)).toBeNull();
    expect(follow(trail, from)).not.toBeNull();
    // Shut in on every side.
    const shut = field([[-3, -3, 3, -3], [3, -3, 3, 3], [3, 3, -3, 3], [-3, 3, -3, -3]]).world;
    const none = trailToRoad(shut, ROAD);
    expect(scout(none, from)).toBe(true);
    expect(follow(none, from)).toBeNull();
  });

  it("is looked for once, however often it is asked for, and whatever other ways are asked for in between", () => {
    const { world, asked } = field(WALL);
    scout(trailToRoad(world, ROAD), { x: 0, z: 0 });
    const known = asked.ground;
    for (let i = 0; i < 9; i++) trailTo(world, { x: 30 + i, z: 20 });
    const after = asked.ground;
    expect(scout(trailToRoad(world, ROAD), { x: 0, z: 0 }, 0)).toBe(true);
    expect(asked.ground).toBe(after);
    expect(known).toBeGreaterThan(500);
  });

  it("knows what can be ridden to straight on", () => {
    const { world } = field(WALL);
    expect(straightOn(world, { x: 0, z: 0 }, { x: 0, z: 12 })).toBe(false);
    expect(straightOn(world, { x: 0, z: 0 }, { x: 20, z: 0 })).toBe(true);
    expect(straightOn(world, { x: 35, z: 0 }, { x: 35, z: 12 })).toBe(true);
  });
});
