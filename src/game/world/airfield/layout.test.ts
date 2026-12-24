import { describe, expect, it } from "vitest";
import { PLAYER } from "@/game/config/player";
import { jumpHeightIn } from "@/game/logic/locomotion";
import { apart, walkableFromStart } from "@/test/places";
import { solids } from "../clearance";
import { nearestOnTrack, poseAt } from "../track";
import { AIRFIELD_GAMES } from "../types";
import { getWorld } from "../worlds";
import { CONTINENTS, continent, continentAt, inside, nearestContinent } from "./continents";
import { COURSES } from "./courses";
import {
  AIRFIELD_FRIENDS,
  BIG_FAN,
  BRIDGES,
  CHIMES,
  CLOUDS,
  CUSHIONS,
  FAN_GRILLE,
  GEMS,
  GLIDERS,
  GLIDER_NESTS,
  HANGAR_WALLS,
  HAT_BOXES,
  HEDGE_ANIMALS,
  KERB,
  LANDMARKS,
  MUSIC_BOX,
  NPCS,
  PARKED_PLANES,
  PINWHEELS,
  SLAB_TOP,
  SPIRAL_HEDGE,
  STANDING,
  STARS,
  TOWER,
  laidGround,
  propHeight,
  supportHeight,
} from "./layout";
import {
  APRON,
  BAYS,
  CAUSEWAY,
  HANGAR,
  HANGARS,
  LAGOON,
  MUSIC_SITE,
  PATCHWORK,
  PATCHWORKS,
  PATHS,
  PATH_HALF,
  PIER,
  ROCK,
  RUNWAY,
  SPAWN,
  SPIRAL,
  STAR_BED,
  TENTS,
  TENT_RADIUS,
  WAITING_SKY,
} from "./sites";
import { pathDistance, terrainHeight, terrainSlopeDegrees } from "./terrain";

const world = getWorld("airfield");
const JUMP = jumpHeightIn(world);
/** The highest that somebody who hops on the ground gets hold of anything. */
const reachOnFoot = (x: number, z: number) => supportHeight(x, z) + PLAYER.centerHeight + JUMP + PLAYER.collectRadius;
/** How far a spot is from the edge of a level rectangle: less than nothing on it. */
const fromRectangle = (spot: { x: number; z: number }, r: { x: number; z: number; halfLength: number; halfWidth: number }) => {
  const dx = Math.abs(spot.x - r.x) - r.halfLength;
  const dz = Math.abs(spot.z - r.z) - r.halfWidth;
  return Math.max(dx, dz) <= 0 ? Math.max(dx, dz) : Math.hypot(Math.max(0, dx), Math.max(0, dz));
};
const hard = () => [...solids("airfield"), ...HAT_BOXES.map((b) => ({ x: b.x, z: b.z, reach: b.radius })), ...CUSHIONS.map((c) => ({ x: c.x, z: c.z, reach: c.capRadius }))];
const label = (thing: { x: number; z: number }) => `${thing.x.toFixed(1)},${thing.z.toFixed(1)}`;

