import { describe, expect, it } from "vitest";
import { PLAYER } from "@/game/config/player";
import { BIG_FAN, BRIDGES, CLOUDS, STARS } from "@/game/world/airfield/layout";
import { bridgeDeckHeight } from "@/game/world/props";
import { WORLD_IDS, type World } from "@/game/world/types";
import { getWorld } from "@/game/world/worlds";
import { walkableFromStart } from "@/test/places";
import { AIRFIELD_SKY } from "./airfieldSite";
import { SEA_WIND, airAround, caughtByCloud, cloudUnder, isAloft, shadowFloor } from "./aloft";
import { bounceUp, createLocomotion, jumpOut, stepLocomotion, tuningIn, type Locomotion } from "./locomotion";

const DT = 1 / 60;
const world = getWorld("airfield");
const tuning = tuningIn(world);
const sea = world.config.seaLevel;

type At = { x: number; y: number; z: number };
type Hands = (time: number, at: At) => { x: number; z: number };
const NONE: Hands = () => ({ x: 0, z: 0 });
const towards = (to: { x: number; z: number }): Hands => (_, at) => {
  const away = Math.hypot(to.x - at.x, to.z - at.z);
  return away < 0.2 ? { x: 0, z: 0 } : { x: (to.x - at.x) / away, z: (to.z - at.z) / away };
};

/** Milo by the rules alone, on the bare ground and the clouds: what stands about does not stop him here. */
function go(from: At, seconds: number, hands: Hands, begin: (state: Locomotion) => void = () => {}, look: (at: At, state: Locomotion, time: number) => boolean | void = () => {}) {
  const state = createLocomotion(0);
  begin(state);
  let at = { ...from };
  let grounded = !state.chute && !state.jumping;
  let opened = 0;
  let lifted = 0;
  let time = 0;
  while (time < seconds) {
    const { x: moveX, z: moveZ } = hands(time, at);
    const step = stepLocomotion(
      state,
      { moveX, moveZ, run: true, jump: false, grounded, inWater: false, height: at.y, air: airAround(world, at, state.chute) },
      DT,
      tuning,
    );
    if (step.opened) opened++;
    if (step.lifted) lifted++;
    const next = { x: at.x + step.dx, y: at.y + step.dy, z: at.z + step.dz };
    const cloud = caughtByCloud(CLOUDS, at.y, next);
    const ground = Math.max(world.supportHeight(next.x, next.z), state.chute ? sea : -Infinity);
    grounded = false;
    if (state.vy <= 0 && cloud !== null) {
      next.y = cloud;
      grounded = true;
    } else if (next.y <= ground) {
      next.y = ground;
      grounded = true;
    }
    at = next;
    time += DT;
    if (look(at, state, time) === true) break;
  }
  return { at, state, opened, lifted, time, grounded };
}

describe("the soft shadow under him", () => {
  it("lies on the cloud he stands on or is over, and on the ground when he is under it or beside it", () => {
    for (const cloud of CLOUDS) {
      expect(shadowFloor(world, { x: cloud.x + 1, y: cloud.y, z: cloud.z })).toEqual({ y: cloud.y, level: true });
      expect(shadowFloor(world, { x: cloud.x, y: cloud.y + 3, z: cloud.z - 2 })).toEqual({ y: cloud.y, level: true });
      const under = { x: cloud.x, y: 3, z: cloud.z };
      expect(shadowFloor(world, under)).toEqual({ y: world.groundHeight(under.x, under.z), level: false });
      const beside = { x: cloud.x - cloud.radius - 0.2, y: cloud.y, z: cloud.z };
      expect(shadowFloor(world, beside)).toEqual({ y: world.groundHeight(beside.x, beside.z), level: false });
    }
  });

  it("lies on a deck, a step or a lawn that is laid on the ground when he is up there, and on the ground when he is under it", () => {
    const pier = BRIDGES.find((bridge) => bridge.id === "airfield-pier")!;
    const deck = bridgeDeckHeight(pier, 0);
    expect(shadowFloor(world, { x: pier.x, y: deck, z: pier.z })).toEqual({ y: world.propHeight(pier.x, pier.z), level: true });
    expect(shadowFloor(world, { x: pier.x, y: deck - 1.2, z: pier.z })).toEqual({ y: world.groundHeight(pier.x, pier.z), level: false });
    expect(shadowFloor(world, { x: BIG_FAN.x, y: BIG_FAN.y + 0.12, z: BIG_FAN.z }).level).toBe(true);
  });
});

