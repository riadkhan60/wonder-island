/**
 * The friends of Lantern Fair, and Vera's batlings: animals who are up in the
 * evening, a bat, a pangolin, a possum, a kiwi, a tapir, a wombat and a
 * nightingale. They stand up like everyone else on the island, with big dark
 * eyes and pink cheeks, and nothing on any of them is sharp. Built the same
 * way as the friends of the other worlds (see friendParts, which lists them).
 */
import * as THREE from "three";
import { at, ball, capsule, cone, cylinder, extrude, merge, paint, paintFaces, paintGradient, part, rod, sheet, skin, starShape, torus, tube, turnTo, turned, twoSided, type Triangle, type TubeJoint, type Vec3 } from "../lib/geometry";
import { FRIENDS } from "../lib/palette";
import { lookingOut, lyingOn, patch, placeAt } from "./eggs";
import type { FriendModel } from "./friendParts";
import { bandOn, feet, friend, frontOf, lump, softArm, spot, type Round } from "./gardenFriends";
import { littleEyes } from "./littleParts";

const TURN = Math.PI * 2;
const BOTH = [-1, 1] as const;

/** Pink cheeks on a face, without a mouth: for those who have a snout or a beak to smile with. */
function cheeks(face: Round, x: number, y: number, color: string, size = 0.06): THREE.BufferGeometry[] {
  const [cx, cy, cz] = face.centre;
  return BOTH.map((side) => spot(face, [(side * x - cx) / face.radii[0], (y - cy) / face.radii[1], (frontOf(face, side * x, y) - cz) / face.radii[2]], size, color));
}

/** A smile under a nose, on a muzzle. */
const mouth = (muzzle: Round, y: number, wide: number, color: string) => part(torus(wide, 0.013, 10, 4, Math.PI), color, { p: [0, y, frontOf(muzzle, 0, y) + 0.003], r: [0.35, 0, Math.PI] });

/** A round ear and the lighter inside of it, which lies a little lower and further forward: `s` and `inner` are how far the two reach. */
function roundEar(p: Vec3, r: Vec3, s: Vec3, inner: Vec3, color: string, inside: string, [low, forward]: readonly [number, number] = [0.005, 0.03]): THREE.BufferGeometry[] {
  const ear: Round = { centre: [0, 0, 0], radii: s };
  return [part(lump(ear, 2), color, { p, r }), at(lookingOut(ear, { centre: [0, -low, forward], radii: inner }, inside, { sides: 14, proud: 0.004 }), { p, r })];
}

/** Three round toes on either foot. */
function threeToes(x: number, z: number, color: string, size = 0.05): THREE.BufferGeometry[] {
  return BOTH.flatMap((side) => [-1, 0, 1].map((k) => part(capsule(size, 0.13, 6, 2), color, { p: [side * x + k * 0.085, size * 0.95, z + 0.1 - Math.abs(k) * 0.025], r: [Math.PI / 2, 0, -k * 0.32] })));
}

/** A scarf wound round a neck. */
const scarf = (y: number, z: number, wide: number, thick: number, color: string) => part(torus(wide, thick, 18, 7), color, { p: [0, y, z], r: [Math.PI / 2, 0, 0], s: [1.05, 1, 1] });

// ---------------------------------------------------------------------------
// Vera the Bat: violet and soft, with ears bigger than her face
// ---------------------------------------------------------------------------

/** A bat's ear, drawn as if it were 1 m high and turned round its middle: broad, and coming to a soft round point. */
const EAR: [number, number][] = [[0, 0], [0.26, 0.05], [0.4, 0.22], [0.42, 0.42], [0.34, 0.66], [0.19, 0.86], [0.08, 0.96], [0, 1]];
/** The rosy inside of it: a smaller leaf of the same shape, lying on its front. */
const EAR_INSIDE = [...EAR.slice(1, -1), [0.03, 0.99]].map(([wide, high]) => {
  const y = 0.1 + high * 0.76;
  const above = EAR.findIndex(([, up]) => up > y);
  const [[r, low], [to, up]] = [EAR[above - 1], EAR[above]];
  const thick = r + ((to - r) * (y - low)) / (up - low);
  return [-0.72, -0.36, 0, 0.36, 0.72].map((k): Vec3 => [k * wide, y, Math.sqrt(thick ** 2 - (k * wide) ** 2) + 0.035]);
});

