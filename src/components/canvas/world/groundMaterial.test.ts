/** That the ground's shader is put together from three's own, and takes in what the ground is painted with. */
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { GRAIN_SIZE } from "./groundGrain";
import { BORDER, EDGE_REACH, grainTexture, newGround } from "./groundMaterial";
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
