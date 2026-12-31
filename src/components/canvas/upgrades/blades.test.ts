import * as THREE from "three";
import { beforeEach, describe, expect, it } from "vitest";
import { NO_UPGRADES } from "@/game/config/graphics";
import { given, returned, worksOut } from "@/test/glsl";
import { takeLook, type Shader } from "../lib/look";
import { SURFACES } from "../lib/surfaces";
import { BLADES, LIES_LOW, bladeUniforms, grassMaterial, newGrass, tuftGeometry } from "./blades";
import { BUNCH, Meadow, REACH, TUFTS, thickness } from "./meadow";
import type { Turf } from "./turf";

const shaderOf = (material: THREE.Material): Shader => {
  const { vertexShader, fragmentShader } = THREE.ShaderLib.lambert;
  const shader = { uniforms: {}, vertexShader, fragmentShader } as unknown as Shader;
  material.onBeforeCompile(shader, {} as THREE.WebGLRenderer);
  return shader;
};

beforeEach(() => {
  takeLook(NO_UPGRADES);
});

describe("a tuft", () => {
  const { position, across, color, made } = tuftGeometry().attributes;

  it("is a handful of blades of one triangle each, all of them blades of grass", () => {
    expect(BLADES).toBeGreaterThanOrEqual(3);
    expect(BLADES).toBeLessThanOrEqual(5);
    expect(position.count).toBe(BLADES * 3);
    for (let i = 0; i < made.count; i++) expect(SURFACES[made.getX(i)]).toBe("blade");
  });

  it("begins on the ground and leans outwards, no blade like the next", () => {
    const tips: number[] = [];
    for (let blade = 0; blade < BLADES; blade++) {
      const [left, right, tip] = [blade * 3, blade * 3 + 1, blade * 3 + 2];
      for (const foot of [left, right]) {
        expect(position.getY(foot)).toBe(0);
        expect([position.getX(foot), position.getZ(foot)]).toEqual([position.getX(left), position.getZ(left)]);
      }
      // As wide to one side as to the other, and with a point.
      expect(across.getX(left)).toBeCloseTo(-across.getX(right), 6);
      expect(across.getY(left)).toBeCloseTo(-across.getY(right), 6);
      expect(Math.hypot(across.getX(left), across.getY(left))).toBeGreaterThan(0.05);
      expect([across.getX(tip), across.getY(tip)]).toEqual([0, 0]);
      const [root, top] = [Math.hypot(position.getX(left), position.getZ(left)), Math.hypot(position.getX(tip), position.getZ(tip))];
      expect(top).toBeGreaterThan(root + 0.1);
      expect(top).toBeLessThan(0.71);
      tips.push(position.getY(tip));
    }
    expect(Math.max(...tips)).toBe(1);
    expect(new Set(tips.map((tip) => tip.toFixed(3))).size).toBe(BLADES);
  });

  it("faces the sky, or three would light every blade by the way it leans", () => {
    const { normal } = tuftGeometry().attributes;
    expect(normal.count).toBe(position.count);
    for (let i = 0; i < normal.count; i++) expect([normal.getX(i), normal.getY(i), normal.getZ(i)]).toEqual([0, 1, 0]);
  });

  it("has the color of the ground at its foot, and a lighter and warmer one at its tips", () => {
    for (let i = 0; i < color.count; i++) {
      const [r, g, b] = [color.getX(i), color.getY(i), color.getZ(i)];
      if (position.getY(i) === 0) expect([r, g, b]).toEqual([1, 1, 1]);
      else {
        expect(g).toBeGreaterThan(1.1);
        expect(r).toBeGreaterThan(g);
        expect(b).toBeLessThan(g);
      }
    }
  });
});

