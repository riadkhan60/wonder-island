/**
 * The eyelids of whoever is asleep in a crowd. Only a friend near by has eyes
 * that can be shut: from further off they are part of the face, and the little
 * ones, the ponies and the racers have theirs painted on. So a lid in the
 * colour of their face goes down over each eye, with a dark line of lashes
 * along its edge. All of them are drawn in one go. No React in here.
 */
import * as THREE from "three";
import { merge, paint, type Vec3 } from "../lib/geometry";
import { propMaterial } from "../lib/materials";
import { MILO } from "../lib/palette";
import type { Look } from "./everybody";

/** Where somebody's eyes are, how big, and what colour their face is round them. */
export interface Shut {
  /** The middle of the eye on their +x side; the other is its mirror image. */
  at: Vec3;
  /** How far round to that side it looks: a pony's eyes are at the sides of its head. */
  yaw: number;
  /** How wide, how high and how deep an eye is, as it looks. */
  size: Vec3;
  colour: THREE.Color;
}

/** What eyes are painted with that are part of a face: everybody's, and the ponies', who have some white round theirs, no further from the middle than so many times as the dark of the eye goes. */
const DARK = [MILO.eye, "#2b2430"].map((hex) => new THREE.Color(hex));
const WHITE = [new THREE.Color("#fffdf8")];
const ROUND = 1.7;

/** An eye has a bright spot, which stands out in front of it: a lid goes at least so far out for it, as a share of how wide the eye is. */
const DEEP = 0.95;
/** Where their face is looked at for its colour, in eyes from the middle of the eye: at its sides and over it, for under it are their pink cheeks. Whatever is further before it than this is a beak, a horn or the brim of a hat; and colours that are no further apart are the same one, in a lighter or a darker shade. */
const SPOTS = [-10, 15, 40, 65, 90, 115, 140, 165, 190].map((degrees) => [0.74 * Math.cos((degrees * Math.PI) / 180), 0.74 * Math.sin((degrees * Math.PI) / 180)] as const);
const BEFORE = 0.8;
const ALIKE = 0.12;
/** An eye that is flat looks across that, and one that is as thick as this, as a share of how wide it is, is as good as round and looks ahead. */
const FLAT = 0.8;

/** How far round to the side an eye looks. */
function facing(eye: readonly THREE.Vector3[]): number {
  const middle = eye.reduce((sum, p) => sum.add(p), new THREE.Vector3()).divideScalar(eye.length);
  let [xx, zz, xz] = [0, 0, 0];
  for (const p of eye) {
    const [x, z] = [p.x - middle.x, p.z - middle.z];
    xx += x * x;
    zz += z * z;
    xz += x * z;
  }
  const [half, apart] = [(xx + zz) / 2, Math.sqrt(((xx - zz) / 2) ** 2 + xz * xz)];
  if (half - apart > FLAT * FLAT * (half + apart)) return 0;
  const along = Math.atan2(2 * xz, xx - zz) / 2;
  // Out and ahead, and not back into the head.
  const side = Math.cos(along) - Math.sin(along) > 0 ? 1 : -1;
  return Math.atan2(-side * Math.sin(along), side * Math.cos(along));
}

