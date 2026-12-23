/**
 * Shadows for less. The shadows of a world come from a picture taken from
 * the sun, for which everything near Milo is drawn a second time. That
 * picture needs far less than the eye does, and here a model is told which of
 * its triangles to draw for it: only the side turned away from the sun, for a
 * thing that stands still, or a much simpler shape of the same outline, for a
 * thing that is drawn many times over, each copy turned its own way.
 */
import * as THREE from "three";
import { merge } from "./geometry";

/** A run of a model's corners, in the order they are drawn. */
interface Stretch {
  start: number;
  count: number;
}

/** What the eye sees of a model and what the sun does, kept with the model itself. */
interface Ranges {
  seen: Stretch;
  cast: Stretch;
}

const cornersOf = (geometry: THREE.BufferGeometry) => (geometry.index ? geometry.index.count : geometry.attributes.position.count);

function remember(geometry: THREE.BufferGeometry, ranges: Ranges): THREE.BufferGeometry {
  geometry.userData.shadow = ranges;
  geometry.setDrawRange(ranges.seen.start, ranges.seen.count);
  return geometry;
}

function rangesOf(geometry: THREE.BufferGeometry): Ranges | undefined {
  return geometry.userData.shadow as Ranges | undefined;
}

/**
 * Makes ready a model that never turns and stands under a sun that never
 * moves. The picture for the sun shows only faces turned away from it (which
 * keeps lit faces free of specks), so those come first, and the rest, which
 * the graphics chip would have thrown away one by one, need not be sent at
 * all. The shadows come out exactly as they were.
 */
export function castersFirst(model: THREE.BufferGeometry, toSun: THREE.Vector3): THREE.BufferGeometry {
  const { position } = model.attributes;
  const total = cornersOf(model);
  const [a, b, c] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const corner = (i: number) => (model.index ? model.index.getX(i) : i);
  const [away, facing]: [number[], number[]] = [[], []];
  for (let i = 0; i < total; i += 3) {
    a.fromBufferAttribute(position, corner(i));
    b.fromBufferAttribute(position, corner(i + 1)).sub(a);
    c.fromBufferAttribute(position, corner(i + 2)).sub(a);
    // One seen edge on is kept: it costs next to nothing, and rounding cannot then lose it.
    (b.cross(c).normalize().dot(toSun) < 0.001 ? away : facing).push(corner(i), corner(i + 1), corner(i + 2));
  }
  const order = [...away, ...facing];
  if (model.index) {
    model.setIndex(order);
  } else {
    for (const attribute of Object.values(model.attributes) as THREE.BufferAttribute[]) {
      const { array, itemSize } = attribute;
      const before = array.slice();
      order.forEach((from, to) => {
        for (let k = 0; k < itemSize; k++) array[to * itemSize + k] = before[from * itemSize + k];
      });
    }
  }
  return remember(model, { seen: { start: 0, count: total }, cast: { start: 0, count: away.length } });
}

/** A model whose shadow is cast by another, simpler one of about the same outline, which the eye never sees. */
export function withSimpleShadow(model: THREE.BufferGeometry, simple: THREE.BufferGeometry): THREE.BufferGeometry {
  const both = merge([model, simple]);
  // Merging may have given every triangle corners of its own, but it keeps their order.
  const [seen, cast] = [cornersOf(model), cornersOf(simple)];
  return remember(both, { seen: { start: 0, count: seen }, cast: { start: seen, count: cast } });
}

type BeforeShadow = THREE.Object3D["onBeforeShadow"];

const castOnly: BeforeShadow = (_renderer, _object, _camera, _shadowCamera, geometry) => {
  const ranges = rangesOf(geometry);
  if (ranges) geometry.setDrawRange(ranges.cast.start, ranges.cast.count);
};

const seeAll: BeforeShadow = (_renderer, _object, _camera, _shadowCamera, geometry) => {
  const ranges = rangesOf(geometry);
  if (ranges) geometry.setDrawRange(ranges.seen.start, ranges.seen.count);
};

/** For the mesh of a model made ready here: cuts it down to what casts just before the picture for the sun is drawn, and makes it whole again straight after. */
export const CHEAP_SHADOW = { onBeforeShadow: castOnly, onAfterShadow: seeAll };
