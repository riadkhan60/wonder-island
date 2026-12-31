/** The gates of the lambs' pens: each leaf hangs on its own post and turns as far as it is told, and the two of a gate are drawn in one go. */
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { HERD_FIELD } from "@/game/logic/activities";
import { terrainHeight } from "@/game/world/peaks/terrain";
import { propMaterial } from "../../lib/materials";
import { gateTurn } from "./herdView";
import { PEN_GATE } from "./models";
import { PenGates } from "./penGates";

const SIDES = [-1, 1] as const;
const { pens } = HERD_FIELD;

/** A leaf of a pen's gate by itself, on its post, turned as it is when the gate is so far shut. */
function hung(pen: (typeof pens)[number], side: -1 | 1, shut: number): THREE.Matrix4 {
  const [x, z] = [pen.x + side * (pen.halfWidth - PEN_GATE.inset), pen.z + pen.halfDepth];
  return new THREE.Matrix4().makeRotationY(gateTurn(side, shut)).setPosition(x, terrainHeight(x, z), z);
}

function leaf(gates: PenGates, p: number, k: number): THREE.Matrix4 {
  const at = new THREE.Matrix4();
  gates.meshes[p].getMatrixAt(k, at);
  return at;
}

const expectSame = (one: THREE.Matrix4, other: THREE.Matrix4) => one.elements.forEach((value, i) => expect(value).toBeCloseTo(other.elements[i], 4));

describe("the gates of the pens, as they are drawn", () => {
  it("are one thing each, with both leaves, and throw and take shadows", () => {
    const { meshes } = new PenGates();
    expect(meshes.map(({ name, count, castShadow, receiveShadow }) => [name, count, castShadow, receiveShadow])).toEqual(pens.map(({ id }) => [`${id} gate`, 2, true, true]));
    for (const mesh of meshes) expect(mesh.material).toBe(propMaterial);
  });

  it("stand open at first, and swing on their posts as far as they are told, each by itself", () => {
    const gates = new PenGates();
    for (const [p, pen] of pens.entries()) SIDES.forEach((side, k) => expectSame(leaf(gates, p, k), hung(pen, side, 0)));
    gates.swing(1, 0.3);
    SIDES.forEach((side, k) => expectSame(leaf(gates, 1, k), hung(pens[1], side, 0.3)));
    SIDES.forEach((side, k) => expectSame(leaf(gates, 0, k), hung(pens[0], side, 0)));
    gates.swing(0, 1);
    SIDES.forEach((side, k) => expectSame(leaf(gates, 0, k), hung(pens[0], side, 1)));
  });

  it("tell the graphics chip when they move, and only then", () => {
    const gates = new PenGates();
    const { instanceMatrix } = gates.meshes[0];
    const first = instanceMatrix.version;
    gates.swing(0, 0);
    expect(instanceMatrix.version).toBe(first);
    gates.swing(0, 0.5);
    expect(instanceMatrix.version).toBeGreaterThan(first);
  });

  it("are looked for where they are, however far they have swung, and in no wider a round than that takes", () => {
    const gates = new PenGates();
    const corner = new THREE.Vector3();
    for (const [p, pen] of pens.entries()) {
      const mesh = gates.meshes[p];
      const { center, radius } = mesh.boundingSphere!;
      let furthest = 0;
      for (const shut of [0, 0.2, 0.4, 0.6, 0.8, 1]) {
        gates.swing(p, shut);
        const spots = mesh.geometry.attributes.position;
        for (let k = 0; k < 2; k++) for (let i = 0; i < spots.count; i++) furthest = Math.max(furthest, corner.fromBufferAttribute(spots, i).applyMatrix4(leaf(gates, p, k)).distanceTo(center));
      }
      expect(furthest, pen.id).toBeLessThanOrEqual(radius);
      expect(radius, pen.id).toBeLessThan(furthest + 0.5);
    }
  });

  it("give back what was made for them", () => {
    const gates = new PenGates();
    let given = 0;
    for (const mesh of gates.meshes) {
      mesh.addEventListener("dispose", () => given++);
      mesh.geometry.addEventListener("dispose", () => given++);
    }
    gates.dispose();
    expect(given).toBe(pens.length * 2);
  });
});
