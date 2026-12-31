/**
 * Rocks and cliffs with dents and ridges. The game's rocks have few and even
 * corners, all of them about as far from the middle. Here a model is given
 * again with the corners of its rock somewhere else, further out or further
 * in, and with more of them where it is big: an uneven outline from every
 * side, and facets of all sizes.
 */
import * as THREE from "three";
import type { Vec3 } from "../lib/geometry";
import { SURFACE_ROOM, SURFACES, type Surface } from "../lib/surfaces";
import { carriedBy, split, takenApart, type Apart, type Goes } from "./apart";
import { dented, facing, type Standing } from "./dents";

/** How a model is to be reshaped. */
export interface Rough extends Standing {
  /** Edges longer than this, in metres, get a corner in their middle. */
  finest: number;
  /** How many times over they do. */
  rounds: number;
}

/** A dent is darker and a ridge lighter by this share at most. */
const SHADE = 0.07;
const AS_BUILT: Readonly<Vec3> = [1, 1, 1];

const ROCK = SURFACES.indexOf("rock");
/** What lies on rock and moves along with it. */
const ON_ROCK = new Set((["moss", "snow", "sand"] satisfies Surface[]).map((name) => SURFACES.indexOf(name)));

/** Whether a model has any rock in it. */
export function hasRock({ attributes: { made } }: THREE.BufferGeometry): boolean {
  for (let i = 0; made && i < made.count; i++) if (made.getX(i) % SURFACE_ROOM === ROCK) return true;
  return false;
}

/** What becomes of each corner of a model: all stay that are neither rock nor lie on it. */
export function goesOf(geometry: THREE.BufferGeometry): (corner: number) => Goes {
  const { made } = geometry.attributes;
  if (!made || !hasRock(geometry)) return () => "stays";
  return (corner) => {
    const surface = made.getX(corner) % SURFACE_ROOM;
    if (surface === ROCK) return "moves";
    return ON_ROCK.has(surface) ? "lies" : "stays";
  };
}

/** A bit of the work is done, and the next may wait for another turn, after so many triangles, or so many numbers that are only written down. */
const BIT = 160;
const NUMBERS = 6000;

/** The way every corner is lit once its place has moved: flat across a triangle that was lit flat, and smooth with whatever it was smooth with before. */
function* lighting(model: Apart, moved: Float64Array, scale: Readonly<Vec3>, from: number): Generator<void, Float32Array> {
  const { spots, places, carried, wide } = model;
  const lit = new Float32Array(places.length * 3);
  /** How corners are lit that lie at one place and were lit alike, and which corners those are. */
  const smooth = new Map<string, { sum: THREE.Vector3; corners: number[] }>();
  const was = new THREE.Vector3();
  const before = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const [sx, sy, sz] = scale;
  for (let t = 0; t < model.whole.length; t++) {
    if (t % BIT === BIT - 1) yield;
    was.copy(facing(model, spots, t)).normalize();
    // A normal of the model, as it stands at the size it is drawn.
    before.forEach((normal, k) => {
      const at = (t * 3 + k) * wide + from;
      normal.set(carried[at] / sx, carried[at + 1] / sy, carried[at + 2] / sz).normalize();
    });
    const face = facing(model, moved, t);
    const flat = before.every((normal) => normal.dot(was) > 0.9995);
    for (let k = 0; k < 3; k++) {
      const corner = t * 3 + k;
      if (flat) {
        face.toArray(lit, corner * 3);
        continue;
      }
      const { x, y, z } = before[k];
      const key = `${places[corner]} ${Math.round(x * 50)} ${Math.round(y * 50)} ${Math.round(z * 50)}`;
      const group = smooth.get(key);
      if (group) {
        group.sum.add(face);
        group.corners.push(corner);
      } else smooth.set(key, { sum: face.clone(), corners: [corner] });
    }
  }
  yield;
  for (const { sum, corners } of smooth.values()) for (const corner of corners) sum.toArray(lit, corner * 3);
  yield;
  // And back again, to the model's own measure.
  for (let i = 0; i < lit.length; i += 3) was.set(lit[i] * sx, lit[i + 1] * sy, lit[i + 2] * sz).normalize().toArray(lit, i);
  return lit;
}

/**
 * A model with the corners of its rock moved, taking what lies on the rock
 * along, and everything else where it was. Done bit by bit, for a turn each
 * (see `lib/background`). The model it is made from is left as it was.
 */
export function* roughened(geometry: THREE.BufferGeometry, how: Rough): Generator<void, THREE.BufferGeometry> {
  const { scale = AS_BUILT } = how;
  const parts = carriedBy(geometry);
  const names = parts.find(({ name }) => name === "made");
  let model = yield* takenApart(geometry, scale, goesOf(geometry), parts);
  for (let i = 0; i < how.rounds; i++) model = yield* split(model, how.finest, names);
  const { places, carried, wide } = model;
  const { moved, out } = yield* dented(model, how);

  const rock = new THREE.BufferGeometry();
  const position = new Float32Array(places.length * 3);
  for (let i = 0; i < position.length; i++) {
    if (i % NUMBERS === NUMBERS - 1) yield;
    position[i] = moved[places[Math.floor(i / 3)] * 3 + (i % 3)] / scale[i % 3];
  }
  rock.setAttribute("position", new THREE.BufferAttribute(position, 3));
  for (const { name, attribute, from } of parts) {
    yield;
    const { itemSize } = attribute;
    const values = name === "normal" ? yield* lighting(model, moved, scale, from) : new (attribute.array.constructor as Float32ArrayConstructor)(places.length * itemSize);
    for (let i = 0; name !== "normal" && i < values.length; i++) {
      if (i % NUMBERS === NUMBERS - 1) yield;
      const corner = Math.floor(i / itemSize);
      const shade = name === "color" ? 1 + SHADE * out[places[corner]] : 1;
      values[i] = carried[corner * wide + from + (i % itemSize)] * shade;
    }
    rock.setAttribute(name, new THREE.BufferAttribute(values, itemSize, attribute.normalized));
  }
  keepRanges(geometry, rock, model.whole);
  rock.computeBoundingSphere();
  rock.computeBoundingBox();
  return rock;
}

interface Stretch {
  start: number;
  count: number;
}

/** What the eye is shown of a model and what the sun is (see `lib/shadows`), found again in one whose triangles were cut. */
function keepRanges(from: THREE.BufferGeometry, to: THREE.BufferGeometry, whole: readonly number[]): void {
  const ranges = from.userData.shadow as { seen: Stretch; cast: Stretch } | undefined;
  to.userData = { ...from.userData };
  if (!ranges) return;
  // The triangles come in the order they came in, each with its pieces after one another.
  const upTo = (corner: number) => whole.reduce((sum, triangle) => (triangle * 3 < corner ? sum + 3 : sum), 0);
  const now = ({ start, count }: Stretch): Stretch => ({ start: upTo(start), count: upTo(start + count) - upTo(start) });
  const seen = now(ranges.seen);
  to.userData.shadow = { seen, cast: now(ranges.cast) };
  to.setDrawRange(seen.start, seen.count);
}
