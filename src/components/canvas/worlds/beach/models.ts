/**
 * Everything Seashell Bay is built from, as painted geometries: the palms,
 * rocks, dune grass and sailing boats that are drawn many times over, and the
 * one-off things Milo can climb on or bump into. Nothing here knows about
 * React; the components beside this file put the models into the world.
 */
import * as THREE from "three";
import { createRng } from "@/game/core/rng";
import { WORLD } from "@/game/world/beach/config";
import { BEACH_BALLS, CASTLE_STEPS, type RockPoolSpec, type RowboatSpec } from "@/game/world/beach/layout";
import { terrainHeight } from "@/game/world/beach/terrain";
import { bridgeDeckHeight } from "@/game/world/props";
import type { BouncerSpec, BridgeSpec, StepSpec } from "@/game/world/types";
import {
  at,
  ball,
  capsule,
  cone,
  cylinder,
  disc,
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
  skin,
  softBox,
  starShape,
  swayByHeight,
  torus,
  twoSided,
  type Triangle,
  type Vec3,
} from "../../lib/geometry";
import { MILO, RAINBOW, WOOD } from "../../lib/palette";
import { sandShellGeometry } from "../../lib/shells";
import { BALLS, BOAT, CASTLE, HUT, LIGHTHOUSE, PALM, PARASOLS, PIER, POOL, ROWBOAT } from "./palette";

// ---------------------------------------------------------------------------
// Palms
// ---------------------------------------------------------------------------

/** Leaves are painted in greys and take their green from the instance tint. */
const LEAF_LIGHT = "#ffffff";
const LEAF_SHADE = "#b4b4b4";
const PALM_SWAY = 0.11;

/**
 * One palm leaf. It grows from the origin along +x, arches up and droops at
 * the tip, and is folded a little along its middle.
 */
function frond(length: number, width: number, lift: number, droop: number): THREE.BufferGeometry {
  const segments = 5;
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

/** A crown of leaves around a point: long ones that hang, and shorter ones that stand up between them. */
function crown(leaves: number, length: number, width: number, top: Vec3): THREE.BufferGeometry[] {
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < leaves; i++) {
    const upper = i % 2 === 1;
    const leaf = frond(length * (upper ? 0.8 : 1), width, upper ? 0.95 : 0.5, upper ? 0.3 : 1.0);
    at(leaf, { r: [0, (i / leaves) * Math.PI * 2 + 0.3, 0] });
    at(leaf, { p: top });
    parts.push(madeOf(paintGradient(leaf, LEAF_SHADE, LEAF_LIGHT, 1), "leaf"));
  }
  return parts;
}

/**
 * A ringed trunk that bends towards +x as it rises. It stays upright near the
 * ground, where Milo can bump into it. Returns the parts and where the top is.
 */
function palmTrunk(height: number, lean: number, rings: number, baseRadius: number): { parts: THREE.BufferGeometry[]; top: Vec3 } {
  const bend = (y: number) => lean * Math.max(0, y / height) ** 2;
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < rings; i++) {
    // The foot goes down into the sand.
    const y0 = i === 0 ? -0.3 : (i / rings) * height;
    const y1 = ((i + 1) / rings) * height;
    const x0 = bend(y0);
    const x1 = bend(y1);
    const radius = baseRadius * (1 - 0.42 * (i / rings));
    // Each ring is a little cup, wider at its top than the foot of the next.
    const ring = cylinder(radius * 1.08, radius * 0.9, Math.hypot(x1 - x0, y1 - y0) + 0.02, 7);
    at(ring, { p: [(x0 + x1) / 2, (y0 + y1) / 2, 0], r: [0, 0, -Math.atan2(x1 - x0, y1 - y0)] });
    parts.push(paintGradient(ring, PALM.trunkDark, PALM.trunk));
  }
  return { parts, top: [bend(height), height, 0] };
}

function coconuts(top: Vec3): THREE.BufferGeometry[] {
  const offsets: Vec3[] = [
    [0.2, -0.2, 0.12],
    [-0.17, -0.24, 0.1],
    [0.02, -0.22, -0.2],
  ];
  // High in the crown and small: the plainest ball will do.
  return offsets.map((o) => part(ball(0.17, 0), PALM.coconut, { p: [top[0] + o[0], top[1] + o[1], top[2] + o[2]] }));
}

/** Puts a crown of leaves and a few coconuts on a trunk. */
function finishPalm(trunk: { parts: THREE.BufferGeometry[]; top: Vec3 }, leafLength: number, leafWidth: number): THREE.BufferGeometry {
  // The heart of the crown, where the leaves grow from. The leaves hide most of it.
  const heart = madeOf(paint(at(ball(0.3, 0), { p: trunk.top, s: [1, 0.8, 1] }), "#c4c4c4", 1), "leaf");
  return swayByHeight(merge([...trunk.parts, ...coconuts(trunk.top), heart, ...crown(10, leafLength, leafWidth, trunk.top)]), PALM_SWAY);
}

/**
 * How far each palm's crown stands to the side of its foot (towards +x), for
 * the shade it throws on the sand.
 */
export const PALM_LEAN = { tall: 0.6, bent: 2.0 } as const;

/**
 * A tall coconut palm with a gentle bend. Palms hold their crowns high: above
 * the camera that follows Milo, so the leaves do not get in the way of the view.
 */
