/** The water of an island: drawn as before without its upgrades, and with their pieces and what those read while they are on. */
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { NO_UPGRADES, STRENGTHS } from "@/game/config/graphics";
import { WORLD_IDS } from "@/game/world/types";
import { getWorld } from "@/game/world/worlds";
import { sharedUniforms } from "../lib/sharedUniforms";
import { rippleUniforms } from "../upgrades/rippleTexture";
import { WORLD_VIEWS } from "../worlds";
import { SUN_DIRECTION } from "./Sky";
import { depthMapOf, waterLookOf, waterMaterial } from "./waterMaterial";
import { waterFragment, waterVertex } from "./waterShader";

const forest = getWorld("forest");
const look = WORLD_VIEWS.forest.look;
const depthMap = depthMapOf(forest.heightGrid());
const made = (ripples: 0 | 1 | 2, mirror: 0 | 1 | 2 = 0, of = look) => waterMaterial(forest, of, depthMap, { ripples, mirror });

describe("the material of the water", () => {
  it("is what it was before the upgrades, with nothing more to read, while they are off", () => {
    const material = made(0);
    expect(material.fragmentShader).toBe(waterFragment({ ripples: 0, mirror: 0 }));
    expect(material.vertexShader).toBe(waterVertex);
    expect(material.name).toBe("water");
    expect(material.transparent).toBe(true);
    expect(material.depthWrite).toBe(false);
    expect(material.fog).toBe(true);
    const own = ["uDepthMap", "uMapping", "uHeightRange", "uHalf", "uShallow", "uDeep", "uFoam", "uTime", "uSway"];
    expect(Object.keys(material.uniforms).sort()).toEqual([...Object.keys(THREE.UniformsLib.fog), ...own].sort());
  });

  it("reads the game's own clock and wind, and the one map of the ripples, not copies of them", () => {
    for (const ripples of [1, 2] as const) {
      const { uniforms, fragmentShader } = made(ripples);
      expect(fragmentShader).toBe(waterFragment({ ripples, mirror: 0 }));
      expect(uniforms.uTime).toBe(sharedUniforms.uTime);
      expect(uniforms.uSway).toBe(sharedUniforms.uSway);
      expect(uniforms.uRipples).toBe(rippleUniforms.uRipples);
      expect(uniforms.uRippling).toBe(rippleUniforms.uRippling);
    }
  });

  it("is given all that its words ask for", () => {
    for (const ripples of [0, 1, 2] as const) {
      for (const mirror of [0, 1, 2] as const) {
        const { uniforms, fragmentShader } = made(ripples, mirror);
        const asked = Array.from(fragmentShader.matchAll(/uniform \w+ (\w+);/g), (match) => match[1]);
        for (const name of asked) expect(uniforms[name], name).toBeDefined();
      }
    }
  });

  it("mirrors the very sky that stands over the island", () => {
    for (const id of WORLD_IDS) {
      const { sky } = WORLD_VIEWS[id].look;
      const { uniforms } = made(0, 1, WORLD_VIEWS[id].look);
      const colours = (["uTop", "uMiddle", "uHorizon", "uSun"] as const).map((name) => (uniforms[name].value as THREE.Color).getHexString());
      expect(colours, id).toEqual([sky.top, sky.middle, sky.horizon, sky.sun].map((colour) => new THREE.Color(colour).getHexString()));
      expect(uniforms.uSunDirection.value).toEqual(SUN_DIRECTION);
    }
  });

  it("knows the wide sea", () => {
    expect(made(1).defines).toEqual({});
    expect(made(1, 1, { ...look, water: { ...look.water, wide: true } }).defines).toEqual({ WIDE_SEA: "" });
  });
});

describe("how strong the upgrades of the water are", () => {
  it("is what the player chose, on every island that has the top of the water to show", () => {
    for (const id of WORLD_IDS) {
      const under = id === "reef";
      expect(waterLookOf(WORLD_VIEWS[id].look, STRENGTHS.high), id).toEqual({ ripples: under ? 0 : 2, mirror: under ? 0 : 2 });
      expect(waterLookOf(WORLD_VIEWS[id].look, STRENGTHS.medium), id).toEqual({ ripples: under ? 0 : 1, mirror: under ? 0 : 1 });
      expect(waterLookOf(WORLD_VIEWS[id].look, NO_UPGRADES), id).toEqual({ ripples: 0, mirror: 0 });
    }
  });
});
