/**
 * The friends of the fair when they ride: in balls of their own in Paco's
 * race, and in the cabins of the big wheel. Each is their everyday model in
 * one piece, small enough for a ball, and simpler from further off. In Vera's
 * ball her batlings ride along, as many as Milo has brought home: they hang
 * side by side from a perch that lies level across the top of it, and look
 * out behind.
 *
 * They are all one drawing, whoever rides and wherever. Their shapes are got
 * ready a short step at a time, so that the game never stops for them.
 */
import * as THREE from "three";
import { BALL } from "@/game/logic/ball";
import { MARBLE_FRIENDS, type MarbleFriendId } from "@/game/logic/marbleRun";
import { getWorld } from "@/game/world/worlds";
import { getFriendModel, getLittleOneGeometry } from "../../characters/friendParts";
import { detailFor, type Sight } from "../../lib/detail";
import { ball, merge, mirrored, part, rod, withoutMarks } from "../../lib/geometry";
import { simplified, welded } from "../../lib/simplify";
import { GOLD, WOOD } from "./palette";
import { BALL_FLOOR } from "./rolling";

type Geo = THREE.BufferGeometry;

/** How big each friend is drawn in a ball, how far forward of its middle they stand, and how far over its lowest spot their feet rest on the round of it. */
const FITS: Record<MarbleFriendId, { scale: number; forward: number; up: number }> = {
  // Small enough to run under her batlings.
  vera: { scale: 0.79, forward: 0, up: 0.06 },
  paco: { scale: 0.86, forward: 0.24, up: 0.12 },
  posy: { scale: 0.86, forward: 0.04, up: 0.07 },
  kiri: { scale: 0.86, forward: -0.08, up: 0.07 },
  tulip: { scale: 0.86, forward: -0.06, up: 0.07 },
  wallace: { scale: 0.86, forward: -0.03, up: 0.08 },
  nina: { scale: 0.9, forward: 0.06, up: 0.06 },
};

/** How far a rider's arms are out from their sides, more than at rest. */
const ARMS_OUT = 0.3;

/** A friend in one piece, facing +z, the origin at the lowest spot of the ball they stand in. */
export function buildRider(id: MarbleFriendId): Geo {
  const model = getFriendModel(getWorld("funfair").npc(id).species);
  const { scale, forward, up } = FITS[id];
  const out = model.armRest + ARMS_OUT;
  return merge([
    model.body.clone(),
    model.eyes.clone().translate(...model.rig.eyes),
    model.arm.clone().rotateZ(-out).translate(...model.rig.armLeft),
    mirrored(model.arm).rotateZ(out).translate(...model.rig.armRight),
  ])
    .scale(scale, scale, scale)
    .translate(0, up, forward);
}

/** The perch across the top of Vera's ball: how high it is over the lowest spot, how far it reaches to either side, and how big the batlings on it are and how far apart they hang. */
const PERCH = { height: BALL.radius + 0.78 - BALL_FLOOR, reach: 0.74, thick: 0.024, scale: 0.44, apart: 0.27, back: -0.06 } as const;

/** Where along the perch so many batlings hang. */
export const batlingPlaces = (count: number): number[] => Array.from({ length: count }, (_, i) => (i - (count - 1) / 2) * PERCH.apart);

/** The perch with so many batlings hanging from it by their feet, looking out behind, the origin where a rider's is. */
export function buildPerch(count: number): Geo {
  const { height, reach, thick, scale, back } = PERCH;
  const batling = getLittleOneGeometry("batling").clone().rotateX(Math.PI).scale(scale, scale, scale);
  return merge([
    part(rod([-reach, height, back], [reach, height, back], thick, 6), WOOD.light),
    ...[-1, 1].map((side) => part(ball(0.045, 1), GOLD, { p: [side * reach, height, back] })),
    ...batlingPlaces(count).map((x) => batling.clone().translate(x, height - thick * 0.5, back)),
  ]);
}

/** How far the shapes may be from the friends as they are made, at each level of detail, nearest first: in a ball nobody is ever seen from very near. */
export const RIDER_DETAIL = [0.008, 0.022, 0.05] as const;

/** The same as `detailFor` wants them: the nearest is as good as the friend themselves. */
const ERRORS: readonly number[] = [0, ...RIDER_DETAIL.slice(1)];

/** Everybody's shapes, at every level of detail there is, nearest first: each friend, and a perch with one batling on it, with two, and so on. */
export interface RiderShapes {
  friends: Map<MarbleFriendId, Geo[]>;
  perches: Geo[][];
}

const MOST_BATLINGS = getWorld("funfair").mission.littleOnes.length;

