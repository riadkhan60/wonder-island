/**
 * The friends of Whistle Junction, and the fawns Milo brings home, as painted
 * geometries, each made by the same rules as every friend (see `friendParts`,
 * which lists them): facing +z, feet on the origin, with the eyes and the
 * arms kept apart so they can move.
 *
 * Daphne the deer, Clyde the horse and Angus the moose stand on four long
 * legs; Maggie the magpie and Gilbert the rooster on two thin ones; and
 * Pippa the porcupine and Freddie the ferret upright on their hind feet.
 */
import * as THREE from "three";
import { at, ball, capsule, cone, cylinder, disc, merge, paint, paintGradient, part, rod, skin, torus, tube, turned, turnTo, type TubeJoint, type Vec3 } from "../lib/geometry";
import { FRIENDS } from "../lib/palette";
import { type Bump, type BumpLook, lookingOut, lyingOn, onEgg, patch, type PatchLook, placeAt, towards } from "./eggs";
import { egg, eyePair, longLeg, skinZ, topOf, type Egg, type FriendModel } from "./friendParts";
import { grown, hemmed, looped } from "./harbourFriends";
import { littleEyes, softLeg } from "./littleParts";

type Piece = THREE.BufferGeometry;

const UP = new THREE.Vector3(0, 1, 0);
const AHEAD = new THREE.Vector3(0, 0, 1);

/** The same thing on the left and on the right. */
const both = (make: (side: number) => Piece[]): Piece[] => [...make(-1), ...make(1)];

/** A round pink cheek on a head. */
const cheek = (head: Egg, side: number, x: number, y: number, size: number, colour: string): Piece => lyingOn(head, side * x, y, size, colour, { rings: 3 });

/** A round spot in a coat, wherever on the body: `way` leads to it from the middle, as if the body were a ball. */
export function spotOn(on: Egg, way: Vec3, size: number, colour: string, look: BumpLook = { sides: 10, rings: 1, proud: 0.002, hem: false }): Piece {
  const { p, n } = towards(on, new THREE.Vector3(...way));
  return lookingOut(on, { centre: [p.x, p.y, p.z], radii: [size, size, size * 0.24], turn: turnTo(n, AHEAD) }, colour, look);
}

/** A smile, or a small mouth. */
const smile = (on: Egg, y: number, size: number, colour: string): Piece => looped(on, 0, y, size, 0.011, 0.004, colour);

/** An ear standing up, its middle at the origin: coloured in front where it is open. */
export const ear = (radii: Vec3, inside: Bump, coat: string, colour: string, detail = 1): Piece => {
  const whole: Egg = { centre: [0, 0, 0], radii };
  return merge([part(egg(whole, detail), coat), lookingOut(whole, inside, colour, { sides: 14, rings: 2, proud: 0.004 })]);
};

/** Long soft ears held out to the sides, pink inside: a deer's, or a moose's. */
const sideEars = (c: { coat: string; earInside: string }, x: number, y: number, z: number, long: number): Piece[] =>
  both((side) => [at(ear([long * 0.42, long, 0.05], { centre: [0, 0, 0.032], radii: [long * 0.26, long * 0.75, 0.03] }, c.coat, c.earInside), { p: [side * x, y, z], r: [0, 0, -side * 1.05] })]);

/** The front of a body: where somebody who looks straight at it meets it at (x, y), and the way its skin faces there. */
function frontOf(body: Piece): (x: number, y: number) => { p: THREE.Vector3; n: THREE.Vector3 } {
  const mesh = new THREE.Mesh(body);
  return (x, y) => {
    const [hit] = new THREE.Raycaster(new THREE.Vector3(x, y, 10), new THREE.Vector3(0, 0, -1)).intersectObject(mesh);
    return { p: hit.point, n: hit.normal! };
  };
}

/** An oval painted on the front of a body that is no egg: a flat patch, moved back until it lies on the skin. */
function ovalOn(body: Piece, x: number, y: number, wide: number, high: number, colour: string, { proud = 0.008, ...look }: PatchLook): Piece {
  const front = frontOf(body);
  const oval = patch({ centre: [x, y, 0], radii: [100, 100, 100] }, [0, 0], wide, high, colour, { hem: false, ...look });
  const { position, normal } = oval.attributes;
  for (let i = 0; i < position.count; i++) {
    const { p, n } = front(position.getX(i), position.getY(i));
    p.addScaledVector(n, proud);
    position.setXYZ(i, p.x, p.y, p.z);
    normal.setXYZ(i, n.x, n.y, n.z);
  }
  return oval;
}

/** A peaked cap: a band round the head, a crown over it, a dark peak in front and a badge. Its foot is at `y`. */
function cap(colours: { cap: string; band: string; peak: string; badge: string }, at0: Vec3, radius: number, high: number): Piece[] {
  const [x, y, z] = at0;
  return [
    part(cylinder(radius, radius, high * 0.4, 16), colours.band, { p: [x, y + high * 0.2, z] }),
    part(cylinder(radius * 1.18, radius * 1.02, high * 0.6, 16), colours.cap, { p: [x, y + high * 0.7, z] }),
    part(cylinder(radius * 0.85, radius * 0.85, 0.02, 14), colours.peak, { p: [x, y + 0.012, z + radius * 0.62], r: [0.16, 0, 0], s: [1, 1, 0.8] }),
    part(ball(radius * 0.2, 1), colours.badge, { p: [x, y + high * 0.48, z + radius * 1.08], s: [1, 1, 0.4] }),
  ];
}

