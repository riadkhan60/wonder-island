import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { SMALL } from "@/game/logic/lettering";
import { board, strokes, writing } from "./signs";

const triangles = (g: THREE.BufferGeometry) => (g.index ? g.index.count : g.attributes.position.count) / 3;
function bounds(g: THREE.BufferGeometry): THREE.Box3 {
  g.computeBoundingBox();
  return g.boundingBox!;
}
/** True where a flat shape that looks along +z covers a point. */
function covers(g: THREE.BufferGeometry, x: number, y: number): boolean {
  const hits = new THREE.Raycaster(new THREE.Vector3(x, y, 5), new THREE.Vector3(0, 0, -1)).intersectObject(new THREE.Mesh(g, new THREE.MeshBasicMaterial()));
  return hits.length > 0;
}

describe("writing on a board", () => {
  it("looks along +z, is as tall as asked, and lies flat", () => {
    const g = writing("hat", 2, 0.12, "#222222");
    const box = bounds(g);
    expect(box.max.z - box.min.z).toBeLessThan(1e-6);
    expect(box.max.y).toBeCloseTo(SMALL.tall * 2 + 0.12, 1);
    expect(box.min.y).toBeCloseTo(SMALL.line * 2 - 0.12, 1);
    expect(box.min.x + box.max.x).toBeCloseTo(0, 1);
    for (let i = 0; i < g.attributes.normal.count; i++) expect(g.attributes.normal.getZ(i)).toBeCloseTo(1, 5);
    expect(covers(g, box.min.x + 0.12, 0.6)).toBe(true);
  });

  it("covers its strokes from end to end, bends and all, and costs few triangles", () => {
    const line = [
      [-0.5, 0.5],
      [0.5, 0.5],
      [-0.5, -0.5],
    ] as const;
    const g = strokes([line], 0.1);
    for (const [x, y] of [[-0.5, 0.5], [0, 0.5], [0.5, 0.5], [0.56, 0.5], [0, 0], [-0.5, -0.5], [-0.56, 0.5]]) expect(covers(g, x, y), `${x},${y}`).toBe(true);
    for (const [x, y] of [[0, 0.65], [0.65, 0.5], [0.3, 0], [-0.4, 0]]) expect(covers(g, x, y), `${x},${y}`).toBe(false);
    expect(triangles(writing("gallop", 1, 0.06, "#000000"))).toBeLessThan(420);
  });

  it("is written on a board big enough for it, in front of it", () => {
    const g = board("canter", { size: 1, weight: 0.06, ink: "#222222", face: "#ffffff", edge: "#ddaa44", margin: 0.2 });
    const word = bounds(writing("canter", 1, 0.06, "#222222"));
    const box = bounds(g);
    expect(box.max.x).toBeGreaterThan(word.max.x + 0.15);
    expect(box.min.x).toBeLessThan(word.min.x - 0.15);
    expect(box.max.z).toBeGreaterThan(0);
    // A tail and a tall letter both keep inside the edge.
    const long = bounds(board("gallop", { size: 1, weight: 0.06, ink: "#222222", face: "#ffffff", edge: "#ddaa44", margin: 0.1 }));
    expect(long.max.y).toBeGreaterThan(SMALL.tall + 0.06 + 0.08);
    expect(long.min.y).toBeLessThan(SMALL.tail - 0.06 - 0.08);
    expect(g.attributes.color).toBeDefined();
    expect(g.attributes.traits).toBeDefined();
  });
});
