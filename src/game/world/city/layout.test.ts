import { describe, expect, it } from "vitest";
import { PLAYER } from "@/game/config/player";
import { DRIVE } from "@/game/logic/freeDrive";
import { walkableFromStart } from "@/test/places";
import { solids } from "../clearance";
import { bridgeDeckHeight } from "../props";
import { getWorld } from "../worlds";
import { roadNearest } from "./circuit";
import {
  BRIDGES,
  CHIMES,
  COILS,
  FOOTBRIDGE,
  GARDEN_TUBS,
  GEAR_WORKS,
  GEMS,
  HANGAR,
  HELPERS,
  HOUSES,
  JOEYS,
  JOEY_BEDS,
  LAMPS,
  LETTER_HOUSE,
  MUSIC_BOX,
  NPCS,
  PARK_GEAR,
  SAUCER,
  SORTING_HOUSE,
  REELS,
  ROBOTS,
  ROOFS,
  ROOF_BRIDGES,
  SIGNPOST,
  STANDING,
  STARS,
  STEPS,
  TOWER,
  TOWER_BALCONY,
  WORKSHOP,
  buildClearZones,
  supportHeight,
} from "./layout";
import { BAY, CANAL, CIRCUIT, GAME_ROOMS, HOUSE_HALF, PATHS, SPAWN, SQUARE_SITE, TOWER_SITE } from "./sites";
import { BASE_HEIGHT, canalDistance, pathDistance, terrainHeight } from "./terrain";

type Spot = { x: number; z: number };
const apart = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.z - b.z);
/** How far a round thing is from an upright box of ground: less than nothing if it reaches in. */
const outside = (spot: Spot, room: { x: number; z: number; halfX: number; halfZ: number }) =>
  Math.hypot(Math.max(0, Math.abs(spot.x - room.x) - room.halfX), Math.max(0, Math.abs(spot.z - room.z) - room.halfZ));

const byId = (id: string) => STARS.find((s) => s.id === `city-star-${id}`)!;