export function buildTallPalm(): THREE.BufferGeometry {
  return finishPalm(palmTrunk(5.7, PALM_LEAN.tall, 10, 0.28), 2.3, 0.88);
}

/** A palm that leans far over, as if it grew up in the wind. */
export function buildBentPalm(): THREE.BufferGeometry {
  return finishPalm(palmTrunk(4.7, PALM_LEAN.bent, 9, 0.27), 2.1, 0.84);
}

/** One leaf of a fan palm: a stalk with a pleated fan on its end. It stands straight up and faces +z. */
function fanLeaf(stalk: number, radius: number): THREE.BufferGeometry[] {
  const ribs = 10;
  const spread = 1.85;
  const centre: Vec3 = [0, stalk, 0];
  const rim: Vec3[] = [];
  for (let k = 0; k <= ribs; k++) {
    const angle = -spread + (2 * spread * k) / ribs;
    const reach = radius * (k % 2 === 0 ? 1 : 0.84);
    // Every other rib comes forward: the fan is pleated.
    rim.push([Math.sin(angle) * reach, stalk + Math.cos(angle) * reach, (k % 2 === 0 ? 0.07 : -0.07) * radius]);
  }
  const triangles: Triangle[] = [];
  for (let k = 0; k < ribs; k++) triangles.push([centre, rim[k], rim[k + 1]]);
  return [
    madeOf(paintGradient(twoSided(triangles), LEAF_SHADE, LEAF_LIGHT, 1), "leaf"),
    madeOf(paint(rod([0, 0, 0], [0, stalk + 0.05, 0], 0.035, 5), "#c4c4c4", 1), "leaf"),
  ];
}

/** A low fan palm: a stubby trunk with a burst of big round leaves. */
export function buildFanPalm(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [
    paintGradient(at(cylinder(0.25, 0.32, 0.85, 8), { p: [0, 0.12, 0] }), PALM.trunkDark, PALM.trunk),
  ];
  const leaves = 9;
  for (let i = 0; i < leaves; i++) {
    const low = i % 2 === 1;
    for (const piece of fanLeaf(low ? 0.8 : 1.15, low ? 0.66 : 0.78)) {
      at(piece, { r: [low ? 1.02 : 0.5, 0, 0] });
      at(piece, { p: [0, 0.5, 0], r: [0, (i / leaves) * Math.PI * 2, 0] });
      parts.push(piece);
    }
  }
  return swayByHeight(merge(parts), 0.07);
}

// ---------------------------------------------------------------------------
// Rocks, dune grass and sailing boats
// ---------------------------------------------------------------------------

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

/** A tuft of long dune grass that leans in the wind. */
export function buildTuft(): THREE.BufferGeometry {
  const blade = (lean: number, turn: number, height: number) => {
    const geometry = new THREE.ConeGeometry(0.05, height, 3, 1, true).deleteAttribute("uv");
    at(geometry, { p: [0, height / 2, 0] });
    at(geometry, { r: [lean, turn, 0] });
    return swayByHeight(madeOf(paintGradient(normalsUp(geometry), "#cdcdcd", "#ffffff", 1), "blade"), 0.08);
  };
  return merge([blade(0.3, 0, 0.66), blade(0.44, 1.3, 0.5), blade(0.36, 2.6, 0.58), blade(0.52, 3.9, 0.44), blade(0.26, 5.1, 0.54)]);
}

/**
 * A little sailing boat. The sails are painted white and take their colour
 * from the instance tint; the boat rocks on the waves with the breeze.
 */
export function buildSailboat(): THREE.BufferGeometry {
  const deck = 0.34;
  const hull = at(at(dome(1, 12, 4), { r: [Math.PI, 0, 0] }), { p: [0, deck, 0], s: [0.62, 0.56, 1.65] });
  const mainSail: Triangle[] = [
    [
      [0, 3.6, 0.08],
      [0, 0.82, 0.08],
      [0, 0.82, -1.4],
    ],
  ];
  const jib: Triangle[] = [
    [
      [0, 3.25, 0.22],
      [0, 0.66, 1.5],
      [0, 0.66, 0.22],
    ],
  ];
  const pennant: Triangle[] = [
    [
      [0, 3.92, 0.15],
      [0, 3.7, 0.15],
      [0, 3.81, -0.34],
    ],
  ];
  return swayByHeight(
    merge([
      paintGradient(hull, BOAT.hullShade, BOAT.hull),
      part(disc(1, 14), BOAT.deck, { p: [0, deck + 0.004, 0], s: [0.54, 1, 1.52] }),
      // A stripe round the hull in the colour of the sails.
      madeOf(paint(at(torus(1, 0.06, 18, 5), { p: [0, deck - 0.07, 0], r: [Math.PI / 2, 0, 0], s: [0.6, 1.6, 1] }), "#ffffff", 1), "painted"),
      part(cylinder(0.035, 0.055, 3.5, 6), BOAT.mast, { p: [0, deck + 1.75, 0.15] }),
      paint(rod([0, 0.8, 0.12], [0, 0.8, -1.45], 0.03, 5), BOAT.mast),
      madeOf(paintGradient(twoSided(mainSail, "each"), "#e2e2e2", "#ffffff", 1), "cloth"),
      madeOf(paintGradient(twoSided(jib, "each"), "#e2e2e2", "#ffffff", 1), "cloth"),
      paint(twoSided(pennant, "each"), BOAT.pennant),
    ]),
    0.16,
  );
}

