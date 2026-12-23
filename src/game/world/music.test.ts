/**
 * The music corners: a music box in every world, with singing stones behind
 * it. They came to the first five worlds in a later update, so, like the
 * jobs, they have no keep-clear zone of their own there; instead the scenery
 * that grew in their way is taken out afterwards. (Sunny Savanna's little
 * drums were there from the start, on a clearing of their own.) Every corner
 * is checked here against the scenery as it grows today, against everything
 * else a child comes to a place for, and for a way there on foot.
 */
import { describe, expect, it } from "vitest";
import { apart, roomNeeded, walkableFromStart } from "@/test/places";
import { crowns, solids } from "./clearance";
import { slopeDegrees } from "./heights";
import { MUSIC_ARC, leavesRoomForMusic, nearMusicBox, stonesBehind } from "./music";
import { WORLD_IDS, type ChimeSpec, type WorldId } from "./types";
import { BARREL_ARC } from "./canyon/layout";
import { CHIME_ARC as JUNGLE_ARC } from "./jungle/layout";
import { CHIME_ARC as MOON_ARC } from "./moon/layout";
import { CHIME_ARC as REEF_ARC } from "./reef/layout";
import { BELL_ARC } from "./peaks/layout";
import { PIPE_ARC } from "./town/layout";
import { SLEEPER_ARC } from "./railway/layout";
import { FLOAT_ARC } from "./harbour/layout";
import { TOADSTOOLS } from "./garden/sites";
import { CUSHION_ARC } from "./castle/layout";
import { MUSIC_SITE as LANTERN_ARC } from "./funfair/sites";
import { MUSIC_SITE as PROPELLER_ARC } from "./airfield/sites";
import { CHIME_ARC as SAVANNA_ARC } from "./savanna/layout";
import { CHIME_ARC as VALLEY_ARC } from "./valley/layout";
import { getWorld } from "./worlds";

const flat = () => 1.5;

/** Where Milo stands to play the box: in front of it, the way it faces. */
const inFront = (box: { x: number; z: number; yaw: number }, distance: number) => ({
  x: box.x + Math.sin(box.yaw) * distance,
  z: box.z + Math.cos(box.yaw) * distance,
});

/** How far to Milo's right a point is, as he stands in front of the box looking at it. */
const toTheRight = (box: { x: number; z: number; yaw: number }, p: { x: number; z: number }) =>
  (p.x - box.x) * Math.cos(box.yaw) - (p.z - box.z) * Math.sin(box.yaw);

/** The far edge of a stone, as seen from its box: where Milo stands on it farthest from the box. */
const farEdge = (box: { x: number; z: number }, stone: { x: number; z: number; radius: number }) => {
  const out = Math.hypot(stone.x - box.x, stone.z - box.z);
  return { x: box.x + ((stone.x - box.x) * (out + stone.radius)) / out, z: box.z + ((stone.z - box.z) * (out + stone.radius)) / out };
};

/** How far behind the box a point is, as Milo looks at it from the front. */
const behind = (box: { x: number; z: number; yaw: number }, p: { x: number; z: number }) =>
  -((p.x - box.x) * Math.sin(box.yaw) + (p.z - box.z) * Math.cos(box.yaw));

describe("the singing stones behind a music box", () => {
  const box = { x: 4, z: -2, yaw: 0.9 };
  const stones = stonesBehind(box, 5, "test-stone-", flat);

  it("lays the stones out on an arc round the box, each one note higher than the last", () => {
    expect(stones.map((s) => s.id)).toEqual(["test-stone-1", "test-stone-2", "test-stone-3", "test-stone-4", "test-stone-5"]);
    expect(stones.map((s) => s.note)).toEqual([0, 1, 2, 3, 4]);
    for (const stone of stones) {
      expect(apart(stone, box)).toBeCloseTo(MUSIC_ARC.radius, 5);
      expect(stone.radius).toBe(MUSIC_ARC.stoneRadius);
      expect(stone.y).toBe(1.5);
    }
  });

  it("puts every stone behind the box, from Milo's left to his right as he faces it, like the keys of a piano", () => {
    for (const stone of stones) expect(behind(box, stone), stone.id).toBeGreaterThan(0.5);
    for (let i = 1; i < stones.length; i++) expect(toTheRight(box, stones[i])).toBeGreaterThan(toTheRight(box, stones[i - 1]));
    expect(toTheRight(box, stones[0])).toBeLessThan(-2.5);
    expect(toTheRight(box, stones[4])).toBeGreaterThan(2.5);
  });

  it("spaces the stones evenly, with room to stand between two", () => {
    const gaps = stones.slice(1).map((s, i) => apart(s, stones[i]));
    for (const gap of gaps) expect(gap).toBeCloseTo(gaps[0], 5);
    expect(gaps[0] - 2 * MUSIC_ARC.stoneRadius).toBeGreaterThan(0.5);
  });

  it("sits each stone on the ground where it lies", () => {
    const sloped = stonesBehind(box, 5, "test-stone-", (x, z) => x * 0.1 + z * 0.05);
    for (const stone of sloped) expect(stone.y).toBeCloseTo(stone.x * 0.1 + stone.z * 0.05, 9);
  });
});

