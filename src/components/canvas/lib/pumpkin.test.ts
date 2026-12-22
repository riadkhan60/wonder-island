import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { pumpkinBody, pumpkinCrown, pumpkinHeight, pumpkinParts, pumpkinRadiusAt, pumpkinTopAt, type PumpkinShape } from "./pumpkin";

const triangles = (geometry: THREE.BufferGeometry) =>
  (geometry.index ? geometry.index.count : geometry.attributes.position.count) / 3;

function bounds(geometry: THREE.BufferGeometry): THREE.Box3 {
  geometry.computeBoundingBox();
  return geometry.boundingBox!;
}

/** The smallest and biggest distance from the middle, among the points near a height. */
function girthAt(geometry: THREE.BufferGeometry, y: number, slack: number): { narrow: number; wide: number } {
  const positions = geometry.attributes.position;
  let narrow = Infinity;
  let wide = 0;
  for (let i = 0; i < positions.count; i++) {
    if (Math.abs(positions.getY(i) - y) > slack) continue;
    const away = Math.hypot(positions.getX(i), positions.getZ(i));
    narrow = Math.min(narrow, away);
    wide = Math.max(wide, away);
  }
  return { narrow, wide };
}

const SHAPES: PumpkinShape[] = [
  { radius: 1, squash: 0.78, ribs: 8, aroundPerRib: 4, rings: 10 },
  { radius: 0.21, squash: 0.8, ribs: 6 },
  { radius: 2.35, squash: 0.8, ribs: 10, crease: 0.07, aroundPerRib: 4, rings: 12 },
];