describe("the clouds", () => {
  it("hold whoever comes down on them, and let him up through them from below", () => {
    for (const cloud of CLOUDS) {
      const on = { x: cloud.x + 1, z: cloud.z - 1 };
      expect(caughtByCloud(CLOUDS, cloud.y + 0.1, { ...on, y: cloud.y - 0.05 }), cloud.id).toBe(cloud.y);
      // Standing on it he stays on it, step for step.
      expect(caughtByCloud(CLOUDS, cloud.y, { ...on, y: cloud.y - 0.004 }), cloud.id).toBe(cloud.y);
      expect(caughtByCloud(CLOUDS, cloud.y - 0.6, { ...on, y: cloud.y - 0.5 }), cloud.id).toBeNull();
      expect(caughtByCloud(CLOUDS, cloud.y - 0.2, { ...on, y: cloud.y + 0.1 }), cloud.id).toBeNull();
      expect(caughtByCloud(CLOUDS, cloud.y + 1, { ...on, y: cloud.y + 0.9 }), cloud.id).toBeNull();
      // Beside it there is only air.
      expect(caughtByCloud(CLOUDS, cloud.y + 0.1, { x: cloud.x + cloud.radius + 0.4, y: cloud.y - 0.1, z: cloud.z }), cloud.id).toBeNull();
      expect(cloudUnder(CLOUDS, { ...on, y: cloud.y + 3 }), cloud.id).toBe(cloud);
      expect(cloudUnder(CLOUDS, { ...on, y: cloud.y - 0.5 }), cloud.id).not.toBe(cloud);
    }
    // Of two, one over the other, it is the upper one he would come down on, if he is not under it already.
    const [low, high] = [5, 9].map((y) => ({ ...CLOUDS[0], y }));
    for (const both of [[low, high], [high, low]]) {
      expect(cloudUnder(both, { ...low, y: 12 })).toBe(high);
      expect(cloudUnder(both, { ...low, y: 7 })).toBe(low);
    }
    expect(caughtByCloud(undefined, 3, { x: 0, y: 2, z: 0 })).toBeNull();
    expect(cloudUnder(undefined, { x: 0, y: 2, z: 0 })).toBeNull();
  });

  it("are something to stand on as good as the ground: no parachute on one, whether he stands, walks or hops", () => {
    for (const cloud of CLOUDS) {
      const start = { x: cloud.x, y: cloud.y, z: cloud.z };
      const still = go(start, 1, NONE);
      expect(still.at).toEqual(start);
      const hop = go(start, 1, NONE, (state) => bounceUp(state, PLAYER.jumpSpeed));
      expect(hop.at.y).toBe(cloud.y);
      expect(hop.opened + still.opened).toBe(0);
    }
  });

  it("let him step off to any side: his parachute opens, and he comes down softly on the ground or on a cloud further down", () => {
    for (const cloud of CLOUDS) {
      for (let i = 0; i < 16; i++) {
        const angle = (i / 16) * Math.PI * 2;
        const out = { x: Math.cos(angle), z: Math.sin(angle) };
        let hardest = 0;
        let blown = false;
        const down = go({ x: cloud.x, y: cloud.y, z: cloud.z }, 30, (t) => (t < 1.2 ? out : { x: 0, z: 0 }), undefined, (at, state) => {
          if (state.chute) hardest = Math.max(hardest, -state.vy);
          if (Math.hypot(at.x - BIG_FAN.x, at.z - BIG_FAN.z) < BIG_FAN.radius) blown = true;
          // Back in the fan's wind he is carried up again: that is another way.
          return at.y < cloud.y - 1 && at.y <= Math.max(world.supportHeight(at.x, at.z), sea) + 1e-9;
        });
        const lifted = Math.hypot(down.at.x - BIG_FAN.x, down.at.z - BIG_FAN.z) < BIG_FAN.radius + 0.5;
        const caught = CLOUDS.some((c) => c.y === down.at.y);
        if (lifted || caught) continue;
        expect(down.opened, `${cloud.id} ${i}`).toBe(1);
        // By itself, unless he has gone right through the wind of the fan on his way.
        if (!blown) expect(down.lifted, `${cloud.id} ${i}`).toBe(0);
        expect(down.time, `${cloud.id} ${i}`).toBeLessThan(15);
        expect(-down.state.vy, `${cloud.id} ${i}`).toBeLessThan(PLAYER.chuteFall + 0.1);
        expect(hardest, `${cloud.id} ${i}`).toBeLessThan(7);
      }
    }
  });
});

