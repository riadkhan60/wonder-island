/**
 * Simpler models for drawing far off. Every model in the game is built of
 * parts that are painted and merged, each triangle with corners of its own.
 * `welded` shares the corners triangles have in common, and `simplified`
 * takes triangles away from a welded model for as long as its surface stays
 * within a given distance of where it was. The work is done by the mesh
 * simplifier three.js carries (meshoptimizer, built as WebAssembly), which is
 * only fetched and started the first time a simpler model is wanted.
 */
import * as THREE from "three";

type Simplifier = (typeof import("three/addons/libs/meshopt_simplifier.module.js"))["MeshoptSimplifier"];

let simplifier: Simplifier | null = null;
let starting: Promise<boolean> | null = null;

/** Resolves to true once models can be made simpler, or to false where this browser cannot run the simplifier. */
export function simplifierReady(): Promise<boolean> {
  starting ??= import("three/addons/libs/meshopt_simplifier.module.js")
    .then(async ({ MeshoptSimplifier }) => {
      await MeshoptSimplifier.ready;
      simplifier = MeshoptSimplifier;
      return true;
    })
    .catch(() => false);
  return starting;
}

/** How finely corners are told apart: to a hundredth of a millimetre, and as finely in how they are lit and coloured. */
const FINE = 1e5;

const cornerA = new THREE.Vector3();
const cornerB = new THREE.Vector3();
const cornerC = new THREE.Vector3();
const facing = new THREE.Vector3();
const lit = new THREE.Vector3();

/**
 * A copy of a model with one corner wherever its triangles meet, shared by
 * all of them, keeping only the attributes named. Corners stay apart where
 * anything about them differs: where the colour changes, or the lighting, as
 * along the edges of a box. The two sides of a leaf stay apart as well, even
 * when both are lit as if they faced the sky, by which way each triangle
 * faces. Where corners join, they are put exactly where each other are, so a
 * corner kept apart only by its colour or lighting is in exactly the same
 * place as its neighbour. The model it is made from is left as it was.
 */
export function welded(geometry: THREE.BufferGeometry, names: readonly string[] = Object.keys(geometry.attributes)): THREE.BufferGeometry {
  const sources = names.map((name) => geometry.getAttribute(name) as THREE.BufferAttribute);
  const positions = geometry.getAttribute("position") as THREE.BufferAttribute;
  const normals = geometry.getAttribute("normal") as THREE.BufferAttribute | undefined;
  const index = geometry.index;
  const count = index ? index.count : positions.count;
  const cornerAt = (i: number) => (index ? index.getX(i) : i);
  // Everything about a corner, rounded, and which way its triangle faces.
  const width = sources.reduce((sum, source) => sum + source.itemSize, 0) + 1;
  const key = new Int32Array(width);
  const keys: number[] = [];
  const values: number[][] = names.map(() => []);
  const alike = new Map<number, number[]>();
  const order: number[] = [];
  for (let first = 0; first + 2 < count; first += 3) {
    cornerA.fromBufferAttribute(positions, cornerAt(first));
    cornerB.fromBufferAttribute(positions, cornerAt(first + 1)).sub(cornerA);
    cornerC.fromBufferAttribute(positions, cornerAt(first + 2)).sub(cornerA);
    facing.crossVectors(cornerB, cornerC);
    for (let k = 0; k < 3; k++) {
      const corner = cornerAt(first + k);
      let at = 0;
      for (const source of sources) {
        for (let c = 0; c < source.itemSize; c++) key[at++] = Math.round(source.getComponent(corner, c) * FINE);
      }
      key[at] = normals && facing.dot(lit.fromBufferAttribute(normals, corner)) < 0 ? 1 : 0;
      let hash = 0x811c9dc5;
      for (let c = 0; c < width; c++) hash = Math.imul(hash ^ key[c], 0x01000193);
      const same = alike.get(hash);
      let joined = -1;
      for (const vertex of same ?? []) {
        let match = true;
        for (let c = 0; c < width && match; c++) match = keys[vertex * width + c] === key[c];
        if (match) {
          joined = vertex;
          break;
        }
      }
      if (joined < 0) {
        joined = keys.length / width;
        for (let c = 0; c < width; c++) keys.push(key[c]);
        if (same) same.push(joined);
        else alike.set(hash, [joined]);
        sources.forEach((source, s) => {
          const place = names[s] === "position";
          for (let c = 0; c < source.itemSize; c++) values[s].push(place ? Math.round(source.getComponent(corner, c) * FINE) / FINE : source.getComponent(corner, c));
        });
      }
      order.push(joined);
    }
  }
  const joined = new THREE.BufferGeometry();
  sources.forEach((source, s) => joined.setAttribute(names[s], new THREE.Float32BufferAttribute(values[s], source.itemSize, source.normalized)));
  joined.setIndex(order);
  joined.computeBoundingBox();
  joined.computeBoundingSphere();
  return joined;
}

