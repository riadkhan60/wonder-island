/**
 * The eleven things of Sadie's letter game: an apple for A, a bell for B, a
 * carrot for C, an egg for E, a hat for H, a kite for K, a leaf for L, a
 * mushroom for M, a pumpkin for P, a sun for S and an umbrella for U.
 *
 * Each is about 0.9 across, centred on the origin, and rests on y = 0. A child
 * looks down at the mat from the front, so a thing that is known by its side
 * (the bell, the mushroom, the umbrella...) is modelled standing up and facing
 * +z, and then put down the way it would lie on a table: on its back, or
 * leaning back on its rim, with its top pointing away from the child.
 */
import * as THREE from "three";
import type { ThingKind } from "@/game/logic/minigames";
import {
  at,
  ball,
  cone,
  cylinder,
  disc,
  dome,
  extrude,
  merge,
  paint,
  paintGradient,
  part,
  rod,
  torus,
  type Vec3,
} from "../lib/geometry";
import { mapleLeafShape } from "../lib/leaves";
import { GAME_THINGS, MILO } from "../lib/palette";
import { pumpkinCrown, pumpkinParts, type PumpkinShape } from "../lib/pumpkin";

type Point = readonly [number, number];

/** Leans a model that stands facing +z back about its foot, by an angle from upright. */
function leanBack(parts: THREE.BufferGeometry[], angle: number): THREE.BufferGeometry[] {
  return parts.map((piece) => at(piece, { r: [-angle, 0, 0] }));
}

/** Lays a model that stands facing +z flat on its back. `depth` squeezes it from front to back first, so it lies low. */
function onItsBack(parts: THREE.BufferGeometry[], depth = 1): THREE.BufferGeometry[] {
  return leanBack(
    parts.map((piece) => at(piece, { s: [1, 1, depth] })),
    Math.PI / 2,
  );
}

/** Centres a thing over the origin and rests it on the mat. */
function settle(geometry: THREE.BufferGeometry): THREE.BufferGeometry {
  geometry.computeBoundingBox();
  const box = geometry.boundingBox!;
  geometry.translate(-(box.min.x + box.max.x) / 2, -box.min.y, -(box.min.z + box.max.z) / 2);
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  return geometry;
}

/** A flat triangle of cloth or paper, standing in the plane that faces +z. */
function flatTriangle(a: Point, b: Point, c: Point): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(a[0], a[1]);
  shape.lineTo(b[0], b[1]);
  shape.lineTo(c[0], c[1]);
  shape.closePath();
  return extrude(shape, 0.035, 0.01, 1);
}

// ---------------------------------------------------------------------------

/** A: a red apple with a stalk and a leaf. */
function apple(): THREE.BufferGeometry[] {
  const c = GAME_THINGS.apple;
  // Two round cheeks side by side, with a dip between them where the stalk grows.
  const cheek = (x: number) => paintGradient(at(ball(0.34, 2), { p: [x, 0.33, 0], s: [1, 0.97, 1] }), c.shade, c.skin);
  return [
    cheek(-0.07),
    cheek(0.07),
    part(ball(0.07, 1), c.shine, { p: [-0.19, 0.555, 0.2], s: [1, 0.75, 0.75] }),
    part(cylinder(0.02, 0.03, 0.2, 6), c.stalk, { p: [0.015, 0.7, 0], r: [0, 0, -0.18] }),
    part(ball(0.14, 1), c.leaf, { p: [0.15, 0.74, 0.01], r: [0, 0, 0.45], s: [1.25, 0.2, 0.65] }),
  ];
}

