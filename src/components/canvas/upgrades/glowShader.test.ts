import * as THREE from "three";
import { afterEach, describe, expect, it } from "vitest";
import { STRENGTHS, NO_UPGRADES, type Strengths } from "@/game/config/graphics";
import { given, worksOut } from "@/test/glsl";
import { sparkMaterial } from "../effects/sparks";
import { dress, KINDS, takeLook, type Kind, type Shader } from "../lib/look";
import { SURFACES, type Surface } from "../lib/surfaces";
import { BRIGHT, glowPatch, glowUniforms, LAST, REACH, SHINES, SPREAD } from "./glowShader";
import { layHaze } from "./hazeShader";
import { patches } from "./patches";

const GLOW: Strengths = { ...NO_UPGRADES, emissiveBloom: 2 };

/** The shader of a dressed material, as three would be handed it. */
function shaderOf(kind: Kind, look: Strengths, material: THREE.Material = new THREE.MeshLambertMaterial()): Shader {
  takeLook(look);
  const { vertexShader, fragmentShader } = material instanceof THREE.MeshBasicMaterial ? THREE.ShaderLib.basic : THREE.ShaderLib.lambert;
  const shader = { uniforms: {}, vertexShader, fragmentShader } as unknown as Shader;
  dress(material, kind).onBeforeCompile(shader, null as unknown as THREE.WebGLRenderer);
  return shader;
}

/** How much a thing of this kind shines that is made of this. */
const shineOf = (kind: Kind, surface: Surface | "nothing", emissive = { r: 0, g: 0, b: 0 }): number =>
  worksOut(given(shaderOf(kind, GLOW).fragmentShader, "shine"), "vMade", "emissive")(SURFACES.indexOf(surface), emissive);

afterEach(() => void takeLook(NO_UPGRADES));

