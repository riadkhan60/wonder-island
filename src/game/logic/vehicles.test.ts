import { describe, expect, it } from "vitest";
import { PLAYER } from "@/game/config/player";
import { solids } from "@/game/world/clearance";
import { polylineDistance } from "@/game/world/curves";
import { BRIDGE_RAIL_INSET, bridgeLocal } from "@/game/world/props";
import { WORLD } from "@/game/world/town/config";
import { BALLOON, BRIDGES, CUSHIONS, DOORS, HOME, KIT_NEST, MUSIC_BOX, NPCS, SIGNPOST, STEPS } from "@/game/world/town/layout";
import { DIGGER_BAY, POND, STREET, STREETS } from "@/game/world/town/sites";
import { STARS as RAILWAY_STARS } from "@/game/world/railway/layout";
import { onRails, RAILS } from "@/game/world/railway/tracks";
import { BASE_HEIGHT } from "@/game/world/town/terrain";
import { PLANE_GAMES, WORLD_IDS, type ActionGameId, type WorldId } from "@/game/world/types";
import { getWorld } from "@/game/world/worlds";
import { AIRFIELD_SKY, PLANE_BAYS } from "./airfieldSite";
import { isAloft } from "./aloft";
import { CANYON_ROADS, KART_HOME } from "./canyonDriving";
import { CITY_GROUND, RACER_HOME } from "./cityDriving";
import { BALL_HOME, FAIR_GROUND } from "./fairSite";
import { hopIn, hopOut, tickDrive, waitingKart, type DriveEvent, type DriveState } from "./freeDrive";
import { ALONE } from "./freePlane";
import { BOAT_HOME, HARBOUR_WATER } from "./harbourSite";
import { KART, type KartInput } from "./kart";
import { DOMINO_HOME } from "./castleSite";
import { DIGGER_HOME, TOWN_ROADS } from "./townSite";
import { ENGINE_HOME } from "./railwaySite";
import { startActivity } from "./activities";
import { HOVER } from "./hover";
import { PLANE, asPlane, type Plane } from "./plane";
import { boardVehicle, DIGGER, leaveVehicle, leftStanding, starReach, tickVehicle, vehicleIn, waitingVehicle } from "./vehicles";

const STEP = 1 / 60;
const GO: KartInput = { steer: 0, throttle: 1, brake: 0 };

const apart = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);

/** Milo at the wheel of the digger, standing at a spot in Builder's Town. */
const seated = (spot: { x: number; z: number; yaw: number }): DriveState => hopIn(waitingKart(spot, TOWN_ROADS, 0), 0).state;

/** The digger driven on, frame by frame at the digger's own gear, with a look at it after every frame and every event it gave. */
function drive(state: DriveState, seconds: number, input: KartInput, look: (state: DriveState) => void = () => {}): { state: DriveState; events: DriveEvent[] } {
  const events: DriveEvent[] = [];
  let s = state;
  for (let frame = 1; frame <= Math.round(seconds / STEP); frame++) {
    const step = tickDrive(s, state.time + frame * STEP, input, TOWN_ROADS, DIGGER.gear);
    s = step.state;
    events.push(...step.events);
    look(s);
  }
  return { state: s, events };
}