// ---------------------------------------------------------------------------
// The pier
// ---------------------------------------------------------------------------

const PIER_PLANKS = 16;
const PIER_POSTS = 6;
/** Height of the rope rail above the deck. */
export const PIER_RAIL_HEIGHT = 0.85;

/** A life ring: white, with four coral bands. It faces +z. */
function lifeRing(radius: number, tube: number): THREE.BufferGeometry[] {
  const parts: THREE.BufferGeometry[] = [];
  const arc = Math.PI / 4;
  for (let i = 0; i < 8; i++) {
    parts.push(paint(at(torus(radius, tube, 4, 7, arc + 0.02), { r: [0, 0, i * arc] }), i % 2 === 0 ? PIER.ring : PIER.ringBand));
  }
  return parts;
}

/**
 * The wooden pier, modelled in its own space like a bridge: z runs along the
 * deck (the far end is +z), x across it, and y is the real world height.
 */
export function buildPier(pier: BridgeSpec): THREE.BufferGeometry {
  const deck = bridgeDeckHeight(pier, 0);
  const half = pier.length / 2;
  const parts: THREE.BufferGeometry[] = [];

  const step = pier.length / PIER_PLANKS;
  for (let i = 0; i < PIER_PLANKS; i++) {
    const s = -half + (i + 0.5) * step;
    parts.push(
      part(softBox(pier.width, 0.14, step * 0.9, 0.04, 1), i % 2 === 0 ? WOOD.plank : WOOD.plankDark, { p: [0, deck - 0.07, s] }),
    );
  }
  for (const side of [-1, 1]) {
    parts.push(part(softBox(0.16, 0.2, pier.length - 0.2, 0.04, 1), WOOD.trunkDark, { p: [side * (pier.width / 2 - 0.45), deck - 0.24, 0] }));
  }

  // Posts that stand in the water and carry a rope rail. Each wears a buoy for a hat.
  const top = deck + PIER_RAIL_HEIGHT;
  const farEnd = half - 0.3;
  for (const side of [-1, 1]) {
    const x = side * (pier.width / 2 - 0.14);
    const knots: Vec3[] = [];
    for (let i = 0; i < PIER_POSTS; i++) {
      const s = -half + 0.6 + (i / (PIER_POSTS - 1)) * (farEnd + half - 0.6);
      parts.push(paintGradient(at(cylinder(0.1, 0.12, top + 1.2, 7), { p: [x, (top - 1.2) / 2, s] }), WOOD.trunkDark, WOOD.trunk));
      const red = (i + (side > 0 ? 1 : 0)) % 2 === 0;
      parts.push(part(ball(0.15, 1), red ? PIER.buoyRed : PIER.buoyWhite, { p: [x, top + 0.08, s] }));
      knots.push([x, top - 0.14, s]);
    }
    for (let i = 0; i < knots.length - 1; i++) {
      const a = knots[i];
      const b = knots[i + 1];
      // The rope hangs a little between two posts.
      const middle: Vec3 = [x, a[1] - 0.17, (a[2] + b[2]) / 2];
      parts.push(paint(rod(a, middle, 0.04, 5), WOOD.rope), paint(rod(middle, b, 0.04, 5), WOOD.rope));
    }
  }

  // A rope across the far end, with a life ring hanging from it.
  const railX = pier.width / 2 - 0.14;
  const ringCentre: Vec3 = [0, deck + 0.42, farEnd];
  parts.push(
    paint(rod([-railX, top - 0.14, farEnd], [0, top - 0.3, farEnd], 0.04, 5), WOOD.rope),
    paint(rod([0, top - 0.3, farEnd], [railX, top - 0.14, farEnd], 0.04, 5), WOOD.rope),
    ...lifeRing(0.27, 0.085).map((piece) => at(piece, { p: ringCentre })),
  );
  return merge(parts);
}

// ---------------------------------------------------------------------------
// The lighthouse
// ---------------------------------------------------------------------------

/** How tall the lighthouse is, from the ground to the ball on its roof. */
export const LIGHTHOUSE_HEIGHT = 6.9;

