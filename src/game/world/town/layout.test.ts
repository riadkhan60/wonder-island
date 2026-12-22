import { describe, expect, it } from "vitest";
import { PLAYER } from "@/game/config/player";
import { FENCE_REACH } from "../clearance";
import { pathsDistance, polylineDistance } from "../curves";
import { slopeDegrees } from "../heights";
import { bridgeLocal } from "../props";
import {
  BALLOON,
  BRIDGES,
  CHIMES,
  CRANE,
  CUSHIONS,
  DIGGER_SHED,
  DOORS,
  FOUNTAIN,
  GEMS,
  HOME,
  HOUSES,
  KITS,
  KIT_NEST,
  KIT_PLACES,
  LODGE,
  MUSIC_BOX,
  NPCS,
  PIPE_ARC,
  RAMP,
  ROAD_BOLLARDS,
  ROAD_FENCES,
  SAND_PILE,
  SCALE,
  SIGNPOST,
  STARS,
  STEPS,
  TRUCK,
  YARD_PIPES,
  buildClearZones,
  supportHeight,
} from "./layout";
import {
  CRANE_PLOT,
  CUSHION,
  DIGGER_BAY,
  DIGGER_BAY_GROUND,
  FRIEND_SPOTS,
  HOUSE_PLOTS,
  HOUSE_RADIUS,
  MUSIC_CORNER,
  NEW_ROAD,
  NEW_ROAD_GROUND,
  PATHS,
  PAVED,
  PIPE_YARD,
  POND,
  QUARRY,
  RAMP_RUN,
  SCALE_YARD,
  SPAWN,
  STREAM,
  SQUARE,
  STREET,
  STREETS,
  type LevelRect,
} from "./sites";
import { BASE_HEIGHT, pathDistance, terrainHeight } from "./terrain";

type Spot = { x: number; z: number };

const apart = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.z - b.z);
const facing = (from: Spot, to: Spot) => Math.atan2(to.x - from.x, to.z - from.z);
/** How far in front of a thing a spot is, along the way the thing faces: less than nothing behind it. */
const ahead = (thing: Spot & { yaw: number }, p: Spot) => (p.x - thing.x) * Math.sin(thing.yaw) + (p.z - thing.z) * Math.cos(thing.yaw);
/** The tarmac of a street and the level verge either side of it. */
const CLEAR = STREET.halfWidth + STREET.verge;
const streetDistance = (p: Spot) => pathsDistance(STREETS, p.x, p.z);
/** How far a spot is from a patch of paved ground: 0 inside it. */
const rectDistance = (r: LevelRect, p: Spot) => Math.hypot(Math.max(r.west - p.x, 0, p.x - r.east), Math.max(r.north - p.z, 0, p.z - r.south));
/** The ground each game is played on, by the friend whose game it is. */
const GROUNDS = {
  digby: QUARRY.ground,
  nell: CRANE_PLOT.ground,
  hazel: NEW_ROAD_GROUND,
  mabel: SCALE_YARD.ground,
  sprout: RAMP_RUN.ground,
  wilf: PIPE_YARD.ground,
} as const;
const groundDistance = (p: Spot) => Math.min(...Object.values(GROUNDS).map((r) => rectDistance(r, p)));
const star = (id: string) => STARS.find((s) => s.id === `town-star-${id}`)!;
const gem = (id: string) => GEMS.find((g) => g.id === `town-gem-${id}`)!;
const jumpHeight = (PLAYER.jumpSpeed * PLAYER.jumpSpeed) / (2 * PLAYER.gravity);
const bea = NPCS.find((n) => n.id === "bea")!;
/** Points along a line, every `step` units. */
function along(points: readonly Spot[], step: number): Spot[] {
  const out: Spot[] = [];
  for (let i = 0; i + 1 < points.length; i++) {
    const a = points[i];
    const b = points[i + 1];
    const length = apart(a, b);
    for (let s = 0; s <= length; s += step) out.push({ x: a.x + ((b.x - a.x) * s) / length, z: a.z + ((b.z - a.z) * s) / length });
  }
  return out;
}
/** Which side of the stream a spot is on: less than nothing on its north side, away from the town. */
function southOfStream(p: Spot): number {
  const line = STREAM.points;
  for (let i = 0; i + 1 < line.length; i++) {
    const a = line[i];
    const b = line[i + 1];
    if (p.x >= a.x && p.x <= b.x) return p.z - (a.z + ((b.z - a.z) * (p.x - a.x)) / (b.x - a.x));
  }
  throw new Error(`no stream at ${p.x}`);
}

