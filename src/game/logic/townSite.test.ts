import { describe, expect, it } from "vitest";
import { PLAYER } from "@/game/config/player";
import { BRIDGE_RAIL_INSET, bridgeLocal } from "@/game/world/props";
import { WORLD } from "@/game/world/town/config";
import { BRIDGES, RAMP, ROAD_BOLLARDS, ROAD_FENCES, SAND_PILE, SCALE, TRUCK, YARD_PIPES } from "@/game/world/town/layout";
import { CRANE_PLOT, NEW_ROAD, PIPE_YARD, QUARRY, RAMP_RUN, SCALE_YARD, SQUARE, STREAM, STREETS, type LevelRect } from "@/game/world/town/sites";
import { BASE_HEIGHT } from "@/game/world/town/terrain";
import { BRIDGING, along, bridgeGuide, ditchRounds, startBridge, tickBridge, type BridgeState } from "./bridgeBuilder";
import { STACKING, startStack } from "./craneStack";
import { scoopDig, startDig, tickDig } from "./diggerDig";
import { IDLE, KART, parkedKart, stepKart, tooDeep, type Kart, type KartInput, type KartWorld, type Round } from "./kart";
import { PIPING, joined, startPipes } from "./pipeTunnels";
import { CONTROL_SPOTS, TOWN_BRIDGE, TOWN_DIG, TOWN_REST, TOWN_ROADS } from "./townSite";
import { DIGGER } from "./vehicles";

const STEP = 1 / 60;
const GO: KartInput = { steer: 0, throttle: 1, brake: 0 };

type Spot = { x: number; z: number };
type Facing = Spot & { yaw: number };

const apart = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.z - b.z);

/** How far round from straight ahead a place is, seen from a spot facing its way, in radians. */
function offAhead(spot: Facing, place: Spot): number {
  const to = Math.atan2(place.x - spot.x, place.z - spot.z);
  return Math.abs(Math.atan2(Math.sin(to - spot.yaw), Math.cos(to - spot.yaw)));
}

/** How much room there is round a spot before anything the digger can bump into. */
const room = (spot: Spot, things: readonly Round[] = TOWN_ROADS.obstacles) => Math.min(...things.map((thing) => apart(thing, spot) - thing.reach));

const inside = (rect: LevelRect, spot: Spot, margin = 0) =>
  spot.x >= rect.west - margin && spot.x <= rect.east + margin && spot.z >= rect.north - margin && spot.z <= rect.south + margin;

/** Points every half metre from one place to another. */
function between(a: Spot, b: Spot): Spot[] {
  const steps = Math.ceil(apart(a, b) / 0.5);
  return Array.from({ length: steps + 1 }, (_, i) => ({ x: a.x + ((b.x - a.x) * i) / steps, z: a.z + ((b.z - a.z) * i) / steps }));
}

