import { describe, expect, it } from "vitest";
import { PLAYER } from "@/game/config/player";
import { CITY_AIR, CITY_GROUND } from "@/game/logic/cityDriving";
import { setDownSpot } from "@/game/logic/freeDrive";
import { HOVER } from "@/game/logic/hover";
import { WORLD } from "@/game/world/city/config";
import { terrainHeight } from "@/game/world/city/terrain";
import type { Solid } from "../../lib/solids";
import { buildScenerySolids, buildSolids } from "./solids";

/** How far a place is from the outline of something solid, seen from above: less than nothing within it. */
function outside(solid: Solid, x: number, z: number): number {
  const [dx, dz] = [x - solid.x, z - solid.z];
  if (solid.shape === "drum") return Math.hypot(dx, dz) - solid.radius;
  const [sin, cos] = [Math.sin(solid.yaw), Math.cos(solid.yaw)];
  const across = Math.abs(dx * cos - dz * sin) - solid.halfWide;
  const out = Math.abs(dx * sin + dz * cos) - solid.halfDeep;
  return Math.max(across, out) > 0 ? Math.hypot(Math.max(0, across), Math.max(0, out)) : Math.max(across, out);
}

const SOLIDS = [...buildSolids(), ...buildScenerySolids()];
/** Those that reach from below the height of someone's middle to above a step he takes, over the ground at a place. */
const inTheWay = (solid: Solid, ground: number, up: number, step: number) => solid.y - solid.half < ground + up && solid.y + solid.half > ground + step;

/** Whether the middle of a racer can be at a place: nothing solid to it is too near, and the water is not too deep. */
const room = (x: number, z: number) => terrainHeight(x, z) >= WORLD.deepWaterLimit && CITY_AIR.obstacles.every((thing) => Math.hypot(thing.x - x, thing.z - z) >= thing.reach + HOVER.radius);

/** Every place on a grid over the city where a racer can be, near something solid. */
function* places(apart: number): Generator<{ x: number; z: number; near: Solid[] }> {
  for (let x = -90; x <= 90; x += apart) {
    for (let z = -90; z <= 90; z += apart) {
      const near = SOLIDS.filter((solid) => outside(solid, x, z) < 5);
      if (near.length > 0 && room(x, z)) yield { x, z, near };
    }
  }
}

/** Where each solid thing is run into the deepest. */
class Deepest {
  private readonly seen = new Map<string, { into: number; where: string }>();
  keep(of: string, into: number, where: string) {
    if (into > (this.seen.get(of)?.into ?? 0)) this.seen.set(of, { into, where });
  }
  told = () => [...this.seen].map(([of, { into, where }]) => `${of}: ${into.toFixed(2)} m into it ${where}`);
}

describe("what stops Milo in the city", () => {
  it("stops a hover racer as well: at the boards, the belt, the robots and what stands in the light's court as at the houses", () => {
    const deepest = new Deepest();
    for (const { x, z, near } of places(0.8)) {
      for (const solid of near) {
        // A corner may come a hand's breadth under its skirt.
        const into = HOVER.radius - outside(solid, x, z);
        if (into > 0.4 && inTheWay(solid, terrainHeight(x, z), 1.4, 0.35)) deepest.keep(solid.of, into, `at ${x.toFixed(1)}, ${z.toFixed(1)}`);
      }
    }
    expect(deepest.told()).toEqual([]);
  }, 60_000);

  it("never has him in it when he gets out of the racer, wherever that stands and whichever way it points", () => {
    const deepest = new Deepest();
    for (const { x, z, near } of places(1)) {
      const y = Math.max(terrainHeight(x, z), WORLD.seaLevel);
      for (let turn = 0; turn < 8; turn++) {
        const out = setDownSpot({ x, y, z, yaw: (turn * Math.PI) / 4 }, CITY_GROUND);
        for (const solid of near) {
          const into = PLAYER.radius - outside(solid, out.x, out.z);
          // His side may brush a wall: he is pushed off it as he takes his first step.
          if (into > 0.12 && inTheWay(solid, out.y, 1.2, 0.35)) deepest.keep(solid.of, into, `at ${out.x.toFixed(2)}, ${out.z.toFixed(2)}, out of a racer at ${x}, ${z}`);
        }
      }
    }
    expect(deepest.told()).toEqual([]);
  }, 60_000);
});
