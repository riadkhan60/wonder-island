import { describe, expect, it } from "vitest";
import { CALVES, CHIMES, DRINKING_POOLS, NPCS } from "@/game/world/savanna/layout";
import { TABLE_ROCK } from "@/game/world/savanna/sites";
import { pathDistance, rockDistance, terrainHeight } from "@/game/world/savanna/terrain";
import { buildTableStone, stoneShare } from "./tableRock";

describe("the stone of Table Rock", () => {
  const { position, normal } = buildTableStone().attributes;
  const corners = Array.from({ length: position.count }, (_, i) => ({ x: position.getX(i), y: position.getY(i), z: position.getZ(i) }));

  it("lies on the slopes only: the top, the ledge and the grass round it stay free, and so do the trails", () => {
    for (const { x, z } of corners) {
      const away = rockDistance(x, z);
      expect(away).toBeGreaterThan(TABLE_ROCK.topRadius - 0.5);
      expect(away).toBeLessThan(TABLE_ROCK.radius);
      expect(pathDistance(x, z)).toBeGreaterThan(1.2);
    }
  });

  it("leaves everybody who stands up there, the calves, the pools and the chimes in the open", () => {
    const places = [...NPCS, ...NPCS.flatMap(({ stage }) => (stage ? [stage] : [])), ...CALVES, ...DRINKING_POOLS, ...CHIMES];
    for (const { x, z } of places) {
      expect(stoneShare(x, z)).toBe(0);
      for (const corner of corners) expect(Math.hypot(corner.x - x, corner.z - z), `${x}, ${z}`).toBeGreaterThan(1.2);
    }
  });

  it("lies so close to the ground that Milo's feet do not vanish in it, and never hangs in the air at its edge", () => {
    for (const { x, y, z } of corners) {
      expect(y - terrainHeight(x, z)).toBeLessThan(0.3);
      expect(y - terrainHeight(x, z)).toBeGreaterThan(-0.15);
    }
  });

  it("faces up all over, and costs less than 3,000 triangles", () => {
    for (let i = 0; i < normal.count; i++) expect(normal.getY(i)).toBeGreaterThan(0.2);
    expect(position.count / 3).toBeGreaterThan(1000);
    expect(position.count / 3).toBeLessThan(3000);
  });
});
