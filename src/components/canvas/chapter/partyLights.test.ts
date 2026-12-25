/** The lanterns under the families' clouds with the soft light round them, and the soft lights in the sky over the great cloud. */
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { GUEST_WORLDS, type GuestWorld } from "@/game/chapter/cast";
import { SOFT, SOFT_SHAPES, SOFT_TONES, howBright, howOpen, type SoftLight } from "@/game/chapter/softLights";
import { angleDelta } from "@/game/core/math";
import { apart, lightness, strength } from "@/test/colours";
import { bounds, corners, ready, triangles } from "@/test/models";
import { boatOf, type Puff } from "./clouds";
import type { DrawnCloud } from "./cloudMeshes";
import { PARTY_LOOK } from "./looks";
import { LAMPS_EACH, OUTLINE, PartyLights, SOFT_COLOURS, SOFT_DOTS, buildCloudLamp, cloudLamps, dotsOf } from "./partyLights";
import { STRING_HALOS } from "./partyThings";
import { newLook } from "./snoring";

const cloud = (world: GuestWorld, at: Partial<DrawnCloud> = {}): DrawnCloud => ({ world, x: 0, y: 0, z: 0, yaw: 0, boat: 1, ...newLook(), ...at });
/** How far inside a puff a point is: less than 1 is inside. */
const inPuff = (puff: Puff, x: number, y: number, z: number) => Math.hypot((x - puff.x) / puff.sx, (y - puff.y) / puff.sy, (z - puff.z) / puff.sz);
const lamp = buildCloudLamp();

describe("the lanterns under a family's cloud", () => {
  it("hang from its rim on every side, in different colours, clear of the cloud and of its face", () => {
    const { min, max } = bounds(corners(lamp));
    expect(max.y).toBeCloseTo(0.12, 1);
    for (const world of GUEST_WORLDS) {
      const lamps = cloudLamps(world);
      const puffs = boatOf(world);
      expect(lamps).toHaveLength(LAMPS_EACH);
      expect(new Set(lamps.map((one) => one.tone)).size).toBe(LAMPS_EACH);
      for (const { x, y, z } of lamps) {
        const where = `${world}: the lantern at ${x.toFixed(1)}, ${z.toFixed(1)}`;
        // Its string comes out of the cloud, its paper hangs in the open air.
        expect(Math.min(...puffs.map((puff) => inPuff(puff, x, y + max.y, z))), where).toBeLessThan(1);
        for (const puff of puffs) expect(inPuff(puff, x, y + min.y * 0.55, z), where).toBeGreaterThan(1);
        // Not so low that anybody on the ground would have it in their face.
        expect(y + min.y, where).toBeGreaterThan(-3.1);
        // The face is in front.
        expect(z > puffs[0].z && Math.abs(x) < puffs[0].sx, where).toBe(false);
      }
      // On both sides, and behind it.
      expect(lamps.filter((one) => one.x > 1).length).toBe(LAMPS_EACH / 2);
      expect(lamps.filter((one) => one.x < -1).length).toBe(LAMPS_EACH / 2);
      for (const [i, a] of lamps.entries()) for (const b of lamps.slice(i + 1)) expect(Math.hypot(a.x - b.x, a.z - b.z), world).toBeGreaterThan(1.6);
    }
  });

  it("are little to draw, and take their colour from where they hang: pale by the light, deep at both ends", () => {
    ready(lamp);
    expect(triangles(lamp)).toBeLessThan(120);
    const { position, traits } = lamp.attributes;
    const out = (i: number) => Math.hypot(position.getX(i), position.getZ(i));
    const all = Array.from({ length: position.count }, (_, i) => i);
    const widest = Math.max(...all.map(out));
    for (const i of all) if (out(i) > widest - 0.01) expect(traits.getX(i)).toBeLessThan(0.4);
    expect(Math.max(...all.map((i) => traits.getX(i)))).toBeCloseTo(1, 5);
  });
});

