import * as THREE from "three";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { CUP_FIELD, familyOf, type RacerId } from "@/game/logic/cupField";
import { completeMission, createProgress, findLittleOne } from "@/game/logic/progression";
import { GRID } from "@/game/world/canyon/circuit";
import { ALL_WORLDS } from "@/game/world/worlds";
import { finish } from "../../lib/background";
import { simplifierReady } from "../../lib/simplify";
import { batchField, familiesToReady, FIELD_ROOM, fieldWork, newFieldShapes, readyField, type Family, type FieldBatch, type FieldReady, type FieldShapes } from "./field";
import { KART_DETAIL, SMALL_LEVELS } from "./karts";

/** Two racers, the first with her ducklings riding along, the second with nobody. */
const RACERS: readonly RacerId[] = ["dottie", "skip"];
const FAMILIES = new Map([["dottie" as RacerId, { kind: "duckling" as const, count: 3 }]]);

let shapes: FieldShapes;
let batch: FieldBatch;

beforeAll(async () => {
  expect(await simplifierReady()).toBe(true);
  shapes = newFieldShapes();
  finish(fieldWork(RACERS, FAMILIES, true, shapes));
  batch = finish(batchField(shapes, new THREE.MeshLambertMaterial({ vertexColors: true })));
});

const corners = (geometry: THREE.BufferGeometry) => geometry.attributes.position.count;
const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);

/** What the batch draws just now: for each instance shown, how many corners its shape has and where it is. */
function drawn(mesh: THREE.BatchedMesh): { corners: number; at: THREE.Vector3 }[] {
  const shown: { corners: number; at: THREE.Vector3 }[] = [];
  const matrix = new THREE.Matrix4();
  for (let i = 0; i < mesh.instanceCount; i++) {
    if (!mesh.getVisibleAt(i)) continue;
    const range = mesh.getGeometryRangeAt(mesh.getGeometryIdAt(i));
    shown.push({ corners: range.vertexCount, at: new THREE.Vector3().setFromMatrixPosition(mesh.getMatrixAt(i, matrix)) });
  }
  return shown.sort((a, b) => a.corners - b.corners);
}

const placed = (x: number, z: number) => new THREE.Matrix4().makeTranslation(x, 0, z);

describe("getting the whole field ready to draw", () => {
  it("builds every shape there is to draw: each racer at every level of detail, and the family riding with one of them and both wheels at all but the last", () => {
    expect([...shapes.racers.keys()]).toEqual(RACERS);
    expect([...shapes.families.keys()]).toEqual(["dottie"]);
    expect([...shapes.wheels.keys()].sort()).toEqual(["front", "rear"]);
    for (const levels of shapes.racers.values()) expect(levels).toHaveLength(KART_DETAIL.length);
    for (const levels of [...shapes.families.values(), ...shapes.wheels.values()]) expect(levels).toHaveLength(SMALL_LEVELS);
  });

  it("builds just the shapes as made where the browser cannot make them simpler", () => {
    const plain = newFieldShapes();
    finish(fieldWork(["skip"], new Map(), false, plain));
    expect(plain.racers.get("skip")).toHaveLength(1);
    expect(plain.wheels.get("front")).toHaveLength(1);
  });

  it("goes a short step at a time, never two models' work in one step", () => {
    const into = newFieldShapes();
    const work = fieldWork(RACERS, FAMILIES, true, into);
    let steps = 0;
    let made = 0;
    const count = () => into.racers.size + into.families.size + into.wheels.size;
    while (!work.next().done) {
      steps++;
      expect(count() - made, `step ${steps}`).toBeLessThanOrEqual(1);
      made = count();
    }
    expect(made).toBe(5);
    expect(steps).toBeGreaterThan(15);
  });

  it("holds every racer's and family's shape at every level in one batch, in just the room they take, with one of each to draw", () => {
    const models = [...shapes.racers.values(), ...shapes.families.values()].flat();
    const room = batch.mesh.geometry;
    expect(room.attributes.position.count).toBe(sum(models.map(corners)));
    expect(room.index!.count).toBe(sum(models.map((model) => model.index!.count)));
    expect(batch.mesh.instanceCount).toBe(RACERS.length + FAMILIES.size);
    expect(batch.levels).toBe(KART_DETAIL.length);
    expect(drawn(batch.mesh)).toEqual([]);
  });

  it("puts the shapes in the batch a few thousand corners at a step, and every one of them", () => {
    const most = 2_000;
    const added = vi.spyOn(THREE.BatchedMesh.prototype, "addGeometry");
    try {
      const work = batchField(shapes, new THREE.MeshLambertMaterial({ vertexColors: true }), most);
      const steps: number[][] = [];
      for (let done = false; !done; ) {
        done = work.next().done === true;
        steps.push(added.mock.calls.splice(0).map(([shape]) => corners(shape)));
      }
      expect(sum(steps.flat())).toBe(sum([...shapes.racers.values(), ...shapes.families.values()].flat().map(corners)));
      // A step stops once it has copied as many as it may: only the last shape it took can go over.
      for (const step of steps) expect(sum(step.slice(0, -1))).toBeLessThanOrEqual(most);
      expect(steps.length).toBeGreaterThan(sum(steps.flat()) / (2 * most));
    } finally {
      added.mockRestore();
    }
  });

  it("is drawn wherever the racers have gone, each left out only while out of sight by itself, and casting its shadow as every kart does", () => {
    // Its bounds are worked out where it starts, and do not follow the racers about the canyon.
    expect(batch.mesh.frustumCulled).toBe(false);
    expect(batch.mesh.perObjectFrustumCulled).toBe(true);
    expect(batch.mesh.castShadow).toBe(true);
  });
});

