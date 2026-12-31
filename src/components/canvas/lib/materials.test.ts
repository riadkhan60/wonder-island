import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { worksOut } from "@/test/glsl";
import { addSeeThrough, blobSize, coatsMaterial, COATS_ORDER, feltBy, givesWay, LENS, nearLens, newProp, NOWHERE, partOf, PARTS, propMaterial, roadMaterial, sceneryMaterial, seeThroughWindow, sharedUniforms, solidMaterial, TOUCHED } from "./materials";

describe("the soft shadow under something off the ground", () => {
  it("is its full size on the ground, and grows steadily smaller the higher up it is, to a little over half its size four metres up and no smaller", () => {
    expect(blobSize(0)).toBe(1);
    expect(blobSize(-0.5)).toBe(1);
    let last = 1;
    for (let height = 0.25; height <= 4; height += 0.25) {
      const size = blobSize(height);
      expect(size, `${height} m up`).toBeLessThan(last);
      last = size;
    }
    expect(blobSize(4)).toBeCloseTo(0.55, 9);
    expect(blobSize(12)).toBeCloseTo(0.55, 9);
  });
});

describe("the soft shadow that all characters share", () => {
  it("takes its color from the island they are on and from nobody else: whoever wants it otherwise has one of their own", () => {
    const folder = join(process.cwd(), "src/components/canvas");
    const files = readdirSync(folder, { recursive: true }).map(String).filter((name) => /(?<!\.test)\.tsx?$/.test(name));
    expect(files.length).toBeGreaterThan(300);
    const changed = files.filter((name) => /getBlobShadowMaterial\(\)\s*\.(?!clone)/.test(readFileSync(join(folder, name), "utf8")));
    expect(changed).toEqual([]);
  });
});

describe("what roads and paint on the ground are drawn with", () => {
  it("is the ground's own coloured material, pulled a hair nearer the eye so that from far off it is the road that shows", () => {
    expect(roadMaterial).toBeDefined();
    expect(roadMaterial).not.toBe(solidMaterial);
    expect(roadMaterial.type).toBe(solidMaterial.type);
    expect(roadMaterial.vertexColors).toBe(true);
    expect(roadMaterial.transparent).toBe(false);
    expect(roadMaterial.polygonOffset).toBe(true);
    expect(roadMaterial.polygonOffsetFactor).toBeLessThan(0);
    expect(roadMaterial.polygonOffsetUnits).toBeLessThan(0);
    expect(solidMaterial.polygonOffset).toBe(false);
  });
});

describe("what many thin coats of paint in one piece are drawn with", () => {
  it("is the roads' material, but leaves no depth behind, so that the last coat laid shows however far off it is", () => {
    expect(coatsMaterial.type).toBe(roadMaterial.type);
    expect(coatsMaterial.vertexColors).toBe(true);
    expect(coatsMaterial.transparent).toBe(false);
    expect(coatsMaterial.polygonOffset).toBe(true);
    expect(coatsMaterial.polygonOffsetFactor).toBe(roadMaterial.polygonOffsetFactor);
    expect(coatsMaterial.depthWrite).toBe(false);
    // What stands in front of it still hides it.
    expect(coatsMaterial.depthTest).toBe(true);
    expect(roadMaterial.depthWrite).toBe(true);
  });

  it("is drawn after the ground it lies on", () => {
    expect(COATS_ORDER).toBeGreaterThan(0);
    expect(COATS_ORDER).toBeLessThan(1000);
  });
});

describe("the window kept clear round Milo", () => {
  /** How clear it is so far before the lens and so many pixels from him, who is 10 m off, with a window of 100 pixels. */
  const clear = worksOut(seeThroughWindow("depth", "apart", "100.0", "10.0"), "depth", "apart");

  it("is as wide as it is set beside him and beyond, and wider the nearer the lens a crown is, so that the star he is after shows too", () => {
    for (const depth of [10, 14]) {
      expect(clear(depth, 45), `${depth} m`).toBe(1);
      expect(clear(depth, 100), `${depth} m`).toBe(0);
    }
    expect(clear(5, 74)).toBe(1);
    expect(clear(5, 100)).toBeGreaterThan(0.5);
    expect(clear(5, 151)).toBe(0);
    expect(clear(3, 200)).toBe(0);
  });

  it("is the same whatever something is made of", () => {
    const shader = { ...THREE.ShaderLib.lambert, uniforms: {} } as unknown as Parameters<THREE.Material["onBeforeCompile"]>[0];
    addSeeThrough(shader);
    expect(shader.fragmentShader).toContain(`float window = ${seeThroughWindow("depth")};`);
    expect(readFileSync(join(process.cwd(), "src/components/canvas/worlds/funfair/glow.ts"), "utf8")).toContain('float window = ${seeThroughWindow("vSeeDepth")};');
  });
});

