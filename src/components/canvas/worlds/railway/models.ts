/**
 * Everything that grows and lies about at Whistle Junction, as painted
 * geometries: broad oaks and tall poplars, hedgerow bushes, boulders and
 * pebbles, tufts of grass and heather, and what waits beside the line: milk
 * churns, crates of apples and stacks of old sleepers. Nothing here knows
 * about React; the components beside this file put the models into the world.
 */
import * as THREE from "three";
import { BUSH_SIZE, CLUTTER_SIZE, TREE_SIZE, type TreeKind } from "@/game/world/railway/scenery";
import { at, ball, box, cylinder, disc, faceted, leafy, madeOf, merge, normalsUp, paint, paintGradient, part, rod, swayByHeight, torus, turned } from "../../lib/geometry";
import { WOOD } from "../../lib/palette";
import { lidless } from "../town/models";
import { BUSHES, CHURN, CRATE, TRACK } from "./palette";

/**
 * Things that take their colour from the instance are painted in greys: white
 * where the colour shows fully, darker where it is in its own shade.
 */
const TINT_LIGHT = "#ffffff";
const TINT_SHADE = "#b4b4b4";

/** How far a tree's crown moves in the breeze. */
const CROWN_SWAY = 0.06;

/** Stretches a model so its corners reach exactly `reach` from the upright line through its middle, and span from `bottom` to `top`. */
function fit(geometry: THREE.BufferGeometry, reach: number, bottom: number, top: number): THREE.BufferGeometry {
  const positions = geometry.attributes.position;
  let wide = 0;
  for (let i = 0; i < positions.count; i++) wide = Math.max(wide, Math.hypot(positions.getX(i), positions.getZ(i)));
  geometry.computeBoundingBox();
  const { min, max } = geometry.boundingBox!;
  at(geometry, { p: [0, -min.y, 0] });
  return at(geometry, { p: [0, bottom, 0], s: [reach / wide, (top - bottom) / (max.y - min.y), reach / wide] });
}

const lump = (radius: number, detail: number, x: number, y: number, z: number, tall = 1) => paint(at(ball(radius, detail), { p: [x, y, z], s: [1, tall, 1] }), TINT_LIGHT);

/**
 * A tree of the railway: an oak with a broad crown of heaped lumps of leaves
 * on a stout forked trunk, or a poplar, narrow and upright like a feather.
 * The crown is painted in greys, lighter towards the top, and takes the
 * tree's own green; it moves in the breeze, and the trunk stands still.
 */
export function buildTree(kind: TreeKind): THREE.BufferGeometry {
  const { trunk, reach, height } = TREE_SIZE[kind];
  if (kind === "oak") {
    const crown = merge([
      lump(1.25, 1, 0, 0.55, 0, 0.85),
      ...[0.2, 1.5, 2.7, 4.0, 5.2].map((angle, i) => lump(0.95, 1, Math.cos(angle) * 1.35, i % 2 ? 0.05 : -0.15, Math.sin(angle) * 1.35, 0.8)),
    ]);
    fit(crown, reach * 0.97, 1.75, height * 0.98);
    return merge([
      paintGradient(at(cylinder(trunk * 0.72, trunk, 2.3, 8, true), { p: [0, 0.95, 0] }), WOOD.trunkDark, WOOD.trunk),
      part(rod([0, 1.5, 0], [0.75, 2.5, 0.2], 0.13, 5), WOOD.trunk),
      part(rod([0, 1.4, 0], [-0.6, 2.4, -0.35], 0.12, 5), WOOD.trunk),
      madeOf(paintGradient(crown, TINT_SHADE, TINT_LIGHT, 1, CROWN_SWAY), "crown"),
    ]);
  }
  const crown = merge([lump(1, 1, 0, 0, 0, 2.7), lump(0.55, 0, 0.45, -1.3, 0.2, 1.5), lump(0.5, 0, -0.4, -1, -0.35, 1.5), lump(0.42, 0, -0.1, 0.4, 0.5, 1.6)]);
  fit(crown, reach * 0.97, 1.0, height * 0.99);
  return merge([paintGradient(at(cylinder(trunk * 0.6, trunk, 1.8, 7, true), { p: [0, 0.7, 0] }), WOOD.trunkDark, WOOD.trunk), madeOf(paintGradient(crown, TINT_SHADE, TINT_LIGHT, 1, CROWN_SWAY), "crown")]);
}