/** The work of making everybody's shapes, a short step at a time, or just as they are made where the browser cannot make them `simpler` (see `simplifierReady`). */
export function* riderSteps(simpler: boolean): Generator<void, RiderShapes, void> {
  const shapes: RiderShapes = { friends: new Map(), perches: [] };
  function* levels(model: Geo): Generator<void, Geo[], void> {
    const joined = welded(model, ["position", "normal", "color"]);
    if (!simpler) return [joined];
    const made: Geo[] = [];
    for (const error of RIDER_DETAIL) {
      yield;
      made.push(simplified(joined, error));
    }
    return made;
  }
  for (const id of MARBLE_FRIENDS) {
    const model = buildRider(id);
    yield;
    shapes.friends.set(id, yield* levels(model));
    yield;
  }
  for (let count = 1; count <= MOST_BATLINGS; count++) {
    const model = buildPerch(count);
    yield;
    shapes.perches.push(yield* levels(model));
    yield;
  }
  return shapes;
}

/** A cabin of the wheel is smaller than a ball: so big are its riders beside what they are in one. */
const IN_A_CABIN = 0.6;
/** How a rider hops from foot to foot as they run: how high, and how far over to each side. */
const RUN = { hop: 0.05, sway: 0.07 } as const;

const turned = new THREE.Quaternion();
const euler = new THREE.Euler(0, 0, 0, "YXZ");
const spot = new THREE.Vector3();
const size = new THREE.Vector3();

/** Where a rider is drawn in a ball or a cabin whose lowest spot, or floor, is at `place`: hopping from foot to foot with every step they have made. */
export function riderIn(what: "ball" | "cabin", place: { x: number; y: number; z: number; yaw: number }, stride: number, matrix: THREE.Matrix4): THREE.Matrix4 {
  const beat = Math.sin(stride * Math.PI);
  turned.setFromEuler(euler.set(0, place.yaw, beat * RUN.sway));
  return matrix.compose(spot.set(place.x, place.y + Math.abs(beat) * RUN.hop, place.z), turned, size.setScalar(what === "ball" ? 1 : IN_A_CABIN));
}

/** Who may be drawn: a friend, or the perch with so many batlings on it. */
export type RiderKey = MarbleFriendId | number;

/** All the riders in one drawing: each frame `begin`, `show` everybody who rides, where they are, and `end`. */
export class RidersDrawn {
  readonly mesh: THREE.BatchedMesh;
  private readonly riders = new Map<RiderKey, { shapes: number[]; errors: readonly number[]; instance: number }>();
  private readonly shown = new Set<RiderKey>();
  private sight: Sight = { scale: 1, tolerance: 1 };

  constructor(shapes: RiderShapes, material: THREE.Material) {
    const all: [RiderKey, Geo[]][] = [...shapes.friends, ...shapes.perches.map((levels, i): [RiderKey, Geo[]] => [i + 1, levels])];
    const every = all.flatMap(([, levels]) => levels);
    const sum = (count: (shape: Geo) => number) => every.reduce((total, shape) => total + count(shape), 0);
    this.mesh = new THREE.BatchedMesh(all.length, sum((shape) => shape.attributes.position.count), sum((shape) => shape.index!.count), material);
    this.mesh.name = "the riders";
    // Its bounds do not follow the riders about; each of them is left out while out of sight.
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    for (const [key, levels] of all) {
      const ids = levels.map((shape) => this.mesh.addGeometry(withoutMarks(shape)));
      const instance = this.mesh.addInstance(ids[0]);
      this.mesh.setVisibleAt(instance, false);
      this.riders.set(key, { shapes: ids, errors: ERRORS.slice(0, ids.length), instance });
    }
  }

  begin(sight: Sight): void {
    this.sight = sight;
    this.shown.clear();
  }

  /** Shows a rider where `matrix` puts them, `far` metres from the camera. */
  show(key: RiderKey, matrix: THREE.Matrix4, far: number): void {
    const rider = this.riders.get(key);
    if (!rider) return;
    const shape = rider.shapes[detailFor(rider.errors, far, this.sight, this.levelOf(key))];
    if (this.mesh.getGeometryIdAt(rider.instance) !== shape) this.mesh.setGeometryIdAt(rider.instance, shape);
    this.mesh.setMatrixAt(rider.instance, matrix);
    if (!this.mesh.getVisibleAt(rider.instance)) this.mesh.setVisibleAt(rider.instance, true);
    this.shown.add(key);
  }

  /** Hides whoever was not shown since `begin`. */
  end(): void {
    for (const [key, { instance }] of this.riders) if (!this.shown.has(key) && this.mesh.getVisibleAt(instance)) this.mesh.setVisibleAt(instance, false);
    this.mesh.visible = this.shown.size > 0;
  }

  /** The level of detail a rider was last drawn at. */
  levelOf(key: RiderKey): number {
    const rider = this.riders.get(key);
    return rider ? Math.max(0, rider.shapes.indexOf(this.mesh.getGeometryIdAt(rider.instance))) : 0;
  }

  dispose(): void {
    this.mesh.dispose();
  }
}
