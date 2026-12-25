/** All the clouds in a handful of draws: what is out of sight costs nothing, and what is seen is where the rules have it. */
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { GUEST_WORLDS, type GuestWorld } from "@/game/chapter/cast";
import { BOAT } from "@/game/chapter/sea";
import { onCloud } from "@/game/chapter/seats";
import { facesOf } from "@/test/models";
import { propMaterial } from "../lib/materials";
import { BLANKET, GREAT_BLANKET, PUFFS_EACH, boatOf, faceAt, rollsOf } from "./clouds";
import { CloudMeshes, type CloudsShown, type DrawnCloud } from "./cloudMeshes";
import { CLOUDS, TINTS } from "./palette";
import { newLook } from "./snoring";

const eye = (x: number, y: number, z: number, to: [number, number, number]) => {
  const camera = new THREE.PerspectiveCamera(50, 1.8, 0.1, 1200);
  camera.position.set(x, y, z);
  camera.lookAt(...to);
  camera.updateMatrixWorld();
  camera.updateProjectionMatrix();
  return camera;
};
const cloud = (world: GuestWorld, over: Partial<DrawnCloud> = {}): DrawnCloud => ({ ...newLook(), world, x: 0, y: BOAT.deck, z: 0, yaw: 0, boat: 0, ...over });
const none: CloudsShown = { clouds: [], great: null, puffs: [] };
const meshesOf = (meshes: CloudMeshes) => Object.fromEntries(meshes.group.children.map((mesh) => [mesh.name, mesh as THREE.InstancedMesh]));
/** The shapes that puffs are drawn in, the finest first. */
const SHAPES = ["near", "middle", "far"] as const;
/** The puffs of the only cloud there is, whichever shape they have. */
const puffsOf = (meshes: CloudMeshes) => {
  const all = meshesOf(meshes);
  const drawn = SHAPES.map((name) => all[name]).filter((mesh) => mesh.visible);
  expect(drawn).toHaveLength(1);
  return drawn[0];
};
const placesIn = (mesh: THREE.InstancedMesh) =>
  Array.from({ length: mesh.count }, (_, i) => {
    const matrix = new THREE.Matrix4();
    mesh.getMatrixAt(i, matrix);
    const [at, turn, size] = [new THREE.Vector3(), new THREE.Quaternion(), new THREE.Vector3()];
    matrix.decompose(at, turn, size);
    const color = new THREE.Color();
    if (mesh.instanceColor) mesh.getColorAt(i, color);
    return { at, size, yaw: new THREE.Euler().setFromQuaternion(turn, "YXZ").y, color, matrix };
  });

