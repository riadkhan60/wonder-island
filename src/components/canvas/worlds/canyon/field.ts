/**
 * The whole field of the Canyon Cup, drawn at once: every racer in their
 * kart, the families riding with their grown-ups, and the karts' wheels, each
 * at every level of detail (see `KART_DETAIL`). Their shapes are built a
 * short step at a time, so the game never stops for long while they are got
 * ready, and the racers and families are drawn together, in one batch, each
 * with the shape for how far off it is.
 */
import * as THREE from "three";
import { familyOf, passengers, type RacerId } from "@/game/logic/cupField";
import type { Progress } from "@/game/logic/progression";
import { GRID } from "@/game/world/canyon/circuit";
import type { LittleKind } from "@/game/world/types";
import { getWorld } from "@/game/world/worlds";
import { familySteps, racerSteps, wheelSteps, type KART_WHEELS } from "./karts";

/**
 * The room there is to draw karts in: one for every place on the Cup's grid,
 * which is as many as a race can ever have (Milo's and one for each racer who
 * finds a place), two wheels of each size on every one of them, and a soft
 * shadow under each. The grid growing makes the room grow with it.
 */
export const FIELD_ROOM = { karts: GRID.length, wheels: GRID.length * 2, shadows: GRID.length } as const;

/** A family of little ones: what kind they are, and how many. */
export interface Family {
  kind: LittleKind;
  count: number;
}

/** The shapes the field is drawn with, each at every level of detail there is, nearest first. */
export interface FieldShapes {
  /** Each racer in their kart, without its wheels. */
  racers: Map<RacerId, THREE.BufferGeometry[]>;
  /** Each family, by the grown-up whose kart they ride in, in kart space. */
  families: Map<RacerId, THREE.BufferGeometry[]>;
  wheels: Map<keyof typeof KART_WHEELS, THREE.BufferGeometry[]>;
}

export function newFieldShapes(): FieldShapes {
  return { racers: new Map(), families: new Map(), wheels: new Map() };
}

/**
 * The work of building the field's shapes, a short step at a time: both
 * wheels, then each of the `racers` in turn, each with the family who ride
 * with them, if they have one in `families`; at every level of detail, or
 * just as they are made where the browser cannot make them `simpler`. What
 * is built goes `into` the shapes given.
 */
export function* fieldWork(racers: readonly RacerId[], families: ReadonlyMap<RacerId, Family>, simpler: boolean, into: FieldShapes): Generator<void, void, void> {
  for (const which of ["front", "rear"] as const) {
    into.wheels.set(which, yield* wheelSteps(which, simpler));
    yield;
  }
  for (const id of racers) {
    into.racers.set(id, yield* racerSteps(id, simpler));
    yield;
    const family = families.get(id);
    if (!family) continue;
    into.families.set(id, yield* familySteps(family.kind, family.count, simpler));
    yield;
  }
}

/**
 * The families to get ready to draw, by the grown-up they ride with: those
 * riding already, and the canyon's own little ones, whom Milo may yet bring
 * home while he is here. Families from other worlds cannot come home here.
 */
export function familiesToReady(racers: readonly RacerId[], progress: Progress): Map<RacerId, Family> {
  const host = getWorld("canyon").mission.host as RacerId;
  const families = new Map<RacerId, Family>();
  for (const id of racers) {
    const family = passengers(id, progress) ?? (id === host ? familyOf(id) : null);
    if (family) families.set(id, family);
  }
  return families;
}

/** The field as it is got ready: the shapes built so far, and once they all are, the batch the racers and families are drawn in. */
export interface FieldReady {
  shapes: FieldShapes;
  batch: FieldBatch | null;
}

/**
 * The work of getting the field ready to draw, a short step at a time: its
 * shapes (see `fieldWork`), then the batch they are drawn in (see
 * `batchField`), left in `ready`. The racers' and families' own shapes are let
 * go once they are in the batch; the wheels' are kept to draw them with.
 */
export function* readyField(
  racers: readonly RacerId[],
  families: ReadonlyMap<RacerId, Family>,
  simpler: boolean,
  material: THREE.Material,
  ready: FieldReady,
): Generator<void, void, void> {
  yield* fieldWork(racers, families, simpler, ready.shapes);
  ready.batch = yield* batchField(ready.shapes, material);
  ready.shapes.racers.clear();
  ready.shapes.families.clear();
}

/** How many corners a step of putting shapes in the batch copies, at most, before the last shape it takes. */
const COPIED = 20_000;

/** One racer's kart, or one family, in the batch: which of its shapes draws each level, and the instance that draws it. */
interface Drawn {
  shapes: number[];
  instance: number;
}

/**
 * The whole field in one batch, every racer and family in it once. Each frame
 * `begin`, `show` everyone where they are, and `end`.
 */
export class FieldBatch {
  /** Who has been shown since `begin`. */
  private readonly shown = new Set<RacerId>();
  /** The shape each instance is drawn with, kept while the sun's view of the field is got ready. */
  private readonly asShown: number[] = [];

