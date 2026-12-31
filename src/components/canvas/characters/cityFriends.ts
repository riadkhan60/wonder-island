/**
 * The friends of Cogwheel City, and Kora's joeys: seven animals who make
 * things, each wearing something they work with. Built the same way as the
 * friends of the other worlds (see friendParts, which lists them).
 */
import * as THREE from "three";
import { at, ball, box, capsule, cone, cylinder, dome, merge, mirrored, paintFaces, paintGradient, part, rod, sheet, skin, softBox, torus, tube, turned, turnTo, type TubeJoint, type Vec3 } from "../lib/geometry";
import { FRIENDS } from "../lib/palette";
import { type BumpLook, lookingOut, lyingOn, patch, type Place, placeAt } from "./eggs";
import { egg, eyePair, skinZ, topOf, type Egg, type FriendModel } from "./friendParts";
import { banded, looped, outOf } from "./harbourFriends";
import { littleEyes, softLeg } from "./littleParts";
import { ear, kerchief, spotOn } from "./railwayFriends";

type Piece = THREE.BufferGeometry;

const FORWARD = new THREE.Vector3(0, 0, 1);
const BOTH = [-1, 1] as const;

const cheeks = (of: Egg, x: number, y: number, color: string, size = 0.062, look: BumpLook = { rings: 3 }) => BOTH.map((side) => lyingOn(of, side * x, y, size, color, { high: 0.72, ...look }));

/** Pink cheeks that lie whole over the edge where a face, a muzzle and the fur beside them meet. */
const cheeksOver = (eggs: readonly Egg[], x: number, y: number, color: string, size: number) =>
  BOTH.map((side) => {
    const { centre, radii } = eggs.reduce((front, each) => (skinZ(each, side * x, y) > skinZ(front, side * x, y) ? each : front));
    const z = skinZ({ centre, radii }, side * x, y);
    const out = new THREE.Vector3((side * x - centre[0]) / radii[0] ** 2, (y - centre[1]) / radii[1] ** 2, (z - centre[2]) / radii[2] ** 2).normalize();
    return lookingOut(eggs, { centre: [side * x, y, z], radii: [size, size * 0.72, size * 0.3], turn: turnTo(out, FORWARD) }, color, { sides: 12, rings: 3, proud: 0.012, hem: false });
  });

/** A smile on the front of an egg: half a ring, open at the top. */
const smile = (of: Egg, y: number, wide: number, color: string, thick = 0.013) => looped(of, 0, y + wide * 0.4, wide, thick, 0.008, color, Math.PI, 2);

/** A hand or a paw that comes out of the round end of an arm: the end is as thick as `radius`, and its middle is at `low`. */
function handOn(radius: number, low: number, hand: Egg, color: string, sides = 14): Piece {
  const end: Egg = { centre: [0, low, 0], radii: [radius, radius, radius] };
  return lookingOut(end, hand, color, { sides, rings: 4, proud: 0.004 });
}

/** A round spot in a coat, its edge turned in, so that no light shows under it where it is seen from the side. */
const spotIn = (on: Egg, way: Vec3, size: number, color: string) => spotOn(on, way, size, color, { sides: 10, rings: 1, proud: 0.002 });

/** Where somebody comes out of eggs pushed into each other who sets off from inside them, `way` being as long as one. */
function outAlong(eggs: readonly Egg[], from: Vec3, way: THREE.Vector3, proud: number): Vec3 {
  const far = eggs.map(({ centre, radii }) => {
    // As if the egg were a ball of radius one.
    const step = new THREE.Vector3(way.x / radii[0], way.y / radii[1], way.z / radii[2]);
    const start = new THREE.Vector3((from[0] - centre[0]) / radii[0], (from[1] - centre[1]) / radii[1], (from[2] - centre[2]) / radii[2]);
    const [a, b, c] = [step.lengthSq(), step.dot(start), start.lengthSq() - 1];
    return b * b < a * c ? 0 : (Math.sqrt(b * b - a * c) - b) / a;
  });
  return way.clone().multiplyScalar(Math.max(...far) + proud).add(new THREE.Vector3(...from)).toArray();
}

/** The same, the way given as a place: `round` turns from the front towards +x, and `up` climbs. */
const outside = (eggs: readonly Egg[], from: Vec3, [round, up]: Place, proud: number): Vec3 =>
  outAlong(eggs, from, new THREE.Vector3(Math.cos(up) * Math.sin(round), Math.sin(up), Math.cos(up) * Math.cos(round)), proud);

/** What lies on one egg, lifted onto another wherever that one stands further out: a patch that goes on over the edge of a face. */
function alsoOn(other: Egg, on: Egg, piece: Piece, proud: number): Piece {
  const { position } = piece.attributes;
  const [centre, p] = [new THREE.Vector3(...on.centre), new THREE.Vector3()];
  for (let i = 0; i < position.count; i++) {
    const far = p.fromBufferAttribute(position, i).sub(centre).length();
    const there = new THREE.Vector3(...outAlong([other], on.centre, p.normalize(), proud));
    if (there.distanceTo(centre) > far) position.setXYZ(i, there.x, there.y, there.z);
  }
  return piece;
}

/** The strap of an apron, lying on a body: up from the left corner of the apron, round behind the neck and down to the other. `half` leads to the middle of the back. */
function neckStrap(eggs: readonly Egg[], from: Vec3, half: readonly Place[], thick: number, color: string): Piece {
  const way = [...half, ...half.slice(0, -1).reverse().map(([round, up]): Place => [2 * Math.PI - round, up])];
  return part(tube(way.map((place) => ({ p: outside(eggs, from, place, thick * 0.4), r: thick })), 6, 2), color);
}

/** A wide smile drawn along the skin of an egg, its two ends `rise` higher than its middle. */
const grin = (of: Egg, y: number, wide: number, rise: number, color: string, thick = 0.013) =>
  part(tube([-1, -0.5, 0, 0.5, 1].map((t) => ({ p: [t * wide, y + rise * t * t, skinZ(of, t * wide, y + rise * t * t) + 0.003] as Vec3, r: thick })), 5, 2), color);

/** Two dark eyes with a spark of light in each, a little proud of the front of a head: further forward for whoever has a mask or a brow round them. */
const eyesOn = (head: Egg, x: number, y: number, radius: number, proud = -0.012) => eyePair(x, skinZ(head, x, y) + proud, radius);