describe("what stands right before the lens", () => {
  /** How much of something so many metres before the lens is drawn. */
  const drawnBy = ([gone, whole]: readonly [number, number]) => worksOut(nearLens("depth").replace("uLens.x", `${gone}`).replace("uLens.y", `${whole}`), "depth");
  const drawn = drawnBy(LENS.free);

  it("is gone where it would fill the picture, and whole before anything a game is played with stands", () => {
    for (const depth of [0.3, 1.5, 2.5]) expect(drawn(depth), `${depth} m`).toBe(0);
    for (const depth of [3.5, 4.2, 9.5, 200]) expect(drawn(depth), `${depth} m`).toBe(1);
  });

  it("is drawn in dots over a short way only, so that a tree beside the camera has a soft rim and is no cloud of dots", () => {
    const dotted = Array.from({ length: 400 }, (_, i) => i / 100).filter((depth) => drawn(depth) > 0 && drawn(depth) < 1);
    expect(dotted.length).toBeGreaterThan(40);
    expect(dotted.length).toBeLessThan(90);
  });

  it("is whole in a picture that is made for a game, the edge of an awning over the camera too, and only what the lens would touch is left out", () => {
    const made = drawnBy(LENS.made);
    for (const depth of [1.1, 2.6, 3, 9.5]) expect(made(depth), `${depth} m`).toBe(1);
    for (const depth of [0.1, 0.5]) expect(made(depth), `${depth} m`).toBe(0);
  });

  it("melts by the same measure whatever it is made of", () => {
    const shader = { ...THREE.ShaderLib.lambert, uniforms: {} } as unknown as Parameters<THREE.Material["onBeforeCompile"]>[0];
    addSeeThrough(shader);
    expect(shader.fragmentShader).toContain(`float visible = ${nearLens("depth")};`);
    expect(shader.fragmentShader).toContain("uniform vec2 uLens;");
    expect(shader.uniforms.uLens).toBe(sharedUniforms.uLens);
    // Until the camera says otherwise a child walks about.
    expect(sharedUniforms.uLens.value.toArray()).toEqual([...LENS.free]);
  });
});

describe("what steps aside when it comes between the camera and Milo", () => {
  it("tells how high each thing of a batch stands from where the batch has put it, as it does for one of many the same", () => {
    const { vertexShader, fragmentShader } = THREE.ShaderLib.lambert;
    const shader = { uniforms: {}, vertexShader, fragmentShader } as Parameters<THREE.Material["onBeforeCompile"]>[0];
    propMaterial.onBeforeCompile(shader, null as unknown as THREE.WebGLRenderer);
    const height = shader.vertexShader.indexOf("vec4 seeWorld");
    expect(height).toBeGreaterThan(-1);
    for (const [when, by] of [["USE_BATCHING", "batchingMatrix"], ["USE_INSTANCING", "instanceMatrix"]]) {
      // Once each: twice over, it would be taken to stand somewhere else.
      expect(shader.vertexShader.slice(height).match(new RegExp(`#ifdef ${when}\\s+seeWorld = ${by} \\* seeWorld;\\s+#endif`, "g")), when).toHaveLength(1);
    }
    // By then the batch's own shader has looked up where it is.
    const placed = vertexShader.indexOf("#include <batching_vertex>");
    expect(placed).toBeGreaterThan(-1);
    expect(shader.vertexShader.indexOf("#include <batching_vertex>")).toBeLessThan(height);
  });
});

