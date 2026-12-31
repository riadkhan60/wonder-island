import * as THREE from "three";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { QUALITY_PRESETS } from "@/game/config/quality";
import { CUP_FIELD, familyOf, type RacerId } from "@/game/logic/cupField";
import { completeMission, createProgress, findLittleOne } from "@/game/logic/progression";
import { GRID } from "@/game/world/canyon/circuit";
import { ALL_WORLDS } from "@/game/world/worlds";
import { finish } from "../../lib/background";
import { simplifierReady } from "../../lib/simplify";
import {
  arrival,
  batchField,
  comingInTurn,
  Comings,
  familiesToReady,
  FIELD_ROOM,
  FieldArrivals,
  fieldWork,
  NEAR_WHEELS,
  NearShadows,
  newFieldShapes,
  readyField,
  REAL_SHADOWS,
  shadowWheels,
  waitingTurn,
  type Family,
  type FieldBatch,
  type FieldReady,
  type FieldShapes,
} from "./field";
import type { DrawnKart } from "./drivingView";
import { KART_DETAIL, SHADOW_LEVEL, SMALL_LEVELS } from "./karts";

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

  it("builds whoever is asked for next, each once", () => {
    const into = newFieldShapes();
    const asked: RacerId[][] = [];
    const last = (left: ReadonlySet<RacerId>) => {
      asked.push([...left]);
      return [...left][left.size - 1];
    };
    finish(fieldWork(["dottie", "skip", "pepper"], new Map(), false, into, last));
    expect([...into.racers.keys()]).toEqual(["pepper", "skip", "dottie"]);
    expect(asked).toEqual([["dottie", "skip", "pepper"], ["dottie", "skip"], ["dottie"]]);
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
  it("makes room in the batch for 112 karts, their wheels, riders and shadows", () => {
    // A kart for every place on the grid, which is as many as a race can ever have: Milo's and one for each racer.
    expect(GRID.length).toBe(112);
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
    expect(CUP_FIELD.length).toBe(111);
    expect(families.size).toBe(19);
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

  it("lets go of every shape that is in the batch, which may have been drawn on its own until then, and of no wheel", () => {
    const ready: FieldReady = { shapes: newFieldShapes(), batch: null };
    const gone = new Set<THREE.BufferGeometry>();
    const work = readyField(RACERS, FAMILIES, true, new THREE.MeshLambertMaterial({ vertexColors: true }), ready);
    const models: THREE.BufferGeometry[] = [];
    const wheels: THREE.BufferGeometry[] = [];
    for (let done = false; !done; ) {
      done = work.next().done === true;
      if (ready.shapes.families.size === 1 && ready.shapes.racers.size === 2 && models.length === 0) {
        models.push(...[...ready.shapes.racers.values(), ...ready.shapes.families.values()].flat());
        wheels.push(...[...ready.shapes.wheels.values()].flat());
        for (const shape of [...models, ...wheels]) shape.addEventListener("dispose", () => gone.add(shape));
      }
    }
    expect(models).toHaveLength(2 * KART_DETAIL.length + SMALL_LEVELS);
    expect(gone).toEqual(new Set(models));
  });
});

describe("who is got ready next", () => {
  /** A kart on the grid, everyone facing along +x. */
  const at = (driver: "milo" | RacerId, x: number, z: number) => ({ driver, place: { x, z, yaw: Math.PI / 2 } });
  /** Everyone still to come, in the order they are got ready. */
  const inTurn = (racers: readonly RacerId[], karts: readonly ReturnType<typeof at>[]) => {
    const left = new Set(racers);
    const order: RacerId[] = [];
    const next = comingInTurn(() => karts);
    while (left.size > 0) {
      order.push(next(left));
      left.delete(order[order.length - 1]);
    }
    return order;
  };

  it("is the nearest in front of Milo and beside him, where a child sees them come, taking turns with those behind him, so that some are still to be seen coming until the very end", () => {
    const [milo, ...grid] = [at("milo", 10, 5), at("dottie", 40, 5), at("skip", 13, 6), at("pepper", 9, 7), at("monty", 0, 5), at("juno", 2, 5), at("bea", 1, 8)];
    const order = inTurn(grid.map((kart) => kart.driver as RacerId), [milo, ...grid]);
    expect(order).toEqual(["pepper", "juno", "skip", "bea", "dottie", "monty"]);
  });

  it("spreads those in view out over the whole wait, however few of everyone they are", () => {
    const ahead = CUP_FIELD.slice(0, 20).map((id, i) => at(id, 14 + 3 * i, 5));
    const behind = CUP_FIELD.slice(20).map((id, i) => at(id, -4 - 3 * i, 5));
    const karts = [at("milo", 10, 5), ...ahead, ...behind];
    const inView = new Set(ahead.map((kart) => kart.driver));
    for (const already of [0, 40]) {
      // Some are ready before the Cup begins, here and there on the grid.
      const still = CUP_FIELD.filter((_, i) => (i * 7) % CUP_FIELD.length >= already);
      const order = inTurn(still, karts);
      const when = order.flatMap((id, i) => (inView.has(id) ? [i] : []));
      const gaps = when.map((turn, i) => turn - (i === 0 ? -1 : when[i - 1]));
      expect(when.length, `${already} ready`).toBeGreaterThan(5);
      expect(when[0], `${already} ready`).toBe(0);
      expect(Math.max(...gaps, order.length - when[when.length - 1]), `${already} ready`).toBeLessThanOrEqual(8);
    }
  });

  it("is simply the first of them while nobody is on the grid, or nobody of theirs", () => {
    const left = new Set<RacerId>(["dottie", "skip"]);
    for (const karts of [[], [at("milo", 10, 5)], [at("milo", 10, 5), at("monty", 11, 5)], [at("skip", 11, 5)]]) {
      expect(comingInTurn(() => karts)(left)).toBe("dottie");
    }
  });

  it("starts afresh with every race, by who is still to come then", () => {
    const others = [at("dottie", 10, 5), at("skip", 20, 5), at("pepper", 30, 5), at("monty", -10, 5)];
    const everyone = new Set(others.map((kart) => kart.driver as RacerId));
    let karts = [at("milo", 0, 5), ...others];
    const next = comingInTurn(() => karts);
    expect(next(everyone)).toBe("dottie");
    karts = [];
    expect(next(everyone)).toBe("dottie");
    // Milo stands further forward this time, with one in front of him and three behind: the one is still the first to come.
    karts = [at("milo", 25, 5), ...others];
    expect(next(everyone)).toBe("pepper");
  });
});

describe("the field while it is still coming together", () => {
  const material = new THREE.MeshLambertMaterial({ vertexColors: true });
  /** Everyone drawn just now: with how many corners, and where. */
  const seen = (arrivals: FieldArrivals) =>
    arrivals.group.children
      .filter((mesh) => mesh.visible)
      .map((mesh) => ({ corners: corners((mesh as THREE.Mesh).geometry), at: new THREE.Vector3().setFromMatrixPosition(mesh.matrix) }))
      .sort((a, b) => a.corners - b.corners);

  it("draws each racer who is ready just as the batch will, with their shape for how far off they are and their family riding with them", () => {
    const arrivals = new FieldArrivals(shapes, material);
    expect(arrivals.levels).toBe(KART_DETAIL.length);
    for (const [level, riding] of [[0, true], [2, true], [3, true], [1, false]] as const) {
      arrivals.begin();
      batch.begin();
      for (const drawing of [arrivals, batch]) expect(drawing.show("dottie", placed(3, 4), level, riding)).toBe(true);
      for (const drawing of [arrivals, batch]) expect(drawing.show("skip", placed(-2, 9), level, false)).toBe(true);
      arrivals.end();
      batch.end();
      expect(seen(arrivals), `${level} ${riding}`).toEqual(drawn(batch.mesh));
      expect(arrivals.levelOf("dottie")).toBe(level);
    }
    for (const mesh of arrivals.group.children as THREE.Mesh[]) {
      expect(mesh.material).toBe(material);
      expect(mesh.castShadow).toBe(true);
      expect(mesh.matrixAutoUpdate).toBe(false);
    }
  });

  it("draws nobody who is not ready yet, nor a grown-up before the family riding with them is ready too, and says so", () => {
    const some: FieldShapes = newFieldShapes();
    some.racers.set("dottie", shapes.racers.get("dottie")!);
    const arrivals = new FieldArrivals(some, material);
    arrivals.begin();
    expect(arrivals.show("skip", placed(0, 0), 0, false)).toBe(false);
    expect(arrivals.show("dottie", placed(0, 0), 0, true)).toBe(false);
    arrivals.end();
    expect(seen(arrivals)).toEqual([]);
    some.families.set("dottie", shapes.families.get("dottie")!);
    some.racers.set("skip", shapes.racers.get("skip")!);
    arrivals.begin();
    expect(arrivals.show("skip", placed(0, 0), 0, false)).toBe(true);
    expect(arrivals.show("dottie", placed(0, 0), 0, true)).toBe(true);
    arrivals.end();
    expect(seen(arrivals)).toHaveLength(3);
  });

  it("hides whoever is not drawn this time, and is told so by the batch in the same way", () => {
    const arrivals = new FieldArrivals(shapes, material);
    for (const drawing of [arrivals, batch]) {
      drawing.begin();
      drawing.show("dottie", placed(3, 4), 0, true);
      drawing.show("skip", placed(1, 1), 0, false);
      drawing.end();
      drawing.begin();
      drawing.show("skip", placed(1, 1), 0, false);
      drawing.end();
    }
    expect(seen(arrivals)).toHaveLength(1);
    expect(drawn(batch.mesh)).toHaveLength(1);
    expect(batch.show("monty", placed(0, 0), 0, false)).toBe(false);
    batch.begin();
    batch.end();
  });

  it("casts shadows or none, as it is told: whoever has come already and whoever comes later, and in the batch likewise", () => {
    const arrivals = new FieldArrivals(shapes, material);
    const casting = () => arrivals.group.children.map((mesh) => mesh.castShadow);
    arrivals.castShadows(false);
    arrivals.show("dottie", placed(3, 4), 0, true);
    expect(casting()).toEqual([false, false]);
    arrivals.castShadows(true);
    arrivals.show("skip", placed(1, 1), 0, false);
    expect(casting()).toEqual([true, true, true]);
    arrivals.castShadows(false);
    expect(casting()).toEqual([false, false, false]);
    batch.castShadows(false);
    expect(batch.mesh.castShadow).toBe(false);
    batch.castShadows(true);
    expect(batch.mesh.castShadow).toBe(true);
  });

  it("lets everyone pop up quickly and smoothly, from small to their own size and no bigger for long", () => {
    expect(arrival(0)).toBeGreaterThan(0);
    expect(arrival(0)).toBeLessThan(0.4);
    let before = arrival(0);
    for (let t = 0.02; t <= 0.16; t += 0.02) {
      expect(arrival(t), `${t}`).toBeGreaterThan(before);
      before = arrival(t);
    }
    for (let t = 0; t < 1; t += 0.01) expect(arrival(t)).toBeLessThan(1.12);
    expect(arrival(0.4)).toBe(1);
    expect(arrival(Infinity)).toBe(1);
  });

  it("has whoever is ready there already when the karts are set out, and whoever comes later pop up, once in each race", () => {
    const comings = new Comings();
    comings.begin(true);
    expect(comings.sizeOf("dottie", 10)).toBe(1);
    comings.begin(true);
    expect(comings.sizeOf("dottie", 10.1)).toBe(1);
    expect(comings.sizeOf("skip", 10.1)).toBe(arrival(0));
    comings.begin(true);
    expect(comings.sizeOf("skip", 10.2)).toBeCloseTo(arrival(0.1), 6);
    comings.begin(true);
    expect(comings.sizeOf("skip", 11)).toBe(1);
    // Between races there is nobody on the grid, and next time all those who are ready are there at once.
    comings.begin(false);
    comings.begin(true);
    expect(comings.sizeOf("skip", 20)).toBe(1);
    expect(comings.sizeOf("dottie", 20)).toBe(1);
    comings.begin(true);
    expect(comings.sizeOf("pepper", 20.1)).toBe(arrival(0));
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

  it("casts each racer's and family's shadow with a simple shape of them, which shows all a shadow can, and draws them as they were shown", () => {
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
    const simplest = (levels: THREE.BufferGeometry[]) => corners(levels[Math.min(SHADOW_LEVEL, levels.length - 1)]);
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

  it("casts no shadow of a racer said to have none, nor of the family riding with them, and draws them all the same", () => {
    batch.begin();
    batch.show("dottie", placed(1, 2), 0, true, false);
    batch.show("skip", placed(5, 6), 1, false, true);
    batch.end();
    const shown = drawn(batch.mesh);
    expect(shown).toHaveLength(3);
    let shadowed: ReturnType<typeof drawn> = [];
    const sun = vi.spyOn(THREE.BatchedMesh.prototype, "onBeforeShadow").mockImplementation(function (this: THREE.BatchedMesh) {
      shadowed = drawn(this);
    });
    try {
      batch.mesh.onBeforeShadow({} as THREE.WebGLRenderer, new THREE.Scene(), new THREE.PerspectiveCamera(), new THREE.OrthographicCamera(), batch.mesh.geometry, new THREE.MeshDepthMaterial(), {} as THREE.Group);
    } finally {
      sun.mockRestore();
    }
    expect(shadowed.map((one) => one.at)).toEqual([new THREE.Vector3(5, 0, 6)]);
    expect(drawn(batch.mesh)).toEqual(shown);
    const arrivals = new FieldArrivals(shapes, new THREE.MeshBasicMaterial());
    arrivals.show("dottie", placed(1, 2), 0, true, false);
    arrivals.show("skip", placed(5, 6), 0, false);
    expect(arrivals.group.children.map((mesh) => mesh.castShadow)).toEqual([false, false, true]);
    arrivals.show("dottie", placed(1, 2), 0, true, true);
    expect(arrivals.group.children.map((mesh) => mesh.castShadow)).toEqual([true, true, true]);
  });

  it("draws a racer nobody got ready as nothing at all", () => {
    batch.begin();
    batch.show("olive", placed(0, 0), 0, true);
    batch.end();
    expect(drawn(batch.mesh)).toEqual([]);
  });
});

describe("the karts' shadows", () => {
  const { low, medium, high } = QUALITY_PRESETS;

  /** Milo's kart, and so many racers one behind the other, a metre apart, the first a metre from the camera. */
  const lined = (racers: number): DrawnKart[] =>
    [0, ...Array.from({ length: racers }, (_, i) => i + 1)].map((z, i) => ({
      driver: i === 0 ? "milo" : CUP_FIELD[i - 1],
      place: { x: 0, y: 0, z, yaw: 0, pitch: 0, roll: 0 },
      steer: 0,
      front: 0,
      rear: 0,
      size: 1,
      shadow: false,
    }));
  const eye = (z: number) => ({ x: 0, y: 0, z });
  const real = (karts: DrawnKart[]) => karts.filter((kart) => kart.shadow).map((kart) => kart.place.z);
  const upTo = (n: number) => Array.from({ length: n + 1 }, (_, i) => i);

  it("are real for nobody on the lowest setting, for Milo alone on the middle one, and for him and the nearest racers on the highest", () => {
    const karts = lined(60);
    const near = new NearShadows();
    near.cast(karts, eye(0), low);
    expect(real(karts)).toEqual([]);
    near.cast(karts, eye(0), medium);
    expect(real(karts)).toEqual([0]);
    near.cast(karts, eye(0), high);
    expect(real(karts)).toEqual(upTo(REAL_SHADOWS.most));
    // And back again, when a grown-up changes the setting.
    near.cast(karts, eye(0), medium);
    expect(real(karts)).toEqual([0]);
  });

  it("are real for everybody where there are no more than that", () => {
    const karts = lined(6);
    new NearShadows().cast(karts, eye(0), high);
    expect(real(karts)).toEqual(upTo(6));
  });

  it("go by where the camera is, and nobody's comes and goes as two race side by side about there", () => {
    const karts = lined(100);
    const near = new NearShadows();
    // From the middle of them somebody new is among the nearest at every step to and fro.
    near.cast(karts, eye(50), high);
    let changes = 0;
    let before = real(karts).join();
    for (let frame = 0; frame < 40; frame++) {
      near.cast(karts, eye(51 - (frame % 2)), high);
      if (real(karts).join() !== before) changes++;
      before = real(karts).join();
    }
    expect(changes).toBeLessThanOrEqual(1);
    near.cast(karts, eye(100), high);
    expect(real(karts)).toEqual([0, ...Array.from({ length: REAL_SHADOWS.most }, (_, i) => 100 - REAL_SHADOWS.most + 1 + i)]);
  });

  it("are cast by just the wheels that have one, the first of them, and every wheel is there again to be seen", () => {
    const wheels = new THREE.InstancedMesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial(), FIELD_ROOM.wheels);
    const { onBeforeShadow, onAfterShadow } = NEAR_WHEELS;
    for (const [count, casting, shadowed] of [[30, 2, 2], [2, 2, 2], [60, 42, 42], [60, 0, 0], [4, 10, 4]]) {
      wheels.count = count;
      shadowWheels(wheels, casting);
      onBeforeShadow(null, wheels);
      expect(wheels.count).toBe(shadowed);
      onAfterShadow(null, wheels);
      expect(wheels.count).toBe(count);
    }
  });
});

describe("how long a turn at getting the field ready goes on for while a Cup waits", () => {
  it("is a good part of every frame on a quick device", () => {
    expect(waitingTurn(16.7, 0)).toBe(30);
    expect(waitingTurn(46.7, 30)).toBe(30);
  });

  it("is as long as the rest of the frame takes on a slow one, so that half the time goes to it, and no longer from one frame to the next", () => {
    let turn = 0;
    for (let frame = 0; frame < 50; frame++) {
      turn = waitingTurn(110 + turn, turn);
      expect(turn).toBeCloseTo(110);
    }
  });

  it("is never long enough for the picture to stand still, however long a frame took", () => {
    expect(waitingTurn(10_000, 30)).toBe(200);
    expect(waitingTurn(450, 200)).toBe(200);
  });
});
