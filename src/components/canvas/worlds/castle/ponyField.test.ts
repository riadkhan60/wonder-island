import * as THREE from "three";
import { beforeAll, describe, expect, it } from "vitest";
import { CASTLE_FRIENDS } from "@/game/world/castle/layout";
import { finish } from "../../lib/background";
import { propMaterial, solidMaterial } from "../../lib/materials";
import { simplifierReady } from "../../lib/simplify";
import { PASSENGER_SEATS, PONY_PLACES } from "./ponies";
import { PONY_DETAIL, PonyField, ponyFieldSteps } from "./ponyField";
import { newPose, ponyPose, type PonyPose } from "./ponyPose";

const at = (x: number, z: number) => new THREE.Matrix4().makeTranslation(x, 0, z);
const pose: PonyPose = ponyPose({ mix: { stand: 1, walk: 0, trot: 0, canter: 0, gallop: 0 }, stride: 0 }, newPose());

/** What of the batch is seen now: how many things, and how many triangles in all. */
function seen(field: PonyField): { things: number; triangles: number } {
  let [things, triangles] = [0, 0];
  for (let i = 0; i < field.size; i++) {
    if (!field.mesh.getVisibleAt(i)) continue;
    things++;
    triangles += field.mesh.getGeometryRangeAt(field.mesh.getGeometryIdAt(i))!.count / 3;
  }
  return { things, triangles };
}

describe("the ponies drawn all at once", () => {
  let domino: PonyField;
  let friends: PonyField;
  beforeAll(async () => {
    const simpler = await simplifierReady();
    expect(simpler).toBe(true);
    domino = finish(ponyFieldSteps(["domino"], simpler));
    friends = finish(ponyFieldSteps(CASTLE_FRIENDS, simpler));
  }, 30_000);

  it("shows nobody until they are shown, and hides again whoever is not shown in a frame", () => {
    expect(seen(friends).things).toBe(0);
    friends.begin();
    friends.show("leo", at(0, 0), pose, 0);
    friends.show("percy", at(3, 0), pose, 0);
    friends.end();
    // A pony is all her pieces, and a rider.
    expect(seen(friends).things).toBe(2 * (PONY_PLACES.length + 1));
    friends.begin();
    friends.show("percy", at(3, 0), pose, 0);
    friends.end();
    expect(seen(friends).things).toBe(PONY_PLACES.length + 1);
    friends.begin();
    friends.end();
    expect(seen(friends).things).toBe(0);
    // With nobody to be seen there is nothing to draw at all.
    expect(friends.mesh.visible).toBe(false);
    friends.begin();
    friends.show("leo", at(0, 0), pose, 0);
    friends.end();
    expect(friends.mesh.visible).toBe(true);
  });

  it("lets a friend who comes between the camera and Milo be seen through, but never Domino, who is under him", () => {
    expect(friends.mesh.material).toBe(propMaterial);
    expect(domino.mesh.material).toBe(solidMaterial);
  });

  it("draws Domino without a rider: Milo is his own", () => {
    domino.begin();
    domino.show("domino", at(0, 0), pose, 0);
    domino.end();
    expect(seen(domino).things).toBe(PONY_PLACES.length);
  });

  it("puts every piece where the pose has it, and the rider on the saddle", () => {
    friends.begin();
    friends.show("leo", at(10, 20), pose, 0);
    friends.end();
    const box = new THREE.Box3();
    const one = new THREE.Matrix4();
    const place = new THREE.Vector3();
    for (let i = 0; i < friends.size; i++) {
      if (!friends.mesh.getVisibleAt(i)) continue;
      box.expandByPoint(place.setFromMatrixPosition(friends.mesh.getMatrixAt(i, one)));
    }
    expect(box.getCenter(place).x).toBeCloseTo(10, 5);
    expect(box.min.y).toBeGreaterThanOrEqual(0);
    expect(box.max.y).toBeLessThan(1.6);
    expect(box.min.z).toBeGreaterThan(19);
    expect(box.max.z).toBeLessThan(21);
  });

  it("takes along as many dragonets as are home, with the baskets as soon as there are two", () => {
    const count = (passengers: number) => {
      friends.begin();
      friends.show("esme", at(0, 0), pose, 0, passengers);
      friends.end();
      return seen(friends).things - (PONY_PLACES.length + 1);
    };
    expect(count(0)).toBe(0);
    expect(count(1)).toBe(1);
    expect(count(2)).toBe(3);
    expect(count(5)).toBe(6);
    expect(PASSENGER_SEATS).toHaveLength(5);
  });

  it("has simpler shapes for further off, and tells which it drew", () => {
    const cost = (level: number) => {
      friends.begin();
      for (const [i, name] of CASTLE_FRIENDS.entries()) friends.show(name, at(i * 3, 0), pose, level, 5);
      friends.end();
      expect(friends.levelOf("walter")).toBe(level);
      return seen(friends).triangles;
    };
    const costs = PONY_DETAIL.map((_, level) => cost(level));
    for (let i = 1; i < costs.length; i++) expect(costs[i]).toBeLessThan(costs[i - 1] * 0.75);
    // Seven ponies with their riders and the family, as they are beside Milo, a little way off, and across the park.
    expect(costs[0]).toBeLessThan(64_000);
    expect(costs[1]).toBeLessThan(40_000);
    expect(costs[costs.length - 1]).toBeLessThan(13_000);
  });

  it("casts the simplest shapes' shadows, and is drawn afterwards as it was", () => {
    friends.begin();
    friends.show("leo", at(0, 0), pose, 0);
    friends.end();
    const before = seen(friends).triangles;
    let sun = 0;
    const plain = THREE.BatchedMesh.prototype.onBeforeShadow;
    THREE.BatchedMesh.prototype.onBeforeShadow = () => {
      sun = seen(friends).triangles;
    };
    try {
      (friends.mesh.onBeforeShadow as () => void)();
    } finally {
      THREE.BatchedMesh.prototype.onBeforeShadow = plain;
    }
    expect(sun).toBeLessThan(before * 0.4);
    expect(seen(friends).triangles).toBe(before);
    expect(friends.mesh.castShadow).toBe(true);
  });

  it("draws the ponies just as they are made where the browser cannot make them simpler", () => {
    const plain = finish(ponyFieldSteps(["domino"], false));
    expect(plain.levels).toBe(1);
    plain.begin();
    plain.show("domino", at(0, 0), pose, 2);
    plain.end();
    expect(seen(plain).things).toBe(PONY_PLACES.length);
    expect(plain.levelOf("domino")).toBe(0);
    plain.dispose();
  });

  it("is got ready in steps short enough to do between frames", () => {
    let steps = 0;
    const work = ponyFieldSteps(["domino", "leo"], true);
    for (;;) {
      const step = work.next();
      if (step.done) {
        step.value.dispose();
        break;
      }
      steps++;
    }
    expect(steps).toBeGreaterThan(12);
  });
});