/** Everything that stands on the ground and is hard to the touch, with how far it reaches. */
const STANDING = [
  ...HOUSES,
  DIGGER_SHED,
  LODGE,
  FOUNTAIN,
  CRANE,
  SCALE,
  RAMP,
  TRUCK,
  SAND_PILE,
  YARD_PIPES,
  { ...HOME },
  ...STEPS,
  ...CUSHIONS.map((c) => ({ x: c.x, z: c.z, radius: c.capRadius })),
];
/** What stands on a game's ground on purpose, because the game is played with it. */
const MACHINES = new Set<unknown>([CRANE, SCALE, RAMP, TRUCK, SAND_PILE, YARD_PIPES]);

describe("the houses of Builder's Town", () => {
  it("builds six half-built houses along the streets, each with a door to paint facing the street", () => {
    expect(HOUSES.map((h) => h.id)).toEqual([1, 2, 3, 4, 5, 6].map((n) => `town-house-${n}`));
    expect(DOORS.map((d) => d.id)).toEqual([1, 2, 3, 4, 5, 6].map((n) => `town-door-${n}`));
    HOUSES.forEach((house, i) => {
      const plot = HOUSE_PLOTS[i];
      expect(house.x).toBe(plot.x);
      expect(house.z).toBe(plot.z);
      expect(house.yaw).toBe(plot.yaw);
      expect(house.radius).toBe(HOUSE_RADIUS);
      // The door waits on the porch, a step out from the front wall, straight out from the middle of the house.
      const door = DOORS[i];
      const aside = (door.x - house.x) * Math.cos(house.yaw) - (door.z - house.z) * Math.sin(house.yaw);
      expect(ahead(house, door), house.id).toBeGreaterThan(house.radius + 1.5);
      expect(ahead(house, door), house.id).toBeLessThan(house.radius + 2.2);
      expect(Math.abs(aside), house.id).toBeLessThan(1e-9);
      // It lies along the porch, pointing at the house it is for, and at the hole it will be hung in.
      expect(door.turn, house.id).toBe(house.yaw);
      // A street lies a few steps on from the door: walking on, Milo comes nearer to it.
      const out = { x: door.x + Math.sin(house.yaw) * 2, z: door.z + Math.cos(house.yaw) * 2 };
      expect(streetDistance(out), house.id).toBeLessThan(streetDistance(door) - 1.5);
      expect(streetDistance(door), house.id).toBeLessThan(CLEAR + 2);
      // But the door stands off the tarmac and its verge, out of the digger's way.
      expect(streetDistance(door), house.id).toBeGreaterThanOrEqual(CLEAR + 0.5);
    });
  });

  it("gives every door its own spot, far from the next, on level ground", () => {
    for (const [i, door] of DOORS.entries()) {
      expect(door.y).toBeCloseTo(BASE_HEIGHT, 6);
      expect(slopeDegrees(terrainHeight, door.x, door.z), door.id).toBeLessThan(1);
      for (const other of DOORS.slice(i + 1)) expect(apart(door, other), `${door.id} vs ${other.id}`).toBeGreaterThan(10);
    }
  });
});

