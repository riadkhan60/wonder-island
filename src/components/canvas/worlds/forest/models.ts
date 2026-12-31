/**
 * What stands and grows in Rainbow Forest, as plain models: nothing is placed
 * or drawn here. The forest puts them where they belong, and the storybook
 * stands some of them round whoever lives there.
 */
import * as THREE from "three";
import { createRng } from "@/game/core/rng";
import { WORLD } from "@/game/world/forest/config";
import type { BouncerSpec, StepSpec } from "@/game/world/types";
import {
  at,
  ball,
  box,
  capsule,
  cone,
  cylinder,
  dome,
  faceted,
  leafy,
  madeOf,
  merge,
  normalsUp,
  paint,
  paintGradient,
  part,
  softBox,
  swayByHeight,
  torus,
} from "../../lib/geometry";
import { MILO, WOOD } from "../../lib/palette";
import { HOUSE } from "./palette";

/** Canopy parts are painted in greys and take their colour from the instance tint. */
const LEAF_LIGHT = "#ffffff";
const LEAF_SHADE = "#bdbdbd";
const CANOPY_SWAY = 0.045;

function trunk(height: number, top: number, bottom: number): THREE.BufferGeometry {
  return paintGradient(at(cylinder(top, bottom, height, 7, true), { p: [0, height / 2 - 0.2, 0] }), WOOD.trunkDark, WOOD.trunk);
}

function leaves(geometry: THREE.BufferGeometry, made: "crown" | "needle" = "crown"): THREE.BufferGeometry {
  return madeOf(paintGradient(geometry, LEAF_SHADE, LEAF_LIGHT, 1, CANOPY_SWAY), made);
}

/** A classic lollipop tree: one big round crown with two smaller puffs. */
export function buildRoundTree(): THREE.BufferGeometry {
  return merge([
    trunk(2.1, 0.17, 0.3),
    leaves(at(ball(1.3, 2), { p: [0, 2.75, 0], s: [1, 0.94, 1] })),
    leaves(at(ball(0.72, 1), { p: [0.92, 2.2, 0.3] })),
    leaves(at(ball(0.64, 1), { p: [-0.78, 2.3, -0.55] })),
  ]);
}

/** A fluffy tree made of several soft puffs, like a cloud on a stick. */
export function buildCloudTree(): THREE.BufferGeometry {
  return merge([
    trunk(2.3, 0.15, 0.27),
    leaves(at(ball(1.0, 2), { p: [0, 2.7, 0] })),
    leaves(at(ball(0.82, 1), { p: [0.95, 2.35, 0.15] })),
    leaves(at(ball(0.86, 1), { p: [-0.92, 2.4, -0.2] })),
    leaves(at(ball(0.74, 1), { p: [0.1, 3.5, -0.05] })),
    leaves(at(ball(0.6, 1), { p: [-0.1, 2.3, 0.85] })),
  ]);
}

/** A pointy pine built from three stacked cones. */
export function buildPineTree(): THREE.BufferGeometry {
  return merge([
    trunk(1.3, 0.2, 0.3),
    leaves(at(cone(1.2, 1.7, 9), { p: [0, 1.7, 0] }), "needle"),
    leaves(at(cone(0.95, 1.5, 9), { p: [0, 2.65, 0] }), "needle"),
    leaves(at(cone(0.66, 1.3, 9), { p: [0, 3.55, 0] }), "needle"),
  ]);
}

const STEM = "#62bf73";
const STEM_DARK = "#4fae66";

/**
 * A ring of flat, pointed petals around the origin. Each petal is two
 * triangles, drawn on both sides so it is visible from any angle.
 */
function petals(count: number, radius: number, lift: number, width = 0.5): THREE.BufferGeometry {
  const positions: number[] = [];
  const push = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3) => {
    positions.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
  };
  const centre = new THREE.Vector3(0, 0, 0);
  for (let k = 0; k < count; k++) {
    const angle = (k / count) * Math.PI * 2;
    const side = (Math.PI / count) * (0.6 + width * 0.6);
    const tip = new THREE.Vector3(Math.cos(angle) * radius, lift, Math.sin(angle) * radius);
    const left = new THREE.Vector3(
      Math.cos(angle - side) * radius * 0.62,
      lift * 0.55,
      Math.sin(angle - side) * radius * 0.62,
    );
    const right = new THREE.Vector3(
      Math.cos(angle + side) * radius * 0.62,
      lift * 0.55,
      Math.sin(angle + side) * radius * 0.62,
    );
    // Top side, then the underside.
    push(centre, tip, left);
    push(centre, right, tip);
    push(centre, left, tip);
    push(centre, tip, right);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.computeVertexNormals();
  return geometry;
}