/** A pair of ears, rosy inside, standing up from a head and leaning out. */
function batEars(foot: Vec3, tall: number, lean: number, sides: number, fur: string, inside: string): THREE.BufferGeometry[] {
  return BOTH.flatMap((side) => {
    const stand = { p: [side * foot[0], foot[1], foot[2]], r: [-0.05, side * 0.2, -side * lean], s: [tall, tall, tall * 0.4] } satisfies { p: Vec3; r: Vec3; s: Vec3 };
    return [part(turned(EAR, sides), fur, stand), part(skin(EAR_INSIDE, true), inside, stand)];
  });
}

/** A pair of wings held out from the back: skin from finger to finger, with a soft scallop between every two. */
function batWings(root: Vec3, wrist: Vec3, ends: readonly Vec3[], hip: Vec3, skin: string, finger: string): THREE.BufferGeometry[] {
  return BOTH.flatMap((side) => {
    const own = ([x, y, z]: Vec3): Vec3 => [side * x, y, z];
    const edge = [...ends, hip];
    const pieces: Triangle[] = [[own(root), own(wrist), own(hip)]];
    for (let i = 0; i + 1 < edge.length; i++) {
      const dip = edge[i].map((v, k) => (v + edge[i + 1][k]) / 2 + (wrist[k] - (v + edge[i + 1][k]) / 2) * 0.24) as Vec3;
      pieces.push([own(wrist), own(edge[i]), own(dip)], [own(wrist), own(dip), own(edge[i + 1])]);
    }
    return [
      paint(twoSided(pieces, "each"), skin),
      part(rod(own(root), own(wrist), 0.035, 6), finger),
      ...ends.map((end) => part(rod(own(wrist), own(end), 0.02, 5), finger)),
      ...[wrist, ...ends].map((p, i) => part(ball(i ? 0.042 : 0.055, 0), finger, { p: own(p) })),
    ];
  });
}

function buildBat(): FriendModel {
  const c = FRIENDS.bat;
  const trunk: Round = { centre: [0, 0.62, 0], radii: [0.4, 0.55, 0.37] };
  const head: Round = { centre: [0, 1.3, 0.06], radii: [0.39, 0.34, 0.34] };
  // A lighter mask, in which her eyes show.
  const face: Round = { centre: [0, 1.305, 0.145], radii: [0.34, 0.26, 0.285] };
  const muzzle: Round = { centre: [0, 1.19, 0.36], radii: [0.14, 0.1, 0.1] };
  return friend(
    [
      paintGradient(lump(trunk), c.shade, c.fur),
      lookingOut(trunk, { centre: [0, 0.58, 0.13], radii: [0.29, 0.42, 0.27] }, c.fluff, { sides: 20 }),
      // A ruff of pale fluff round her neck, and on it a little lantern that is always lit.
      ...Array.from({ length: 9 }, (_, i) => part(ball(0.115, 1), c.fluff, { p: [Math.sin((i / 9) * TURN) * 0.28, 0.99 - Math.cos((i / 9) * TURN) * 0.04, 0.03 + Math.cos((i / 9) * TURN) * 0.25] })),
      part(ball(0.07, 1), c.lamp, { p: [0, 0.84, 0.385], s: [1, 1.2, 0.9] }),
      part(cylinder(0.035, 0.045, 0.035, 8), c.nose, { p: [0, 0.925, 0.375] }),
      paintGradient(lump(head), c.shade, c.fur),
      lookingOut(head, face, c.face, { sides: 24 }),
      ...batEars([0.2, 1.46, 0], 0.5, 0.5, 10, c.fur, c.earInside),
      ...batWings([0.16, 0.98, -0.26], [0.6, 1.26, -0.38], [[0.96, 1.0, -0.36], [0.86, 0.6, -0.4], [0.58, 0.4, -0.4]], [0.24, 0.46, -0.3], c.wing, c.finger),
      lookingOut(face, muzzle, c.fluff),
      part(ball(0.045, 1), c.nose, { p: [0, 1.24, 0.445], s: [1.2, 0.8, 0.7] }),
      mouth(muzzle, 1.155, 0.045, c.mouth),
      ...cheeks(face, 0.235, 1.22, c.cheek, 0.055),
      ...feet(c.nose, 0.16, 0.1),
    ],
    face,
    { x: 0.145, y: 1.345, size: 0.088 },
    softArm(c.fur, c.fluff),
    [0.36, 0.94, 0.04],
    0.74,
  );
}

