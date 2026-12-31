/**
 * Everything Maple Meadow is built from, as painted geometries: the maples,
 * fallen leaves, pumpkins and hay bales that are drawn many times over, and
 * the one-off things Milo can climb on or bump into. Nothing here knows about
 * React; the components beside this file put the models into the world.
 */
import * as THREE from "three";
import { createRng } from "@/game/core/rng";
import { WORLD } from "@/game/world/meadow/config";
import { HAY_STEPS, type CartSpec } from "@/game/world/meadow/layout";
import { APPLE_TREE_SIZE, MAPLE_SIZE, type MapleKind } from "@/game/world/meadow/scenery";
import { terrainHeight } from "@/game/world/meadow/terrain";
import type { BouncerSpec, StepSpec } from "@/game/world/types";
import {
  at,
  ball,
  box,
  capsule,
  cone,
  cylinder,
  dome,
  extrude,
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
  starShape,
  swayByHeight,
  torus,
  twoSided,
  type Transform,
  type Triangle,
  type Vec3,
} from "../../lib/geometry";
import { flatLeaf } from "../../lib/leaves";
import { MILO, WOOD } from "../../lib/palette";
import { pumpkinBody, pumpkinCrown, pumpkinHeight, pumpkinParts, pumpkinRadiusAt, type PumpkinShape } from "../../lib/pumpkin";
import { APPLE_TREE, CART, HAY, HOUSE, LEAVES, PUMPKIN, PUMPKINS, PUMPKIN_SHADES, SCARECROW, WINDMILL } from "./palette";

/** Turns something that was modelled lying down (facing up) so that it faces +z. */
function facing(geometry: THREE.BufferGeometry): THREE.BufferGeometry {
  return at(geometry, { r: [Math.PI / 2, 0, 0] });
}

// ---------------------------------------------------------------------------
// Maples and apple trees
// ---------------------------------------------------------------------------

/** Crowns are painted in greys and take their colour from the instance tint. */
const LEAF_LIGHT = "#ffffff";
const LEAF_SHADE = "#bdbdbd";
const CROWN_SWAY = 0.045;

function trunk(height: number, top: number, bottom: number): THREE.BufferGeometry {
  return paintGradient(at(cylinder(top, bottom, height, 7, true), { p: [0, height / 2 - 0.2, 0] }), WOOD.trunkDark, WOOD.trunk);
}

function leaves(geometry: THREE.BufferGeometry): THREE.BufferGeometry {
  return madeOf(paintGradient(geometry, LEAF_SHADE, LEAF_LIGHT, 1, CROWN_SWAY), "crown");
}

/** An old maple: a stout trunk, two boughs, and a crown as wide as a parasol. */
function buildBroadMaple(): THREE.BufferGeometry {
  return merge([
    trunk(2.0, 0.2, 0.34),
    paint(rod([0, 1.45, 0], [0.8, 2.4, 0.15], 0.1, 5), WOOD.trunk),
    paint(rod([0, 1.55, 0], [-0.75, 2.45, -0.2], 0.1, 5), WOOD.trunk),
    leaves(at(ball(1.2, 2), { p: [0, 3.05, 0], s: [1.2, 0.85, 1.15] })),
    leaves(at(ball(0.78, 1), { p: [1.15, 2.6, 0.25] })),
    leaves(at(ball(0.74, 1), { p: [-1.1, 2.65, -0.3] })),
    leaves(at(ball(0.7, 1), { p: [0.2, 2.55, 1.05] })),
    leaves(at(ball(0.72, 1), { p: [-0.25, 2.6, -1.05] })),
  ]);
}

/** A tall maple shaped like a candle flame. */
function buildTallMaple(): THREE.BufferGeometry {
  return merge([
    trunk(2.9, 0.15, 0.28),
    leaves(at(ball(1.0, 2), { p: [0, 4.0, 0], s: [0.95, 1.45, 0.95] })),
    leaves(at(ball(0.62, 1), { p: [0.6, 3.1, 0.2] })),
    leaves(at(ball(0.58, 1), { p: [-0.55, 3.25, -0.25] })),
  ]);
}

/** A young maple, not much taller than a bunny on tiptoe. */
function buildYoungMaple(): THREE.BufferGeometry {
  return merge([
    trunk(1.65, 0.09, 0.16),
    leaves(at(ball(0.74, 2), { p: [0, 2.15, 0], s: [1, 1.05, 1] })),
    leaves(at(ball(0.46, 1), { p: [0.5, 1.75, 0.15] })),
    leaves(at(ball(0.42, 1), { p: [-0.45, 1.85, -0.2] })),
  ]);
}

const MAPLE_BUILDERS: Record<MapleKind, () => THREE.BufferGeometry> = {
  broad: buildBroadMaple,
  tall: buildTallMaple,
  young: buildYoungMaple,
};

export function buildMaple(kind: MapleKind): THREE.BufferGeometry {
  return MAPLE_BUILDERS[kind]();
}

/** How far each kind of maple spreads its crown, for the shade (and the leaves) under it. */
export const MAPLE_CROWN: Record<MapleKind, number> = {
  broad: MAPLE_SIZE.broad.reach,
  tall: MAPLE_SIZE.tall.reach,
  young: MAPLE_SIZE.young.reach,
};

/** Each maple is drawn a little shorter or taller than the next: between these shares of its height. */
export const MAPLE_STRETCH = { least: 0.92, most: 1.12 } as const;

/** How stout each kind's trunk is next to an old maple's, for what Milo bumps into. */
export const MAPLE_TRUNK: Record<MapleKind, number> = { broad: 1, tall: 0.85, young: 0.55 };

/** How far an apple tree spreads its crown. */
export const APPLE_CROWN = APPLE_TREE_SIZE.reach;