describe("the Big Fan", () => {
  const on = { x: BIG_FAN.x, y: BIG_FAN.y, z: BIG_FAN.z };

  it("carries whoever stands on it up past every cloud, and holds him there as long as he likes", () => {
    const up = go(on, 12, NONE);
    expect(up.at.y).toBeCloseTo(BIG_FAN.top, 1);
    expect(up.at.y).toBeGreaterThan(Math.max(...CLOUDS.map((c) => c.y)) + 1);
    expect([up.at.x, up.at.z]).toEqual([on.x, on.z]);
    expect(up.opened).toBe(1);
    // It is told that the wind has opened it, so that the wind can be heard.
    expect(up.lifted).toBe(1);
    // It is no long way up: a small child does not wait.
    let there = 0;
    go(on, 12, NONE, undefined, (at, _, time) => {
      if (at.y < BIG_FAN.top - 1) return;
      there = time;
      return true;
    });
    expect(there).toBeGreaterThan(3);
    expect(there).toBeLessThan(6);
  });

  it("blows straight up over itself and nowhere else", () => {
    expect(airAround(world, on, false).upTo).toBeCloseTo(BIG_FAN.top - BIG_FAN.y, 9);
    expect(airAround(world, { ...on, x: on.x + BIG_FAN.radius - 0.1 }, false).upTo).toBeDefined();
    expect(airAround(world, { ...on, x: on.x + BIG_FAN.radius + 0.1 }, false).upTo).toBeUndefined();
    expect(airAround(world, { ...on, y: BIG_FAN.top + 4 }, false).upTo).toBeUndefined();
  });

  it("brings him to each of the clouds: from the top of the wind he steers to the one he wants", () => {
    for (const cloud of CLOUDS) {
      const to = go({ ...on, y: BIG_FAN.top }, 20, towards(cloud), (state) => jumpOut(state, { vx: 0, vy: 0, vz: 0 }), (at) => at.y === cloud.y);
      expect(to.at.y, cloud.id).toBe(cloud.y);
      expect(Math.hypot(to.at.x - cloud.x, to.at.z - cloud.z), cloud.id).toBeLessThanOrEqual(cloud.radius);
    }
  });

  it("brings him to a cloud on the way up as well, once he is over it", () => {
    for (const cloud of CLOUDS) {
      const to = go(on, 20, (time, at) => (at.y > cloud.y + 0.5 ? towards(cloud)(time, at) : { x: 0, z: 0 }), undefined, (at) => at.y === cloud.y);
      expect(to.at.y, cloud.id).toBe(cloud.y);
    }
  });

  it("holds the star of the highest cloud where it can be reached standing on it", () => {
    const star = STARS.find((s) => s.ride === "fan")!;
    const cloud = CLOUDS[2];
    expect(Math.hypot(star.x - cloud.x, star.z - cloud.z)).toBeLessThan(cloud.radius);
    expect(Math.abs(star.y - (cloud.y + PLAYER.centerHeight))).toBeLessThan(PLAYER.collectRadius);
  });

  it("lets a child who only runs across it out on the other side again, after a hop", () => {
    const across = go({ x: on.x - BIG_FAN.radius, y: on.y, z: on.z }, 6, (time) => (time < 1.4 ? { x: 1, z: 0 } : { x: 0, z: 0 }));
    expect(across.at.x).toBeGreaterThan(on.x + BIG_FAN.radius);
    expect(across.grounded).toBe(true);
  });
});