describe("the room a music corner needs in a world that grew before it", () => {
  const box = { x: 0, z: 0, yaw: 0 };
  const stones = stonesBehind(box, 5, "test-stone-", flat);
  const room = leavesRoomForMusic(box, stones);

  it("takes out a tree, rock or bush that would stand in the corner or lean over it", () => {
    expect(room.big(1.5)({ x: 0, z: 0, scale: 1 })).toBe(false);
    expect(room.big(1.5)({ x: 0, z: -4, scale: 1 })).toBe(false);
    expect(room.big(1.5)({ x: 0, z: 5, scale: 1 })).toBe(false);
    expect(room.big(1.5)({ x: 0, z: -5.8, scale: 1.4 })).toBe(false);
  });

  it("takes out a bush that would crowd a stone at the end of the arc, though it stands outside the corner", () => {
    const last = stones[4];
    const out = { x: last.x + (last.x - box.x) * 0.4, z: last.z + (last.z - box.z) * 0.4, scale: 1 };
    expect(Math.hypot(out.x - box.x, out.z - box.z)).toBeGreaterThan(MUSIC_ARC.radius + MUSIC_ARC.stoneRadius + 0.5);
    expect(room.big(0.5)(out)).toBe(false);
  });

  it("leaves every tree, rock or bush standing that is clear of it", () => {
    expect(room.big(1.5)({ x: 0, z: -6.5, scale: 1 })).toBe(true);
    expect(room.big(1.5)({ x: 12, z: 3, scale: 1.3 })).toBe(true);
  });

  it("takes out a flower or a tuft only where it would poke through a stone or the box", () => {
    for (const stone of stones) expect(room.small({ x: stone.x + 0.3, z: stone.z })).toBe(false);
    expect(room.small({ x: 0.3, z: 0.2 })).toBe(false);
    // The crank sticks out on the box's right-hand side.
    expect(room.small({ x: 1.05, z: 0.05 })).toBe(false);
    expect(room.small({ x: 0, z: 1.8 })).toBe(true);
    expect(room.small({ x: 0, z: -1.8 })).toBe(true);
    expect(room.small({ x: 9, z: 9 })).toBe(true);
  });
});

/** Each world's stones: five in the worlds that had none, and eight in each of the five big ones. */
const STONES: Record<WorldId, { count: number; prefix: string }> = {
  forest: { count: 5, prefix: "forest-chime-" },
  snow: { count: 5, prefix: "snow-chime-" },
  beach: { count: 5, prefix: "beach-chime-" },
  meadow: { count: 5, prefix: "meadow-chime-" },
  valley: { count: 8, prefix: "chime-" },
  savanna: { count: 8, prefix: "savanna-drum-" },
  jungle: { count: 8, prefix: "jungle-log-" },
  moon: { count: 8, prefix: "moon-crystal-" },
  reef: { count: 8, prefix: "reef-shell-" },
  peaks: { count: 8, prefix: "peaks-bell-" },
  canyon: { count: 8, prefix: "canyon-barrel-" },
  town: { count: 8, prefix: "town-pipe-" },
  railway: { count: 8, prefix: "railway-sleeper-" },
  harbour: { count: 8, prefix: "harbour-float-" },
  garden: { count: 8, prefix: "garden-toadstool-" },
  city: { count: 8, prefix: "city-cog-" },
  castle: { count: 8, prefix: "castle-cushion-" },
  funfair: { count: 8, prefix: "funfair-lantern-" },
  airfield: { count: 8, prefix: "airfield-propeller-" },
};

