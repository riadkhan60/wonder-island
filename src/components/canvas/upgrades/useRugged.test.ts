import { createElement, type ComponentProps } from "react";
import * as THREE from "three";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { NO_UPGRADES, STRENGTHS, type Strengths } from "@/game/config/graphics";
import { useGameStore } from "@/game/state/gameStore";
import { stage } from "@/test/stage";
import { ball, faceted, madeOf, paint } from "../lib/geometry";
import { Instanced } from "../lib/Instanced";
import { Model } from "../lib/Model";
import { RockMesh } from "./RockMesh";

const HILL = 7;
const set = vi.hoisted(() => ({ strengths: null as unknown as Strengths }));
vi.mock("../lib/useUpgrades", () => ({ useUpgrades: () => set.strengths }));
vi.mock("../lib/sceneWorld", () => {
  const world = { id: "forest", terrainHeight: () => HILL };
  return { useSceneWorld: () => world };
});

const rock = () => madeOf(paint(faceted(ball(1, 1)), "#9aa0a8", 1), "rock");
const log = () => madeOf(paint(faceted(ball(1, 1)), "#8a5a3a", 1), "wood");
const material = new THREE.MeshBasicMaterial();

const PLACES = Array.from({ length: 6 }, (_, i) => ({ x: i * 4 }));
const place = ({ x }: { x: number }, object: THREE.Object3D) => {
  object.position.set(x, 0, 0);
  object.scale.setScalar(1.3);
};
const crowd = (geometry: THREE.BufferGeometry, density = 1) => createElement(Instanced<{ x: number }>, { geometry, material, items: PLACES, place, density, castShadow: true });
const single = (props: Omit<ComponentProps<typeof RockMesh>, "material">) => createElement(RockMesh, { ...props, material });

/** Where the copies of a mesh stand along x, by the numbers it is drawn with. */
const standing = (mesh: THREE.Mesh) => {
  const copies = mesh as THREE.InstancedMesh;
  return Array.from({ length: copies.count }, (_, i) => copies.instanceMatrix.array[i * 16 + 12]).sort((a, b) => a - b);
};
const given = (geometry: THREE.BufferGeometry) => {
  const back = vi.fn();
  geometry.addEventListener("dispose", back);
  return back;
};
const bottom = (geometry: THREE.BufferGeometry) => {
  geometry.computeBoundingBox();
  return geometry.boundingBox!.min.y;
};

/** Mounts something while the upgrade is on, and waits for its rock to be made. */
async function rugged(element: Parameters<typeof stage>[0], from: THREE.BufferGeometry) {
  set.strengths = STRENGTHS.high;
  const on = await stage(element);
  await on.until(() => on.mesh().geometry !== from);
  return on;
}

beforeAll(() => useGameStore.setState({ worldReady: true }));

describe("a thing with rock in it, as it is drawn", () => {
  it("is what it was while the upgrade is off", async () => {
    set.strengths = NO_UPGRADES;
    const geometry = rock();
    const on = await stage(crowd(geometry));
    await on.settle();
    expect(on.mesh().geometry).toBe(geometry);
    await on.show(single({ geometry }));
    await on.settle();
    expect(on.mesh().geometry).toBe(geometry);
    await on.leave();
  });

  it("stands as it was until its rugged shape is made, and then every copy has that, in its place", async () => {
    const geometry = rock();
    set.strengths = STRENGTHS.high;
    const on = await stage(crowd(geometry));
    expect(on.mesh().geometry).toBe(geometry);
    await on.until(() => on.mesh().geometry !== geometry);
    expect(on.mesh().geometry.attributes.position.count).toBeGreaterThan(geometry.attributes.position.count);
    expect(standing(on.mesh())).toEqual([0, 4, 8, 12, 16, 20]);
    expect(on.mesh().castShadow).toBe(true);
    await on.leave();
  });

  it("is what it was again once the upgrade is switched off, and what was made for it is given back", async () => {
    const geometry = rock();
    const on = await rugged(crowd(geometry), geometry);
    const back = given(on.mesh().geometry);
    const own = given(geometry);
    set.strengths = { ...STRENGTHS.high, displacement: 0 };
    await on.show(crowd(geometry));
    expect(on.mesh().geometry).toBe(geometry);
    expect(standing(on.mesh())).toEqual([0, 4, 8, 12, 16, 20]);
    expect(back).toHaveBeenCalledTimes(1);
    expect(own).not.toHaveBeenCalled();
    await on.leave();
  });

  it("waits for another shape when the upgrade is switched on again: the one it had is given back, and what is drawn after that is held for good", async () => {
    const geometry = rock();
    const on = await rugged(crowd(geometry), geometry);
    const first = on.mesh().geometry;
    set.strengths = { ...STRENGTHS.high, displacement: 0 };
    await on.show(crowd(geometry));
    set.strengths = STRENGTHS.high;
    await on.show(crowd(geometry));
    expect(on.mesh().geometry).toBe(geometry);
    await on.until(() => on.mesh().geometry !== geometry);
    expect(on.mesh().geometry).not.toBe(first);
    await on.leave();
  });

  it("gives back what was made for it when it goes", async () => {
    const geometry = rock();
    const on = await rugged(single({ geometry }), geometry);
    const back = given(on.mesh().geometry);
    await on.leave();
    expect(back).toHaveBeenCalledTimes(1);
  });

  it("gets another shape for another strength, and for another number of copies", async () => {
    const geometry = rock();
    const on = await rugged(crowd(geometry), geometry);
    const first = on.mesh().geometry;
    set.strengths = STRENGTHS.medium;
    await on.show(crowd(geometry));
    expect(on.mesh().geometry).toBe(geometry);
    await on.until(() => on.mesh().geometry !== geometry);
    const second = on.mesh().geometry;
    expect(second).not.toBe(first);
    await on.show(crowd(geometry, 0.5));
    expect(on.mesh().geometry).toBe(geometry);
    expect(standing(on.mesh())).toEqual([0, 4, 8]);
    await on.until(() => on.mesh().geometry !== geometry);
    expect(standing(on.mesh())).toEqual([0, 4, 8]);
    await on.leave();
  });

  it("keeps its shape when it has no rock in it", async () => {
    const geometry = log();
    set.strengths = STRENGTHS.high;
    const on = await stage(single({ geometry }));
    await on.settle();
    expect(on.mesh().geometry).toBe(geometry);
    await on.leave();
  });
});

describe("a model of an island with rock in it", () => {
  it("has its rock follow the ground it stands on, wherever that is", async () => {
    // Half in the hill, where the height of the ground is another than in the middle of the island.
    const made = rock().translate(0, HILL, 0);
    const build = () => made;
    set.strengths = STRENGTHS.high;
    const on = await stage(createElement(Model, { build }));
    await on.until(() => on.mesh().geometry !== made);
    expect(bottom(on.mesh().geometry)).toBeCloseTo(bottom(made), 2);
    await on.leave();
  });
});
