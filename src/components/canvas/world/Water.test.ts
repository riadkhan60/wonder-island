/** The big sheet of water brings along whatever keeps its upgrades going, and only while they are on. */
import { createElement } from "react";
import * as THREE from "three";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { NO_UPGRADES, STRENGTHS, type Strengths } from "@/game/config/graphics";
import type { WorldId } from "@/game/world/types";
import { getWorld } from "@/game/world/worlds";
import { SceneWorldProvider } from "../lib/sceneWorld";
import { WORLD_VIEWS } from "../worlds";
import { Water } from "./Water";

const set = vi.hoisted(() => ({ strengths: null as unknown as Strengths, map: null as unknown as THREE.Texture }));
vi.mock("../lib/useUpgrades", () => ({ useUpgrades: () => set.strengths }));
vi.mock("../upgrades/RippleKeeper", () => ({ RippleKeeper: ({ strength }: { strength: number }) => `ripples ${strength} ` }));
vi.mock("../upgrades/MirrorKeeper", () => ({ MirrorKeeper: () => "island" }));
vi.mock("./waterMaterial", async (original) => {
  const { waterMaterial, ...rest } = await original<typeof import("./waterMaterial")>();
  return { ...rest, waterMaterial: (...given: Parameters<typeof waterMaterial>) => ((set.map = given[2]), waterMaterial(...given)) };
});

/** What is kept going beside the sheet itself. */
function kept(id: WorldId, strengths: Strengths): string {
  set.strengths = strengths;
  const value = { world: getWorld(id), look: WORLD_VIEWS[id].look };
  return renderToStaticMarkup(createElement(SceneWorldProvider, { value }, createElement(Water))).replace(/<[^>]*>/g, "").trim();
}

describe("the water of an island", () => {
  it("is one sheet and nothing else while its upgrades are off", () => {
    expect(kept("forest", NO_UPGRADES)).toBe("");
  });

  it("has the island drawn into it on High, and not on Medium, where only the sky is in it", () => {
    expect(kept("forest", STRENGTHS.high)).toBe("ripples 2 island");
    expect(kept("forest", STRENGTHS.medium)).toBe("ripples 1");
  });

  it("has each of them without the other", () => {
    expect(kept("forest", { ...NO_UPGRADES, planarReflection: 2 })).toBe("island");
    expect(kept("forest", { ...NO_UPGRADES, animatedNormals: 2 })).toBe("ripples 2");
  });

  it("reads where the ground comes up to a shore as soon as one of them is on, and its old map of heights while none is", () => {
    const format = (strengths: Strengths) => (kept("beach", strengths), set.map.format);
    expect(format(NO_UPGRADES)).toBe(THREE.RedFormat);
    expect(format({ ...NO_UPGRADES, planarReflection: 1 })).toBe(THREE.RGFormat);
    expect(format({ ...NO_UPGRADES, animatedNormals: 1 })).toBe(THREE.RGFormat);
    expect(format(STRENGTHS.high)).toBe(THREE.RGFormat);
  });

  it("has none of them under water", () => {
    expect(kept("reef", STRENGTHS.high)).toBe("");
  });
});