/** The lighthouse: a striped tower with a lamp room on top. The door faces +z. */
export function buildLighthouse(baseRadius: number): THREE.BufferGeometry {
  const bottom = 0.4;
  const top = 5.2;
  const wide = baseRadius * 0.92;
  const narrow = baseRadius * 0.6;
  const radiusAt = (y: number) => wide + (narrow - wide) * ((y - bottom) / (top - bottom));
  const parts: THREE.BufferGeometry[] = [
    paintGradient(at(cylinder(baseRadius * 1.0, baseRadius * 1.1, 0.7, 16), { p: [0, 0.05, 0] }), "#bdb5ab", LIGHTHOUSE.stone),
  ];

  // Four bands: white, coral, white, coral.
  const bands = 4;
  const bandHeight = (top - bottom) / bands;
  for (let i = 0; i < bands; i++) {
    const y0 = bottom + i * bandHeight;
    const band = at(cylinder(radiusAt(y0 + bandHeight), radiusAt(y0), bandHeight, 16), { p: [0, y0 + bandHeight / 2, 0] });
    parts.push(
      i % 2 === 0
        ? paintGradient(band, LIGHTHOUSE.whiteShade, LIGHTHOUSE.white)
        : madeOf(paintGradient(band, LIGHTHOUSE.bandShade, LIGHTHOUSE.band), "plaster"),
    );
  }

  // A door with a round top, and two round windows up the tower.
  const facing = (geometry: THREE.BufferGeometry) => at(geometry, { r: [Math.PI / 2, 0, 0] });
  parts.push(
    part(softBox(0.56, 0.9, 0.14, 0.04, 1), LIGHTHOUSE.door, { p: [0, 0.85, radiusAt(0.85) - 0.03] }),
    part(facing(cylinder(0.28, 0.28, 0.14, 14)), LIGHTHOUSE.door, { p: [0, 1.3, radiusAt(1.3) - 0.035] }),
    part(ball(0.045, 1), MILO.star, { p: [0.17, 0.85, radiusAt(0.85) + 0.05] }),
  );
  for (const y of [2.25, 4.5]) {
    parts.push(
      part(facing(cylinder(0.19, 0.19, 0.1, 14)), LIGHTHOUSE.window, { p: [0, y, radiusAt(y) - 0.02] }),
      part(torus(0.2, 0.045, 14, 5), LIGHTHOUSE.white, { p: [0, y, radiusAt(y) + 0.02] }),
    );
  }

  // The gallery with its railing, the lamp room and the roof.
  const gallery = top + 0.16;
  const rail = narrow + 0.3;
  parts.push(
    part(cylinder(narrow + 0.4, narrow + 0.2, 0.16, 16), LIGHTHOUSE.gallery, { p: [0, top + 0.08, 0] }),
    part(torus(rail, 0.03, 20, 4), LIGHTHOUSE.gallery, { p: [0, gallery + 0.46, 0], r: [Math.PI / 2, 0, 0] }),
  );
  for (let i = 0; i < 8; i++) {
    const angle = (i / 8) * Math.PI * 2;
    const x = Math.sin(angle) * rail;
    const z = Math.cos(angle) * rail;
    parts.push(paint(rod([x, gallery, z], [x, gallery + 0.46, z], 0.025, 4), LIGHTHOUSE.gallery));
  }
  const lamp = narrow * 0.82;
  parts.push(part(cylinder(lamp, lamp, 0.8, 10), LIGHTHOUSE.lamp, { p: [0, gallery + 0.4, 0] }));
  for (let i = 0; i < 5; i++) {
    const angle = (i / 5) * Math.PI * 2 + 0.3;
    const x = Math.sin(angle) * (lamp + 0.01);
    const z = Math.cos(angle) * (lamp + 0.01);
    parts.push(paint(rod([x, gallery, z], [x, gallery + 0.8, z], 0.03, 4), LIGHTHOUSE.white));
  }
  parts.push(
    madeOf(paintGradient(at(cone(narrow + 0.24, 0.62, 14), { p: [0, gallery + 0.8 + 0.31, 0] }), LIGHTHOUSE.bandShade, LIGHTHOUSE.band), "tiles"),
    part(ball(0.1, 1), LIGHTHOUSE.white, { p: [0, gallery + 0.8 + 0.66, 0] }),
  );
  return merge(parts);
}

// ---------------------------------------------------------------------------
// Sandcastle towers: three steps up to a star
// ---------------------------------------------------------------------------

const FLAGS = [RAINBOW[0], RAINBOW[3], RAINBOW[5]] as const;

/** A bucket, a spade and a sand pie, left beside the first tower. */
function beachToys(): THREE.BufferGeometry[] {
  const bucket: Vec3 = [1.5, 0, 0.6];
  const spade: Vec3 = [1.0, 0, 1.05];
  return [
    paintGradient(at(cylinder(0.23, 0.17, 0.36, 12), { p: [bucket[0], 0.18, bucket[2]] }), "#33a9af", CASTLE.bucket),
    part(torus(0.235, 0.028, 14, 5), CASTLE.bucketRim, { p: [bucket[0], 0.36, bucket[2]], r: [Math.PI / 2, 0, 0] }),
    part(torus(0.22, 0.02, 12, 4, Math.PI), CASTLE.bucketRim, { p: [bucket[0], 0.36, bucket[2]], r: [0, 0.6, 0] }),
    // The spade stands in the sand.
    paint(rod([spade[0], 0.1, spade[2]], [spade[0] + 0.14, 0.66, spade[2] + 0.06], 0.03, 5), CASTLE.spade),
    part(softBox(0.2, 0.24, 0.035, 0.015, 1), CASTLE.spade, { p: [spade[0] - 0.02, 0.08, spade[2] - 0.01], r: [0.1, 0, -0.24] }),
    part(torus(0.07, 0.022, 8, 4), CASTLE.spade, { p: [spade[0] + 0.155, 0.72, spade[2] + 0.066], r: [0, 0, -0.24] }),
    paintGradient(at(cylinder(0.17, 0.23, 0.32, 12), { p: [2.0, 0.14, 0.05] }), CASTLE.sandShade, CASTLE.sand),
  ];
}

