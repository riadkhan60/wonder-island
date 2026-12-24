/**
 * Whole families of the last chapter, each drawn in one go: an island's
 * friends, guests and little ones in one batch, with everybody's body, eyes,
 * arms and wings in it at every level of detail. They are made a short step at
 * a time, so that the game never stops for it, one island after another.
 *
 * Two hundred animals in one picture are more than a phone can draw as finely
 * as it draws three. `CrowdDetail` picks a simpler shape for whoever is
 * further off, and simpler ones for all of them together where they would
 * still be too much.
 */
import * as THREE from "three";
import { EXTRAS, HOSTS, isGuestWorld, passengersOf, type Passenger } from "@/game/chapter/cast";
import type { WorldId } from "@/game/world/types";
import { FAR_DETAIL, type Cast } from "../characters/farShapes";
import { detailFor, type Sight } from "../lib/detail";
import { limbAt, lookKey, lookOf, shapeSteps, type Moves, type Shapes } from "./everybody";

/** Who is drawn together: everybody of an island. Lola's six lambs are with the mountain's. */
export function membersOf(world: WorldId): readonly Passenger[] {
  if (!isGuestWorld(world)) return HOSTS;
  const lambs = EXTRAS.filter((one) => one.world === world);
  return lambs.length > 0 ? [...passengersOf(world), ...lambs] : passengersOf(world);
}

/** How somebody holds themselves in one picture. */
export interface Pose extends Moves {
  /** How far their eyes are open, from 0 to 1. */
  eyes: number;
}
export const AT_REST: Readonly<Pose> = { lift: 0, beat: 0, eyes: 1 };

/** Somebody in a batch: the instance of each piece of them, and the shape it has at every level. */
interface Member {
  shapes: Shapes;
  /** The body first, then the eyes, if they have their own, and then the limbs. */
  pieces: { instance: number; levels: readonly number[] }[];
  weights: readonly number[];
  level: number;
  shown: boolean;
}

const step = new THREE.Matrix4();
const place = new THREE.Matrix4();

export class Family {
  /** How many triangles are drawn of all of them in this picture. */
  triangles = 0;
  private readonly asShown: number[] = [];

  constructor(
    readonly world: WorldId,
    readonly mesh: THREE.BatchedMesh,
    private readonly members: ReadonlyMap<string, Member>,
  ) {
    // A shadow shows nothing that the simplest shape lacks: the sun sees everybody in that, and the camera as they are shown.
    mesh.onBeforeShadow = (...sun) => {
      this.shapeEach(({ instance, levels }) => {
        this.asShown[instance] = mesh.getGeometryIdAt(instance);
        return levels[levels.length - 1];
      });
      THREE.BatchedMesh.prototype.onBeforeShadow.apply(mesh, sun);
      this.shapeEach(({ instance }) => this.asShown[instance]);
    };
  }

  /** Starts a picture, with nobody shown yet. */
  begin(): void {
    this.triangles = 0;
    for (const member of this.members.values()) member.shown = false;
  }

  /** Shows somebody of this family where `at` puts their feet, with the shape for `level`. */
  show(id: string, at: THREE.Matrix4, level: number, pose: Pose): void {
    const member = this.of(id);
    const { shapes, pieces, weights } = member;
    const { eyes, limbs } = shapes.look;
    member.shown = true;
    member.level = Math.min(level, weights.length - 1);
    this.triangles += weights[member.level];
    let i = 0;
    this.put(pieces[i++], at, member.level);
    if (eyes) {
      const piece = pieces[i++];
      // From further off they are in the face.
      if (member.level === 0) this.put(piece, place.makeTranslation(...eyes.at).multiply(step.makeScale(1, pose.eyes, 1)).premultiply(at), 0);
      else this.mesh.setVisibleAt(piece.instance, false);
    }
    for (const limb of limbs) this.put(pieces[i++], limbAt(limb, pose, place).premultiply(at), member.level);
  }

  /** Ends a picture: whoever was not shown in it is not to be seen. */
  end(): void {
    for (const { shown, pieces } of this.members.values()) if (!shown) for (const { instance } of pieces) this.mesh.setVisibleAt(instance, false);
  }

  /** How many triangles somebody has at each level. */
  weights(id: string): readonly number[] {
    return this.of(id).weights;
  }

  levelOf(id: string): number {
    return this.of(id).level;
  }

  castShadows(cast: boolean): void {
    this.mesh.castShadow = cast;
  }

  dispose(): void {
    this.mesh.dispose();
  }

  private of(id: string): Member {
    const member = this.members.get(id);
    if (!member) throw new Error(`There is no ${id} in the family from ${this.world}`);
    return member;
  }

  private put({ instance, levels }: Member["pieces"][number], at: THREE.Matrix4, level: number): void {
    const shape = levels[Math.min(level, levels.length - 1)];
    if (this.mesh.getGeometryIdAt(instance) !== shape) this.mesh.setGeometryIdAt(instance, shape);
    this.mesh.setMatrixAt(instance, at);
    this.mesh.setVisibleAt(instance, true);
  }

