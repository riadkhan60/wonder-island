import { describe, expect, it } from "vitest";
import { PLAYER } from "@/game/config/player";
import { COILS, HOUSES, STEPS, TOWER } from "@/game/world/city/layout";
import { SPAWN } from "@/game/world/city/sites";
import { terrainHeight } from "@/game/world/city/terrain";
import { getWorld } from "@/game/world/worlds";
import { hits } from "@/test/solids";
import { drum, type Solid } from "../../lib/solids";
import { buildScenerySolids, buildSolids } from "./solids";

/** What is lower than this he hops on to or over: a hop takes him 1.69 metres up. */
const HOPPED = 1.4;
/** Milo to the top of his ears: what hangs higher than this is no wall. */
const TALL = 1.3;

describe("walking about the city", () => {
  it("has no place on the ground, however small, that he could drop into and not walk out of again", { timeout: 60_000 }, () => {
    const world = getWorld("city");
    const step = 0.2;
    const edge = 96;
    const size = Math.round((2 * edge) / step) + 1;
    const spot = (i: number) => i * step - edge;
    const cell = (v: number) => Math.round((v + edge) / step);
    const open = new Uint8Array(size * size);
    for (let i = 0; i < size; i++) {
      for (let j = 0; j < size; j++) if (terrainHeight(spot(i), spot(j)) > world.config.deepWaterLimit) open[i * size + j] = 1;
    }
    const walls: Solid[] = [
      ...buildSolids(),
      ...buildScenerySolids(),
      ...STEPS.map((thing) => drum(thing.id, thing, thing.radius, thing.height, 0)),
      ...COILS.map((coil) => drum(coil.id, coil, coil.capRadius, coil.capHeight, 0)),
    ];
    for (const wall of walls) {
      const reach = (wall.shape === "drum" ? wall.radius : Math.hypot(wall.halfWide, wall.halfDeep)) + PLAYER.radius;
      const [low, high] = [wall.y - wall.half, wall.y + wall.half];
      for (let i = Math.max(0, cell(wall.x - reach)); i <= Math.min(size - 1, cell(wall.x + reach)); i++) {
        for (let j = Math.max(0, cell(wall.z - reach)); j <= Math.min(size - 1, cell(wall.z + reach)); j++) {
          const ground = terrainHeight(spot(i), spot(j));
          if (high - ground > HOPPED && low - ground < TALL && hits(wall, spot(i), spot(j), PLAYER.radius)) open[i * size + j] = 0;
        }
      }
    }
    // The walls are there: the middle of every house is shut, and so is the middle of the tower.
    for (const thing of [...HOUSES, TOWER]) expect(open[cell(thing.x) * size + cell(thing.z)], thing.id).toBe(0);
    // Everywhere he gets to from where the balloon sets him down.
    const queue = [cell(SPAWN.x) * size + cell(SPAWN.z)];
    expect(open[queue[0]]).toBe(1);
    open[queue[0]] = 2;
    while (queue.length > 0) {
      const at = queue.pop()!;
      for (const next of [at - 1, at + 1, at - size, at + size]) {
        if (open[next] === 1) {
          open[next] = 2;
          queue.push(next);
        }
      }
    }
    const shut: string[] = [];
    for (let i = 0; i < size; i++) for (let j = 0; j < size; j++) if (open[i * size + j] === 1) shut.push(`${spot(i).toFixed(1)},${spot(j).toFixed(1)}`);
    expect(shut).toEqual([]);
  });
});