describe("standing by a music box", () => {
  const box = { x: 10, y: 2, z: -4, yaw: Math.PI / 3, hint: "Here." };
  const at = (p: { x: number; z: number }, lift = 0) => ({ x: p.x, y: box.y + lift, z: p.z });

  const stones = stonesBehind(box, 5, "t-", () => box.y);

  it("can be played from close by, in front of it or beside it", () => {
    expect(nearMusicBox(at(inFront(box, 1.4)), box, null)).toBe(true);
    expect(nearMusicBox(at({ x: box.x + 1.6, z: box.z + 1 }), box, null)).toBe(true);
  });

  it("is not played from its stones until a tune is going, and then from any of them", () => {
    for (const stone of stones) {
      expect(nearMusicBox(at(stone), box, null)).toBe(false);
      expect(nearMusicBox(at(stone), box, stones)).toBe(true);
      expect(nearMusicBox(at(farEdge(box, stone)), box, stones)).toBe(true);
    }
  });

  it("is not played from further off, even with a tune going", () => {
    expect(nearMusicBox(at(inFront(box, 3.5)), box, null)).toBe(false);
    expect(nearMusicBox(at(inFront(box, 7)), box, stones)).toBe(false);
  });

  it("reaches as far as its own stones do, on a wider arc too", () => {
    // Twice as far out: the box must still hear Milo on the far edge of every stone, and only a little past it.
    const wide = stones.map((stone) => ({ ...stone, x: box.x + (stone.x - box.x) * 2, z: box.z + (stone.z - box.z) * 2 }));
    for (const stone of wide) expect(nearMusicBox(at(farEdge(box, stone)), box, wide), stone.id).toBe(true);
    expect(nearMusicBox(at(inFront(box, 2 * MUSIC_ARC.radius + MUSIC_ARC.stoneRadius + 2)), box, wide)).toBe(false);
  });

  it("can be played in the middle of a hop, but not from high above or far below", () => {
    expect(nearMusicBox(at(inFront(box, 1.4), 1.75), box, null)).toBe(true);
    expect(nearMusicBox(at(inFront(box, 1.4), 3), box, null)).toBe(false);
    expect(nearMusicBox(at(inFront(box, 1.4), -3), box, stones)).toBe(false);
  });
});