describe("what there is to do at Skylark Airfield", () => {
  it("has a friend whose little ones are lost and six more with a game each", () => {
    expect(world.name).toBe("Skylark Airfield");
    expect(world.unlockStars).toBe(240);
    expect(world.puzzles).toEqual([...AIRFIELD_GAMES]);
    expect(AIRFIELD_GAMES).toEqual(["zooming", "drawing", "posting", "spotting", "landing", "balancing"]);
    expect(NPCS.map((n) => n.id)).toEqual(["suki", "amelia", "marco", "stefan", "quinn", "yasmin", "rufus"]);
    expect(AIRFIELD_FRIENDS).toEqual(NPCS.map((n) => n.id));
    expect(world.mission.host).toBe("suki");
    expect(world.mission.kind).toBe("glider");
    expect(GLIDERS.map((g) => g.name)).toEqual(["Puff", "Gust", "Breeze", "Flit", "Drift"]);
    expect(world.job.kind).toBe("spin");
    expect(world.chimeWord).toBe("propellers");
  });

  it("counts twenty stars, eight gems, six pinwheels and eight propellers, each with words for a child", () => {
    expect(STARS).toHaveLength(20);
    expect(GEMS).toHaveLength(8);
    expect(PINWHEELS).toHaveLength(6);
    expect(CHIMES).toHaveLength(8);
    for (const thing of [...STARS, ...GEMS, ...PINWHEELS, MUSIC_BOX]) {
      expect(thing.hint).toMatch(/^[A-Z].*[.!]$/);
      expect(thing.hint.length, thing.hint).toBeLessThanOrEqual(60);
    }
    expect(new Set([...STARS, ...GEMS, ...PINWHEELS].map((t) => t.hint)).size).toBe(34);
  });

  it("lets Milo walk to every star that is not in the sky, and to every gem, friend, little one and pinwheel", () => {
    const walkable = walkableFromStart(world);
    const climbed = new Set(["airfield-star-boxes", "airfield-star-cushion"]);
    const onFoot = STARS.filter((s) => !s.ride);
    expect(onFoot).toHaveLength(14);
    for (const star of onFoot) if (!climbed.has(star.id)) expect(walkable(star), star.id).toBe(true);
    for (const thing of [...GEMS, ...PINWHEELS, ...GLIDERS, ...CHIMES]) expect(walkable(thing), thing.id).toBe(true);
    for (const nest of GLIDER_NESTS) expect(walkable(nest), label(nest)).toBe(true);
    for (const friend of NPCS) expect(walkable({ x: friend.x + Math.sin(friend.yaw) * 1.6, z: friend.z + Math.cos(friend.yaw) * 1.6 }), friend.id).toBe(true);
    // To every continent as well, through the shallow water, and to the fan and the plane.
    for (const c of CONTINENTS) expect(walkable({ x: c.middle.x + 2.4, z: c.middle.z }) || walkable({ x: c.middle.x - 2.4, z: c.middle.z }), c.id).toBe(true);
    expect(walkable(BIG_FAN)).toBe(true);
    for (const bay of BAYS) expect(walkable(bay), bay.id).toBe(true);
  });
});

describe("the stars in the air", () => {
  const flown = STARS.filter((s) => s.ride === "flying");

  it("are five for the plane, high over places all over the island, and one on a cloud", () => {
    expect(flown).toHaveLength(5);
    expect(STARS.filter((s) => s.ride === "fan")).toHaveLength(1);
    for (const star of flown) {
      expect(star.y - reachOnFoot(star.x, star.z), star.id).toBeGreaterThan(0.9);
      // Well up in the air, over the sea too: she keeps some air under her wheels, and a child sees from far that it is for her.
      expect(star.y - Math.max(0, supportHeight(star.x, star.z)), star.id).toBeGreaterThan(5);
    }
    // In the west and the east, the north and the south.
    expect(Math.min(...flown.map((s) => s.x))).toBeLessThan(-45);
    expect(Math.max(...flown.map((s) => s.x))).toBeGreaterThan(70);
    expect(Math.min(...flown.map((s) => s.z))).toBeLessThan(-50);
    expect(Math.max(...flown.map((s) => s.z))).toBeGreaterThan(90);
  });

  it("hang where a plane can fly: clear of everything that stands, and no higher than she likes to go", () => {
    for (const star of flown) {
      expect(star.y, star.id).toBeLessThan(26);
      for (const thing of STANDING) {
        if (thing.y + thing.height < star.y - 2.5) continue;
        expect(apart(thing, star) - thing.radius, `${star.id} by ${label(thing)}`).toBeGreaterThan(3);
      }
    }
    // One of them is in a hangar, half way up, where she flies through and nobody can jump to.
    const inside = flown.filter((s) => HANGARS.some((h) => Math.abs(s.x - h.x) < HANGAR.halfLength && Math.abs(s.z - h.z) < 1));
    expect(inside).toHaveLength(1);
    expect(inside[0].y - terrainHeight(inside[0].x, inside[0].z)).toBeLessThan(HANGAR.radius - 2.5);
  });

  it("are caught from further off in the open sky, but the one in the hangar only by flying through, and none by whoever stands or bounces below", () => {
    for (const star of STARS) {
      const open = star.ride === "flying" && !HANGARS.some((h) => apart(h, star) < 1);
      expect(star.wide ?? 0, star.id).toBe(open ? 3.5 : 0);
      if (star.wide) expect(star.y - reachOnFoot(star.x, star.z) - star.wide, star.id).toBeGreaterThan(0.9);
    }
    expect(STARS.filter((s) => s.wide)).toHaveLength(4);
  });
});

