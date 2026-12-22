import { describe, expect, it } from "vitest";
import { PLAYER } from "@/game/config/player";
import { bridgeDeckHeight } from "../props";
import type { BridgeSpec } from "../types";
import { WORLD } from "./config";
import {
  BAOBAB,
  BRIDGES,
  buildClearZones,
  CALF_BEDS,
  CALVES,
  CHIME_ARC,
  CHIMES,
  DRINKING_POOLS,
  DRUMS,
  EAST_ROCKS,
  GEMS,
  GROVE,
  HOLE_STONES,
  HOME,
  MUD_POOL,
  NPCS,
  SOUTH_ROCKS,
  STARS,
  STEPS,
  supportHeight,
  TALL_GRASS,
  TERMITE_TOWERS,
} from "./layout";
import { HILLS, LAKE, PATHS, RIVER, SPAWN, STATIONS, TABLE_ROCK } from "./sites";
import { coastRadius, lakeDistance, pathDistance, riverDistance, rockDistance, terrainHeight, terrainSlopeDegrees } from "./terrain";

type Spot = { x: number; z: number };

const apart = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.z - b.z);
const star = (id: string) => STARS.find((s) => s.id === id)!;
const gem = (id: string) => GEMS.find((g) => g.id === id)!;
const friend = (id: string) => NPCS.find((n) => n.id === id)!;
const calf = (id: string) => CALVES.find((c) => c.id === id)!;
/** 0 in the middle of the island, 1 where the land ends. */
const towardsCoast = (p: Spot) => Math.hypot(p.x, p.z) / coastRadius(Math.atan2(p.z, p.x));
const jumpHeight = (PLAYER.jumpSpeed * PLAYER.jumpSpeed) / (2 * PLAYER.gravity);

/** A point `s` units along a bridge from its middle. */
function onBridge(bridge: BridgeSpec, s: number): Spot {
  return { x: bridge.x + bridge.dirX * s, z: bridge.z + bridge.dirZ * s };
}

/** True when the things stand on more than one side of a point, so it really is among them. */
function surrounds(things: readonly Spot[], middle: Spot): boolean {
  return (
    things.some((t) => t.x < middle.x) &&
    things.some((t) => t.x > middle.x) &&
    things.some((t) => t.z < middle.z) &&
    things.some((t) => t.z > middle.z)
  );
}