describe("Digger Dig at the quarry", () => {
  it("is played on the town's own ground, with its sand pile and its truck", () => {
    expect(TOWN_DIG.world).toBe(TOWN_ROADS);
    expect([TOWN_DIG.pile.x, TOWN_DIG.pile.z]).toEqual([SAND_PILE.x, SAND_PILE.z]);
    expect([TOWN_DIG.truck.x, TOWN_DIG.truck.z, TOWN_DIG.truck.yaw]).toEqual([TRUCK.x, TRUCK.z, QUARRY.truck.yaw]);
  });

  it("starts the digger in the quarry on level road, clear of everything, turned a little from the pile to the truck's side, and out of reach of both", () => {
    const { start } = TOWN_DIG;
    expect(inside(QUARRY.ground, start)).toBe(true);
    expect(TOWN_ROADS.surface(start.x, start.z)).toBe("road");
    expect(TOWN_ROADS.support(start.x, start.z)).toBeCloseTo(BASE_HEIGHT, 6);
    expect(room(start)).toBeGreaterThan(KART.radius + 0.5);
    // The pile stands beside the cab: near enough to straight ahead for an upright phone, and not behind it.
    expect(offAhead(start, TOWN_DIG.pile)).toBeGreaterThan(0.2);
    expect(offAhead(start, TOWN_DIG.pile)).toBeLessThan(0.3);
    expect(offAhead(start, TOWN_DIG.truck)).toBeLessThan(0.9);
    expect(apart(start, TOWN_DIG.pile)).toBeGreaterThan(TOWN_DIG.pile.reach + 4);
    expect(apart(start, TOWN_DIG.truck)).toBeGreaterThan(TOWN_DIG.truck.reach + 2);
  });

  it("lets the arm reach the pile and the truck from a stop beside each, short of bumping into it", () => {
    for (const [place, solid] of [
      [TOWN_DIG.pile, SAND_PILE],
      [TOWN_DIG.truck, TRUCK],
    ] as const) {
      // Right up against it, the digger's middle is as far from its middle as the two reach together.
      const touching = solid.radius + KART.radius;
      expect(place.reach).toBeGreaterThan(touching + 0.8);
      expect(place.reach).toBeLessThan(touching + 1.8);
    }
  });

  it("leaves a clear way on dry ground from the start to the pile, and from the pile to the truck", () => {
    const itself = (thing: Round, solid: Spot) => apart(thing, solid) < 1e-6;
    const others = TOWN_ROADS.obstacles.filter((thing) => !itself(thing, SAND_PILE) && !itself(thing, TRUCK));
    for (const spot of [...between(TOWN_DIG.start, TOWN_DIG.pile), ...between(TOWN_DIG.pile, TOWN_DIG.truck)]) {
      const where = `${spot.x.toFixed(1)}, ${spot.z.toFixed(1)}`;
      expect(room(spot, others), where).toBeGreaterThan(KART.radius + 0.2);
      expect(TOWN_ROADS.ground(spot.x, spot.z), where).toBeGreaterThan(WORLD.deepWaterLimit);
      expect(TOWN_ROADS.surface(spot.x, spot.z), where).not.toBe("water");
    }
  });

  it("drives the digger from the start to the pile, once turned to it, where it scoops", () => {
    let state = startDig(1, 7, 0, TOWN_DIG);
    state = { ...state, kart: { ...state.kart, yaw: Math.atan2(TOWN_DIG.pile.x - state.kart.x, TOWN_DIG.pile.z - state.kart.z) } };
    for (let now = STEP; apart(state.kart, TOWN_DIG.pile) > TOWN_DIG.pile.reach - 0.3 && now < 15; now += STEP) {
      state = tickDig(state, now, GO, TOWN_DIG).state;
    }
    expect(apart(state.kart, TOWN_DIG.pile)).toBeLessThanOrEqual(TOWN_DIG.pile.reach);
    expect(scoopDig(state, TOWN_DIG).events).toEqual([{ type: "scoop" }]);
  });
});