describe("the Big Fan and its clouds", () => {
  it("blows from level grass, straight up, past three clouds that a step to the side leads onto", () => {
    expect(world.fans).toEqual([BIG_FAN]);
    expect(world.clouds).toEqual(CLOUDS);
    expect(terrainSlopeDegrees(BIG_FAN.x, BIG_FAN.z)).toBeLessThan(4);
    expect(CLOUDS).toHaveLength(3);
    for (const cloud of CLOUDS) {
      // Beside the wind, not in it, and near enough to be blown over to.
      const gap = apart(cloud, BIG_FAN) - cloud.radius - BIG_FAN.radius;
      expect(gap, cloud.id).toBeGreaterThan(0);
      expect(gap, cloud.id).toBeLessThan(0.8);
      expect(cloud.radius, cloud.id).toBeGreaterThan(2.4);
      expect(cloud.y, cloud.id).toBeLessThan(BIG_FAN.top - 0.5);
      expect(cloud.y - terrainHeight(cloud.x, cloud.z), cloud.id).toBeGreaterThan(6);
    }
    const tops = CLOUDS.map((c) => c.y);
    expect([...tops].sort((a, b) => a - b)).toEqual(tops);
    // Room to float between one and the next.
    for (let i = 1; i < 3; i++) {
      expect(tops[i] - tops[i - 1]).toBeGreaterThan(5);
      expect(apart(CLOUDS[i], CLOUDS[i - 1])).toBeGreaterThan(5);
    }
  });

  it("has a star on the highest cloud, where the wind leads and no hop does", () => {
    const [star] = STARS.filter((s) => s.ride === "fan");
    const top = CLOUDS[2];
    expect(apart(star, top)).toBeLessThan(top.radius - 0.8);
    expect(star.y - top.y).toBeCloseTo(1.2, 5);
  });

  it("leaves the clouds out of the way of the courses", () => {
    for (const course of COURSES) {
      for (const cloud of CLOUDS) {
        const near = nearestOnTrack(course, cloud.x, cloud.z)!;
        expect(near.distance - cloud.radius, cloud.id).toBeGreaterThan(5);
      }
    }
  });
});