/** An apple tree, still green, with red apples on it and a few in the grass. */
export function buildAppleTree(): THREE.BufferGeometry {
  const centre: Vec3 = [0, 2.8, 0];
  const size: Vec3 = [1.4, 1.15, 1.35];
  const crown = (geometry: THREE.BufferGeometry) => paintGradient(geometry, APPLE_TREE.crownShade, APPLE_TREE.crown, 0, CROWN_SWAY);
  // Where each apple hangs: how far round the tree, and how far up its crown.
  const hanging: [number, number][] = [
    [0.3, 0.1],
    [1.2, -0.3],
    [2.0, 0.35],
    [2.9, -0.1],
    [3.7, 0.3],
    [4.4, -0.35],
    [5.2, 0.15],
    [5.9, -0.25],
    [0.9, 0.62],
    [3.3, 0.66],
  ];
  // Small and far from the eye: the plainest ball will do.
  const apples = hanging.map(([around, up]) =>
    part(
      ball(0.15, 0),
      APPLE_TREE.apple,
      {
        p: [
          centre[0] + Math.sin(around) * Math.cos(up) * size[0] * 0.98,
          centre[1] + Math.sin(up) * size[1] * 0.98,
          centre[2] + Math.cos(around) * Math.cos(up) * size[2] * 0.98,
        ],
      },
      0,
      CROWN_SWAY,
    ),
  );
  const windfalls: Vec3[] = [
    [0.95, 0.2, 0.55],
    [-0.7, 0.2, 0.9],
    [-0.35, 0.2, -1.1],
  ];
  return merge([
    trunk(2.0, 0.17, 0.3),
    crown(at(ball(1, 2), { p: centre, s: size })),
    crown(at(ball(0.7, 1), { p: [1.05, 2.3, 0.3] })),
    crown(at(ball(0.66, 1), { p: [-0.95, 2.4, -0.45] })),
    ...apples,
    ...windfalls.map((p) => part(ball(0.13, 0), APPLE_TREE.apple, { p })),
  ]);
}

// ---------------------------------------------------------------------------
// Leaves, rocks and dry grass
// ---------------------------------------------------------------------------

/** One fallen maple leaf, lying flat. Painted white; the instance tint gives the colour. */
export function buildFallenLeaf(): THREE.BufferGeometry {
  return madeOf(paint(flatLeaf(), "#ffffff", 1), "leaf");
}

