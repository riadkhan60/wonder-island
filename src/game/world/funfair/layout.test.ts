import { describe, expect, it } from "vitest";
import { PLAYER } from "@/game/config/player";
import { jumpHeightIn } from "@/game/logic/locomotion";
import { apart, walkableFromStart } from "@/test/places";
import { solids } from "../clearance";
import { FUNFAIR_GAMES } from "../types";
import { getWorld } from "../worlds";
import {
  ANIMAL_BOUNCE,
  BATLINGS,
  BATLING_BEDS,
  BRIDGES,
  CHIMES,
  COASTER_LEGS,
  GEMS,
  JUMPING_CLOTHS,
  LANDMARKS,
  LANTERN_POLES,
  LANTERN_STRINGS,
  MUSIC_BOX,
  NPCS,
  SHOW_DRUMS,
  SOFT_ANIMALS,
  STALLS,
  STARS,
  WHEEL,
  supportHeight,
} from "./layout";
import { nearestOnRun, runHalf } from "./run";
import { BALL_STAND, COASTER_SITE, DISH, GOLF_SITE, HOOPS_SITE, LAKE, MUSIC_SITE, PATH_HALF, SPAWN, STAGE_SITE, START_ARCH, WHEEL_SITE } from "./sites";
import { pathDistance, terrainHeight, terrainSlopeDegrees } from "./terrain";

const JUMP = jumpHeightIn({} as Parameters<typeof jumpHeightIn>[0]);
const world = getWorld("funfair");

/** How far a spot is from the edge of the run's channel: less than nothing inside it. */
function fromRun(spot: { x: number; z: number }): number {
  const near = nearestOnRun(spot.x, spot.z);
  return near ? near.distance - runHalf(near.way, near.along) : Infinity;
}

describe("what there is to do at Lantern Fair", () => {
  it("has a friend whose little ones are lost and six more with a game each", () => {
    expect(world.name).toBe("Lantern Fair");
    expect(world.puzzles).toEqual([...FUNFAIR_GAMES]);
    expect(FUNFAIR_GAMES).toEqual(["marbling", "coasting", "putting", "tossing", "wheeling", "tiling"]);
    expect(NPCS.map((n) => n.id)).toEqual(["vera", "paco", "posy", "kiri", "tulip", "wallace", "nina"]);
    expect(world.mission.host).toBe("vera");
    expect(world.mission.kind).toBe("batling");
    expect(BATLINGS.map((b) => b.name)).toEqual(["Dusky", "Velvet", "Echo", "Inky", "Tinsel"]);
  });

  it("counts twenty stars, eight gems, six soft animals and eight lanterns, each with words for a child", () => {
    expect(STARS).toHaveLength(20);
    expect(GEMS).toHaveLength(8);
    expect(SOFT_ANIMALS).toHaveLength(6);
    expect(CHIMES).toHaveLength(8);
    for (const thing of [...STARS, ...GEMS, ...SOFT_ANIMALS, MUSIC_BOX]) {
      expect(thing.hint).toMatch(/^[A-Z].*[.!]$/);
      expect(thing.hint.length, thing.hint).toBeLessThanOrEqual(60);
    }
  });

  it("lets Milo walk to every star, gem, friend, little one and soft animal, whatever he has not found yet", () => {
    const walkable = walkableFromStart(world);
    const climbed = new Set(["funfair-star-drums", "funfair-star-cloth"]);
    for (const star of STARS) if (!climbed.has(star.id)) expect(walkable(star), star.id).toBe(true);
    for (const thing of [...GEMS, ...SOFT_ANIMALS, ...BATLINGS, ...CHIMES]) expect(walkable(thing), thing.id).toBe(true);
    for (const friend of NPCS) expect(walkable({ x: friend.x + Math.sin(friend.yaw) * 1.6, z: friend.z + Math.cos(friend.yaw) * 1.6 }), friend.id).toBe(true);
    // No star here waits for the ball: every one can be reached on foot.
    expect(STARS.every((s) => !s.ride)).toBe(true);
  });

  it("puts some of its stars in the marble run and the dish, where the ball goes", () => {
    const rolled = STARS.filter((s) => fromRun(s) < 0 || apart(s, DISH) < DISH.radius);
    expect(rolled.length).toBeGreaterThanOrEqual(5);
  });
});