describe("what is put by hand in Cogwheel City", () => {
  it("has as much of everything as a big world has", () => {
    expect(STARS).toHaveLength(20);
    expect(GEMS).toHaveLength(8);
    expect(NPCS.map((n) => n.name)).toEqual([
      "Kora the Koala",
      "Jett the Lynx",
      "Ada the Crow",
      "Gordon the Gorilla",
      "Greta the Gecko",
      "Iris the Lemur",
      "Pascal the Platypus",
    ]);
    expect(JOEYS.map((j) => j.name)).toEqual(["Widget", "Gadget", "Gizmo", "Sprocket", "Rivet"]);
    expect(ROBOTS).toHaveLength(6);
    expect(CHIMES).toHaveLength(8);
    expect(HOUSES.length).toBeGreaterThanOrEqual(14);
  });

  it("stands nothing on the race road or its verge, on a street or in the canal, and leaves room between any two things", () => {
    for (const [i, thing] of STANDING.entries()) {
      const what = `${thing.id} at ${thing.x},${thing.z}`;
      expect(roadNearest(thing.x, thing.z).distance - thing.radius, `${what} and the road`).toBeGreaterThan(CIRCUIT.halfWidth + 1.1);
      expect(pathDistance(thing.x, thing.z) - thing.radius, `${what} and the streets`).toBeGreaterThan(0.4);
      const wheel = thing.id.startsWith("city-water-wheel");
      if (!wheel) expect(canalDistance(thing.x, thing.z) - thing.radius, `${what} and the canal`).toBeGreaterThan(CANAL.bank - 0.6);
      for (const other of STANDING.slice(i + 1)) {
        // The flower box stands against the wheelhouse, and the water wheel is one thing, three rounds long.
        if (wheel && other.id.startsWith("city-water-wheel")) continue;
        if (thing.id === "city-wheelhouse" && other.id === "city-flower-box") continue;
        // The helper with the watering can stands at the tub it waters, too close for anybody to try to get in between.
        if (thing.id === "city-garden-tub-2" && other.id === "city-helper-water") {
          expect(apart(thing, other) - thing.radius - other.radius).toBeLessThan(0.6);
          continue;
        }
        expect(apart(thing, other) - thing.radius - other.radius, `${what} and ${other.id}`).toBeGreaterThan(1.5);
      }
      for (const npc of NPCS) expect(apart(thing, npc) - thing.radius, `${what} and ${npc.id}`).toBeGreaterThan(1.1);
    }
  });

  it("keeps the ground every game is played and watched on free of everything hard", () => {
    for (const room of GAME_ROOMS) {
      for (const thing of STANDING) expect(outside(thing, room) - thing.radius, `${thing.id} in the room of ${room.what}`).toBeGreaterThan(0);
      for (const solid of solids("city")) expect(outside(solid, room) - solid.reach, `something at ${solid.x.toFixed(1)},${solid.z.toFixed(1)} in the room of ${room.what}`).toBeGreaterThan(0);
      for (const step of STEPS) expect(outside(step, room) - step.radius, `${step.id} in the room of ${room.what}`).toBeGreaterThan(0);
      for (const star of STARS) if (star.ride !== "tube") expect(outside(star, room), `${star.id} in the room of ${room.what}`).toBeGreaterThan(0.8);
      for (const gem of GEMS) expect(outside(gem, room), `${gem.id} in the room of ${room.what}`).toBeGreaterThan(0.8);
      for (const robot of ROBOTS) expect(outside(robot, room), `${robot.id} in the room of ${room.what}`).toBeGreaterThan(0.8);
    }
  });

  it("has a helper robot at each of four places where there is something to do, facing its work and clear of whatever a child comes for", () => {
    const near = (task: string, spot: Spot, within: number) => expect(apart(HELPERS.find((h) => h.task === task)!, spot), task).toBeLessThan(within);
    expect(HELPERS.map((h) => h.task)).toEqual(["sweep", "water", "post", "flag"]);
    near("sweep", SQUARE_SITE, SQUARE_SITE.radius + 2);
    near("water", GARDEN_TUBS[1], 2.2);
    near("post", LETTER_HOUSE, 6.5);
    // By the line where the race begins, which the banner hangs over.
    near("flag", { x: LAMPS[1].x, z: LAMPS[1].z }, 5);
    for (const helper of HELPERS) {
      expect(STANDING).toContain(helper);
      expect(helper.y).toBeCloseTo(terrainHeight(helper.x, helper.z), 5);
      for (const thing of [...STARS, ...GEMS, ...JOEYS, ...ROBOTS, ...CHIMES, MUSIC_BOX, SIGNPOST]) expect(apart(helper, thing), `${helper.id} and ${"id" in thing ? thing.id : "the box or the signpost"}`).toBeGreaterThan(2.6);
      for (const coil of COILS) expect(apart(helper, coil) - coil.capRadius, helper.id).toBeGreaterThan(2.5);
    }
  });

  it("leaves the racer's bay and its way out to the road free", () => {
    // Straight on, as far as a child gets who only holds Go for a while.
    for (let along = -2; along <= 36; along += 1) {
      const spot = { x: BAY.x + along, z: BAY.z };
      for (const solid of solids("city")) expect(apart(spot, solid) - solid.reach, `${along} along, something at ${solid.x.toFixed(1)},${solid.z.toFixed(1)}`).toBeGreaterThan(1.6);
    }
    // Milo's near enough to it, coming from Jett, to be asked whether he wants to get in.
    const jett = NPCS.find((n) => n.id === "jett")!;
    expect(apart(jett, BAY)).toBeGreaterThan(DRIVE.reach + 1.2);
    expect(apart(jett, BAY)).toBeLessThan(9);
  });

  it("walls every house in square, with its door to a street or a path to it", () => {
    for (const house of HOUSES) {
      expect(house.radius, house.id).toBeGreaterThan(HOUSE_HALF);
      expect(house.radius, house.id).toBeLessThan(HOUSE_HALF * Math.SQRT2 + 0.01);
      const door = { x: house.x + Math.sin(house.yaw) * (HOUSE_HALF + 1), z: house.z + Math.cos(house.yaw) * (HOUSE_HALF + 1) };
      // A quarter turn or none: the walls run with the streets.
      expect(Math.abs(Math.sin(2 * house.yaw)), house.id).toBeLessThan(1e-9);
      for (const solid of solids("city")) if (apart(solid, house) > 0.01) expect(apart(door, solid) - solid.reach, `${house.id}'s door`).toBeGreaterThan(0.6);
    }
  });

  it("puts a cushion for each joey in the saucer beside the Copper Pot", () => {
    expect(JOEY_BEDS).toHaveLength(5);
    for (const [i, bed] of JOEY_BEDS.entries()) {
      expect(apart(bed, SAUCER)).toBeLessThan(SAUCER.radius - 0.4);
      for (const other of JOEY_BEDS.slice(i + 1)) expect(apart(bed, other)).toBeGreaterThan(0.8);
    }
  });

  it("holds the start banner up between lamps that stand beside the avenue, not on it", () => {
    const corners = LAMPS.slice(0, 4);
    for (const lamp of corners) {
      expect(Math.abs(lamp.x)).toBeGreaterThan(5.8);
      expect(Math.abs(Math.abs(lamp.z - 45) - CIRCUIT.halfWidth)).toBeLessThan(2.4);
    }
    expect(new Set(corners.map((lamp) => `${Math.sign(lamp.x)},${Math.sign(lamp.z - 45)}`)).size).toBe(4);
  });
});

