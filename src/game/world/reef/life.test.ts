import { describe, expect, it } from "vitest";
import { coversMat } from "../matView";
import { SWIM } from "./config";
import {
  ARCH,
  ARCH_PILLARS,
  BALLOON,
  GANGPLANK,
  HOME,
  MAST,
  NPCS,
  RINGS,
  SHIP,
  STARS,
  TABLE_CORALS,
  VENTS,
} from "./layout";
import { FISH_LENGTH, FISH_TINTS, LIGHT_SHAFTS, RAYS, SHOALS, WHALE, fishAt, jellyBob, swimAt, ventBubble, type Loop } from "./life";
import { CORAL_SIZE, getScenery } from "./scenery";
import { KELP_FOREST, STATIONS } from "./sites";
import { coastRadius, terrainHeight } from "./terrain";

interface Spot {
  x: number;
  z: number;
}
const apart = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.z - b.z);

/** Where a swimmer is at evenly spaced moments all the way round its loop. */
function roundLoop(loop: Loop, steps = 160) {
  const period = (2 * Math.PI) / Math.abs(loop.speed);
  return Array.from({ length: steps }, (_, i) => swimAt(loop, (i / steps) * period));
}

/** How far a swimmer goes in a second, on average round its loop. */
function pace(loop: Loop): number {
  const points = roundLoop(loop, 400);
  let length = 0;
  points.forEach((p, i) => {
    const q = points[(i + 1) % points.length];
    length += Math.hypot(q.x - p.x, q.y - p.y, q.z - p.z);
  });
  return length / ((2 * Math.PI) / Math.abs(loop.speed));
}

/** Something tall on the reef that fish must swim round: an upright round space, from a bottom to a top. */
interface Obstacle {
  name: string;
  x: number;
  z: number;
  radius: number;
  bottom: number;
  top: number;
}

const { corals, jellies } = getScenery();

/** Everything on the reef that reaches up into the water higher than a big coral. */
const OBSTACLES: Obstacle[] = (() => {
  const list: Obstacle[] = [];
  const deck = SHIP.y + SHIP.deckHeight + 1;
  const stern = SHIP.y + SHIP.sternHeight + 1;
  for (let s = SHIP.bow; s <= SHIP.sternTo; s += 0.5) {
    list.push({ name: "the ship", x: SHIP.x + s * SHIP.dirX, z: SHIP.z + s * SHIP.dirZ, radius: SHIP.halfBeam + 0.6, bottom: -10, top: s > SHIP.deckTo ? stern : deck });
  }
  // The mast, its yards and its tattered sails.
  list.push({ name: "the mast", x: MAST.x, z: MAST.z, radius: 3, bottom: -10, top: MAST.y + MAST.height + 0.5 });
  for (let s = 0; s <= GANGPLANK.length; s += 0.5) {
    const height = GANGPLANK.startHeight + ((GANGPLANK.endHeight - GANGPLANK.startHeight) * s) / GANGPLANK.length;
    const along = s - GANGPLANK.length / 2;
    list.push({ name: "the gangplank", x: GANGPLANK.x + along * GANGPLANK.dirX, z: GANGPLANK.z + along * GANGPLANK.dirZ, radius: GANGPLANK.width / 2 + 0.5, bottom: -10, top: height + 1.3 });
  }
  // Everything under the stone arch, as well as its pillars.
  list.push({ name: "the arch", x: ARCH.x, z: ARCH.z, radius: ARCH.span / 2 + ARCH.pillarRadius + 0.5, bottom: -10, top: ARCH.y + ARCH.height + ARCH.thickness + 0.5 });
  for (const pillar of ARCH_PILLARS) list.push({ name: "an arch pillar", x: pillar.x, z: pillar.z, radius: pillar.radius + 0.5, bottom: -10, top: ARCH.y + ARCH.height + ARCH.thickness + 0.5 });
  for (const table of TABLE_CORALS) list.push({ name: table.id, x: table.x, z: table.z, radius: table.radius + 0.3, bottom: -10, top: table.y + table.height + 0.3 });
  list.push({ name: "the kelp forest", x: KELP_FOREST.x, z: KELP_FOREST.z, radius: KELP_FOREST.radius + 1.5, bottom: -10, top: SWIM.ceiling });
  // A hoop hangs on a line from a stone on the sand.
  for (const ring of RINGS) list.push({ name: ring.id, x: ring.x, z: ring.z, radius: ring.radius + 0.5, bottom: -10, top: ring.y + ring.radius + 0.5 });
  // The bubbles that stream up from a vent, and Milo riding them.
  for (const vent of VENTS) list.push({ name: vent.id, x: vent.x, z: vent.z, radius: vent.capRadius + 0.4, bottom: -10, top: vent.y + 10 });
  list.push({ name: "the submarine", x: HOME.x, z: HOME.z, radius: HOME.radius + 0.5, bottom: -10, top: HOME.y + 3.8 });
  list.push({ name: "the balloon", x: BALLOON.x, z: BALLOON.z, radius: BALLOON.radius + 0.5, bottom: -10, top: BALLOON.y + 10 });
  jellies.forEach((jelly, i) =>
    list.push({ name: `jellyfish ${i}`, x: jelly.x, z: jelly.z, radius: 0.8 * jelly.scale + 0.3, bottom: jelly.y - 1.5 * jelly.scale - 0.3, top: jelly.y + 0.7 * jelly.scale + 0.3 }),
  );
  return list;
})();

