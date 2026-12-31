import { readFileSync } from "node:fs";
import * as THREE from "three";
import { afterEach, describe, expect, it } from "vitest";
import { QUALITY_PRESETS } from "@/game/config/quality";
import { given, worksOut } from "@/test/glsl";
import type { Kind, Shader } from "../lib/look";
import { SHADOW_DEPTH, shadowDot, SUN_SHADOW } from "../world/sunShadow";
import { patches } from "./patches";
import { SHADE, softShadows } from "./softShadows";

const LAMBERT = THREE.ShaderLib.lambert;
const VERTEX = THREE.ShaderChunk.shadowmap_vertex;
const KINDS: readonly Kind[] = ["ground", "paint", "body", "prop", "scenery"];

function made(kind: Kind, strength: 1 | 2): Shader {
  const shader = { uniforms: {}, vertexShader: LAMBERT.vertexShader, fragmentShader: LAMBERT.fragmentShader } as unknown as Shader;
  softShadows.apply(shader, strength, kind);
  return shader;
}

/** The part of a shader that asks for the shadow of the sun. */
const question = (kind: Kind, strength: 1 | 2): string => {
  const found = /float sunShadow\([\s\S]*?\n\}/.exec(made(kind, strength).fragmentShader);
  expect(found).not.toBeNull();
  return found![0];
};
const asked = (text: string) => text.split("texture( shadowMap,").length - 1;

afterEach(() => {
  THREE.ShaderChunk.shadowmap_vertex = VERTEX;
});

describe("soft shadows", () => {
  it("are for all that the sun shines on, and are added before whatever wants to know how much of the sun there is", () => {
    expect(softShadows.upgrade).toBe("softShadows");
    expect([...softShadows.kinds].sort()).toEqual([...KINDS].sort());
    const names = patches().map(({ upgrade }) => upgrade);
    expect(names).toContain("softShadows");
    if (names.includes("subsurface")) expect(names.indexOf("softShadows")).toBeLessThan(names.indexOf("subsurface"));
  });

  it("are asked for by the sun alone: every other light has the shadows of three", () => {
    for (const kind of KINDS) for (const strength of [1, 2] as const) {
      const { fragmentShader } = made(kind, strength);
      // Nothing of what three brings along to ask with is changed.
      expect(fragmentShader).toContain("#include <shadowmap_pars_fragment>");
      expect(fragmentShader).not.toContain("getShadow( directionalShadowMap");
      expect(fragmentShader).toContain("getShadow( spotShadowMap[ i ],");
      expect(fragmentShader).toContain("getPointShadow( pointShadowMap[ i ],");
      expect(fragmentShader).toContain("sunShadow( directionalShadowMap[ i ],");
    }
  });

  it("have edges that stay where they are while the camera moves: nothing about them hangs on where on the screen they are, or on the time", () => {
    for (const strength of [1, 2] as const) expect(question("ground", strength)).not.toMatch(/gl_FragCoord|[Nn]oise|random|uTime/);
  });

  it("are read from a picture that the graphics chip compares by itself", () => {
    // That is what "percentage" stands for.
    expect(readFileSync("src/components/GameRoot.tsx", "utf8")).toMatch(/<Canvas\s[^>]*?shadows="percentage"/);
  });

  it("are missed aloud when three moves a spot along its normal in other words", () => {
    THREE.ShaderChunk.shadowmap_vertex = VERTEX.replace("directionalLightShadows[ i ].shadowNormalBias", "away");
    expect(() => made("prop", 1)).toThrow("normal");
  });
});

