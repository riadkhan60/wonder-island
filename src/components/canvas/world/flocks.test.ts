import { describe, expect, it } from "vitest";
import { QUALITY_PRESETS } from "@/game/config/quality";
import { MESAS, ROCK_ARCH } from "@/game/world/canyon/layout";
import * as canyon from "@/game/world/canyon/scenery";
import { CLOCK_TOWER } from "@/game/world/harbour/layout";
import * as harbour from "@/game/world/harbour/scenery";
import { CLOCK_TOWER as STATION_TOWER } from "@/game/world/railway/layout";
import * as railway from "@/game/world/railway/scenery";
import { CRANE } from "@/game/world/town/layout";
import * as town from "@/game/world/town/scenery";
import type { WorldId } from "@/game/world/types";
import { getWorld } from "@/game/world/worlds";
import { bounds, corners, triangles } from "@/test/models";
import { birdAt, buildHalfBird, FLOCKS, flying, type BirdNow, type Flock } from "./flocks";

const flocks = Object.entries(FLOCKS) as [WorldId, Flock][];
const at = (flock: Flock, i: number, time: number): BirdNow => {
  const now: BirdNow = { x: 0, y: 0, z: 0, heading: 0, flap: 0, bank: 0 };
  birdAt(flock, i, time, now);
  return now;
};

/** Everything tall on an island that a bird could fly into: where it stands, how far it reaches and how high it is over the sea. */
interface Tall {
  x: number;
  z: number;
  reach: number;
  top: number;
}
const tree = ({ x, y, z, scale }: { x: number; y: number; z: number; scale: number }, { reach, height }: { reach: number; height: number }): Tall => ({ x, z, reach: reach * scale, top: y + height * scale });
const TALL: Partial<Record<WorldId, () => Tall[]>> = {
  harbour: () => [...harbour.getScenery().trees.map((one) => tree(one, harbour.TREE_SIZE[one.kind])), { ...CLOCK_TOWER, reach: 2, top: 13 }],
  town: () => [...town.getScenery().trees.map((one) => tree(one, town.TREE_SIZE[one.kind])), { ...CRANE, reach: 16, top: 13 }],
  railway: () => [...railway.getScenery().trees.map((one) => tree(one, railway.TREE_SIZE[one.kind])), { ...STATION_TOWER, reach: 2.5, top: 14 }],
  canyon: () => [
    ...canyon.getScenery().cacti.map((one) => tree(one, canyon.CACTUS_SIZE[one.kind])),
    ...canyon.getScenery().palms.map((one) => tree(one, canyon.PALM_SIZE)),
    ...MESAS.map((mesa) => ({ ...mesa, reach: mesa.radius + 1, top: mesa.y + mesa.height + 1 })),
    { ...ROCK_ARCH, reach: 11, top: ROCK_ARCH.y + ROCK_ARCH.height + 3 },
  ],
};

describe("the birds over the later islands", () => {
  it("fly over the harbour, the town, the railway and the canyon, at least two of them on every setting", () => {
    expect(flocks.map(([id]) => id).sort()).toEqual(["canyon", "harbour", "railway", "town"]);
    for (const [, flock] of flocks) for (const { butterflies } of Object.values(QUALITY_PRESETS)) expect(flying(flock, butterflies)).toBeGreaterThanOrEqual(2);
  });

  it.each(flocks)("keep over %s, high over whatever Milo stands on, and never dart", (id, flock) => {
    const world = getWorld(id);
    const tall = [...TALL[id]!(), { ...world.balloon, reach: 5, top: 20 }];
    flock.flights.forEach((flight, i) => {
      for (let time = 0; time < (2 * Math.PI) / Math.abs(flight.speed); time += 0.5) {
        const [here, next] = [at(flock, i, time), at(flock, i, time + 0.1)];
        expect(here.y - Math.max(0, world.terrainHeight(here.x, here.z)), `${i} at ${time}`).toBeGreaterThan(3);
        const wing = flock.wing.span * flight.size;
        for (const thing of tall) if (Math.hypot(here.x - thing.x, here.z - thing.z) < thing.reach + wing) expect(here.y, `${i} over ${thing.x}, ${thing.z}`).toBeGreaterThan(thing.top);
        // A walking pace for a bird: nothing a child has to look away from.
        const [dx, dz] = [next.x - here.x, next.z - here.z];
        expect(Math.hypot(dx, next.y - here.y, dz) / 0.1).toBeLessThan(6.5);
        // It flies the way it looks.
        expect((dx * Math.sin(here.heading) + dz * Math.cos(here.heading)) / Math.hypot(dx, dz)).toBeGreaterThan(0.99);
        expect(Math.abs(here.flap)).toBeLessThan(0.7);
      }
    });
  });

  it.each(flocks)("cost next to nothing over %s: a few triangles a bird, head first", (_, flock) => {
    const half = buildHalfBird(flock);
    expect(triangles(half) * 2 * flock.flights.length).toBeLessThan(120);
    const box = bounds(corners(half));
    // Seen from the side, as they mostly are, they have some height.
    expect(box.max.y - box.min.y).toBeGreaterThan(0.28);
    expect(box.max.x).toBeCloseTo(flock.wing.span, 5);
    expect(box.max.z).toBeGreaterThan(0.4);
    expect(box.min.x).toBeGreaterThanOrEqual(0);
  });
});