/** A kerchief: a band round the neck, `lean` higher in front than behind, and a corner of it hanging down on the chest. */
export function kerchief(body: Piece, colour: string, y: number, z: number, radius: number, thick: number, lean = 0.2): Piece[] {
  const front = frontOf(body);
  const top = y + radius * Math.sin(lean);
  const corner = [0, 1, 2, 3].map((row) =>
    [-1, -0.5, 0, 0.5, 1].map((across): Vec3 => {
      const [x, low] = [across * radius * 0.62 * (1 - row / 3), top - thick * 0.4 - (row / 3) * radius * 1.05];
      return [x, low, front(x, low).p.z + 0.022 + 0.012 * (1 - Math.abs(across))];
    }),
  );
  return [part(torus(radius, thick, 16, 6), colour, { p: [0, y, z], r: [Math.PI / 2 - lean, 0, 0] }), part(skin(corner), colour)];
}

// ---------------------------------------------------------------------------
// Daphne the Deer: russet, with a white-spotted back, big soft ears, long
// lashes and a garland of bluebells round her neck
// ---------------------------------------------------------------------------

export function buildDeer(): FriendModel {
  const c = FRIENDS.deer;
  const trunk: Egg = { centre: [0, 0.98, -0.14], radii: [0.32, 0.33, 0.56] };
  const head: Egg = { centre: [0, 1.7, 0.42], radii: [0.23, 0.23, 0.25] };
  const muzzle: Egg = { centre: [0, 1.58, 0.62], radii: [0.12, 0.105, 0.15] };
  const eyeX = 0.115;
  const eyeY = 1.74;
  const shoulder = 0.86;
  const leg = () => longLeg(shoulder, 0.075, 3, (piece) => paintGradient(piece, c.shade, c.coat), c.hoof);
  const spots: Vec3[] = [];
  for (const side of [-1, 1]) for (const [angle, z] of [[0.35, -0.42], [0.75, -0.3], [0.35, -0.16], [0.8, -0.02], [0.4, 0.08], [1.05, -0.5], [1.1, -0.16]] as const) spots.push([side * Math.sin(angle), Math.cos(angle), z]);
  const back = paintGradient(egg(trunk, 3), c.belly, c.coat);
  const neck = grown(paintGradient(tube([{ p: [0, 1.1, 0.24], r: 0.17 }, { p: [0, 1.38, 0.34], r: 0.13 }, { p: [0, 1.6, 0.38], r: 0.13 }], 12, 5), c.shade, c.coat), trunk, c.belly, c.coat);
  const body = merge([
    back,
    leg().translate(-0.17, shoulder, -0.5),
    leg().translate(0.17, shoulder, -0.5),
    ...spots.map(([x, y, z]) => {
      const along = (z - trunk.centre[2]) / trunk.radii[2];
      const ring = Math.sqrt(1 - along * along);
      return spotOn(trunk, [x * ring, y * ring, along], 0.038, c.spot);
    }),
    part(ball(0.1, 1), c.tail, { p: [0, 1.14, -0.68], r: [0.6, 0, 0], s: [0.7, 1.2, 0.6] }),
    neck,
    ovalOn(merge([back, neck]), 0, 1.12, 0.105, 0.14, c.belly, { sides: 18, rings: 4, proud: 0.012 }),
    paintGradient(egg(head, 3), c.shade, c.coat),
    lookingOut(head, muzzle, c.belly),
    part(ball(0.045, 1), c.nose, { p: [0, 1.63, skinZ(muzzle, 0, 1.63) + 0.005], s: [1.2, 0.85, 0.8] }),
    smile(muzzle, 1.53, 0.035, c.nose),
    ...both((side) => [cheek(head, side, 0.16, 1.63, 0.05, c.cheek)]),
    ...both((side) => [0.25, 0.8].map((tilt) => part(cone(0.012, 0.055, 4), c.nose, { p: [side * (eyeX + 0.03 * tilt), eyeY + 0.06, skinZ(head, eyeX, eyeY + 0.06) + 0.006], r: [0.3, 0, -side * tilt] }))),
    ...sideEars(c, 0.27, 1.88, 0.36, 0.17),
    // A garland of bluebells and ferns.
    part(torus(0.185, 0.04, 16, 6), c.leaf, { p: [0, 1.3, 0.31], r: [Math.PI / 2 + 0.3, 0, 0] }),
    ...[-1.1, -0.55, 0, 0.55, 1.1].flatMap((angle) => {
      const p: Vec3 = [Math.sin(angle) * 0.215, 1.21 - Math.cos(angle) * 0.03, 0.31 + Math.cos(angle) * 0.215];
      return [part(cone(0.052, 0.1, 7), c.petal, { p }), part(ball(0.02, 0), c.heart, { p: [p[0], p[1] - 0.05, p[2]] })];
    }),
  ]);
  return {
    body,
    eyes: eyePair(eyeX, skinZ(head, eyeX, eyeY) - 0.012, 0.055),
    arm: leg(),
    base: null,
    lift: 0,
    rig: { eyes: [0, eyeY, 0], armLeft: [-0.17, shoulder, 0.2], armRight: [0.17, shoulder, 0.2] },
    height: topOf(body),
    armRest: 0.06,
    radius: 0.7,
  };
}