describe("where a shade begins", () => {
  const moved = (kind: Kind, strength: 1 | 2) => Number(/shadowWorldNormal \* ([\d.]+), 0 \);\s*vDirectionalShadowCoord/.exec(made(kind, strength).vertexShader)?.[1]);
  const sizes = { 1: QUALITY_PRESETS.medium.shadowMapSize, 2: QUALITY_PRESETS.high.shadowMapSize } as const;

  it("on the ground and what is painted on it is at the very foot of a thing: the ground is in nobody's light, so nothing has to be kept from shading itself there", () => {
    for (const strength of [1, 2] as const) for (const kind of ["ground", "paint"] as const) {
      expect(moved(kind, strength)).toBeLessThanOrEqual(0.02);
      const lifted = worksOut(/at\.z \+= ([^;]+);/.exec(question(kind, strength))![1], "shadowBias")(-0.0005);
      expect(-lifted * SHADOW_DEPTH).toBeGreaterThan(0);
      expect(-lifted * SHADOW_DEPTH).toBeLessThan(0.01);
    }
    // For that to be true the land must never throw a shadow.
    expect(readFileSync("src/components/canvas/world/Terrain.tsx", "utf8")).not.toMatch(/castShadow/);
  });

  it("on everything else is two to three dots away from its own surface, so that no wall the sun only grazes is striped", () => {
    for (const strength of [1, 2] as const) for (const kind of ["body", "prop", "scenery"] as const) {
      const dots = moved(kind, strength) / shadowDot(sizes[strength]);
      expect(dots, `${kind} ${strength}`).toBeGreaterThanOrEqual(2);
      expect(dots, `${kind} ${strength}`).toBeLessThanOrEqual(3);
      expect(question(kind, strength)).toContain("at.z += shadowBias;");
    }
  });
});

describe("the edge of a shade on Medium", () => {
  it("is asked for at as many places as before and not one more, as a phone has little time", () => {
    for (const kind of KINDS) expect(asked(question(kind, 1))).toBe(5);
    expect(question("ground", 1)).not.toContain("uTops");
  });

  it("is as wide on the ground as it was", () => {
    expect(SHADE.finest).toBeGreaterThanOrEqual(2);
    expect(SHADE.finest).toBeLessThanOrEqual(SUN_SHADOW.radius);
  });
});