// ---------------------------------------------------------------------------
// Paco the Pangolin: coppery scales like roof tiles, a long snout, a long tail
// ---------------------------------------------------------------------------

/** One scale: a rounded tile that hangs from its upper edge, a little proud of what it lies on. */
function scaleAt(p: THREE.Vector3, out: THREE.Vector3, down: THREE.Vector3, size: number, color: string): THREE.BufferGeometry {
  const across = down.clone().cross(out).normalize();
  const point = (a: number, d: number, o: number): Vec3 => {
    const q = p.clone().addScaledVector(across, a * size).addScaledVector(down, d * size).addScaledVector(out, o * size);
    return [q.x, q.y, q.z];
  };
  const [top, left, right, low, high] = [point(0, -0.55, 0.02), point(-0.62, 0.1, 0.02), point(0.62, 0.1, 0.02), point(0, 0.95, 0.2), point(0, 0.1, 0.3)];
  return paint(twoSided([[top, left, high], [high, right, top], [left, low, high], [high, low, right]], "each"), color);
}

/** Rows of scales on a round part, from its top down, over the angles `half` either side of straight behind; each row lies over the next, and between two of it. */
function scalesOn(round: Round, rows: readonly (readonly [up: number, half: number, count: number])[], size: number, colors: readonly [string, string]): THREE.BufferGeometry[] {
  const [centre, radii] = [new THREE.Vector3(...round.centre), new THREE.Vector3(...round.radii)];
  return rows.flatMap(([up, half, count], row) =>
    Array.from({ length: count }, (_, i) => {
      const angle = Math.PI + ((i - (count - 1) / 2) / Math.max(1, (count - 1) / 2)) * half;
      const way = new THREE.Vector3(Math.sin(angle) * Math.cos(up), Math.sin(up), Math.cos(angle) * Math.cos(up));
      const out = way.clone().divide(radii).normalize();
      const down = new THREE.Vector3(0, -1, 0).addScaledVector(out, out.y).normalize();
      return scaleAt(way.multiply(radii).add(centre), out, down, size, colors[(i + row) % 2]);
    }),
  );
}