// ---------------------------------------------------------------------------
// Clyde the Horse: a chestnut carthorse with a white blaze and white feathery
// feet, in a stationmaster's blue cap with a gold band
// ---------------------------------------------------------------------------

export function buildHorse(): FriendModel {
  const c = FRIENDS.horse;
  const trunk: Egg = { centre: [0, 1.02, -0.14], radii: [0.4, 0.4, 0.62] };
  const head: Egg = { centre: [0, 1.72, 0.5], radii: [0.24, 0.27, 0.27] };
  const muzzle: Egg = { centre: [0, 1.48, 0.74], radii: [0.17, 0.16, 0.18] };
  const eyeX = 0.13;
  const eyeY = 1.76;
  const shoulder = 0.86;
  // The feathers are as many-sided as the leg, so that their top lies snug all round it.
  const leg = () =>
    merge([
      longLeg(shoulder, 0.105, 3, (piece) => paintGradient(piece, c.shade, c.coat), c.hoof),
      part(turned([[0, 0.055], [0.14, 0.055], [0.168, 0.095], [0.145, 0.155], [0.1, 0.21]], 8), c.feather, { p: [0, -shoulder, 0] }),
    ]);
  const nostril = (side: number) => part(ball(0.022, 1), c.nose, { p: [side * 0.065, 1.51, skinZ(muzzle, 0.065, 1.51) - 0.004], s: [1, 0.7, 0.6] });
  const mane: TubeJoint[] = [
    { p: [0, 1.24, 0.1], r: 0.08 },
    { p: [0, 1.5, 0.22], r: 0.09 },
    { p: [0, 1.75, 0.25], r: 0.085 },
    { p: [0, 1.93, 0.36], r: 0.06 },
  ];
  const body = merge([
    paintGradient(egg(trunk, 3), c.shade, c.coat),
    leg().translate(-0.22, shoulder, -0.54),
    leg().translate(0.22, shoulder, -0.54),
    paint(tube([{ p: [0, 1.2, -0.72], r: 0.05 }, { p: [0, 1.0, -0.86], r: 0.09 }, { p: [0, 0.62, -0.88], r: 0.05 }], 8, 3), c.mane),
    grown(paintGradient(tube([{ p: [0, 1.14, 0.26], r: 0.24 }, { p: [0, 1.42, 0.38], r: 0.19 }, { p: [0, 1.62, 0.45], r: 0.17 }], 12, 4), c.shade, c.coat), trunk, c.shade, c.coat),
    paint(tube(mane, 8, 3), c.mane),
    paintGradient(egg(head, 3), c.shade, c.coat),
    lookingOut(head, muzzle, c.feather),
    // The white blaze down his face, from between his eyes to his nose.
    patch(head, placeAt(head, 0, 1.73), 0.05, 0.16, c.feather, { sides: 14, rings: 2 }),
    nostril(-1),
    nostril(1),
    smile(muzzle, 1.41, 0.05, c.nose),
    ...both((side) => [
      cheek(head, side, 0.18, 1.62, 0.055, c.cheek),
      part(cone(0.065, 0.2, 7), c.coat, { p: [side * 0.2, 1.99, 0.4], r: [0, 0, -side * 0.35], s: [1, 1, 0.6] }),
    ]),
    ...cap(c, [0, 1.92, 0.5], 0.18, 0.15),
  ]);
  return {
    body,
    eyes: eyePair(eyeX, skinZ(head, eyeX, eyeY) - 0.008, 0.056),
    arm: leg(),
    base: null,
    lift: 0,
    rig: { eyes: [0, eyeY, 0], armLeft: [-0.22, shoulder, 0.26], armRight: [0.22, shoulder, 0.26] },
    height: topOf(body),
    armRest: 0.06,
    radius: 0.75,
  };
}

// ---------------------------------------------------------------------------
// Angus the Moose: big and dark, with broad flat antlers, a long soft nose, a
// beard, and a signalman's waistcoat of green
// ---------------------------------------------------------------------------

/** One broad antler, like an open hand: a stalk, a flat palm and round-tipped fingers along its edge. */
function antler(side: number, colour: string): Piece[] {
  const root: Vec3 = [side * 0.09, 1.93, 0.364];
  const palm: Vec3 = [side * 0.42, 2.1, 0.33];
  const fingers = [-0.35, 0.15, 0.65, 1.15].map((angle) => {
    const from: Vec3 = [palm[0] + side * Math.cos(angle) * 0.12, palm[1] + Math.sin(angle) * 0.07, palm[2]];
    const to: Vec3 = [palm[0] + side * Math.cos(angle) * 0.27, palm[1] + Math.sin(angle) * 0.24, palm[2] + 0.02];
    return tube([{ p: from, r: 0.045 }, { p: to, r: 0.028 }], 6, 1);
  });
  return [
    part(rod(root, palm, 0.04, 7), colour),
    part(ball(1, 1), colour, { p: palm, r: [0, 0, side * 0.35], s: [0.18, 0.1, 0.045] }),
    ...fingers.map((finger) => part(finger, colour)),
  ];
}

