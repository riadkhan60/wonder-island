/**
 * Everything the Stardust Moon is built from, as painted geometries: the
 * spires of rock and the crystals, the rocks, little craters and star
 * sprouts that are drawn many times over, and the one-off things Milo
 * climbs, bounces on or walks round: moon towers, stepping stones,
 * trampolines, his rocket, Mimi's picnic, the flag, the telescope, the
 * buggy, the dish and the spoon, the standing stones and the giant
 * crystals. The Earth, the little ringed planet and the stars of the night
 * sky are here too. Nothing here knows about React; the components beside
 * this file put the models into the world.
 */
import * as THREE from "three";
import { fbm2D } from "@/game/core/noise";
import { createRng } from "@/game/core/rng";
import { WORLD } from "@/game/world/moon/config";
import { CHEESE_RADIUS, type GiantCrystalSpec, type MoonRockSpec, type TelescopeSpec } from "@/game/world/moon/layout";
import { SPIRE_SIZE, type SpireKind } from "@/game/world/moon/scenery";
import type { BouncerSpec, StepSpec } from "@/game/world/types";
import {
  at,
  ball,
  box,
  cylinder,
  disc,
  dome,
  extrude,
  faceted,
  insideOut,
  madeOf,
  merge,
  paint,
  paintFaces,
  paintGradient,
  part,
  rod,
  sheet,
  softBox,
  torus,
  turned,
  turnTo,
  twoSided,
  type Triangle,
  type Vec3,
} from "../../lib/geometry";
import {
  BUGGY,
  CRATERLET,
  DISH,
  EARTH,
  FLAG,
  GIANT_CRYSTALS,
  GROUND,
  NIGHT_STARS,
  PICNIC,
  TOWER,
  PLANET,
  POOL_STAR,
  POOL_STONE,
  ROCK,
  ROCKET,
  SPOON,
  SPROUT,
  TELESCOPE,
  TRAMPOLINE,
} from "./palette";

const UP = new THREE.Vector3(0, 1, 0);
const TURN = Math.PI * 2;

/** Things that take their colour from the instance tint are painted in greys: white where the colour shows fully, grey in the shade. */
const TINT_LIGHT = "#ffffff";
const TINT_SHADE = "#a8a8a8";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** A stick from one point to another, thicker at its foot than at its tip, open at both ends. */
function limb(from: Vec3, to: Vec3, footRadius: number, tipRadius: number, sides = 5): THREE.BufferGeometry {
  const along = new THREE.Vector3(to[0] - from[0], to[1] - from[1], to[2] - from[2]);
  const length = along.length();
  const geometry = cylinder(tipRadius, footRadius, length, sides, true);
  const turn = new THREE.Quaternion().setFromUnitVectors(UP, along.normalize());
  const middle = new THREE.Vector3((from[0] + to[0]) / 2, (from[1] + to[1]) / 2, (from[2] + to[2]) / 2);
  return geometry.applyMatrix4(new THREE.Matrix4().compose(middle, turn, new THREE.Vector3(1, 1, 1)));
}

/** A ball whose corners are pushed in and out a little, so no two look alike: a rock. */
function lumpy(detail: number, seed: number, least: number, most: number): THREE.BufferGeometry {
  const geometry = ball(1, detail);
  const rng = createRng(WORLD.seed + seed);
  const positions = geometry.attributes.position;
  for (let i = 0; i < positions.count; i++) {
    const bump = least + rng() * (most - least);
    positions.setXYZ(i, positions.getX(i) * bump, positions.getY(i) * bump, positions.getZ(i) * bump);
  }
  return geometry;
}

/**
 * A ball with flat sides cut into it, as a boulder has: two deep cuts round
 * its middle, and four more higher up and lower down. Where no cut reaches,
 * it stays round.
 */
function chiselled(detail: number, seed: number): THREE.BufferGeometry {
  const geometry = ball(1, detail);
  const rng = createRng(WORLD.seed + seed);
  const cuts: { facing: THREE.Vector3; depth: number }[] = [];
  const cut = (y: number, round: number, depth: number) => {
    const flat = Math.sqrt(1 - y * y);
    cuts.push({ facing: new THREE.Vector3(Math.cos(round) * flat, y, Math.sin(round) * flat), depth });
  };
  // The two round the middle are on different sides.
  const first = rng() * TURN;
  cut((rng() - 0.5) * 0.16, first, 0.66 + rng() * 0.08);
  cut((rng() - 0.5) * 0.16, first + TURN * (0.3 + rng() * 0.4), 0.7 + rng() * 0.08);
  for (let i = 0; i < 4; i++) cut(-0.25 + rng() * 1.15, rng() * TURN, 0.76 + rng() * 0.14);
  const positions = geometry.attributes.position;
  const d = new THREE.Vector3();
  for (let i = 0; i < positions.count; i++) {
    d.fromBufferAttribute(positions, i).normalize();
    let radius = 1;
    for (const each of cuts) {
      const facing = d.dot(each.facing);
      if (facing > each.depth) radius = Math.min(radius, each.depth / facing);
    }
    positions.setXYZ(i, d.x * radius, d.y * radius, d.z * radius);
  }
  return geometry;
}

/** A point `along` the way `angle` points (round from +x towards +z), `side` to its left, at height `y`. */
function out(angle: number, along: number, y: number, side = 0): Vec3 {
  return [Math.cos(angle) * along - Math.sin(angle) * side, y, Math.sin(angle) * along + Math.cos(angle) * side];
}

/** Turns a part modelled along +x so that it points `angle` round from +x towards +z. */
function pointed(geometry: THREE.BufferGeometry, angle: number): THREE.BufferGeometry {
  return at(geometry, { r: [0, -angle, 0] });
}

/** Triangles seen from one side only, each lit the way it faces. */
function faces(triangles: readonly Triangle[]): THREE.BufferGeometry {
  const positions: number[] = [];
  for (const [a, b, c] of triangles) positions.push(...a, ...b, ...c);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.computeVertexNormals();
  return geometry;
}

