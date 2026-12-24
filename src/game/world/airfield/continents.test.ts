import { describe, expect, it } from "vitest";
import { CONTINENT_IDS, ashore, continentAt, nearestContinent } from "./continents";

describe("the coast nearest to a place in the water", () => {
  it("is on that continent, as near as any of it is, whichever of its lands that is", () => {
    for (const id of CONTINENT_IDS) {
      for (let x = -58; x <= 58; x += 7) {
        for (let z = -92; z <= -32; z += 5) {
          if (continentAt(x, z)) continue;
          const at = ashore(id, x, z);
          expect(continentAt(at.x, at.z), `${id} from ${x}, ${z}`).toBe(id);
          expect(Math.hypot(at.x - x, at.z - z)).toBeLessThan(at.distance + 0.81);
          expect(Math.hypot(at.x - x, at.z - z)).toBeGreaterThan(at.distance - 1e-6);
          const near = nearestContinent(x, z)!;
          expect(at.distance).toBeGreaterThanOrEqual(near.distance - 1e-6);
          if (near.id === id) expect(at.distance).toBeCloseTo(near.distance, 6);
        }
      }
    }
  });

  it("is on land even where a cape runs out as thin as New Zealand's", () => {
    for (const [x, z] of [[41, -49], [41.5, -49], [42.5, -48.5], [43, -48.5]]) {
      expect(continentAt(x, z)).toBeNull();
      const at = ashore("australia", x, z);
      expect(continentAt(at.x, at.z), `from ${x}, ${z}`).toBe("australia");
    }
  });
});
