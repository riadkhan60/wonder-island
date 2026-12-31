import { describe, expect, it } from "vitest";
import { graphicsHint, ladder, NEW_LOOK, NO_UPGRADES, OLD_LOOK, sanitizeGraphics, STRENGTHS, strengthsOf, switched, UPGRADES, UPGRADE_WORDS, type GraphicsSetting } from "./graphics";
import type { QualityTier } from "./quality";

const TIERS: readonly QualityTier[] = ["low", "medium", "high"];

describe("the ten upgrades", () => {
  it("are the ten of the list, in its order", () => {
    expect(UPGRADES).toEqual([
      "displacement",
      "scannedTextures",
      "alphaFoliage",
      "instancing",
      "softShadows",
      "subsurface",
      "planarReflection",
      "animatedNormals",
      "volumetricFog",
      "emissiveBloom",
    ]);
  });

  it("each have a short name and one plain sentence for the settings", () => {
    const names = UPGRADES.map((upgrade) => UPGRADE_WORDS[upgrade].name);
    expect(new Set(names).size).toBe(10);
    for (const upgrade of UPGRADES) {
      const { name, tells } = UPGRADE_WORDS[upgrade];
      expect(name.length, name).toBeLessThanOrEqual(18);
      expect(tells, name).toMatch(/^[A-Z][^.]+\.$/);
      expect(tells.length, tells).toBeLessThanOrEqual(80);
    }
  });
});

describe("how strong each upgrade is", () => {
  it("is nothing at all on low graphics, which are for phones that can only just keep up", () => {
    expect(STRENGTHS.low).toEqual(NO_UPGRADES);
    expect(strengthsOf("low", NEW_LOOK)).toEqual(NO_UPGRADES);
  });

  it("is the full one on high graphics, and never more on medium than there", () => {
    for (const upgrade of UPGRADES) {
      expect(STRENGTHS.high[upgrade], upgrade).toBe(2);
      expect(STRENGTHS.medium[upgrade], upgrade).toBeLessThanOrEqual(STRENGTHS.high[upgrade]);
    }
  });

  it("is nothing for all of them once the new look is off, whatever else is set", () => {
    for (const tier of TIERS) {
      expect(strengthsOf(tier, OLD_LOOK), tier).toEqual(NO_UPGRADES);
      expect(strengthsOf(tier, { newLook: false, off: ["emissiveBloom"] }), tier).toEqual(NO_UPGRADES);
    }
  });

  it("is nothing for one that is switched off by itself, and as before for the other nine", () => {
    for (const upgrade of UPGRADES) {
      const without = strengthsOf("high", { newLook: true, off: [upgrade] });
      expect(without[upgrade], upgrade).toBe(0);
      expect({ ...without, [upgrade]: 2 }, upgrade).toEqual(STRENGTHS.high);
    }
  });

  it("comes as the same object for the same setting, so that nothing is worked out again for nothing", () => {
    expect(strengthsOf("high", { newLook: true, off: ["subsurface", "displacement"] })).toBe(strengthsOf("high", { newLook: true, off: ["displacement", "subsurface"] }));
    expect(strengthsOf("low", NEW_LOOK)).toBe(NO_UPGRADES);
    expect(strengthsOf("high", OLD_LOOK)).toBe(NO_UPGRADES);
  });

  it("is no more than what a device that could not keep up has left of it", () => {
    expect(strengthsOf("high", NEW_LOOK, 1)).toEqual(STRENGTHS.medium);
    expect(strengthsOf("high", switched(NEW_LOOK, "instancing", false), 1)).toEqual({ ...STRENGTHS.medium, instancing: 0 });
    for (const tier of TIERS) expect(strengthsOf(tier, NEW_LOOK, 0), tier).toBe(NO_UPGRADES);
    expect(strengthsOf("high", NEW_LOOK, 1)).toBe(strengthsOf("high", NEW_LOOK, 1));
    expect(strengthsOf("high", NEW_LOOK)).toEqual(STRENGTHS.high);
  });
});

