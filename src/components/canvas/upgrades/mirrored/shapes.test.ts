/** The light copies of what stands on an island: as large as the real thing, in its colours, and of a small part of its triangles. */
import * as THREE from "three";
import { beforeAll, describe, expect, it } from "vitest";
import { bounds, corners, triangles } from "@/test/models";
import { finish } from "../../lib/background";
import { merge, paint } from "../../lib/geometry";
import { simplifierReady } from "../../lib/simplify";
import { lightShapes, offFor } from "./shapes";

const WHITE = { color: new THREE.Color("#ffffff"), shines: false };
const tree = () => merge([paint(new THREE.CylinderGeometry(0.2, 0.3, 2.4, 14).translate(0, 1.2, 0), "#8a5a34"), paint(new THREE.SphereGeometry(1.5, 24, 18).translate(0, 3.4, 0), "#4fae3a")]);
/** Seven houses in a row of 60 m, in one model. */
const street = () => merge(Array.from({ length: 7 }, (_, i) => paint(new THREE.BoxGeometry(5, 4, 5, 6, 6, 6).translate(i * 9 - 27, 2, 0), "#cc4433")));

beforeAll(simplifierReady);

describe("a light copy", () => {
  it("of a tree is as large as the tree, and has a tenth of its triangles", () => {
    const model = tree();
    const [copy, ...more] = finish(lightShapes(model, WHITE));
    expect(more).toEqual([]);
    expect(triangles(copy)).toBeLessThan(triangles(model) / 9);
    expect(Object.keys(copy.attributes).sort()).toEqual(["color", "normal", "position"]);
    const [real, light] = [bounds(corners(model)), bounds(corners(copy))];
    const off = offFor(real);
    for (const end of ["min", "max"] as const) for (const axis of ["x", "y", "z"] as const) expect(Math.abs(light[end][axis] - real[end][axis])).toBeLessThan(off * 1.6);
  });

  it("keeps the colours apart, times that of the material, and says that the sun lights it", () => {
    const [copy] = finish(lightShapes(tree(), { color: new THREE.Color(0.5, 1, 1), shines: false }));
    const { color, position } = copy.attributes;
    const [bark, leaf] = [new THREE.Color("#8a5a34"), new THREE.Color("#4fae3a")];
    for (let i = 0; i < color.count; i++) {
      const own = position.getY(i) > 2.6 ? leaf : position.getY(i) < 1.2 ? bark : null;
      if (own) expect([color.getX(i), color.getY(i), color.getZ(i)].map((part, k) => Math.abs(part - own.toArray()[k] * (k === 0 ? 0.5 : 1))).every((off) => off < 0.01)).toBe(true);
      expect(color.getW(i)).toBe(1);
    }
  });

  it("of a lamp says that it shines by itself", () => {
    const [copy] = finish(lightShapes(paint(new THREE.SphereGeometry(0.3, 12, 8), "#ffe9a8"), { ...WHITE, shines: true }));
    for (let i = 0; i < copy.attributes.color.count; i++) expect(copy.attributes.color.getW(i)).toBe(0);
  });

  it("of a model that reaches far comes in pieces, each of which can be left out by itself", () => {
    const model = street();
    const pieces = finish(lightShapes(model, WHITE));
    expect(pieces.length).toBeGreaterThan(3);
    for (const piece of pieces) {
      const size = bounds(corners(piece)).getSize(new THREE.Vector3());
      expect(size.x).toBeLessThan(20);
    }
    const whole = bounds(pieces.flatMap(corners)).getSize(new THREE.Vector3());
    expect(whole.x).toBeGreaterThan(57);
    expect(whole.y).toBeGreaterThan(3.6);
    expect(pieces.reduce((sum, piece) => sum + triangles(piece), 0)).toBeLessThan(triangles(model) / 10);
  });

  it("leaves the model as it is, and does with one that says nothing but where its corners are", () => {
    const model = tree();
    const before = Float32Array.from(model.attributes.normal.array);
    finish(lightShapes(model, WHITE));
    expect(model.attributes.normal.array).toEqual(before);
    const bare = new THREE.BufferGeometry().setAttribute("position", new THREE.BoxGeometry(2, 2, 2).toNonIndexed().attributes.position);
    const [copy] = finish(lightShapes(bare, { color: new THREE.Color(0.2, 0.4, 0.6), shines: false }));
    expect(copy.attributes.color.getY(0)).toBeCloseTo(0.4);
    expect(triangles(copy)).toBeGreaterThan(7);
  });

  it("is made in short steps, a dense model piece by piece", () => {
    const work = (model: THREE.BufferGeometry) => {
      const making = lightShapes(model, WHITE);
      for (let steps = 0; ; steps++) {
        const { done, value } = making.next();
        if (done) return { steps, pieces: value as THREE.BufferGeometry[] };
      }
    };
    expect(work(street()).steps).toBeGreaterThan(10);
    const ball = paint(new THREE.SphereGeometry(3, 96, 64), "#4fae3a");
    const { steps, pieces } = work(ball);
    expect(steps).toBeGreaterThan(triangles(ball) / 1600 * 4);
    // And it is a ball all the same, without holes that one could see.
    expect(pieces.reduce((sum, piece) => sum + triangles(piece), 0)).toBeLessThan(triangles(ball) / 20);
    for (const piece of pieces) for (const corner of corners(piece)) expect(corner.length()).toBeCloseTo(3, 2);
  });
});