const feet = (color: string, x: number, z: number, size = 0.14) => BOTH.map((side) => part(ball(size, 1), color, { p: [side * x, size * 0.5, z], s: [1, 0.5, 1.4] }));

/** A band that hugs an egg from one height up to another: a belt, or the strap of a pair of goggles. */
function band(of: Egg, low: number, high: number, color: string, proud = 0.02): Piece {
  const line: [number, number][] = [];
  const out = (y: number) => Math.sqrt(Math.max(0, 1 - ((y - of.centre[1]) / of.radii[1]) ** 2));
  for (let i = 0; i <= 4; i++) {
    const y = low + ((high - low) * i) / 4;
    line.push([out(y) + (i === 0 || i === 4 ? 0 : proud / of.radii[0]), y]);
  }
  return part(turned(line, 24), color, { p: [of.centre[0], 0, of.centre[2]], s: [of.radii[0], 1, of.radii[2]] });
}

/** A tail with bands of two colours by turns along it, each two rings of the tube long, `steps` rings to a joint. */
const ringed = (joints: readonly TubeJoint[], bands: number, steps: number, colours: readonly [string, string]): Piece =>
  banded(joints, 8, steps, (along) => colours[Math.max(0, Math.min(bands - 1, Math.floor((along * steps) / 2))) % 2]);

/** A friend put together from their parts. */
function friend(parts: Piece[], eyes: Piece, eyeY: number, arm: Piece, shoulder: Vec3, radius: number, armRest = 0.18): FriendModel {
  const body = merge(parts);
  return {
    body,
    eyes,
    arm,
    base: null,
    lift: 0,
    rig: { eyes: [0, eyeY, 0], armLeft: [-shoulder[0], shoulder[1], shoulder[2]], armRight: shoulder },
    height: topOf(body),
    armRest,
    radius,
  };
}

// ---------------------------------------------------------------------------
// Kora the Koala: soft silver, big fluffy ears, a great dark nose, an orange
// apron with a pouch for whoever is tired, and a sprig of gum leaves
// ---------------------------------------------------------------------------

/** A round ear, pale inside, with soft fluff along its outer rim. */
function fluffyEar(side: number, [x, y, z]: Vec3, size: number, fur: string, inside: string, fluff: number): Piece[] {
  const big = fluff > 3;
  const whole: Egg = { centre: [side * x, y, z], radii: [size, size, size * 0.5] };
  const open: Egg = { centre: [side * x, y - size * 0.06, z + size * 0.3], radii: [size * 0.7, size * 0.7, size * 0.32] };
  return [
    part(egg(whole, big ? 2 : 1), fur),
    lookingOut(whole, open, inside, { sides: big ? 18 : 12, rings: big ? 3 : 2, proud: size * 0.02, hem: big }),
    ...Array.from({ length: fluff }, (_, i) => {
      const angle = -0.75 + (i / Math.max(1, fluff - 1)) * 1.7;
      const tuft: Egg = { centre: [side * (x + Math.cos(angle) * size * 0.72), y + Math.sin(angle) * size * 0.72, z + size * 0.28], radii: [size * 0.26, size * 0.26, size * 0.2] };
      return lookingOut([whole, open], tuft, inside, { sides: big ? 9 : 7, rings: 2, proud: size * 0.02, hem: false });
    }),
  ];
}

export function buildKoala(): FriendModel {
  const c = FRIENDS.koala;
  const trunk: Egg = { centre: [0, 0.6, 0], radii: [0.46, 0.54, 0.42] };
  const head: Egg = { centre: [0, 1.31, 0.05], radii: [0.44, 0.38, 0.37] };
  const apron: Egg = { centre: [0, 0.54, 0.07], radii: [0.4, 0.42, 0.4] };
  const chin: Egg = { centre: [0, 1.13, 0.24], radii: [0.2, 0.13, 0.17] };
  const eyeY = 1.38;
  const noseY = 1.265;
  const nose: Egg = { centre: [0, noseY, skinZ(head, 0, noseY) + 0.02], radii: [0.085, 0.125, 0.07] };
  const leaf = (p: Vec3, r: Vec3) => part(ball(1, 1), c.leaf, { p, r, s: [0.045, 0.13, 0.014] });
  // The pouch on the front of the apron: its mouth is straight, so what would stand above it is folded down to the hem.
  const pouch: Egg = { centre: [0, 0.49, 0.27], radii: [0.25, 0.2, 0.25] };
  const mouthY = 0.565;
  const onPouch = (x: number) => Math.max(skinZ(pouch, x, mouthY), skinZ(apron, x, mouthY)) + 0.018;
  const pocket = lookingOut([trunk, apron], pouch, c.pouch, { sides: 20, proud: 0.018 });
  const { position } = pocket.attributes;
  for (let i = 0; i < position.count; i++) if (position.getY(i) > mouthY) position.setXYZ(i, position.getX(i), mouthY, onPouch(position.getX(i)));
  return friend(
    [
      paintGradient(egg(trunk, 3), c.shade, c.fur),
      // A white bib of fur above the apron.
      lookingOut(trunk, { centre: [0, 0.82, 0.14], radii: [0.25, 0.24, 0.27] }, c.bib, { sides: 20 }),
      lookingOut(trunk, apron, c.apron, { sides: 26, proud: 0.012 }),
      neckStrap([trunk], trunk.centre, [[0.5, 0.3], [0.75, 0.55], [1.1, 0.77], [1.57, 0.87], [2.35, 0.94], [Math.PI, 0.97]], 0.022, c.apron),
      pocket,
      part(tube([-1, -0.5, 0, 0.5, 1].map((t) => ({ p: [t * 0.17, mouthY + 0.008 * t * t, onPouch(t * 0.17)] as Vec3, r: 0.017 })), 5, 2), c.apron),
      ...feet(c.paw, 0.22, 0.17, 0.15),
      paintGradient(egg(head, 3), c.shade, c.fur),
      ...BOTH.flatMap((side) => fluffyEar(side, [0.47, 1.57, -0.02], 0.235, c.fur, c.earInside, 5)),
      // A pale chin, the big nose with a shine on it, and a smile under it.
      lookingOut(head, chin, c.bib, { sides: 18 }),
      part(egg(nose, 2), c.nose),
      patch(nose, placeAt(nose, -0.025, noseY + 0.06), 0.018, 0.024, c.bib, { proud: 0.003, hem: false }),
      smile(chin, 1.1, 0.06, c.mouth),
      ...cheeks(head, 0.28, 1.21, c.cheek, 0.066),
      // The sprig behind her left ear.
      leaf([0.27, 1.72, 0.17], [0.3, 0, -0.75]),
      leaf([0.34, 1.68, 0.2], [0.3, 0, -1.35]),
      leaf([0.2, 1.755, 0.14], [0.3, 0, -0.2]),
    ],
    eyesOn(head, 0.18, eyeY, 0.056),
    eyeY,
    merge([paintGradient(at(capsule(0.1, 0.27, 9, 3), { p: [0, -0.21, 0] }), c.shade, c.fur), handOn(0.1, -0.345, { centre: [0, -0.41, 0.02], radii: [0.112, 0.112, 0.112] }, c.paw)]),
    [0.4, 0.93, 0.04],
    0.68,
  );
}

