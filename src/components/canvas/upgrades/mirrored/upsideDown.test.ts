/** The island once more, upside down under the water: where it hangs, how it is lit, and how it fades. */
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { SUN } from "@/game/world/light";
import { given, worksOut } from "@/test/glsl";
import { FOREST_LOOK } from "../../worlds/forest/look";
import { FADES, upsideDown, upsideDownMaterial } from "./upsideDown";

const material = upsideDownMaterial(FOREST_LOOK.light, 0.5);
const { vertexShader, fragmentShader, uniforms } = material;

describe("the island upside down", () => {
  it("hangs as deep under the water as it stands high over it, and meets itself at the water", () => {
    const turned = (y: number) => new THREE.Vector3(3, y, -8).applyMatrix4(upsideDown(0.5)).toArray();
    expect(turned(4.5)).toEqual([3, -3.5, -8]);
    expect(turned(0.5)).toEqual([3, 0.5, -8]);
  });

  it("has nothing in it of what lies under the water", () => {
    expect(vertexShader).toContain("vAbove = real.y - uSea;");
    expect(fragmentShader).toContain("if ( vAbove < 0.0 ) discard;");
    expect(uniforms.uSea.value).toBe(0.5);
  });

  it("is lit by the light of the island: like the real thing in the sun, and not black on the side one looks at from below", () => {
    const { light } = FOREST_LOOK;
    const card = worksOut(given(vertexShader, "light").replace("dot( facing, uToSun )", "sunny").replace("facing.y", "up"), "uSkyLight", "uGroundLight", "uSunLight", "sunny", "up", "RECIPROCAL_PI");
    const works = (up: number, sunny: number, part: "r" | "g" | "b") => card(uniforms.uSkyLight.value[part], uniforms.uGroundLight.value[part], uniforms.uSunLight.value[part], sunny, up, 1 / Math.PI);
    const strong = Math.hypot(SUN.x, SUN.y, SUN.z);
    for (const part of ["r", "g", "b"] as const) {
      // What three's own Lambert material makes of a white roof that faces the sky and one that faces the sun.
      const [sky, ground, sun] = [new THREE.Color(light.skyBounce)[part] * light.bounceStrength, new THREE.Color(light.groundBounce)[part] * light.bounceStrength, new THREE.Color(light.sun)[part] * light.sunStrength];
      expect(works(SUN.y / strong, 1, part)).toBeCloseTo((ground + (sky - ground) * (0.5 * (SUN.y / strong) + 0.5) + sun) / Math.PI, 6);
      const below = works(-1, 0, part);
      expect(below).toBeGreaterThan(works(1, 1, part) * 0.25);
      expect(below).toBeLessThan(works(1, 1, part) * 0.7);
    }
    expect(new THREE.Vector3().copy(uniforms.uToSun.value).length()).toBeCloseTo(1, 9);
  });

  it("lets a lamp shine as bright by itself as it is", () => {
    // The fourth part of a corner's colour says how much of the light falls on it: none on what shines.
    expect(vertexShader).toContain("color.rgb * mix( vec3( 1.0 ), light, color.a )");
  });

  it("fades into the sky far off, and is as thin there as it is dark", () => {
    const whole = worksOut(given(fragmentShader, "whole"), "vFar");
    expect(whole(20)).toBe(1);
    expect(whole(FADES.from)).toBe(1);
    expect(whole((FADES.from + FADES.to) / 2)).toBeCloseTo(0.5, 6);
    expect(whole(FADES.to)).toBe(0);
    expect(fragmentShader).toContain("gl_FragColor = vec4( vPaint.rgb * whole, whole );");
  });

  it("shows just as many dots of a thing as there is of it, when that comes or goes", () => {
    const [, left, right] = /if \( (.+) >= (.+) \) discard;/.exec(fragmentShader)!;
    const noise = worksOut(left.replace(/fract\( ([^()]+|.+) \)$/, "fract( $1 )").replace(/dot\( gl_FragCoord\.xy, vec2\( ([\d.]+), ([\d.]+) \) \)/, "( x * $1 + y * $2 )"), "x", "y", "fract");
    const fract = ((value: number) => value - Math.floor(value)) as never;
    expect(right).toBe("vPaint.a");
    for (const there of [0, 0.25, 0.6, 1]) {
      let shown = 0;
      for (let x = 0; x < 64; x++) for (let y = 0; y < 64; y++) if (noise(x + 0.5, y + 0.5, fract) < there) shown++;
      expect(Math.abs(shown / 4096 - there)).toBeLessThan(0.03);
    }
  });

  it("can be seen from both sides, and is left as it is worked out: the water fits it to the screen", () => {
    expect(material.side).toBe(THREE.DoubleSide);
    expect(material.toneMapped).toBe(false);
    expect(material.transparent).toBe(false);
  });
});
