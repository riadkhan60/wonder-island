/** Whole families drawn in one go: whoever is shown, where they are, with their arms and eyes, in shapes simple enough for how far off they are; and never too much of them in one picture. */
import * as THREE from "three";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { EXTRAS, GUEST_WORLDS, HOSTS, passenger, passengersOf } from "@/game/chapter/cast";
import { ALL_WORLDS } from "@/game/world/worlds";
import { corners, triangles } from "@/test/models";
import { finish } from "../lib/background";
import { simplifierReady } from "../lib/simplify";
import { LIFTED, limbAt, lookOf, shapeSteps, type Shapes } from "./everybody";
import { AT_REST, CROWD_DETAIL, CrowdDetail, familySteps, membersOf, type Family, type Onlooker, type Pose } from "./families";

const material = new THREE.MeshLambertMaterial({ vertexColors: true });
let forest: Family;
let dottie: Shapes;
beforeAll(async () => {
  expect(await simplifierReady()).toBe(true);
  forest = finish(familySteps("forest", true, material));
  dottie = finish(shapeSteps(lookOf(passenger("dottie")), true));
}, 30_000);

const placed = (x: number, z: number, yaw = 0) => new THREE.Matrix4().makeRotationY(yaw).setPosition(x, 1.6, z);

/** What a family's batch draws just now: for every piece, how many triangles it has and where its joint is. */
function drawn(mesh: THREE.BatchedMesh): { triangles: number; at: THREE.Vector3; up: THREE.Vector3; tall: number }[] {
  const matrix = new THREE.Matrix4();
  return Array.from({ length: mesh.instanceCount }, (_, i) => i)
    .filter((i) => mesh.getVisibleAt(i))
    .map((i) => {
      mesh.getMatrixAt(i, matrix);
      const column = (n: number) => new THREE.Vector3().setFromMatrixColumn(matrix, n);
      return { triangles: mesh.getGeometryRangeAt(mesh.getGeometryIdAt(i))!.indexCount / 3, at: new THREE.Vector3().setFromMatrixPosition(matrix), up: column(1).normalize(), tall: column(1).length() };
    });
}
const show = (family: Family, id: string, at: THREE.Matrix4, level: number, pose: Pose = AT_REST) => {
  family.begin();
  family.show(id, at, level, pose);
  family.end();
  return drawn(family.mesh);
};