describe("the shoals of little fish", () => {
  it("swim round their loops above everything on the sand, and below where Milo's swimming stops", () => {
    for (const shoal of SHOALS) {
      for (const p of roundLoop(shoal)) {
        const ground = terrainHeight(p.x, p.z);
        // Higher than the tallest anemone, the clam's open lid or the old anchor.
        expect(p.y - shoal.spread - ground, shoal.id).toBeGreaterThan(3.6);
        expect(p.y + shoal.spread, shoal.id).toBeLessThan(SWIM.ceiling);
        for (const coral of corals) {
          const size = CORAL_SIZE[coral.kind];
          if (apart(coral, p) > size.reach * coral.scale + shoal.spread + 0.3) continue;
          expect(p.y - shoal.spread, `${shoal.id} over a coral`).toBeGreaterThan(coral.y + size.height * coral.scale + 0.3);
        }
      }
    }
  });

  it("swim round the tall things on the reef: the ship and its mast, the arch, the table corals, the kelp, the hoops, the bubbles and the jellyfish", () => {
    for (const shoal of SHOALS) {
      for (const p of roundLoop(shoal)) {
        for (const thing of OBSTACLES) {
          const level = p.y + shoal.spread > thing.bottom && p.y - shoal.spread < thing.top;
          if (!level) continue;
          expect(apart(thing, p), `${shoal.id} and ${thing.name}`).toBeGreaterThan(thing.radius + shoal.spread);
        }
      }
    }
  });

  it("never swim between the camera and a game, nor shade one, and keep out of the friends' clearings", () => {
    for (const shoal of SHOALS) {
      for (const p of roundLoop(shoal)) {
        for (const npc of NPCS) {
          if (!npc.stage) continue;
          const mat = npc.stage;
          expect(coversMat(mat, { x: p.x, z: p.z, reach: shoal.spread, height: p.y + shoal.spread - mat.y }), `${shoal.id} over ${npc.id}'s mat`).toBe(false);
        }
        for (const station of Object.values(STATIONS)) {
          expect(apart(station, p), `${shoal.id} in ${station.id}'s clearing`).toBeGreaterThan(station.outer + shoal.spread);
        }
      }
    }
  });

  it("swim past the stars without hiding one", () => {
    for (const shoal of SHOALS) {
      for (const p of roundLoop(shoal)) {
        for (const star of STARS) expect(Math.hypot(star.x - p.x, star.y - p.y, star.z - p.z), `${shoal.id} and ${star.id}`).toBeGreaterThan(shoal.spread + 1.5);
      }
    }
  });

  it("each have a part of the reef of their own, and swim at the pace of little fish", () => {
    SHOALS.forEach((shoal, i) => {
      expect(pace(shoal), shoal.id).toBeGreaterThan(1);
      expect(pace(shoal), shoal.id).toBeLessThan(2.4);
      for (const other of SHOALS.slice(i + 1)) {
        expect(apart(shoal, other), `${shoal.id} and ${other.id}`).toBeGreaterThan(
          Math.max(shoal.radiusX, shoal.radiusZ) + Math.max(other.radiusX, other.radiusZ) + shoal.spread + other.spread + 3,
        );
      }
    });
    expect(SHOALS.length).toBeGreaterThanOrEqual(5);
  });

  it("come in every one of the fish colours", () => {
    expect(new Set(SHOALS.map((shoal) => shoal.tint))).toEqual(new Set(Array.from({ length: FISH_TINTS }, (_, i) => i)));
  });
});

