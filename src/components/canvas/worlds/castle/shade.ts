/**
 * Shadows that cost less than what casts them. Everything that casts a shadow
 * is drawn twice, once more as the sun sees it, and most of what makes a
 * castle pretty is too small or lies too flat to throw a shadow anybody would
 * see: a window, a patch of ivy, a row of books. Such trimmings are marked as
 * `quiet`; `whole` joins a model with them at its end, so that the sun can
 * stop before them. A tree can bring a simpler shape of itself that only the
 * sun sees (`withShade`). The two hooks go on whatever draws such a model.
 */
import * as THREE from "three";

type Geo = THREE.BufferGeometry;

/** Which stretch of a model is seen, and which the sun sees, counted in corners of its triangles. */
interface Stretches {
  seen: readonly [start: number, count: number];
  sun: readonly [start: number, count: number];
}

const long = (g: Geo) => (g.index ? g.index.count : g.attributes.position.count);
const stretches = (g: Geo) => g.userData.stretches as Stretches | undefined;

/** Marks painted pieces as trimmings: seen, but without a shadow of their own. */
export function quiet(parts: Geo[]): Geo[] {
  for (const part of parts) part.userData.quiet = true;
  return parts;
}

/** Joins painted pieces into one model, what casts a shadow first and the trimmings after it. */
export function whole(parts: Geo[]): Geo {
  const joined = new THREE.BufferGeometry();
  for (const name of ["position", "normal", "color", "traits"]) {
    const each = parts.map((g) => g.attributes[name]);
    if (each.some((attribute) => !attribute)) throw new Error(`A part has no ${name}: every part must be painted before joining.`);
    const all = new Float32Array(each.reduce((sum, attribute) => sum + attribute.array.length, 0));
    let next = 0;
    for (const attribute of each) {
      all.set(attribute.array, next);
      next += attribute.array.length;
    }
    joined.setAttribute(name, new THREE.BufferAttribute(all, each[0].itemSize));
  }
  // What each piece is made of, where any of them says so.
  if (parts.some((g) => g.attributes.made)) {
    const made = new Int16Array(joined.attributes.position.count * 4);
    let next = 0;
    for (const g of parts) {
      if (g.attributes.made) made.set(g.attributes.made.array, next);
      next += g.attributes.position.count * 4;
    }
    joined.setAttribute("made", new THREE.BufferAttribute(made, 4));
  }
  const casts = (g: Geo) => (g.userData.quiet ? 0 : (stretches(g)?.sun[1] ?? long(g)));
  const total = parts.reduce((sum, g) => sum + long(g), 0);
  const loud = parts.reduce((sum, g) => sum + casts(g), 0);
  const index = new Uint32Array(total);
  let [first, nextLoud, nextQuiet] = [0, 0, loud];
  for (const g of parts) {
    const own = casts(g);
    for (let i = 0; i < long(g); i++) index[i < own ? nextLoud++ : nextQuiet++] = first + (g.index ? g.index.getX(i) : i);
    first += g.attributes.position.count;
  }
  joined.setIndex(new THREE.BufferAttribute(index, 1));
  joined.userData.stretches = { seen: [0, total], sun: [0, loud] } satisfies Stretches;
  joined.computeBoundingSphere();
  joined.computeBoundingBox();
  return joined;
}

/** A model with a simpler shape that the sun sees in its place. The shape has to lie inside the model, or the model would stand in its own shadow. */
export function withShade(model: Geo, shape: Geo): Geo {
  const both = whole([model, shape]);
  const seen = long(model);
  both.userData.stretches = { seen: [0, seen], sun: [seen, long(shape)] } satisfies Stretches;
  both.setDrawRange(0, seen);
  return both;
}

type Hook = THREE.Object3D["onBeforeShadow"];

/** For `onBeforeShadow`: draw only what casts. */
export const castOnly: Hook = (_renderer, _scene, _camera, _sun, geometry) => {
  const own = stretches(geometry);
  if (own) geometry.setDrawRange(...own.sun);
};

/** For `onAfterShadow`: draw what is seen again. */
export const showAll: Hook = (_renderer, _scene, _camera, _sun, geometry) => {
  const own = stretches(geometry);
  if (own) geometry.setDrawRange(...own.seen);
};