/** A band of cloth round a four-legged body, from `back` to `front` along it, its two hems turned in against the coat. */
function wrapped(on: Egg, back: number, front: number, colour: string): Piece {
  const rows = [[back, -0.012], [back, 0.012], [(back + front) / 2, 0.012], [front, 0.012], [front, -0.012]].map(([z, proud]) => {
    const along = (z - on.centre[2]) / on.radii[2];
    const ring = Math.sqrt(1 - along * along);
    return Array.from({ length: 25 }, (_, i): Vec3 => {
      const { p, n } = towards(on, new THREE.Vector3(Math.sin((i / 24) * Math.PI * 2) * ring, -Math.cos((i / 24) * Math.PI * 2) * ring, along));
      return p.addScaledVector(n, proud).toArray();
    });
  });
  const cloth = part(skin(rows, true), colour);
  // Lit as the body under it is, with no seam where its two ends meet.
  const { position, normal } = cloth.attributes;
  for (let i = 0; i < position.count; i++) {
    const { n } = towards(on, new THREE.Vector3((position.getX(i) - on.centre[0]) / on.radii[0], (position.getY(i) - on.centre[1]) / on.radii[1], (position.getZ(i) - on.centre[2]) / on.radii[2]));
    normal.setXYZ(i, n.x, n.y, n.z);
  }
  return cloth;
}

export function buildMoose(): FriendModel {
  const c = FRIENDS.moose;
  const trunk: Egg = { centre: [0, 1.06, -0.16], radii: [0.42, 0.43, 0.6] };
  const head: Egg = { centre: [0, 1.74, 0.44], radii: [0.23, 0.24, 0.26] };
  const muzzle: Egg = { centre: [0, 1.5, 0.7], radii: [0.17, 0.19, 0.2] };
  const eyeX = 0.13;
  const eyeY = 1.79;
  const shoulder = 0.9;
  const leg = () => longLeg(shoulder, 0.1, 3, (piece) => paintGradient(piece, c.legs, c.coat), c.hoof);
  const nostril = (side: number) => part(ball(0.03, 1), c.nose, { p: [side * 0.08, 1.52, skinZ(muzzle, 0.08, 1.52) - 0.006], s: [0.8, 1, 0.5] });
  const body = merge([
    paintGradient(egg(trunk, 3), c.shade, c.coat),
    // His waistcoat goes round his middle, open at the front, with a brass button on each side.
    wrapped(trunk, -0.15, 0.16, c.waistcoat),
    ...both((side) => [spotOn(trunk, [side * 0.85, 0.4, 0.42], 0.045, c.button, { sides: 12, rings: 2, proud: 0.014 })]),
    leg().translate(-0.24, shoulder, -0.52),
    leg().translate(0.24, shoulder, -0.52),
    part(ball(0.07, 1), c.shade, { p: [0, 1.2, -0.76], s: [0.8, 1.2, 0.7] }),
    grown(paintGradient(tube([{ p: [0, 1.22, 0.22], r: 0.25 }, { p: [0, 1.5, 0.34], r: 0.2 }, { p: [0, 1.66, 0.4], r: 0.17 }], 12, 5), c.shade, c.coat), trunk, c.shade, c.coat),
    paintGradient(egg(head, 3), c.shade, c.coat),
    paintGradient(lookingOut(head, muzzle, c.muzzle), c.muzzle, c.coat),
    nostril(-1),
    nostril(1),
    smile(muzzle, 1.39, 0.05, c.nose),
    // The beard that hangs under a moose's chin.
    part(cone(0.075, 0.26, 7), c.shade, { p: [0, 1.25, 0.6], r: [Math.PI, 0, 0], s: [0.8, 1, 0.8] }),
    ...both((side) => [cheek(head, side, 0.17, 1.66, 0.052, c.cheek), ...antler(side, c.antler)]),
    ...sideEars(c, 0.27, 1.87, 0.4, 0.13),
  ]);
  return {
    body,
    eyes: eyePair(eyeX, skinZ(head, eyeX, eyeY) - 0.008, 0.055),
    arm: leg(),
    base: null,
    lift: 0,
    rig: { eyes: [0, eyeY, 0], armLeft: [-0.24, shoulder, 0.22], armRight: [0.24, shoulder, 0.22] },
    height: topOf(body),
    armRest: 0.06,
    radius: 0.75,
  };
}

// ---------------------------------------------------------------------------
// Maggie the Magpie: black and white with a shine of blue on her wings and
// long tail, and a ticket seller's red cap
// ---------------------------------------------------------------------------

/** Two thin legs with three toes in front and one behind, down from a round body. */
const birdLegs = (colour: string, x: number, top: number): Piece[] =>
  both((side) => [
    part(rod([side * x, top, 0], [side * x, 0.05, 0.02], 0.03, 6), colour),
    ...[-0.5, 0, 0.5, Math.PI].map((turn) => part(rod([side * x, 0.03, 0.02], [side * x + Math.sin(turn) * 0.13, 0.022, 0.02 + Math.cos(turn) * 0.13], 0.022, 5), colour)),
  ]);