export function buildFlower(): THREE.BufferGeometry {
  const stem = swayByHeight(part(cylinder(0.016, 0.022, 0.42, 3, true), STEM, { p: [0, 0.21, 0] }), 0.05);
  const head = madeOf(paint(normalsUp(at(petals(5, 0.17, 0.05), { p: [0, 0.42, 0], r: [0.3, 0, 0] })), "#ffffff", 1, 0.05), "petal");
  const centre = paint(
    at(new THREE.OctahedronGeometry(0.055, 0).deleteAttribute("uv"), { p: [0, 0.445, 0.012], s: [1, 0.6, 1] }),
    "#ffd84a",
    0,
    0.05,
  );
  return merge([stem, head, centre]);
}

export function buildGrass(): THREE.BufferGeometry {
  const blade = (lean: number, turn: number, height: number) => {
    const geometry = new THREE.ConeGeometry(0.06, height, 3, 1, true).deleteAttribute("uv");
    at(geometry, { p: [0, height / 2, 0] });
    at(geometry, { r: [lean, turn, 0] });
    return swayByHeight(madeOf(paintGradient(normalsUp(geometry), "#d2d2d2", "#ffffff", 1), "blade"), 0.06);
  };
  return merge([blade(0.25, 0, 0.34), blade(0.3, 2.2, 0.28), blade(0.22, 4.3, 0.24)]);
}

export function buildRock(): THREE.BufferGeometry {
  const geometry = ball(1, 1);
  const rng = createRng(WORLD.seed + 808);
  const positions = geometry.attributes.position;
  for (let i = 0; i < positions.count; i++) {
    const bump = 0.84 + rng() * 0.3;
    positions.setXYZ(i, positions.getX(i) * bump, positions.getY(i) * bump, positions.getZ(i) * bump);
  }
  return madeOf(paintGradient(faceted(geometry), "#a9a9a9", "#ffffff", 1), "rock");
}

export function buildBush(): THREE.BufferGeometry {
  const leaf = (geometry: THREE.BufferGeometry) => madeOf(paintGradient(geometry, "#b5b5b5", "#ffffff", 1, 0.02), "crown");
  const berry = (x: number, y: number, z: number) =>
    paint(at(new THREE.OctahedronGeometry(0.07, 0).deleteAttribute("uv"), { p: [x, y, z] }), "#ff7d9c", 0, 0.02);
  return leafy(
    merge([
      leaf(at(ball(0.58, 1), { p: [0, 0.4, 0], s: [1, 0.85, 1] })),
      leaf(at(ball(0.44, 1), { p: [0.5, 0.3, 0.12] })),
      leaf(at(ball(0.4, 1), { p: [-0.46, 0.28, -0.15] })),
      berry(0.2, 0.83, 0.25),
      berry(-0.3, 0.7, 0.3),
      berry(0.62, 0.62, 0.35),
      berry(-0.1, 0.78, -0.35),
    ]),
  );
}

export function buildToadstool(): THREE.BufferGeometry {
  const dot = (x: number, y: number, z: number) =>
    paint(at(new THREE.OctahedronGeometry(0.035, 0).deleteAttribute("uv"), { p: [x, y, z], s: [1, 0.5, 1] }), "#ffffff");
  return merge([
    part(cylinder(0.055, 0.08, 0.24, 6, true), "#fff4e2", { p: [0, 0.12, 0] }),
    paintGradient(at(dome(0.22, 8, 3), { p: [0, 0.22, 0], s: [1, 0.8, 1] }), "#d9d9d9", "#ffffff", 1),
    dot(0.0, 0.4, 0.0),
    dot(0.12, 0.345, 0.07),
    dot(-0.11, 0.34, 0.09),
    dot(0.02, 0.33, -0.14),
  ]);
}

