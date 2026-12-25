/** All the clouds in a handful of draws: what is out of sight costs nothing, and what is seen is where the rules have it. */
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { GUEST_WORLDS, type GuestWorld } from "@/game/chapter/cast";
import { newParty, partyShot, tickParty } from "@/game/chapter/party";
import { PARTY_START } from "@/game/chapter/partyPlaces";
import { BOAT } from "@/game/chapter/sea";
import { onCloud } from "@/game/chapter/seats";
import { viewAngle } from "@/game/config/player";
import { facesOf, triangles } from "@/test/models";
import { propMaterial } from "../lib/materials";
import { chapterView } from "./chapterView";
import { BLANKET, GREAT_BLANKET, PUFFS_EACH, UNDER_DECK, boatOf, faceAt, rollsOf } from "./clouds";
import { CloudMeshes, type CloudsShown, type DrawnCloud } from "./cloudMeshes";
import { CLOUDS, TINTS } from "./palette";
import { PartyShown } from "./partyShown";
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
/** All the puffs there are, whichever shape they have. */
const puffsIn = (meshes: CloudMeshes) => SHAPES.flatMap((name) => placesIn(meshesOf(meshes)[name]).map((place) => ({ ...place, name })));
type Drawn = ReturnType<typeof puffsIn>[number];
/** The one of them whose middle is at a place. */
const puffAt = (puffs: readonly Drawn[], x: number, y: number, z: number): Drawn => {
  const near = puffs.filter(({ at }) => Math.hypot(at.x - x, at.y - y, at.z - z) < 1e-3);
  expect(near).toHaveLength(1);
  return near[0];
};
/** What all of it costs. */
const costOf = (meshes: CloudMeshes): number => (meshes.group.children as THREE.InstancedMesh[]).filter((mesh) => mesh.visible).reduce((sum, mesh) => sum + triangles(mesh.geometry) * (mesh.count ?? 1), 0);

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
    const drawn = puffsIn(meshes);
    expect(drawn).toHaveLength(PUFFS_EACH);
    for (const puff of boatOf("castle")) {
      const to = onCloud(one, { ...puff, yaw: 0 }, { x: 0, y: 0, z: 0, yaw: 0 });
      const { size, yaw, color } = puffAt(drawn, to.x, to.y, to.z);
      expect(size.x).toBeCloseTo(puff.sx, 4);
      expect(size.y).toBeCloseTo(puff.sy, 4);
      expect(size.z).toBeCloseTo(puff.sz, 4);
      expect(yaw).toBeCloseTo(0.7, 4);
      expect(color.getHexString()).toBe(new THREE.Color(TINTS.castle).getHexString());
    }
    expect(rolls.count).toBe(rollsOf("castle").length);
    placesIn(rolls).forEach(({ size }, i) => expect(size.x).toBeCloseTo(rollsOf("castle")[i].sx, 4));
  });

  it("are left out as soon as they are out of sight, and rougher the further off they are", () => {
    const meshes = new CloudMeshes();
    const camera = eye(0, 14, 50, [0, 5, -100]);
    const clouds = [cloud("forest", { z: 24 }), cloud("meadow", { z: -30 }), cloud("snow", { z: -160 }), cloud("beach", { z: 260 }), cloud("reef", { x: 600, z: 0 })];
    meshes.draw({ ...none, clouds }, camera);
    const { near, middle, far, asleep } = meshesOf(meshes);
    expect(puffsIn(meshes)).toHaveLength(3 * PUFFS_EACH);
    expect(asleep.count).toBe(3);
    const [close, there, away] = clouds.slice(0, 3).map((one) => {
      meshes.draw({ ...none, clouds: [one] }, camera);
      return costOf(meshes);
    });
    expect(close).toBeGreaterThan(there * 1.3);
    expect(there).toBeGreaterThan(away * 1.6);
    // One that only its rim is to be seen of is there all the same.
    for (const x of [30, 45, 60]) {
      meshes.draw({ ...none, clouds: [cloud("forest", { x, z: 0 })] }, camera);
      const rim = new THREE.Vector3(x - 19, 3, 0).project(camera);
      if (Math.abs(rim.x) < 1) expect(near.count + middle.count + far.count, `${x} m aside`).toBe(PUFFS_EACH);
    }
  });

  /** How far the flat faces of each shape lie inside the ball it stands for, as a share of it. */
  const flat = (meshes: CloudMeshes) => Object.fromEntries(SHAPES.map((name) => [name, 1 - Math.min(...facesOf(meshesOf(meshes)[name].geometry).map(({ middle }) => middle.length()))]));
  /** How far that is in the picture of a phone on its side, where 390 points are all of its height. */
  const points = (share: number, { at, size }: Drawn, from: THREE.Vector3) => (share * Math.max(size.x, size.y, size.z) * 390) / (2 * Math.tan((25 * Math.PI) / 180) * at.distanceTo(from));

  it("show no corners: wherever a simpler shape is used, its faces are out by hardly more than a point and a half on a phone; and nothing is finer than it need be", () => {
    const meshes = new CloudMeshes();
    const share = flat(meshes);
    const used = new Set<string>();
    const wrong: string[] = [];
    // From below, where all of an awake cloud is to be seen, and from above, where the ones under its deck are not.
    for (const [world, boat, up] of [["castle", 1, -1], ["castle", 1, 5], ["meadow", 1, -1], ["moon", 0.6, 5], ["snow", 0, 5]] as const) {
      const under = boat === 1 && up > 0 ? boatOf(world).slice(UNDER_DECK) : [];
      for (let away = 14; away < 260; away += 3) {
        const camera = eye(0, BOAT.deck + up, away, [0, BOAT.deck, 0]);
        meshes.draw({ ...none, clouds: [cloud(world, { boat })] }, camera);
        const seen = puffsIn(meshes).filter(({ at }) => !under.some(({ x, y, z }) => Math.hypot(at.x - x, at.y - BOAT.deck - y, at.z - z) < 1e-3));
        expect(seen).toHaveLength(PUFFS_EACH - under.length);
        for (const puff of seen) {
          used.add(puff.name);
          const now = points(share[puff.name], puff, camera.position);
          if (puff.name !== "near" && now > 1.65) wrong.push(`${world} at ${boat}, ${away} m off: ${puff.name} is out by ${now.toFixed(1)}`);
          const simpler = SHAPES[SHAPES.indexOf(puff.name) + 1];
          if (simpler && points(share[simpler], puff, camera.position) < 1.5) wrong.push(`${world} at ${boat}, ${away} m off: ${simpler} would do for ${puff.name}`);
        }
      }
    }
    expect(wrong).toEqual([]);
    expect([...used].sort()).toEqual([...SHAPES].sort());
  });

  it("waste nothing on the small puffs either, unless they are right before the camera", () => {
    const meshes = new CloudMeshes();
    const shapesOf = (away: number, size: number) => {
      meshes.draw({ ...none, puffs: [{ x: 0, y: 12, z: 0, world: "moon", size }] }, eye(0, 13, away, [0, 12, 0]));
      const drawn = puffsIn(meshes);
      expect(drawn.length).toBeGreaterThanOrEqual(3);
      return [...new Set(drawn.map(({ name }) => name))];
    };
    expect(shapesOf(5, 1)).toEqual(["near"]);
    expect(shapesOf(12, 1)).toEqual(["middle"]);
    expect(shapesOf(24, 1)).toEqual(["far"]);
    // One twice as big has to be twice as far off.
    expect(shapesOf(24, 2)).toEqual(["middle"]);
    expect(shapesOf(48, 2)).toEqual(["far"]);
  });

  it("waste nothing on what hangs under the deck as long as it is hidden, and round it off like the rest where it is to be seen", () => {
    const meshes = new CloudMeshes();
    /** How many of the puffs that end up under the deck have the simplest shape, seen from thirty metres off: from so high over the deck, and so far round from right in front of the cloud. */
    const simplest = (world: GuestWorld, up: number, round: number, yaw = 0) => {
      const one = cloud(world, { x: 40, y: 12, z: -7, yaw, boat: 1 });
      const [x, z] = [one.x + Math.sin(yaw + round) * 30, one.z + Math.cos(yaw + round) * 30];
      meshes.draw({ ...none, clouds: [one] }, eye(x, one.y + up, z, [one.x, one.y, one.z]));
      const drawn = puffsIn(meshes);
      expect(drawn).toHaveLength(PUFFS_EACH);
      return boatOf(world).slice(UNDER_DECK).filter((puff) => {
        const to = onCloud(one, { ...puff, yaw: 0 }, { x: 0, y: 0, z: 0, yaw: 0 });
        return puffAt(drawn, to.x, to.y, to.z).name === "far";
      }).length;
    };
    for (const world of GUEST_WORLDS) {
      for (const yaw of [0, 2.2]) {
        for (const round of [-1.4, 0, 1.4]) expect(simplest(world, 3, round, yaw), `${world}, before it`).toBe(PUFFS_EACH - UNDER_DECK);
        for (const round of [1.8, Math.PI, 4.4]) expect(simplest(world, 3, round, yaw), `${world}, behind it`).toBe(0);
        expect(simplest(world, -3, 0, yaw), `${world}, below it`).toBe(0);
      }
    }
    // As long as it sleeps they are the top of it, and until the rolls lie over them they show.
    for (const boat of [0, 0.6]) {
      meshes.draw({ ...none, clouds: [cloud("reef", { y: 12, boat })] }, eye(0, 24, 26, [0, 12, 0]));
      expect(puffsIn(meshes)).toHaveLength(PUFFS_EACH);
      expect(meshesOf(meshes).far.count, `${boat}`).toBe(0);
    }
  });

  it("cost less than there is to spare while the whole parade comes down past the camera, on every screen", () => {
    for (const aspect of [16 / 9, 844 / 390, 390 / 844]) {
      const [meshes, shown] = [new CloudMeshes(), new PartyShown()];
      const camera = new THREE.PerspectiveCamera(viewAngle(aspect), aspect, 0.3, 900);
      let party = newParty(0, false);
      let [most, together] = [0, 0];
      for (let i = 1; i < 20 * 9; i++) {
        party = tickParty(party, i / 20, { milo: PARTY_START, hands: false, hopped: false, ready: () => true }).state;
        const shot = partyShot(party, aspect);
        if (!shot) break;
        shown.go(party, PARTY_START, 1 / 20, false, true);
        camera.position.set(shot.x, shot.y, shot.z);
        camera.lookAt(shot.lookX, shot.lookY, shot.lookZ);
        camera.updateMatrixWorld();
        meshes.draw(chapterView, camera);
        most = Math.max(most, costOf(meshes));
        together = Math.max(together, puffsIn(meshes).length / PUFFS_EACH);
      }
      expect(party.stage).toBe("party");
      if (aspect > 1) expect(together).toBe(GUEST_WORLDS.length);
      expect(most, `${aspect.toFixed(2)}`).toBeLessThan(51_000);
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
      const front = puffAt(puffsIn(meshes), mine.at.x, mine.at.y, mine.at.z);
      expect(mine.matrix.elements.every((value, i) => Math.abs(value - front.matrix.elements[i]) < 1e-5)).toBe(true);
      expect(mine.size.x).toBeCloseTo(faceAt("peaks", one.boat).sx * 0.95, 4);
    }
  });

  it("stretch up from the water as long as they lie on it, and with a deck that stays where it is once they carry somebody", () => {
    const meshes = new CloudMeshes();
    const camera = eye(0, 20, 60, [0, 5, 0]);
    const lowest = (over: Partial<DrawnCloud>) => {
      meshes.draw({ ...none, clouds: [cloud("snow", over)] }, camera);
      return puffsIn(meshes).map(({ at }) => at.y).sort((a, b) => a - b);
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
      const [{ color }] = puffsIn(meshes);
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
    const all = puffsIn(meshes);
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