export function buildMagpie(): FriendModel {
  const c = FRIENDS.magpie;
  const trunk: Egg = { centre: [0, 0.68, -0.02], radii: [0.34, 0.4, 0.36] };
  const head: Egg = { centre: [0, 1.18, 0.1], radii: [0.28, 0.27, 0.28] };
  const eyeX = 0.125;
  const eyeY = 1.22;
  const body = merge([
    paintGradient(egg(trunk, 3), c.dark, c.dark),
    // Her white front, clean from her tummy up to her dark bib.
    lookingOut(trunk, { centre: [0, 0.6, 0.1], radii: [0.27, 0.3, 0.285] }, c.white, { sides: 20 }),
    ...birdLegs(c.legs, 0.13, 0.36),
    // The long tail, low behind her, shining blue-green.
    part(ball(1, 1), c.sheen, { p: [0, 0.42, -0.62], r: [-0.35, 0, 0], s: [0.1, 0.035, 0.44] }),
    ...both((side) => [part(ball(1, 1), c.dark, { p: [side * 0.07, 0.44, -0.54], r: [-0.35, side * 0.12, 0], s: [0.07, 0.03, 0.34] })]),
    paintGradient(egg(head, 3), c.dark, c.dark),
    part(tube([{ p: [0, 1.14, 0.34], r: 0.06 }, { p: [0, 1.12, 0.47], r: 0.042 }, { p: [0, 1.09, 0.58], r: 0.014 }], 8, 2), c.beak),
    // Pale rings show her bright eyes on her dark face.
    ...both((side) => [
      lookingOut(head, { centre: [side * eyeX, eyeY, skinZ(head, eyeX, eyeY) - 0.018], radii: [0.085, 0.09, 0.03], turn: [0, side * 0.4, 0] }, c.ring, { sides: 18, rings: 3 }),
      cheek(head, side, 0.2, 1.11, 0.05, c.cheek),
    ]),
    ...cap(c, [0, 1.385, 0.08], 0.19, 0.16),
  ]);
  const wing: Egg = { centre: [-0.02, -0.2, -0.02], radii: [0.075, 0.29, 0.2] };
  const white: Egg = { centre: [-0.055, -0.1, 0.0], radii: [0.05, 0.13, 0.12] };
  const arm = merge([
    part(egg(wing, 2), c.dark),
    lookingOut(wing, white, c.white, { rings: 3 }),
    lookingOut([wing, white], { centre: [-0.045, -0.33, -0.05], radii: [0.05, 0.19, 0.13] }, c.sheen, { rings: 3 }),
  ]);
  return {
    body,
    eyes: eyePair(eyeX, skinZ(head, eyeX, eyeY) + 0.016, 0.056),
    arm,
    base: null,
    lift: 0,
    rig: { eyes: [0, eyeY, 0], armLeft: [-0.31, 0.86, 0], armRight: [0.31, 0.86, 0] },
    height: topOf(body),
    armRest: 0.14,
    radius: 0.6,
  };
}

// ---------------------------------------------------------------------------
// Gilbert the Rooster: warm gold, with a red comb and wattles, a plume of
// green tail feathers, and a waistcoat with a gold watch on a chain
// ---------------------------------------------------------------------------