/** How far a dot is turned from a direction, both counted from the top to the right. */
const angleTo = ([x, y]: readonly number[], turn: number): number => angleDelta(turn, Math.atan2(x, y));

describe("the soft lights in the sky", () => {
  it("are shapes to be known at a look, each of as many dots", () => {
    const turned = Object.fromEntries(SOFT_SHAPES.map((shape) => [shape, dotsOf(shape)]));
    for (const shape of SOFT_SHAPES) {
      const dots = turned[shape];
      expect(dots, shape).toHaveLength(SOFT_DOTS);
      const far = dots.map(([x, y, z]) => Math.hypot(x, y, z));
      expect(Math.max(...far), shape).toBeLessThan(1.02);
      expect(Math.max(...far), shape).toBeGreaterThan(0.9);
      // They all face whoever is at the party; only the ball is as deep as it is wide.
      const deep = Math.max(...dots.map(([, , z]) => Math.abs(z)));
      if (shape === "ball") expect(deep).toBeGreaterThan(0.8);
      else expect(deep, shape).toBeLessThan(0.2);
      // As wide to the left as to the right.
      const across = dots.map(([x]) => x);
      expect(Math.max(...across) + Math.min(...across), shape).toBeCloseTo(0, 0);
      // No two dots so near that they are one.
      let nearest = Infinity;
      dots.forEach((a, i) => dots.slice(i + 1).forEach((b) => (nearest = Math.min(nearest, Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])))));
      expect(nearest, shape).toBeGreaterThan(0.06);
    }
    // The point of the heart is at the bottom in the middle, and there is a dent at its top.
    const heart = [...turned.heart].sort((a, b) => a[1] - b[1]);
    expect(Math.abs(heart[0][0])).toBeLessThan(0.1);
    expect(Math.max(...turned.heart.filter(([x]) => Math.abs(x) < 0.08).map(([, y]) => y))).toBeLessThan(heart[heart.length - 1][1] - 0.12);
    // The star has a tip at its top, the ring a hole.
    const star = [...turned.star].sort((a, b) => b[1] - a[1]);
    expect(Math.abs(star[0][0])).toBeLessThan(0.05);
    expect(Math.min(...turned.ring.map(([x, y]) => Math.hypot(x, y)))).toBeGreaterThan(0.5);
    // The ball is as high as it is wide, and the flower has five petals, with deep dents between them.
    expect(Math.max(...turned.ball.map(([, y]) => Math.abs(y)))).toBeGreaterThan(0.9);
    const petals = turned.flower.slice(0, OUTLINE);
    for (let i = 0; i < 5; i++) {
      const at = (turn: number) => petals.reduce((a, b) => (Math.abs(angleTo(b, turn)) < Math.abs(angleTo(a, turn)) ? b : a));
      const [tip, dent] = [at((i / 5) * 2 * Math.PI), at(((i + 0.5) / 5) * 2 * Math.PI)].map(([x, y]) => Math.hypot(x, y));
      expect(tip, `petal ${i}`).toBeGreaterThan(0.85);
      expect(dent, `after petal ${i}`).toBeLessThan(0.6);
    }
  });

  it("stand out from the evening sky behind them, in colours that are plain to tell apart", () => {
    expect(SOFT_COLOURS).toHaveLength(SOFT_TONES);
    const { top, middle } = PARTY_LOOK.sky;
    SOFT_COLOURS.forEach(([outer, inner], i) => {
      expect(Math.max(apart(outer, middle), apart(inner, middle)), outer).toBeGreaterThan(0.12);
      expect(Math.max(apart(outer, top), apart(inner, top)), outer).toBeGreaterThan(0.12);
      for (const [other] of SOFT_COLOURS.slice(i + 1)) expect(apart(outer, other), `${outer} and ${other}`).toBeGreaterThan(0.07);
      expect(lightness(inner)).toBeGreaterThan(lightness(outer));
      expect(strength(outer), outer).toBeGreaterThan(0.09);
    });
  });
});

