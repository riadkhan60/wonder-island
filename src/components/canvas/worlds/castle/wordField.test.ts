import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { TITLES, WORDS } from "@/game/logic/storyWords";
import type { Thing } from "./castleKit";
import { WordField, type WordView } from "./wordField";
import type { Look } from "./wordModels";

const material = new THREE.MeshBasicMaterial({ vertexColors: true });
const camera = { quaternion: new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.4, 1.1, 0, "YXZ")) };
const view = (over: Partial<WordView> = {}): WordView => ({ dt: 1 / 60, time: 0, facing: camera.quaternion, still: false, ...over });
const book = (key: string, x: number, more: Partial<Thing> = {}): Thing => ({ key, look: "book:cat", x, y: 1, z: 0, ...more });

/** Draws the same things for so many seconds. */
function run(field: WordField, things: readonly Thing[], seconds: number, fps = 60) {
  for (let i = 0; i < Math.round(seconds * fps); i++) field.draw(things, view({ dt: 1 / fps, time: i / fps }));
}

/** Everything that is to be seen now: where it is, how it is turned, how big it is, and how many corners its shape has. */
function seen(field: WordField) {
  const { mesh } = field;
  const matrix = new THREE.Matrix4();
  const all: { at: THREE.Vector3; turn: THREE.Quaternion; size: number; corners: number; top: number }[] = [];
  for (let i = 0; i < field.places; i++) {
    if (!mesh.getVisibleAt(i)) continue;
    mesh.getMatrixAt(i, matrix);
    const [at, turn, scale] = [new THREE.Vector3(), new THREE.Quaternion(), new THREE.Vector3()];
    matrix.decompose(at, turn, scale);
    const shape = mesh.getGeometryIdAt(i);
    all.push({ at, turn, size: scale.x, corners: mesh.getGeometryRangeAt(shape)!.vertexCount, top: mesh.getBoundingBoxAt(shape, new THREE.Box3())!.max.y });
  }
  return all;
}

