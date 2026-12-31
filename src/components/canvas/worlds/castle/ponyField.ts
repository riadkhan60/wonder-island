/**
 * The ponies drawn: every piece of every pony of a group, and whoever rides
 * them, in one batch, each piece with a shape as simple as it can be for how
 * far off it is. The shapes are built a short step at a time, so that the game
 * never stops while they are got ready (as the Canyon Cup's field is).
 */
import * as THREE from "three";
import { withoutMarks } from "../../lib/geometry";
import { propMaterial, solidMaterial } from "../../lib/materials";
import { simplified, welded } from "../../lib/simplify";
import { PASSENGER_SEATS, PONY_PLACES, buildBaskets, buildPassenger, buildPony, buildRider, placeParts, type PonyName, type PonyPart } from "./ponies";
import { PONY_RIG, type PonyPose } from "./ponyPose";

/** How far each simpler shape may move from the model as it is made, nearest first (see `detailFor`). */
export const PONY_DETAIL = [0, 0.008, 0.02, 0.035] as const;

/** What the ponies are drawn with: where each corner is, how it is lit and its colour. */
const DRAWN_WITH = ["position", "normal", "color"] as const;

/** One thing in the batch, and the shapes it can have there, nearest first. */
interface Drawn {
  shapes: readonly number[];
  instance: number;
}

interface Mounted {
  /** Her pieces in the order of `PONY_PLACES`. */
  parts: Drawn[];
  rider: Drawn | null;
  baskets: Drawn | null;
  passengers: Drawn[];
  level: number;
}

const matrix = new THREE.Matrix4();
const step = new THREE.Matrix4();

/** A group of ponies in one batch. Each frame `begin`, `show` those who are to be seen, and `end`. */
export class PonyField {
  private readonly shown = new Set<PonyName>();
  /** The shape each thing is drawn with, kept while the sun's view is got ready. */
  private readonly asShown: number[] = [];
  private readonly all: Drawn[];
  private readonly places = PONY_PLACES.map(() => new THREE.Matrix4());

  constructor(
    readonly mesh: THREE.BatchedMesh,
    private readonly ponies: ReadonlyMap<PonyName, Mounted>,
    /** How many shapes each thing has. */
    readonly levels: number,
  ) {
    this.all = [...ponies.values()].flatMap((pony) => [...pony.parts, ...pony.passengers, ...[pony.rider, pony.baskets].filter((one) => one !== null)]);
    // A shadow shows nothing that the simplest shape lacks, so the sun's view is drawn with those alone.
    mesh.onBeforeShadow = (...sun) => {
      for (const { shapes, instance } of this.all) {
        this.asShown[instance] = mesh.getGeometryIdAt(instance);
        mesh.setGeometryIdAt(instance, shapes[shapes.length - 1]);
      }
      THREE.BatchedMesh.prototype.onBeforeShadow.apply(mesh, sun);
      for (const { instance } of this.all) mesh.setGeometryIdAt(instance, this.asShown[instance]);
    };
  }

  /** How many things are in the batch. */
  get size(): number {
    return this.all.length;
  }

  begin(): void {
    this.shown.clear();
  }

  /** Shows a pony with her body at `body`, held as `pose` says, whoever rides her in the saddle, and so many dragonets along. `time` is a clock for the little ones to wriggle by. */
  show(name: PonyName, body: THREE.Matrix4, pose: PonyPose, level: number, passengers = 0, time = 0): void {
    const pony = this.ponies.get(name);
    if (!pony) return;
    this.shown.add(name);
    pony.level = Math.min(level, this.levels - 1);
    placeParts(body, pose, this.places);
    pony.parts.forEach((part, i) => this.place(part, this.places[i], pony.level));
    if (pony.rider) {
      // Whoever rides sits up as she tips, and comes a little out of the saddle with her stride.
      const [x, y, z] = PONY_RIG.seat;
      matrix.copy(body).multiply(step.makeTranslation(x, y + pose.sit, z)).multiply(step.makeRotationX(-pose.pitch * 0.45));
      this.place(pony.rider, matrix, pony.level);
    }
    if (pony.baskets) this.placeOrHide(pony.baskets, passengers > 1 ? body : null, pony.level);
    pony.passengers.forEach((little, i) => {
      if (i >= passengers) return this.placeOrHide(little, null, pony.level);
      const [x, y, z] = PASSENGER_SEATS[i];
      const own = time * 4.2 + i * 1.9;
      matrix.copy(body).multiply(step.makeTranslation(x, y + pose.sit * 0.7 + 0.012 * Math.abs(Math.sin(own)), z)).multiply(step.makeRotationZ(0.09 * Math.sin(own)));
      this.place(little, matrix, pony.level);
    });
  }

