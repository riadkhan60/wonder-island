/** The way over the harbour's water that the arrows of the two sailed games point along. */
import { describe, expect, it } from "vitest";
import { JETTIES } from "@/game/world/harbour/layout";
import { ROCK } from "@/game/world/harbour/sites";
import { BOAT } from "./boat";
import { REGATTA_COURSES, waterEdge } from "./harbourSite";
import { seaYaw } from "./seaWay";

const { water, buoys } = REGATTA_COURSES[2];
const WITHIN = 4.5;

/** Places where a boat lies right up against a jetty, on either side, or the Rock. */
const against = [
  ...JETTIES.flatMap((j) => [-0.2, 0, 0.2].flatMap((along) => [-1, 1].map((side) => {
    const out = side * (j.width / 2 + BOAT.reach);
    return { x: j.x + j.dirX * j.length * along - j.dirZ * out, z: j.z + j.dirZ * j.length * along + j.dirX * out };
  }))),
  ...Array.from({ length: 16 }, (_, i) => ({ x: ROCK.x + Math.sin(i * 0.4) * (ROCK.radius + BOAT.reach), z: ROCK.z + Math.cos(i * 0.4) * (ROCK.radius + BOAT.reach) })),
].filter((p) => Math.abs(waterEdge(p.x, p.z) + BOAT.reach) < 0.01);

describe("the way over the water", () => {
  it("is never into what the boat lies against, but off it or along it", () => {
    expect(against.length).toBeGreaterThan(15);
    for (const from of against) {
      for (const index of buoys.keys()) {
        const yaw = seaYaw(water, buoys, index, WITHIN, from);
        const ahead = { x: from.x + Math.sin(yaw) * 0.5, z: from.z + Math.cos(yaw) * 0.5 };
        expect(-waterEdge(ahead.x, ahead.z), `from ${from.x.toFixed(1)},${from.z.toFixed(1)} to buoy ${index + 1}`).toBeGreaterThan(BOAT.reach - 0.12);
      }
    }
  });

  it("is straight for the buoy where nothing is in between", () => {
    const from = { x: 0, z: 0 };
    expect(seaYaw(water, buoys, 0, WITHIN, from)).toBeCloseTo(Math.atan2(buoys[0].x, buoys[0].z), 9);
  });
});