/** B: a golden bell with a red bow. */
function bell(): THREE.BufferGeometry[] {
  const c = GAME_THINGS.bell;
  return onItsBack(
    [
      paintGradient(at(dome(0.27, 14, 5), { p: [0, 0.5, 0], s: [1, 1.1, 1] }), c.metal, c.light),
      paintGradient(at(cylinder(0.27, 0.31, 0.2, 14, true), { p: [0, 0.4, 0] }), c.shade, c.metal),
      paintGradient(at(cylinder(0.31, 0.45, 0.22, 14, true), { p: [0, 0.19, 0] }), c.shade, c.metal),
      part(torus(0.45, 0.045, 18, 5), c.light, { p: [0, 0.08, 0], r: [Math.PI / 2, 0, 0] }),
      // Underneath it is dark, and the clapper hangs out.
      part(disc(0.44, 14), c.clapper, { p: [0, 0.09, 0], r: [Math.PI, 0, 0] }),
      part(ball(0.11, 1), c.clapper, { p: [0, 0, 0] }),
      // A loop to hang it by, and the bow.
      part(torus(0.075, 0.028, 10, 5), c.shade, { p: [0, 0.84, 0] }),
      part(ball(0.1, 1), c.ribbon, { p: [-0.12, 0.74, 0.2], r: [0, 0, 0.35], s: [1.3, 0.75, 0.5] }),
      part(ball(0.1, 1), c.ribbon, { p: [0.12, 0.74, 0.2], r: [0, 0, -0.35], s: [1.3, 0.75, 0.5] }),
      part(ball(0.05, 1), c.ribbonDark, { p: [0, 0.73, 0.24] }),
    ],
    0.55,
  );
}

/** C: a carrot with its green top. */
function carrot(): THREE.BufferGeometry[] {
  const c = GAME_THINGS.carrot;
  const root = 0.7;
  const thick = 0.17;
  /** A line across the carrot, where it shows from above. */
  const line = (y: number, from: number) =>
    part(torus((thick * y) / root + 0.004, 0.012, 10, 4, Math.PI * 0.55), c.line, { p: [0, y, 0], r: [Math.PI / 2, 0, from] });
  return leanBack(
    [
      // Point down.
      paintGradient(at(cone(thick, root, 12), { p: [0, root / 2, 0], r: [Math.PI, 0, 0] }), c.shade, c.root),
      part(ball(thick, 1), c.root, { p: [0, root, 0], s: [1, 0.45, 1] }),
      line(0.22, 0.9),
      line(0.38, 0.35),
      line(0.54, 0.75),
      part(cone(0.075, 0.36, 6), c.top, { p: [0, root + 0.2, 0], s: [1, 1, 0.6] }),
      part(cone(0.065, 0.3, 6), c.topLight, { p: [-0.11, root + 0.15, 0], r: [0, 0, 0.5], s: [1, 1, 0.6] }),
      part(cone(0.065, 0.3, 6), c.topLight, { p: [0.11, root + 0.15, 0], r: [0, 0, -0.5], s: [1, 1, 0.6] }),
    ],
    // It lies along its side, so its thick end is a little higher than its point.
    Math.PI / 2 - Math.atan2(thick, root),
  );
}

/** E: a brown egg with speckles. */
function egg(): THREE.BufferGeometry[] {
  const c = GAME_THINGS.egg;
  const width = 0.31;
  const below = 0.37;
  const above = 0.46;
  /** Where a point of a ball ends up on the egg: plump at the bottom, pointed at the top. */
  const onEgg = (x: number, y: number, z: number): Vec3 => {
    const taper = 1 - 0.16 * y;
    return [x * width * taper, below + (y > 0 ? y * above : y * below), z * width * taper];
  };
  const shell = ball(1, 3);
  const positions = shell.attributes.position;
  for (let i = 0; i < positions.count; i++) {
    positions.setXYZ(i, ...onEgg(positions.getX(i), positions.getY(i), positions.getZ(i)));
  }
  // Speckles on the side that faces up once the egg lies down.
  const speckles: readonly Point[] = [
    [-0.3, 0.5],
    [0.25, 0.6],
    [0.05, 0.2],
    [-0.45, 0.05],
    [0.42, 0.1],
    [-0.15, -0.3],
    [0.28, -0.35],
    [-0.05, 0.78],
    [0.1, -0.62],
  ];
  return onItsBack(
    [
      paintGradient(shell, c.shade, c.shell),
      ...speckles.map(([x, y]) => part(ball(0.026, 0), c.speckle, { p: onEgg(x, y, Math.sqrt(1 - x * x - y * y)) })),
      part(ball(0.06, 1), c.shine, { p: onEgg(-0.42, 0.42, 0.82), s: [1, 1.3, 0.5] }),
    ],
    0.85,
  );
}