describe("the vehicles of the worlds", () => {
  it("gives the canyon its kart, the town its digger, the railway its engine, the harbour its boat, the city its hover racer, the castle its pony, the fair its ball and the airfield its plane, and no other world a vehicle", () => {
    const kart = vehicleIn("canyon")!;
    expect(kart.kind).toBe("kart");
    expect(kart.roads).toBe(CANYON_ROADS);
    expect(kart.home).toEqual(KART_HOME);
    expect(kart.gear).toBe(1);
    const digger = vehicleIn("town")!;
    expect(digger.kind).toBe("digger");
    expect(digger.roads).toBe(TOWN_ROADS);
    expect(digger.home).toEqual(DIGGER_HOME);
    expect(digger.gear).toBe(DIGGER.gear);
    // A steady machine, a good deal slower than the kart.
    expect(DIGGER.gear).toBe(0.6);
    const engine = vehicleIn("railway")!;
    expect(engine.kind).toBe("engine");
    expect(engine.line!.home).toEqual(ENGINE_HOME);
    // A short walk from where Milo starts, so the engine is the first thing a child finds.
    expect(apart(engine.home, getWorld("railway").spawn)).toBeLessThan(26);
    expect(kart.line).toBeUndefined();
    expect(digger.line).toBeUndefined();
    const boat = vehicleIn("harbour")!;
    expect(boat.kind).toBe("boat");
    expect(boat.roads).toBe(HARBOUR_WATER);
    expect(boat.home).toEqual(BOAT_HOME);
    // It moves on, and lets Milo out, in ways of its own; and so does the digger, for its arm.
    expect(boat.own).toBeDefined();
    expect(digger.own).toBeDefined();
    expect(kart.own).toBeUndefined();
    expect(engine.own).toBeUndefined();
    expect(boat.line).toBeUndefined();
    const hover = vehicleIn("city")!;
    expect(hover.kind).toBe("hover");
    expect(hover.roads).toBe(CITY_GROUND);
    expect(hover.home).toEqual(RACER_HOME);
    expect(hover.own).toBeDefined();
    expect(hover.line).toBeUndefined();
    const pony = vehicleIn("castle")!;
    expect(pony.kind).toBe("pony");
    expect(pony.home).toEqual(DOMINO_HOME);
    expect(pony.own).toBeDefined();
    const ball = vehicleIn("funfair")!;
    expect(ball.kind).toBe("ball");
    expect(ball.roads).toBe(FAIR_GROUND);
    expect(ball.home).toEqual(BALL_HOME);
    expect(ball.own).toBeDefined();
    expect(ball.line).toBeUndefined();
    const plane = vehicleIn("airfield")!;
    expect(plane.kind).toBe("plane");
    expect(plane.roads).toBe(AIRFIELD_SKY.roads);
    expect(plane.home).toMatchObject({ x: PLANE_BAYS[0].x, z: PLANE_BAYS[0].z, yaw: PLANE_BAYS[0].yaw });
    expect(plane.own).toBeDefined();
    expect(plane.line).toBeUndefined();
    // Right before Milo as he arrives, a few steps on.
    expect(apart(plane.home, getWorld("airfield").spawn)).toBeLessThan(50);
    const driven: readonly WorldId[] = ["canyon", "town", "railway", "harbour", "city", "castle", "funfair", "airfield"];
    for (const world of WORLD_IDS) if (!driven.includes(world)) expect(vehicleIn(world), world).toBeNull();
  });

  it("points each of them down a clear way: a child who climbs in and only holds Go rolls thirty-five metres without a bump, and never into the reach of the balloon or a friend, whose offer would take the button from the way out", () => {
    for (const world of WORLD_IDS) {
      const vehicle = vehicleIn(world);
      if (!vehicle) continue;
      const { balloon, npcs } = getWorld(world);
      let state = boardVehicle(waitingVehicle(vehicle, 0), vehicle, 0).state;
      for (let frame = 1; apart(state.kart, vehicle.home) < 35; frame++) {
        if (frame > 15 / STEP) throw new Error(`the ${vehicle.kind} never gets thirty-five metres`);
        const step = tickVehicle(state, frame * STEP, GO, vehicle);
        state = step.state;
        const at = `the ${vehicle.kind} at ${state.kart.x.toFixed(1)}, ${state.kart.z.toFixed(1)}`;
        expect(step.events.filter((event) => (event.type === "kart" || event.type === "hover" || event.type === "plane") && event.event.type === "bump"), at).toEqual([]);
        // High over their heads nobody offers him anything.
        if (isAloft(getWorld(world), state.kart)) continue;
        expect(apart(state.kart, balloon), `${at}: the balloon`).toBeGreaterThan(balloon.radius);
        for (const npc of npcs) expect(apart(state.kart, npc), `${at}: ${npc.id}`).toBeGreaterThan(PLAYER.interactRadius);
      }
    }
  });
});