/** A round sandcastle tower with battlements, a door and a flag. Milo stands on its flat top. */
export function buildSandcastle(step: StepSpec): THREE.BufferGeometry {
  const { radius, height } = step;
  const index = Math.max(0, CASTLE_STEPS.findIndex((other) => other.id === step.id));
  const wallAt = (y: number) => radius * (1.02 - 0.12 * (y / height));
  const parts: THREE.BufferGeometry[] = [
    paintGradient(at(cylinder(wallAt(height), wallAt(-0.4), height + 0.4, 16), { p: [0, height / 2 - 0.2, 0] }), CASTLE.sandShade, CASTLE.sand),
    // The top is as wide as the place Milo can stand on.
    paintGradient(at(cylinder(radius, radius * 0.95, 0.18, 16), { p: [0, height - 0.09, 0] }), CASTLE.sand, CASTLE.top),
  ];
  const merlons = 8;
  for (let i = 0; i < merlons; i++) {
    const angle = ((i + 0.5) / merlons) * Math.PI * 2;
    parts.push(
      part(softBox(0.3, 0.2, 0.2, 0.05, 1), CASTLE.top, {
        p: [Math.sin(angle) * radius * 0.86, height + 0.08, Math.cos(angle) * radius * 0.86],
        r: [0, angle, 0],
      }),
    );
  }

  // A door at the front (+z), and a window for every floor above it.
  const facing = (geometry: THREE.BufferGeometry) => at(geometry, { r: [Math.PI / 2, 0, 0] });
  parts.push(
    part(softBox(0.38, 0.4, 0.1, 0.03, 1), CASTLE.door, { p: [0, 0.2, wallAt(0.2) - 0.03] }),
    part(facing(cylinder(0.19, 0.19, 0.1, 12)), CASTLE.door, { p: [0, 0.4, wallAt(0.4) - 0.035] }),
  );
  for (let y = 1.15; y < height - 0.25; y += 0.8) {
    for (const turn of [-0.5, 0.5]) {
      parts.push(
        part(softBox(0.16, 0.26, 0.08, 0.03, 1), CASTLE.door, {
          p: [Math.sin(turn) * (wallAt(y) - 0.02), y, Math.cos(turn) * (wallAt(y) - 0.02)],
          r: [0, turn, 0],
        }),
      );
    }
  }

  // A flag at the back, out of the way of a landing bunny.
  const pole: Vec3 = [-0.52, height, -0.52];
  const flag: Triangle[] = [
    [
      [pole[0], height + 0.92, pole[2]],
      [pole[0], height + 0.58, pole[2]],
      [pole[0] + 0.5, height + 0.75, pole[2] + 0.06],
    ],
  ];
  parts.push(
    paint(rod(pole, [pole[0], height + 0.95, pole[2]], 0.028, 5), WOOD.trunk),
    paint(twoSided(flag, "each"), FLAGS[index % FLAGS.length]),
    part(ball(0.05, 1), MILO.star, { p: [pole[0], height + 0.97, pole[2]] }),
  );

  if (index === 0) parts.push(...beachToys());
  return merge(parts);
}

// ---------------------------------------------------------------------------
// Giant beach balls that send Milo flying
// ---------------------------------------------------------------------------

const GORES = 6;

/** A huge striped beach ball, half sunk in the sand. Its top is exactly as high and as wide as the springy part. */
export function buildBeachBall(spec: BouncerSpec): THREE.BufferGeometry {
  const { capRadius, capHeight } = spec;
  // The ball that passes through the top and through the ring where it meets the sand.
  const radius = (capRadius * capRadius + capHeight * capHeight) / (2 * capHeight);
  const centre = capHeight - radius;
  const colors = BALLS[Math.max(0, BEACH_BALLS.findIndex((other) => other.id === spec.id)) % BALLS.length];
  const capAngle = 0.26;
  // Down to just under the sand.
  const sandAngle = Math.acos(Math.max(-1, Math.min(1, (-0.15 - centre) / radius)));
  const slice = (Math.PI * 2) / GORES;
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < GORES; i++) {
    const gore = new THREE.SphereGeometry(radius, 4, 7, i * slice, slice, capAngle, sandAngle - capAngle).deleteAttribute("uv");
    parts.push(paint(at(gore, { p: [0, centre, 0] }), i % 2 === 0 ? colors[(i / 2) % colors.length] : "#fffaf0"));
  }
  const cap = new THREE.SphereGeometry(radius * 1.004, 14, 2, 0, Math.PI * 2, 0, capAngle + 0.03).deleteAttribute("uv");
  parts.push(paint(at(cap, { p: [0, centre, 0] }), "#ffffff"));
  return merge(parts);
}

// ---------------------------------------------------------------------------
// Milo's beach hut
// ---------------------------------------------------------------------------

/** Measurements of the hut, shared with its collider. The door faces +z. */
export const HUT_SIZE = {
  /** Top of the wooden floor above the sand. */
  floor: 0.3,
  width: 3.0,
  depth: 2.6,
  /** How far the cabin sits behind the middle of the floor, which leaves a porch in front. */
  back: 0.15,
  wall: 2.0,
  porch: 0.75,
} as const;

