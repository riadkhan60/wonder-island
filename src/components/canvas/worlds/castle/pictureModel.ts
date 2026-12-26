/**
 * The castle's pictures as things of the scene: flat cards that look along +z,
 * each shape of a picture a hair in front of the one under it. The shapes
 * themselves are plain numbers (`game/world/castle/drawing.ts`), and the
 * buttons draw the same ones.
 */
import * as THREE from "three";
import { layersOf, type Layer } from "@/game/world/castle/drawing";
import { CARD_CORNER } from "@/game/world/castle/pictures";

/** How far one shape stands in front of the next, on a card one metre wide. */
export const LIFT = 0.0015;

/** The card itself, with its round corners. */
const CARD = layersOf(`box white 0 0 100 100 ${CARD_CORNER}`, {})[0].points;

const colour = new THREE.Color();

/** Flat shapes laid one on the other, in one model. `place` tells where a corner of the page comes, and `lift` how far each shape is in front of the last. */
export function layered(layers: readonly Layer[], place: (x: number, y: number) => readonly [number, number], lift: number): THREE.BufferGeometry {
  const count = layers.reduce((sum, layer) => sum + layer.points.length / 2, 0);
  const position = new Float32Array(count * 3);
  const normal = new Float32Array(count * 3);
  const color = new Float32Array(count * 3);
  const index: number[] = [];
  let first = 0;
  layers.forEach((layer, level) => {
    const outline: THREE.Vector2[] = [];
    colour.set(layer.colour);
    for (let i = 0; i < layer.points.length; i += 2) {
      const [x, y] = place(layer.points[i], layer.points[i + 1]);
      const at = (first + outline.length) * 3;
      outline.push(new THREE.Vector2(x, y));
      position.set([x, y, level * lift], at);
      normal[at + 2] = 1;
      colour.toArray(color, at);
    }
    for (const face of THREE.ShapeUtils.triangulateShape(outline, [])) index.push(...face.map((corner) => first + corner));
    // Not `outline.length`: whoever cuts it into faces takes its last corner away if that is the first one again.
    first += layer.points.length / 2;
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(position, 3));
  geometry.setAttribute("normal", new THREE.BufferAttribute(normal, 3));
  geometry.setAttribute("color", new THREE.BufferAttribute(color, 3));
  geometry.setAttribute("traits", new THREE.BufferAttribute(new Float32Array(count * 2), 2));
  geometry.setIndex(index);
  return geometry;
}

/** A picture on its card, `size` wide and high, with its middle at the origin. */
export function pictureCard({ tone, layers }: { tone: string; layers: readonly Layer[] }, size: number): THREE.BufferGeometry {
  return layered([{ colour: tone, points: CARD }, ...layers], (x, y) => [(x / 100 - 0.5) * size, (0.5 - y / 100) * size], LIFT * size);
}
