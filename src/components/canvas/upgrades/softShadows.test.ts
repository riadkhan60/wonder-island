import { readFileSync } from "node:fs";
import * as THREE from "three";
import { afterEach, describe, expect, it, vi } from "vitest";
import { QUALITY_PRESETS } from "@/game/config/quality";
import { CASTLE } from "@/game/world/castle/sites";
import { SUN } from "@/game/world/light";
import { fourLooks, ONE_OF_FOUR } from "@/test/fourLooks";
import { given, worksOut } from "@/test/glsl";
import type { Kind, Shader } from "../lib/look";
import { SHADOW_DEPTH, shadowDot, SUN_SHADOW } from "../world/sunShadow";
import { patches } from "./patches";
import { asksSquare, SQUARE } from "./softEdges";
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
/** One look at the picture: from where, and how far along which two ways. */
const LOOK = /texture\( shadowMap, (\w+) \+ ([-\d.]+) \* (\w+) \+ ([-\d.]+) \* (\w+) \)/g;
/** How many meters deeper than the spot a look is asked from there. */
const deeperBy = (text: string, from: string): number =>
  from === "at" ? 0 : worksOut(/vec3\( 0\.0, 0\.0, (.*?) \)$/.exec(given(text, from))![1], "shadowBias")(SUN_SHADOW.bias) * SHADOW_DEPTH;
/** How many dots one of the two ways leads, in the shader's own words. */
const leads = (text: string, right: string): string => /\* ([\w.]+) \+ aside, /.exec(given(text, right))![1];
/** Every look a shader may take, with what it is asked from: how many dots its place may be away, and how many meters deeper it is asked from. The four of a phone lie elsewhere for every spot: here they are for spots all over a dot. */
const looks = (text: string) => [
  ...Array.from(text.matchAll(LOOK), ([, from, x, right, y, up]) => {
    expect(right.replace("Right", "").replace("right", ""), `${right} and ${up}`).toBe(up.replace("Up", "").replace("up", ""));
    return { from, x: Number(x), y: Number(y), dots: leads(text, right), deeper: deeperBy(text, from) };
  }),
  ...Array.from(text.matchAll(ONE_OF_FOUR)).flatMap(([, from, column, row]) =>
    [0, 0.3, 0.5, 0.7, 0.99].flatMap((x) => [0, 0.3, 0.5, 0.7, 0.99].map((y) => {
      const four = fourLooks(300.5 + x, 500.5 + y);
      return { from, x: four[column as "before" | "past"].x, y: four[row as "before" | "past"].y, dots: leads(text, "right"), deeper: deeperBy(text, from) };
    })),
  ),
];

afterEach(() => {
  THREE.ShaderChunk.shadowmap_vertex = VERTEX;
  vi.unstubAllGlobals();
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

  it("look at the picture on Windows in the one way that Direct3D lets stay where it is, so that no dot pays for what it does not ask, and everywhere else in the plain one", () => {
    const plain = question("ground", 2);
    expect(plain).not.toContain("textureGrad");
    const as = Object.fromEntries(KINDS.flatMap((kind) => ([1, 2] as const).map((strength) => [kind + strength, asked(question(kind, strength))])));
    for (const userAgent of ["Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/144.0.0.0 Safari/537.36", "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:146.0) Gecko/20100101 Firefox/146.0"]) {
      vi.stubGlobal("navigator", { userAgent });
      for (const kind of KINDS) for (const strength of [1, 2] as const) {
        const text = question(kind, strength);
        expect(asked(text), kind).toBe(0);
        // The picture has no smaller copies, so it does not matter that the same size is asked for everywhere.
        expect(text.match(/textureGrad\( shadowMap, [^,()]+, vec2\( 0\.0 \), vec2\( 0\.0 \) \)/g), kind).toHaveLength(as[kind + strength]);
      }
      // Nothing else about the question is different.
      expect(question("ground", 2).replace(/textureGrad\( shadowMap, ([^,()]+), vec2\( 0\.0 \), vec2\( 0\.0 \) \)/g, "texture( shadowMap, $1 )")).toBe(plain);
    }
    for (const userAgent of ["Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/144.0.0.0 Mobile Safari/537.36", "Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1", "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Safari/605.1.15"]) {
      vi.stubGlobal("navigator", { userAgent });
      expect(question("ground", 2)).toBe(plain);
    }
  });

  it("ask for nothing by way of its slope on the screen once some dots have gone another way than their neighbors", () => {
    for (const strength of [1, 2] as const) {
      const text = question("ground", strength);
      const after = text.slice(text.indexOf("return"));
      expect(after).not.toMatch(/dFdx|dFdy|fwidth|texture2D/);
    }
    expect(question("ground", 2)).toMatch(/textureLod\( uTops, .*?, 0\.0 \)\.rg;/);
  });

  it("are missed aloud when three moves a spot along its normal in other words", () => {
    THREE.ShaderChunk.shadowmap_vertex = VERTEX.replace("directionalLightShadows[ i ].shadowNormalBias", "away");
    expect(() => made("prop", 1)).toThrow("normal");
  });
});