describe("a family of the last chapter", () => {
  it("is everybody of an island, and Lola's lambs with the mountain's; the airfield's are its twelve", () => {
    for (const world of GUEST_WORLDS) expect(membersOf(world), world).toEqual(world === "peaks" ? [...passengersOf(world), ...EXTRAS] : passengersOf(world));
    expect(membersOf("airfield")).toEqual(HOSTS);
    expect(ALL_WORLDS.flatMap((world) => membersOf(world.id))).toHaveLength(218);
  });

  it("is drawn in one go, whoever is shown where they are, and nobody else", () => {
    expect(forest.mesh).toBeInstanceOf(THREE.BatchedMesh);
    expect(forest.mesh.material).toBe(material);
    expect(drawn(forest.mesh)).toEqual([]);
    const pieces = show(forest, "dottie", placed(3, -7), 0);
    // A body, two eyes in one, and two arms.
    expect(pieces).toHaveLength(4);
    expect(pieces.map((piece) => piece.triangles).sort((a, b) => a - b)).toEqual([dottie.body[0], dottie.eyes!, dottie.limbs[0][0], dottie.limbs[1][0]].map(triangles).sort((a, b) => a - b));
    for (const { at } of pieces) expect(Math.hypot(at.x - 3, at.z + 7)).toBeLessThan(1);
    // The next picture shows somebody else.
    const little = show(forest, "pip", placed(-4, 2), 0);
    expect(little).toHaveLength(1);
    expect(little[0].at.x).toBeCloseTo(-4, 6);
    expect(little[0].at.y).toBeCloseTo(1.6, 6);
    forest.begin();
    forest.end();
    expect(drawn(forest.mesh)).toEqual([]);
  });

  it("shows all of them at once, those who are alike as well", () => {
    forest.begin();
    membersOf("forest").forEach((who, i) => forest.show(who.id, placed(i * 2, 0), 2, AT_REST));
    forest.end();
    // Three friends with their arms, and three little ones.
    expect(drawn(forest.mesh)).toHaveLength(3 * 3 + 3);
    expect(forest.triangles).toBe(drawn(forest.mesh).reduce((sum, piece) => sum + piece.triangles, 0));
    expect(() => forest.show("gigi", placed(0, 0), 0, AT_REST)).toThrow(/gigi/);
  });

  it("turns with them, lifts their arms and closes their eyes", () => {
    const eyes = triangles(dottie.eyes!);
    const [left, right] = lookOf(passenger("dottie")).limbs;
    const pieces = (pose: Pose, yaw = 0) => {
      const all = show(forest, "dottie", placed(0, 0, yaw), 0, pose);
      const arms = all.filter((piece) => piece.triangles === triangles(dottie.limbs[0][0]));
      return { arms, eyes: all.find((piece) => piece.triangles === eyes)! };
    };
    const joint = (yaw: number, side: typeof left) => new THREE.Vector3(...side.joint).applyMatrix4(placed(0, 0, yaw));
    for (const yaw of [0, 1.2, Math.PI]) {
      const { arms } = pieces(AT_REST, yaw);
      for (const limb of [left, right]) expect(Math.min(...arms.map((arm) => arm.at.distanceTo(joint(yaw, limb))))).toBeLessThan(1e-6);
    }
    // Both of them up: an arm that hung down points up.
    const down = pieces(AT_REST).arms;
    const up = pieces({ ...AT_REST, lift: LIFTED }).arms;
    for (const arm of down) expect(arm.up.y).toBeGreaterThan(0.5);
    for (const arm of up) expect(arm.up.y).toBeLessThan(0.3);
    const turned = new THREE.Vector3(0, 1, 0).transformDirection(limbAt(right, { lift: 1, beat: 0 }, new THREE.Matrix4()));
    expect(Math.min(...pieces({ ...AT_REST, lift: 1 }).arms.map((arm) => arm.up.distanceTo(turned)))).toBeLessThan(1e-6);
    expect(pieces(AT_REST).eyes.tall).toBeCloseTo(1, 6);
    expect(pieces({ ...AT_REST, eyes: 0.12 }).eyes.tall).toBeCloseTo(0.12, 6);
  });

  it("is drawn in simpler shapes from further off, and says which and how much of them that is", () => {
    const counts = [0, 1, 2, 3].map((level) => show(forest, "dottie", placed(0, 0), level).reduce((sum, piece) => sum + piece.triangles, 0));
    for (const [level, count] of counts.entries()) {
      if (level > 0) expect(count).toBeLessThan(counts[level - 1]);
      expect(forest.weights("dottie")[level]).toBe(count);
      show(forest, "dottie", placed(0, 0), level);
      expect(forest.levelOf("dottie")).toBe(level);
    }
    // Their eyes are in their faces from the first simpler shape on: one piece less to draw.
    expect(show(forest, "dottie", placed(0, 0), 1)).toHaveLength(3);
    // No shape is simpler than the simplest.
    expect(show(forest, "dottie", placed(0, 0), 9).reduce((sum, piece) => sum + piece.triangles, 0)).toBe(counts[3]);
    expect(forest.levelOf("dottie")).toBe(3);
    expect(forest.triangles).toBe(counts[3]);
  });

  it("casts no shadow until it is told to, and then the simplest there is", () => {
    expect(forest.mesh.castShadow).toBe(false);
    forest.castShadows(true);
    expect(forest.mesh.castShadow).toBe(true);
    show(forest, "dottie", placed(0, 0), 0);
    const near = drawn(forest.mesh).map((piece) => piece.triangles);
    let cast: number[] = [];
    const sun = vi.spyOn(THREE.BatchedMesh.prototype, "onBeforeShadow").mockImplementation(() => {
      cast = drawn(forest.mesh).map((piece) => piece.triangles);
    });
    (forest.mesh.onBeforeShadow as () => void)();
    sun.mockRestore();
    expect(cast.reduce((a, b) => a + b)).toBeLessThanOrEqual(forest.weights("dottie")[3] + triangles(dottie.eyes!));
    expect(drawn(forest.mesh).map((piece) => piece.triangles)).toEqual(near);
    forest.castShadows(false);
    expect(forest.mesh.castShadow).toBe(false);
  });

  it("is made in many short steps, as they are where the browser cannot make them simpler, and lets go of everything", () => {
    const adds = vi.spyOn(THREE.BatchedMesh.prototype, "addGeometry");
    const work = familySteps("beach", false, material);
    let steps = 0;
    let made = work.next();
    for (; !made.done; made = work.next()) {
      steps++;
      expect(adds.mock.calls.length).toBeLessThanOrEqual(1);
      adds.mockClear();
    }
    // The last step no more than any other.
    expect(adds.mock.calls.length).toBeLessThanOrEqual(1);
    adds.mockRestore();
    expect(steps).toBeGreaterThan(membersOf("beach").length * 2);
    const family = made.value;
    // They go wherever they like: what is in sight is not for the batch to say.
    expect(family.mesh.frustumCulled).toBe(false);
    for (const { id, kind } of membersOf("beach")) expect(family.weights(id), id).toHaveLength(kind === "friend" ? 2 : 1);
    // No more room than what is in it.
    const { geometry } = family.mesh;
    expect(family.mesh.unusedVertexCount).toBe(0);
    expect(family.mesh.unusedIndexCount).toBe(0);
    expect(corners(geometry).some((corner) => corner.lengthSq() > 0)).toBe(true);
    const gone = vi.fn();
    geometry.addEventListener("dispose", gone);
    family.dispose();
    expect(gone).toHaveBeenCalledOnce();
  });
});