/** A hedgerow bush: three lumps of leaves in the bush's own green; one in flower wears heather, mayflower and wild rose all over it. */
export function buildBush(flowers: boolean): THREE.BufferGeometry {
  const leaves = merge([lump(1, 1, 0, 0.3, 0, 0.8), lump(0.65, 1, 0.75, 0.05, 0.25, 0.85), lump(0.6, 1, -0.65, 0, -0.35, 0.85)]);
  fit(leaves, BUSH_SIZE.reach * 0.96, -0.1, BUSH_SIZE.height * 0.96);
  const parts = [madeOf(paintGradient(leaves, TINT_SHADE, TINT_LIGHT, 1, 0.03), "crown")];
  if (flowers) {
    const up = new THREE.Vector3();
    for (let i = 0; i < 14; i++) {
      // Spread over the top and the sides, each sitting on the leaves under it.
      const angle = i * 2.4;
      const rise = 0.25 + ((i * 5) % 14) / 19;
      up.set(Math.cos(angle) * Math.cos(rise), Math.sin(rise), Math.sin(angle) * Math.cos(rise));
      const y = 0.38 + up.y * 0.74;
      parts.push(paint(at(ball(0.085, 0), { p: [up.x * 0.84, y, up.z * 0.72] }), BUSHES.flowers[i % 3], 0, 0.03));
    }
  }
  return leafy(merge(parts));
}

/** A boulder, widest through its middle, which lies on the ground at the origin: greys, for its own shade of stone. */
export function buildRock(): THREE.BufferGeometry {
  const rock = ball(1, 1);
  const p = rock.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
    const k = 1 - 0.07 * (1 + Math.sin(x * 5.1 + z * 3.3) * Math.cos(y * 4.7));
    p.setXYZ(i, x * k, y * k, z * k);
  }
  return madeOf(paintGradient(faceted(rock), TINT_SHADE, TINT_LIGHT, 1), "rock");
}

export function buildPebble(): THREE.BufferGeometry {
  return madeOf(paintGradient(faceted(ball(1, 0)), TINT_SHADE, TINT_LIGHT, 1), "rock");
}

/** A tuft of long grass, or of heather: blades leaning out from one root, in the tuft's own colour. */
export function buildTuft(): THREE.BufferGeometry {
  const blades = Array.from({ length: 7 }, (_, i) => {
    const angle = i * 0.9;
    const lean = 0.12 + (i % 3) * 0.08;
    const tall = 0.34 + (i % 4) * 0.05;
    const [c, s] = [Math.cos(angle), Math.sin(angle)];
    const geometry = new THREE.BufferGeometry();
    const wide = 0.05;
    const root = [c * 0.05, 0, s * 0.05];
    const tip = [c * (0.05 + lean), tall, s * (0.05 + lean)];
    const a = [root[0] - s * wide, 0, root[2] + c * wide];
    const b = [root[0] + s * wide, 0, root[2] - c * wide];
    geometry.setAttribute("position", new THREE.Float32BufferAttribute([...a, ...b, ...tip, ...b, ...a, ...tip], 3));
    geometry.computeVertexNormals();
    return madeOf(paintGradient(geometry, "#9a9a9a", TINT_LIGHT, 1), "blade");
  });
  return swayByHeight(normalsUp(merge(blades)), 0.1);
}

/** A tall milk churn, full and waiting for the morning train: a bright can with a narrow neck, a lid and two handles. */
export function buildChurn(): THREE.BufferGeometry {
  const r = CLUTTER_SIZE.churn * 0.86;
  return merge([
    part(turned([[r * 0.95, -0.12], [r, 0.05], [r, 0.7], [r * 0.6, 0.95], [r * 0.6, 1.06]], 14), CHURN.body),
    ...[0.12, 0.6].map((y) => part(torus(r * 1.0, 0.025, 16, 4), CHURN.band, { p: [0, y, 0], r: [Math.PI / 2, 0, 0] })),
    part(cylinder(r * 0.76, r * 0.76, 0.09, 14), CHURN.lid, { p: [0, 1.09, 0] }),
    part(ball(0.06, 1), CHURN.band, { p: [0, 1.16, 0] }),
    ...[-1, 1].map((side) => part(torus(0.1, 0.022, 8, 4), CHURN.band, { p: [side * r * 0.86, 0.84, 0] })),
  ]);
}