describe("what stands at Skylark Airfield", () => {
  it("keeps everything hard off the runway, the apron, the floors of the hangars, the paths and the lawns that are looked at", () => {
    const all = hard();
    expect(all.length).toBeGreaterThan(80);
    for (const thing of all) {
      const where = label(thing);
      expect(fromRectangle(thing, RUNWAY) - thing.reach, `${where} by the runway`).toBeGreaterThan(1.5);
      expect(fromRectangle(thing, APRON) - thing.reach, `${where} by the apron`).toBeGreaterThan(0.5);
      expect(pathDistance(thing.x, thing.z) - thing.reach, `${where} by a path`).toBeGreaterThan(PATH_HALF);
      for (const hangar of HANGARS) {
        const inside = fromRectangle(thing, { x: hangar.x, z: hangar.z, halfLength: HANGAR.halfLength + 5, halfWidth: HANGAR.radius - 0.6 });
        expect(inside - thing.reach, `${where} in the ${hangar.id} hangar`).toBeGreaterThanOrEqual(-0.1);
      }
      for (const patch of PATCHWORKS) expect(fromRectangle(thing, { ...patch, halfLength: PATCHWORK.half, halfWidth: PATCHWORK.half }) - thing.reach, `${where} on ${patch.id}`).toBeGreaterThan(0.4);
      expect(apart(thing, STAR_BED) - thing.reach, `${where} on the flower star`).toBeGreaterThan(STAR_BED.radius);
      const land = continentAt(thing.x, thing.z);
      if (land) expect(HEDGE_ANIMALS.some((h) => apart(h, thing) < 0.1), `${where} on ${land}`).toBe(true);
    }
  });

  it("walls both hangars along their long sides, with no gap Milo could slip through, and leaves both ends open", () => {
    for (const hangar of HANGARS) {
      for (const side of [-1, 1]) {
        const z = hangar.z + side * HANGAR.radius;
        for (let x = hangar.x - HANGAR.halfLength; x <= hangar.x + HANGAR.halfLength; x += 0.1) {
          expect(HANGAR_WALLS.some((w) => Math.hypot(w.x - x, w.z - z) <= w.radius), `${hangar.id} ${x.toFixed(1)}`).toBe(true);
        }
      }
      for (const end of [-1, 1]) {
        for (let z = hangar.z - HANGAR.radius + 1; z <= hangar.z + HANGAR.radius - 1; z += 0.5) {
          expect(HANGAR_WALLS.some((w) => Math.hypot(w.x - (hangar.x + end * HANGAR.halfLength), w.z - z) <= w.radius), `${hangar.id} ${z}`).toBe(false);
        }
      }
    }
    for (const wall of HANGAR_WALLS) expect(STANDING).toContain(wall);
  });

  it("stands nothing tall under the courses of the Ring Race", () => {
    for (const thing of STANDING) {
      COURSES.forEach((course, k) => {
        // The walls of the hangars are what the third course goes between.
        if (HANGAR_WALLS.includes(thing as (typeof HANGAR_WALLS)[number])) return;
        const near = nearestOnTrack(course, thing.x, thing.z)!;
        if (near.distance - thing.radius > 8) return;
        // Off to the side a little higher is no harm.
        const under = near.distance - thing.radius > 5 ? 0.5 : 2.6;
        expect(poseAt(course, near.along).y - thing.y - thing.height, `course ${k + 1} over ${label(thing)}`).toBeGreaterThan(under);
      });
    }
  });

  it("stands every big thing on level ground, clear of every other", () => {
    for (const [i, thing] of LANDMARKS.entries()) {
      expect(thing.y, `${i}`).toBeCloseTo(terrainHeight(thing.x, thing.z), 5);
      expect(terrainSlopeDegrees(thing.x, thing.z), label(thing)).toBeLessThan(9);
      for (const other of LANDMARKS.slice(i + 1)) expect(apart(thing, other) - thing.radius - other.radius, `${label(thing)} ${label(other)}`).toBeGreaterThan(1.8);
    }
  });

  it("shows the tower from where Milo starts, up the path to the apron and to one side of it", () => {
    expect(TOWER.height).toBeGreaterThan(11);
    // Seen past the balloon: neither in front of the tower.
    for (const thing of solids("airfield")) {
      if (thing.z > SPAWN.z - 4 || thing.z < APRON.z || thing.reach < 0.5) continue;
      if (apart(thing, TOWER) < TOWER.radius + 0.5) continue;
      const share = (SPAWN.z - thing.z) / (SPAWN.z - TOWER.z);
      if (share > 1) continue;
      expect(Math.abs(thing.x - (SPAWN.x + (TOWER.x - SPAWN.x) * share)) - thing.reach, label(thing)).toBeGreaterThan(1.5);
    }
    // The path itself is open all the way to the plane.
    for (const thing of hard()) if (thing.z < SPAWN.z && thing.z > BAYS[0].z) expect(Math.abs(thing.x) - thing.reach, label(thing)).toBeGreaterThan(1.8);
  });

  it("gives the plane a clear way out of every bay, and the sky over it", () => {
    for (const bay of BAYS) {
      for (const thing of hard()) {
        for (let s = -1; s <= 17; s += 1) {
          const at = { x: bay.x + Math.sin(bay.yaw) * s, z: bay.z + Math.cos(bay.yaw) * s };
          expect(apart(thing, at) - thing.reach, `${bay.id} ${s} by ${label(thing)}`).toBeGreaterThan(2.3);
        }
      }
    }
  });

  it("parks a plane by every friend, near enough to be seen as theirs, with room to walk between", () => {
    expect(PARKED_PLANES.map((p) => p.id)).toEqual(NPCS.map((n) => n.id));
    for (const plane of PARKED_PLANES) {
      const friend = NPCS.find((n) => n.id === plane.id)!;
      expect(apart(plane, friend), plane.id).toBeLessThan(7.6);
      expect(apart(plane, friend) - plane.radius, plane.id).toBeGreaterThan(2.4);
      for (const other of NPCS) if (other !== friend) expect(apart(plane, other), plane.id).toBeGreaterThan(8);
      expect(terrainSlopeDegrees(plane.x, plane.z), plane.id).toBeLessThan(9);
      expect(terrainHeight(plane.x, plane.z), plane.id).toBeGreaterThan(1);
    }
  });

  it("turns every friend to where Milo walks up to them", () => {
    for (const friend of NPCS) {
      let nearest = { x: 0, z: 0, away: Infinity };
      for (const path of PATHS) {
        for (let i = 1; i < path.length; i++) {
          for (let t = 0; t <= 1; t += 0.02) {
            const at = { x: path[i - 1].x + (path[i].x - path[i - 1].x) * t, z: path[i - 1].z + (path[i].z - path[i - 1].z) * t };
            if (apart(at, friend) < nearest.away) nearest = { ...at, away: apart(at, friend) };
          }
        }
      }
      const way = Math.atan2(nearest.x - friend.x, nearest.z - friend.z);
      const off = Math.abs(Math.atan2(Math.sin(way - friend.yaw), Math.cos(way - friend.yaw)));
      expect(off, friend.id).toBeLessThan(1.35);
      // Near enough to the path to be seen from it.
      expect(nearest.away, friend.id).toBeLessThan(10);
    }
  });

  it("leaves the sky east of the tower to the planes that wait there", () => {
    for (const thing of STANDING) {
      const dx = Math.max(WAITING_SKY.from - thing.x, thing.x - WAITING_SKY.to, 0);
      const off = Math.hypot(dx, thing.z - WAITING_SKY.z) - thing.radius;
      if (off < 2.2) expect(thing.y + thing.height, label(thing)).toBeLessThan(terrainHeight(WAITING_SKY.from, WAITING_SKY.z) + 1);
    }
  });
});

