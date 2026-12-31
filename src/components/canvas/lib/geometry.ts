/**
 * A tiny modelling kit. Every model in the game is built from a handful of
 * primitives, painted with vertex colours and merged into one geometry, so a
 * whole character part or prop costs a single draw call and no textures.
 */
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries, mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import { SURFACE_ROOM, surfaceOf, SURFACES, type Surface } from "./surfaces";

export type Vec3 = [number, number, number];

export interface Transform {
  /** Position. */
  p?: Vec3;
  /** Euler rotation (XYZ order), in radians. */
  r?: Vec3;
  /** Uniform or per-axis scale. */
  s?: number | Vec3;
}

const matrix = new THREE.Matrix4();
const position = new THREE.Vector3();
const quaternion = new THREE.Quaternion();
const euler = new THREE.Euler();
const scale = new THREE.Vector3();
const colorA = new THREE.Color();
const colorB = new THREE.Color();

function clean(geometry: THREE.BufferGeometry): THREE.BufferGeometry {
  geometry.deleteAttribute("uv");
  return geometry;
}

/** Moves, turns and scales a geometry in place. */
export function at(geometry: THREE.BufferGeometry, { p, r, s }: Transform): THREE.BufferGeometry {
  position.set(p?.[0] ?? 0, p?.[1] ?? 0, p?.[2] ?? 0);
  euler.set(r?.[0] ?? 0, r?.[1] ?? 0, r?.[2] ?? 0);
  quaternion.setFromEuler(euler);
  if (typeof s === "number") scale.setScalar(s);
  else scale.set(s?.[0] ?? 1, s?.[1] ?? 1, s?.[2] ?? 1);
  geometry.applyMatrix4(matrix.compose(position, quaternion, scale));
  return geometry;
}

// ---------------------------------------------------------------------------
// Primitives (all without UVs; all smooth unless made `faceted`)
// ---------------------------------------------------------------------------

/** The corners of a ball a metre in radius, and the triangles that share them, for each detail asked for so far. */
const roundBalls = new Map<number, { corners: Float32Array; triangles: THREE.BufferAttribute }>();

/** The corners and triangles of a ball a metre in radius: worked out once for each detail, as models are made of a great many balls. */
function roundBall(detail: number) {
  const made = roundBalls.get(detail);
  if (made) return made;
  const raw = clean(new THREE.IcosahedronGeometry(1, detail));
  raw.deleteAttribute("normal");
  const joined = mergeVertices(raw, 1e-4);
  const ball = { corners: joined.attributes.position.array as Float32Array, triangles: joined.index! };
  roundBalls.set(detail, ball);
  return ball;
}

/** A round ball with evenly sized triangles. Detail 0 = 20 faces, 1 = 80, 2 = 180, 3 = 320. */
export function ball(radius = 1, detail = 2): THREE.BufferGeometry {
  const { corners, triangles } = roundBall(detail);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(corners.map((value) => value * radius), 3));
  // Exact sphere normals, so scaled balls still shade like soft blobs.
  geometry.setAttribute("normal", new THREE.BufferAttribute(corners.slice(), 3));
  geometry.setIndex(triangles.clone());
  return geometry;
}

/** Top half of a ball (a dome), closed at the bottom. */
export function dome(radius = 1, widthSegments = 12, heightSegments = 5): THREE.BufferGeometry {
  const top = clean(new THREE.SphereGeometry(radius, widthSegments, heightSegments, 0, Math.PI * 2, 0, Math.PI / 2));
  const base = clean(new THREE.CircleGeometry(radius, widthSegments));
  base.rotateX(Math.PI / 2);
  return mergeGeometries([top, base], false)!;
}

export function cylinder(
  radiusTop: number,
  radiusBottom: number,
  height: number,
  radialSegments = 10,
  open = false,
): THREE.BufferGeometry {
  return clean(new THREE.CylinderGeometry(radiusTop, radiusBottom, height, radialSegments, 1, open));
}

export function cone(radius: number, height: number, radialSegments = 10): THREE.BufferGeometry {
  return clean(new THREE.ConeGeometry(radius, height, radialSegments, 1));
}

/** A pill: `length` is the straight middle part, so the total height is length + 2 * radius. */
export function capsule(radius: number, length: number, radialSegments = 10, capSegments = 4): THREE.BufferGeometry {
  return clean(new THREE.CapsuleGeometry(radius, length, capSegments, radialSegments, 1));
}

export function torus(
  radius: number,
  tube: number,
  tubularSegments = 16,
  radialSegments = 6,
  arc = Math.PI * 2,
): THREE.BufferGeometry {
  return clean(new THREE.TorusGeometry(radius, tube, radialSegments, tubularSegments, arc));
}

export function box(width: number, height: number, depth: number): THREE.BufferGeometry {
  return clean(new THREE.BoxGeometry(width, height, depth));
}

/** The way every cone, cylinder and turned shape points before it is turned. */
export const UPWARD: Readonly<THREE.Vector3> = new THREE.Vector3(0, 1, 0);
const direction = new THREE.Vector3();