describe("the buildings, machines and things to climb in Builder's Town", () => {
  it("stands every building and machine on the ground, off the streets and their verges, and off the games' ground unless the game is played with it", () => {
    for (const thing of [...HOUSES, DIGGER_SHED, LODGE, FOUNTAIN, CRANE, SCALE, RAMP, TRUCK, SAND_PILE, YARD_PIPES, HOME]) {
      expect(thing.y).toBeCloseTo(terrainHeight(thing.x, thing.z), 6);
    }
    for (const thing of STANDING) {
      const what = `something at ${thing.x.toFixed(1)}, ${thing.z.toFixed(1)}`;
      expect(streetDistance(thing) - thing.radius, what).toBeGreaterThanOrEqual(CLEAR);
      if (!MACHINES.has(thing)) expect(groundDistance(thing) - thing.radius, what).toBeGreaterThan(0.5);
    }
    // The machines stand where their games are played.
    expect(apart(TRUCK, QUARRY.truck)).toBe(0);
    expect(TRUCK.yaw).toBe(QUARRY.truck.yaw);
    expect(apart(SAND_PILE, QUARRY.pile)).toBe(0);
    expect(apart(CRANE, CRANE_PLOT.mast)).toBe(0);
    expect(apart(SCALE, SCALE_YARD.scale)).toBe(0);
    for (const machine of [TRUCK, SAND_PILE]) expect(rectDistance(QUARRY.ground, machine) + machine.radius).toBeLessThan(machine.radius + 1e-9);
    expect(rectDistance(CRANE_PLOT.ground, CRANE)).toBe(0);
    expect(rectDistance(SCALE_YARD.ground, SCALE)).toBe(0);
    // The pipes that lie in the square between games keep to the middle of their yard, all of them inside its trench.
    expect(apart(YARD_PIPES, PIPE_YARD)).toBe(0);
    const trench = PIPE_YARD.ground;
    expect(Math.min(YARD_PIPES.x - trench.west, trench.east - YARD_PIPES.x, YARD_PIPES.z - trench.north, trench.south - YARD_PIPES.z)).toBeGreaterThanOrEqual(YARD_PIPES.radius);
    // The ramp runs down from where the barrel waits, the way it rolls.
    expect(RAMP.yaw).toBe(RAMP_RUN.yaw);
    expect(RAMP.x).toBeCloseTo(RAMP_RUN.x + (Math.sin(RAMP_RUN.yaw) * RAMP_RUN.foot) / 2, 6);
    expect(RAMP.z).toBeCloseTo(RAMP_RUN.z + (Math.cos(RAMP_RUN.yaw) * RAMP_RUN.foot) / 2, 6);
    expect(rectDistance(RAMP_RUN.ground, RAMP)).toBe(0);
    // The fountain on the square, at the head of the pipe yard.
    expect(rectDistance(PAVED[0], FOUNTAIN)).toBe(0);
    expect(FOUNTAIN.z).toBeLessThan(PIPE_YARD.ground.north);
  });

  it("parks the digger in its bay beside the shed, in the corner of two streets and open to both, pointing out over the ramp lane and up through the town", () => {
    expect(rectDistance(DIGGER_BAY_GROUND, DIGGER_BAY)).toBe(0);
    expect(apart(DIGGER_BAY, DIGGER_SHED) - DIGGER_SHED.radius).toBeGreaterThan(1.5);
    // The shed's door opens square onto the bay.
    expect(DIGGER_SHED.yaw).toBeCloseTo(Math.PI / 2, 6);
    expect(DIGGER_SHED.z).toBeGreaterThan(DIGGER_BAY_GROUND.north);
    expect(DIGGER_SHED.z).toBeLessThan(DIGGER_BAY_GROUND.south);
    // The digger points north, away from the hut and the balloon.
    expect(Math.cos(DIGGER_BAY.yaw)).toBeCloseTo(-1, 6);
    // The bay runs right up to the tarmac of the main street and of the lane to the ramp.
    const lane = STREETS[3][0].z;
    expect(DIGGER_BAY_GROUND.east).toBeGreaterThan(-STREET.halfWidth);
    expect(streetDistance({ x: 0, z: DIGGER_BAY.z })).toBeLessThan(0.01);
    expect(DIGGER_BAY_GROUND.north).toBeLessThan(lane + STREET.halfWidth);
    expect(streetDistance({ x: DIGGER_BAY.x, z: lane })).toBeLessThan(0.01);
    // Nothing is in the way: not over the lane, nor over the grass to the cross street, nor between the houses beyond it.
    const inTheWay = [...STANDING, ...NPCS.map((n) => ({ x: n.x, z: n.z, radius: 0.8 })), { x: SIGNPOST.x, z: SIGNPOST.z, radius: 0.3 }, BALLOON];
    for (let z = DIGGER_BAY.z; z >= SQUARE.south; z -= 0.5) {
      for (const thing of inTheWay) expect(apart({ x: DIGGER_BAY.x, z }, thing) - thing.radius, `at ${z}`).toBeGreaterThan(1.5);
    }
  });

  it("crosses the stream with a footbridge and a road bridge wide enough for the digger", () => {
    expect(BRIDGES.map((b) => b.id)).toEqual(["town-footbridge", "town-road-bridge"]);
    for (const bridge of BRIDGES) {
      // Across the stream, over its deep middle.
      expect(polylineDistance(STREAM.points, bridge.x, bridge.z), bridge.id).toBeLessThan(0.5);
      expect(terrainHeight(bridge.x, bridge.z), bridge.id).toBeLessThan(-0.75);
      expect(supportHeight(bridge.x, bridge.z), bridge.id).toBeGreaterThan(BASE_HEIGHT);
      expect(Math.sign(southOfStream(endOf(bridge, -1)))).toBe(-Math.sign(southOfStream(endOf(bridge, 1))));
      for (const end of [-1, 1] as const) {
        // Each end rests on a dry bank, past the water and the slope down to it, level with the ground.
        const at = endOf(bridge, end, 0.2);
        expect(polylineDistance(STREAM.points, at.x, at.z), bridge.id).toBeGreaterThan(STREAM.halfWidth + STREAM.bank + 1);
        expect(terrainHeight(at.x, at.z), bridge.id).toBeGreaterThan(1.2);
        expect(supportHeight(at.x, at.z) - terrainHeight(at.x, at.z), bridge.id).toBeLessThan(0.15);
        expect(supportHeight(at.x, at.z) - terrainHeight(at.x, at.z), bridge.id).toBeGreaterThan(0);
      }
    }
    const [foot, road] = BRIDGES;
    // The footbridge carries the path from the square on towards the music corner.
    for (const end of [-1, 1] as const) expect(pathsDistance(PATHS, endOf(foot, end).x, endOf(foot, end).z)).toBeLessThan(1);
    // The road bridge carries a street over, as wide as the street, and rises gently enough for the digger.
    expect(road.width).toBeGreaterThanOrEqual(2 * STREET.halfWidth);
    for (const end of [-1, 1] as const) expect(streetDistance(endOf(road, end))).toBeLessThan(0.5);
    for (let s = -road.length / 2; s + 0.5 <= road.length / 2; s += 0.5) {
      const a = { x: road.x + road.dirX * s, z: road.z + road.dirZ * s };
      const b = { x: road.x + road.dirX * (s + 0.5), z: road.z + road.dirZ * (s + 0.5) };
      expect(Math.abs(supportHeight(b.x, b.z) - supportHeight(a.x, a.z)) / 0.5, `at ${s}`).toBeLessThan(0.2);
    }
  });

  it("stacks bricks into three steps beside the last house, each a hop up from the last, with a star on top", () => {
    expect(STEPS.map((s) => s.id)).toEqual(["town-bricks-1", "town-bricks-2", "town-bricks-3"]);
    let below = terrainHeight(STEPS[0].x, STEPS[0].z);
    for (const step of STEPS) {
      expect(step.y).toBeCloseTo(BASE_HEIGHT, 6);
      expect(step.y + step.height - below, step.id).toBeLessThan(jumpHeight * 0.75);
      expect(step.y + step.height - below, step.id).toBeGreaterThan(0.3);
      below = step.y + step.height;
    }
    // Side by side, so each is a short hop from the one before.
    for (let i = 1; i < STEPS.length; i++) expect(apart(STEPS[i], STEPS[i - 1]) - STEPS[i].radius - STEPS[i - 1].radius).toBeLessThan(0.3);
    const top = STEPS[STEPS.length - 1];
    expect(apart(star("bricks"), top)).toBeLessThan(0.1);
    expect(supportHeight(top.x, top.z)).toBeCloseTo(top.y + top.height, 6);
    // The lowest stack is the one nearest the street, where Milo comes from.
    expect(streetDistance(STEPS[0])).toBeLessThan(streetDistance(top));
  });

  it("lays a bouncy cushion with a star above it, out of reach of a jump and in the way of a bounce", () => {
    expect(CUSHIONS).toHaveLength(1);
    const [cushion] = CUSHIONS;
    expect(cushion.id).toBe("town-cushion");
    expect(cushion.x).toBe(CUSHION.x);
    expect(cushion.z).toBe(CUSHION.z);
    expect(cushion.y).toBeCloseTo(BASE_HEIGHT, 6);
    expect(slopeDegrees(terrainHeight, cushion.x, cushion.z)).toBeLessThan(1);
    const s = star("cushion");
    expect(apart(s, cushion)).toBeLessThan(0.1);
    expect(s.y - (cushion.y + PLAYER.centerHeight + jumpHeight)).toBeGreaterThan(PLAYER.collectRadius);
    const bounce = (cushion.bounceSpeed * cushion.bounceSpeed) / (2 * PLAYER.gravity);
    expect(s.y - (cushion.y + cushion.capHeight + PLAYER.centerHeight + bounce)).toBeLessThan(0);
  });
});

