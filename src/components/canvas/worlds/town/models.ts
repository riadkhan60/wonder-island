/**
 * Everything that grows and lies about in Builder's Town, as painted
 * geometries: round trees and tall ones, bushes (some of them in flower),
 * boulders and pebbles, tufts of grass, and the builders' things left about
 * the site: traffic cones, pallets, stacks of new bricks and stacks of pipes.
 * Nothing here knows about React; the components beside this file put the
 * models into the world.
 */
import * as THREE from "three";
import { BUSH_SIZE, TREE_SIZE, type TreeKind } from "@/game/world/town/scenery";
import { at, ball, box, cylinder, disc, faceted, leafy, madeOf, merge, normalsUp, paint, paintGradient, swayByHeight } from "../../lib/geometry";
import { WOOD } from "../../lib/palette";
import { BRICKS, BUSHES, CONE, PIPES, TIMBER } from "./palette";

/**
 * Things that take their colour from the instance are painted in greys: white
 * where the colour shows fully, darker where it is in its own shade.
 */
const TINT_LIGHT = "#ffffff";
const TINT_SHADE = "#bdbdbd";

/** How far a tree's crown moves in the breeze. */
const CROWN_SWAY = 0.06;

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** A steady wobble between -1 and 1 for a point on a model: the same every time the model is built. */
function wobble(x: number, y: number, z: number, seed: number): number {
  return Math.sin(x * 3.1 + seed) * Math.cos(z * 2.7 - seed * 0.7) * 0.6 + Math.sin(y * 4.3 + x * 1.9 + seed * 1.3) * 0.4;
}

/** How far a model's corners reach from the upright line through its middle, and its lowest and highest corners. */
function extent(geometry: THREE.BufferGeometry): { wide: number; low: number; high: number } {
  const positions = geometry.attributes.position;
  let wide = 0;
  let low = Infinity;
  let high = -Infinity;
  for (let i = 0; i < positions.count; i++) {
    wide = Math.max(wide, Math.hypot(positions.getX(i), positions.getZ(i)));
    low = Math.min(low, positions.getY(i));
    high = Math.max(high, positions.getY(i));
  }
  return { wide, low, high };
}

/** Stretches a model and lifts it so its corners reach exactly `reach` from the upright line through its middle and span from `bottom` to `top`. */
function fit(geometry: THREE.BufferGeometry, reach: number, bottom: number, top: number): THREE.BufferGeometry {
  const { wide, low, high } = extent(geometry);
  at(geometry, { p: [0, -low, 0] });
  return at(geometry, { p: [0, bottom, 0], s: [reach / wide, (top - bottom) / (high - low), reach / wide] });
}

