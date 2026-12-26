import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { THINGS, thingOf, type Thing } from "@/game/storybook/things";
import { WORLD_IDS, type WorldId } from "@/game/world/types";

import { buildThing } from "./things";

const all: Thing[] = WORLD_IDS.flatMap((world) => Object.keys(THINGS[world]).map((name) => thingOf(world, name)!));
const boxOf = (geometry: THREE.BufferGeometry) => new THREE.Box3().setFromBufferAttribute(geometry.attributes.position as THREE.BufferAttribute);

describe("the things of the pictures", () => {
  it("has something of every island to stand in its pictures", () => {
    expect(Object.keys(THINGS).sort()).toEqual([...WORLD_IDS].sort());
    for (const world of WORLD_IDS) expect(Object.keys(THINGS[world]).length, world).toBeGreaterThan(9);
  });

  it("finds a thing by its own name on its island, and by island and name from everywhere else", () => {
    expect(thingOf("moon", "rocket")).toEqual({ world: "moon", name: "rocket", high: 4, up: 0 });
    expect(thingOf("forest", "moon/rocket")).toEqual(thingOf("moon", "rocket"));
    expect(thingOf("moon", "earth")?.up).toBeGreaterThan(2);
    for (const none of ["rocket", "nowhere/rocket", "moon/teapot", "", "/", "moon/", "constructor", "forest/constructor"]) expect(thingOf("forest", none), none).toBeNull();
  });

  describe.each(WORLD_IDS.map((world: WorldId) => [world, all.filter((thing) => thing.world === world)] as const))("of %s", (_, things) => {
    it.each(things.map((thing) => [thing.name, thing] as const))("makes %s, as high as it says, in all its colors", (_name, thing) => {
      const geometry = buildThing(thing);
      const box = boxOf(geometry);
      expect(box.max.y).toBeCloseTo(thing.up + thing.high, 3);
      if (thing.up > 0) expect(box.min.y).toBeCloseTo(thing.up, 3);
      else expect(box.min.y).toBeLessThan(0.08);
      // Whatever stands somewhere stands with its middle there.
      expect(Math.abs(box.min.x + box.max.x)).toBeLessThan(0.002);
      expect(Math.abs(box.min.z + box.max.z)).toBeLessThan(0.002);
      // Nothing in it still waits for the color an island would give it.
      const traits = geometry.attributes.traits as THREE.BufferAttribute;
      for (let i = 0; i < traits.count; i++) expect(traits.getX(i)).toBe(0);
      const colors = geometry.attributes.color as THREE.BufferAttribute;
      expect(colors.count).toBe(geometry.attributes.position.count);
      const faces = (geometry.index ? geometry.index.count : geometry.attributes.position.count) / 3;
      expect(faces).toBeLessThan(16_000);
      expect(box.max.x - box.min.x).toBeLessThan(6.6);
      geometry.dispose();
    });
  });
});
