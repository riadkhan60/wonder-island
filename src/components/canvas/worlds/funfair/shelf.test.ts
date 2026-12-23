import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { mostOf } from "./pieces";
import type { Thing } from "./play";
import { PiecesDrawn } from "./shelf";

const eye = new THREE.Vector3(0, 6, 20);
const drawn = () => new PiecesDrawn(new THREE.SpriteMaterial());
const hoop = (key: string, more: Partial<Thing> = {}): Thing => ({ key, kind: "hoop", x: 0, y: 1, z: 0, ...more });
const mesh = (pieces: PiecesDrawn, kind: string) => pieces.group.children.find((child) => child.name.startsWith(`${kind},`)) as THREE.InstancedMesh | undefined;
/** Where the copies of a kind are drawn, and how big. */
function copies(pieces: PiecesDrawn, kind: string) {
  const on = mesh(pieces, kind);
  if (!on || !on.visible) return [];
  return Array.from({ length: on.count }, (_, i) => {
    const matrix = new THREE.Matrix4();
    on.getMatrixAt(i, matrix);
    const [at, turned, size] = [new THREE.Vector3(), new THREE.Quaternion(), new THREE.Vector3()];
    matrix.decompose(at, turned, size);
    return { at, turned, size: size.x };
  });
}
/** Shows the same things for so long, frame by frame. */
const run = (pieces: PiecesDrawn, things: readonly Thing[], seconds: number, step = 1 / 60) => {
  for (let i = 0; i < Math.round(seconds / step); i++) pieces.show(things, step, i * step, eye);
};