/** How high a churn, a crate and a stack of sleepers stand, for a scale of one: as tall as what stops Milo there. */
export const CLUTTER_HEIGHT = { churn: 1.14, crate: 0.62, stack: 0.78 } as const;

/** An open crate of slats, heaped with apples. */
export function buildCrate(): THREE.BufferGeometry {
  const half = 0.48;
  const parts: THREE.BufferGeometry[] = [
    part(lidless(half * 2 - 0.08, 0.42, half * 2 - 0.08), "#8a5f38", { p: [0, 0.21, 0] }),
    ...[-1, 1].flatMap((x) => [-1, 1].map((z) => part(lidless(0.1, 0.6, 0.1), CRATE.slat, { p: [x * (half - 0.03), 0.24, z * (half - 0.03)] }))),
  ];
  for (const y of [0.1, 0.27, 0.44]) {
    for (const side of [-1, 1]) {
      parts.push(part(box(half * 2, 0.13, 0.05), CRATE.board, { p: [0, y, side * half] }));
      parts.push(part(box(0.05, 0.13, half * 2), CRATE.board, { p: [side * half, y, 0] }));
    }
  }
  for (let i = 0; i < 9; i++) {
    const [x, z] = [((i % 3) - 1) * 0.27, (Math.floor(i / 3) - 1) * 0.27];
    parts.push(part(ball(0.15, 1), i % 4 === 2 ? CRATE.leaf : CRATE.apple, { p: [x, 0.45 + (i === 4 ? 0.09 : 0), z] }));
  }
  return merge(parts);
}

/** A stack of old sleepers, laid crosswise layer on layer. */
export function buildSleeperStack(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const long = 1.5;
  for (let layer = 0; layer < 3; layer++) {
    for (let i = 0; i < 4 - (layer === 2 ? 1 : 0); i++) {
      const across = (i - (layer === 2 ? 1 : 1.5)) * 0.37;
      const crosswise = layer % 2 === 1;
      parts.push(
        paintGradient(
          at(lidless(crosswise ? long : 0.3, 0.26, crosswise ? 0.3 : long), { p: crosswise ? [0, layer * 0.26 + 0.13, across] : [across, layer * 0.26 + 0.13, 0] }),
          i % 2 ? "#5a3f2d" : TRACK.sleeper,
          i % 2 ? TRACK.sleeper : "#86634a",
        ),
      );
    }
  }
  // Its lowest layer goes a little way into the ground, for a gentle slope.
  parts.push(part(box(long - 0.1, 0.2, long - 0.1), "#4f3828", { p: [0, -0.05, 0] }));
  return merge(parts);
}

/** A fern: arching fronds from one root, dark at the root and light at the tips, a flat leaf each, seen from both sides. */
export function fernFronds(x: number, z: number, y: number, size: number, turn: number, light: string, dark: string): THREE.BufferGeometry {
  const fronds = Array.from({ length: 6 }, (_, i) => {
    const angle = turn + (i * Math.PI) / 3;
    const [c, s] = [Math.cos(angle), Math.sin(angle)];
    /** The spine rises and arches over; the leaf is widest a third of the way along it. */
    const spine = [0, 0.3, 0.65, 1].map((t) => ({ out: t * 0.75, up: Math.sin(t * 2.3) * 0.62, wide: [0.03, 0.15, 0.12, 0.0][Math.round(t * 3)] }));
    const positions: number[] = [];
    for (let k = 0; k < 3; k++) {
      const [a, b] = [spine[k], spine[k + 1]];
      const p = (q: (typeof spine)[number], side: number) => [c * q.out - s * q.wide * side, q.up, s * q.out + c * q.wide * side];
      const [al, ar, bl, br] = [p(a, -1), p(a, 1), p(b, -1), p(b, 1)];
      positions.push(...al, ...ar, ...br, ...al, ...br, ...bl, ...ar, ...al, ...br, ...br, ...al, ...bl);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geometry.computeVertexNormals();
    return paintGradient(normalsUp(geometry), dark, light);
  });
  return at(merge(fronds), { p: [x, y, z], s: [size, size, size] });
}

/** A round patch of soft leaves on the ground, under the ferns. */
export const leafMat = (radius: number, colour: string) => paint(disc(radius, 18), colour);
