/**
 * The friends of Cogwheel City, and Kora's joeys: seven animals who make
 * things, each wearing something they work with. Built the same way as the
 * friends of the other worlds (see friendParts, which lists them).
 */
import * as THREE from "three";
import { at, ball, box, capsule, cone, cylinder, dome, merge, paintFaces, paintGradient, part, rod, sheet, softBox, torus, tube, turned, turnTo, type TubeJoint, type Vec3 } from "../lib/geometry";
import { FRIENDS, MILO } from "../lib/palette";
import { egg, eyePair, skinZ, topOf, type Egg, type FriendModel } from "./friendParts";

type Piece = THREE.BufferGeometry;

const FORWARD = new THREE.Vector3(0, 0, 1);
const BOTH = [-1, 1] as const;

/** A low round button, its top towards +z: a spot, or a cheek. */
const button = () => turned([[1, -0.5], [0.72, 0.62], [0, 1]], 10).rotateX(Math.PI / 2);

/** Something flat and round lying on an egg, in the direction `way` from its middle, facing the way the skin does there. */
function spot(on: Egg, way: Vec3, size: number, color: string, s: Vec3 = [1, 1, 0.24]): Piece {
  const w = new THREE.Vector3(...way).normalize();
  const { centre, radii } = on;
  const out = new THREE.Vector3(w.x / radii[0], w.y / radii[1], w.z / radii[2]).normalize();
  return part(button(), color, { p: [centre[0] + w.x * radii[0], centre[1] + w.y * radii[1], centre[2] + w.z * radii[2]], r: turnTo(out, FORWARD), s: [size * s[0], size * s[1], size * s[2]] });
}

/** Something small on the front of an egg at (x, y), facing the way its skin does there. */
function onFront(of: Egg, x: number, y: number, size: number, color: string, s: Vec3 = [1, 1, 0.3]): Piece {
  const { centre, radii } = of;
  return spot(of, [(x - centre[0]) / radii[0], (y - centre[1]) / radii[1], (skinZ(of, x, y) - centre[2]) / radii[2]], size, color, s);
}

const cheeks = (of: Egg, x: number, y: number, color: string, size = 0.062) => BOTH.map((side) => onFront(of, side * x, y, size, color, [1, 0.72, 0.3]));

/** A smile on the front of an egg: half a ring, open at the top. */
const smile = (of: Egg, y: number, wide: number, color: string, thick = 0.013) => part(torus(wide, thick, 12, 4, Math.PI), color, { p: [0, y + wide * 0.4, skinZ(of, 0, y) + 0.004], r: [0.25, 0, Math.PI] });

/** A wide smile drawn along the skin of an egg, its two ends `rise` higher than its middle. */
const grin = (of: Egg, y: number, wide: number, rise: number, color: string, thick = 0.013) =>
  part(tube([-1, -0.5, 0, 0.5, 1].map((t) => ({ p: [t * wide, y + rise * t * t, skinZ(of, t * wide, y + rise * t * t) + 0.003] as Vec3, r: thick })), 5, 2), color);

/** Two dark eyes with a spark of light in each, a little proud of the front of a head. */
const eyesOn = (head: Egg, x: number, y: number, radius: number) => eyePair(x, skinZ(head, x, y) - 0.012, radius);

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

/** A tube with bands of two colours by turns along it. */
function ringed(joints: readonly TubeJoint[], bands: number, colours: readonly [string, string]): Piece {
  const curve = new THREE.CatmullRomCurve3(joints.map((joint) => new THREE.Vector3(...joint.p)), false, "centripetal");
  const marks = Array.from({ length: bands * 8 + 1 }, (_, i) => curve.getPoint(i / (bands * 8)));
  const steps = Math.ceil((bands * 2) / (joints.length - 1));
  return paintFaces(tube(joints, 8, steps), (middle) => {
    let nearest = 0;
    for (let i = 1; i < marks.length; i++) if (marks[i].distanceToSquared(middle) < marks[nearest].distanceToSquared(middle)) nearest = i;
    return colours[Math.min(bands - 1, Math.floor(nearest / 8)) % 2];
  });
}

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
  return [
    part(ball(1, fluff > 3 ? 2 : 1), fur, { p: [side * x, y, z], s: [size, size, size * 0.5] }),
    part(ball(1, 1), inside, { p: [side * x, y - size * 0.06, z + size * 0.3], s: [size * 0.7, size * 0.7, size * 0.32] }),
    ...Array.from({ length: fluff }, (_, i) => {
      const angle = -0.75 + (i / Math.max(1, fluff - 1)) * 1.7;
      return part(ball(1, 0), inside, { p: [side * (x + Math.cos(angle) * size * 0.72), y + Math.sin(angle) * size * 0.72, z + size * 0.28], s: [size * 0.26, size * 0.26, size * 0.2] });
    }),
  ];
}