/** By how many meters flat land gets deeper, seen from the sun, with every meter on the picture that one goes up. */
const FLAT = Math.hypot(SUN.x, SUN.z) / Math.hypot(SUN.x, SUN.y, SUN.z) / (SUN.y / Math.hypot(SUN.x, SUN.y, SUN.z));

describe("where a shade begins", () => {
  const moved = (kind: Kind, strength: 1 | 2) => Number(/shadowWorldNormal \* ([\d.]+), 0 \);\s*vDirectionalShadowCoord/.exec(made(kind, strength).vertexShader)?.[1]);
  const sizes = { 1: QUALITY_PRESETS.medium.shadowMapSize, 2: QUALITY_PRESETS.high.shadowMapSize } as const;

  it("on the ground and what is painted on it is at the very foot of a thing: the ground is in nobody's light, so nothing has to be kept from shading itself there", () => {
    for (const strength of [1, 2] as const) for (const kind of ["ground", "paint"] as const) {
      expect(moved(kind, strength)).toBe(0);
      // It is asked from under the surface, so that what rests on it is found from every dot it covers, and the next dot of flat land is this much deeper. But what is well in the ground is not found from there on the side where the sun stands.
      const dot = shadowDot(sizes[strength]);
      const lowered = worksOut(/at\.z \+= dot\( abs\( slope \), one \) \+ ([^;]+);/.exec(question(kind, strength))![1])() * SHADOW_DEPTH;
      expect(lowered).toBeGreaterThan(0);
      expect(FLAT * dot + lowered).toBeLessThan(strength === 1 ? 0.08 : 0.04);
    }
    // For that to be true the land must never throw a shadow.
    expect(readFileSync("src/components/canvas/world/Terrain.tsx", "utf8")).not.toMatch(/castShadow/);
  });

  it("on the ground is asked at every place as deep as the ground lies there, whichever way that slopes and wherever one sees it from", () => {
    const text = question("ground", 1);
    const slope = ["x", "y"].map((part) => worksOut(given(text, "slope").replace("face.xy", `face.${part}`), "face"));
    for (const along of [-1.2, -0.3, 0, 0.38, 1.4]) for (const up of [-0.9, 0, 0.38, 1.1]) for (const turn of [0, 1, 2, 3, 4, 5]) {
      const lies = (x: number, y: number) => new THREE.Vector3(x, y, along * x + up * y);
      const face = lies(3e-5 * Math.cos(turn), 3e-5 * Math.sin(turn)).cross(lies(-2e-5 * Math.sin(turn + 0.4), 2e-5 * Math.cos(turn + 0.4)));
      expect(slope[0]({ x: face.x, y: face.y, z: face.z })).toBeCloseTo(along, 5);
      expect(slope[1]({ x: face.x, y: face.y, z: face.z })).toBeCloseTo(up, 5);
    }
    // Where the sun only grazes it there is an end to that, and edge on to the sun it is no slope at all.
    expect(slope[0]({ x: -1, y: 0, z: 1e-9 })).toBe(1.5);
    expect(slope[0]({ x: 1, y: 0, z: 0 })).toBeCloseTo(0, 10);
    for (const way of ["right", "up"]) expect(text).toMatch(way === "right" ? /vec3 right = vec3\( one\.x, 0\.0, slope\.x \* one\.x \) \* / : /, up = vec3\( 0\.0, one\.y, slope\.y \* one\.y \) \* /);
    // Everything else is asked from one depth, as it has a far side of its own.
    for (const kind of ["body", "prop", "scenery"] as const) expect(given(question(kind, 1), "slope")).toBe("vec2( 0.0 )");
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
  it("is asked for at four places, one fewer than three asks at, as a phone has little time, and once more only in the very edge", () => {
    for (const kind of KINDS) {
      const text = question(kind, 1);
      const [again, sunny] = /if \( lit > 0\.0 && lit < ([\d.]+) \) \{[\s\S]*?\n\t\}/.exec(text)!;
      // A graphics chip keeps seven digits of a number, so the weights of the four may come to a little less than one.
      expect(Number(sunny)).toBeGreaterThan(0.99);
      expect(Number(sunny)).toBeLessThan(0.99999);
      expect(asked(text.replace(again, "")), kind).toBe(4);
      expect(asked(again), kind).toBe(4);
      expect(text).not.toContain("uTops");
    }
  });

  it("is asked for by the four looks that let it run straight, which lie so many dots from the spot as they say", () => {
    for (const kind of KINDS) {
      const text = question(kind, 1);
      expect(text.match(ONE_OF_FOUR), kind).toHaveLength(8);
      expect(text.indexOf(SQUARE), kind).toBeGreaterThan(text.indexOf("at.z +="));
      expect(Number(leads(text, "right")), kind).toBe(1);
      expect(text).toContain(`float lit = ${asksSquare("at", "right", "up")};`);
    }
  });
});

describe("the edge of a shade on High", () => {
  const text = question("ground", 2);
  const radius = worksOut(given(text, "radius"), "above");
  const dot = shadowDot(QUALITY_PRESETS.high.shadowMapSize);
  /** How wide it is on the ground, in metres, for what stands so many metres over the spot in the direction of the sun. */
  const wide = (metres: number) => radius(metres / SHADOW_DEPTH) * dot;

  it("is fine at the foot of a thing and softer the higher up the thing is, up to that of a tall tree", () => {
    expect(SHADE.finest).toBeLessThanOrEqual(SUN_SHADOW.radius);
    expect(wide(0) / dot).toBeCloseTo(2.2, 5);
    expect(wide(10) / dot).toBeGreaterThan(9);
    expect(wide(10) / dot).toBeLessThan(10);
    for (let metres = 1; metres < 60; metres++) expect(wide(metres)).toBeGreaterThanOrEqual(wide(metres - 1));
    // However high it is, the edge is never so wide that nobody can tell what it belongs to.
    expect(wide(60)).toBeLessThan(0.45);
  });

  it("is asked for in a first few places, and in the others only where these are not all of one mind", () => {
    const first = text.slice(0, text.indexOf("return 1.0 - strong"));
    const again = /if \( lit > 0\.0 && lit < 1\.0 \) \{[\s\S]*?\n\t\}/.exec(first)![0];
    expect(asked(first.replace(again, ""))).toBe(12);
    expect(asked(again)).toBe(4);
    expect(text).toMatch(/if \( far == 0\.0 \) return 1\.0 - strong;/);
    expect(text).toMatch(/if \( far < 8\.0 \) \{/);
    expect(text).toMatch(/if \( lit > 0\.0 && lit < 1\.0 \) lit = /);
  });

  it("counts every place once and as much as every other", () => {
    // All that are asked in the sun make all of the light, in every one of the ways that lead through it.
    const sunny = text.replace(LOOK, "1.0");
    expect(worksOut(/far = (\( far \+ .*?\) \* [\d.]+);/.exec(sunny)![1], "far")(8)).toBeCloseTo(1, 5);
    expect(worksOut(/far = (far \* 0\.5 \+ .*?\) \* [\d.]+);/.exec(sunny)![1], "far")(1)).toBeCloseTo(1, 5);
    expect(worksOut(/lit = mix\( (\( deeper \+ .*?\) \/ [\d.]+), 1\.0, open \);/.exec(sunny)![1], "deeper")(4)).toBeCloseTo(1, 5);
    expect(worksOut(/\tdeeper = (.*?);/.exec(sunny)![1])()).toBe(4);
  });

  it("of something low keeps fine in the soft edge of something high: whichever of the two gives less light counts", () => {
    const four = "(four)";
    const said = /far = min\( far, (.*?)\);\n/.exec(text)![1].replace(LOOK, "one").split(["one", "one", "one", "one"].join(" + ")).join(four);
    expect(said.split(four)).toHaveLength(3);
    const together = worksOut(said.replace(four, "( 4.0 * all )").replace(four, "4.0 * high").replace("open", "0.0"), "all", "high");
    // Nothing low near by: what is asked from a little higher up on gives the same answer.
    expect(together(0.4, 0.4)).toBeCloseTo(1, 5);
    // Something low takes away all that the high things let through.
    expect(together(0, 1)).toBeCloseTo(0, 5);
    expect(together(0.25, 1)).toBeCloseTo(0.25, 5);
  });

  it("asks for the high things over the heads of the low ones, and begins with them where the low ones end, so that neither is counted twice and none slips through", () => {
    const over = looks(text).map(({ deeper }) => -deeper);
    const wideOnes = over.filter((metres) => metres > 0.01 && metres < SHADE.low - 0.01);
    expect(wideOnes).toHaveLength(32);
    for (const metres of wideOnes) expect(metres).toBeCloseTo(SHADE.low / 2, 2);
    // Whether there is a fine edge is asked from the ground on; and what is left of it without the low things begins over them.
    expect(over.filter((metres) => metres === 0)).toHaveLength(4);
    expect(over.filter((metres) => Math.abs(metres - SHADE.low) < 0.01)).toHaveLength(4);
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

describe("from how deep on something counts that stands in the sun's way", () => {
  it("is under the land in the edge of a shade, as deep as things go into it", () => {
    for (const strength of [1, 2] as const) for (const kind of ["ground", "paint"] as const) {
      const deeper = looks(question(kind, strength)).map((look) => look.deeper).filter((metres) => metres > 0);
      expect(deeper.length, `${kind} ${strength}`).toBeGreaterThan(0);
      // The castle's walls go 0.4 m down, and on its slanting way the sun has farther to go.
      for (const metres of deeper) {
        expect(metres).toBeGreaterThan(0.4 / 0.78);
        expect(metres).toBeLessThan(1);
      }
    }
  });

  it("is as deep on everything else as the thinnest sheet allows, which must not shade itself however it leans", () => {
    const towards = new THREE.Vector3(0, 0, 1);
    for (const strength of [1, 2] as const) for (const kind of ["body", "prop", "scenery"] as const) {
      const dot = shadowDot(strength === 1 ? QUALITY_PRESETS.medium.shadowMapSize : QUALITY_PRESETS.high.shadowMapSize);
      const fine = looks(question(kind, strength)).filter(({ dots }) => dots !== "radius");
      expect(Math.max(...fine.map(({ deeper }) => deeper))).toBeGreaterThan(0.02);
      for (let lean = 0; lean < 80; lean += 5) for (let round = 0; round < 360; round += 30) {
        const normal = towards.clone().applyAxisAngle(new THREE.Vector3(1, 0, 0), (lean * Math.PI) / 180).applyAxisAngle(towards, (round * Math.PI) / 180);
        for (const { x, y, dots, deeper } of fine) {
          // The graphics chip mixes the answers of neighboring dots, which reaches half a dot farther.
          const place = new THREE.Vector3(x, y, 0);
          place.setLength(place.length() * Number(dots) * dot + dot / 2).addScaledVector(normal, SHADE.away * dot);
          // All of it is asked from a little nearer to the sun.
          const behind = place.dot(normal) / normal.z - SUN_SHADOW.bias * SHADOW_DEPTH;
          expect(behind, `${kind} ${strength} leaning ${lean}`).toBeGreaterThanOrEqual(deeper - 1e-4);
        }
      }
    }
  });
});

describe("in the shade of a wall with teeth", () => {
  type Spot = readonly [number, number, number];
  /** From here to there each way. */
  type Box = readonly [from: Spot, to: Spot];

  const towards = new THREE.Vector3(SUN.x, SUN.y, SUN.z).normalize();
  const right = new THREE.Vector3(0, 1, 0).cross(towards).normalize();
  const up = towards.clone().cross(right);
  const DOTS = { 1: QUALITY_PRESETS.medium.shadowMapSize, 2: QUALITY_PRESETS.high.shadowMapSize } as const;

  /** How far towards the sun something keeps it off, seen from a spot, or less than nothing. The picture of the shadows knows the far sides of things only, and of these the highest. */
  function keepsOff(boxes: readonly Box[], from: THREE.Vector3): number {
    let highest = -Infinity;
    for (const [low, high] of boxes) {
      let [enters, leaves] = [-Infinity, Infinity];
      for (const axis of [0, 1, 2]) {
        const [one, other] = [low, high].map((corner) => (corner[axis] - from.getComponent(axis)) / towards.getComponent(axis));
        enters = Math.max(enters, Math.min(one, other));
        leaves = Math.min(leaves, Math.max(one, other));
      }
      if (enters < leaves) highest = Math.max(highest, enters);
    }
    return highest;
  }

  type Sunny = (x: number, y: number, deeper: number) => number;
  /**
   * What the shader says of a spot, worked out from its own words: how much of
   * the sun there is. `above` is how far towards the sun the highest thing near
   * by stands. Where the picture is `mixed` it consists of dots, as the real
   * one does, and the graphics chip mixes the answers of the four round a place.
   */
  function reader(strength: 1 | 2, kind: Kind = "ground", mixed = false) {
    const text = question(kind, strength);
    const asks = looks(text);
    const wide = strength === 1 ? Number(leads(text, "right")) : 0;
    const body = text
      .slice(text.indexOf("float lit ="), text.lastIndexOf("}"))
      .replace(LOOK, () => {
        const { x, y, dots, deeper } = asks.shift()!;
        return `sunny( ${x} * ${dots}, ${y} * ${dots}, ${deeper} )`;
      })
      .replace(ONE_OF_FOUR, (_, from, x, y) => `sunny( ${x}.x * ${wide}, ${y}.y * ${wide}, ${deeperBy(text, from)} )`)
      .replace(/\bvec[23] .*;/g, "")
      .replace(/float above = .*?;/, "")
      .replace(/top\.g/g, "1.0")
      .replace(/\bfloat /g, "let ");
    expect(body).not.toMatch(/texture|vec\d/);
    const names = ["before", "past", "low", "high"] as const;
    const says = new Function("above", "sunny", "strong", "min", "max", "mix", "smoothstep", ...names, body) as (above: number, sunny: Sunny, strong: number, ...sums: unknown[]) => number;
    const dot = shadowDot(DOTS[strength]);
    const [from, at] = [new THREE.Vector3(), new THREE.Vector3()];
    // The land asks from as deep as it lies at each place, and from a little under that. All else asks from a little over its surface, and from a little nearer to the sun.
    const lies = kind === "ground";
    const [slope, lowered] = lies ? [FLAT * dot, FLAT * dot + SHADE.rests] : [0, SUN_SHADOW.bias * SHADOW_DEPTH];
    return (boxes: readonly Box[], spot: Spot, above: number) => {
      from.set(...spot).y += lies ? 0 : SHADE.away * dot;
      const sunny = (x: number, y: number, deeper: number) => (keepsOff(boxes, at.copy(from).addScaledVector(right, x * dot).addScaledVector(up, y * dot)) > -deeper - lowered ? 0 : 1);
      const [across, along] = [from.dot(right) / dot - 0.5, from.dot(up) / dot - 0.5];
      const one: Sunny = (x, y, deeper) => sunny(x, y, deeper + y * slope);
      const ofFour: Sunny = (x, y, deeper) => {
        const [left, low] = [Math.floor(across + x), Math.floor(along + y)];
        const [u, v] = [across + x - left, along + y - low];
        const dots = [[0, 0, (1 - u) * (1 - v)], [1, 0, u * (1 - v)], [0, 1, (1 - u) * v], [1, 1, u * v]];
        return dots.reduce((sum, [a, b, share]) => sum + share * sunny(left + a - across, low + b - along, deeper + y * slope), 0);
      };
      const mix = (a: number, b: number, share: number) => a + (b - a) * share;
      const four = fourLooks(across + 0.5, along + 0.5);
      return says(above / SHADOW_DEPTH, mixed ? ofFour : one, 1, Math.min, Math.max, mix, (low: number, high: number, x: number) => THREE.MathUtils.smoothstep(x, low, high), ...names.map((name) => four[name]));
    };
  }

  // The castle's: it runs along z with its foot at x = 0, goes down into the ground, and the sun stands behind it.
  const { thick, high } = CASTLE;
  const TOOTH = { wide: 0.7, gap: 0.55, high: 0.42 };
  const step = TOOTH.wide + TOOTH.gap;
  const wall: readonly Box[] = [
    [[0, -0.4, -20], [thick, high - TOOTH.high, 20]],
    ...Array.from({ length: 24 }, (_, i): Box => [[0.02, high - TOOTH.high, i * step - 15], [thick - 0.02, high, i * step - 15 + TOOTH.wide]]),
  ];
  const above = high / towards.y;
  /** How far the shade of something so high reaches over the ground, away from the wall. */
  const reaches = (height: number) => (height * towards.x) / towards.y;
  const places = (from: number, to: number) => Array.from({ length: Math.round((to - from) / 0.04) + 1 }, (_, i) => from + i * 0.04);

  it.each([1, 2] as const)("no light comes through, neither at the foot of the wall nor where the shade of the teeth begins: %s", (strength) => {
    const light = reader(strength);
    for (const away of places(0.02, reaches(high - TOOTH.high) - 0.4)) for (const along of places(0, step)) expect(light(wall, [-away, 0, along], above), `${away.toFixed(2)} m from the wall, ${along.toFixed(2)} m along it`).toBeLessThan(0.01);
  });

  it.each([[1, 0.02], [2, 0.01]] as const)("on a floor of stone, that has its own far side in the picture, no more of it comes through than would be seen: %s", (strength, seam) => {
    const light = reader(strength, "prop");
    const floor: Box = [[-20, -1, -20], [20, 0, 20]];
    for (const along of places(0, step)) {
      // All the light along a line away from the wall, put together: as wide a seam in the full sun would be as bright.
      let all = 0;
      for (let away = 0.005; away < reaches(high - TOOTH.high) - 0.4; away += 0.01) all += light([floor, ...wall], [-away, 0, along], above) * 0.01;
      expect(all, `${along.toFixed(2)} m along the wall`).toBeLessThan(seam);
    }
  });

  it.each([1, 2] as const)("the ground lies in the full sun on the side where that stands, right up to the wall, and past the end of the shade: %s", (strength) => {
    const light = reader(strength);
    for (const along of places(0, step)) for (const x of [thick + 0.01, thick + 0.1, -reaches(high) - 0.3]) expect(light(wall, [x, 0, along], above), `${x}`).toBe(1);
  });

  it.each([1, 2] as const)("the light goes evenly round low things, whether they rest on the ground or are well in it: nowhere does it fall from one pixel to the next, which would show as teeth along the edge: %s", (strength) => {
    const light = reader(strength, "ground", true);
    const dot = shadowDot(DOTS[strength]);
    const deep = strength === 1 ? 0.15 : 0.08;
    // The last two stand where the shade of something 6 m up comes to its end, as wide as that is.
    const board: Box = [[-30, 6, -3], [(6 * towards.x) / towards.y - 0.3, 6.2, 30]];
    for (const [low, high, over] of [[0, 0.06], [0, 0.14], [0.01, 0.1], [0, 0.5], [-deep, 0.5], [-0.3, 1], [0, 0.14, board], [-0.3, 0.5, board]] as const) {
      const card: readonly Box[] = [[[-0.5, low, -0.5], [0.5, high, 0.5]], ...(over ? [over] : [])];
      for (const turn of [0, 0.4, 0.8, 1.57, 2.4, 3.5, 4.5, 5.5]) for (const aside of [-0.3, 0, 0.13]) {
        let before = NaN;
        for (let out = 0.45; out < 1.9; out += dot / 10) {
          const spot: Spot = [Math.cos(turn) * out - Math.sin(turn) * aside, 0, Math.sin(turn) * out + Math.cos(turn) * aside];
          if (Math.abs(spot[0]) < 0.5 && Math.abs(spot[2]) < 0.5) continue;
          const now = light(card, spot, (over ? 6.2 : high) / towards.y);
          if (!Number.isNaN(before)) expect(Math.abs(now - before), `${low} to ${high} m, ${spot.map((part) => part.toFixed(2))}`).toBeLessThan(0.1);
          before = now;
        }
      }
    }
  });

  it.each([1, 2] as const)("on a floor the light goes as evenly round what stands on it or hangs over it, and none comes through under a cabin that hangs a hand's breadth over it: %s", (strength) => {
    const light = reader(strength, "prop", true);
    const floor: Box = [[-20, -1, -20], [20, 0, 20]];
    const dot = shadowDot(DOTS[strength]);
    for (const [low, high] of [[0, 0.14], [0, 0.5], [-0.15, 0.5], [0.1, 0.5], [0.3, 0.6], [-0.3, 1], [1, 1.1]] as const) {
      const card: readonly Box[] = [floor, [[-0.5, low, -0.5], [0.5, high, 0.5]]];
      for (const turn of [0, 0.4, 0.8, 1.57, 2.4, 3.5, 4.5, 5.5]) for (const aside of [-0.3, 0, 0.13]) {
        let before = NaN;
        for (let out = 0.45; out < 1.9; out += dot / 10) {
          const spot: Spot = [Math.cos(turn) * out - Math.sin(turn) * aside, 0, Math.sin(turn) * out + Math.cos(turn) * aside];
          if (Math.abs(spot[0]) < 0.5 && Math.abs(spot[2]) < 0.5) continue;
          const now = light(card, spot, high / towards.y);
          if (!Number.isNaN(before)) expect(Math.abs(now - before), `${low} to ${high} m, ${spot.map((part) => part.toFixed(2))}`).toBeLessThan(0.15);
          before = now;
        }
      }
    }
    const roof = 2.6;
    for (const gap of [0.1, 0.12, 0.15, 0.2, 0.3]) {
      const cabin: Box = [[-1, gap, -1.5], [1, roof, 1.5]];
      // Well within its shade.
      for (let away = 0.02; away < reaches(roof) - 0.4; away += 0.02) for (const along of places(-0.2, 0.6)) {
        expect(light([floor, cabin], [-1 - away, 0, along - (away * towards.z) / towards.x], roof / towards.y), `${gap} m over it, ${away.toFixed(2)} m behind it`).toBeLessThan(0.01);
      }
    }
  });

  it.each([1, 2] as const)("the shade ends about where it should: %s", (strength) => {
    const light = reader(strength);
    // Between two teeth it is the wall itself that shades.
    const long = reaches(high - TOOTH.high);
    const plain = wall.slice(0, 1);
    expect(light(plain, [-long + 0.35, 0, 0], above)).toBe(0);
    expect(light(plain, [-long - 0.2, 0, 0], above)).toBe(1);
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