/** A leaf floating on the pond: looked at more closely, so it has every notch, and it drifts a little. */
export function buildFloatingLeaf(): THREE.BufferGeometry {
  return madeOf(paint(flatLeaf("full"), "#ffffff", 1, 0.22), "leaf");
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

/** A tuft of long dry grass that leans in the wind. */
export function buildTuft(): THREE.BufferGeometry {
  const blade = (lean: number, turn: number, height: number) => {
    const geometry = new THREE.ConeGeometry(0.05, height, 3, 1, true).deleteAttribute("uv");
    at(geometry, { p: [0, height / 2, 0] });
    at(geometry, { r: [lean, turn, 0] });
    return swayByHeight(madeOf(paintGradient(normalsUp(geometry), "#cdcdcd", "#ffffff", 1), "blade"), 0.08);
  };
  return merge([blade(0.3, 0, 0.62), blade(0.44, 1.3, 0.48), blade(0.36, 2.6, 0.56), blade(0.52, 3.9, 0.42), blade(0.26, 5.1, 0.5)]);
}

// ---------------------------------------------------------------------------
// Pumpkins
// ---------------------------------------------------------------------------

/** A broad pumpkin leaf. It grows from the origin towards +x, lies flat and is `length` long. */
function pumpkinLeaf(length: number): THREE.BufferGeometry {
  const outline: [number, number][] = [
    [0, 0],
    [0.18, 0.34],
    [0.5, 0.5],
    [0.82, 0.36],
    [1, 0],
    [0.82, -0.36],
    [0.5, -0.5],
    [0.18, -0.34],
  ];
  // The middle stands up a little, like a tent.
  const middle: Vec3 = [0.5 * length, 0.07 * length, 0];
  const rim = outline.map(([x, z]): Vec3 => [x * length, 0, z * length]);
  const triangles: Triangle[] = rim.map((point, i) => [middle, rim[(i + 1) % rim.length], point]);
  return twoSided(triangles);
}

/** A little pumpkin in the grass. Its body is painted in greys and takes its colour from the instance tint. */
export function buildSmallPumpkin(): THREE.BufferGeometry {
  const parts = pumpkinParts({ radius: 0.21, squash: 0.8, ribs: 6 }, { bottom: "#b4b4b4", top: "#ffffff", tint: 1, stalk: PUMPKIN.stalk });
  return merge(parts.map((piece) => at(piece, { p: [0, -0.015, 0] })));
}

const GIANT_SHAPE: PumpkinShape = { radius: 1, squash: 0.78, ribs: 8, crease: 0.11, aroundPerRib: 4, rings: 10 };

/** How tall a giant pumpkin is next to how wide it is: it is modelled one unit wide (to the top of a rib). */
export const GIANT_PUMPKIN_HEIGHT = pumpkinHeight(GIANT_SHAPE);

/** A pumpkin as tall as a bunny, with a curly tendril and a leaf. One unit wide; its body takes its colour from the instance tint. */
export function buildGiantPumpkin(): THREE.BufferGeometry {
  const crown = pumpkinCrown(GIANT_SHAPE);
  return merge([
    ...pumpkinParts(GIANT_SHAPE, { bottom: "#b0b0b0", top: "#ffffff", tint: 1, stalk: PUMPKIN.stalk }),
    part(torus(0.13, 0.026, 10, 4, Math.PI * 1.5), PUMPKIN.stalk, { p: [-0.2, crown + 0.2, 0.06], r: [0.3, 0.6, 0] }),
    paint(at(pumpkinLeaf(0.52), { p: [0.05, crown + 0.2, 0.05], r: [0, -0.7, -0.18] }), PUMPKIN.leaf),
  ]);
}

// ---------------------------------------------------------------------------
// Hay
// ---------------------------------------------------------------------------

/** A round bale of hay, as it lies in the meadow: on its side. */
export const BALE = { radius: 0.8, length: 1.5 } as const;

/**
 * The parts of one round bale, standing on end around the origin, with two
 * bands of twine. `place` puts every part where it belongs before it is
 * painted, so the straw is always darker underneath whichever way it lies.
 */
function strawDrum(
  radius: number,
  height: number,
  place: Transform,
  rolled: { top: boolean; bottom: boolean },
): THREE.BufferGeometry[] {
  const put = (geometry: THREE.BufferGeometry) => at(geometry, place);
  const parts = [paintGradient(put(cylinder(radius, radius, height, 16)), HAY.shade, HAY.straw)];
  for (const share of [-0.22, 0.22]) {
    const band = at(cylinder(radius * 1.012, radius * 1.012, 0.07, 16, true), { p: [0, share * height, 0] });
    parts.push(paint(put(band), HAY.twine));
  }
  // The end of a bale shows how the straw was rolled up.
  const swirl = (side: 1 | -1) => {
    for (const [inner, outer] of [
      [0.2, 0.3],
      [0.54, 0.64],
    ]) {
      const ring = new THREE.RingGeometry(radius * inner, radius * outer, 14).deleteAttribute("uv");
      ring.rotateX((-side * Math.PI) / 2);
      ring.translate(0, side * (height / 2 + 0.012), 0);
      parts.push(paint(put(ring), HAY.swirl));
    }
  };
  if (rolled.top) swirl(1);
  if (rolled.bottom) swirl(-1);
  return parts;
}

/** A bale lying on its side in the grass. It lies along x. */
export function buildBale(): THREE.BufferGeometry {
  return merge(strawDrum(BALE.radius, BALE.length, { p: [0, BALE.radius - 0.06, 0], r: [0, 0, Math.PI / 2] }, { top: true, bottom: true }));
}

/** How high one bale of a stack is. */
const STACKED_BALE = 0.8;

/** Bales stacked on end, one for every hop of height. Milo stands on the flat top of the highest. */
export function buildHayStack(step: StepSpec): THREE.BufferGeometry {
  const { radius, height } = step;
  const bales = Math.max(1, Math.round(height / STACKED_BALE));
  const each = height / bales;
  const parts: THREE.BufferGeometry[] = [
    // The lowest bale goes down into the ground, so no gap shows on a slope.
    paint(at(cylinder(radius, radius * 1.04, 0.42, 16, true), { p: [0, -0.2, 0] }), HAY.shade),
  ];
  for (let i = 0; i < bales; i++) {
    parts.push(...strawDrum(radius, each, { p: [0, (i + 0.5) * each, 0] }, { top: i === bales - 1, bottom: false }));
  }
  // A little straw has come loose around the first stack.
  if (step.id === HAY_STEPS[0].id) {
    for (let i = 0; i < 5; i++) {
      const around = 0.5 + i * 1.3;
      const away = radius * (1.18 + (i % 2) * 0.16);
      const wisp = at(cone(0.045, 0.42, 4), { r: [0, 0, Math.PI / 2] });
      parts.push(paint(at(wisp, { p: [Math.cos(around) * away, 0.05, Math.sin(around) * away], r: [0, around * 2.3, 0] }), HAY.straw));
    }
  }
  return merge(parts);
}

// ---------------------------------------------------------------------------
// Piles of leaves that send Milo flying
// ---------------------------------------------------------------------------

/** A pile is wider than the springy part in its middle, and flatter on top than a ball. */
const PILE_SPREAD = 1.22;
const PILE_FLATNESS = 0.55;
/** The heap itself stops a little short of the springy top; the leaves on it make up the rest. */
const PILE_UNDER = 0.04;
const PILE_LEAVES = 44;

const pileColor = new THREE.Color();
const straightUp = new THREE.Vector3(0, 1, 0);
const pileTurn = new THREE.Quaternion();

/** A big raked heap of leaves in every colour of autumn. No two are alike. */
export function buildLeafPile(pile: BouncerSpec): THREE.BufferGeometry {
  const rng = createRng(WORLD.seed + Math.round(pile.x * 31 + pile.z * 17));
  const reach = pile.capRadius * PILE_SPREAD;
  const top = pile.capHeight - PILE_UNDER;
  /** How high the heap is at a share of the way from its middle to its edge. */
  const heightAt = (share: number) => top * Math.max(0, 1 - share * share) ** (PILE_FLATNESS / 2);
  /** Which way the heap faces at a point on it. */
  const facingAt = (x: number, z: number): THREE.Vector3 => {
    const away = Math.hypot(x, z);
    if (away < 1e-6) return new THREE.Vector3(0, 1, 0);
    const share = Math.min(0.995, away / reach);
    const steep = (top * PILE_FLATNESS * share * (1 - share * share) ** (PILE_FLATNESS / 2 - 1)) / reach;
    return new THREE.Vector3((x / away) * steep, 1, (z / away) * steep).normalize();
  };

  // The heap: a low mound, blotched with the colours of the leaves it is made of.
  const mound = at(dome(1, 14, 5), { s: [reach, top, reach] });
  const positions = mound.attributes.position;
  const normals = mound.attributes.normal;
  const colors = new Float32Array(positions.count * 3);
  const blotch = Math.floor(rng() * 97);
  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i);
    const z = positions.getZ(i);
    const underneath = normals.getY(i) < -0.5;
    if (!underneath) {
      const y = heightAt(Math.hypot(x, z) / reach);
      positions.setY(i, y);
      const normal = facingAt(x, z);
      normals.setXYZ(i, normal.x, normal.y, normal.z);
    }
    // Points that share a place share a colour, so no seam shows.
    const pick = Math.abs(Math.round(x * 37 + z * 59 + positions.getY(i) * 101) + blotch) % LEAVES.length;
    pileColor.set(LEAVES[pick]).multiplyScalar(0.74 + 0.22 * (positions.getY(i) / top));
    colors.set([pileColor.r, pileColor.g, pileColor.b], i * 3);
  }
  mound.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  mound.setAttribute("traits", new THREE.BufferAttribute(new Float32Array(positions.count * 2), 2));

  const parts: THREE.BufferGeometry[] = [
    mound,
    // It goes down into the ground, so no gap shows on a slope.
    paint(at(cylinder(reach, reach, 0.34, 14, true), { p: [0, -0.16, 0], r: [0, Math.PI / 14, 0] }), "#b9562f"),
  ];

  // Leaves all over it, each lying on the heap its own way.
  for (let i = 0; i < PILE_LEAVES; i++) {
    // Spread evenly as seen from above: no bald spots and no clumps.
    const share = Math.sqrt((i + 0.5) / PILE_LEAVES) * 0.93;
    const around = i * 2.39996 + rng() * 0.5;
    const x = Math.cos(around) * share * reach;
    const z = Math.sin(around) * share * reach;
    const normal = facingAt(x, z);
    // The ones near the top lie flatter, so the top stays level.
    const wobble = 0.15 + 0.45 * share;
    const leaf = at(flatLeaf(), {
      r: [(rng() - 0.5) * wobble, rng() * Math.PI * 2, (rng() - 0.5) * wobble],
      s: 0.42 + rng() * 0.2,
    });
    leaf.applyQuaternion(pileTurn.setFromUnitVectors(straightUp, normal));
    leaf.translate(x + normal.x * 0.03, heightAt(share) + normal.y * 0.03, z + normal.z * 0.03);
    parts.push(paint(leaf, LEAVES[(i * 3 + Math.floor(rng() * 2)) % LEAVES.length]));
  }

  // A few have blown off onto the grass around it. Each lies on the real ground under it.
  for (let i = 0; i < 10; i++) {
    const around = (i / 10) * Math.PI * 2 + rng() * 0.5;
    const away = reach + 0.15 + rng() * 0.6;
    const x = Math.cos(around) * away;
    const z = Math.sin(around) * away;
    const ground = terrainHeight(pile.x + x, pile.z + z) - pile.y;
    const leaf = at(flatLeaf(), { p: [x, ground + 0.04, z], r: [0, rng() * Math.PI * 2, 0], s: 0.4 + rng() * 0.2 });
    parts.push(paint(leaf, LEAVES[(i * 2 + 1) % LEAVES.length]));
  }
  return merge(parts);
}