describe("a pumpkin", () => {
  it("sits on the ground and is as wide and as tall as it was asked to be", () => {
    for (const shape of SHAPES) {
      const box = bounds(pumpkinBody(shape));
      expect(box.min.y).toBeCloseTo(0, 5);
      expect(box.max.y).toBeLessThanOrEqual(pumpkinHeight(shape) + 1e-6);
      expect(box.max.y).toBeGreaterThan(pumpkinHeight(shape) * 0.9);
      // Straight ahead is the top of a rib. To the side there may be a crease, which is a little nearer.
      expect(box.max.z).toBeCloseTo(shape.radius, 5);
      expect(box.max.x).toBeGreaterThan(shape.radius * 0.85);
      expect(box.max.x).toBeLessThanOrEqual(shape.radius + 1e-6);
    }
  });

  it("has a rib facing the front, and creases between the ribs", () => {
    const shape: PumpkinShape = { radius: 1, squash: 0.78, ribs: 8, crease: 0.12, aroundPerRib: 4, rings: 10 };
    const body = pumpkinBody(shape);
    const middle = pumpkinHeight(shape) / 2;
    const { narrow, wide } = girthAt(body, middle, 0.02);
    expect(wide).toBeCloseTo(1, 2);
    expect(narrow).toBeCloseTo(1 - 0.12, 2);
    // The widest point is straight ahead, where a door or a face would go.
    const positions = body.attributes.position;
    let front = 0;
    for (let i = 0; i < positions.count; i++) {
      if (Math.abs(positions.getY(i) - middle) < 0.02 && Math.abs(positions.getX(i)) < 1e-6) {
        front = Math.max(front, positions.getZ(i));
      }
    }
    expect(front).toBeCloseTo(1, 2);
  });

  it("reaches the bottom of every crease, however many faces go round a rib", () => {
    for (const aroundPerRib of [2, 3, 4, 5]) {
      const shape: PumpkinShape = { radius: 1, squash: 0.78, ribs: 8, crease: 0.12, aroundPerRib, rings: 8 };
      const { narrow, wide } = girthAt(pumpkinBody(shape), pumpkinHeight(shape) / 2, 0.02);
      expect(wide, `${aroundPerRib} faces`).toBeCloseTo(1, 2);
      expect(narrow, `${aroundPerRib} faces`).toBeCloseTo(1 - 0.12, 2);
    }
  });

  it("has a dimple on top for its stalk", () => {
    const shape = SHAPES[0];
    const positions = pumpkinBody(shape).attributes.position;
    let centreTop = -Infinity;
    for (let i = 0; i < positions.count; i++) {
      if (Math.hypot(positions.getX(i), positions.getZ(i)) < 1e-4) centreTop = Math.max(centreTop, positions.getY(i));
    }
    expect(centreTop).toBeLessThan(pumpkinHeight(shape) - 0.03);
    expect(centreTop).toBeGreaterThan(pumpkinHeight(shape) * 0.8);
    // Whatever grows out of the top of a pumpkin starts at the bottom of that dimple.
    for (const other of SHAPES) {
      const body = pumpkinBody(other).attributes.position;
      let top = -Infinity;
      for (let i = 0; i < body.count; i++) {
        if (Math.hypot(body.getX(i), body.getZ(i)) < 1e-4) top = Math.max(top, body.getY(i));
      }
      expect(pumpkinCrown(other)).toBeCloseTo(top, 5);
    }
  });

  it("is drawn with as few triangles as its ribs and rings ask for", () => {
    expect(triangles(pumpkinBody({ radius: 1, squash: 0.8, ribs: 6 }))).toBe(6 * 2 * 5 * 2);
    expect(triangles(pumpkinBody(SHAPES[0]))).toBe(8 * 4 * 9 * 2);
  });

  it("can say how wide it is at any height, for the things that are stuck onto it", () => {
    const shape = SHAPES[2];
    const body = pumpkinBody(shape);
    for (const share of [0.2, 0.35, 0.5, 0.7]) {
      const y = pumpkinHeight(shape) * share;
      const { wide } = girthAt(body, y, pumpkinHeight(shape) * 0.045);
      expect(Math.abs(pumpkinRadiusAt(shape, y) - wide)).toBeLessThan(shape.radius * 0.05);
    }
    expect(pumpkinRadiusAt(shape, -1)).toBe(0);
    expect(pumpkinRadiusAt(shape, pumpkinHeight(shape) + 1)).toBe(0);
  });

  it("can say how high its skin is at any distance from the middle, for the things that lie on top of it", () => {
    for (const shape of SHAPES) {
      const positions = pumpkinBody(shape).attributes.position;
      let checked = 0;
      for (let i = 0; i < positions.count; i++) {
        // The points on the upper half of the rib that faces forward.
        if (Math.abs(positions.getX(i)) > 1e-6 || positions.getZ(i) < 0 || positions.getY(i) < pumpkinHeight(shape) / 2) continue;
        expect(pumpkinTopAt(shape, positions.getZ(i))).toBeCloseTo(positions.getY(i), 5);
        checked++;
      }
      expect(checked).toBeGreaterThan(2);
      expect(pumpkinTopAt(shape, 0)).toBeCloseTo(pumpkinCrown(shape), 9);
      // Beyond its widest there is no top: the answer is the height of the widest part.
      expect(pumpkinTopAt(shape, shape.radius * 2)).toBeCloseTo(pumpkinHeight(shape) / 2, 9);
    }
  });

  it("can be painted darker along its creases, so that its ribs show from above too", () => {
    const shape: PumpkinShape = { radius: 1, squash: 0.78, ribs: 8, crease: 0.12, aroundPerRib: 4, rings: 10 };
    const paint = { bottom: "#ff9a3a", top: "#ff9a3a", stalk: "#7a9a45" };
    const [plain] = pumpkinParts(shape, paint);
    const [shaded] = pumpkinParts(shape, { ...paint, creaseShade: 0.3 });
    const middle = pumpkinHeight(shape) / 2;
    const positions = shaded.attributes.position;
    let onRib = -1;
    let inCrease = -1;
    for (let i = 0; i < positions.count; i++) {
      if (Math.abs(positions.getY(i) - middle) > 0.02) continue;
      const away = Math.hypot(positions.getX(i), positions.getZ(i));
      if (Math.abs(away - 1) < 1e-3 && onRib < 0) onRib = i;
      if (Math.abs(away - (1 - 0.12)) < 1e-3 && inCrease < 0) inCrease = i;
    }
    expect(onRib).toBeGreaterThanOrEqual(0);
    expect(inCrease).toBeGreaterThanOrEqual(0);
    const red = (part: THREE.BufferGeometry, i: number) => part.attributes.color.getX(i);
    // The top of a rib keeps its colour; the bottom of a crease is three tenths darker.
    expect(red(shaded, onRib)).toBeCloseTo(red(plain, onRib), 5);
    expect(red(shaded, inCrease)).toBeCloseTo(red(plain, inCrease) * 0.7, 3);
    // Left alone, a pumpkin is one colour all the way round.
    expect(red(plain, inCrease)).toBeCloseTo(red(plain, onRib), 5);
  });

  it("comes painted, with a stalk on top, ready to be merged into a model", () => {
    const shape = SHAPES[1];
    const parts = pumpkinParts(shape, { bottom: "#e97a2c", top: "#ff9838", stalk: "#7a9a45" });
    expect(parts.length).toBeGreaterThanOrEqual(2);
    for (const part of parts) {
      expect(part.attributes.color).toBeDefined();
      expect(part.attributes.traits).toBeDefined();
    }
    const top = Math.max(...parts.map((part) => bounds(part).max.y));
    expect(top).toBeGreaterThan(pumpkinHeight(shape));
    // Only the body takes the colour of its instance; the stalk stays green.
    const tinted = pumpkinParts(shape, { bottom: "#bdbdbd", top: "#ffffff", tint: 1, stalk: "#7a9a45" });
    expect(tinted[0].attributes.traits.getX(0)).toBe(1);
    expect(tinted[1].attributes.traits.getX(0)).toBe(0);
  });
});
