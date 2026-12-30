/**
 * Eggs: the stretched balls that most of the animals are put together from,
 * what is painted on them, such as a pale tummy, and what looks out of them,
 * such as a muzzle or a cheek. Two balls of flat triangles pushed into each
 * other meet in a jagged line, like torn paper; everything here ends in a
 * smooth one.
 */
import * as THREE from "three";
import { at, ball, paint, turnTo, type Vec3 } from "../lib/geometry";

/** A stretched ball, by its middle and how far it reaches along each axis. */
export interface Egg {
  centre: Vec3;
  radii: Vec3;
}

/** An egg as it is drawn: a ball of flat triangles. */
export function egg({ centre, radii }: Egg, detail = 3): THREE.BufferGeometry {
  return at(ball(1, detail), { p: centre, s: radii });
}

/** A place on the skin of an egg: `round` turns from its front towards +x, and `up` climbs from its middle. */
export type Place = readonly [round: number, up: number];

/** The point of an egg's skin in the direction of `d`, and the way the skin faces there. */
export function towards({ centre, radii }: Egg, d: THREE.Vector3): { p: THREE.Vector3; n: THREE.Vector3 } {
  const u = d.clone().normalize();
  return {
    p: new THREE.Vector3(centre[0] + radii[0] * u.x, centre[1] + radii[1] * u.y, centre[2] + radii[2] * u.z),
    n: new THREE.Vector3(u.x / radii[0], u.y / radii[1], u.z / radii[2]).normalize(),
  };
}

/** The point of an egg's skin at a place on it, and the way the skin faces there. */
export const onEgg = (on: Egg, [round, up]: Place) => towards(on, new THREE.Vector3(Math.cos(up) * Math.sin(round), Math.sin(up), Math.cos(up) * Math.cos(round)));

/** How far forward the skin of an egg is at (x, y). */
export function skinZ({ centre, radii }: Egg, x: number, y: number): number {
  return centre[2] + radii[2] * Math.sqrt(Math.max(0, 1 - ((x - centre[0]) / radii[0]) ** 2 - ((y - centre[1]) / radii[1]) ** 2));
}

/** Where on an egg the point of its front at (x, y) is. */
export function placeAt({ centre, radii }: Egg, x: number, y: number): Place {
  const up = Math.asin(Math.max(-1, Math.min(1, (y - centre[1]) / radii[1])));
  return [Math.asin(Math.max(-1, Math.min(1, (x - centre[0]) / (radii[0] * Math.cos(up))))), up];
}

/** How far in towards the middle of the body a hem ends, as a share of the way: well inside a body that is drawn with flat sides, however thin it is. */
const HEM = 0.06;

/** The inner end of a hem under a point of the skin of an egg. */
const underSkin = ({ centre }: Egg, skin: THREE.Vector3) => skin.clone().lerp(new THREE.Vector3(...centre), HEM);

export interface PatchLook {
  /** How far it is turned on the skin, towards +x at its foot. */
  spin?: number;
  /** How far it stands out from the skin, in metres. */
  proud?: number;
  sides?: number;
  rings?: number;
  /** Whether its edge goes on down into the body, so that nobody looks in under it from beside it. */
  hem?: boolean;
}

/**
 * A round patch lying on an egg, reaching `wide` and `high` metres from a
 * place on it: a pale tummy, a cheek, the dark round a panda's eye. Its edge
 * is smooth however few corners the egg has, and it is lit as the skin is.
 */
