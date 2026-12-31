/**
 * Everything Sparkle Reef is built from, as painted geometries: the corals,
 * kelp, rocks, shells, starfish, sea grass and jellyfish that are drawn many
 * times over. Nothing here knows about React; the components beside this
 * file put the models into the world.
 */
import * as THREE from "three";
import { createRng } from "@/game/core/rng";
import { WORLD } from "@/game/world/reef/config";
import { CORAL_SIZE, KELP_SIZE, type CoralKind } from "@/game/world/reef/scenery";
import { ball, cylinder, faceted, madeOf, merge, normalsUp, paint, paintGradient, swayByHeight, turned, twoSided, type Triangle, type Vec3 } from "../../lib/geometry";
import { KELP, ROCK, SEA_GRASS, SHELL } from "./palette";

const UP = new THREE.Vector3(0, 1, 0);
const TURN = Math.PI * 2;

/**
 * Things that take their colour from the instance tint are painted in greys:
 * white where the colour shows fully, grey where it is in its own shade, and
 * a deep grey for the inside of a hollow.
 */
const TINT_LIGHT = "#ffffff";
const TINT_PALE = "#dedede";
const TINT_MID = "#b8b8b8";
const TINT_SHADE = "#8f8f8f";
const TINT_DEEP = "#6b6b6b";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** A stick from one point to another, thicker at its foot than at its tip, open at both ends. A tip of no thickness makes it a point. */
export function limb(from: Vec3, to: Vec3, footRadius: number, tipRadius: number, sides = 4): THREE.BufferGeometry {
  const along = new THREE.Vector3(to[0] - from[0], to[1] - from[1], to[2] - from[2]);
  const length = along.length();
  const geometry = cylinder(tipRadius, footRadius, length, sides, true);
  const turn = new THREE.Quaternion().setFromUnitVectors(UP, along.normalize());
  const middle = new THREE.Vector3((from[0] + to[0]) / 2, (from[1] + to[1]) / 2, (from[2] + to[2]) / 2);
  return geometry.applyMatrix4(new THREE.Matrix4().compose(middle, turn, new THREE.Vector3(1, 1, 1)));
}

/** A ball whose corners are pushed in and out a little, so it is a lump and not a ball. */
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

/** A surface through numbered points, seen from one side, with smooth shading. */
function shell(points: readonly Vec3[], faces: readonly (readonly [number, number, number])[]): THREE.BufferGeometry {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(points.flat(), 3));
  geometry.setIndex(faces.flat());
  geometry.computeVertexNormals();
  return geometry;
}

/** The low mound of pale rock a coral grows from. It keeps its own colour whatever the coral wears. */
function coralFoot(radius: number, sides = 6): THREE.BufferGeometry {
  return paint(
    turned(
      [
        [radius, -0.25],
        [radius * 0.92, 0.02],
        [radius * 0.5, 0.14],
      ],
      sides,
    ),
    ROCK.foot,
  );
}

// ---------------------------------------------------------------------------
// Corals
// ---------------------------------------------------------------------------

