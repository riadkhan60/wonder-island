import * as THREE from "three";
import { afterEach, describe, expect, it } from "vitest";
import type { Shader } from "../lib/look";
import { withSunHere } from "./sunHere";

const shader = (): Shader => ({ uniforms: {}, vertexShader: THREE.ShaderLib.lambert.vertexShader, fragmentShader: THREE.ShaderLib.lambert.fragmentShader }) as unknown as Shader;
const LIGHTS = THREE.ShaderChunk.lights_fragment_begin;
const times = (text: string, what: string) => text.split(what).length - 1;

afterEach(() => {
  THREE.ShaderChunk.lights_fragment_begin = LIGHTS;
});

describe("how much of the sun reaches what is drawn", () => {
  it("is kept under a name, just as three works it out, and the light is made darker by it as before", () => {
    const one = shader();
    withSunHere(one);
    const kept = /sunHere = (\( directLight\.visible && receiveShadow \) \? getShadow\( directionalShadowMap\[ i \],[^;]*: 1\.0);\s*directLight\.color \*= sunHere;/.exec(one.fragmentShader);
    expect(kept).not.toBeNull();
    // Put back in its place, everything is as three wrote it: no other light is touched.
    const back = one.fragmentShader.replace(kept![0], () => `directLight.color *= ${kept![1]};`).replace("\nfloat sunHere = 1.0;", "");
    expect(back).toBe(shader().fragmentShader.replace("#include <lights_fragment_begin>", () => LIGHTS));
    expect(one.vertexShader).toBe(shader().vertexShader);
  });

  it("is all of it where nothing throws a shadow, as the number is there whether or not anybody asks", () => {
    const one = shader();
    withSunHere(one);
    expect(one.fragmentShader).toContain("#include <shadowmap_pars_fragment>\nfloat sunHere = 1.0;\n");
  });

  it("may be asked in another way, and by whoever is the first to want it: the second takes what is there", () => {
    const one = shader();
    withSunHere(one, "askedOtherwise( 3.0 )", "sunHere * 0.5");
    const { fragmentShader } = one;
    expect(fragmentShader).toMatch(/sunHere = askedOtherwise\( 3\.0 \);\s*directLight\.color \*= sunHere \* 0\.5;/);
    withSunHere(one);
    expect(one.fragmentShader).toBe(fragmentShader);
    expect(times(fragmentShader, "float sunHere")).toBe(1);
  });

  it("is missed aloud when three asks for it in other words, or no longer once", () => {
    THREE.ShaderChunk.lights_fragment_begin = LIGHTS.replace("directionalLightShadow.shadowRadius, ", "");
    expect(() => withSunHere(shader())).toThrow("sun");
    THREE.ShaderChunk.lights_fragment_begin = LIGHTS + LIGHTS;
    expect(() => withSunHere(shader())).toThrow("sun");
  });
});