describe("plants that part for Milo", () => {
  /** How strongly a corner is moved that is so far from him, so high over his feet. */
  const felt = (apart: number, high: number) => worksOut(feltBy("apart", `(${high.toFixed(3)})`), "apart")(apart);
  const gives = worksOut(givesWay("sway"), "sway");

  it("give way most right beside him and not at all from a metre and a third on", () => {
    expect(felt(0, 0.5)).toBe(1);
    let last = 1;
    for (let apart = 0.45; apart <= 1.3; apart += 0.05) {
      expect(felt(apart, 0.5)).toBeLessThan(last);
      last = felt(apart, 0.5);
    }
    for (const apart of [1.3, 2, 40]) expect(felt(apart, 0.5)).toBe(0);
  });

  it("feel him from his feet to his ears: a crown over his head keeps still, and so does what grows below a deck he stands on", () => {
    for (const high of [0, 0.5, 1, 1.5]) expect(felt(0.2, high), `${high} m up`).toBe(1);
    for (const high of [2.4, 5, -0.5, -NOWHERE]) expect(felt(0.2, high), `${high} m up`).toBe(0);
  });

  it("move a hand's breadth or two where the wind moves them a finger's, and stay put where the wind does not reach", () => {
    expect(gives(0)).toBe(0);
    expect(gives(0.05)).toBeGreaterThan(0.2);
    expect(gives(0.3)).toBe(PARTS.most);
  });

  it("ask about Milo only near him, and with the one place that all plants share", () => {
    const { vertexShader, fragmentShader } = THREE.ShaderLib.lambert;
    const shader = { uniforms: {}, vertexShader, fragmentShader } as Parameters<THREE.Material["onBeforeCompile"]>[0];
    sceneryMaterial.onBeforeCompile(shader, null as unknown as THREE.WebGLRenderer);
    expect(shader.uniforms.uMilo).toBe(sharedUniforms.uMilo);
    expect(shader.vertexShader).toContain(`if ( traits.y > 0.0 && distance( instanceMatrix[ 3 ].xz, uMilo.xz ) < ${PARTS.far.toFixed(3)} )`);
    // Nobody is anywhere until an island says so.
    expect(sharedUniforms.uMilo.value.y).toBe(NOWHERE);
  });
});

describe("what swells as Milo bumps into it", () => {
  it("does so as a whole, and what stands beside it is left alone", () => {
    const part = worksOut(partOf("apart", "(2.0)"), "apart");
    for (const apart of [0, 1, 2]) expect(part(apart)).toBe(1);
    expect(part(2.2)).toBeLessThan(0.5);
    for (const apart of [2.4, 3, 90]) expect(part(apart)).toBe(0);
  });

  it("is worked out in every prop and every plant, from the one place they all share, and only while something swells", () => {
    for (const material of [propMaterial, sceneryMaterial]) {
      const { vertexShader, fragmentShader } = THREE.ShaderLib.lambert;
      const shader = { uniforms: {}, vertexShader, fragmentShader } as Parameters<THREE.Material["onBeforeCompile"]>[0];
      material.onBeforeCompile(shader, null as unknown as THREE.WebGLRenderer);
      expect(shader.uniforms.uTouched).toBe(sharedUniforms.uTouched);
      expect(shader.uniforms.uSwells).toBe(sharedUniforms.uSwells);
      expect(shader.vertexShader).toContain("if ( uSwells[ i ] > 0.0 )");
    }
    expect([...sharedUniforms.uSwells.value]).toEqual(Array(TOUCHED).fill(0));
  });
});

describe("a prop with a look of its own", () => {
  it("melts away before Milo as every other does, with the same program, and leaves the others as they are", () => {
    const clouds = newProp("clouds", { emissive: "#7f93c4", emissiveIntensity: 0.35 });
    expect(clouds.name).toBe("clouds");
    expect(clouds.emissive.getHexString()).toBe("7f93c4");
    expect(clouds.emissiveIntensity).toBe(0.35);
    expect(clouds.vertexColors).toBe(true);
    const shaderOf = (material: THREE.Material) => {
      const { vertexShader, fragmentShader } = THREE.ShaderLib.lambert;
      const shader = { uniforms: {}, vertexShader, fragmentShader } as unknown as Parameters<THREE.Material["onBeforeCompile"]>[0];
      material.onBeforeCompile(shader, null as never);
      return shader;
    };
    expect(shaderOf(clouds)).toEqual(shaderOf(propMaterial));
    expect(shaderOf(clouds).fragmentShader).toContain("uFocusRadius");
    expect(clouds.customProgramCacheKey()).toBe(propMaterial.customProgramCacheKey());
    expect(propMaterial.name).toBe("prop");
    expect(propMaterial.emissive.getHexString()).toBe("000000");
  });
});
