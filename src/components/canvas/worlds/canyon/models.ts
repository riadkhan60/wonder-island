/**
 * Everything that grows and lies scattered over Turbo Canyon, as painted
 * geometries: the tall cacti with their arms, the round ones and the prickly
 * pears, the flowers some of them wear, boulders and pebbles, tufts of dry
 * grass, the date palms of the oasis and the crags along the canyon's walls.
 * Nothing here knows about React; the components beside this file put the
 * models into the world.
 */
import * as THREE from "three";
import { CACTUS_SIZE, CRAG_SIZE, PALM_SIZE, type CactusKind } from "@/game/world/canyon/scenery";
import { at, ball, cylinder, faceted, madeOf, merge, normalsUp, paint, paintFaces, paintGradient, part, sheet, swayByHeight, twoSided, type Triangle, type Vec3 } from "../../lib/geometry";
import { CACTUS, PALM, STRATA } from "./palette";

const UP = new THREE.Vector3(0, 1, 0);
const ONE = new THREE.Vector3(1, 1, 1);
const TURN = Math.PI * 2;

/**
 * Things that take their colour from the instance tint are painted in greys:
 * near white where the colour shows fully, darker where it is in its own
 * shade.
 */
const TINT_LIGHT = "#f4f4f4";
const TINT_SHADE = "#c8c8c8";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** A steady wobble between -1 and 1 for a point on a model: the same every time the model is built. */
function wobble(x: number, y: number, z: number, seed: number): number {
  return Math.sin(x * 3.1 + seed) * Math.cos(z * 2.7 - seed * 0.7) * 0.6 + Math.sin(y * 4.3 + x * 1.9 + seed * 1.3) * 0.4;
}

/** A solid shape from its triangles, each seen from the side its corners go round anticlockwise, with flat faces. */
export function solid(triangles: readonly Triangle[]): THREE.BufferGeometry {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(triangles.flat(2), 3));
  geometry.computeVertexNormals();
  return geometry;
}

/**
 * The faces of a rock built in level layers: rings of corners one above the
 * other, each with as many corners as the next and going round the same way
 * (from +x towards +z), walled in from ring to ring, with a flat top on the
 * highest and, if asked for, a flat underside on the lowest.
 */
export function stacked(rings: readonly (readonly Vec3[])[], underside = false): Triangle[] {
  const sides = rings[0].length;
  const triangles: Triangle[] = [];
  for (let level = 0; level + 1 < rings.length; level++) {
    for (let side = 0; side < sides; side++) {
      const a = rings[level][side];
      const b = rings[level][(side + 1) % sides];
      const c = rings[level + 1][(side + 1) % sides];
      const d = rings[level + 1][side];
      triangles.push([a, c, b], [a, d, c]);
    }
  }
  const middleOf = (ring: readonly Vec3[]): Vec3 => [0, 1, 2].map((axis) => ring.reduce((sum, corner) => sum + corner[axis], 0) / sides) as Vec3;
  const top = rings[rings.length - 1];
  const crown = middleOf(top);
  for (let side = 0; side < sides; side++) triangles.push([top[(side + 1) % sides], top[side], crown]);
  if (underside) {
    const sole = middleOf(rings[0]);
    for (let side = 0; side < sides; side++) triangles.push([rings[0][side], rings[0][(side + 1) % sides], sole]);
  }
  return triangles;
}

/**
 * Which rock a face is of, by how high its middle is: `floors` are the
 * heights at which one layer gives way to the next, from the lowest up, and
 * there is one more rock than there are floors.
 */
export function rockAt(floors: readonly number[], rocks: readonly string[]): (middle: THREE.Vector3) => string {
  return (middle) => {
    let layer = 0;
    while (layer < floors.length && middle.y >= floors[layer] - 1e-6) layer++;
    return rocks[layer];
  };
}

/** Paints each flat face of a shape in one grey that takes the instance's colour, chosen by where the middle of the face is. */
function paintGreys(geometry: THREE.BufferGeometry, greyAt: (middle: THREE.Vector3) => THREE.Color): THREE.BufferGeometry {
  const positions = geometry.attributes.position;
  const colors = new Float32Array(positions.count * 3);
  const traits = new Float32Array(positions.count * 2);
  const middle = new THREE.Vector3();
  const corner = new THREE.Vector3();
  for (let i = 0; i < positions.count; i += 3) {
    middle.set(0, 0, 0);
    for (let k = 0; k < 3; k++) middle.add(corner.fromBufferAttribute(positions, i + k));
    const grey = greyAt(middle.divideScalar(3));
    for (let k = 0; k < 3; k++) {
      grey.toArray(colors, (i + k) * 3);
      traits[(i + k) * 2] = 1;
    }
  }
  geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  geometry.setAttribute("traits", new THREE.BufferAttribute(traits, 2));
  return geometry;
}