// ---------------------------------------------------------------------------
// The windmill
// ---------------------------------------------------------------------------

/** How long each of the windmill's four sails is, from the hub to its tip. */
export const WINDMILL_SAIL = 3.0;
/** How tall the windmill is, from the ground to the top of its cap. */
export const WINDMILL_HEIGHT = 6.4;

const MILL = {
  /** Top of the stone foot. */
  foot: 0.45,
  /** Where the wall ends and the cap begins. */
  eaves: 5.3,
  /** Height of the axle the sails turn on. */
  axle: 4.85,
} as const;

/** How wide the tower is at a height: it tapers towards the top. */
function millWall(radius: number, y: number): number {
  return radius * (0.86 - 0.26 * ((y - MILL.foot) / (MILL.eaves - MILL.foot)));
}

/** Where the sails turn: the middle of the hub, in the windmill's own space. The sails face +z. */
export function windmillHub(radius: number): Vec3 {
  return [0, MILL.axle, millWall(radius, MILL.axle) + 0.62];
}

/** The windmill without its sails: a stone foot, a white tower that tapers, and a red cap. The door faces +z. */
export function buildWindmill(radius: number): THREE.BufferGeometry {
  const wallAt = (y: number) => millWall(radius, y);
  // The wall leans back as it rises; things on it lean with it.
  const lean = Math.atan2(0.26 * radius, MILL.eaves - MILL.foot);
  /** Puts something that faces +z onto the wall, `around` the tower and `out` from the wall. */
  const onWall = (geometry: THREE.BufferGeometry, around: number, y: number, out: number) => {
    at(geometry, { r: [-lean, 0, 0] });
    const away = wallAt(y) + out;
    return at(geometry, { p: [Math.sin(around) * away, y, Math.cos(around) * away], r: [0, around, 0] });
  };
  const capRadius = wallAt(MILL.eaves) + 0.2;
  const hub = windmillHub(radius);
  const flagTop = WINDMILL_HEIGHT + 0.72;

  const parts: THREE.BufferGeometry[] = [
    paintGradient(at(cylinder(radius, radius * 1.06, MILL.foot + 0.3, 16), { p: [0, (MILL.foot - 0.3) / 2, 0] }), WINDMILL.stoneShade, WINDMILL.stone),
    paintGradient(
      at(cylinder(wallAt(MILL.eaves), wallAt(MILL.foot), MILL.eaves - MILL.foot, 16, true), { p: [0, (MILL.eaves + MILL.foot) / 2, 0] }),
      WINDMILL.wallShade,
      WINDMILL.wall,
    ),
    // The cap, with a brim all the way round.
    part(cylinder(capRadius, capRadius * 0.96, 0.14, 16), WINDMILL.roofDark, { p: [0, MILL.eaves + 0.05, 0] }),
    paintGradient(
      at(dome(1, 16, 5), { p: [0, MILL.eaves + 0.1, 0], s: [capRadius * 0.96, WINDMILL_HEIGHT - MILL.eaves - 0.1, capRadius * 0.96] }),
      WINDMILL.roofDark,
      WINDMILL.roof,
    ),
    // A pennant on top.
    part(ball(0.1, 1), WINDMILL.flag, { p: [0, WINDMILL_HEIGHT + 0.04, 0] }),
    paint(rod([0, WINDMILL_HEIGHT, 0], [0, flagTop, 0], 0.025, 5), WOOD.trunk),
    paint(
      twoSided(
        [
          [
            [0, flagTop - 0.02, 0],
            [0, flagTop - 0.34, 0],
            [0.52, flagTop - 0.18, 0.05],
          ],
        ],
        "each",
      ),
      WINDMILL.flag,
    ),
    // The axle that carries the sails, and the collar it comes out of.
    paint(rod([0, hub[1], wallAt(hub[1]) - 0.15], [0, hub[1], hub[2] - 0.02], 0.09, 8), WOOD.trunkDark),
    paint(onWall(facing(cylinder(0.2, 0.2, 0.12, 10)), 0, hub[1], 0.02), WINDMILL.frame),
  ];

  // A door with a round top, a doorstep, and two sacks of flour.
  const doorFoot = MILL.foot;
  parts.push(
    paint(onWall(softBox(0.72, 1.1, 0.16, 0.04, 1), 0, doorFoot + 0.55, -0.02), WINDMILL.door),
    paint(onWall(facing(cylinder(0.36, 0.36, 0.16, 14)), 0, doorFoot + 1.1, -0.02), WINDMILL.door),
    paint(onWall(torus(0.39, 0.055, 14, 5, Math.PI), 0, doorFoot + 1.1, 0.05), WINDMILL.frame),
    paint(onWall(box(0.03, 1.0, 0.02), -0.16 / radius, doorFoot + 0.55, 0.068), WINDMILL.doorDark),
    paint(onWall(box(0.03, 1.0, 0.02), 0.16 / radius, doorFoot + 0.55, 0.068), WINDMILL.doorDark),
    paint(onWall(ball(0.05, 1), 0.2 / radius, doorFoot + 0.6, 0.08), MILO.star),
    part(softBox(0.8, 0.2, 0.3, 0.05, 1), WINDMILL.stone, { p: [0, 0.1, radius + 0.08] }),
  );
  for (const [around, size] of [
    [0.62, 0.2],
    [0.86, 0.16],
  ]) {
    const away = (radius + wallAt(MILL.foot)) / 2 + 0.02;
    const x = Math.sin(around) * away;
    const z = Math.cos(around) * away;
    parts.push(
      paintGradient(at(ball(size, 1), { p: [x, MILL.foot + size * 1.15, z], s: [1, 1.3, 0.92] }), "#e3d0aa", WINDMILL.sack),
      part(cone(size * 0.34, size * 0.5, 6), WINDMILL.sack, { p: [x, MILL.foot + size * 2.5, z], r: [Math.PI, 0, 0] }),
    );
  }

  // Round windows: one behind the sails, one on each side.
  for (const [around, y] of [
    [0, 3.15],
    [1.25, 2.3],
    [-1.25, 2.3],
  ]) {
    parts.push(
      paint(onWall(facing(cylinder(0.22, 0.22, 0.14, 12)), around, y, -0.02), WINDMILL.window),
      paint(onWall(torus(0.235, 0.045, 12, 5), around, y, 0.04), WINDMILL.frame),
      paint(onWall(box(0.04, 0.44, 0.03), around, y, 0.06), WINDMILL.frame),
      paint(onWall(box(0.44, 0.04, 0.03), around, y, 0.06), WINDMILL.frame),
    );
  }
  return merge(parts);
}

