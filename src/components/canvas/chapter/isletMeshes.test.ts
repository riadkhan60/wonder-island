/** How the little islands are drawn: one mesh each, simpler from afar, bluish while they sleep and in full colour once their cloud is up. */
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { HOME_ISLET, ISLETS, isletOf } from "@/game/chapter/sea";
import type { WorldId } from "@/game/world/types";
import { ISLET_DETAIL } from "./islets";
import { IsletMeshes } from "./isletMeshes";

const sight = { scale: 627, tolerance: 1.5 };
/** Three shapes told apart by their size. */
const shapes = () => ISLET_DETAIL.map((_, k) => new THREE.BoxGeometry(30 - k, 10, 30));
const everywhere = [HOME_ISLET, ...ISLETS];

function sea(): IsletMeshes {
  const meshes = new IsletMeshes();
  for (const { world } of everywhere) meshes.add(world, shapes(), 0);
  return meshes;
}
const of = (meshes: IsletMeshes, world: WorldId) => meshes.group.children.find((one) => one.name === `the island ${world}`) as THREE.Mesh<THREE.BufferGeometry, THREE.MeshLambertMaterial>;
const look = (meshes: IsletMeshes, over: Partial<Parameters<IsletMeshes["draw"]>[0]> = {}) => meshes.draw({ awake: () => 1, now: 100, eye: { x: 0, y: 26, z: 0 }, sight, far: 600, ...over });

describe("the little islands as they are drawn", () => {
  it("stand where the rules have them, one mesh for each", () => {
    const meshes = sea();
    look(meshes);
    expect(meshes.group.children).toHaveLength(19);
    for (const islet of everywhere) {
      const { position, visible } = of(meshes, islet.world);
      expect([position.x, position.y, position.z, visible]).toEqual([islet.x, 0, islet.z, true]);
    }
  });

  it("are finest close by, and simpler the further off", () => {
    const meshes = sea();
    const { x, z } = isletOf("beach");
    const width = (far: number) => {
      look(meshes, { eye: { x: x + far, y: 20, z } });
      const { geometry } = of(meshes, "beach");
      geometry.computeBoundingBox();
      return geometry.boundingBox!.max.x * 2;
    };
    expect(width(35)).toBe(30);
    expect(width(110)).toBe(29);
    expect(width(260)).toBe(28);
    expect(width(35)).toBe(30);
  });

  it("are bluish while they sleep, and come out in their own colours", () => {
    const meshes = sea();
    const colour = (share: number) => {
      look(meshes, { awake: (world) => (world === "forest" ? share : 0) });
      return of(meshes, "forest").material.color.clone();
    };
    const [asleep, half, awake] = [colour(0), colour(0.5), colour(1)];
    expect(asleep.b).toBeGreaterThan(asleep.r * 1.3);
    expect(asleep.r).toBeLessThan(0.7);
    expect(half.r).toBeGreaterThan(asleep.r);
    expect(half.r).toBeLessThan(awake.r);
    expect(awake.toArray()).toEqual([1, 1, 1]);
    // Each by itself: the others sleep on.
    expect(of(meshes, "snow").material.color.r).toBeCloseTo(asleep.r, 6);
  });

  it("are not drawn where the mist hides them, nor before they are ready", () => {
    const meshes = new IsletMeshes();
    meshes.add("forest", shapes(), 0);
    expect([meshes.has("forest"), meshes.has("moon")]).toEqual([true, false]);
    look(meshes, { eye: { x: 0, y: 20, z: 700 }, far: 500 });
    expect(of(meshes, "forest").visible).toBe(false);
    look(meshes);
    expect(of(meshes, "forest").visible).toBe(true);
  });

  it("rise out of the water when they are ready late, and stand still from then on", () => {
    const meshes = new IsletMeshes();
    meshes.add("forest", shapes(), 0);
    meshes.add("moon", shapes(), 50);
    const tall = (now: number) => {
      look(meshes, { now });
      return of(meshes, "moon").scale.y;
    };
    look(meshes, { now: 10 });
    expect(of(meshes, "forest").scale.y).toBe(1);
    expect(tall(50.05)).toBeLessThan(0.5);
    expect(tall(50.4)).toBeGreaterThan(tall(50.05));
    expect(tall(52)).toBe(1);
  });

  it("let go of all they hold", () => {
    const meshes = sea();
    let gone = 0;
    for (const { world } of everywhere) of(meshes, world).geometry.addEventListener("dispose", () => gone++);
    meshes.dispose();
    expect(gone).toBe(19);
  });
});