// ---------------------------------------------------------------------------
// Jett the Lynx: tawny with darker spots, tufted ears, a white ruff, racing
// goggles pushed up on the forehead and a blue scarf that is always flying
// ---------------------------------------------------------------------------

export function buildLynx(): FriendModel {
  const c = FRIENDS.lynx;
  const trunk: Egg = { centre: [0, 0.68, 0], radii: [0.35, 0.5, 0.32] };
  const head: Egg = { centre: [0, 1.36, 0.05], radii: [0.39, 0.335, 0.34] };
  const eyeY = 1.4;
  /** An ear from its round foot in her fur up to its tip, by how wide it is and how high, and its pink inside, which narrows as the ear does. */
  const outline: [number, number][] = [[0.06, -0.11], [0.135, -0.07], [0.152, -0.02], [0.1, 0.1], [0.05, 0.2], [0, 0.3]];
  const pink = [[0.055, 0.19, 0.4], [0.1, 0.1, 0.6], [0.137, 0.015, 0.62], [0.146, -0.045, 0.4]].map(([wide, along, to]) =>
    [-1, -0.5, 0, 0.5, 1].map((turn): Vec3 => [Math.sin(turn * to) * wide, along, Math.cos(turn * to) * wide * 0.62 + 0.006]),
  );
  const pointedEar = (side: number): Piece[] => {
    const lean = -side * 0.2;
    const up = (along: number): Vec3 => [side * 0.25 - Math.sin(lean) * along, 1.6 + Math.cos(lean) * along, 0];
    return [
      at(merge([part(turned(outline, 12), c.fur, { s: [1, 1, 0.62] }), part(skin(pink), c.earInside)]), { p: up(0), r: [0, 0, lean] }),
      part(tube([{ p: up(0.21), r: 0.042 }, { p: up(0.29), r: 0.034 }, { p: up(0.36), r: 0.02 }], 7, 2), c.tuft),
    ];
  };
  /** The ruff: three soft tufts of white fur on her left cheek, and the same on her right. */
  const ruff = [[0.25, 1.15, 0.17, 0.35], [0.345, 1.2, 0.13, 0.75], [0.395, 1.29, 0.08, 1.15]].map(([x, y, z, out]) => outOf(head, { centre: [x, y, z], radii: [0.075, 0.15, 0.06], turn: [0, 0.5, out] }, c.ruff, 11));
  const muzzle = (side: number): Egg => ({ centre: [side * 0.075, 1.235, 0.335], radii: [0.11, 0.09, 0.09] });
  const spots: [number, number, number, number][] = [[0.9, 0.25, 0.3, 0.05], [0.95, -0.2, 0.1, 0.06], [0.8, 0.5, -0.4, 0.055], [0.85, 0, -0.55, 0.06], [0.5, 0.35, -0.85, 0.055], [0.55, -0.3, -0.8, 0.06], [0.75, -0.6, -0.1, 0.05]];
  const goggleZ = skinZ(head, 0.14, 1.575);
  /** One end of the scarf, `rolled` a little to one side, so that it is no thin line to anyone beside her. */
  const scarfTail = (x: number, drop: number, wave: number, rolled: number) =>
    part(
      sheet(
        [0, 0.17, 0.34, 0.5, 0.67, 0.84, 1].map((t) => {
          const y = 1.06 - drop * t + Math.sin(t * Math.PI * 1.4) * wave;
          const z = -0.24 - t * 0.5;
          return [[x - 0.075, y - rolled, z], [x + 0.075, y + rolled, z]] as Vec3[];
        }),
        "each",
      ),
      c.scarf,
    );
  return friend(
    [
      paintGradient(egg(trunk, 3), c.shade, c.fur),
      lookingOut(trunk, { centre: [0, 0.68, 0.11], radii: [0.24, 0.42, 0.24] }, c.ruff, { sides: 22 }),
      ...spots.flatMap(([x, y, z, size]) => BOTH.map((side) => spotOn(trunk, [side * x, y, z], size, c.spot))),
      ...BOTH.map((side) => softLeg(side * 0.18, 0.02, 0.4, 0.115, c.fur, { foot: 0.1, sides: 10 }).translate(0, 0.06, 0)),
      // Big soft paws, as a lynx has.
      ...feet(c.ruff, 0.19, 0.1, 0.145),
      part(tube([{ p: [0, 0.42, -0.28], r: 0.075 }, { p: [0.02, 0.52, -0.4], r: 0.075 }, { p: [0.03, 0.62, -0.46], r: 0.07 }], 8, 3), c.fur),
      part(ball(0.085, 1), c.tailTip, { p: [0.035, 0.66, -0.475] }),
      ...ruff,
      ...ruff.map(mirrored),
      paintGradient(egg(head, 3), c.shade, c.fur),
      ...BOTH.flatMap(pointedEar),
      // A white muzzle in two halves, and a rosy nose.
      ...BOTH.map((side) => lookingOut(head, muzzle(side), c.ruff, { sides: 12, rings: 4 })),
      part(ball(1, 1), c.nose, { p: [0, 1.305, 0.415], s: [0.05, 0.034, 0.034] }),
      ...BOTH.map((side) => looped(muzzle(side), side * 0.041, 1.222, 0.042, 0.011, 0.008, c.mouth)),
      ...cheeks(head, 0.28, 1.27, c.cheek, 0.058),
      // Goggles pushed up: a strap that goes round the head below the ears, two copper rims and two pale lenses.
      at(band({ centre: [0, 0, 0], radii: head.radii }, 0.066, 0.131, c.strap, 0.016), { p: head.centre, r: [-0.3, 0, 0] }),
      ...BOTH.flatMap((side) => [
        part(cylinder(0.105, 0.115, 0.07, 14), c.rim, { p: [side * 0.13, 1.575, goggleZ + 0.02], r: [Math.PI / 2 - 0.75, 0, 0] }),
        part(ball(1, 1), c.lens, { p: [side * 0.13, 1.6, goggleZ + 0.045], r: [-0.75, 0, 0], s: [0.085, 0.085, 0.03] }),
      ]),
      part(torus(0.235, 0.062, 18, 7), c.scarf, { p: [0, 1.06, 0.02], r: [Math.PI / 2, 0, 0], s: [1.05, 1.05, 1] }),
      scarfTail(-0.04, 0.02, 0.07, -0.03),
      scarfTail(0.09, 0.16, 0.05, 0.03),
    ],
    eyesOn(head, 0.16, eyeY, 0.058),
    eyeY,
    merge([paintGradient(at(capsule(0.078, 0.29, 8, 3), { p: [0, -0.2, 0] }), c.shade, c.fur), handOn(0.078, -0.345, { centre: [0, -0.41, 0.015], radii: [0.1, 0.1, 0.1] }, c.ruff, 12)]),
    [0.31, 0.98, 0.02],
    0.62,
  );
}