export function buildLilyPad(): THREE.BufferGeometry {
  const pad = new THREE.CircleGeometry(0.5, 10, 0.3, Math.PI * 2 - 0.6).deleteAttribute("uv");
  pad.rotateX(-Math.PI / 2);
  return merge([paint(pad, "#6fd49a")]);
}

export function buildLotus(): THREE.BufferGeometry {
  return merge([
    paint(at(petals(6, 0.2, 0.13, 0.7), { p: [0, 0.02, 0] }), "#ffb3d1"),
    paint(at(petals(5, 0.12, 0.14, 0.7), { p: [0, 0.03, 0], r: [0, 0.6, 0] }), "#ffd3e4"),
    paint(at(new THREE.OctahedronGeometry(0.045, 0).deleteAttribute("uv"), { p: [0, 0.07, 0] }), "#ffe066"),
  ]);
}

export function buildReeds(): THREE.BufferGeometry {
  const stalk = (x: number, z: number, height: number, lean: number) => {
    const stem = part(cylinder(0.018, 0.028, height, 4, true), STEM_DARK, { p: [0, height / 2, 0] });
    const head = part(capsule(0.05, 0.18, 6, 2), "#9a6a45", { p: [0, height + 0.05, 0] });
    return [stem, head].map((geometry) => at(geometry, { p: [x, 0, z], r: [lean, 0, lean * 0.6] }));
  };
  const leaf = (x: number, z: number, height: number, lean: number, turn: number) => {
    const geometry = new THREE.ConeGeometry(0.045, height, 3, 1, true).deleteAttribute("uv");
    at(geometry, { p: [0, height / 2, 0] });
    at(geometry, { p: [x, 0, z], r: [lean, turn, 0] });
    return paint(geometry, STEM);
  };
  const parts = [
    ...stalk(0, 0, 1.15, 0.05),
    ...stalk(0.16, 0.1, 0.9, -0.1),
    ...stalk(-0.13, 0.12, 1.0, 0.12),
    leaf(0.05, -0.1, 0.8, 0.3, 0.5),
    leaf(-0.1, -0.02, 0.7, 0.34, 3.4),
  ];
  return swayByHeight(merge(parts), 0.07);
}

export function buildStump(stump: StepSpec): THREE.BufferGeometry {
  const { radius, height } = stump;
  const ring = (inner: number, outer: number) => {
    const geometry = new THREE.RingGeometry(inner, outer, 14).deleteAttribute("uv");
    geometry.rotateX(-Math.PI / 2);
    return part(geometry, "#dcb886", { p: [0, height + 0.012, 0] });
  };
  const root = (angle: number) =>
    part(ball(0.3, 1), WOOD.trunkDark, {
      p: [Math.cos(angle) * radius * 0.95, 0.08, Math.sin(angle) * radius * 0.95],
      s: [1.2, 0.8, 1.2],
    });
  return merge([
    paintGradient(at(cylinder(radius * 0.96, radius * 1.06, height + 0.4, 14, true), { p: [0, height / 2 - 0.2, 0] }), WOOD.trunkDark, WOOD.trunk),
    part(cylinder(radius * 0.96, radius * 0.96, 0.02, 14), "#f4dcae", { p: [0, height - 0.008, 0] }),
    ring(radius * 0.25, radius * 0.33),
    ring(radius * 0.55, radius * 0.63),
    root(0.4),
    root(2.5),
    root(4.4),
  ]);
}

export function buildBounceMushroom(spec: BouncerSpec): THREE.BufferGeometry {
  const { capRadius, capHeight } = spec;
  const capThickness = capRadius * 0.56;
  const base = capHeight - capThickness;
  const spot = (angle: number, ring: number, size: number) => {
    // Sit the spot on the surface of the squashed dome.
    const x = Math.cos(angle) * capRadius * ring;
    const z = Math.sin(angle) * capRadius * ring;
    const y = base + Math.sqrt(Math.max(0, 1 - ring * ring)) * capThickness;
    return part(ball(size, 1), "#ffffff", { p: [x, y - 0.02, z], s: [1, 0.35, 1] });
  };
  return merge([
    paintGradient(at(cylinder(0.3, 0.44, base + 0.3, 10, true), { p: [0, (base + 0.3) / 2 - 0.15, 0] }), "#f6e3c8", "#fff8ea"),
    part(cylinder(capRadius * 0.9, capRadius * 0.55, 0.14, 14), "#fff1dc", { p: [0, base - 0.02, 0] }),
    paintGradient(at(dome(capRadius, 16, 5), { p: [0, base, 0], s: [1, capThickness / capRadius, 1] }), "#ff6f93", "#ff9db5"),
    spot(0, 0, 0.3),
    spot(0.6, 0.55, 0.22),
    spot(2.7, 0.6, 0.24),
    spot(4.6, 0.58, 0.2),
    spot(1.7, 0.82, 0.15),
    spot(3.7, 0.84, 0.16),
    spot(5.6, 0.83, 0.15),
  ]);
}