describe("the walk over the roofs", () => {
  it("goes up by reels of wire that all but touch, each an easy hop from the one before, and from the last onto the first roof", () => {
    expect(REELS).toHaveLength(4);
    const jump = (PLAYER.jumpSpeed * PLAYER.jumpSpeed) / (2 * PLAYER.gravity);
    let top = BASE_HEIGHT;
    let from: Spot & { radius: number } = { ...REELS[0], radius: REELS[0].radius };
    for (const reel of REELS) {
      expect(reel.y + reel.height - top, reel.id).toBeGreaterThan(0.5);
      // As easy as the climbs of the other worlds: little more than half as high as he can hop, and no gap to fall into.
      expect(reel.y + reel.height - top, reel.id).toBeLessThan(jump * 0.6);
      expect(apart(reel, from) - reel.radius - from.radius, reel.id).toBeLessThan(0.2);
      top = reel.y + reel.height;
      from = reel;
    }
    const roof = ROOFS.find((r) => r.id === "city-roof-1")!;
    expect(roof.startHeight - top).toBeGreaterThan(0);
    expect(roof.startHeight - top).toBeLessThan(jump * 0.6);
    expect(Math.abs(from.x - roof.x) - from.radius - HOUSE_HALF).toBeLessThan(0.2);
    // None of them stands in another, nor in the wall.
    for (const [i, reel] of REELS.entries()) for (const other of REELS.slice(i + 1)) expect(apart(reel, other), `${reel.id} and ${other.id}`).toBeGreaterThan(reel.radius + other.radius);
    for (const reel of REELS) expect(roof.x - HOUSE_HALF - reel.x, reel.id).toBeGreaterThan(reel.radius);
    expect(Math.abs(from.z - roof.z)).toBeLessThan(HOUSE_HALF);
  });

  it("crosses from roof to roof by little bridges that rest on both", () => {
    expect(ROOF_BRIDGES).toHaveLength(2);
    for (const [i, bridge] of ROOF_BRIDGES.entries()) {
      for (const [end, house] of [[-1, i + 1], [1, i + 2]] as const) {
        const roof = ROOFS.find((r) => r.id === `city-roof-${house}`)!;
        const x = bridge.x + (bridge.dirX * bridge.length * end) / 2;
        const z = bridge.z + (bridge.dirZ * bridge.length * end) / 2;
        expect(Math.abs(x - roof.x), bridge.id).toBeLessThan(HOUSE_HALF - 0.1);
        expect(Math.abs(z - roof.z), bridge.id).toBeLessThan(HOUSE_HALF - 0.1);
        expect(bridgeDeckHeight(bridge, (bridge.length / 2) * end), bridge.id).toBeCloseTo(bridgeDeckHeight(roof, 0), 5);
      }
      // High enough over the ground for the racer and whoever is in it to go beneath.
      expect(bridgeDeckHeight(bridge, 0) - BASE_HEIGHT, bridge.id).toBeGreaterThan(4);
    }
    expect(supportHeight(byId("roofs").x, byId("roofs").z)).toBeGreaterThan(BASE_HEIGHT + 4);
    const gem = GEMS.find((g) => g.id === "city-gem-roof")!;
    expect(supportHeight(gem.x, gem.z)).toBeGreaterThan(BASE_HEIGHT + 4);
  });
});

