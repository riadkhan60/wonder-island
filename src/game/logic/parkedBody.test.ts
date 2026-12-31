import { describe, expect, it } from "vitest";
import { PLAYER } from "@/game/config/player";
import { startShimmer, FLYING } from "./dragonflyFlight";
import { DRIVE, setDownSpot, type DriveState } from "./freeDrive";
import { GARDEN_AIR } from "./gardenAir";
import { comesDownOn, gapTo, leavesHimFree, PARKED, parkedOf, walkedByRoad, walkedInGarden, type Parked } from "./parkedBody";
import { leaveVehicle, vehicleIn, waitingVehicle, type VehicleKind } from "./vehicles";

const WORLDS = ["canyon", "town", "railway", "harbour", "city", "castle", "funfair", "airfield"] as const;
const parkedIn = (world: (typeof WORLDS)[number]) => {
  const vehicle = vehicleIn(world)!;
  const drive = waitingVehicle(vehicle, 0);
  return { vehicle, drive, parked: parkedOf(vehicle.kind, drive, null)! };
};
const OPEN = { walks: () => true };

describe("what is solid about a parked vehicle", () => {
  it("stands where the vehicle waits, on every island with something to drive or fly", () => {
    for (const world of WORLDS) {
      const { drive, parked } = parkedIn(world);
      expect(parked, world).not.toBeNull();
      expect(gapTo(parked, drive.kart.x, drive.kart.z), world).toBe(0);
    }
    const shimmer = startShimmer(GARDEN_AIR.landings[0], 0);
    expect(gapTo(parkedOf(null, null, shimmer)!, shimmer.x, shimmer.z)).toBe(0);
  });

  it("is gone while Milo is in it, and while the plane is on her way home without him", () => {
    const { drive } = parkedIn("canyon");
    expect(parkedOf("kart", { ...drive, mode: "driving" }, null)).toBeNull();
    expect(parkedOf("kart", { ...drive, mode: "stopping" }, null)).toBeNull();
    const home: DriveState = { ...drive, alone: { since: 0, rests: false } };
    expect(parkedOf("plane", home, null)).toBeNull();
    expect(parkedOf("plane", { ...home, alone: { since: 0, rests: true } }, null)).not.toBeNull();
    const shimmer = startShimmer(GARDEN_AIR.landings[0], 0);
    expect(parkedOf(null, null, { ...shimmer, mode: "flying" })).toBeNull();
  });

  it("is so small that whoever has run into it, from any side, can hop in", () => {
    for (const world of WORLDS) {
      const { vehicle, parked } = parkedIn(world);
      const reach = vehicle.reach ?? DRIVE.reach;
      for (let a = 0; a < Math.PI * 2; a += 0.1) {
        let far = 0;
        while (gapTo(parked, parked.x + Math.sin(a) * far, parked.z + Math.cos(a) * far) < PLAYER.radius + 0.05) far += 0.02;
        expect(far, `${world} ${a}`).toBeLessThan(reach - 0.2);
      }
    }
    expect(1.2 + 0.4 + PLAYER.radius).toBeLessThan(FLYING.reach - 0.2);
  });

  it("leaves Milo clear of it where he is set down", () => {
    for (const world of WORLDS) {
      const { vehicle, drive, parked } = parkedIn(world);
      const { events } = leaveVehicle({ ...drive, mode: "driving" }, vehicle);
      const out = events.find((e) => e.type === "out");
      // Out of the plane he steps down under her wing, which is solid only once he has come out from under it.
      if (!out || out.type !== "out" || vehicle.kind === "plane") continue;
      expect(gapTo(parked, out.x, out.z), world).toBeGreaterThan(PLAYER.radius + 0.05);
    }
    // And on open ground beside a kart, whichever side he has to get out on.
    const roads = vehicleIn("canyon")!.roads;
    const spot = setDownSpot({ x: 0, y: 0, z: 0, yaw: 0 }, { ...roads, obstacles: [], ground: () => 0, support: () => 0, surface: () => "sand" as never });
    expect(gapTo({ parts: PARKED.kart, x: 0, y: 0, z: 0, yaw: 0 }, spot.x, spot.z)).toBeGreaterThan(PLAYER.radius);
  });
});

