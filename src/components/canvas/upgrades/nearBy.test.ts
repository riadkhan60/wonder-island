import * as THREE from "three";
import { describe, expect, it, vi } from "vitest";
import { createRng } from "@/game/core/rng";
import { PointsNearBy } from "./nearBy";

describe("the points near a place", () => {
  const rng = createRng(7);
  const somewhere = (wide: number) => new THREE.Vector3((rng() - 0.5) * wide, (rng() - 0.5) * wide, (rng() - 0.5) * wide);

  it("are known by the nearest of them, to the last digit as if all had been asked", () => {
    const points = Array.from({ length: 800 }, () => somewhere(8));
    const near = new PointsNearBy(0.7);
    points.forEach((point) => near.add(point));
    let found = 0;
    for (let i = 0; i < 2000; i++) {
      const place = somewhere(9);
      const wanted = Math.min(0.7 ** 2, ...points.map((point) => place.distanceToSquared(point)));
      expect(near.nearest(place)).toBe(wanted);
      if (wanted < 0.7 ** 2) found++;
    }
    expect(found).toBeGreaterThan(500);
    expect(found).toBeLessThan(1900);
  });

  it("are the only ones that are asked, however many there are", () => {
    const near = new PointsNearBy(0.2);
    for (let i = 0; i < 20_000; i++) near.add(somewhere(20));
    const asked = vi.spyOn(THREE.Vector3.prototype, "distanceToSquared");
    for (let i = 0; i < 1000; i++) near.nearest(somewhere(20));
    // In each cell as wide as he may ask for there are 0.02 of them, and 27 cells lie round about a place.
    expect(asked.mock.calls.length).toBeLessThan(2000);
    asked.mockRestore();
  });
});
