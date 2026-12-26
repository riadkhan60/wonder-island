import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { PAGES, pageOf } from "@/game/storybook/pages";
import { cutOutOf, thingOf } from "@/game/storybook/things";
import { PopUp } from "./popUp";
import { HOP, groundAt } from "./scene";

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

  it("comes up one after another, and nothing is seen lying there before", () => {
    const pop = open();
    const up = () => pop.object.children.slice(1).filter((child) => child.children[0].visible);
    let before = 0;
    let waited = false;
    while (pop.advance(FRAME)) {
      expect(up().length - before).toBeLessThanOrEqual(1);
      before = up().length;
      waited ||= before < parts(pop) - 1;
    }
    expect(waited).toBe(true);
    expect(up()).toHaveLength(things + 1);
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

  it("goes on with its hop when it is asked for another in the middle of it", () => {
    const pop = open();
    settle(pop);
    pop.hop();
    for (let t = 0; t < HOP.lasts / 2; t += FRAME) pop.advance(FRAME);
    pop.hop();
    expect(settle(pop) * FRAME).toBeLessThan(HOP.lasts / 2 + 0.05);
  });

  it("throws up its arms as it hops", () => {
    const pop = open({}, pageOf("milo"));
    settle(pop);
    const [body, left, right] = pop.object.children[pop.object.children.length - 1].children[0].children[0].children;
    /** How far the end of an arm is over the ground, without the hop itself. */
    const hand = (arm: THREE.Object3D) => {
      pop.object.updateMatrixWorld(true);
      return new THREE.Box3().setFromObject(arm).max.y - new THREE.Box3().setFromObject(body).min.y;
    };
    const rest = [hand(left), hand(right)];
    pop.hop();
    for (let t = 0; t < HOP.lasts / 2; t += FRAME) pop.advance(FRAME);
    expect(hand(left)).toBeGreaterThan(rest[0] + 0.25);
    expect(hand(right)).toBeGreaterThan(rest[1] + 0.25);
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

  it("has its spots on the ground, not in it, and none under what hangs in the air", () => {
    const blob = new THREE.MeshBasicMaterial();
    const hangs = (world: (typeof page)["world"], prop: string | null) => prop !== null && !prop.startsWith("@") && (cutOutOf(prop) ?? thingOf(world, prop))!.up > 0;
    const airy = PAGES.find(({ scene, world }) => scene.some((prop) => hangs(world, prop)))!;
    const pop = open({ blob }, airy);
    settle(pop);
    pop.object.updateMatrixWorld(true);
    const spots = meshes(pop.object).filter((mesh) => mesh.material === blob);
    expect(spots).toHaveLength(airy.scene.filter((prop) => prop !== null && !hangs(airy.world, prop)).length + 1);
    for (const spot of spots) {
      const { x, y, z } = new THREE.Vector3().setFromMatrixPosition(spot.matrixWorld);
      expect(y - groundAt(x, z)).toBeGreaterThan(0.01);
      expect(y - groundAt(x, z)).toBeLessThan(0.08);
    }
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
      // The ground is painted anew for each page; everything else is in the colors the whole game shares.
      let paint = 0;
      (meshes(pop.object)[0].material as THREE.Material).addEventListener("dispose", () => paint++);
      for (let i = 0; i < frames; i++) {
        pop.advance(FRAME);
        watch();
      }
      pop.dispose();
      expect(gone.size).toBe(seen.size);
      expect(paint).toBe(1);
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
