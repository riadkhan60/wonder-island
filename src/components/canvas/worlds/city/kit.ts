/**
 * The small things Cogwheel City's buildings are put together from: round
 * windows in copper rims, arched doors, barrel roofs, hipped roofs and belts
 * of copper. A window or a door is modelled at nothing, facing south (+z),
 * and moved to its wall with `moved`.
 */
import * as THREE from "three";
import { at, ball, box, cylinder, extrude, faceted, part, skin, type Vec3 } from "../../lib/geometry";
import { BRASS, COPPER, PANE } from "./palette";

export type Geo = THREE.BufferGeometry;

const TO_SOUTH: Vec3 = [Math.PI / 2, 0, 0];

/** Several pieces moved together, and turned about their own upright line first. */
export function moved(pieces: Geo[], x: number, y: number, z: number, turn = 0): Geo[] {
  return pieces.map((piece) => at(piece, { p: [x, y, z], r: [0, turn, 0] }));
}

/** A round window in a copper rim. */
export function porthole(radius: number, glass: string = PANE.glass, rim: string = COPPER.mid): Geo[] {
  return [
    part(withoutBack(cylinder(radius + 0.07, radius + 0.1, 0.14, 12).rotateX(Math.PI / 2)), rim),
    part(withoutBack(cylinder(radius, radius, 0.18, 12).rotateX(Math.PI / 2)), glass),
  ];
}

/** Something flat with a round top: a door, a tall window. Its foot is at nothing. */
export function arched(width: number, height: number, depth: number, colour: string): Geo[] {
  const straight = height - width / 2;
  const top = Array.from({ length: 7 }, (_, i) => (i * Math.PI) / 6).map((a) => new THREE.Vector2((Math.cos(a) * width) / 2, straight + (Math.sin(a) * width) / 2));
  return [part(withoutBack(extrude(new THREE.Shape([new THREE.Vector2(-width / 2, 0), new THREE.Vector2(width / 2, 0), ...top]), depth, 0)), colour)];
}

/** A model of only these of its corners. */
function onlyThese(flat: Geo, kept: readonly number[]): Geo {
  const seen = new THREE.BufferGeometry();
  for (const [name, attribute] of Object.entries(flat.attributes)) seen.setAttribute(name, new THREE.Float32BufferAttribute(kept.flatMap((i) => Array.from({ length: attribute.itemSize }, (_, k) => attribute.getComponent(i, k))), attribute.itemSize));
  return seen;
}

/** A model with only those of its triangles that `keep` says yes to, by how far towards +z their three corners lie. */
function only(geometry: Geo, keep: (corners: number[], least: number, most: number) => boolean): Geo {
  const flat = geometry.index ? geometry.toNonIndexed() : geometry;
  const { position } = flat.attributes;
  const all = Array.from({ length: position.count }, (_, i) => position.getZ(i));
  const [least, most] = all.reduce(([low, high], z) => [Math.min(low, z), Math.max(high, z)], [Infinity, -Infinity]);
  const kept: number[] = [];
  for (let i = 0; i < position.count; i += 3) if (keep([all[i], all[i + 1], all[i + 2]], least, most)) kept.push(i, i + 1, i + 2);
  return onlyThese(flat, kept);
}

/** A thing that hangs on a wall, without the side that nobody sees, against the wall (towards -z). */
export const withoutBack = (geometry: Geo): Geo => only(geometry, (corners, back) => corners.some((z) => z > back + 1e-4));

/** Only the flat front of a thing (towards +z). */
export const frontOf = (geometry: Geo): Geo => only(geometry, (corners, _, front) => corners.every((z) => z > front - 1e-4));

/** A thing on a wall that is only ever seen from the front, without every side that looks at the wall (towards -z). */
export function towardsUs(geometry: Geo): Geo {
  const flat = geometry.index ? geometry.toNonIndexed() : geometry;
  const { position } = flat.attributes;
  const [a, b, c] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const kept: number[] = [];
  for (let i = 0; i < position.count; i += 3) {
    a.fromBufferAttribute(position, i);
    b.fromBufferAttribute(position, i + 1).sub(a);
    c.fromBufferAttribute(position, i + 2).sub(a);
    if (b.cross(c).normalize().z > -0.5) kept.push(i, i + 1, i + 2);
  }
  return onlyThese(flat, kept);
}

/** A door with a round top in a copper frame, a little round window in it and a brass knob. */
export function door(width: number, height: number, colour: string, frame: string = COPPER.dark): Geo[] {
  return [
    ...arched(width + 0.22, height + 0.11, 0.14, frame),
    ...arched(width, height, 0.22, colour),
    part(cylinder(width * 0.19, width * 0.19, 0.26, 10), PANE.warm, { p: [0, height - width / 2, 0], r: TO_SOUTH }),
    part(ball(0.065, 0), BRASS.light, { p: [width * 0.33, height * 0.42, 0.13] }),
  ];
}

/** A tall window with a round top in a copper frame, and one bar across it. */
export function tallWindow(width: number, height: number, glass: string = PANE.glass): Geo[] {
  return [...arched(width + 0.2, height + 0.1, 0.14, COPPER.mid), ...arched(width, height, 0.18, glass), part(box(width, 0.07, 0.22), COPPER.mid, { p: [0, height * 0.5, 0] })];
}

/** The points of a round-topped roof's edge, from the east (+x) up over the top to the west. */
export function hoop(half: number, rise: number, foot: number, sides: number): [x: number, y: number][] {
  return Array.from({ length: sides + 1 }, (_, i) => {
    const angle = (i * Math.PI) / sides;
    return [Math.cos(angle) * half, foot + Math.sin(angle) * rise];
  });
}

/** The skin of a round-topped roof from `back` to `front`, seen from outside; or, with `inside`, from under it. */
export function barrel(half: number, rise: number, foot: number, back: number, front: number, sides = 14, inside = false): Geo {
  const edge = hoop(half, rise, foot, sides);
  return skin(edge.map(([x, y]) => [[x, y, back] as Vec3, [x, y, front] as Vec3]), inside);
}

/** The flat half-round end of such a roof, `depth` thick, its middle at `z`. */
export function halfRound(half: number, rise: number, foot: number, z: number, depth: number, sides = 14): Geo {
  const shape = new THREE.Shape(hoop(half, rise, 0, sides).map(([x, y]) => new THREE.Vector2(x, y)));
  return extrude(shape, depth, 0).translate(0, foot, z);
}

/** A strap bent over a round-topped roof: a flat hoop of copper, `wide` from front to back and `thick` proud of the roof. It reaches `deep` into the roof: all the way through one that is open at the end, so that nobody looks in between its two skins. */
export function strap(half: number, rise: number, foot: number, z: number, wide: number, thick: number, colour: string, sides = 14, deep = 0.02): Geo {
  const outer = hoop(half + thick, rise + thick, foot, sides).map(([x, y]) => new THREE.Vector2(x, y));
  const inner = hoop(half - deep, rise - deep, foot, sides).map(([x, y]) => new THREE.Vector2(x, y));
  return part(extrude(new THREE.Shape([...outer, ...inner.reverse()]), wide, 0), colour, { p: [0, 0, z] });
}

/** A roof with four sloping sides over a room `halfX` by `halfZ`, drawn in to `top` of its size at `height`. */
export function hipped(halfX: number, halfZ: number, height: number, top: number): Geo {
  const upright = at(faceted(cylinder(Math.SQRT2 * top, Math.SQRT2, height, 4)), { r: [0, Math.PI / 4, 0] });
  return at(upright, { s: [halfX, 1, halfZ], p: [0, height / 2, 0] });
}