/**
 * The four sails, around the middle of their hub: they turn about z. Each is
 * a wooden frame with cloth on it, hung on one side of its arm.
 */
export function buildWindmillSails(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [
    part(ball(0.2, 1), WINDMILL.roofDark, { s: [1, 1, 0.75] }),
    part(facing(cone(0.11, 0.24, 8)), WINDMILL.flag, { p: [0, 0, 0.2] }),
  ];
  const inner = 0.65;
  const outer = WINDMILL_SAIL - 0.12;
  const width = 0.66;
  const bars = 5;
  for (let arm = 0; arm < 4; arm++) {
    // Each arm is made pointing along +x, then turned to its own quarter.
    const turn = (geometry: THREE.BufferGeometry) => at(geometry, { r: [0, 0, (arm * Math.PI) / 2] });
    parts.push(
      paint(turn(rod([0, 0, 0], [WINDMILL_SAIL, 0, 0], 0.05, 6)), WOOD.trunkDark),
      paint(turn(rod([inner, -width, 0.01], [outer, -width, 0.01], 0.028, 4)), WOOD.trunk),
    );
    for (let k = 0; k < bars; k++) {
      const x = inner + ((outer - inner) * k) / (bars - 1);
      parts.push(paint(turn(rod([x, 0, 0.01], [x, -width, 0.01], 0.024, 4)), WOOD.trunk));
    }
    const cloth = sheet(
      [
        [
          [inner, -0.04, -0.02],
          [outer, -0.04, -0.02],
        ],
        [
          [inner, -width + 0.02, -0.02],
          [outer, -width + 0.02, -0.02],
        ],
      ],
      "each",
    );
    parts.push(madeOf(paint(turn(cloth), WINDMILL.sail), "cloth"));
  }
  return merge(parts);
}

// ---------------------------------------------------------------------------
// The scarecrow
// ---------------------------------------------------------------------------

/** How tall the scarecrow is, to the tip of his hat. */
export const SCARECROW_HEIGHT = 3.0;

