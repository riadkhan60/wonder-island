/** The switches for the new look, as they stand on the settings card. */
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { graphicsHint, NEW_LOOK, OLD_LOOK, switched, UPGRADES, UPGRADE_WORDS, type GraphicsSetting, type Strength } from "@/game/config/graphics";
import { QUALITY_PRESETS, type QualityTier } from "@/game/config/quality";
import { DEFAULT_SETTINGS } from "@/game/state/save";
import { NewLook } from "./NewLook";
import { SettingsPanel } from "./SettingsPanel";

/** Rendered to text, the stores answer with the state they started with, so what is set is handed over here instead. */
const set = vi.hoisted(() => ({ graphics: null as unknown as GraphicsSetting, tier: "medium" as QualityTier, most: 2 as Strength, told: [] as unknown[] }));
vi.mock("@/game/state/settingsStore", async (importOriginal) => {
  const real = await importOriginal<typeof import("@/game/state/settingsStore")>();
  const state = () => ({ ...DEFAULT_SETTINGS, graphics: set.graphics, update: (changes: unknown) => set.told.push(changes) });
  return { ...real, useSettingsStore: Object.assign((pick: (state: unknown) => unknown = (all) => all) => pick(state()), real.useSettingsStore) };
});
vi.mock("../../canvas/lib/useQuality", () => ({ useQuality: () => QUALITY_PRESETS[set.tier], useRung: () => ({ tier: set.tier, most: set.most, canGoDown: false }) }));

/** What each switch does when it is flipped, by its id. */
const flips = vi.hoisted(() => new Map<string, (on: boolean) => void>());
vi.mock("../kit/Fields", async (importOriginal) => {
  const real = await importOriginal<typeof import("../kit/Fields")>();
  return { ...real, Switch: (props: Parameters<typeof real.Switch>[0]) => (flips.set(props.id, props.onChange), createElement(real.Switch, props)) };
});

beforeEach(() => {
  Object.assign(set, { graphics: NEW_LOOK, tier: "medium", most: 2, told: [] });
  flips.clear();
});

const html = () => renderToStaticMarkup(createElement(NewLook));
const words = (page: string) => page.replace(/<svg.*?<\/svg>/g, "").replace(/<[^>]*>/g, " ").replace(/&#x27;/g, "'").replace(/\s+/g, " ");

/** Every switch on it: what names it, what tells more about it, and whether it is on. */
const switches = (page = html()) =>
  [...page.matchAll(/<input id="([^"]+)" type="checkbox"[^>]*>/g)].map(([tag, id]) => {
    const text = (of: RegExp) => words(of.exec(page)?.[1] ?? "").trim();
    const described = /aria-describedby="([^"]+)"/.exec(tag)?.[1];
    return { id, name: text(new RegExp(`<label for="${id}"[^>]*>(.*?)</label>`)), tells: text(new RegExp(`<p id="${described}"[^>]*>(.*?)</p>`)), on: tag.includes("checked") };
  });

describe("the switch for the new look", () => {
  it("is on as long as nobody has switched it off, and says what it does on this level of pictures", () => {
    for (const tier of ["low", "medium", "high"] as const) {
      for (const graphics of [NEW_LOOK, OLD_LOOK]) {
        Object.assign(set, { tier, graphics });
        expect(switches()[0], tier).toMatchObject({ name: "New look", on: graphics.newLook, tells: graphicsHint(tier, graphics) });
      }
    }
  });

  it("stays on where the game has taken the new look back by itself, says so, and keeps the switches of its parts", () => {
    set.most = 0;
    expect(switches()[0]).toMatchObject({ on: true, tells: graphicsHint("medium", NEW_LOOK, 0) });
    expect(switches().length).toBe(11);
  });

  it("turns all of it off and on again, and leaves what was chosen of its parts for the next time", () => {
    set.graphics = { newLook: true, off: ["subsurface"] };
    const [{ id }] = switches();
    flips.get(id)!(false);
    expect(set.told).toEqual([{ graphics: { newLook: false, off: ["subsurface"] } }]);
  });
});

describe("the switches for its ten parts", () => {
  it("are all there, in their order, each with its name and with what it does, and are folded up at first", () => {
    set.graphics = switched(NEW_LOOK, "alphaFoliage", false);
    const parts = switches().slice(1);
    expect(parts.map(({ name, tells, on }) => ({ name, tells, on }))).toEqual(UPGRADES.map((upgrade) => ({ ...UPGRADE_WORDS[upgrade], on: upgrade !== "alphaFoliage" })));
    expect(html()).toMatch(/<details class="[^"]*\bfold\b[^"]*"><summary>/);
  });

  it("each switch only their own part", () => {
    set.graphics = { newLook: true, off: ["displacement"] };
    const parts = switches().slice(1);
    flips.get(parts[1].id)!(false);
    flips.get(parts[0].id)!(true);
    expect(set.told).toEqual([{ graphics: { newLook: true, off: ["displacement", "scannedTextures"] } }, { graphics: { newLook: true, off: [] } }]);
  });

  it("are not there where they would do nothing: on low graphics, and with the new look off", () => {
    set.tier = "low";
    expect(switches().length).toBe(1);
    Object.assign(set, { tier: "high", graphics: OLD_LOOK });
    expect(switches().length).toBe(1);
  });
});

describe("the settings card", () => {
  it("has them right after the quality of the picture, which they depend on", () => {
    const page = words(renderToStaticMarkup(createElement(SettingsPanel)));
    const order = ["Music", "Sounds", "Read aloud", "Picture quality", "New look", "Done"].map((name) => page.indexOf(name));
    expect(order.every((at) => at >= 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
  });
});