  end(): void {
    this.mesh.visible = this.shown.size > 0;
    for (const [name, pony] of this.ponies) {
      if (this.shown.has(name)) continue;
      for (const one of [...pony.parts, ...pony.passengers]) this.placeOrHide(one, null, 0);
      if (pony.rider) this.placeOrHide(pony.rider, null, 0);
      if (pony.baskets) this.placeOrHide(pony.baskets, null, 0);
    }
  }

  /** Which of the shapes a pony is drawn with now, or was last. */
  levelOf(name: PonyName): number {
    return this.ponies.get(name)?.level ?? 0;
  }

  dispose(): void {
    this.mesh.dispose();
  }

  private place({ shapes, instance }: Drawn, where: THREE.Matrix4, level: number): void {
    const shape = shapes[Math.min(level, shapes.length - 1)];
    if (this.mesh.getGeometryIdAt(instance) !== shape) this.mesh.setGeometryIdAt(instance, shape);
    this.mesh.setMatrixAt(instance, where);
    this.mesh.setVisibleAt(instance, true);
  }

  private placeOrHide(one: Drawn, where: THREE.Matrix4 | null, level: number): void {
    if (where) this.place(one, where, level);
    else this.mesh.setVisibleAt(one.instance, false);
  }
}

/** A model with each corner shared by the triangles that meet there, and simpler shapes of it after it if they can be made, a shape at a step. */
function* shapesOf(model: THREE.BufferGeometry, simpler: boolean): Generator<void, THREE.BufferGeometry[], void> {
  const joined = welded(model, DRAWN_WITH);
  const shapes = [joined];
  for (const error of simpler ? PONY_DETAIL.slice(1) : []) {
    yield;
    shapes.push(simplified(joined, error));
  }
  return shapes;
}

/** Builds a group of ponies, with their riders and Esme's family, and puts them all in one batch, a short step at a time. Wait for `simplifierReady` first, and say whether shapes can be made `simpler`. */
export function* ponyFieldSteps(names: readonly PonyName[], simpler: boolean): Generator<void, PonyField, void> {
  interface Made {
    parts: Map<PonyPart, THREE.BufferGeometry[]>;
    rider: THREE.BufferGeometry[] | null;
    family: { baskets: THREE.BufferGeometry[]; passenger: THREE.BufferGeometry[] } | null;
  }
  const made = new Map<PonyName, Made>();
  for (const name of names) {
    const model = buildPony(name);
    yield;
    const parts: Made["parts"] = new Map();
    for (const part of Object.keys(model) as PonyPart[]) parts.set(part, yield* shapesOf(model[part], simpler));
    let rider: Made["rider"] = null;
    if (name !== "domino") {
      const friend = buildRider(name);
      yield;
      rider = yield* shapesOf(friend, simpler);
    }
    let family: Made["family"] = null;
    if (name === "esme") family = { baskets: yield* shapesOf(buildBaskets(), simpler), passenger: yield* shapesOf(buildPassenger(), simpler) };
    made.set(name, { parts, rider, family });
    yield;
  }

  const shapes = [...made.values()].flatMap(({ parts, rider, family }) => [...parts.values(), rider ?? [], family?.baskets ?? [], family?.passenger ?? []].flat());
  const corners = shapes.reduce((sum, shape) => sum + shape.attributes.position.count, 0);
  const indices = shapes.reduce((sum, shape) => sum + shape.index!.count, 0);
  const things = [...made.values()].reduce((sum, { rider, family }) => sum + PONY_PLACES.length + (rider ? 1 : 0) + (family ? 1 + PASSENGER_SEATS.length : 0), 0);
  // Milo is on Domino's back, but a friend who comes between the camera and him melts away, as a tree there does.
  const mesh = new THREE.BatchedMesh(things, corners, indices, names.includes("domino") ? solidMaterial : propMaterial);
  mesh.name = "the ponies";
  // Each thing is left out by itself when it is out of sight: the batch as a whole goes all over the park.
  mesh.frustumCulled = false;
  mesh.castShadow = true;
  const add = (levels: readonly THREE.BufferGeometry[]) => levels.map((shape) => mesh.addGeometry(withoutMarks(shape)));
  const thing = (ids: readonly number[]): Drawn => {
    const instance = mesh.addInstance(ids[0]);
    mesh.setVisibleAt(instance, false);
    return { shapes: ids, instance };
  };
  const ponies = new Map<PonyName, Mounted>();
  for (const [name, { parts, rider, family }] of made) {
    yield;
    const ids = new Map([...parts].map(([part, levels]) => [part, add(levels)] as const));
    const little = family ? add(family.passenger) : null;
    ponies.set(name, {
      parts: PONY_PLACES.map(({ part }) => thing(ids.get(part)!)),
      rider: rider ? thing(add(rider)) : null,
      baskets: family ? thing(add(family.baskets)) : null,
      passengers: little ? PASSENGER_SEATS.map(() => thing(little)) : [],
      level: 0,
    });
  }
  return new PonyField(mesh, ponies, simpler ? PONY_DETAIL.length : 1);
}