/** Finds the eyes of somebody and the colour of their face; null for the dragonflies, who stay on their wings and never sleep. */
export function lidsOf({ body, eyes, limbs }: Look): Shut | null {
  if (limbs.some(({ kind }) => kind === "wing")) return null;
  const { position, color } = body.attributes;
  const isPainted = (i: number, colours: readonly THREE.Color[]) => colours.some(({ r, g, b }) => Math.abs(r - color.getX(i)) + Math.abs(g - color.getY(i)) + Math.abs(b - color.getZ(i)) < 0.01);

  /** The corners of the eye on their +x side. */
  const eye: THREE.Vector3[] = [];
  if (eyes) {
    const own = eyes.shape.attributes.position;
    const moved = new THREE.Vector3(...eyes.at);
    for (let i = 0; i < own.count; i++) if (own.getX(i) > 0) eye.push(new THREE.Vector3().fromBufferAttribute(own, i).add(moved));
  } else {
    for (let i = 0; i < position.count; i++) if (position.getX(i) > 0 && isPainted(i, DARK)) eye.push(new THREE.Vector3().fromBufferAttribute(position, i));
    const { center, radius } = new THREE.Box3().setFromPoints(eye).getBoundingSphere(new THREE.Sphere());
    const point = new THREE.Vector3();
    for (let i = 0; i < position.count; i++) {
      if (!isPainted(i, WHITE) || point.fromBufferAttribute(position, i).distanceTo(center) > ROUND * radius) continue;
      eye.push(point.clone());
    }
  }

  const yaw = eyes ? 0 : facing(eye);
  const [turned, back] = [new THREE.Matrix4().makeRotationY(yaw), new THREE.Matrix4().makeRotationY(-yaw)];
  const box = new THREE.Box3().setFromPoints(eye.map((p) => p.applyMatrix4(back)));
  const [middle, size] = [box.getCenter(new THREE.Vector3()), box.getSize(new THREE.Vector3())];
  size.z = Math.max(size.z, DEEP * size.x);
  // What is round fits in as it is, and an oval of a few corners needs a little more room.
  const fits = Math.max(...eye.map((p) => Math.hypot((p.x - middle.x) / size.x, (p.y - middle.y) / size.y))) / 0.5;
  size.x *= fits;
  size.y *= fits;

  // To where the eye is 1 wide, high and deep, with its middle on the origin.
  const colour = roundIt(body, new THREE.Matrix4().makeScale(1 / size.x, 1 / size.y, 1 / size.z).multiply(new THREE.Matrix4().makeTranslation(-middle.x, -middle.y, -middle.z)).multiply(back));
  const { x, y, z } = middle.applyMatrix4(turned);
  return { at: [x, y, z], yaw, size: [size.x, size.y, size.z], colour };
}