/** A scarecrow with a big smile, a patched shirt and a robin on his arm. He faces +z. */
export function buildScarecrow(): THREE.BufferGeometry {
  /** Height of the bar his arms are tied to. */
  const arms = 1.5;
  const head: Vec3 = [0, 2.0, 0.02];
  const onHead = (x: number, y: number, z: number): Vec3 => [head[0] + x, head[1] + y, head[2] + z];
  const parts: THREE.BufferGeometry[] = [
    // The post he hangs on, and the bar across it.
    paintGradient(at(cylinder(0.07, 0.09, 2.3, 6), { p: [0, 0.85, 0] }), WOOD.trunkDark, WOOD.trunk),
    paint(rod([-1.0, arms, 0], [1.0, arms, 0], 0.05, 6), WOOD.trunk),
    // A stuffed shirt, with straw sticking out at the waist.
    paintGradient(at(capsule(0.34, 0.34, 10, 4), { p: [0, 1.22, 0], s: [1.12, 1, 0.76] }), SCARECROW.shirtShade, SCARECROW.shirt),
    paintGradient(at(cylinder(0.3, 0.47, 0.42, 10), { p: [0, 0.6, 0] }), SCARECROW.strawShade, SCARECROW.straw),
    // Two patches and two buttons.
    part(box(0.17, 0.17, 0.02), SCARECROW.patch, { p: [0.13, 1.1, 0.25], r: [0, 0.3, 0.3] }),
    part(box(0.16, 0.15, 0.02), SCARECROW.patchRed, { p: [-0.14, 1.34, 0.248], r: [0, -0.3, -0.2] }),
    part(ball(0.034, 0), MILO.eye, { p: [0, 1.47, 0.262] }),
    part(ball(0.034, 0), MILO.eye, { p: [0, 1.25, 0.268] }),
  ];

  // Sleeves along the bar, and straw for hands.
  for (const side of [-1, 1]) {
    // Each piece is made standing up, then laid along the bar with its top pointing outwards.
    const along = (geometry: THREE.BufferGeometry, x: number, y = arms, z = 0) => at(geometry, { p: [side * x, y, z], r: [0, 0, (-side * Math.PI) / 2] });
    parts.push(
      paintGradient(along(cylinder(0.14, 0.17, 0.62, 8), 0.62), SCARECROW.shirtShade, SCARECROW.shirt),
      paintGradient(along(cylinder(0.17, 0.08, 0.3, 7), 1.02), SCARECROW.strawShade, SCARECROW.straw),
      paint(along(cone(0.035, 0.3, 4), 1.2, arms + 0.07, 0.03), SCARECROW.straw),
      paint(along(cone(0.035, 0.3, 4), 1.2, arms - 0.06, -0.04), SCARECROW.strawShade),
    );
  }

  // A sack for a head, with button eyes, a carrot nose and a big smile.
  parts.push(
    paintGradient(at(ball(0.37, 2), { p: head, s: [1, 0.96, 0.95] }), SCARECROW.sackShade, SCARECROW.sack),
    part(ball(0.058, 1), MILO.eye, { p: onHead(-0.14, 0.06, 0.32), s: [1, 1, 0.5] }),
    part(ball(0.058, 1), MILO.eye, { p: onHead(0.14, 0.06, 0.32), s: [1, 1, 0.5] }),
    part(ball(0.017, 0), "#ffffff", { p: onHead(-0.125, 0.08, 0.35) }),
    part(ball(0.017, 0), "#ffffff", { p: onHead(0.155, 0.08, 0.35) }),
    part(facing(cone(0.065, 0.22, 6)), SCARECROW.nose, { p: onHead(0, -0.02, 0.44) }),
    part(torus(0.15, 0.022, 10, 4, Math.PI), MILO.eye, { p: onHead(0, -0.07, 0.315), r: [0.25, 0, Math.PI] }),
    part(ball(0.07, 1), SCARECROW.cheek, { p: onHead(-0.24, -0.07, 0.262), s: [1, 0.7, 0.3] }),
    part(ball(0.07, 1), SCARECROW.cheek, { p: onHead(0.24, -0.07, 0.262), s: [1, 0.7, 0.3] }),
    // A scarf round his neck, with one end hanging down.
    part(torus(0.24, 0.075, 12, 5), SCARECROW.scarf, { p: [0, 1.68, 0], r: [Math.PI / 2, 0, 0] }),
    part(softBox(0.15, 0.42, 0.05, 0.02, 1), SCARECROW.scarf, { p: [0.15, 1.46, 0.27], r: [0.12, 0, -0.12] }),
  );

  // A pointed hat with a floppy brim, a crimson band and a maple leaf stuck in it.
  const onHat = (geometry: THREE.BufferGeometry) => at(geometry, { p: [0, 2.27, 0], r: [-0.1, 0, 0.1] });
  parts.push(
    paintGradient(onHat(cylinder(0.56, 0.6, 0.05, 14)), SCARECROW.hatDark, SCARECROW.hat),
    paintGradient(onHat(at(cone(0.36, 0.72, 12), { p: [0, 0.36, 0] })), SCARECROW.hatDark, SCARECROW.hat),
    paint(onHat(at(cylinder(0.305, 0.355, 0.1, 12, true), { p: [0, 0.07, 0] })), SCARECROW.band),
    paint(onHat(at(facing(flatLeaf("full")), { p: [0.13, 0.25, 0.3], r: [-0.3, 0.3, -0.3], s: 0.3 })), LEAVES[0]),
  );

  // A robin has come to sit on his arm.
  const perch: Vec3 = [0.74, arms + 0.15, 0];
  const onPerch = (x: number, y: number, z: number): Vec3 => [perch[0] + x, perch[1] + y, perch[2] + z];
  parts.push(
    part(ball(0.105, 1), SCARECROW.bird, { p: onPerch(0, 0.1, 0), s: [0.9, 0.95, 1.15] }),
    part(ball(0.08, 1), SCARECROW.birdBreast, { p: onPerch(0, 0.085, 0.06), s: [0.9, 0.95, 0.8] }),
    part(ball(0.068, 1), SCARECROW.bird, { p: onPerch(0, 0.205, 0.045) }),
    part(facing(cone(0.02, 0.06, 5)), SCARECROW.beak, { p: onPerch(0, 0.2, 0.125) }),
    part(ball(0.012, 0), MILO.eye, { p: onPerch(-0.035, 0.22, 0.098) }),
    part(ball(0.012, 0), MILO.eye, { p: onPerch(0.035, 0.22, 0.098) }),
    part(box(0.06, 0.02, 0.13), SCARECROW.bird, { p: onPerch(0, 0.11, -0.14), r: [0.5, 0, 0] }),
  );
  return merge(parts);
}