/** A point on a bridge's centre line, `inset` in from one end: -1 for the end its deck starts at, 1 for the other. */
function endOf(bridge: (typeof BRIDGES)[number], end: -1 | 1, inset = 0): Spot {
  const s = end * (bridge.length / 2 - inset);
  return { x: bridge.x + bridge.dirX * s, z: bridge.z + bridge.dirZ * s };
}

describe("friends, kits, stars and gems in Builder's Town", () => {
  it("stands each game's friend beside its ground, looking at where Milo walks up", () => {
    expect(NPCS.map((n) => n.id)).toEqual(["bea", "digby", "nell", "hazel", "mabel", "sprout", "wilf"]);
    expect(NPCS.map((n) => n.name)).toEqual([
      "Bea the Beaver",
      "Digby the Badger",
      "Nell the Pelican",
      "Hazel the Woodpecker",
      "Mabel the Pig",
      "Sprout the Hamster",
      "Wilf the Mole",
    ]);
    expect(NPCS.map((n) => n.species)).toEqual(["beaver", "badger", "pelican", "woodpecker", "pig", "hamster", "mole"]);
    for (const npc of NPCS) {
      const spot = FRIEND_SPOTS[npc.id as keyof typeof FRIEND_SPOTS];
      expect(npc.x).toBe(spot.x);
      expect(npc.z).toBe(spot.z);
      expect(npc.y).toBeCloseTo(terrainHeight(npc.x, npc.z), 6);
      // Every game is played out in the town, so nobody has a play mat.
      expect(npc.stage).toBeUndefined();
      // Off the streets, out of the digger's way, and off every game's ground.
      expect(streetDistance(npc), npc.id).toBeGreaterThan(CLEAR + 1);
      expect(groundDistance(npc), npc.id).toBeGreaterThan(1);
      // A step along the way they face is nearer a street or a path than they are, or on one.
      const step = { x: npc.x + Math.sin(npc.yaw) * 2, z: npc.z + Math.cos(npc.yaw) * 2 };
      expect(pathDistance(step.x, step.z), npc.id).toBeLessThan(Math.max(1.2, pathDistance(npc.x, npc.z)));
    }
    // Each friend with a game waits right beside its ground.
    for (const [id, ground] of Object.entries(GROUNDS)) expect(rectDistance(ground, NPCS.find((n) => n.id === id)!), id).toBeLessThan(6);
  });

  it("builds Bea's lodge by the pond with a bed for each kit", () => {
    // On the bank of the pond, on dry level ground.
    expect(apart(LODGE, POND) - POND.radius - POND.shore).toBeLessThan(8);
    expect(apart(LODGE, POND) - LODGE.radius).toBeGreaterThan(POND.radius + POND.shore);
    expect(LODGE.y).toBeCloseTo(BASE_HEIGHT, 6);
    // Its door opens onto the kits' nest, right beside Bea, and the nest is clear of its walls.
    expect(Math.cos(LODGE.yaw - facing(LODGE, KIT_NEST))).toBeCloseTo(1, 6);
    expect(apart(KIT_NEST, LODGE) - LODGE.radius - KIT_NEST.radius).toBeGreaterThan(0.4);
    expect(apart(KIT_NEST, bea)).toBeGreaterThan(2);
    expect(apart(KIT_NEST, bea)).toBeLessThan(5);
    expect(KIT_PLACES).toHaveLength(KITS.length);
    for (const place of KIT_PLACES) {
      expect(apart(place, KIT_NEST)).toBeLessThan(KIT_NEST.radius);
      expect(terrainHeight(place.x, place.z)).toBeCloseTo(BASE_HEIGHT, 6);
    }
    // The path from the square leads to the nest and stops short of it.
    const off = pathDistance(KIT_NEST.x, KIT_NEST.z) - KIT_NEST.radius;
    expect(off).toBeGreaterThan(0.2);
    expect(off).toBeLessThan(3);
  });

  it("hides the five kits far apart, never on a street or where a game is played", () => {
    expect(KITS.map((k) => k.id)).toEqual(["birch", "willow", "rowan", "alder", "acorn"]);
    expect(KITS.map((k) => k.name)).toEqual(["Birch", "Willow", "Rowan", "Alder", "Acorn"]);
    for (const [i, kit] of KITS.entries()) {
      expect(kit.y).toBeCloseTo(terrainHeight(kit.x, kit.z), 6);
      expect(streetDistance(kit), kit.id).toBeGreaterThan(CLEAR + 2);
      expect(groundDistance(kit), kit.id).toBeGreaterThan(2);
      expect(apart(kit, bea), kit.id).toBeGreaterThan(12);
      for (const thing of STANDING) expect(apart(kit, thing) - thing.radius, kit.id).toBeGreaterThan(1);
      for (const other of KITS.slice(i + 1)) expect(apart(kit, other), `${kit.id} vs ${other.id}`).toBeGreaterThan(20);
    }
  });

  it("stands the pipe tops on an arc open to the south, lowest note on Milo's left as he faces them", () => {
    expect(PIPE_ARC.x).toBe(MUSIC_CORNER.x);
    expect(PIPE_ARC.z).toBe(MUSIC_CORNER.z);
    expect(PIPE_ARC.radius).toBe(MUSIC_CORNER.radius);
    expect(CHIMES.map((c) => c.id)).toEqual([1, 2, 3, 4, 5, 6, 7, 8].map((n) => `town-pipe-${n}`));
    for (const pipe of CHIMES) {
      expect(apart(pipe, PIPE_ARC), pipe.id).toBeCloseTo(PIPE_ARC.radius, 6);
      expect(pipe.z, pipe.id).toBeLessThanOrEqual(PIPE_ARC.z + 0.001);
    }
    // Looking north at them from the box, west is on the left.
    for (let i = 1; i < CHIMES.length; i++) expect(CHIMES[i].x, CHIMES[i].id).toBeGreaterThan(CHIMES[i - 1].x);
    expect(MUSIC_BOX.z).toBeGreaterThan(PIPE_ARC.z);
    expect(Math.cos(MUSIC_BOX.yaw)).toBeCloseTo(1, 6);
    expect(star("pipes").x).toBe(PIPE_ARC.x);
    expect(star("pipes").z).toBe(PIPE_ARC.z);
  });

  it("keeps every star clear of anything hard, and every star on foot off the games' ground", () => {
    const onPurpose = new Set(["town-star-bricks", "town-star-cushion"]);
    for (const s of STARS) {
      if (onPurpose.has(s.id)) continue;
      for (const thing of STANDING) expect(apart(s, thing) - thing.radius, s.id).toBeGreaterThan(1.2);
      expect(groundDistance(s), s.id).toBeGreaterThan(1);
    }
  });

  it("gives every star a hint that reads as a sentence", () => {
    for (const s of STARS) {
      expect(s.id.startsWith("town-star-"), s.id).toBe(true);
      expect(s.hint, s.id).toMatch(/^[A-Z].*[.!]$/);
    }
    // Two stars wait on the bridges over the stream, on the decks themselves.
    for (const [id, bridge] of [["footbridge", BRIDGES[0]], ["road-bridge", BRIDGES[1]]] as const) {
      const { s, w } = bridgeLocal(bridge, star(id).x, star(id).z);
      expect(Math.abs(s), id).toBeLessThan(bridge.length / 2 - 1);
      expect(Math.abs(w), id).toBeLessThan(bridge.width / 2);
    }
  });

  it("tucks each gem behind the thing its hint names", () => {
    // Behind Milo's hut: further from where he starts than the hut is.
    expect(apart(gem("hut"), SPAWN)).toBeGreaterThan(apart(HOME, SPAWN) + HOME.radius);
    expect(apart(gem("hut"), HOME) - HOME.radius).toBeLessThan(3);
    // Round the back of the digger shed, and of Bea's lodge: on the side away from the door.
    for (const [id, building] of [["shed", DIGGER_SHED], ["lodge", LODGE]] as const) {
      expect(apart(gem(id), building) - building.radius, id).toBeLessThan(3);
      expect(ahead(building, gem(id)), id).toBeLessThan(-building.radius);
    }
    // Behind the fountain: on its far side from the main street.
    expect(apart(gem("fountain"), FOUNTAIN) - FOUNTAIN.radius).toBeLessThan(3);
    expect(gem("fountain").z).toBeLessThan(FOUNTAIN.z - 1);
    // Over the footbridge, on the far bank of the stream.
    expect(southOfStream(gem("footbridge"))).toBeLessThan(-STREAM.halfWidth - STREAM.bank);
    expect(apart(gem("footbridge"), endOf(BRIDGES[0], -1))).toBeLessThan(5);
    // Past the weighbridge, on the side away from the lane.
    expect(gem("weighbridge").x).toBeGreaterThan(SCALE_YARD.ground.east);
    expect(rectDistance(SCALE_YARD.ground, gem("weighbridge"))).toBeLessThan(6);
    // At the foot of the sand hill.
    expect(apart(gem("hill"), QUARRY.hill)).toBeGreaterThan(QUARRY.hill.radius - 1);
    expect(apart(gem("hill"), QUARRY.hill)).toBeLessThan(QUARRY.hill.radius + 3);
    // Behind the brick stacks, on the side away from the street.
    const top = STEPS[STEPS.length - 1];
    expect(apart(gem("bricks"), top) - top.radius).toBeLessThan(5);
    expect(gem("bricks").z).toBeLessThan(Math.min(...STEPS.map((s) => s.z - s.radius)));
  });

  it("hides no gem on a street, on a game's ground or inside anything", () => {
    for (const g of GEMS) {
      expect(g.id.startsWith("town-gem-"), g.id).toBe(true);
      expect(streetDistance(g), g.id).toBeGreaterThan(CLEAR);
      expect(groundDistance(g), g.id).toBeGreaterThan(0.5);
      for (const thing of STANDING) expect(apart(g, thing) - thing.radius, g.id).toBeGreaterThan(0.9);
    }
  });
});

