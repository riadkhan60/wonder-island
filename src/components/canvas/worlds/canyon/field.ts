/**
 * The whole field of the Canyon Cup, drawn at once: every racer in their
 * kart, the families riding with their grown-ups, and the karts' wheels, each
 * at every level of detail (see `KART_DETAIL`). Their shapes are built a
 * short step at a time, so the game never stops for long while they are got
 * ready, and the racers and families are drawn together, in one batch, each
 * with the shape for how far off it is. Until they are all in it, whoever is
 * ready is drawn by themselves.
 */
import * as THREE from "three";
import type { QualityPreset } from "@/game/config/quality";
import { familyOf, passengers, type RacerId } from "@/game/logic/cupField";
import type { Progress } from "@/game/logic/progression";
import { GRID } from "@/game/world/canyon/circuit";
import type { LittleKind } from "@/game/world/types";
import { getWorld } from "@/game/world/worlds";
import { withoutMarks } from "../../lib/geometry";
import type { DrawnKart } from "./drivingView";
import { familySteps, racerSteps, SHADOW_LEVEL, wheelSteps, type Driver, type KART_WHEELS } from "./karts";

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

/** Lets go of what the graphics card holds of the racers' and families' shapes, which are drawn from the batch now, or not at all. */
function letGo({ racers, families }: FieldShapes): void {
  for (const shape of [...racers.values(), ...families.values()].flat()) shape.dispose();
  racers.clear();
  families.clear();
}

/** Lets go of every shape there is, the wheels' too. */
export function disposeShapes(shapes: FieldShapes): void {
  letGo(shapes);
  for (const shape of [...shapes.wheels.values()].flat()) shape.dispose();
  shapes.wheels.clear();
}

/** Picks who to get ready next, of the racers `left`. */
export type PickNext = (left: ReadonlySet<RacerId>) => RacerId;

const theFirst: PickNext = (left) => left.values().next().value!;

/** A kart on the grid: whose, where it stands and which way it faces. */
interface OnTheGrid {
  driver: Driver;
  place: { x: number; z: number; yaw: number };
}

/** How far behind Milo a kart is still in view at the sides of the screen, in metres. */
const BESIDE = 4;

/**
 * Picks who to get ready next, with the `karts` where they are now. On the
 * grid, while a Cup waits for them, it is the nearest of those in front of
 * Milo or beside him, whom a child sees come, taking turns with the nearest of
 * those behind him, so that some are still to be seen coming until the very
 * end of the wait. While none of theirs is there it is simply the first.
 */
export function comingInTurn(karts: () => readonly OnTheGrid[]): PickNext {
  /** How many there were still to come of each when the karts were set out. */
  let first: { seen: number; unseen: number } | null = null;
  return (left) => {
    const milo = karts().find((kart) => kart.driver === "milo")?.place;
    const group = () => ({ left: 0, nearest: null as RacerId | null, away: Infinity });
    const [seen, unseen] = [group(), group()];
    for (const { driver, place } of karts()) {
      if (!milo || driver === "milo" || !left.has(driver)) continue;
      const [dx, dz] = [place.x - milo.x, place.z - milo.z];
      const those = dx * Math.sin(milo.yaw) + dz * Math.cos(milo.yaw) > -BESIDE ? seen : unseen;
      const away = Math.hypot(dx, dz);
      those.left++;
      if (away >= those.away) continue;
      those.away = away;
      those.nearest = driver;
    }
    if (seen.left + unseen.left === 0) {
      first = null;
      return theFirst(left);
    }
    first ??= { seen: seen.left, unseen: unseen.left };
    // Whichever has the greater share of its own still to come.
    const next = seen.left * first.unseen >= unseen.left * first.seen ? seen : unseen;
    return (next.nearest ?? seen.nearest ?? unseen.nearest)!;
  };
}

/**
 * The work of building the field's shapes, a short step at a time: both
 * wheels, then each of the `racers`, in the order `next` picks them, each
 * with the family who ride with them, if they have one in `families`; at
 * every level of detail, or just as they are made where the browser cannot
 * make them `simpler`. What is built goes `into` the shapes given.
 */
