/**
 * Everything Dino Valley is built from, as painted geometries: the palms,
 * cycads and pines, the ferns and flowers that are drawn many times over, and
 * the one-off things Milo can climb on or bump into. Nothing here knows about
 * React; the components beside this file put the models into the world.
 */
import * as THREE from "three";
import { valueNoise2D } from "@/game/core/noise";
import { createRng } from "@/game/core/rng";
import { WORLD } from "@/game/world/valley/config";
import type { ArchSpec } from "@/game/world/valley/layout";
import { TREE_SIZE, type TreeKind } from "@/game/world/valley/scenery";
import type { BouncerSpec, StepSpec } from "@/game/world/types";
import {
  at,
  ball,
  cylinder,
  disc,
  dome,
  faceted,
  madeOf,
  merge,
  normalsUp,
  paint,
  paintGradient,
  part,
  rod,
  sheet,
  softBox,
  swayByHeight,
  torus,
  type Triangle,
  turned,
  twoSided,
  type Vec3,
} from "../../lib/geometry";
import { ARCH, EGG_HOUSE, FERN, FLOWER, FOUNTAIN, GIANT_EGG, GIANT_FERN, LAKE_STONE, LILY, NEST, PILLAR, REEDS, TRUNKS } from "./palette";

// ---------------------------------------------------------------------------
// Trees
// ---------------------------------------------------------------------------

/** Leaves are painted in greys and take their green from the instance tint. */
const LEAF_LIGHT = "#ffffff";
const LEAF_SHADE = "#b4b4b4";

/**
 * One long leaf. It grows from the origin along +x, arches up by `lift` and
 * comes down by `droop` at its tip, and is folded a little along its middle.
 */
function frond(length: number, width: number, lift: number, droop: number, segments: number): THREE.BufferGeometry {
  const rows: Vec3[][] = [];
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const x = length * t * (1 - 0.12 * t);
    const y = length * lift * (t - t * t * (1 + droop));
    const half = (width / 2) * Math.sin(Math.PI * (0.1 + 0.9 * t)) ** 0.75;
    rows.push([
      [x, y - half * 0.4, -half],
      [x, y, 0],
      [x, y - half * 0.4, half],
    ]);
  }
  return sheet(rows);
}

/** How far a palm's crown stands to the side of its foot (towards +x): palms never grow quite straight. */
const PALM_LEAN = 0.3;

/**
 * A palm: a ringed trunk with a tuft of long leaves on top. It holds its crown
 * high, above the camera that follows Milo, so the leaves stay out of the view.
 */
function buildPalm(): THREE.BufferGeometry {
  const height = 5.4;
  const rings = 6;
  const bend = (y: number) => PALM_LEAN * Math.max(0, y / height) ** 2;
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < rings; i++) {
    // The foot goes down into the ground.
    const y0 = i === 0 ? -0.3 : (i / rings) * height;
    const y1 = ((i + 1) / rings) * height;
    const x0 = bend(y0);
    const x1 = bend(y1);
    const radius = 0.27 * (1 - 0.42 * (i / rings));
    // Each ring is a little cup, wider at its top than the foot of the next.
    const ring = cylinder(radius * 1.08, radius * 0.9, Math.hypot(x1 - x0, y1 - y0) + 0.02, 6, true);
    at(ring, { p: [(x0 + x1) / 2, (y0 + y1) / 2, 0], r: [0, 0, -Math.atan2(x1 - x0, y1 - y0)] });
    parts.push(paintGradient(ring, TRUNKS.palmDark, TRUNKS.palm));
  }
  const top: Vec3 = [bend(height), height, 0];
  // The heart of the crown, where the leaves grow from, and two coconuts under it.
  parts.push(madeOf(paint(at(ball(0.3, 0), { p: top, s: [1, 0.8, 1] }), "#c4c4c4", 1), "leaf"));
  parts.push(part(ball(0.17, 0), TRUNKS.coconut, { p: [top[0] + 0.2, top[1] - 0.2, 0.12] }));
  parts.push(part(ball(0.17, 0), TRUNKS.coconut, { p: [top[0] - 0.14, top[1] - 0.23, -0.16] }));
  const leaves = 7;
  for (let i = 0; i < leaves; i++) {
    // Long leaves that hang, and shorter ones that stand up between them.
    const upper = i % 2 === 1;
    const leaf = frond(1.75 * (upper ? 0.8 : 1), 0.84, upper ? 0.95 : 0.5, upper ? 0.3 : 1.0, 4);
    at(leaf, { r: [0, (i / leaves) * Math.PI * 2 + 0.3, 0] });
    at(leaf, { p: top });
    parts.push(madeOf(paintGradient(leaf, LEAF_SHADE, LEAF_LIGHT, 1), "leaf"));
  }
  return swayByHeight(merge(parts), 0.11);
}