describe("the shader of the grass", () => {
  const shader = shaderOf(grassMaterial);
  const { vertexShader, fragmentShader } = shader;
  /** An expression that takes whole numbers apart, as a script reads it. */
  const inScript = (text: string) => text.replace(/>>/g, ">>>").replace(/(\d)u\b/g, "$1").replace(/float\(/g, "(");
  const bytes = (four: number) => [0, 8, 16, 24].map((by) => ((four >>> by) & 255) / 255);
  const part = ([x, y, z, w]: number[]) => ({ x, y, z, w });

  it("finds each tuft where the meadow has put it", () => {
    const at = worksOut(inScript(given(vertexShader, "tuftNumber").replace(/int\(/g, "Math.floor(")), "sown", "gl_InstanceID");
    expect(at({ z: 3 * TUFTS + 2 * BUNCH }, BUNCH * 4 + 3)).toBe(3 * TUFTS + 2 * BUNCH + 3);
    expect(vertexShader).toContain(`ivec2( tuftNumber % ${TUFTS}, tuftNumber / ${TUFTS} )`);
    expect(tuftGeometry().attributes.position.count).toBeGreaterThan(0);
  });

  it("reads of a tuft what the meadow has written down", () => {
    const stood: { x: number; z: number; tall: number }[] = [];
    const [y, color, way] = [7.3, [0.21, 0.4, 0.07], [0.2, -0.35]];
    const turf: Turf = {
      look: () => undefined,
      tall(x, z, place) {
        Object.assign(place, { y: y + x / 100, r: color[0], g: color[1], b: color[2], nx: way[0], nz: way[1] });
        stood.push({ x, z, tall: 0.15 + (stood.length % 10) / 100 });
        return stood[stood.length - 1].tall;
      },
    };
    const meadow = new Meadow(turf, REACH[2], 10);
    meadow.sow(-7, 11, 1);
    const [cornerX, cornerZ] = [Math.floor(-7 / 3) * 3, Math.floor(11 / 3) * 3];
    const row = meadow.picture.updateRanges[0].start / (TUFTS * 4);
    const numbers = meadow.picture.image.data as unknown as Uint32Array;
    const [rootX, rootY, rootZ] = /vec3 root = vec3\( ([^;]+) \);/.exec(vertexShader)![1].split(/, (?=float|sown)/);
    const tall = worksOut(given(vertexShader, "tuftTall"), "tuftPaint");
    const paint = worksOut(given(vertexShader, "tuftColor").replace(/tuftPaint\.rgb/g, "tuftPaint"), "tuftPaint");
    for (let i = 0; i < TUFTS; i++) {
      const at = (row * TUFTS + i) * 4;
      const tuft = { x: numbers[at], y: numbers[at + 1], z: numbers[at + 2], w: numbers[at + 3] };
      const [paints, lies, ways] = [bytes(tuft.x), bytes(tuft.y), bytes(tuft.z)];
      const sown = { x: cornerX, y: cornerZ, z: 0 };
      expect(worksOut(rootX, "sown", "tuftLies")(sown, part(lies))).toBeCloseTo(stood[i].x, 1);
      expect(worksOut(rootZ, "sown", "tuftLies")(sown, part(lies))).toBeCloseTo(stood[i].z, 1);
      expect(Math.abs(worksOut(inScript(rootY), "tuft")(tuft) - (y + stood[i].x / 100))).toBeLessThan(0.004);
      expect(Math.abs(tall({ w: paints[3] }) - stood[i].tall)).toBeLessThan(0.002);
      for (let k = 0; k < 3; k++) expect(Math.abs(paint(paints[k]) - color[k])).toBeLessThan(0.006);
      for (let k = 0; k < 2; k++) expect(Math.abs(ways[k] * 2 - 1 - way[k])).toBeLessThan(0.01);
    }
    expect(given(vertexShader, "tuftFaces")).toBe("tuftWays.xy * 2.0 - 1.0");
  });

  it("lets as much of it stand as the meadow lists, so far away", () => {
    const [near, share] = [worksOut(given(vertexShader, "near"), "away", "uGrassReach"), worksOut(returned(vertexShader, "thicknessAt"), "near")];
    for (const reach of [REACH[1], REACH[2]]) {
      for (let away = 0; away < reach.last + 3; away += 0.37) expect(share(near(away, { x: reach.full, y: reach.last }))).toBeCloseTo(thickness(away, reach), 5);
    }
    const up = worksOut(given(vertexShader, "comesUp"), "share", "rank");
    // The first tuft of a square stands to the last, and none stands where the share is nothing.
    expect(up(0, 0.005)).toBe(0);
    expect(up(1, 0.995)).toBe(1);
    expect(up(0.5, 0.2)).toBe(1);
    expect(up(0.5, 0.8)).toBe(0);
    expect(up(0.5, 0.52)).toBeGreaterThan(0);
    expect(up(0.5, 0.52)).toBeLessThan(1);
  });

  it("paints the foot of a blade just as the ground is painted there", () => {
    const tone = worksOut(given(vertexShader, "tint"), "color", "tuftWays", "tuftOwn", "top", "share", "vec3");
    const vec3 = (...all: number[]) => all[0];
    for (const luck of [0, 0.5, 1]) {
      expect(tone(1, { w: luck }, { x: luck }, 0, 1, vec3 as never)).toBe(1);
      expect(tone(1.3, { w: luck }, { x: luck }, 1, 1, vec3 as never)).toBeGreaterThan(1);
      // The last of them are hardly to be told from the ground.
      expect(tone(1.3, { w: luck }, { x: luck }, 1, 0.02, vec3 as never)).toBeLessThan(1.2);
    }
    expect(vertexShader).toContain("vColor = vec4( tuftColor * tint, 1.0 );");
  });

  it("lights it as the ground there is lit, from whichever side it is seen", () => {
    expect(given(vertexShader, "objectNormal")).toMatch(/tuftFaces/);
    expect(fragmentShader).toContain("float faceDirection = 1.0;");
    expect(fragmentShader).not.toContain("gl_FrontFacing");
  });

  it("holds its foot still in the wind, and stands still when the wind does", () => {
    for (const name of ["windX", "windZ"]) {
      const wind = worksOut(given(vertexShader, name), "breeze", "flutter", "top", "uSway", "sin", "cos");
      expect(wind(1, 0.02, 0, 1, Math.sin as never, Math.cos as never)).toBeCloseTo(0, 9);
      expect(wind(1, 0.02, 1, 0, Math.sin as never, Math.cos as never)).toBeCloseTo(0, 9);
      expect(Math.abs(wind(1, 0.02, 1, 1, Math.sin as never, Math.cos as never))).toBeGreaterThan(0.02);
    }
  });

  it("parts for Milo's feet, and not for him on a roof above it", () => {
    const parts = worksOut(given(vertexShader, "parts"), "apart", "root", "uMilo");
    expect(parts(0.05, { y: 2 }, { y: 2 })).toBe(1);
    expect(parts(0.35, { y: 2 }, { y: 2.05 })).toBeGreaterThan(0.1);
    expect(parts(0.8, { y: 2 }, { y: 2 })).toBe(0);
    expect(parts(0.05, { y: 2 }, { y: 4 })).toBe(0);
  });

  it("lies low while a game is played", () => {
    expect(LIES_LOW).toBeLessThanOrEqual(0.5);
    const high = worksOut(given(vertexShader, "high"), "tall", "uStands", "parts");
    expect(high(0.2, LIES_LOW, 0)).toBeCloseTo(0.2 * LIES_LOW, 6);
    expect(high(0.2, 1, 0)).toBeCloseTo(0.2, 6);
    expect(high(0.2, 1, 1)).toBeLessThan(0.12);
  });

  it("reads the wind, Milo and the meadow from where all others do", () => {
    expect(shader.uniforms.uMeadow).toBe(bladeUniforms.uMeadow);
    for (const name of ["uTime", "uSway", "uMilo", "uEye", "uGrassReach", "uStands"]) expect(shader.uniforms[name], name).toBeDefined();
  });

  it("has no share in what is painted on the crowns of trees", () => {
    expect(vertexShader).not.toContain("vCoatAt");
  });
});

describe("the grass as it is drawn", () => {
  it("is one mesh for all of it, which takes shadows and throws none", () => {
    const turf: Turf = { look: () => undefined, tall: () => 0 };
    const meadow = new Meadow(turf, REACH[1], 40);
    const mesh = newGrass(meadow);
    expect(mesh.geometry.attributes.sown).toBe(meadow.sown);
    expect(mesh.receiveShadow).toBe(true);
    expect(mesh.castShadow).toBe(false);
    expect(mesh.frustumCulled).toBe(false);
    expect(mesh.name).toBe("grass");
    expect((mesh.geometry as THREE.InstancedBufferGeometry).instanceCount).toBe(0);
  });
});
