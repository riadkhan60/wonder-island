import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { SHUTTER_REACH } from "@/game/logic/castleSite";
import { corners, paintedIn } from "@/test/models";
import { JOB_SOLIDS, buildJobModels } from "./jobModels";
import { SHUTTER } from "./shutterModel";

const box = (points: readonly THREE.Vector3[]) => new THREE.Box3().setFromPoints([...points]);

/** The corners that take the place's own colour. */
function coloured(g: THREE.BufferGeometry): THREE.Vector3[] {
  const flat = g.index ? g.toNonIndexed() : g;
  const { position, traits } = flat.attributes;
  return Array.from({ length: position.count }, (_, i) => i)
    .filter((i) => traits.getX(i) > 0.5)
    .map((i) => new THREE.Vector3().fromBufferAttribute(position as THREE.BufferAttribute, i));
}

describe("the sleepy windows of the castle", () => {
  const { base, before, after } = buildJobModels("open");

  it("are a wall with a wide window in it all along, dark inside, big enough for two shutters side by side", () => {
    const inside = box(paintedIn(base, SHUTTER.dark));
    expect(inside.max.x).toBeCloseTo(SHUTTER.half, 1);
    expect(inside.min.x).toBeCloseTo(-SHUTTER.half, 1);
    expect(inside.min.y).toBeCloseTo(SHUTTER.low, 1);
    expect(inside.max.y).toBeCloseTo(SHUTTER.high, 1);
    // Nothing of the wall stands in front of the shutters, so that both can be read.
    const front = new THREE.Raycaster(new THREE.Vector3(), new THREE.Vector3(0, 0, -1));
    const mesh = new THREE.Mesh(base, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
    for (const x of [-0.5, -0.2, 0.2, 0.5]) {
      for (const y of [SHUTTER.low + 0.08, SHUTTER.high - 0.08]) {
        front.ray.origin.set(x, y, 3);
        const hit = front.intersectObject(mesh)[0];
        expect(hit.point.z).toBeLessThan(SHUTTER.front);
      }
    }
  });

  it("have a moon over them and shut buds beside them while they sleep, and the sun and open flowers once they are awake", () => {
    expect(paintedIn(before, SHUTTER.moon).length).toBeGreaterThan(10);
    expect(paintedIn(before, SHUTTER.sun)).toEqual([]);
    expect(paintedIn(after, SHUTTER.sun).length).toBeGreaterThan(10);
    expect(paintedIn(after, SHUTTER.moon)).toEqual([]);
    // The sun comes up where the moon was.
    expect(box(paintedIn(after, SHUTTER.sun)).getCenter(new THREE.Vector3()).distanceTo(box(paintedIn(before, SHUTTER.moon)).getCenter(new THREE.Vector3()))).toBeLessThan(0.12);
    // The flowers take the colour of their place, and are much wider than the buds.
    const wide = (g: THREE.BufferGeometry) => box(coloured(g).filter((p) => p.x > 0)).getSize(new THREE.Vector3()).x;
    expect(coloured(before).length).toBeGreaterThan(0);
    expect(wide(after)).toBeGreaterThan(wide(before) * 1.5);
    // On both sides of the window, and never up in front of the words.
    for (const g of [before, after]) {
      expect(coloured(g).some((p) => p.x < 0) && coloured(g).some((p) => p.x > 0)).toBe(true);
      for (const p of coloured(g)) expect(p.y).toBeLessThan(SHUTTER.low + 0.1);
    }
  });

  it("stop Milo at the wall and no further out than the pony goes round it", () => {
    const solid = JOB_SOLIDS.open!;
    expect(solid.radius).toBeLessThan(SHUTTER_REACH - 0.1);
    expect(solid.radius).toBeGreaterThan(0.35);
    expect(corners(base).some((p) => p.y > solid.height)).toBe(true);
  });
});