/** A striped beach hut on short stilts, with a porch, bunting, a surfboard and bunny ears on the roof. */
export function buildBeachHut(): THREE.BufferGeometry {
  const { floor, width, depth, back, wall, porch } = HUT_SIZE;
  const front = depth / 2 - back;
  const eaves = floor + wall;
  const ridge = eaves + 1.05;
  const parts: THREE.BufferGeometry[] = [];

  // --- Stilts and the floor, which runs out in front as a porch ---
  const floorDepth = depth + porch + 0.2;
  const floorMiddle = front + porch - floorDepth / 2;
  for (const x of [-1, 1]) {
    for (const z of [front + porch - 0.25, -depth / 2 - back + 0.25]) {
      parts.push(part(cylinder(0.11, 0.13, floor + 0.3, 7), WOOD.trunkDark, { p: [x * (width / 2 + 0.05), (floor - 0.3) / 2, z] }));
    }
  }
  parts.push(
    paintGradient(at(softBox(width + 0.5, 0.16, floorDepth, 0.05, 1), { p: [0, floor - 0.08, floorMiddle] }), WOOD.plankDark, WOOD.plank),
    // Two steps up to the porch.
    part(softBox(1.3, 0.11, 0.42, 0.04, 1), WOOD.plank, { p: [0, floor - 0.16, front + porch + 0.26] }),
    part(softBox(1.3, 0.1, 0.42, 0.04, 1), WOOD.plankDark, { p: [0, floor - 0.27, front + porch + 0.6] }),
  );

  // --- Walls, striped like a deckchair ---
  parts.push(paintGradient(at(softBox(width, wall, depth, 0.05, 1), { p: [0, floor + wall / 2, -back] }), HUT.wallShade, HUT.wall));
  const stripe = 0.3;
  for (let x = -1.2; x <= 1.21; x += 0.6) {
    parts.push(part(softBox(stripe, wall - 0.04, 0.03, 0.01, 1), HUT.stripe, { p: [x, floor + wall / 2, front + 0.008] }));
  }
  for (const side of [-1, 1]) {
    for (let z = -1.0; z <= 1.01; z += 0.5) {
      parts.push(part(softBox(0.03, wall - 0.04, 0.25, 0.01, 1), HUT.stripe, { p: [side * (width / 2 + 0.008), floor + wall / 2, z - back] }));
    }
  }

  // --- Roof: a gable with white boards along its front edges ---
  const overhang = 0.3;
  const gable = new THREE.Shape();
  gable.moveTo(-width / 2 - overhang, 0);
  gable.lineTo(width / 2 + overhang, 0);
  gable.lineTo(0, ridge - eaves);
  gable.closePath();
  parts.push(
    paintGradient(at(extrude(gable, depth + 0.5, 0.04, 1), { p: [0, eaves, -back] }), HUT.roofDark, HUT.roof),
    // A star on the gable.
    part(extrude(starShape(0.24, 0.12), 0.04, 0.015, 1), MILO.star, { p: [0, eaves + 0.42, front + 0.3] }),
  );
  const slope = Math.atan2(ridge - eaves, width / 2 + overhang);
  const boardLength = Math.hypot(ridge - eaves, width / 2 + overhang) + 0.1;
  for (const side of [-1, 1]) {
    parts.push(
      part(softBox(boardLength, 0.16, 0.08, 0.03, 1), HUT.trim, {
        p: [side * (width / 4 + overhang / 2), (eaves + ridge) / 2 + 0.04, front + 0.3],
        r: [0, 0, -side * slope],
      }),
    );
  }

  // --- A sunny door with a round window ---
  const doorZ = front + 0.03;
  parts.push(
    part(softBox(0.84, 1.5, 0.08, 0.04, 1), HUT.door, { p: [0, floor + 0.75, doorZ] }),
    part(softBox(0.035, 1.4, 0.02, 0.008, 1), HUT.doorDark, { p: [-0.21, floor + 0.75, doorZ + 0.045] }),
    part(softBox(0.035, 1.4, 0.02, 0.008, 1), HUT.doorDark, { p: [0.21, floor + 0.75, doorZ + 0.045] }),
    part(at(cylinder(0.2, 0.2, 0.05, 14), { r: [Math.PI / 2, 0, 0] }), HUT.window, { p: [0, floor + 1.1, doorZ + 0.04] }),
    part(torus(0.21, 0.04, 14, 5), HUT.trim, { p: [0, floor + 1.1, doorZ + 0.06] }),
    part(ball(0.055, 1), HUT.trim, { p: [0.31, floor + 0.7, doorZ + 0.07] }),
  );

  // --- A life ring on one side of the door, a surfboard leaning on the other ---
  parts.push(...lifeRing(0.24, 0.075).map((piece) => at(piece, { p: [0.98, floor + 1.25, front + 0.09] })));
  parts.push(
    paintGradient(at(ball(1, 2), { p: [-1.0, floor + 1.02, front + 0.3], r: [-0.17, 0, 0.05], s: [0.3, 1.05, 0.045] }), "#33a9af", HUT.board),
    part(softBox(0.07, 1.7, 0.02, 0.01, 1), HUT.boardStripe, { p: [-1.0, floor + 1.02, front + 0.345], r: [-0.17, 0, 0.05] }),
  );

  // --- Bunting under the eaves ---
  const flags = 7;
  const lineZ = front + 0.36;
  for (let i = 0; i < flags; i++) {
    const t = (i + 0.5) / flags;
    const x = -1.5 + t * 3.0;
    // The line hangs lowest in the middle.
    const y = eaves - 0.05 - Math.sin(t * Math.PI) * 0.14;
    const flag: Triangle[] = [
      [
        [x - 0.13, y, lineZ],
        [x + 0.13, y, lineZ],
        [x, y - 0.26, lineZ],
      ],
    ];
    parts.push(paint(twoSided(flag, "each"), RAINBOW[i % RAINBOW.length]));
  }
  parts.push(
    paint(rod([-1.55, eaves - 0.04, lineZ], [0, eaves - 0.2, lineZ], 0.015, 4), WOOD.rope),
    paint(rod([0, eaves - 0.2, lineZ], [1.55, eaves - 0.04, lineZ], 0.015, 4), WOOD.rope),
  );

  // --- Bunny ears on the roof, so everyone knows who lives here ---
  const ear = (x: number, tilt: number) => [
    part(capsule(0.19, 0.95, 8, 3), MILO.fur, { p: [x, ridge + 0.36, -back + 0.2], r: [0, 0, tilt] }),
    part(capsule(0.095, 0.7, 6, 2), MILO.pink, { p: [x, ridge + 0.36, -back + 0.325], r: [0, 0, tilt] }),
  ];
  parts.push(...ear(-0.4, 0.22), ...ear(0.4, -0.22));

  return merge(parts);
}