/** A leaf or a petal: a long thin diamond from `base` out along `direction`, seen from both sides. */
function leaf(base: Vec3, direction: THREE.Vector3, length: number, width: number): Triangle[] {
  const out = direction.clone().normalize();
  const side = new THREE.Vector3().crossVectors(out, UP);
  if (side.lengthSq() < 1e-8) side.set(1, 0, 0);
  side.normalize().multiplyScalar(width);
  const point = (share: number, sideways: number): Vec3 => [
    base[0] + out.x * length * share + side.x * sideways,
    base[1] + out.y * length * share + side.y * sideways,
    base[2] + out.z * length * share + side.z * sideways,
  ];
  const tip = point(1, 0);
  return [
    [base, point(0.4, 1), tip],
    [base, tip, point(0.4, -1)],
  ];
}

// ---------------------------------------------------------------------------
// The tall cacti and the round ones: ribbed limbs
// ---------------------------------------------------------------------------

/** One ring of a limb of a cactus: where its middle is, how thick the limb is there, and which way it is growing. */
interface Ring {
  p: Vec3;
  r: number;
  t: Vec3;
}

/** How far out the bottom of the furrow between two ribs is, as a share of how far out the ridges are. */
const FURROW = 0.84;

const ridgeGrey = new THREE.Color(TINT_LIGHT);
const furrowGrey = new THREE.Color(TINT_SHADE);
const tipGrey = ridgeGrey.clone().lerp(furrowGrey, 0.5);

/**
 * A ribbed limb of a cactus: a skin over a row of rings from its foot to its
 * tip, where it closes in a point. Ridges and furrows take turns round it,
 * the ridges painted light and the furrows in shade, all in greys that take
 * the cactus's own green. `across` is a direction square to the way the limb
 * grows at every ring. The foot is left open: it is in the sand, or inside
 * the trunk.
 */
