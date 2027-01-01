import * as THREE from "three";
import { afterEach, describe, expect, it } from "vitest";
import { NO_UPGRADES } from "@/game/config/graphics";
import { given, returned, worksOut } from "@/test/glsl";
import { takeLook, type Shader } from "../lib/look";
import { sceneryMaterial, swaying } from "../lib/materials";
import { SURFACES } from "../lib/surfaces";
import { GROWS, REACH, SHADE, shareAt } from "./grove";
import { cardGeometry, leafMaterial, leafShadeMaterial, leafUniforms, pictureTexture, shadeUniforms, TURNED } from "./leafCards";
import { CUT } from "./leafPicture";
import { RUN } from "./leafPoints";

afterEach(() => {
  takeLook(NO_UPGRADES);
});

const shaderOf = (material: THREE.Material, { vertexShader, fragmentShader }: { vertexShader: string; fragmentShader: string } = THREE.ShaderLib.lambert): Shader => {
  const shader = { uniforms: {}, vertexShader, fragmentShader } as Shader;
  material.onBeforeCompile(shader, null as never);
  return shader;
};
const drawn = shaderOf(leafMaterial);
const dark = shaderOf(leafShadeMaterial, THREE.ShaderLib.depth);

describe("a card of leaves", () => {
  it("is drawn or cut away dot by dot, with soft edges and never see-through", () => {
    expect(leafMaterial.alphaTest).toBe(CUT);
    expect(CUT).toBeGreaterThanOrEqual(0.35);
    expect(CUT).toBeLessThanOrEqual(0.5);
    expect(leafMaterial.alphaToCoverage).toBe(true);
    expect(leafMaterial.transparent).toBe(false);
    expect(leafMaterial.side).toBe(THREE.DoubleSide);
  });

  it("leaves the picture itself whole behind its soft edges", () => {
    expect([leafMaterial.blending, leafMaterial.blendSrc, leafMaterial.blendDst]).toEqual([THREE.CustomBlending, THREE.OneFactor, THREE.ZeroFactor]);
    expect([leafMaterial.blendSrcAlpha, leafMaterial.blendDstAlpha]).toEqual([THREE.OneFactor, THREE.OneMinusSrcAlphaFactor]);
  });

  it("is one triangle, drawn over and over, with a line of the list for every run of them", () => {
    const geometry = cardGeometry(new Float32Array(20));
    expect(geometry.attributes.position.count).toBe(3);
    expect(geometry.index).toBeNull();
    const run = geometry.attributes.run as THREE.InstancedBufferAttribute;
    expect(run.isInstancedBufferAttribute).toBe(true);
    expect(run.meshPerAttribute).toBe(RUN);
    expect(run.count).toBe(10);
    expect(geometry.instanceCount).toBe(0);
    expect(drawn.vertexShader).toContain(`gl_InstanceID % ${RUN}`);
    expect(geometry.attributes.made.getX(2)).toBe(SURFACES.indexOf("leaf"));
  });

  it("is lit by the way it leans, which is that of the crown under it, and says so itself", () => {
    // three lights anything without normals like that, but nobody reading the shader would know.
    expect(leafMaterial.flatShading).toBe(true);
    expect(cardGeometry(new Float32Array(20)).attributes.normal).toBeUndefined();
    expect(drawn.vertexShader).toContain("#include <beginnormal_vertex>");
    expect(drawn.vertexShader).toContain("vec3 leafCorner = vec3( spread, - dot( spread, leafWay.xy )");
  });

  it("moves in the wind and parts for Milo by the very same text as its tree", () => {
    expect(shaderOf(sceneryMaterial).vertexShader).toContain(swaying("transformed", "traits.y", "instanceMatrix"));
    for (const { vertexShader } of [drawn, dark]) expect(vertexShader).toContain(swaying("leafAt", "leafSway", "stands"));
  });

  it("melts away in front of the camera as its crown does", () => {
    for (const { fragmentShader } of [drawn, shaderOf(sceneryMaterial)]) expect(fragmentShader).toContain("uFocusRadius");
  });

  it("melts away before the camera a little sooner than the crown it stands on, whose edge it would else keep", () => {
    const depth = (shader: Shader) => worksOut(given(shader.fragmentShader, "depth"), "vViewPosition")({ z: 6 });
    takeLook({ ...NO_UPGRADES, alphaFoliage: 2 });
    expect(depth(shaderOf(sceneryMaterial))).toBe(6);
    expect(depth(shaderOf(leafMaterial))).toBeLessThan(5.5);
    expect(depth(shaderOf(leafMaterial))).toBeGreaterThan(4.5);
  });

  it("has its own leaves only, not those painted on the crowns as well", () => {
    takeLook({ ...NO_UPGRADES, alphaFoliage: 2 });
    const { fragmentShader } = shaderOf(leafMaterial);
    expect(fragmentShader).not.toContain("uLeafCoat");
    expect(fragmentShader.split("vec3 deepened(").length).toBe(2);
  });
});

