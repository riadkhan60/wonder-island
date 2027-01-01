import * as THREE from "three";
import { afterEach, describe, expect, it } from "vitest";
import { given, worksOut } from "@/test/glsl";
import { SUN } from "@/game/world/light";
import { getSoapMaterial } from "../worlds/castle/soap";
import { getCityGlass } from "../worlds/city/glass";
import { makeBrookMaterial } from "../worlds/castle/Roadway";
import { getGlassMaterial } from "../lib/materials";
import { sharedUniforms } from "../lib/sharedUniforms";
import { growth, type AirNumbers } from "./airs";
import { airUniforms, GRAIN, hazePatch, layHaze, reachBetween, tellAir, WISPS } from "./hazeShader";
import { patches } from "./patches";

const PIECES = ["fog_pars_vertex", "fog_vertex", "fog_pars_fragment", "fog_fragment"] as const;
const chunks = () => Object.fromEntries(PIECES.map((name) => [name, THREE.ShaderChunk[name]])) as Record<(typeof PIECES)[number], string>;
const three = chunks();

/** The text that is left for the graphics chip once it is known what is defined. */
function left(text: string, defined: readonly string[]): string[] {
  const kept: string[] = [];
  const open: boolean[] = [];
  for (const line of text.split("\n").map((each) => each.trim())) {
    const asks = /^#if(n?)def (\w+)$/.exec(line);
    if (asks) open.push(defined.includes(asks[2]) !== (asks[1] === "n"));
    else if (line === "#else") open.push(!open.pop());
    else if (line === "#endif") open.pop();
    else if (line && open.every(Boolean)) kept.push(line);
  }
  return kept;
}

const NUMBERS: AirNumbers = {
  foot: { begins: 14, ahead: 25, most: 0.16 },
  race: { begins: 34, ahead: 45, most: 0.15 },
  thins: 0.4,
  up: 3.5,
  range: [60, 260],
  cool: [0.8, 0.95, 1.1],
  warm: [1, 1.02, 0.9],
  wisps: 0.7,
};

afterEach(() => layHaze(false));

describe("the haze in the shaders", () => {
  it("leaves every piece of three as it is for a plain fog, and all of them to the letter while the haze is off", () => {
    layHaze(true);
    const ours = chunks();
    for (const name of PIECES) {
      expect(ours[name], name).not.toBe(three[name]);
      expect(left(ours[name], ["USE_FOG"]), name).toEqual(left(three[name], ["USE_FOG"]));
      expect(left(ours[name], []), name).toEqual([]);
    }
    layHaze(false);
    expect(chunks()).toEqual(three);
  });

  it("reaches whatever has fog at all: three's own materials and the game's own shaders", () => {
    for (const [name, { uniforms }] of Object.entries(THREE.ShaderLib)) if ("fogColor" in uniforms) for (const each of Object.keys(airUniforms)) expect(uniforms, name).toHaveProperty(each);
    for (const material of [getSoapMaterial(), getCityGlass(), makeBrookMaterial(), getGlassMaterial()]) {
      expect(material.fog, material.name).toBe(true);
      // One and the same thing for all of them, though three copies what it is given: a change is told once.
      for (const [each, { value }] of Object.entries(airUniforms)) expect(material.uniforms[each].value, `${material.name} ${each}`).toBe(value);
    }
  });
});