describe("what shines", () => {
  it("is a lamp almost with all of its color, a crystal a little, and nothing else that anything is made of: no wall, no snow, no sand and no leaf", () => {
    for (const kind of ["prop", "scenery"] as const) {
      const shines = Object.fromEntries(SURFACES.map((surface) => [surface, shineOf(kind, surface)]).filter(([, shine]) => shine));
      expect(shines, kind).toEqual({ lamp: SHINES.lamp, crystal: SHINES.crystal });
    }
    expect(SHINES.lamp).toBeGreaterThan(0.7);
    expect(SHINES.crystal).toBeLessThan(0.5);
  });

  it("is a star or a gem, by the light they give of themselves, half as strong as could be, so that they keep their color", () => {
    expect(shineOf("prize", "nothing", { r: 0.55, g: 0.3, b: 0.02 })).toBeCloseTo(SHINES.prize);
    const gem = shineOf("prize", "nothing", { r: 0.16, g: 0.16, b: 0.16 });
    expect(gem).toBeGreaterThan(0.35);
    expect(gem).toBeLessThanOrEqual(SHINES.prize);
    expect(SHINES.prize).toBeLessThanOrEqual(0.5);
    expect(shineOf("prize", "nothing")).toBe(0);
  });

  it("is no sign and no arrow, however bright, as they are there to be read", () => {
    const { fragmentShader } = shaderOf("prize", GLOW, new THREE.MeshBasicMaterial());
    expect(fragmentShader).toBe(THREE.ShaderLib.basic.fragmentShader);
  });

  it("is every lantern, bulb and lit window of the fair, which are never in the shade", () => {
    expect(worksOut(given(shaderOf("light", GLOW, new THREE.MeshBasicMaterial()).fragmentShader, "shine"))()).toBe(SHINES.light);
  });

  it("is a sparkle of the magic round a star that has been won, and no leaf that a tree lets go, though both are drawn as one", () => {
    takeLook(GLOW);
    const { vertexShader, fragmentShader } = THREE.ShaderLib.basic;
    const shader = { uniforms: {}, vertexShader, fragmentShader } as unknown as Shader;
    sparkMaterial().onBeforeCompile(shader, null as unknown as THREE.WebGLRenderer);
    const shine = worksOut(given(shader.fragmentShader, "shine"), "vLeaf");
    expect([shine(0), shine(1)]).toEqual([SHINES.light, 0]);
    expect(shader.vertexShader).toMatch(/varying float vLeaf;[\s\S]*\bvLeaf = leaf;/);
    expect(shader.fragmentShader).toContain("varying float vLeaf;");
  });

  it("is nobody, and neither the ground nor what is painted on it", () => {
    for (const kind of KINDS) expect(glowPatch.kinds.includes(kind), kind).toBe(["prop", "scenery", "prize", "light"].includes(kind));
  });

  it("says so beside its color, where all else has a 1, and only while the picture itself is drawn", () => {
    const { fragmentShader, uniforms } = shaderOf("prop", GLOW);
    expect(fragmentShader).toMatch(/#include <fog_fragment>\s*#ifdef OPAQUE\s*float shine = [^;]+;[^;]*shine \*= 1\.0 - fogFactor;\s*#endif\s*gl_FragColor\.a \*= 1\.0 - uShines \* shine;\s*#endif/);
    expect(uniforms.uShines).toBe(glowUniforms.uShines);
    expect(glowUniforms.uShines.value).toBe(0);
  });

  it("is fainter the more of it the haze hides: a lamp that cannot be seen any more gives no light", () => {
    expect(shaderOf("prop", GLOW).fragmentShader).toMatch(/#ifdef USE_FOG\s*shine \*= 1\.0 - fogFactor;/);
    // It is worked out before, with either of the two kinds of haze.
    for (const fog of [THREE.ShaderChunk.fog_fragment, (layHaze(true), THREE.ShaderChunk.fog_fragment)]) expect(fog.match(/float fogFactor = /g)!.length).toBe(2);
    layHaze(false);
  });

  it("is drawn as ever in the light version, which has halos instead, and where the glow is off", () => {
    for (const look of [{ ...NO_UPGRADES, emissiveBloom: 1 }, NO_UPGRADES] as Strengths[]) {
      expect(shaderOf("prop", look).fragmentShader).toBe(THREE.ShaderLib.lambert.fragmentShader);
    }
  });

  it("has its patch last, where the tenth upgrade stands", () => {
    expect(patches()[patches().length - 1]).toBe(glowPatch);
    expect(STRENGTHS.high.emissiveBloom).toBe(2);
  });
});

/** What the last step makes of one color of a dot: so much of it is there, so much says it shines, and so much of the light falls there, of whose brightest color there is `strong`. */
const together = (seen: number, alpha: number, glow: number, strong = glow): number => {
  const takes = worksOut(given(LAST, "takes"), "seen")({ a: alpha });
  return seen + worksOut(given(LAST, "more"), "glow", "strong", "takes", "seen")(glow, strong, takes, { rgb: seen });
};

/** How strong the light gets where so much of it has been spread, and there is so much of it all about; by day, or as many times as bright. */
const strengthOf = (most: number, about: number, brighter = 1): number => {
  const mist = worksOut(given(SPREAD, "mist"), "about")({ r: about, g: about, b: about });
  return worksOut(given(SPREAD, "strong"), "clear", "uBrighter")(worksOut(given(SPREAD, "clear"), "most", "mist")(most, mist), brighter);
};

/** The color that the light of something has: of what is that bright, and says so much that it shines. */
function lightOf(color: readonly number[], shine: number): number[] {
  const seen = { a: 1 - shine };
  const twice = worksOut(given(BRIGHT, "twice"), "one")(seen);
  const light = color.map((rgb) => worksOut(given(BRIGHT, "shining"), "one", "twice")({ rgb, ...seen }, twice));
  const most = Math.max(...light);
  const deep = 1 - Math.min(...light) / most;
  const wanted = worksOut(given(BRIGHT, "wanted"), "deep")(deep);
  const made = /gl_FragColor = vec4\( (.+), 1\.0 \);/.exec(BRIGHT)![1];
  return light.map((one) => worksOut(made, "most", "light", "wanted", "deep")(most, one, wanted, deep));
}
const deepOf = (color: readonly number[]) => 1 - Math.min(...color) / Math.max(...color);

describe("the light that spills over", () => {
  const [LAMP, STAR] = [[1, 0.91, 0.63], [0.96, 0.74, 0.2]];

  it("is what shines of a thing, and there is none of what does not", () => {
    expect(lightOf([1, 1, 1], SHINES.lamp)[0]).toBeCloseTo(SHINES.lamp);
    expect(worksOut(given(BRIGHT, "shining"), "one", "twice")({ rgb: 0.8, a: 1 }, 0)).toBe(0);
  });

  it("is warmer than a lamp, paler than a star, and white where a light is white", () => {
    expect(deepOf(lightOf(LAMP, SHINES.lamp))).toBeGreaterThan(deepOf(LAMP) + 0.15);
    expect(deepOf(lightOf(STAR, SHINES.prize))).toBeLessThan(deepOf(STAR) - 0.15);
    expect(deepOf(lightOf([1, 1, 1], SHINES.lamp))).toBeCloseTo(0);
    // In the same order: red, then green, then blue.
    for (const [color, shine] of [[LAMP, SHINES.lamp], [STAR, SHINES.prize]] as const) {
      const [r, g, b] = lightOf(color, shine);
      expect(r).toBeGreaterThan(g);
      expect(g).toBeGreaterThan(b);
    }
  });

  it("is seen of a small lamp too, and a large bright window is not as strong as it could be", () => {
    // One lamp alone in the picture is hardly anything of all of it.
    expect(strengthOf(0.01, 0.001) / 0.01).toBeGreaterThan(7);
    let before = 0;
    for (let most = 0.05; most <= 1; most += 0.05) {
      const strong = strengthOf(most, 0.1 * most);
      expect(strong).toBeGreaterThan(before);
      before = strong;
    }
    expect(strengthOf(1, 0.1)).toBeGreaterThan(0.6);
    expect(strengthOf(1, 0.1)).toBeLessThan(0.8);
    // All that is taken of the copies together is the light there was, spread.
    expect(REACH.reduce((sum, share) => sum + share, 0)).toBeCloseTo(1);
  });

  it("reaches further by night, and does not dazzle there either", () => {
    expect(strengthOf(0.01, 0.001, 2)).toBeGreaterThan(1.8 * strengthOf(0.01, 0.001));
    expect(strengthOf(1, 0.1, 2)).toBeLessThan(0.8);
  });

  it("does not add up to a mist between the many lanterns of a fair, and is as strong as ever right beside each", () => {
    const [fair, alone] = [0.02, 0.001];
    expect(strengthOf(0.012, fair)).toBeLessThan(0.35 * strengthOf(0.012, alone));
    expect(strengthOf(0.12, fair)).toBeGreaterThan(0.8 * strengthOf(0.12, alone));
    // It is known of the copy that is so small that the whole picture has but a few dots there.
    expect(SPREAD).toMatch(/vec3 about = soft\( 6 \);/);
    expect(strengthOf(0, 0)).toBe(0);
  });

  it("is not there where nothing shines: such a picture is the same, dot for dot", () => {
    for (const seen of [0, 0.3, 1]) expect(together(seen, 1, 0)).toBe(seen);
    expect(LAST).toMatch(/texelFetch\( tPicture, ivec2\( gl_FragCoord\.xy \), 0 \)/);
  });

  it("never makes anything whiter than white, and lights up the dark most", () => {
    for (const seen of [0, 0.4, 0.9, 1]) for (const glow of [0.1, 0.4, 0.75]) expect(together(seen, 1, glow)).toBeLessThanOrEqual(1);
    expect(together(0.9, 1, 0.5) - 0.9).toBeLessThan(0.06);
    expect(together(0.1, 1, 0.5) - 0.1).toBeGreaterThan(0.4);
  });

  it("gives the snow round a warm window a warm color, and is seen there although snow is white", () => {
    const snow = [0.86, 0.9, 0.97];
    const lit = lightOf(LAMP, SHINES.lamp).map((one) => (0.5 * one) / SHINES.lamp);
    const seen = snow.map((one, i) => together(one, 1, lit[i], Math.max(...lit)));
    expect(seen[0]).toBeGreaterThan(snow[0]);
    expect(seen[0]).toBeGreaterThan(seen[2] + 0.05);
    expect(snow[2] - seen[2]).toBeGreaterThan(0.08);
    expect(snow[2] - seen[2]).toBeLessThan(0.25);
  });

  it("leaves what shines the color it had", () => {
    expect(together(0.6, 1 - SHINES.lamp, 0.5) - 0.6).toBeLessThan(0.01);
    expect(together(0.2, 1 - SHINES.prize, 0.5) - 0.2).toBeLessThan(0.06);
  });

  it("leaves the screen with nothing see-through in it", () => {
    expect(LAST).toMatch(/gl_FragColor = vec4\( [^;]+, 1\.0 \);/);
  });
});