function buildPangolin(): FriendModel {
  const c = FRIENDS.pangolin;
  const tones = [c.scale, c.scaleDeep] as const;
  const trunk: Round = { centre: [0, 0.64, -0.03], radii: [0.42, 0.55, 0.38] };
  // His bare front ends in a line as straight as the seam of a coat, all the way up and down his sides.
  const front: Round = { centre: [0, 0.64, 0.02], radii: [0.406, 0.532, 0.34] };
  const head: Round = { centre: [0, 1.31, 0.05], radii: [0.35, 0.31, 0.31] };
  const tail: TubeJoint[] = [{ p: [0, 0.42, -0.26], r: 0.24 }, { p: [0, 0.24, -0.5], r: 0.19 }, { p: [0, 0.13, -0.72], r: 0.12 }, { p: [0, 0.1, -0.88], r: 0.07 }];
  // On his tail they lie on its round back and point to its tip: where its middle is, how thick it is there, and how steeply it goes down.
  const onTail = ([[0.24, -0.5, 0.19, 0.56], [0.159, -0.648, 0.143, 0.43], [0.116, -0.775, 0.1, 0.18]] as const).flatMap(([y, z, r, dip], row) =>
    [-0.95, -0.32, 0.32, 0.95].map((angle, i) => {
      const out = new THREE.Vector3(Math.sin(angle), Math.cos(angle) * Math.cos(dip), -Math.cos(angle) * Math.sin(dip));
      const down = new THREE.Vector3(0, -Math.sin(dip), -Math.cos(dip));
      return scaleAt(new THREE.Vector3(0, y, z).addScaledVector(out, r), out, down, 0.13 - row * 0.02, tones[(i + row) % 2]);
    }),
  );
  return friend(
    [
      paintFaces(lump(trunk), (p) => (p.z > 0.2 ? c.skin : c.scaleDeep)),
      lookingOut(trunk, front, c.skin, { sides: 24 }),
      lookingOut(front, { centre: [0, 0.6, 0.11], radii: [0.33, 0.47, 0.29] }, c.belly, { sides: 20, proud: 0.014 }),
      ...scalesOn(trunk, [[0.46, 1.85, 9], [0.24, 1.85, 11], [0, 1.85, 11], [-0.28, 1.8, 11], [-0.6, 1.6, 8], [-0.92, 1.3, 5]], 0.18, tones),
      part(tube(tail, 9, 3), c.scaleDeep),
      ...onTail,
      part(lump(head), c.skin),
      // A cap of scales, from his forehead back.
      part(lump({ centre: [0, 1.34, 0.0], radii: [0.345, 0.315, 0.285] }, 2), c.scaleDeep),
      ...scalesOn({ centre: [0, 1.34, 0.0], radii: [0.35, 0.32, 0.29] }, [[1.42, 2.4, 5], [1.05, 2.05, 9], [0.68, 1.9, 9], [0.3, 1.85, 10], [-0.08, 1.75, 10], [-0.46, 1.5, 8]], 0.14, tones),
      // His snout, long and soft, with a small dark nose.
      part(tube([{ p: [0, 1.2, 0.2], r: 0.18 }, { p: [0, 1.16, 0.42], r: 0.115 }, { p: [0, 1.13, 0.6], r: 0.075 }], 10, 3), c.skin),
      part(ball(0.05, 1), c.nose, { p: [0, 1.145, 0.66], s: [1.15, 0.9, 0.8] }),
      // A small round ear at either side, just clear of the scales.
      ...BOTH.map((side) => part(ball(0.075, 1), c.skin, { p: [side * 0.383, 1.36, 0.0], s: [0.5, 1, 0.9] })),
      ...cheeks(head, 0.24, 1.23, c.cheek, 0.055),
      // His racing scarf, in checks like a finishing flag.
      paintFaces(at(torus(0.27, 0.07, 20, 6), { p: [0, 1.0, 0.02], r: [Math.PI / 2, 0, 0], s: [1.05, 1, 1] }), (p) => ((Math.floor(((Math.atan2(p.x, p.z - 0.02) / TURN + 1) % 1) * 10) + (p.y > 1 ? 1 : 0)) % 2 ? c.scarf : c.scarfPale)),
      ...feet(c.skin, 0.18, 0.1),
    ],
    head,
    { x: 0.15, y: 1.36, size: 0.085 },
    softArm(c.scaleDeep, c.skin, 0.082),
    [0.37, 0.92, 0.04],
    0.72,
  );
}

// ---------------------------------------------------------------------------
// Posy the Possum: silver-grey, a white face, a bare pink tail in a curl
// ---------------------------------------------------------------------------

function buildPossum(): FriendModel {
  const c = FRIENDS.possum;
  const trunk: Round = { centre: [0, 0.6, 0], radii: [0.42, 0.54, 0.38] };
  const head: Round = { centre: [0, 1.31, 0.05], radii: [0.37, 0.32, 0.32] };
  const face: Round = { centre: [0, 1.29, 0.13], radii: [0.325, 0.285, 0.27] };
  const curl: TubeJoint[] = [
    { p: [0.05, 0.26, -0.32], r: 0.085 },
    { p: [0.3, 0.16, -0.52], r: 0.075 },
    { p: [0.58, 0.3, -0.52], r: 0.066 },
    { p: [0.74, 0.58, -0.44], r: 0.058 },
    { p: [0.7, 0.84, -0.36], r: 0.052 },
    { p: [0.54, 0.86, -0.32], r: 0.046 },
    { p: [0.52, 0.71, -0.31], r: 0.042 },
  ];
  return friend(
    [
      paintGradient(lump(trunk), c.shade, c.fur),
      patch(trunk, placeAt(trunk, 0, 0.53), 0.25, 0.37, c.face, { sides: 20, rings: 3 }),
      part(tube(curl, 8, 3), c.tail),
      part(ball(0.044, 1), c.tail, { p: [0.52, 0.7, -0.31] }),
      paintGradient(lump(head), c.shade, c.fur),
      lookingOut(head, face, c.face, { sides: 24 }),
      ...BOTH.flatMap((side) => roundEar([side * 0.29, 1.62, 0], [0, side * 0.3, -side * 0.35], [0.14, 0.15, 0.055], [0.09, 0.1, 0.045], c.ear, c.earInside)),
      // A pointed little snout with a pink nose on it.
      part(cone(0.15, 0.3, 12), c.face, { p: [0, 1.21, 0.46], r: [Math.PI / 2 - 0.12, 0, 0] }),
      part(ball(0.055, 1), c.nose, { p: [0, 1.215, 0.59] }),
      ...cheeks(face, 0.215, 1.2, c.cheek, 0.055),
      part(torus(0.05, 0.012, 10, 4, Math.PI), c.mouth, { p: [0, 1.145, 0.45], r: [0.5, 0, Math.PI] }),
      // A bright neckerchief, tied at the side.
      scarf(1.0, 0.02, 0.27, 0.07, c.scarf),
      paint(twoSided([[[-0.2, 1.0, 0.29], [0.02, 0.98, 0.36], [-0.05, 0.75, 0.375]], [[0.02, 0.98, 0.36], [0.2, 1.0, 0.29], [-0.05, 0.75, 0.375]]], "each"), c.scarf),
      ...feet(c.tail, 0.18, 0.1),
    ],
    face,
    { x: 0.14, y: 1.35, size: 0.085 },
    softArm(c.fur, c.tail),
    [0.38, 0.92, 0.04],
    0.68,
  );
}