// ---------------------------------------------------------------------------
// Ada the Crow: deep violet feathers with a sheen, a strong beak, a yellow
// kerchief, and a belt of tools: she makes something of everything
// ---------------------------------------------------------------------------

export function buildCrow(): FriendModel {
  const c = FRIENDS.crow;
  const trunk: Egg = { centre: [0, 0.74, 0], radii: [0.4, 0.5, 0.39] };
  const head: Egg = { centre: [0, 1.38, 0.05], radii: [0.34, 0.32, 0.33] };
  const eyeY = 1.44;
  const beltY = 0.58;
  const toe = (side: number, turn: number) => part(capsule(0.022, 0.13, 6, 2), c.feet, { p: [side * 0.16 + Math.sin(turn) * 0.07, 0.024, 0.06 + Math.cos(turn) * 0.07], r: [Math.PI / 2, 0, -turn] });
  const front = merge([paintGradient(egg(trunk, 3), c.shade, c.body), lookingOut(trunk, { centre: [0, 0.82, 0.13], radii: [0.27, 0.33, 0.28] }, c.sheen, { sides: 20 })]);
  const wing: Egg = { centre: [-0.02, -0.24, 0], radii: [0.075, 0.31, 0.19] };
  return friend(
    [
      front,
      // Tail feathers, a fan of three, held off the ground.
      ...[-1, 0, 1].map((i) => part(ball(1, 1), i === 0 ? c.body : c.shade, { p: [i * 0.11, 0.42, -0.5], r: [-0.62, i * 0.28, 0], s: [0.085, 0.022, 0.24] })),
      ...BOTH.flatMap((side) => [part(cylinder(0.028, 0.03, 0.3, 7), c.feet, { p: [side * 0.16, 0.17, 0.04] }), toe(side, -0.6), toe(side, 0), toe(side, 0.6)]),
      paintGradient(egg(head, 3), c.shade, c.body),
      // Three ruffled feathers on her crown.
      ...[[-0.06, 1.7, 0.02, 0.35], [0.01, 1.74, -0.02, 0], [0.075, 1.69, -0.05, -0.4]].map(([x, y, z, lean]) => part(ball(1, 1), c.sheen, { p: [x, y, z], r: [-0.45, 0, lean], s: [0.045, 0.12, 0.03] })),
      // A pale ring round each eye, so that they shine out of the dark feathers.
      ...BOTH.map((side) => lyingOn(head, side * 0.145, eyeY, 0.098, c.eyeRing, { high: 1, thick: 0.16, sides: 20, rings: 2 })),
      // The beak: long and strong, bent a little down at its end, with a smile along it.
      part(tube([{ p: [0, 1.345, 0.31], r: 0.095 }, { p: [0, 1.335, 0.46], r: 0.075 }, { p: [0, 1.3, 0.6], r: 0.045 }, { p: [0, 1.255, 0.68], r: 0.018 }], 9, 3), c.beak),
      part(tube([{ p: [0, 1.285, 0.31], r: 0.07 }, { p: [0, 1.265, 0.45], r: 0.05 }, { p: [0, 1.245, 0.55], r: 0.022 }], 8, 2), c.beak),
      ...BOTH.map((side) => part(tube([{ p: [side * 0.015, 1.262, 0.53], r: 0.01 }, { p: [side * 0.07, 1.282, 0.44], r: 0.011 }, { p: [side * 0.108, 1.325, 0.355], r: 0.011 }], 5, 3), c.mouth)),
      ...cheeks(head, 0.235, 1.32, c.cheek, 0.056),
      // A yellow kerchief, its point down her front.
      ...kerchief(front, c.kerchief, 1.14, 0.02, 0.272, 0.05, 0),
      // The belt, its buckle, and what hangs from it.
      band(trunk, beltY - 0.05, beltY + 0.05, c.belt, 0.03),
      part(softBox(0.13, 0.12, 0.04, 0.02, 1), c.buckle, { p: [0, beltY, skinZ(trunk, 0, beltY) + 0.03] }),
      part(softBox(0.045, 0.24, 0.025, 0.012, 1), c.spanner, { p: [-0.24, beltY - 0.06, skinZ(trunk, 0.24, beltY) + 0.055], r: [-0.1, -0.5, 0.06] }),
      part(torus(0.05, 0.02, 10, 5, Math.PI * 1.5), c.spanner, { p: [-0.245, beltY + 0.1, skinZ(trunk, 0.24, beltY) + 0.05], r: [-0.1, -0.5, Math.PI * 0.8] }),
      part(capsule(0.034, 0.09, 8, 2), c.handle, { p: [0.25, beltY + 0.07, skinZ(trunk, 0.25, beltY) + 0.05], r: [-0.1, 0.5, 0] }),
      part(cylinder(0.012, 0.012, 0.17, 6), c.spanner, { p: [0.25, beltY - 0.1, skinZ(trunk, 0.25, beltY) + 0.045] }),
    ],
    eyesOn({ ...head, radii: [head.radii[0] + 0.008, head.radii[1] + 0.008, head.radii[2] + 0.016] }, 0.145, eyeY, 0.052, -0.004),
    eyeY,
    // A folded wing, with the tips of its long feathers darker.
    merge([
      part(egg(wing, 2), c.body),
      ...[-0.09, 0, 0.09].map((z, i) => outOf(wing, { centre: [0, -0.47 - (i === 1 ? 0.05 : 0), z], radii: [0.045, 0.14, 0.055] }, c.shade, 10)),
    ]),
    [0.37, 1.02, 0],
    0.64,
    0.14,
  );
}

