import { describe, expect, it } from "vitest";
import { solids } from "@/game/world/clearance";
import { CIRCUIT_TRACK, GATE_OFFSETS, GATE_ROWS, LAP_LENGTH, gridSpot, roadDistance, roadSpot } from "@/game/world/canyon/circuit";
import { WORLD } from "@/game/world/canyon/config";
import { BALLOON, HOME, NPCS, RAMP, STEPS, TYRE_BOUNCERS } from "@/game/world/canyon/layout";
import { CIRCUIT, JUMP_STRIP, KART_BAY, OASIS, PIT_LANE } from "@/game/world/canyon/sites";
import { BASE_HEIGHT } from "@/game/world/canyon/terrain";
import { poseAt } from "@/game/world/track";
import { CANYON_GATES, CANYON_PARK, CANYON_POST, CANYON_ROADS, CANYON_SKITTLES, CIRCUIT_ROAD, GATE_MAST_RADIUS, GATE_MAST_ROUNDS, KART_HOME, circuitPlace, withRounds } from "./canyonDriving";
import { KART, parkedKart, stepKart, type Kart, type KartEvent, type KartInput } from "./kart";
import { spotOn } from "./roadMarks";
import { GATES } from "./sumGates";

const apart = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);

function drive(kart: Kart, input: KartInput, seconds: number, world = CANYON_ROADS) {
  const events: KartEvent[] = [];
  const path: Kart[] = [];
  let now = kart;
  for (let i = 0; i < Math.round(seconds * 60); i++) {
    const step = stepKart(now, input, 1 / 60, world);
    now = step.kart;
    events.push(...step.events);
    path.push(now);
  }
  return { kart: now, events, path };
}

describe("the ground of Turbo Canyon, for a kart", () => {
  it("is road on the circuit, the pit lane and the three game sites, sand beside them and water in the oasis", () => {
    const line = poseAt(CIRCUIT_TRACK, 0);
    expect(CANYON_ROADS.surface(line.x, line.z)).toBe("road");
    expect(CANYON_ROADS.surface(0, (PIT_LANE.north + PIT_LANE.south) / 2)).toBe("road");
    expect(CANYON_ROADS.surface(JUMP_STRIP.lip - 10, JUMP_STRIP.z)).toBe("road");
    expect(CANYON_ROADS.surface(33, 64)).toBe("sand");
    expect(CANYON_ROADS.surface(OASIS.x, OASIS.z)).toBe("water");
  });

  it("stops a kart at the sea, but lets it paddle through the oasis", () => {
    expect(CANYON_ROADS.deepWater).toBe(WORLD.deepWaterLimit);
    expect(CANYON_ROADS.ground(OASIS.x, OASIS.z)).toBeGreaterThan(CANYON_ROADS.deepWater);
    expect(CANYON_ROADS.ground(0, 128)).toBeLessThan(CANYON_ROADS.deepWater);
  });

  it("carries a kart up the jump ramp, and drops away past its lip", () => {
    expect(CANYON_ROADS.support(JUMP_STRIP.lip - 0.05, JUMP_STRIP.z)).toBeGreaterThan(BASE_HEIGHT + JUMP_STRIP.rampHeight - 0.15);
    expect(CANYON_ROADS.support(JUMP_STRIP.lip + 0.05, JUMP_STRIP.z)).toBeCloseTo(BASE_HEIGHT, 6);
    expect(CANYON_ROADS.support(RAMP.x, RAMP.z)).toBeGreaterThan(CANYON_ROADS.ground(RAMP.x, RAMP.z) + 0.3);
  });

  it("has everything solid in the way: rocks and cacti, houses, the caravan, the balloon, the friends, the podium and the tyres", () => {
    const has = (spot: { x: number; z: number }, reach: number) => CANYON_ROADS.obstacles.some((o) => apart(o, spot) < 1e-6 && o.reach >= reach - 1e-6);
    for (const solid of solids("canyon")) expect(has(solid, solid.reach), `solid at ${solid.x}, ${solid.z}`).toBe(true);
    expect(has(HOME, HOME.radius)).toBe(true);
    expect(has(BALLOON, 1)).toBe(true);
    for (const npc of NPCS) expect(has(npc, 0.6), npc.id).toBe(true);
    for (const step of STEPS) expect(has(step, step.radius), step.id).toBe(true);
    for (const tyre of TYRE_BOUNCERS) expect(has(tyre, tyre.capRadius), tyre.id).toBe(true);
  });

  it("leaves the whole road, its verges and the pit lane free of anything to bump into", () => {
    const clear = CIRCUIT.halfWidth + CIRCUIT.verge;
    for (const thing of CANYON_ROADS.obstacles) {
      expect(roadDistance(thing.x, thing.z, 30) - thing.reach, `the thing at ${thing.x.toFixed(1)}, ${thing.z.toFixed(1)}`).toBeGreaterThan(clear);
      const inLane = thing.x > PIT_LANE.west - thing.reach && thing.x < PIT_LANE.east + thing.reach && thing.z > PIT_LANE.north - thing.reach && thing.z < PIT_LANE.south + thing.reach;
      expect(inLane, `the thing at ${thing.x.toFixed(1)}, ${thing.z.toFixed(1)} is in the pit lane`).toBe(false);
    }
  });

  it("can be given more things to bump into for a game, without changing the ground itself", () => {
    const cone = { x: 1, z: 2, reach: 0.4 };
    const more = withRounds(CANYON_ROADS, [cone]);
    expect(more.obstacles).toHaveLength(CANYON_ROADS.obstacles.length + 1);
    expect(more.obstacles).toContain(cone);
    expect(more.support).toBe(CANYON_ROADS.support);
    expect(CANYON_ROADS.obstacles).not.toContain(cone);
  });
});

