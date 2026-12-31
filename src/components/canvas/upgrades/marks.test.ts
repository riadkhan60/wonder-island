import * as THREE from "three";
import { describe, expect, it } from "vitest";
import type { Shader } from "../lib/look";
import { SURFACE_ROOM, SURFACES } from "../lib/surfaces";
import { after, isMade, withMarks } from "./marks";

const shader = (): Shader => ({ uniforms: {}, vertexShader: THREE.ShaderLib.lambert.vertexShader, fragmentShader: THREE.ShaderLib.lambert.fragmentShader }) as unknown as Shader;
const times = (text: string, what: string) => text.split(what).length - 1;

describe("a piece that is put into a shader", () => {
  it("stands right after the place it is for, and nothing else is touched", () => {
    const one = shader();
    const before = one.fragmentShader;
    after(one, "fragmentShader", "#include <color_fragment>", "diffuseColor.r = 1.0;");
    expect(one.fragmentShader).toBe(before.replace("#include <color_fragment>", "#include <color_fragment>\ndiffuseColor.r = 1.0;"));
    expect(one.vertexShader).toBe(shader().vertexShader);
  });

  it("may hold a dollar sign without being taken for something else", () => {
    const one = shader();
    after(one, "fragmentShader", "#include <color_fragment>", "// $& and $1");
    expect(one.fragmentShader).toContain("#include <color_fragment>\n// $& and $1\n");
  });

  it("is missed aloud when its place is not there, as after a new version of three", () => {
    expect(() => after(shader(), "vertexShader", "#include <gone_vertex>", "x")).toThrow("#include <gone_vertex>");
  });
});

describe("what a shader is told about what it draws", () => {
  it("is the surface each corner carries, as it is and not half way to the next one", () => {
    const one = shader();
    withMarks(one);
    expect(one.vertexShader).toMatch(/attribute vec4 made;\s*flat varying float vMade;/);
    // Anything may be written beside it, in steps of as many surfaces as there is room for.
    expect(one.vertexShader).toContain(`vMade = mod( made.x, ${SURFACE_ROOM}.0 );`);
    expect(one.fragmentShader).toMatch(/flat varying float vMade;/);
  });

  it("is said once, however many upgrades ask for it", () => {
    const one = shader();
    withMarks(one);
    const [vertex, fragment] = [one.vertexShader, one.fragmentShader];
    withMarks(one);
    expect([one.vertexShader, one.fragmentShader]).toEqual([vertex, fragment]);
    expect(times(vertex, "flat varying float vMade;")).toBe(1);
  });
});

describe("the question what something is made of", () => {
  it("is asked with the number each surface has, and holds for each of those named and for no other", () => {
    const asked = isMade("bark", "wood");
    const holds = new Function("vMade", "abs", `return ${asked};`) as (made: number, abs: (x: number) => number) => boolean;
    SURFACES.forEach((name, number) => expect(holds(number, Math.abs), name).toBe(name === "bark" || name === "wood"));
  });
});
