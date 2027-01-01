import * as THREE from "three";
import { afterEach, describe, expect, it } from "vitest";
import { NO_UPGRADES } from "@/game/config/graphics";
import { given, returned, worksOut } from "@/test/glsl";
import { takeLook, type Shader } from "../lib/look";
import { propMaterial, roadMaterial, sceneryMaterial, solidMaterial } from "../lib/materials";
import { leafMaterial } from "./leafCards";
import { coatUniforms, LEAF_LIGHT, LEAF_LIGHT_PARTS } from "./leafCoat";
import { TONE } from "./leafPicture";
import { REACH, shareAt } from "./grove";
import { isMade } from "./marks";

afterEach(() => {
  takeLook(NO_UPGRADES);
});

const shaderOf = (material: THREE.Material): Shader => {
  const { vertexShader, fragmentShader } = THREE.ShaderLib.lambert;
  const shader = { uniforms: {}, vertexShader, fragmentShader } as Shader;
  material.onBeforeCompile(shader, null as never);
  return shader;
};

type Channel = "r" | "g" | "b";
const CHANNELS = ["r", "g", "b"] as const;
const partsOf = ({ r, g, b }: THREE.Color) => ({ r, g, b });
/** A colour to work with in one of its channels, of which the others can still be asked for. */
const seenIn = (color: THREE.Color, channel: Channel) => Object.assign(new Number(color[channel]), partsOf(color)) as unknown as number;
const WEIGHTS = [0.2126, 0.7152, 0.0722];
const vec3 = (...parts: number[]) => (parts.length === 1 ? parts[0] : parts);
const dot = (a: THREE.Color, b: number[]) => a.r * b[0] + a.g * b[1] + a.b * b[2];
const lightness = (color: THREE.Color) => dot(color, WEIGHTS);

/** What the shader makes of a colour, worked out from its own text. */
function deepened(color: THREE.Color, deep: number): THREE.Color {
  const most = worksOut(given(LEAF_LIGHT_PARTS, "most"), "color")(partsOf(color));
  const hue = color.clone().multiplyScalar(1 / most);
  const room = worksOut(given(LEAF_LIGHT_PARTS, "room"), "hue")(partsOf(hue));
  const own = new THREE.Color();
  for (const channel of CHANNELS) own[channel] = worksOut(given(LEAF_LIGHT_PARTS, "own"), "color", "hue", "deep", "room", "vec3")(color[channel], hue[channel], deep, room, vec3 as never);
  const made = new THREE.Color();
  for (const channel of CHANNELS) made[channel] = worksOut(returned(LEAF_LIGHT_PARTS, "deepened"), "own", "color", "dot", "vec3")(seenIn(own, channel), seenIn(color, channel), dot as never, vec3 as never);
  return made;
}

describe("the crowns of trees", () => {
  it("are as they always were with the upgrade off, by the same name", () => {
    const [text, name] = [shaderOf(sceneryMaterial), sceneryMaterial.customProgramCacheKey()];
    takeLook({ ...NO_UPGRADES, alphaFoliage: 1 });
    expect(sceneryMaterial.customProgramCacheKey()).not.toBe(name);
    expect(shaderOf(sceneryMaterial).fragmentShader).not.toBe(text.fragmentShader);
    takeLook(NO_UPGRADES);
    expect(sceneryMaterial.customProgramCacheKey()).toBe(name);
    expect(shaderOf(sceneryMaterial).fragmentShader).toBe(text.fragmentShader);
    expect(text.fragmentShader).not.toContain("uLeafCoat");
    expect(text.vertexShader).not.toContain("vCoatAt");
  });

  it("have leaves painted on them whatever they are drawn with, and nothing else has", () => {
    takeLook({ ...NO_UPGRADES, alphaFoliage: 2 });
    for (const material of [propMaterial, sceneryMaterial]) {
      const { fragmentShader, uniforms } = shaderOf(material);
      expect(uniforms.uLeafCoat).toBe(coatUniforms.uLeafCoat);
      expect(fragmentShader).toContain(`bool leafy = needles || ${isMade("crown")};`);
      expect(fragmentShader).toContain(`bool needles = ${isMade("needle")};`);
      // Every line that changes anything asks that first.
      expect(fragmentShader).toContain("if ( leafy ) {\n      // Needles");
      expect(fragmentShader).toContain(`if ( leafy ) ${LEAF_LIGHT}`);
    }
    for (const material of [solidMaterial, roadMaterial]) expect(shaderOf(material).fragmentShader).not.toContain("uLeafCoat");
  });

  it("are as light as ever until their leaves are painted", () => {
    const { image } = coatUniforms.uLeafCoat.value as THREE.DataTexture;
    expect(Array.from(image.data!)[0]).toBe(TONE);
  });

  it("show their leaves at another place on every tree, and in the same size on small and large ones", () => {
    takeLook({ ...NO_UPGRADES, alphaFoliage: 1 });
    const { vertexShader } = shaderOf(sceneryMaterial);
    expect(vertexShader).toContain("vCoatAt = position * length( instanceMatrix[ 0 ].xyz ) + instanceMatrix[ 3 ].xyz * 0.37;");
    expect(vertexShader.indexOf("vCoatAt = position * length")).toBeGreaterThan(vertexShader.indexOf("#ifdef USE_INSTANCING"));
  });
});