// ---------------------------------------------------------------------------
// Gordon the Gorilla: big, slow and gentle, slate-dark with a silver back, in
// an amber apron with a brass cog on it
// ---------------------------------------------------------------------------

export function buildGorilla(): FriendModel {
  const c = FRIENDS.gorilla;
  const trunk: Egg = { centre: [0, 0.92, 0], radii: [0.58, 0.62, 0.48] };
  const head: Egg = { centre: [0, 1.76, 0.1], radii: [0.4, 0.36, 0.36] };
  const face: Egg = { centre: [0, 1.76, 0.24], radii: [0.29, 0.2, 0.25] };
  const muzzle: Egg = { centre: [0, 1.6, 0.36], radii: [0.235, 0.165, 0.17] };
  const eyeY = 1.79;
  const back: Egg = { centre: [0, 1.0, -0.09], radii: [0.52, 0.5, 0.43] };
  const chest: Egg = { centre: [0, 1.14, 0.17], radii: [0.4, 0.3, 0.32] };
  const apron: Egg = { centre: [0, 0.82, 0.08], radii: [0.5, 0.52, 0.46] };
  const cogY = 1.02;
  const cogZ = skinZ(apron, 0, cogY);
  return friend(
    [
      paintGradient(egg(trunk, 3), c.shade, c.fur),
      lookingOut(trunk, back, c.silver, { sides: 26 }),
      lookingOut(trunk, chest, c.skin, { sides: 22 }),
      lookingOut([trunk, chest], apron, c.apron, { sides: 26, proud: 0.014 }),
      neckStrap([trunk, chest, back, apron], [0, 1.1, 0], [[0.55, 0], [0.84, 0.42], [1.3, 0.76], [2, 0.8], [2.65, 0.62], [Math.PI, 0.54]], 0.038, c.strap),
      // The brass cog: a ring with eight teeth, on the front of the apron.
      part(cylinder(0.1, 0.1, 0.04, 16), c.cog, { p: [0, cogY, cogZ + 0.02], r: [Math.PI / 2 - 0.12, 0, 0] }),
      ...Array.from({ length: 8 }, (_, i) => {
        const a = (i * Math.PI) / 4;
        return part(box(0.045, 0.05, 0.036), c.cog, { p: [Math.sin(a) * 0.115, cogY + Math.cos(a) * 0.115, cogZ + 0.02 - Math.cos(a) * 0.014], r: [-0.12, 0, -a] });
      }),
      part(ball(0.038, 1), c.strap, { p: [0, cogY, cogZ + 0.036], s: [1, 1, 0.4] }),
      // Short strong legs and broad feet.
      ...BOTH.map((side) => softLeg(side * 0.27, 0.02, 0.48, 0.2, c.fur, { foot: 0.17, sides: 12 }).translate(0, 0.08, 0)),
      ...feet(c.skin, 0.28, 0.14, 0.18),
      paintGradient(egg(head, 3), c.shade, c.fur),
      // The high crown a gorilla has.
      part(egg({ centre: [0, 1.99, -0.03], radii: [0.27, 0.21, 0.28] }, 2), c.fur),
      ...BOTH.map((side) => outOf(head, { centre: [side * 0.39, 1.76, 0.06], radii: [0.05, 0.085, 0.06] }, c.skin)),
      lookingOut(head, face, c.skin, { sides: 22 }),
      lookingOut([head, face], muzzle, c.skin, { sides: 22 }),
      // A soft brow, well above the eyes and round, so that he looks kind.
      part(tube([{ p: [-0.25, 1.89, 0.33], r: 0.045 }, { p: [-0.12, 1.94, 0.43], r: 0.052 }, { p: [0.12, 1.94, 0.43], r: 0.052 }, { p: [0.25, 1.89, 0.33], r: 0.045 }], 8, 4), c.brow),
      ...BOTH.map((side) => lyingOn(muzzle, side * 0.045, 1.665, 0.03, c.nose, { high: 0.73, thick: 0.6, rings: 3, proud: 0.008 })),
      smile(muzzle, 1.555, 0.1, c.mouth, 0.014),
      ...cheeksOver([head, face, muzzle], 0.225, 1.722, c.cheek, 0.047),
    ],
    eyesOn(face, 0.13, eyeY, 0.055, -0.003),
    eyeY,
    // Long and heavy, down to his knees, with a broad gentle hand.
    merge([
      paintGradient(at(capsule(0.155, 0.62, 10, 3), { p: [0, -0.42, 0] }), c.shade, c.fur),
      handOn(0.155, -0.73, { centre: [0, -0.9, 0.03], radii: [0.16, 0.15, 0.17] }, c.skin, 16),
    ]),
    [0.56, 1.3, 0.02],
    0.85,
    0.16,
  );
}

// ---------------------------------------------------------------------------
// Greta the Gecko: sky-blue with orange dots, big eyes on top of her head,
// round toes, a curling tail, and a string of little lamps round her neck
// ---------------------------------------------------------------------------