/** How far a point is from a trail, given as a list of points. */
function distanceToTrail(trail: readonly Spot[], p: Spot): number {
  let best = Infinity;
  for (let i = 0; i < trail.length - 1; i++) {
    const a = trail[i];
    const b = trail[i + 1];
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const t = Math.min(1, Math.max(0, ((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz)));
    best = Math.min(best, Math.hypot(p.x - (a.x + dx * t), p.z - (a.z + dz * t)));
  }
  return best;
}

describe("the two bridges", () => {
  it("builds one on the main trail north and one on the way west to Mika", () => {
    expect(BRIDGES.map((b) => b.id)).toEqual(["river-bridge", "west-bridge"]);
    const [main, west] = BRIDGES;
    expect(distanceToTrail(PATHS[0], main)).toBeLessThan(0.8);
    expect(distanceToTrail(PATHS[5], west)).toBeLessThan(0.8);
    expect(west.x).toBeLessThan(main.x - 25);
  });

  it("spans the river from one dry bank to the other, square across it", () => {
    for (const b of BRIDGES) {
      expect(riverDistance(b.x, b.z), b.id).toBeLessThan(0.5);
      expect(b.length / 2, b.id).toBeGreaterThanOrEqual(RIVER.halfWidth + RIVER.bank);
      for (const end of [-1, 1]) {
        const { x, z } = onBridge(b, (b.length / 2) * end);
        expect(terrainHeight(x, z), `${b.id} end ${end}`).toBeGreaterThan(0.9);
      }
      // The trail meets the bridge at both of its ends.
      for (const end of [-1, 1]) expect(pathDistance(...xz(onBridge(b, (b.length / 2) * end))), `${b.id} end ${end}`).toBeLessThan(1);
    }
  });

  it("holds a star above the middle of each deck", () => {
    for (const [b, id] of [
      [BRIDGES[0], "savanna-star-bridge"],
      [BRIDGES[1], "savanna-star-west-bridge"],
    ] as const) {
      const s = star(id);
      expect(apart(s, b)).toBeLessThan(0.01);
      expect(s.y - bridgeDeckHeight(b, 0)).toBeGreaterThan(0.8);
      expect(s.y - bridgeDeckHeight(b, 0)).toBeLessThan(1.6);
    }
  });
});

function xz(p: Spot): [number, number] {
  return [p.x, p.z];
}

describe("rock steps and stepping stones", () => {
  it("builds two flights of rock steps, each one a hop higher than the last", () => {
    for (const flight of [SOUTH_ROCKS, EAST_ROCKS]) {
      let previous = flight[0].y;
      for (const step of flight) {
        const top = step.y + step.height;
        expect(top - previous, step.id).toBeGreaterThan(0.5);
        expect(top - previous, step.id).toBeLessThan(jumpHeight * 0.75);
        previous = top;
      }
      for (let i = 1; i < flight.length; i++) {
        expect(apart(flight[i], flight[i - 1]), flight[i].id).toBeLessThan(2.6);
        expect(apart(flight[i], flight[i - 1]), flight[i].id).toBeGreaterThan(flight[i].radius * 2);
      }
    }
    expect(SOUTH_ROCKS).toHaveLength(4);
    expect(EAST_ROCKS).toHaveLength(3);
  });

  it("stands the rocks on dry, level ground, well away from the water and the play mats", () => {
    for (const step of [...SOUTH_ROCKS, ...EAST_ROCKS]) {
      expect(step.y, step.id).toBeGreaterThan(1);
      expect(terrainSlopeDegrees(step.x, step.z), step.id).toBeLessThan(6);
      expect(riverDistance(step.x, step.z), step.id).toBeGreaterThan(RIVER.halfWidth + RIVER.bank + 3);
      expect(lakeDistance(step.x, step.z), step.id).toBeGreaterThan(LAKE.radius + LAKE.bank + 3);
      for (const npc of NPCS) if (npc.stage) expect(apart(step, npc.stage), `${step.id} vs ${npc.id}`).toBeGreaterThan(10);
    }
  });

  it("puts the first flight a short walk from the hut, with a star above its tallest rock", () => {
    expect(apart(SOUTH_ROCKS[0], SPAWN)).toBeLessThan(20);
    const top = SOUTH_ROCKS[SOUTH_ROCKS.length - 1];
    const s = star("savanna-star-rocks");
    expect(apart(s, top)).toBeLessThan(0.01);
    expect(s.y).toBeGreaterThan(top.y + top.height + 1);
  });

  it("leaves a gem on top of the tallest rock in the east", () => {
    const top = EAST_ROCKS[EAST_ROCKS.length - 1];
    const g = gem("savanna-gem-rocks");
    expect(apart(g, top)).toBeLessThan(0.01);
    expect(g.y - (top.y + top.height)).toBeGreaterThan(0.5);
    expect(g.y - (top.y + top.height)).toBeLessThan(1.2);
    expect(top.x).toBeGreaterThan(STATIONS.hugo.x);
  });

  it("lays stepping stones from the bank of the watering hole to its middle, just above the water", () => {
    expect(HOLE_STONES).toHaveLength(5);
    expect(terrainHeight(HOLE_STONES[0].x, HOLE_STONES[0].z) + 0.8).toBeGreaterThan(WORLD.seaLevel);
    for (const stone of HOLE_STONES) {
      const top = stone.y + stone.height;
      expect(top, stone.id).toBeCloseTo(WORLD.seaLevel + 0.32, 5);
      expect(stone.height, stone.id).toBeGreaterThan(0);
    }
    for (let i = 1; i < HOLE_STONES.length; i++) {
      expect(apart(HOLE_STONES[i], HOLE_STONES[i - 1])).toBeLessThan(2);
      expect(lakeDistance(HOLE_STONES[i].x, HOLE_STONES[i].z)).toBeLessThan(lakeDistance(HOLE_STONES[i - 1].x, HOLE_STONES[i - 1].z));
    }
    expect(apart(HOLE_STONES[HOLE_STONES.length - 1], LAKE)).toBeLessThan(0.01);
    // Away from where the river leaves the hole.
    for (const stone of HOLE_STONES.slice(0, 2)) expect(riverDistance(stone.x, stone.z), stone.id).toBeGreaterThan(5);
  });

  it("floats a star over the last stepping stone, in the middle of the watering hole", () => {
    const s = star("savanna-star-hole");
    const last = HOLE_STONES[HOLE_STONES.length - 1];
    expect(apart(s, last)).toBeLessThan(0.01);
    expect(s.y).toBeGreaterThan(last.y + last.height + 1);
  });

  it("lists the tall rocks before the low stepping stones, so no step ever asks for more than one hop", () => {
    expect(STEPS.map((s) => s.id)).toEqual([...SOUTH_ROCKS, ...EAST_ROCKS, ...HOLE_STONES].map((s) => s.id));
  });
});

describe("big drums", () => {
  it("has four, on level ground away from the river and the watering hole", () => {
    expect(DRUMS).toHaveLength(4);
    for (const d of DRUMS) {
      expect(terrainSlopeDegrees(d.x, d.z), d.id).toBeLessThan(6);
      expect(riverDistance(d.x, d.z), d.id).toBeGreaterThan(RIVER.halfWidth + RIVER.bank + 1.5);
      expect(lakeDistance(d.x, d.z), d.id).toBeGreaterThan(LAKE.radius + LAKE.bank + 1.5);
    }
  });

  it("puts one near the hut, where Milo learns to bounce", () => {
    const home = DRUMS.find((d) => d.id === "drum-home")!;
    expect(apart(home, SPAWN)).toBeLessThan(14);
  });

  it("puts one in the middle of the flat top of Table Rock", () => {
    const top = DRUMS.find((d) => d.id === "drum-rock")!;
    expect(rockDistance(top.x, top.z)).toBeLessThan(0.01);
    expect(top.y).toBeGreaterThan(TABLE_ROCK.height + 1);
  });

  it("hangs a star high above every drum: too high for a jump, just right for a bounce", () => {
    for (const d of DRUMS) {
      const s = STARS.find((st) => apart(st, d) < 0.01);
      expect(s, d.id).toBeDefined();
      // A jump from the ground beside the drum falls well short; a bounce off it gets there.
      const jumpApex = d.y + PLAYER.centerHeight + jumpHeight;
      const bounceApex = d.y + d.capHeight + PLAYER.centerHeight + (d.bounceSpeed * d.bounceSpeed) / (2 * PLAYER.gravity);
      expect(s!.y - jumpApex, d.id).toBeGreaterThan(PLAYER.collectRadius);
      expect(s!.y, d.id).toBeLessThan(bounceApex + PLAYER.collectRadius * 0.8);
    }
  });
});

describe("the little drums", () => {
  const station = STATIONS.chimes;

  it("stands eight in an arc, their notes rising from west to east", () => {
    expect(CHIMES).toHaveLength(8);
    CHIMES.forEach((drum, note) => expect(drum.note).toBe(note));
    for (let i = 1; i < CHIMES.length; i++) expect(CHIMES[i].x).toBeGreaterThan(CHIMES[i - 1].x);
    for (const drum of CHIMES) expect(drum.z).toBeLessThanOrEqual(CHIME_ARC.z + 0.001);
  });

  it("spaces them one step apart, so walking along the arc plays them one by one", () => {
    for (let i = 1; i < CHIMES.length; i++) {
      const gap = apart(CHIMES[i], CHIMES[i - 1]);
      expect(gap).toBeGreaterThan(CHIMES[i].radius * 2);
      expect(gap).toBeLessThan(2.6);
    }
  });

  it("keeps every drum on the flat ground of the clearing", () => {
    for (const drum of CHIMES) {
      expect(apart(drum, station), drum.id).toBeLessThan(station.inner - drum.radius);
      expect(drum.y, drum.id).toBeCloseTo(station.height, 1);
    }
  });

  it("floats a star in the middle of the arc, clear of every drum", () => {
    const s = star("savanna-star-little-drums");
    expect(apart(s, CHIME_ARC)).toBeLessThan(0.01);
    for (const drum of CHIMES) expect(apart(s, drum), drum.id).toBeGreaterThan(drum.radius + 1.5);
  });
});

describe("landmarks", () => {
  it("has the five savanna friends, each standing in their own clearing", () => {
    expect(NPCS.map((n) => n.id)).toEqual(["ellie", "gigi", "hugo", "zara", "mika"]);
    expect(NPCS.map((n) => n.species)).toEqual(["elephant", "giraffe", "hippo", "zebra", "meerkat"]);
    for (const npc of NPCS) {
      const station = STATIONS[npc.id as keyof typeof STATIONS];
      expect(apart(npc, station), npc.id).toBeLessThan(station.inner);
    }
  });

  it("lays Ellie's mud pool beside her, on the flat ground of her clearing, with a bed in it for every calf", () => {
    const ellie = friend("ellie");
    expect(apart(MUD_POOL, ellie)).toBeGreaterThan(MUD_POOL.radius + 1);
    expect(apart(MUD_POOL, ellie)).toBeLessThan(MUD_POOL.radius + 3);
    expect(apart(MUD_POOL, STATIONS.ellie) + MUD_POOL.radius).toBeLessThan(STATIONS.ellie.inner + 0.5);
    expect(terrainSlopeDegrees(MUD_POOL.x, MUD_POOL.z)).toBeLessThan(2);
    expect(CALF_BEDS).toHaveLength(CALVES.length);
    for (const bed of CALF_BEDS) expect(apart(bed, MUD_POOL)).toBeLessThan(MUD_POOL.radius - 0.6);
    for (let i = 0; i < CALF_BEDS.length; i++) {
      for (let j = i + 1; j < CALF_BEDS.length; j++) expect(apart(CALF_BEDS[i], CALF_BEDS[j])).toBeGreaterThan(0.9);
    }
  });

  it("turns Ellie towards the trail that brings Milo to her", () => {
    const ellie = friend("ellie");
    const trailEnd = PATHS[2][PATHS[2].length - 1];
    const facing = { x: ellie.x + Math.sin(ellie.yaw), z: ellie.z + Math.cos(ellie.yaw) };
    expect(apart(facing, trailEnd)).toBeLessThan(apart(ellie, trailEnd));
  });

  it("stands the grass hut on dry ground beside the start, off the trail", () => {
    expect(HOME.y).toBeGreaterThan(1);
    expect(apart(HOME, SPAWN)).toBeLessThan(9);
    expect(pathDistance(HOME.x, HOME.z)).toBeGreaterThan(HOME.radius + 1);
  });

  it("grows the big baobab beside the main trail, before the first bridge, with a gem in its shade", () => {
    expect(distanceToTrail(PATHS[0], BAOBAB)).toBeGreaterThan(BAOBAB.trunkRadius + 3);
    expect(distanceToTrail(PATHS[0], BAOBAB)).toBeLessThan(BAOBAB.reach + 6);
    expect(BAOBAB.z).toBeGreaterThan(BRIDGES[0].z);
    expect(riverDistance(BAOBAB.x, BAOBAB.z)).toBeGreaterThan(RIVER.halfWidth + RIVER.bank + BAOBAB.trunkRadius);
    expect(terrainSlopeDegrees(BAOBAB.x, BAOBAB.z)).toBeLessThan(6);
    const g = gem("savanna-gem-baobab");
    expect(apart(g, BAOBAB)).toBeGreaterThan(BAOBAB.trunkRadius + 0.8);
    expect(apart(g, BAOBAB)).toBeLessThan(BAOBAB.reach);
  });

  it("raises termite towers around a gem, near Mika", () => {
    const g = gem("savanna-gem-towers");
    expect(surrounds(TERMITE_TOWERS, g)).toBe(true);
    for (const t of TERMITE_TOWERS) {
      expect(apart(t, g) - t.radius, t.id).toBeGreaterThan(1);
      expect(t.height, t.id).toBeGreaterThan(2);
      expect(terrainSlopeDegrees(t.x, t.z), t.id).toBeLessThan(10);
    }
    const nearest = NPCS.reduce((a, b) => (apart(g, a) <= apart(g, b) ? a : b));
    expect(nearest.id).toBe("mika");
  });

  it("plants a ring of acacias behind Gigi, around a star", () => {
    const s = star("savanna-star-acacias");
    expect(apart(s, GROVE)).toBeLessThan(0.01);
    expect(GROVE.z).toBeLessThan(STATIONS.gigi.z);
    expect(terrainSlopeDegrees(GROVE.x, GROVE.z)).toBeLessThan(6);
    for (let a = 0; a < 8; a++) {
      const x = GROVE.x + Math.cos((a * Math.PI) / 4) * GROVE.radius;
      const z = GROVE.z + Math.sin((a * Math.PI) / 4) * GROVE.radius;
      expect(terrainHeight(x, z), `${a}`).toBeGreaterThan(1);
    }
  });

  it("grows tall grass between Table Rock and Gigi, around the star that hides there", () => {
    const s = star("savanna-star-grass");
    expect(surrounds(TALL_GRASS, s)).toBe(true);
    for (const c of TALL_GRASS) {
      expect(apart(c, s), c.id).toBeGreaterThan(1.8);
      expect(apart(c, s), c.id).toBeLessThan(4.5);
      expect(rockDistance(c.x, c.z), c.id).toBeGreaterThan(TABLE_ROCK.radius);
    }
  });
});

describe("stars all over the savanna", () => {
  it("puts one on top of each little hill and two on Table Rock", () => {
    for (const [hill, id] of [
      [HILLS[0], "savanna-star-lookout"],
      [HILLS[1], "savanna-star-sunrise"],
    ] as const) {
      expect(apart(star(id), hill)).toBeLessThan(0.01);
    }
    const ledge = star("savanna-star-ledge");
    expect(Math.abs(rockDistance(ledge.x, ledge.z) - TABLE_ROCK.ledge.radius)).toBeLessThan(0.5);
    expect(pathDistance(ledge.x, ledge.z)).toBeLessThan(0.5);
    expect(rockDistance(star("savanna-star-table-rock").x, star("savanna-star-table-rock").z)).toBeLessThan(0.01);
  });

  it("puts one on each of the four shores", () => {
    const shores = ["savanna-star-south-shore", "savanna-star-east-shore", "savanna-star-west-shore", "savanna-star-north-shore"].map(star);
    for (const s of shores) {
      expect(towardsCoast(s), s.id).toBeGreaterThan(0.78);
      expect(terrainHeight(s.x, s.z), s.id).toBeGreaterThan(0.3);
    }
    const [south, east, west, north] = shores;
    expect(south.z).toBeGreaterThan(55);
    expect(east.x).toBeGreaterThan(55);
    expect(west.x).toBeLessThan(-55);
    expect(north.z).toBeLessThan(-55);
  });

  it("puts one on the beach in the south-east, beyond Zara's play mat", () => {
    const s = star("savanna-star-beach");
    expect(towardsCoast(s)).toBeGreaterThan(0.8);
    expect(s.x).toBeGreaterThan(STATIONS.zara.x);
    expect(s.z).toBeGreaterThan(STATIONS.zara.z);
    expect(apart(s, friend("zara").stage!)).toBeGreaterThan(10);
  });
});

describe("the gem hunt", () => {
  it("hides eight gems, each in a place with a name", () => {
    expect(GEMS.map((g) => g.id)).toEqual([
      "savanna-gem-hut",
      "savanna-gem-towers",
      "savanna-gem-hole",
      "savanna-gem-rocks",
      "savanna-gem-beach",
      "savanna-gem-baobab",
      "savanna-gem-river",
      "savanna-gem-mud",
    ]);
  });

  it("hangs every gem low enough to pick up by walking into it", () => {
    for (const g of GEMS) {
      const floor = supportHeight(g.x, g.z);
      expect(g.y - floor, g.id).toBeGreaterThan(0.5);
      expect(g.y - floor, g.id).toBeLessThan(PLAYER.centerHeight + PLAYER.collectRadius * 0.6);
    }
  });

  it("tucks one behind the grass hut, out of sight from the start", () => {
    const g = gem("savanna-gem-hut");
    expect(g.z).toBeGreaterThan(HOME.z);
    expect(apart(g, HOME)).toBeLessThan(HOME.radius + 3);
    // Seen from the start, the hut stands between Milo and the gem.
    const toHut = Math.atan2(HOME.x - SPAWN.x, HOME.z - SPAWN.z);
    const toGem = Math.atan2(g.x - SPAWN.x, g.z - SPAWN.z);
    expect(Math.abs(toHut - toGem)).toBeLessThan(0.5);
    expect(apart(g, SPAWN)).toBeGreaterThan(apart(HOME, SPAWN));
  });

  it("leaves one on the far side of the watering hole, from where Milo comes", () => {
    const g = gem("savanna-gem-hole");
    expect(g.z).toBeLessThan(LAKE.z - LAKE.radius);
    expect(lakeDistance(g.x, g.z)).toBeLessThan(LAKE.radius + LAKE.bank + 3);
    expect(terrainHeight(g.x, g.z)).toBeGreaterThan(0.8);
  });

  it("drops one in the shallows where the river runs into the sea", () => {
    const g = gem("savanna-gem-river");
    expect(riverDistance(g.x, g.z)).toBeLessThan(RIVER.halfWidth + 1);
    expect(towardsCoast(g)).toBeGreaterThan(0.85);
    expect(terrainHeight(g.x, g.z)).toBeGreaterThan(WORLD.deepWaterLimit);
  });

  it("hides one on the little beach behind Table Rock", () => {
    const g = gem("savanna-gem-beach");
    expect(towardsCoast(g)).toBeGreaterThan(0.8);
    expect(g.z).toBeLessThan(TABLE_ROCK.z - TABLE_ROCK.radius + 3);
    expect(Math.abs(g.x - TABLE_ROCK.x)).toBeLessThan(10);
  });

  it("lays one beside Ellie's mud pool, outside it", () => {
    const g = gem("savanna-gem-mud");
    expect(apart(g, MUD_POOL) - MUD_POOL.radius).toBeGreaterThan(0.5);
    expect(apart(g, MUD_POOL) - MUD_POOL.radius).toBeLessThan(2);
  });
});

describe("the places Ellie's calves wander to", () => {
  it("names her five calves", () => {
    expect(CALVES.map((c) => c.name)).toEqual(["Peanut", "Biscuit", "Tumble", "Popcorn", "Button"]);
  });

  it("keeps them all out of the water, with nothing standing on top of them", () => {
    for (const c of CALVES) {
      expect(terrainHeight(c.x, c.z), c.id).toBeGreaterThan(0.8);
      expect(supportHeight(c.x, c.z), c.id).toBeCloseTo(terrainHeight(c.x, c.z), 5);
      for (const t of TERMITE_TOWERS) expect(apart(c, t), `${c.id} vs ${t.id}`).toBeGreaterThan(t.radius + 1);
      for (const d of DRUMS) expect(apart(c, d), `${c.id} vs ${d.id}`).toBeGreaterThan(d.capRadius + 1.5);
      expect(apart(c, BAOBAB), c.id).toBeGreaterThan(BAOBAB.trunkRadius + 2);
    }
  });

  it("lets Peanut climb all the way up Table Rock", () => {
    const peanut = calf("peanut");
    expect(rockDistance(peanut.x, peanut.z)).toBeLessThan(TABLE_ROCK.topRadius - 1);
  });

  it("lets Biscuit listen at the little drums", () => {
    const biscuit = calf("biscuit");
    expect(apart(biscuit, STATIONS.chimes)).toBeLessThan(STATIONS.chimes.inner + 3);
    for (const drum of CHIMES) expect(apart(biscuit, drum), drum.id).toBeGreaterThan(drum.radius + 1.2);
  });

  it("lets Tumble splash at the edge of the watering hole", () => {
    const tumble = calf("tumble");
    expect(lakeDistance(tumble.x, tumble.z)).toBeLessThan(LAKE.radius + LAKE.bank + 1);
  });

  it("hides Popcorn in the tall grass", () => {
    const popcorn = calf("popcorn");
    expect(Math.min(...TALL_GRASS.map((c) => apart(c, popcorn)))).toBeLessThan(3);
  });

  it("lets Button play on the beach behind the hut", () => {
    const button = calf("button");
    expect(button.z).toBeGreaterThan(HOME.z + 3);
    expect(towardsCoast(button)).toBeGreaterThan(0.78);
  });
});

describe("keep-clear zones", () => {
  const zones = buildClearZones();
  const covered = (p: Spot, radius: number) => zones.some((z) => apart(z, p) + radius <= z.radius + 0.001);

  it("keep trees, bushes and rocks off the mud pool, the baobab, the termite towers and the tall grass", () => {
    expect(covered(MUD_POOL, MUD_POOL.radius)).toBe(true);
    expect(covered(BAOBAB, BAOBAB.reach)).toBe(true);
    for (const t of TERMITE_TOWERS) expect(covered(t, t.radius), t.id).toBe(true);
    for (const c of TALL_GRASS) expect(covered(c, 1.2), c.id).toBe(true);
  });

  it("keep the little drums, the acacia ring, the top of Table Rock and both ends of each bridge open", () => {
    for (const drum of CHIMES) expect(covered(drum, drum.radius), drum.id).toBe(true);
    expect(covered(GROVE, GROVE.radius)).toBe(true);
    expect(covered(TABLE_ROCK, TABLE_ROCK.topRadius)).toBe(true);
    for (const b of BRIDGES) {
      for (const end of [-1, 1]) expect(covered(onBridge(b, (b.length / 2 + 1) * end), 1.5), `${b.id} ${end}`).toBe(true);
    }
  });

  it("leave open ground around everything Milo climbs, bounces on, collects or fills", () => {
    for (const thing of [...SOUTH_ROCKS, ...EAST_ROCKS, ...DRUMS]) expect(covered(thing, 3), thing.id).toBe(true);
    for (const thing of [...STARS, ...GEMS, ...CALVES]) expect(covered(thing, 1.5), thing.id).toBe(true);
    for (const pool of DRINKING_POOLS) expect(covered(pool, 3), pool.id).toBe(true);
  });
});