/** A stiff cycad leaf: it grows from the origin along +x and rises by `rise` on the way to its tip. */
function cycadLeaf(length: number, width: number, rise: number, arch: number): THREE.BufferGeometry {
  const segments = 3;
  const rows: Vec3[][] = [];
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const y = rise * t + arch * Math.sin(Math.PI * t);
    const half = (width / 2) * Math.sin(Math.PI * (0.12 + 0.88 * t)) ** 0.6;
    rows.push([
      [length * t, y - half * 0.35, -half],
      [length * t, y, 0],
      [length * t, y - half * 0.35, half],
    ]);
  }
  return sheet(rows);
}

/** A cycad: a stout scaly stump with a burst of stiff leaves, no taller than three bunnies. */
function buildCycad(): THREE.BufferGeometry {
  const crown: Vec3 = [0, 1.05, 0];
  const parts: THREE.BufferGeometry[] = [
    // Two rings of trunk, like a pineapple.
    paintGradient(at(cylinder(0.37, 0.44, 0.85, 8, true), { p: [0, 0.2, 0] }), TRUNKS.cycadDark, TRUNKS.cycad),
    paintGradient(at(cylinder(0.3, 0.4, 0.5, 8, true), { p: [0, 0.85, 0] }), TRUNKS.cycadDark, TRUNKS.cycad),
    madeOf(paint(at(ball(0.3, 0), { p: [0, 1.08, 0], s: [1, 0.6, 1] }), "#c4c4c4", 1), "leaf"),
  ];
  const low = 6;
  for (let i = 0; i < low; i++) {
    const leaf = cycadLeaf(1.46, 0.5, 0.3, 0.3);
    at(leaf, { r: [0, (i / low) * Math.PI * 2, 0] });
    parts.push(madeOf(paintGradient(at(leaf, { p: crown }), LEAF_SHADE, LEAF_LIGHT, 1), "leaf"));
  }
  const high = 5;
  for (let i = 0; i < high; i++) {
    const leaf = cycadLeaf(0.8, 0.4, 1.3 + (i % 2) * 0.32, 0.12);
    at(leaf, { r: [0, ((i + 0.5) / high) * Math.PI * 2, 0] });
    parts.push(madeOf(paintGradient(at(leaf, { p: crown }), LEAF_SHADE, LEAF_LIGHT, 1), "leaf"));
  }
  return swayByHeight(merge(parts), 0.07);
}

/** A pine that grows in tiers, like three green parasols one above the other. */
function buildPine(): THREE.BufferGeometry {
  const tier = (y: number, radius: number, tilt: number) =>
    madeOf(paintGradient(at(dome(1, 9, 3), { p: [0, y, 0], r: [tilt, 0, -tilt], s: [radius, radius * 0.5, radius] }), LEAF_SHADE, LEAF_LIGHT, 1), "needle");
  return swayByHeight(
    merge([
      paintGradient(at(cylinder(0.1, 0.3, 5.6, 7, true), { p: [0, 2.55, 0] }), TRUNKS.pineDark, TRUNKS.pine),
      tier(3.3, 1.36, 0.05),
      tier(4.4, 1.08, -0.06),
      tier(5.35, 0.76, 0.05),
      madeOf(paint(at(ball(0.34, 0), { p: [0, 5.92, 0], s: [1, 1.1, 1] }), LEAF_LIGHT, 1), "needle"),
    ]),
    0.05,
  );
}

const TREE_BUILDERS: Record<TreeKind, () => THREE.BufferGeometry> = {
  palm: buildPalm,
  cycad: buildCycad,
  pine: buildPine,
};

/** One tree of each kind, built to fit the size the valley plans with. */
export function buildTree(kind: TreeKind): THREE.BufferGeometry {
  return TREE_BUILDERS[kind]();
}

/** How stout each kind's trunk is next to a pine's, for the post Milo bumps into. */
export const TREE_TRUNK: Record<TreeKind, number> = { palm: 0.9, cycad: 1.3, pine: 1 };

/** How far each kind of tree spreads its crown, for the shade under it. */
export const TREE_CROWN: Record<TreeKind, number> = {
  palm: TREE_SIZE.palm.reach,
  cycad: TREE_SIZE.cycad.reach,
  pine: TREE_SIZE.pine.reach,
};

// ---------------------------------------------------------------------------
// Small plants
// ---------------------------------------------------------------------------