describe("the ground kept clear of trees, rocks and building things in Builder's Town", () => {
  const zones = buildClearZones();
  const covered = (p: Spot, margin = 0) => zones.some((zone) => apart(zone, p) + margin <= zone.radius);

  it("keeps the streets, the square, the new road and every game's ground clear, verges and all", () => {
    for (const street of STREETS) {
      for (const p of along(street, 1.5)) expect(covered(p, CLEAR), `${p.x.toFixed(1)}, ${p.z.toFixed(1)}`).toBe(true);
    }
    for (const rect of [...PAVED, PIPE_YARD.ground]) {
      for (let x = rect.west; x <= rect.east; x += 1) {
        for (let z = rect.north; z <= rect.south; z += 1) expect(covered({ x, z }, 1), `${x}, ${z}`).toBe(true);
      }
    }
    for (const bridge of BRIDGES) {
      for (let s = -bridge.length / 2; s <= bridge.length / 2; s += 1) {
        expect(covered({ x: bridge.x + bridge.dirX * s, z: bridge.z + bridge.dirZ * s }, bridge.width / 2 + 0.5), `${bridge.id} at ${s}`).toBe(true);
      }
    }
  });

  it("keeps the start, every find and every building clear", () => {
    expect(covered(SPAWN, 5)).toBe(true);
    for (const s of STARS) expect(covered(s, 2), s.id).toBe(true);
    for (const g of GEMS) expect(covered(g, 1.5), g.id).toBe(true);
    for (const k of KITS) expect(covered(k, 2), k.id).toBe(true);
    for (const d of DOORS) expect(covered(d, 3.5), d.id).toBe(true);
    for (const c of CHIMES) expect(covered(c, 1.5), c.id).toBe(true);
    for (const thing of STANDING) expect(covered(thing, thing.radius + 1), `something at ${thing.x}, ${thing.z}`).toBe(true);
    for (const npc of NPCS) expect(covered(npc, 3), npc.id).toBe(true);
    expect(covered(KIT_NEST, KIT_NEST.radius + 1)).toBe(true);
    expect(covered(MUSIC_BOX, 4)).toBe(true);
    // Bea's pond and its shore.
    expect(covered(POND, POND.radius + 1)).toBe(true);
  });
});

