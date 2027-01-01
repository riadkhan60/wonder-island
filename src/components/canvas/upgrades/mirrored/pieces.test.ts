/** All that is in the picture in the water, as one mesh: put in its place, come and gone softly, and never more of it than there is room for. */
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { FOREST_LOOK } from "../../worlds/forest/look";
import { FADE_SECONDS, Pieces } from "./pieces";
import { upsideDownMaterial } from "./upsideDown";

const SEA = 0.5;
/** A copy as the light copies are: twelve triangles, a metre each way, standing on its foot. */
function cube(size = 1) {
  const box = new THREE.BoxGeometry(size, size, size).translate(0, size / 2, 0);
  box.deleteAttribute("uv");
  box.setAttribute("color", new THREE.Float32BufferAttribute(new Float32Array(box.attributes.position.count * 4).fill(1), 4));
  return box;
}
const at = (x: number, y: number, z: number) => new THREE.Matrix4().makeTranslation(x, y, z);
const WHITE = new THREE.Color("#ffffff");
const start = () => new Pieces(upsideDownMaterial(FOREST_LOOK.light, SEA), SEA);

/** What a camera sees that looks ahead (to -z) from 6 m over the water. */
function ahead() {
  const camera = new THREE.PerspectiveCamera(50, 16 / 9, 0.6, 115);
  camera.position.set(0, 6, 0);
  camera.lookAt(0, 2, -20);
  camera.updateMatrixWorld();
  return new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
}

