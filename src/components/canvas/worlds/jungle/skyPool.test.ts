/** The pool on the plateau: painted water in the sun, with the waves of the big water below when those are on. */
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { given, worksOut } from "@/test/glsl";
import { sharedUniforms } from "../../lib/sharedUniforms";
import { ripplesOn } from "../../upgrades/ripples";
import { rippleUniforms } from "../../upgrades/rippleTexture";
import { WATER } from "./palette";
import { rippled } from "./skyPool";

/** The shader of a material with everything in it that three and the material put there. */
function made(material: THREE.MeshLambertMaterial) {
  const { vertexShader, fragmentShader, uniforms } = THREE.ShaderLib.lambert;
  const shader = { vertexShader, fragmentShader, uniforms: THREE.UniformsUtils.clone(uniforms) } as unknown as THREE.WebGLProgramParametersWithUniforms;
  material.onBeforeCompile(shader, null as unknown as THREE.WebGLRenderer);
  return shader;
}

const pool = (ripples: 0 | 1 | 2) => rippled(new THREE.MeshLambertMaterial({ vertexColors: true }), { ripples });

describe("the water of the pool on the plateau", () => {
  it("is the plain painted water it was while the ripples are off", () => {
    const plain = new THREE.MeshLambertMaterial({ vertexColors: true });
    const { onBeforeCompile } = plain;
    const name = plain.customProgramCacheKey();
    expect(rippled(plain, { ripples: 0 })).toBe(plain);
    expect(plain.onBeforeCompile).toBe(onBeforeCompile);
    expect(plain.customProgramCacheKey()).toBe(name);
  });

  it("has the very waves of the big water while they are on, from the same map and by the same clock", () => {
    for (const strength of [1, 2] as const) {
      const { fragmentShader, vertexShader, uniforms } = made(pool(strength));
      expect(fragmentShader).toContain(ripplesOn(strength));
      expect(vertexShader).toContain("vWorld = ");
      expect(uniforms.uRipples).toBe(rippleUniforms.uRipples);
      expect(uniforms.uRippling).toBe(rippleUniforms.uRippling);
      expect(uniforms.uTime).toBe(sharedUniforms.uTime);
      expect(uniforms.uSway).toBe(sharedUniforms.uSway);
      const asked = Array.from(fragmentShader.matchAll(/uniform \w+ (u\w+);/g), (match) => match[1]);
      expect(asked).toContain("uShallow");
      for (const name of asked) expect(uniforms[name], name).toBeDefined();
    }
  });

  it("stands under a name of its own for each strength, so that none is drawn with the shader of another", () => {
    const names = ([0, 1, 2] as const).map((strength) => pool(strength).customProgramCacheKey());
    expect(new Set(names).size).toBe(3);
  });

  it("changes the paint before the sun shines on it", () => {
    const { fragmentShader } = made(pool(1));
    const waves = fragmentShader.indexOf(ripplesOn(1));
    expect(waves).toBeGreaterThan(fragmentShader.indexOf("#include <color_fragment>"));
    expect(waves).toBeLessThan(fragmentShader.indexOf("#include <lights_fragment_begin>"));
    expect(fragmentShader.slice(waves)).toContain("diffuseColor.rgb = color;");
  });

  it("reads from its paint how deep it is: nothing at the rim, and all of it in the middle", () => {
    const deep = worksOut(given(made(pool(1)).fragmentShader, "deep"), "uShallow", "uDeep", "vColor");
    const paint = (name: keyof typeof WATER) => ({ r: new THREE.Color(WATER[name]).r });
    const at = (name: keyof typeof WATER) => deep(paint("shallow"), paint("deep"), paint(name));
    expect(at("foam")).toBe(0);
    expect(at("shallow")).toBe(0);
    expect(at("deep")).toBe(1);
  });
});