/**
 * How far the way a corner faces may turn for the same cost as moving it by
 * the error: an eighth, about seven degrees. Seeing only where corners are,
 * the simplifier would stretch the tilt of a rounded edge right across a broad
 * flat face beside it and darken the whole face.
 */
const TURN = 0.125;
/** And for something that is only a speck. */
const SPECK_TURN = 0.35;

/**
 * A simpler copy of a welded model, for drawing far off: with triangles taken
 * away for as long as its surface stays within `error` metres of where it was,
 * and every part of it lit within about an eighth of a turn of the way it was
 * (see `TURN`). That is how far it moves on the whole; here and there it may
 * move up to twice as far, so a model drawn far enough off for twice the error
 * not to show is drawn far enough off for this one. Every corner it keeps is
 * one of the model's own, just as it was, so colours stay where they were
 * painted and never run into each other, and parts that were apart stay
 * apart. Wait for `simplifierReady` first. The model it is made from is left
 * as it was.
 *
 * `speck` is for something drawn so far off that it is only a few pixels: then
 * whatever is smaller than the error goes altogether, such as an eye, colours
 * that meet may run into each other, and each part need only be lit about as
 * it was. That is what lets a model of many small parts come down to a
 * hundred or two triangles. `turn` says otherwise how far a part may be lit
 * from the way it was, in radians, for the same cost as the error.
 */
export function simplified(geometry: THREE.BufferGeometry, error: number, speck = false, turn = speck ? SPECK_TURN : TURN): THREE.BufferGeometry {
  const index = geometry.index;
  if (!index) throw new Error("Weld a model before making it simpler: its triangles must share their corners.");
  if (!simplifier) throw new Error("Wait for simplifierReady() before making a model simpler.");
  const normals = geometry.getAttribute("normal") as THREE.BufferAttribute | undefined;
  if (!normals) throw new Error("Give a model the way each corner faces before making it simpler, so it stays lit as it was.");
  const positions = geometry.getAttribute("position") as THREE.BufferAttribute;
  const places = new Float32Array(positions.count * 3);
  for (let i = 0; i < positions.count; i++) {
    places[i * 3] = positions.getX(i);
    places[i * 3 + 1] = positions.getY(i);
    places[i * 3 + 2] = positions.getZ(i);
  }
  const facing = new Float32Array(positions.count * 3);
  for (let i = 0; i < positions.count; i++) {
    facing[i * 3] = normals.getX(i);
    facing[i * 3 + 1] = normals.getY(i);
    facing[i * 3 + 2] = normals.getZ(i);
  }
  const weight = error / turn;
  const [kept] = simplifier.simplifyWithAttributes(Uint32Array.from(index.array), places, 3, facing, 3, [weight, weight, weight], null, 0, error, speck ? ["ErrorAbsolute", "Prune", "Permissive"] : ["ErrorAbsolute"]);
  // Only the corners still in use, numbered in the order the triangles come to them.
  const renumbered = new Int32Array(positions.count).fill(-1);
  let used = 0;
  const order = new Uint32Array(kept.length);
  for (let i = 0; i < kept.length; i++) {
    if (renumbered[kept[i]] < 0) renumbered[kept[i]] = used++;
    order[i] = renumbered[kept[i]];
  }
  const simpler = new THREE.BufferGeometry();
  for (const name of Object.keys(geometry.attributes)) {
    const source = geometry.getAttribute(name) as THREE.BufferAttribute;
    const size = source.itemSize;
    const values = new Float32Array(used * size);
    for (let corner = 0; corner < positions.count; corner++) {
      const to = renumbered[corner];
      if (to < 0) continue;
      for (let c = 0; c < size; c++) values[to * size + c] = source.getComponent(corner, c);
    }
    simpler.setAttribute(name, new THREE.BufferAttribute(values, size, source.normalized));
  }
  simpler.setIndex(new THREE.BufferAttribute(used > 65535 ? order : new Uint16Array(order), 1));
  simpler.computeBoundingBox();
  simpler.computeBoundingSphere();
  return simpler;
}