/** A straight stick from one point to another: ropes, twigs, the strokes of a numeral. */
export function rod(from: Vec3, to: Vec3, radius: number, radialSegments = 6): THREE.BufferGeometry {
  direction.set(to[0] - from[0], to[1] - from[1], to[2] - from[2]);
  const length = direction.length();
  const geometry = cylinder(radius, radius, length, radialSegments);
  quaternion.setFromUnitVectors(UPWARD, direction.normalize());
  position.set((from[0] + to[0]) / 2, (from[1] + to[1]) / 2, (from[2] + to[2]) / 2);
  geometry.applyMatrix4(matrix.compose(position, quaternion, scale.setScalar(1)));
  return geometry;
}

/** A box with soft, toy-like edges. */
export function softBox(width: number, height: number, depth: number, radius = 0.08, segments = 2): THREE.BufferGeometry {
  return clean(new RoundedBoxGeometry(width, height, depth, segments, Math.min(radius, width / 2, height / 2, depth / 2)));
}

export function disc(radius: number, segments = 12): THREE.BufferGeometry {
  const geometry = clean(new THREE.CircleGeometry(radius, segments));
  geometry.rotateX(-Math.PI / 2);
  return geometry;
}

/** A flat shape pushed into 3D with rounded edges; it lies in the XY plane, centred in depth. */
export function extrude(shape: THREE.Shape, depth: number, bevel = 0.05, curveSegments = 6): THREE.BufferGeometry {
  const geometry = clean(
    new THREE.ExtrudeGeometry(shape, {
      depth,
      bevelEnabled: bevel > 0,
      bevelThickness: bevel,
      bevelSize: bevel,
      bevelSegments: 2,
      curveSegments,
      steps: 1,
    }),
  );
  geometry.translate(0, 0, -depth / 2);
  return geometry;
}

// ---------------------------------------------------------------------------
// Surfaces through points (leaves, sails, the hull of a boat)
// ---------------------------------------------------------------------------

export type Triangle = readonly [Vec3, Vec3, Vec3];

const edgeA = new THREE.Vector3();
const edgeB = new THREE.Vector3();
const faceNormal = new THREE.Vector3();

/**
 * Thin things that are seen from both sides: leaves, sails, flags. Every
 * triangle is drawn on both of its sides. `lit` says how they catch the
 * light: "above" lights both sides as if they faced the sky, so a leaf never
 * goes dark underneath; "each" lights each side the way it really faces.
 */