/** A box without the face underneath it, which lies on the ground or on another box and never shows. */
export function lidless(width: number, height: number, depth: number): THREE.BufferGeometry {
  const whole = box(width, height, depth).toNonIndexed();
  const positions = whole.attributes.position;
  const normals = whole.attributes.normal;
  const kept: number[] = [];
  const keptNormals: number[] = [];
  for (let i = 0; i < positions.count; i += 3) {
    if (normals.getY(i) < -0.5) continue;
    for (let k = 0; k < 3; k++) {
      kept.push(positions.getX(i + k), positions.getY(i + k), positions.getZ(i + k));
      keptNormals.push(normals.getX(i + k), normals.getY(i + k), normals.getZ(i + k));
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(kept, 3));
  geometry.setAttribute("normal", new THREE.Float32BufferAttribute(keptNormals, 3));
  return geometry;
}

/** Lumps of leaves merged into one crown, to be fitted to size and painted as one. */
function lumps(...parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  return merge(parts.map((each) => paint(each, TINT_LIGHT)));
}

// ---------------------------------------------------------------------------
// Trees and bushes
// ---------------------------------------------------------------------------

/** A tree's trunk, from a little under the ground up into its crown, in bark that keeps its own brown. */
function trunk(height: number, top: number, bottom: number): THREE.BufferGeometry {
  return paintGradient(at(cylinder(top, bottom, height, 7, true), { p: [0, height / 2 - 0.2, 0] }), WOOD.trunkDark, WOOD.trunk);
}

/** How high above the ground each kind of tree's crown begins, and how far up its trunk reaches into it. */
const CROWN = {
  round: { bottom: 2.0, trunkTop: 2.6, trunkThin: 0.2 },
  tall: { bottom: 1.8, trunkTop: 2.4, trunkThin: 0.15 },
} as const;

/**
 * A tree of the town. A round tree has a wide crown of one big lump of leaves
 * with four smaller ones round its foot; a tall tree has a narrow upright
 * crown like a flame. Each crown is painted in greys, lighter towards the top,
 * and takes the tree's own green; it moves in the breeze, and the trunk stands
 * still.
 */
export function buildTree(kind: TreeKind): THREE.BufferGeometry {
  const size = TREE_SIZE[kind];
  const { bottom, trunkTop, trunkThin } = CROWN[kind];
  const crown =
    kind === "round"
      ? lumps(
          at(ball(1.2, 1), { s: [1.25, 0.9, 1.25] }),
          ...[0.25, 1.85, 3.45, 5.05].map((angle) => at(ball(0.75, 0), { p: [Math.cos(angle) * 1.05, -0.3, Math.sin(angle) * 1.05] })),
        )
      : lumps(
          at(ball(1, 1), { s: [1, 2.3, 1] }),
          at(ball(0.55, 0), { p: [0.5, -0.9, 0.25] }),
          at(ball(0.5, 0), { p: [-0.45, -0.6, -0.35] }),
          at(ball(0.45, 0), { p: [-0.1, 0.2, 0.55] }),
        );
  fit(crown, size.reach * 0.97, bottom, size.height * 0.98);
  return merge([trunk(trunkTop + 0.2, trunkThin, size.trunk), madeOf(paintGradient(crown, TINT_SHADE, TINT_LIGHT, 1, CROWN_SWAY), "crown")]);
}

/** How many flowers a bush in flower wears, and how big each is across. */
const FLOWERS = { count: 6, size: 0.13 } as const;

/** A flat four-pointed flower on the outside of a bush, facing out from its middle. */
function flower(elevation: number, angle: number, colour: string): THREE.BufferGeometry {
  // On the main lump of leaves, which is a ball one across squashed a little from above.
  const squash = 0.85;
  const centre = new THREE.Vector3(Math.cos(elevation) * Math.cos(angle), squash * Math.sin(elevation), Math.cos(elevation) * Math.sin(angle));
  const out = new THREE.Vector3(centre.x, centre.y / (squash * squash), centre.z).normalize();
  centre.addScaledVector(out, 0.06);
  const side = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), out).normalize();
  const up = new THREE.Vector3().crossVectors(out, side).normalize();
  const point = (along: THREE.Vector3, sign: number) => centre.clone().addScaledVector(along, sign * FLOWERS.size);
  // Corners go round anticlockwise seen from outside, so the flower faces out.
  const corners = [point(side, 1), point(up, 1), point(side, -1), point(side, 1), point(side, -1), point(up, -1)];
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(corners.flatMap((corner) => corner.toArray()), 3));
  geometry.setAttribute("normal", new THREE.Float32BufferAttribute(corners.flatMap(() => out.toArray()), 3));
  return paint(geometry, colour);
}

/** A round bush that sits down into the ground and takes its own green; a bush in flower wears flowers in their own colours, which no tint changes. */
export function buildBush(flowers: boolean): THREE.BufferGeometry {
  const leaves = madeOf(paintGradient(lumps(at(ball(1, 1), { s: [1, 0.85, 1] }), at(ball(0.6, 0), { p: [0.55, 0.35, 0.3] })), TINT_SHADE, TINT_LIGHT, 1), "crown");
  const blooms = flowers
    ? Array.from({ length: FLOWERS.count }, (_, k) => flower(0.45 + (k % 2) * 0.35, 0.4 + k * ((Math.PI * 2) / FLOWERS.count), BUSHES.flowers[k % BUSHES.flowers.length]))
    : [];
  return leafy(fit(merge([leaves, ...blooms]), BUSH_SIZE.reach * 0.97, -0.2, BUSH_SIZE.height * 0.97));
}

