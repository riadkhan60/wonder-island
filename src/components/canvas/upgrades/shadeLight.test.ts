import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { given, worksOut } from "@/test/glsl";
import type { Kind, Shader } from "../lib/look";
import { lightInShade, taken } from "./shadeLight";
import { softShadows } from "./softShadows";

const bare = (): Shader => ({ uniforms: {}, vertexShader: THREE.ShaderLib.lambert.vertexShader, fragmentShader: THREE.ShaderLib.lambert.fragmentShader }) as unknown as Shader;
const lit = (() => {
  const shader = bare();
  lightInShade(shader);
  return shader.fragmentShader;
})();

/** An expression of three colors as it stands for one of them: red, green or blue. */
const alone = (text: string, color: number) => text.replace(/vec3\( ([^()]*) \)/g, (_all, parts: string) => parts.split(", ")[parts.includes(",") ? color : 0]);
const COLORS = [0, 1, 2];

/** How much of one color of the sun Milo gets, when so much of it reaches the spot he stands on. */
const gets = (color: number) => worksOut(alone(taken, color).replace("receiveShadow", "takes"), "takes", "sunHere");
/** How far a spot of him is turned out of the sun, by how much of it reaches the place and how straight the spot faces it. */
const away = worksOut(given(lit, "away"), "sunHere", "facing");
const added = /reflectedLight\.indirectDiffuse \+= ([^;]+);/.exec(lit)![1];

describe("Milo, the animals and all that is played with in the shade", () => {
  it("are darker there than in the sun, and yet not half as much as the ground, so that they stand out", () => {
    for (const color of COLORS) {
      expect(gets(color)(0, 1)).toBe(1);
      expect(gets(color)(0, 0)).toBeGreaterThan(0.5);
      expect(gets(color)(0, 0)).toBeLessThan(0.75);
    }
  });

  it("stay warm: the shade takes more of the blue than of the red, or white fur would look grey, and faces pale", () => {
    const [red, green, blue] = COLORS.map((color) => gets(color)(0, 0));
    expect(red).toBeGreaterThan(green);
    expect(green).toBeGreaterThan(blue);
    const [warm, middle, cold] = COLORS.map((color) => Number(alone(/directionalLights\[ 0 \]\.color \* (vec3\([^)]*\))/.exec(added)![1], color)));
    expect(warm).toBeGreaterThan(middle);
    expect(middle).toBeGreaterThan(cold);
    // Enough to see a dark face by, and not so much that it is flat.
    expect(middle).toBeGreaterThanOrEqual(0.1);
    expect(warm).toBeLessThanOrEqual(0.2);
  });

  it("have the shade of everything else on them where they had it before: the floor of a stage is a floor", () => {
    for (const color of COLORS) for (const reaches of [0, 0.3, 1]) expect(gets(color)(1, reaches)).toBe(reaches);
    // And no light is added to that.
    expect(lit).toMatch(/if \( ! receiveShadow \) \{[^}]*reflectedLight\.indirectDiffuse \+=[^}]*\}\n#endif/);
  });

  it("are given light only where the sun does not get to: what is turned to it stays as it was", () => {
    expect(away(1, 1)).toBe(0);
    expect(away(1, 0.9)).toBeLessThan(0.04);
    // The side that is turned from it, and the side that is turned to it in the shade of a tree.
    expect(away(1, 0)).toBe(1);
    expect(away(0, 1)).toBeGreaterThan(0.2);
    // And all that is added is added by that much: what fills them and the rim.
    const all = worksOut(added.replace(/directionalLights\[ 0 \]\.color \* vec3\([^)]*\)|hemisphereLights\[ 0 \]\.skyColor/g, "1.0").replace(/diffuseColor\.rgb/g, "1.0"), "edge", "away", "RECIPROCAL_PI");
    expect(all(1, 0, 1)).toBe(0);
    expect(all(1, 0.5, 1)).toBeCloseTo(all(1, 1, 1) / 2, 6);
    expect(all(1, 1, 1)).toBeGreaterThan(0);
  });

  it("have a thin rim of the sky around them, that shows even on black fur", () => {
    const edge = worksOut(given(lit, "edge").replace("dot( normal, normalize( vViewPosition ) )", "seen").replace("dot( normal, hemisphereLights[ 0 ].direction )", "high"), "seen", "high");
    // Nothing of it in the middle of a face, all of it at the very rim, and more above than below.
    expect(edge(1, 0)).toBe(0);
    expect(edge(0.8, 0)).toBeLessThan(0.02);
    expect(edge(0, 1)).toBeGreaterThan(1);
    expect(edge(0, -1)).toBe(0);
    const furs = /hemisphereLights\[ 0 \]\.skyColor \* edge \* \( diffuseColor\.rgb \+ ([\d.]+) \)/.exec(added);
    expect(Number(furs?.[1])).toBeGreaterThan(0.02);
    expect(Number(furs?.[1])).toBeLessThan(0.1);
  });

  it("have none of it on a stage without a sun or without a sky", () => {
    expect(lit).toMatch(/#if NUM_DIR_LIGHTS > 0 && NUM_HEMI_LIGHTS > 0\n\s*if \( ! receiveShadow \)/);
  });

  it("get it with the soft shadows, on Medium and on High, and nothing else does", () => {
    for (const strength of [1, 2] as const) for (const kind of ["ground", "paint", "body", "prop", "scenery"] as const satisfies readonly Kind[]) {
      const shader = bare();
      softShadows.apply(shader, strength, kind);
      const body = kind === "body";
      expect(shader.fragmentShader.includes("float away"), `${kind} ${strength}`).toBe(body);
      expect(shader.fragmentShader.includes(`directLight.color *= ${body ? taken : "sunHere"};`), `${kind} ${strength}`).toBe(true);
      // They throw a shadow but do not say that they receive one, so they are asked for it all the same.
      expect(shader.fragmentShader.includes("sunHere = directLight.visible ? sunShadow("), `${kind} ${strength}`).toBe(body);
    }
  });
});