// ---------------------------------------------------------------------------
// Kiri the Kiwi: a round brown ball of feathers, a long beak, a golfer's cap
// ---------------------------------------------------------------------------

function buildKiwi(): FriendModel {
  const c = FRIENDS.kiwi;
  const trunk: Round = { centre: [0, 0.72, -0.08], radii: [0.5, 0.48, 0.52] };
  const head: Round = { centre: [0, 1.32, 0.12], radii: [0.29, 0.27, 0.28] };
  const face: Round = { centre: [0, 1.3, 0.175], radii: [0.29, 0.225, 0.25] };
  const wing: Round = { centre: [0, -0.15, -0.01], radii: [0.06, 0.18, 0.13] };
  // Long soft feathers that hang down all round her, one row over another.
  const plumes = ([[0.62, 9, 0.24], [0.2, 13, 0.25], [-0.22, 13, 0.24]] as const).flatMap(([up, count, long], row) =>
    Array.from({ length: count }, (_, i) => {
      const angle = Math.PI + ((i + (row % 2) * 0.5) / count - 0.5) * 5.1;
      const out = new THREE.Vector3(Math.sin(angle) * Math.cos(up), Math.sin(up), Math.cos(angle) * Math.cos(up));
      const p: Vec3 = [out.x * 0.5, 0.72 + out.y * 0.48, -0.08 + out.z * 0.52];
      const hang = new THREE.Vector3(out.x * 0.35, -1, out.z * 0.35);
      return part(cone(0.085, long, 5), row % 2 ? c.shade : c.feather, { p: [p[0], p[1] - long * 0.35, p[2]], r: turnTo(hang, new THREE.Vector3(0, 1, 0)) });
    }),
  );
  return friend(
    [
      paintGradient(lump(trunk), c.shade, c.feather),
      ...plumes,
      part(tube([{ p: [0, 0.95, 0.02], r: 0.27 }, { p: [0, 1.18, 0.1], r: 0.22 }], 10, 2), c.feather),
      paintGradient(lump(head), c.shade, c.feather),
      lookingOut(head, face, c.face, { sides: 24 }),
      ...cheeks(face, 0.17, 1.2, c.cheek, 0.045),
      part(tube([{ p: [0, 1.22, 0.36], r: 0.07 }, { p: [0, 1.17, 0.56], r: 0.055 }, { p: [0, 1.08, 0.74], r: 0.044 }, { p: [0, 0.99, 0.84], r: 0.04 }], 8, 3), c.beak),
      part(ball(0.046, 1), c.beak, { p: [0, 0.985, 0.845] }),
      // The cap, in checks, with a round button on top and a short peak in front.
      at(paintFaces(turned([[0.31, 0], [0.3, 0.1], [0.2, 0.2], [0, 0.23]], 16), (p) => ((Math.floor((Math.atan2(p.x, p.z) / TURN + 1) * 8) + Math.floor(p.y / 0.1)) % 2 ? c.cap : c.capPale)), { p: [0, 1.44, 0.08], r: [-0.12, 0, 0] }),
      part(ball(1, 1), c.cap, { p: [0, 1.45, 0.36], r: [0.2, 0, 0], s: [0.2, 0.03, 0.14] }),
      part(ball(0.05, 1), c.cap, { p: [0, 1.69, 0.05] }),
      ...BOTH.map((side) => part(rod([side * 0.17, 0.4, -0.02], [side * 0.18, 0.05, 0.06], 0.055, 7), c.leg)),
      ...threeToes(0.18, 0.12, c.leg),
    ],
    face,
    { x: 0.115, y: 1.345, size: 0.08 },
    // A small round wing.
    merge([part(lump(wing), c.shade), lookingOut(wing, { centre: [-0.02, -0.12, 0], radii: [0.055, 0.12, 0.1] }, c.feather, { sides: 14, proud: 0.001 })]),
    [0.46, 0.92, 0.02],
    0.66,
  );
}

