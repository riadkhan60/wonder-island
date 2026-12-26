/** The soft shadows under a whole crowd: at the party as in Friendship Field (see also `partyShadows.test.ts`). */
import * as THREE from "three";
import { afterEach, describe, expect, it } from "vitest";
import { passenger } from "@/game/chapter/cast";
import { fieldHeight } from "@/game/chapter/fieldGround";
import { FIELD_START } from "@/game/chapter/fieldPlaces";
import { FLIERS, WALKERS } from "@/game/chapter/formations";
import { sizeOf } from "@/game/chapter/sizes";
import { angleDelta } from "@/game/core/math";
import { everybodyRound } from "@/test/onTheField";
import { chapterView, clearView } from "./chapterView";
import { CrowdShadows, floorInTheField, slopeInTheField } from "./crowdShadows";
import { newPerson } from "./crowdMeshes";
import { FieldShown } from "./fieldShown";

afterEach(clearView);

interface Laid {
  at: THREE.Vector3;
  wide: number;
  long: number;
  yaw: number;
}
function laid({ mesh }: CrowdShadows): Laid[] {
  const [matrix, turn, size] = [new THREE.Matrix4(), new THREE.Quaternion(), new THREE.Vector3()];
  return Array.from({ length: mesh.visible ? mesh.count : 0 }, (_, i) => {
    const at = new THREE.Vector3();
    mesh.getMatrixAt(i, matrix);
    matrix.decompose(at, turn, size);
    return { at, wide: size.x, long: size.z, yaw: new THREE.Euler().setFromQuaternion(turn, "YXZ").y };
  });
}
const everybody = () => true;

describe("the soft shadows of a crowd", () => {
  it("lie under everybody who stands round Milo in the field, on the grass, and as big as they are", () => {
    new FieldShown().go(everybodyRound(FIELD_START), 0, false);
    const shadows = new CrowdShadows(new THREE.MeshBasicMaterial(), 218);
    shadows.draw(chapterView.people, everybody, floorInTheField);
    const all = laid(shadows);
    expect(all).toHaveLength(WALKERS.length + FLIERS.length);
    for (const person of chapterView.people) {
      const shadow = all.find(({ at }) => Math.hypot(at.x - person.x, at.z - person.z) < 0.001);
      if (!shadow) throw new Error(`${person.who} has no shadow`);
      const over = shadow.at.y - fieldHeight(person.x, person.z);
      expect(over, person.who).toBeGreaterThan(0.02);
      expect(over, person.who).toBeLessThan(0.09);
      expect(Math.abs(angleDelta(shadow.yaw, person.yaw)), person.who).toBeLessThan(1e-3);
      const { wide, long } = sizeOf(passenger(person.who));
      const flies = FLIERS.some(({ who }) => who.id === person.who);
      // A dragonfly is high up: hers is small, and lies on the grass far under her.
      for (const share of [shadow.wide / wide, shadow.long / long]) {
        expect(share, person.who).toBeGreaterThan(flies ? 0.6 : 1.05);
        expect(share, person.who).toBeLessThan(flies ? 1 : 1.7);
      }
    }
  });

  it("lie along the beach under the dragonflies when he goes down to the sea, and are not half in the sand", () => {
    const shadows = new CrowdShadows(new THREE.MeshBasicMaterial(), 218);
    const [matrix, point] = [new THREE.Matrix4(), new THREE.Vector3()];
    let slopes = 0;
    for (const far of [76, 82, 85, 88, 91, 94, 98]) {
      for (let k = 0; k < 9; k++) {
        const [x, z] = [far * Math.sin(k * 0.7), far * Math.cos(k * 0.7)];
        new FieldShown().go(everybodyRound({ x, y: fieldHeight(x, z), z, yaw: k }), 0, false);
        shadows.draw(chapterView.people, everybody, floorInTheField, slopeInTheField);
        for (let i = shadows.mesh.count - FLIERS.length; i < shadows.mesh.count; i++) {
          shadows.mesh.getMatrixAt(i, matrix);
          // As far out as there is something to be seen of it.
          for (let a = 0; a < 12; a++) {
            point.set(0.7 * Math.sin(a * 0.5236), 0, 0.7 * Math.cos(a * 0.5236)).applyMatrix4(matrix);
            const over = point.y - fieldHeight(point.x, point.z);
            expect(over, `${far} m out, ${k}`).toBeGreaterThan(0);
            expect(over, `${far} m out, ${k}`).toBeLessThan(0.5);
          }
          const low = point.set(0, 0, 0.5).applyMatrix4(matrix).y;
          if (Math.abs(point.set(0, 0, -0.5).applyMatrix4(matrix).y - low) > 0.2) slopes++;
        }
      }
    }
    expect(slopes).toBeGreaterThan(20);
  });

  it("get smaller for a hop, and are not there for whoever is not", () => {
    const shadows = new CrowdShadows(new THREE.MeshBasicMaterial(), 4);
    const y = fieldHeight(3, 9);
    const stands = Object.assign(newPerson("rosie", "forest"), { x: 3, y, z: 9, hidden: false });
    const wide = (over: object, isDrawn = everybody) => {
      shadows.draw([{ ...stands, ...over }], isDrawn, floorInTheField);
      return laid(shadows)[0]?.wide;
    };
    expect(wide({ hop: 0.55 })).toBeLessThan(wide({})! * 0.97);
    // Whoever has gone down to sleep has as big a one as before.
    expect(wide({ hop: -0.7 })).toBe(wide({}));
    expect(wide({ hidden: true })).toBeUndefined();
    expect(wide({}, () => false)).toBeUndefined();
    expect(shadows.mesh.visible).toBe(false);
  });

  it("is let go of with everything that is its own", () => {
    const material = new THREE.MeshBasicMaterial();
    const shadows = new CrowdShadows(material, 4);
    const gone: string[] = [];
    shadows.mesh.geometry.addEventListener("dispose", () => gone.push("shape"));
    material.addEventListener("dispose", () => gone.push("material"));
    shadows.dispose();
    expect(gone).toEqual(["shape"]);
  });
});