// ---------------------------------------------------------------------------
// Parasols
// ---------------------------------------------------------------------------

/** Where the top of a parasol's pole is: it leans a little. */
export const PARASOL_TOP: Vec3 = [0.26, 2.3, 0];
export const PARASOL_RADIUS = 1.5;

/** A striped parasol with a towel in its shade. */
export function buildParasol(tint: number): THREE.BufferGeometry {
  const colors = PARASOLS[tint % PARASOLS.length];
  const gores = 8;
  const drop = 0.5;
  const striped: Triangle[] = [];
  const plain: Triangle[] = [];
  const apex: Vec3 = [0, 0.08, 0];
  for (let i = 0; i < gores; i++) {
    const a0 = (i / gores) * Math.PI * 2;
    const a1 = ((i + 1) / gores) * Math.PI * 2;
    const rim = (angle: number): Vec3 => [Math.cos(angle) * PARASOL_RADIUS, -drop, Math.sin(angle) * PARASOL_RADIUS];
    (i % 2 === 0 ? striped : plain).push([apex, rim(a1), rim(a0)]);
  }
  const lean = Math.atan2(PARASOL_TOP[0], PARASOL_TOP[1]);
  const onPole = (geometry: THREE.BufferGeometry) => at(geometry, { p: PARASOL_TOP, r: [0, 0, -lean] });
  return merge([
    paint(rod([0, -0.15, 0], [PARASOL_TOP[0], PARASOL_TOP[1] + 0.06, 0], 0.045, 6), "#fffaf0"),
    paint(onPole(twoSided(striped)), colors.stripe),
    paint(onPole(twoSided(plain)), "#fffaf0"),
    part(ball(0.075, 1), colors.stripe, { p: [PARASOL_TOP[0] + 0.012, PARASOL_TOP[1] + 0.13, 0] }),
    // The towel.
    part(softBox(0.95, 0.05, 1.9, 0.02, 1), colors.towel, { p: [-0.25, 0.03, 1.0] }),
    part(softBox(0.955, 0.052, 0.22, 0.02, 1), colors.towelStripe, { p: [-0.25, 0.031, 0.45] }),
    part(softBox(0.955, 0.052, 0.22, 0.02, 1), colors.towelStripe, { p: [-0.25, 0.031, 1.55] }),
  ]);
}

// ---------------------------------------------------------------------------
// The rowing boat
// ---------------------------------------------------------------------------

/** Height of the boat's wooden floor above the sand. Milo can hop in and stand on it. */
export const ROWBOAT_FLOOR = 0.46;

