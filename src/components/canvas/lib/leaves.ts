/**
 * Maple leaves. They lie in the grass of Maple Meadow, float on its pond, heap
 * up in its leaf piles, and one of them stands for the letter L in Sadie's game.
 */
import * as THREE from "three";

type Point = readonly [number, number];

/** The right half of a maple leaf from its foot to its tip: x to the right, y towards the tip. One unit long. */
const FULL_HALF: readonly Point[] = [
  [0.15, -0.3],
  [0.46, -0.34],
  [0.33, -0.1],
  [0.5, 0.1],
  [0.25, 0.13],
  [0.29, 0.36],
  [0.11, 0.27],
];
/** The same leaf with only its five points: enough for one that lies in the grass. */
const SIMPLE_HALF: readonly Point[] = [
  [0.42, -0.3],
  [0.27, -0.05],
  [0.5, 0.14],
  [0.2, 0.2],
];
const FOOT: Point = [0, -0.42];
const TIP: Point = [0, 0.5];
/** How far the stalk sticks out below the foot. */
const STALK = 0.2;

/** All the way round the leaf, anticlockwise, starting at its foot. */
function outline(half: readonly Point[]): Point[] {
  return [FOOT, ...half, TIP, ...[...half].reverse().map(([x, y]): Point => [-x, y])];
}

/** The outline of a maple leaf with every notch, for a leaf that is looked at closely. */
export function mapleLeafShape(size = 1): THREE.Shape {
  const shape = new THREE.Shape();
  outline(FULL_HALF).forEach(([x, y], i) => {
    if (i === 0) shape.moveTo(x * size, y * size);
    else shape.lineTo(x * size, y * size);
  });
  shape.closePath();
  return shape;
}

/**
 * A maple leaf lying flat on y = 0, one unit long, its tip pointing to -z and
 * its little stalk to +z. It is lit like the ground it lies on. Not painted yet.
 */
export function flatLeaf(detail: "simple" | "full" = "simple"): THREE.BufferGeometry {
  const points = outline(detail === "simple" ? SIMPLE_HALF : FULL_HALF);
  const positions: number[] = [];
  const corner = ([x, y]: Point) => positions.push(x, 0, -y);
  points.forEach((point, i) => {
    positions.push(0, 0, 0);
    corner(point);
    corner(points[(i + 1) % points.length]);
  });
  // The stalk.
  corner([0.025, FOOT[1] + 0.02]);
  corner([-0.025, FOOT[1] + 0.02]);
  corner([0, FOOT[1] - STALK]);
  const normals: number[] = [];
  for (let i = 0; i < positions.length / 3; i++) normals.push(0, 1, 0);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  return geometry;
}