describe("everything that is read, in one batch", () => {
  it("shows nothing until there is something to show, and nothing again when that has gone", () => {
    const field = new WordField(material);
    field.draw([], view());
    expect(field.mesh.visible).toBe(false);
    run(field, [book("a", 2)], 1);
    expect(field.mesh.visible).toBe(true);
    expect(seen(field)).toHaveLength(1);
    run(field, [], 1);
    expect(field.mesh.visible).toBe(false);
    expect(seen(field)).toHaveLength(0);
  });

  it("has each thing where it is asked for, turned and as big as it is asked for, once it has grown", () => {
    const field = new WordField(material);
    const things = [book("a", 2, { yaw: 1.2, size: 0.5 }), book("b", 5, { tip: -Math.PI / 2 }), book("c", 8, { lean: 0.3 })];
    field.draw(things, view());
    expect(Math.max(0, ...seen(field).map((one) => one.size))).toBeLessThan(0.25);
    run(field, things, 1);
    const all = seen(field).sort((p, q) => p.at.x - q.at.x);
    expect(all.map((one) => one.at.x)).toEqual([2, 5, 8]);
    expect(all.map((one) => one.size.toFixed(4))).toEqual(["0.5000", "1.0000", "1.0000"]);
    const turns = [new THREE.Euler(0, 1.2, 0, "YXZ"), new THREE.Euler(-Math.PI / 2, 0, 0, "YXZ"), new THREE.Euler(0, 0, 0.3, "YXZ")];
    all.forEach((one, i) => expect(one.turn.angleTo(new THREE.Quaternion().setFromEuler(turns[i]))).toBeLessThan(1e-3));
  });

  it("grows a little too big and then just right, and never flashes up at once", () => {
    const field = new WordField(material);
    const sizes: number[] = [];
    for (let i = 0; i < 60; i++) {
      field.draw([book("a", 0)], view());
      sizes.push(seen(field)[0]?.size ?? 0);
    }
    for (let i = 1; i < sizes.length; i++) expect(Math.abs(sizes[i] - sizes[i - 1])).toBeLessThan(0.25);
    expect(Math.max(...sizes)).toBeGreaterThan(1.02);
    expect(Math.max(...sizes)).toBeLessThan(1.2);
    expect(sizes[59]).toBe(1);
  });

  it("glides to a new place, the same way at every frame rate, at its own pace where it has one", () => {
    const path = [20, 30, 60, 120, 140].map((fps) => {
      const field = new WordField(material);
      run(field, [book("a", 0), book("slow", 0, { pace: 3, y: 5 })], 1, fps);
      run(field, [book("a", 10, { yaw: 2 }), book("slow", 10, { pace: 3, y: 5 })], 0.1, fps);
      const all = seen(field).sort((p, q) => p.at.y - q.at.y);
      return [all[0].at.x, all[1].at.x, 2 * Math.acos(Math.min(1, all[0].turn.w))];
    });
    for (const [x, slow, yaw] of path) {
      expect(x).toBeCloseTo(path[0][0], 4);
      expect(slow).toBeCloseTo(path[0][1], 4);
      expect(yaw).toBeCloseTo(path[0][2], 4);
      expect(x).toBeGreaterThan(5);
      expect(x).toBeLessThan(9.5);
      expect(slow).toBeLessThan(4);
      expect(slow).toBeGreaterThan(1);
    }
  });

  it("comes from where it is said to come from, and only the first time", () => {
    const field = new WordField(material);
    const from = { x: -4, y: 3, z: 2 };
    field.draw([book("a", 6, { from })], view());
    expect(seen(field)[0].at.distanceTo(new THREE.Vector3(6, 1, 0))).toBeGreaterThan(6);
    run(field, [book("a", 6, { from })], 1.5);
    expect(seen(field)[0].at.x).toBeCloseTo(6, 3);
    field.draw([book("a", 6, { from })], view());
    expect(seen(field)[0].at.x).toBeCloseTo(6, 3);
  });

  it("does not move while the game is paused", () => {
    const field = new WordField(material);
    run(field, [book("a", 0)], 1);
    for (let i = 0; i < 30; i++) field.draw([book("a", 9)], view({ dt: 0, time: 1 }));
    expect(seen(field)[0].at.x).toBe(0);
  });

  it("shakes and sways as it is told, at once: nothing is lost of a shake", () => {
    const field = new WordField(material);
    run(field, [book("a", 0)], 1);
    field.draw([book("a", 0, { lean: 0.15 })], view());
    expect(seen(field)[0].turn.angleTo(new THREE.Quaternion())).toBeCloseTo(0.15, 4);
  });

  it("gets ready a few shapes in a frame and no more, so that no turn begins with a stop", () => {
    const field = new WordField(material);
    const things = WORDS.slice(0, 12).map((word, i) => book(word, i, { look: `book:${word}` }));
    let before = 0;
    for (let i = 0; i < 12; i++) {
      field.draw(things, view());
      const { size } = field;
      expect(size - before).toBeLessThanOrEqual(2);
      before = size;
    }
    expect(before).toBe(12);
    run(field, things, 1);
    expect(seen(field)).toHaveLength(12);
  });

  it("changes a thing's shape where it stands, without growing it again", () => {
    const field = new WordField(material);
    run(field, [book("a", 0, { look: "flag:c" })], 1);
    const [flag] = seen(field);
    run(field, [book("a", 0, { look: "banner:cat" })], 1 / 60);
    const [banner] = seen(field);
    expect(banner.size).toBe(1);
    expect(banner.corners).not.toBe(flag.corners);
  });

  it("keeps the arrow turned to whoever looks, nodding gently, and quite still where less motion is asked for", () => {
    const arrow: Thing = { key: "arrow", look: "pointer", x: 1, y: 2, z: 3 };
    for (const still of [false, true]) {
      const field = new WordField(material);
      const heights: number[] = [];
      for (let i = 0; i < 180; i++) {
        field.draw([arrow], view({ time: i / 60, still }));
        if (i > 60) heights.push(seen(field)[0].at.y);
      }
      expect(seen(field)[0].turn.angleTo(camera.quaternion)).toBeLessThan(1e-3);
      const [low, high] = [Math.min(...heights), Math.max(...heights)];
      if (still) expect(high - low).toBeLessThan(1e-6);
      else expect(high - low).toBeGreaterThan(0.1);
      // It never dips into what it points at.
      expect(low).toBeGreaterThan(2 - 1e-6);
      expect(high).toBeLessThan(2.4);
    }
  });

  it("holds every word there is, one after another, and forgets what is no longer needed", () => {
    const field = new WordField(material, { corners: 10_000, index: 14_000 });
    const looks: Look[] = [...WORDS.map((word) => `card:${word}` as Look), ...TITLES.map((word) => `book:${word}` as Look)];
    for (let i = 0; i + 4 <= looks.length; i += 4) {
      const things = looks.slice(i, i + 4).map((look, k) => book(`${i}-${k}`, k, { look }));
      for (let f = 0; f < 24; f++) field.draw(things, view({ dt: 1 / 24 }));
      const all = seen(field);
      expect(all).toHaveLength(4);
      expect(all.every((one) => one.corners > 0 && one.size === 1)).toBe(true);
    }
    // Four that come and the four that go have room in it: it never had to ask for more.
    expect(field.size).toBeLessThan(40);
    expect(field.room.corners).toBe(10_000);
    expect(field.places).toBeLessThanOrEqual(12);
  });

  it("asks for more room when what is to be seen at one time needs it", () => {
    const field = new WordField(material, { corners: 1500, index: 2500 });
    const things = WORDS.slice(0, 20).map((word, i) => book(word, i, { look: `banner:${word}` }));
    run(field, things, 1);
    const all = seen(field);
    expect(all).toHaveLength(20);
    expect(field.room.corners).toBeGreaterThan(1500);
    // Every shape is whole in its new room: it is as it is in a batch that had room from the start.
    const roomy = new WordField(material);
    run(roomy, things, 1);
    expect(all.map((one) => [one.corners, one.top])).toEqual(seen(roomy).map((one) => [one.corners, one.top]));
    const corner = (of: WordField, i: number) => {
      const { vertexStart } = of.mesh.getGeometryRangeAt(of.mesh.getGeometryIdAt(i))!;
      return [...(of.mesh.geometry.attributes.position.array as Float32Array).slice(vertexStart * 3, vertexStart * 3 + 30)];
    };
    for (let i = 0; i < 20; i++) expect(corner(field, i)).toEqual(corner(roomy, i));
  });

  it("holds more things than it was made for", () => {
    const field = new WordField(material);
    run(field, Array.from({ length: 90 }, (_, i) => book(`b${i}`, i)), 1);
    expect(seen(field)).toHaveLength(90);
    expect(field.size).toBe(1);
  });
});
