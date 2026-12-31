/** That the ground's shader is put together from three's own, and takes in what the ground is painted with. */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { QUALITY_PRESETS } from "@/game/config/quality";
import { given, worksOut } from "@/test/glsl";
import { GRAIN_SIZE } from "./groundGrain";
import { BORDER, EDGE_REACH, grainTexture, insideTrail, newGround, readGrain } from "./groundMaterial";
import { PATH_HALF } from "../worlds/layers";

function build(material: THREE.MeshLambertMaterial) {
  const lambert = THREE.ShaderLib.lambert;
  const shader = { uniforms: {} as Record<string, THREE.IUniform>, vertexShader: lambert.vertexShader, fragmentShader: lambert.fragmentShader };
  material.onBeforeCompile(shader as never, null as never);
  return shader;
}

describe("what the ground is drawn with", () => {
  it("takes in both layers and the grain, each where three has a place for it", () => {
    const { uniforms, vertexShader, fragmentShader } = build(newGround());
    expect(vertexShader).toContain("attribute vec4 under;");
    expect(vertexShader).toContain("vUnder = under;");
    // The colour of the ground is worked out in place of three's own line for it.
    expect(fragmentShader).not.toContain("#include <color_fragment>");
    expect(fragmentShader).toContain("diffuseColor.rgb *= mix( top, low, worn );");
    expect(uniforms.uGrain.value).toBe(grainTexture());
  });

  it("shows ripples and pebbles as strongly as each island asks for, with one program for them all", () => {
    const [sand, dust] = [newGround({ ripples: 0.2 }), newGround({ pebbles: 0.3, worn: 0.1 })];
    expect(build(sand).uniforms.uSoil.value.toArray()).toEqual([0.2, 0, 0.24]);
    expect(build(dust).uniforms.uSoil.value.toArray()).toEqual([0, 0.3, 0.1]);
    expect(sand.customProgramCacheKey()).toBe(dust.customProgramCacheKey());
    expect(build(sand).fragmentShader).toBe(build(dust).fragmentShader);
  });

  it("has ragged edges with a little shade along them, and yet the middle of a footpath is always bare", () => {
    expect(EDGE_REACH).toBeGreaterThan(0.8);
    expect(EDGE_REACH).toBeLessThan(PATH_HALF);
  });

  it("has a picture for its grain that repeats, and that is made smaller for what is far off", () => {
    const texture = grainTexture();
    expect([texture.wrapS, texture.wrapT]).toEqual([THREE.RepeatWrapping, THREE.RepeatWrapping]);
    expect(texture.generateMipmaps).toBe(true);
    expect(texture.minFilter).toBe(THREE.LinearMipmapLinearFilter);
    expect((texture.image as { width: number }).width).toBe(GRAIN_SIZE);
    // One for all the islands: it is made once.
    expect(grainTexture()).toBe(texture);
  });

  it("has its grain read once for each pixel on a weak phone, and more often at a slant only where there is strength for it, for that is most of what the ground costs", () => {
    const texture = grainTexture();
    for (const [tier, times] of [["low", 1], ["medium", 2], ["high", 4], ["low", 1]] as const) {
      readGrain(QUALITY_PRESETS[tier].grainReads);
      expect(texture.anisotropy, tier).toBe(times);
    }
    // The graphics card is told when that changes, and not every time an island is built.
    const told = texture.version;
    readGrain(1);
    expect(texture.version).toBe(told);
    readGrain(4);
    expect(texture.version).toBe(told + 1);
  });

  it("is told by the island how often that is, there and then and whenever the graphics level changes", () => {
    const terrain = readFileSync(join(__dirname, "Terrain.tsx"), "utf8");
    expect(terrain).toContain("const { grainReads } = useQuality();");
    expect(terrain).toContain("useLayoutEffect(() => readGrain(grainReads), [grainReads]);");
  });

  it("gives the footpaths a border in the colour each island asks for, and none where it asks for none", () => {
    const [snowy, bare] = [newGround({}, "#ffffff"), newGround()];
    expect(build(snowy).uniforms.uBorder.value.toArray()).toEqual([1, 1, 1, BORDER]);
    expect(build(bare).uniforms.uBorder.value.w).toBe(0);
    expect(build(snowy).vertexShader).toContain("attribute vec4 trail;");
    expect(build(snowy).fragmentShader).toBe(build(bare).fragmentShader);
    expect(snowy.customProgramCacheKey()).toBe(bare.customProgramCacheKey());
    // Wide enough to be seen as Milo stands on the path, and most of the path is path.
    expect(BORDER).toBeGreaterThanOrEqual(0.18);
    expect(BORDER).toBeLessThan(PATH_HALF / 4);
  });
});