/** H: a straw hat with a red band and a bow. */
function hat(): THREE.BufferGeometry[] {
  const c = GAME_THINGS.hat;
  return [
    // A wide brim, turned up a little at its edge.
    paintGradient(at(cylinder(0.47, 0.45, 0.045, 22), { p: [0, 0.0225, 0] }), c.shade, c.straw),
    part(torus(0.46, 0.03, 22, 5), c.straw, { p: [0, 0.045, 0], r: [Math.PI / 2, 0, 0] }),
    part(torus(0.37, 0.012, 22, 4), c.shade, { p: [0, 0.047, 0], r: [Math.PI / 2, 0, 0] }),
    // The crown.
    paintGradient(at(cylinder(0.25, 0.27, 0.16, 16, true), { p: [0, 0.125, 0] }), c.shade, c.straw),
    paintGradient(at(dome(0.25, 16, 5), { p: [0, 0.205, 0], s: [1, 0.62, 1] }), c.straw, c.light),
    part(torus(0.268, 0.04, 18, 5), c.band, { p: [0, 0.095, 0], r: [Math.PI / 2, 0, 0] }),
    part(ball(0.075, 1), c.band, { p: [-0.085, 0.1, 0.3], r: [0, 0, 0.3], s: [1.3, 0.8, 0.6] }),
    part(ball(0.075, 1), c.band, { p: [0.085, 0.1, 0.3], r: [0, 0, -0.3], s: [1.3, 0.8, 0.6] }),
    part(ball(0.04, 1), c.bandDark, { p: [0, 0.1, 0.325] }),
  ];
}

/** K: a kite with a tail of bows. */
function kite(): THREE.BufferGeometry[] {
  const c = GAME_THINGS.kite;
  const top: Point = [0, 0.36];
  const right: Point = [0.28, 0.08];
  const bottom: Point = [0, -0.34];
  const left: Point = [-0.28, 0.08];
  const cross: Point = [0, 0.08];
  // The string of the tail wanders from side to side, with a bow at every turn.
  const tail: readonly Point[] = [bottom, [0.07, -0.44], [-0.03, -0.54], [0.06, -0.64]];
  const onKite = ([x, y]: Point, z: number): Vec3 => [x, y, z];
  const bow = ([x, y]: Point, color: string) => [
    part(ball(0.05, 1), color, { p: [x - 0.045, y, 0.02], r: [0, 0, 0.4], s: [1.25, 0.6, 0.5] }),
    part(ball(0.05, 1), color, { p: [x + 0.045, y, 0.02], r: [0, 0, -0.4], s: [1.25, 0.6, 0.5] }),
  ];
  return onItsBack([
    paint(flatTriangle(cross, top, right), c.light),
    paint(flatTriangle(cross, right, bottom), c.dark),
    paint(flatTriangle(cross, bottom, left), c.light),
    paint(flatTriangle(cross, left, top), c.dark),
    // The two sticks that hold it open.
    part(rod(onKite(top, 0.03), onKite(bottom, 0.03), 0.012, 5), c.stick),
    part(rod(onKite(left, 0.03), onKite(right, 0.03), 0.012, 5), c.stick),
    ...tail.slice(1).map((point, i) => part(rod(onKite(tail[i], 0.01), onKite(point, 0.01), 0.01, 5), c.string)),
    ...tail.slice(1).flatMap((point, i) => bow(point, c.bows[i % c.bows.length])),
  ]);
}

/** L: a green leaf from a maple tree. */
function leaf(): THREE.BufferGeometry[] {
  const c = GAME_THINGS.leaf;
  const size = 0.9;
  const foot: Point = [0, -0.42];
  /** A vein from the foot of the leaf out towards one of its points, lying on the blade. */
  const vein = (x: number, y: number) =>
    part(rod([foot[0] * size, foot[1] * size, 0], [x * size, y * size, 0], 0.013, 5), c.vein, { p: [0, 0, 0.03], s: [1, 1, 0.6] });
  return onItsBack([
    paintGradient(extrude(mapleLeafShape(size), 0.035, 0.012, 1), c.bladeDark, c.blade),
    vein(0, 0.42),
    vein(0.4, 0.09),
    vein(-0.4, 0.09),
    vein(0.22, 0.28),
    vein(-0.22, 0.28),
    vein(0.36, -0.28),
    vein(-0.36, -0.28),
    part(rod([0, -0.4 * size, 0], [0.02, -0.62 * size, 0], 0.02, 6), c.vein),
  ]);
}