describe("Milo's kart at home in its bay", () => {
  it("waits in its bay beside the garage, pointing along the pit lane", () => {
    expect(KART_HOME).toMatchObject({ x: KART_BAY.x, z: KART_BAY.z, yaw: KART_BAY.yaw });
    const kart = parkedKart(KART_HOME, CANYON_ROADS);
    expect(kart.y).toBeCloseTo(BASE_HEIGHT, 1);
    expect(drive(kart, { steer: 0, throttle: 0, brake: 0 }, 1)).toMatchObject({ kart, events: [] });
  });

  it("drives straight out along the pit lane without touching anything", () => {
    const { kart, events } = drive(parkedKart(KART_HOME, CANYON_ROADS), { steer: 0, throttle: 1, brake: 0 }, 3);
    expect(events).toEqual([]);
    expect(kart.x).toBeGreaterThan(KART_BAY.x + 20);
    expect(Math.abs(kart.z - KART_BAY.z)).toBeLessThan(0.01);
    expect(kart.speed).toBeCloseTo(KART.top, 6);
  });
});

describe("setting off at the start of a game", () => {
  it("has open ground straight ahead: flat out with the wheel straight, the kart touches nothing for a good while", () => {
    const starts = [
      { game: "gates", start: spotOn(CIRCUIT_ROAD.track, CANYON_GATES.start), seconds: 1.6, far: 9 },
      // From the post office door, across the sand and onto the paving of the skittle lane.
      { game: "parcels", start: CANYON_POST.start, seconds: 2.2, far: 15 },
      { game: "parking", start: CANYON_PARK.start, seconds: 1.4, far: 7 },
      { game: "skittles", start: CANYON_SKITTLES.start, seconds: 1.6, far: 9 },
    ];
    for (const { game, start, seconds, far } of starts) {
      const run = drive(parkedKart(start, CANYON_ROADS), { steer: 0, throttle: 1, brake: 0 }, seconds);
      expect(run.events.filter((event) => event.type === "bump"), game).toEqual([]);
      expect(apart(run.kart, start), game).toBeGreaterThan(far);
    }
  });
});

