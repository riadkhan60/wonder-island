/**
 * Pumpkins. Maple Meadow is full of them: little ones in the grass, giant ones
 * in Rosie's patch, the one Milo lives in, and the numbered ones of Rosie's
 * game. They are all the same ribbed shape, made here.
 */
import * as THREE from "three";
import { mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import { at, cylinder, paint, paintGradient } from "./geometry";

export interface PumpkinShape {
  /** Half the width, measured to the top of a rib. */
  radius: number;
  /** Height as a share of the width: 1 is as tall as it is wide, 0.75 is low and plump. */
  squash: number;
  ribs: number;
  /** How deep the creases between the ribs are, as a share of the radius. */
  crease?: number;
  /**
   * Faces around each rib, and rings from top to bottom. An odd number of
   * faces is rounded up, so that an edge runs along the bottom of every
   * crease. Keep the faces all the way round (ribs x aroundPerRib) a multiple
   * of four and the rings even, and a rib faces exactly forward at the
   * pumpkin's widest.
   */
  aroundPerRib?: number;
  rings?: number;
}

/** A pumpkin is flatter on top and underneath than a ball. */
const FLATNESS = 0.8;
/** How deep the hollow for the stalk is, as a share of half the height. */
const DIMPLE = 0.14;
const DIMPLE_WIDTH = 0.3;

export function pumpkinHeight({ radius, squash }: PumpkinShape): number {
  return 2 * radius * squash;
}

/** How far the top of a rib is from the middle at a height above the ground. 0 above and below the pumpkin. */
export function pumpkinRadiusAt(shape: PumpkinShape, y: number): number {
  const half = pumpkinHeight(shape) / 2;
  const t = y / half - 1;
  if (t <= -1 || t >= 1) return 0;
  const c = Math.sign(t) * Math.abs(t) ** (1 / FLATNESS);
  return shape.radius * Math.sqrt(1 - c * c);
}

/**
 * How high the skin on top of the pumpkin is at a distance from its middle,
 * along the top of a rib. Beyond its widest there is no top, and the answer is
 * the height of the widest part.
 */
export function pumpkinTopAt(shape: PumpkinShape, away: number): number {
  const half = pumpkinHeight(shape) / 2;
  const flat = Math.min(1, Math.abs(away) / shape.radius);
  const c = Math.sqrt(1 - flat * flat);
  return half * (1 + c ** FLATNESS - (c > 0 ? DIMPLE * Math.exp(-((flat / DIMPLE_WIDTH) ** 2)) : 0));
}

/** How high the bottom of the hollow on top is: where the stalk grows from. */
export function pumpkinCrown(shape: PumpkinShape): number {
  return pumpkinTopAt(shape, 0);
}

/**
 * How deep in a crease a point of the skin is: 0 on top of a rib, 1 at the
 * bottom of a crease. `flat` is how far out the point is, as a share of the
 * radius: the creases run out towards the stalk and underneath.
 */
function creaseDepth(ribs: number, x: number, z: number, flat: number): number {
  // Around the pumpkin, measured from straight ahead.
  const rib = Math.abs(Math.cos((ribs * Math.atan2(x, z)) / 2));
  return (1 - rib ** 0.7) * Math.min(1, flat * 1.6);
}

/** The ribbed body of a pumpkin. It sits on y = 0 and a rib faces +z. Not painted yet. */
export function pumpkinBody(shape: PumpkinShape): THREE.BufferGeometry {
  const { radius, ribs, crease = 0.1, aroundPerRib = 2, rings = 6 } = shape;
  const half = pumpkinHeight(shape) / 2;
  const raw = new THREE.SphereGeometry(1, ribs * (aroundPerRib + (aroundPerRib % 2)), rings);
  raw.deleteAttribute("uv");
  raw.deleteAttribute("normal");
  // One skin all the way round, so the light runs smoothly over the seam.
  const geometry = mergeVertices(raw, 1e-4);
  const positions = geometry.attributes.position;
  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i);
    const c = positions.getY(i);
    const z = positions.getZ(i);
    const flat = Math.hypot(x, z);
    const out = 1 - crease * creaseDepth(ribs, x, z, flat);
    let y = half * (1 + Math.sign(c) * Math.abs(c) ** FLATNESS);
    if (c > 0) y -= half * DIMPLE * Math.exp(-((flat / DIMPLE_WIDTH) ** 2));
    positions.setXYZ(i, x * out * radius, y, z * out * radius);
  }
  geometry.computeVertexNormals();
  return geometry;
}

/**
 * Darkens the paint of a pumpkin's body along its creases, by `amount` of its
 * colour at the bottom of a crease: seen from above, that is what shows the ribs.
 */
export function shadeCreases(body: THREE.BufferGeometry, shape: PumpkinShape, amount: number): THREE.BufferGeometry {
  const positions = body.attributes.position;
  const colors = body.attributes.color;
  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i);
    const z = positions.getZ(i);
    const light = 1 - amount * creaseDepth(shape.ribs, x, z, Math.hypot(x, z) / shape.radius);
    colors.setXYZ(i, colors.getX(i) * light, colors.getY(i) * light, colors.getZ(i) * light);
  }
  return body;
}

export interface PumpkinPaint {
  /** The body is shaded from its foot to its top. */
  bottom: THREE.ColorRepresentation;
  top: THREE.ColorRepresentation;
  /** How much darker the skin is at the bottom of a crease: 0.2 is a fifth darker. Left out, the creases are not painted. */
  creaseShade?: number;
  /** 1 when the body is painted in greys and takes its colour from its instance. */
  tint?: number;
  stalk: THREE.ColorRepresentation;
}

/** A whole pumpkin, painted: the body first, then its short crooked stalk. */
export function pumpkinParts(shape: PumpkinShape, colors: PumpkinPaint): THREE.BufferGeometry[] {
  const r = shape.radius;
  const crown = pumpkinCrown(shape);
  const body = paintGradient(pumpkinBody(shape), colors.bottom, colors.top, colors.tint ?? 0);
  return [
    colors.creaseShade ? shadeCreases(body, shape, colors.creaseShade) : body,
    paint(at(cylinder(0.075 * r, 0.12 * r, 0.3 * r, 6), { p: [0.01 * r, crown + 0.12 * r, 0], r: [0, 0, -0.12] }), colors.stalk),
    paint(at(cylinder(0.06 * r, 0.075 * r, 0.2 * r, 6), { p: [0.07 * r, crown + 0.33 * r, 0], r: [0, 0, -0.55] }), colors.stalk),
  ];
}
