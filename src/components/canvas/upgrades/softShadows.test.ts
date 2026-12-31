import { readFileSync } from "node:fs";
import * as THREE from "three";
import { afterEach, describe, expect, it } from "vitest";
import { QUALITY_PRESETS } from "@/game/config/quality";
import { CASTLE } from "@/game/world/castle/sites";
import { SUN } from "@/game/world/light";
import { given, worksOut } from "@/test/glsl";
import type { Kind, Shader } from "../lib/look";
import { SHADOW_DEPTH, shadowDot, SUN_SHADOW } from "../world/sunShadow";
import { patches } from "./patches";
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

afterEach(() => {
  THREE.ShaderChunk.shadowmap_vertex = VERTEX;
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

  it("are missed aloud when three moves a spot along its normal in other words", () => {
    THREE.ShaderChunk.shadowmap_vertex = VERTEX.replace("directionalLightShadows[ i ].shadowNormalBias", "away");
    expect(() => made("prop", 1)).toThrow("normal");
  });
});

describe("where a shade begins", () => {
  const moved = (kind: Kind, strength: 1 | 2) => Number(/shadowWorldNormal \* ([\d.]+), 0 \);\s*vDirectionalShadowCoord/.exec(made(kind, strength).vertexShader)?.[1]);
  const sizes = { 1: QUALITY_PRESETS.medium.shadowMapSize, 2: QUALITY_PRESETS.high.shadowMapSize } as const;

  it("on the ground and what is painted on it is at the very foot of a thing: the ground is in nobody's light, so nothing has to be kept from shading itself there", () => {
    for (const strength of [1, 2] as const) for (const kind of ["ground", "paint"] as const) {
      expect(moved(kind, strength)).toBeLessThanOrEqual(0.02);
      const lifted = worksOut(/at\.z \+= ([^;]+);/.exec(question(kind, strength))![1], "shadowBias")(-0.0005);
      expect(-lifted * SHADOW_DEPTH).toBeGreaterThan(0);
      expect(-lifted * SHADOW_DEPTH).toBeLessThan(0.01);
    }
    // For that to be true the land must never throw a shadow.
    expect(readFileSync("src/components/canvas/world/Terrain.tsx", "utf8")).not.toMatch(/castShadow/);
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
  it("is asked for at as many places as before, as a phone has little time, and once more only in the very edge", () => {
    for (const kind of KINDS) {
      const text = question(kind, 1);
      const again = /if \( lit > 0\.0 && lit < 1\.0 \) lit = .*\n/.exec(text)![0];
      expect(asked(text.replace(again, "")), kind).toBe(5);
      expect(asked(again), kind).toBe(5);
      expect(text).not.toContain("uTops");
    }
  });

  it("is as wide on the ground as it was", () => {
    expect(SHADE.finest).toBeGreaterThanOrEqual(2);
    expect(SHADE.finest).toBeLessThanOrEqual(SUN_SHADOW.radius);
  });
});

describe("the edge of a shade on High", () => {
  const text = question("ground", 2);
  const radius = worksOut(given(text, "radius"), "above");
  const dot = shadowDot(QUALITY_PRESETS.high.shadowMapSize);
  /** How wide it is on the ground, in metres, for what stands so many metres over the spot in the direction of the sun. */
  const wide = (metres: number) => radius(metres / SHADOW_DEPTH) * dot;

  it("is fine at the foot of a thing and softer the higher up the thing is, up to that of a tall tree", () => {
    expect(wide(0) / dot).toBeCloseTo(2.2, 5);
    expect(wide(10) / dot).toBeGreaterThan(9);
    expect(wide(10) / dot).toBeLessThan(10);
    for (let metres = 1; metres < 60; metres++) expect(wide(metres)).toBeGreaterThanOrEqual(wide(metres - 1));
    // However high it is, the edge is never so wide that nobody can tell what it belongs to.
    expect(wide(60)).toBeLessThan(0.45);
  });

  it("is asked for in a first few places, and in the others only where these are not all of one mind", () => {
    const first = text.slice(0, text.indexOf("return 1.0 - strong"));
    const again = /if \( lit > 0\.0 && lit < 1\.0 \) lit = .*\n/.exec(first)![0];
    expect(asked(first.replace(again, ""))).toBe(12);
    expect(asked(again)).toBe(4);
    expect(text).toMatch(/if \( far == 0\.0 \) return 1\.0 - strong;/);
    expect(text).toMatch(/if \( far < 8\.0 \) \{/);
    expect(text).toMatch(/if \( lit > 0\.0 && lit < 1\.0 \) lit = /);
  });

  it("counts every place once and as much as every other", () => {
    // All that are asked in the sun make all of the light, in every one of the ways that lead through it.
    expect(worksOut(/far = (\( far \+ .*?\) \* [\d.]+);/.exec(text.replace(/texture\( shadowMap, vec3\((?:[^()]|\([^()]*\))*\) \)/g, "1.0"))![1], "far")(8)).toBeCloseTo(1, 5);
    expect(worksOut(/far = (far \* 0\.5 \+ .*?\) \* [\d.]+);/.exec(text.replace(/texture\( shadowMap, vec3\((?:[^()]|\([^()]*\))*\) \)/g, "1.0"))![1], "far")(1)).toBeCloseTo(1, 5);
    expect(worksOut(/lit = (\( lit \* 4\.0 \+ .*?\) \/ [\d.]+);/.exec(text.replace(/texture\( shadowMap, vec3\((?:[^()]|\([^()]*\))*\) \)/g, "1.0"))![1], "lit")(1)).toBeCloseTo(1, 5);
  });

  it("of something low keeps fine in the soft edge of something high: whichever of the two gives less light counts", () => {
    const asks = /texture\( shadowMap, vec3\((?:[^()]|\([^()]*\))*\) \)/g;
    const four = "(four)";
    const said = /far = min\( far, (.*?)\);\n/.exec(text)![1].replace(asks, "one").split(["one", "one", "one", "one"].join(" + ")).join(four);
    expect(said.split(four)).toHaveLength(3);
    const together = worksOut(said.replace(four, "( 4.0 * all )").replace(four, "4.0 * high"), "all", "high");
    // Nothing low near by: what is asked from a little higher up on gives the same answer.
    expect(together(0.4, 0.4)).toBeCloseTo(1, 5);
    // Something low takes away all that the high things let through.
    expect(together(0, 1)).toBeCloseTo(0, 5);
    expect(together(0.25, 1)).toBeCloseTo(0.25, 5);
  });

  it("asks for the high things over the heads of the low ones, and begins with them where the low ones end, so that neither is counted twice and none slips through", () => {
    const depths = Array.from(text.matchAll(/texture\( shadowMap, vec3\( .*?, (at\.z[^,)]*) \) \)/g), ([, depth]) => depth);
    const over = (depth: string) => -worksOut(depth.replace("at.z", "deep"), "deep")(0) * SHADOW_DEPTH;
    const wideOnes = depths.filter((depth) => over(depth) > 0.01 && over(depth) < SHADE.low - 0.01);
    expect(wideOnes).toHaveLength(32);
    for (const depth of wideOnes) expect(over(depth)).toBeCloseTo(SHADE.low / 2, 2);
    // Whether there is a fine edge is asked from the ground on; and what is left of it without the low things begins over them.
    expect(depths.filter((depth) => depth === "at.z")).toHaveLength(4);
    expect(depths.filter((depth) => Math.abs(over(depth) - SHADE.low) < 0.01)).toHaveLength(4);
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
  const depths = (kind: Kind, strength: 1 | 2) => Array.from(question(kind, strength).matchAll(/texture\( shadowMap, vec3\( .*?, (at\.z[^,)]*) \) \)/g), ([, depth]) => depth);
  const under = (depth: string) => worksOut(depth.replace("at.z", "deep"), "deep", "shadowBias")(0, SUN_SHADOW.bias) * SHADOW_DEPTH;

  it("is under the land in the edge of a shade, as deep as things go into it", () => {
    for (const strength of [1, 2] as const) for (const kind of ["ground", "paint"] as const) {
      const deeper = depths(kind, strength).map(under).filter((metres) => metres > 0);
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
      const all = Array.from(question(kind, strength).matchAll(/vec2\( ([-\d.]+), ([-\d.]+) \) \* \( one \* ([\w.]+) \) \+ \(.*?\), (at\.z[^,)]*) \) \)/g));
      const fine = all.filter(([, , , radius]) => radius !== "radius");
      expect(Math.max(...fine.map(([, , , , depth]) => under(depth)))).toBeGreaterThan(0.02 - SUN_SHADOW.bias * SHADOW_DEPTH);
      for (let lean = 0; lean < 80; lean += 5) for (let round = 0; round < 360; round += 30) {
        const normal = towards.clone().applyAxisAngle(new THREE.Vector3(1, 0, 0), (lean * Math.PI) / 180).applyAxisAngle(towards, (round * Math.PI) / 180);
        for (const [, x, y, radius, depth] of fine) {
          // The graphics chip mixes the answers of neighboring dots, which reaches half a dot farther.
          const place = new THREE.Vector3(Number(x), Number(y), 0);
          place.setLength(place.length() * Number(radius) * dot + dot / 2).addScaledVector(normal, SHADE.away * dot);
          const behind = place.dot(normal) / normal.z - SUN_SHADOW.bias * SHADOW_DEPTH;
          expect(behind, `${kind} ${strength} leaning ${lean}`).toBeGreaterThanOrEqual(under(depth) - 1e-4);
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

  type Sunny = (x: number, y: number, depth: number) => number;
  /** What the shader says of a spot, worked out from its own words: how much of the sun there is. `above` is how far towards the sun the highest thing near by stands. */
  function reader(strength: 1 | 2, kind: Kind = "ground") {
    const text = question(kind, strength);
    const body = text
      .slice(text.indexOf("float lit ="), text.lastIndexOf("}"))
      .replace(/texture\( shadowMap, vec3\( at\.xy \+ vec2\( ([-\d.]+), ([-\d.]+) \) \* \( one \* ([\w.]+) \) \+ \(.*?\), (at\.z[^,)]*) \) \)/g, "sunny( $1 * $3, $2 * $3, $4 )")
      .replace(/vec2 top = .*?;/, "")
      .replace(/float above = .*?;/, "")
      .replace(/top\.g/g, "1.0")
      .replace(/at\.z/g, "0.0")
      .replace(/shadowBias/g, `( ${SUN_SHADOW.bias} )`)
      .replace(/\bfloat /g, "let ");
    expect(body).not.toMatch(/texture|vec\d/);
    const says = new Function("above", "sunny", "strong", "min", "max", "mix", body) as (above: number, sunny: Sunny, strong: number, ...sums: unknown[]) => number;
    const dot = shadowDot(DOTS[strength]);
    const from = new THREE.Vector3();
    // The land asks from where it is. All else asks from a little over its surface, and from a little nearer to the sun.
    const [lifted, nearer] = kind === "ground" ? [0, 0] : [SHADE.away * dot, -SUN_SHADOW.bias * SHADOW_DEPTH];
    return (boxes: readonly Box[], spot: Spot, above: number) =>
      says(above / SHADOW_DEPTH, (x, y, depth) => (keepsOff(boxes, from.set(...spot).addScaledVector(towards, nearer).setY(spot[1] + lifted + towards.y * nearer).addScaledVector(right, x * dot).addScaledVector(up, y * dot)) > -depth * SHADOW_DEPTH ? 0 : 1), 1, Math.min, Math.max, (a: number, b: number, share: number) => a + (b - a) * share);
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
