import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NEW_LOOK, OLD_LOOK, type GraphicsSetting } from "@/game/config/graphics";
import { QUALITY_PRESETS, type QualitySetting } from "@/game/config/quality";
import { startActivity, type ActivityGame } from "@/game/logic/activities";
import { ACTION_GAMES, WORLD_IDS } from "@/game/world/types";
import { isWatched, rungsDown, slowFramesCount, tooFewFrames, useQuality, useRung } from "./useQuality";

/** How far the picture has been stepped down on this device. */
const kept = vi.hoisted(() => ({ drop: 0 }));
vi.mock("@/game/state/pictureStore", () => ({ usePictureStore: (choose: (state: typeof kept) => unknown) => choose(kept) }));
/** And what the family has chosen. */
const chosen = vi.hoisted(() => ({ quality: "auto" as QualitySetting, graphics: null as unknown as GraphicsSetting }));
vi.mock("@/game/state/settingsStore", () => ({ useSettingsStore: (choose: (state: typeof chosen) => unknown) => choose(chosen) }));

describe("the picture, while its quality sets itself", () => {
  beforeEach(() => void Object.assign(chosen, { quality: "auto", graphics: OLD_LOOK }));
  afterEach(() => {
    kept.drop = 0;
    vi.unstubAllGlobals();
  });

  const Asks = () => createElement("i", null, JSON.stringify({ preset: useQuality(), rung: useRung() }));
  const asked = () => JSON.parse(renderToStaticMarkup(createElement(Asks)).replace(/<[^>]*>/g, "").replaceAll("&quot;", '"')) as { preset: unknown; rung: { tier: string; most: number; canGoDown: boolean } };
  const shown = () => asked().preset;
  const computer = () => {
    vi.stubGlobal("window", { matchMedia: () => ({ matches: false }) });
    vi.stubGlobal("navigator", { hardwareConcurrency: 16, deviceMemory: 16 });
  };
  const phone = () => {
    vi.stubGlobal("window", { matchMedia: () => ({ matches: true }) });
    vi.stubGlobal("navigator", { hardwareConcurrency: 8, deviceMemory: 8 });
  };
  /** What is shown at each step down, as the level of pictures and how much of the new look. */
  const steps = (many: number) =>
    Array.from({ length: many }, (_, drop) => {
      kept.drop = drop;
      const { preset, rung } = asked();
      expect(preset, `${drop}`).toEqual(QUALITY_PRESETS[rung.tier as "low"]);
      return `${rung.tier} ${rung.most}${rung.canGoDown ? "" : ", the last"}`;
    });

  it("is as good as the device looks, one step lower for each time it could not keep up, and never lower than low", () => {
    computer();
    expect(shown()).toEqual(QUALITY_PRESETS.high);
    kept.drop = 1;
    expect(shown()).toEqual(QUALITY_PRESETS.medium);
    kept.drop = 2;
    expect(shown()).toEqual(QUALITY_PRESETS.low);
    // A phone that begins at medium.
    phone();
    expect(shown()).toEqual(QUALITY_PRESETS.low);
  });

  it("gives up the new look first, and is then what it would have been without it", () => {
    chosen.graphics = NEW_LOOK;
    computer();
    expect(steps(6)).toEqual(["high 2", "high 1", "medium 1", "medium 0", "low 0, the last", "low 0, the last"]);
    phone();
    expect(steps(4)).toEqual(["medium 1", "medium 0", "low 0, the last", "low 0, the last"]);
    chosen.graphics = OLD_LOOK;
    expect(steps(3)).toEqual(["medium 0", "low 0, the last", "low 0, the last"]);
  });

  it("stays what somebody has chosen, with all of the new look there is, however slow the device", () => {
    phone();
    kept.drop = 2;
    for (const quality of ["low", "medium", "high"] as const) {
      Object.assign(chosen, { quality, graphics: NEW_LOOK });
      expect(asked(), quality).toEqual({ preset: QUALITY_PRESETS[quality], rung: { tier: quality, most: 2, canGoDown: false } });
    }
  });
});

describe("the frame rate", () => {
  it("is watched only while picture quality sets itself and can still go down", () => {
    expect(isWatched("auto", true, null)).toBe(true);
    expect(isWatched("auto", false, null)).toBe(false);
    for (const setting of ["low", "medium", "high"] as const) expect(isWatched(setting, true, null), setting).toBe(false);
  });

  it("is not watched behind the clouds the balloon flies through, where whole islands and two hundred animals are being got ready, and afresh from when it lands", () => {
    for (const to of [...WORLD_IDS, "sea", "party"] as const) expect(isWatched("auto", true, to), to).toBe(false);
  });

  it("may be lower for a while where something is still being got ready in the background, but not so low that nobody could play", () => {
    expect(tooFewFrames(false)).toBe(38);
    // A screen that shows sixty pictures a second shows thirty of them as soon as each takes a little too long.
    expect(tooFewFrames(true)).toBeLessThan(28);
    expect(tooFewFrames(true)).toBeGreaterThanOrEqual(20);
  });

  it("takes two steps down at once where it is only half of what it should be, so that nobody waits through all of them", () => {
    expect(rungsDown(37, 38, true)).toBe(1);
    expect(rungsDown(24, 38, true)).toBe(1);
    expect(rungsDown(18, 38, true)).toBe(2);
    expect(rungsDown(5, 38, true)).toBe(2);
    expect(rungsDown(23, 24, true)).toBe(1);
  });

  it("goes down one by one without the new look, as it always has, so that no level of pictures is passed by untried", () => {
    for (const frames of [37, 18, 5, 1]) expect(rungsDown(frames, 38, false)).toBe(1);
    // And it is told which of the two looks it is.
    expect(readFileSync("src/components/canvas/Scene.tsx", "utf8")).toMatch(/stepDown\(rungsDown\(frames, tooFewFrames\(hasWorked\(WATCHED_MS\)\), useSettingsStore\.getState\(\)\.graphics\.newLook\)\)/);
  });
});

describe("slow frames", () => {
  it("say nothing of the device in the first seconds, while the picture is still being got ready", () => {
    expect(slowFramesCount(0, null)).toBe(false);
    expect(slowFramesCount(5.9, null)).toBe(false);
    expect(slowFramesCount(6.1, null)).toBe(true);
  });

  it("say nothing of it while the Canyon Cup gets its racers ready on the grid, and do so again from the word Go", () => {
    const cup = startActivity("laps", 1, 7, 0) as Extract<ActivityGame, { id: "laps" }>;
    expect(cup.state.phase).toBe("ready");
    expect(slowFramesCount(60, cup)).toBe(false);
    for (const phase of ["race", "finish", "done"] as const) {
      expect(slowFramesCount(60, { ...cup, state: { ...cup.state, phase } }), phase).toBe(true);
    }
  });

  it("count at the start of every other game", () => {
    for (const id of ACTION_GAMES) if (id !== "laps") expect(slowFramesCount(60, startActivity(id, 1, 7, 0)), id).toBe(true);
  });
});