export function buildGecko(): FriendModel {
  const c = FRIENDS.gecko;
  const trunk: Egg = { centre: [0, 0.64, 0], radii: [0.33, 0.48, 0.3] };
  const belly: Egg = { centre: [0, 0.6, 0.12], radii: [0.23, 0.42, 0.22] };
  const head: Egg = { centre: [0, 1.27, 0.1], radii: [0.44, 0.27, 0.37] };
  const eyeX = 0.235;
  const eyeY = 1.45;
  const bump = (side: number): Egg => ({ centre: [side * eyeX, eyeY, 0.2], radii: [0.155, 0.155, 0.15] });
  const lamps = [c.lampA, c.lampB, c.lampC, c.lampD, c.lampE];
  const spots: [Vec3, number][] = [[[0.9, 0.35, -0.3], 0.055], [[0.75, -0.15, -0.65], 0.065], [[0.4, 0.4, -0.85], 0.06], [[0.95, -0.35, 0.05], 0.05], [[0.45, -0.45, -0.85], 0.05]];
  const tail: TubeJoint[] = [
    { p: [0, 0.4, -0.22], r: 0.15 },
    { p: [0.04, 0.2, -0.46], r: 0.125 },
    { p: [0.18, 0.16, -0.7], r: 0.1 },
    { p: [0.4, 0.3, -0.78], r: 0.08 },
    { p: [0.46, 0.5, -0.72], r: 0.062 },
    { p: [0.34, 0.6, -0.68], r: 0.048 },
    { p: [0.27, 0.5, -0.68], r: 0.034 },
  ];
  const foot = (side: number): Piece[] => [
    part(ball(1, 1), c.skin, { p: [side * 0.2, 0.05, 0.08], s: [0.1, 0.05, 0.13] }),
    ...[-0.75, -0.25, 0.25, 0.75].map((turn) => part(ball(0.052, 0), c.pad, { p: [side * 0.2 + Math.sin(turn) * 0.15, 0.03, 0.09 + Math.cos(turn) * 0.16], s: [1, 0.55, 1] })),
  ];
  /** The cord lies round her neck on her shoulders, lower in front; what hangs from it lies on her chest, so much further `down`. */
  const cord = (angle: number, down = 0, proud = 0.007): Vec3 => outside([trunk, belly], trunk.centre, [angle, 0.99 - Math.max(0, Math.cos(angle)) * 0.2 - down], proud);
  return friend(
    [
      paintGradient(egg(trunk, 3), c.shade, c.skin),
      lookingOut(trunk, belly, c.belly, { sides: 22 }),
      ...spots.flatMap(([way, size]) => BOTH.map((side) => spotIn(trunk, [side * way[0], way[1], way[2]], size, c.spot))),
      ringed(tail, 9, 3, [c.skin, c.spot]),
      ...BOTH.map((side) => part(capsule(0.09, 0.14, 8, 3), c.skin, { p: [side * 0.2, 0.2, 0.02] })),
      ...BOTH.flatMap(foot),
      paintGradient(egg(head, 3), c.shade, c.skin),
      // Eyes on two round bumps, with pale gold lids round them.
      ...BOTH.flatMap((side) => [
        part(egg(bump(side), 2), c.skin),
        lookingOut([head, bump(side)], { centre: [side * eyeX, eyeY, 0.262], radii: [0.125, 0.125, 0.105] }, c.eyeRing, { sides: 20, rings: 4 }),
      ]),
      ...([[0.1, 1.5, 0.02], [0.3, 1.32, -0.2], [0, 1.44, -0.16]] as Vec3[]).flatMap(([x, y, z]) => (x === 0 ? [0] : BOTH).map((side) => spotIn(head, [(side * x) / head.radii[0], (y - head.centre[1]) / head.radii[1], (z - head.centre[2]) / head.radii[2]], 0.045, c.spot))),
      // A wide smile, and two small nostrils.
      grin(head, 1.165, 0.2, 0.075, c.mouth, 0.014),
      ...BOTH.map((side) => lyingOn(head, side * 0.045, 1.33, 0.013, c.nostril, { high: 1, thick: 0.6, rings: 2 })),
      ...cheeks(head, 0.3, 1.215, c.cheek, 0.056),
      // The string of lamps.
      part(tube([...Array(19)].map((_, i) => ({ p: cord((i / 18) * Math.PI * 2 - Math.PI), r: 0.014 })), 4, 1), c.cord),
      ...[-1.05, -0.7, -0.35, 0, 0.35, 0.7, 1.05].flatMap((angle, i) => [
        part(cylinder(0.018, 0.022, 0.03, 6), c.cord, { p: cord(angle, 0.07, 0.018) }),
        part(ball(1, 0), lamps[i % lamps.length], { p: cord(angle, 0.21, 0.034), s: [0.036, 0.046, 0.036] }),
      ]),
    ],
    eyePair(eyeX, 0.262 + 0.105 - 0.012, 0.072),
    eyeY,
    // Slim, with four round finger pads.
    merge([
      part(capsule(0.062, 0.3, 8, 3), c.skin, { p: [0, -0.2, 0] }),
      part(ball(0.075, 1), c.skin, { p: [0, -0.4, 0.01] }),
      ...[-1.05, -0.35, 0.35, 1.05].map((turn) => part(ball(0.04, 0), c.pad, { p: [Math.sin(turn) * 0.085 * 0.5, -0.42 - Math.cos(turn) * 0.07, 0.01 + Math.sin(turn) * 0.085] })),
    ]),
    [0.29, 0.93, 0.03],
    0.66,
  );
}

// ---------------------------------------------------------------------------
// Iris the Lemur: slim and soft grey, amber eyes in dark patches, a tail of
// dark and pale rings held high, and a violet cape with a little mirror on it
// ---------------------------------------------------------------------------