describe("what is given up, one after the other, on a device that cannot keep up", () => {
  it("is the new look first, and only then what the game had before", () => {
    expect(ladder("high", true)).toEqual([
      { tier: "high", most: 2 },
      { tier: "high", most: 1 },
      { tier: "medium", most: 1 },
      { tier: "medium", most: 0 },
      { tier: "low", most: 0 },
    ]);
    expect(ladder("medium", true)).toEqual([
      { tier: "medium", most: 1 },
      { tier: "medium", most: 0 },
      { tier: "low", most: 0 },
    ]);
    expect(ladder("low", true)).toEqual([{ tier: "low", most: 0 }]);
  });

  it("is the level of pictures alone where the new look is off, as it always was", () => {
    for (const [n, tier] of TIERS.entries()) {
      expect(ladder(tier, false), tier).toEqual([...TIERS.slice(0, n + 1)].reverse().map((one) => ({ tier: one, most: 0 })));
    }
  });

  it("never takes a phone past the picture it had before there was a new look", () => {
    for (const newLook of [true, false]) expect(ladder("medium", newLook)).toContainEqual({ tier: "medium", most: 0 });
  });
});

describe("switching one of them", () => {
  it("puts it off and on again, and leaves the others and the look as a whole alone", () => {
    const off = switched(NEW_LOOK, "subsurface", false);
    expect(off).toEqual({ newLook: true, off: ["subsurface"] });
    const two = switched(off, "displacement", false);
    expect(two).toEqual({ newLook: true, off: ["displacement", "subsurface"] });
    expect(switched(two, "subsurface", true)).toEqual({ newLook: true, off: ["displacement"] });
    expect(switched(off, "subsurface", false)).toEqual(off);
    expect(NEW_LOOK).toEqual({ newLook: true, off: [] });
  });
});

describe("a saved setting", () => {
  it("is taken as it is where it is whole", () => {
    const setting: GraphicsSetting = { newLook: false, off: ["alphaFoliage", "volumetricFog"] };
    expect(sanitizeGraphics(setting)).toEqual(setting);
  });

  it("begins with the new look where there is none, or nothing that can be read", () => {
    for (const raw of [undefined, null, 7, "new", [], { newLook: "yes" }, { off: 3 }]) expect(sanitizeGraphics(raw)).toEqual(NEW_LOOK);
  });

  it("keeps only names it knows, each once, in the order of the list", () => {
    expect(sanitizeGraphics({ newLook: true, off: ["volumetricFog", "rain", 4, "displacement", "volumetricFog"] })).toEqual({ newLook: true, off: ["displacement", "volumetricFog"] });
  });
});

describe("what the settings say under the switch", () => {
  it("tells whoever has low graphics where the new look begins, and everybody else what the switch does", () => {
    expect(graphicsHint("low", NEW_LOOK)).toMatch(/Medium/);
    expect(graphicsHint("low", OLD_LOOK)).toMatch(/Medium/);
    for (const tier of ["medium", "high"] as const) {
      expect(graphicsHint(tier, NEW_LOOK)).not.toMatch(/Medium/);
      expect(graphicsHint(tier, NEW_LOOK)).not.toBe(graphicsHint(tier, OLD_LOOK));
    }
  });

  it("says so where the device could not keep up and the game has taken the new look back, and how to have it all the same", () => {
    expect(graphicsHint("medium", NEW_LOOK, 0)).toMatch(/too much for this device/);
    expect(graphicsHint("medium", NEW_LOOK, 0)).toMatch(/Choose Medium/);
    expect(graphicsHint("high", NEW_LOOK, 1)).toMatch(/light version/);
    // The light version is all there is on Medium, and nobody misses a look they have switched off.
    expect(graphicsHint("medium", NEW_LOOK, 1)).toBe(graphicsHint("medium", NEW_LOOK));
    for (const most of [0, 1, 2] as const) expect(graphicsHint("medium", OLD_LOOK, most)).toBe(graphicsHint("medium", OLD_LOOK));
  });
});