describe("the room there is to draw the field in", () => {
  it("makes room in the batch for 84 karts, their wheels, riders and shadows", () => {
    // A kart for every place on the grid, which is as many as a race can ever have: Milo's and one for each racer.
    expect(GRID.length).toBe(84);
    expect(FIELD_ROOM.karts).toBe(GRID.length);
    expect(FIELD_ROOM.karts).toBeGreaterThanOrEqual(CUP_FIELD.length + 1);
    // Two wheels of each size on every one of them, and a soft shadow under each.
    expect(FIELD_ROOM.wheels).toBe(FIELD_ROOM.karts * 2);
    expect(FIELD_ROOM.shadows).toBe(FIELD_ROOM.karts);

    // The whole field as it is today, with every family there is riding along: all in one batch, each in it once.
    const families = new Map<RacerId, Family>();
    for (const id of CUP_FIELD) {
      const family = familyOf(id);
      if (family) families.set(id, family);
    }
    expect(CUP_FIELD.length).toBe(83);
    expect(families.size).toBe(15);
    const whole = newFieldShapes();
    finish(fieldWork(CUP_FIELD, families, true, whole));
    const models = [...whole.racers.values(), ...whole.families.values()];
    expect(models).toHaveLength(CUP_FIELD.length + families.size);
    const field = finish(batchField(whole, new THREE.MeshLambertMaterial({ vertexColors: true })));
    expect(field.mesh.instanceCount).toBe(CUP_FIELD.length + families.size);
    expect(field.mesh.geometry.attributes.position.count).toBe(sum(models.flat().map(corners)));
    expect(field.levels).toBe(KART_DETAIL.length);

    // Every one of them drawn at once, each racer in a place of their own with their family beside them.
    field.begin();
    CUP_FIELD.forEach((id, i) => field.show(id, placed(i * 3, 0), 0, true));
    field.end();
    const shown = drawn(field.mesh);
    expect(shown).toHaveLength(CUP_FIELD.length + families.size);
    const places = shown.map((each) => each.at.x);
    expect(new Set(places).size).toBe(CUP_FIELD.length);
    for (const id of families.keys()) {
      const at = CUP_FIELD.indexOf(id) * 3;
      expect(places.filter((x) => x === at), id).toHaveLength(2);
    }
    field.dispose();
  });
});

describe("what is got ready for a visit to the canyon", () => {
  it("is every family riding already, and Juno's kits, who may yet be brought home while Milo is here", () => {
    let progress = createProgress();
    expect([...familiesToReady(CUP_FIELD, progress)]).toEqual([["juno", { kind: "kit", count: 5 }]]);
    const forest = ALL_WORLDS.find((world) => world.id === "forest")!;
    for (const little of forest.mission.littleOnes) progress = findLittleOne(progress, little.id);
    progress = completeMission(progress, "forest");
    expect([...familiesToReady(CUP_FIELD, progress).keys()]).toEqual(["dottie", "juno"]);
  });

  it("is the shapes, then the batch they are drawn in, leaving only the wheels' shapes to draw with besides", () => {
    const ready: FieldReady = { shapes: newFieldShapes(), batch: null };
    const work = readyField(["skip"], new Map(), true, new THREE.MeshLambertMaterial({ vertexColors: true }), ready);
    expect(work.next().done).toBe(false);
    expect(ready.batch).toBeNull();
    finish(work);
    expect(ready.batch!.mesh.instanceCount).toBe(1);
    expect(ready.shapes.racers.size).toBe(0);
    expect(ready.shapes.wheels.size).toBe(2);
  });
});

