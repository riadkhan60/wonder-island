import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { pageOf } from "@/game/storybook/pages";
import { PopUp } from "./popUp";

const FRAME = 1 / 60;
const page = pageOf("dottie");
const things = page.scene.filter((prop) => prop !== null).length;
const open = (options: Partial<ConstructorParameters<typeof PopUp>[1]> = {}, who = page) => new PopUp(who, { still: false, blob: null, ...options });
const parts = (pop: PopUp) => pop.object.children.length;
/** Goes on until nothing moves any more; how many frames that took. */
function settle(pop: PopUp): number {
  for (let frames = 1; frames < 1000; frames++) if (!pop.advance(FRAME)) return frames;
  throw new Error("It never comes to rest");
}
const meshes = (object: THREE.Object3D) => {
  const all: THREE.Mesh[] = [];
  object.traverse((one) => {
    if (one instanceof THREE.Mesh) all.push(one);
  });
  return all;
};
/** Everything as it stands, as numbers. */
const pose = (pop: PopUp) => {
  pop.object.updateMatrixWorld(true);
  return meshes(pop.object).map((mesh) => mesh.matrixWorld.elements.map((value) => Math.round(value * 1e5) / 1e5));
};

describe("a picture that stands up out of the page", () => {
  it("begins with an empty hill, and makes no more than one thing a frame", () => {
    const pop = open();
    expect(parts(pop)).toBe(1);
    for (let i = 0; i < 200 && parts(pop) < things + 2; i++) {
      const before = parts(pop);
      expect(pop.advance(FRAME)).toBe(true);
      expect(parts(pop) - before).toBeLessThanOrEqual(1);
    }
    expect(parts(pop)).toBe(things + 2);
  });

  it("comes to rest within three seconds with everything standing up, whoever the page is about last of all", () => {
    const pop = open();
    expect(settle(pop) * FRAME).toBeLessThan(3);
    const last = pop.object.children[things + 1];
    expect(last.name).toBe("dottie");
    for (const child of pop.object.children.slice(1)) {
      const inner = child.children[0];
      expect(inner.rotation.x).toBeCloseTo(0, 6);
      expect(inner.scale.x).toBeCloseTo(1, 6);
    }
    const before = pose(pop);
    expect(pop.advance(FRAME)).toBe(false);
    expect(pose(pop)).toEqual(before);
  });

  it("stands up in the end the same way however slowly the pictures come", () => {
    const [quick, slow] = [open(), open()];
    settle(quick);
    for (let i = 0; i < 60; i++) slow.advance(i % 3 === 0 ? 0 : 0.4);
    expect(slow.advance(0.4)).toBe(false);
    expect(pose(slow)).toEqual(pose(quick));
  });

  it("is simply there for whoever wants no movement", () => {
    const [moving, still] = [open(), open({ still: true })];
    settle(moving);
    while (parts(still) < things + 2) {
      still.advance(FRAME);
      for (const child of still.object.children.slice(1)) {
        expect(child.children[0].rotation.x).toBe(0);
        expect(child.children[0].scale.x).toBe(1);
      }
    }
    expect(still.advance(FRAME)).toBe(false);
    expect(pose(still)).toEqual(pose(moving));
  });

  it("hops when it is asked to, and stands still again afterwards", () => {
    const pop = open();
    // As long as it is not there it cannot hop.
    pop.hop();
    settle(pop);
    const before = pose(pop);
    pop.hop();
    let highest = 0;
    const animal = pop.object.children[things + 1];
    const start = new THREE.Box3().setFromObject(animal).min.y;
    let frames = 0;
    while (pop.advance(FRAME)) {
      highest = Math.max(highest, new THREE.Box3().setFromObject(animal).min.y - start);
      frames++;
    }
    expect(highest).toBeGreaterThan(0.4);
    expect(frames * FRAME).toBeLessThan(1);
    expect(pose(pop)).toEqual(before);
  });

  it("nods instead of hopping for whoever wants no movement", () => {
    const pop = open({ still: true });
    settle(pop);
    pop.hop();
    expect(pop.advance(FRAME)).toBe(false);
  });

  it("throws shadows, or lays a soft dark spot under everything that stands on the ground", () => {
    const blob = new THREE.MeshBasicMaterial();
    const [shadows, spots] = [open(), open({ blob })];
    settle(shadows);
    settle(spots);
    expect(meshes(shadows.object).some((mesh) => mesh.material === blob)).toBe(false);
    expect(meshes(shadows.object).filter((mesh) => mesh.castShadow).length).toBeGreaterThanOrEqual(things + 1);
    expect(meshes(spots.object).filter((mesh) => mesh.material === blob)).toHaveLength(things + 1);
    expect(meshes(spots.object).some((mesh) => mesh.castShadow)).toBe(false);
  });

  it("leaves nothing behind when the page is turned, finished or not", () => {
    for (const frames of [0, 1, 3, 400]) {
      const pop = open();
      const seen = new Set<THREE.BufferGeometry>();
      const gone = new Set<THREE.BufferGeometry>();
      const watch = () =>
        meshes(pop.object).forEach(({ geometry }) => {
          if (seen.has(geometry)) return;
          seen.add(geometry);
          geometry.addEventListener("dispose", () => gone.add(geometry));
        });
      watch();
      for (let i = 0; i < frames; i++) {
        pop.advance(FRAME);
        watch();
      }
      pop.dispose();
      expect(gone.size).toBe(seen.size);
      expect(pop.object.children).toHaveLength(0);
      // Whoever still asks gets nothing more.
      expect(pop.advance(FRAME)).toBe(false);
      pop.hop();
      expect(pop.object.children).toHaveLength(0);
    }
  });

  it("does not touch the models the game itself is drawn with", () => {
    for (const who of ["milo", "olive", "pip"]) {
      const [one, other] = [open({}, pageOf(who)), open({}, pageOf(who))];
      settle(one);
      const before = pose(one);
      one.dispose();
      settle(other);
      expect(pose(other)).toEqual(before);
    }
  });
});