/** A little fern: six leaves that arch out from one spot. */
export function buildSmallFern(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const leaves = 6;
  for (let i = 0; i < leaves; i++) {
    const length = 0.56 + (i % 3) * 0.07;
    const peak = 0.34 + (i % 2) * 0.1;
    const leaf = sheet([
      [
        [0.04, 0.02, -0.07],
        [0.04, 0.02, 0.07],
      ],
      [
        [length * 0.55, peak, -0.12],
        [length * 0.55, peak, 0.12],
      ],
      [
        [length, peak * 0.62, -0.015],
        [length, peak * 0.62, 0.015],
      ],
    ]);
    at(leaf, { r: [0, (i / leaves) * Math.PI * 2 + 0.2, 0] });
    parts.push(paintGradient(leaf, FERN.frond, FERN.tip));
  }
  return swayByHeight(merge(parts), 0.05);
}

/** A meadow flower with five petals. The petals are painted white and take their colour from the instance tint. */
export function buildFlower(): THREE.BufferGeometry {
  const top = 0.46;
  const petals: Triangle[] = [];
  for (let i = 0; i < 5; i++) {
    const angle = (i / 5) * Math.PI * 2;
    const point = (turn: number, radius: number, lift: number): Vec3 => [
      Math.cos(angle + turn) * radius,
      top + lift,
      Math.sin(angle + turn) * radius,
    ];
    const heart = point(0, 0.02, 0);
    const tip = point(0, 0.2, 0.05);
    petals.push([heart, point(0.42, 0.13, 0.03), tip], [heart, tip, point(-0.42, 0.13, 0.03)]);
  }
  const stem = new THREE.ConeGeometry(0.03, top, 3, 1, true).deleteAttribute("uv");
  return swayByHeight(
    merge([
      paint(normalsUp(at(stem, { p: [0, top / 2, 0] })), FLOWER.stem),
      paint(
        twoSided([
          [
            [0, 0.12, 0],
            [0.2, 0.2, 0.05],
            [0.16, 0.16, -0.07],
          ],
        ]),
        FLOWER.stem,
      ),
      madeOf(paint(twoSided(petals), "#ffffff", 1), "petal"),
      part(ball(0.055, 0), FLOWER.heart, { p: [0, top + 0.03, 0], s: [1, 0.7, 1] }),
    ]),
    0.06,
  );
}

/** A tuft of long grass that leans in the breeze. Painted in greys; the instance tint gives the green. */
export function buildTuft(): THREE.BufferGeometry {
  const blade = (lean: number, turn: number, height: number) => {
    const geometry = new THREE.ConeGeometry(0.05, height, 3, 1, true).deleteAttribute("uv");
    at(geometry, { p: [0, height / 2, 0] });
    // Each blade leans out its own way.
    at(at(geometry, { r: [lean, 0, 0] }), { r: [0, turn, 0] });
    return swayByHeight(madeOf(paintGradient(normalsUp(geometry), "#cdcdcd", "#ffffff", 1), "blade"), 0.08);
  };
  return merge([blade(0.3, 0, 0.6), blade(0.44, 1.3, 0.46), blade(0.36, 2.6, 0.54), blade(0.52, 3.9, 0.4), blade(0.26, 5.1, 0.5)]);
}

/** A clump of reeds for the water's edge: four stalks, the three tallest with a dark head. */
export function buildReeds(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const stalks: [x: number, z: number, height: number, lean: number, turn: number][] = [
    [0, 0, 1.55, 0.05, 0],
    [0.14, 0.08, 1.3, 0.1, 1.2],
    [-0.12, 0.1, 1.12, 0.12, 3.4],
    [0.02, -0.14, 0.9, 0.16, 4.6],
  ];
  stalks.forEach(([x, z, height, lean, turn], i) => {
    const stalk = new THREE.ConeGeometry(0.035, height, 3, 1, true).deleteAttribute("uv");
    at(stalk, { p: [0, height / 2, 0] });
    const pieces = [paintGradient(normalsUp(stalk), REEDS.stalkDark, REEDS.stalk)];
    if (i < 3) pieces.push(part(cylinder(0.05, 0.05, 0.26, 5), REEDS.head, { p: [0, height * 0.8, 0] }));
    for (const piece of pieces) parts.push(at(at(piece, { r: [lean, 0, 0] }), { p: [x, 0, z], r: [0, turn, 0] }));
  });
  return swayByHeight(merge(parts), 0.07);
}

