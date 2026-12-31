/**
 * Draws all the clouds of the last chapter: hundreds of puffs in three draws,
 * in the finer shapes the nearer they are, and one draw for each kind of face
 * that is to be seen. Whatever is out of sight is left out. No React in here.
 */
import * as THREE from "three";
import { GUEST_WORLDS, type GuestWorld } from "@/game/chapter/cast";
import type { CloudPlace } from "@/game/chapter/parade";
import { BOAT } from "@/game/chapter/sea";
import { smoothstep } from "@/game/core/math";
import type { Point3 } from "@/game/world/types";
import { newProp, propMaterial } from "../lib/materials";
import { BLANKET, FACES, GREAT_BLANKET, PUFFS_EACH, UNDER_DECK, blended, buildFace, buildPuff, buildRoll, rollsOf, type Puff } from "./clouds";
import { CLOUDS, TINTS } from "./palette";
import { CAP, buildNightcap, type CloudLook } from "./snoring";

/** A family's cloud as it is just now. */
export interface DrawnCloud extends CloudPlace, CloudLook {
  world: GuestWorld;
}

/** The great cloud, by the middle of the deck it would have. */
export interface DrawnGreat extends Point3, CloudLook {
  yaw: number;
}

/** The small puff under somebody who drifts about, by where their feet are, and how big it is, from 0 to 1. */
export interface DrawnPuff extends Point3 {
  size: number;
  world: GuestWorld;
}

export interface CloudsShown {
  clouds: readonly DrawnCloud[];
  great: DrawnGreat | null;
  puffs: readonly DrawnPuff[];
}

/**
 * Every puff is drawn in the simplest shape whose flat faces are out by no
 * more than so much of how far off it is, which is about a point and a half on
 * a phone on its side: with any more the rim of a cloud that comes down past
 * the camera has corners. And so far the faces of the middling and of the
 * simplest shape lie inside the ball they stand for, as a share of it.
 */
const OUT_BY = 0.00393;
const FLAT = { middle: 0.0284, far: 0.0659 } as const;
/** From nearer than this the great cloud is drawn in the finest shape of all: it is so big that its hem would show corners from much further off. */
const GREAT_BY = 110;
/** How far a cloud reaches from its middle, at the most: asleep, awake, the great one, and a small puff. */
const REACH = { blanket: 23, boat: 12, great: 38, small: 2 } as const;
/** A small puff: one under the feet and one on either side of it. */
const SMALL: readonly Puff[] = [
  { x: 0, y: -0.42, z: 0, sx: 1, sy: 0.5, sz: 0.9 },
  { x: 0.72, y: -0.5, z: 0.18, sx: 0.62, sy: 0.4, sz: 0.6 },
  { x: -0.7, y: -0.52, z: -0.16, sx: 0.56, sy: 0.38, sz: 0.58 },
];
/** The rolls puff up while a cloud gathers itself, in this part of the way: from then on they lie over all that hangs under the deck. */
const ROLLS = [0.45, 0.95] as const;
/** They ride a little lower as they come. */
const ROLL_RISE = 1.2;

const MOST_PUFFS = GUEST_WORLDS.length * PUFFS_EACH + GREAT_BLANKET.length + 90 * SMALL.length;
const MOST_ROLLS = GUEST_WORLDS.reduce((sum, world) => sum + rollsOf(world).length, 0);
const MOST_FACES = GUEST_WORLDS.length + 1;

/** What every cloud of the last chapter is drawn with. They are bright even on the side the sun does not reach, and at the party they melt away where one comes between the camera and Milo. */
export const cloudMaterial = newProp("clouds", { emissive: "#7f93c4", emissiveIntensity: 0.35 });

const forAll = (hexes: Readonly<Record<GuestWorld, string>>) => Object.fromEntries(GUEST_WORLDS.map((world) => [world, new THREE.Color(hexes[world])])) as Record<GuestWorld, THREE.Color>;
const TINT = forAll(TINTS);
const ASLEEP = new THREE.Color(CLOUDS.asleep);
const GREAT = new THREE.Color(CLOUDS.great);

/** Many copies of one shape, laid down anew for every picture. */
class Copies {
  readonly mesh: THREE.InstancedMesh;
  private readonly places: Float32Array;
  private readonly colors: Float32Array | null;

