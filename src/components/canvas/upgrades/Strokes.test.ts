import { createElement, type ReactNode } from "react";
import * as THREE from "three";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NO_UPGRADES, type Strengths } from "@/game/config/graphics";
import { useGameStore } from "@/game/state/gameStore";
import { stage, type Stage } from "@/test/stage";
import { box, merge, paint } from "../lib/geometry";
import { takeLook } from "../lib/look";
import { propMaterial, sceneryMaterial, solidMaterial } from "../lib/materials";
import { surfaces } from "../lib/surfaces";
import { Strokes } from "./Strokes";
import { strokeUniforms } from "./strokeShader";
import { readStroke } from "./strokesOn";

const set = vi.hoisted(() => ({ strengths: null as unknown as Strengths }));
vi.mock("../lib/useUpgrades", () => ({ useUpgrades: () => set.strengths }));

surfaces({ wood: "#0a0c01", stone: "#0a0c02" });
/** So many boards that they are more than one turn of work. */
const pile = (boards = 1) => merge(Array.from({ length: boards }, (_, i) => paint(box(0.3, 0.1, 3).translate(0, i * 0.2, 0), "#0a0c01")));
const isLaid = (geometry: THREE.BufferGeometry) => readStroke(geometry, 0).firm > 0;
const { uStrokes, uStrokesOut } = strokeUniforms;

const thing = (geometry: THREE.BufferGeometry, material: THREE.Material = propMaterial, key = geometry.uuid) => createElement("mesh", { key, geometry, material });
const painter = (place = "forest") => createElement(Strokes, { key: "strokes", place });
const strength = (scannedTextures: 0 | 1 | 2) => {
  set.strengths = { ...NO_UPGRADES, scannedTextures };
  takeLook(set.strengths);
};

let on: Stage | null = null;
/** Mounts these, and waits until the strokes begin to come out. */
async function shown(...what: ReactNode[]): Promise<Stage> {
  on = await stage(what);
  await comesOut(on);
  return on;
}
const comesOut = (scene: Stage) =>
  vi.waitFor(
    async () => {
      await scene.picture();
      await scene.until(() => true);
      if (uStrokesOut.value === 0) throw new Error("not yet");
    },
    { timeout: 20_000, interval: 1 },
  );

const arrive = (worldReady = true) => useGameStore.setState({ worldReady });
beforeEach(() => {
  strength(1);
  arrive();
});
afterEach(async () => {
  await on?.leave();
  on = null;
  takeLook(NO_UPGRADES);
});