// ---------------------------------------------------------------------------
// Stones and grass
// ---------------------------------------------------------------------------

/**
 * A rounded boulder in flat faces, exactly one across at its widest and one
 * high above its middle, with as much again below its middle to sink into the
 * ground. It is painted in greys, lighter towards the top, and takes each
 * stone's own colour.
 */
function stone(detail: number, seed: number): THREE.BufferGeometry {
  const rough = ball(1, detail);
  const positions = rough.attributes.position;
  const point = new THREE.Vector3();
  for (let i = 0; i < positions.count; i++) {
    point.fromBufferAttribute(positions, i);
    point.multiplyScalar(1 + 0.14 * wobble(point.x, point.y, point.z, seed));
    positions.setXYZ(i, point.x, point.y, point.z);
  }
  const { wide, high } = extent(rough);
  return madeOf(paintGradient(faceted(at(rough, { s: [1 / wide, 1 / high, 1 / wide] })), TINT_SHADE, TINT_LIGHT, 1), "rock");
}

/** A boulder: big enough to stop the digger. */
export function buildRock(): THREE.BufferGeometry {
  return stone(1, 2.3);
}

/** A pebble: the same stone in a handful of faces, for the many small ones that only lie about. */
export function buildPebble(): THREE.BufferGeometry {
  return stone(0, 5.2);
}

/** A tuft of grass that leans in the breeze. Painted in greys; the instance tint gives it its green. */
export function buildTuft(): THREE.BufferGeometry {
  const blade = (lean: number, turn: number, height: number) => {
    const geometry = new THREE.ConeGeometry(0.05, height, 3, 1, true).deleteAttribute("uv");
    at(geometry, { p: [0, height / 2, 0] });
    // Its foot exactly on the ground, where nothing sways.
    const positions = geometry.attributes.position;
    for (let i = 0; i < positions.count; i++) if (Math.abs(positions.getY(i)) < 1e-6) positions.setY(i, 0);
    // Each blade leans out its own way, its foot staying on the ground.
    geometry.applyMatrix4(new THREE.Matrix4().set(1, lean, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1));
    at(geometry, { r: [0, turn, 0] });
    return madeOf(paintGradient(normalsUp(geometry), "#cfcfcf", "#ffffff", 1), "blade");
  };
  return swayByHeight(
    merge([blade(0.3, 0, 0.7), blade(0.5, 1.1, 0.52), blade(0.38, 2.2, 0.64), blade(0.55, 3.3, 0.46), blade(0.28, 4.4, 0.6), blade(0.45, 5.4, 0.55)]),
    0.09,
  );
}

// ---------------------------------------------------------------------------
// The builders' things
// ---------------------------------------------------------------------------

/** How far a cone's square foot reaches out from its middle, and how tall the cone stands. */
export const CONE_SIZE = { half: 0.2, height: 0.7 } as const;

/** A traffic cone: orange, with a white band round it, on a square dark foot. */
export function buildCone(): THREE.BufferGeometry {
  const foot = 0.05;
  const top = CONE_SIZE.height;
  const radiusAt = (y: number) => 0.16 + ((0.035 - 0.16) * (y - foot)) / (top - foot);
  const ring = (from: number, to: number, colour: string) => paint(at(cylinder(radiusAt(to), radiusAt(from), to - from, 6, true), { p: [0, (from + to) / 2, 0] }), colour);
  return merge([
    paint(at(lidless(2 * CONE_SIZE.half, foot, 2 * CONE_SIZE.half), { p: [0, foot / 2, 0] }), CONE.foot),
    ring(foot, 0.28, CONE.body),
    ring(0.28, 0.44, CONE.band),
    ring(0.44, top, CONE.body),
    paint(at(disc(radiusAt(top), 6), { p: [0, top, 0] }), CONE.body),
  ]);
}