describe("what stands at Lantern Fair", () => {
  it("keeps everything hard out of the marble run, off the paths, out of the dish and off the game grounds", () => {
    const hard = [...solids("funfair"), ...SHOW_DRUMS.map((d) => ({ x: d.x, z: d.z, reach: d.radius })), ...JUMPING_CLOTHS.map((c) => ({ x: c.x, z: c.z, reach: c.capRadius }))];
    expect(hard.length).toBeGreaterThan(80);
    for (const thing of hard) {
      const where = `${thing.x.toFixed(1)},${thing.z.toFixed(1)}`;
      expect(fromRun(thing) - thing.reach, `${where} by the run`).toBeGreaterThan(0.8);
      expect(pathDistance(thing.x, thing.z) - thing.reach, `${where} by a path`).toBeGreaterThan(PATH_HALF);
      expect(apart(thing, DISH) - thing.reach, `${where} by the dish`).toBeGreaterThan(DISH.radius);
      // The windmill is the green's own, and stands in its middle.
      if (apart(thing, GOLF_SITE) > 0.1) expect(apart(thing, GOLF_SITE) - thing.reach, `${where} by the green`).toBeGreaterThan(GOLF_SITE.radius);
      // The floor of the stage is clear in front of its shell.
      if (thing.z > STAGE_SITE.z - 4.6) expect(apart(thing, STAGE_SITE) - thing.reach, `${where} by the stage`).toBeGreaterThan(5);
    }
  });

  it("stands every big thing on level ground, clear of every other", () => {
    for (const [i, thing] of LANDMARKS.entries()) {
      expect(thing.y, `${i}`).toBeCloseTo(terrainHeight(thing.x, thing.z), 5);
      for (const other of LANDMARKS.slice(i + 1)) expect(apart(thing, other) - thing.radius - other.radius, `${thing.x},${thing.z} ${other.x},${other.z}`).toBeGreaterThan(1.8);
    }
  });

  it("sees the big wheel over the lake from where Milo starts, with nothing tall in the way", () => {
    expect(WHEEL.height).toBeGreaterThan(13);
    expect(Math.abs(WHEEL_SITE.x - SPAWN.x)).toBeLessThan(6);
    for (const thing of solids("funfair")) {
      if (thing.reach < 0.5 || thing.z > SPAWN.z || thing.z <= WHEEL_SITE.z) continue;
      const share = (SPAWN.z - thing.z) / (SPAWN.z - WHEEL_SITE.z);
      const line = SPAWN.x + (WHEEL_SITE.x - SPAWN.x) * share;
      expect(Math.abs(thing.x - line) - thing.reach, `${thing.x.toFixed(1)},${thing.z.toFixed(1)}`).toBeGreaterThan(2.2);
    }
  });

  it("leaves the ball a way in and out of its stand, down into the run and out to the meadow", () => {
    for (const thing of solids("funfair")) expect(apart(thing, BALL_STAND) - thing.reach).toBeGreaterThan(2.6);
    // On the crest of the bank: out of the way of whatever rolls by, and level enough to stand on.
    expect(fromRun(BALL_STAND)).toBeGreaterThan(1.5);
    expect(terrainSlopeDegrees(BALL_STAND.x, BALL_STAND.z)).toBeLessThan(6);
    expect(pathDistance(BALL_STAND.x, BALL_STAND.z)).toBeLessThan(6);
  });

  it("reaches the jetty out over the lake from the end of the promenade, level with the path", () => {
    const [jetty] = BRIDGES;
    expect(BRIDGES).toHaveLength(1);
    const foot = { x: jetty.x - (jetty.dirX * jetty.length) / 2, z: jetty.z - (jetty.dirZ * jetty.length) / 2 };
    const end = { x: jetty.x + (jetty.dirX * jetty.length) / 2, z: jetty.z + (jetty.dirZ * jetty.length) / 2 };
    expect(terrainHeight(foot.x, foot.z)).toBeGreaterThan(1.2);
    expect(Math.abs(supportHeight(foot.x, foot.z - 0.1) - terrainHeight(foot.x, foot.z + 0.4))).toBeLessThan(0.3);
    expect(pathDistance(foot.x, foot.z)).toBeLessThan(0.5);
    expect(terrainHeight(end.x, end.z)).toBeLessThan(-1);
    expect(apart(end, LAKE)).toBeGreaterThan(5);
  });

  it("stands three show drums in a stair, each a hop up and close beside the one before", () => {
    let top = terrainHeight(SHOW_DRUMS[0].x, SHOW_DRUMS[0].z);
    expect(SHOW_DRUMS).toHaveLength(3);
    for (const [i, drum] of SHOW_DRUMS.entries()) {
      expect(drum.y + drum.height - top, drum.id).toBeLessThan(JUMP * 0.75);
      top = drum.y + drum.height;
      if (i === 0) continue;
      const gap = apart(drum, SHOW_DRUMS[i - 1]) - drum.radius - SHOW_DRUMS[i - 1].radius;
      expect(gap, drum.id).toBeGreaterThanOrEqual(-0.15);
      expect(gap, drum.id).toBeLessThan(0.8);
    }
    expect(STARS.some((s) => apart(s, SHOW_DRUMS[2]) < 0.1 && Math.abs(s.y - top - 1.2) < 1e-6)).toBe(true);
  });

  it("lays the soft animals on level ground with room all round, since Milo bounces on them once they are pumped up", () => {
    for (const animal of SOFT_ANIMALS) {
      expect(terrainSlopeDegrees(animal.x, animal.z), animal.id).toBeLessThan(10);
      expect(fromRun(animal), animal.id).toBeGreaterThan(3);
      for (const thing of solids("funfair")) expect(apart(thing, animal) - thing.reach, animal.id).toBeGreaterThan(3);
    }
    expect(world.job.bounce).toEqual(ANIMAL_BOUNCE);
    // Gentler than the cloth: from the back of one Milo comes down on the grass beside it, not far off.
    expect(ANIMAL_BOUNCE.bounceSpeed).toBeLessThan(JUMPING_CLOTHS[0].bounceSpeed);
  });

  it("hangs one star over the jumping cloth, out of reach of a jump", () => {
    const [cloth] = JUMPING_CLOTHS;
    const star = STARS.find((s) => apart(s, cloth) < 0.1)!;
    expect(star.y - cloth.y - PLAYER.centerHeight - JUMP).toBeGreaterThan(PLAYER.collectRadius);
  });

  it("keeps the coaster's legs out of the valley the run goes down", () => {
    expect(COASTER_LEGS.length).toBeGreaterThanOrEqual(5);
    for (const leg of COASTER_LEGS) {
      expect(leg.z).toBe(COASTER_SITE.z);
      expect(leg.x).toBeGreaterThanOrEqual(COASTER_SITE.from);
      expect(leg.x).toBeLessThanOrEqual(COASTER_SITE.to);
      expect(fromRun(leg), `${leg.x}`).toBeGreaterThan(0.8);
    }
  });

  it("has a perch for each of the five batlings, side by side in front of the Hanging House, beside Vera", () => {
    expect(BATLING_BEDS).toHaveLength(5);
    const vera = NPCS[0];
    for (const [i, bed] of BATLING_BEDS.entries()) {
      expect(apart(bed, vera)).toBeLessThan(9);
      if (i > 0) expect(apart(bed, BATLING_BEDS[i - 1])).toBeGreaterThan(0.8);
    }
  });

  it("stands the singing lanterns on an arc open to the south, lowest note on Milo's left as he faces them", () => {
    for (const [i, chime] of CHIMES.entries()) {
      expect(chime.note).toBe(i);
      expect(apart(chime, MUSIC_SITE)).toBeCloseTo(MUSIC_SITE.radius, 5);
      expect(chime.z).toBeLessThanOrEqual(MUSIC_SITE.z + 1e-9);
      if (i > 0) expect(chime.x).toBeGreaterThan(CHIMES[i - 1].x);
    }
    expect(MUSIC_BOX.z).toBeGreaterThan(MUSIC_SITE.z);
  });

  it("hangs its strings of lanterns between poles that stand, clear over every head", () => {
    expect(LANTERN_STRINGS.length).toBeGreaterThan(14);
    // Open at both ends of the lake: where the jetty comes through, and before the big wheel, so that it is seen from over the water.
    const over = LANTERN_STRINGS.map((s) => [LANTERN_POLES[s.from], LANTERN_POLES[s.to]]).filter(([a, b]) => a.x * b.x < 0 && Math.abs(a.x) < WHEEL_SITE.radius && Math.abs(b.x) < WHEEL_SITE.radius && Math.max(a.z, b.z) < LAKE.z);
    expect(over).toEqual([]);
    for (const string of LANTERN_STRINGS) {
      const a = LANTERN_POLES[string.from];
      const b = LANTERN_POLES[string.to];
      const span = apart(a, b);
      expect(span, `${string.from}-${string.to}`).toBeGreaterThan(3);
      expect(span, `${string.from}-${string.to}`).toBeLessThan(15);
      for (let t = 0; t <= 1; t += 0.05) {
        const y = a.y + a.height + (b.y + b.height - a.y - a.height) * t - 4 * string.sag * t * (1 - t);
        const x = a.x + (b.x - a.x) * t;
        const z = a.z + (b.z - a.z) * t;
        // The lanterns hang half a metre under their string; the ball is 2.3 m high.
        expect(y - 0.5 - Math.max(0, supportHeight(x, z)), `${string.from}-${string.to} ${t.toFixed(2)}`).toBeGreaterThan(2.6);
      }
    }
    // One goes over the run's starting line.
    const arch = LANTERN_STRINGS.find((s) => LANTERN_POLES[s.from].x === START_ARCH.x && LANTERN_POLES[s.to].x === START_ARCH.x);
    expect(arch).toBeDefined();
  });

  it("turns every stall towards the way round the lake", () => {
    expect(STALLS).toHaveLength(4);
    for (const stall of STALLS) {
      const front = { x: stall.x + Math.sin(stall.yaw) * 3, z: stall.z + Math.cos(stall.yaw) * 3 };
      expect(pathDistance(front.x, front.z), stall.id).toBeLessThan(2);
      expect(pathDistance(stall.x, stall.z), stall.id).toBeGreaterThan(3);
    }
  });

  it("leaves the ground in front of the hoops clear, where the child looks on from", () => {
    for (const thing of solids("funfair")) {
      if (Math.abs(thing.x - HOOPS_SITE.x) - thing.reach > 3 || thing.z < HOOPS_SITE.z + 4.6 || thing.z > HOOPS_SITE.z + 12) continue;
      expect(`${thing.x},${thing.z}`).toBe("nothing");
    }
  });
});