describe("the ways over the water", () => {
  it("reaches out over the sea with the pier, and to the lighthouse with the footbridge, each level with the ground it begins on", () => {
    expect(BRIDGES.map((b) => b.id)).toEqual(["airfield-pier", "airfield-footbridge"]);
    for (const bridge of BRIDGES) {
      expect(Math.hypot(bridge.dirX, bridge.dirZ), bridge.id).toBeCloseTo(1, 9);
      expect(Math.sin(bridge.yaw), bridge.id).toBeCloseTo(bridge.dirX, 9);
      expect(Math.cos(bridge.yaw), bridge.id).toBeCloseTo(bridge.dirZ, 9);
      const end = (s: number) => ({ x: bridge.x + bridge.dirX * s, z: bridge.z + bridge.dirZ * s });
      const foot = end(-bridge.length / 2);
      expect(Math.abs(supportHeight(foot.x, foot.z) - terrainHeight(foot.x, foot.z)), bridge.id).toBeLessThan(0.3);
      expect(pathDistance(foot.x, foot.z), bridge.id).toBeLessThan(0.6);
      // Nowhere does the ground come up through the deck, but for the first and the last step.
      for (let s = -bridge.length / 2 + 1.5; s <= bridge.length / 2 - 1.5; s += 0.5) {
        const at = end(s);
        expect(propHeight(at.x, at.z) - terrainHeight(at.x, at.z), `${bridge.id} ${s}`).toBeGreaterThan(-0.05);
      }
    }
    expect(terrainHeight(PIER.x, PIER.to)).toBeLessThan(world.config.deepWaterLimit);
    expect(supportHeight(PIER.x, PIER.to - 0.2)).toBeGreaterThan(0.8);
    expect(Math.abs(supportHeight(CAUSEWAY.to.x, CAUSEWAY.to.z) - ROCK.height)).toBeLessThan(0.3);
  });

  it("lays the continents a small step above the water, dry to walk on and easy to wade to", () => {
    expect(SLAB_TOP).toBeGreaterThan(0.1);
    for (const c of CONTINENTS) {
      expect(supportHeight(c.middle.x, c.middle.z), c.id).toBeCloseTo(SLAB_TOP, 9);
      expect(world.supportHeight(c.middle.x, c.middle.z), c.id).toBeCloseTo(SLAB_TOP, 9);
      for (const land of c.lands) {
        for (const p of land) {
          // All round every shore the water is ankle deep, and the lawn no more than a step up from its bed.
          for (let a = 0; a < 8; a++) {
            const x = p.x + Math.cos((a * Math.PI) / 4) * 0.7;
            const z = p.z + Math.sin((a * Math.PI) / 4) * 0.7;
            expect(supportHeight(x, z), `${c.id} ${x},${z}`).toBeGreaterThan(-0.3);
            // Milo steps up 0.4 m by himself.
            expect(SLAB_TOP - terrainHeight(x, z), `${c.id} ${x},${z}`).toBeLessThan(0.38);
          }
        }
      }
    }
    expect(supportHeight(LAGOON.x - LAGOON.halfLength + 2, LAGOON.z)).toBe(terrainHeight(LAGOON.x - LAGOON.halfLength + 2, LAGOON.z));
  });

  it("lays a grille over the Big Fan, a small step up from the grass, as wide as the frame round its wind", () => {
    expect(FAN_GRILLE.top - BIG_FAN.y).toBeGreaterThan(0.08);
    expect(FAN_GRILLE.top - BIG_FAN.y).toBeLessThan(0.2);
    expect(FAN_GRILLE.radius).toBeGreaterThan(BIG_FAN.radius + 0.2);
    for (let i = 0; i < 16; i++) {
      const at = (out: number) => ({ x: BIG_FAN.x + Math.cos((i * Math.PI) / 8) * out, z: BIG_FAN.z + Math.sin((i * Math.PI) / 8) * out });
      for (const out of [0, 1.2, BIG_FAN.radius, FAN_GRILLE.radius - 0.01]) {
        const on = at(out);
        expect(laidGround(on.x, on.z), `${i} ${out}`).toBe(FAN_GRILLE.top);
        expect(world.supportHeight(on.x, on.z), `${i} ${out}`).toBeCloseTo(FAN_GRILLE.top, 9);
      }
      const off = at(FAN_GRILLE.radius + 0.01);
      expect(laidGround(off.x, off.z), `${i}`).toBe(-Infinity);
      expect(FAN_GRILLE.top - terrainHeight(off.x, off.z), `${i}`).toBeLessThan(0.2);
    }
  });

  it("gives every continent a kerb a hand wide that is as good to stand on as its lawn, and there is only the lagoon beyond", () => {
    expect(KERB).toBeGreaterThan(0.12);
    expect(KERB).toBeLessThan(0.25);
    let [stood, waded] = [0, 0];
    for (const c of CONTINENTS) {
      for (const land of c.lands) {
        land.forEach((a, i) => {
          const b = land[(i + 1) % land.length];
          const long = Math.hypot(b.x - a.x, b.z - a.z);
          const middle = { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 };
          const side = inside(land, middle.x + ((b.z - a.z) / long) * 0.01, middle.z - ((b.x - a.x) / long) * 0.01) ? -1 : 1;
          const off = (by: number) => ({ x: middle.x + ((b.z - a.z) / long) * by * side, z: middle.z - ((b.x - a.x) / long) * by * side });
          const [on, beyond] = [off(KERB - 0.02), off(KERB + 0.02)];
          expect(laidGround(on.x, on.z), `${c.id} ${i}`).toBe(SLAB_TOP);
          expect(world.supportHeight(on.x, on.z), `${c.id} ${i}`).toBeCloseTo(SLAB_TOP, 9);
          stood++;
          // Where the sea between two continents is only a step wide, their kerbs meet.
          if (nearestContinent(beyond.x, beyond.z, KERB)) return;
          expect(laidGround(beyond.x, beyond.z), `${c.id} ${i}`).toBe(-Infinity);
          expect(supportHeight(beyond.x, beyond.z), `${c.id} ${i}`).toBeLessThan(0);
          waded++;
        });
      }
    }
    expect(stood).toBe(CONTINENTS.flatMap((c) => c.lands).reduce((sum, land) => sum + land.length, 0));
    expect(waded).toBeGreaterThan(stood * 0.97);
  });

  it("clips one hedge animal on each continent, in its middle, and hides a star by two of them", () => {
    expect(HEDGE_ANIMALS.map((h) => h.continent)).toEqual(CONTINENTS.map((c) => c.id));
    for (const hedge of HEDGE_ANIMALS) {
      const c = continent(hedge.continent);
      expect(apart(hedge, c.middle)).toBeLessThan(0.1);
      expect(hedge.y).toBeCloseTo(SLAB_TOP, 9);
      expect(hedge.animal).toBe(c.animal);
      // Half as big again as Milo at the least, to be seen from the air, and none so tall that a plane over the garden comes near it.
      expect(hedge.height).toBeGreaterThan(2);
      expect(hedge.height).toBeLessThan(3.8);
    }
    // The tallest is the giraffe, by a head.
    const heights = HEDGE_ANIMALS.map((h) => h.height).sort((a, b) => b - a);
    expect(HEDGE_ANIMALS.find((h) => h.animal === "giraffe")!.height).toBe(heights[0]);
    expect(heights[0] - heights[1]).toBeGreaterThan(0.5);
    const on = STARS.filter((s) => continentAt(s.x, s.z) && !s.ride);
    expect(on.map((s) => continentAt(s.x, s.z)).sort()).toEqual(["africa", "australia"]);
    expect(GEMS.filter((g) => continentAt(g.x, g.z))).toHaveLength(1);
  });
});