/** A little rowing boat pulled up on the sand. Its bow points to +z. */
export function buildRowboat(spec: RowboatSpec): THREE.BufferGeometry {
  const half = spec.length / 2;
  const beam = spec.width / 2;
  const stations = 12;

  /** Half the width of the boat at a place along it: -1 is the stern, 1 the tip of the bow. */
  const halfWidth = (t: number) => {
    if (t < -0.15) return beam * (1 - 0.4 * ((-0.15 - t) / 0.85) ** 2);
    return beam * Math.max(0.03, 1 - ((t + 0.15) / 1.15) ** 2) ** 0.75;
  };
  const rimHeight = (t: number) => 0.62 + 0.1 * t * t + 0.1 * Math.max(0, t) ** 3;
  const keelHeight = (t: number) => 0.03 + 0.34 * Math.max(0, t) ** 3;
  /** A point on the outside of the hull: `a` runs from -1 (left rim) over 0 (keel) to 1 (right rim). */
  const hullPoint = (t: number, a: number): Vec3 => {
    const angle = (a * Math.PI) / 2;
    const rim = rimHeight(t);
    return [halfWidth(t) * Math.sin(angle), rim - (rim - keelHeight(t)) * Math.cos(angle) ** 0.7, t * half];
  };
  /** Half the width of the floor at a place along the boat. */
  const floorHalfWidth = (t: number) => {
    const rim = rimHeight(t);
    const depth = Math.min(1, Math.max(0, (rim - ROWBOAT_FLOOR) / (rim - keelHeight(t))));
    return halfWidth(t) * Math.sin(Math.acos(depth ** (1 / 0.7))) * 0.94;
  };

  const ts = Array.from({ length: stations + 1 }, (_, i) => -1 + (2 * i) / stations);
  const band = (from: number, to: number, steps: number) =>
    ts.map((t) => Array.from({ length: steps + 1 }, (_, k) => hullPoint(t, from + ((to - from) * k) / steps)));

  // The hull: a coral bottom and turquoise sides.
  const parts: THREE.BufferGeometry[] = [
    paint(skin(band(-0.55, 0.55, 6), true), ROWBOAT.keel),
    paintGradient(skin(band(-1, -0.55, 2), true), ROWBOAT.hullShade, ROWBOAT.hull),
    paintGradient(skin(band(0.55, 1, 2), true), ROWBOAT.hullShade, ROWBOAT.hull),
  ];

  // The stern is a flat board.
  const stern: Triangle[] = [];
  const sternRim = Array.from({ length: 9 }, (_, k) => hullPoint(-1, -1 + k / 4));
  const sternMiddle: Vec3 = [0, rimHeight(-1), -half];
  for (let k = 0; k < sternRim.length - 1; k++) stern.push([sternMiddle, sternRim[k], sternRim[k + 1]]);
  parts.push(paint(twoSided(stern, "each"), ROWBOAT.hullShade));

  // Inside: a wooden floor, the inner walls, and a white rim all the way round.
  const inner = 0.93;
  const rimRows = (side: number) =>
    ts.map((t): Vec3[] => [
      [side * halfWidth(t), rimHeight(t), t * half],
      [side * halfWidth(t) * inner, rimHeight(t), t * half],
    ]);
  const wallRows = (side: number) =>
    ts.map((t): Vec3[] => [
      [side * halfWidth(t) * inner, rimHeight(t), t * half],
      [side * floorHalfWidth(t), ROWBOAT_FLOOR, t * half],
    ]);
  parts.push(
    paint(skin(ts.map((t): Vec3[] => [[-floorHalfWidth(t), ROWBOAT_FLOOR, t * half], [floorHalfWidth(t), ROWBOAT_FLOOR, t * half]])), ROWBOAT.floor),
    paint(skin(wallRows(-1)), ROWBOAT.inside),
    paint(skin(wallRows(1), true), ROWBOAT.inside),
    paint(skin(rimRows(-1)), ROWBOAT.rim),
    paint(skin(rimRows(1), true), ROWBOAT.rim),
  );

  // Two benches, and the oars laid across them.
  for (const t of [-0.42, 0.3]) {
    parts.push(part(softBox(halfWidth(t) * 2 * inner, 0.06, 0.3, 0.02, 1), ROWBOAT.seat, { p: [0, rimHeight(t) - 0.06, t * half] }));
  }
  for (const side of [-1, 1]) {
    const handle: Vec3 = [side * 0.22, 0.6, -half * 0.75];
    const tip: Vec3 = [side * 0.3, 0.62, half * 0.5];
    parts.push(
      paint(rod(handle, tip, 0.03, 5), ROWBOAT.oar),
      part(softBox(0.17, 0.03, 0.46, 0.012, 1), ROWBOAT.blade, { p: [tip[0], tip[1], tip[2] + 0.2] }),
    );
  }
  return merge(parts);
}

// ---------------------------------------------------------------------------
// Rock pools
// ---------------------------------------------------------------------------

/** A puddle of sea water ringed with rocks. The rocks follow the slope of the beach; the water stays level. */
export function buildRockPool(pool: RockPoolSpec): THREE.BufferGeometry {
  const rng = createRng(WORLD.seed + Math.round(pool.x * 31 + pool.z * 17));
  const parts: THREE.BufferGeometry[] = [
    paintGradient(at(disc(pool.radius * 0.96, 16), { p: [0, 0.07, 0] }), POOL.waterDeep, POOL.water),
    // A lighter middle, as if the sun were on it.
    part(disc(pool.radius * 0.5, 12), POOL.water, { p: [pool.radius * 0.12, 0.074, -pool.radius * 0.1] }),
  ];
  const rocks = Math.round((Math.PI * 2 * pool.radius) / 0.4);
  for (let i = 0; i < rocks; i++) {
    const angle = (i / rocks) * Math.PI * 2 + rng() * 0.2;
    const reach = pool.radius * (0.98 + rng() * 0.1);
    const x = Math.cos(angle) * reach;
    const z = Math.sin(angle) * reach;
    const size = 0.2 + rng() * 0.13;
    // Each rock sits on the real ground under it.
    const ground = terrainHeight(pool.x + x, pool.z + z) - pool.y;
    const rock = faceted(at(ball(size, 1), { p: [x, ground + size * 0.25, z], r: [rng() * 3, rng() * 3, 0], s: [1.15, 0.8, 0.95] }));
    parts.push(paintGradient(rock, POOL.rockDark, i % 3 === 0 ? "#c2bac4" : POOL.rock));
  }
  // Something to find in the water.
  const treasure = (kind: "starfish" | "fan" | "snail", x: number, z: number, turn: number, size: number) =>
    at(sandShellGeometry(kind).clone(), { p: [x * pool.radius, 0.075, z * pool.radius], r: [0, turn, 0], s: size });
  parts.push(treasure("starfish", -0.3, 0.25, 0.7, 0.34), treasure("fan", 0.38, -0.2, -0.5, 0.26), treasure("snail", 0.1, 0.5, 2.2, 0.22));
  return merge(parts);
}