/** How high one pallet stands, and so how far above it the next one in a stack lies. */
export const PALLET_HEIGHT = 0.15;

/** How far a pallet reaches out from its middle along its runners, and across them. */
export const PALLET_SIZE = { long: 0.6, wide: 0.4 } as const;

/** A wooden pallet lying flat: three runners underneath and four boards across them. */
export function buildPallet(): THREE.BufferGeometry {
  const { long, wide } = PALLET_SIZE;
  const runner = 0.1;
  const board = PALLET_HEIGHT - runner;
  const plank = (width: number, height: number, depth: number, x: number, y: number, z: number, colour: string) =>
    paint(at(lidless(width, height, depth), { p: [x, y + height / 2, z] }), colour);
  return merge([
    ...[-(wide - 0.06), 0, wide - 0.06].map((z) => plank(2 * long, runner, 0.12, 0, 0, z, TIMBER.dark)),
    ...[-0.45, -0.15, 0.15, 0.45].map((x) => plank(0.24, board, 2 * wide, x, runner, 0, TIMBER.light)),
  ]);
}

/** How far a stack of bricks reaches out each way from its middle (a brick is as long as three side by side are wide), and how high it stands. */
export const BRICK_STACK_SIZE = { half: 0.45, high: 0.6 } as const;

/** A stack of new bricks: three courses of three, each course lying across the one below, every brick in its own shade of brick red. */
export function buildBrickStack(): THREE.BufferGeometry {
  const long = 2 * BRICK_STACK_SIZE.half;
  const wide = long / 3;
  const high = BRICK_STACK_SIZE.high / 3;
  const seam = 0.014;
  const bricks: THREE.BufferGeometry[] = [];
  for (let course = 0; course < 3; course++) {
    const across = course % 2 === 1;
    for (let k = 0; k < 3; k++) {
      const offset = (k - 1) * wide;
      bricks.push(
        paint(
          at(lidless(long, high, wide - seam), { p: [across ? offset : 0, course * high + high / 2, across ? 0 : offset], r: [0, across ? Math.PI / 2 : 0, 0] }),
          BRICKS[(course + k * 2) % BRICKS.length],
        ),
      );
    }
  }
  return merge(bricks);
}

/** How far a stack of pipes reaches out from its middle along the pipes and across them, and how high it stands: two pipes side by side and one on top. */
export const PIPE_STACK_SIZE = { long: 0.9, wide: 0.4, high: 0.2 * (2 + Math.sqrt(3)) } as const;

/** A stack of pipes on their sides, two on the ground and one in the dip between them, in greys that take the stack's colour, with dark open ends. */
export function buildPipeStack(): THREE.BufferGeometry {
  const radius = PIPE_STACK_SIZE.wide / 2;
  const length = 2 * PIPE_STACK_SIZE.long;
  const sides = 7;
  const pipe = (y: number, z: number) => [
    paintGradient(at(cylinder(radius, radius, length, sides, true), { p: [0, y, z], r: [0, 0, Math.PI / 2] }), TINT_SHADE, TINT_LIGHT, 1),
    // The dark inside closes each open end right at its edge, so that nobody looks at the back of the pipe's wall.
    ...[-1, 1].map((end) => paint(at(disc(radius, sides).rotateY(-Math.PI / 2), { p: [end * (length / 2), y, z], r: [0, 0, -end * (Math.PI / 2)] }), PIPES.inside)),
  ];
  const stack = merge([...pipe(radius, -radius), ...pipe(radius, radius), ...pipe(radius + radius * Math.sqrt(3), 0)]);
  // Down onto the ground, lowest corner first.
  return at(stack, { p: [0, -extent(stack).low, 0] });
}
