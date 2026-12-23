/** What Domino is given when Milo is down off her back: an apple, and the hearts that go up over her as she is patted. */
import * as THREE from "three";
import { ball, heartShape, merge, paint, part, rod } from "../../lib/geometry";
import { CLOTH, FRUIT, LEAF, TIMBER } from "./palette";

/** An apple with its stalk and a leaf, about its middle. */
export function buildApple(): THREE.BufferGeometry {
  return merge([
    part(ball(0.085, 1), FRUIT.apple, { s: [1, 0.9, 1] }),
    paint(rod([0, 0.06, 0], [0.012, 0.115, 0], 0.008, 4), TIMBER.dark),
    part(ball(0.035, 0), LEAF.hedgeTop, { p: [0.036, 0.1, 0.004], s: [1, 0.25, 0.55], r: [0, 0, 0.4] }),
  ]);
}

/** A flat heart that looks along +z. */
export function buildHeart(): THREE.BufferGeometry {
  return paint(new THREE.ShapeGeometry(heartShape(0.16), 6), CLOTH.rose);
}