describe("how leaves grow with the distance", () => {
  const vector = ({ full, last, thin }: { full: number; last: number; thin: number }) => ({ x: full, y: last, z: thin });
  const share = worksOut(returned(drawn.vertexShader, "shareOf"), "away", "uReach");
  const ends = worksOut(returned(drawn.vertexShader, "ends"), "away", "uReach");
  const grown = worksOut(returned(drawn.vertexShader, "grownAt"), "share", "rank");
  const larger = worksOut(returned(drawn.vertexShader, "largerAt"), "share");

  it("is told to the shader and to the list by the same measure", () => {
    for (const reach of [REACH[1], REACH[2], SHADE, { ...REACH[2], thin: 0.4 }]) {
      for (let away = 0; away < 50; away += 0.7) expect(share(away, vector(reach)) * ends(away, vector(reach))).toBeCloseTo(shareAt(away, reach), 3);
    }
    expect(leafUniforms.uReach).not.toBe(shadeUniforms.uReach);
    expect(leafUniforms.uCards).toBe(shadeUniforms.uCards);
  });

  it("starts with nothing and ends with all of it, card after card", () => {
    expect(grown(0, 0.001)).toBe(0);
    expect(grown(1, 1)).toBeCloseTo(1, 3);
    for (let rank = 0; rank < 1; rank += 0.05) {
      let before = 0;
      for (let part = 0; part <= 1; part += 0.01) {
        const now = grown(part, rank);
        expect(now).toBeGreaterThanOrEqual(before);
        expect(now - before).toBeLessThan(0.1);
        // Whoever is not on the list has not begun to grow.
        if (rank >= part * (1 + GROWS)) expect(now).toBeLessThan(1e-9);
        before = now;
      }
    }
  });

  it("makes few leaves a little larger, and no more than half as large again", () => {
    expect(larger(1)).toBeCloseTo(1);
    expect(larger(0.4)).toBeGreaterThan(1.15);
    expect(larger(0.01)).toBeCloseTo(1.5);
  });

  it("does not make a crown wider than about a leaf: 25 centimeters, but for the tips of a few", () => {
    const [ball, size, out] = [1.5, 0.5 * 1.05, 0.08];
    let widest = 0;
    for (let facing = -1; facing <= 1; facing += 0.01) {
      const t = Math.min(1, Math.max(0, (facing - TURNED.gone) / (TURNED.whole - TURNED.gone)));
      const reach = (size / Math.sqrt(3)) * t * t * (3 - 2 * t);
      if (reach > 0) widest = Math.max(widest, (ball + out) * Math.sqrt(1 - facing * facing) + reach - ball);
    }
    expect(widest).toBeLessThan(0.3);
    expect(drawn.vertexShader).toContain(`leafSize *= smoothstep( ${TURNED.gone.toFixed(4)}, ${TURNED.whole.toFixed(4)}, facing );`);
  });
});

describe("the shadow of the leaves", () => {
  it("is cut out by the same picture at the same cut", () => {
    expect(dark.fragmentShader).toContain(`texture2D( uLeafCards, vLeaf ).g < ${CUT.toFixed(4)} ) discard`);
    expect(dark.uniforms.uLeafCards).toBe(drawn.uniforms.uLeafCards);
  });

  it("is that of cards that face the sun, pushed away from it so that it does not fall on the leaves beside them", () => {
    expect(dark.vertexShader.startsWith("#define SUN_SEES")).toBe(true);
    expect(drawn.vertexShader).not.toContain("#define SUN_SEES");
    expect(given(dark.vertexShader, "facing")).toBe("leafWay.z");
    expect(dark.vertexShader).toMatch(/#ifdef SUN_SEES\s+\/\/[^\n]*\n\s+vec3 leafCorner = vec3\( spread \* step\( facing, 0\.7 \), -0\.6/);
  });
});

describe("the pictures of leaves on the graphics card", () => {
  it("come in all their sizes, the painted leaves without end", () => {
    const levels = [4, 2, 1].map((width) => ({ data: new Uint8Array(width * width), width, height: width }));
    const [coat, cards] = [pictureTexture(levels, THREE.RedFormat, true), pictureTexture(levels, THREE.RedFormat, false)];
    expect(coat.mipmaps!.length).toBe(3);
    expect(coat.generateMipmaps).toBe(false);
    expect(coat.minFilter).toBe(THREE.LinearMipmapLinearFilter);
    expect(coat.unpackAlignment).toBe(1);
    expect(coat.wrapS).toBe(THREE.RepeatWrapping);
    expect(cards.wrapT).toBe(THREE.ClampToEdgeWrapping);
  });
});
