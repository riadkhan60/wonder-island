import { describe, expect, it } from "vitest";
import { WORLD } from "./config";
import { PLAYER } from "@/game/config/player";
import { LANDS, SPAWN, STATIONS } from "./sites";
import { terrainHeight, terrainSlopeDegrees } from "./terrain";
import {
  BOUNCE_MUSHROOMS,
  BRIDGES,
  DUCKLINGS,
  NPCS,
  STARS,
  STUMPS,
  bridgeDeckHeight,
  supportHeight,
} from "./layout";

/** Highest point the centre of Milo's body reaches with a plain jump from `floorY`. */
function jumpApex(floorY: number): number {
  return floorY + PLAYER.centerHeight + (PLAYER.jumpSpeed * PLAYER.jumpSpeed) / (2 * PLAYER.gravity);
}

describe("stars", () => {
  it("places exactly ten stars with unique ids", () => {
    expect(STARS).toHaveLength(10);
    expect(new Set(STARS.map((s) => s.id)).size).toBe(10);
  });

  it("puts the first star straight ahead of the spawn point, within a short walk", () => {
    const [dx, dz] = [STARS[0].x - LANDS.x, STARS[0].z - LANDS.z];
    const [forwards, aside] = [dx * Math.sin(LANDS.yaw) + dz * Math.cos(LANDS.yaw), dx * Math.cos(LANDS.yaw) - dz * Math.sin(LANDS.yaw)];
    expect(Math.abs(aside)).toBeLessThan(0.1);
    expect(forwards).toBeGreaterThan(3);
    expect(forwards).toBeLessThan(10);
  });

  it("keeps every star above walkable ground, never out at sea", () => {
    for (const star of STARS) {
      expect(terrainHeight(star.x, star.z), star.id).toBeGreaterThan(WORLD.deepWaterLimit);
    }
  });

  it("floats every star above whatever Milo stands on there", () => {
    for (const star of STARS) {
      expect(star.y - supportHeight(star.x, star.z), star.id).toBeGreaterThan(0.9);
    }
  });

  it("makes every star reachable by standing, jumping or bouncing", () => {
    for (const star of STARS) {
      const floor = supportHeight(star.x, star.z);
      const mushroom = BOUNCE_MUSHROOMS.find((m) => Math.hypot(m.x - star.x, m.z - star.z) < m.capRadius);
      const apex = mushroom
        ? mushroom.y + mushroom.capHeight + PLAYER.centerHeight + (mushroom.bounceSpeed * mushroom.bounceSpeed) / (2 * PLAYER.gravity)
        : jumpApex(floor);
      expect(star.y - apex, `${star.id} is too high`).toBeLessThan(PLAYER.collectRadius * 0.8);
    }
  });

  it("has one star that really needs the bouncy mushroom", () => {
    const needsBounce = STARS.filter((star) => {
      const ground = terrainHeight(star.x, star.z);
      return star.y - jumpApex(ground) > PLAYER.collectRadius;
    });
    expect(needsBounce.length).toBeGreaterThanOrEqual(1);
  });

  it("spreads the stars out so there is something to find all over the island", () => {
    for (let i = 0; i < STARS.length; i++) {
      for (let j = i + 1; j < STARS.length; j++) {
        const d = Math.hypot(STARS[i].x - STARS[j].x, STARS[i].z - STARS[j].z);
        expect(d, `${STARS[i].id} vs ${STARS[j].id}`).toBeGreaterThan(8);
      }
    }
    const north = STARS.filter((s) => s.z < -12).length;
    const south = STARS.filter((s) => s.z > 5).length;
    expect(north).toBeGreaterThanOrEqual(2);
    expect(south).toBeGreaterThanOrEqual(3);
  });
});