describe("a footpath, pixel by pixel", () => {
  const { vertexShader, fragmentShader } = build(newGround({}, "#ffffff"));
  /** One of the sums of the shader, to be worked out here. */
  const sum = (name: string, ...names: string[]) => worksOut(given(fragmentShader, name), ...names);

  it("has round ends, for the way to it counts beside it, and is not seen in the middle between two of them, where that way means nothing", () => {
    // In the middle of a path, and by its edge, where the corners know best.
    expect(insideTrail(0, 0, PATH_HALF, 1)).toBe(PATH_HALF);
    expect(insideTrail(1, 0, 0.25, 1)).toBe(0.25);
    // Past its end the corners say more than is so, and the way to it puts that right.
    expect(insideTrail(1.1, 1.1, 0, 1)).toBeCloseTo(PATH_HALF - Math.hypot(1.1, 1.1), 9);
    // Halfway between two paths the ways to them cancel out, as if a path were right there.
    expect(insideTrail(0, 0, -1.5, 1)).toBeLessThan(-1);
    // Where two paths fork, only the corners count.
    expect(insideTrail(1.1, 1.1, 0, 0)).toBe(0);
  });

  it("is worked out by the graphics card just as it is here", () => {
    expect(vertexShader).toContain("vTrail = trail;");
    const trodden = sum("trodden", "vTrail");
    for (const [x, z] of [[0, 0], [1, 0], [1.1, 1.1], [-0.4, 2]]) {
      for (const inside of [-1.5, 0, 0.25, PATH_HALF]) {
        for (const alone of [0, 0.4, 1]) expect(trodden({ xy: [x, z], z: inside, w: alone })).toBeCloseTo(insideTrail(x, z, inside, alone), 4);
      }
    }
  });

  it("has its border along the inside of its edges, and nothing else that is worn away has one", () => {
    const footpath = sum("footpath", "vTrail", "vUnder");
    expect(footpath({ z: 0.1 }, { a: 0.1 })).toBe(1);
    // A yard that reaches further than the path does here is no path.
    expect(footpath({ z: 0.1 }, { a: 0.7 })).toBe(0);
    const bordered = sum("bordered", "footpath", "uBorder", "edge", "soft");
    expect(bordered(1, { w: BORDER }, 0.05, 0.03)).toBe(1);
    expect(bordered(1, { w: BORDER }, PATH_HALF, 0.03)).toBe(0);
    expect(bordered(0, { w: BORDER }, 0.05, 0.03)).toBe(0);
    // An island without borders has none, not even a hair's breadth of one.
    expect(bordered(1, { w: 0 }, 0, 0.03)).toBe(0);
  });

  it("shows that border in its own colour, and the path between in the colour of the path", () => {
    const low = worksOut(given(fragmentShader, "low").replaceAll(".rgb", ".r"), "vUnder", "uBorder", "bordered", "near", "uSoil");
    const [path, border, even, soil] = [{ r: 0.4 }, { r: 0.9 }, { g: 0, b: 0 }, { z: 0.24 }];
    expect(low(path, border, 1, even, soil)).toBeCloseTo(0.9, 9);
    expect(low(path, border, 0, even, soil)).toBeCloseTo(0.4, 9);
  });
});