/** Staghorn coral: a short trunk that parts into arms, each arm forking once, every tip pale. */
function buildBranchCoral(): THREE.BufferGeometry {
  const size = CORAL_SIZE.branch;
  const arms: THREE.BufferGeometry[] = [];
  const tips: THREE.BufferGeometry[] = [];
  const fork: Vec3 = [0, 0.5, 0];
  const tip = (at: Vec3, towards: Vec3, radius: number) => {
    // Blunt, like the end of a finger: a low cap rather than a spike.
    const along = new THREE.Vector3(towards[0] - at[0], towards[1] - at[1], towards[2] - at[2]).normalize().multiplyScalar(radius * 0.8);
    tips.push(limb(at, [at[0] + along.x, at[1] + along.y, at[2] + along.z], radius, 0));
  };
  arms.push(limb([0, -0.1, 0], [0, 0.55, 0], 0.24, 0.2));
  for (let i = 0; i < 5; i++) {
    const round = (i / 5) * TURN + 0.3;
    const height = 1.9 + ((i * 2) % 5) * 0.06;
    const elbow: Vec3 = [Math.cos(round) * 0.4, 1.22, Math.sin(round) * 0.4];
    const top: Vec3 = [Math.cos(round) * 0.76, height, Math.sin(round) * 0.76];
    arms.push(limb(fork, elbow, 0.17, 0.14), limb(elbow, top, 0.14, 0.1));
    tip(top, [top[0] * 1.1, top[1] + 0.3, top[2] * 1.1], 0.1);
    // Part of the way up, a smaller arm turns off to one side and further out.
    const from: Vec3 = [elbow[0] + (top[0] - elbow[0]) * 0.3, elbow[1] + (top[1] - elbow[1]) * 0.3, elbow[2] + (top[2] - elbow[2]) * 0.3];
    const side = round + (i % 2 === 0 ? 0.55 : -0.55);
    const end: Vec3 = [Math.cos(side) * 0.96, 1.74 + (i % 3) * 0.05, Math.sin(side) * 0.96];
    arms.push(limb(from, end, 0.1, 0.08));
    tip(end, [end[0] * 1.2, end[1] + 0.2, end[2] * 1.2], 0.08);
  }
  // One arm goes straight up the middle, the tallest of them.
  const crown: Vec3 = [0.06, size.height - 0.12, -0.04];
  arms.push(limb(fork, [0.1, 1.3, -0.06], 0.16, 0.13), limb([0.1, 1.3, -0.06], crown, 0.13, 0.1));
  tip(crown, [crown[0], crown[1] + 1, crown[2]], 0.1);
  return merge([coralFoot(size.base * 0.9), paintGradient(merge(arms.map((arm) => paint(arm, TINT_MID))), TINT_MID, TINT_PALE, 1), ...tips.map((each) => paint(each, TINT_LIGHT, 1))]);
}

/** Where the plate of a sea fan ends, going round its rim from one side of the stem to the other: [across, height]. */
const FAN_RIM: readonly (readonly [number, number])[] = [
  [0.5, 1.2],
  [0.95, 1.56],
  [1.12, 1.96],
  [0.96, 2.28],
  [0.52, 2.44],
  [0, 2.48],
];

/** The ribs of a sea fan fan out from the top of its stem: how far each turns from upright, and how long it is. */
const FAN_RIBS: readonly (readonly [turn: number, length: number])[] = [
  [-0.56, 1.6],
  [-0.28, 1.7],
  [0, 1.72],
  [0.28, 1.7],
  [0.56, 1.6],
];

/** A sea fan: a flat round plate on a short stem, opening out above Milo's head, with ribs on both of its sides. */
function buildFanCoral(): THREE.BufferGeometry {
  const size = CORAL_SIZE.fan;
  const root: Vec3 = [0, 0.72, 0];
  const rim: Vec3[] = [...FAN_RIM.map(([x, y]) => [x, y, 0] as Vec3), ...FAN_RIM.slice(0, -1).reverse().map(([x, y]) => [-x, y, 0] as Vec3)];
  const web: Triangle[] = rim.slice(1).map((point, i) => [root, rim[i], point]);
  const ribs: THREE.BufferGeometry[] = [];
  const onRib = ([turn, length]: readonly [number, number], share: number): Vec3 => [Math.sin(turn) * length * share, root[1] + Math.cos(turn) * length * share, 0];
  for (const rib of FAN_RIBS) ribs.push(limb(root, onRib(rib, 1), 0.04, 0.022, 3));
  // Two arcs of cross-ribs join them.
  for (const share of [0.45, 0.74]) {
    for (let i = 0; i + 1 < FAN_RIBS.length; i++) ribs.push(limb(onRib(FAN_RIBS[i], share), onRib(FAN_RIBS[i + 1], share), 0.026, 0.026, 3));
  }
  return merge([
    coralFoot(size.base * 0.8),
    paint(limb([0, -0.1, 0], [0, 0.78, 0], 0.1, 0.07), TINT_MID, 1),
    paint(twoSided(web, "each"), TINT_LIGHT, 1),
    ...ribs.map((rib) => paint(rib, TINT_MID, 1)),
  ]);
}

/** The pipes of a tube coral: where each stands, how wide its mouth is, and how high it is. No two are the same height. */
export const SPONGE_TUBES: readonly { x: number; z: number; radius: number; height: number }[] = [
  { x: 0, z: 0, radius: 0.26, height: 2.05 },
  { x: 0.47, z: 0.14, radius: 0.2, height: 1.6 },
  { x: -0.3, z: 0.33, radius: 0.2, height: 1.3 },
  { x: -0.25, z: -0.36, radius: 0.19, height: 1 },
  { x: 0.3, z: -0.36, radius: 0.17, height: 0.72 },
];

