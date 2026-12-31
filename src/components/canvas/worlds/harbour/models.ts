/**
 * What grows and lies about in Puffin Harbour, as painted geometries: pines
 * leaning away from the sea wind and small round trees, bushes and pink
 * thrift, boulders and tufts of grass, and the barrels, crates and coils of
 * rope a working harbour leaves about. Nothing here knows about React.
 */
import * as THREE from "three";
import { BUSH_SIZE, CARGO_SIZE, TREE_SIZE, type CargoKind, type TreeKind } from "@/game/world/harbour/scenery";
import { at, ball, box, cone, cylinder, faceted, leafy, madeOf, merge, paint, paintGradient, part, rod, swayByHeight, torus, turned, twoSided, type Triangle } from "../../lib/geometry";
import { WOOD } from "../../lib/palette";
import { BUSHES, CARGO, METAL, ROPE } from "./palette";

/** Things that take their colour from the instance are painted in greys: white where it shows fully, darker in its own shade. */
const LIGHT = "#ffffff";
const SHADE = "#b4b4b4";

/** How far a crown moves in the breeze: more than inland, for there is always a wind here. */
const CROWN_SWAY = 0.09;

/** A tree: a pine in three tiers, each set a little further downwind than the one below it, or a small round tree. */
export function buildTree(kind: TreeKind): THREE.BufferGeometry {
  const { trunk, reach, height } = TREE_SIZE[kind];
  if (kind === "round") {
    return merge([
      paintGradient(at(cylinder(0.18, trunk, 2.2, 7, true), { p: [0, 0.9, 0] }), WOOD.trunkDark, WOOD.trunk),
      madeOf(paintGradient(at(ball(1.35, 1), { p: [0, height - 1.35, 0], s: [1.05, 0.95, 1.05] }), SHADE, LIGHT, 1, CROWN_SWAY), "crown"),
      ...[0.4, 2.5, 4.6].map((angle) => madeOf(paintGradient(at(ball(0.85, 1), { p: [Math.cos(angle) * 0.95, height - 1.9, Math.sin(angle) * 0.95] }), SHADE, LIGHT, 1, CROWN_SWAY), "crown")),
    ]);
  }
  const tiers = [
    { low: 1.3, tall: 2.0, wide: reach * 0.94, lean: 0 },
    { low: 2.5, tall: 1.8, wide: reach * 0.74, lean: 0.12 },
    { low: 3.6, tall: height - 3.6, wide: reach * 0.52, lean: 0.27 },
  ];
  return merge([
    paint(rod([0, -0.2, 0], [0.2, 4, 0], trunk * 0.62, 7), WOOD.trunkDark),
    paintGradient(at(cylinder(trunk * 0.6, trunk, 0.8, 7, true), { p: [0, 0.2, 0] }), WOOD.trunkDark, WOOD.trunk),
    ...tiers.map((t) => madeOf(paintGradient(at(cone(t.wide, t.tall, 9), { p: [t.lean, t.low + t.tall / 2, 0], r: [0, 0, -0.05] }), SHADE, LIGHT, 1, CROWN_SWAY), "needle")),
  ]);
}

/** A low round bush; with `flowers`, one covered in little pompoms of pink thrift. */
export function buildBush(flowers: boolean): THREE.BufferGeometry {
  const { reach, height } = BUSH_SIZE;
  const parts = [
    madeOf(paintGradient(at(ball(0.72, 1), { p: [0, height * 0.42, 0], s: [1, (height * 0.55) / 0.72, 1] }), SHADE, LIGHT, 1, 0.03), "crown"),
    ...[0.3, 2.3, 4.3].map((angle) => madeOf(paintGradient(at(ball(0.45, 0), { p: [Math.cos(angle) * (reach - 0.47), 0.24, Math.sin(angle) * (reach - 0.47)], s: [1, 0.75, 1] }), SHADE, LIGHT, 1, 0.02), "crown")),
  ];
  if (flowers) {
    for (let i = 0; i < 9; i++) {
      const angle = i * 2.4;
      const out = 0.18 + (i / 9) * 0.55;
      const up = height * 0.42 + Math.sqrt(Math.max(0, 1 - (out / 0.72) ** 2)) * height * 0.55;
      parts.push(part(ball(0.085, 0), BUSHES.flowers[i % 3], { p: [Math.cos(angle) * out, Math.min(up, height - 0.09), Math.sin(angle) * out] }));
    }
  }
  return leafy(merge(parts));
}