export function buildHouse(): THREE.BufferGeometry {
  const facing = (angle: number, radius: number, y: number) => ({
    p: [Math.sin(angle) * radius, y, Math.cos(angle) * radius] as [number, number, number],
    r: [0, angle, 0] as [number, number, number],
  });
  const roundWindow = (angle: number) => {
    const spot = facing(angle, 2.02, 1.2);
    return [
      part(at(cylinder(0.34, 0.34, 0.1, 14), { r: [Math.PI / 2, 0, 0] }), HOUSE.window, spot),
      part(torus(0.36, 0.06, 14, 5), HOUSE.frame, { p: [spot.p[0] * 1.02, spot.p[1], spot.p[2] * 1.02], r: spot.r }),
    ];
  };
  const ear = (x: number, lean: number) => [
    part(capsule(0.2, 1.0, 8, 3), MILO.fur, { p: [x, 4.55, 0], r: [0, 0, lean] }),
    part(capsule(0.1, 0.75, 6, 2), MILO.pink, { p: [x, 4.55, 0.13], r: [0, 0, lean] }),
  ];
  const carrot = (x: number, z: number) => [
    part(cone(0.13, 0.3, 6), "#ff9a4d", { p: [x, 0.06, z], r: [Math.PI, 0, 0] }),
    part(cone(0.06, 0.34, 4), "#62bf73", { p: [x - 0.04, 0.36, z], r: [0, 0, 0.3] }),
    part(cone(0.06, 0.34, 4), "#62bf73", { p: [x + 0.05, 0.36, z + 0.02], r: [0, 0, -0.35] }),
  ];
  return merge([
    // Round wall and a floppy-eared roof.
    paintGradient(at(cylinder(2.0, 2.12, 2.4, 20, true), { p: [0, 0.9, 0] }), "#f3e2c4", HOUSE.wall),
    paintGradient(at(cone(2.75, 2.3, 20), { p: [0, 3.2, 0] }), HOUSE.roofDark, HOUSE.roof),
    part(torus(2.55, 0.16, 20, 5), HOUSE.frame, { p: [0, 2.12, 0], r: [Math.PI / 2, 0, 0] }),
    ...ear(-0.42, 0.22),
    ...ear(0.42, -0.22),
    // Door with a round top, facing the garden path.
    part(box(0.95, 1.0, 0.16), HOUSE.door, { p: [0, 0.5, 2.04] }),
    part(at(cylinder(0.475, 0.475, 0.16, 14), { r: [Math.PI / 2, 0, 0] }), HOUSE.door, { p: [0, 1.0, 2.04] }),
    part(torus(0.5, 0.07, 14, 5, Math.PI), HOUSE.frame, { p: [0, 1.0, 2.1] }),
    part(ball(0.07, 1), MILO.star, { p: [0.28, 0.62, 2.15] }),
    part(softBox(1.3, 0.14, 0.6, 0.05, 1), "#e9c9a6", { p: [0, 0.04, 2.3] }),
    ...roundWindow(0.95),
    ...roundWindow(-0.95),
    // Chimney.
    part(softBox(0.46, 1.1, 0.46, 0.06, 1), HOUSE.chimney, { p: [1.15, 3.2, -0.75] }),
    part(softBox(0.58, 0.16, 0.58, 0.05, 1), HOUSE.frame, { p: [1.15, 3.78, -0.75] }),
    // A tiny carrot patch by the door.
    part(softBox(1.5, 0.12, 0.9, 0.05, 1), "#b98863", { p: [2.6, 0.03, 1.5], r: [0, -0.5, 0] }),
    ...carrot(2.25, 1.3),
    ...carrot(2.65, 1.52),
    ...carrot(3.02, 1.75),
  ]);
}