describe("the bridge over the canal", () => {
  it("runs from bank to bank, level at both ends, with the water beneath its middle", () => {
    for (const end of [-1, 1]) {
      const z = FOOTBRIDGE.z + (FOOTBRIDGE.dirZ * FOOTBRIDGE.length * end) / 2;
      expect(terrainHeight(FOOTBRIDGE.x, z)).toBeCloseTo(BASE_HEIGHT, 5);
    }
    expect(FOOTBRIDGE.z).toBe(CANAL.z);
    expect(terrainHeight(FOOTBRIDGE.x, FOOTBRIDGE.z)).toBeLessThan(0);
    expect(roadNearest(FOOTBRIDGE.x, FOOTBRIDGE.z).distance - FOOTBRIDGE.width / 2).toBeGreaterThan(CIRCUIT.halfWidth + 1);
  });
});

describe("the balcony of the Tower of Mirrors", () => {
  it("is far too high to jump to, and holds a star and a gem on either side of the crown", () => {
    expect(TOWER_BALCONY.ride).toBe("tube");
    expect(TOWER_BALCONY.height).toBe(TOWER_SITE.balcony);
    const star = byId("tower");
    const gem = GEMS.find((g) => g.id === "city-gem-tower")!;
    expect(star.ride).toBe("tube");
    for (const thing of [star, gem]) {
      expect(supportHeight(thing.x, thing.z)).toBeCloseTo(TOWER.y + TOWER_SITE.balcony, 5);
      expect(apart(thing, TOWER)).toBeGreaterThan(TOWER_SITE.crown + 0.7);
      expect(apart(thing, TOWER)).toBeLessThan(TOWER_SITE.radius - 0.6);
    }
  });
});

describe("the stars caught by hopping in the racer", () => {
  const hopped = STARS.filter((s) => s.ride === "driving");

  it("hang over open road or street, one of them over the canal", () => {
    expect(hopped).toHaveLength(3);
    for (const star of hopped) {
      const onRoad = roadNearest(star.x, star.z).distance < CIRCUIT.halfWidth - 2;
      const onStreet = pathDistance(star.x, star.z) < -2;
      expect(onRoad || onStreet, star.id).toBe(true);
      // Nothing to run into on the way there or after it.
      for (const solid of solids("city")) expect(apart(star, solid) - solid.reach, star.id).toBeGreaterThan(3.5);
    }
    expect(hopped.filter((s) => canalDistance(s.x, s.z) < 0)).toHaveLength(1);
  });

  it("hang out of reach of a jump, from the ground and from the banks of the canal alike", () => {
    const jump = (PLAYER.jumpSpeed * PLAYER.jumpSpeed) / (2 * PLAYER.gravity);
    for (const star of hopped) expect(star.y - (BASE_HEIGHT + PLAYER.centerHeight + jump), star.id).toBeGreaterThan(PLAYER.collectRadius);
  });

  it("shows one of them to a child on foot, up the avenue from the start", () => {
    const star = byId("avenue");
    expect(star.x).toBe(SPAWN.x);
    expect(SPAWN.z - star.z).toBeLessThan(40);
  });
});

describe("the hints for what is hidden", () => {
  it("say behind of what is at the back of a building, and beside it of what is at its side", () => {
    const named = { "Gear Works": GEAR_WORKS, "Sorting House": SORTING_HOUSE, "Jett's hangar": HANGAR, "Ada's workshop": WORKSHOP, tower: TOWER };
    const wrong: string[] = [];
    let told = 0;
    for (const { hint, x, z } of [...STARS, ...GEMS]) {
      const [, building] = Object.entries(named).find(([name]) => hint.includes(name)) ?? [];
      const says = /behind|round the back/i.test(hint) ? "back" : /round the side/i.test(hint) ? "side" : null;
      if (!building || !says) continue;
      told++;
      // How far round from its front the place is: 0 right before it, 180 right behind it.
      const way = Math.atan2(x - building.x, z - building.z) - building.yaw;
      const round = (Math.abs(Math.atan2(Math.sin(way), Math.cos(way))) * 180) / Math.PI;
      if (says !== (round > 120 ? "back" : round > 60 ? "side" : "front")) wrong.push(`${hint} It is ${round.toFixed(0)} degrees round from the front`);
    }
    expect(wrong).toEqual([]);
    expect(told).toBeGreaterThanOrEqual(8);
  });
});