  constructor(name: string, geometry: THREE.BufferGeometry, material: THREE.Material, most: number, tinted: boolean) {
    this.mesh = new THREE.InstancedMesh(geometry, material, most);
    this.mesh.name = name;
    this.mesh.frustumCulled = false;
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.places = this.mesh.instanceMatrix.array as Float32Array;
    if (tinted) {
      this.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(most * 3), 3);
      this.mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
    }
    this.colors = (this.mesh.instanceColor?.array as Float32Array | undefined) ?? null;
    this.begin();
  }

  begin(): void {
    this.mesh.count = 0;
  }

  /** One more, at a place that is turned about the upright and stretched along its own axes. */
  add(x: number, y: number, z: number, sin: number, cos: number, sx: number, sy: number, sz: number, color: THREE.Color | null): void {
    const { places, colors, mesh } = this;
    const i = mesh.count * 16;
    if (i >= places.length) return;
    places[i] = cos * sx;
    places[i + 1] = 0;
    places[i + 2] = -sin * sx;
    places[i + 3] = 0;
    places[i + 4] = 0;
    places[i + 5] = sy;
    places[i + 6] = 0;
    places[i + 7] = 0;
    places[i + 8] = sin * sz;
    places[i + 9] = 0;
    places[i + 10] = cos * sz;
    places[i + 11] = 0;
    places[i + 12] = x;
    places[i + 13] = y;
    places[i + 14] = z;
    places[i + 15] = 1;
    if (colors && color) color.toArray(colors, mesh.count * 3);
    mesh.count++;
  }

  end(): void {
    const { mesh } = this;
    mesh.visible = mesh.count > 0;
    if (!mesh.visible) return;
    mesh.instanceMatrix.clearUpdateRanges();
    mesh.instanceMatrix.addUpdateRange(0, mesh.count * 16);
    mesh.instanceMatrix.needsUpdate = true;
    if (!mesh.instanceColor) return;
    mesh.instanceColor.clearUpdateRanges();
    mesh.instanceColor.addUpdateRange(0, mesh.count * 3);
    mesh.instanceColor.needsUpdate = true;
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    this.mesh.dispose();
  }
}

const frustum = new THREE.Frustum();
const lens = new THREE.Matrix4();
const ball = new THREE.Sphere();
const eye = new THREE.Vector3();
const tint = new THREE.Color();
const shape: Puff[] = BLANKET.map((puff) => ({ ...puff }));

export class CloudMeshes {
  readonly group = new THREE.Group();
  private readonly near = new Copies("near", buildPuff(3), cloudMaterial, MOST_PUFFS, true);
  private readonly middle = new Copies("middle", buildPuff(2), cloudMaterial, MOST_PUFFS, true);
  private readonly far = new Copies("far", buildPuff(1), cloudMaterial, MOST_PUFFS, true);
  /** The great one is so big that anything simpler has corners. */
  private readonly finest = new Copies("great", buildPuff(5), cloudMaterial, GREAT_BLANKET.length, true);
  private readonly rolls = new Copies("rolls", buildRoll(), cloudMaterial, MOST_ROLLS, true);
  private readonly faces = Object.fromEntries(FACES.map((face) => [face, new Copies(face, buildFace(face), propMaterial, MOST_FACES, false)])) as Record<(typeof FACES)[number], Copies>;
  private readonly cap = new THREE.Mesh(buildNightcap(), propMaterial);
  private readonly all: readonly Copies[] = [this.near, this.middle, this.far, this.finest, this.rolls, ...FACES.map((face) => this.faces[face])];

  constructor() {
    this.cap.name = "cap";
    this.cap.matrixAutoUpdate = false;
    this.cap.visible = false;
    this.group.add(...this.all.map((copies) => copies.mesh), this.cap);
    for (const copies of this.all) copies.end();
  }

