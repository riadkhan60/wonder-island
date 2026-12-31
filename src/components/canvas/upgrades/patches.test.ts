/** What the upgrades add to the shaders is added in an order: some of them look at what another has done, or lie over it. */
import { describe, expect, it } from "vitest";
import { UPGRADES } from "@/game/config/graphics";
import { patches } from "./patches";

const names = patches().map(({ upgrade }) => upgrade);
const inOrder = (first: (typeof UPGRADES)[number], then: (typeof UPGRADES)[number]) => {
  if (names.includes(first) && names.includes(then)) expect(names.indexOf(first), `${first} before ${then}`).toBeLessThan(names.indexOf(then));
};

describe("the patches of the upgrades", () => {
  it("are there once each", () => {
    expect(names.length).toBeGreaterThan(3);
    expect(new Set(names).size).toBe(names.length);
  });

  it("have the leaves before the strokes of the brush, which leave a crown alone that has leaves painted on it", () => {
    inOrder("alphaFoliage", "scannedTextures");
  });

  it("have the shadows before whatever asks how much of the sun there is, and the haze after all that has a color of its own", () => {
    inOrder("softShadows", "subsurface");
    for (const name of ["scannedTextures", "alphaFoliage", "softShadows", "subsurface"] as const) inOrder(name, "volumetricFog");
  });
});
