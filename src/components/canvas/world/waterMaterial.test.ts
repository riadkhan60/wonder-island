/** The water of an island: drawn as before without its upgrades, and with their pieces and what those read while they are on. */
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { NO_UPGRADES, STRENGTHS } from "@/game/config/graphics";
import { buildHeightGrid } from "@/game/world/heights";
import { WORLD_IDS } from "@/game/world/types";
import { getWorld } from "@/game/world/worlds";
import { FIELD_LOOK } from "../chapter/fieldLook";
import { PARTY_LOOK, SEA_LOOK } from "../chapter/looks";
import { sharedUniforms } from "../lib/sharedUniforms";
import { islandUniforms } from "../upgrades/mirrored/uniforms";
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
        // The camera's own two are there for every material.
        const asked = Array.from(fragmentShader.matchAll(/uniform \w+ (\w+);/g), (match) => match[1]).filter((name) => name !== "projectionMatrix");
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

  it("reads the one picture of the island where it shows it, and knows nothing of it where it does not", () => {
    const { uniforms } = made(0, 2);
    for (const name of Object.keys(islandUniforms) as (keyof typeof islandUniforms)[]) {
      expect(uniforms[name], name).toBe(islandUniforms[name]);
      expect(made(2, 1).uniforms[name], name).toBeUndefined();
    }
  });

  it("knows the wide sea", () => {
    expect(made(1).defines).toEqual({});
    expect(made(1, 1, { ...look, water: { ...look.water, wide: true } }).defines).toEqual({ WIDE_SEA: "" });
  });
});

describe("the map of the land under the water", () => {
  /** Ground with a corner every two metres. */
  const ground = (height: (x: number, z: number) => number) => buildHeightGrid(height, 40, 20);
  const corner = (x: number, z: number) => (z / 2 + 10) * 21 + x / 2 + 10;
  /** How much the ground counts as coming up to a shore at one of them, from 0 to 1. */
  const rises = (height: (x: number, z: number) => number, x: number, z: number) => (depthMapOf(ground(height), true).image.data as Uint8Array)[corner(x, z) * 2 + 1] / 255;

  it("holds the heights and nothing else while the upgrades are off, and the same heights while they are on", () => {
    const [old, risen] = [depthMapOf(forest.heightGrid()), depthMapOf(forest.heightGrid(), true)];
    expect(old.format).toBe(THREE.RedFormat);
    expect(risen.format).toBe(THREE.RGFormat);
    const [heights, both] = [old.image.data as Uint8Array, risen.image.data as Uint8Array];
    expect(heights).toHaveLength(forest.heightGrid().heights.length);
    expect(both).toHaveLength(heights.length * 2);
    expect(heights.every((height, i) => both[i * 2] === height)).toBe(true);
    expect(risen.magFilter).toBe(THREE.LinearFilter);
  });

  it("says where the ground comes up to a shore, whichever way that lies, and where it is level", () => {
    for (const slope of [(x: number) => x, (_: number, z: number) => -z, (x: number, z: number) => (x + z) * Math.SQRT1_2]) {
      const at = (steep: number) => rises((x, z) => -0.4 + steep * slope(x, z), 4, -6);
      expect(at(0)).toBe(0);
      expect(at(0.02)).toBe(0);
      expect(at(0.06)).toBeGreaterThan(0.2);
      expect(at(0.06)).toBeLessThan(0.8);
      expect(at(0.12)).toBe(1);
    }
  });

  it("goes from the one to the other from corner to corner, so that nothing ends along the squares of the land", () => {
    const shore = (_: number, z: number) => -0.4 + Math.max(0, z) * 0.12;
    expect(rises(shore, 0, -2)).toBe(0);
    expect(rises(shore, 0, 0)).toBeGreaterThan(0.1);
    expect(rises(shore, 0, 0)).toBeLessThan(0.9);
    expect(rises(shore, 0, 2)).toBe(1);
  });

  it("knows it at the edges of the land as well", () => {
    for (const [x, z] of [[-20, -20], [20, 0], [0, 20], [20, 20]]) expect(rises((x) => x * 0.12, x, z)).toBe(1);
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

  it("is only the sky in the last chapter, where all the animals are in the picture already", () => {
    for (const look of [SEA_LOOK, PARTY_LOOK, FIELD_LOOK]) {
      expect(waterLookOf(look, STRENGTHS.high)).toEqual({ ripples: 2, mirror: 1 });
      expect(waterLookOf(look, STRENGTHS.medium)).toEqual({ ripples: 1, mirror: 1 });
      expect(waterLookOf(look, NO_UPGRADES)).toEqual({ ripples: 0, mirror: 0 });
    }
  });
});
