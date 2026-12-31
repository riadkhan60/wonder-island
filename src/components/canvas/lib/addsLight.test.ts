import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { ADDS_LIGHT } from "./addsLight";

const folder = join(process.cwd(), "src/components/canvas");
const files = readdirSync(folder, { recursive: true })
  .map((name) => String(name).replaceAll("\\", "/"))
  .filter((name) => /(?<!\.test)\.tsx?$/.test(name) && name !== "lib/addsLight.ts");

describe("light that is added to the picture", () => {
  it("does to the colors just what three's own way of adding does", () => {
    const state = readFileSync("node_modules/three/src/renderers/webgl/WebGLState.js", "utf8");
    // Of three's own: how much of the new color and of the old one, and then the same for the alpha.
    expect(state).toMatch(/case AdditiveBlending:\s*gl\.blendFuncSeparate\( gl\.SRC_ALPHA, gl\.ONE, gl\.ONE, gl\.ONE \);/);
    expect(ADDS_LIGHT).toMatchObject({ blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneFactor });
    const { blendEquation, blendEquationAlpha } = new THREE.MeshBasicMaterial(ADDS_LIGHT);
    expect([blendEquation, blendEquationAlpha ?? THREE.AddEquation]).toEqual([THREE.AddEquation, THREE.AddEquation]);
  });

  it("leaves the alpha of the picture as it was, which says how much the thing behind it shines", () => {
    expect(ADDS_LIGHT).toMatchObject({ blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor });
  });

  it("is had in this one way by all that adds its light: halos, sparks, beams and the stars of the sky", () => {
    const sources = files.map((name) => ({ name, source: readFileSync(join(folder, name), "utf8") }));
    expect(sources.filter(({ source }) => /AdditiveBlending/.test(source)).map(({ name }) => name)).toEqual([]);
    expect(sources.filter(({ source }) => /\.\.\.ADDS_LIGHT\b/.test(source)).length).toBeGreaterThanOrEqual(12);
  });
});