/** Tube coral: a bunch of open pipes, wider at the mouth than at the foot, dark inside. */
function buildTubeCoral(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [coralFoot(CORAL_SIZE.tube.base * 0.9)];
  for (const pipe of SPONGE_TUBES) {
    const wall = turned(
      [
        [pipe.radius * 0.78, -0.1],
        [pipe.radius, pipe.height],
      ],
      6,
    );
    // The rim, and the hollow going down into the dark.
    const mouth = turned(
      [
        [pipe.radius, pipe.height],
        [pipe.radius * 0.7, pipe.height],
        [0, pipe.height - 0.5],
      ],
      6,
    );
    parts.push(paintGradient(wall, TINT_MID, TINT_LIGHT, 1).translate(pipe.x, 0, pipe.z), paintGradient(mouth, TINT_DEEP, TINT_LIGHT, 1).translate(pipe.x, 0, pipe.z));
  }
  return merge(parts);
}

/** Dome coral: a low round mound with a pattern of pale bumps all over it. */
function buildDomeCoral(): THREE.BufferGeometry {
  const size = CORAL_SIZE.dome;
  const wide = size.base * 0.98;
  const high = size.height * 0.94;
  /** A point on the mound, by how far it is turned down from the top and round the middle. */
  const onMound = (down: number, round: number): THREE.Vector3 => new THREE.Vector3(Math.sin(down) * Math.cos(round) * wide, Math.cos(down) * high, Math.sin(down) * Math.sin(round) * wide);
  const mound = turned(
    [1.75, 1.4, 0.96, 0.52, 0].map((down) => [Math.sin(down) * wide, Math.cos(down) * high] as const),
    8,
  );
  const bumps: THREE.BufferGeometry[] = [];
  const bump = (down: number, round: number) => {
    const at = onMound(down, round);
    // Straight out from the mound there.
    const outward = new THREE.Vector3(at.x / (wide * wide), at.y / (high * high), at.z / (wide * wide)).normalize();
    const foot = at.clone().addScaledVector(outward, -0.06);
    const top = at.clone().addScaledVector(outward, 0.03);
    bumps.push(limb([foot.x, foot.y, foot.z], [top.x, top.y, top.z], 0.15, 0, 6));
  };
  bump(0, 0);
  for (let i = 0; i < 4; i++) bump(0.6, (i / 4) * TURN + 0.4);
  for (let i = 0; i < 5; i++) bump(1.12, (i / 5) * TURN + 1.1);
  return merge([coralFoot(size.reach, 8), paintGradient(mound, TINT_MID, TINT_PALE, 1), ...bumps.map((each) => paint(each, TINT_LIGHT, 1))]);
}

/** A coral as tall, as thick at the sand and as wide as the reef's layout expects of its kind. Painted in greys: it takes its colour from the instance tint. */
export function buildCoral(kind: CoralKind): THREE.BufferGeometry {
  if (kind === "branch") return buildBranchCoral();
  if (kind === "fan") return buildFanCoral();
  if (kind === "tube") return buildTubeCoral();
  return buildDomeCoral();
}

// ---------------------------------------------------------------------------
// Kelp and sea grass
// ---------------------------------------------------------------------------

/** How far the top of a stalk of kelp swings in the current, at scale 1. */
const KELP_SWAY = 0.45;

/**
 * A frond of kelp: a thin stalk that wanders a little on its way up, with
 * broad blades floating up from it all the way and on every side. It sways in the current,
 * more the higher up, and holds still where it grips the sand.
 */