describe("a swimmer on its loop", () => {
  it("faces the way it is going, nose up as it climbs and down as it dives", () => {
    for (const loop of [...SHOALS, ...RAYS, WHALE]) {
      for (const time of [0, 3, 7.5, 12, 40]) {
        const now = swimAt(loop, time);
        const soon = swimAt(loop, time + 0.01);
        const way = { x: soon.x - now.x, y: soon.y - now.y, z: soon.z - now.z };
        const flat = Math.hypot(way.x, way.z);
        // The model's nose is along its own +z, which the heading turns to point along (sin, cos).
        expect((Math.sin(now.heading) * way.x + Math.cos(now.heading) * way.z) / flat).toBeGreaterThan(0.999);
        expect(now.pitch).toBeCloseTo(Math.atan2(way.y, flat), 2);
      }
    }
  });
});

describe("each little fish", () => {
  const TIMES = Array.from({ length: 60 }, (_, i) => i * 1.37);

  it("keeps inside its shoal, nose and tail and all", () => {
    for (const shoal of SHOALS) {
      for (let i = 0; i < shoal.fish; i++) {
        for (const time of TIMES) {
          const middle = swimAt(shoal, time);
          const fish = fishAt(shoal, i, time);
          expect(Math.hypot(fish.x - middle.x, fish.y - middle.y, fish.z - middle.z) + FISH_LENGTH / 2, `${shoal.id} fish ${i}`).toBeLessThanOrEqual(shoal.spread);
        }
      }
    }
  });

  it("has room of its own: no two fish of a shoal swim through each other", () => {
    for (const shoal of SHOALS) {
      for (const time of TIMES) {
        const fish = Array.from({ length: shoal.fish }, (_, i) => fishAt(shoal, i, time));
        fish.forEach((a, i) => {
          for (const b of fish.slice(i + 1)) expect(Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z), shoal.id).toBeGreaterThan(0.32);
        });
      }
    }
  });

  it("swims the shoal's way, its body swinging a little with each beat of its tail", () => {
    for (const shoal of SHOALS) {
      const swings = new Set<number>();
      for (let i = 0; i < shoal.fish; i++) {
        for (const time of TIMES) {
          const turn = fishAt(shoal, i, time).heading - swimAt(shoal, time).heading;
          const off = Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn)));
          expect(off, shoal.id).toBeLessThan(0.3);
          swings.add(Math.round(off * 100));
        }
      }
      expect(swings.size, `${shoal.id} swings its tail`).toBeGreaterThan(5);
    }
  });
});