describe("Buttercup, flown about Skylark Airfield", () => {
  const plane = vehicleIn("airfield")!;
  /** Milo in her, brought up into the air by holding Go. */
  function aloft(seconds = 6): DriveState {
    let state = boardVehicle(waitingVehicle(plane, 0), plane, 0).state;
    for (let frame = 1; frame <= seconds / STEP; frame++) state = tickVehicle(state, frame * STEP, GO, plane).state;
    return state;
  }

  it("rolls, takes off and flies when a child only holds Go", () => {
    const state = aloft();
    expect(state.mode).toBe("driving");
    expect(state.kart.airborne).toBe(true);
    expect(state.kart.y).toBeGreaterThan(8);
  });

  it("lets Milo jump out of her up there, and flies to where he comes down all by herself", () => {
    const left = leaveVehicle(aloft(), plane);
    const [jump] = left.events;
    if (jump.type !== "jump") throw new Error(`he should jump, not ${jump.type}`);
    // Far from where he jumped: a balloon could have taken him there, she cannot know.
    const meadow = PLANE_BAYS.find((bay) => bay.id === "meadow")!;
    const milo = { x: meadow.x - 9, z: meadow.z + 6, y: getWorld("airfield").supportHeight(meadow.x - 9, meadow.z + 6) };
    expect(apart(jump, milo)).toBeGreaterThan(60);
    let { state } = left;
    for (let frame = 1; state.alone && frame < 60 / STEP; frame++) state = tickVehicle(state, left.state.time + frame * STEP, null, plane, milo).state;
    expect(state.alone).toBeUndefined();
    expect(apart(meadow, state.kart)).toBeLessThan(ALONE.beyond + 0.1);
    expect(state.kart).toMatchObject({ speed: 0, airborne: false });
  });

  it("stands in a bay when he goes off some other way while she is in the air, and just where she is when she stands on the ground", () => {
    const left = leftStanding(aloft(), plane, 9);
    expect(left).toMatchObject({ mode: "parked", time: 9 });
    expect(PLANE_BAYS.some((bay) => bay.x === left.kart.x && bay.z === left.kart.z)).toBe(true);
    let state = aloft(1.5);
    for (let frame = 1; frame <= 3 / STEP; frame++) state = tickVehicle(state, 1.5 + frame * STEP, null, plane).state;
    expect(state.kart.speed).toBe(0);
    expect(leftStanding(state, plane, 9).kart).toMatchObject({ x: state.kart.x, z: state.kart.z });
  });
});

describe("how near a star has to be", () => {
  it("is as far as Buttercup's wings reach while she rolls, and a good step more in the air, where it is hard to see how far off a star is", () => {
    const plane = vehicleIn("airfield")!;
    const waiting = waitingVehicle(plane, 0);
    const seat = { ...waiting, mode: "driving" as const };
    const flown = { ...seat, kart: { ...asPlane(seat.kart), airborne: true } as Plane };
    expect(starReach("airfield", waiting, null)).toBe(PLAYER.collectRadius);
    expect(starReach("airfield", { ...flown, mode: "parked" }, null)).toBe(PLAYER.collectRadius);
    expect(starReach("airfield", seat, null)).toBe(PLANE.wing + 0.5);
    expect(starReach("airfield", flown, null)).toBe(PLANE.wing + 1.5);
    // Also in the games that are flown, whether he came in her or on foot.
    for (const id of PLANE_GAMES) for (const drive of [waiting, seat]) expect(starReach("airfield", drive, startActivity(id as ActionGameId, 1, 1, 0)), id).toBe(PLANE.wing + 1.5);
    expect(starReach("airfield", waiting, startActivity("landing", 1, 1, 0))).toBe(PLAYER.collectRadius);
    expect(PLANE.wing).toBeGreaterThan(PLANE.body);
    expect(PLANE.wing).toBeLessThan(2.5);
  });

  it("is a step, on foot and from every other seat but the engine's and one: in the hover racer, whose stars have to be hopped for, a touch of its side will do, driven about or in its race", () => {
    const race = startActivity("hovering", 1, 1, 0);
    for (const world of WORLD_IDS) {
      const vehicle = vehicleIn(world);
      const waiting = vehicle && waitingVehicle(vehicle, 0);
      expect(starReach(world, waiting, null), `${world}, on foot`).toBe(PLAYER.collectRadius);
      const seat = waiting && { ...waiting, mode: "driving" as const };
      if (world === "airfield" || world === "railway") continue;
      expect(starReach(world, seat, null), `${world}, driving`).toBe(world === "city" ? starReach("city", null, race) : PLAYER.collectRadius);
    }
    // Half a metre of star, and the metre from the racer's middle to its side; and well short of what would pull a star in from afar.
    expect(starReach("city", null, race)).toBeGreaterThanOrEqual(HOVER.radius + 0.5);
    expect(starReach("city", null, race)).toBeLessThanOrEqual(HOVER.radius + 1);
    expect(starReach("city", null, startActivity("coding", 1, 1, 0))).toBe(PLAYER.collectRadius);
    expect(starReach("canyon", null, startActivity("laps", 1, 1, 0))).toBe(PLAYER.collectRadius);
  });
});