describe("the painter of what is built", () => {
  it("is not there while the upgrade is off", async () => {
    strength(0);
    const boards = pile();
    on = await stage([thing(boards), painter()]);
    for (let i = 0; i < 5; i++) await on.picture(0.5);
    await on.settle();
    expect(uStrokes.value).toBeNull();
    expect(uStrokesOut.value).toBe(0);
    expect(isLaid(boards)).toBe(false);
  });

  it("paints the pictures and lays them on all there is, and only then do the strokes come out, by and by", async () => {
    const things = [pile(400), pile(), pile(3)];
    on = await stage([...things.map((geometry) => thing(geometry)), painter()]);
    await on.picture();
    expect(uStrokesOut.value).toBe(0);
    await comesOut(on);
    expect(things.map(isLaid)).toEqual([true, true, true]);
    expect(uStrokes.value!.image.depth).toBeGreaterThan(10);
    const seen = [uStrokesOut.value];
    while (seen[seen.length - 1] < 1) {
      await on.picture(1 / 30);
      seen.push(uStrokesOut.value);
    }
    // About a second of it, and no step that could be seen as one.
    expect(seen.length).toBeGreaterThan(20);
    expect(seen.length).toBeLessThan(60);
    for (let i = 1; i < seen.length; i++) expect(seen[i] - seen[i - 1]).toBeLessThan(0.06);
  });

  it("waits for the island, and lays them on all that stands by then, before any of them comes out", async () => {
    arrive(false);
    const things = [pile(), pile(2), pile(3)];
    const standing = (many: number) => [...things.slice(0, many).map((geometry) => thing(geometry)), painter()];
    on = await stage(standing(1));
    for (let many = 1; many <= 3; many++) {
      await on.show(standing(many));
      for (let i = 0; i < 5; i++) await on.picture(0.5);
      await on.settle();
    }
    expect(uStrokes.value).toBeNull();
    expect(things.map(isLaid)).toEqual([false, false, false]);
    arrive();
    while (uStrokesOut.value === 0) {
      await on.until(() => true);
      await on.picture(0.001);
    }
    expect(things.map(isLaid)).toEqual([true, true, true]);
  });

  it("lets them come out by small steps after a long pause too, and asks for a picture where none would be drawn", async () => {
    const scene = await shown(thing(pile()), painter());
    const before = uStrokesOut.value;
    const asked = scene.asked();
    expect(asked).toBeGreaterThan(0);
    await scene.picture(30);
    expect(uStrokesOut.value - before).toBeLessThan(0.2);
    expect(scene.asked()).toBeGreaterThan(asked);
    for (let i = 0; i < 60; i++) await scene.picture(0.1);
    const settled = scene.asked();
    // All is out: a scene that rests may rest.
    await scene.picture(0.01);
    expect(scene.asked()).toBe(settled);
  });

  it("lays them on what comes later as well", async () => {
    const [first, later] = [pile(), pile(2)];
    const scene = await shown(thing(first), painter());
    await scene.show([thing(first), thing(later), painter()]);
    expect(isLaid(later)).toBe(false);
    await scene.picture(1);
    await scene.until(() => isLaid(later));
    // What has come out stays.
    expect(uStrokesOut.value).toBeGreaterThan(0);
  });

  it("begins anew on another island, with the pictures there are", async () => {
    const [here, there] = [pile(), pile(2)];
    const scene = await shown(thing(here), painter());
    for (let i = 0; i < 40; i++) await scene.picture(0.1);
    expect(uStrokesOut.value).toBe(1);
    const pictures = uStrokes.value;
    await scene.show([thing(there), painter("harbour")]);
    expect(uStrokesOut.value).toBe(0);
    await comesOut(scene);
    expect(isLaid(there)).toBe(true);
    expect(uStrokes.value).toBe(pictures);
  });

  it("gives the pictures back when the upgrade is switched off, and paints them again when it is on again", async () => {
    const scene = await shown(thing(pile()), painter());
    const back = vi.fn();
    uStrokes.value!.addEventListener("dispose", back);
    strength(0);
    await scene.show([thing(pile()), painter()]);
    expect(back).toHaveBeenCalledTimes(1);
    expect(uStrokes.value).toBeNull();
    expect(uStrokesOut.value).toBe(0);
    strength(2);
    await scene.show([thing(pile()), painter()]);
    await comesOut(scene);
    expect(uStrokes.value).not.toBeNull();
  });

  it("sends the pictures anew when Medium becomes High, which reads more of them, and comes out with them", async () => {
    const boards = pile();
    const scene = await shown(thing(boards), painter());
    const medium = uStrokes.value!;
    const back = vi.fn();
    medium.addEventListener("dispose", back);
    strength(2);
    await scene.show([thing(boards), painter()]);
    await comesOut(scene);
    expect(back).toHaveBeenCalledTimes(1);
    expect(uStrokes.value).not.toBe(medium);
    const { data, depth } = uStrokes.value!.image as { data: Uint8Array; depth: number };
    expect(data.subarray(-data.length / depth).some((dot) => dot > 0)).toBe(true);
  });

  it("leaves alone what has no strokes in its shader, such as somebody, or a cart to ride in", async () => {
    const [cart, house] = [pile(), pile()];
    await shown(thing(cart, solidMaterial), thing(house), painter());
    expect([cart, house].map(isLaid)).toEqual([false, true]);
  });

  it("paints copies as large as they are drawn", async () => {
    const copies = (size: number) => {
      const geometry = pile();
      geometry.setAttribute("traits", new THREE.BufferAttribute(new Float32Array(geometry.attributes.position.count * 2), 2));
      const mesh = new THREE.InstancedMesh(geometry, sceneryMaterial, 3);
      for (let i = 0; i < 3; i++) mesh.setMatrixAt(i, new THREE.Matrix4().makeScale(size, size, size).setPosition(i * 5, 0, 0));
      return { geometry, element: createElement("primitive", { key: size, object: mesh }) };
    };
    const [small, large] = [copies(1), copies(2)];
    await shown(small.element, large.element, painter());
    const long = ({ geometry }: { geometry: THREE.BufferGeometry }) => {
      const along = Array.from({ length: geometry.attributes.position.count }, (_, i) => readStroke(geometry, i).along);
      return Math.max(...along) - Math.min(...along);
    };
    // Twice as long a board has twice as much of the picture on it.
    expect(long(large) / long(small)).toBeCloseTo(2, 1);
  });
});