export function buildKelp(): THREE.BufferGeometry {
  const top = KELP_SIZE.height - 0.1;
  const joints: Vec3[] = [
    [0, -0.3, 0],
    [0.07, 1.4, 0.04],
    [-0.05, 3.1, -0.06],
    [0.06, 4.8, 0.05],
    [-0.04, 6.3, -0.03],
    [0, top - 0.5, 0],
  ];
  /** Where the stalk is at a height. */
  const stalkAt = (y: number): Vec3 => {
    for (let i = 0; i + 1 < joints.length; i++) {
      const [a, b] = [joints[i], joints[i + 1]];
      if (y <= b[1]) {
        const t = (y - a[1]) / (b[1] - a[1]);
        return [a[0] + (b[0] - a[0]) * t, y, a[2] + (b[2] - a[2]) * t];
      }
    }
    return [joints[joints.length - 1][0], y, joints[joints.length - 1][2]];
  };
  const stalk: THREE.BufferGeometry[] = [];
  for (let i = 0; i + 1 < joints.length; i++) stalk.push(limb(joints[i], joints[i + 1], 0.075 - i * 0.009, 0.066 - i * 0.009, 3));
  // The holdfast: a little cone gripping the sand.
  stalk.push(limb([0, -0.3, 0], [0, 0.22, 0], KELP_SIZE.base, 0, 4));

  const blades: THREE.BufferGeometry[] = [];
  const count = 16;
  for (let i = 0; i < count; i++) {
    const y = 0.55 + (i / (count - 1)) * (top - 2.05);
    // Each blade grows a little further round than the last, as leaves do.
    const round = i * 2.4;
    const [x, , z] = stalkAt(y);
    const [outX, outZ] = [Math.cos(round), Math.sin(round)];
    // Blades float: they rise more than they spread, and those near the top are shorter.
    const spread = 0.62 - (i / count) * 0.1;
    const rise = 0.9 - (i / count) * 0.2;
    const half = 0.23 - (i / count) * 0.05;
    const base: Vec3 = [x, y, z];
    const tip: Vec3 = [x + outX * spread, y + rise, z + outZ * spread];
    // Its widest part hangs a little below its midrib, so the two halves catch the light differently.
    const edge = (side: number): Vec3 => [x + outX * spread * 0.42 - outZ * half * side, y + rise * 0.36, z + outZ * spread * 0.42 + outX * half * side];
    blades.push(
      paint(
        twoSided([
          [base, edge(1), tip],
          [base, tip, edge(-1)],
        ]),
        i % 2 === 0 ? KELP.blade : KELP.bladeLight,
      ),
    );
  }
  // The top of the stalk ends in a last blade, pointing up.
  blades.push(
    paint(
      twoSided([
        [
          [0, top - 0.55, 0],
          [0.17, top - 0.22, 0],
          [-0.17, top - 0.22, 0],
        ],
        [
          [-0.17, top - 0.22, 0],
          [0.17, top - 0.22, 0],
          [0, top + 0.1, 0],
        ],
      ]),
      KELP.bladeLight,
    ),
  );
  return swayByHeight(merge([...stalk.map((each) => paint(each, KELP.stalk)), ...blades]), KELP_SWAY);
}

/** How high each blade of a tuft of sea grass stands, and which way it leans. */
const GRASS_BLADES: readonly (readonly [height: number, round: number, lean: number])[] = [
  [0.36, 0.2, 0.16],
  [0.3, 1.3, 0.2],
  [0.33, 2.4, 0.14],
  [0.27, 3.5, 0.21],
  [0.35, 4.5, 0.17],
  [0.29, 5.6, 0.19],
];

/** A tuft of sea grass: a handful of blades that lean apart and wave at their tips. No higher than Milo's knee. */
export function buildSeaGrass(): THREE.BufferGeometry {
  const blades: Triangle[] = [];
  for (const [height, round, lean] of GRASS_BLADES) {
    const [outX, outZ] = [Math.cos(round), Math.sin(round)];
    // A blade is widest at the sand and comes nearly to a point.
    const at = (out: number, y: number, side: number, half: number): Vec3 => [outX * out - outZ * half * side, y, outZ * out + outX * half * side];
    const [footLeft, footRight] = [at(0.03, -0.04, 1, 0.035), at(0.03, -0.04, -1, 0.035)];
    const [tipLeft, tipRight] = [at(lean, height, 1, 0.008), at(lean, height, -1, 0.008)];
    blades.push([footLeft, footRight, tipRight], [footLeft, tipRight, tipLeft]);
  }
  return swayByHeight(normalsUp(paintGradient(twoSided(blades), SEA_GRASS.blade, SEA_GRASS.tip)), 0.08);
}

// ---------------------------------------------------------------------------
// Rocks, shells and starfish
// ---------------------------------------------------------------------------

/**
 * A rock that has lain on the sea bed a long time: a lump one unit across
 * each way, painted in greys that take the instance tint, with sand settled
 * on whatever faces up near its top. The sand keeps its own colour.
 */