describe("the stars beside the railway's tracks", () => {
  /** How near Milo's middle comes to a star, wherever the engine goes. */
  const nearest = (star: { x: number; y: number; z: number }) => {
    let best = Infinity;
    for (const edge of Object.values(RAILS.edges)) {
      for (let along = 0; along <= edge.track.length; along += 0.25) {
        const { x, z } = onRails(edge.id, along);
        const y = vehicleIn("railway")!.roads.support(x, z) + 1.09 + PLAYER.centerHeight;
        best = Math.min(best, Math.hypot(star.x - x, star.y - y, star.z - z));
      }
    }
    return best;
  };

  it("are caught as he steams by: on the viaduct, in the tunnel and on the turntable, and none that is further off", () => {
    const waiting = waitingVehicle(vehicleIn("railway")!, 0);
    const reach = starReach("railway", { ...waiting, mode: "driving" }, null);
    expect(starReach("railway", waiting, null)).toBe(PLAYER.collectRadius);
    const caught = RAILWAY_STARS.filter((star) => nearest(star) <= reach).map((star) => star.id);
    expect(caught.sort()).toEqual(["railway-star-tunnel", "railway-star-turntable", "railway-star-viaduct"]);
    // Not by a hair, and nothing else nearly.
    for (const star of RAILWAY_STARS) expect(Math.abs(nearest(star) - reach), star.id).toBeGreaterThan(0.2);
  });
});