/** M: a red mushroom with white dots. */
function mushroom(): THREE.BufferGeometry[] {
  const c = GAME_THINGS.mushroom;
  const cap = { radius: 0.43, height: 0.344, foot: 0.4 };
  const stemFoot = 0.18;
  // The dots a child sees on the cap: how far to the side, how far up it, and how big.
  const dots: readonly (readonly [number, number, number])[] = [
    [0, 0.45, 0.075],
    [-0.45, 0.3, 0.06],
    [0.5, 0.35, 0.065],
    [-0.3, 0.78, 0.05],
    [0.2, 0.82, 0.045],
    [-0.78, 0.15, 0.05],
    [0.82, 0.12, 0.045],
    [-0.08, 0.08, 0.05],
  ];
  return leanBack(
    [
      paintGradient(at(cylinder(0.13, stemFoot, 0.44, 12), { p: [0, 0.22, 0] }), c.stemShade, c.stem),
      part(disc(0.4, 16), c.stem, { p: [0, cap.foot - 0.005, 0], r: [Math.PI, 0, 0] }),
      paintGradient(at(dome(cap.radius, 16, 6), { p: [0, cap.foot, 0], s: [1, cap.height / cap.radius, 1] }), c.capShade, c.cap),
      ...dots.map(([across, up, size]) =>
        part(ball(size, 1), c.dot, {
          p: [
            across * cap.radius * 0.97,
            cap.foot + up * cap.height * 0.97,
            Math.sqrt(1 - across * across - up * up) * cap.radius * 0.97,
          ],
        }),
      ),
    ],
    // It lies the way a mushroom does: on the rim of its cap and the foot of its stem.
    Math.PI / 2 - Math.atan2(cap.radius - stemFoot, cap.foot),
  );
}

/** P: a pumpkin with a crooked stalk and a leaf. */
function pumpkin(): THREE.BufferGeometry[] {
  const c = GAME_THINGS.pumpkin;
  const shape: PumpkinShape = { radius: 0.43, squash: 0.76, ribs: 8, crease: 0.16, aroundPerRib: 4, rings: 8 };
  // Seen from straight above a pumpkin is an orange ball. Tipped back a little, and with
  // its creases painted darker, it shows its ribs and its stalk at once.
  return leanBack(
    [
      ...pumpkinParts(shape, { bottom: c.shade, top: c.skin, creaseShade: 0.24, stalk: c.stalk }),
      part(ball(0.12, 1), c.leaf, { p: [0.14, pumpkinCrown(shape) + 0.06, 0.05], r: [0, 0.4, 0.3], s: [1.3, 0.2, 0.8] }),
    ],
    0.4,
  );
}

/** S: a smiling sun. */
function sun(): THREE.BufferGeometry[] {
  const c = GAME_THINGS.sun;
  const rays = 10;
  const face = { radius: 0.3, thick: 0.09 };
  /** How high the face is at a place on it, so that eyes and a smile can lie on it. */
  const skin = (x: number, z: number) => face.thick * (1 + Math.sqrt(Math.max(0, 1 - (x * x + z * z) / face.radius ** 2)));
  const parts = [paintGradient(at(ball(face.radius, 2), { p: [0, face.thick, 0], s: [1, face.thick / face.radius, 1] }), c.shade, c.face)];
  for (let i = 0; i < rays; i++) {
    // A pointed ray, pressed flat: first it points to the front, then it is turned to its place round the face.
    const ray = at(at(cone(0.075, 0.2, 4), { r: [Math.PI / 2, 0, 0] }), { p: [0, face.thick * 0.6, face.radius + 0.07], s: [1, 0.4, 1] });
    parts.push(paint(at(ray, { r: [0, (i / rays) * Math.PI * 2, 0] }), c.ray));
  }
  parts.push(
    // The top of the sun is the far side of it, so its eyes are there and its smile is nearer.
    part(ball(0.035, 1), MILO.eye, { p: [-0.1, skin(0.1, 0.06), -0.06], s: [1, 0.4, 1.25] }),
    part(ball(0.035, 1), MILO.eye, { p: [0.1, skin(0.1, 0.06), -0.06], s: [1, 0.4, 1.25] }),
    part(torus(0.1, 0.014, 10, 4, Math.PI), MILO.eye, { p: [0, skin(0.07, 0.07) - 0.004, 0.02], r: [Math.PI / 2, 0, 0] }),
    part(ball(0.045, 1), c.cheek, { p: [-0.18, skin(0.18, 0.05), 0.05], s: [1, 0.3, 0.8] }),
    part(ball(0.045, 1), c.cheek, { p: [0.18, skin(0.18, 0.05), 0.05], s: [1, 0.3, 0.8] }),
  );
  return parts;
}

