import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { BALL } from "@/game/logic/ball";
import { MARBLE_FRIENDS } from "@/game/logic/marbleRun";
import { apart } from "@/test/colours";
import { corners, triangles } from "@/test/models";
import { sharedUniforms } from "../../lib/materials";
import { BALL_PAINT, BALL_TINTS, ballStrength, buildBubble, bubbleField, HALVES, newBubble } from "./bubble";
import { GROUND, LINING } from "./palette";

type Shader = Parameters<THREE.Material["onBeforeCompile"]>[0];

const smoothstep = (low: number, high: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - low) / (high - low)));
  return t * t * (3 - 2 * t);
};

/** Works out what is painted on a ball at a spot just as the graphics card does, from the very lines it is given. */
const paint = new Function("p", "soft", "abs", "max", "min", "smoothstep", `${BALL_PAINT.replace(/\bfloat\b/g, "const")}; return { open, rim, bar, knob };`) as (...all: unknown[]) => { open: number; rim: number; bar: number; knob: number };
const paintAt = (p: THREE.Vector3, soft = 0.004) => paint(p, soft, Math.abs, Math.max, Math.min, smoothstep);

/** How strongly a half of a ball shows at a spot when its paint has melted so far, and how much of that is cream and not its own colour. */
function shownAt(half: keyof typeof HALVES, p: THREE.Vector3, axle: THREE.Vector3, melt: number): { strength: number; cream: number } {
  const lines = `${BALL_PAINT}${ballStrength(half)}`.replace(/\bfloat\b/g, "const");
  const work = new Function("p", "soft", "round", "melt", "abs", "max", "min", "smoothstep", "mix", `${lines}; return { strength, cream };`) as (...all: unknown[]) => { strength: number; cream: number };
  return work(p, 0.004, Math.abs(p.dot(axle)), melt, Math.abs, Math.max, Math.min, smoothstep, (a: number, b: number, t: number) => a + (b - a) * t);
}

/** Spots spread evenly all over a ball. */
const SPOTS = Array.from({ length: 4000 }, (_, i) => {
  const y = 1 - (2 * (i + 0.5)) / 4000;
  const a = i * Math.PI * (3 - Math.sqrt(5));
  return new THREE.Vector3(Math.cos(a) * Math.sqrt(1 - y * y), y, Math.sin(a) * Math.sqrt(1 - y * y));
});

function programOf(material: THREE.Material): Shader {
  const { vertexShader, fragmentShader } = THREE.ShaderLib.lambert;
  const shader = { uniforms: {}, vertexShader, fragmentShader } as unknown as Shader;
  material.onBeforeCompile(shader, null as never);
  return shader;
}