export function buildLemur(): FriendModel {
  const c = FRIENDS.lemur;
  const trunk: Egg = { centre: [0, 0.66, 0], radii: [0.32, 0.48, 0.29] };
  const head: Egg = { centre: [0, 1.35, 0.04], radii: [0.34, 0.3, 0.31] };
  const face: Egg = { centre: [0, 1.31, 0.12], radii: [0.27, 0.23, 0.26] };
  const eyeX = 0.135;
  const eyeY = 1.37;
  const tail: TubeJoint[] = [
    { p: [0, 0.36, -0.24], r: 0.075 },
    { p: [-0.12, 0.3, -0.46], r: 0.085 },
    { p: [-0.36, 0.46, -0.58], r: 0.095 },
    { p: [-0.52, 0.85, -0.56], r: 0.1 },
    { p: [-0.46, 1.25, -0.5], r: 0.1 },
    { p: [-0.5, 1.52, -0.46], r: 0.085 },
    { p: [-0.62, 1.58, -0.44], r: 0.05 },
  ];
  /** The cape: a flared skirt of cloth from her neck to below her elbows, open in front, and wide enough for her arms. */
  const rows = [[1.12, 0.2, 0.19], [1.03, 0.37, 0.29], [0.8, 0.44, 0.37], [0.58, 0.5, 0.43]].map(([y, x, z]) =>
    Array.from({ length: 15 }, (_, i) => {
      const angle = 0.62 + (i / 14) * (Math.PI * 2 - 1.24);
      const ripple = 1 + (1.12 - y) * 0.09 * Math.cos(angle * 9);
      return [Math.sin(angle) * x * ripple, y, Math.cos(angle) * z * ripple] as Vec3;
    }),
  );
  return friend(
    [
      paintGradient(egg(trunk, 3), c.shade, c.fur),
      lookingOut(trunk, { centre: [0, 0.62, 0.1], radii: [0.22, 0.42, 0.22] }, c.face, { sides: 22 }),
      ringed(tail, 13, 4, [c.ringDark, c.ringPale]),
      ...BOTH.map((side) => part(cylinder(0.075, 0.07, 0.34, 9), c.fur, { p: [side * 0.15, 0.24, 0.02] })),
      ...feet(c.paw, 0.16, 0.09, 0.115),
      paintGradient(sheet(rows, "each"), c.capeShade, c.cape),
      part(torus(0.2, 0.034, 18, 6), c.cape, { p: [0, 1.12, 0.02], r: [Math.PI / 2, 0, 0], s: [1.02, 1, 1] }),
      // The mirror: a silver disc in a brass ring, on her chest.
      part(cylinder(0.088, 0.088, 0.024, 18), c.mirror, { p: [0, 0.95, 0.33], r: [Math.PI / 2 - 0.12, 0, 0] }),
      part(torus(0.092, 0.018, 18, 5), c.frame, { p: [0, 0.95, 0.334], r: [-0.12, 0, 0] }),
      part(rod([-0.13, 1.1, 0.19], [-0.05, 1.03, 0.32], 0.01, 5), c.frame),
      part(rod([0.13, 1.1, 0.19], [0.05, 1.03, 0.32], 0.01, 5), c.frame),
      paintGradient(egg(head, 3), c.shade, c.fur),
      lookingOut(head, face, c.face, { sides: 24 }),
      // Round white ears.
      ...BOTH.map((side) => at(ear([0.1, 0.13, 0.06], { centre: [0, -0.008, 0.042], radii: [0.058, 0.082, 0.032] }, c.face, c.shade, 2), { p: [side * 0.28, 1.6, -0.01], r: [0, 0, side * -0.35] })),
      // Dark patches, with a ring of amber round each eye.
      ...BOTH.flatMap((side) => [
        alsoOn(head, face, patch(face, placeAt(face, side * eyeX, eyeY), 0.112, 0.12, c.mask, { sides: 20, rings: 3, proud: 0.01, hem: false }), 0.01),
        alsoOn(head, face, patch(face, placeAt(face, side * eyeX, eyeY), 0.07, 0.075, c.amber, { sides: 18, rings: 3, proud: 0.015, hem: false }), 0.015),
      ]),
      // A small pointed snout.
      part(tube([{ p: [0, 1.25, 0.3], r: 0.1 }, { p: [0, 1.235, 0.4], r: 0.068 }, { p: [0, 1.23, 0.455], r: 0.045 }], 9, 3), c.face),
      part(ball(1, 1), c.nose, { p: [0, 1.255, 0.492], s: [0.042, 0.032, 0.028] }),
      looped({ centre: [0, 1.23, 0.44], radii: [0.056, 0.05, 0.06] }, 0, 1.217, 0.03, 0.009, 0.004, c.mouth),
      ...cheeksOver([head, face], 0.19, 1.23, c.cheek, 0.046),
    ],
    eyePair(eyeX, skinZ(face, eyeX, eyeY) + 0.03, 0.046),
    eyeY,
    merge([part(capsule(0.066, 0.28, 8, 3), c.fur, { p: [0, -0.19, 0] }), handOn(0.066, -0.33, { centre: [0, -0.39, 0.012], radii: [0.082, 0.082, 0.082] }, c.paw, 12)]),
    [0.3, 1.0, 0.04],
    0.66,
  );
}

// ---------------------------------------------------------------------------
// Pascal the Platypus: chestnut fur, a bill like a duck's and a tail like a
// beaver's, a cap of four colours with a propeller, and a green bow tie
// ---------------------------------------------------------------------------