// ---------------------------------------------------------------------------
// Milo's pumpkin house
// ---------------------------------------------------------------------------

const HOUSE_SHAPE: PumpkinShape = { radius: 2.25, squash: 0.82, ribs: 10, crease: 0.07, aroundPerRib: 4, rings: 12 };
/** How deep the pumpkin sits in the ground. */
const HOUSE_SUNK = 0.25;

/** How high the shoulders of the pumpkin are above the ground. Its stalk and the bunny ears stand above them. */
export const HOUSE_HEIGHT = pumpkinHeight(HOUSE_SHAPE) - HOUSE_SUNK;

/** A giant pumpkin to live in: a round door in a little porch, lit windows, and bunny ears beside the stalk. The door faces +z. */
export function buildPumpkinHouse(): THREE.BufferGeometry {
  const wallAt = (y: number) => pumpkinRadiusAt(HOUSE_SHAPE, y + HOUSE_SUNK);
  const crown = pumpkinCrown(HOUSE_SHAPE) - HOUSE_SUNK;
  // A pumpkin's wall leans out, so the door stands in a porch of its own, just proud of the widest part.
  const front = HOUSE_SHAPE.radius + 0.07;
  const porchDepth = 1.3;
  const arch = 1.45;

  const parts: THREE.BufferGeometry[] = [
    paintGradient(at(pumpkinBody(HOUSE_SHAPE), { p: [0, -HOUSE_SUNK, 0] }), HOUSE.bodyShade, HOUSE.body),
    // The porch: a doorway with a round top.
    part(softBox(1.24, arch + 0.1, porchDepth, 0.08, 1), HOUSE.frame, { p: [0, arch / 2 - 0.05, front - porchDepth / 2] }),
    part(facing(cylinder(0.62, 0.62, porchDepth, 14)), HOUSE.frame, { p: [0, arch, front - porchDepth / 2] }),
    // The door, with a star to peep through.
    part(softBox(0.88, arch, 0.1, 0.04, 1), HOUSE.door, { p: [0, arch / 2, front] }),
    part(facing(cylinder(0.44, 0.44, 0.1, 14)), HOUSE.door, { p: [0, arch, front] }),
    part(box(0.03, arch - 0.1, 0.02), HOUSE.doorDark, { p: [-0.15, arch / 2, front + 0.055] }),
    part(box(0.03, arch - 0.1, 0.02), HOUSE.doorDark, { p: [0.15, arch / 2, front + 0.055] }),
    part(extrude(starShape(0.15, 0.075), 0.03, 0.012, 1), HOUSE.window, { p: [0, arch - 0.03, front + 0.06] }),
    part(ball(0.06, 1), MILO.star, { p: [0.3, 0.8, front + 0.08] }),
    // A lamp over the door, and a mat in front of it.
    part(ball(0.09, 1), HOUSE.lantern, { p: [0, arch + 0.55, front + 0.1] }),
    part(cone(0.085, 0.09, 6), HOUSE.stalkDark, { p: [0, arch + 0.67, front + 0.1] }),
    part(softBox(1.0, 0.05, 0.62, 0.02, 1), HOUSE.step, { p: [0, 0.015, front + 0.42] }),
  ];

  // Round windows with a lamp lit behind them, each on the top of a rib.
  const rib = (Math.PI * 2) / HOUSE_SHAPE.ribs;
  for (const around of [-rib, rib]) {
    const y = 1.95;
    const onWall = (geometry: THREE.BufferGeometry, out: number) => {
      const away = wallAt(y) + out;
      return at(geometry, { p: [Math.sin(around) * away, y, Math.cos(around) * away], r: [0, around, 0] });
    };
    parts.push(
      paint(onWall(facing(cylinder(0.36, 0.36, 0.22, 14)), -0.04), HOUSE.window),
      paint(onWall(torus(0.38, 0.065, 14, 5), 0.06), HOUSE.frame),
      paint(onWall(box(0.05, 0.72, 0.04), 0.07), HOUSE.frame),
      paint(onWall(box(0.72, 0.05, 0.04), 0.07), HOUSE.frame),
    );
  }

  // The stalk leans back; a leaf and a curl of vine grow from its foot.
  parts.push(
    paintGradient(at(cylinder(0.27, 0.42, 0.7, 8), { p: [0, crown + 0.27, -0.03], r: [-0.12, 0, 0] }), HOUSE.stalkDark, HOUSE.stalk),
    paintGradient(at(cylinder(0.2, 0.27, 0.5, 8), { p: [0, crown + 0.78, -0.17], r: [-0.5, 0, 0] }), HOUSE.stalkDark, HOUSE.stalk),
    paint(at(pumpkinLeaf(0.95), { p: [0.3, crown + 0.3, 0.25], r: [0, -0.9, -0.2] }), HOUSE.leaf),
    paint(at(pumpkinLeaf(0.6), { p: [-0.3, crown + 0.26, -0.3], r: [0, 2.4, -0.15] }), HOUSE.leafShade),
    part(torus(0.16, 0.035, 12, 5, Math.PI * 1.6), HOUSE.stalk, { p: [-0.45, crown + 0.44, 0.12], r: [0, 0.5, 0] }),
  );

  // Bunny ears, so everyone knows who lives here.
  const ear = (x: number, tilt: number) => [
    part(capsule(0.2, 1.0, 8, 3), MILO.fur, { p: [x, crown + 0.55, 0.12], r: [0, 0, tilt] }),
    part(capsule(0.1, 0.75, 6, 2), MILO.pink, { p: [x, crown + 0.55, 0.25], r: [0, 0, tilt] }),
  ];
  parts.push(...ear(-0.62, 0.22), ...ear(0.62, -0.22));

  // Two little pumpkins on the doorstep, tucked under the big one.
  const little = (around: number, radius: number, tint: number, turn: number) =>
    pumpkinParts({ radius, squash: 0.8, ribs: 6 }, { bottom: PUMPKIN_SHADES[tint], top: PUMPKINS[tint], stalk: PUMPKIN.stalk }).map((piece) =>
      at(piece, { p: [Math.sin(around) * 2.0, -0.02, Math.cos(around) * 2.0], r: [0, turn, 0] }),
    );
  parts.push(...little(0.5, 0.31, 1, 0.4), ...little(-0.47, 0.25, 2, 2.1));
  return merge(parts);
}