  constructor(
    readonly mesh: THREE.BatchedMesh,
    private readonly karts: ReadonlyMap<RacerId, Drawn>,
    private readonly riders: ReadonlyMap<RacerId, Drawn>,
    /** How many levels of detail the racers have, which is the most that any shape has: one, where the browser could not make them simpler. */
    readonly levels: number,
  ) {
    // A shadow shows nothing of a racer that the simplest shape of them lacks, so the sun's view of the field is
    // drawn with those alone, and the camera's with the shapes shown.
    mesh.onBeforeShadow = (...sun) => {
      this.shapeEach((drawn) => {
        this.asShown[drawn.instance] = mesh.getGeometryIdAt(drawn.instance);
        return drawn.shapes[drawn.shapes.length - 1];
      });
      THREE.BatchedMesh.prototype.onBeforeShadow.apply(mesh, sun);
      this.shapeEach((drawn) => this.asShown[drawn.instance]);
    };
  }

  /** Starts a frame of drawing, with nobody shown yet. */
  begin(): void {
    this.shown.clear();
  }

  /**
   * Shows racer `id` in their kart where `matrix` puts it, with the shape for
   * `level`, and their family riding with them, likewise, if they are
   * `riding`. A racer who was not got ready is not shown.
   */
  show(id: RacerId, matrix: THREE.Matrix4, level: number, riding: boolean): void {
    const kart = this.karts.get(id);
    if (!kart) return;
    this.shown.add(id);
    this.place(kart, matrix, level);
    const rider = this.riders.get(id);
    if (!rider) return;
    if (riding) this.place(rider, matrix, level);
    else this.mesh.setVisibleAt(rider.instance, false);
  }

  /** Ends a frame of drawing: whoever was not shown since `begin` is hidden. */
  end(): void {
    for (const [id, kart] of this.karts) {
      if (this.shown.has(id)) continue;
      this.mesh.setVisibleAt(kart.instance, false);
      const rider = this.riders.get(id);
      if (rider) this.mesh.setVisibleAt(rider.instance, false);
    }
  }

  /** The level of detail racer `id` is drawn at now, or was last. */
  levelOf(id: RacerId): number {
    const kart = this.karts.get(id);
    return kart ? Math.max(0, kart.shapes.indexOf(this.mesh.getGeometryIdAt(kart.instance))) : 0;
  }

  dispose(): void {
    this.mesh.dispose();
  }

  /** Gives every racer's kart and every family the shape `pick` picks for them. */
  private shapeEach(pick: (drawn: Drawn) => number): void {
    for (const drawn of this.karts.values()) this.mesh.setGeometryIdAt(drawn.instance, pick(drawn));
    for (const drawn of this.riders.values()) this.mesh.setGeometryIdAt(drawn.instance, pick(drawn));
  }

  private place({ shapes, instance }: Drawn, matrix: THREE.Matrix4, level: number): void {
    const shape = shapes[Math.min(level, shapes.length - 1)];
    if (this.mesh.getGeometryIdAt(instance) !== shape) this.mesh.setGeometryIdAt(instance, shape);
    this.mesh.setMatrixAt(instance, matrix);
    this.mesh.setVisibleAt(instance, true);
  }
}

/**
 * Puts the racers' and families' shapes in one batch drawn with `material`, a
 * step at a time, each step copying a few thousand corners (`most`, before
 * the last shape it takes): just as much room as they take, and one instance
 * of each racer and family, hidden until they are shown.
 */
export function* batchField(shapes: FieldShapes, material: THREE.Material, most = COPIED): Generator<void, FieldBatch, void> {
  const models = [...shapes.racers.values(), ...shapes.families.values()];
  const all = models.flat();
  const corners = all.reduce((sum, shape) => sum + shape.attributes.position.count, 0);
  const indices = all.reduce((sum, shape) => sum + (shape.index?.count ?? 0), 0);
  const mesh = new THREE.BatchedMesh(models.length, corners, indices, material);
  mesh.name = "the field";
  // Its bounds are worked out where the racers start and do not follow them about the canyon, so
  // the field as a whole is always drawn, and each racer is left out only while out of sight itself.
  mesh.frustumCulled = false;
  mesh.castShadow = true;
  yield;
  let copied = 0;
  const add = function* (levels: THREE.BufferGeometry[]): Generator<void, Drawn, void> {
    const ids: number[] = [];
    for (const shape of levels) {
      if (copied > most) {
        copied = 0;
        yield;
      }
      ids.push(mesh.addGeometry(shape));
      copied += shape.attributes.position.count;
    }
    const instance = mesh.addInstance(ids[0]);
    mesh.setVisibleAt(instance, false);
    return { shapes: ids, instance };
  };
  const karts = new Map<RacerId, Drawn>();
  for (const [id, levels] of shapes.racers) karts.set(id, yield* add(levels));
  const riders = new Map<RacerId, Drawn>();
  for (const [id, levels] of shapes.families) riders.set(id, yield* add(levels));
  return new FieldBatch(mesh, karts, riders, Math.max(...models.map((levels) => levels.length)));
}
