/** The pool on the plateau: painted water in the sun, with the waves of the big water below and the sky in it when those are on. */
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { given, worksOut } from "@/test/glsl";
import { sharedUniforms } from "../../lib/sharedUniforms";
import { mirroredOn } from "../../upgrades/mirror";
import { ripplesOn } from "../../upgrades/ripples";
import { rippleUniforms } from "../../upgrades/rippleTexture";
import type { WaterLook } from "../../world/waterShader";
import { JUNGLE_LOOK } from "./look";
import { WATER } from "./palette";
import { asWater } from "./skyPool";

/** The shader of a material with everything in it that three and the material put there. */
function made(material: THREE.MeshLambertMaterial) {
  const { vertexShader, fragmentShader, uniforms } = THREE.ShaderLib.lambert;
  const shader = { vertexShader, fragmentShader, uniforms: THREE.UniformsUtils.clone(uniforms) } as unknown as THREE.WebGLProgramParametersWithUniforms;
  material.onBeforeCompile(shader, null as unknown as THREE.WebGLRenderer);
  return shader;
}

const pool = (ripples: WaterLook["ripples"], mirror: WaterLook["mirror"]) => asWater(new THREE.MeshLambertMaterial({ vertexColors: true }), { ripples, mirror }, JUNGLE_LOOK);
const SOME: readonly (readonly [WaterLook["ripples"], WaterLook["mirror"]])[] = [[0, 1], [1, 0], [1, 1], [2, 0], [2, 2]];

describe("the water of the pool on the plateau", () => {
  it("is the plain painted water it was while both upgrades are off", () => {
    const plain = new THREE.MeshLambertMaterial({ vertexColors: true });
    const { onBeforeCompile } = plain;
    const name = plain.customProgramCacheKey();
    expect(asWater(plain, { ripples: 0, mirror: 0 }, JUNGLE_LOOK)).toBe(plain);
    expect(plain.onBeforeCompile).toBe(onBeforeCompile);
    expect(plain.customProgramCacheKey()).toBe(name);
  });

  it("has the very waves of the big water while they are on, from the same map and by the same clock", () => {
    for (const strength of [1, 2] as const) {
      const { fragmentShader, vertexShader, uniforms } = made(pool(strength, 0));
      expect(fragmentShader).toContain(ripplesOn(strength));
      expect(vertexShader).toContain("vWorld = ");
      expect(uniforms.uRipples).toBe(rippleUniforms.uRipples);
      expect(uniforms.uRippling).toBe(rippleUniforms.uRippling);
      expect(uniforms.uTime).toBe(sharedUniforms.uTime);
      expect(uniforms.uSway).toBe(sharedUniforms.uSway);
    }
  });

  it("mirrors the sky while the big water does, also without ripples, and is given all it asks for", () => {
    for (const [ripples, mirror] of SOME) {
      const { fragmentShader, uniforms } = made(pool(ripples, mirror));
      expect(fragmentShader.includes(mirroredOn())).toBe(mirror > 0);
      const asked = Array.from(fragmentShader.matchAll(/uniform \w+ (u[A-Z]\w+);/g), (match) => match[1]);
      expect(asked).toContain("uShallow");
      for (const name of asked) expect(uniforms[name], name).toBeDefined();
    }
  });

  it("stands under a name of its own for each look, so that none is drawn with the shader of another", () => {
    const names = SOME.map(([ripples, mirror]) => pool(ripples, mirror).customProgramCacheKey());
    expect(new Set([...names, new THREE.MeshLambertMaterial().customProgramCacheKey()]).size).toBe(SOME.length + 1);
  });

  it("changes the paint before the sun shines on it, and lays the sky over it when the light is on it", () => {
    const { fragmentShader } = made(pool(1, 1));
    const waves = fragmentShader.indexOf(ripplesOn(1));
    const light = fragmentShader.indexOf("#include <lights_fragment_begin>");
    expect(waves).toBeGreaterThan(fragmentShader.indexOf("#include <color_fragment>"));
    expect(waves).toBeLessThan(light);
    expect(fragmentShader.slice(waves)).toContain("diffuseColor.rgb = color;");
    expect(fragmentShader.indexOf("outgoingLight = mix( outgoingLight, seen, mirrors );")).toBeGreaterThan(light);
    expect(fragmentShader.indexOf("outgoingLight = mix( outgoingLight, seen, mirrors );")).toBeLessThan(fragmentShader.indexOf("#include <opaque_fragment>"));
  });

  it("reads from its paint how deep it is: nothing at the rim, and all of it in the middle", () => {
    const deep = worksOut(given(made(pool(1, 0)).fragmentShader, "deep"), "uShallow", "uDeep", "vColor");
    const paint = (name: keyof typeof WATER) => ({ r: new THREE.Color(WATER[name]).r });
    const at = (name: keyof typeof WATER) => deep(paint("shallow"), paint("deep"), paint(name));
    expect(at("foam")).toBe(0);
    expect(at("shallow")).toBe(0);
    expect(at("deep")).toBe(1);
  });
});