describe("the digger in Builder's Town", () => {
  it("has everything solid in the way: the town's solids, the hut, the balloon, the signpost, the music box, the nest, the friends, the bricks, the cushion and the doors", () => {
    const has = (spot: { x: number; z: number }, reach: number) => TOWN_ROADS.obstacles.some((o) => apart(o, spot) < 1e-6 && o.reach >= reach - 1e-6);
    for (const solid of solids("town")) expect(has(solid, solid.reach), `solid at ${solid.x}, ${solid.z}`).toBe(true);
    expect(has(HOME, HOME.radius)).toBe(true);
    expect(has(BALLOON, 1)).toBe(true);
    expect(has(SIGNPOST, 0.2)).toBe(true);
    expect(has(MUSIC_BOX, 0.5)).toBe(true);
    expect(has(KIT_NEST, KIT_NEST.radius)).toBe(true);
    for (const npc of NPCS) expect(has(npc, 0.6), npc.id).toBe(true);
    for (const step of STEPS) expect(has(step, step.radius), step.id).toBe(true);
    for (const cushion of CUSHIONS) expect(has(cushion, cushion.capRadius), cushion.id).toBe(true);
    for (const door of DOORS) expect(has(door, 0.5), door.id).toBe(true);
  });

  it("leaves every street, its verges and the road bridge free of anything to bump into but the bridge's own railings", () => {
    const road = BRIDGES[1];
    const deck = [
      { x: road.x - (road.dirX * road.length) / 2, z: road.z - (road.dirZ * road.length) / 2 },
      { x: road.x + (road.dirX * road.length) / 2, z: road.z + (road.dirZ * road.length) / 2 },
    ];
    const railing = road.width / 2 - BRIDGE_RAIL_INSET;
    const clear = STREET.halfWidth + STREET.verge;
    for (const thing of TOWN_ROADS.obstacles) {
      // The railings line the deck's two edges; the town site's own tests keep the deck clear between them.
      const { s, w } = bridgeLocal(road, thing.x, thing.z);
      if (Math.abs(s) <= road.length / 2 + 0.01 && Math.abs(Math.abs(w) - railing) < 0.01) continue;
      for (const way of [...STREETS, deck]) {
        expect(polylineDistance(way, thing.x, thing.z) - thing.reach, `the thing at ${thing.x.toFixed(1)}, ${thing.z.toFixed(1)}`).toBeGreaterThan(clear);
      }
    }
  });

  it("parks the digger in its bay on level road, with room all round it", () => {
    expect(DIGGER_HOME).toEqual({ x: DIGGER_BAY.x, z: DIGGER_BAY.z, yaw: DIGGER_BAY.yaw });
    expect(TOWN_ROADS.support(DIGGER_HOME.x, DIGGER_HOME.z)).toBeCloseTo(BASE_HEIGHT, 6);
    expect(TOWN_ROADS.surface(DIGGER_HOME.x, DIGGER_HOME.z)).toBe("road");
    for (const thing of TOWN_ROADS.obstacles) {
      expect(Math.hypot(thing.x - DIGGER_HOME.x, thing.z - DIGGER_HOME.z) - thing.reach, `${thing.x},${thing.z}`).toBeGreaterThan(KART.radius + 0.3);
    }
  });

  it("stops the digger at the pond's deep water and sets Milo down on the bank", () => {
    // From the top of the pond's west bank, straight at its middle.
    const start = { x: POND.x - (POND.radius + POND.shore + 0.5), z: POND.z, yaw: Math.PI / 2 };
    const went = drive(seated(start), 6, GO, (s) => {
      expect(TOWN_ROADS.ground(s.kart.x, s.kart.z)).toBeGreaterThanOrEqual(WORLD.deepWaterLimit);
    });
    // Down the bank and into the shallows, where it splashes up against the deep water.
    expect(went.state.kart.x).toBeGreaterThan(start.x + POND.shore);
    expect(went.events.some((event) => event.type === "kart" && event.event.type === "splash")).toBe(true);
    // Getting out: it is pulled up first, and Milo is set down on dry ground.
    const asked = hopOut(went.state, TOWN_ROADS);
    const after = drive(asked.state, 3, GO);
    const out = [...asked.events, ...after.events].find((event) => event.type === "out");
    expect(out?.type).toBe("out");
    if (out?.type !== "out") return;
    expect(TOWN_ROADS.surface(out.x, out.z)).not.toBe("water");
    expect(TOWN_ROADS.ground(out.x, out.z)).toBeGreaterThan(0);
  });

  it("drives the digger over the stream on the road bridge, on road all the way", () => {
    const road = BRIDGES[1];
    for (let s = -road.length / 2; s <= road.length / 2; s += 0.5) {
      expect(TOWN_ROADS.surface(road.x, road.z + s), `${s}`).toBe("road");
      expect(TOWN_ROADS.ground(road.x, road.z + s), `${s}`).toBeGreaterThan(BASE_HEIGHT - 0.2);
    }
    // From the street just south of the bridge, heading north over it.
    const start = { x: road.x, z: road.z + road.length / 2 + 2, yaw: Math.PI };
    const went = drive(seated(start), 3, GO);
    expect(went.state.kart.z).toBeLessThan(road.z - road.length / 2);
    expect(went.state.kart.speed).toBeGreaterThan(0.9 * DIGGER.gear * KART.top);
    expect(went.events.some((event) => event.type === "kart" && (event.event.type === "bump" || event.event.type === "splash"))).toBe(false);
  });

  it("keeps the digger off the footbridge, which is only for walking", () => {
    const foot = BRIDGES[0];
    // Up the footpath, straight at the footbridge's south end.
    const start = { x: foot.x, z: foot.z + foot.length / 2 + 2.5, yaw: Math.PI };
    const went = drive(seated(start), 4, GO, (s) => {
      const { s: along, w } = bridgeLocal(foot, s.kart.x, s.kart.z);
      const onDeck = Math.abs(along) <= foot.length / 2 + KART.radius && Math.abs(w) <= foot.width / 2 + KART.radius;
      expect(onDeck, `${s.kart.x.toFixed(2)},${s.kart.z.toFixed(2)}`).toBe(false);
    });
    expect(went.events.some((event) => event.type === "kart" && event.event.type === "bump")).toBe(true);
  });
});