describe("what is in the picture", () => {
  it("is drawn where it is seen, and as many triangles as it is said to be", () => {
    const pieces = start();
    const shape = cube();
    const [before, behind] = [pieces.add(shape, at(0, 1, -20), WHITE), pieces.add(shape, at(0, 1, 20), WHITE)];
    for (const piece of [before, behind]) pieces.set(piece, 1);
    expect(pieces.show(ahead(), 1000)).toBe(12);
    expect([before, behind].map(({ id }) => pieces.mesh.getVisibleAt(id))).toEqual([true, false]);
  });

  it("is looked for under the water, where it hangs, and not where it stands", () => {
    const pieces = start();
    // High up beside the view, but its image is deep down in it.
    const tower = pieces.add(cube(2), at(0, 22, -40), WHITE);
    pieces.set(tower, 1);
    expect(pieces.show(ahead(), 1000)).toBe(12);
    pieces.stand(tower, at(0, 60, -40));
    expect(pieces.show(ahead(), 1000)).toBe(0);
  });

  it("never takes more than there is room for, and leaves out what weighs least", () => {
    const pieces = start();
    const shape = cube();
    const all = [3, 9, 1, 7].map((weight, i) => Object.assign(pieces.add(shape, at(i * 2 - 3, 1, -20), WHITE), { weight }));
    for (const piece of all) pieces.set(piece, 1);
    pieces.sort();
    expect(pieces.show(ahead(), 36)).toBe(36);
    expect(all.map(({ id }) => pieces.mesh.getVisibleAt(id))).toEqual([true, true, false, true]);
  });

  it("comes and goes softly, in less than a second, and is not drawn at all once it is gone", () => {
    const pieces = start();
    const piece = pieces.add(cube(), at(0, 1, -20), WHITE);
    expect(pieces.show(ahead(), 1000)).toBe(0);
    piece.wanted = true;
    const seen: number[] = [];
    const color = new THREE.Vector4();
    for (let i = 0; i < 10; i++) {
      pieces.fade(FADE_SECONDS / 8);
      seen.push(piece.there);
      pieces.mesh.getColorAt(piece.id, color);
      expect(color.w).toBeCloseTo(piece.there);
    }
    expect(seen[0]).toBeCloseTo(1 / 8);
    expect(seen[9]).toBe(1);
    for (let i = 1; i < seen.length; i++) expect(seen[i] - seen[i - 1]).toBeLessThanOrEqual(0.126);
    piece.wanted = false;
    pieces.fade(FADE_SECONDS / 2);
    expect(piece.there).toBeCloseTo(0.5);
    expect(pieces.show(ahead(), 1000)).toBe(12);
    pieces.fade(FADE_SECONDS);
    expect(pieces.show(ahead(), 1000)).toBe(0);
  });

  it("keeps the colour of its copy through all of it", () => {
    const pieces = start();
    const piece = pieces.add(cube(), at(0, 1, -20), new THREE.Color(0.2, 0.5, 0.9));
    piece.wanted = true;
    pieces.fade(9);
    const color = pieces.mesh.getColorAt(piece.id, new THREE.Vector4()) as THREE.Vector4;
    expect(color.toArray().map((part) => Number(part.toFixed(3)))).toEqual([0.2, 0.5, 0.9, 1]);
  });

  it("grows with what is put into it, and shares the shape between its copies", () => {
    const pieces = start();
    const shapes = Array.from({ length: 30 }, (_, i) => cube(1 + i / 10));
    const all = Array.from({ length: 700 }, (_, i) => pieces.add(shapes[i % 30], at(i, 1, -i), WHITE));
    expect(pieces.mesh.instanceCount).toBe(700);
    const where = new THREE.Matrix4();
    all.forEach(({ id }, i) => {
      pieces.mesh.getMatrixAt(id, where);
      expect(where.elements[12]).toBe(i);
      expect(pieces.mesh.getGeometryRangeAt(pieces.mesh.getGeometryIdAt(id))!.count).toBe(36);
    });
    expect(new Set(all.map(({ id }) => pieces.mesh.getGeometryIdAt(id))).size).toBe(30);
  });

  it("gives up what is taken out, and its place to the next", () => {
    const pieces = start();
    const [one, two] = [pieces.add(cube(), at(0, 1, -20), WHITE), pieces.add(cube(), at(1, 1, -20), WHITE)];
    for (const piece of [one, two]) pieces.set(piece, 1);
    pieces.remove(one);
    expect(pieces.show(ahead(), 1000)).toBe(12);
    expect(pieces.add(cube(), at(2, 1, -20), WHITE).id).toBe(one.id);
    expect(pieces.mesh.instanceCount).toBe(2);
  });

  it("lets go of a shape once no copy has it any more, and moves the others together before it asks for more room", () => {
    const pieces = start();
    const corners = () => pieces.mesh.geometry.attributes.position as THREE.BufferAttribute;
    const first = pieces.add(cube(), at(0, 1, -20), WHITE);
    const room = corners().count;
    const kept = cube(2);
    const stays = pieces.add(kept, at(1, 1, -20), WHITE);
    pieces.remove(first);
    expect(pieces.letGo(first.shape)).toBe(true);
    // All of them together would fill the room twice over.
    for (let i = 0; i * 24 < room * 2; i++) {
      const shape = cube();
      const [one, two] = [pieces.add(shape, at(2, 1, -20), WHITE), pieces.add(shape, at(3, 1, -20), WHITE)];
      pieces.remove(one);
      expect(pieces.letGo(shape)).toBe(false);
      pieces.remove(two);
      expect(pieces.letGo(shape)).toBe(true);
    }
    expect(corners().count).toBe(room);
    // Nobody minds to be asked twice, and what has stayed is what it was.
    expect(pieces.letGo(first.shape)).toBe(true);
    const { start: from, count } = pieces.mesh.getGeometryRangeAt(pieces.mesh.getGeometryIdAt(stays.id))!;
    expect(count).toBe(36);
    for (let i = 0; i < count; i++) {
      const [is, was] = [pieces.mesh.geometry.index!.getX(from + i), kept.index!.getX(i)];
      for (const part of ["getX", "getY", "getZ"] as const) expect(corners()[part](is)).toBe((kept.attributes.position as THREE.BufferAttribute)[part](was));
    }
  });
});