export function buildRock(): THREE.BufferGeometry {
  const flat = faceted(lumpy(1, 417, 0.86, 1.12));
  const positions = flat.attributes.position;
  let low = Infinity;
  let high = -Infinity;
  for (let i = 0; i < positions.count; i++) {
    low = Math.min(low, positions.getY(i));
    high = Math.max(high, positions.getY(i));
  }
  const span = high - low;
  const dark = new THREE.Color(TINT_SHADE);
  const light = new THREE.Color(TINT_LIGHT);
  const sand = new THREE.Color(ROCK.sand);
  const colour = new THREE.Color();
  const [a, b, c, normal] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const colors = new Float32Array(positions.count * 3);
  const traits = new Float32Array(positions.count * 2);
  const covered: boolean[] = [];
  for (let i = 0; i + 2 < positions.count; i += 3) {
    a.fromBufferAttribute(positions, i);
    b.fromBufferAttribute(positions, i + 1);
    c.fromBufferAttribute(positions, i + 2);
    const lowest = Math.min(a.y, b.y, c.y);
    const middle = (a.y + b.y + c.y) / 3;
    normal.crossVectors(b.sub(a), c.sub(a)).normalize();
    const sandy = normal.y > 0.5 && (lowest - low) / span > 0.68;
    covered.push(sandy);
    if (sandy) colour.copy(sand);
    else colour.copy(dark).lerp(light, (middle - low) / span);
    for (let k = 0; k < 3; k++) {
      colour.toArray(colors, (i + k) * 3);
      traits[(i + k) * 2] = sandy ? 0 : 1;
    }
  }
  flat.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  flat.setAttribute("traits", new THREE.BufferAttribute(traits, 2));
  return madeOf(madeOf(flat, "rock"), "sand", (corner) => covered[Math.floor(corner / 3)]);
}

/** A pebble: the same kind of lump as a big rock, with a quarter of the corners. It takes the instance tint all over. */
export function buildPebble(): THREE.BufferGeometry {
  return madeOf(paintGradient(faceted(lumpy(0, 523, 0.9, 1.12)), TINT_SHADE, TINT_LIGHT, 1), "rock");
}

/** The outline of a seashell from the lip of its mouth to its point: [how wide, how far along]. Whorls that hardly narrow, with shoulders between them. */
const SHELL_OUTLINE: readonly (readonly [radius: number, along: number])[] = [
  [0.09, 0],
  [0.15, 0.03],
  [0.14, 0.15],
  [0.09, 0.19],
  [0.08, 0.3],
  [0.04, 0.33],
  [0, 0.45],
];

/**
 * A spiral seashell lying on its side in the sand, mouth to one side and
 * point to the other. Its whorls take the instance tint, lighter on the
 * whorls and deeper on the shoulders between them; the lip of its mouth is
 * pale whatever colour the shell is.
 */
export function buildShell(): THREE.BufferGeometry {
  const bands: THREE.BufferGeometry[] = [];
  for (let i = 0; i + 1 < SHELL_OUTLINE.length; i++) {
    const band = turned([SHELL_OUTLINE[i], SHELL_OUTLINE[i + 1]], 5);
    const steep = (SHELL_OUTLINE[i][0] - SHELL_OUTLINE[i + 1][0]) / (SHELL_OUTLINE[i + 1][1] - SHELL_OUTLINE[i][1]) > 0.8;
    if (i === 0) bands.push(paint(band, SHELL.lip));
    else bands.push(paint(band, steep ? TINT_SHADE : TINT_LIGHT, 1));
  }
  // The dark inside of its mouth.
  const inside = paint(
    turned(
      [
        [0, 0.09],
        [SHELL_OUTLINE[0][0], 0],
      ],
      5,
    ),
    TINT_DEEP,
    1,
  );
  // Turned on a lathe it stands on its mouth; laid down, its point dips to the sand.
  const lying = new THREE.Matrix4().makeRotationZ(-Math.PI / 2 - 0.2).setPosition(-0.22, 0.1, 0);
  return merge([...bands, inside]).applyMatrix4(lying);
}

