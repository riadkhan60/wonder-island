import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { NEW_LOOK, NO_UPGRADES, STRENGTHS, strengthsOf, type GraphicsSetting, type Strength, type Strengths } from "@/game/config/graphics";
import type { QualityTier } from "@/game/config/quality";
import { useUpgrades } from "./useUpgrades";

const set = vi.hoisted(() => ({ graphics: null as unknown as GraphicsSetting, tier: "medium" as QualityTier, most: 2 as Strength }));
vi.mock("@/game/state/settingsStore", () => ({ useSettingsStore: (pick: (state: unknown) => unknown) => pick(set) }));
vi.mock("./useQuality", () => ({ useRung: () => ({ tier: set.tier, most: set.most }) }));

/** What a component is told that asks. */
function told(tier: QualityTier, graphics: GraphicsSetting, most: Strength = 2): Strengths {
  Object.assign(set, { tier, graphics, most });
  let strengths = null as Strengths | null;
  const Asks = () => ((strengths = useUpgrades()), null);
  renderToStaticMarkup(createElement(Asks));
  return strengths!;
}

describe("what a part of the picture is told about the upgrades", () => {
  it("goes by the level of pictures and by what is switched off", () => {
    // The same object every time: nothing is worked out again because of it.
    expect(told("high", NEW_LOOK)).toBe(strengthsOf("high", NEW_LOOK));
    expect(told("high", NEW_LOOK)).toEqual(STRENGTHS.high);
    expect(told("medium", NEW_LOOK)).toEqual(STRENGTHS.medium);
    expect(told("high", { newLook: true, off: ["instancing"] })).toEqual({ ...STRENGTHS.high, instancing: 0 });
    expect(told("low", NEW_LOOK)).toBe(NO_UPGRADES);
    expect(told("high", { newLook: false, off: [] })).toBe(NO_UPGRADES);
  });

  it("goes by what a device that could not keep up has left of them", () => {
    expect(told("high", NEW_LOOK, 1)).toEqual(STRENGTHS.medium);
    expect(told("medium", NEW_LOOK, 0)).toBe(NO_UPGRADES);
  });
});
