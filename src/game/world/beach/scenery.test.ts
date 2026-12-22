import { describe, expect, it } from "vitest";
import { WORLD } from "./config";
import { BEACH_BALLS, buildClearZones, CASTLE_STEPS, STARS } from "./layout";
import { generateScenery } from "./scenery";
import { SPAWN, STATIONS } from "./sites";
import { lagoonEdgeDistance, pathDistance, terrainHeight } from "./terrain";

const scenery = generateScenery();
const zones = buildClearZones();

describe("beach scenery", () => {
  it("is deterministic for a seed and different for another seed", () => {
    expect(generateScenery(123)).toEqual(generateScenery(123));
    const a = generateScenery(123).palms.slice(0, 5).map((t) => `${t.x.toFixed(2)},${t.z.toFixed(2)}`);
    const b = generateScenery(456).palms.slice(0, 5).map((t) => `${t.x.toFixed(2)},${t.z.toFixed(2)}`);
    expect(a).not.toEqual(b);
  });

  it("grows groves of all three palm shapes, and leaves the beach wide open", () => {
    expect(scenery.palms.length).toBeGreaterThanOrEqual(70);
    expect(scenery.palms.length).toBeLessThanOrEqual(120);
    expect(new Set(scenery.palms.map((t) => t.kind))).toEqual(new Set(["tall", "bent", "fan"]));
  });

  it("grows a grove around the star that hides under the palm trees, east of the trail", () => {
    const star = STARS.find((s) => s.id === "beach-star-palms")!;
    for (const seed of [undefined, 7, 2024]) {
      const near = generateScenery(seed).palms.filter((palm) => Math.hypot(palm.x - star.x, palm.z - star.z) < 5);
      expect(near.length, `seed ${seed}`).toBeGreaterThanOrEqual(4);
      // Palms on every side of it, so the star really is under them.
      expect(near.some((palm) => palm.x < star.x), `seed ${seed}`).toBe(true);
      expect(near.some((palm) => palm.x > star.x), `seed ${seed}`).toBe(true);
      expect(near.some((palm) => palm.z < star.z), `seed ${seed}`).toBe(true);
      expect(near.some((palm) => palm.z > star.z), `seed ${seed}`).toBe(true);
    }
    expect(star.x).toBeGreaterThan(6);
  });

  it("only plants palms on dry sand, at ground level, back from the lagoon", () => {
    for (const palm of scenery.palms) {
      expect(terrainHeight(palm.x, palm.z)).toBeGreaterThan(0.9);
      expect(palm.y).toBeCloseTo(terrainHeight(palm.x, palm.z), 5);
      expect(lagoonEdgeDistance(palm.x, palm.z)).toBeGreaterThan(3.5);
    }
  });

  it("keeps palms out of clearings, off the trails and away from every star and friend", () => {
    for (const palm of scenery.palms) {
      for (const zone of zones) {
        expect(Math.hypot(palm.x - zone.x, palm.z - zone.z)).toBeGreaterThanOrEqual(zone.radius);
      }
      // Far enough back that no crown hangs over a trail, where the camera follows Milo.
      expect(pathDistance(palm.x, palm.z)).toBeGreaterThanOrEqual(3.4);
    }
  });

  it("leaves open sand around everything Milo jumps on, so a child can see the way up", () => {
    for (const seed of [undefined, 7, 2024]) {
      const { palms } = generateScenery(seed);
      for (const spot of [...BEACH_BALLS, ...CASTLE_STEPS]) {
        for (const palm of palms) {
          expect(Math.hypot(palm.x - spot.x, palm.z - spot.z), `seed ${seed}, ${spot.id}`).toBeGreaterThanOrEqual(4.5);
        }
      }
    }
  });

  it("leaves the camera's first look at Milo open: nothing tall stands behind the landing place", () => {
    // The camera starts behind Milo, up to twelve steps back on an upright phone.
    const back = { x: SPAWN.x - Math.sin(SPAWN.yaw) * 12, z: SPAWN.z - Math.cos(SPAWN.yaw) * 12 };
    const fromView = (x: number, z: number) => {
      const dx = back.x - SPAWN.x;
      const dz = back.z - SPAWN.z;
      const along = Math.min(1, Math.max(0, ((x - SPAWN.x) * dx + (z - SPAWN.z) * dz) / (dx * dx + dz * dz)));
      return Math.hypot(x - (SPAWN.x + dx * along), z - (SPAWN.z + dz * along));
    };
    for (const seed of [undefined, 7, 2024, 31337]) {
      const { palms, rocks } = generateScenery(seed);
      for (const palm of palms) expect(fromView(palm.x, palm.z), `seed ${seed}`).toBeGreaterThanOrEqual(4);
      for (const rock of rocks.filter((r) => r.solid)) expect(fromView(rock.x, rock.z), `seed ${seed}`).toBeGreaterThanOrEqual(4);
    }
  });

  it("leaves room to walk between any two palms", () => {
    const { palms } = scenery;
    for (let i = 0; i < palms.length; i++) {
      for (let j = i + 1; j < palms.length; j++) {
        expect(Math.hypot(palms[i].x - palms[j].x, palms[i].z - palms[j].z)).toBeGreaterThanOrEqual(2.8);
      }
    }
  });

  it("scatters a couple of hundred shells and starfish of every kind above the waterline", () => {
    expect(scenery.shells.length).toBeGreaterThanOrEqual(170);
    expect(new Set(scenery.shells.map((s) => s.kind))).toEqual(new Set(["fan", "starfish", "snail", "cone"]));
    for (const shell of scenery.shells) expect(terrainHeight(shell.x, shell.z)).toBeGreaterThan(0.08);
  });

  it("plants tufts of dune grass up on the dry dunes", () => {
    expect(scenery.tufts.length).toBeGreaterThanOrEqual(60);
    for (const tuft of scenery.tufts) expect(terrainHeight(tuft.x, tuft.z)).toBeGreaterThan(1);
  });

  it("keeps the play mats free of shells, rocks and grass", () => {
    for (const id of ["coral", "mango"] as const) {
      const station = STATIONS[id];
      for (const item of [...scenery.shells, ...scenery.rocks, ...scenery.tufts]) {
        expect(Math.hypot(item.x - station.x, item.z - station.z)).toBeGreaterThanOrEqual(station.inner);
      }
    }
  });

  it("never blocks a trail or clearing with a solid rock", () => {
    const solid = scenery.rocks.filter((r) => r.solid);
    expect(solid.length).toBeGreaterThan(8);
    for (const rock of solid) {
      for (const zone of zones) {
        expect(Math.hypot(rock.x - zone.x, rock.z - zone.z)).toBeGreaterThanOrEqual(zone.radius);
      }
      expect(pathDistance(rock.x, rock.z)).toBeGreaterThanOrEqual(2.2);
    }
  });

  it("sails a few little boats out on the deep sea, well apart", () => {
    expect(scenery.boats.length).toBeGreaterThanOrEqual(6);
    expect(scenery.boats.length).toBeLessThanOrEqual(10);
    for (const boat of scenery.boats) expect(terrainHeight(boat.x, boat.z)).toBeLessThan(-2);
    for (let i = 0; i < scenery.boats.length; i++) {
      for (let j = i + 1; j < scenery.boats.length; j++) {
        const a = scenery.boats[i];
        const b = scenery.boats[j];
        expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(9);
      }
    }
  });

  it("keeps everything that stands on the ground on the island", () => {
    for (const item of [...scenery.palms, ...scenery.shells, ...scenery.rocks, ...scenery.tufts]) {
      expect(terrainHeight(item.x, item.z)).toBeGreaterThan(WORLD.deepWaterLimit);
    }
  });
});