// ---------------------------------------------------------------------------
// Tulip the Tapir: dark in front, white round the middle, a short soft trunk
// ---------------------------------------------------------------------------

function buildTapir(): FriendModel {
  const c = FRIENDS.tapir;
  const trunk: Round = { centre: [0, 0.62, 0], radii: [0.45, 0.56, 0.41] };
  const head: Round = { centre: [0, 1.32, 0.04], radii: [0.36, 0.32, 0.32] };
  const face: Round = { centre: [0, 1.31, 0.115], radii: [0.335, 0.275, 0.28] };
  const petals = Array.from({ length: 5 }, (_, i) => {
    const angle = (i / 5) * TURN;
    return part(ball(1, 1), i % 2 ? c.tulipDeep : c.tulip, { p: [0.36 + Math.sin(angle) * 0.055, 1.72, 0.06 + Math.cos(angle) * 0.055], r: [Math.cos(angle) * -0.12, 0, Math.sin(angle) * 0.12 - 0.15], s: [0.055, 0.115, 0.055] });
  });
  return friend(
    [
      // The white saddle goes all the way round her.
      part(lump(trunk), c.coat),
      bandOn(trunk, 0.34, 0.87, c.saddle, { steps: 6 }),
      part(ball(0.06, 1), c.coat, { p: [0, 0.42, -0.4] }),
      paintGradient(lump(head), c.shade, c.coat),
      lookingOut(head, face, c.face, { sides: 24 }),
      ...BOTH.flatMap((side) => roundEar([side * 0.27, 1.62, 0], [0, side * 0.25, -side * 0.35], [0.115, 0.145, 0.06], [0.082, 0.115, 0.05], c.earRim, c.coat, [0.015, 0.032])),
      // Her nose is a short trunk that bends down at the end.
      part(tube([{ p: [0, 1.24, 0.24], r: 0.15 }, { p: [0, 1.2, 0.43], r: 0.115 }, { p: [0, 1.08, 0.55], r: 0.09 }, { p: [0, 0.97, 0.56], r: 0.082 }], 10, 3), c.nose),
      part(turned([[0, -0.088], [0.047, -0.075], [0.077, -0.043], [0.0855, 0.006]], 10), c.shade, { p: [0, 0.97, 0.56], r: [-0.1, Math.PI / 10, 0] }),
      ...cheeks(face, 0.225, 1.22, c.cheek, 0.055),
      ...petals,
      part(rod([0.31, 1.5, 0.03], [0.355, 1.64, 0.06], 0.018, 5), c.leaf),
      part(ball(1, 1), c.leaf, { p: [0.42, 1.56, 0.05], r: [0, 0, -0.7], s: [0.035, 0.1, 0.03] }),
      ...feet(c.coat, 0.19, 0.1),
    ],
    face,
    { x: 0.15, y: 1.36, size: 0.088 },
    softArm(c.coat, c.shade),
    [0.4, 0.94, 0.04],
    0.66,
  );
}

// ---------------------------------------------------------------------------
// Wallace the Wombat: broad and sandy, a buttoned waistcoat, a captain's cap
// ---------------------------------------------------------------------------