describe("a hop that comes down on it", () => {
  const kart: Parked = { parts: PARKED.kart, x: 10, y: 1, z: 5, yaw: Math.PI / 2 };

  it("is getting in: from above, or against its side", () => {
    expect(comesDownOn(kart, { x: 10, y: 1.7, z: 5 }, 4)).toBe(true);
    // The kart points east: just off its left side.
    expect(comesDownOn(kart, { x: 10, y: 1.2, z: 5 - 0.6 - PLAYER.radius - 0.05 }, 4)).toBe(true);
  });

  it("does not sail across it: a running hop is caught while he is over it", () => {
    // From a step before its side, at a run, sideways over the narrow kart.
    let caught = false;
    for (let t = 0; t < (2 * PLAYER.jumpSpeed) / PLAYER.gravity; t += 1 / 30) {
      const up = PLAYER.jumpSpeed - PLAYER.gravity * t;
      const feet = { x: 10, y: 1 + PLAYER.jumpSpeed * t - (PLAYER.gravity * t * t) / 2, z: 4 + PLAYER.runSpeed * t };
      caught ||= comesDownOn(kart, feet, -up);
    }
    expect(caught).toBe(true);
  });

  it("is not a step off a kerb beside it, a hop on its way up there, or a hop past it or high over it", () => {
    const side = 5 - 0.6 - PLAYER.radius - 0.05;
    expect(comesDownOn(kart, { x: 10, y: 1.2, z: side }, 1)).toBe(false);
    expect(comesDownOn(kart, { x: 10, y: 1.2, z: side }, -6)).toBe(false);
    expect(comesDownOn(kart, { x: 10, y: 3.4, z: 5 }, 6)).toBe(false);
    expect(comesDownOn(kart, { x: 10, y: -1, z: 5 }, 6)).toBe(false);
    expect(comesDownOn(kart, { x: 10, y: 1.2, z: 5 + DRIVE.aside }, 6)).toBe(false);
  });

  it("is floating down on the plane under his parachute, too", () => {
    const { parked } = parkedIn("airfield");
    const wide = { x: parked.x + Math.cos(parked.yaw) * 2.1, y: parked.y + 1.3, z: parked.z - Math.sin(parked.yaw) * 2.1 };
    expect(comesDownOn(parked, { x: parked.x, y: parked.y + 1.3, z: parked.z }, PLAYER.chuteFall, true)).toBe(true);
    expect(comesDownOn(parked, wide, PLAYER.chuteFall, true)).toBe(true);
    expect(comesDownOn(parked, wide, PLAYER.chuteFall)).toBe(false);
  });

  it("works from the harbour's jetty, down into the boat", () => {
    const { parked } = parkedIn("harbour");
    expect(comesDownOn(parked, { x: parked.x, y: parked.y + 0.7, z: parked.z }, 5)).toBe(true);
  });
});

describe("nobody is shut in", () => {
  const kart: Parked = { parts: PARKED.kart, x: 0, y: 0, z: 0, yaw: 0 };

  it("by a vehicle that has come to stand on him: it is solid only once he has stepped out of it", () => {
    expect(leavesHimFree(kart, { x: 0, y: 0, z: 0 }, OPEN)).toBe(false);
    expect(leavesHimFree(kart, { x: 0.6 + PLAYER.radius - 0.02, y: 0, z: 0 }, OPEN)).toBe(false);
    expect(leavesHimFree(kart, { x: 0.6 + PLAYER.radius + 0.02, y: 0, z: 0 }, OPEN)).toBe(true);
  });

  it("between it and a wall: a pocket he could not walk out of keeps it open", () => {
    // A dead end as wide as the kart: walls on both sides and at the far end.
    const alley = { walks: (x: number, z: number) => Math.abs(x) < 0.9 && z < 3 };
    expect(leavesHimFree(kart, { x: 0, y: 0, z: 2 }, alley)).toBe(false);
    expect(leavesHimFree(kart, { x: 0, y: 0, z: -2 }, alley)).toBe(true);
    // With room to walk round it there is no pocket.
    expect(leavesHimFree(kart, { x: 0, y: 0, z: 2 }, { walks: (x, z) => Math.abs(x) < 1.8 && z < 3 })).toBe(true);
  });

  it("beside water that he does not go into: only the way he can walk counts", () => {
    const { vehicle, parked: boat } = parkedIn("harbour");
    const ground = walkedByRoad(vehicle.roads);
    // The boat lies at the edge of deep water: open to a boat, and no way for whoever is on foot.
    let [open, wet] = [0, 0];
    for (let a = 0; a < Math.PI * 2; a += 0.1) {
      const [x, z] = [boat.x + Math.sin(a) * 6, boat.z + Math.cos(a) * 6];
      if (vehicle.roads.ground(x, z) >= vehicle.roads.deepWater) continue;
      wet++;
      if (ground.walks(x, z)) open++;
    }
    expect(wet).toBeGreaterThan(5);
    expect(open).toBe(0);
  });

  it("where any of them waits: he can walk up to it and away again", () => {
    for (const world of WORLDS) {
      const { vehicle, parked } = parkedIn(world);
      const ground = walkedByRoad(vehicle.roads);
      let near = 0;
      for (let a = 0; a < Math.PI * 2; a += 0.4) {
        const far = (vehicle.reach ?? DRIVE.reach) - 0.3;
        const [x, z] = [parked.x + Math.sin(a) * far, parked.z + Math.cos(a) * far];
        if (gapTo(parked, x, z) > PLAYER.radius && ground.walks(x, z) && leavesHimFree(parked, { x, y: parked.y, z }, ground)) near++;
      }
      // The boat lies in deep water beside planks of its own: nobody walks there.
      if ((vehicle.kind as VehicleKind) !== "boat") expect(near, world).toBeGreaterThan(5);
    }
    const shimmer = startShimmer(GARDEN_AIR.landings[0], 0);
    const parked = parkedOf(null, null, shimmer)!;
    expect(leavesHimFree(parked, { x: parked.x + 2, y: parked.y - 0.5, z: parked.z }, walkedInGarden(GARDEN_AIR, parked.y - 0.5))).toBe(true);
  });
});