describe("walking round Cogwheel City", () => {
  const world = getWorld("city");
  const walkable = walkableFromStart(world);
  const near = (spot: Spot, reach = 1.5) => {
    for (let dx = -reach; dx <= reach; dx += 0.5) for (let dz = -reach; dz <= reach; dz += 0.5) if (Math.hypot(dx, dz) <= reach && walkable({ x: spot.x + dx, z: spot.z + dz })) return true;
    return false;
  };

  it("cannot walk into a building or out to sea, but wades the canal", () => {
    for (const thing of STANDING) if (thing.radius > 1.5) expect(walkable({ x: Math.round(thing.x), z: Math.round(thing.z) }), thing.id).toBe(false);
    expect(walkable({ x: 0, z: 101 })).toBe(false);
    expect(walkable({ x: -70, z: 4 })).toBe(true);
  });

  it("reaches every star, gem, joey and run-down robot on foot, but for those up on the roofs and the tower", () => {
    const up = new Set(["city-star-roofs", "city-star-tower", "city-gem-roof", "city-gem-tower"]);
    for (const spot of [...STARS, ...GEMS, ...JOEYS, ...ROBOTS]) {
      if (up.has(spot.id)) continue;
      const reach = spot.id === "city-star-park-gear" ? PARK_GEAR.radius + 1.5 : spot.id === "city-star-coil" ? 3 : 1.5;
      expect(near(spot, reach), spot.id).toBe(true);
    }
  });

  it("reaches every friend, the music box, the joeys' saucer, the reels, the coils, the racer and both ends of every bridge", () => {
    for (const npc of NPCS) expect(near(npc, 2), npc.id).toBe(true);
    expect(near(MUSIC_BOX, 2.5)).toBe(true);
    expect(near(SAUCER, SAUCER.radius + 1.5)).toBe(true);
    expect(near(REELS[0], REELS[0].radius + 1.5)).toBe(true);
    for (const coil of COILS) expect(near(coil, coil.capRadius + 1.5), coil.id).toBe(true);
    expect(near(BAY)).toBe(true);
    for (const z of [FOOTBRIDGE.z - 6, FOOTBRIDGE.z, FOOTBRIDGE.z + 6]) expect(near({ x: FOOTBRIDGE.x, z }, 1), `${z}`).toBe(true);
    for (const { points } of PATHS) for (const point of points) expect(near(point, 1), `${point.x},${point.z}`).toBe(true);
  });

  it("leaves nothing hard standing on a deck, but the reels and houses under the roofs", () => {
    for (const solid of solids("city")) {
      for (const b of BRIDGES) {
        if (b.id.startsWith("city-roof")) continue;
        const dx = solid.x - b.x;
        const dz = solid.z - b.z;
        const s = Math.abs(dx * b.dirX + dz * b.dirZ) - b.length / 2;
        const w = Math.abs(dx * b.dirZ - dz * b.dirX) - b.width / 2;
        expect(Math.max(s, w), `${solid.x.toFixed(1)},${solid.z.toFixed(1)} on ${b.id}`).toBeGreaterThan(solid.reach);
      }
    }
  });

  it("turns each clockwork robot to face the street a child comes from, with its key at its back", () => {
    for (const { id, x, z, turn } of ROBOTS) {
      const ahead = (far: number) => pathDistance(x + Math.sin(turn!) * far, z + Math.cos(turn!) * far);
      expect(ahead(3), id).toBeLessThan(ahead(0) - 1.2);
    }
  });

  it("gives everything that stands a name of its own", () => {
    const ids = STANDING.map((thing) => thing.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe("the ground kept clear of scenery", () => {
  it("covers every place a child comes to, and the camera's room behind the start", () => {
    const zones = buildClearZones();
    const covered = (spot: Spot, room: number) => zones.some((zone) => apart(zone, spot) <= zone.radius - room);
    for (const star of STARS) if (star.ride !== "tube") expect(covered(star, 1.5), star.id).toBe(true);
    for (const gem of GEMS) if (gem.id !== "city-gem-tower") expect(covered(gem, 1.2), gem.id).toBe(true);
    for (const joey of JOEYS) expect(covered(joey, 1.8), joey.id).toBe(true);
    for (const npc of NPCS) expect(covered(npc, 3), npc.id).toBe(true);
    for (const robot of ROBOTS) expect(covered(robot, 3), robot.id).toBe(true);
    for (const back of [4, 8, 12]) expect(covered({ x: SPAWN.x, z: SPAWN.z + back }, 3), `${back} behind the start`).toBe(true);
  });
});
