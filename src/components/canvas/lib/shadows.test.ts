import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { ball, box, merge, part } from "./geometry";
import { CHEAP_SHADOW, castersFirst, withSimpleShadow } from "./shadows";

const SUN = new THREE.Vector3(0.4, 0.8, 0.45).normalize();

/** Every triangle of a model in the order it is drawn, whether it has an index or not. */
function trianglesOf(geometry: THREE.BufferGeometry, from = 0, count = Infinity) {
  const { position, color } = geometry.attributes;
  const corner = (i: number) => (geometry.index ? geometry.index.getX(i) : i);
  const all = geometry.index ? geometry.index.count : position.count;
  const found: { away: number; text: string }[] = [];
  const [a, b, c] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  for (let i = from; i < Math.min(all, from + count); i += 3) {
    const [p, q, r] = [corner(i), corner(i + 1), corner(i + 2)];
    a.fromBufferAttribute(position, p);
    b.fromBufferAttribute(position, q);
    c.fromBufferAttribute(position, r);
    const text = [a, b, c].map((v) => v.toArray().map((n) => n.toFixed(4)).join(",")).join(" ") + ` ${color.getX(p).toFixed(3)}`;
    found.push({ away: -b.sub(a).cross(c.sub(a)).normalize().dot(SUN), text });
  }
  return found;
}

/** As the renderer does: the picture for the sun is drawn between these two calls. */
function whileTheSunLooks<T>(geometry: THREE.BufferGeometry, look: () => T): T {
  const any = {} as never;
  CHEAP_SHADOW.onBeforeShadow(any, any, any, any, geometry, any, any);
  const seen = look();
  CHEAP_SHADOW.onAfterShadow(any, any, any, any, geometry, any, any);
  return seen;
}

const models: [string, () => THREE.BufferGeometry][] = [
  ["with an index", () => merge([part(ball(1, 1), "#ff0000"), part(ball(0.5, 1), "#00ff00", { p: [2, 0, 0] })])],
  ["without one", () => merge([part(box(1, 1, 1), "#ff0000").toNonIndexed(), part(ball(0.5, 1), "#00ff00", { p: [2, 0, 0] })])],
];

describe("shadows for less", () => {
  it.each(models)("puts what the sun's picture takes first, in a model %s, and loses nothing", (_, build) => {
    const before = trianglesOf(build());
    const geometry = castersFirst(build(), SUN);
    const after = trianglesOf(geometry);
    expect(after.map((t) => t.text).sort()).toEqual(before.map((t) => t.text).sort());

    const cast = whileTheSunLooks(geometry, () => ({ ...geometry.drawRange }));
    expect(cast.start).toBe(0);
    // Every triangle turned away from the sun is in it, and none of those that face it.
    expect(trianglesOf(geometry, 0, cast.count).every((t) => t.away > -0.01)).toBe(true);
    expect(trianglesOf(geometry, cast.count).every((t) => t.away < 0)).toBe(true);
    expect(cast.count / 3).toBeGreaterThan(after.length * 0.3);
    expect(cast.count / 3).toBeLessThan(after.length * 0.7);
  });

  it("shows the eye the whole model, before the sun has looked and after", () => {
    for (const [, build] of models) {
      const geometry = castersFirst(build(), SUN);
      const whole = trianglesOf(geometry).length * 3;
      const all = () => Math.min(geometry.drawRange.count, whole) - geometry.drawRange.start;
      expect(all()).toBe(whole);
      whileTheSunLooks(geometry, () => expect(all()).toBeLessThan(whole));
      expect(all()).toBe(whole);
    }
  });

  it("lets a simple shape cast the shadow of a model that turns, and never shows that shape", () => {
    const model = () => part(ball(1, 2), "#ff0000");
    const simple = () => part(ball(1, 0), "#0000ff");
    const [fine, plain] = [trianglesOf(model()), trianglesOf(simple())];
    const geometry = withSimpleShadow(model(), simple());
    const drawn = () => trianglesOf(geometry, geometry.drawRange.start, geometry.drawRange.count).map((t) => t.text);
    expect(drawn()).toEqual(fine.map((t) => t.text));
    expect(whileTheSunLooks(geometry, drawn)).toEqual(plain.map((t) => t.text));
    expect(drawn()).toEqual(fine.map((t) => t.text));
  });

  it("leaves a model alone that was never made ready for it", () => {
    const geometry = part(box(1, 1, 1), "#ffffff");
    whileTheSunLooks(geometry, () => expect(geometry.drawRange).toEqual({ start: 0, count: Infinity }));
    expect(geometry.drawRange).toEqual({ start: 0, count: Infinity });
  });
});