export function buildRooster(): FriendModel {
  const c = FRIENDS.rooster;
  const trunk: Egg = { centre: [0, 0.7, -0.04], radii: [0.36, 0.4, 0.4] };
  const waistcoat: Egg = { centre: [0, 0.67, 0.05], radii: [0.345, 0.3, 0.36] };
  const head: Egg = { centre: [0, 1.32, 0.14], radii: [0.23, 0.23, 0.23] };
  const eyeX = 0.11;
  const eyeY = 1.36;
  const plume = (side: number, lean: number, rise: number, colour: string) =>
    part(
      tube([{ p: [side * 0.05, 0.84, -0.32], r: 0.06 }, { p: [side * lean * 0.6, 0.84 + rise, -0.58], r: 0.075 }, { p: [side * lean, 0.82 + rise * 0.8, -0.82], r: 0.055 }, { p: [side * lean * 1.1, 0.55 + rise * 0.5, -0.9], r: 0.015 }], 6, 3),
      colour,
    );
  const body = merge([
    paintGradient(egg(trunk, 3), c.shade, c.body),
    // The waistcoat, with a gold chain looped across it and the watch at its end.
    lookingOut(trunk, waistcoat, c.waistcoat, { sides: 24 }),
    looped(waistcoat, 0.04, 0.72, 0.1, 0.014, 0.014, c.gold, 2.2),
    at(merge([part(cylinder(0.06, 0.06, 0.025, 12), c.gold), part(disc(0.045, 12), c.white, { p: [0, 0.0135, 0] })]), { p: [0.15, 0.68, 0.385], r: [Math.PI / 2, 0, -0.35] }),
    ...birdLegs(c.beak, 0.14, 0.38),
    plume(-1, 0.26, 0.28, c.tail),
    plume(1, 0.26, 0.28, c.tail),
    plume(-1, 0.13, 0.42, c.tailDark),
    plume(1, 0.13, 0.42, c.tailDark),
    plume(1, 0.0, 0.52, c.tail),
    grown(paintGradient(tube([{ p: [0, 0.9, 0.04], r: 0.28 }, { p: [0, 1.1, 0.1], r: 0.19 }, { p: [0, 1.25, 0.13], r: 0.16 }], 12, 4), c.body, c.neck), trunk, c.shade, c.body),
    paintGradient(egg(head, 3), c.neck, c.neck),
    part(cone(0.07, 0.17, 8), c.beak, { p: [0, 1.31, 0.42], r: [Math.PI / 2 + 0.2, 0, 0] }),
    // Comb and wattles.
    ...[[0.26, 1.56, 0.06], [0.14, 1.6, 0.08], [0.02, 1.58, 0.075], [-0.08, 1.52, 0.06]].map(([z, y, r]) => part(ball(1, 1), c.comb, { p: [0, y, z], s: [0.035, r * 1.35, r] })),
    ...both((side) => [
      part(ball(1, 1), c.comb, { p: [side * 0.045, 1.18, 0.33], s: [0.035, 0.075, 0.035] }),
      cheek(head, side, 0.16, 1.27, 0.045, c.cheek),
    ]),
  ]);
  const wing: Egg = { centre: [-0.02, -0.18, -0.03], radii: [0.075, 0.25, 0.21] };
  const arm = merge([paintGradient(egg(wing, 2), c.wing, c.body), lookingOut(wing, { centre: [-0.03, -0.3, -0.07], radii: [0.06, 0.15, 0.14] }, c.tailDark, { rings: 3 })]);
  return {
    body,
    eyes: eyePair(eyeX, skinZ(head, eyeX, eyeY) - 0.012, 0.052),
    arm,
    base: null,
    lift: 0,
    rig: { eyes: [0, eyeY, 0], armLeft: [-0.33, 0.88, 0], armRight: [0.33, 0.88, 0] },
    height: topOf(body),
    armRest: 0.14,
    radius: 0.6,
  };
}

// ---------------------------------------------------------------------------
// Pippa the Porcupine: a round brown body, long dark quills with pale tips
// swept back all over her, and a yellow kerchief
// ---------------------------------------------------------------------------

export function buildPorcupine(): FriendModel {
  const c = FRIENDS.porcupine;
  const trunk: Egg = { centre: [0, 0.56, 0], radii: [0.36, 0.42, 0.34] };
  const head: Egg = { centre: [0, 1.06, 0.12], radii: [0.29, 0.27, 0.28] };
  const snout: Egg = { centre: [0, 0.98, 0.36], radii: [0.13, 0.1, 0.12] };
  const eyeX = 0.125;
  const eyeY = 1.1;
  const quills: Piece[] = [];
  const golden = Math.PI * (3 - Math.sqrt(5));
  const quill = (root: THREE.Vector3, way: THREE.Vector3, long: number) => {
    const tip = root.clone().addScaledVector(way, long);
    const middle = root.clone().addScaledVector(way, long * 0.6);
    quills.push(
      part(rod(root.toArray() as Vec3, middle.toArray() as Vec3, 0.024, 4), c.quill),
      part(cone(0.026, long * 0.4, 4), c.tip, { p: middle.clone().lerp(tip, 0.5).toArray() as Vec3, r: turnTo(way, UP) }),
    );
  };
  // Swept back and up from her back, and as a crest from the top of her head.
  for (let i = 0; i < 46; i++) {
    const y = 0.92 - (i / 46) * 1.35;
    const ring = Math.sqrt(1 - Math.min(1, y * y));
    const angle = i * golden;
    const out = new THREE.Vector3(Math.cos(angle) * ring, y, Math.sin(angle) * ring);
    if (out.z > -0.05) out.z = -out.z - 0.1;
    const root = new THREE.Vector3(trunk.centre[0] + out.x * trunk.radii[0] * 0.92, trunk.centre[1] + 0.08 + out.y * trunk.radii[1] * 0.92, trunk.centre[2] + out.z * trunk.radii[2] * 0.92);
    quill(root, new THREE.Vector3(out.x * 0.75, 0.35 + out.y * 0.3, out.z - 0.55).normalize(), 0.42);
  }
  for (let i = 0; i < 22; i++) {
    const across = ((i * 7) % 11) / 5 - 1;
    const back = Math.floor(i / 11) * 0.3 + 0.08;
    const root = new THREE.Vector3(across * 0.2, 1.06 + 0.25 * Math.sqrt(Math.max(0.05, 1 - (across * 0.7) ** 2 - back * back)), 0.12 - back * 0.55);
    quill(root, new THREE.Vector3(across * 0.55, 0.85, -0.6 - back * 0.6).normalize(), 0.34);
  }
  const foot = (side: number) => part(ball(1, 1), c.paw, { p: [side * 0.17, 0.055, 0.12], s: [0.11, 0.055, 0.17] });
  const round = paintGradient(egg(trunk, 3), c.shade, c.fur);
  const body = merge([
    round,
    patch(trunk, placeAt(trunk, 0, 0.5), 0.22, 0.25, c.belly, { sides: 20, rings: 3 }),
    foot(-1),
    foot(1),
    softLeg(-0.17, 0.03, 0.32, 0.11, c.shade, { foot: 0.12 }),
    softLeg(0.17, 0.03, 0.32, 0.11, c.shade, { foot: 0.12 }),
    ...quills,
    paintGradient(egg(head, 3), c.shade, c.fur),
    lookingOut(head, snout, c.belly),
    part(ball(0.05, 1), c.nose, { p: [0, 1.03, skinZ(snout, 0, 1.03) + 0.004], s: [1.2, 0.85, 0.8] }),
    smile(snout, 0.94, 0.036, c.nose),
    ...both((side) => [
      cheek(head, side, 0.2, 0.99, 0.055, c.cheek),
      at(ear([0.07, 0.075, 0.04], { centre: [0, 0, 0.03], radii: [0.043, 0.048, 0.02] }, c.shade, c.earInside), { p: [side * 0.25, 1.24, 0.08] }),
    ]),
    ...kerchief(round, c.scarf, 0.875, 0.065, 0.225, 0.05, -0.28),
  ]);
  return {
    body,
    eyes: eyePair(eyeX, skinZ(head, eyeX, eyeY) - 0.008, 0.058),
    arm: merge([paintGradient(capsuleArm(0.075, 0.24), c.shade, c.fur), part(ball(0.085, 1), c.paw, { p: [0, -0.33, 0.01] })]),
    base: null,
    lift: 0,
    rig: { eyes: [0, eyeY, 0], armLeft: [-0.31, 0.76, 0.05], armRight: [0.31, 0.76, 0.05] },
    height: topOf(body),
    armRest: 0.24,
    radius: 0.65,
  };
}