describe("the new road's fences and bollards in Builder's Town", () => {
  const end = NEW_ROAD.z - NEW_ROAD.length;

  it("fences both sides of the new road, from ten metres up it to its far end, within a metre of its paving", () => {
    expect(ROAD_FENCES).toHaveLength(2);
    const sides = ROAD_FENCES.map((run) => run.ax - NEW_ROAD.x).sort((a, b) => a - b);
    expect(sides[0]).toBeLessThan(0);
    expect(sides[1]).toBeGreaterThan(0);
    for (const run of ROAD_FENCES) {
      // Straight up one side of the road, which runs north.
      expect(run.bx).toBe(run.ax);
      const side = Math.abs(run.ax - NEW_ROAD.x);
      expect(side).toBeGreaterThan(NEW_ROAD.halfWidth);
      expect(side).toBeLessThanOrEqual(NEW_ROAD.halfWidth + 1);
      expect(Math.max(run.az, run.bz)).toBeCloseTo(NEW_ROAD.z - 10, 6);
      expect(Math.min(run.az, run.bz)).toBeCloseTo(end, 6);
    }
  });

  it("closes the far end of the new road with a row of bollards from fence to fence, far enough apart for Milo to walk between", () => {
    const west = Math.min(...ROAD_FENCES.map((run) => run.ax));
    const east = Math.max(...ROAD_FENCES.map((run) => run.ax));
    expect(ROAD_BOLLARDS.length).toBeGreaterThan(1);
    for (const bollard of ROAD_BOLLARDS) {
      expect(bollard.z).toBeCloseTo(end, 6);
      expect(bollard.x).toBeGreaterThan(west);
      expect(bollard.x).toBeLessThan(east);
    }
    const row = [{ x: west, radius: FENCE_REACH }, ...[...ROAD_BOLLARDS].sort((a, b) => a.x - b.x), { x: east, radius: FENCE_REACH }];
    for (let i = 1; i < row.length; i++) {
      expect(row[i].x - row[i - 1].x - row[i].radius - row[i - 1].radius, `${row[i].x}`).toBeGreaterThan(2 * PLAYER.radius + 0.3);
    }
  });
});