describe("the leaves painted on a crown", () => {
  const { vertexShader, fragmentShader } = (() => {
    takeLook({ ...NO_UPGRADES, alphaFoliage: 1 });
    const shader = shaderOf(sceneryMaterial);
    takeLook(NO_UPGRADES);
    return shader;
  })();

  it("are read once for every dot, however a crown is turned: a phone has better things to do than to read them three times", () => {
    for (const strength of [1, 2] as const) {
      takeLook({ ...NO_UPGRADES, alphaFoliage: strength });
      expect(shaderOf(sceneryMaterial).fragmentShader.split("texture2D( uLeafCoat").length - 1).toBe(1);
    }
  });

  it("lie on the side that a piece of it looks to most, the same one all over the piece", () => {
    for (const text of [vertexShader, fragmentShader]) expect(text).toContain("flat varying float vCoatSide;");
    const side = worksOut(/vCoatSide = ([^;]+);/.exec(vertexShader)![1], "looks");
    const laid = worksOut(given(fragmentShader, "side"), "vCoatSide", "spot");
    const on = (x: number, y: number, z: number) => laid(side({ x: Math.abs(x), y: Math.abs(y), z: Math.abs(z) }), { zy: 10, xz: 20, xy: 30 });
    const [alongX, alongY, alongZ] = [on(1, 0, 0), on(0, 1, 0), on(0, 0, 1)].map(Math.floor);
    expect([alongX, alongY, alongZ]).toEqual([10, 20, 30]);
    for (const [x, y, z] of [[0.8, 0.5, -0.3], [-0.7, 0.6, 0.38], [0.3, -0.9, 0.3], [0.5, 0.6, 0.62], [0.58, 0.577, 0.57], [0.1, 0.1, -0.99]]) {
      const most = [x, y, z].map(Math.abs).indexOf(Math.max(...[x, y, z].map(Math.abs)));
      expect(Math.floor(on(x, y, z)), `${x} ${y} ${z}`).toBe([10, 20, 30][most]);
    }
  });
});

describe("a crown under the cards that stand on it", () => {
  takeLook({ ...NO_UPGRADES, alphaFoliage: 2 });
  const { vertexShader, fragmentShader } = shaderOf(sceneryMaterial);
  takeLook(NO_UPGRADES);
  const covered = worksOut(/vCovered = ([^;]+);/.exec(vertexShader)![1], "away", "uLeafReach");
  const reach = ({ full, last }: { full: number; last: number }, thin: number) => ({ x: full, y: last, z: thin });

  it("is deeper the more of it they cover, and as light as ever where there are none", () => {
    for (const strength of [1, 2] as const) {
      const { full, last } = REACH[strength];
      expect(covered(full * 0.8, reach(REACH[strength], 1))).toBeCloseTo(1);
      expect(covered(last, reach(REACH[strength], 1))).toBe(0);
      expect(covered(3, reach(REACH[strength], 0))).toBe(0);
      for (let away = full; away < last; away++) {
        // Fewer cards are larger, so that they cover more than their number says.
        const share = shareAt(away, { ...REACH[strength], thin: 0.7 });
        expect(covered(away, reach(REACH[strength], 0.7)), `${away}`).toBeGreaterThanOrEqual(share - 1e-6);
      }
    }
    expect(fragmentShader).toContain("* mix( 1.0, 0.8000, vCovered );");
  });

  it("is light until they have come out", () => {
    expect(coatUniforms.uLeafReach.value.z).toBe(0);
  });
});