/** A soft round arm hanging from its shoulder at the origin. */
const capsuleArm = (radius: number, long: number): Piece => at(capsule(radius, long, 8, 3), { p: [0, -radius * 0.4 - long / 2, 0] });

// ---------------------------------------------------------------------------
// Freddie the Ferret: long and slim and cream, with a dark mask, a striped
// engine driver's cap and a red kerchief
// ---------------------------------------------------------------------------

export function buildFerret(): FriendModel {
  const c = FRIENDS.ferret;
  const head: Egg = { centre: [0, 1.24, 0.1], radii: [0.25, 0.225, 0.26] };
  const snout: Egg = { centre: [0, 1.17, 0.33], radii: [0.12, 0.09, 0.12] };
  const eyeX = 0.115;
  const eyeY = 1.27;
  const foot = (side: number) => part(ball(1, 1), c.dark, { p: [side * 0.13, 0.05, 0.1], s: [0.09, 0.05, 0.16] });
  const crown: Egg = { centre: [0, 1.52, 0.06], radii: [0.25, 0.095, 0.25] };
  // The stripes run up over the crown of his cap, each as wide at its top as at its foot.
  const stripes = Array.from({ length: 8 }, (_, i) => {
    const angle = (i / 8) * Math.PI * 2;
    const rows = [-0.6, -0.35, -0.1, 0.2, 0.55, 0.9, 1.2].map((up) =>
      [-1, 1].map((side) => {
        const { p, n } = onEgg(crown, [angle + (side * 0.024) / (crown.radii[0] * Math.cos(up)), up]);
        return p.addScaledVector(n, 0.006).toArray() as Vec3;
      }),
    );
    return part(skin(rows, true), c.capStripe);
  });
  const long = paintGradient(tube([{ p: [0, 0.28, 0], r: 0.24 }, { p: [0, 0.5, -0.02], r: 0.27 }, { p: [0, 0.8, 0], r: 0.22 }, { p: [0, 1.08, 0.04], r: 0.18 }], 14, 4), c.shade, c.fur);
  /** The round foot of his body, as two eggs: what his legs look out of. */
  const seat: Egg[] = [{ centre: [0, 0.28, 0], radii: [0.24, 0.24, 0.24] }, { centre: [0, 0.5, -0.02], radii: [0.27, 0.5, 0.27] }];
  const skinned = new THREE.Mesh(long);
  const hindLeg = (side: number): Piece => {
    const leg = lookingOut(seat, { centre: [side * 0.13, 0.13, 0.01], radii: [0.108, 0.14, 0.12] }, c.dark, { sides: 14, hem: false });
    // His body is a little slimmer than the two eggs, so the edge of the leg is drawn in onto it.
    const { position } = leg.attributes;
    for (let i = position.count - 14; i < position.count; i++) {
      const p = new THREE.Vector3().fromBufferAttribute(position, i);
      const inside = new THREE.Vector3(0, Math.max(0.28, p.y), 0);
      const out = p.clone().sub(inside).normalize();
      const [hit] = new THREE.Raycaster(inside.clone().add(out), out.clone().negate()).intersectObject(skinned);
      p.copy(hit.point).addScaledVector(out, 0.004);
      position.setXYZ(i, p.x, p.y, p.z);
    }
    return hemmed(seat[0], leg, 14, c.dark);
  };
  const body = merge([
    long,
    ovalOn(long, 0, 0.54, 0.15, 0.28, c.belly, { sides: 20, rings: 5 }),
    foot(-1),
    foot(1),
    hindLeg(-1),
    hindLeg(1),
    paintGradient(tube([{ p: [0, 0.3, -0.2], r: 0.1 }, { p: [0.12, 0.2, -0.46], r: 0.1 }, { p: [0.32, 0.3, -0.6], r: 0.08 }, { p: [0.42, 0.52, -0.56], r: 0.02 }], 8, 3), c.dark, c.shade),
    paintGradient(egg(head, 3), c.fur, c.fur),
    lookingOut(head, snout, c.belly, { proud: 0.01 }),
    // The dark mask across his eyes.
    ...both((side) => [patch(head, placeAt(head, side * 0.13, eyeY), 0.105, 0.075, c.dark, { spin: side * 0.25, proud: 0.004, sides: 18, rings: 3 })]),
    part(ball(0.042, 1), c.nose, { p: [0, 1.21, skinZ(snout, 0, 1.21) + 0.004], s: [1.2, 0.85, 0.8] }),
    looped(snout, 0, 1.13, 0.034, 0.011, 0.008, c.mouth),
    ...both((side) => [
      cheek(head, side, 0.18, 1.16, 0.045, c.cheek),
      at(ear([0.065, 0.07, 0.04], { centre: [0, 0, 0.03], radii: [0.04, 0.044, 0.02] }, c.shade, c.earInside), { p: [side * 0.225, 1.4, 0.05] }),
    ]),
    part(cylinder(0.225, 0.21, 0.1, 16), c.cap, { p: [0, 1.46, 0.07] }),
    part(egg(crown, 2), c.cap),
    ...stripes,
    part(cylinder(0.19, 0.19, 0.02, 14), c.peak, { p: [0, 1.42, 0.22], r: [0.16, 0, 0], s: [1, 1, 0.8] }),
    ...kerchief(long, c.scarf, 1.0, 0.03, 0.2, 0.045),
  ]);
  return {
    body,
    eyes: eyePair(eyeX, skinZ(head, eyeX, eyeY) + 0.004, 0.052),
    arm: merge([paintGradient(capsuleArm(0.065, 0.26), c.dark, c.fur), part(ball(0.075, 1), c.dark, { p: [0, -0.34, 0.01] })]),
    base: null,
    lift: 0,
    rig: { eyes: [0, eyeY, 0], armLeft: [-0.23, 0.86, 0.03], armRight: [0.23, 0.86, 0.03] },
    height: topOf(body),
    armRest: 0.2,
    radius: 0.6,
  };
}