function buildWombat(): FriendModel {
  const c = FRIENDS.wombat;
  const trunk: Round = { centre: [0, 0.6, 0], radii: [0.54, 0.56, 0.46] };
  const head: Round = { centre: [0, 1.28, 0.05], radii: [0.43, 0.32, 0.34] };
  const face: Round = { centre: [0, 1.27, 0.125], radii: [0.38, 0.27, 0.29] };
  const muzzle: Round = { centre: [0, 1.17, 0.27], radii: [0.21, 0.15, 0.17] };
  /** The waistcoat: the body once more, a little bigger, from a hem at his hips to one at his neck; and the V it is open in, down to its buttons. */
  const wide = (y: number) => 0.557 * Math.sqrt(1 - ((y - 0.6) / 0.56) ** 2);
  const cut = [[wide(0.42) - 0.04, 0.418], ...[0.42, 0.5, 0.62, 0.74, 0.86, 0.94, 0.99].map((y) => [wide(y), y]), [wide(0.99) - 0.04, 0.992]] as [number, number][];
  const waistcoat = at(turned(cut, 26), { s: [1, 1, 0.86] });
  const front = sheet(
    [0.62, 0.74, 0.86, 0.94, 0.99, 1.04].map((y) =>
      [-1, -0.5, 0, 0.5, 1].map((k): Vec3 => {
        const x = k * (y - 0.61) * 0.52;
        return [x, y, 0.86 * Math.sqrt(wide(y) ** 2 - x * x) + 0.012];
      }),
    ),
    "each",
  );
  return friend(
    [
      paintGradient(lump(trunk), c.shade, c.fur),
      part(waistcoat, c.waistcoat),
      part(front, c.face),
      ...[0.44, 0.55].map((y) => part(ball(0.036, 1), c.button, { p: [0, y, 0.86 * wide(y)], s: [1, 1, 0.6] })),
      paintGradient(lump(head), c.shade, c.fur),
      lookingOut(head, face, c.face, { sides: 24 }),
      lookingOut(face, muzzle, c.face),
      part(ball(1, 2), c.nose, { p: [0, 1.245, 0.42], s: [0.11, 0.065, 0.06] }),
      mouth(muzzle, 1.115, 0.055, c.mouth),
      ...BOTH.flatMap((side) => roundEar([side * 0.36, 1.53, 0], [0, side * 0.3, -side * 0.5], [0.11, 0.115, 0.06], [0.07, 0.075, 0.045], c.fur, c.earInside)),
      ...cheeks(face, 0.265, 1.2, c.cheek, 0.055),
      // His cap: a flat top, a gold band and button, and a short round peak.
      part(turned([[0.255, 0], [0.27, 0.09], [0.33, 0.15], [0.31, 0.2], [0, 0.22]], 18), c.cap, { p: [0, 1.52, 0.02], r: [-0.05, 0, 0] }),
      part(torus(0.262, 0.022, 18, 5), c.button, { p: [0, 1.56, 0.02], r: [Math.PI / 2 - 0.05, 0, 0] }),
      part(ball(1, 1), c.cap, { p: [0, 1.53, 0.31], r: [0.28, 0, 0], s: [0.19, 0.025, 0.12] }),
      part(ball(0.04, 1), c.button, { p: [0, 1.64, 0.315], s: [1, 1, 0.6] }),
      ...feet(c.shade, 0.24, 0.1),
    ],
    face,
    { x: 0.165, y: 1.32, size: 0.084 },
    softArm(c.fur, c.shade, 0.092),
    [0.5, 0.92, 0.04],
    0.72,
  );
}

// ---------------------------------------------------------------------------
// Nina the Nightingale: small and brown, a pale breast, a tail held up high
// ---------------------------------------------------------------------------

/** Her left wing: three soft feathers, one behind another. */
function birdWing(): THREE.BufferGeometry {
  const c = FRIENDS.nightingale;
  return merge([
    part(ball(1, 2), c.feather, { p: [-0.01, -0.15, 0.0], r: [0.1, 0, 0], s: [0.065, 0.2, 0.15] }),
    part(ball(1, 1), c.shade, { p: [0.0, -0.28, -0.06], r: [0.35, 0, 0], s: [0.045, 0.2, 0.085] }),
    part(ball(1, 1), c.tail, { p: [0.0, -0.32, -0.14], r: [0.6, 0, 0], s: [0.035, 0.18, 0.065] }),
  ]);
}