describe("the small things to climb, bounce on and look at", () => {
  it("stacks three hat boxes in a stair, each a hop up and close beside the one before", () => {
    let top = terrainHeight(HAT_BOXES[0].x, HAT_BOXES[0].z);
    expect(HAT_BOXES).toHaveLength(3);
    for (const [i, box] of HAT_BOXES.entries()) {
      expect(box.y + box.height - top, box.id).toBeLessThan(JUMP * 0.75);
      top = box.y + box.height;
      if (i === 0) continue;
      const gap = apart(box, HAT_BOXES[i - 1]) - box.radius - HAT_BOXES[i - 1].radius;
      expect(gap, box.id).toBeGreaterThanOrEqual(-0.15);
      expect(gap, box.id).toBeLessThan(0.8);
    }
    expect(STARS.some((s) => apart(s, HAT_BOXES[2]) < 0.1 && Math.abs(s.y - top - 1.2) < 1e-6)).toBe(true);
  });

  it("lays the landing cushion near the fan, for whoever comes down from the clouds, with a star over it", () => {
    const [cushion] = CUSHIONS;
    expect(CUSHIONS).toHaveLength(1);
    expect(apart(cushion, BIG_FAN)).toBeGreaterThan(BIG_FAN.radius + cushion.capRadius + 3);
    expect(apart(cushion, BIG_FAN)).toBeLessThan(18);
    const star = STARS.find((s) => apart(s, cushion) < 0.1)!;
    expect(star.y - cushion.y - PLAYER.centerHeight - JUMP).toBeGreaterThan(PLAYER.collectRadius);
    // None of the clouds hangs over it.
    for (const cloud of CLOUDS) expect(apart(cloud, cushion)).toBeGreaterThan(cloud.radius + cushion.capRadius + 1);
  });

  it("winds the hedge round and round with a way in, wide enough to walk to the star in its middle", () => {
    for (const piece of SPIRAL_HEDGE) {
      expect(apart(piece, SPIRAL)).toBeLessThanOrEqual(SPIRAL.radius + 0.01);
      expect(apart(piece, SPIRAL)).toBeGreaterThan(1.9);
    }
    // It goes round more than once and a half.
    let turned = 0;
    for (let i = 1; i < SPIRAL_HEDGE.length; i++) {
      const a = Math.atan2(SPIRAL_HEDGE[i].z - SPIRAL.z, SPIRAL_HEDGE[i].x - SPIRAL.x);
      const b = Math.atan2(SPIRAL_HEDGE[i - 1].z - SPIRAL.z, SPIRAL_HEDGE[i - 1].x - SPIRAL.x);
      turned += Math.atan2(Math.sin(a - b), Math.cos(a - b));
      expect(apart(SPIRAL_HEDGE[i], SPIRAL_HEDGE[i - 1])).toBeLessThan(SPIRAL_HEDGE[i].radius * 2);
    }
    expect(Math.abs(turned)).toBeGreaterThan(Math.PI * 3);
    expect(STARS.some((s) => apart(s, SPIRAL) < 0.5)).toBe(true);
    // Low enough to look over.
    expect(SPIRAL_HEDGE[0].height).toBeLessThan(1.1);
  });

  it("keeps the three tents alike from the side: as wide and as high as each other", () => {
    const tents = LANDMARKS.filter((l) => TENTS.some((t) => apart(t, l) < 0.1));
    expect(tents).toHaveLength(3);
    expect(new Set(tents.map((t) => t.height)).size).toBe(1);
    expect(new Set(tents.map((t) => t.radius))).toEqual(new Set([TENT_RADIUS]));
  });

  it("has a nest for each of the five gliders at the foot of the tallest pine, near Suki", () => {
    expect(GLIDER_NESTS).toHaveLength(5);
    const suki = NPCS[0];
    for (const [i, nest] of GLIDER_NESTS.entries()) {
      expect(apart(nest, suki)).toBeLessThan(9);
      expect(apart(nest, suki)).toBeGreaterThan(1.6);
      if (i > 0) expect(apart(nest, GLIDER_NESTS[i - 1])).toBeGreaterThan(0.8);
    }
  });

  it("stands the propellers on an arc open to the south, lowest note on Milo's left as he faces them", () => {
    for (const [i, chime] of CHIMES.entries()) {
      expect(chime.note).toBe(i);
      expect(apart(chime, MUSIC_SITE)).toBeCloseTo(MUSIC_SITE.radius, 5);
      expect(chime.z).toBeLessThanOrEqual(MUSIC_SITE.z + 1e-9);
      if (i > 0) expect(chime.x).toBeGreaterThan(CHIMES[i - 1].x);
    }
    expect(MUSIC_BOX.z).toBeGreaterThan(MUSIC_SITE.z);
  });

  it("turns the pinwheels' faces to Milo as he comes from where he lands", () => {
    for (const wheel of PINWHEELS) {
      const towards = Math.atan2(SPAWN.x - wheel.x, SPAWN.z - wheel.z);
      expect(wheel.turn, wheel.id).toBeDefined();
      expect(Math.cos(wheel.turn! - towards), wheel.id).toBeGreaterThan(Math.cos(Math.PI / 6));
    }
  });

  it("stands no pinwheel before the door of a hangar, where a plane that has come through would have to rise at once", () => {
    for (const wheel of PINWHEELS) {
      for (const hangar of HANGARS) {
        if (Math.abs(wheel.x - hangar.x) > HANGAR.halfLength + 26) continue;
        expect(Math.abs(wheel.z - hangar.z), `${wheel.id} before the ${hangar.id} hangar`).toBeGreaterThan(HANGAR.radius);
      }
    }
  });

  it("stands the pinwheels in the open, where wind can get at them", () => {
    for (const wheel of PINWHEELS) {
      expect(terrainSlopeDegrees(wheel.x, wheel.z), wheel.id).toBeLessThan(10);
      for (const thing of solids("airfield")) expect(apart(thing, wheel) - thing.reach, `${wheel.id} by ${label(thing)}`).toBeGreaterThan(2);
      for (const path of PATHS) for (const p of path) expect(apart(p, wheel), wheel.id).toBeGreaterThan(2);
    }
  });
});