describe("Bridge Builder on the new road", () => {
  /** How far to the right of the road's middle a place is, looking up the road. */
  const aside = (spot: Spot) => -(spot.x - NEW_ROAD.x) * Math.cos(NEW_ROAD.yaw) + (spot.z - NEW_ROAD.z) * Math.sin(NEW_ROAD.yaw);
  const first = NEW_ROAD.ditches[0];

  it("is played on the town's own ground up the new road, with its three ditches", () => {
    expect(TOWN_BRIDGE.world).toBe(TOWN_ROADS);
    expect(TOWN_BRIDGE.road).toEqual({ x: NEW_ROAD.x, z: NEW_ROAD.z, yaw: NEW_ROAD.yaw, halfWidth: NEW_ROAD.halfWidth });
    expect(TOWN_BRIDGE.ditches).toEqual(NEW_ROAD.ditches);
  });

  it("starts the digger at the foot of the new road on level road, clear of everything, facing up it, well short of the first ditch", () => {
    const { start } = TOWN_BRIDGE;
    expect(TOWN_ROADS.surface(start.x, start.z)).toBe("road");
    expect(TOWN_ROADS.support(start.x, start.z)).toBeCloseTo(BASE_HEIGHT, 6);
    expect(room(start)).toBeGreaterThan(KART.radius + 0.5);
    expect(Math.abs(aside(start))).toBeLessThan(1e-9);
    expect(Math.cos(start.yaw - NEW_ROAD.yaw)).toBeCloseTo(1, 9);
    expect(along(TOWN_BRIDGE, start.x, start.z)).toBeLessThan(first - 10);
  });

  it("has room past the widest last ditch for the digger to be counted across before the bollards stop it", () => {
    const widest = Math.max(...BRIDGING.rounds.map((round) => round.widths[1]));
    const last = NEW_ROAD.ditches[NEW_ROAD.ditches.length - 1];
    const stop = Math.min(...ROAD_BOLLARDS.map((bollard) => along(TOWN_BRIDGE, bollard.x, bollard.z) - bollard.radius)) - KART.radius;
    expect(last + widest + KART.radius).toBeLessThan(stop - 1);
  });

  it("closes the road beyond the first ditch to the digger, along both fences and across the far end, with no gap it fits through", () => {
    const end = NEW_ROAD.z - NEW_ROAD.length;
    const near = NEW_ROAD.z - first;
    const west = Math.min(...ROAD_FENCES.map((run) => run.ax));
    const east = Math.max(...ROAD_FENCES.map((run) => run.ax));
    // Round the closed part: up the west fence, across the far end and back down the east fence.
    const corners: Spot[] = [
      { x: west, z: near },
      { x: west, z: end },
      { x: east, z: end },
      { x: east, z: near },
    ];
    const legs = corners.slice(1).map((to, i) => ({ from: corners[i], to }));
    const position = (spot: Spot): number | null => {
      let passed = 0;
      for (const { from, to } of legs) {
        const length = apart(from, to);
        const t = ((spot.x - from.x) * (to.x - from.x) + (spot.z - from.z) * (to.z - from.z)) / (length * length);
        const foot = { x: from.x + (to.x - from.x) * t, z: from.z + (to.z - from.z) * t };
        if (t >= -0.02 && t <= 1.02 && apart(spot, foot) < 0.3) return passed + t * length;
        passed += length;
      }
      return null;
    };
    const total = legs.reduce((sum, leg) => sum + apart(leg.from, leg.to), 0);
    const posts = TOWN_ROADS.obstacles
      .map((thing) => ({ thing, at: position(thing) }))
      .filter((post): post is { thing: Round; at: number } => post.at !== null)
      .sort((a, b) => a.at - b.at);
    expect(posts[0].at).toBeLessThanOrEqual(0.5);
    expect(posts[posts.length - 1].at).toBeGreaterThanOrEqual(total - 0.5);
    for (let i = 1; i < posts.length; i++) {
      const [a, b] = [posts[i - 1].thing, posts[i].thing];
      expect(apart(a, b) - a.reach - b.reach, `${b.x.toFixed(2)}, ${b.z.toFixed(2)}`).toBeLessThan(2 * KART.radius - 0.2);
    }
  });

  it("leads a digger anywhere in the town back to the road and up to the first ditch: a child who follows the arrow gets there", () => {
    const begin = tickBridge(startBridge(1, 3, 0, TOWN_BRIDGE), STEP, IDLE, TOWN_BRIDGE).state;
    let led = 0;
    for (let x = -76; x <= 86; x += 9) {
      for (let z = -80; z <= 82; z += 9) {
        const dry = TOWN_ROADS.ground(x, z) > 0.3 && room({ x, z }) > KART.radius + 0.5;
        // On the road past the open ditch it cannot be.
        const beyond = along(TOWN_BRIDGE, x, z) > TOWN_BRIDGE.ditches[0] && Math.abs(x - NEW_ROAD.x) < NEW_ROAD.halfWidth + 1;
        if (!dry || beyond) continue;
        led++;
        // Lost for a long while already, and facing away from the road.
        let state: BridgeState = { ...begin, kart: parkedKart({ x, z, yaw: -Math.PI / 2 }, TOWN_ROADS), played: BRIDGING.wayTime, since: 0 };
        let time = state.time;
        const until = time + 60;
        let stuck = 0;
        while (state.phase === "drive" && time < until) {
          time += STEP;
          const guide = bridgeGuide(state, TOWN_BRIDGE);
          // The wheel turned towards the arrow, more the further round it points, and the go pedal down once it points ahead.
          const off = guide ? Math.atan2(Math.sin(state.kart.yaw - guide.yaw), Math.cos(state.kart.yaw - guide.yaw)) : 0;
          const steer = Math.max(-1, Math.min(1, off * 2));
          // Up against something for a moment, it backs off for a second and a half with the wheel the other way.
          const before = state.kart;
          const back = stuck > 0.5;
          ({ state } = tickBridge(state, time, back ? { steer: -Math.sign(steer), throttle: 0, brake: 1 } : { steer, throttle: Math.abs(off) < 0.6 ? 1 : 0.35, brake: 0 }, TOWN_BRIDGE));
          if (back) stuck = stuck > 2 ? 0 : stuck + STEP;
          else stuck = apart(before, state.kart) < 0.2 * STEP ? stuck + STEP : 0;
        }
        expect(state.phase, `from ${x}, ${z}: at ${state.kart.x.toFixed(1)}, ${state.kart.z.toFixed(1)}`).toBe("measure");
      }
    }
    expect(led).toBeGreaterThan(60);
  });

  it("keeps the digger on its side of an open ditch, however it is steered off the road to get round it", () => {
    const game = startBridge(3, 7, 0, TOWN_BRIDGE);
    const world: KartWorld = { ...TOWN_ROADS, obstacles: [...TOWN_ROADS.obstacles, ...ditchRounds(game, TOWN_BRIDGE)] };
    const low = BRIDGING.gear;
    // Up the road to the ditch, a turn off it to one side for a while, and on, flat out in the digger's low gear.
    for (const side of [-1, 1]) {
      for (const turning of [0, 0.3, 0.6, 1, 1.5, 2.5]) {
        let kart: Kart = game.kart;
        let turnedAt: number | null = null;
        for (let t = 0; t < 40; t += STEP) {
          if (turnedAt === null && along(TOWN_BRIDGE, kart.x, kart.z) > first - 7) turnedAt = t;
          const steer = turnedAt !== null && t - turnedAt < turning ? side : 0;
          kart = stepKart(kart, { steer, throttle: low, brake: 0 }, STEP, world).kart;
          expect(along(TOWN_BRIDGE, kart.x, kart.z), `steered ${side} for ${turning} s, at ${t.toFixed(2)} s`).toBeLessThanOrEqual(first);
        }
      }
    }
  });
});