/** A starfish: five plump arms round a raised middle, lying in the sand. It takes the instance tint all over. */
export function buildStarfish(): THREE.BufferGeometry {
  const points: Vec3[] = [[0, 0.08, 0]];
  const faces: [number, number, number][] = [];
  // For each arm: the waist before it, the ridge along it, its tip, and under each the edge that goes down into the sand.
  const WAIST = 1;
  const RIDGE = 2;
  const TIP = 3;
  const WAIST_FOOT = 4;
  const TIP_FOOT = 5;
  const PER_ARM = 5;
  const of = (arm: number, which: number) => 1 + (((arm % 5) + 5) % 5) * PER_ARM + (which - 1);
  for (let arm = 0; arm < 5; arm++) {
    const along = (arm / 5) * TURN;
    const between = along - TURN / 10;
    const ring = (round: number, out: number, y: number): Vec3 => [Math.cos(round) * out, y, Math.sin(round) * out];
    points.push(ring(between, 0.12, 0.03), ring(along, 0.19, 0.06), ring(along, 0.32, 0.015), ring(between, 0.135, -0.03), ring(along, 0.34, -0.03));
  }
  for (let arm = 0; arm < 5; arm++) {
    const next = arm + 1;
    // The top of the arm, from the middle out to the tip, on both sides of its ridge.
    faces.push([0, of(arm, RIDGE), of(arm, WAIST)], [0, of(next, WAIST), of(arm, RIDGE)], [of(arm, RIDGE), of(arm, TIP), of(arm, WAIST)], [of(arm, RIDGE), of(next, WAIST), of(arm, TIP)]);
    // Its edge, down into the sand.
    faces.push(
      [of(arm, WAIST), of(arm, TIP), of(arm, TIP_FOOT)],
      [of(arm, WAIST), of(arm, TIP_FOOT), of(arm, WAIST_FOOT)],
      [of(arm, TIP), of(next, WAIST), of(next, WAIST_FOOT)],
      [of(arm, TIP), of(next, WAIST_FOOT), of(arm, TIP_FOOT)],
    );
  }
  return paintGradient(shell(points, faces), TINT_MID, TINT_LIGHT, 1);
}

// ---------------------------------------------------------------------------
// Jellyfish
// ---------------------------------------------------------------------------

/** How far the tips of a jellyfish's tentacles trail in the current, at scale 1. */
const JELLY_SWAY = 0.2;
const JELLY_DEPTH = 1.4;

/**
 * A jellyfish: a round bell, deeper in colour underneath, with six ribbons
 * trailing below it. All of it takes the instance tint. The bell keeps its
 * shape; the ribbons trail in the current, their tips the most.
 */
export function buildJelly(): THREE.BufferGeometry {
  const bell = paintGradient(
    turned(
      [
        [0.56, 0],
        [0.6, 0.1],
        [0.52, 0.32],
        [0.32, 0.5],
        [0, 0.58],
      ],
      8,
    ),
    TINT_PALE,
    TINT_LIGHT,
    1,
  );
  const under = paintGradient(
    turned(
      [
        [0, -0.14],
        [0.56, 0],
      ],
      8,
    ),
    TINT_SHADE,
    TINT_MID,
    1,
  );
  const ribbons: Triangle[] = [];
  for (let i = 0; i < 6; i++) {
    const round = (i / 6) * TURN + 0.3;
    const [outX, outZ] = [Math.cos(round), Math.sin(round)];
    const rows: [Vec3, Vec3][] = [0, 1, 2, 3].map((step) => {
      const y = -0.04 - (step / 3) * (JELLY_DEPTH - 0.04);
      // Each ribbon wanders in and out on its way down, and narrows.
      const out = 0.34 + (step % 2 === 0 ? 0 : i % 2 === 0 ? 0.06 : -0.05);
      const half = 0.045 - step * 0.009;
      return [
        [outX * out - outZ * half, y, outZ * out + outX * half],
        [outX * out + outZ * half, y, outZ * out - outX * half],
      ];
    });
    for (let step = 0; step + 1 < rows.length; step++) {
      ribbons.push([rows[step][0], rows[step + 1][0], rows[step + 1][1]], [rows[step][0], rows[step + 1][1], rows[step][1]]);
    }
  }
  const trailing = paintGradient(twoSided(ribbons, "each"), TINT_LIGHT, TINT_MID, 1);
  const traits = trailing.attributes.traits;
  const positions = trailing.attributes.position;
  for (let i = 0; i < positions.count; i++) {
    const down = Math.max(0, -positions.getY(i) - 0.04) / (JELLY_DEPTH - 0.04);
    traits.setY(i, down * down * JELLY_SWAY);
  }
  return merge([bell, under, trailing]);
}
