import { describe, expect, it } from "vitest";
import { QUALITY_PRESETS, detectQualityTier, resolveQuality } from "./quality";

describe("detectQualityTier", () => {
  it("picks low for a weak phone", () => {
    expect(detectQualityTier({ cores: 4, memoryGb: 2, coarsePointer: true })).toBe("low");
  });

  it("picks medium for a mid-range Android phone", () => {
    expect(detectQualityTier({ cores: 8, memoryGb: 6, coarsePointer: true })).toBe("medium");
  });

  it("picks medium for an iPhone, whose browser says 4 cores whatever is inside and nothing of its memory", () => {
    expect(detectQualityTier({ cores: 4, coarsePointer: true })).toBe("medium");
    expect(detectQualityTier({ cores: 2, coarsePointer: true })).toBe("medium");
  });

  it("picks low for a phone with little memory, however many cores it has, and for one with few cores that tells its memory", () => {
    expect(detectQualityTier({ cores: 8, memoryGb: 3, coarsePointer: true })).toBe("low");
    expect(detectQualityTier({ cores: 4, memoryGb: 4, coarsePointer: true })).toBe("low");
    expect(detectQualityTier({ memoryGb: 4, coarsePointer: true })).toBe("medium");
  });

  it("never picks high on a touch device, to protect the battery and frame rate", () => {
    expect(detectQualityTier({ cores: 12, memoryGb: 16, coarsePointer: true })).toBe("medium");
  });

  it("picks high for a strong desktop", () => {
    expect(detectQualityTier({ cores: 8, memoryGb: 8, coarsePointer: false })).toBe("high");
  });

  it("picks low for a very old desktop", () => {
    expect(detectQualityTier({ cores: 2, memoryGb: 2, coarsePointer: false })).toBe("low");
  });

  it("falls back to medium when the browser reveals nothing", () => {
    expect(detectQualityTier({ coarsePointer: false })).toBe("medium");
    expect(detectQualityTier({ coarsePointer: true })).toBe("medium");
  });
});

describe("resolveQuality", () => {
  it("uses the chosen tier when the player picked one", () => {
    expect(resolveQuality("low", { cores: 16, memoryGb: 32, coarsePointer: false }).tier).toBe("low");
    expect(resolveQuality("high", { cores: 2, memoryGb: 1, coarsePointer: true }).tier).toBe("high");
  });

  it("detects the tier in auto mode", () => {
    expect(resolveQuality("auto", { cores: 4, memoryGb: 2, coarsePointer: true }).tier).toBe("low");
  });
});

describe("presets", () => {
  it("get cheaper from high to low", () => {
    const { low, medium, high } = QUALITY_PRESETS;
    expect(low.maxDpr).toBeLessThanOrEqual(medium.maxDpr);
    expect(medium.maxDpr).toBeLessThanOrEqual(high.maxDpr);
    expect(low.decorDensity).toBeLessThan(medium.decorDensity);
    expect(medium.decorDensity).toBeLessThanOrEqual(high.decorDensity);
    expect(low.shadows).toBe(false);
    expect(high.shadows).toBe(true);
    expect(medium.shadowMapSize).toBeLessThan(high.shadowMapSize);
    expect(low.grainReads).toBe(1);
    expect(low.grainReads).toBeLessThan(medium.grainReads);
    expect(medium.grainReads).toBeLessThan(high.grainReads);
  });
});

describe("the settings", () => {
  it("let a crowd cast real shadows only on the highest, where everything does: each of a hundred racers is drawn once more for them", () => {
    const presets = Object.values(QUALITY_PRESETS);
    expect(presets.filter((preset) => preset.crowdShadows).map((preset) => preset.tier)).toEqual(["high"]);
    expect(presets.filter((preset) => preset.shadows).map((preset) => preset.tier)).toEqual(["medium", "high"]);
  });
});