/** U: an open umbrella with a hooked handle. */
function umbrella(): THREE.BufferGeometry[] {
  const c = GAME_THINGS.umbrella;
  const panels = 8;
  const foot = 0.42;
  const radius = 0.47;
  const canopy = at(dome(radius, panels, 6), { p: [0, foot, 0], s: [1, 0.62, 1] }).toNonIndexed();
  // Every other panel of the canopy is the darker purple, and so is its underside.
  const positions = canopy.attributes.position;
  const colors = new Float32Array(positions.count * 3);
  const light = new THREE.Color(c.light);
  const dark = new THREE.Color(c.dark);
  const under = new THREE.Color(c.under);
  for (let i = 0; i < positions.count; i += 3) {
    const x = (positions.getX(i) + positions.getX(i + 1) + positions.getX(i + 2)) / 3;
    const y = (positions.getY(i) + positions.getY(i + 1) + positions.getY(i + 2)) / 3;
    const z = (positions.getZ(i) + positions.getZ(i + 1) + positions.getZ(i + 2)) / 3;
    const panel = Math.floor(((Math.atan2(z, x) + Math.PI * 2) % (Math.PI * 2)) / ((Math.PI * 2) / panels));
    const color = y < foot + 1e-4 ? under : panel % 2 === 0 ? light : dark;
    for (let k = 0; k < 3; k++) color.toArray(colors, (i + k) * 3);
  }
  canopy.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  canopy.setAttribute("traits", new THREE.BufferAttribute(new Float32Array(positions.count * 2), 2));
  // A little knob at the end of every rib.
  const knobs = Array.from({ length: panels }, (_, i) => {
    const angle = (i / panels) * Math.PI * 2;
    return part(ball(0.026, 0), c.tip, { p: [Math.cos(angle) * radius, foot, Math.sin(angle) * radius] });
  });
  return leanBack(
    [
      canopy,
      ...knobs,
      part(cone(0.03, 0.1, 6), c.tip, { p: [0, foot + 0.33, 0] }),
      part(rod([0, foot + 0.02, 0], [0, 0.07, 0], 0.02, 6), c.handle),
      // The hook of the handle.
      part(torus(0.07, 0.022, 10, 5, Math.PI), c.handle, { p: [0.07, 0.07, 0], r: [0, 0, Math.PI] }),
      part(ball(0.03, 0), c.handle, { p: [0.14, 0.07, 0] }),
    ],
    // Put down open, an umbrella rests on the rim of its canopy and on its handle.
    0.76,
  );
}

const builders: Record<ThingKind, () => THREE.BufferGeometry[]> = {
  apple,
  bell,
  carrot,
  egg,
  hat,
  kite,
  leaf,
  mushroom,
  pumpkin,
  sun,
  umbrella,
};

const cache = new Map<string, THREE.BufferGeometry>();

function isThing(name: string): name is ThingKind {
  return name in builders;
}

/** One of the eleven things, ready to be picked up. Built once and shared. */
export function thingGeometry(name: string): THREE.BufferGeometry {
  const kind: ThingKind = isThing(name) ? name : "apple";
  let geometry = cache.get(kind);
  if (!geometry) {
    geometry = settle(merge(builders[kind]()));
    cache.set(kind, geometry);
  }
  return geometry;
}