describe("drawing the field", () => {
  it("draws each racer where they are, with their shape for how far off they are, and their family with them, alike, while they ride", () => {
    batch.begin();
    batch.show("dottie", placed(3, 4), 2, true);
    batch.show("skip", placed(-5, 1), 0, false);
    batch.end();
    const dottie = shapes.racers.get("dottie")!;
    const ducklings = shapes.families.get("dottie")!;
    const skip = shapes.racers.get("skip")!;
    expect(drawn(batch.mesh)).toEqual(
      [
        { corners: corners(dottie[2]), at: new THREE.Vector3(3, 0, 4) },
        { corners: corners(ducklings[2]), at: new THREE.Vector3(3, 0, 4) },
        { corners: corners(skip[0]), at: new THREE.Vector3(-5, 0, 1) },
      ].sort((a, b) => a.corners - b.corners),
    );
    expect(batch.levelOf("dottie")).toBe(2);
    expect(batch.levelOf("skip")).toBe(0);
  });

  it("leaves a family at home when they are not riding, and hides every racer not drawn this time", () => {
    batch.begin();
    batch.show("dottie", placed(0, 0), 1, false);
    batch.end();
    expect(drawn(batch.mesh)).toEqual([{ corners: corners(shapes.racers.get("dottie")![1]), at: new THREE.Vector3(0, 0, 0) }]);
    batch.begin();
    batch.end();
    expect(drawn(batch.mesh)).toEqual([]);
  });

  it("hides a family along with the racer they ride with, when the racer is not drawn this time", () => {
    batch.begin();
    batch.show("dottie", placed(1, 2), 0, true);
    batch.end();
    expect(drawn(batch.mesh)).toHaveLength(2);
    batch.begin();
    batch.end();
    expect(drawn(batch.mesh)).toEqual([]);
  });

  it("draws a racer asked for a level further off than there is with the simplest shape there is", () => {
    batch.begin();
    batch.show("skip", placed(3, 4), KART_DETAIL.length + 2, false);
    batch.end();
    expect(drawn(batch.mesh)).toEqual([{ corners: corners(shapes.racers.get("skip")!.at(-1)!), at: new THREE.Vector3(3, 0, 4) }]);
  });

  it("casts each racer's and family's shadow with the simplest shape of them, which shows all a shadow can, and draws them as they were shown", () => {
    batch.begin();
    batch.show("dottie", placed(1, 2), 0, true);
    batch.show("skip", placed(5, 6), 1, false);
    batch.end();
    const shown = drawn(batch.mesh);
    let shadowed: ReturnType<typeof drawn> = [];
    // What the batch's own getting ready for the sun's view of it sees.
    const sun = vi.spyOn(THREE.BatchedMesh.prototype, "onBeforeShadow").mockImplementation(function (this: THREE.BatchedMesh) {
      shadowed = drawn(this);
    });
    try {
      const camera = new THREE.PerspectiveCamera();
      batch.mesh.onBeforeShadow({} as THREE.WebGLRenderer, new THREE.Scene(), camera, new THREE.OrthographicCamera(), batch.mesh.geometry, new THREE.MeshDepthMaterial(), {} as THREE.Group);
    } finally {
      sun.mockRestore();
    }
    const simplest = (levels: THREE.BufferGeometry[]) => corners(levels.at(-1)!);
    const at = (x: number, z: number) => new THREE.Vector3(x, 0, z);
    expect(shadowed).toEqual(
      [
        { corners: simplest(shapes.racers.get("dottie")!), at: at(1, 2) },
        { corners: simplest(shapes.families.get("dottie")!), at: at(1, 2) },
        { corners: simplest(shapes.racers.get("skip")!), at: at(5, 6) },
      ].sort((a, b) => a.corners - b.corners),
    );
    expect(drawn(batch.mesh)).toEqual(shown);
  });

  it("draws a racer nobody got ready as nothing at all", () => {
    batch.begin();
    batch.show("olive", placed(0, 0), 0, true);
    batch.end();
    expect(drawn(batch.mesh)).toEqual([]);
  });
});