export function buildKoala(): FriendModel {
  const c = FRIENDS.koala;
  const trunk: Egg = { centre: [0, 0.6, 0], radii: [0.46, 0.54, 0.42] };
  const head: Egg = { centre: [0, 1.31, 0.05], radii: [0.44, 0.38, 0.37] };
  const apron: Egg = { centre: [0, 0.54, 0.07], radii: [0.4, 0.42, 0.4] };
  const eyeY = 1.38;
  const noseY = 1.265;
  const leaf = (p: Vec3, r: Vec3) => part(ball(1, 1), c.leaf, { p, r, s: [0.045, 0.13, 0.014] });
  return friend(
    [
      paintGradient(egg(trunk, 3), c.shade, c.fur),
      // A white bib of fur above the apron.
      part(egg({ centre: [0, 0.82, 0.14], radii: [0.25, 0.24, 0.27] }, 2), c.bib),
      part(egg(apron, 2), c.apron),
      part(torus(0.3, 0.022, 20, 5), c.apron, { p: [0, 0.98, 0.03], r: [Math.PI / 2 - 0.25, 0, 0], s: [1, 1.05, 1] }),
      // The pouch on its front, with a hem.
      part(egg({ centre: [0, 0.47, 0.25], radii: [0.25, 0.2, 0.25] }, 2), c.pouch),
      part(torus(0.2, 0.018, 14, 5, Math.PI), c.apron, { p: [0, 0.585, 0.29], r: [Math.PI / 2 + 0.2, 0, 0] }),
      ...feet(c.paw, 0.22, 0.17, 0.15),
      paintGradient(egg(head, 3), c.shade, c.fur),
      ...BOTH.flatMap((side) => fluffyEar(side, [0.47, 1.57, -0.02], 0.235, c.fur, c.earInside, 5)),
      // A pale chin, the big nose with a shine on it, and a smile under it.
      part(egg({ centre: [0, 1.13, 0.24], radii: [0.2, 0.13, 0.17] }, 2), c.bib),
      part(ball(1, 2), c.nose, { p: [0, noseY, skinZ(head, 0, noseY) + 0.02], s: [0.085, 0.125, 0.07] }),
      part(ball(0.02, 0), c.bib, { p: [-0.025, noseY + 0.06, skinZ(head, 0, noseY) + 0.082], s: [1, 1.3, 0.5] }),
      smile({ centre: [0, 1.13, 0.24], radii: [0.2, 0.13, 0.17] }, 1.1, 0.06, c.mouth),
      ...cheeks(head, 0.28, 1.21, c.cheek, 0.066),
      // The sprig behind her left ear.
      leaf([0.27, 1.72, 0.17], [0.3, 0, -0.75]),
      leaf([0.34, 1.68, 0.2], [0.3, 0, -1.35]),
      leaf([0.2, 1.755, 0.14], [0.3, 0, -0.2]),
    ],
    eyesOn(head, 0.18, eyeY, 0.056),
    eyeY,
    merge([paintGradient(at(capsule(0.1, 0.27, 9, 3), { p: [0, -0.21, 0] }), c.shade, c.fur), part(ball(0.112, 1), c.paw, { p: [0, -0.41, 0.02] })]),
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
  const ear = (side: number): Piece[] => {
    const lean = -side * 0.2;
    const up = (along: number): Vec3 => [side * 0.25 - Math.sin(lean) * along, 1.6 + Math.cos(lean) * along, 0];
    return [
      part(cone(0.155, 0.34, 10), c.fur, { p: up(0.12), r: [0, 0, lean], s: [1, 1, 0.62] }),
      part(cone(0.1, 0.24, 8), c.earInside, { p: [up(0.09)[0], up(0.09)[1], 0.062], r: [0.06, 0, lean], s: [1, 1, 0.5] }),
      part(tube([{ p: up(0.21), r: 0.042 }, { p: up(0.29), r: 0.034 }, { p: up(0.36), r: 0.02 }], 7, 2), c.tuft),
    ];
  };
  /** The ruff: three soft tufts of white fur on each cheek. */
  const ruff = (side: number): Piece[] =>
    [[0.25, 1.15, 0.17, 0.35], [0.345, 1.2, 0.13, 0.75], [0.395, 1.29, 0.08, 1.15]].map(([x, y, z, out]) => part(ball(1, 1), c.ruff, { p: [side * x, y, z], r: [0, side * 0.5, side * out], s: [0.075, 0.15, 0.06] }));
  const spots: [number, number, number, number][] = [[0.9, 0.25, 0.3, 0.05], [0.95, -0.2, 0.1, 0.06], [0.8, 0.5, -0.4, 0.055], [0.85, 0, -0.55, 0.06], [0.5, 0.35, -0.85, 0.055], [0.55, -0.3, -0.8, 0.06], [0.75, -0.6, -0.1, 0.05]];
  const goggleZ = skinZ(head, 0.14, 1.575);
  const scarfTail = (x: number, drop: number, wave: number) =>
    part(
      sheet(
        [0, 0.33, 0.66, 1].map((t) => {
          const y = 1.06 - drop * t + Math.sin(t * Math.PI * 1.4) * wave;
          const z = -0.24 - t * 0.5;
          return [[x - 0.075, y, z], [x + 0.075, y + 0.015, z]] as Vec3[];
        }),
        "each",
      ),
      c.scarf,
    );
  return friend(
    [
      paintGradient(egg(trunk, 3), c.shade, c.fur),
      part(egg({ centre: [0, 0.68, 0.11], radii: [0.24, 0.42, 0.24] }, 2), c.ruff),
      ...spots.flatMap(([x, y, z, size]) => BOTH.map((side) => spot(trunk, [side * x, y, z], size, c.spot))),
      ...BOTH.map((side) => part(cylinder(0.115, 0.1, 0.32, 10), c.fur, { p: [side * 0.18, 0.24, 0.02] })),
      // Big soft paws, as a lynx has.
      ...feet(c.ruff, 0.19, 0.1, 0.145),
      part(tube([{ p: [0, 0.42, -0.28], r: 0.075 }, { p: [0.02, 0.52, -0.4], r: 0.075 }, { p: [0.03, 0.62, -0.46], r: 0.07 }], 8, 3), c.fur),
      part(ball(0.085, 1), c.tailTip, { p: [0.035, 0.66, -0.475] }),
      ...BOTH.flatMap(ruff),
      paintGradient(egg(head, 3), c.shade, c.fur),
      ...BOTH.flatMap(ear),
      // A white muzzle in two halves, a rosy nose, and small dots where the whiskers grow.
      ...BOTH.map((side) => part(ball(1, 1), c.ruff, { p: [side * 0.075, 1.235, 0.335], s: [0.11, 0.09, 0.09] })),
      part(ball(1, 1), c.nose, { p: [0, 1.305, 0.415], s: [0.05, 0.034, 0.034] }),
      part(torus(0.042, 0.011, 8, 4, Math.PI), c.mouth, { p: [-0.041, 1.222, 0.424], r: [0.3, 0, Math.PI] }),
      part(torus(0.042, 0.011, 8, 4, Math.PI), c.mouth, { p: [0.041, 1.222, 0.424], r: [0.3, 0, Math.PI] }),
      ...cheeks(head, 0.28, 1.27, c.cheek, 0.058),
      // Goggles pushed up: a strap round the head, two copper rims and two pale lenses.
      band(head, 1.52, 1.585, c.strap, 0.016),
      ...BOTH.flatMap((side) => [
        part(cylinder(0.105, 0.115, 0.07, 14), c.rim, { p: [side * 0.13, 1.575, goggleZ + 0.02], r: [Math.PI / 2 - 0.75, 0, 0] }),
        part(ball(1, 1), c.lens, { p: [side * 0.13, 1.6, goggleZ + 0.045], r: [-0.75, 0, 0], s: [0.085, 0.085, 0.03] }),
      ]),
      part(torus(0.235, 0.062, 18, 7), c.scarf, { p: [0, 1.06, 0.02], r: [Math.PI / 2, 0, 0], s: [1.05, 1.05, 1] }),
      scarfTail(-0.04, 0.02, 0.07),
      scarfTail(0.09, 0.16, 0.05),
    ],
    eyesOn(head, 0.16, eyeY, 0.058),
    eyeY,
    merge([paintGradient(at(capsule(0.078, 0.29, 8, 3), { p: [0, -0.2, 0] }), c.shade, c.fur), part(ball(0.1, 1), c.ruff, { p: [0, -0.41, 0.015] })]),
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
  return friend(
    [
      paintGradient(egg(trunk, 3), c.shade, c.body),
      part(egg({ centre: [0, 0.82, 0.13], radii: [0.27, 0.33, 0.28] }, 2), c.sheen),
      // Tail feathers, a fan of three, held off the ground.
      ...[-1, 0, 1].map((i) => part(ball(1, 1), i === 0 ? c.body : c.shade, { p: [i * 0.11, 0.42, -0.5], r: [-0.62, i * 0.28, 0], s: [0.085, 0.022, 0.24] })),
      ...BOTH.flatMap((side) => [part(cylinder(0.028, 0.03, 0.3, 7), c.feet, { p: [side * 0.16, 0.17, 0.04] }), toe(side, -0.6), toe(side, 0), toe(side, 0.6)]),
      paintGradient(egg(head, 3), c.shade, c.body),
      // Three ruffled feathers on her crown.
      ...[[-0.06, 1.7, 0.02, 0.35], [0.01, 1.74, -0.02, 0], [0.075, 1.69, -0.05, -0.4]].map(([x, y, z, lean]) => part(ball(1, 1), c.sheen, { p: [x, y, z], r: [-0.45, 0, lean], s: [0.045, 0.12, 0.03] })),
      // A pale ring round each eye, so that they shine out of the dark feathers.
      ...BOTH.map((side) => onFront(head, side * 0.145, eyeY, 0.098, c.eyeRing, [1, 1, 0.16])),
      // The beak: long and strong, bent a little down at its end, with a smile along it.
      part(tube([{ p: [0, 1.345, 0.31], r: 0.095 }, { p: [0, 1.335, 0.46], r: 0.075 }, { p: [0, 1.3, 0.6], r: 0.045 }, { p: [0, 1.255, 0.68], r: 0.018 }], 9, 3), c.beak),
      part(tube([{ p: [0, 1.285, 0.31], r: 0.07 }, { p: [0, 1.265, 0.45], r: 0.05 }, { p: [0, 1.245, 0.55], r: 0.022 }], 8, 2), c.beak),
      ...BOTH.map((side) => part(tube([{ p: [side * 0.015, 1.262, 0.53], r: 0.01 }, { p: [side * 0.07, 1.282, 0.44], r: 0.011 }, { p: [side * 0.108, 1.325, 0.355], r: 0.011 }], 5, 3), c.mouth)),
      ...cheeks(head, 0.235, 1.32, c.cheek, 0.056),
      // A yellow kerchief, its point down her front.
      part(torus(0.24, 0.052, 18, 6), c.kerchief, { p: [0, 1.1, 0.02], r: [Math.PI / 2, 0, 0], s: [1.05, 1.05, 1] }),
      part(cone(0.16, 0.24, 4), c.kerchief, { p: [0, 0.99, 0.35], r: [Math.PI - 0.22, Math.PI / 4, 0], s: [1.15, 1, 0.3] }),
      // The belt, its buckle, and what hangs from it.
      band(trunk, beltY - 0.05, beltY + 0.05, c.belt, 0.03),
      part(softBox(0.13, 0.12, 0.04, 0.02, 1), c.buckle, { p: [0, beltY, skinZ(trunk, 0, beltY) + 0.03] }),
      part(softBox(0.045, 0.24, 0.025, 0.012, 1), c.spanner, { p: [-0.24, beltY - 0.06, skinZ(trunk, 0.24, beltY) + 0.055], r: [-0.1, -0.5, 0.06] }),
      part(torus(0.05, 0.02, 10, 5, Math.PI * 1.5), c.spanner, { p: [-0.245, beltY + 0.1, skinZ(trunk, 0.24, beltY) + 0.05], r: [-0.1, -0.5, Math.PI * 0.8] }),
      part(capsule(0.034, 0.09, 8, 2), c.handle, { p: [0.25, beltY + 0.07, skinZ(trunk, 0.25, beltY) + 0.05], r: [-0.1, 0.5, 0] }),
      part(cylinder(0.012, 0.012, 0.17, 6), c.spanner, { p: [0.25, beltY - 0.1, skinZ(trunk, 0.25, beltY) + 0.045] }),
    ],
    eyesOn({ ...head, radii: [head.radii[0] + 0.008, head.radii[1] + 0.008, head.radii[2] + 0.016] }, 0.145, eyeY, 0.052),
    eyeY,
    // A folded wing, with the tips of its long feathers darker.
    merge([
      part(ball(1, 2), c.body, { p: [-0.02, -0.24, 0], s: [0.075, 0.31, 0.19] }),
      ...[-0.09, 0, 0.09].map((z, i) => part(ball(1, 1), c.shade, { p: [0, -0.47 - (i === 1 ? 0.05 : 0), z], s: [0.045, 0.14, 0.055] })),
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
  const apron: Egg = { centre: [0, 0.82, 0.08], radii: [0.5, 0.52, 0.46] };
  const cogY = 1.02;
  const cogZ = skinZ(apron, 0, cogY);
  return friend(
    [
      paintGradient(egg(trunk, 3), c.shade, c.fur),
      part(egg({ centre: [0, 1.0, -0.09], radii: [0.52, 0.5, 0.43] }, 2), c.silver),
      part(egg({ centre: [0, 1.14, 0.17], radii: [0.4, 0.3, 0.32] }, 2), c.skin),
      part(egg(apron, 2), c.apron),
      ...BOTH.map((side) => part(tube([{ p: [side * 0.26, 1.1, 0.42], r: 0.04 }, { p: [side * 0.34, 1.36, 0.26], r: 0.04 }, { p: [side * 0.3, 1.47, 0], r: 0.04 }, { p: [side * 0.24, 1.32, -0.34], r: 0.035 }], 7, 3), c.strap)),
      // The brass cog: a ring with eight teeth, on the front of the apron.
      part(cylinder(0.1, 0.1, 0.04, 16), c.cog, { p: [0, cogY, cogZ + 0.02], r: [Math.PI / 2 - 0.12, 0, 0] }),
      ...Array.from({ length: 8 }, (_, i) => {
        const a = (i * Math.PI) / 4;
        return part(box(0.045, 0.05, 0.036), c.cog, { p: [Math.sin(a) * 0.115, cogY + Math.cos(a) * 0.115, cogZ + 0.02 - Math.cos(a) * 0.014], r: [-0.12, 0, -a] });
      }),
      part(ball(0.038, 1), c.strap, { p: [0, cogY, cogZ + 0.036], s: [1, 1, 0.4] }),
      // Short strong legs and broad feet.
      ...BOTH.map((side) => part(cylinder(0.2, 0.17, 0.36, 12), c.fur, { p: [side * 0.27, 0.27, 0.02] })),
      ...feet(c.skin, 0.28, 0.14, 0.18),
      paintGradient(egg(head, 3), c.shade, c.fur),
      // The high crown a gorilla has.
      part(egg({ centre: [0, 1.99, -0.03], radii: [0.27, 0.21, 0.28] }, 2), c.fur),
      ...BOTH.map((side) => part(ball(1, 1), c.skin, { p: [side * 0.39, 1.76, 0.06], s: [0.05, 0.085, 0.06] })),
      part(egg(face, 2), c.skin),
      part(egg(muzzle, 2), c.skin),
      // A soft brow, well above the eyes and round, so that he looks kind.
      part(tube([{ p: [-0.25, 1.89, 0.33], r: 0.045 }, { p: [-0.12, 1.94, 0.43], r: 0.052 }, { p: [0.12, 1.94, 0.43], r: 0.052 }, { p: [0.25, 1.89, 0.33], r: 0.045 }], 8, 4), c.brow),
      ...BOTH.map((side) => part(ball(1, 1), c.nose, { p: [side * 0.045, 1.665, skinZ(muzzle, 0.045, 1.665) - 0.002], s: [0.03, 0.022, 0.02] })),
      smile(muzzle, 1.555, 0.1, c.mouth, 0.014),
      ...cheeks(face, 0.215, 1.7, c.cheek, 0.05),
    ],
    eyesOn(face, 0.13, eyeY, 0.055),
    eyeY,
    // Long and heavy, down to his knees, with a broad gentle hand.
    merge([
      paintGradient(at(capsule(0.155, 0.62, 10, 3), { p: [0, -0.42, 0] }), c.shade, c.fur),
      part(ball(1, 2), c.skin, { p: [0, -0.9, 0.03], s: [0.16, 0.15, 0.17] }),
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
  const head: Egg = { centre: [0, 1.27, 0.1], radii: [0.44, 0.27, 0.37] };
  const eyeX = 0.235;
  const eyeY = 1.45;
  const bump: Egg = { centre: [eyeX, eyeY, 0.2], radii: [0.155, 0.155, 0.15] };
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
  /** The neck cord hangs lower in front; each lamp hangs from it. */
  const cord = (angle: number): Vec3 => [Math.sin(angle) * 0.3, 1.045 - Math.max(0, Math.cos(angle)) * 0.13, Math.cos(angle) * 0.29 + 0.03];
  return friend(
    [
      paintGradient(egg(trunk, 3), c.shade, c.skin),
      part(egg({ centre: [0, 0.6, 0.12], radii: [0.23, 0.42, 0.22] }, 2), c.belly),
      ...spots.flatMap(([way, size]) => BOTH.map((side) => spot(trunk, [side * way[0], way[1], way[2]], size, c.spot))),
      ringed(tail, 9, [c.skin, c.spot]),
      ...BOTH.map((side) => part(capsule(0.09, 0.14, 8, 3), c.skin, { p: [side * 0.2, 0.2, 0.02] })),
      ...BOTH.flatMap(foot),
      paintGradient(egg(head, 3), c.shade, c.skin),
      // Eyes on two round bumps, with pale gold lids round them.
      ...BOTH.flatMap((side) => [
        part(egg({ ...bump, centre: [side * eyeX, eyeY, 0.2] }, 1), c.skin),
        part(ball(1, 2), c.eyeRing, { p: [side * eyeX, eyeY, 0.262], s: [0.125, 0.125, 0.105] }),
      ]),
      ...([[0.1, 1.5, 0.02], [0.3, 1.32, -0.2], [0, 1.44, -0.16]] as Vec3[]).flatMap(([x, y, z]) => (x === 0 ? [0] : BOTH).map((side) => spot(head, [(side * x) / head.radii[0], (y - head.centre[1]) / head.radii[1], (z - head.centre[2]) / head.radii[2]], 0.045, c.spot))),
      // A wide smile, and two small nostrils.
      grin(head, 1.165, 0.2, 0.075, c.mouth, 0.014),
      ...BOTH.map((side) => onFront(head, side * 0.045, 1.33, 0.013, c.nostril, [1, 1, 0.6])),
      ...cheeks(head, 0.3, 1.215, c.cheek, 0.056),
      // The string of lamps.
      part(tube([...Array(13)].map((_, i) => ({ p: cord((i / 12) * Math.PI * 2 - Math.PI), r: 0.014 })), 4, 1), c.cord),
      ...[-1.2, -0.8, -0.4, 0, 0.4, 0.8, 1.2].flatMap((angle, i) => {
        const [x, y, z] = cord(angle);
        return [part(cylinder(0.018, 0.022, 0.03, 6), c.cord, { p: [x, y - 0.025, z + 0.006] }), part(ball(1, 0), lamps[i % lamps.length], { p: [x, y - 0.075, z + 0.012], s: [0.036, 0.046, 0.036] })];
      }),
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
  /** The cape: a flared skirt of cloth from her neck to below her elbows, open in front. */
  const rows = [[1.12, 0.2, 0.19], [0.98, 0.34, 0.3], [0.78, 0.4, 0.37], [0.58, 0.46, 0.43]].map(([y, x, z]) =>
    Array.from({ length: 15 }, (_, i) => {
      const angle = 0.62 + (i / 14) * (Math.PI * 2 - 1.24);
      const ripple = 1 + (1.12 - y) * 0.09 * Math.cos(angle * 9);
      return [Math.sin(angle) * x * ripple, y, Math.cos(angle) * z * ripple] as Vec3;
    }),
  );
  return friend(
    [
      paintGradient(egg(trunk, 3), c.shade, c.fur),
      part(egg({ centre: [0, 0.62, 0.1], radii: [0.22, 0.42, 0.22] }, 2), c.face),
      ringed(tail, 13, [c.ringDark, c.ringPale]),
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
      part(egg(face, 2), c.face),
      // Round white ears.
      ...BOTH.flatMap((side) => [
        part(ball(1, 2), c.face, { p: [side * 0.28, 1.6, -0.01], r: [0, 0, side * -0.35], s: [0.1, 0.13, 0.06] }),
        part(ball(1, 1), c.shade, { p: [side * 0.278, 1.592, 0.032], r: [0, 0, side * -0.35], s: [0.058, 0.082, 0.032] }),
      ]),
      // Dark patches, with a ring of amber round each eye.
      ...BOTH.flatMap((side) => [onFront(face, side * eyeX, eyeY, 0.105, c.mask, [1, 1.05, 0.2]), part(ball(1, 2), c.amber, { p: [side * eyeX, eyeY, skinZ(face, eyeX, eyeY) + 0.004], s: [0.078, 0.082, 0.028] })]),
      // A small pointed snout.
      part(tube([{ p: [0, 1.25, 0.3], r: 0.1 }, { p: [0, 1.235, 0.4], r: 0.068 }, { p: [0, 1.23, 0.455], r: 0.045 }], 9, 3), c.face),
      part(ball(1, 1), c.nose, { p: [0, 1.255, 0.492], s: [0.042, 0.032, 0.028] }),
      part(torus(0.038, 0.01, 8, 4, Math.PI), c.mouth, { p: [0, 1.198, 0.452], r: [0.5, 0, Math.PI] }),
      ...cheeks(face, 0.19, 1.23, c.cheek, 0.046),
    ],
    eyePair(eyeX, skinZ(face, eyeX, eyeY) + 0.018, 0.046),
    eyeY,
    merge([part(capsule(0.066, 0.28, 8, 3), c.fur, { p: [0, -0.19, 0] }), part(ball(0.082, 1), c.paw, { p: [0, -0.39, 0.012] })]),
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
  const quarter = (middle: THREE.Vector3) => (middle.x > 0 ? (middle.z > 0.02 ? c.capA : c.capB) : middle.z > 0.02 ? c.capC : c.capD);
  const webbed = (side: number): Piece[] => [
    part(ball(1, 1), c.foot, { p: [side * 0.21, 0.035, 0.12], s: [0.13, 0.035, 0.16] }),
    ...[-0.5, 0, 0.5].map((turn) => part(ball(1, 1), c.foot, { p: [side * 0.21 + Math.sin(turn) * 0.17, 0.03, 0.12 + Math.cos(turn) * 0.16], r: [0, turn, 0], s: [0.045, 0.03, 0.075] })),
  ];
  return friend(
    [
      paintGradient(egg(trunk, 3), c.shade, c.fur),
      part(egg({ centre: [0, 0.54, 0.13], radii: [0.32, 0.42, 0.31] }, 2), c.belly),
      // A flat furry tail, low behind him.
      part(egg({ centre: [0, 0.2, -0.56], radii: [0.19, 0.055, 0.29] }, 2), c.tail),
      part(tube([{ p: [0, 0.36, -0.3], r: 0.12 }, { p: [0, 0.23, -0.44], r: 0.07 }], 8, 2), c.shade),
      ...BOTH.flatMap(webbed),
      paintGradient(egg(head, 3), c.shade, c.fur),
      // The bill: a wide upper half with its soft edge against the face, and a lower half that smiles.
      part(egg({ centre: [0, 1.15, 0.3], radii: [0.25, 0.1, 0.11] }, 2), c.billDark),
      part(egg({ centre: [0, 1.135, 0.46], radii: [0.245, 0.055, 0.23] }, 2), c.bill),
      part(egg({ centre: [0, 1.085, 0.43], radii: [0.2, 0.042, 0.19] }, 2), c.billDark),
      ...BOTH.map((side) => part(ball(0.016, 0), c.nostril, { p: [side * 0.05, 1.182, 0.56], s: [1, 0.6, 1.3] })),
      part(tube([{ p: [-0.262, 1.185, 0.36], r: 0.011 }, { p: [-0.19, 1.096, 0.52], r: 0.012 }, { p: [0, 1.078, 0.64], r: 0.012 }, { p: [0.19, 1.096, 0.52], r: 0.012 }, { p: [0.262, 1.185, 0.36], r: 0.011 }], 5, 4), c.mouth),
      ...cheeks(head, 0.285, 1.2, c.cheek, 0.058),
      // The cap, a quarter of it in each colour, and its propeller.
      at(paintFaces(dome(capRadius, 16, 5), quarter), { p: [0, capY, 0], r: [-0.08, 0, 0], s: [1.12, 0.8, 1.08] }),
      part(torus(capRadius * 1.08, 0.022, 20, 5), c.capRim, { p: [0, capY + 0.01, 0.0], r: [Math.PI / 2 - 0.08, 0, 0], s: [1.03, 1, 1] }),
      part(cylinder(0.014, 0.018, 0.09, 6), c.capD, { p: [0, 1.67, -0.015] }),
      ...BOTH.map((side) => part(ball(1, 1), c.propeller, { p: [side * 0.115, 1.718, -0.015], r: [side * 0.45, 0, 0], s: [0.115, 0.014, 0.045] })),
      part(ball(0.03, 1), c.propeller, { p: [0, 1.718, -0.015] }),
      // The bow tie.
      ...BOTH.map((side) => part(cone(0.085, 0.15, 8), c.tie, { p: [side * 0.085, 0.935, 0.385], r: [-0.15, 0, side * (Math.PI / 2)], s: [1, 1, 0.45] })),
      part(ball(0.036, 1), c.tie, { p: [0, 0.935, 0.4] }),
    ],
    eyesOn(head, eyeX, eyeY, 0.054),
    eyeY,
    // Short arms with webbed hands.
    merge([part(capsule(0.088, 0.2, 8, 3), c.fur, { p: [0, -0.17, 0] }), part(ball(1, 2), c.foot, { p: [0, -0.35, 0.02], s: [0.05, 0.1, 0.12] })]),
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
  return merge([
    paintGradient(egg(trunk, 2), c.shade, c.fur),
    part(egg({ centre: [0, 0.21, 0.03], radii: [0.12, 0.12, 0.14] }, 1), c.bib),
    ...[-0.17, 0.05].flatMap((z) => BOTH.map((side) => part(cylinder(0.042, 0.05, 0.15, 7), c.paw, { p: [side * 0.1, 0.075, z] }))),
    // The neckerchief, with its point down in front.
    part(torus(0.115, 0.032, 12, 5), c.scarf, { p: [0, 0.3, 0.07], r: [Math.PI / 2 - 0.35, 0, 0] }),
    part(cone(0.075, 0.12, 4), c.scarf, { p: [0, 0.245, 0.185], r: [Math.PI - 0.3, Math.PI / 4, 0], s: [1.2, 1, 0.35] }),
    paintGradient(egg(head, 2), c.shade, c.fur),
    ...BOTH.flatMap((side) => fluffyEar(side, [0.18, 0.515, 0.075], 0.095, c.fur, c.earInside, 3)),
    part(ball(1, 1), c.nose, { p: [0, 0.395, skinZ(head, 0, 0.395) + 0.01], s: [0.034, 0.05, 0.03] }),
    ...BOTH.flatMap((side) => [
      part(ball(0.027, 1), MILO.eye, { p: [side * 0.072, 0.44, skinZ(head, 0.072, 0.44) - 0.006], s: [1, 1.15, 0.7] }),
      part(ball(0.009, 0), "#ffffff", { p: [side * 0.072, 0.452, skinZ(head, 0.072, 0.452) + 0.013] }),
      onFront(head, side * 0.115, 0.365, 0.026, c.cheek, [1, 0.72, 0.3]),
    ]),
  ]);
}

/** The city's seven friends, for the list in friendParts. */
export function cityFriends() {
  return { koala: buildKoala, lynx: buildLynx, crow: buildCrow, gorilla: buildGorilla, gecko: buildGecko, lemur: buildLemur, platypus: buildPlatypus };
}