function limb(rings: readonly Ring[], tip: Vec3, ribs: number, across: Vec3): THREE.BufferGeometry {
  const around = ribs * 2;
  const positions: number[] = [];
  const colors: number[] = [];
  const u = new THREE.Vector3(...across).normalize();
  const grows = new THREE.Vector3();
  const v = new THREE.Vector3();
  for (const ring of rings) {
    v.crossVectors(grows.set(...ring.t).normalize(), u);
    for (let j = 0; j < around; j++) {
      const angle = (j / around) * TURN;
      const ridge = j % 2 === 0;
      const far = ring.r * (ridge ? 1 : FURROW);
      const cos = Math.cos(angle) * far;
      const sin = Math.sin(angle) * far;
      positions.push(ring.p[0] + u.x * cos + v.x * sin, ring.p[1] + u.y * cos + v.y * sin, ring.p[2] + u.z * cos + v.z * sin);
      colors.push(...(ridge ? ridgeGrey : furrowGrey).toArray());
    }
  }
  positions.push(...tip);
  colors.push(...tipGrey.toArray());
  const indices: number[] = [];
  for (let i = 0; i < rings.length - 1; i++) {
    for (let j = 0; j < around; j++) {
      const a = i * around + j;
      const b = i * around + ((j + 1) % around);
      const c = (i + 1) * around + ((j + 1) % around);
      const d = (i + 1) * around + j;
      indices.push(a, b, c, a, c, d);
    }
  }
  const last = (rings.length - 1) * around;
  const point = rings.length * around;
  for (let j = 0; j < around; j++) indices.push(last + j, last + ((j + 1) % around), point);
  const count = positions.length / 3;
  const traits = new Float32Array(count * 2);
  for (let i = 0; i < count; i++) traits[i * 2] = 1;
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geometry.setAttribute("traits", new THREE.BufferAttribute(traits, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

/** An upright limb through rings of [height, thickness], closing at `top`. */
function column(rings: readonly (readonly [height: number, thick: number])[], top: number, ribs: number): THREE.BufferGeometry {
  return limb(
    rings.map(([y, r]) => ({ p: [0, y, 0], r, t: [0, 1, 0] })),
    [0, top, 0],
    ribs,
    [1, 0, 0],
  );
}

const TRUNK_RIBS = 6;
const ARM_RIBS = 4;

/** The trunk of a tall cactus: straight up from under the sand, swelling a little on the way, to a domed top. */
function saguaroTrunk(): THREE.BufferGeometry {
  const { trunk, height } = CACTUS_SIZE.saguaro;
  const dome = trunk * 0.95;
  const shoulder = height - dome;
  return column(
    [
      [-0.3, trunk * 0.92],
      [0.2, trunk],
      [1.6, trunk * 1.05],
      [3, trunk * 1.02],
      [shoulder, dome],
      [shoulder + dome * Math.sin(0.7), dome * Math.cos(0.7)],
      [shoulder + dome * Math.sin(1.2), dome * Math.cos(1.2)],
    ],
    height,
    TRUNK_RIBS,
  );
}

/** One arm of a tall cactus: which way it points, how high it leaves the trunk, how far out it turns upwards, how high it ends and how thick it is. */
interface ArmSpec {
  angle: number;
  from: number;
  out: number;
  top: number;
  thick: number;
}

/** The arms a tall cactus can have, in the order it grows them: each begins above a kart and its driver, and ends below the top of the trunk. */
const ARMS: readonly ArmSpec[] = [
  { angle: 0.4, from: 2, out: 0.93, top: 3.3, thick: 0.2 },
  { angle: 3.75, from: 2.5, out: 0.8, top: 3.7, thick: 0.19 },
  { angle: 2.1, from: 1.72, out: 0.88, top: 2.9, thick: 0.18 },
];

/** The most arms a tall cactus can have. */
export const MOST_ARMS = ARMS.length;

/** How tight the bend is where an arm turns upwards. */
const ELBOW = 0.3;

function saguaroArm({ angle, from, out, top, thick }: ArmSpec): THREE.BufferGeometry {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  // A point on the middle line of the arm: so far from the middle of the trunk, and so high.
  const point = (far: number, y: number): Vec3 => [cos * far, y, sin * far];
  const outward: Vec3 = [cos, 0, sin];
  const slanting: Vec3 = [cos, 1, sin];
  const upward: Vec3 = [0, 1, 0];
  const half = ELBOW * (1 - Math.SQRT1_2);
  // Where the arm stands straight up: from the top of its elbow to where its tip begins to close.
  const straight = [from + ELBOW, top - thick] as const;
  return limb(
    [
      { p: point(0.12, from), r: thick * 0.95, t: outward },
      { p: point(out - ELBOW, from), r: thick, t: outward },
      { p: point(out - half, from + half), r: thick, t: slanting },
      { p: point(out, straight[0]), r: thick, t: upward },
      { p: point(out, (straight[0] + straight[1]) / 2), r: thick * 1.04, t: upward },
      { p: point(out, straight[1]), r: thick, t: upward },
      { p: point(out, top - thick * (1 - Math.sin(0.9))), r: thick * Math.cos(0.9), t: upward },
    ],
    point(out, top),
    ARM_RIBS,
    [-sin, 0, cos],
  );
}

/** A tall cactus with none, one, two or three arms: ribbed, and green in whatever green its instance gives it. */
export function buildSaguaro(arms: number): THREE.BufferGeometry {
  return merge([saguaroTrunk(), ...ARMS.slice(0, arms).map(saguaroArm)]);
}

/** A round cactus no higher than Milo's chest: a fat ribbed ball. */
export function buildBarrelCactus(): THREE.BufferGeometry {
  const { reach, height } = CACTUS_SIZE.barrel;
  return column(
    [
      [-0.2, reach * 0.7],
      [0.1, reach * 0.9],
      [0.38, reach * 0.98],
      [0.62, reach * 0.88],
      [0.8, reach * 0.58],
    ],
    height,
    9,
  );
}

// ---------------------------------------------------------------------------
// The prickly pears: flat pads growing out of one another
// ---------------------------------------------------------------------------

/** How many corners the rim of a pad has, and how thick a pad is through its middle. */
const PAD_RIM = 10;
const PAD_THICK = 0.09;
/** How deep the pads that grow from the sand go into it. */
const PAD_SINK = 0.12;

/**
 * A point on the rim of a pad standing on its foot at the origin, in the XY
 * plane: `round` is how far round the rim it is, from the foot (0) up the
 * right side to the top (half a turn) and back down the left. A pad is
 * widest above its middle.
 */
function rimPoint(tall: number, wide: number, round: number): THREE.Vector3 {
  const up = (1 - Math.cos(round)) / 2;
  return new THREE.Vector3((wide / 2) * Math.sin(round) * (0.8 + 0.4 * up), tall * up, 0);
}

/** The middle of a pad, where it is thickest. */
const padMiddle = (tall: number) => new THREE.Vector3(0, tall * 0.52, 0);

/**
 * One pad, standing on its foot at the origin and facing +z: a thin lens with
 * a rim of `PAD_RIM` corners. Its two faces have their own corners along the
 * rim, so each face is smooth and the rim between them is a crisp edge.
 */
function padShape(tall: number, wide: number): THREE.BufferGeometry {
  const positions: number[] = [];
  const indices: number[] = [];
  const middle = padMiddle(tall);
  for (const facing of [1, -1]) {
    const first = positions.length / 3;
    for (let k = 0; k < PAD_RIM; k++) positions.push(...rimPoint(tall, wide, (k / PAD_RIM) * TURN).toArray());
    positions.push(middle.x, middle.y, (facing * PAD_THICK) / 2);
    for (let k = 0; k < PAD_RIM; k++) {
      const next = (k + 1) % PAD_RIM;
      if (facing > 0) indices.push(first + k, first + next, first + PAD_RIM);
      else indices.push(first + next, first + k, first + PAD_RIM);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

/**
 * One pad of a prickly pear: how tall and wide it is, where it grows from
 * (the sand at `foot`, or another pad's rim, so far round it), the way it
 * leans over in its own plane (`toward`, as an angle round the clump from +x
 * towards +z) and how far (`lean`), and how far it tips over on its face.
 * The side of a pad's rim it leans towards is the first half of the way
 * round it.
 */
interface PadSpec {
  tall: number;
  wide: number;
  foot?: readonly [x: number, z: number];
  on?: readonly [pad: number, round: number];
  toward: number;
  lean: number;
  tilt: number;
}

const PADS: readonly PadSpec[] = [
  // Three pads grow from the sand: one nearly upright, two leaning out to either side...
  { tall: 0.74, wide: 0.54, foot: [0.05, 0.02], toward: 0.5, lean: 0.12, tilt: 0.06 },
  { tall: 0.62, wide: 0.5, foot: [-0.2, 0.14], toward: 2.5, lean: 0.32, tilt: -0.08 },
  { tall: 0.6, wide: 0.48, foot: [0.1, -0.22], toward: 4.9, lean: 0.36, tilt: 0.1 },
  // ...smaller ones grow from their rims...
  { tall: 0.52, wide: 0.42, on: [0, Math.PI * 0.95], toward: 5.6, lean: 0.25, tilt: -0.05 },
  { tall: 0.46, wide: 0.38, on: [1, Math.PI * 0.86], toward: 2.9, lean: 0.62, tilt: 0.06 },
  { tall: 0.44, wide: 0.36, on: [2, Math.PI * 0.88], toward: 4.4, lean: 0.62, tilt: -0.06 },
  { tall: 0.4, wide: 0.34, on: [0, Math.PI * 1.25], toward: 3.6, lean: 0.5, tilt: 0.1 },
  // ...and the smallest from the top of one of those.
  { tall: 0.4, wide: 0.32, on: [3, Math.PI * 1.05], toward: 0.3, lean: 0.2, tilt: 0.08 },
];

/** Where the fruit grows: on which pad, and how far round its rim. */
const FRUIT: readonly (readonly [pad: number, round: number])[] = [
  [3, Math.PI * 0.62],
  [4, Math.PI * 0.9],
  [5, Math.PI * 1.1],
  [7, Math.PI * 1.4],
];
const FRUIT_SIZE = 0.065;

/** How far in from the very top of the highest pad a flower sits, as a share of the way to the pad's middle. */
const FLOWER_IN = 0.06;

/**
 * The pads of a prickly pear, each where it grows, and what the whole clump
 * must be scaled by to stand exactly as tall as the scenery says; with the
 * top of the highest pad, where a flower sits, already at that scale.
 */
const PEAR = (() => {
  const pads: { spec: PadSpec; matrix: THREE.Matrix4 }[] = [];
  let top = new THREE.Vector3(0, -Infinity, 0);
  let flower = top;
  for (const spec of PADS) {
    const foot = new THREE.Vector3();
    if (spec.on) {
      const parent = pads[spec.on[0]];
      // A little way in from the rim, so the two pads join.
      foot.copy(rimPoint(parent.spec.tall, parent.spec.wide, spec.on[1]).lerp(padMiddle(parent.spec.tall), 0.15)).applyMatrix4(parent.matrix);
    } else if (spec.foot) {
      foot.set(spec.foot[0], -PAD_SINK, spec.foot[1]);
    }
    // Turned to lean the way it should, tipped over on its face, and leant over in its own plane: in that order from the outside in.
    const matrix = new THREE.Matrix4().compose(foot, new THREE.Quaternion().setFromEuler(new THREE.Euler(spec.tilt, -spec.toward, -spec.lean, "YXZ")), ONE);
    pads.push({ spec, matrix });
    for (let k = 0; k < PAD_RIM; k++) {
      const corner = rimPoint(spec.tall, spec.wide, (k / PAD_RIM) * TURN);
      const placed = corner.clone().applyMatrix4(matrix);
      if (placed.y <= top.y) continue;
      top = placed;
      flower = corner.lerp(padMiddle(spec.tall), FLOWER_IN).applyMatrix4(matrix);
    }
  }
  const scale = CACTUS_SIZE.prickly.height / top.y;
  return { pads, scale, flower: flower.multiplyScalar(scale).toArray() as Vec3 };
})();

/** A prickly pear: a clump of flat green pads growing out of one another, with red fruit along the rims of the upper ones. */
export function buildPricklyPear(): THREE.BufferGeometry {
  const parts = PEAR.pads.map(({ spec, matrix }) => paintGradient(padShape(spec.tall, spec.wide).applyMatrix4(matrix), TINT_SHADE, TINT_LIGHT, 1));
  for (const [pad, round] of FRUIT) {
    const { spec, matrix } = PEAR.pads[pad];
    parts.push(part(ball(FRUIT_SIZE, 0), CACTUS.fruit, { p: rimPoint(spec.tall, spec.wide, round).applyMatrix4(matrix).toArray() as Vec3 }));
  }
  return at(merge(parts), { s: PEAR.scale });
}

// ---------------------------------------------------------------------------
// The flowers on the cacti
// ---------------------------------------------------------------------------

/**
 * Where the flower of each kind of cactus sits, for a cactus of scale one
 * that has not been turned: on top of the tall one's trunk, in the middle of
 * the round one's crown, and at the top of the highest pad of a prickly pear.
 */
export const CACTUS_TOP: Record<CactusKind, Vec3> = {
  saguaro: [0, CACTUS_SIZE.saguaro.height, 0],
  barrel: [0, CACTUS_SIZE.barrel.height, 0],
  prickly: PEAR.flower,
};

/** A cactus flower: six petals lying open and six shorter ones standing up between them, white to take the flower's colour, round a middle of its own. */
export function buildCactusFlower(): THREE.BufferGeometry {
  const petals: Triangle[] = [];
  for (let i = 0; i < 12; i++) {
    const inner = i % 2 === 1;
    const angle = (i / 12) * TURN;
    const direction = new THREE.Vector3(Math.cos(angle), inner ? 1.1 : 0.45, Math.sin(angle));
    petals.push(...leaf([Math.cos(angle) * 0.02, -0.02, Math.sin(angle) * 0.02], direction, inner ? 0.16 : 0.24, inner ? 0.05 : 0.07));
  }
  return merge([madeOf(paint(twoSided(petals), "#ffffff", 1), "petal"), part(ball(0.055, 0), CACTUS.flowerEye, { p: [0, 0.06, 0] })]);
}

// ---------------------------------------------------------------------------
// Boulders, pebbles and dry grass
// ---------------------------------------------------------------------------

/** How high up a stone its table of a top begins, and how flat the table is, before the stone is brought to size. */
const TABLE = { from: 0.62, flat: 0.2 } as const;
/** How high one layer of a boulder's sandstone is, and how much darker every other layer is. */
const STONE_LAYER = { high: 0.3, dark: 0.9 } as const;

const stoneLight = new THREE.Color(TINT_LIGHT);
const stoneShade = new THREE.Color(TINT_SHADE);
const stoneGrey = new THREE.Color();

/**
 * A block of sandstone in flat faces, exactly one across at its widest and
 * one high above its middle, with a table of a top; as much of it again is
 * below its middle, to sink into the sand. It is painted in greys, lighter
 * towards the top and a little darker in every other layer, and takes each
 * stone's own red.
 */
function stone(detail: number, seed: number): THREE.BufferGeometry {
  const rough = ball(1, detail);
  const positions = rough.attributes.position;
  const point = new THREE.Vector3();
  let wide = 0;
  let top = 0;
  for (let i = 0; i < positions.count; i++) {
    point.fromBufferAttribute(positions, i);
    point.multiplyScalar(1 + 0.1 * wobble(point.x, point.y, point.z, seed));
    if (point.y > TABLE.from) point.y = TABLE.from + (point.y - TABLE.from) * TABLE.flat;
    positions.setXYZ(i, point.x, point.y, point.z);
    wide = Math.max(wide, Math.hypot(point.x, point.z));
    top = Math.max(top, point.y);
  }
  const block = faceted(at(rough, { s: [1 / wide, 1 / top, 1 / wide] }));
  const grey = (middle: THREE.Vector3) => {
    const up = THREE.MathUtils.clamp((middle.y + 0.2) / 1.1, 0, 1);
    const layer = Math.floor((middle.y + 2) / STONE_LAYER.high) % 2 === 0 ? 1 : STONE_LAYER.dark;
    return stoneGrey.copy(stoneShade).lerp(stoneLight, up).multiplyScalar(layer);
  };
  return madeOf(paintGreys(block, grey), "rock");
}

/** A boulder: big enough to stop a kart. */
export function buildRock(): THREE.BufferGeometry {
  return stone(1, 1.7);
}

/** A pebble: the same stone in a handful of faces, for the many small ones that only lie about. */
export function buildPebble(): THREE.BufferGeometry {
  return stone(0, 4.1);
}

/** A tuft of dry grass that leans in the breeze. Painted in greys; the instance tint gives the straw its colour. */
export function buildTuft(): THREE.BufferGeometry {
  const blade = (lean: number, turn: number, height: number) => {
    const geometry = new THREE.ConeGeometry(0.05, height, 3, 1, true).deleteAttribute("uv");
    at(geometry, { p: [0, height / 2, 0] });
    // Each blade leans out its own way.
    at(at(geometry, { r: [lean, 0, 0] }), { r: [0, turn, 0] });
    return madeOf(paintGradient(normalsUp(geometry), "#cfcfcf", "#ffffff", 1), "blade");
  };
  return swayByHeight(merge([blade(0.3, 0, 0.74), blade(0.5, 1.1, 0.56), blade(0.4, 2.3, 0.68), blade(0.58, 3.4, 0.5), blade(0.26, 4.4, 0.62), blade(0.46, 5.4, 0.58)]), 0.09);
}

// ---------------------------------------------------------------------------
// The date palms of the oasis
// ---------------------------------------------------------------------------

const PALM_SWAY = 0.11;
/** How far the top of a palm's trunk stands to the side of its foot (towards +x). */
const PALM_LEAN = 0.4;
/** How high above the sand the foot of a palm's trunk ends. */
const PALM_FOOT = 0.24;
/** How long the leaves that hang are; the ones that stand up between them are shorter. */
const FROND = { long: 2.05, wide: 0.84 } as const;

/**
 * One palm leaf. It grows from the origin along +x, arches up and droops at
 * the tip, and is folded a little along its middle.
 */
function frond(length: number, width: number, lift: number, droop: number): THREE.BufferGeometry {
  const segments = 4;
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

/** The crown of a palm round the origin: long leaves that hang, and shorter ones that stand up between them, with the heart they grow from. */
function palmCrown(): THREE.BufferGeometry {
  const leaves = 11;
  const parts: THREE.BufferGeometry[] = [paint(at(ball(0.3, 0), { s: [1, 0.8, 1] }), PALM.leafShade)];
  for (let i = 0; i < leaves; i++) {
    const standing = i % 2 === 1;
    const one = standing ? frond(FROND.long * 0.75, FROND.wide * 0.9, 1.3, 0.15) : frond(FROND.long, FROND.wide, 0.5, 1);
    at(one, { r: [0, (i / leaves) * TURN + 0.3, 0] });
    parts.push(paintGradient(one, PALM.leafShade, PALM.leaf));
  }
  return merge(parts);
}

/**
 * A date palm: a ringed trunk that bends a little towards +x as it rises,
 * under a crown of long leaves, with bunches of orange dates hanging below
 * them. It stays upright near the ground, where a kart can bump into it.
 */
export function buildPalm(): THREE.BufferGeometry {
  const crown = palmCrown();
  crown.computeBoundingBox();
  // The trunk is as tall as leaves the highest leaf at the height the scenery says.
  const height = PALM_SIZE.height - crown.boundingBox!.max.y;
  const bend = (y: number) => PALM_LEAN * Math.max(0, y / height) ** 2;
  const rings = 9;
  // Where one ring of the trunk ends and the next begins: a short foot that goes down into the sand, and even rings above it.
  const joint = (i: number) => (i === 0 ? -0.3 : PALM_FOOT + ((i - 1) / (rings - 1)) * (height - PALM_FOOT));
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < rings; i++) {
    const y0 = joint(i);
    const y1 = joint(i + 1);
    const x0 = bend(y0);
    const x1 = bend(y1);
    const radius = PALM_SIZE.trunk * 0.96 * (1 - 0.42 * (i / rings));
    // Each ring is a little cup, wider at its top than the foot of the next.
    const ring = cylinder(radius * 1.08, radius * 0.9, Math.hypot(x1 - x0, y1 - y0) + 0.02, 7);
    at(ring, { p: [(x0 + x1) / 2, (y0 + y1) / 2, 0], r: [0, 0, -Math.atan2(x1 - x0, y1 - y0)] });
    parts.push(paintGradient(ring, PALM.trunkDark, PALM.trunk));
  }
  for (let i = 0; i < 3; i++) {
    const angle = (i / 3) * TURN + 0.9;
    parts.push(part(ball(0.14, 0), PALM.dates, { p: [PALM_LEAN + Math.cos(angle) * 0.34, height - 0.4, Math.sin(angle) * 0.34], s: [1, 1.4, 1] }));
  }
  parts.push(at(crown, { p: [PALM_LEAN, height, 0] }));
  return swayByHeight(merge(parts), PALM_SWAY);
}

// ---------------------------------------------------------------------------
// The crags on the canyon's walls
// ---------------------------------------------------------------------------

/**
 * The levels of a crag, from under the ground to its top: how high each is
 * and how wide the crag is there. Where two levels are close together the
 * crag steps in, in a ledge that catches the light.
 */
const CRAG_LEVELS: readonly (readonly [height: number, wide: number])[] = [
  [-0.75, 1],
  [0, 0.97],
  [0.5, 0.9],
  [0.54, 0.74],
  [1, 0.7],
  [1.04, 0.55],
  [1.32, 0.52],
  [1.6, 0.5],
  [1.64, 0.34],
  [2.06, 0.3],
  [CRAG_SIZE.height, 0.16],
];

/** The rock of each layer, from one level to the next, and of the flat top. A ledge is the top of the layer under it. */
const CRAG_LAYERS: readonly string[] = [
  STRATA.rockDark,
  STRATA.rock,
  STRATA.rock,
  STRATA.rockDark,
  STRATA.rockDark,
  STRATA.pale,
  STRATA.rock,
  STRATA.rock,
  STRATA.rockDark,
  STRATA.rock,
  STRATA.rock,
];

/** How far out each of a crag's edges stands, as a share of how wide the crag is at that level: no two sides alike. */
const CRAG_EDGES = [1, 0.86, 0.97, 0.8, 0.94, 1, 0.84, 0.92] as const;
/** How far round each level is turned from the one below. */
const CRAG_TWIST = 0.13;

/**
 * A crag: a pinnacle of the banks' own red rock in level layers, stepping in
 * as it rises, with one pale layer of sandstone. One across at its foot and
 * `CRAG_SIZE.height` tall; it goes well down into the ground, for the bank
 * falls away under it.
 */
export function buildCrag(): THREE.BufferGeometry {
  const sides = CRAG_EDGES.length;
  const rings = CRAG_LEVELS.map(([y, wide], level) =>
    CRAG_EDGES.map((edge, side): Vec3 => {
      const angle = (side / sides) * TURN + level * CRAG_TWIST;
      const far = wide * CRAG_SIZE.reach * edge;
      return [Math.cos(angle) * far, y, Math.sin(angle) * far];
    }),
  );
  // Each face is of the layer its middle lies in; the flat top is above them all.
  const floors = CRAG_LEVELS.slice(1).map(([y]) => y);
  return paintFaces(solid(stacked(rings)), rockAt(floors, CRAG_LAYERS));
}