export function* fieldWork(
  racers: readonly RacerId[],
  families: ReadonlyMap<RacerId, Family>,
  simpler: boolean,
  into: FieldShapes,
  next: PickNext = theFirst,
): Generator<void, void, void> {
  for (const which of ["front", "rear"] as const) {
    into.wheels.set(which, yield* wheelSteps(which, simpler));
    yield;
  }
  const left = new Set(racers);
  while (left.size > 0) {
    const id = next(left);
    left.delete(id);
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
  next?: PickNext,
): Generator<void, void, void> {
  yield* fieldWork(racers, families, simpler, ready.shapes, next);
  ready.batch = yield* batchField(ready.shapes, material);
  letGo(ready.shapes);
}

/** How many corners a step of putting shapes in the batch copies, at most, before the last shape it takes. */
const COPIED = 20_000;

/** Whatever draws the racers and their families. Each frame `begin`, `show` everyone where they are, and `end`. */
export interface FieldDrawing {
  /** How many levels of detail the racers have, which is the most that any shape has: one, where the browser could not make them simpler. */
  readonly levels: number;
  /** Starts a frame of drawing, with nobody shown yet. */
  begin(): void;
  /**
   * Shows racer `id` in their kart where `matrix` puts it, with the shape for
   * `level`, and their family riding with them, likewise, if they are
   * `riding`; with a real shadow, unless it is said that they have none.
   * False for a racer who is not ready to be shown.
   */
  show(id: RacerId, matrix: THREE.Matrix4, level: number, riding: boolean, shadow?: boolean): boolean;
  /** Ends a frame of drawing: whoever was not shown since `begin` is hidden. */
  end(): void;
  /** Whether any of the racers and families cast shadows. They do unless it is said. */
  castShadows(cast: boolean): void;
  /** The level of detail racer `id` is drawn at now, or was last. */
  levelOf(id: RacerId): number;
}

/** How many racers have a real shadow at once, where a crowd has any: the nearest, and the next few behind those as long as they had one, so that nobody's comes and goes. */
export const REAL_SHADOWS = { most: 20, stay: 25 } as const;

/**
 * Whose shadow the sun casts: always Milo's where anything has one, and where
 * a crowd has, the racers' nearest the camera. Every real shadow is a racer
 * drawn once more, and further off a soft one on the ground looks the same.
 */
export class NearShadows {
  private readonly far = new Float32Array(FIELD_ROOM.karts);

  /** Says of each of the `karts` whether it has one, for a camera at `eye`. */
  cast(karts: readonly DrawnKart[], eye: { x: number; y: number; z: number }, { shadows, crowdShadows }: Pick<QualityPreset, "shadows" | "crowdShadows">): void {
    const off = ({ place }: DrawnKart) => Math.hypot(place.x - eye.x, place.y - eye.y, place.z - eye.z);
    this.far.fill(Infinity);
    if (crowdShadows) {
      let n = 0;
      for (const kart of karts) if (kart.driver !== "milo" && n < this.far.length) this.far[n++] = off(kart);
      this.far.sort();
    }
    const [near, still] = [this.far[REAL_SHADOWS.most - 1], this.far[REAL_SHADOWS.stay - 1]];
    for (const kart of karts) {
      if (kart.driver === "milo") kart.shadow = shadows;
      else kart.shadow = crowdShadows && off(kart) <= (kart.shadow ? still : near);
    }
  }
}

/** Says how many of the `wheels` of one size, drawn all together at one level of detail, have a real shadow: the first of them. */
export function shadowWheels(wheels: THREE.InstancedMesh, count: number): void {
  wheels.userData.casting = count;
}

/** For those wheels: just the ones with a shadow are drawn for the sun, and every one is there again to be seen. */
export const NEAR_WHEELS = {
  onBeforeShadow(_renderer: unknown, wheels: THREE.Object3D): void {
    const mesh = wheels as THREE.InstancedMesh;
    mesh.userData.seen = mesh.count;
    mesh.count = Math.min((mesh.userData.casting as number | undefined) ?? 0, mesh.count);
  },
  onAfterShadow(_renderer: unknown, wheels: THREE.Object3D): void {
    const mesh = wheels as THREE.InstancedMesh;
    mesh.count = mesh.userData.seen as number;
  },
};

/** How long a turn at getting the field ready goes on for while a Cup waits, in milliseconds: at least this long, and never longer than that. */
const WAITING = { least: 30, most: 200 } as const;

/**
 * How long the next turn at getting the field ready goes on for while a Cup
 * waits for it, everyone standing still on the grid: as long as all the rest
 * of the last frame took (`frame` milliseconds in all, `turn` of them the
 * turn before), so that a slow phone, too, gives half its time to it, and a
 * quick one a good deal more.
 */
export function waitingTurn(frame: number, turn: number): number {
  return Math.min(WAITING.most, Math.max(WAITING.least, frame - turn));
}

/** How long a racer takes to pop up on the grid, in seconds; how small they start; and how far past their own size they spring. */
const POP = { time: 0.35, from: 0.25, spring: 1.2 } as const;

/** The size of a racer who popped up `since` seconds ago, as a share of their own. */
export function arrival(since: number): number {
  const left = Math.min(1, since / POP.time) - 1;
  const eased = 1 + (POP.spring + 1) * left ** 3 + POP.spring * left ** 2;
  return POP.from + (1 - POP.from) * eased;
}

/**
 * How big each racer is drawn while the field comes to the grid: whoever is
 * ready when the karts are set out is there already, and whoever comes later
 * pops up.
 */
export class Comings {
  /** When each racer came: long ago for those who were there from the start. */
  private readonly came = new Map<RacerId, number>();
  private setOut = false;
  private first = true;

  /** Starts a frame of drawing, with the karts `out` on the road or not. */
  begin(out: boolean): void {
    this.first = out && !this.setOut;
    this.setOut = out;
  }

  /** The size racer `id` is drawn at, as a share of their own, now that they can be drawn. */
  sizeOf(id: RacerId, now: number): number {
    let came = this.came.get(id);
    if (came === undefined) {
      came = this.first ? -Infinity : now;
      this.came.set(id, came);
    }
    return arrival(now - came);
  }
}

/**
 * The field while it is still coming together: each racer whose `shapes` are
 * ready, and the family riding with them, by themselves, so that they are
 * seen on the grid as soon as they can be. The batch takes over from this
 * once everyone is in it.
 */
export class FieldArrivals implements FieldDrawing {
  readonly group = new THREE.Group();
  private readonly racers = new Map<RacerId, THREE.Mesh>();
  private readonly families = new Map<RacerId, THREE.Mesh>();
  private readonly at = new Map<RacerId, number>();
  private casting = true;

  constructor(
    private readonly shapes: FieldShapes,
    private readonly material: THREE.Material,
  ) {
    this.group.name = "the field arriving";
  }

  get levels(): number {
    return this.shapes.racers.values().next().value?.length ?? 1;
  }

  begin(): void {
    for (const mesh of this.group.children) mesh.visible = false;
  }

  show(id: RacerId, matrix: THREE.Matrix4, level: number, riding: boolean, shadow = true): boolean {
    const racer = this.shapes.racers.get(id);
    const family = this.shapes.families.get(id);
    // A grown-up waits for the family riding with them, so that they come together.
    if (!racer || (riding && !family)) return false;
    this.at.set(id, level);
    this.place(this.racers, id, racer, matrix, level, shadow);
    if (riding) this.place(this.families, id, family!, matrix, level, shadow);
    return true;
  }

  end(): void {}

  castShadows(cast: boolean): void {
    if (cast === this.casting) return;
    this.casting = cast;
    for (const mesh of this.group.children) mesh.castShadow = cast;
  }

  levelOf(id: RacerId): number {
    return this.at.get(id) ?? 0;
  }

  private place(meshes: Map<RacerId, THREE.Mesh>, id: RacerId, levels: readonly THREE.BufferGeometry[], matrix: THREE.Matrix4, level: number, shadow: boolean): void {
    let mesh = meshes.get(id);
    if (!mesh) {
      mesh = new THREE.Mesh(levels[0], this.material);
      mesh.name = this.group.name;
      mesh.matrixAutoUpdate = false;
      meshes.set(id, mesh);
      this.group.add(mesh);
    }
    mesh.castShadow = this.casting && shadow;
    mesh.geometry = levels[Math.min(level, levels.length - 1)];
    mesh.matrix.copy(matrix);
    mesh.matrixWorldNeedsUpdate = true;
    mesh.visible = true;
  }
}

/** One racer's kart, or one family, in the batch: which of its shapes draws each level, and the instance that draws it. */
interface Drawn {
  shapes: number[];
  instance: number;
}

/** The whole field in one batch, every racer and family in it once. */
export class FieldBatch implements FieldDrawing {
  /** Who has been shown since `begin`, and which of them have a real shadow. */
  private readonly shown = new Set<RacerId>();
  private readonly shadowed = new Set<RacerId>();
  /** The shape each instance is drawn with, and whether it is drawn at all, kept while the sun's view of the field is got ready. */
  private readonly asShown: number[] = [];
  private readonly seen: boolean[] = [];

  constructor(
    readonly mesh: THREE.BatchedMesh,
    private readonly karts: ReadonlyMap<RacerId, Drawn>,
    private readonly riders: ReadonlyMap<RacerId, Drawn>,
    readonly levels: number,
  ) {
    // A shadow shows nothing of a racer that a simple shape of them lacks (see `SHADOW_LEVEL`), so the sun's view of the
    // field is drawn with those alone, and only of whoever has a real one; the camera's with the shapes shown.
    mesh.onBeforeShadow = (...sun) => {
      this.each((id, { shapes, instance }) => {
        this.asShown[instance] = mesh.getGeometryIdAt(instance);
        this.seen[instance] = mesh.getVisibleAt(instance);
        mesh.setGeometryIdAt(instance, shapes[Math.min(SHADOW_LEVEL, shapes.length - 1)]);
        if (!this.shadowed.has(id)) mesh.setVisibleAt(instance, false);
      });
      THREE.BatchedMesh.prototype.onBeforeShadow.apply(mesh, sun);
      this.each((_, { instance }) => {
        mesh.setGeometryIdAt(instance, this.asShown[instance]);
        mesh.setVisibleAt(instance, this.seen[instance]);
      });
    };
  }

  begin(): void {
    this.shown.clear();
    this.shadowed.clear();
  }

  show(id: RacerId, matrix: THREE.Matrix4, level: number, riding: boolean, shadow = true): boolean {
    const kart = this.karts.get(id);
    if (!kart) return false;
    this.shown.add(id);
    if (shadow) this.shadowed.add(id);
    this.place(kart, matrix, level);
    const rider = this.riders.get(id);
    if (rider && riding) this.place(rider, matrix, level);
    else if (rider) this.mesh.setVisibleAt(rider.instance, false);
    return true;
  }

  end(): void {
    for (const [id, kart] of this.karts) {
      if (this.shown.has(id)) continue;
      this.mesh.setVisibleAt(kart.instance, false);
      const rider = this.riders.get(id);
      if (rider) this.mesh.setVisibleAt(rider.instance, false);
    }
  }

  castShadows(cast: boolean): void {
    this.mesh.castShadow = cast;
  }

  levelOf(id: RacerId): number {
    const kart = this.karts.get(id);
    return kart ? Math.max(0, kart.shapes.indexOf(this.mesh.getGeometryIdAt(kart.instance))) : 0;
  }

  dispose(): void {
    this.mesh.dispose();
  }

  /** Does something for every racer's kart and every family, told whose it is. */
  private each(what: (id: RacerId, drawn: Drawn) => void): void {
    for (const [id, drawn] of this.karts) what(id, drawn);
    for (const [id, drawn] of this.riders) what(id, drawn);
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
      ids.push(mesh.addGeometry(withoutMarks(shape)));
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