describe("the digger at the water", () => {
  /** The go pedal flat down, in the digger's own gear. */
  const ON: KartInput = { steer: 0, throttle: DIGGER.gear, brake: 0 };
  const BACK: KartInput = { steer: 0, throttle: 0, brake: 1 };
  const hold = (from: Kart, input: KartInput, seconds: number, each: (kart: Kart) => void = () => {}): Kart => {
    let kart = from;
    for (let t = 0; t < seconds; t += STEP) {
      ({ kart } = stepKart(kart, input, STEP, TOWN_ROADS));
      each(kart);
    }
    return kart;
  };
  const free = (spot: Spot) => TOWN_ROADS.ground(spot.x, spot.z) >= TOWN_ROADS.deepWater && room(spot) >= KART.radius;

  it("backs out of the stream on the Back pedal alone, wherever and however squarely it was driven in", () => {
    let driven = 0;
    for (let i = 0; i + 1 < STREAM.points.length; i++) {
      const a = STREAM.points[i];
      const b = STREAM.points[i + 1];
      const length = apart(a, b);
      const alongX = (b.x - a.x) / length;
      const alongZ = (b.z - a.z) / length;
      for (let s = 1; s < length; s += 3) {
        for (const side of [-1, 1]) {
          const spot = { x: a.x + alongX * s - alongZ * side * 9, z: a.z + alongZ * s + alongX * side * 9 };
          // Nobody sets out from the sea beside the stream's mouth: no digger gets there.
          if (!free(spot) || tooDeep(TOWN_ROADS, spot.x, spot.z)) continue;
          for (const slant of [-0.6, -0.3, 0, 0.3, 0.6]) {
            const yaw = Math.atan2(alongZ * side, -alongX * side) + slant;
            const wet = hold(parkedKart({ ...spot, yaw }, TOWN_ROADS), ON, 5);
            // Only those the water stopped.
            if (TOWN_ROADS.ground(wet.x, wet.z) > -0.5) continue;
            driven++;
            const out = hold(wet, BACK, 4);
            expect(apart(out, wet), `in at ${wet.x.toFixed(1)}, ${wet.z.toFixed(1)}, ${slant} off square`).toBeGreaterThan(3);
          }
        }
      }
    }
    expect(driven).toBeGreaterThan(80);
  });

  it("stays on its wheels where the stream runs out to sea, and out of water too deep to drive in", () => {
    // Along the shore towards the stream's mouth and out over it, from both sides.
    for (const from of [
      { x: 58, z: -46 },
      { x: 64, z: -44 },
      { x: 70, z: -46 },
      { x: 58, z: -72 },
      { x: 56, z: -66 },
    ]) {
      expect(free(from), `${from.x}, ${from.z}`).toBe(true);
      for (let i = 0; i < 32; i++) {
        const yaw = (i * Math.PI) / 16;
        hold(parkedKart({ ...from, yaw }, TOWN_ROADS), ON, 7, (kart) => {
          const where = `from ${from.x}, ${from.z} facing ${yaw.toFixed(2)}: at ${kart.x.toFixed(1)}, ${kart.z.toFixed(1)}`;
          expect(kart.y - TOWN_ROADS.support(kart.x, kart.z), where).toBeLessThan(0.5);
          expect(TOWN_ROADS.ground(kart.x, kart.z), where).toBeGreaterThanOrEqual(TOWN_ROADS.deepWater);
        });
      }
    }
  });
});