// ---------------------------------------------------------------------------
// The fawns: Daphne in little, with white spots and ears too big for them
// ---------------------------------------------------------------------------

export function buildFawn(): Piece {
  const c = FRIENDS.fawn;
  const head: Egg = { centre: [0, 0.5, 0.13], radii: [0.125, 0.115, 0.125] };
  const muzzle: Egg = { centre: [0, 0.45, 0.22], radii: [0.06, 0.05, 0.065] };
  const trunk: Egg = { centre: [0, 0.3, -0.05], radii: [0.12, 0.12, 0.19] };
  const leg = (x: number, z: number): Piece[] => [softLeg(x, z, 0.28, 0.026, c.coat, { foot: 0.024, sides: 6 }), part(cylinder(0.028, 0.032, 0.04, 6), c.hoof, { p: [x, 0.02, z] })];
  return merge([
    paintGradient(egg(trunk, 2), c.belly, c.coat),
    ...leg(-0.065, 0.07),
    ...leg(0.065, 0.07),
    ...leg(-0.065, -0.16),
    ...leg(0.065, -0.16),
    ...both((side) => ([[0.45, -0.14], [0.95, -0.07], [0.45, 0.0], [0.95, -0.17]] as const).map(([angle, z]) => {
      const along = (z - trunk.centre[2]) / trunk.radii[2];
      const ring = Math.sqrt(1 - along * along);
      return spotOn(trunk, [side * Math.sin(angle) * ring, Math.cos(angle) * ring, along], 0.018, c.spot);
    })),
    part(ball(0.04, 1), c.spot, { p: [0, 0.36, -0.235], s: [0.7, 1.1, 0.6] }),
    grown(part(tube([{ p: [0, 0.34, 0.06], r: 0.07 }, { p: [0, 0.44, 0.1], r: 0.055 }], 9, 3), c.coat), trunk, c.belly, c.coat),
    paintGradient(egg(head, 3), c.shade, c.coat),
    lookingOut(head, muzzle, c.belly, { sides: 12, rings: 3 }),
    part(ball(0.022, 1), c.nose, { p: [0, 0.47, skinZ(muzzle, 0, 0.47) + 0.004], s: [1.2, 0.85, 1] }),
    ...littleEyes(0.062, 0.52, skinZ(head, 0.062, 0.52) - 0.004, 0.026),
    ...both((side) => [
      at(ear([0.036, 0.08, 0.025], { centre: [0, 0, 0.017], radii: [0.022, 0.058, 0.012] }, c.coat, c.earInside), { p: [side * 0.145, 0.59, 0.1], r: [0, 0, -side * 1] }),
      lyingOn(head, side * 0.09, 0.465, 0.026, c.cheek, { rings: 2 }),
    ]),
  ]);
}