// ---------------------------------------------------------------------------
// The pumpkin cart
// ---------------------------------------------------------------------------

/**
 * The box of the cart that carries the load, in the cart's own space: z runs
 * along the cart, its shafts point to +z, and the heights are above the ground.
 */
export function cartBed(spec: CartSpec): { middle: number; length: number; width: number; floor: number; top: number } {
  const length = spec.length * 0.72;
  return { middle: -spec.length / 2 + length / 2, length, width: spec.width, floor: 0.78, top: 1.2 };
}

/** A wooden cart heaped with pumpkins. It rests on its two wheels and on the ends of its shafts. */
export function buildPumpkinCart(spec: CartSpec): THREE.BufferGeometry {
  const bed = cartBed(spec);
  const half = bed.length / 2;
  const side = bed.width / 2;
  const wall = bed.top - bed.floor;
  const parts: THREE.BufferGeometry[] = [
    paintGradient(at(softBox(bed.width, 0.1, bed.length, 0.03, 1), { p: [0, bed.floor - 0.05, bed.middle] }), WOOD.plankDark, WOOD.plank),
  ];
  // Boards all the way round.
  for (const s of [-1, 1]) {
    parts.push(
      part(softBox(0.08, wall, bed.length, 0.03, 1), WOOD.plank, { p: [s * (side - 0.04), bed.floor + wall / 2, bed.middle] }),
      part(softBox(bed.width - 0.16, wall, 0.08, 0.03, 1), WOOD.plankDark, { p: [0, bed.floor + wall / 2, bed.middle + s * (half - 0.04)] }),
    );
  }

  // Two spoked wheels on one axle.
  const wheel = 0.5;
  const tyre = 0.075;
  const axle = wheel + tyre;
  const track = side + 0.13;
  for (const s of [-1, 1]) {
    const x = s * track;
    parts.push(
      part(torus(wheel, tyre, 18, 5), CART.wheel, { p: [x, axle, bed.middle], r: [0, Math.PI / 2, 0] }),
      part(ball(0.1, 1), CART.iron, { p: [x + s * 0.03, axle, bed.middle], s: [0.7, 1, 1] }),
      part(box(0.1, bed.floor - 0.1 - axle + 0.06, 0.3), WOOD.trunkDark, { p: [s * (side - 0.2), (bed.floor - 0.1 + axle) / 2, bed.middle] }),
    );
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * Math.PI;
      const y = Math.sin(a) * wheel;
      const z = Math.cos(a) * wheel;
      parts.push(paint(rod([x, axle - y, bed.middle - z], [x, axle + y, bed.middle + z], 0.03, 4), CART.wheelLight));
    }
  }
  parts.push(paint(rod([-track, axle, bed.middle], [track, axle, bed.middle], 0.045, 6), WOOD.trunkDark));

  // The shafts slope down to the ground in front, with a bar between them to pull on.
  const frontOfBed = bed.middle + half;
  const tip = spec.length / 2 - 0.06;
  for (const s of [-1, 1]) {
    parts.push(paint(rod([s * (side - 0.15), bed.floor - 0.06, frontOfBed - 0.1], [s * (side - 0.3), 0.06, tip], 0.045, 6), WOOD.trunk));
  }
  const barShare = 0.8;
  const barY = bed.floor - 0.06 + (0.06 - (bed.floor - 0.06)) * barShare;
  const barZ = frontOfBed - 0.1 + (tip - (frontOfBed - 0.1)) * barShare;
  const barX = side - 0.15 - 0.15 * barShare;
  parts.push(paint(rod([-barX - 0.08, barY, barZ], [barX + 0.08, barY, barZ], 0.035, 5), WOOD.trunkDark));

  // The load: where each pumpkin lies, how big it is, which colour, and how it is turned and tipped.
  const load: { p: Vec3; radius: number; tint: number; r: Vec3 }[] = [
    { p: [-0.33, 0, -0.55], radius: 0.34, tint: 0, r: [0, 0.4, 0.06] },
    { p: [0.34, 0, -0.5], radius: 0.32, tint: 1, r: [0.08, 1.9, 0] },
    { p: [-0.3, 0, 0.2], radius: 0.33, tint: 1, r: [0, 3.2, -0.07] },
    { p: [0.36, 0, 0.25], radius: 0.3, tint: 2, r: [-0.06, 4.6, 0] },
    { p: [0.02, 0.38, -0.15], radius: 0.3, tint: 0, r: [0.12, 5.5, 0.1] },
    { p: [0.04, 0, 0.7], radius: 0.24, tint: 0, r: [0, 2.5, 0.05] },
  ];
  for (const pumpkin of load) {
    const pieces = pumpkinParts(
      { radius: pumpkin.radius, squash: 0.8, ribs: 8 },
      { bottom: PUMPKIN_SHADES[pumpkin.tint], top: PUMPKINS[pumpkin.tint], stalk: PUMPKIN.stalk },
    );
    for (const piece of pieces) {
      parts.push(at(piece, { p: [pumpkin.p[0], bed.floor + pumpkin.p[1], bed.middle + pumpkin.p[2]], r: pumpkin.r }));
    }
  }
  return merge(parts);
}