/** A lily pad lying flat on the water: round, with one slice missing. */
export function buildLilyPad(): THREE.BufferGeometry {
  const slices = 9;
  const notch = 0.32;
  const positions: number[] = [];
  for (let i = 0; i < slices; i++) {
    const from = notch + (i / slices) * (Math.PI * 2 - notch * 2);
    const to = notch + ((i + 1) / slices) * (Math.PI * 2 - notch * 2);
    positions.push(0, 0, 0, Math.cos(to) * 0.55, 0, Math.sin(to) * 0.55, Math.cos(from) * 0.55, 0, Math.sin(from) * 0.55);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("normal", new THREE.Float32BufferAttribute(positions.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  return paint(geometry, LILY.pad);
}

/** The pink flower that some lily pads carry: two rings of pointed petals round a yellow heart. */
export function buildLilyFlower(): THREE.BufferGeometry {
  const petals = (count: number, reach: number, lift: number, turn: number): Triangle[] => {
    const triangles: Triangle[] = [];
    for (let i = 0; i < count; i++) {
      const angle = turn + (i / count) * Math.PI * 2;
      const point = (aside: number, radius: number, y: number): Vec3 => [Math.cos(angle + aside) * radius, y, Math.sin(angle + aside) * radius];
      const foot = point(0, 0.03, 0.02);
      const tip = point(0, reach, lift);
      triangles.push([foot, point(0.4, reach * 0.55, lift * 0.45), tip], [foot, tip, point(-0.4, reach * 0.55, lift * 0.45)]);
    }
    return triangles;
  };
  return merge([
    paint(twoSided(petals(6, 0.3, 0.1, 0)), LILY.petal),
    paint(twoSided(petals(5, 0.19, 0.2, 0.5)), LILY.petalPale),
    part(ball(0.055, 0), LILY.heart, { p: [0, 0.09, 0] }),
  ]);
}

/** A bumpy rock. Painted in greys; the instance tint gives the colour. */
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

/** A fern as tall as two bunnies: seven arching leaves and two young ones still curled up. */
export function buildGiantFern(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const leaves = 7;
  for (let i = 0; i < leaves; i++) {
    const leaf = frond(1.9 + (i % 2) * 0.2, 0.62, 1.55 - (i % 3) * 0.12, 0.42, 4);
    at(leaf, { r: [0, (i / leaves) * Math.PI * 2 + 0.4, 0] });
    parts.push(paintGradient(leaf, GIANT_FERN.frond, GIANT_FERN.tip));
  }
  // The young leaves stand in the middle like the heads of two violins.
  for (const [x, z, height, turn] of [
    [0.12, 0.05, 1.5, 0.4],
    [-0.1, -0.08, 1.15, 2.9],
  ] as const) {
    const curl = at(torus(0.16, 0.045, 8, 4, Math.PI * 1.5), { p: [0.16, height, 0], r: [0, 0, -Math.PI / 2] });
    for (const piece of [paint(rod([0, 0, 0], [0, height, 0], 0.04, 5), GIANT_FERN.stalk), paint(curl, GIANT_FERN.curl)]) {
      parts.push(at(piece, { p: [x, 0, z], r: [0, turn, 0] }));
    }
  }
  return swayByHeight(merge(parts), 0.06);
}

// ---------------------------------------------------------------------------
// Things to climb and bounce on
// ---------------------------------------------------------------------------

/** How far a pillar's foot goes down into the ground, so no gap shows where the ground slopes. */
const PILLAR_FOOT = 0.6;

/** A six-sided pillar of stone, as wide and as high as the step Milo hops onto. */
export function buildPillar(step: StepSpec): THREE.BufferGeometry {
  const { radius, height } = step;
  // Every pillar is turned a little differently, as if each had grown where it stands.
  const turn = Math.abs(step.x * 1.7 + step.z * 0.9) % (Math.PI / 3);
  const lip = 0.05;
  const parts: THREE.BufferGeometry[] = [
    paintGradient(
      faceted(at(cylinder(radius, radius * 1.04, height - lip + PILLAR_FOOT, 6), { p: [0, (height - lip - PILLAR_FOOT) / 2, 0] })),
      PILLAR.stoneDark,
      PILLAR.stone,
    ),
    // A paler slab on top, where feet have worn it smooth.
    paint(faceted(at(cylinder(radius * 0.9, radius * 0.94, lip, 6), { p: [0, height - lip / 2, 0] })), PILLAR.top),
  ];
  // A crack round the pillar for every hop of its height.
  for (let y = height - 0.8; y > 0.2; y -= 0.8) {
    parts.push(paint(faceted(at(cylinder(radius * 1.012, radius * 1.02, 0.05, 6), { p: [0, y, 0] })), PILLAR.crack));
  }
  // Moss hangs over the edge.
  for (const angle of [0.5, 2.7, 4.6]) {
    parts.push(
      part(ball(0.2, 0), PILLAR.moss, { p: [Math.cos(angle) * radius * 0.86, height - 0.14, Math.sin(angle) * radius * 0.86], s: [1, 0.6, 1] }),
    );
  }
  return at(merge(parts), { r: [0, turn, 0] });
}

/** A flat stone that stands on the bed of the lake with its top just out of the water. */
export function buildLakeStone(step: StepSpec): THREE.BufferGeometry {
  const { radius, height } = step;
  const foot = 0.2;
  const lip = 0.04;
  return merge([
    paintGradient(at(cylinder(radius * 0.96, radius, height - lip + foot, 9), { p: [0, (height - lip - foot) / 2, 0] }), LAKE_STONE.side, LAKE_STONE.top),
    paint(at(cylinder(radius * 0.84, radius * 0.9, lip, 9), { p: [0, height - lip / 2, 0] }), LAKE_STONE.top),
    // A little moss at the waterline.
    part(ball(0.16, 0), LAKE_STONE.moss, { p: [radius * 0.8, height - 0.2, 0.2], s: [1, 0.5, 1] }),
    part(ball(0.13, 0), LAKE_STONE.moss, { p: [-radius * 0.55, height - 0.22, -radius * 0.6], s: [1, 0.5, 1] }),
  ]);
}

/**
 * A bubble fountain: a warm spring in a ring of stones, with a heap of big
 * soft bubbles on it. The top of the heap is the springy top Milo lands on.
 */
export function buildFountain(spec: BouncerSpec): THREE.BufferGeometry {
  const { capRadius, capHeight } = spec;
  // Each fountain has bubbles of its own colours.
  const rng = createRng(WORLD.seed + Math.round(spec.x * 31 + spec.z * 17));
  const tint = () => FOUNTAIN.bubbles[Math.floor(rng() * FOUNTAIN.bubbles.length)];
  const bubble = (radius: number, x: number, y: number, z: number, detail: number) => {
    const color = tint();
    const pale = `#${new THREE.Color(color).lerp(new THREE.Color(FOUNTAIN.shine), 0.55).getHexString()}`;
    return paintGradient(at(ball(radius, detail), { p: [x, y, z] }), color, pale);
  };

  const heap: THREE.BufferGeometry[] = [bubble(capRadius * 0.48, 0, capHeight * 0.34, 0, 2)];
  const around = 6;
  const start = rng() * Math.PI;
  for (let i = 0; i < around; i++) {
    const angle = start + (i / around) * Math.PI * 2;
    const size = capRadius * (0.3 + rng() * 0.06);
    heap.push(bubble(size, Math.cos(angle) * capRadius * 0.52, capHeight * 0.3, Math.sin(angle) * capRadius * 0.52, 1));
  }
  for (let i = 0; i < 5; i++) {
    const angle = start + ((i + 0.5) / 5) * Math.PI * 2;
    heap.push(bubble(capRadius * 0.15, Math.cos(angle) * capRadius * 0.82, capHeight * 0.26, Math.sin(angle) * capRadius * 0.82, 0));
  }
  // The heap is exactly as high as the springy top.
  const bubbles = merge(heap);
  at(bubbles, { s: [1, capHeight / bubbles.boundingBox!.max.y, 1] });

  const stones: THREE.BufferGeometry[] = [];
  const count = 9;
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2;
    const stone = faceted(at(ball(0.25, 0), { s: [1.15, 0.72 + (i % 3) * 0.1, 0.88] }));
    at(stone, { p: [Math.cos(angle) * capRadius * 0.98, 0.06, Math.sin(angle) * capRadius * 0.98], r: [0, -angle + Math.PI / 2, 0] });
    stones.push(paintGradient(stone, FOUNTAIN.stoneDark, FOUNTAIN.stone));
  }
  return merge([...stones, part(disc(capRadius * 0.95, 14), FOUNTAIN.water, { p: [0, 0.14, 0] }), bubbles]);
}

// ---------------------------------------------------------------------------
// Egg shapes
// ---------------------------------------------------------------------------

/** An egg standing on its blunt end: how wide it is at each share of its height, for an egg one unit wide. */
function eggWidth(share: number): number {
  const angle = Math.PI * share;
  return (Math.sin(angle) * (1 + 0.2 * Math.cos(angle))) / 1.0353;
}

/** How high up an egg a share of the way round its outline is, for an egg one unit high. */
function eggRise(share: number): number {
  return (1 - Math.cos(Math.PI * share)) / 2;
}

/** The outline of an egg `radius` wide and `height` high, for the lathe. */
function eggOutline(radius: number, height: number, rings: number): [number, number][] {
  const outline: [number, number][] = [];
  for (let i = 0; i <= rings; i++) {
    const share = i / rings;
    outline.push([i === 0 || i === rings ? 0 : eggWidth(share) * radius, eggRise(share) * height]);
  }
  return outline;
}

/** A point on the skin of an egg, and the way the skin faces there. `share` goes up the outline, `turn` round the egg from +z. */
function onEgg(radius: number, height: number, share: number, turn: number): { point: THREE.Vector3; out: THREE.Vector3 } {
  const at2 = (s: number) => new THREE.Vector2(eggWidth(s) * radius, eggRise(s) * height);
  const here = at2(share);
  const along = at2(share + 0.004).sub(at2(share - 0.004)).normalize();
  // Turn the outline's own "outward" (across its direction of travel) round the egg.
  const outward = new THREE.Vector2(along.y, -along.x);
  const point = new THREE.Vector3(Math.sin(turn) * here.x, here.y, Math.cos(turn) * here.x);
  const out = new THREE.Vector3(Math.sin(turn) * outward.x, outward.y, Math.cos(turn) * outward.x).normalize();
  return { point, out };
}

const FORWARD = new THREE.Vector3(0, 0, 1);

/** Lays something that was modelled facing +z flat against a skin: moved to `point` and turned to face `out`. */
function against(geometry: THREE.BufferGeometry, point: THREE.Vector3, out: THREE.Vector3, sink = 0): THREE.BufferGeometry {
  const turn = new THREE.Quaternion().setFromUnitVectors(FORWARD, out);
  const spot = point.clone().addScaledVector(out, -sink);
  return geometry.applyMatrix4(new THREE.Matrix4().compose(spot, turn, new THREE.Vector3(1, 1, 1)));
}

/** A round spot on the skin of an egg: a low dome with `sides` sides. */
function eggSpot(radius: number, height: number, share: number, turn: number, size: number, sides: number): THREE.BufferGeometry {
  const { point, out } = onEgg(radius, height, share, turn);
  // The dome is sunk a little, so that its rim never floats where the shell curves away.
  return against(at(dome(1, sides, 2), { r: [Math.PI / 2, 0, 0], s: [size, size * 0.2, size] }), point, out, size * 0.06);
}

const GIANT_EGG_SHAPE = { radius: 0.98, height: 1.6, sunk: 0.12 } as const;

/** How high a giant egg one unit wide stands out of the ground. */
export const GIANT_EGG_HEIGHT = GIANT_EGG_SHAPE.height - GIANT_EGG_SHAPE.sunk;

/**
 * A giant spotted egg, one unit wide: each is scaled to its own size. The
 * spots are painted white and take their colour from the instance tint.
 */
export function buildGiantEgg(): THREE.BufferGeometry {
  const { radius, height, sunk } = GIANT_EGG_SHAPE;
  const parts: THREE.BufferGeometry[] = [paintGradient(turned(eggOutline(radius, height, 9), 12), GIANT_EGG.shellShade, GIANT_EGG.shell)];
  const spots: [share: number, turn: number, size: number][] = [
    [0.36, 0.3, 0.2],
    [0.52, 1.5, 0.24],
    [0.34, 2.7, 0.17],
    [0.6, 3.5, 0.2],
    [0.4, 4.4, 0.23],
    [0.66, 5.4, 0.16],
    [0.74, 1.9, 0.14],
    [0.5, 5.9, 0.15],
  ];
  for (const [share, turn, size] of spots) parts.push(paint(eggSpot(radius, height, share, turn, size, 9), "#ffffff", 1));
  return at(merge(parts), { p: [0, -sunk, 0] });
}

/** How high a big round rock one unit wide stands. */
export const BOULDER_HEIGHT = 0.82;

/** A big round rock, one unit wide: each is scaled to its own size. Painted in greys; the instance tint gives the colour. */
export function buildBoulder(): THREE.BufferGeometry {
  const geometry = ball(1, 2);
  const rng = createRng(WORLD.seed + 4242);
  const positions = geometry.attributes.position;
  let top = 0;
  for (let i = 0; i < positions.count; i++) {
    const bump = 0.95 + rng() * 0.09;
    positions.setXYZ(i, positions.getX(i) * bump, positions.getY(i) * bump * 0.88 - 0.06, positions.getZ(i) * bump);
    top = Math.max(top, positions.getY(i));
  }
  return madeOf(paintGradient(at(geometry, { s: [1, BOULDER_HEIGHT / top, 1] }), "#b0b0b0", "#ffffff", 1), "rock");
}

// ---------------------------------------------------------------------------
// Milo's egg house
// ---------------------------------------------------------------------------

const HOUSE = {
  radius: 2.0,
  /** From its blunt end to its tip. */
  height: 3.9,
  /** How far the blunt end is sunk into the ground. */
  sunk: 0.3,
  /** How far up the outline the zigzag crack runs round the shell. */
  crack: 0.7,
} as const;

/** How high the egg house stands above the ground. */
export const EGG_HOUSE_HEIGHT = HOUSE.height - HOUSE.sunk;
/** How far from its middle the shell is solid: a little more than its widest, to take in the door. */
export const EGG_HOUSE_SHELL = HOUSE.radius + 0.1;

/** Milo's house in Dino Valley: a big spotted eggshell with a round door at the front (+z) and a lit window. */
export function buildEggHouse(): THREE.BufferGeometry {
  const { radius, height, sunk, crack } = HOUSE;
  const parts: THREE.BufferGeometry[] = [paintGradient(turned(eggOutline(radius, height, 12), 18), EGG_HOUSE.shellShade, EGG_HOUSE.shell)];

  // Big spots in four colours, all round and all the way up. None where the door and the window are.
  const spots: [share: number, turn: number, size: number, tint: number][] = [
    [0.36, 1.25, 0.34, 0],
    [0.5, 2.1, 0.4, 1],
    [0.33, 3.0, 0.3, 2],
    [0.47, 3.9, 0.36, 3],
    [0.35, 4.8, 0.32, 0],
    [0.52, 5.35, 0.3, 2],
    [0.62, 0.9, 0.28, 3],
    [0.63, 2.9, 0.3, 0],
    [0.62, 4.6, 0.28, 1],
    [0.82, 0.4, 0.24, 1],
    [0.84, 2.4, 0.22, 2],
    [0.83, 4.4, 0.24, 3],
  ];
  for (const [share, turn, size, tint] of spots) {
    parts.push(paint(eggSpot(radius, height, share, turn, size, 12), EGG_HOUSE.spots[tint]));
  }

  // The crack: a zigzag line all the way round, as if the top were a lid.
  const teeth = 14;
  const zigzag: Triangle[] = [];
  const corner = (i: number, lift: number): Vec3 => {
    const { point, out } = onEgg(radius, height, crack + (i % 2 === 0 ? -0.022 : 0.022) + lift, (i / (teeth * 2)) * Math.PI * 2);
    point.addScaledVector(out, 0.015);
    return [point.x, point.y, point.z];
  };
  for (let i = 0; i < teeth * 2; i++) {
    const a = corner(i, -0.009);
    const b = corner(i + 1, -0.009);
    const c = corner(i + 1, 0.009);
    const d = corner(i, 0.009);
    zigzag.push([a, b, c], [a, c, d]);
  }
  parts.push(paint(twoSided(zigzag, "each"), EGG_HOUSE.inside));

  // The round door stands in a deep white frame, like the door of a burrow.
  const doorY = sunk + 0.98;
  const porch = 2.02;
  parts.push(
    part(cylinder(0.76, 0.76, 0.9, 16), EGG_HOUSE.frame, { p: [0, doorY, porch - 0.45], r: [Math.PI / 2, 0, 0] }),
    paintGradient(at(cylinder(0.62, 0.62, 0.06, 16), { p: [0, doorY, porch + 0.02], r: [Math.PI / 2, 0, 0] }), EGG_HOUSE.doorDark, EGG_HOUSE.door),
    part(torus(0.62, 0.05, 16, 5), EGG_HOUSE.doorDark, { p: [0, doorY, porch + 0.03] }),
    part(ball(0.08, 0), EGG_HOUSE.knob, { p: [0.36, doorY, porch + 0.08] }),
    // A doorstep of two flat stones.
    paintGradient(at(cylinder(0.56, 0.62, 0.22, 10), { p: [0, sunk + 0.06, 1.86] }), EGG_HOUSE.stepDark, EGG_HOUSE.step),
    paintGradient(at(cylinder(0.3, 0.34, 0.14, 8), { p: [0.62, sunk + 0.04, 1.98] }), EGG_HOUSE.stepDark, EGG_HOUSE.step),
  );

  // A round window, up and to the side, with a lamp lit behind it.
  const window = onEgg(radius, height, 0.6, -0.78);
  parts.push(
    against(paint(at(cylinder(0.36, 0.36, 0.1, 12), { r: [Math.PI / 2, 0, 0] }), EGG_HOUSE.frame), window.point, window.out, 0.02),
    against(paint(at(cylinder(0.27, 0.27, 0.12, 12), { r: [Math.PI / 2, 0, 0] }), EGG_HOUSE.window), window.point, window.out, 0.02),
    against(paint(at(cylinder(0.025, 0.025, 0.56, 4), { p: [0, 0, 0.065] }), EGG_HOUSE.frame), window.point, window.out, 0.02),
    against(paint(at(cylinder(0.025, 0.025, 0.56, 4), { p: [0, 0, 0.065], r: [0, 0, Math.PI / 2] }), EGG_HOUSE.frame), window.point, window.out, 0.02),
  );
  return at(merge(parts), { p: [0, -sunk, 0] });
}

// ---------------------------------------------------------------------------
// Tessa's nest and the stone arch
// ---------------------------------------------------------------------------

/** Tessa's nest: a low ring of twigs with a floor of straw, and the two halves of an eggshell her little ones hatched from. */
export function buildNest(radius: number): THREE.BufferGeometry {
  const rng = createRng(WORLD.seed + 5150);
  // The rim is narrow and tall, so that five little ones can lie down inside it.
  const tube = 0.2;
  const ring = radius - tube;
  const parts: THREE.BufferGeometry[] = [
    paintGradient(faceted(at(torus(ring, tube, 16, 6), { p: [0, 0.2, 0], r: [Math.PI / 2, 0, 0], s: [1, 1, 1.5] })), NEST.twigDark, NEST.twig),
    part(disc(ring - 0.1, 14), NEST.straw, { p: [0, 0.06, 0] }),
    part(disc(ring * 0.55, 10), NEST.strawShade, { p: [0, 0.07, 0] }),
  ];
  // Twigs woven round the rim, some sticking out.
  const twigs = 18;
  for (let i = 0; i < twigs; i++) {
    const angle = (i / twigs) * Math.PI * 2 + rng() * 0.2;
    const length = 0.75 + rng() * 0.5;
    const middle = ring + rng() * 0.2;
    const lift = 0.3 + rng() * 0.22;
    const skew = (rng() - 0.5) * 0.7;
    const across = Math.cos(angle + Math.PI / 2 + skew) * length * 0.5;
    const along = Math.sin(angle + Math.PI / 2 + skew) * length * 0.5;
    const x = Math.cos(angle) * middle;
    const z = Math.sin(angle) * middle;
    const tilt = (rng() - 0.5) * 0.24;
    parts.push(paint(rod([x - across, lift - tilt, z - along], [x + across, lift + tilt, z + along], 0.04, 4), i % 3 === 0 ? NEST.straw : NEST.twig));
  }
  // The two halves of an eggshell, between the beds.
  for (const [angle, turn] of [
    [0.5 + Math.PI / 4, 0.3],
    [0.5 + Math.PI * 1.25, -0.4],
  ] as const) {
    const x = Math.cos(angle) * ring * 0.66;
    const z = Math.sin(angle) * ring * 0.66;
    parts.push(
      paintGradient(at(dome(0.22, 8, 3), { p: [x, 0.06, z], r: [turn, 0, turn * 0.5], s: [1, 0.95, 1] }), NEST.shellShade, NEST.shell),
      part(ball(0.05, 0), NEST.shellSpot, { p: [x + 0.05, 0.25, z + 0.06], s: [1, 0.5, 1] }),
    );
  }
  return merge(parts);
}

/** One stone of the arch: a flat block with soft edges and a dent here and there, `size` from its middle to its sides, turned a little. */
function archStone(size: Vec3, centre: Vec3, seed: number): THREE.BufferGeometry {
  const geometry = softBox(2, 2, 2, 0.36, 1);
  const positions = geometry.attributes.position;
  for (let i = 0; i < positions.count; i++) {
    const [x, y, z] = [positions.getX(i), positions.getY(i), positions.getZ(i)];
    // Asked of the place and not of a dealer, so that corners that lie together stay together.
    const bump = 0.87 + 0.13 * valueNoise2D(x * 1.7 + y * 3.1 + 40, z * 1.7 - y * 2.3 + 40, WORLD.seed + seed);
    positions.setXYZ(i, x * bump, y, z * bump);
  }
  return paintGradient(faceted(at(geometry, { p: centre, r: [0, ((seed * 7) % 5) * 0.05 - 0.1, 0], s: size })), ARCH.stoneDark, ARCH.stone);
}

/**
 * A natural stone arch. Its two legs stand at x = -span/2 and +span/2, each
 * four flat stones high, each a little narrower than the one it lies on, and
 * five more lie across the top under one strip of moss. All reach into their
 * neighbours. The trail runs under it along z.
 */
export function buildArch(arch: ArchSpec): THREE.BufferGeometry {
  const half = arch.span / 2;
  const leg = arch.legRadius;
  const top = arch.height;
  const parts: THREE.BufferGeometry[] = [];
  const layers = 4;
  for (const side of [-1, 1]) {
    for (let i = 0; i < layers; i++) {
      const slim = 1 - i * 0.05;
      parts.push(archStone([leg * 1.1 * slim, top * 0.165, leg * 1.16 * slim], [side * (half + (i % 2) * 0.05), top * (0.09 + i * 0.27), (i % 2) * 0.06 - 0.03], 11 + i * 3 + side));
    }
  }
  // The stones across the top rise a little towards the middle.
  const across = 5;
  for (let i = 0; i < across; i++) {
    const t = i / (across - 1);
    const x = (t * 2 - 1) * half;
    const y = top + 0.47 + Math.sin(Math.PI * t) * 0.38;
    parts.push(archStone([half * 0.38, 0.42, leg * (1 + (i % 2) * 0.1)], [x, y, 0], 41 + i));
    parts.push(paintGradient(at(dome(1, 8, 2), { p: [x, y + 0.34, 0.02], s: [half * 0.36, 0.24, leg * 0.8] }), ARCH.mossDark, ARCH.moss));
  }
  return merge(parts);
}
