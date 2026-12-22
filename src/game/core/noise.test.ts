import { describe, expect, it } from "vitest";
import { fbm2D, valueNoise2D } from "./noise";
import { createRng, randRange } from "./rng";

describe("valueNoise2D", () => {
  it("is deterministic for the same input", () => {
    expect(valueNoise2D(1.37, -4.2, 5)).toBe(valueNoise2D(1.37, -4.2, 5));
  });

  it("stays within [0, 1] and is not constant", () => {
    const rng = createRng(1);
    let min = 1;
    let max = 0;
    for (let i = 0; i < 5000; i++) {
      const v = valueNoise2D(randRange(rng, -50, 50), randRange(rng, -50, 50), 3);
      min = Math.min(min, v);
      max = Math.max(max, v);
    }
    expect(min).toBeGreaterThanOrEqual(0);
    expect(max).toBeLessThanOrEqual(1);
    expect(max - min).toBeGreaterThan(0.6);
  });

  it("is continuous: a tiny step changes the value only slightly", () => {
    const rng = createRng(2);
    for (let i = 0; i < 500; i++) {
      const x = randRange(rng, -30, 30);
      const y = randRange(rng, -30, 30);
      expect(Math.abs(valueNoise2D(x + 0.001, y, 9) - valueNoise2D(x, y, 9))).toBeLessThan(0.01);
      expect(Math.abs(valueNoise2D(x, y + 0.001, 9) - valueNoise2D(x, y, 9))).toBeLessThan(0.01);
    }
  });

  it("is continuous across lattice cell boundaries", () => {
    for (let cell = -3; cell <= 3; cell++) {
      const below = valueNoise2D(cell - 1e-6, 0.4, 4);
      const above = valueNoise2D(cell + 1e-6, 0.4, 4);
      expect(Math.abs(below - above)).toBeLessThan(1e-4);
    }
  });

  it("gives a different field for a different seed", () => {
    let differing = 0;
    for (let i = 0; i < 20; i++) {
      if (Math.abs(valueNoise2D(i * 0.7, i * 1.3, 1) - valueNoise2D(i * 0.7, i * 1.3, 2)) > 1e-6) {
        differing++;
      }
    }
    expect(differing).toBeGreaterThan(15);
  });
});

describe("fbm2D", () => {
  it("stays within [0, 1]", () => {
    const rng = createRng(4);
    for (let i = 0; i < 5000; i++) {
      const v = fbm2D(randRange(rng, -80, 80), randRange(rng, -80, 80), 12);
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThanOrEqual(1);
    }
  });

  it("adds finer detail than a single octave", () => {
    // Total variation along a line grows when higher octaves are layered in.
    let single = 0;
    let layered = 0;
    for (let i = 0; i < 400; i++) {
      const x0 = i * 0.05;
      const x1 = (i + 1) * 0.05;
      single += Math.abs(fbm2D(x1, 0.3, 8, 1) - fbm2D(x0, 0.3, 8, 1));
      layered += Math.abs(fbm2D(x1, 0.3, 8, 5) - fbm2D(x0, 0.3, 8, 5));
    }
    expect(layered).toBeGreaterThan(single * 1.2);
    expect(fbm2D(3.3, 0.3, 8, 5)).not.toBe(fbm2D(3.3, 0.3, 8, 1));
  });
});