export function twoSided(triangles: readonly Triangle[], lit: "above" | "each" = "above"): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  for (const [a, b, c] of triangles) {
    edgeA.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    edgeB.set(c[0] - a[0], c[1] - a[1], c[2] - a[2]);
    faceNormal.crossVectors(edgeA, edgeB);
    // Skip triangles that are squeezed into a line, such as the tip of a leaf.
    if (faceNormal.lengthSq() < 1e-12) continue;
    faceNormal.normalize();
    positions.push(...a, ...b, ...c, ...a, ...c, ...b);
    const up = lit === "above" && faceNormal.y < 0 ? -1 : 1;
    const back = lit === "above" ? up : -1;
    for (const side of [up, up, up, back, back, back]) {
      normals.push(faceNormal.x * side, faceNormal.y * side, faceNormal.z * side);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  return geometry;
}

/** The triangles of a patchwork stretched over rows of points. Every row must be equally long. */
function patchwork(rows: readonly (readonly Vec3[])[]): Triangle[] {
  const triangles: Triangle[] = [];
  for (let i = 0; i < rows.length - 1; i++) {
    for (let j = 0; j < rows[i].length - 1; j++) {
      triangles.push([rows[i][j], rows[i + 1][j], rows[i + 1][j + 1]], [rows[i][j], rows[i + 1][j + 1], rows[i][j + 1]]);
    }
  }
  return triangles;
}

/** A thin sheet through rows of points, seen from both sides (see `twoSided`). */
export function sheet(rows: readonly (readonly Vec3[])[], lit: "above" | "each" = "above"): THREE.BufferGeometry {
  return twoSided(patchwork(rows), lit);
}

/**
 * A smooth skin over rows of points, seen from one side only: the hull of a
 * boat. It faces the way a right hand curls from one row to the next along
 * the points; `flip` turns it to face the other way.
 */
export function skin(rows: readonly (readonly Vec3[])[], flip = false): THREE.BufferGeometry {
  const width = rows[0].length;
  const positions: number[] = [];
  for (const row of rows) for (const point of row) positions.push(...point);
  const indices: number[] = [];
  for (let i = 0; i < rows.length - 1; i++) {
    for (let j = 0; j < width - 1; j++) {
      const a = i * width + j;
      const b = (i + 1) * width + j;
      const c = (i + 1) * width + j + 1;
      const d = i * width + j + 1;
      if (flip) indices.push(a, c, b, a, d, c);
      else indices.push(a, b, c, a, c, d);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

/**
 * A shape turned on a lathe: an outline of [how wide, how high] points, from
 * the foot upward, spun round the upright middle line. A pot, a vase, a plate.
 */
export function turned(outline: readonly (readonly [radius: number, height: number])[], sides = 12): THREE.BufferGeometry {
  const shape = clean(
    new THREE.LatheGeometry(
      outline.map(([radius, height]) => new THREE.Vector2(radius, height)),
      sides,
    ),
  );
  // Each side of each stretch is two triangles; where the outline touches the middle, one of the two has no size and is left out.
  const rows = outline.length;
  const inTheMiddle = (corner: number) => outline[corner % rows][0] === 0;
  const all = shape.index!;
  const kept: number[] = [];
  for (let i = 0; i < all.count; i += 3) {
    const triangle = [all.getX(i), all.getX(i + 1), all.getX(i + 2)];
    if (triangle.filter(inTheMiddle).length < 2) kept.push(...triangle);
  }
  shape.setIndex(kept);
  return shape;
}

/** A flat ring lying down, its top at the origin's height: a counter, a rim, a round step. */
export const ring = (inner: number, outer: number, thick: number, sides: number): THREE.BufferGeometry =>
  turned([[inner, -thick], [outer, -thick], [outer, 0], [inner, 0], [inner, -thick]], sides);

/** One joint of a tube: where its middle line goes, and how thick it is there. */
export interface TubeJoint {
  p: Readonly<Vec3>;
  r: number;
}

const HALF_TURN_STEPS = 2;

/**
 * A smooth tube that bends through a row of joints and is rounded off at both
 * ends: a neck, a tail, a trunk. Each joint has its own thickness; `steps` is
 * how many rings there are from one joint to the next.
 */
export function tube(joints: readonly TubeJoint[], sides = 10, steps = 3): THREE.BufferGeometry {
  if (joints.length < 2) throw new Error("A tube needs at least two joints.");
  const curve = new THREE.CatmullRomCurve3(
    joints.map((joint) => new THREE.Vector3(...joint.p)),
    false,
    "centripetal",
  );
  // The rings along the middle line: where each is, which way the tube runs there, how thick it is.
  const rings: { centre: THREE.Vector3; along: THREE.Vector3; radius: number }[] = [];
  const last = joints.length - 1;
  const ring = (t: number, shift: number, radius: number) => {
    const along = curve.getTangent(t).normalize();
    rings.push({ centre: curve.getPoint(t).addScaledVector(along, shift), along, radius });
  };
  // The round end before the first joint, the tube itself, and the round end after the last joint.
  for (let k = HALF_TURN_STEPS; k >= 1; k--) {
    const angle = (k / (HALF_TURN_STEPS + 1)) * (Math.PI / 2);
    ring(0, -joints[0].r * Math.sin(angle), joints[0].r * Math.cos(angle));
  }
  for (let i = 0; i < last; i++) {
    for (let k = 0; k < steps; k++) {
      const weight = k / steps;
      ring((i + weight) / last, 0, joints[i].r + (joints[i + 1].r - joints[i].r) * weight);
    }
  }
  ring(1, 0, joints[last].r);
  for (let k = 1; k <= HALF_TURN_STEPS; k++) {
    const angle = (k / (HALF_TURN_STEPS + 1)) * (Math.PI / 2);
    ring(1, joints[last].r * Math.sin(angle), joints[last].r * Math.cos(angle));
  }

  // Each ring keeps the twist of the one before it, so the tube never wrings itself round a bend.
  const positions: number[] = [];
  const across = new THREE.Vector3(1, 0, 0);
  if (Math.abs(rings[0].along.x) > 0.9) across.set(0, 0, 1);
  across.addScaledVector(rings[0].along, -across.dot(rings[0].along)).normalize();
  const other = new THREE.Vector3();
  rings.forEach((each, i) => {
    if (i > 0) across.addScaledVector(each.along, -across.dot(each.along)).normalize();
    other.crossVectors(each.along, across);
    for (let j = 0; j < sides; j++) {
      const angle = (j / sides) * Math.PI * 2;
      const cos = Math.cos(angle) * each.radius;
      const sin = Math.sin(angle) * each.radius;
      positions.push(
        each.centre.x + across.x * cos + other.x * sin,
        each.centre.y + across.y * cos + other.y * sin,
        each.centre.z + across.z * cos + other.z * sin,
      );
    }
  });
  const first = rings[0];
  const final = rings[rings.length - 1];
  const tipBack = first.centre.clone().addScaledVector(first.along, -joints[0].r * (1 - Math.sin((HALF_TURN_STEPS / (HALF_TURN_STEPS + 1)) * (Math.PI / 2))));
  const tipFront = final.centre.clone().addScaledVector(final.along, joints[last].r * (1 - Math.sin((HALF_TURN_STEPS / (HALF_TURN_STEPS + 1)) * (Math.PI / 2))));
  const back = positions.length / 3;
  positions.push(tipBack.x, tipBack.y, tipBack.z);
  const front = back + 1;
  positions.push(tipFront.x, tipFront.y, tipFront.z);

  const indices: number[] = [];
  for (let i = 0; i < rings.length - 1; i++) {
    for (let j = 0; j < sides; j++) {
      const next = (j + 1) % sides;
      const a = i * sides + j;
      const b = i * sides + next;
      const c = (i + 1) * sides + next;
      const d = (i + 1) * sides + j;
      indices.push(a, b, d, b, c, d);
    }
  }
  const end = (rings.length - 1) * sides;
  for (let j = 0; j < sides; j++) {
    const next = (j + 1) % sides;
    indices.push(back, next, j, front, end + j, end + next);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

// ---------------------------------------------------------------------------
// Painting
// ---------------------------------------------------------------------------

/**
 * Gives a geometry room to remember what it is made of, corner by corner:
 * four whole numbers each, of which the first is the surface (see
 * `surfaces.ts`) and the number of the part. The rest is for the strokes that
 * are painted on what is built (see `upgrades/strokesOn.ts`). Only what is
 * made of something in particular carries them.
 */
function marked(geometry: THREE.BufferGeometry): THREE.BufferAttribute {
  const made = new THREE.BufferAttribute(new Int16Array(geometry.attributes.position.count * 4), 4);
  geometry.setAttribute("made", made);
  return made;
}

/** So many parts have numbers of their own. */
const PARTS = 1023;

/**
 * A number for a part, from where it is and how many corners it has, by which
 * two boards that touch are told apart once they are joined. The same part has
 * the same number each time. It goes above the surface: it is that many times
 * `SURFACE_ROOM`.
 */
function partOf({ attributes: { position } }: THREE.BufferGeometry): number {
  const last = position.count - 1;
  let sum = position.count;
  for (let k = 0; k < 3; k++) {
    sum = Math.imul(sum ^ Math.round((position.getComponent(0, k) + 3 * position.getComponent(last, k)) * 500), 0x5bd1e995);
    sum ^= sum >>> 13;
  }
  return (((sum >>> 0) % PARTS) + 1) * SURFACE_ROOM;
}

/** How many corners of a part are asked for its number: enough to find one that has any. */
const ASKED = 8;

/** Gives what was painted once and joined many times a number for each time, as each is a part by itself. */
function toldApart(made: ArrayLike<number> & { [i: number]: number }, counts: readonly number[]): void {
  const seen = new Map<number, number>();
  let from = 0;
  for (const count of counts) {
    let first = 0;
    for (let k = 0; k < ASKED && !first; k++) first = made[(from + Math.floor((k * count) / ASKED)) * 4];
    const before = seen.get(first) ?? 0;
    if (first) seen.set(first, before + 1);
    for (let i = from; before && i < from + count; i++) {
      const own = made[i * 4];
      if (own) made[i * 4] = (own % SURFACE_ROOM) + (((Math.floor(own / SURFACE_ROOM) - 1 + before * 37) % PARTS) + 1) * SURFACE_ROOM;
    }
    from += count;
  }
}

/** What a corner is made of, as the number of its surface: 0 where nobody has said. */
export function madeAt({ attributes: { made } }: THREE.BufferGeometry, corner: number): number {
  return made ? made.getX(corner) % SURFACE_ROOM : 0;
}

/** Whether what is painted now remembers what it is made of. */
let marking = true;

/**
 * Builds somebody, of whom no colour says what they are made of: brown fur is
 * not wood, whatever board has the same brown.
 */
export function unmarked<T>(build: () => T): T {
  const before = marking;
  marking = false;
  try {
    return build();
  } finally {
    marking = before;
  }
}

/** The same shape without what it is made of, for a batch, which wants the same of every shape in it. The two share their corners. */
export function withoutMarks(geometry: THREE.BufferGeometry): THREE.BufferGeometry {
  if (!geometry.attributes.made) return geometry;
  const plain = new THREE.BufferGeometry();
  for (const [name, attribute] of Object.entries(geometry.attributes)) if (name !== "made") plain.setAttribute(name, attribute);
  plain.setIndex(geometry.index);
  plain.boundingBox = geometry.boundingBox;
  plain.boundingSphere = geometry.boundingSphere;
  return plain;
}

/** Says of a geometry whose colours somebody wrote in by hand what it is made of, from the colour each corner was given. */
export function madeBy(geometry: THREE.BufferGeometry, colorAt: (corner: number) => unknown): THREE.BufferGeometry {
  geometry.deleteAttribute("made");
  const { count } = geometry.attributes.position;
  const part = partOf(geometry);
  let made: THREE.BufferAttribute | null = null;
  for (let i = 0; marking && i < count; i++) {
    const surface = surfaceOf(colorAt(i));
    if (!surface) continue;
    made ??= marked(geometry);
    made.setX(i, part + surface);
  }
  return geometry;
}

/**
 * Says what a painted geometry is made of where its colours do not tell: a
 * crown to which every tree gives a green of its own, or a rock in any grey.
 * With `where`, only the corners it picks.
 */
export function madeOf(geometry: THREE.BufferGeometry, surface: Surface, where?: (corner: number, geometry: THREE.BufferGeometry) => boolean): THREE.BufferGeometry {
  const made = (geometry.attributes.made as THREE.BufferAttribute | undefined) ?? marked(geometry);
  const id = SURFACES.indexOf(surface);
  const part = partOf(geometry);
  for (let i = 0; i < made.count; i++) {
    if (where && !where(i, geometry)) continue;
    const before = made.getX(i);
    made.setX(i, (before ? before - (before % SURFACE_ROOM) : part) + id);
  }
  return geometry;
}

/**
 * Colours a whole geometry.
 * `tint` marks how much an instance colour may recolour these vertices
 * (1 for a tree canopy or flower petals, 0 for a trunk or a stem), and `sway`
 * how much they move in the breeze.
 */
export function paint(
  geometry: THREE.BufferGeometry,
  color: THREE.ColorRepresentation,
  tint = 0,
  sway = 0,
): THREE.BufferGeometry {
  return paintGradient(geometry, color, color, tint, sway);
}

/** Colours a geometry with a soft gradient from its lowest to its highest point. */
export function paintGradient(
  geometry: THREE.BufferGeometry,
  bottom: THREE.ColorRepresentation,
  top: THREE.ColorRepresentation,
  tint = 0,
  sway = 0,
): THREE.BufferGeometry {
  const positions = geometry.attributes.position;
  const count = positions.count;
  colorA.set(bottom);
  colorB.set(top);
  let minY = Infinity;
  let maxY = -Infinity;
  for (let i = 0; i < count; i++) {
    const y = positions.getY(i);
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  const range = maxY - minY || 1;
  const colors = new Float32Array(count * 3);
  const traits = new Float32Array(count * 2);
  for (let i = 0; i < count; i++) {
    const t = (positions.getY(i) - minY) / range;
    colors[i * 3] = colorA.r + (colorB.r - colorA.r) * t;
    colors[i * 3 + 1] = colorA.g + (colorB.g - colorA.g) * t;
    colors[i * 3 + 2] = colorA.b + (colorB.b - colorA.b) * t;
    traits[i * 2] = tint;
    traits[i * 2 + 1] = sway;
  }
  geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  geometry.setAttribute("traits", new THREE.BufferAttribute(traits, 2));
  const surface = marking && (surfaceOf(top) || surfaceOf(bottom));
  if (surface) {
    const made = marked(geometry);
    const mark = partOf(geometry) + surface;
    for (let i = 0; i < count; i++) made.setX(i, mark);
  } else geometry.deleteAttribute("made");
  return geometry;
}

/**
 * Paints each triangle of a geometry in one colour, chosen by where the middle
 * of that triangle is: stripes and bands with crisp edges.
 */
export function paintFaces(geometry: THREE.BufferGeometry, colorAt: (middle: THREE.Vector3) => string): THREE.BufferGeometry {
  const flat = geometry.index ? geometry.toNonIndexed() : geometry;
  const positions = flat.attributes.position;
  const colors = new Float32Array(positions.count * 3);
  const middle = new THREE.Vector3();
  const corner = new THREE.Vector3();
  const color = new THREE.Color();
  const chosen: string[] = [];
  for (let i = 0; i < positions.count; i += 3) {
    middle.set(0, 0, 0);
    for (let k = 0; k < 3; k++) middle.add(corner.fromBufferAttribute(positions, i + k));
    chosen[i / 3] = colorAt(middle.divideScalar(3));
    color.set(chosen[i / 3]);
    for (let k = 0; k < 3; k++) color.toArray(colors, (i + k) * 3);
  }
  flat.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  flat.setAttribute("traits", new THREE.BufferAttribute(new Float32Array(positions.count * 2), 2));
  return madeBy(flat, (i) => chosen[Math.floor(i / 3)]);
}

/** The turn, as XYZ angles, that points a part's `from` axis along `to` and then spins it `spin` round that axis. */
export function turnTo(to: THREE.Vector3, from: THREE.Vector3, spin = 0): Vec3 {
  const turn = new THREE.Quaternion()
    .setFromUnitVectors(from, to.clone().normalize())
    .multiply(new THREE.Quaternion().setFromAxisAngle(from, spin));
  const angles = new THREE.Euler().setFromQuaternion(turn, "XYZ");
  return [angles.x, angles.y, angles.z];
}

/** Makes the breeze stronger towards the top of a geometry (flower stems, reeds, grass). */
export function swayByHeight(geometry: THREE.BufferGeometry, strength = 1): THREE.BufferGeometry {
  const positions = geometry.attributes.position;
  const traits = geometry.attributes.traits as THREE.BufferAttribute | undefined;
  if (!traits) throw new Error("Paint a geometry before giving it sway.");
  let maxY = 0;
  for (let i = 0; i < positions.count; i++) maxY = Math.max(maxY, positions.getY(i));
  for (let i = 0; i < positions.count; i++) {
    const t = Math.max(0, positions.getY(i)) / (maxY || 1);
    traits.setY(i, t * t * strength);
  }
  return geometry;
}

/**
 * Lets a bush give way: a little in the breeze, and more where Milo runs
 * through it. It stands on the ground and moves the more the higher up, but
 * evenly so, unlike a blade of grass: his feet are in it as well.
 */
export function leafy(geometry: THREE.BufferGeometry, strength = LEAFY): THREE.BufferGeometry {
  const positions = geometry.attributes.position;
  const traits = geometry.attributes.traits as THREE.BufferAttribute | undefined;
  if (!traits) throw new Error("Paint a geometry before giving it leaves that move.");
  let top = 0;
  for (let i = 0; i < positions.count; i++) top = Math.max(top, positions.getY(i));
  for (let i = 0; i < positions.count; i++) traits.setY(i, (Math.max(0, positions.getY(i)) / (top || 1)) * strength);
  return geometry;
}

/** How far the top of a bush sways, in metres. */
export const LEAFY = 0.05;

/** For what sways and is no plant, such as a waving arm or a kite on its string: only the wind moves it, and Milo does not. Sway below nothing says so. */
export function windOnly(geometry: THREE.BufferGeometry): THREE.BufferGeometry {
  const traits = geometry.attributes.traits as THREE.BufferAttribute | undefined;
  if (traits) for (let i = 0; i < traits.count; i++) traits.setY(i, -Math.abs(traits.getY(i)));
  return geometry;
}

/**
 * Points every normal straight up, so thin things like grass blades and petals
 * are lit exactly like the ground they grow from instead of going dark.
 */
export function normalsUp(geometry: THREE.BufferGeometry): THREE.BufferGeometry {
  const normals = geometry.attributes.normal;
  for (let i = 0; i < normals.count; i++) normals.setXYZ(i, 0, 1, 0);
  return geometry;
}

/** Gives a geometry flat, faceted shading (used for rocks). */
export function faceted(geometry: THREE.BufferGeometry): THREE.BufferGeometry {
  const flat = geometry.index ? geometry.toNonIndexed() : geometry;
  flat.computeVertexNormals();
  return flat;
}

/**
 * Turns a geometry inside out, so its faces are seen (and lit) from within.
 * Used for the inner walls of baskets. Do this before painting.
 */
export function insideOut(geometry: THREE.BufferGeometry): THREE.BufferGeometry {
  const flipped = geometry.index ? geometry.toNonIndexed() : geometry;
  for (const name of Object.keys(flipped.attributes)) {
    const attribute = flipped.attributes[name] as THREE.BufferAttribute;
    const size = attribute.itemSize;
    const array = attribute.array as Float32Array;
    // Swap the second and third corner of every triangle to reverse its facing.
    for (let i = 0; i < attribute.count; i += 3) {
      for (let c = 0; c < size; c++) {
        const b = (i + 1) * size + c;
        const d = (i + 2) * size + c;
        const keep = array[b];
        array[b] = array[d];
        array[d] = keep;
      }
    }
    if (name === "normal") for (let i = 0; i < array.length; i++) array[i] = -array[i];
    attribute.needsUpdate = true;
  }
  return flipped;
}

/** Swaps the second and third corners of every triangle, turning each to face the other way, its lighting left as it was. */
function turnRound(geometry: THREE.BufferGeometry): THREE.BufferGeometry {
  const index = geometry.index;
  const lists = index ? [index] : Object.values(geometry.attributes as Record<string, THREE.BufferAttribute>);
  for (const list of lists) {
    const size = list.itemSize;
    const array = list.array;
    for (let i = 0; i < list.count; i += 3) {
      for (let c = 0; c < size; c++) {
        const b = (i + 1) * size + c;
        const d = (i + 2) * size + c;
        const keep = array[b];
        array[b] = array[d];
        array[d] = keep;
      }
    }
    list.needsUpdate = true;
  }
  return geometry;
}

/**
 * The mirror image of a geometry across x = 0: the other wing, the other arm.
 * Its triangles are turned round as well, so it still faces outward and is
 * lit from outside. The geometry it is made from is left as it was.
 */
export function mirrored(geometry: THREE.BufferGeometry): THREE.BufferGeometry {
  return turnRound(geometry.clone().applyMatrix4(matrix.makeScale(-1, 1, 1)));
}

/**
 * A geometry cut off flat at height `y`, keeping what is above it: a friend
 * sitting down in a kart, the legs inside it left out. A triangle the cut goes
 * through is cut along it, and the corners that makes are coloured and lit as
 * the triangle is there. The geometry it is made from is left as it was.
 */
export function clipBelow(geometry: THREE.BufferGeometry, y: number): THREE.BufferGeometry {
  const flat = geometry.index ? geometry.toNonIndexed() : geometry;
  const heights = flat.attributes.position;
  // The corners kept, each partway along the edge from one of the geometry's own to another: none of the way, for one of its own.
  // Two for each there was is room for them all, as a cut leaves no more than two triangles of one.
  const froms = new Uint32Array(heights.count * 2);
  const tos = new Uint32Array(heights.count * 2);
  const alongs = new Float64Array(heights.count * 2);
  let kept = 0;
  // The corners of what is left of one triangle.
  const from = [0, 0, 0, 0];
  const to = [0, 0, 0, 0];
  const along = [0, 0, 0, 0];
  const keep = (corner: number) => {
    froms[kept] = from[corner];
    tos[kept] = to[corner];
    alongs[kept] = along[corner];
    kept++;
  };
  for (let first = 0; first + 2 < heights.count; first += 3) {
    let corners = 0;
    // Walk round the triangle, keeping the corners above the cut and adding one wherever an edge crosses it.
    for (let k = 0; k < 3; k++) {
      const next = first + ((k + 1) % 3);
      const here = heights.getY(first + k);
      const there = heights.getY(next);
      if (here >= y) {
        from[corners] = to[corners] = first + k;
        along[corners++] = 0;
      }
      if (here >= y !== there >= y) {
        from[corners] = first + k;
        to[corners] = next;
        along[corners++] = (y - here) / (there - here);
      }
    }
    // What is left is a triangle or a four-sided piece, which splits into two.
    for (let k = 1; k + 1 < corners; k++) {
      keep(0);
      keep(k);
      keep(k + 1);
    }
  }
  const cut = new THREE.BufferGeometry();
  for (const [name, source] of Object.entries(flat.attributes)) {
    const { array, itemSize: size } = source as THREE.BufferAttribute;
    const values = new Float32Array(kept * size);
    for (let i = 0; i < kept; i++) {
      for (let c = 0; c < size; c++) {
        const a = array[froms[i] * size + c];
        values[i * size + c] = a + (array[tos[i] * size + c] - a) * alongs[i];
      }
    }
    cut.setAttribute(name, new THREE.BufferAttribute(values, size));
  }
  // A normal partway between two is a little short of a whole one.
  const normals = cut.attributes.normal as THREE.BufferAttribute | undefined;
  if (normals) {
    const normal = new THREE.Vector3();
    for (let i = 0; i < normals.count; i++) normal.fromBufferAttribute(normals, i).normalize().toArray(normals.array, i * 3);
  }
  return cut;
}

/**
 * How high a shape is over a point, looking straight down on it: the top of
 * it there, whichever way its faces are turned. Null where there is nothing
 * of it. For setting one part on another: an eye on a face, a line on a shell.
 */
export function topAt(geometry: THREE.BufferGeometry, x: number, z: number): number | null {
  const positions = geometry.attributes.position;
  const index = geometry.index;
  const count = index ? index.count : positions.count;
  let top: number | null = null;
  for (let i = 0; i + 2 < count; i += 3) {
    const a = index ? index.getX(i) : i;
    const b = index ? index.getX(i + 1) : i + 1;
    const c = index ? index.getX(i + 2) : i + 2;
    const ax = positions.getX(a);
    const az = positions.getZ(a);
    const bx = positions.getX(b) - ax;
    const bz = positions.getZ(b) - az;
    const cx = positions.getX(c) - ax;
    const cz = positions.getZ(c) - az;
    // Seen from above, a wall is only a line: there is nothing of it to stand on.
    const area = bx * cz - bz * cx;
    if (Math.abs(area) < 1e-12) continue;
    // How far the point lies from the first corner towards each of the other two.
    const u = ((x - ax) * cz - (z - az) * cx) / area;
    const v = (bx * (z - az) - bz * (x - ax)) / area;
    if (u < -1e-6 || v < -1e-6 || u + v > 1 + 1e-6) continue;
    const ay = positions.getY(a);
    const y = ay + u * (positions.getY(b) - ay) + v * (positions.getY(c) - ay);
    if (top === null || y > top) top = y;
  }
  return top;
}

/** A part as it is joined to others of which some remember what they are made of: with the same kind of numbers as they, or with nothing but noughts. */
function remembering(part: THREE.BufferGeometry): THREE.BufferGeometry {
  const made = part.attributes.made as THREE.BufferAttribute | undefined;
  if (made && made.array instanceof Int16Array) return part;
  const joined = new THREE.BufferGeometry();
  for (const [name, attribute] of Object.entries(part.attributes)) joined.setAttribute(name, attribute);
  if (part.index) joined.setIndex(part.index);
  const own = marked(joined);
  if (made) for (let i = 0; i < made.count; i++) for (let c = 0; c < 4; c++) own.setComponent(i, c, Math.round(made.getComponent(i, c)));
  return joined;
}

/** Merges painted parts into a single geometry. */
export function merge(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  for (const part of parts) {
    if (!part.attributes.color || !part.attributes.traits) throw new Error("Every part must be painted before merging.");
  }
  const anyFlat = parts.some((part) => !part.index);
  const anyMade = parts.some((part) => part.attributes.made);
  const ready = parts.map((part) => {
    const one = anyFlat && part.index ? part.toNonIndexed() : part;
    return anyMade ? remembering(one) : one;
  });
  const merged = mergeGeometries(ready, false);
  if (!merged) throw new Error("Could not merge model parts.");
  if (anyMade) toldApart(merged.attributes.made.array, ready.map((part) => part.attributes.position.count));
  merged.computeBoundingSphere();
  merged.computeBoundingBox();
  return merged;
}

/** Shorthand: a painted primitive at a transform. */
export function part(
  geometry: THREE.BufferGeometry,
  color: THREE.ColorRepresentation,
  transform: Transform = {},
  tint = 0,
  sway = 0,
): THREE.BufferGeometry {
  return paint(at(geometry, transform), color, tint, sway);
}

// ---------------------------------------------------------------------------
// Shapes
// ---------------------------------------------------------------------------

/** A plump five-pointed star outline. */
export function starShape(outer = 1, inner = 0.5, points = 5): THREE.Shape {
  const shape = new THREE.Shape();
  for (let i = 0; i < points * 2; i++) {
    const radius = i % 2 === 0 ? outer : inner;
    const angle = (i / (points * 2)) * Math.PI * 2 + Math.PI / 2;
    const x = Math.cos(angle) * radius;
    const y = Math.sin(angle) * radius;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();
  return shape;
}

export function heartShape(size = 1): THREE.Shape {
  const s = size;
  const shape = new THREE.Shape();
  shape.moveTo(0, -0.9 * s);
  shape.bezierCurveTo(-1.5 * s, 0.1 * s, -0.9 * s, 1.15 * s, 0, 0.45 * s);
  shape.bezierCurveTo(0.9 * s, 1.15 * s, 1.5 * s, 0.1 * s, 0, -0.9 * s);
  return shape;
}

export function circleShape(radius = 1): THREE.Shape {
  const shape = new THREE.Shape();
  shape.absarc(0, 0, radius, 0, Math.PI * 2, false);
  return shape;
}

/** A round-topped opening or door leaf, its foot on the origin. */
export function archShape(half: number, high: number): THREE.Shape {
  const shape = new THREE.Shape();
  shape.moveTo(-half, 0);
  shape.lineTo(-half, high - half);
  shape.absarc(0, high - half, half, Math.PI, 0, true);
  shape.lineTo(half, 0);
  return shape;
}

/**
 * The lit part of a moon of this radius. `lit` is how much of its disc shines:
 * a quarter for a crescent, a half, three quarters, or 1 for the whole of it.
 * `side` is the side the light is on. The dark edge is half an ellipse, as it
 * is on the real moon.
 */
export function moonShape(radius: number, lit: number, side: "left" | "right", segments = 16): THREE.Shape {
  if (!(lit > 0 && lit <= 1)) throw new Error("The lit part of a moon is more than nothing and at most the whole disc.");
  const flip = side === "right" ? 1 : -1;
  // How far the dark edge bulges towards the light: a long way for a sliver, not at all for a half, the other way for more.
  const bulge = 1 - 2 * lit;
  const points: THREE.Vector2[] = [];
  // Round the lit edge from the bottom to the top...
  for (let i = 0; i <= segments; i++) {
    const angle = -Math.PI / 2 + (i / segments) * Math.PI;
    points.push(new THREE.Vector2(flip * Math.cos(angle) * radius, Math.sin(angle) * radius));
  }
  // ...and back down along the dark edge.
  for (let i = 1; i < segments; i++) {
    const angle = Math.PI / 2 - (i / segments) * Math.PI;
    points.push(new THREE.Vector2(flip * bulge * Math.cos(angle) * radius, Math.sin(angle) * radius));
  }
  return new THREE.Shape(points);
}

export function squareShape(half = 1, corner = 0.18): THREE.Shape {
  const shape = new THREE.Shape();
  const h = half;
  const c = Math.min(corner, half);
  shape.moveTo(-h + c, -h);
  shape.lineTo(h - c, -h);
  shape.quadraticCurveTo(h, -h, h, -h + c);
  shape.lineTo(h, h - c);
  shape.quadraticCurveTo(h, h, h - c, h);
  shape.lineTo(-h + c, h);
  shape.quadraticCurveTo(-h, h, -h, h - c);
  shape.lineTo(-h, -h + c);
  shape.quadraticCurveTo(-h, -h, -h + c, -h);
  return shape;
}

export function triangleShape(radius = 1): THREE.Shape {
  const shape = new THREE.Shape();
  for (let i = 0; i < 3; i++) {
    const angle = Math.PI / 2 + (i * Math.PI * 2) / 3;
    const x = Math.cos(angle) * radius;
    const y = Math.sin(angle) * radius;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();
  return shape;
}
