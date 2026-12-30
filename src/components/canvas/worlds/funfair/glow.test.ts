import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { nearLens, sharedUniforms, signMaterial } from "../../lib/materials";
import { glowMaterial, newGlow, newLights, newMelting } from "./glow";

type Shader = Parameters<THREE.Material["onBeforeCompile"]>[0];

/** The program a material is drawn with, after it has had its say. */
function programOf(material: THREE.Material, kind: "basic" | "points" | "lambert"): Shader {
  const { vertexShader, fragmentShader } = THREE.ShaderLib[kind];
  const shader = { uniforms: {}, vertexShader, fragmentShader } as unknown as Shader;
  material.onBeforeCompile(shader, null as never);
  return shader;
}

describe("what glows at the fair", () => {
  it("is always bright, in the colours it is painted in, like the signs of every world", () => {
    expect(glowMaterial).toBeInstanceOf(THREE.MeshBasicMaterial);
    expect(glowMaterial.vertexColors).toBe(true);
    expect(glowMaterial.color.equals(signMaterial.color)).toBe(true);
    // One of its own, to be dimmed by whoever asked for it and by nobody else.
    const own = newGlow("paper");
    expect(own).not.toBe(glowMaterial);
    expect(own.name).toBe("paper");
  });

  it("melts away in front of Milo and close before the lens, as everything does that stands about", () => {
    for (const [material, kind] of [[glowMaterial, "basic"], [newGlow("paper"), "basic"], [newLights(1, 0.5, new THREE.Texture()), "points"]] as const) {
      const { uniforms, vertexShader, fragmentShader } = programOf(material, kind);
      expect(uniforms.uFocus).toBe(sharedUniforms.uFocus);
      expect(uniforms.uFocusRadius).toBe(sharedUniforms.uFocusRadius);
      expect(uniforms.uFocusFloor).toBe(sharedUniforms.uFocusFloor);
      // How far off and how high each point is, handed from one half of the program to the other.
      for (const told of ["varying float vSeeDepth;", "varying float vSeeHeight;"]) {
        expect(vertexShader).toContain(told);
        expect(fragmentShader).toContain(told);
      }
      expect(vertexShader).toMatch(/vSeeDepth = - mvPosition\.z;/);
      expect(fragmentShader).toContain(nearLens("vSeeDepth"));
      expect(fragmentShader).toContain("uniform vec2 uLens;");
      expect(uniforms.uLens).toBe(sharedUniforms.uLens);
      // Solid things lose some of their dots, soft light its strength.
      expect(fragmentShader).toContain(kind === "basic" ? "discard;" : "diffuseColor.a *= visible;");
      // Programs that differ must not be taken for one another.
      expect(material.customProgramCacheKey()).toContain(kind === "basic" ? "glow" : "halo");
    }
  });

  it("melts for the riders too, who are lit by the sun, each of them where they are in the one drawing of them all", () => {
    const riders = newMelting("riders");
    expect(riders).toBeInstanceOf(THREE.MeshLambertMaterial);
    expect(riders.vertexColors).toBe(true);
    const { vertexShader, fragmentShader } = programOf(riders, "lambert");
    expect(vertexShader).toMatch(/#ifdef USE_BATCHING\s+seeWorld = batchingMatrix \* seeWorld;/);
    expect(fragmentShader).toContain("discard;");
    expect(riders.customProgramCacheKey()).not.toBe(glowMaterial.customProgramCacheKey());
  });
});