/** A sea-worn boulder: one across from its middle, half of it under the ground. */
export function buildRock(): THREE.BufferGeometry {
  return madeOf(paintGradient(at(faceted(ball(1, 1)), { r: [0.3, 0.7, 0.1] }), "#cfcfcf", LIGHT, 1), "rock");
}

export function buildPebble(): THREE.BufferGeometry {
  return madeOf(paint(faceted(ball(1, 0)), LIGHT, 1), "rock");
}

/** A tuft of long grass, blowing. */
export function buildTuft(): THREE.BufferGeometry {
  const blades: Triangle[] = Array.from({ length: 6 }, (_, i) => {
    const angle = i * 2.2;
    const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
    const tall = 0.42 + (i % 3) * 0.1;
    return [
      [cos * 0.05 - sin * 0.045, 0, sin * 0.05 + cos * 0.045],
      [cos * 0.05 + sin * 0.045, 0, sin * 0.05 - cos * 0.045],
      [cos * 0.26 + 0.06, tall, sin * 0.26],
    ];
  });
  return swayByHeight(madeOf(paintGradient(twoSided(blades), "#c4c4c4", LIGHT, 1), "blade"), 0.16);
}

/** How tall each of the odds and ends is, for a scale of one. */
export const CARGO_TOP: Record<CargoKind, number> = { barrel: 1.1, crate: 1.05, rope: 0.42 };

/** A barrel on its end, a crate with a smaller one on it, or a coil of rope. */
export function buildCargo(kind: CargoKind): THREE.BufferGeometry {
  const reach = CARGO_SIZE[kind];
  const top = CARGO_TOP[kind];
  if (kind === "barrel") {
    const waist = reach - 0.02;
    return merge([
      paint(turned([[0.38, -0.1], [0.46, 0.25], [waist, top / 2], [0.46, top - 0.25], [0.39, top], [0.36, top], [0.36, top - 0.05], [0, top - 0.05]], 12), CARGO.stave),
      ...[0.2, top - 0.2].map((y) => part(torus(0.455, 0.022, 14, 4), METAL.iron, { p: [0, y, 0], r: [Math.PI / 2, 0, 0] })),
      part(cylinder(0.06, 0.06, 0.04, 8), CARGO.staveDark, { p: [0.12, top - 0.04, 0] }),
    ]);
  }
  if (kind === "crate") {
    const slats = (half: number, low: number, tall: number, yaw: number) => {
      const parts = [part(box(half * 2 - 0.05, tall - 0.04, half * 2 - 0.05), CARGO.crateDark, { p: [0, low + tall / 2 - 0.02, 0], r: [0, yaw, 0] })];
      for (const level of [0.17, 0.5, 0.83]) {
        parts.push(part(box(half * 2, tall * 0.24, half * 2), CARGO.crate, { p: [0, low + tall * level, 0], r: [0, yaw, 0] }));
      }
      return parts;
    };
    return merge([...slats(0.53, -0.02, 0.62, 0), ...slats(0.34, 0.6, top - 0.6, 0.35)]);
  }
  return merge([0, 1, 2].map((i) => part(torus(0.46 - i * 0.03, 0.09, 16, 6), i % 2 ? ROPE.dark : ROPE.light, { p: [0.02 * i, 0.07 + i * 0.125, 0], r: [Math.PI / 2, 0, i * 0.4] })));
}