describe("how simply everybody is drawn", () => {
  /** Two hundred of them, in rows from so near to so far. */
  const crowd = (near: number, far: number, weights = [3000, 1800, 800, 450]): Onlooker[] =>
    Array.from({ length: 200 }, (_, i) => ({ cast: "friend" as const, distance: near + ((far - near) * i) / 199, level: 0, weights }));
  const total = (all: readonly Onlooker[]) => all.reduce((sum, one) => sum + one.weights[one.level], 0);
  const sight = { scale: 772, tolerance: 1.5 };

  it("goes by how far off they are while there is enough to draw with", () => {
    const detail = new CrowdDetail();
    const all = crowd(1, 160);
    detail.pick(all, sight, Infinity);
    all.forEach((one, i) => i > 0 && expect(one.level).toBeGreaterThanOrEqual(all[i - 1].level));
    expect(all[0].level).toBe(0);
    expect(all[199].level).toBe(3);
  });

  it("goes simpler for all of them together where there would be too much in the picture, those far off first", () => {
    const detail = new CrowdDetail();
    const all = crowd(3, 30);
    detail.pick(all, sight, Infinity);
    expect(total(all)).toBeGreaterThan(260_000);
    detail.pick(all, sight, CROWD_DETAIL.most);
    expect(total(all)).toBeLessThanOrEqual(CROWD_DETAIL.most);
    // The sea, the islands and the clouds have the greater part of the 400,000 that a phone can draw.
    expect(CROWD_DETAIL.most).toBeLessThan(200_000);
    expect(all[0].level).toBeLessThan(all[199].level);
    // As near as anybody ever is, and however much of them: never more than the simplest would be.
    const close = crowd(1, 2);
    detail.pick(close, sight, 95_000);
    expect(total(close)).toBe(90_000);
  });

  it("does not flicker between two of them, and comes back to finer ones when there is room", () => {
    const detail = new CrowdDetail();
    const all = crowd(3, 30);
    for (let i = 0; i < 20; i++) detail.pick(all, sight, CROWD_DETAIL.most);
    const held = all.map((one) => one.level).join("");
    const seen = new Set<string>();
    for (let i = 0; i < 200; i++) {
      // The camera sways a hand's breadth.
      all.forEach((one, k) => (one.distance = 3 + (27 * k) / 199 + 0.1 * Math.sin(i / 7)));
      detail.pick(all, sight, CROWD_DETAIL.most);
      seen.add(all.map((one) => one.level).join(""));
    }
    expect(seen.size).toBeLessThan(12);
    expect(held.length).toBe(200);
    // Not where the limit is just what they need, either: a little less, and they go simpler and stay so.
    const just = total(all);
    let was = just;
    let jumps = 0;
    for (let i = 0; i < 300; i++) {
      all.forEach((one, k) => (one.distance = 3 + (27 * k) / 199 + 0.1 * Math.sin(i / 7)));
      detail.pick(all, sight, just);
      if (Math.abs(total(all) - was) > was * 0.05) jumps++;
      was = total(all);
    }
    expect(jumps).toBeLessThanOrEqual(1);
    // Nor when somebody at the edge of the picture comes and goes: the others stay as they are.
    const edge = new CrowdDetail();
    const inside = crowd(3, 30);
    for (let i = 0; i < 20; i++) edge.pick(inside, sight, 1e9);
    const limit = total(inside);
    const others = new Set<string>();
    for (let i = 0; i < 40; i++) {
      edge.pick(i % 2 === 0 ? [...inside, ...crowd(3, 30).slice(0, 1)] : inside, sight, limit);
      others.add(inside.map((one) => one.level).join(""));
    }
    expect(others.size).toBeLessThanOrEqual(2);
    // Most of them have gone: the others are drawn as finely as before.
    const few = all.slice(0, 12);
    for (let i = 0; i < 30; i++) detail.pick(few, sight, CROWD_DETAIL.most);
    const fresh = crowd(3, 30).slice(0, 12);
    new CrowdDetail().pick(fresh, sight, Infinity);
    few.forEach((one, i) => expect(one.level, `${i}`).toBeLessThanOrEqual(fresh[i].level + 1));
    expect(few.reduce((sum, one) => sum + one.level, 0)).toBeLessThanOrEqual(fresh.reduce((sum, one) => sum + one.level, 0) + 3);
  });
});