  private shapeEach(pick: (piece: Member["pieces"][number]) => number): void {
    for (const { pieces } of this.members.values()) for (const piece of pieces) this.mesh.setGeometryIdAt(piece.instance, pick(piece));
  }
}

const triangles = (shape: THREE.BufferGeometry): number => shape.index!.count / 3;

/** Makes a family, a short step at a time: everybody's shapes, only as they are where the browser cannot make them `simpler`, and then the batch. Wait for `simplifierReady` first. */
export function* familySteps(world: WorldId, simpler: boolean, material: THREE.Material): Generator<void, Family, void> {
  const members = membersOf(world);
  const looks = new Map<string, Shapes>();
  // One of everybody who is alike.
  for (const [key, who] of new Map(members.map((one) => [lookKey(one), one]))) {
    const look = lookOf(who);
    yield;
    looks.set(key, yield* shapeSteps(look, simpler));
    yield;
  }

  const all = [...looks.values()].flatMap(({ body, eyes, limbs }) => [...body, ...(eyes ? [eyes] : []), ...limbs.flat()]);
  const pieces = members.reduce((sum, who) => {
    const { eyes, limbs } = looks.get(lookKey(who))!;
    return sum + 1 + (eyes ? 1 : 0) + limbs.length;
  }, 0);
  const sum = (count: (shape: THREE.BufferGeometry) => number) => all.reduce((total, shape) => total + count(shape), 0);
  const mesh = new THREE.BatchedMesh(pieces, sum((shape) => shape.attributes.position.count), sum((shape) => shape.index!.count), material);
  mesh.name = `everybody from ${world}`;
  // Its bounds do not follow them about: whether they are in sight is for whoever shows them.
  mesh.frustumCulled = false;
  // Nobody of a family is ever far in front of the others.
  mesh.sortObjects = false;
  yield;

  const ids = new Map<THREE.BufferGeometry, number>();
  for (const shape of all) {
    ids.set(shape, mesh.addGeometry(shape));
    yield;
  }
  const drawn = new Map<string, Member>();
  for (const who of members) {
    const shapes = looks.get(lookKey(who))!;
    const { body, eyes, limbs } = shapes;
    const weights = body.map((shape, level) => triangles(shape) + (level === 0 && eyes ? triangles(eyes) : 0) + limbs.reduce((sum, limb) => sum + triangles(limb[Math.min(level, limb.length - 1)]), 0));
    const each = [body, ...(eyes ? [[eyes]] : []), ...limbs].map((levels) => {
      const shape = levels.map((one) => ids.get(one)!);
      const instance = mesh.addInstance(shape[0]);
      mesh.setVisibleAt(instance, false);
      return { instance, levels: shape };
    });
    drawn.set(who.id, { shapes, pieces: each, weights, level: 0, shown: false });
  }
  return new Family(world, mesh, drawn);
}

// ---------------------------------------------------------------------------
// How simply they are drawn
// ---------------------------------------------------------------------------

/** Somebody in a picture: how far off, how many triangles they have at every level, and the level they are drawn at, which is changed. */
export interface Onlooker {
  cast: Cast;
  distance: number;
  level: number;
  weights: readonly number[];
}

/** So many triangles of the whole crowd there are in one picture at the most. The rest of the picture has as many again. */
export const CROWD_DETAIL = { most: 170_000 } as const;
/** How much simpler they go at a time where they are too much. */
const COARSER = 1.25;

/** Everybody's level of detail, from picture to picture. */
export class CrowdDetail {
  /** How much more than usual a shape may be out by, because there are so many. */
  private more = 1;

  /** Picks the level for each of the crowd: by how far off they are, and then simpler ones till there are no more than `most` triangles. */
  pick(crowd: readonly Onlooker[], sight: Sight, most: number): void {
    // As fine as it can be: a step back whenever there is room for it. Whoever has just gone simpler stays so for a while, which keeps all of them from flickering.
    while (this.more > 1 && this.weigh(crowd, sight, this.more / COARSER) <= most) this.more /= COARSER;
    // The simplest shape of the nearest is there long before this.
    while (this.more < 1e4 && this.weigh(crowd, sight, this.more) > most) this.more *= COARSER;
    for (const one of crowd) one.level = this.levelOf(one, sight, this.more);
  }

  private weigh(crowd: readonly Onlooker[], sight: Sight, more: number): number {
    return crowd.reduce((sum, one) => sum + one.weights[this.levelOf(one, sight, more)], 0);
  }

  private levelOf({ cast, distance, level, weights }: Onlooker, sight: Sight, more: number): number {
    return detailFor(FAR_DETAIL[cast].slice(0, weights.length), distance, { scale: sight.scale, tolerance: sight.tolerance * more }, level);
  }
}