describe("whether Milo is up in the air", () => {
  const on = (x: number, z: number, above = 0) => ({ x, y: Math.max(world.supportHeight(x, z), sea) + above, z });

  it("is so from a few metres over the ground on, on a cloud, or over the sea; and not on a hop, a deck or a hill", () => {
    const { spawn } = world;
    expect(isAloft(world, on(spawn.x, spawn.z))).toBe(false);
    expect(isAloft(world, on(spawn.x, spawn.z, 2))).toBe(false);
    expect(isAloft(world, on(spawn.x, spawn.z, 4))).toBe(true);
    for (const cloud of CLOUDS) expect(isAloft(world, cloud), cloud.id).toBe(true);
    expect(isAloft(world, on(0, 130, 1))).toBe(false);
    expect(isAloft(world, on(0, 130, 5))).toBe(true);
    // Nor on a hop on a deck, which stands high over the water itself.
    for (const bridge of BRIDGES) {
      for (const hop of [0, 1.4]) expect(isAloft(world, { x: bridge.x, y: bridgeDeckHeight(bridge, 0) + hop, z: bridge.z }), bridge.id).toBe(false);
    }
    expect(Math.max(...BRIDGES.map((bridge) => bridgeDeckHeight(bridge, 0) + 1.4 - Math.max(sea, world.groundHeight(bridge.x, bridge.z))))).toBeGreaterThan(3.2);
    // On the windmill's hill, the highest there is.
    expect(isAloft(world, on(-58, 52))).toBe(false);
  });

  it("is never so in a world that is not for flying high, whatever Milo climbs there", () => {
    for (const id of WORLD_IDS) {
      if (id === "airfield") continue;
      const other = getWorld(id);
      expect(isAloft(other, { x: other.spawn.x, y: 40, z: other.spawn.z }), id).toBe(false);
    }
  });
});