function buildNightingale(): FriendModel {
  const c = FRIENDS.nightingale;
  const trunk: Round = { centre: [0, 0.6, 0], radii: [0.4, 0.44, 0.4] };
  const head: Round = { centre: [0, 1.16, 0.06], radii: [0.35, 0.31, 0.32] };
  const face: Round = { centre: [0, 1.14, 0.14], radii: [0.31, 0.25, 0.27] };
  return friend(
    [
      paintGradient(lump(trunk), c.shade, c.feather),
      lookingOut(trunk, { centre: [0, 0.58, 0.13], radii: [0.31, 0.37, 0.3] }, c.breast, { sides: 20 }),
      // The tail, held up like a fan.
      ...[-1, 0, 1].map((k) => part(ball(1, 1), c.tail, { p: [k * 0.1, 0.72, -0.6], r: [-1.02, 0, k * 0.2], s: [0.075, 0.33, 0.03] })),
      paintGradient(lump(head), c.shade, c.feather),
      lookingOut(head, face, c.breast, { sides: 24 }),
      ...cheeks(face, 0.205, 1.06, c.cheek, 0.055),
      part(cone(0.055, 0.17, 8), c.beak, { p: [0, 1.09, 0.45], r: [Math.PI / 2 + 0.1, 0, 0] }),
      part(ball(0.026, 1), c.beak, { p: [0, 1.083, 0.52] }),
      // A ribbon in a bow on her head, with a star in the middle of it.
      ...BOTH.map((side) => part(ball(1, 1), c.ribbon, { p: [side * 0.12, 1.49, 0.14], r: [0, 0, side * 0.35], s: [0.115, 0.07, 0.045] })),
      at(paint(extrude(starShape(0.07, 0.036), 0.03, 0.01, 2), c.star), { p: [0, 1.485, 0.19] }),
      ...BOTH.map((side) => part(rod([side * 0.14, 0.3, 0], [side * 0.15, 0.05, 0.04], 0.042, 6), c.leg)),
      ...threeToes(0.15, 0.1, c.leg, 0.042),
    ],
    face,
    { x: 0.13, y: 1.185, size: 0.084 },
    birdWing(),
    [0.385, 0.82, 0],
    0.6,
  );
}

/** Who lives at Lantern Fair, for the list of all friends. */
export const FUNFAIR_FRIENDS = {
  bat: buildBat,
  pangolin: buildPangolin,
  possum: buildPossum,
  kiwi: buildKiwi,
  tapir: buildTapir,
  wombat: buildWombat,
  nightingale: buildNightingale,
} as const;

// ---------------------------------------------------------------------------
// Vera's batlings
// ---------------------------------------------------------------------------

/** One batling in a single piece: mostly head and ears, its wings folded, and its two feet close together, as it hangs on by them at home. */
export function buildBatling(): THREE.BufferGeometry {
  const c = FRIENDS.batling;
  const trunk: Round = { centre: [0, 0.18, 0], radii: [0.14, 0.15, 0.13] };
  const head: Round = { centre: [0, 0.4, 0.03], radii: [0.17, 0.15, 0.15] };
  const wing = (side: number): Triangle[] => {
    const root: Vec3 = [side * 0.11, 0.29, 0];
    const tips: Vec3[] = [[side * 0.17, 0.05, 0.05], [side * 0.27, 0.09, -0.03], [side * 0.29, 0.2, -0.09], [side * 0.18, 0.28, -0.1]];
    return tips.slice(1).map((tip, i): Triangle => [root, tips[i], tip]);
  };
  return merge([
    ...BOTH.map((side) => part(ball(0.045, 1), c.foot, { p: [side * 0.06, 0.03, 0.01], s: [1, 0.68, 1.25] })),
    paintGradient(lump(trunk, 2), c.shade, c.fur),
    lookingOut(trunk, { centre: [0, 0.175, 0.045], radii: [0.1, 0.115, 0.1] }, c.fluff, { proud: 0.003 }),
    paint(twoSided([...wing(-1), ...wing(1)], "each"), c.wing),
    paintGradient(lump(head, 2), c.shade, c.fur),
    patch(head, placeAt(head, 0, 0.4), 0.125, 0.088, c.face, { sides: 20, rings: 3, proud: 0.0035 }),
    ...batEars([0.085, 0.475, 0.01], 0.235, 0.5, 10, c.fur, c.earInside),
    ...littleEyes(0.06, 0.41, frontOf(head, 0.06, 0.41) - 0.008, 0.035),
    ...BOTH.map((side) => lyingOn(head, side * 0.1, 0.355, 0.025, c.cheek)),
    part(ball(0.017, 0), c.nose, { p: [0, 0.38, frontOf(head, 0, 0.38) + 0.01], s: [1.3, 0.9, 0.8] }),
  ]);
}
