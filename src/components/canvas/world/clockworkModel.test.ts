import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { apart } from "@/test/colours";
import { bounds, corners, facesOf, paintedIn, triangles } from "@/test/models";
import { buildClockwork, CLOCKWORK as C } from "./clockworkModel";
import { buildJobModels, JOB_SOLIDS } from "./jobModels";

const { base, before, after } = buildClockwork();
const middle = (points: readonly THREE.Vector3[]) => points.reduce((sum, p) => sum.add(p), new THREE.Vector3()).divideScalar(points.length);

/** How much of the colour of its place each corner of a model takes. */
const tints = (geometry: THREE.BufferGeometry) => Array.from({ length: geometry.attributes.traits.count }, (_, i) => geometry.attributes.traits.getX(i));

describe("the clockwork robots of Cogwheel City", () => {
  it("are what the winding job is drawn with, and as round as what stops Milo at them", () => {
    expect(triangles(buildJobModels("wind").after)).toBe(triangles(after));
    expect(JOB_SOLIDS.wind).toEqual({ radius: C.radius, height: C.solid });
    expect(bounds(corners(after)).max.y).toBeGreaterThan(C.solid);
  });

  it("stand on a copper cogwheel with teeth all round it", () => {
    const tips = corners(base).filter((p) => Math.hypot(p.x, p.z) > 0.7);
    const bearings = tips.map((p) => (Math.atan2(p.z, p.x) + Math.PI * 2) % (Math.PI * 2)).sort((a, b) => a - b);
    // Twelve gaps between the teeth, all as wide as each other.
    const gaps = bearings.map((bearing, i) => (i === 0 ? bearing + Math.PI * 2 - bearings[bearings.length - 1] : bearing - bearings[i - 1])).filter((gap) => gap > 0.25);
    expect(gaps).toHaveLength(12);
    for (const gap of gaps) expect(gap).toBeCloseTo(gaps[0], 3);
    expect(paintedIn(base, C.plate).length).toBeGreaterThan(20);
  });

  it("have a key in their back to wind, before and after, and it has turned", () => {
    const keys = [before, after].map((model) => paintedIn(model, C.key));
    for (const key of keys) {
      expect(Math.max(...key.map((p) => p.z))).toBeLessThan(-0.1);
      expect(Math.min(...key.map((p) => p.z))).toBeLessThan(-0.4);
    }
    // Lying flat before; upright after.
    const [flat, upright] = keys.map((key) => bounds(key.filter((p) => p.z < -0.36)));
    expect(flat.max.x - flat.min.x).toBeGreaterThan((flat.max.y - flat.min.y) * 1.2);
    expect(upright.max.y - upright.min.y).toBeGreaterThan((upright.max.x - upright.min.x) * 1.2);
  });

  it("hang their heads with their eyes shut until they are wound up, then stand tall with their eyes open, smiling", () => {
    const [low, high] = [before, after].map((model) => middle(paintedIn(model, C.eye)));
    expect(high.y).toBeGreaterThan(low.y + 0.08);
    // Shut eyes are two thin lines; open ones are round, and lit.
    const eye = (model: THREE.BufferGeometry, colour: string) => bounds(paintedIn(model, colour).filter((p) => p.x > 0.01));
    const [shut, open] = [eye(before, C.eye), eye(after, C.eye)];
    expect(shut.max.y - shut.min.y).toBeLessThan((shut.max.x - shut.min.x) * 0.6);
    expect(open.max.y - open.min.y).toBeGreaterThan((open.max.x - open.min.x) * 0.85);
    expect(paintedIn(before, C.lit)).toHaveLength(0);
    expect(paintedIn(after, C.lit).length).toBeGreaterThan(8);
    expect(bounds(corners(after)).max.y).toBeGreaterThan(bounds(corners(before)).max.y + 0.08);
    // The smile's ends are higher than its middle.
    const smile = paintedIn(after, C.smile);
    const wide = Math.max(...smile.map((p) => p.x));
    expect(middle(smile.filter((p) => Math.abs(p.x) > wide * 0.8)).y).toBeGreaterThan(middle(smile.filter((p) => Math.abs(p.x) < wide * 0.3)).y);
  });

  it("let both arms hang before, and wave one of them after, high beside the head and swaying", () => {
    const hands = [before, after].map((model) => paintedIn(model, C.hand));
    expect(Math.max(...hands[0].map((p) => p.y))).toBeLessThan(0.45);
    const up = hands[1].filter((p) => p.y > 0.7);
    expect(up.length).toBeGreaterThan(8);
    expect(Math.min(...up.map((p) => p.x))).toBeGreaterThan(0.3);
    const { position, traits } = after.attributes;
    const sway = (i: number) => traits.getY(i);
    const waving = Array.from({ length: position.count }, (_, i) => i).filter((i) => position.getY(i) > 0.8 && position.getX(i) > 0.34);
    for (const i of waving) expect(sway(i)).toBeGreaterThan(0.02);
    for (let i = 0; i < position.count; i++) if (position.getY(i) < 0.3) expect(sway(i)).toBe(0);
  });

  it("wear the colour of their place on their coats, before and after, and keep pale faces", () => {
    for (const model of [before, after]) {
      const own = tints(model).filter((t) => t === 1).length / tints(model).length;
      expect(own).toBeGreaterThan(0.1);
      expect(own).toBeLessThan(0.6);
      const face = facesOf(model).filter((f) => f.is(C.face));
      expect(face.length).toBeGreaterThan(20);
      expect(apart(C.face, C.eye)).toBeGreaterThan(0.4);
    }
  });
});