describe("bridges", () => {
  it("has two bridges", () => {
    expect(BRIDGES).toHaveLength(2);
  });

  it("spans the water: the middle is over the river and both ends are on dry land", () => {
    for (const bridge of BRIDGES) {
      expect(terrainHeight(bridge.x, bridge.z), bridge.id).toBeLessThan(0);
      for (const end of [-1, 1]) {
        const ex = bridge.x + bridge.dirX * (bridge.length / 2) * end;
        const ez = bridge.z + bridge.dirZ * (bridge.length / 2) * end;
        expect(terrainHeight(ex, ez), `${bridge.id} end ${end}`).toBeGreaterThan(0.4);
      }
    }
  });

  it("meets the ground at both ends so Milo can walk on without a step", () => {
    for (const bridge of BRIDGES) {
      for (const end of [-1, 1]) {
        const s = (bridge.length / 2) * end;
        const ground = terrainHeight(bridge.x + bridge.dirX * s, bridge.z + bridge.dirZ * s);
        expect(Math.abs(bridgeDeckHeight(bridge, s) - ground), `${bridge.id} end ${end}`).toBeLessThan(0.25);
      }
    }
  });

  it("arches clear of the water in the middle", () => {
    for (const bridge of BRIDGES) {
      expect(bridgeDeckHeight(bridge, 0)).toBeGreaterThan(1.5);
    }
  });

  it("is never too steep to walk up", () => {
    for (const bridge of BRIDGES) {
      for (let s = -bridge.length / 2; s < bridge.length / 2; s += 0.25) {
        const rise = bridgeDeckHeight(bridge, s + 0.25) - bridgeDeckHeight(bridge, s);
        const degrees = (Math.atan(Math.abs(rise) / 0.25) * 180) / Math.PI;
        expect(degrees, `${bridge.id} at ${s}`).toBeLessThan(30);
      }
    }
  });
});

describe("friends", () => {
  it("has the three animal friends, each standing in their own clearing", () => {
    expect(NPCS.map((n) => n.id).sort()).toEqual(["bruno", "dottie", "olive"]);
    for (const npc of NPCS) {
      const station = STATIONS[npc.id as keyof typeof STATIONS];
      expect(Math.hypot(npc.x - station.x, npc.z - station.z), npc.id).toBeLessThan(station.inner);
      expect(npc.y).toBeCloseTo(terrainHeight(npc.x, npc.z), 5);
    }
  });

  it("hides three ducklings on dry, gentle ground", () => {
    expect(DUCKLINGS).toHaveLength(3);
    expect(new Set(DUCKLINGS.map((d) => d.id)).size).toBe(3);
    for (const duckling of DUCKLINGS) {
      expect(terrainHeight(duckling.x, duckling.z), duckling.id).toBeGreaterThan(0.5);
      expect(terrainSlopeDegrees(duckling.x, duckling.z), duckling.id).toBeLessThan(20);
    }
  });

  it("keeps the ducklings away from their mama and the start, so the rescue is a real search", () => {
    const dottie = NPCS.find((n) => n.id === "dottie")!;
    for (const duckling of DUCKLINGS) {
      expect(Math.hypot(duckling.x - dottie.x, duckling.z - dottie.z), duckling.id).toBeGreaterThan(12);
      expect(Math.hypot(duckling.x - SPAWN.x, duckling.z - SPAWN.z), duckling.id).toBeGreaterThan(10);
    }
  });
});

describe("climbing props", () => {
  it("builds stumps as steps no taller than Milo can jump", () => {
    expect(STUMPS.length).toBeGreaterThanOrEqual(3);
    const jumpHeight = (PLAYER.jumpSpeed * PLAYER.jumpSpeed) / (2 * PLAYER.gravity);
    let previousTop = terrainHeight(STUMPS[0].x, STUMPS[0].z);
    for (const stump of STUMPS) {
      const top = stump.y + stump.height;
      expect(top - previousTop, stump.id).toBeLessThan(jumpHeight * 0.75);
      previousTop = top;
    }
  });

  it("reports the top of a stump or the bridge deck as the support height", () => {
    const stump = STUMPS[STUMPS.length - 1];
    expect(supportHeight(stump.x, stump.z)).toBeCloseTo(stump.y + stump.height, 5);
    const bridge = BRIDGES[0];
    expect(supportHeight(bridge.x, bridge.z)).toBeCloseTo(bridgeDeckHeight(bridge, 0), 5);
    expect(supportHeight(SPAWN.x, SPAWN.z)).toBeCloseTo(terrainHeight(SPAWN.x, SPAWN.z), 5);
  });
});