export function patch(on: Egg, [round, up]: Place, wide: number, high: number, color: string, { spin = 0, proud = 0.007, sides = 10, rings = 1, hem = true }: PatchLook = {}): THREE.BufferGeometry {
  const { radii } = on;
  const level = Math.hypot(radii[0] * Math.cos(round), radii[2] * Math.sin(round));
  const positions: number[] = [];
  const normals: number[] = [];
  const put = (place: Place, under = false) => {
    const { p, n } = onEgg(on, place);
    const { x, y, z } = under ? underSkin(on, p) : p.addScaledVector(n, proud);
    positions.push(x, y, z);
    normals.push(n.x, n.y, n.z);
  };
  put([round, up]);
  const last = hem ? rings + 1 : rings;
  for (let ring = 1; ring <= last; ring++) {
    const share = Math.min(ring, rings) / rings;
    for (let k = 0; k < sides; k++) {
      const a = (k * Math.PI * 2) / sides;
      const x = Math.cos(a) * wide * share;
      const y = Math.sin(a) * high * share;
      const climb = up + (x * Math.sin(spin) + y * Math.cos(spin)) / radii[1];
      put([round + (x * Math.cos(spin) - y * Math.sin(spin)) / (level * Math.max(0.5, Math.cos(climb))), climb], ring > rings);
    }
  }
  const index: number[] = [];
  const own = (ring: number, k: number) => (ring === 0 ? 0 : 1 + (ring - 1) * sides + (k % sides));
  for (let k = 0; k < sides; k++) {
    index.push(0, own(1, k), own(1, k + 1));
    for (let ring = 1; ring < last; ring++) index.push(own(ring, k), own(ring + 1, k), own(ring + 1, k + 1), own(ring, k), own(ring + 1, k + 1), own(ring, k + 1));
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  geometry.setIndex(index);
  return paint(geometry, color);
}

/** An egg that may be turned about its middle, in radians (XYZ order). */
export interface Bump extends Egg {
  turn?: Vec3;
}

/** A ball by its middle, turn and scale, as `at` takes them: how the bodies and bumps of most friends are written down. */
export function blob(radius: number, { p, r, s = [1, 1, 1] }: { p: Vec3; r?: Vec3; s?: Vec3 }): Bump {
  return { centre: p, radii: [radius * s[0], radius * s[1], radius * s[2]], turn: r };
}

export interface BumpLook {
  /** How many corners its edge has. */
  sides?: number;
  /** How many rings of triangles there are from its middle to its edge: as many as its roundness asks for, if left out. */
  rings?: number;
  /** How far it stands off the skin, in metres. A body is drawn with flat sides, a little inside the round egg, and must not poke through. */
  proud?: number;
  /** Whether its edge goes on down into the body, so that nobody looks in under it from beside it. */
  hem?: boolean;
}

/** Directions spread evenly over a ball, the same on the left as on the right: where it is tried which part of a bump can be seen. */
const TRIED = (() => {
  const { position } = ball(1, 6).attributes;
  return Array.from({ length: position.count }, (_, i) => new THREE.Vector3().fromBufferAttribute(position, i));
})();
const UP = new THREE.Vector3(0, 1, 0);
const AHEAD = new THREE.Vector3(0, 0, 1);
/** One ring of triangles to so many radians of a bump's roundness. */
const RING = 0.42;

/**
 * The part of a bump that looks out of a body, such as a muzzle out of a face,
 * with its edge laid on the body's skin. A body may be several eggs, such as a
 * chest and a neck that a bib goes over. A bump that is hardly rounder than
 * the body itself is better painted on as a `patch`.
 */
export function lookingOut(body: Egg | readonly Egg[], bump: Bump, color: string, { sides = 16, rings, proud = 0.006, hem = true }: BumpLook = {}): THREE.BufferGeometry {
  const bodies = "centre" in body ? [body] : body;
  const radii = new THREE.Vector3(...bump.radii);
  const centre = new THREE.Vector3(...bump.centre);
  const turn = new THREE.Quaternion().setFromEuler(new THREE.Euler(...(bump.turn ?? [0, 0, 0])));
  const onBump = (u: THREE.Vector3) => u.clone().multiply(radii).applyQuaternion(turn).add(centre);
  /** The egg a point is deepest in, or least far out of, and how far that is: under 1 is inside it, 1 is on its skin. */
  const nearest = (p: THREE.Vector3): { of: Egg; out: number } => {
    let least = { of: bodies[0], out: Infinity };
    for (const of of bodies) {
      const out = Math.hypot((p.x - of.centre[0]) / of.radii[0], (p.y - of.centre[1]) / of.radii[1], (p.z - of.centre[2]) / of.radii[2]);
      if (out < least.out) least = { of, out };
    }
    return least;
  };

  const middle = new THREE.Vector3();
  for (const u of TRIED) if (nearest(onBump(u)).out > 1) middle.add(u);
  if (middle.lengthSq() < 1e-6 || nearest(onBump(middle.normalize())).out <= 1) throw new Error(`A bump at ${bump.centre.join(", ")} is sunk into its body and would not be seen.`);
  const across = new THREE.Vector3().crossVectors(Math.abs(middle.y) > 0.95 ? AHEAD : UP, middle).normalize();
  const along = new THREE.Vector3().crossVectors(middle, across);

  /** How far round the bump its edge is from the middle, in each direction. */
  const reach: number[] = [];
  const towards = (side: number, angle: number) => {
    const a = (side / sides) * Math.PI * 2;
    return middle.clone().multiplyScalar(Math.cos(angle)).addScaledVector(across, Math.cos(a) * Math.sin(angle)).addScaledVector(along, Math.sin(a) * Math.sin(angle));
  };
  for (let side = 0; side < sides; side++) {
    let [seen, hidden] = [0, 0.05];
    while (hidden < Math.PI && nearest(onBump(towards(side, hidden))).out > 1) [seen, hidden] = [hidden, hidden + 0.05];
    for (let i = 0; i < 24; i++) {
      const half = (seen + hidden) / 2;
      if (nearest(onBump(towards(side, half))).out > 1) seen = half;
      else hidden = half;
    }
    reach.push(seen);
  }

  const steps = rings ?? Math.max(2, Math.ceil(Math.max(...reach) / RING));
  const positions: number[] = [];
  const normals: number[] = [];
  const put = (u: THREE.Vector3, share: number, under = false) => {
    let p = onBump(u);
    const own = u.clone().divide(radii).applyQuaternion(turn).normalize();
    // Off its own skin in the middle, and off the body's towards the edge.
    const { of } = nearest(p);
    const skin = new THREE.Vector3((p.x - of.centre[0]) / of.radii[0] ** 2, (p.y - of.centre[1]) / of.radii[1] ** 2, (p.z - of.centre[2]) / of.radii[2] ** 2).normalize();
    if (under) p = underSkin(of, p);
    else p.addScaledVector(own.clone().lerp(skin, share * share).normalize(), proud);
    positions.push(p.x, p.y, p.z);
    normals.push(own.x, own.y, own.z);
  };
  put(middle, 0);
  for (let step = 1; step <= steps; step++) for (let side = 0; side < sides; side++) put(towards(side, (reach[side] * step) / steps), step / steps);
  if (hem) for (let side = 0; side < sides; side++) put(towards(side, reach[side]), 1, true);

  const index: number[] = [];
  const corner = (step: number, side: number) => 1 + (step - 1) * sides + (side % sides);
  for (let side = 0; side < sides; side++) {
    index.push(0, corner(1, side), corner(1, side + 1));
    for (let step = 1; step < (hem ? steps + 1 : steps); step++) {
      index.push(corner(step, side), corner(step + 1, side), corner(step + 1, side + 1), corner(step, side), corner(step + 1, side + 1), corner(step, side + 1));
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  geometry.setIndex(index);
  return paint(geometry, color);
}

/** An oval lying on the front of an egg at (x, y), as wide as `size` either way: a rosy cheek, a nostril or a spot in a coat. So small a thing needs no hem. */
export function lyingOn(on: Egg, x: number, y: number, size: number, color: string, { high = 0.7, thick = 0.3, ...look }: BumpLook & { high?: number; thick?: number } = {}): THREE.BufferGeometry {
  const { centre, radii } = on;
  const z = skinZ(on, x, y);
  const out = new THREE.Vector3((x - centre[0]) / radii[0] ** 2, (y - centre[1]) / radii[1] ** 2, (z - centre[2]) / radii[2] ** 2).normalize();
  return lookingOut(on, { centre: [x, y, z], radii: [size, size * high, size * thick], turn: turnTo(out, AHEAD) }, color, { sides: 10, hem: false, ...look });
}