describe("the bubbles over a vent", () => {
  const COUNT = 14;
  const TIMES = Array.from({ length: 80 }, (_, i) => i * 0.53);

  it("stream straight up out of its mouth, inside the column Milo rides, and burst before the top", () => {
    for (const vent of VENTS) {
      for (let i = 0; i < COUNT; i++) {
        for (const time of TIMES) {
          const bubble = ventBubble(vent, i, COUNT, time);
          expect(Math.hypot(bubble.x - vent.x, bubble.z - vent.z) + bubble.size).toBeLessThan(vent.capRadius);
          expect(bubble.y - bubble.size).toBeGreaterThanOrEqual(vent.y + vent.capHeight - 0.05);
          expect(bubble.y + bubble.size).toBeLessThan(vent.y + 10);
        }
      }
    }
  });

  it("rise as a steady stream, never all in a bunch, growing as they go", () => {
    const vent = VENTS[0];
    for (const time of TIMES) {
      const heights = Array.from({ length: COUNT }, (_, i) => ventBubble(vent, i, COUNT, time).y).sort((a, b) => a - b);
      const gaps = heights.slice(1).map((h, i) => h - heights[i]);
      expect(Math.max(...gaps, heights[0] - vent.y, vent.y + 10 - heights[COUNT - 1])).toBeLessThan(2.4);
    }
    const low = ventBubble(vent, 0, COUNT, 0.4);
    const high = ventBubble(vent, 0, COUNT, 0.4 + 2.5);
    expect(high.y).toBeGreaterThan(low.y + 3);
    expect(high.size).toBeGreaterThan(low.size);
  });
});

describe("the jellyfish", () => {
  it("bob gently up and down, never further than the room left round them", () => {
    let highest = 0;
    let lowest = 0;
    for (let index = 0; index < 13; index++) {
      for (let time = 0; time < 40; time += 0.31) {
        const { lift, pulse } = jellyBob(index, time);
        highest = Math.max(highest, lift);
        lowest = Math.min(lowest, lift);
        expect(pulse).toBeGreaterThan(0.85);
        expect(pulse).toBeLessThan(1.12);
      }
    }
    expect(highest).toBeLessThanOrEqual(0.3);
    expect(lowest).toBeGreaterThanOrEqual(-0.3);
    expect(highest - lowest).toBeGreaterThan(0.3);
  });
});

describe("the rays", () => {
  it("glide round the edge of the reef, out over the deep, where nothing stands in their way", () => {
    for (const ray of RAYS) {
      for (const p of roundLoop(ray)) {
        const angle = Math.atan2(p.z, p.x);
        expect(Math.hypot(p.x, p.z) - ray.span / 2, ray.id).toBeGreaterThan(coastRadius(angle) + 4);
        expect(p.y - ray.span / 2, ray.id).toBeGreaterThan(3);
        expect(p.y, ray.id).toBeLessThan(SWIM.ceiling);
      }
    }
  });

  it("are slow and graceful, and go round the opposite ways", () => {
    for (const ray of RAYS) {
      expect(pace(ray), ray.id).toBeGreaterThan(1.8);
      expect(pace(ray), ray.id).toBeLessThan(4);
    }
    expect(RAYS.length).toBeGreaterThanOrEqual(2);
    expect(new Set(RAYS.map((ray) => Math.sign(ray.speed))).size).toBe(2);
  });
});

describe("the whale", () => {
  it("swims slowly round far out in the blue, beyond the rays", () => {
    const farthestRay = Math.max(...RAYS.map((ray) => Math.max(ray.radiusX, ray.radiusZ)));
    for (const p of roundLoop(WHALE)) {
      expect(Math.hypot(p.x, p.z) - WHALE.length / 2).toBeGreaterThan(farthestRay + 10);
      expect(Math.hypot(p.x, p.z) + WHALE.length / 2).toBeLessThan(160);
    }
    expect(pace(WHALE)).toBeGreaterThan(1.5);
    expect(pace(WHALE)).toBeLessThan(4);
  });
});

describe("the shafts of sunlight", () => {
  it("fall on open sand, well away from every star, so none is taken for a star's beam, and from every friend", () => {
    expect(LIGHT_SHAFTS.length).toBeGreaterThanOrEqual(5);
    LIGHT_SHAFTS.forEach((shaft, i) => {
      for (const star of STARS) expect(apart(shaft, star), `a shaft and ${star.id}`).toBeGreaterThan(8 + shaft.width / 2);
      for (const station of Object.values(STATIONS)) expect(apart(shaft, station), `a shaft and ${station.id}`).toBeGreaterThan(station.inner + shaft.width / 2);
      expect(terrainHeight(shaft.x, shaft.z)).toBeGreaterThan(0.95);
      for (const other of LIGHT_SHAFTS.slice(i + 1)) expect(apart(shaft, other)).toBeGreaterThan(14);
    });
  });
});