/** Works out one line after the other as the shader does, for something `away` metres off along the ground and so high up, seen from so high up. */
function seen(numbers: AirNumbers, eye: number, high: number, away: number, race = 0, { lit = 0, left = 1, strength = 2 as 1 | 2 } = {}) {
  layHaze(true);
  tellAir(numbers, strength);
  reachBetween(numbers, race);
  const text = THREE.ShaderChunk.fog_fragment;
  const { x, y, z, w } = airUniforms.uAir.value;
  const vFromEye = Object.assign([away, high - eye, 0], { x: away, y: high - eye, z: 0 });
  const known: Record<string, unknown> = { uAir: { x, y, z, w }, uAirCool: { w: airUniforms.uAirCool.value.w }, cameraPosition: { x: 0, y: eye, z: 0 }, vFromEye, lit, left };
  // What the full version works out anew, it says once more without the "float".
  const said = (name: string) => (strength === 2 && new RegExp(`(?<!float )\\b${name} = ([^;]+);`).exec(text)?.[1]) || given(text, name);
  const line = (name: string) => (known[name] = worksOut(said(name), ...Object.keys(known))(...(Object.values(known) as number[])));
  const all = Object.fromEntries(["far", "over", "high", "low", "thick", "apart", "mean", "way", "grown", "veil"].map((name) => [name, line(name)])) as Record<"far" | "low" | "high" | "apart" | "mean" | "way" | "grown" | "veil", number>;
  // Nearer than where the haze begins the shader leaves all this out.
  const asked = worksOut(/float groundHaze = 0\.0;\s*\{\s*float far = [^;]+;\s*(?:\/\/[^\n]*\s*)*if \( ([^{]+) \) \{/.exec(text)![1], "far", "uAir")(all.far, known.uAir as number);
  return asked ? all : { ...all, veil: 0 };
}

/** How thick the haze is on the way from the eye to the thing, taken all together, the long way round: in ten thousand steps, with so much of it at every height. */
function marched({ foot: { begins }, thins, up }: AirNumbers, eye: number, high: number, away: number): number {
  const far = Math.hypot(away, high - eye);
  const steps = 10_000;
  let passed = 0;
  for (let i = 0; i < steps; i++) {
    const along = ((i + 0.5) / steps) * far;
    if (along > begins) passed += (Math.exp(-thins * (eye + ((high - eye) * along) / far - up)) * far) / steps;
  }
  return passed / (far - begins);
}

describe("how much haze there is before a thing", () => {
  it("is the same as if one had gone all the way from the eye to it in ten thousand steps", () => {
    for (const eye of [4, 6.9, 12, 30]) {
      for (const high of [3.5, 3.6, 5, 6.9, 7, 20]) {
        for (const away of [20, 39, 80, 200]) {
          const { mean, far, way, veil } = seen(NUMBERS, eye, high, away);
          expect(mean, `${eye} ${high} ${away}`).toBeCloseTo(marched(NUMBERS, eye, high, away), 3);
          expect(way).toBeCloseTo((far - 14) / 25, 10);
          expect(veil).toBeCloseTo(1 - Math.exp(-0.16 * growth(way) * mean), 10);
        }
      }
    }
  });

  it("is all but the same in the light version, which takes the whole way from the eye on: what it starts with is then the same all over the picture", () => {
    let most = 0;
    for (const eye of [4, 6.9, 12, 30]) {
      for (const high of [1.5, 3.5, 5, 6.9, 20]) {
        for (const away of [12, 20, 39, 80, 200]) {
          const [light, full] = ([1, 2] as const).map((strength) => seen(NUMBERS, eye, high, away, 0, { strength }).veil);
          most = Math.max(most, Math.abs(light - full));
          // None before it begins, and never more than where it is thickest.
          if (away === 12) expect(light).toBe(Math.hypot(12, high - eye) < 14 ? 0 : light);
          expect(light).toBeLessThanOrEqual(1 - Math.exp(-0.16 * growth((Math.hypot(away, high - eye) - 14) / 25)) + 1e-9);
        }
      }
    }
    expect(most).toBeLessThan(0.05);
    layHaze(true);
    const text = THREE.ShaderChunk.fog_fragment;
    expect(given(text, "low")).not.toContain("vFromEye");
    // The same words for both: which of the two it is, is asked while the picture is drawn.
    const exact = worksOut(/if \( ([^)]+) \) \{\s*(?:\/\/[^\n]*\s*)*low = /.exec(text)![1], "uAirWarm");
    for (const strength of [1, 2] as const) {
      tellAir(NUMBERS, strength);
      expect(exact({ w: airUniforms.uAirWarm.value.w }), String(strength)).toBe(strength === 2);
    }
  });

  it("keeps its own names to itself: water and glass have shaders of their own, with names of their own in them", () => {
    layHaze(true);
    let depth = 0;
    const named = THREE.ShaderChunk.fog_fragment.split("\n").flatMap((line) => {
      const here = depth === 0 ? [...line.matchAll(/\b(?:float|vec[234]|bool|int) (\w+) =/g)].map(([, name]) => name) : [];
      depth += line.split("{").length - line.split("}").length;
      return here;
    });
    expect(new Set(named)).toEqual(new Set(["groundHaze", "fogFactor"]));
  });

  it("tells the light that spills over and the soft spots how much of a thing it hides, once nothing more is taken from it", () => {
    layHaze(true);
    const text = THREE.ShaderChunk.fog_fragment;
    expect(text).toMatch(/\bgroundHaze = veil;/);
    expect(text.lastIndexOf("veil *= ")).toBeLessThan(text.indexOf("groundHaze = veil;"));
  });

  it("is not worked out at all nearer than where it begins, which is a good part of every picture", () => {
    layHaze(true);
    const text = THREE.ShaderChunk.fog_fragment;
    const inside = text.slice(text.indexOf("if ( far > uAir.x ) {"), text.indexOf("groundHaze = veil;"));
    expect(inside.length).toBeGreaterThan(0);
    // All that is dear: the three times e is raised to something, and the two colours that are mixed.
    expect(inside.split("exp(").length - 1).toBe(text.split("exp(").length - 1);
    expect(inside).toContain("gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor * mix( uAirCool.xyz, uAirWarm.xyz, lit ), veil );");
  });

  it("is nothing nearer than where it begins, and more the further off and the lower down a thing is", () => {
    expect(seen(NUMBERS, 6.9, 1.5, 12).veil).toBe(0);
    let before = 0;
    for (let away = 16; away < 300; away += 4) {
      const { veil } = seen(NUMBERS, 6.9, 1.5, away);
      expect(veil).toBeGreaterThan(before);
      before = veil;
    }
    for (const away of [30, 80]) expect(seen(NUMBERS, 6.9, 6, away).veil).toBeLessThan(seen(NUMBERS, 6.9, 1.5, away).veil * 0.75);
  });

  it("never gets more than where it is thickest, however low down the eye and the thing are", () => {
    // From under the floor of the haze, as when the water mirrors the island and it is drawn from below.
    for (const [eye, high] of [[-6, -6], [-6, 1], [0, -3], [1.5, 1.5]]) {
      const { far, veil } = seen(NUMBERS, eye, high, 40);
      expect(veil).toBeLessThanOrEqual(1 - Math.exp(-NUMBERS.foot.most * growth((far - 14) / 25)) + 1e-9);
    }
  });

  it("never gets more than that where the sun is in it either, nor in the thick of the wisps: it only reaches higher up", () => {
    for (const eye of [2, 6.9, 14]) {
      for (const high of [1.5, 4, 9, 18]) {
        const { far, veil: plain } = seen(NUMBERS, eye, high, 38);
        const { veil: sunny } = seen(NUMBERS, eye, high, 38, 0, { lit: 1 });
        expect(sunny).toBeLessThanOrEqual(1 - Math.exp(-NUMBERS.foot.most * growth((far - 14) / 25)) + 1e-9);
        expect(sunny).toBeGreaterThanOrEqual(plain);
        expect(seen(NUMBERS, eye, high, 38, 0, { lit: 1, left: 0.3 }).veil).toBeCloseTo(sunny * 0.3, 10);
      }
    }
    // The tops of the trees stand out of the mist, and in the sun's light all the same.
    expect(seen(NUMBERS, 6.9, 9, 38, 0, { lit: 1 }).veil).toBeGreaterThan(3 * seen(NUMBERS, 6.9, 9, 38).veil);
  });

  it("draws back for a race, and is somewhere between the two on the way", () => {
    const [foot, half, race] = [0, 0.5, 1].map((share) => seen(NUMBERS, 6.9, 1.5, 70, share).veil);
    expect(race).toBeLessThan(half);
    expect(half).toBeLessThan(foot);
    expect(seen(NUMBERS, 6.9, 1.5, 33, 1).veil).toBe(0);
  });
});

describe("the old haze under it", () => {
  it("still hides the end of the sea just as it did, in the color of the horizon", () => {
    layHaze(true);
    tellAir(NUMBERS, 2);
    const lines = left(THREE.ShaderChunk.fog_fragment, ["USE_FOG", "FOG_EXP2"]);
    const { x, y } = airUniforms.uAirFar.value;
    const factor = worksOut(given(lines.join("\n"), "fogFactor"), "uAirFar", "vFogDepth");
    for (const deep of [10, 60, 100, 160, 259, 260, 900]) expect(factor({ x, y }, deep)).toBeCloseTo(THREE.MathUtils.smoothstep(deep, 60, 260), 10);
    // It is laid over the new one, so that far out nothing but the horizon is left.
    const [veiled, hidden] = ["gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor * mix( uAirCool.xyz, uAirWarm.xyz, lit ), veil );", "gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );"].map((line) => lines.indexOf(line));
    expect(veiled).toBeGreaterThan(-1);
    expect(hidden).toBeGreaterThan(veiled);
  });
});

describe("what only the full version has", () => {
  it("is not there in the light one: no wisps, no warm side", () => {
    tellAir(NUMBERS, 1);
    expect([airUniforms.uAirFar.value.w, airUniforms.uAirWarm.value.w]).toEqual([0, 0]);
    tellAir(NUMBERS, 2);
    expect(airUniforms.uAirFar.value.w).toBe(NUMBERS.wisps);
    expect(airUniforms.uAirWarm.value.w).toBe(1);
  });

  it("has clearings that never make the haze thicker than it may be, here none and there all but clear air, and that end softly", () => {
    const clear = worksOut(WISPS, "at");
    let [least, most, fastest] = [9, -9, 0];
    for (let x = -200; x < 200; x += 3.7) {
      for (let z = -200; z < 200; z += 4.3) {
        const here = clear({ x, y: z });
        least = Math.min(least, here);
        most = Math.max(most, here);
        // A metre further along: they are wide and soft, so that nothing on the ground looks spotted.
        fastest = Math.max(fastest, Math.abs(clear({ x: x + 1, y: z }) - here));
      }
    }
    expect(least).toBeGreaterThanOrEqual(0);
    expect(most).toBeLessThanOrEqual(1);
    expect(most - least).toBeGreaterThan(0.8);
    expect(fastest).toBeLessThan(0.16);
  });

  it("lies even far off, so that there are no stripes over the sea, and never lets more than all of it through", () => {
    layHaze(true);
    const [, much] = /left = (1\.0 - [^;]*);/.exec(THREE.ShaderChunk.fog_fragment)!;
    const left = worksOut(much, "uAirFar", "clear", "far");
    for (const far of [15, 40, 80, 129]) {
      expect(left({ w: 0.8 }, 0, far)).toBe(1);
      expect(left({ w: 0.8 }, 1, far)).toBeGreaterThan(0.19);
      expect(left({ w: 0.8 }, 1, far)).toBeLessThan(1);
    }
    expect(left({ w: 0.8 }, 1, 39)).toBeLessThan(0.25);
    expect(left({ w: 0.8 }, 1, 130)).toBe(1);
    expect(left({ w: 0 }, 1, 39)).toBe(1);
  });

  it("goes by the game's own clock, which stands still while the game rests", () => {
    const { value } = sharedUniforms.uTime;
    sharedUniforms.uTime.value = 12.5;
    expect(airUniforms.uAirFar.value.z).toBe(12.5);
    sharedUniforms.uTime.value = value;
  });

  it("is warm where the sun stands", () => {
    const along = /vec2\( (-?[\d.]+), (-?[\d.]+) \)/.exec(given(THREE.ShaderChunk.fog_fragment.includes("sunward") ? THREE.ShaderChunk.fog_fragment : (layHaze(true), THREE.ShaderChunk.fog_fragment), "sunward"))!;
    const [x, z] = [Number(along[1]), Number(along[2])];
    expect(Math.hypot(x, z)).toBeCloseTo(1, 2);
    expect(Math.atan2(z, x)).toBeCloseTo(Math.atan2(SUN.z, SUN.x), 2);
  });
});

describe("what a child looks for", () => {
  it("stands out of the haze: Milo and the friends, stars, gems and signs lose less than half as much as what is round them, wherever they are", () => {
    layHaze(true);
    expect(hazePatch.upgrade).toBe("volumetricFog");
    expect([...hazePatch.kinds].sort()).toEqual(["body", "prize"]);
    const shader = { uniforms: {}, vertexShader: "v", fragmentShader: "f" };
    hazePatch.apply(shader as never, 1, "prize");
    const [line, ...rest] = shader.fragmentShader.split("\n");
    const share = Number(/^#define IN_SIGHT (0\.\d+)$/.exec(line)![1]);
    expect([shader.vertexShader, rest]).toEqual(["v", ["f"]]);
    expect(share).toBeGreaterThan(0.25);
    expect(share).toBeLessThan(0.5);
    // It is asked for in the haze that is new, and nowhere in the one that hides the end of the sea.
    const lines = left(THREE.ShaderChunk.fog_fragment, ["USE_FOG", "FOG_EXP2", "IN_SIGHT"]);
    expect(lines.filter((each) => each.includes("IN_SIGHT"))).toEqual(["veil *= IN_SIGHT;"]);
    expect(lines.indexOf("veil *= IN_SIGHT;")).toBeLessThan(lines.findIndex((line) => line.startsWith("gl_FragColor.rgb = mix(")));
    expect(left(THREE.ShaderChunk.fog_fragment, ["USE_FOG", "FOG_EXP2"]).join()).not.toContain("IN_SIGHT");
  });

  it("is told apart from all else by a patch", () => {
    expect(patches()).toContain(hazePatch);
  });
});

describe("the grain that keeps the haze from showing bands", () => {
  it("is less than one step of a color either way, stands still, leaves alone what is not veiled, and is only in the full version", () => {
    layHaze(true);
    const text = THREE.ShaderChunk.fog_fragment;
    expect(GRAIN).not.toMatch(/uTime|uAirFar/);
    const last = left(text, ["USE_FOG", "FOG_EXP2"]).at(-1)!;
    expect(last).toBe(`if ( uAirWarm.w > 0.0 ) gl_FragColor.rgb += ( ${GRAIN} - 0.5 ) / 255.0 * min( ( groundHaze + fogFactor ) * 50.0, 1.0 );`);
  });
});