describe("the music boxes", () => {
  it("give every singing stone its own name, in every world", () => {
    const ids = WORLD_IDS.flatMap((id) => getWorld(id).chimes.map((c) => c.id));
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe.each(WORLD_IDS.map((id) => [getWorld(id).name, getWorld(id)] as const))("the music corner of %s", (_name, world) => {
  const box = world.music;
  const stones: readonly ChimeSpec[] = world.chimes;
  const corner = [box, ...stones];
  /** Dino Valley lists its stones with the things that stand on the ground; here they are what is being checked. */
  const isStone = (thing: { x: number; z: number }) => stones.some((stone) => stone.x === thing.x && stone.z === thing.z);
  const others = () => solids(world.id).filter((solid) => !isStone(solid));

  it("has a music box and its singing stones, one note to a stone", () => {
    expect(stones).toHaveLength(STONES[world.id].count);
    stones.forEach((stone, note) => {
      expect(stone.id).toBe(`${STONES[world.id].prefix}${note + 1}`);
      expect(stone.note).toBe(note);
    });
  });

  it("sits the box and every stone on the ground", () => {
    expect(box.y).toBeCloseTo(world.terrainHeight(box.x, box.z), 5);
    for (const stone of stones) expect(stone.y, stone.id).toBeCloseTo(world.terrainHeight(stone.x, stone.z), 5);
  });

  it("puts the stones behind the box, low notes on Milo's left as he stands in front of it", () => {
    for (const stone of stones) expect(behind(box, stone), stone.id).toBeGreaterThan(0.5);
    for (let i = 1; i < stones.length; i++) expect(toTheRight(box, stones[i]), stones[i].id).toBeGreaterThan(toTheRight(box, stones[i - 1]));
  });

  it("can be asked to play the tune again from every stone, but only while a tune is going", () => {
    for (const stone of stones) {
      for (const spot of [stone, farEdge(box, stone)]) {
        expect(nearMusicBox({ x: spot.x, y: stone.y, z: spot.z }, box, stones), stone.id).toBe(true);
        expect(nearMusicBox({ x: spot.x, y: stone.y, z: spot.z }, box, null), stone.id).toBe(false);
      }
    }
  });

  it("keeps every stone close enough to the box to see the tune it plays", () => {
    for (const stone of stones) expect(apart(stone, box), stone.id).toBeLessThan(6.5);
  });

  it("puts the corner on dry, level, even ground: never in water, on ice or up a slope", () => {
    for (const thing of corner) {
      const what = "id" in thing ? thing.id : "the box";
      expect(world.terrainHeight(thing.x, thing.z), what).toBeGreaterThan(0.8);
      expect(world.slippery(thing.x, thing.z), what).toBe(false);
      expect(slopeDegrees(world.terrainHeight, thing.x, thing.z), what).toBeLessThan(14);
    }
    for (const stone of stones) expect(Math.abs(stone.y - box.y), stone.id).toBeLessThan(0.6);
  });

  it("keeps the box and the stones off the footpaths", () => {
    expect(world.pathDistance(box.x, box.z)).toBeGreaterThan(1.5);
    for (const stone of stones) expect(world.pathDistance(stone.x, stone.z), stone.id).toBeGreaterThan(stone.radius + 0.15);
  });

  it("leaves room to walk round the box to every stone: no tree, rock, bush or hay bale in the way", () => {
    const all = others();
    expect(all.length).toBeGreaterThan(40);
    for (const solid of all) {
      const where = `something at ${solid.x.toFixed(1)}, ${solid.z.toFixed(1)}`;
      for (const stone of stones) expect(apart(stone, solid) - solid.reach - stone.radius, `${stone.id} vs ${where}`).toBeGreaterThan(0.8);
      // Between the box and its stones the ground is clear, so Milo can walk from one to any other.
      expect(apart(box, solid) - solid.reach, `the box vs ${where}`).toBeGreaterThan(MUSIC_ARC.radius);
    }
  });

  it("leaves open sky above the box and every stone: no tree's crown hangs over them", () => {
    const all = crowns(world.id);
    expect(all.length).toBeGreaterThan(40);
    for (const crown of all) {
      const where = `a crown at ${crown.x.toFixed(1)}, ${crown.z.toFixed(1)}`;
      expect(apart(box, crown) - crown.reach, `the box under ${where}`).toBeGreaterThan(0.6);
      for (const stone of stones) expect(apart(stone, crown) - crown.reach, `${stone.id} under ${where}`).toBeGreaterThan(0);
    }
  });

  it("is never in the way of a friend, a star, a gem, a job or anything else to play with", () => {
    // The arcs of the big worlds' stones, and the star in the middle of each, were put there for them.
    const middleStars = ["valley-star-chimes", "savanna-star-little-drums", "jungle-star-logs", "moon-star-crystals", "reef-star-shells", "peaks-star-bells", "canyon-star-barrels", "town-star-pipes", "railway-star-sleepers", "harbour-star-floats", "garden-star-toadstools", "city-star-cogs", "castle-star-cushions", "funfair-star-lanterns", "airfield-star-propellers"];
    const own = (of: unknown) =>
      of === box ||
      of === VALLEY_ARC ||
      of === SAVANNA_ARC ||
      of === JUNGLE_ARC ||
      of === MOON_ARC ||
      of === REEF_ARC ||
      of === BELL_ARC ||
      of === BARREL_ARC ||
      of === PIPE_ARC ||
      of === SLEEPER_ARC ||
      of === FLOAT_ARC ||
      of === TOADSTOOLS ||
      of === CUSHION_ARC ||
      of === LANTERN_ARC ||
      of === PROPELLER_ARC ||
      stones.includes(of as ChimeSpec) ||
      middleStars.includes((of as { id?: string }).id ?? "");
    const rooms = roomNeeded(world).filter((room) => !own(room.of));
    rooms.push(...world.job.spots.map((s) => ({ x: s.x, z: s.z, room: 2.5, what: s.id, of: s })));
    expect(rooms.length).toBeGreaterThan(30);
    for (const room of rooms) {
      expect(apart(box, room), `the box vs ${room.what}`).toBeGreaterThan(room.room + 0.8);
      for (const stone of stones) expect(apart(stone, room), `${stone.id} vs ${room.what}`).toBeGreaterThan(room.room + stone.radius);
    }
  });

  it("can walk to the front of the box and onto every stone from where Milo starts", () => {
    const walkable = walkableFromStart(world, isStone);
    expect(walkable(inFront(box, 2))).toBe(true);
    expect(walkable(inFront(box, 5))).toBe(true);
    for (const stone of stones) expect(walkable(stone), stone.id).toBe(true);
  });

  it("faces the box towards open ground, where Milo comes to play it", () => {
    for (const distance of [1.5, 3, 4.5]) {
      const spot = inFront(box, distance);
      expect(world.terrainHeight(spot.x, spot.z)).toBeGreaterThan(0.8);
      for (const solid of others()) expect(apart(spot, solid) - solid.reach, `${distance} in front`).toBeGreaterThan(0.6);
    }
  });

  it("gives the box a short hint to read aloud", () => {
    expect(box.hint.length).toBeGreaterThan(5);
    expect(box.hint.length).toBeLessThanOrEqual(60);
    expect(box.hint).toMatch(/^[A-Z].*\.$/);
  });
});