describe("where Milo stands at each machine's controls", () => {
  const MACHINES = {
    // The crane swings its hook over the yard and the towers, all in a row along the plot.
    stacking: { ground: CRANE_PLOT.ground, machine: { x: (CRANE_PLOT.ground.west + CRANE_PLOT.ground.east) / 2, z: CRANE_PLOT.line.z } },
    weighing: { ground: SCALE_YARD.ground, machine: SCALE },
    rolling: { ground: RAMP_RUN.ground, machine: RAMP },
    // The yard of pipes is the game's board: Milo looks over it from its south edge.
    piping: { ground: PIPE_YARD.ground, machine: { x: PIPE_YARD.x, z: (PIPE_YARD.ground.north + PIPE_YARD.ground.south) / 2 } },
  } as const;

  it("has a spot at the controls of each of the four machines", () => {
    expect(Object.keys(CONTROL_SPOTS).sort()).toEqual(Object.keys(MACHINES).sort());
  });

  it("stands Milo by each machine's ground on level road, clear of everything, facing the machine", () => {
    for (const id of Object.keys(MACHINES) as (keyof typeof MACHINES)[]) {
      const spot = CONTROL_SPOTS[id];
      const { ground, machine } = MACHINES[id];
      expect(inside(ground, spot, 1.5), id).toBe(true);
      expect(TOWN_ROADS.surface(spot.x, spot.z), id).toBe("road");
      expect(TOWN_ROADS.support(spot.x, spot.z), id).toBeCloseTo(BASE_HEIGHT, 6);
      expect(room(spot), id).toBeGreaterThan(PLAYER.radius + 0.4);
      expect(offAhead(spot, machine), id).toBeLessThan(Math.PI / 8);
    }
  });
});

describe("the road bridge's railings", () => {
  const road = BRIDGES[1];
  const line = road.width / 2 - BRIDGE_RAIL_INSET;
  const local = (thing: Spot) => bridgeLocal(road, thing.x, thing.z);
  const onRailing = (thing: Round) => {
    const { s, w } = local(thing);
    return Math.abs(s) <= road.length / 2 + 0.01 && Math.abs(Math.abs(w) - line) < 0.01;
  };

  it("stops the digger all along both railings, from end to end of the deck, with no gap it fits through", () => {
    for (const side of [-1, 1]) {
      const posts = TOWN_ROADS.obstacles.filter((thing) => onRailing(thing) && Math.sign(local(thing).w) === side).sort((a, b) => local(a).s - local(b).s);
      expect(posts.length, `side ${side}`).toBeGreaterThan(0);
      expect(local(posts[0]).s, `side ${side}`).toBeLessThanOrEqual(-road.length / 2 + 0.5);
      expect(local(posts[posts.length - 1]).s, `side ${side}`).toBeGreaterThanOrEqual(road.length / 2 - 0.5);
      for (const post of posts) expect(post.reach).toBeGreaterThanOrEqual(0.1);
      for (let i = 1; i < posts.length; i++) {
        const [a, b] = [posts[i - 1], posts[i]];
        expect(apart(a, b) - a.reach - b.reach, `side ${side} at ${local(b).s.toFixed(2)}`).toBeLessThan(2 * KART.radius - 0.2);
      }
    }
  });

  it("leaves the deck between the railings clear of anything else", () => {
    for (const thing of TOWN_ROADS.obstacles) {
      if (onRailing(thing)) continue;
      const { s, w } = local(thing);
      const overDeck = Math.abs(s) <= road.length / 2 && Math.abs(w) - thing.reach < line;
      expect(overDeck, `the thing at ${thing.x.toFixed(1)}, ${thing.z.toFixed(1)}`).toBe(false);
    }
  });
});