describe("a leaf in the shade", () => {
  const hueOf = (color: THREE.Color) => color.getHSL({ h: 0, s: 0, l: 0 }, THREE.LinearSRGBColorSpace);

  it("is deeper in its own hue: pink stays pink", () => {
    for (const tint of ["#ffb5d2", "#ff9fcc", "#cdb8ff", "#ffcc8f", "#74d6c4", "#9fe3a8"]) {
      const color = new THREE.Color(tint);
      const [before, after] = [hueOf(color), hueOf(deepened(color, 0.6))];
      const turned = Math.abs(((after.h - before.h + 1.5) % 1) - 0.5);
      expect(turned, tint).toBeLessThan(0.035);
      const [paler, deeper] = [color, deepened(color, 0.6)].map(({ r, g, b }) => Math.min(r, g, b) / Math.max(r, g, b));
      expect(deeper, tint).toBeLessThan(paler * 0.8);
    }
  });

  it("is as light to the eye as before: only the light makes it darker", () => {
    for (const tint of ["#ffb5d2", "#cdb8ff", "#3f9a45", "#74d6c4"]) {
      const color = new THREE.Color(tint);
      expect(lightness(deepened(color, 0.6))).toBeCloseTo(lightness(color), 3);
    }
  });

  it("changes little where a color is deep already, and not at all in the sun", () => {
    const [deep, pale] = [new THREE.Color("#1f8a3a"), new THREE.Color("#ffb5d2")];
    const changed = (color: THREE.Color, by: number) => {
      const made = deepened(color, by);
      return Math.max(...CHANNELS.map((channel) => Math.abs(made[channel] - color[channel]) / Math.max(color.r, color.g, color.b)));
    };
    expect(changed(deep, 0.6)).toBeLessThan(0.05);
    expect(changed(pale, 0.6)).toBeGreaterThan(0.1);
    expect(changed(pale, 0)).toBeLessThan(1e-6);
  });

  it("keeps the blue the sky and the snow light it with, but not the green the grass throws up", () => {
    const keeps = worksOut(given(LEAF_LIGHT, "keeps"), "irradiance");
    const kept = (hex: string) => keeps(partsOf(new THREE.Color(hex)));
    for (const sky of ["#d3e4ff", "#c5d9f4", "#dbe9ff"]) expect(kept(sky), sky).toBeGreaterThan(0.9);
    for (const ground of ["#b9e6a0", "#a3cf8d", "#e8cd8c", "#f0c988", "#ead2a9"]) expect(kept(ground), ground).toBeLessThan(0.5);
  });

  it("is told from one in the sun by how much of its light is the sun's, so that it is the same at noon and in the evening", () => {
    const shaded = worksOut(given(LEAF_LIGHT, "shaded"), "sun", "allRound");
    expect(shaded(0, 0.4)).toBe(1);
    expect(shaded(0, 0.05)).toBe(1);
    expect(shaded(0.7, 0.4)).toBeLessThan(0.05);
    expect(shaded(0.07, 0.04)).toBeCloseTo(shaded(0.7, 0.4), 2);
  });
});

describe("leaves that are nearly white", () => {
  const softened = (tone: number, hex: string) => {
    const color = partsOf(new THREE.Color(hex));
    const pale = worksOut(given(LEAF_LIGHT_PARTS, "pale"), "color")(color);
    return worksOut(returned(LEAF_LIGHT_PARTS, "softened"), "tone", "pale")(tone, pale);
  };

  it("show less of a difference between light and dark leaves, which on white would look like crumpled paper", () => {
    for (const white of ["#ffffff", "#f4f4f4", "#b9b9b9"]) {
      expect(softened(0.6, white), white).toBeGreaterThan(0.75);
      expect(softened(1.2, white), white).toBeLessThan(1.13);
      expect(softened(1, white)).toBeCloseTo(1);
    }
    for (const tint of ["#ffb5d2", "#cdb8ff", "#bfe3ff", "#3f9a45"]) expect(softened(0.6, tint), tint).toBeCloseTo(0.6, 1);
  });

  it("do so on the cards and on the crown under them", () => {
    takeLook({ ...NO_UPGRADES, alphaFoliage: 2 });
    expect(shaderOf(sceneryMaterial).fragmentShader).toContain("tone = softened( tone, diffuseColor.rgb );");
    expect(shaderOf(leafMaterial).fragmentShader).toContain("float leafTone = softened( ");
  });
});