describe("the big clear balls", () => {
  it("are round, just as big as the rules have them, and made of few triangles", () => {
    const bubble = buildBubble();
    for (const corner of corners(bubble)) expect(corner.length()).toBeCloseTo(BALL.radius, 4);
    expect(triangles(bubble)).toBeLessThanOrEqual(720);
    const { position, normal } = bubble.attributes;
    for (let i = 0; i < position.count; i += 7) {
      const [at, out] = [new THREE.Vector3().fromBufferAttribute(position, i).normalize(), new THREE.Vector3().fromBufferAttribute(normal, i)];
      expect(at.dot(out)).toBeGreaterThan(0.9999);
    }
  });

  it("are open: six round windows with nothing in them, each with a bright rim, and bars and knobs between", () => {
    for (const middle of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) {
      const window = new THREE.Vector3(...middle);
      const aside = new THREE.Vector3(middle[1], middle[2], middle[0]);
      // Out from the middle of the window: nothing, then the rim, then the clear skin.
      const along = (degrees: number) => paintAt(window.clone().applyAxisAngle(aside, (degrees * Math.PI) / 180));
      expect(along(0)).toMatchObject({ open: 1, rim: 0, bar: 0, knob: 0 });
      expect(along(18)).toMatchObject({ open: 1, rim: 0, bar: 0 });
      expect(along(27)).toMatchObject({ open: 0, rim: 1 });
      expect(along(40)).toMatchObject({ open: 0, rim: 0 });
      // Half-way to the next window there is a bar.
      expect(along(45).bar).toBe(1);
    }
    expect(paintAt(new THREE.Vector3(1, -1, 1).normalize())).toMatchObject({ open: 0, rim: 0, bar: 0, knob: 1 });
  });

  it("are mostly clear, so that whoever is inside is plain to see", () => {
    const covered = SPOTS.filter((spot) => {
      const { rim, bar, knob } = paintAt(spot);
      return Math.max(rim, bar, knob) > 0.5;
    }).length;
    expect(covered / SPOTS.length).toBeLessThan(0.33);
    expect(covered / SPOTS.length).toBeGreaterThan(0.15);
    const windows = SPOTS.filter((spot) => paintAt(spot).open > 0.5).length;
    expect(windows / SPOTS.length).toBeGreaterThan(0.2);
  });

  it("keep their colour as they roll, when what is painted on them runs together into rings that stand still", () => {
    const axle = new THREE.Vector3(0.3, 0.5, -0.8).normalize();
    const SOME = SPOTS.filter((_, i) => i % 5 === 0);
    for (const half of ["far", "near"] as const) {
      const colour = (melt: number) => SOME.reduce((sum, spot) => {
        const { strength, cream } = shownAt(half, spot, axle, melt);
        return sum + strength * (1 - cream);
      }, 0) / SOME.length;
      const [still, half_way, rolling] = [0, 0.5, 1].map(colour);
      expect(still).toBeGreaterThan(0.15);
      expect(rolling, half).toBeGreaterThan(still * 0.85);
      expect(rolling, half).toBeLessThan(still * 1.25);
      expect(half_way, half).toBeGreaterThan(still * 0.8);
      // Whoever is inside still shows through all of it.
      for (const spot of SOME) expect(shownAt(half, spot, axle, 1).strength).toBeLessThan(0.75);
      // Turning about its axle changes nothing that is to be seen.
      const spot = new THREE.Vector3(0.6, 0.64, 0.48).normalize();
      const turned = spot.clone().applyAxisAngle(axle, 1.1);
      expect(shownAt(half, turned, axle, 1).strength).toBeCloseTo(shownAt(half, spot, axle, 1).strength, 6);
      expect(shownAt(half, turned, axle, 0).strength).not.toBeCloseTo(shownAt(half, spot, axle, 0).strength, 2);
    }
  }, 20_000);

  it("are each in a colour of their own, plain to see on the run and on the grass", () => {
    const all = Object.entries(BALL_TINTS);
    expect(Object.keys(BALL_TINTS).sort()).toEqual(["milo", ...MARBLE_FRIENDS].sort());
    all.forEach(([one, colour], i) => {
      for (const [other, its] of all.slice(i + 1)) expect(apart(colour, its), `${one} and ${other}`).toBeGreaterThan(0.09);
      for (const ground of [GROUND.grass, ...Object.values(LINING)]) if (typeof ground === "string") expect(apart(colour, ground), `${one} on ${ground}`).toBeGreaterThan(0.09);
    });
  });

  it("are drawn in two halves, what is behind whoever is inside and what is before them, neither hiding anything", () => {
    const [far, near] = [newBubble("far"), newBubble("near")];
    expect(far.side).toBe(THREE.BackSide);
    expect(near.side).toBe(THREE.FrontSide);
    for (const material of [far, near]) {
      expect(material.transparent).toBe(true);
      expect(material.depthWrite).toBe(false);
      const { vertexShader, fragmentShader, uniforms } = programOf(material);
      // The paint is that of this very ball, turned with it, and melts with its own speed.
      expect(vertexShader).toContain("attribute vec4 spin;");
      expect(vertexShader).toContain("vSpot = position;");
      expect(fragmentShader).toContain(BALL_PAINT);
      expect(fragmentShader).toContain(ballStrength(material === far ? "far" : "near"));
      expect(fragmentShader).toContain("float round = abs( dot( p, vSpin.xyz ) );");
      expect(fragmentShader).toContain("float melt = vSpin.w;");
      // It melts away before the lens and in front of Milo, as all that glows does.
      expect(uniforms.uFocus).toBe(sharedUniforms.uFocus);
      expect(fragmentShader).toContain("smoothstep( 1.4, 4.0, vSeeDepth )");
      expect(fragmentShader).not.toContain("#include <color_fragment>");
    }
    expect(far.customProgramCacheKey()).not.toBe(near.customProgramCacheKey());
  });

  it("have room in their field for everybody who races", () => {
    const { geometry, spin } = bubbleField();
    expect(spin.count).toBe(MARBLE_FRIENDS.length + 1);
    expect(spin.itemSize).toBe(4);
    expect(geometry.getAttribute("spin")).toBe(spin);
  });
});