describe("the clouds as they are drawn", () => {
  it("are nothing at all where there are none, and never more draws than ten", () => {
    const meshes = new CloudMeshes();
    meshes.draw(none, eye(0, 20, 60, [0, 0, 0]));
    expect(meshes.group.children.length).toBeLessThanOrEqual(10);
    expect(meshes.group.children.filter((mesh) => mesh.visible)).toEqual([]);
  });

  it("melt away where one comes between the camera and Milo, with their faces and all", () => {
    for (const mesh of new CloudMeshes().group.children as THREE.Mesh<THREE.BufferGeometry, THREE.Material>[]) {
      const { material } = mesh;
      expect(material.onBeforeCompile, mesh.name).toBe(propMaterial.onBeforeCompile);
      expect(material.customProgramCacheKey(), mesh.name).toBe(propMaterial.customProgramCacheKey());
    }
  });

  it("have every puff where it belongs, turned with the cloud", () => {
    const meshes = new CloudMeshes();
    const one = cloud("castle", { x: 12, y: 6, z: -8, yaw: 0.7, boat: 1, awake: 1, face: "awake" });
    meshes.draw({ ...none, clouds: [one] }, eye(12, 16, 40, [12, 6, -8]));
    const { rolls } = meshesOf(meshes);
    expect(puffsOf(meshes).count).toBe(PUFFS_EACH);
    placesIn(puffsOf(meshes)).forEach(({ at, size, yaw, color }, i) => {
      const puff = boatOf("castle")[i];
      const to = onCloud(one, { ...puff, yaw: 0 }, { x: 0, y: 0, z: 0, yaw: 0 });
      expect(at.distanceTo(new THREE.Vector3(to.x, to.y, to.z)), `puff ${i}`).toBeLessThan(1e-4);
      expect(size.x).toBeCloseTo(puff.sx, 4);
      expect(size.y).toBeCloseTo(puff.sy, 4);
      expect(size.z).toBeCloseTo(puff.sz, 4);
      expect(yaw).toBeCloseTo(0.7, 4);
      expect(color.getHexString()).toBe(new THREE.Color(TINTS.castle).getHexString());
    });
    expect(rolls.count).toBe(rollsOf("castle").length);
    placesIn(rolls).forEach(({ size }, i) => expect(size.x).toBeCloseTo(rollsOf("castle")[i].sx, 4));
  });

  it("are left out as soon as they are out of sight, and rougher the further off they are", () => {
    const meshes = new CloudMeshes();
    const clouds = [cloud("forest", { z: 16 }), cloud("meadow", { z: -8 }), cloud("snow", { z: -160 }), cloud("beach", { z: 260 }), cloud("reef", { x: 600, z: 0 })];
    meshes.draw({ ...none, clouds }, eye(0, 14, 50, [0, 5, -100]));
    const { near, middle, far, asleep } = meshesOf(meshes);
    expect([near.count, middle.count, far.count]).toEqual([PUFFS_EACH, PUFFS_EACH, PUFFS_EACH]);
    expect(asleep.count).toBe(3);
    expect(near.geometry.index!.count).toBeGreaterThan(middle.geometry.index!.count * 1.6);
    expect(middle.geometry.index!.count).toBeGreaterThan(far.geometry.index!.count * 1.6);
    // One that only its rim is to be seen of is there all the same.
    const camera = eye(0, 14, 50, [0, 5, -100]);
    for (const x of [30, 45, 60]) {
      meshes.draw({ ...none, clouds: [cloud("forest", { x, z: 0 })] }, camera);
      const rim = new THREE.Vector3(x - 19, 3, 0).project(camera);
      if (Math.abs(rim.x) < 1) expect(near.count + middle.count + far.count, `${x} m aside`).toBe(PUFFS_EACH);
    }
  });

  it("show no corners: wherever a shape is used, its faces are out by no more than a point or two on a phone", () => {
    const meshes = new CloudMeshes();
    /** How far the flat faces of a shape lie inside the ball it stands for. */
    const inside = ({ geometry }: THREE.InstancedMesh) => 1 - Math.min(...facesOf(geometry).map(({ middle }) => middle.length()));
    const biggest = Math.max(...GUEST_WORLDS.flatMap((world) => boatOf(world).map(({ sx, sz }) => Math.max(sx, sz))));
    const used = new Map<string, number>();
    for (let away = 14; away < 90; away += 0.5) {
      meshes.draw({ ...none, clouds: [cloud("castle", { boat: 1 })] }, eye(0, BOAT.deck, away, [0, BOAT.deck, 0]));
      const { name } = puffsOf(meshes);
      if (!used.has(name)) used.set(name, away);
    }
    expect([...used.keys()]).toEqual(SHAPES);
    for (const name of ["middle", "far"]) {
      // The nearest puff of a cloud is so much nearer than its middle. On a phone on its side 390 points are the height of the picture.
      const from = used.get(name)! - 11;
      expect((inside(meshesOf(meshes)[name]) * biggest * 390) / (2 * Math.tan((25 * Math.PI) / 180) * from), name).toBeLessThan(2.4);
    }
  });

  it("wear the face of the moment, and only that, on the puff in front", () => {
    const meshes = new CloudMeshes();
    for (const face of ["asleep", "yawning", "awake", "blinking"] as const) {
      const one = cloud("peaks", { face, boat: face === "asleep" || face === "yawning" ? 0 : 1, tall: 1.1, wide: 0.95, yaw: -1.2 });
      meshes.draw({ ...none, clouds: [one] }, eye(-40, 16, 20, [0, 6, 0]));
      const all = meshesOf(meshes);
      expect(["asleep", "yawning", "awake", "blinking"].filter((name) => all[name].visible)).toEqual([face]);
      const [mine] = placesIn(all[face]);
      const [front] = placesIn(puffsOf(meshes));
      expect(mine.matrix.elements.every((value, i) => Math.abs(value - front.matrix.elements[i]) < 1e-5)).toBe(true);
      expect(mine.size.x).toBeCloseTo(faceAt("peaks", one.boat).sx * 0.95, 4);
    }
  });

  it("stretch up from the water as long as they lie on it, and with a deck that stays where it is once they carry somebody", () => {
    const meshes = new CloudMeshes();
    const camera = eye(0, 20, 60, [0, 5, 0]);
    const lowest = (over: Partial<DrawnCloud>) => {
      meshes.draw({ ...none, clouds: [cloud("snow", over)] }, camera);
      return placesIn(puffsOf(meshes)).map(({ at }) => at.y);
    };
    const [calm, stretched] = [lowest({}), lowest({ tall: 1.2, wide: 0.92 })];
    calm.forEach((y, i) => expect(stretched[i]).toBeCloseTo(y * 1.2, 4));
    const boat = [lowest({ boat: 1 }), lowest({ boat: 1, tall: 1.2, wide: 0.92 })];
    boat[0].forEach((y, i) => expect(boat[1][i] - BOAT.deck).toBeCloseTo((y - BOAT.deck) * 1.2, 4));
  });

  it("puff up their rolls as they gather, and take on their colour as they wake", () => {
    const meshes = new CloudMeshes();
    const camera = eye(0, 20, 60, [0, 5, 0]);
    let was = -1;
    for (const boat of [0, 0.3, 0.5, 0.7, 0.85, 1]) {
      meshes.draw({ ...none, clouds: [cloud("town", { boat, awake: boat })] }, camera);
      const { rolls } = meshesOf(meshes);
      if (boat === 0) expect(rolls.visible).toBe(false);
      const size = rolls.visible ? placesIn(rolls)[0].size.x : 0;
      expect(size).toBeGreaterThanOrEqual(was);
      was = size;
      const [{ color }] = placesIn(puffsOf(meshes));
      const [from, to] = [new THREE.Color(CLOUDS.asleep), new THREE.Color(TINTS.town)];
      expect(color.r).toBeCloseTo(from.r + (to.r - from.r) * boat, 3);
      expect(color.b).toBeCloseTo(from.b + (to.b - from.b) * boat, 3);
    }
    expect(was).toBeCloseTo(rollsOf("town")[0].sx, 4);
  });

  it("have the great one among them, with its nightcap, wherever it floats to", () => {
    const meshes = new CloudMeshes();
    meshes.draw({ ...none, great: { ...newLook(), x: 0, y: BOAT.deck + 10, z: 0, yaw: Math.PI / 2 } }, eye(60, 24, 0, [0, 10, 0]));
    const { near, middle, far, great: finest, cap, asleep } = meshesOf(meshes);
    // Smoother than any other as long as it is near.
    expect([finest.count, near.count + middle.count, far.count]).toEqual([GREAT_BLANKET.length, 0, 0]);
    expect(asleep.count).toBe(1);
    expect(cap.visible).toBe(true);
    const [face] = placesIn(asleep);
    expect(face.at.x).toBeCloseTo(GREAT_BLANKET[0].z, 3);
    expect(face.at.y).toBeCloseTo(GREAT_BLANKET[0].y + BOAT.deck + 10, 3);
    expect(cap.matrix.elements[12]).toBeGreaterThan(10);
    // Its hem is seen against the sea from much further off than any other cloud's is.
    for (const [away, counts] of [[120, [GREAT_BLANKET.length, 0, 0]], [260, [0, 0, GREAT_BLANKET.length]]] as const) {
      meshes.draw({ ...none, great: { ...newLook(), x: 0, y: BOAT.deck, z: 0, yaw: 0 } }, eye(0, 24, away, [0, 10, 0]));
      expect([finest.count, near.count + middle.count, far.count], `${away} m`).toEqual(counts);
    }
    meshes.draw(none, eye(60, 24, 0, [0, 10, 0]));
    expect(cap.visible).toBe(false);
  });

  it("have a small puff under every little one who drifts, with their feet just in it", () => {
    const meshes = new CloudMeshes();
    const puffs = [
      { x: 3, y: 9, z: -2, size: 1, world: "beach" as const },
      { x: -5, y: 12, z: 0, size: 0.4, world: "beach" as const },
      { x: 0, y: 5, z: 4, size: 0, world: "beach" as const },
    ];
    meshes.draw({ ...none, puffs }, eye(0, 12, 30, [0, 9, 0]));
    const all = placesIn(puffsOf(meshes));
    expect(all.length).toBeGreaterThanOrEqual(4);
    const over = ({ at, size }: (typeof all)[number], x: number, z: number) => at.y + size.y * Math.sqrt(Math.max(0, 1 - ((x - at.x) / size.x) ** 2 - ((z - at.z) / size.z) ** 2));
    for (const { x, y, z } of puffs.slice(0, 2)) {
      const mine = all.filter(({ at }) => Math.hypot(at.x - x, at.z - z) < 1.6);
      const top = Math.max(...mine.filter(({ at, size }) => Math.hypot(at.x - x, at.z - z) < size.x).map((puff) => over(puff, x, z)));
      expect(top - y).toBeGreaterThan(-0.02);
      expect(top - y).toBeLessThan(0.15);
    }
  });

  it("have room for all of them at once", () => {
    const meshes = new CloudMeshes();
    const clouds = GUEST_WORLDS.map((world, i) => cloud(world, { x: (i % 6) * 6 - 15, z: -Math.floor(i / 6) * 6, boat: 1 }));
    const puffs = Array.from({ length: 82 }, (_, i) => ({ x: (i % 10) - 5, y: 8, z: -(i % 7), size: 1, world: "snow" as const }));
    for (const from of [30, 400]) {
      meshes.draw({ clouds, puffs, great: { ...newLook(), x: 0, y: 7, z: -10, yaw: 0 } }, eye(0, 30, from, [0, 5, -10]));
      const all = meshesOf(meshes);
      expect(all.near.count + all.middle.count + all.far.count).toBeGreaterThanOrEqual(18 * PUFFS_EACH + GREAT_BLANKET.length + 82);
      expect(all.rolls.count).toBe(GUEST_WORLDS.reduce((sum, world) => sum + rollsOf(world).length, 0));
    }
    expect(BLANKET).toHaveLength(PUFFS_EACH);
  });
});
