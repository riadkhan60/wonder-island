import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { box, paint } from "../../lib/geometry";
import { newPieceKit } from "./pieceKit";

const kinds = {
  crate: { build: () => paint(box(1, 1, 1), "#c97b42"), most: 3 },
  pip: { build: () => paint(new THREE.BufferGeometry().copy(box(0.1, 0.1, 0.1)).toNonIndexed(), "#ffffff"), most: 2 },
};
const at = (x: number, y = 0, z = 0) => new THREE.Matrix4().makeTranslation(x, y, z);

/** Where every piece that is to be seen stands. */
function seen(mesh: THREE.BatchedMesh): string[] {
  const place = new THREE.Matrix4();
  const spot = new THREE.Vector3();
  return Array.from({ length: mesh.instanceCount }, (_, i) => i)
    .filter((i) => mesh.getVisibleAt(i))
    .map((i) => `${mesh.getGeometryIdAt(i)} at ${spot.setFromMatrixPosition(mesh.getMatrixAt(i, place)).toArray().join()}`);
}

describe("the kit of small pieces", () => {
  it("shows what is put this frame where it is put, and nothing else", () => {
    const kit = newPieceKit(kinds, new THREE.MeshBasicMaterial());
    expect(seen(kit.mesh)).toEqual([]);
    kit.begin();
    kit.put("crate", at(1));
    kit.put("pip", at(5, 2));
    kit.put("crate", at(3));
    kit.end();
    expect(seen(kit.mesh)).toEqual(["0 at 1,0,0", "0 at 3,0,0", "1 at 5,2,0"]);
    // The next frame begins with nothing put.
    kit.begin();
    kit.put("crate", at(7));
    kit.end();
    expect(seen(kit.mesh)).toEqual(["0 at 7,0,0"]);
    kit.begin();
    kit.end();
    expect(seen(kit.mesh)).toEqual([]);
    kit.dispose();
  });

  it("never shows more of a kind than there are", () => {
    const kit = newPieceKit(kinds, new THREE.MeshBasicMaterial());
    kit.begin();
    for (let i = 0; i < 5; i++) kit.put("pip", at(i));
    kit.end();
    expect(seen(kit.mesh)).toHaveLength(2);
    kit.dispose();
  });

  it("sends nothing anew to the graphics chip while everything stays where it is", () => {
    const kit = newPieceKit(kinds, new THREE.MeshBasicMaterial());
    const { _matricesTexture: places } = kit.mesh as unknown as { _matricesTexture: THREE.DataTexture };
    const frame = (x: number) => {
      kit.begin();
      kit.put("crate", at(x));
      kit.put("pip", at(0, 1));
      kit.end();
      return places.version;
    };
    // A place that the chip's own, shorter numbers cannot hold exactly is still the same place.
    const first = frame(1.1);
    expect(frame(1.1)).toBe(first);
    expect(frame(1.2)).toBeGreaterThan(first);
    kit.dispose();
  });

  it("gives a piece of a kind that comes in many colours the one it is put with, and leaves all others as they are painted", () => {
    const toys = { ...kinds, toy: { build: () => paint(box(1, 1, 1), "#ffffff"), most: 3, tinted: true } };
    const kit = newPieceKit(toys, new THREE.MeshBasicMaterial());
    const { _colorsTexture: colours } = kit.mesh as unknown as { _colorsTexture: THREE.DataTexture | null };
    // It has its place for colours from the beginning, so that nothing is made anew in the middle of a game.
    expect(colours).not.toBeNull();
    expect((newPieceKit(kinds, new THREE.MeshBasicMaterial()).mesh as unknown as { _colorsTexture: unknown })._colorsTexture).toBeNull();
    const [red, blue] = [new THREE.Color(1, 0, 0), new THREE.Color(0, 0, 1)];
    const painted = () => {
      const out: string[] = [];
      for (let i = 0; i < kit.mesh.instanceCount; i++) if (kit.mesh.getVisibleAt(i)) out.push((kit.mesh.getColorAt(i, new THREE.Color()) as THREE.Color).getHexString(THREE.LinearSRGBColorSpace));
      return out;
    };
    const frame = (first: THREE.Color) => {
      kit.begin();
      kit.put("crate", at(0));
      kit.put("toy", at(1), first);
      kit.put("toy", at(2), blue);
      kit.put("toy", at(3));
      kit.end();
      return colours!.version;
    };
    const was = frame(red);
    expect(painted()).toEqual(["ffffff", "ff0000", "0000ff", "ffffff"]);
    expect(frame(red)).toBe(was);
    expect(frame(blue)).toBeGreaterThan(was);
    expect(painted()).toEqual(["ffffff", "0000ff", "0000ff", "ffffff"]);
    kit.dispose();
  });

  it("is one thing to draw, in which each piece out of sight is left out, and casts shadows", () => {
    const { mesh, dispose } = newPieceKit(kinds, new THREE.MeshBasicMaterial());
    expect(mesh.frustumCulled).toBe(false);
    expect(mesh.perObjectFrustumCulled).toBe(true);
    expect(mesh.castShadow && mesh.receiveShadow).toBe(true);
    dispose();
  });
});