describe("the edge of a shade on High", () => {
  const text = question("ground", 2);
  const radius = worksOut(given(text, "radius"), "above");
  const dot = shadowDot(QUALITY_PRESETS.high.shadowMapSize);
  /** How wide it is on the ground, in metres, for what stands so many metres over the spot in the direction of the sun. */
  const wide = (metres: number) => radius(metres / SHADOW_DEPTH) * dot;

  it("is fine at the foot of a thing and softer the higher up the thing is, up to that of a tall tree", () => {
    expect(wide(0) / dot).toBeCloseTo(2.2, 5);
    expect(wide(10) / dot).toBeGreaterThan(9);
    expect(wide(10) / dot).toBeLessThan(10);
    for (let metres = 1; metres < 60; metres++) expect(wide(metres)).toBeGreaterThanOrEqual(wide(metres - 1));
    // However high it is, the edge is never so wide that nobody can tell what it belongs to.
    expect(wide(60)).toBeLessThan(0.45);
  });

  it("is asked for in a first few places, and in the others only where these are not all of one mind", () => {
    const first = text.slice(0, text.indexOf("return 1.0 - strong"));
    expect(asked(first)).toBe(12);
    expect(text).toMatch(/if \( far == 0\.0 \) return 1\.0 - strong;/);
    expect(text).toMatch(/if \( far < 8\.0 \) \{/);
    expect(text).toMatch(/if \( lit > 0\.0 && lit < 1\.0 \) lit = /);
  });

  it("counts every place once and as much as every other", () => {
    // All that are asked in the sun make all of the light, in every one of the ways that lead through it.
    expect(worksOut(/far = (\( far \+ .*?\) \* [\d.]+);/.exec(text.replace(/texture\( shadowMap, vec3\((?:[^()]|\([^()]*\))*\) \)/g, "1.0"))![1], "far")(8)).toBeCloseTo(1, 5);
    expect(worksOut(/far = (far \* 0\.5 \+ .*?\) \* [\d.]+);/.exec(text.replace(/texture\( shadowMap, vec3\((?:[^()]|\([^()]*\))*\) \)/g, "1.0"))![1], "far")(1)).toBeCloseTo(1, 5);
    expect(worksOut(/lit = (\( lit \* 4\.0 \+ .*?\) \/ [\d.]+);/.exec(text.replace(/texture\( shadowMap, vec3\((?:[^()]|\([^()]*\))*\) \)/g, "1.0"))![1], "lit")(1)).toBeCloseTo(1, 5);
  });

  it("of something low keeps fine in the soft edge of something high: whichever of the two gives less light counts", () => {
    const asks = /texture\( shadowMap, vec3\((?:[^()]|\([^()]*\))*\) \)/g;
    const four = "(four)";
    const said = /far = min\( far, (.*?)\);\n/.exec(text)![1].replace(asks, "one").split(["one", "one", "one", "one"].join(" + ")).join(four);
    expect(said.split(four)).toHaveLength(3);
    const together = worksOut(said.replace(four, "( 4.0 * all )").replace(four, "4.0 * high"), "all", "high");
    // Nothing low near by: what is asked from a little higher up on gives the same answer.
    expect(together(0.4, 0.4)).toBeCloseTo(1, 5);
    // Something low takes away all that the high things let through.
    expect(together(0, 1)).toBeCloseTo(0, 5);
    expect(together(0.25, 1)).toBeCloseTo(0.25, 5);
  });

  it("asks for the high things over the heads of the low ones, and begins with them where the low ones end, so that neither is counted twice and none slips through", () => {
    const depths = Array.from(text.matchAll(/texture\( shadowMap, vec3\( .*?, (at\.z[^,)]*) \) \)/g), ([, depth]) => depth);
    const over = (depth: string) => -worksOut(depth.replace("at.z", "deep"), "deep")(0) * SHADOW_DEPTH;
    const wideOnes = depths.filter((depth) => over(depth) > 0.01 && over(depth) < SHADE.low - 0.01);
    expect(wideOnes).toHaveLength(32);
    for (const depth of wideOnes) expect(over(depth)).toBeCloseTo(SHADE.low / 2, 2);
    // The fine edge takes in all there is, from the ground on; and what is left of it without the low things begins over them.
    expect(depths.filter((depth) => depth === "at.z")).toHaveLength(16);
    expect(depths.filter((depth) => Math.abs(over(depth) - SHADE.low) < 0.01)).toHaveLength(4);
    // Only where something is higher than all that is low are high things asked for at all.
    const from = /above > ([\d.]+) \)/.exec(text)![1];
    expect(Number(from) * SHADOW_DEPTH).toBeCloseTo(SHADE.low, 2);
  });

  it("does without the small picture of what stands high as long as there is none", () => {
    // A picture that is not there reads as nothing at all, in both of its colors.
    expect(text).toMatch(/if \( top\.g > 0\.0 && above > [\d.]+ \) \{/);
  });

  it("knows how high a thing is over a spot from how near to the sun it is, and by how much the sun's eye has moved since that was looked up", () => {
    const above = worksOut(given(text, "above").replace("top.r", "near").replace("top.g", "there").replace("at.z", "deep").replace("uTopsAt.w", "moved"), "deep", "near", "there", "moved");
    // A spot 90 m from the eye, and something 80 m from it.
    const [spot, thing] = [90 / SHADOW_DEPTH, 1 - 80 / SHADOW_DEPTH];
    expect(above(spot, thing, 1, 0) * SHADOW_DEPTH).toBeCloseTo(10, 5);
    // Between a dot that has it and one that has nothing it is as high.
    expect(above(spot, thing * 0.3, 0.3, 0) * SHADOW_DEPTH).toBeCloseTo(10, 5);
    // The eye has gone back by two meters.
    expect(above(spot + 2 / SHADOW_DEPTH, thing, 1, 2 / SHADOW_DEPTH) * SHADOW_DEPTH).toBeCloseTo(10, 5);
  });
});

describe("the rim of the patch that has real shadows", () => {
  it.each([1, 2] as const)("lets them go bit by bit, so that none is cut off or springs up as it comes near: %s", (strength) => {
    const strong = worksOut(given(question("ground", strength), "strong"), "shadowIntensity", "rim");
    expect(strong(1, 0)).toBe(1);
    expect(strong(1, 0.44)).toBe(1);
    expect(strong(1, 0.475)).toBeCloseTo(0.5, 5);
    expect(strong(1, 0.5)).toBe(0);
    expect(strong(0.6, 0.2)).toBeCloseTo(0.6, 5);
  });
});