export function buildPlatypus(): FriendModel {
  const c = FRIENDS.platypus;
  const trunk: Egg = { centre: [0, 0.58, 0], radii: [0.44, 0.5, 0.41] };
  const head: Egg = { centre: [0, 1.22, 0.04], radii: [0.38, 0.32, 0.35] };
  const eyeX = 0.17;
  const eyeY = 1.33;
  const capY = 1.44;
  const capRadius = 0.255;
  const quarter = (middle: THREE.Vector3) => (middle.x > 0 ? (middle.z > 0 ? c.capA : c.capB) : middle.z > 0 ? c.capC : c.capD);
  const bill: Egg = { centre: [0, 1.135, 0.46], radii: [0.245, 0.055, 0.23] };
  const lowerBill: Egg = { centre: [0, 1.085, 0.43], radii: [0.2, 0.042, 0.19] };
  const billEdge: Egg = { centre: [0, 1.15, 0.3], radii: [0.25, 0.1, 0.11] };
  /** His smile: between the two halves of his bill, up its sides, and into his cheeks. */
  const smiling = [[-1.57, 1.182], [-1.36, 1.162], [-1.15, 1.138], [-0.75, 1.106], [0, 1.095], [0.75, 1.106], [1.15, 1.138], [1.36, 1.162], [1.57, 1.182]].map(([round, y]) => ({
    p: outAlong([head, billEdge, bill, lowerBill], [0, y, 0.3], new THREE.Vector3(Math.sin(round), 0, Math.cos(round)), 0.003),
    r: 0.0115,
  }));
  const webbed = (side: number): Piece[] => [
    part(ball(1, 1), c.foot, { p: [side * 0.21, 0.035, 0.12], s: [0.13, 0.035, 0.16] }),
    ...[-0.5, 0, 0.5].map((turn) => part(ball(1, 1), c.foot, { p: [side * 0.21 + Math.sin(turn) * 0.17, 0.03, 0.12 + Math.cos(turn) * 0.16], r: [0, turn, 0], s: [0.045, 0.03, 0.075] })),
  ];
  return friend(
    [
      paintGradient(egg(trunk, 3), c.shade, c.fur),
      lookingOut(trunk, { centre: [0, 0.54, 0.13], radii: [0.32, 0.42, 0.31] }, c.belly, { sides: 24 }),
      ...BOTH.map((side) => softLeg(side * 0.2, 0.04, 0.27, 0.09, c.shade, { foot: 0.08 }).translate(0, 0.03, 0)),
      // A flat furry tail, low behind him.
      part(egg({ centre: [0, 0.2, -0.56], radii: [0.19, 0.055, 0.29] }, 2), c.tail),
      part(tube([{ p: [0, 0.36, -0.3], r: 0.12 }, { p: [0, 0.23, -0.44], r: 0.07 }], 8, 2), c.shade),
      ...BOTH.flatMap(webbed),
      paintGradient(egg(head, 3), c.shade, c.fur),
      // The bill: a wide upper half with its soft edge against the face, and a lower half that smiles.
      lookingOut(head, billEdge, c.billDark, { sides: 26, rings: 3 }),
      part(egg(bill, 2), c.bill),
      part(egg(lowerBill, 2), c.billDark),
      ...BOTH.map((side) => spotOn(bill, [side * 0.2, 0.86, 0.43], 0.018, c.nostril)),
      part(tube(smiling, 5, 2), c.mouth),
      ...cheeks(head, 0.285, 1.2, c.cheek, 0.058),
      // The cap, a quarter of it in each colour, and its propeller.
      at(paintFaces(dome(capRadius, 16, 5), quarter), { p: [0, capY, 0], r: [-0.08, 0, 0], s: [1.12, 0.8, 1.08] }),
      part(torus(capRadius * 1.08, 0.022, 20, 5), c.capRim, { p: [0, capY + 0.01, 0.0], r: [Math.PI / 2 - 0.08, 0, 0], s: [1.03, 1, 1] }),
      part(cylinder(0.014, 0.018, 0.09, 6), c.capD, { p: [0, 1.67, -0.015] }),
      ...BOTH.map((side) => part(ball(1, 1), c.propeller, { p: [side * 0.115, 1.718, -0.015], r: [side * 0.45, 0, 0], s: [0.115, 0.014, 0.045] })),
      part(ball(0.03, 1), c.propeller, { p: [0, 1.718, -0.015] }),
      // The bow tie.
      ...BOTH.map((side) => part(cone(0.085, 0.15, 8), c.tie, { p: [side * 0.083, 0.935, 0.318], r: [-0.35, side * 0.2, side * (Math.PI / 2)], s: [1, 1, 0.45] })),
      part(ball(0.036, 1), c.tie, { p: [0, 0.935, 0.332] }),
    ],
    eyesOn(head, eyeX, eyeY, 0.054),
    eyeY,
    // Short arms with webbed hands.
    merge([part(capsule(0.088, 0.2, 8, 3), c.fur, { p: [0, -0.17, 0] }), handOn(0.088, -0.27, { centre: [0, -0.35, 0.02], radii: [0.05, 0.1, 0.12] }, c.foot, 18)]),
    [0.39, 0.86, 0.04],
    0.68,
  );
}

// ---------------------------------------------------------------------------
// A joey: Kora in little, on four short legs, with a red neckerchief
// ---------------------------------------------------------------------------

export function buildJoey(): THREE.BufferGeometry {
  const c = FRIENDS.joey;
  const trunk: Egg = { centre: [0, 0.23, -0.06], radii: [0.17, 0.165, 0.2] };
  const head: Egg = { centre: [0, 0.41, 0.12], radii: [0.17, 0.15, 0.145] };
  const bib: Egg = { centre: [0, 0.21, 0.03], radii: [0.12, 0.12, 0.14] };
  // The point of its neckerchief, hanging down over the bib.
  const corner = [0.262, 0.225, 0.188, 0.15].map((y, row) => [-1, 0, 1].map((across): Vec3 => [across * 0.06 * (1 - row / 3), y, skinZ(bib, across * 0.06 * (1 - row / 3), y) + 0.012 + 0.005 * (1 - Math.abs(across))]));
  return merge([
    paintGradient(egg(trunk, 2), c.shade, c.fur),
    lookingOut(trunk, bib, c.bib, { rings: 3 }),
    ...[-0.17, 0.05].flatMap((z) => BOTH.map((side) => softLeg(side * 0.1, z, 0.2, 0.042, c.paw, { foot: 0.05, sides: 6 }))),
    // The neckerchief lies in the crease between its head and its body, low in front.
    part(torus(0.112, 0.03, 14, 5), c.scarf, { p: [0, 0.318, 0.058], r: [-0.94, 0, 0] }),
    part(skin(corner), c.scarf),
    paintGradient(egg(head, 2), c.shade, c.fur),
    ...BOTH.flatMap((side) => fluffyEar(side, [0.18, 0.515, 0.075], 0.095, c.fur, c.earInside, 3)),
    part(ball(1, 1), c.nose, { p: [0, 0.395, skinZ(head, 0, 0.395) + 0.01], s: [0.034, 0.05, 0.03] }),
    ...littleEyes(0.072, 0.44, skinZ(head, 0.072, 0.44) - 0.01, 0.027),
    ...cheeks(head, 0.115, 0.365, c.cheek, 0.026, { sides: 8, rings: 1, hem: true }),
  ]);
}

/** The city's seven friends, for the list in friendParts. */
export function cityFriends() {
  return { koala: buildKoala, lynx: buildLynx, crow: buildCrow, gorilla: buildGorilla, gecko: buildGecko, lemur: buildLemur, platypus: buildPlatypus };
}