describe("drawing them", () => {
  const light = (over: Partial<SoftLight> = {}): SoftLight => ({ n: 0, at: 0, x: 5, y: 25, z: -33, shape: "star", tone: 2, ...over });
  const parts = (drawn: PartyLights) => {
    const lamps = drawn.group.children.find((child) => child instanceof THREE.InstancedMesh) as THREE.InstancedMesh;
    const [halos, dots] = drawn.group.children.filter((child) => child instanceof THREE.Points) as THREE.Points<THREE.BufferGeometry, THREE.PointsMaterial>[];
    return { lamps, halos, dots };
  };

  it("moves the lanterns and their light with the clouds they hang from", () => {
    const drawn = new PartyLights(new THREE.Texture());
    const { lamps, halos } = parts(drawn);
    const clouds = [cloud("forest", { x: 10, y: 20, z: -5, yaw: Math.PI / 2 }), cloud("castle", { x: -30, y: 14, z: 8, yaw: 0 })];
    drawn.draw({ clouds, lights: [], now: 3, still: false });
    expect(lamps.count).toBe(2 * LAMPS_EACH);
    const matrix = new THREE.Matrix4();
    const at = new THREE.Vector3();
    const { position } = halos.geometry.attributes;
    cloudLamps("forest").forEach((one, i) => {
      lamps.getMatrixAt(i, matrix);
      at.setFromMatrixPosition(matrix);
      // A quarter turn to the left: what was ahead is now to the east.
      expect(at.x).toBeCloseTo(10 + one.z, 4);
      expect(at.y).toBeCloseTo(20 + one.y, 4);
      expect(at.z).toBeCloseTo(-5 - one.x, 4);
      const halo = new THREE.Vector3().fromBufferAttribute(position as THREE.BufferAttribute, STRING_HALOS.length + i);
      expect(halo.distanceTo(at)).toBeLessThan(0.8);
      expect(halo.y).toBeLessThan(at.y);
    });
    // Each in the colour it is to have, wherever its cloud stands in the row.
    const colour = new THREE.Color();
    const told = (i: number) => (lamps.getColorAt(i, colour), colour.getHexString());
    const alone = [told(0), told(LAMPS_EACH)];
    drawn.draw({ clouds: [clouds[1], clouds[0]], lights: [], now: 3.1, still: false });
    expect([told(LAMPS_EACH), told(0)]).toEqual(alone);
    expect(halos.geometry.drawRange.count).toBe(STRING_HALOS.length + 2 * LAMPS_EACH);
    drawn.draw({ clouds: [], lights: [], now: 4, still: false });
    expect(lamps.count).toBe(0);
    expect(halos.geometry.drawRange.count).toBe(STRING_HALOS.length);
    drawn.dispose();
  });

  it("has a soft light round every lantern on the strings, as wide as it is to be", () => {
    const drawn = new PartyLights(new THREE.Texture());
    drawn.draw({ clouds: [], lights: [], now: 0, still: true });
    const { position, wide } = parts(drawn).halos.geometry.attributes;
    STRING_HALOS.forEach((halo, i) => {
      expect(new THREE.Vector3().fromBufferAttribute(position as THREE.BufferAttribute, i).distanceTo(new THREE.Vector3(halo.x, halo.y, halo.z))).toBeLessThan(1e-4);
      expect(wide.getX(i)).toBeCloseTo(halo.wide, 5);
    });
    drawn.dispose();
  });

  it("breathes, slowly, and holds still with less motion", () => {
    const drawn = new PartyLights(new THREE.Texture());
    const strength = (now: number, still: boolean) => {
      drawn.draw({ clouds: [], lights: [], now, still });
      return parts(drawn).halos.material.opacity;
    };
    const moving = [0, 1, 2, 3, 4, 5, 6].map((now) => strength(now, false));
    expect(Math.max(...moving) - Math.min(...moving)).toBeGreaterThan(0.01);
    expect(Math.max(...moving) - Math.min(...moving)).toBeLessThan(0.1);
    expect(new Set([0, 1, 2, 3].map((now) => strength(now, true))).size).toBe(1);
    drawn.dispose();
  });

  it("opens a light round its middle, and lets it fade", () => {
    const drawn = new PartyLights(new THREE.Texture());
    const { dots } = parts(drawn);
    const { position, color } = dots.geometry.attributes;
    const shown = dotsOf("star");
    for (const t of [0.2, 0.9, 2.5]) {
      drawn.draw({ clouds: [], lights: [light({ at: 10 })], now: 10 + t, still: false });
      expect(dots.visible).toBe(true);
      expect(dots.geometry.drawRange.count).toBe(SOFT_DOTS);
      const wide = SOFT.wide * howOpen(t, false);
      for (const i of [0, 7, 30, SOFT_DOTS - 1]) {
        expect(position.getX(i)).toBeCloseTo(5 + shown[i][0] * wide, 3);
        expect(color.getW(i)).toBeCloseTo(howBright(t), 3);
        // It sinks a little on the way, as something that floats does.
        expect(position.getY(i)).toBeLessThan(25 + shown[i][1] * wide + 1e-3);
        expect(position.getY(i)).toBeGreaterThan(25 + shown[i][1] * wide - 1.3);
      }
    }
    drawn.draw({ clouds: [], lights: [light(), light({ n: 1, tone: 4, shape: "ring", x: -9 }), light({ n: 2 })], now: 1, still: true });
    expect(dots.geometry.drawRange.count).toBe(3 * SOFT_DOTS);
    // The outline in its own strong colour, and what is inside it in the pale one that goes with it.
    [2, 4, 2].forEach((tone, n) => {
      for (const [i, shade] of [[0, 0], [OUTLINE - 1, 0], [OUTLINE, 1], [SOFT_DOTS - 1, 1]]) {
        const { r, g, b } = new THREE.Color(SOFT_COLOURS[tone][shade]);
        const at = n * SOFT_DOTS + i;
        [color.getX(at) - r, color.getY(at) - g, color.getZ(at) - b].forEach((off) => expect(off, `light ${n}, dot ${i}`).toBeCloseTo(0, 5));
      }
    });
    drawn.draw({ clouds: [], lights: [], now: 20, still: false });
    expect(dots.visible).toBe(false);
    drawn.dispose();
  });

  it("lets it sink softly by about a metre as it fades, and not at all with less motion", () => {
    const drawn = new PartyLights(new THREE.Texture());
    const { position } = parts(drawn).dots.geometry.attributes;
    const [[, top]] = dotsOf("star");
    const sunk = (t: number, still: boolean) => {
      drawn.draw({ clouds: [], lights: [light({ at: 10 })], now: 10 + t, still });
      return 25 + top * SOFT.wide * howOpen(t, still) - position.getY(0);
    };
    for (const t of [0.5, 2, SOFT.lasts - 0.01]) expect(sunk(t, true), `${t}`).toBeCloseTo(0, 4);
    expect(sunk(SOFT.lasts - 0.01, false)).toBeGreaterThan(0.8);
    let before = sunk(0, false);
    for (let t = 0; t < SOFT.lasts; t += 1 / 30) {
      const now = sunk(t, false);
      expect(now).toBeGreaterThanOrEqual(before - 1e-4);
      expect((now - before) * 30).toBeLessThan(1);
      before = now;
    }
    drawn.dispose();
  });

  it("tells the picture card of whatever has moved, every time", () => {
    const drawn = new PartyLights(new THREE.Texture());
    const { lamps, halos, dots } = parts(drawn);
    const all = { ...halos.geometry.attributes, lamps: lamps.instanceMatrix, tints: lamps.instanceColor!, dots: dots.geometry.attributes.position, inks: dots.geometry.attributes.color } as Record<string, THREE.BufferAttribute>;
    expect(Object.keys(all)).toHaveLength(7);
    let before = Object.fromEntries(Object.entries(all).map(([name, { version }]) => [name, version]));
    for (let i = 0; i < 3; i++) {
      drawn.draw({ clouds: [cloud("snow", { x: i })], lights: [light()], now: i * 0.1, still: false });
      for (const [name, { version }] of Object.entries(all)) expect(version, name).toBeGreaterThan(before[name]);
      before = Object.fromEntries(Object.entries(all).map(([name, { version }]) => [name, version]));
    }
    drawn.dispose();
  });

  it("is drawn after the soft shadows on the ground, and wherever the camera looks, for its things are never all in one place", () => {
    const drawn = new PartyLights(new THREE.Texture());
    const { lamps, halos, dots } = parts(drawn);
    for (const lights of [halos, dots]) expect(lights.renderOrder).toBeGreaterThan(2);
    expect([lamps, halos, dots].map((one) => one.frustumCulled)).toEqual([false, false, false]);
    drawn.dispose();
  });

  it("gives back what is its own when the party is over, and leaves the soft spot alone, which others use as well", () => {
    const glow = new THREE.Texture();
    const drawn = new PartyLights(glow);
    const { lamps, halos, dots } = parts(drawn);
    const gone: string[] = [];
    glow.addEventListener("dispose", () => gone.push("the soft spot"));
    [lamps, halos, dots].forEach(({ geometry, material }, i) => {
      geometry.addEventListener("dispose", () => gone.push(`geometry ${i}`));
      (material as THREE.Material).addEventListener("dispose", () => gone.push(`material ${i}`));
    });
    lamps.addEventListener("dispose", () => gone.push("the copies"));
    drawn.dispose();
    expect(gone.sort()).toEqual(["geometry 0", "geometry 1", "geometry 2", "material 0", "material 1", "material 2", "the copies"]);
  });

  it("has room for as many as there ever are, and is drawn with three calls", () => {
    const drawn = new PartyLights(new THREE.Texture());
    const { lamps, dots } = parts(drawn);
    expect(drawn.group.children).toHaveLength(3);
    expect(lamps.instanceMatrix.count).toBe(GUEST_WORLDS.length * LAMPS_EACH);
    expect(dots.geometry.attributes.position.count).toBe(SOFT.most * SOFT_DOTS);
    // Adding light to a bright sky would not show: the soft lights lie over it.
    expect(dots.material.blending).toBe(THREE.NormalBlending);
    for (const { material } of [dots, parts(drawn).halos]) {
      expect(material.depthWrite).toBe(false);
      expect(material.fog).toBe(false);
    }
    drawn.dispose();
  });

  it("changes the programs of three where it means to", () => {
    const drawn = new PartyLights(new THREE.Texture());
    const { lamps, halos, dots } = parts(drawn);
    const made = (material: THREE.Material, name: "basic" | "points") => {
      const shader = { uniforms: {}, vertexShader: THREE.ShaderLib[name].vertexShader, fragmentShader: THREE.ShaderLib[name].fragmentShader } as Parameters<THREE.Material["onBeforeCompile"]>[0];
      material.onBeforeCompile(shader, null as unknown as THREE.WebGLRenderer);
      return shader;
    };
    expect(made(halos.material, "points").vertexShader).toContain("gl_PointSize = size * wide;");
    expect(made(halos.material, "points").fragmentShader).toContain("diffuseColor.a *= visible");
    expect(made(dots.material, "points").fragmentShader).toContain("gl_PointCoord");
    const tinted = made(lamps.material as THREE.Material, "basic");
    expect(tinted.vertexShader).toContain("mix( vec3( 1.0 ), instanceColor.rgb, traits.x )");
    expect(tinted.fragmentShader).toContain("visible <= grain");
    // Each has a program of its own.
    expect(new Set([lamps.material as THREE.Material, halos.material, dots.material].map((one) => one.customProgramCacheKey())).size).toBe(3);
    drawn.dispose();
  });
});