/** The colour of a face that is seen most of round the eye by whoever looks at it from in front. `inEyes` is measured in eyes, from the middle of it. */
function roundIt({ attributes: { position, color }, index }: THREE.BufferGeometry, inEyes: THREE.Matrix4): THREE.Color {
  const seen = SPOTS.map(([x, y]) => ({ x, y, z: -Infinity, colour: new THREE.Color() }));
  const [a, b, c] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const count = index ? index.count : position.count;
  for (let i = 0; i + 2 < count; i += 3) {
    const whose = index ? index.getX(i) : i;
    a.fromBufferAttribute(position, whose).applyMatrix4(inEyes);
    b.fromBufferAttribute(position, index ? index.getX(i + 1) : i + 1).applyMatrix4(inEyes);
    c.fromBufferAttribute(position, index ? index.getX(i + 2) : i + 2).applyMatrix4(inEyes);
    if (Math.max(a.x, b.x, c.x) < -1 || Math.min(a.x, b.x, c.x) > 1 || Math.max(a.y, b.y, c.y) < -1 || Math.min(a.y, b.y, c.y) > 1) continue;
    const twice = (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
    if (Math.abs(twice) < 1e-9) continue;
    for (const spot of seen) {
      const v = ((spot.x - a.x) * (c.y - a.y) - (spot.y - a.y) * (c.x - a.x)) / twice;
      const w = ((b.x - a.x) * (spot.y - a.y) - (b.y - a.y) * (spot.x - a.x)) / twice;
      if (v < 0 || w < 0 || v + w > 1) continue;
      const z = a.z + v * (b.z - a.z) + w * (c.z - a.z);
      if (z <= spot.z || z > BEFORE) continue;
      spot.z = z;
      spot.colour.setRGB(color.getX(whose), color.getY(whose), color.getZ(whose));
    }
  }
  const votes = seen.map(({ colour: { r, g, b } }) => seen.filter(({ colour }) => Math.abs(colour.r - r) + Math.abs(colour.g - g) + Math.abs(colour.b - b) < ALIKE).length);
  return seen[votes.indexOf(Math.max(...votes))].colour;
}

/** How big a lid is for an eye that is 1 wide, high and deep: half of it, and in how many pieces it goes round. */
const LID = { half: 0.66, round: 8, rings: [0.9, 1.95] } as const;
/** The line of lashes on it: half as long as this, its ends so high and its middle so much lower, half as thick as this, and so far before the lid. */
const LASHES = { long: 0.4, ends: -0.1, bows: 0.2, thick: 0.085, before: 0.035, pieces: 4 } as const;

/** One lid: the front half of a ball, and the line. White takes the colour of whoever wears it. */
function buildLid(): THREE.BufferGeometry {
  const { half, round, rings } = LID;
  const on = (down: number, k: number): Vec3 => {
    const turn = (k / round) * Math.PI * 2;
    return [half * Math.sin(down) * Math.cos(turn), half * Math.sin(down) * Math.sin(turn), half * Math.cos(down)];
  };
  const [points, normals]: [number[], number[]] = [[], []];
  const corner = (p: Vec3) => {
    points.push(...p);
    normals.push(...p.map((n) => n / half));
  };
  for (let k = 0; k < round; k++) {
    const [a, b, c, d] = [on(rings[0], k), on(rings[0], k + 1), on(rings[1], k), on(rings[1], k + 1)];
    for (const p of [on(0, 0), a, b, a, c, d, a, d, b]) corner(p);
  }
  const { long, ends, bows, thick, before, pieces } = LASHES;
  const line = (i: number, up: number): Vec3 => {
    const u = (i / pieces) * 2 - 1;
    const [x, y] = [long * u, ends - bows * (1 - u * u) + up * thick * (1 - 0.5 * u * u)];
    return [x, y, half * Math.sqrt(1 - (x * x + y * y) / (half * half)) + before];
  };
  const [lash, lit]: [number[], number[]] = [[], []];
  for (let i = 0; i < pieces; i++)
    for (const p of [line(i, 1), line(i, -1), line(i + 1, -1), line(i, 1), line(i + 1, -1), line(i + 1, 1)]) {
      lash.push(...p);
      lit.push(0, 0, 1);
    }
  const shape = (at: number[], looks: number[]) =>
    new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(at, 3)).setAttribute("normal", new THREE.Float32BufferAttribute(looks, 3));
  return merge([paint(shape(points, normals), "#ffffff"), paint(shape(lash, lit), MILO.eye)]);
}

const lid = new THREE.Matrix4();
const goes = new THREE.Matrix4();
const big = new THREE.Vector3();

export class Lids {
  readonly mesh: THREE.InstancedMesh;
  private count = 0;

  /** Room for so many of them. */
  constructor(private readonly most: number) {
    this.mesh = new THREE.InstancedMesh(buildLid(), propMaterial, most);
    this.mesh.name = "closed eyelids";
    this.mesh.frustumCulled = false;
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(most * 3), 3).setUsage(THREE.DynamicDrawUsage);
    this.mesh.count = 0;
  }

  /** Starts a picture, with nobody asleep yet. */
  begin(): void {
    this.count = 0;
  }

  /** Puts a lid over each eye of somebody whom `at` has where they lie, so far down from 0 to 1. */
  put(at: THREE.Matrix4, { at: [x, y, z], yaw, size: [wide, high, deep], colour }: Shut, shut: number): void {
    if (shut <= 0 || this.count + 2 > this.most) return;
    for (const side of [1, -1]) {
      // Its upper edge stays where it is.
      lid.makeRotationY(side * yaw).scale(big.set(wide, high * shut, deep)).setPosition(side * x, y + high * LID.half * (1 - shut), z);
      this.mesh.setColorAt(this.count, colour);
      this.mesh.setMatrixAt(this.count++, goes.multiplyMatrices(at, lid));
    }
  }

  /** Ends it. */
  end(): void {
    const { mesh, count } = this;
    mesh.count = count;
    if (count === 0) return;
    mesh.instanceMatrix.needsUpdate = true;
    mesh.instanceColor!.needsUpdate = true;
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    this.mesh.dispose();
  }
}
