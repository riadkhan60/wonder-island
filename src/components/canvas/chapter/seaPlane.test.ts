/** Buttercup as she is drawn out over the sea: herself with her cups and her wheels in one piece, her propeller, and her smoke in a loop. */
import * as THREE from "three";
import { describe, expect, it, vi } from "vitest";
import { triangles } from "@/test/models";
import { newWhirl, whirl } from "../worlds/airfield/planeRide";
import { buildNest, buildPlane, buildPropeller, buildWheel, PLANE_WHEELS, PROPELLER } from "../worlds/airfield/planes";
import type { Place } from "../worlds/peaks/rides";
import { SeaPlane } from "./seaPlane";

const materials = { disc: new THREE.MeshBasicMaterial(), smoke: new THREE.MeshBasicMaterial() };
const place: Place = { x: 12, y: 18, z: -40, yaw: 0.7, pitch: 0.3, roll: -0.5 };
const hers = new THREE.Matrix4().compose(new THREE.Vector3(12, 18, -40), new THREE.Quaternion().setFromEuler(new THREE.Euler(0.3, 0.7, -0.5, "YXZ")), new THREE.Vector3(1, 1, 1));
const eye = { x: 12, y: 20, z: -20 };
const quick = () => {
  const spin = newWhirl();
  for (let i = 0; i < 300; i++) whirl(spin, 14, true, 1 / 60);
  return spin;
};
const mesh = (plane: SeaPlane, name: string) => plane.group.getObjectByName(name) as THREE.Mesh;
const placeOf = (plane: SeaPlane, name: string) => {
  const one = mesh(plane, name);
  one.updateMatrixWorld(true);
  return one.matrixWorld;
};
const close = (a: THREE.Matrix4, b: THREE.Matrix4) => a.elements.forEach((n, i) => expect(n, `${i}`).toBeCloseTo(b.elements[i], 5));

describe("Buttercup over the sea", () => {
  it("is drawn where she is, whole, with her cups and her wheels on her", () => {
    const plane = new SeaPlane(materials);
    plane.draw(place, newWhirl(), false, 1, eye, false);
    close(placeOf(plane, "Buttercup"), hers);
    expect(triangles(mesh(plane, "Buttercup").geometry)).toBe(triangles(buildPlane("milo")) + triangles(buildNest()) + PLANE_WHEELS.length * triangles(buildWheel()));
    // As few drawings as can be.
    expect(plane.group.children).toHaveLength(4);
    plane.dispose();
  });

  it("has her propeller at her nose, turning, with a soft disc before it once it is quick; and standing still for whoever wants less motion", () => {
    const plane = new SeaPlane(materials);
    const resting = newWhirl();
    plane.draw(place, resting, false, 1, eye, false);
    expect(mesh(plane, "propeller disc").visible).toBe(false);
    const spin = quick();
    plane.draw(place, spin, false, 1, eye, false);
    expect(mesh(plane, "propeller disc").visible).toBe(true);
    const turned = placeOf(plane, "propeller").clone();
    close(turned, hers.clone().multiply(new THREE.Matrix4().makeRotationZ(spin.turned % (Math.PI * 2)).setPosition(...PROPELLER.at)));
    expect(triangles(mesh(plane, "propeller").geometry)).toBe(triangles(buildPropeller()));
    // A little before it, and as wide as it is.
    const disc = placeOf(plane, "propeller disc");
    const ahead = new THREE.Vector3().setFromMatrixPosition(disc).applyMatrix4(hers.clone().invert());
    expect(ahead.z).toBeGreaterThan(PROPELLER.at[2]);
    expect(ahead.z).toBeLessThan(PROPELLER.at[2] + 0.1);
    expect(new THREE.Vector3().setFromMatrixColumn(disc, 0).length()).toBeCloseTo(PROPELLER.radius, 5);
    whirl(spin, 14, true, 0.3);
    plane.draw(place, spin, false, 1, eye, false);
    expect(placeOf(plane, "propeller").equals(turned)).toBe(false);
    const still = [0, 1].map(() => {
      whirl(spin, 14, true, 0.21);
      plane.draw(place, spin, false, 1, eye, true);
      return placeOf(plane, "propeller").clone();
    });
    close(still[0], still[1]);
    plane.dispose();
  });

  it("leaves a ribbon of smoke in a loop, which fades away by itself, and none anywhere else", () => {
    const plane = new SeaPlane(materials);
    const spin = quick();
    const go = (i: number, loops: boolean) => plane.draw({ ...place, z: -40 - i, yaw: 0 }, spin, loops, i / 10, eye, false);
    for (let i = 0; i < 10; i++) go(i, false);
    const smoke = mesh(plane, "loop smoke");
    expect(smoke.visible).toBe(false);
    for (let i = 10; i < 25; i++) go(i, true);
    expect(smoke.visible).toBe(true);
    expect(smoke.geometry.drawRange.count).toBeGreaterThan(60);
    // It is laid anew all the time, far from where it was made: nothing may take it for out of the picture.
    expect(smoke.frustumCulled).toBe(false);
    for (let i = 25; i < 40; i++) go(i, false);
    expect(smoke.visible).toBe(true);
    for (let i = 40; i < 70; i++) go(i, false);
    expect(smoke.visible).toBe(false);
    plane.dispose();
  });

  it("lets go of all that was made for her", () => {
    const plane = new SeaPlane(materials);
    const gone = plane.group.children.map((child) => {
      const let_go = vi.fn();
      (child as THREE.Mesh).geometry.addEventListener("dispose", let_go);
      return let_go;
    });
    plane.dispose();
    for (const one of gone) expect(one).toHaveBeenCalledOnce();
  });
});