  /** Everything as it is now, for whoever looks from where the camera is. */
  draw({ clouds, great, puffs }: CloudsShown, camera: THREE.Camera): void {
    frustum.setFromProjectionMatrix(lens.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    eye.setFromMatrixPosition(camera.matrixWorld);
    for (const copies of this.all) copies.begin();
    for (const cloud of clouds) {
      const reach = REACH.blanket + (REACH.boat - REACH.blanket) * cloud.boat;
      if (!sees(cloud, reach)) continue;
      const share = Math.max(0, Math.min(1, cloud.awake));
      tint.copy(ASLEEP).lerp(TINT[cloud.world], share);
      this.cloud(cloud, blended(cloud.world, cloud.boat, shape), cloud.boat, tint);
      this.rows(cloud, tint);
    }
    this.cap.visible = great !== null && sees(great, REACH.great);
    if (great && this.cap.visible) {
      tint.copy(ASLEEP).lerp(GREAT, great.awake);
      this.cloud(great, GREAT_BLANKET, 0, tint, nearerThan(GREAT_BY + ball.radius) ? this.finest : this.far);
      this.wear(great);
    }
    for (const { x, y, z, size, world } of puffs) {
      if (size <= 0.01) continue;
      ball.center.set(x, y, z);
      ball.radius = REACH.small;
      if (!frustum.intersectsSphere(ball)) continue;
      const into = this.shapeFor(x, y, z, SMALL[0].sx * size);
      for (const puff of SMALL) into.add(x + puff.x * size, y + puff.y * size, z + puff.z * size, 0, 1, puff.sx * size, puff.sy * size, puff.sz * size, TINT[world]);
    }
    for (const copies of this.all) copies.end();
  }

  /** The shape for a puff at a place that is so big, as whoever looks sees it from there. */
  private shapeFor(x: number, y: number, z: number, size: number): Copies {
    const lets = (OUT_BY * Math.hypot(x - eye.x, y - eye.y, z - eye.z)) / size;
    return FLAT.far <= lets ? this.far : FLAT.middle <= lets ? this.middle : this.near;
  }

  /** The puffs of one cloud, each in a shape of its own or all of them in `one`, and its face. `boat` is how far it is one that carries somebody. */
  private cloud(at: Point3 & CloudLook & { yaw: number }, puffs: readonly Puff[], boat: number, color: THREE.Color, one: Copies | null = null): void {
    const [sin, cos] = [Math.sin(at.yaw), Math.cos(at.yaw)];
    const { tall, wide } = at;
    // From where it is stretched: the water it lies on, or its own deck.
    const from = -BOAT.deck * (1 - boat);
    // From above and from in front nothing is to be seen of what the rolls lie over.
    const hidden = boat >= ROLLS[1] && eye.y > at.y && (eye.x - at.x) * sin + (eye.z - at.z) * cos > 0;
    puffs.forEach(({ x, y, z, sx, sy, sz }, i) => {
      const [px, py, pz] = [x * wide, from + (y - from) * tall, z * wide];
      const [wx, wy, wz] = [at.x + px * cos + pz * sin, at.y + py, at.z - px * sin + pz * cos];
      // One that comes down close by the camera is half outside the picture. (The one with the face is drawn with it, always.)
      if (i > 0 && one === null && !isInPicture(wx, wy, wz, sin, cos, sx * wide, sy * tall, sz * wide)) return;
      const into = one ?? (hidden && i >= UNDER_DECK ? this.far : this.shapeFor(wx, wy, wz, Math.max(sx, sy, sz)));
      into.add(wx, wy, wz, sin, cos, sx * wide, sy * tall, sz * wide, color);
      if (i === 0) this.faces[at.face].add(wx, wy, wz, sin, cos, sx * wide, sy * tall, sz * wide, null);
    });
  }

  private rows(cloud: DrawnCloud, color: THREE.Color): void {
    const grown = smoothstep(ROLLS[0], ROLLS[1], cloud.boat);
    if (grown <= 0) return;
    const [sin, cos] = [Math.sin(cloud.yaw), Math.cos(cloud.yaw)];
    for (const { x, y, z, sx, sy, sz } of rollsOf(cloud.world)) {
      const [wx, wy, wz] = [cloud.x + x * cos + z * sin, cloud.y + y - ROLL_RISE * (1 - grown), cloud.z - x * sin + z * cos];
      if (isInPicture(wx, wy, wz, sin, cos, sx * grown, sy * grown, sz * grown)) this.rolls.add(wx, wy, wz, sin, cos, sx * grown, sy * grown, sz * grown, color);
    }
  }

  /** The nightcap goes with the head it is on. */
  private wear(at: DrawnGreat): void {
    const [sin, cos] = [Math.sin(at.yaw), Math.cos(at.yaw)];
    const [x, y, z] = [CAP.x * at.wide, -BOAT.deck + (CAP.y + BOAT.deck) * at.tall, CAP.z * at.wide];
    this.cap.matrix.makeRotationY(at.yaw);
    this.cap.matrix.setPosition(at.x + x * cos + z * sin, at.y + y, at.z - x * sin + z * cos);
    this.cap.matrixWorldNeedsUpdate = true;
  }

  dispose(): void {
    for (const copies of this.all) copies.dispose();
    this.cap.geometry.dispose();
  }
}

/** Whether the ball that was looked at last is so near to whoever looks. */
const nearerThan = (far: number): boolean => eye.distanceToSquared(ball.center) < far * far;

/** Whether anything of one puff or one roll of a cloud can be seen: they are flat, so that much less of them reaches up and down than to the sides. */
function isInPicture(x: number, y: number, z: number, sin: number, cos: number, sx: number, sy: number, sz: number): boolean {
  for (const { normal, constant } of frustum.planes) {
    const across = (normal.x * cos - normal.z * sin) * sx;
    const along = (normal.x * sin + normal.z * cos) * sz;
    if (normal.x * x + normal.y * y + normal.z * z + constant < -Math.hypot(across, normal.y * sy, along)) return false;
  }
  return true;
}

/** Whether anything within so many metres of a cloud's middle can be seen. It leaves the ball it has looked at for whoever asks how far off that is. */
function sees({ x, y, z }: Point3, reach: number): boolean {
  ball.center.set(x, y, z);
  ball.radius = reach;
  return frustum.intersectsSphere(ball);
}