describe("on foot", () => {
  it("opens for no hop and no bounce anywhere on the island", () => {
    const walked = walkableFromStart(world);
    let hops = 0;
    for (let x = -96; x <= 96; x += 6) {
      for (let z = -96; z <= 96; z += 6) {
        if (!walked({ x, z }) || Math.hypot(x - BIG_FAN.x, z - BIG_FAN.z) < 12) continue;
        for (const [mx, mz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const hop = go({ x, y: world.supportHeight(x, z), z }, 1.6, () => ({ x: mx, z: mz }), (state) => bounceUp(state, PLAYER.jumpSpeed));
          expect(hop.opened, `${x}, ${z}`).toBe(0);
          hops++;
        }
      }
    }
    expect(hops).toBeGreaterThan(1500);
    for (const thing of world.bouncers) {
      for (let i = 0; i < 16; i++) {
        const angle = (i / 16) * Math.PI * 2;
        const bounce = go({ x: thing.x, y: thing.y + thing.capHeight, z: thing.z }, 3, () => ({ x: Math.cos(angle), z: Math.sin(angle) }), (state) => bounceUp(state, thing.bounceSpeed), (at) => Math.hypot(at.x - BIG_FAN.x, at.z - BIG_FAN.z) < BIG_FAN.radius);
        expect(bounce.opened, thing.id).toBe(0);
      }
    }
  });

  it("gives nobody a push: the winds blow only for whoever hangs under a parachute", () => {
    for (const at of [{ x: 0, y: 1.6, z: 66 }, { x: 118, y: 0, z: 0 }, { x: 15, y: 1.6, z: 34 }]) expect(airAround(world, at, false)).toMatchObject({ windX: 0, windZ: 0 });
  });

  it("is a world of its own: nowhere else is there a parachute, a cloud to stand on or a fan", () => {
    for (const id of WORLD_IDS) {
      const other = getWorld(id);
      expect(other.chute === true, id).toBe(id === "airfield");
      if (id !== "airfield") expect([other.clouds, other.fans], id).toEqual([undefined, undefined]);
    }
  });
});

describe("the wind from the sea", () => {
  const deep = (x: number, z: number) => world.supportHeight(x, z) <= world.config.deepWaterLimit;
  const walked = walkableFromStart(world);
  /** He can walk home from here: close beside a tree or a rock too, where the grid of what can be walked has no point of its own. */
  const goesHome = (at: { x: number; z: number }) => [-1.2, 0, 1.2].some((dx) => [-1.2, 0, 1.2].some((dz) => walked({ x: at.x + dx, z: at.z + dz })));

  /** Every spot over deep water on a grid, out to where the sky ends. */
  const spots: { x: number; z: number }[] = [];
  for (let x = -160; x <= 160; x += 13) for (let z = -160; z <= 160; z += 13) if (deep(x, z) && Math.hypot(x, z) <= AIRFIELD_SKY.edge) spots.push({ x, z });

  it("brings him to land from wherever he floats down over deep water, and never lets him touch it", () => {
    expect(spots.length).toBeGreaterThan(250);
    let slowest = 0;
    for (const spot of spots) {
      for (const height of [0.8, 12, AIRFIELD_SKY.ceiling]) {
        let lowest = Infinity;
        const ashore = go({ ...spot, y: height }, 60, NONE, (state) => jumpOut(state, { vx: 0, vy: 6, vz: 0 }), (at, state, time) => {
          if (deep(at.x, at.z) && time > 0.4) lowest = Math.min(lowest, at.y);
          return time > 0.5 && !state.chute;
        });
        const where = `${spot.x}, ${spot.z} from ${height}`;
        expect(ashore.state.chute, where).toBe(false);
        expect(goesHome(ashore.at), where).toBe(true);
        expect(lowest, where).toBeGreaterThan(0.9);
        slowest = Math.max(slowest, ashore.time);
      }
    }
    expect(slowest).toBeLessThan(32);
  });

  it("knows the shores before he jumps for the first time: finding them takes a moment that would be seen in the air", () => {
    let asked = 0;
    const fresh: World = { ...world, groundHeight: (x, z) => (asked++, world.groundHeight(x, z)) };
    airAround(fresh, { x: world.spawn.x, y: world.groundHeight(world.spawn.x, world.spawn.z), z: world.spawn.z }, false);
    expect(asked).toBeGreaterThan(5000);
    asked = 0;
    const over = { x: 0, y: 12, z: 140 };
    expect(airAround(fresh, over, true)).toEqual(airAround(world, over, true));
    expect(asked).toBeLessThan(20);
  });

  it("is stronger than a child who steers out to sea, or round and round", () => {
    const ways: Hands[] = [(_, at) => ({ x: at.x / Math.hypot(at.x, at.z), z: at.z / Math.hypot(at.x, at.z) }), (time) => ({ x: Math.cos(time), z: Math.sin(time) }), () => ({ x: 1, z: 0 })];
    for (const [i, spot] of spots.entries()) {
      if (i % 5 !== 0) continue;
      const ashore = go({ ...spot, y: 9 }, 90, ways[i % 3], (state) => jumpOut(state, { vx: 0, vy: 6, vz: 0 }), (_, state, time) => time > 0.5 && !state.chute);
      expect(ashore.state.chute, `${spot.x}, ${spot.z}`).toBe(false);
      expect(goesHome(ashore.at), `${spot.x}, ${spot.z}`).toBe(true);
    }
  });

  it("carries him higher than the railing of any deck he might be blown over", () => {
    for (const deck of BRIDGES) {
      for (let s = -0.5; s <= 0.5; s += 0.1) {
        expect(bridgeDeckHeight(deck, deck.length * s) + 0.9, deck.id).toBeLessThan(sea + SEA_WIND.holds + 0.2);
      }
    }
  });

  it("leaves him to himself high over the lagoon, so that he can float from one continent to the next", () => {
    for (const at of [{ x: 0, y: 14, z: -60 }, { x: -20, y: 14, z: -70 }, { x: 24, y: 14, z: -45 }]) {
      const { windX, windZ } = airAround(world, at, true);
      expect(Math.hypot(windX, windZ), `${at.x}, ${at.z}`).toBeLessThan(1.5);
    }
  });

  it("leaves him to himself high up near a shore too, over water however deep, and blows him home from far out at any height", () => {
    let near = 0;
    for (let i = 0; i < 48; i++) {
      const angle = (i / 48) * Math.PI * 2;
      const at = (out: number) => ({ x: Math.sin(angle) * out, y: 14, z: Math.cos(angle) * out });
      // From out at sea in towards the island, to the last dry spot before the water; from there it is no more than so far to land.
      let shore = 130;
      while (world.groundHeight(at(shore).x, at(shore).z) < 0.4) shore -= 0.5;
      for (let out = shore; out < shore + 7; out += 0.5) {
        const { windX, windZ } = airAround(world, at(out), true);
        if (world.supportHeight(at(out).x, at(out).z) < SEA_WIND.calm - 0.1) near++;
        // What little he feels here comes from something tall close by.
        if (AIRFIELD_SKY.rounds.every((thing) => Math.hypot(thing.x - at(out).x, thing.z - at(out).z) > thing.radius + 1)) expect(Math.hypot(windX, windZ), `${i}, ${out}`).toBeLessThan(0.05);
      }
      const far = airAround(world, at(152), true);
      expect(Math.hypot(far.windX, far.windZ), `${i}`).toBeGreaterThan(6);
      expect(far.windX * Math.sin(angle) + far.windZ * Math.cos(angle), `${i}`).toBeLessThan(-4);
    }
    expect(near).toBeGreaterThan(100);
  });

  it("does not hold him up over dry ground, nor over water he can stand in", () => {
    for (const at of [{ x: 0, y: 3, z: 66 }, { x: 20, y: 6, z: 0 }]) expect(airAround(world, at, true)).toMatchObject({ windX: 0, windZ: 0, upTo: undefined });
  });
});

describe("what stands tall", () => {
  const tall = AIRFIELD_SKY.rounds.filter((thing) => thing.top - world.groundHeight(thing.x, thing.z) >= 3);

  it("is never come down through: the air slides him off a tower, a tree, the balloon", () => {
    // What stands by itself, that is: in the middle of a wood he comes down between the crowns as well as he can.
    const alone = tall.filter((thing) => tall.every((other) => other === thing || Math.hypot(other.x - thing.x, other.z - thing.z) > thing.radius + other.radius + 1.6));
    expect(alone.length).toBeGreaterThan(8);
    for (const thing of alone) {
      for (const [dx, dz] of [[0, 0], [0.4, 0], [-0.5, 0.3], [0, -0.7]]) {
        let deepest = 0;
        const start = { x: thing.x + dx * thing.radius, y: thing.top + 7, z: thing.z + dz * thing.radius };
        const down = go(start, 30, NONE, (state) => jumpOut(state, { vx: 0, vy: 0, vz: 0 }), (at, state, time) => {
          if (at.y < thing.top) deepest = Math.max(deepest, thing.radius - Math.hypot(at.x - thing.x, at.z - thing.z));
          return time > 0.5 && !state.chute;
        });
        expect(down.state.chute).toBe(false);
        expect(deepest, `at ${thing.x.toFixed(0)}, ${thing.z.toFixed(0)}`).toBeLessThan(0.3);
      }
    }
  });

  it("holds nobody up in the end, wherever he steers", () => {
    for (const thing of tall) {
      const down = go({ x: thing.x + 3, y: thing.top + 5, z: thing.z }, 40, towards(thing), (state) => jumpOut(state, { vx: 0, vy: 0, vz: 0 }), (_, state, time) => time > 0.5 && !state.chute);
      expect(down.state.chute, `at ${thing.x.toFixed(0)}, ${thing.z.toFixed(0)}`).toBe(false);
    }
  });
});