describe("finding a kart's place on the circuit", () => {
  it("tells how far round the lap a kart is, how far from the middle of the road, and on which side", () => {
    const pose = poseAt(CIRCUIT_TRACK, 100);
    // Two metres to the right of the middle of the road, a hundred metres round.
    const place = circuitPlace(pose.x - pose.dirZ * 2, pose.z + pose.dirX * 2);
    expect(place.along).toBeCloseTo(100, 0);
    expect(place.distance).toBeCloseTo(2, 1);
    expect(place.side).toBeGreaterThan(0);
    const left = circuitPlace(pose.x + pose.dirZ * 3, pose.z - pose.dirX * 3);
    expect(left.side).toBeLessThan(0);
    expect(left.distance).toBeCloseTo(3, 1);
  });

  it("follows a kart round from where it was last, so two stretches that pass close by are never mixed up", () => {
    // Every place on the start grid is found from a hint near the line.
    for (let slot = 0; slot < 4; slot++) {
      const spot = gridSpot(slot);
      const place = circuitPlace(spot.x, spot.z, LAP_LENGTH - 5);
      const behind = (LAP_LENGTH - place.along) % LAP_LENGTH;
      expect(behind, `grid place ${slot}`).toBeLessThan(12);
      expect(place.distance, `grid place ${slot}`).toBeLessThan(CIRCUIT.halfWidth);
    }
  });
});

describe("the circuit, as a road for a driver to follow", () => {
  it("is the circuit's own middle line and width", () => {
    expect(CIRCUIT_ROAD.track).toBe(CIRCUIT_TRACK);
    expect(CIRCUIT_ROAD.halfWidth).toBe(CIRCUIT.halfWidth);
  });
});

describe("the masts of the number gates, while Sum Gates is played", () => {
  const outer = Math.max(...GATE_OFFSETS.map(Math.abs)) + GATES.reach;

  it("stand at both ends of every row, just past the outer edge of the outer gates, on the edges of the road", () => {
    expect(GATE_MAST_ROUNDS).toHaveLength(GATE_ROWS.length * 2);
    GATE_ROWS.forEach((along, row) => {
      for (const side of [-1, 1]) {
        const spot = roadSpot(along, side * outer);
        const mast = GATE_MAST_ROUNDS.find((round) => apart(round, spot) < 1e-6);
        expect(mast, `row ${row}, side ${side}`).toBeDefined();
        expect(mast?.reach).toBe(GATE_MAST_RADIUS);
      }
    });
    expect(outer).toBeLessThan(CIRCUIT.halfWidth);
    expect(GATE_MAST_RADIUS).toBeGreaterThan(0.15);
    expect(GATE_MAST_RADIUS).toBeLessThan(0.4);
  });

  it("are solid in Sum Gates, over the same ground, and nowhere else", () => {
    for (const mast of GATE_MAST_ROUNDS) {
      expect(CANYON_GATES.world.obstacles).toContainEqual(mast);
      expect(CANYON_ROADS.obstacles).not.toContainEqual(mast);
    }
    expect(CANYON_GATES.world.obstacles).toHaveLength(CANYON_ROADS.obstacles.length + GATE_MAST_ROUNDS.length);
    expect(CANYON_GATES.world.support).toBe(CANYON_ROADS.support);
  });

  it("stop a kart driven flat out at one with a bump, and never let it through", () => {
    for (const side of [-1, 1]) {
      const spot = roadSpot(GATE_ROWS[0] - 10, side * outer);
      const mast = roadSpot(GATE_ROWS[0], side * outer);
      const { events, path } = drive(parkedKart(spot, CANYON_GATES.world), { steer: 0, throttle: 1, brake: 0 }, 3, CANYON_GATES.world);
      expect(events.some((event) => event.type === "bump"), `side ${side}`).toBe(true);
      for (const kart of path) expect(apart(kart, mast)).toBeGreaterThan(GATE_MAST_RADIUS + KART.radius - 0.05);
    }
  });
});