describe("the drawing of what the fair's games are played with", () => {
  it("makes a kind of thing only once it is needed, and draws every one of a kind in one go", () => {
    const pieces = drawn();
    expect(mesh(pieces, "hoop")).toBeUndefined();
    run(pieces, [hoop("a"), hoop("b", { x: 2 }), hoop("c", { x: 4 })], 1);
    expect(pieces.group.children.filter((child) => child instanceof THREE.InstancedMesh)).toHaveLength(1);
    expect(copies(pieces, "hoop").map(({ at }) => Math.round(at.x))).toEqual([0, 2, 4]);
    // The car is in two parts: what the sun lights, and its lantern.
    run(pieces, [{ key: "car", kind: "car", x: 0, y: 0, z: 0 }], 0.1);
    expect(pieces.group.children.filter((child) => child.name.startsWith("car,"))).toHaveLength(2);
  });

  it("draws for the sun what throws a shadow that is seen: the hills, and not the small numbers on their gates, each a drawing of its own", () => {
    const pieces = drawn();
    run(pieces, [{ key: "a", kind: "hill-3", x: 0, y: 0, z: 0 }, { key: "b", kind: "number-3", x: 0, y: 3, z: 0 }, { key: "c", kind: "car", x: 2, y: 0, z: 0 }], 0.1);
    expect(mesh(pieces, "hill-3")!.castShadow).toBe(true);
    expect(mesh(pieces, "number-3")!.castShadow).toBe(false);
    // Shadows fall on all of them.
    for (const kind of ["hill-3", "number-3", "car"]) expect(mesh(pieces, kind)!.receiveShadow, kind).toBe(true);
    // What glows by itself has none and shows none.
    const lantern = pieces.group.children.find((child) => child.name === "car, that glows") as THREE.InstancedMesh;
    expect([lantern.castShadow, lantern.receiveShadow]).toEqual([false, false]);
  });

  it("lets what is new grow where it stands, and glides what is moved from where it was, the same at any number of frames a second", () => {
    const ends = [1 / 30, 1 / 60, 1 / 144].map((step) => {
      const pieces = drawn();
      pieces.show([hoop("a")], step, 0, eye);
      expect(copies(pieces, "hoop")[0]?.size ?? 0).toBeLessThan(0.5);
      run(pieces, [hoop("a")], 1, step);
      expect(copies(pieces, "hoop")[0].size).toBeCloseTo(1, 2);
      pieces.show([hoop("a", { x: 5, yaw: 1 })], step, 1, eye);
      const first = copies(pieces, "hoop")[0].at.x;
      expect(first).toBeGreaterThan(0);
      expect(first).toBeLessThan(2.5);
      run(pieces, [hoop("a", { x: 5, yaw: 1 })], 0.1, step);
      return copies(pieces, "hoop")[0].at.x;
    });
    expect(Math.max(...ends) - Math.min(...ends)).toBeLessThan(0.7);
    const pieces = drawn();
    pieces.show([hoop("a", { x: 5, from: { x: 1, y: 1, z: 0 } })], 0.001, 0, eye);
    expect(copies(pieces, "hoop")[0]?.at.x ?? 1).toBeLessThan(1.3);
  });

  it("draws what goes by the game's own clock just where that has it, and glides on from there", () => {
    const pieces = drawn();
    run(pieces, [hoop("a")], 1);
    pieces.show([hoop("a", { x: 3, exact: true })], 1 / 60, 1, eye);
    expect(copies(pieces, "hoop")[0].at.x).toBeCloseTo(3, 5);
    pieces.show([hoop("a", { x: 3.2 })], 1 / 60, 1, eye);
    expect(copies(pieces, "hoop")[0].at.x).toBeLessThan(3.1);
  });

  it("lets what is no longer there shrink away, and then forgets it", () => {
    const pieces = drawn();
    run(pieces, [hoop("a"), hoop("b", { x: 2 })], 1);
    pieces.show([hoop("a")], 1 / 60, 1, eye);
    expect(copies(pieces, "hoop")).toHaveLength(2);
    expect(copies(pieces, "hoop")[1].size).toBeLessThan(0.95);
    run(pieces, [hoop("a")], 0.6);
    expect(copies(pieces, "hoop")).toHaveLength(1);
    // Something that is taken away while it is moved about does not leave a copy behind when it comes back.
    run(pieces, [], 0.6);
    expect(copies(pieces, "hoop")).toHaveLength(0);
    expect(mesh(pieces, "hoop")!.visible).toBe(false);
  });

  it("turns the short way round", () => {
    const pieces = drawn();
    run(pieces, [hoop("a", { yaw: 3 })], 1);
    pieces.show([hoop("a", { yaw: -3 })], 0.05, 0, eye);
    const { turned } = copies(pieces, "hoop")[0];
    // Between the two, on the side of PI: a point before it is still behind it.
    expect(new THREE.Vector3(0, 0, 1).applyQuaternion(turned).z).toBeLessThan(-0.98);
  });

  it("tints each its own colour, and puts a soft light round no more than two that are lit", () => {
    const pieces = drawn();
    run(pieces, [hoop("a", { colour: "#ff0000" }), hoop("b", { x: 2, colour: "#0000ff", halo: { size: 3, up: 0.5 } })], 1);
    const tint = new THREE.Color();
    mesh(pieces, "hoop")!.getColorAt(1, tint);
    expect(tint.b).toBeGreaterThan(0.9);
    expect(tint.r).toBeLessThan(0.1);
    const halos = () => pieces.group.children.filter((child) => child instanceof THREE.Sprite && child.visible);
    expect(halos()).toHaveLength(1);
    expect(halos()[0].position.x).toBeCloseTo(2, 2);
    expect(halos()[0].position.y).toBeCloseTo(1.5, 2);
    expect(halos()[0].scale.x).toBeGreaterThan(2.6);
    run(pieces, ["a", "b", "c"].map((key, i) => hoop(key, { x: i, halo: { size: 1, up: 0 } })), 0.1);
    expect(halos()).toHaveLength(2);
    run(pieces, [hoop("a")], 0.1);
    expect(halos()).toHaveLength(0);
  });

  it("never draws more of a kind than there is room for", () => {
    const pieces = drawn();
    run(pieces, Array.from({ length: mostOf("hoop") + 6 }, (_, i) => hoop(`${i}`, { x: i })), 0.5);
    expect(copies(pieces, "hoop")).toHaveLength(mostOf("hoop"));
    pieces.dispose();
  });
});