describe("what waits at the crane's plot and in the pipe yard while no game is on", () => {
  it("sets out the first round of Crane Stack, dealt and not yet played: every block in the yard, nothing built, the hook empty", () => {
    const { stacking } = TOWN_REST;
    const first = STACKING.rounds[0];
    expect(stacking.round).toBe(1);
    expect(stacking.phase).toBe("build");
    expect(stacking.yard).toHaveLength(first.heights.reduce((sum, height) => sum + height, 0) + first.spare);
    expect(stacking.yard.every((block) => block !== null)).toBe(true);
    expect(stacking.pad).toEqual(first.heights.map(() => []));
    expect(stacking.hook).toEqual({ stop: 0, holding: null, from: null, busy: 0 });
    expect([stacking.right, stacking.played, stacking.lit]).toEqual([0, 0, false]);
    // It is a deal of the rules' own, so a game that starts on it would play like any other.
    expect(stacking).toEqual(startStack(1, stacking.seed, 0));
  });

  it("lays the first yard of Pipe Tunnels, dealt and not yet turned: the water has still to be let through to the fountain", () => {
    const { piping } = TOWN_REST;
    const first = PIPING.rounds[0];
    expect(piping.round).toBe(1);
    expect(piping.phase).toBe("turn");
    expect(piping.board.tiles).toHaveLength(first.across * first.down);
    expect(joined(piping.board)).toBe(false);
    expect([piping.right, piping.played, piping.lit]).toEqual([0, 0, false]);
    expect(piping).toEqual(startPipes(1, piping.seed, 0));
    // The yard lies where the game's own yards do, in the square.
    expect(inside(PIPE_YARD.ground, { x: PIPE_YARD.x, z: PIPE_YARD.z })).toBe(true);
  });

  it("keeps the digger off the pipes that lie in the square, and leaves it a way across the square past them", () => {
    const { board } = TOWN_REST.piping;
    const pipes = TOWN_ROADS.obstacles.filter((thing) => thing.x === YARD_PIPES.x && thing.z === YARD_PIPES.z);
    expect(pipes).toEqual([{ x: YARD_PIPES.x, z: YARD_PIPES.z, reach: YARD_PIPES.radius }]);
    // Every corner of the waiting yard is inside that round, with the tap off its west edge and the outlet off its east edge.
    const west = PIPE_YARD.x - (board.across * PIPE_YARD.cell) / 2;
    const north = PIPE_YARD.z - (board.down * PIPE_YARD.cell) / 2;
    const [east, south] = [west + board.across * PIPE_YARD.cell, north + board.down * PIPE_YARD.cell];
    const row = (cell: number) => north + (Math.floor(cell / board.across) + 0.5) * PIPE_YARD.cell;
    const ends = [
      { x: west, z: north },
      { x: east, z: north },
      { x: east, z: south },
      { x: west, z: south },
      ...[-0.2, 0.2].map((aside) => ({ x: west - 0.35, z: row(board.from.cell) + aside })),
      ...[-0.2, 0.2].map((aside) => ({ x: east + 0.35, z: row(board.to.cell) + aside })),
    ];
    for (const end of ends) expect(apart(YARD_PIPES, end), `the yard at ${end.x}, ${end.z}`).toBeLessThanOrEqual(YARD_PIPES.radius);
    // It does not reach out of the trench the pipes lie in, to stop a digger that is nowhere near them.
    expect(YARD_PIPES.radius).toBeLessThanOrEqual(Math.max(...ends.map((end) => apart(YARD_PIPES, end))) + 0.25);
    // From the end of the main street the digger still gets past, either side of the pipes, to the street that leaves the square's far corner.
    const street = STREETS.find((each) => each[each.length - 1].x === 0 && each[each.length - 1].z === SQUARE.south);
    const onward = STREETS.find((each) => inside(SQUARE, each[0], 0.01) && each[0].z < PIPE_YARD.z);
    expect(street).toBeDefined();
    expect(onward).toBeDefined();
    const [from, to] = [street![street!.length - 1], onward![0]];
    for (const side of [-1, 1]) {
      const round = { x: PIPE_YARD.x + side * (YARD_PIPES.radius + KART.radius + 0.6), z: PIPE_YARD.z };
      for (const spot of [...between(from, round), ...between(round, { x: side * Math.abs(to.x), z: to.z })]) {
        expect(room(spot), `the way round at ${spot.x.toFixed(1)}, ${spot.z.toFixed(1)}`).toBeGreaterThan(KART.radius);
      }
    }
  });
});