/** Triangles that all face the sky, lit like the ground they lie on. Seen from above only, so each costs one triangle, not two. */
function facingUp(triangles: readonly Triangle[]): THREE.BufferGeometry {
  const positions: number[] = [];
  for (const [a, b, c] of triangles) {
    const ab = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const ac = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const cross = [ab[1] * ac[2] - ab[2] * ac[1], ab[2] * ac[0] - ab[0] * ac[2], ab[0] * ac[1] - ab[1] * ac[0]];
    if (cross[0] ** 2 + cross[1] ** 2 + cross[2] ** 2 < 1e-12) continue;
    if (cross[1] >= 0) positions.push(...a, ...b, ...c);
    else positions.push(...a, ...c, ...b);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("normal", new THREE.Float32BufferAttribute(positions.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  return geometry;
}

/**
 * Flat rings round the middle at height `y`, facing up, each its own colour:
 * the ledge of a tower, the sheet of a trampoline. With a `hole`, the first
 * ring starts there and the middle is left open.
 */
function flatRings(
  radii: readonly number[],
  colours: readonly THREE.ColorRepresentation[],
  y: number,
  sides: number,
  hole = 0,
): THREE.BufferGeometry {
  const point = (radius: number, k: number): Vec3 => {
    const angle = (k / sides) * TURN;
    return [Math.cos(angle) * radius, y, Math.sin(angle) * radius];
  };
  return merge(
    radii.map((outer, band) => {
      const inner = band === 0 ? hole : radii[band - 1];
      const triangles: Triangle[] = [];
      for (let k = 0; k < sides; k++) {
        if (inner === 0) triangles.push([[0, y, 0], point(outer, k), point(outer, k + 1)]);
        else triangles.push([point(inner, k), point(outer, k), point(outer, k + 1)], [point(inner, k), point(outer, k + 1), point(inner, k + 1)]);
      }
      return paint(facingUp(triangles), colours[band]);
    }),
  );
}

/** The corners of a plump star, the first one at the top, going round anticlockwise. */
function starPoints(outer: number, inner: number, points = 5): [number, number][] {
  return Array.from({ length: points * 2 }, (_, i) => {
    const radius = i % 2 === 0 ? outer : inner;
    const angle = Math.PI / 2 + (i / (points * 2)) * TURN;
    return [Math.cos(angle) * radius, Math.sin(angle) * radius];
  });
}

/** A flat star lying at height `y`, seen from above. */
function flatStar(outer: number, inner: number, y: number, middleLift = 0): THREE.BufferGeometry {
  const points = starPoints(outer, inner);
  return facingUp(
    points.map(([x, z], i): Triangle => {
      const [nextX, nextZ] = points[(i + 1) % points.length];
      return [
        [0, y + middleLift, 0],
        [x, y, z],
        [nextX, y, nextZ],
      ];
    }),
  );
}

/** A flat star standing upright in the XY plane, seen from +z only. */
function uprightStar(outer: number, inner: number): THREE.BufferGeometry {
  const points = starPoints(outer, inner);
  return faces(
    points.map(([x, y], i): Triangle => {
      const [nextX, nextY] = points[(i + 1) % points.length];
      return [
        [0, 0, 0],
        [x, y, 0],
        [nextX, nextY, 0],
      ];
    }),
  );
}

/** One level of something that leans: how high it is, how wide, and where its middle is. */
interface Level {
  y: number;
  r: number;
  x?: number;
  z?: number;
}

/**
 * A faceted solid through flat levels, each the same outline (given as [x, z]
 * corners, going round from +x towards +z) at its own size and place. A last
 * level of no width makes a point; otherwise the top is closed flat. The foot
 * is left open: it is in the ground.
 */
function prism(section: readonly (readonly [x: number, z: number])[], levels: readonly Level[]): THREE.BufferGeometry {
  const sides = section.length;
  const positions: number[] = [];
  for (const level of levels) {
    for (const [x, z] of section) positions.push((level.x ?? 0) + x * level.r, level.y, (level.z ?? 0) + z * level.r);
  }
  const indices: number[] = [];
  for (let i = 0; i < levels.length - 1; i++) {
    const toPoint = levels[i + 1].r <= 1e-6;
    for (let j = 0; j < sides; j++) {
      const next = (j + 1) % sides;
      const a = i * sides + j;
      const b = i * sides + next;
      const c = (i + 1) * sides + next;
      const d = (i + 1) * sides + j;
      indices.push(a, d, b);
      if (!toPoint) indices.push(b, d, c);
    }
  }
  const last = levels[levels.length - 1];
  if (last.r > 1e-6) {
    const top = (levels.length - 1) * sides;
    const middle = positions.length / 3;
    positions.push(last.x ?? 0, last.y, last.z ?? 0);
    for (let j = 0; j < sides; j++) indices.push(middle, top + ((j + 1) % sides), top + j);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  return faceted(geometry);
}

/** A faceted column with `sides` even sides through flat levels: a finger of rock, a crystal. */
function column(levels: readonly Level[], sides: number, turn = 0): THREE.BufferGeometry {
  return prism(
    Array.from({ length: sides }, (_, j): [number, number] => {
      const angle = turn + (j / sides) * TURN;
      return [Math.cos(angle), Math.sin(angle)];
    }),
    levels,
  );
}

/** One crystal: straight sides from its foot up to a shoulder, and from there to a point. */
function shard(foot: Vec3, tip: Vec3, radius: number, sides: number, turn: number, shoulder = 0.78): THREE.BufferGeometry {
  const along = (t: number, r: number): Level => ({
    x: foot[0] + (tip[0] - foot[0]) * t,
    y: foot[1] + (tip[1] - foot[1]) * t,
    z: foot[2] + (tip[2] - foot[2]) * t,
    r,
  });
  return column([along(0, radius), along(shoulder, radius * 0.86), along(1, 0)], sides, turn);
}

/**
 * Paints moon rock from dark at its foot to light higher up, with pale dust
 * lying on whatever faces the sky more than `dustFrom` of the way up. The
 * rock takes `stoneTint` of the instance colour; the dust keeps its own.
 */
function paintDusty(
  geometry: THREE.BufferGeometry,
  dark: THREE.ColorRepresentation,
  light: THREE.ColorRepresentation,
  dustFrom: number,
  stoneTint = 0,
): THREE.BufferGeometry {
  const flat = geometry.index ? geometry.toNonIndexed() : geometry;
  const positions = flat.attributes.position;
  let low = Infinity;
  let high = -Infinity;
  for (let i = 0; i < positions.count; i++) {
    low = Math.min(low, positions.getY(i));
    high = Math.max(high, positions.getY(i));
  }
  const span = high - low || 1;
  const stoneDark = new THREE.Color(dark);
  const stoneLight = new THREE.Color(light);
  const dust = new THREE.Color(ROCK.dust);
  const colour = new THREE.Color();
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  const normal = new THREE.Vector3();
  const colors = new Float32Array(positions.count * 3);
  const traits = new Float32Array(positions.count * 2);
  const dusted: boolean[] = [];
  for (let i = 0; i + 2 < positions.count; i += 3) {
    a.fromBufferAttribute(positions, i);
    b.fromBufferAttribute(positions, i + 1);
    c.fromBufferAttribute(positions, i + 2);
    const lowest = Math.min(a.y, b.y, c.y);
    const middle = (a.y + b.y + c.y) / 3;
    normal.crossVectors(b.sub(a), c.sub(a)).normalize();
    const dusty = normal.y > 0.5 && (lowest - low) / span > dustFrom;
    dusted.push(dusty);
    if (dusty) colour.copy(dust);
    else colour.copy(stoneDark).lerp(stoneLight, (middle - low) / span);
    for (let k = 0; k < 3; k++) {
      colour.toArray(colors, (i + k) * 3);
      traits[(i + k) * 2] = dusty ? 0 : stoneTint;
    }
  }
  flat.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  flat.setAttribute("traits", new THREE.BufferAttribute(traits, 2));
  return madeOf(madeOf(flat, "rock"), "sand", (corner) => dusted[Math.floor(corner / 3)]);
}

/** A number above 1 for `dustFrom`: no dust at all. */
const NO_DUST = 2;

// ---------------------------------------------------------------------------
// Scattered over the moon: spires, rocks, little craters, sprouts
// ---------------------------------------------------------------------------

/** A leaning finger of moon rock with a smaller one beside it. Painted in greys: it takes its moon-grey from the instance tint. */
function buildRockSpire(): THREE.BufferGeometry {
  const { height } = SPIRE_SIZE.rock;
  return merge([
    paintDusty(
      column(
        [
          { y: -0.35, r: 0.5 },
          { y: 0.18, r: 0.47 },
          { y: 1.3, r: 0.4, x: 0.14, z: 0.04 },
          { y: 2.45, r: 0.29, x: 0.4, z: 0.1 },
          { y: height - 0.1, r: 0.12, x: 0.6, z: 0.14 },
        ],
        6,
        0.3,
      ),
      TINT_SHADE,
      TINT_LIGHT,
      0.9,
      1,
    ),
    paintDusty(
      column(
        [
          { y: -0.3, r: 0.27, x: -0.3, z: 0.12 },
          { y: 0.2, r: 0.25, x: -0.3, z: 0.12 },
          { y: 1, r: 0.2, x: -0.42, z: 0.2 },
          { y: 1.45, r: 0.07, x: -0.5, z: 0.24 },
        ],
        5,
        0.9,
      ),
      TINT_SHADE,
      TINT_LIGHT,
      0.9,
      1,
    ),
    paintDusty(faceted(at(lumpy(0, 31, 0.85, 1.1), { p: [0.2, 0.02, -0.42], s: [0.16, 0.12, 0.14] })), TINT_SHADE, TINT_LIGHT, NO_DUST, 1),
  ]);
}

/** A cluster of five pointed crystals growing out of a lump of moon rock. Painted in greys: they take their glow from the instance tint. */
function buildCrystalSpire(): THREE.BufferGeometry {
  const { height } = SPIRE_SIZE.crystal;
  const foot = -0.22;
  const crystals = [
    shard([0, foot, 0], [0.2, height - 0.05, 0.08], 0.25, 6, 0.2),
    shard([0.2, foot, 0.12], [0.86, 1.75, 0.3], 0.17, 5, 0.7),
    shard([-0.2, foot, 0.1], [-0.72, 1.95, 0.42], 0.18, 5, 1.3),
    shard([-0.08, foot, -0.22], [-0.38, 1.55, -0.78], 0.16, 5, 0.1),
    shard([0.14, foot, -0.2], [0.46, 1.2, -0.66], 0.13, 5, 2.2),
  ];
  return merge([
    ...crystals.map((crystal) => madeOf(paintGradient(crystal, "#c2c2c2", TINT_LIGHT, 1), "crystal")),
    paintDusty(faceted(at(lumpy(0, 47, 0.85, 1.1), { p: [0, -0.02, 0], s: [0.42, 0.17, 0.42] })), ROCK.dark, ROCK.light, NO_DUST),
  ]);
}

/** A spire as tall, and as thick at the ground, as the moon's layout expects of its kind. */
export function buildSpire(kind: SpireKind): THREE.BufferGeometry {
  return kind === "rock" ? buildRockSpire() : buildCrystalSpire();
}

/** A bumpy moon rock with pale dust on its top. The rock is painted in greys and takes its colour from the instance tint; the dust keeps its own. */
export function buildRock(): THREE.BufferGeometry {
  return paintDusty(faceted(lumpy(1, 909, 0.86, 1.12)), TINT_SHADE, TINT_LIGHT, 0.68, 1);
}

/**
 * A little crater pressed into the dust: a low ring with a pale rim, one unit
 * from its middle, whose outer edge goes down into the dust, and a flat dark
 * floor inside. The floor lies a hair above the moon's own ground.
 */
export function buildCraterlet(): THREE.BufferGeometry {
  const geometry = paint(
    turned(
      [
        [1.5, -0.2],
        [1, 0.12],
        [0.78, 0.04],
        [0, 0.03],
      ],
      16,
    ),
    CRATERLET.rim,
  );
  const positions = geometry.attributes.position;
  const colors = geometry.attributes.color;
  const dust = new THREE.Color(GROUND.dust);
  const rim = new THREE.Color(CRATERLET.rim);
  const floor = new THREE.Color(CRATERLET.floor);
  for (let i = 0; i < positions.count; i++) {
    const from = Math.hypot(positions.getX(i), positions.getZ(i));
    const colour = from > 1.25 ? dust : from > 0.92 ? rim : floor;
    colors.setXYZ(i, colour.r, colour.g, colour.b);
  }
  return geometry;
}

/** A star sprout: a plump little star on a stem with two leaves. The star is painted white and glows in the colour of the instance tint. */
export function buildSprout(): THREE.BufferGeometry {
  const top = 0.27;
  const points = starPoints(0.1, 0.047);
  const front: Vec3 = [0, 0, 0.034];
  const back: Vec3 = [0, 0, -0.034];
  const star: Triangle[] = [];
  points.forEach(([x, y], i) => {
    const [nextX, nextY] = points[(i + 1) % points.length];
    star.push([front, [x, y, 0], [nextX, nextY, 0]], [back, [nextX, nextY, 0], [x, y, 0]]);
  });
  return merge([
    paint(limb([0, -0.06, 0], [0, top - 0.05, 0], 0.022, 0.014, 3), SPROUT.stem),
    paint(
      twoSided([
        [
          [0, 0.04, 0],
          [0.1, 0.12, 0.02],
          [0.05, 0.02, 0.05],
        ],
        [
          [0, 0.07, 0],
          [-0.09, 0.15, -0.03],
          [-0.05, 0.04, -0.04],
        ],
      ]),
      SPROUT.leaf,
    ),
    madeOf(paint(at(faces(star), { p: [0, top, 0], r: [-0.18, 0, 0] }), TINT_LIGHT, 1), "lamp"),
  ]);
}

/** A little golden star that floats on the Star Pool, lying flat on the water. */
export function buildPoolStar(): THREE.BufferGeometry {
  return merge([madeOf(paint(flatStar(0.4, 0.19, 0.008, 0.027), POOL_STAR.star), "lamp"), part(disc(0.09, 6), POOL_STAR.heart, { p: [0, 0.042, 0] })]);
}

// ---------------------------------------------------------------------------
// Things to climb and bounce on
// ---------------------------------------------------------------------------

/** How far each drum of a tower leans in at its top, which makes the bands stand out. */
const DRUM_LEAN = 0.07;
/** A round wall is drawn with flat sides. This is the furthest the middle of a side may lie inside the round wall that stops Milo. */
const FLAT_SIDE = 0.05;

/**
 * A moon tower: round tiers of moon rock like a tall cake, each tier made of
 * drums a little narrower at their tops. Every tier has a flat, pale ledge
 * exactly as high as the step Milo lands on, with a golden ring painted on
 * it to aim for. The foot goes down into the dust.
 *
 * @param tiers the tiers of one tower, widest and lowest first
 */
export function buildTower(tiers: readonly StepSpec[]): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  // Counted up the whole tower, so the bands take turns from tier to tier.
  let drumsBelow = 0;
  tiers.forEach((tier, i) => {
    const { radius: R, height: H } = tier;
    const below = i === 0 ? 0 : tiers[i - 1].height;
    const inside = tiers[i + 1]?.radius ?? 0;
    const sides = Math.ceil(Math.PI / Math.acos(1 - FLAT_SIDE / R));
    const drums = Math.max(2, Math.round((H - below) / 0.75));
    const tall = (H - below) / drums;

    // The wall, from the ledge below up to this one. Only the lowest tier has a foot.
    const outline: [number, number][] = i === 0 ? [[R + 0.12, -0.5]] : [];
    for (let k = 0; k < drums; k++) outline.push([R - 0.01, below + k * tall], [R - DRUM_LEAN, below + (k + 1) * tall]);
    const first = drumsBelow;
    parts.push(
      paintFaces(faceted(turned(outline, sides)), (middle) => {
        const drum = first + Math.max(0, Math.floor((middle.y - below - 1e-3) / tall));
        if (drum === 0) return TOWER.rockDark;
        return drum % 2 === 1 ? TOWER.rock : TOWER.band;
      }),
    );
    drumsBelow += drums;

    // The ledge, from under the wall of the tier above out to the edge. Turned a quarter, so its corners lie on the corners of the wall.
    const edge = R - DRUM_LEAN;
    const rings = inside === 0 ? [R * 0.4, R * 0.58, edge] : [inside + (edge - inside) * 0.36, inside + (edge - inside) * 0.58, edge];
    parts.push(at(flatRings(rings, [TOWER.top, TOWER.ring, TOWER.top], H, sides, Math.max(0, inside - 0.1)), { r: [0, -Math.PI / 2, 0] }));
  });
  return merge(parts);
}

/** A flat stone that stands on the bed of the Star Pool with its top just out of the sea of stars, and a golden star on it. */
export function buildPoolStone(step: StepSpec): THREE.BufferGeometry {
  const { radius: R, height: H } = step;
  const foot = 0.3;
  const lip = 0.06;
  return merge([
    paintGradient(faceted(at(cylinder(R * 0.93, R, H - lip + foot, 9), { p: [0, (H - lip - foot) / 2, 0] })), POOL_STONE.side, POOL_STONE.top),
    paint(at(cylinder(R * 0.84, R * 0.92, lip, 9), { p: [0, H - lip / 2, 0] }), POOL_STONE.top),
    paint(flatStar(R * 0.4, R * 0.19, H + 0.004), POOL_STONE.glow),
  ]);
}

/**
 * A round trampoline: a padded frame in two colours on six short legs, and a
 * springy dark-blue sheet with a pale star in its middle. The sheet is
 * exactly as high as the springy top Milo lands on, and the frame runs round
 * its edge.
 */
export function buildTrampoline(spec: BouncerSpec): THREE.BufferGeometry {
  const { capRadius: R, capHeight: H } = spec;
  const ring = R * 0.94;
  const tube = 0.085;
  const frameY = H - 0.04;
  const pads = 12;
  const parts: THREE.BufferGeometry[] = [
    paintFaces(at(torus(ring, tube, 24, 6), { r: [Math.PI / 2, 0, 0], p: [0, frameY, 0] }), (middle) => {
      const pad = Math.floor(((Math.atan2(middle.z, middle.x) + Math.PI) / TURN) * pads) % pads;
      return pad % 2 === 0 ? TRAMPOLINE.frame : TRAMPOLINE.pad;
    }),
    flatRings([R * 0.46, R * 0.8, ring - 0.02], [TRAMPOLINE.sheet, TRAMPOLINE.sheetShade, TRAMPOLINE.sheet], H, 20),
    paint(flatStar(R * 0.42, R * 0.2, H + 0.006), TRAMPOLINE.star),
  ];
  for (let k = 0; k < 6; k++) {
    const angle = (k / 6) * TURN + Math.PI / 6;
    parts.push(
      paint(limb(out(angle, ring, -0.25), out(angle, ring, frameY), 0.06, 0.055, 5), TRAMPOLINE.leg),
      part(cylinder(0.09, 0.11, 0.07, 6), TRAMPOLINE.foot, { p: out(angle, ring, 0.02) }),
    );
  }
  return merge(parts);
}

// ---------------------------------------------------------------------------
// Milo's rocket
// ---------------------------------------------------------------------------

const ROCKET_SHAPE = {
  /** How wide the body is at its widest. */
  radius: 1.45,
  /** Where the body begins, above its engine, and where the nose takes over. */
  floor: 0.45,
  shoulder: 4.2,
  /** The tip of the nose, and the little light on the antenna above it. */
  tip: 5.95,
  light: 6.3,
  /** The round windows. */
  window: 2.6,
  /** The three fins, round from +x towards +z. The door looks out between the first two. */
  fins: [Math.PI / 6, (5 * Math.PI) / 6, (3 * Math.PI) / 2],
  /** The ramp, in front of the door: where it begins and ends along z, and how high it begins. */
  ramp: { half: 0.42, from: 1.55, to: 2.42, top: 0.47 },
} as const;

/**
 * What stops Milo at his rocket: its round body, a low box in each fin (which
 * way the fin points, where the box begins and ends along it, how high and
 * how thick it is), and a box under the ramp in front of the door (+z).
 */
export const ROCKET_HOME = {
  radius: ROCKET_SHAPE.radius,
  height: ROCKET_SHAPE.light + 0.1,
  fins: ROCKET_SHAPE.fins.map((angle) => ({ angle, from: 1.25, to: 2.3, top: 1, halfThickness: 0.14 })),
  ramp: { half: ROCKET_SHAPE.ramp.half, from: ROCKET_SHAPE.ramp.from, to: ROCKET_SHAPE.ramp.to, top: 0.3 },
} as const;

/** One fin, in its own space: it runs out along +x from the body down to its foot on the ground. */
function buildFin(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(1.2, 2.4);
  shape.lineTo(1.72, 1.55);
  shape.lineTo(2.34, 0.3);
  shape.lineTo(2.4, -0.1);
  shape.lineTo(1.98, -0.1);
  shape.lineTo(1.72, 0.55);
  shape.lineTo(1, 0.72);
  shape.closePath();
  return paintFaces(extrude(shape, 0.2, 0.03, 2), (middle) => (middle.y < 0.3 ? ROCKET.finShade : ROCKET.fin));
}

/** A round window in the rocket's wall, looking out along +x at height `y`. */
function porthole(x: number, y: number, radius: number): THREE.BufferGeometry[] {
  const flat: Vec3 = [0, 0, Math.PI / 2];
  return [
    part(cylinder(radius * 1.32, radius * 1.32, 0.1, 14), ROCKET.windowRim, { p: [x - 0.01, y, 0], r: flat }),
    part(cylinder(radius, radius, 0.12, 14), ROCKET.window, { p: [x, y, 0], r: flat }),
    part(cylinder(radius * 0.3, radius * 0.3, 0.13, 8), ROCKET.windowShine, { p: [x + 0.002, y + radius * 0.38, -radius * 0.32], r: flat }),
  ];
}

/**
 * Milo's house on the moon: a plump white toy rocket with a red nose, standing
 * on three red fins. At the front (+z) a little porch with a round-topped
 * orange door, and a ramp down to the dust; a round window on either side and
 * one at the back; a blue band round its shoulders and a little light on top.
 */
export function buildRocketHome(): THREE.BufferGeometry {
  const { radius: R, floor, shoulder, tip, light } = ROCKET_SHAPE;
  const sides = 18;
  const parts: THREE.BufferGeometry[] = [
    // The body, with a blue band round its shoulders.
    paintFaces(
      turned(
        [
          [0.9, floor],
          [1.28, 0.95],
          [R, 1.7],
          [R, 2.6],
          [1.4, 3.2],
          [1.3, 3.5],
          [1.22, 3.8],
          [1.05, shoulder],
        ],
        sides,
      ),
      (middle) => (middle.y > 3.5 && middle.y < 3.8 ? ROCKET.band : middle.y < 0.95 ? ROCKET.bodyShade : ROCKET.body),
    ),
    part(disc(0.9, sides), ROCKET.bodyShade, { p: [0, floor, 0], r: [Math.PI, 0, 0] }),
    // The nose.
    paintFaces(
      turned(
        [
          [1.05, shoulder],
          [1, 4.38],
          [0.8, 4.9],
          [0.45, 5.5],
          [0.12, 5.9],
          [0.001, tip],
        ],
        sides,
      ),
      (middle) => (middle.y < 4.38 ? ROCKET.noseShade : ROCKET.nose),
    ),
    // The engine, underneath.
    paint(
      turned(
        [
          [0.78, 0.02],
          [0.62, 0.3],
          [0.55, floor + 0.02],
        ],
        14,
      ),
      ROCKET.bell,
    ),
    part(disc(0.76, 14), ROCKET.bellInside, { p: [0, 0.04, 0], r: [Math.PI, 0, 0] }),
    // A little light on a stalk, on the very top.
    paint(rod([0, tip - 0.08, 0], [0, light, 0], 0.03, 5), ROCKET.antenna),
    part(ball(0.09, 1), ROCKET.light, { p: [0, light, 0] }),
  ];

  // Three fins, each with a foot on the dust.
  for (const angle of ROCKET_SHAPE.fins) {
    parts.push(pointed(buildFin(), angle), part(cylinder(0.2, 0.24, 0.1, 8), ROCKET.foot, { p: out(angle, 2.17, -0.07) }));
  }

  // The porch at the front, with a round top, and the door in it.
  const front = 1.55;
  parts.push(
    part(box(1.2, 1.75, 0.7), ROCKET.frame, { p: [0, floor + 0.875, front - 0.35] }),
    part(cylinder(0.6, 0.6, 0.7, 14), ROCKET.frame, { p: [0, floor + 1.75, front - 0.35], r: [Math.PI / 2, 0, 0] }),
    part(box(0.78, 1.25, 0.08), ROCKET.door, { p: [0, floor + 0.05 + 0.625, front + 0.02] }),
    part(cylinder(0.39, 0.39, 0.08, 14), ROCKET.door, { p: [0, floor + 1.3, front + 0.02], r: [Math.PI / 2, 0, 0] }),
    part(box(0.96, 0.08, 0.2), ROCKET.doorDark, { p: [0, floor + 0.02, front + 0.04] }),
    part(ball(0.06, 0), ROCKET.knob, { p: [0.26, floor + 0.7, front + 0.08] }),
    // A little round window in the door.
    part(cylinder(0.21, 0.21, 0.04, 12), ROCKET.windowRim, { p: [0, floor + 1.38, front + 0.055], r: [Math.PI / 2, 0, 0] }),
    part(cylinder(0.16, 0.16, 0.05, 12), ROCKET.window, { p: [0, floor + 1.38, front + 0.06], r: [Math.PI / 2, 0, 0] }),
  );

  // The ramp, with three cleats so little feet do not slip.
  const { half, from, to, top } = ROCKET_SHAPE.ramp;
  const foot = -0.05;
  const length = Math.hypot(to - from, top - foot);
  const slope = Math.atan2(top - foot, to - from);
  parts.push(part(box(half * 2, 0.07, length), ROCKET.ramp, { p: [0, (top + foot) / 2, (from + to) / 2], r: [slope, 0, 0] }));
  for (const t of [0.25, 0.5, 0.75]) {
    parts.push(
      part(box(half * 2 - 0.1, 0.035, 0.06), ROCKET.rampDark, {
        p: [0, top + (foot - top) * t + 0.045, from + (to - from) * t],
        r: [slope, 0, 0],
      }),
    );
  }

  // Round windows: one on either side, and one at the back.
  const glass = R - 0.01;
  parts.push(...porthole(glass, ROCKET_SHAPE.window, 0.33));
  parts.push(...porthole(glass, ROCKET_SHAPE.window, 0.33).map((piece) => at(piece, { r: [0, Math.PI, 0] })));
  parts.push(...porthole(glass, ROCKET_SHAPE.window, 0.33).map((piece) => at(piece, { r: [0, Math.PI / 2, 0] })));
  return merge(parts);
}

// ---------------------------------------------------------------------------
// Mimi's picnic
// ---------------------------------------------------------------------------

/** How high the big cheese stands on the blanket. */
export const CHEESE_HEIGHT = 0.5;

/**
 * A round cake with a slice cut out of it: what is left starts `from` round
 * (from +z towards +x) and sweeps on from there. Its cut faces are closed.
 * The top is painted in one colour and the side in another.
 */
function cake(radius: number, height: number, from: number, sweep: number, sides: number, top: string, side: string): THREE.BufferGeometry {
  const round = new THREE.CylinderGeometry(radius, radius, height, sides, 1, false, from, sweep);
  round.deleteAttribute("uv");
  const h = height / 2;
  const cut = (theta: number): Triangle[] => {
    const x = Math.sin(theta) * radius;
    const z = Math.cos(theta) * radius;
    return [
      [
        [0, -h, 0],
        [x, -h, z],
        [x, h, z],
      ],
      [
        [0, -h, 0],
        [x, h, z],
        [0, h, 0],
      ],
    ];
  };
  return merge([
    paintFaces(round, (middle) => (middle.y > h - 1e-3 ? top : side)),
    paint(twoSided([...cut(from), ...cut(from + sweep)], "each"), top),
  ]);
}

/**
 * Mimi's picnic: a checked blanket lying on the dust, with a big round cheese
 * in the middle (a slice of it lies beside it), two cups and a plate of
 * berries. A place is left free all round the cheese for each little mouse.
 */
export function buildPicnic(): THREE.BufferGeometry {
  const y = 0.05;
  const half = 1.3;
  const squares = 6;
  const size = (half * 2) / squares;
  const cloth: Triangle[] = [];
  const check: Triangle[] = [];
  for (let i = 0; i < squares; i++) {
    for (let j = 0; j < squares; j++) {
      const x = -half + i * size;
      const z = -half + j * size;
      const list = (i + j) % 2 === 0 ? cloth : check;
      list.push(
        [
          [x, y, z],
          [x + size, y, z],
          [x + size, y, z + size],
        ],
        [
          [x, y, z],
          [x + size, y, z + size],
          [x, y, z + size],
        ],
      );
    }
  }
  const edge = 1.4;
  const hem: Triangle[] = [
    [
      [-edge, y - 0.02, -edge],
      [edge, y - 0.02, -edge],
      [edge, y - 0.02, edge],
    ],
    [
      [-edge, y - 0.02, -edge],
      [edge, y - 0.02, edge],
      [-edge, y - 0.02, edge],
    ],
  ];

  // The slice lies where no little mouse sits: halfway between two of their places.
  const gap = 0.5 + Math.PI / 5;
  const tall = CHEESE_HEIGHT - y;
  const radius = CHEESE_RADIUS * 0.97;
  const parts: THREE.BufferGeometry[] = [
    paint(facingUp(hem), PICNIC.edge),
    paint(facingUp(cloth), PICNIC.cloth),
    paint(facingUp(check), PICNIC.check),
    // The cheese, with a slice cut out of it on the side the slice lies on.
    at(cake(radius, tall, Math.PI / 2 - gap + 0.4, TURN - 0.8, 16, PICNIC.cheese, PICNIC.cheeseRind), { p: [0, y + tall / 2, 0] }),
    // The slice, its point away from the cheese.
    at(cake(0.3, 0.2, -0.4, 0.8, 3, PICNIC.cheese, PICNIC.cheeseRind), {
      p: out(gap, 1, y + 0.1),
      r: [0, Math.atan2(-Math.cos(gap), -Math.sin(gap)), 0],
    }),
  ];
  // Holes in the cheese.
  for (const [angle, from, across] of [
    [0.3, 0.3, 0.09],
    [2.6, 0.2, 0.07],
    [4.3, 0.36, 0.08],
    [5.6, 0.12, 0.05],
  ] as const) {
    parts.push(part(disc(across, 7), PICNIC.cheeseHole, { p: out(angle, from, CHEESE_HEIGHT + 0.004) }));
  }
  // Two cups and a plate of berries, each between two places.
  for (const k of [2, 3]) {
    const angle = gap + (k * TURN) / 5;
    parts.push(part(cylinder(0.085, 0.065, 0.15, 7), PICNIC.cup, { p: out(angle, 0.95, y + 0.075) }));
  }
  const plate = gap + (4 * TURN) / 5;
  parts.push(part(disc(0.2, 10), PICNIC.plate, { p: out(plate, 0.95, y + 0.012) }));
  for (const [along, side] of [
    [0.9, 0.05],
    [1, -0.04],
    [0.96, 0.09],
  ] as const) {
    parts.push(part(ball(0.055, 0), PICNIC.berry, { p: out(plate, along, y + 0.055, side) }));
  }
  return merge(parts);
}

// ---------------------------------------------------------------------------
// Landmarks
// ---------------------------------------------------------------------------

/** How high the flag stands, to the top of the golden knob on its pole. */
export const FLAG_HEIGHT = 4.65;

/**
 * The flag on Flag Hill: a tall thin pole with a golden knob, and a pink
 * pennant with a golden star flying out to one side (+x). There is no wind
 * on the moon, so a rod along its top holds the pennant out.
 */
export function buildFlag(): THREE.BufferGeometry {
  const top = FLAG_HEIGHT - 0.15;
  const rodY = 4.3;
  const hoist = 0.07;
  const fly = 1.45;
  // The pennant is tall at the pole and narrow at its far end; it hangs in soft folds.
  const columns = [0, 0.25, 0.5, 0.75, 1];
  const fold = (t: number) => Math.sin(t * Math.PI * 2) * 0.02;
  const along = (t: number, low: boolean): Vec3 => [hoist + (fly - hoist) * t, low ? 3.45 + (4 - 3.45) * t : rodY - 0.04, fold(t)];
  const star = paint(at(uprightStar(0.2, 0.095), { p: [0.44, 3.9, 0.036] }), FLAG.star);
  return merge([
    paintDusty(faceted(at(lumpy(0, 71, 0.88, 1.05), { p: [0, 0.02, 0], s: [0.3, 0.16, 0.3] })), FLAG.base, ROCK.light, NO_DUST),
    paint(
      turned(
        [
          [0.065, -0.3],
          [0.06, 1.5],
          [0.055, 3],
          [0.05, top],
        ],
        6,
      ),
      FLAG.pole,
    ),
    paint(rod([0, rodY, 0], [fly + 0.05, rodY, 0], 0.035, 5), FLAG.poleLight),
    paintFaces(sheet([columns.map((t) => along(t, false)), columns.map((t) => along(t, true))], "each"), (middle) =>
      middle.x > 1.1 ? FLAG.clothShade : FLAG.cloth,
    ),
    star,
    at(star.clone(), { r: [0, Math.PI, 0], p: [0.88, 0, 0] }),
    part(ball(0.09, 1), FLAG.knob, { p: [0, top + 0.06, 0] }),
  ]);
}

/** What stops Milo at the telescope: a post through its middle. */
export const TELESCOPE_SOLID = { radius: 0.4, height: 1.6 } as const;

/**
 * Luna's telescope: a blue tube with golden bands on three thin legs,
 * pointing up at the sky. Its far end, with the glass in it, is as high as
 * its place says; it looks out along +x.
 */
export function buildTelescope(spec: TelescopeSpec): THREE.BufferGeometry {
  const { height: H, radius: R } = spec;
  const hub: Vec3 = [0, H * 0.56, 0];
  const eye: Vec3 = [-0.46, H * 0.44, 0];
  const lens: Vec3 = [0.6, H - 0.16, 0];
  const aim = new THREE.Vector3(lens[0] - eye[0], lens[1] - eye[1], lens[2] - eye[2]).normalize();
  const on = (t: number): Vec3 => [eye[0] + (lens[0] - eye[0]) * t, eye[1] + (lens[1] - eye[1]) * t, eye[2] + (lens[2] - eye[2]) * t];
  const wide = (t: number) => 0.15 + 0.05 * t;
  const parts: THREE.BufferGeometry[] = [
    paint(limb(eye, lens, wide(0), wide(1), 10), TELESCOPE.tube),
    // Golden bands, and a rim round the glass.
    paint(limb(on(0.14), on(0.22), wide(0.14) + 0.018, wide(0.22) + 0.018, 10), TELESCOPE.band),
    paint(limb(on(0.9), on(1), wide(0.9) + 0.015, wide(1) + 0.015, 10), TELESCOPE.band),
    part(disc(wide(1) - 0.012, 10), TELESCOPE.lens, { p: on(0.985), r: turnTo(aim, UP) }),
    // The little end Luna looks into.
    paint(limb(on(-0.12), on(0.02), 0.085, 0.085, 8), TELESCOPE.tubeShade),
    part(disc(0.085, 8), TELESCOPE.tubeShade, { p: on(-0.12), r: turnTo(aim.clone().negate(), UP) }),
    part(disc(wide(0), 10), TELESCOPE.tubeShade, { p: on(0), r: turnTo(aim.clone().negate(), UP) }),
    part(ball(0.11, 1), TELESCOPE.knob, { p: hub }),
  ];
  for (let k = 0; k < 3; k++) {
    const angle = (k / 3) * TURN + Math.PI / 2;
    parts.push(paint(limb(out(angle, R - 0.08, -0.05), hub, 0.045, 0.04, 5), TELESCOPE.leg), part(ball(0.07, 0), TELESCOPE.foot, { p: out(angle, R - 0.08, 0.02) }));
  }
  return merge(parts);
}

/** What stops Milo at the buggy: a box round its body and wheels (half its length, height and width). */
export const BUGGY_SOLID = { halfLength: 1.08, height: 0.95, halfWidth: 0.8 } as const;

/**
 * The little moon buggy, the one on Cosmo's cards: a red body on four ball
 * wheels, a glass dome on top, a yellow lamp at the front (+x) and an aerial
 * with a pink tip at the back.
 */
export function buildBuggy(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [
    paint(at(softBox(2.1, 0.46, 1, 0.2, 2), { p: [0, 0.6, 0] }), BUGGY.body),
    part(box(1.86, 0.1, 1.04), BUGGY.bodyShade, { p: [0, 0.47, 0] }),
    part(dome(0.46, 12, 4), BUGGY.dome, { p: [-0.15, 0.8, 0] }),
    part(ball(0.1, 0), BUGGY.domeShine, { p: [0.02, 1.13, 0.2], s: [1, 0.55, 1] }),
    part(ball(0.13, 1), BUGGY.lamp, { p: [1.05, 0.66, 0] }),
    paint(rod([-0.85, 0.78, 0.3], [-0.95, 1.7, 0.3], 0.02, 4), BUGGY.aerial),
    part(ball(0.06, 0), BUGGY.aerialTip, { p: [-0.95, 1.72, 0.3] }),
  ];
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      parts.push(
        part(ball(0.34, 1), BUGGY.wheel, { p: [sx * 0.72, 0.31, sz * 0.62] }),
        part(cylinder(0.13, 0.13, 0.06, 8), BUGGY.hub, { p: [sx * 0.72, 0.31, sz * 0.93], r: [Math.PI / 2, 0, 0] }),
      );
    }
  }
  return merge(parts);
}

/** What stops Milo at the dish: the post it stands on. */
export const DISH_SOLID = { radius: 0.6, height: 2.2 } as const;

/**
 * The dish that listens to the stars: a wide white bowl with a blue rim,
 * tipped up towards the sky on a post (it looks out along +x), with a little
 * pink ear held out in front of it.
 */
export function buildDish(): THREE.BufferGeometry {
  const outline: [number, number][] = [
    [0.02, 0],
    [0.42, 0.05],
    [0.8, 0.18],
    [1.12, 0.35],
  ];
  const bowl = merge([
    // The hollow of the bowl faces the sky; its back is turned to the ground.
    paint(insideOut(turned(outline, 16)), DISH.bowlInside),
    paint(
      turned(
        outline.map(([radius, y]): [number, number] => [radius, y - 0.035]),
        16,
      ),
      DISH.bowl,
    ),
    part(torus(1.12, 0.045, 16, 5), DISH.rim, { r: [Math.PI / 2, 0, 0], p: [0, 0.335, 0] }),
    paint(rod([0, 0, 0], [0, 0.82, 0], 0.03, 5), DISH.feedArm),
    part(ball(0.1, 1), DISH.feed, { p: [0, 0.86, 0] }),
  ]);
  return merge([
    at(bowl, { r: [0, 0, -0.7], p: [0, 1.8, 0] }),
    paint(
      turned(
        [
          [0.62, -0.05],
          [0.55, 0.22],
          [0.2, 0.3],
        ],
        12,
      ),
      DISH.base,
    ),
    paint(at(cylinder(0.11, 0.15, 1.5, 8), { p: [0, 1, 0] }), DISH.stand),
    part(ball(0.2, 1), DISH.stand, { p: [0, 1.74, 0] }),
  ]);
}

/** What stops Milo at the spoon: its handle. */
export const SPOON_SOLID = { radius: 0.32, height: 3.4 } as const;

/**
 * A silver spoon as tall as a rocket, standing in the dust on its handle,
 * its bowl at the top (the hollow looks out along +z). Nobody knows how it
 * got to the moon.
 */
export function buildSpoon(): THREE.BufferGeometry {
  const outline: [number, number][] = [
    [0.02, 0],
    [0.26, 0.03],
    [0.46, 0.1],
    [0.55, 0.2],
  ];
  // The bowl is longer than it is wide, and stands on end.
  const stand = (geometry: THREE.BufferGeometry) => at(at(geometry, { s: [1, 1, 1.5] }), { r: [Math.PI / 2, 0, 0], p: [0, 3.95, -0.1] });
  const spoon = merge([
    paintGradient(
      at(
        column(
          [
            { y: -0.4, r: 0.11 },
            { y: 1.5, r: 0.12 },
            { y: 2.9, r: 0.14 },
            { y: 3.3, r: 0.2 },
          ],
          6,
        ),
        { s: [1, 1, 0.45] },
      ),
      SPOON.shade,
      SPOON.silver,
    ),
    paint(stand(insideOut(turned(outline, 12))), SPOON.shine),
    paint(
      stand(
        turned(
          outline.map(([radius, y]): [number, number] => [radius, y - 0.03]),
          12,
        ),
      ),
      SPOON.silver,
    ),
    paint(stand(torus(0.55, 0.03, 12, 4).rotateX(Math.PI / 2).translate(0, 0.19, 0)), SPOON.shade),
  ]);
  // It leans a little, as things stuck in the dust do.
  return at(spoon, { r: [0, 0, 0.035] });
}

/** How much of a big moon rock is under the dust, as a share of its height above it. */
const MOON_ROCK_SUNK = 0.24;

/**
 * A big moon rock: a boulder with flat sides cut into it, as wide and as
 * high as its place says, with pale dust on its top. No two are alike.
 */
export function buildMoonRock(spec: MoonRockSpec): THREE.BufferGeometry {
  const { radius: r, height: h } = spec;
  const seed = 400 + Math.round(Math.abs(spec.x * 7 + spec.z * 13));
  const rock = chiselled(2, seed);
  // Stretched to its place: as wide as its radius, its top at its height and its foot in the dust.
  const positions = rock.attributes.position;
  let low = Infinity;
  let high = -Infinity;
  let wide = 0;
  for (let i = 0; i < positions.count; i++) {
    low = Math.min(low, positions.getY(i));
    high = Math.max(high, positions.getY(i));
    wide = Math.max(wide, Math.hypot(positions.getX(i), positions.getZ(i)));
  }
  const across = (r * 0.98) / wide;
  const up = (h * (1 + MOON_ROCK_SUNK)) / (high - low);
  for (let i = 0; i < positions.count; i++) {
    positions.setXYZ(i, positions.getX(i) * across, (positions.getY(i) - low) * up - h * MOON_ROCK_SUNK, positions.getZ(i) * across);
  }
  return paintDusty(faceted(rock), ROCK.deep, ROCK.light, 0.6);
}

/** Half the thickness (along x) and half the width (along z) of a standing stone, at its foot. */
export const STONE_SLAB = { halfThick: 0.21, halfWide: 0.5 } as const;

/**
 * A standing stone: a tall slab of moon rock, wider than it is thick, set in
 * the dust long ago. Its thin sides face along x, and a golden star is carved
 * in the face that looks to -x. No two are quite alike.
 */
export function buildStandingStone(spec: MoonRockSpec): THREE.BufferGeometry {
  const H = spec.height;
  const rng = createRng(WORLD.seed + Math.round(Math.abs(spec.x * 31 + spec.z * 17)));
  const t = STONE_SLAB.halfThick * (0.9 + rng() * 0.1);
  const w = STONE_SLAB.halfWide * (0.9 + rng() * 0.1);
  const c = 0.07;
  const lean = (rng() - 0.5) * 0.1;
  const slant = (rng() - 0.5) * 0.24;
  // A slab with its corners cut off, going round from +x towards +z.
  const section: [number, number][] = [
    [t, w - c],
    [t - c, w],
    [-(t - c), w],
    [-t, w - c],
    [-t, -(w - c)],
    [-(t - c), -w],
    [t - c, -w],
    [t, -(w - c)],
  ];
  const stone = prism(section, [
    { y: -0.4, r: 1.04 },
    { y: 0.5, r: 1 },
    { y: H * 0.62, r: 0.94, z: lean * 0.5 },
    { y: H - 0.24, r: 0.82, z: lean + slant * 0.4 },
    { y: H, r: 0.56, z: lean + slant },
  ]);
  return merge([
    paintDusty(stone, ROCK.deep, ROCK.light, 0.9),
    paint(at(uprightStar(0.17, 0.08), { r: [0, -Math.PI / 2, 0], p: [-t - 0.012, 1.45, lean * 0.4] }), POOL_STONE.glow),
  ]);
}

/** A giant crystal, as tall as a house, with three smaller ones growing at its foot. Each glows in its own colour. */
export function buildGiantCrystal(spec: GiantCrystalSpec): THREE.BufferGeometry {
  const H = spec.height;
  const colour = new THREE.Color(GIANT_CRYSTALS[spec.tint % GIANT_CRYSTALS.length]);
  const deep = colour.clone().multiplyScalar(0.74);
  const pale = colour.clone().lerp(new THREE.Color("#ffffff"), 0.5);
  const foot = -0.3;
  return merge(
    [
      shard([0, foot, 0], [0.1, H, 0.04], 0.4, 6, 0.3, 0.8),
      shard([0.22, foot, 0.1], [0.5, H * 0.5, 0.3], 0.2, 5, 0.8, 0.8),
      shard([-0.2, foot, 0.14], [-0.46, H * 0.42, 0.36], 0.18, 5, 1.7, 0.8),
      shard([0.02, foot, -0.24], [0.1, H * 0.34, -0.56], 0.16, 5, 0.2, 0.8),
    ].map((crystal) => paintGradient(crystal, deep, pale)),
  );
}

// ---------------------------------------------------------------------------
// The sky: the Earth, a little ringed planet, the stars
// ---------------------------------------------------------------------------

/** Lumpy "noise" all over a ball, from two flat sheets of it laid across each other. */
function ballNoise(d: THREE.Vector3, scale: number, seed: number): number {
  return (fbm2D(d.x * scale + 10, d.y * scale + 20, WORLD.seed + seed, 2) + fbm2D(d.z * scale - 7, d.y * scale + 3, WORLD.seed + seed + 1, 2)) / 2;
}

/** The lands of the Earth: where the middle of each is, and how far it reaches (as an angle). The side that looks along +z is the one Milo sees. */
const LANDS: readonly { at: THREE.Vector3; reach: number }[] = (
  [
    [0.1, 0, 1, 0.38],
    [0.25, 0.42, 0.85, 0.33],
    [0.75, 0.45, 0.5, 0.36],
    [-0.72, 0.3, 0.62, 0.34],
    [-0.5, -0.42, 0.75, 0.28],
    [0.78, -0.48, 0.4, 0.22],
    [-0.2, 0.2, -1, 0.5],
    [0.6, -0.2, -0.8, 0.3],
    [-0.9, -0.1, -0.3, 0.3],
  ] as const
).map(([x, y, z, reach]) => ({ at: new THREE.Vector3(x, y, z).normalize(), reach }));

/**
 * The Earth, as a ball one unit in radius: blue seas, green lands with dry
 * patches, white ice at the top and the bottom, and streaks of white cloud.
 * Every triangle is one flat colour, like a toy globe.
 */
export function buildEarth(): THREE.BufferGeometry {
  const d = new THREE.Vector3();
  return paintFaces(ball(1, 7), (middle) => {
    d.copy(middle).normalize();
    if (Math.abs(d.y) > 0.86 + (ballNoise(d, 3, 40) - 0.5) * 0.08) return EARTH.ice;
    // Clouds lie in long streaks from west to east.
    const cloud = (fbm2D(d.x * 2.2 + 31, d.y * 6 + 9, WORLD.seed + 43, 2) + fbm2D(d.z * 2.2 - 13, d.y * 6 + 9, WORLD.seed + 44, 2)) / 2;
    if (cloud > 0.61) return EARTH.cloud;
    let land = -1;
    for (const each of LANDS) land = Math.max(land, 1 - d.angleTo(each.at) / each.reach);
    land += (ballNoise(d, 2.6, 46) - 0.5) * 0.7;
    if (land > 0) return land > 0.3 && ballNoise(d, 4, 48) > 0.5 ? EARTH.landDry : EARTH.land;
    return land > -0.35 ? EARTH.sea : EARTH.seaDeep;
  });
}

/** A little planet with bands of colour, one unit in radius, and a flat ring round its middle. */
export function buildPlanet(): THREE.BufferGeometry {
  const sides = 24;
  const ring: Triangle[] = [];
  const point = (radius: number, k: number): Vec3 => [Math.cos((k / sides) * TURN) * radius, 0, Math.sin((k / sides) * TURN) * radius];
  for (let k = 0; k < sides; k++) {
    ring.push([point(1.38, k), point(2.1, k), point(2.1, k + 1)], [point(1.38, k), point(2.1, k + 1), point(1.38, k + 1)]);
  }
  return merge([
    paintFaces(ball(1, 2), (middle) => ((middle.y > 0.12 && middle.y < 0.42) || (middle.y > -0.6 && middle.y < -0.3) ? PLANET.band : PLANET.body)),
    paint(twoSided(ring), PLANET.ring),
  ]);
}

/** The stars of the night sky, ready to draw as points. */
export interface StarField {
  count: number;
  /** Which way each star is, as a direction of length one. */
  positions: Float32Array;
  colors: Float32Array;
  /** How wide the bright heart of each star is, in pixels on a screen 720 pixels high. */
  sizes: Float32Array;
  /** Where each star is in its twinkle. */
  phases: Float32Array;
}

/**
 * A sky full of stars, all above the horizon. Nearly all of them are low in
 * the sky, all the way round: the camera that follows Milo looks down at him,
 * so the low sky is all it ever shows. Most stars are small; a few are big
 * and bright. Same seed, same sky.
 */
export function starField(count: number, seed: number): StarField {
  const rng = createRng(seed);
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const sizes = new Float32Array(count);
  const phases = new Float32Array(count);
  const palette = NIGHT_STARS.map((hex) => new THREE.Color(hex));
  for (let i = 0; i < count; i++) {
    const y = rng() < 0.85 ? 0.02 + rng() * 0.33 : 0.35 + rng() * 0.65;
    // Each star a golden angle further round than the last, so they are spread evenly.
    const round = i * 2.399963 + rng() * 0.6;
    const flat = Math.sqrt(1 - y * y);
    positions.set([Math.cos(round) * flat, y, Math.sin(round) * flat], i * 3);
    const kind = rng();
    sizes[i] = kind < 0.72 ? 1 + rng() * 1.2 : kind < 0.94 ? 2.2 + rng() * 0.9 : 3.1 + rng() * 1.3;
    palette[Math.floor(rng() * palette.length) % palette.length].toArray(colors, i * 3);
    phases[i] = rng() * TURN;
  }
  return { count, positions, colors, sizes, phases };
}
