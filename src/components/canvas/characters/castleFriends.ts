/**
 * The friends of Storybook Castle as painted geometries: Esme the dragon, Leo
 * the lion, Tabitha the tiger, Cordelia the swan, Percy the peacock, Walter
 * the wolf and Pandora the panda, and Esme's dragonets. They are made the way
 * every friend is (see `friendParts`, which lists them): facing +z, feet on
 * the origin, with their eyes and their wings or arms kept separate. Nothing
 * on any of them is sharp: horns, ears and spines all end as round as a
 * fingertip.
 */
import * as THREE from "three";
import { at, ball, box, capsule, cone, cylinder, disc, extrude, heartShape, merge, paint, paintGradient, part, rod, sheet, skin, softBox, torus, tube, turnTo, turned, type TubeJoint, type Vec3 } from "../lib/geometry";
import { type ColoursOf, FRIENDS, MILO } from "../lib/palette";
import type { FriendModel } from "./friendParts";

const EYE = MILO.eye;
const FORWARD = new THREE.Vector3(0, 0, 1);
const UP = new THREE.Vector3(0, 1, 0);
const BOTH = [-1, 1] as const;

// ---------------------------------------------------------------------------
// Building blocks
// ---------------------------------------------------------------------------

/** A ball stretched its own way in each direction: a body or a head. */
interface Egg {
  centre: Vec3;
  radii: Vec3;
}

/** A place on the skin of an egg: `round` turns from its front towards +x, and `up` climbs from its middle. */
type Place = readonly [round: number, up: number];

const egg = ({ centre, radii }: Egg, detail = 3) => at(ball(1, detail), { p: centre, s: radii });

/** The point of an egg's skin in the direction of `d`, and the way the skin faces there. */
function towards({ centre, radii }: Egg, d: THREE.Vector3): { p: THREE.Vector3; n: THREE.Vector3 } {
  const u = d.clone().normalize();
  return {
    p: new THREE.Vector3(centre[0] + radii[0] * u.x, centre[1] + radii[1] * u.y, centre[2] + radii[2] * u.z),
    n: new THREE.Vector3(u.x / radii[0], u.y / radii[1], u.z / radii[2]).normalize(),
  };
}

const onEgg = (on: Egg, [round, up]: Place) => towards(on, new THREE.Vector3(Math.cos(up) * Math.sin(round), Math.sin(up), Math.cos(up) * Math.cos(round)));

/** How far forward the skin of an egg is at (x, y). */
function skinZ({ centre, radii }: Egg, x: number, y: number): number {
  return centre[2] + radii[2] * Math.sqrt(Math.max(0, 1 - ((x - centre[0]) / radii[0]) ** 2 - ((y - centre[1]) / radii[1]) ** 2));
}

/** Where on an egg the point of its front at (x, y) is. */
function placeAt({ centre, radii }: Egg, x: number, y: number): Place {
  const up = Math.asin(Math.max(-1, Math.min(1, (y - centre[1]) / radii[1])));
  return [Math.asin(Math.max(-1, Math.min(1, (x - centre[0]) / (radii[0] * Math.cos(up))))), up];
}

interface PatchLook {
  /** How far it is turned on the skin, towards +x at its foot. */
  spin?: number;
  /** How far it stands out from the skin, in metres. */
  proud?: number;
  sides?: number;
  rings?: number;
}

/**
 * A round patch lying on an egg, reaching `wide` and `high` metres from a
 * place on it: a pale tummy, a cheek, the dark round a panda's eye. Its edge
 * is smooth however few corners the egg has, and it is lit as the skin is.
 */
function patch(on: Egg, [round, up]: Place, wide: number, high: number, color: string, { spin = 0, proud = 0.007, sides = 10, rings = 1 }: PatchLook = {}): THREE.BufferGeometry {
  const { radii } = on;
  const level = Math.hypot(radii[0] * Math.cos(round), radii[2] * Math.sin(round));
  const positions: number[] = [];
  const normals: number[] = [];
  const put = (place: Place) => {
    const { p, n } = onEgg(on, place);
    p.addScaledVector(n, proud);
    positions.push(p.x, p.y, p.z);
    normals.push(n.x, n.y, n.z);
  };
  put([round, up]);
  for (let ring = 1; ring <= rings; ring++) {
    for (let k = 0; k < sides; k++) {
      const a = (k * Math.PI * 2) / sides;
      const x = (Math.cos(a) * wide * ring) / rings;
      const y = (Math.sin(a) * high * ring) / rings;
      const climb = up + (x * Math.sin(spin) + y * Math.cos(spin)) / radii[1];
      put([round + (x * Math.cos(spin) - y * Math.sin(spin)) / (level * Math.max(0.5, Math.cos(climb))), climb]);
    }
  }
  const index: number[] = [];
  const own = (ring: number, k: number) => (ring === 0 ? 0 : 1 + (ring - 1) * sides + (k % sides));
  for (let k = 0; k < sides; k++) {
    index.push(0, own(1, k), own(1, k + 1));
    for (let ring = 1; ring < rings; ring++) index.push(own(ring, k), own(ring + 1, k), own(ring + 1, k + 1), own(ring, k), own(ring + 1, k + 1), own(ring, k + 1));
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  geometry.setIndex(index);
  return paint(geometry, color);
}

/** Something small lying on the front of an egg at (x, y). */
const onSkin = (of: Egg, x: number, y: number, size: number, color: string, [wide, high]: readonly [number, number] = [1, 0.7], spin = 0) =>
  patch(of, placeAt(of, x, y), size * wide, size * high, color, { spin });

const cheeks = (of: Egg, x: number, y: number, color: string, size = 0.05) => BOTH.map((side) => onSkin(of, side * x, y, size, color));

/** A soft drop reaching one unit each way: a lock of a mane, a petal, a feather or a tuft. */
const drop = (color: string, { p, r, s }: { p: Vec3; r?: Vec3; s: Vec3 }) => part(turned([[0, -1], [0.66, -0.7], [1, 0], [0.66, 0.7], [0, 1]], 6), color, { p, r, s });

/** A round flat plate, `thick` through and standing on its edge, seen from the side. */
const coin = (radius: number, thick: number, color: string, p: Vec3, lean: number, high = 1) => part(cylinder(radius, radius, thick, 10), color, { p, r: [lean, 0, Math.PI / 2], s: [high, 1, 1] });

/** A stripe lying on an egg from one place on it to another, widest in the middle and coming to a soft point at each end. */
function stripe(on: Egg, from: Place, to: Place, wide: number, color: string, steps = 5): THREE.BufferGeometry {
  const place = (t: number): Place => [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t];
  const rows: Vec3[][] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const { p, n } = onEgg(on, place(t));
    const runs = onEgg(on, place(t + 0.02)).p.sub(onEgg(on, place(t - 0.02)).p).normalize();
    const side = new THREE.Vector3().crossVectors(n, runs);
    const half = (wide / 2) * Math.sqrt(Math.sin(Math.PI * Math.min(1, Math.max(0, t))) + 0.02);
    rows.push([-1, 0, 1].map((k) => p.clone().addScaledVector(side, k * half).addScaledVector(n, k ? 0.002 : 0.012).toArray() as Vec3));
  }
  return paint(skin(rows), color);
}

/** A piece of cloth over an egg, from one height to another and round it from one turn to another (0 is its front). */
function cloth(on: Egg, low: number, high: number, from: number, to: number, proud: number, color: string, across = 12, up = 5): THREE.BufferGeometry {
  const { centre, radii } = on;
  const rows: Vec3[][] = [];
  for (let i = 0; i <= up; i++) {
    const y = low + ((high - low) * i) / up;
    const k = Math.sqrt(Math.max(0, 1 - ((y - centre[1]) / radii[1]) ** 2));
    rows.push(
      Array.from({ length: across + 1 }, (_, j) => {
        const a = from + ((to - from) * j) / across;
        return [centre[0] + Math.sin(a) * (radii[0] * k + proud), y, centre[2] + Math.cos(a) * (radii[2] * k + proud)] as Vec3;
      }),
    );
  }
  return paint(skin(rows, true), color);
}

/** A band round an egg, tipped to one side: a sash, a strap or a belt. `lift` moves it up or down its width. */
function band(on: Egg, tip: number, half: number, proud: number, color: string, lift = 0, sides = 28): THREE.BufferGeometry {
  const along = new THREE.Vector3(Math.cos(tip), Math.sin(tip), 0);
  const width = new THREE.Vector3(-Math.sin(tip), Math.cos(tip), 0);
  const rows: Vec3[][] = [];
  for (let i = 0; i <= sides; i++) {
    const a = (i * Math.PI * 2) / sides;
    rows.push(
      [-1, 0, 1].map((k) => {
        const { p, n } = towards(on, new THREE.Vector3().addScaledVector(along, Math.sin(a)).addScaledVector(FORWARD, Math.cos(a)).addScaledVector(width, lift + k * half));
        return p.addScaledVector(n, k ? proud * 0.4 : proud).toArray() as Vec3;
      }),
    );
  }
  return paint(skin(rows), color);
}

/** Two dark eyes with a spark of light in each. */
function eyePair(spread: number, forward: number, radius: number): THREE.BufferGeometry {
  return merge(
    BOTH.flatMap((side) => [
      part(ball(radius, 2), EYE, { p: [side * spread, 0, forward], s: [1, 1.15, 0.55] }),
      part(ball(radius * 0.36, 0), "#ffffff", { p: [side * spread + radius * 0.3, radius * 0.45, forward + radius * 0.45] }),
    ]),
  );
}

/** A smile: half a ring, open upwards. */
const smile = (of: Egg, y: number, size: number, color: string, lean = 0.3) => part(torus(size, size * 0.2, 10, 3, Math.PI), color, { p: [0, y, skinZ(of, 0, y - size * 0.6) + 0.002], r: [lean, 0, Math.PI] });

/** A tube through joints, darker at its foot. */
const limb = (joints: readonly TubeJoint[], from: string, to: string, sides = 9, steps = 3) => paintGradient(tube(joints, sides, steps), from, to);

/** A round soft foot with three toes. */
const paw = (side: number, x: number, color: string, toe: string, size = 1): THREE.BufferGeometry[] => [
  part(ball(0.17 * size, 1), color, { p: [side * x, 0.115 * size, 0.18], s: [1, 0.68, 1.4] }),
  ...[-1, 0, 1].map((i) => part(ball(0.055 * size, 0), toe, { p: [side * x + i * 0.085 * size, 0.07 * size, 0.18 + (0.225 - Math.abs(i) * 0.03) * size], s: [1, 0.9, 0.8] })),
];

/** An arm hanging from its shoulder, with a round hand. */
const softArm = (color: string, shade: string, hand: string, radius = 0.105): THREE.BufferGeometry[] => [
  paintGradient(at(capsule(radius, 0.3, 8, 2), { p: [0, -0.23, 0] }), shade, color),
  part(ball(radius * 1.12, 1), hand, { p: [0, -0.45, 0.02] }),
];

function topOf(body: THREE.BufferGeometry): number {
  body.computeBoundingBox();
  return body.boundingBox!.max.y;
}

interface Parts {
  body: THREE.BufferGeometry[];
  eyes: THREE.BufferGeometry;
  eyeY: number;
  arm: THREE.BufferGeometry[];
  shoulder: Vec3;
  radius: number;
  armRest?: number;
}

/** A friend put together from their parts. */
function friend({ body: parts, eyes, eyeY, arm, shoulder, radius, armRest = 0.2 }: Parts): FriendModel {
  const body = merge(parts);
  return {
    body,
    eyes,
    arm: merge(arm),
    base: null,
    lift: 0,
    rig: { eyes: [0, eyeY, 0], armLeft: [-shoulder[0], shoulder[1], shoulder[2]], armRight: shoulder },
    height: topOf(body),
    armRest,
    radius,
  };
}

// ---------------------------------------------------------------------------
// Esme the Dragon: rose pink and round, with a pale banded tummy, plum wings,
// soft gold horns, a leaf at the end of her tail, and the gold ring she blows
// her bubbles through on a ribbon round her neck
// ---------------------------------------------------------------------------

/** A dragon's wing: four soft fingers from its root, with the skin between them hanging in scallops. */
function dragonWing(side: number, root: Vec3, tips: readonly Vec3[], fingers: string, web: string, thick: number, sag = 0.16): THREE.BufferGeometry[] {
  const steps = 4;
  const edge: THREE.Vector3[] = [];
  const mid = new THREE.Vector3(...root);
  tips.forEach((tip, i) => {
    const from = new THREE.Vector3(...tip);
    edge.push(from);
    if (i === tips.length - 1) return;
    const to = new THREE.Vector3(...tips[i + 1]);
    for (let k = 1; k < steps; k++) {
      const p = from.clone().lerp(to, k / steps);
      edge.push(p.lerp(mid, sag * Math.sin((Math.PI * k) / steps)));
    }
  });
  const last = edge.length - 1;
  const own = (p: THREE.Vector3): Vec3 => [side * p.x, p.y, p.z];
  const foot = edge.map((_, i) => new THREE.Vector3(root[0], root[1] + 0.1 - (0.2 * i) / last, root[2]));
  const between = edge.map((p, i) => foot[i].clone().lerp(p, 0.55).add(new THREE.Vector3(0, 0, -0.05)));
  return [
    paint(sheet([foot.map(own), between.map(own), edge.map(own)], "each"), web),
    ...tips.map((tip) => {
      const p = new THREE.Vector3(...tip);
      const elbow = mid.clone().lerp(p, 0.55).add(new THREE.Vector3(0, 0, -0.05));
      return paint(tube([{ p: own(mid), r: thick }, { p: own(elbow), r: thick * 0.85 }, { p: own(p), r: thick * 0.6 }], 4, 1), fingers);
    }),
  ];
}

/** One of the soft round plates that stand in a row along a dragon's back. */
const plate = (y: number, z: number, size: number, lean: number, color: string) => coin(size, size * 0.42, color, [0, y, z], lean);

export function buildDragon(): FriendModel {
  const c = FRIENDS.dragon;
  const trunk: Egg = { centre: [0, 0.72, -0.02], radii: [0.49, 0.64, 0.45] };
  const tummy: Place = [0, -0.12];
  const belly: Egg = { centre: trunk.centre, radii: [trunk.radii[0] + 0.012, trunk.radii[1] + 0.012, trunk.radii[2] + 0.012] };
  const head: Egg = { centre: [0, 1.62, 0.03], radii: [0.41, 0.36, 0.39] };
  const snout: Egg = { centre: [0, 1.5, 0.37], radii: [0.27, 0.185, 0.25] };
  const eyeY = 1.72;
  const eyeX = 0.17;
  const tail: TubeJoint[] = [
    { p: [0, 0.36, -0.34], r: 0.24 },
    { p: [-0.3, 0.2, -0.62], r: 0.17 },
    { p: [-0.7, 0.125, -0.54], r: 0.11 },
    { p: [-0.93, 0.17, -0.22], r: 0.075 },
    { p: [-0.98, 0.32, 0.02], r: 0.045 },
  ];
  const horn = (side: number): THREE.BufferGeometry[] => {
    const joints: TubeJoint[] = [
      { p: [side * 0.2, 1.86, -0.02], r: 0.078 },
      { p: [side * 0.29, 2.04, -0.1], r: 0.055 },
      { p: [side * 0.31, 2.17, -0.06], r: 0.036 },
    ];
    return [paint(tube(joints, 7, 2), c.horn)];
  };
  // A soft fin behind each cheek.
  const fin = (side: number) => drop(c.wingSkin, { p: [side * 0.43, 1.62, -0.06], r: [0, side * 0.5, side * -0.35], s: [0.14, 0.12, 0.035] });
  const ringY = 0.93;
  return friend({
    body: [
      paintGradient(egg(trunk), c.shade, c.skin),
      patch(trunk, tummy, 0.31, 0.5, c.belly, { proud: 0.013, sides: 16, rings: 4 }),
      ...[0.38, 0.14, -0.1, -0.34, -0.58].map((up) => stripe(belly, [-0.62, up], [0.62, up], 0.04, c.band, 6)),
      ...BOTH.flatMap((side) => paw(side, 0.25, c.skin, c.toe, 1.12)),
      limb(tail, c.shade, c.skin, 9, 2),
      part(extrude(heartShape(0.17), 0.05, 0.025, 4), c.leaf, { p: [-0.98, 0.45, 0.04], r: [0.1, 0.5, Math.PI] }),
      ...BOTH.flatMap((side) =>
        dragonWing(
          side,
          [0.17, 1.12, -0.39],
          [
            [0.56, 1.86, -0.5],
            [1.12, 1.66, -0.6],
            [1.2, 1.18, -0.62],
            [0.74, 0.8, -0.56],
          ],
          c.wing,
          c.wingSkin,
          0.036,
        ),
      ),
      paintGradient(egg(head), c.shade, c.skin),
      paint(egg(snout), c.skin),
      ...BOTH.map((side) => onSkin(snout, side * 0.09, 1.59, 0.03, c.nostril, [1, 0.8])),
      smile(snout, 1.455, 0.085, c.mouth, 0.35),
      ...cheeks(head, 0.3, 1.56, c.cheek, 0.062),
      ...BOTH.flatMap(horn),
      ...BOTH.map(fin),
      // Plates from the top of her head, down her back and along her tail.
      plate(2.0, 0.0, 0.085, 0, c.spine),
      plate(1.92, -0.21, 0.09, 0.6, c.spine),
      plate(1.71, -0.37, 0.09, 1.1, c.spine),
      plate(1.2, -0.38, 0.1, 0.7, c.spine),
      plate(0.93, -0.47, 0.105, 1.1, c.spine),
      plate(0.63, -0.53, 0.095, 0.9, c.spine),
      // Her bubble ring, on a ribbon round her neck.
      part(torus(0.3, 0.032, 18, 4), c.ribbon, { p: [0, 1.25, 0.01], r: [Math.PI / 2 + 0.22, 0, 0], s: [1.02, 1.1, 1] }),
      ...BOTH.map((side) => paint(rod([side * 0.12, 1.18, 0.33], [0, ringY + 0.12, skinZ(trunk, 0, ringY + 0.12) + 0.035], 0.018, 4), c.ribbon)),
      part(torus(0.088, 0.02, 14, 5), c.ring, { p: [0, ringY, skinZ(trunk, 0, ringY) + 0.045], r: [-0.25, 0, 0] }),
    ],
    eyes: eyePair(eyeX, skinZ(head, eyeX, eyeY) - 0.014, 0.066),
    eyeY,
    arm: [paintGradient(at(capsule(0.1, 0.24, 8, 2), { p: [0, -0.2, 0.02], r: [-0.25, 0, 0] }), c.shade, c.skin), part(ball(0.115, 1), c.skin, { p: [0, -0.38, 0.07] }), ...[-1, 0, 1].map((i) => part(ball(0.036, 0), c.toe, { p: [i * 0.055, -0.45, 0.13] }))],
    shoulder: [0.43, 1.08, 0.08],
    radius: 0.78,
    armRest: 0.3,
  });
}

// ---------------------------------------------------------------------------
// Leo the Lion: golden, in a great chestnut mane, with a tufted tail, the
// stables' green waistcoat and a prize rosette
// ---------------------------------------------------------------------------

export function buildLion(): FriendModel {
  const c = FRIENDS.lion;
  const trunk: Egg = { centre: [0, 0.6, 0], radii: [0.43, 0.55, 0.39] };
  const head: Egg = { centre: [0, 1.4, 0.08], radii: [0.4, 0.36, 0.37] };
  const eyeY = 1.46;
  const eyeX = 0.15;
  /** A lock of the mane: a long soft drop pointing away from his face. */
  const lock = (a: number, from: number, z: number, size: number, color: string) =>
    drop(color, { p: [Math.cos(a) * from, head.centre[1] + Math.sin(a) * from * 0.97, z], r: [0, 0, a - Math.PI / 2], s: [size * 0.8, size * 1.25, size * 0.75] });
  const mane = [
    part(egg({ centre: [0, 1.4, -0.12], radii: [0.52, 0.52, 0.34] }, 2), c.maneShade),
    ...Array.from({ length: 13 }, (_, k) => lock(((k + 0.5) * Math.PI * 2) / 13, 0.52, 0.02, 0.185, c.maneShade)),
    // Under his chin it falls forward over his chest.
    ...Array.from({ length: 13 }, (_, k) => {
      const a = (k * Math.PI * 2) / 13 + 0.05;
      return lock(a, 0.45, 0.17 + 0.16 * Math.max(0, -Math.sin(a)), 0.168, c.mane);
    }),
  ];
  const tail: TubeJoint[] = [
    { p: [0.12, 0.3, -0.3], r: 0.07 },
    { p: [0.5, 0.17, -0.5], r: 0.055 },
    { p: [0.8, 0.36, -0.4], r: 0.05 },
    { p: [0.8, 0.68, -0.3], r: 0.045 },
  ];
  const gap = 0.3;
  const edgeAt = (y: number, a: number, proud: number): Vec3 => {
    const k = Math.sqrt(Math.max(0, 1 - ((y - trunk.centre[1]) / trunk.radii[1]) ** 2));
    return [Math.sin(a) * (trunk.radii[0] * k + proud), y, trunk.centre[2] + Math.cos(a) * (trunk.radii[2] * k + proud)];
  };
  const heights = [0.3, 0.46, 0.62, 0.78, 0.94];
  const trims = BOTH.map((side) => paint(tube(heights.map((y) => ({ p: edgeAt(y, side * gap, 0.025), r: 0.02 })), 5, 2), c.trim));
  const pin = onEgg(trunk, [-0.66, 0.16]);
  const face = turnTo(pin.n, FORWARD);
  const pinned = (out: number, down = 0): Vec3 => pin.p.clone().addScaledVector(pin.n, out).add(new THREE.Vector3(0, -down, 0)).toArray() as Vec3;
  return friend({
    body: [
      paintGradient(egg(trunk), c.shade, c.fur),
      patch(trunk, [0, -0.06], 0.24, 0.42, c.pale, { proud: 0.012, sides: 14, rings: 3 }),
      ...BOTH.flatMap((side) => paw(side, 0.21, c.fur, c.pale)),
      limb(tail, c.shade, c.fur, 7, 3),
      part(ball(1, 1), c.mane, { p: [0.795, 0.82, -0.27], s: [0.1, 0.16, 0.1] }),
      ...mane,
      paintGradient(egg(head), c.shade, c.fur),
      ...BOTH.flatMap((side) => [
        part(ball(0.14, 1), c.fur, { p: [side * 0.31, 1.8, 0.24], s: [1, 1, 0.5] }),
        part(ball(0.088, 0), c.earInside, { p: [side * 0.305, 1.79, 0.292], s: [1, 1, 0.42] }),
        part(ball(0.13, 1), c.pale, { p: [side * 0.085, 1.29, 0.39], s: [1.1, 0.85, 0.8] }),
      ]),
      part(ball(0.09, 1), c.pale, { p: [0, 1.2, 0.36], s: [1, 0.75, 0.8] }),
      part(ball(0.055, 1), c.nose, { p: [0, 1.37, 0.48], s: [1.45, 0.85, 0.8] }),
      part(torus(0.045, 0.011, 9, 4, Math.PI), c.mouth, { p: [0, 1.255, 0.482], r: [0, 0, Math.PI] }),
      ...cheeks(head, 0.24, 1.34, c.cheek, 0.052),
      // The stables' waistcoat, open down the front, with two rows of gold buttons.
      cloth(trunk, 0.3, 0.98, gap, Math.PI * 2 - gap, 0.022, c.waistcoat, 18, 5),
      ...trims,
      ...BOTH.flatMap((side) => [0.44, 0.6, 0.76].map((y) => part(ball(0.03, 0), c.button, { p: edgeAt(y, side * (gap + 0.17), 0.03) }))),
      // A prize rosette, with two ribbon tails.
      ...BOTH.map((side) => part(box(0.055, 0.17, 0.018), c.rosette, { p: [pinned(0.045, 0.12)[0] + side * 0.03, pinned(0.045, 0.12)[1], pinned(0.045, 0.12)[2] + 0.02], r: [0, face[1], side * 0.2] })),
      part(cylinder(0.092, 0.092, 0.028, 12), c.rosette, { p: pinned(0.05), r: turnTo(pin.n, UP) }),
      part(cylinder(0.055, 0.055, 0.02, 10), c.rosetteMid, { p: pinned(0.072), r: turnTo(pin.n, UP) }),
    ],
    eyes: eyePair(eyeX, skinZ(head, eyeX, eyeY) - 0.013, 0.057),
    eyeY,
    arm: softArm(c.fur, c.shade, c.pale),
    shoulder: [0.4, 0.92, 0.03],
    radius: 0.7,
  });
}

// ---------------------------------------------------------------------------
// Tabitha the Tiger: orange and striped, dressed to read out the royal
// orders: a plum cap with a gold feather, a sash, and a scroll tucked in it
// ---------------------------------------------------------------------------

export function buildTiger(): FriendModel {
  const c = FRIENDS.tiger;
  const trunk: Egg = { centre: [0, 0.58, 0], radii: [0.42, 0.54, 0.39] };
  const head: Egg = { centre: [0, 1.34, 0.05], radii: [0.44, 0.37, 0.39] };
  const eyeY = 1.39;
  const eyeX = 0.165;
  // Her stripes come round from her back towards her front, each a pair, one the mirror image of the other.
  const pairs = (on: Egg, list: readonly (readonly [Place, Place, number])[]) =>
    list.flatMap(([from, to, wide]) => [stripe(on, from, to, wide, c.stripe), stripe(on, [-from[0], from[1]], [-to[0], to[1]], wide, c.stripe)]);
  const tail: TubeJoint[] = [
    { p: [-0.1, 0.3, -0.32], r: 0.085 },
    { p: [-0.44, 0.17, -0.5], r: 0.08 },
    { p: [-0.76, 0.3, -0.42], r: 0.075 },
    { p: [-0.84, 0.62, -0.32], r: 0.07 },
    { p: [-0.72, 0.9, -0.26], r: 0.06 },
  ];
  const curve = new THREE.CatmullRomCurve3(tail.map((joint) => new THREE.Vector3(...joint.p)), false, "centripetal");
  const tailRing = (t: number) => {
    const p = curve.getPoint(t);
    const runs = curve.getTangent(t).normalize();
    return part(torus(0.076 - t * 0.012, 0.018, 8, 3), c.stripe, { p: [p.x, p.y, p.z], r: turnTo(runs, FORWARD) });
  };
  const capAt: Vec3 = [0.05, 1.71, -0.02];
  return friend({
    body: [
      paintGradient(egg(trunk), c.shade, c.fur),
      patch(trunk, [0, -0.08], 0.25, 0.42, c.pale, { proud: 0.012, sides: 14, rings: 3 }),
      ...pairs(trunk, [
        [[2.95, 0.72], [1.35, 0.5], 0.075],
        [[2.95, 0.36], [1.05, 0.2], 0.085],
        [[2.95, 0.0], [0.98, -0.12], 0.085],
        [[2.95, -0.36], [1.05, -0.44], 0.08],
      ]),
      ...BOTH.flatMap((side) => paw(side, 0.21, c.fur, c.pale)),
      limb(tail, c.shade, c.fur, 8, 3),
      ...[0.2, 0.42, 0.62, 0.8].map(tailRing),
      part(ball(0.066, 1), c.stripe, { p: [...tail[4].p] }),
      paintGradient(egg(head), c.shade, c.fur),
      // Three stripes on her brow, and three on each cheek.
      stripe(head, [0, 0.42], [0, 0.86], 0.06, c.stripe, 4),
      ...pairs(head, [
        [[0.26, 0.5], [0.2, 0.88], 0.05],
        [[1.75, 0.34], [0.98, 0.22], 0.07],
        [[1.75, 0.02], [0.92, -0.06], 0.07],
        [[1.75, -0.3], [0.98, -0.32], 0.06],
        [[2.95, 0.5], [2.0, 0.44], 0.08],
        [[2.95, 0.05], [2.05, 0.02], 0.08],
      ]),
      ...BOTH.flatMap((side) => [
        part(ball(0.12, 1), c.fur, { p: [side * 0.31, 1.655, 0], s: [1, 1, 0.5] }),
        part(ball(0.075, 0), c.earInside, { p: [side * 0.31, 1.645, 0.045], s: [1, 1, 0.45] }),
        // Pale over each eye, and a pale muzzle.
        onSkin(head, side * 0.165, eyeY + 0.115, 0.07, c.pale, [1, 0.6], side * -0.2),
        part(ball(0.135, 1), c.pale, { p: [side * 0.09, 1.21, 0.36], s: [1.15, 0.85, 0.8] }),
      ]),
      part(ball(0.08, 1), c.pale, { p: [0, 1.13, 0.33], s: [1, 0.75, 0.8] }),
      part(ball(0.048, 1), c.nose, { p: [0, 1.285, 0.475], s: [1.4, 0.85, 0.8] }),
      part(torus(0.042, 0.011, 9, 4, Math.PI), c.mouth, { p: [0, 1.175, 0.462], r: [0, 0, Math.PI] }),
      ...cheeks(head, 0.29, 1.235, c.cheek, 0.05),
      // A soft plum cap on one side of her head, with a gold feather.
      part(ball(1, 2), c.cap, { p: [capAt[0] + 0.03, capAt[1] + 0.055, capAt[2]], r: [0.05, 0, -0.16], s: [0.33, 0.115, 0.32] }),
      part(cylinder(0.235, 0.25, 0.07, 20), c.capBand, { p: capAt, r: [0.05, 0, -0.16] }),
      drop(c.feather, { p: [0.3, 1.94, -0.06], r: [-0.25, 0, -0.5], s: [0.05, 0.2, 0.085] }),
      drop(c.feather, { p: [0.4, 2.08, -0.1], r: [-0.3, 0, -0.85], s: [0.04, 0.12, 0.065] }),
      part(ball(0.035, 0), c.sashEdge, { p: [0.2, 1.75, 0.16] }),
      // Her sash, edged with gold, and the scroll with the orders on it.
      band(trunk, 0.72, 0.13, 0.03, c.sash, 0.06),
      band(trunk, 0.72, 0.024, 0.034, c.sashEdge, 0.21),
      band(trunk, 0.72, 0.024, 0.034, c.sashEdge, -0.09),
      part(cylinder(0.05, 0.05, 0.36, 10), c.scroll, { p: [-0.2, 0.47, 0.41], r: [0.12, 0, -0.95] }),
      part(cylinder(0.054, 0.054, 0.05, 10), c.seal, { p: [-0.2, 0.47, 0.41], r: [0.12, 0, -0.95] }),
      part(ball(0.036, 0), c.seal, { p: [-0.2, 0.475, 0.468], s: [1, 1, 0.5] }),
    ],
    eyes: eyePair(eyeX, skinZ(head, eyeX, eyeY) - 0.012, 0.055),
    eyeY,
    arm: [
      ...softArm(c.fur, c.shade, c.pale),
      ...[-0.16, -0.29].map((y) => part(torus(0.104, 0.017, 9, 3), c.stripe, { p: [0, y, 0], r: [Math.PI / 2 + 0.15, 0, 0] })),
    ],
    shoulder: [0.39, 0.92, 0.03],
    radius: 0.7,
  });
}

// ---------------------------------------------------------------------------
// Cordelia the Swan: white, with a long curved neck, an orange beak with a
// dark knob over it, a blue ribbon, and a water lily on her head
// ---------------------------------------------------------------------------

export function buildSwan(): FriendModel {
  const c = FRIENDS.swan;
  const trunk: Egg = { centre: [0, 0.6, -0.1], radii: [0.42, 0.4, 0.55] };
  const head: Egg = { centre: [0, 1.93, 0.17], radii: [0.225, 0.205, 0.25] };
  const eyeY = 1.97;
  const eyeX = 0.115;
  const neck: TubeJoint[] = [
    { p: [0, 0.64, 0.08], r: 0.2 },
    { p: [0, 0.86, 0.31], r: 0.2 },
    { p: [0, 1.05, 0.385], r: 0.152 },
    { p: [0, 1.28, 0.34], r: 0.122 },
    { p: [0, 1.54, 0.16], r: 0.115 },
    { p: [0, 1.82, 0.12], r: 0.15 },
  ];
  // The lily sits at one side of her head and looks a little forward, so its gold heart shows.
  const lilyAt = new THREE.Vector3(-0.115, 2.1, 0.17);
  const lilyLooks = new THREE.Vector3(-0.42, 0.72, 0.55).normalize();
  const across = new THREE.Vector3().crossVectors(lilyLooks, FORWARD).normalize();
  const down = new THREE.Vector3().crossVectors(lilyLooks, across);
  const petal = (i: number, count: number, lean: number, size: number) => {
    const a = (i * Math.PI * 2) / count;
    const d = lilyLooks.clone().multiplyScalar(Math.cos(lean)).addScaledVector(across, Math.sin(a) * Math.sin(lean)).addScaledVector(down, Math.cos(a) * Math.sin(lean));
    const p = lilyAt.clone().addScaledVector(d, size);
    // Flat to its own side of the flower: a petal is thin where it faces the heart.
    return drop(c.lily, { p: [p.x, p.y, p.z], r: turnTo(d, UP), s: [size * 0.52, size, size * 0.36] });
  };
  return friend({
    body: [
      paintGradient(egg(trunk), c.shade, c.body),
      // Her tail feathers turn up behind her.
      ...[-1, 0, 1].map((i) => drop(i ? c.wingTip : c.body, { p: [i * 0.1, 0.82, -0.62], r: [-0.75, i * 0.25, 0], s: [0.09, 0.05, 0.2] })),
      ...BOTH.flatMap((side) => [
        part(cylinder(0.038, 0.042, 0.2, 7), c.feet, { p: [side * 0.16, 0.13, 0] }),
        part(ball(1, 1), c.feet, { p: [side * 0.17, 0.03, 0.09], s: [0.11, 0.03, 0.14] }),
        ...[-1, 0, 1].map((toe) => part(ball(1, 0), c.feet, { p: [side * 0.17 + toe * 0.07, 0.028, 0.21 - Math.abs(toe) * 0.02], s: [0.038, 0.027, 0.06] })),
      ]),
      paint(tube(neck, 12, 3), c.body),
      part(egg(head), c.body),
      ...cheeks(head, 0.165, 1.885, c.cheek, 0.042),
      // Her beak: orange, dark where it meets her face, with a round knob on top.
      part(ball(1, 1), c.knob, { p: [0, 1.935, 0.385], s: [0.07, 0.04, 0.05] }),
      part(ball(0.046, 1), c.knob, { p: [0, 1.968, 0.408] }),
      paint(at(tube([{ p: [0, 0, 0], r: 0.075 }, { p: [0, -0.04, 0.15], r: 0.066 }, { p: [0, -0.11, 0.29], r: 0.05 }], 10, 3), { p: [0, 1.88, 0.37], s: [1.15, 0.8, 1] }), c.beak),
      part(ball(0.052, 1), c.beakTip, { p: [0, 1.79, 0.664], s: [1.12, 0.7, 0.8] }),
      // A blue ribbon at the foot of her neck, tied in a bow.
      part(torus(0.165, 0.032, 16, 5), c.ribbon, { p: [0, 1.04, 0.39], r: [Math.PI / 2 - 0.12, 0, 0] }),
      part(ball(0.045, 1), c.ribbon, { p: [0, 1.05, 0.57] }),
      ...BOTH.flatMap((side) => [
        part(ball(1, 1), c.ribbon, { p: [side * 0.095, 1.075, 0.565], r: [0, 0, side * 0.35], s: [0.088, 0.055, 0.03] }),
        part(box(0.05, 0.17, 0.018), c.ribbon, { p: [side * 0.045, 0.94, 0.565], r: [0.12, 0, side * 0.28] }),
      ]),
      // A water lily.
      ...Array.from({ length: 7 }, (_, i) => petal(i, 7, 1.15, 0.085)),
      ...Array.from({ length: 5 }, (_, i) => petal(i + 0.5, 5, 0.72, 0.06)),
      part(ball(0.04, 1), c.lilyHeart, { p: lilyAt.clone().addScaledVector(lilyLooks, 0.05).toArray() as Vec3 }),
    ],
    eyes: eyePair(eyeX, skinZ(head, eyeX, eyeY) - 0.012, 0.045),
    eyeY,
    // A great wing folded along her side, its long feathers one behind another.
    arm: [
      paintGradient(at(ball(1, 2), { p: [0, -0.13, -0.1], r: [0.18, 0, 0], s: [0.07, 0.22, 0.36] }), c.shade, c.body),
      ...[0, 1, 2].map((i) => drop(i % 2 ? c.body : c.wingTip, { p: [-0.012, -0.14 - i * 0.075, -0.34 + i * 0.07], r: [0.32, 0, 0], s: [0.045, 0.062, 0.24] })),
    ],
    shoulder: [0.37, 0.8, 0.02],
    radius: 0.68,
    armRest: 0.1,
  });
}

// ---------------------------------------------------------------------------
// Percy the Peacock: royal blue, with a crest, a poet's floppy bow and a
// quill, and a tail he spreads behind him like a sunrise
// ---------------------------------------------------------------------------

/** How Percy wears his tail: spread in a fan; half closed, which is how he drives a kart; or folded into a train behind him, which is how he rides. */
export type PeacockTail = "fan" | "half" | "train";

/** How far round to either side of straight up a fan reaches, how many feathers it has, always as far apart, and how many of its outermost on each side have no eye of the inner row between them. */
const FANS = {
  fan: { reach: 1.72, feathers: 13, bare: 2 },
  half: { reach: 0.5733, feathers: 5, bare: 0 },
} as const;

/** The eye of a peacock's feather, facing along `n`: gold, with blue in it, and ink in that. */
function featherEye(p: THREE.Vector3, r: Vec3, n: THREE.Vector3, size: number): THREE.BufferGeometry[] {
  const c = FRIENDS.peacock;
  const oval = (radius: number, high: number, forward: number, color: string) => {
    const q = p.clone().addScaledVector(n, forward);
    return part(disc(radius, 10), color, { p: [q.x, q.y, q.z], r, s: [1, 1, high] });
  };
  return [oval(size, 1.25, 0.008, c.eyeGold), oval(size * 0.7, 1.15, 0.018, c.eyeBlue), oval(size * 0.4, 1.05, 0.028, c.eyeInk)];
}

function peacockFan({ reach, feathers, bare }: (typeof FANS)[keyof typeof FANS]): THREE.BufferGeometry[] {
  const c = FRIENDS.peacock;
  const foot = new THREE.Vector3(0, 0.55, -0.3);
  const lean = -0.18;
  /** A place on the fan: `a` turns from straight up towards +x, `out` is how far from its foot. */
  const place = (a: number, out: number, forward = 0) => {
    const up = Math.cos(a) * out;
    // The fan leans back a little, and curls forward at its rim like a shell.
    return new THREE.Vector3(foot.x + Math.sin(a) * out, foot.y + up * Math.cos(lean), foot.z + up * Math.sin(lean) - 0.16 * Math.sin((out / 1.5) * Math.PI * 0.6) + forward);
  };
  const rim = (k: number) => -reach + (2 * reach * k) / (feathers - 1);
  const across = (feathers - 1) * 4;
  const row = (out: number, scallop: number) =>
    Array.from({ length: across + 1 }, (_, i) => {
      const a = -reach + (2 * reach * i) / across;
      return place(a, out + scallop * Math.abs(Math.cos((i * Math.PI) / 4))).toArray() as Vec3;
    });
  const forward = new THREE.Vector3(0, Math.sin(-lean), Math.cos(lean));
  // The eyes lie on the fan: each is turned to stand along its own feather.
  const eyeAt = (a: number, out: number, size: number) => {
    const turn = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, forward).premultiply(new THREE.Quaternion().setFromAxisAngle(forward, -a)));
    // A little in front of the fan, which curls: nothing of an eye shows from behind.
    return featherEye(place(a, out, 0.028), [turn.x, turn.y, turn.z], forward, size);
  };
  return [
    paint(sheet([row(0.08, 0), row(0.55, 0), row(0.98, 0)], "each"), c.fanShade),
    paint(sheet([row(0.98, 0), row(1.22, 0.02), row(1.38, 0.09)], "each"), c.fan),
    ...Array.from({ length: feathers }, (_, k) => paint(rod(place(rim(k), 0.2, 0.012).toArray() as Vec3, place(rim(k), 1.12, 0.012).toArray() as Vec3, 0.011, 4), c.rib)),
    ...Array.from({ length: feathers }, (_, k) => eyeAt(rim(k), 1.26, 0.105)).flat(),
    ...Array.from({ length: feathers - 1 - 2 * bare }, (_, k) => eyeAt(rim(k + bare) + reach / (feathers - 1), 0.86, 0.082)).flat(),
  ];
}

function peacockTrain(): THREE.BufferGeometry[] {
  const c = FRIENDS.peacock;
  const line: Vec3[] = [
    [0, 0.68, -0.28],
    [0, 0.62, -0.6],
    [0, 0.42, -0.95],
    [0, 0.24, -1.3],
  ];
  const wide = [0.12, 0.2, 0.26, 0.2];
  const rows = line.map((p, i) => [-1, -0.5, 0, 0.5, 1].map((k) => [k * wide[i], p[1] - Math.abs(k) * 0.07, p[2] - (1 - Math.abs(k)) * (i === 3 ? 0.1 : 0)] as Vec3));
  const up = new THREE.Vector3(0, 0.86, -0.5).normalize();
  const flat = turnTo(up, UP);
  const spots: readonly (readonly [number, number, number, number])[] = [
    [0, 0.6, -0.62, 0.06],
    [-0.1, 0.5, -0.8, 0.065],
    [0.1, 0.5, -0.8, 0.065],
    [0, 0.415, -0.98, 0.07],
    [-0.12, 0.3, -1.14, 0.07],
    [0.12, 0.3, -1.14, 0.07],
    [0, 0.24, -1.31, 0.075],
  ];
  return [
    paint(sheet(rows, "each"), c.fan),
    paint(tube([{ p: [0, 0.66, -0.2], r: 0.13 }, { p: [0, 0.62, -0.5], r: 0.1 }, { p: [0, 0.42, -0.9], r: 0.05 }], 8, 3), c.fanShade),
    ...spots.flatMap(([x, y, z, size]) => featherEye(new THREE.Vector3(x, y + 0.012, z), flat, up, size)),
  ];
}

export function buildPeacock(tail: PeacockTail = "fan"): FriendModel {
  const c = FRIENDS.peacock;
  const trunk: Egg = { centre: [0, 0.68, 0], radii: [0.34, 0.38, 0.37] };
  const head: Egg = { centre: [0, 1.5, 0.12], radii: [0.24, 0.225, 0.245] };
  const eyeY = 1.54;
  const eyeX = 0.125;
  const neck: TubeJoint[] = [
    { p: [0, 0.82, 0.12], r: 0.25 },
    { p: [0, 1.08, 0.16], r: 0.165 },
    { p: [0, 1.36, 0.1], r: 0.15 },
  ];
  const crest = [-2, -1, 0, 1, 2].flatMap((i) => {
    const from: Vec3 = [i * 0.018, 1.7, 0.06];
    const to: Vec3 = [i * 0.085, 1.94 - Math.abs(i) * 0.03, 0.0];
    return [paint(rod(from, to, 0.011, 5), c.crest), drop(c.crestTip, { p: to, s: [0.034, 0.044, 0.026] })];
  });
  const bowAt: Vec3 = [0, 1.0, 0.335];
  return friend({
    body: [
      ...(tail === "train" ? peacockTrain() : peacockFan(FANS[tail])),
      paintGradient(egg(trunk), c.shade, c.body),
      ...BOTH.flatMap((side) => [
        part(cylinder(0.032, 0.034, 0.34, 7), c.feet, { p: [side * 0.13, 0.2, 0] }),
        ...[-1, 0, 1].map((toe) => part(capsule(0.024, 0.12, 5, 1), c.feet, { p: [side * 0.13 + toe * 0.065, 0.024, 0.075], r: [Math.PI / 2, 0, -toe * 0.5] })),
        part(ball(0.04, 1), c.feet, { p: [side * 0.13, 0.038, 0] }),
      ]),
      paintGradient(tube(neck, 12, 3), c.shade, c.body),
      part(egg(head), c.body),
      // White above and below each eye, as if he had been painted.
      ...BOTH.flatMap((side) => [
        onSkin(head, side * 0.128, eyeY + 0.07, 0.055, c.face, [1.2, 0.42], side * -0.2),
        onSkin(head, side * 0.13, eyeY - 0.066, 0.055, c.face, [1.25, 0.45], side * 0.2),
      ]),
      ...cheeks(head, 0.175, 1.43, c.cheek, 0.036),
      part(cone(0.062, 0.2, 9), c.beak, { p: [0, 1.475, 0.43], r: [Math.PI / 2 + 0.12, 0, 0], s: [1, 1, 0.85] }),
      ...crest,
      // A poet's bow, soft and rather large.
      part(ball(0.052, 1), c.bow, { p: bowAt }),
      ...BOTH.flatMap((side) => [
        part(ball(1, 1), c.bow, { p: [side * 0.135, bowAt[1] + 0.03, bowAt[2] - 0.01], r: [0, side * 0.25, side * 0.3], s: [0.125, 0.082, 0.045] }),
        part(box(0.07, 0.2, 0.022), c.bow, { p: [side * 0.06, bowAt[1] - 0.13, bowAt[2] + 0.005], r: [0.05, 0, side * 0.3] }),
      ]),
      // A quill behind his ear.
      drop(c.quill, { p: [0.265, 1.68, -0.02], r: [-0.6, 0, -0.2], s: [0.022, 0.19, 0.055] }),
      part(cone(0.017, 0.09, 6), c.nib, { p: [0.228, 1.49, 0.115], r: [Math.PI - 0.6, 0, -0.2] }),
    ],
    eyes: eyePair(eyeX, skinZ(head, eyeX, eyeY) - 0.01, 0.047),
    eyeY,
    arm: [
      part(ball(1, 2), c.wing, { p: [0, -0.17, -0.06], r: [0.2, 0, 0], s: [0.06, 0.24, 0.2] }),
      ...[0, 1, 2].map((i) => drop(c.wingTip, { p: [-0.008, -0.32 - i * 0.02, -0.02 - i * 0.075], r: [0.5, 0, 0], s: [0.04, 0.13, 0.05] })),
    ],
    shoulder: [0.31, 0.92, 0.04],
    radius: 0.6,
    armRest: 0.1,
  });
}

// ---------------------------------------------------------------------------
// Walter the Wolf: blue-grey and shaggy, the kindest teller of stories, with
// half-moon glasses, a long warm scarf, and his storybook on a strap
// ---------------------------------------------------------------------------

export function buildWolf(): FriendModel {
  const c = FRIENDS.wolf;
  const trunk: Egg = { centre: [0, 0.62, 0], radii: [0.42, 0.56, 0.39] };
  const head: Egg = { centre: [0, 1.42, 0.05], radii: [0.38, 0.35, 0.36] };
  const eyeY = 1.52;
  const eyeX = 0.15;
  const glassY = 1.425;
  const glassZ = 0.45;
  // His tail: up and out to one side from behind him, so that it shows from in front.
  const tail: TubeJoint[] = [
    { p: [0.1, 0.34, -0.3], r: 0.08 },
    { p: [0.36, 0.3, -0.52], r: 0.16 },
    { p: [0.62, 0.48, -0.55], r: 0.185 },
    { p: [0.74, 0.74, -0.5], r: 0.14 },
    { p: [0.76, 0.95, -0.44], r: 0.045 },
  ];
  /** An ear: broad at its foot, and its tip as round as a fingertip. */
  const ear = (side: number): THREE.BufferGeometry[] => {
    const turn: Vec3 = [-0.05, 0, side * -0.24];
    const from = (up: number, forward: number): Vec3 => [side * (0.215 + up * 0.235), 1.66 + up * 0.97, 0.01 + forward];
    return [
      part(cylinder(0.034, 0.155, 0.32, 9), c.fur, { p: from(0.13, 0), r: turn, s: [1, 1, 0.55] }),
      part(ball(0.036, 1), c.fur, { p: from(0.29, 0), s: [1, 1, 0.7] }),
      part(cylinder(0.014, 0.095, 0.24, 8), c.earInside, { p: from(0.115, 0.055), r: [-0.2, 0, turn[2]], s: [1, 1, 0.36] }),
    ];
  };
  // Shaggy tufts at his cheeks, and down his pale chest.
  const tuft = (x: number, y: number, z: number, turn: number, long: number, color: string) => drop(color, { p: [x, y, z], r: [0.15, 0, turn], s: [0.075, long, 0.065] });
  return friend({
    body: [
      paintGradient(egg(trunk), c.shade, c.fur),
      patch(trunk, [0, -0.05], 0.25, 0.44, c.pale, { proud: 0.012, sides: 14, rings: 3 }),
      ...BOTH.flatMap((side) => paw(side, 0.21, c.fur, c.pale)),
      // A great bushy tail, held up and out to one side, pale at its tip.
      limb(tail.slice(0, 4), c.shade, c.fur, 10, 3),
      paint(tube([{ p: [0.715, 0.67, -0.515], r: 0.155 }, tail[3], { p: [0.765, 0.88, -0.46], r: 0.09 }, tail[4]], 10, 2), c.pale),
      paintGradient(egg(head), c.shade, c.fur),
      ...BOTH.flatMap((side) => [
        tuft(side * 0.34, 1.36, 0.08, side * 0.75, 0.19, c.pale),
        tuft(side * 0.35, 1.27, 0.06, side * 0.45, 0.17, c.pale),
        tuft(side * 0.38, 1.46, 0.03, side * 1.05, 0.15, c.fur),
        // Pale brows, set kindly.
        onSkin(head, side * 0.15, eyeY + 0.1, 0.055, c.pale, [1.15, 0.5], side * -0.22),
      ]),
      // A long soft muzzle, grey along the top and pale below, with a smile right round it.
      paint(tube([{ p: [0, 1.33, 0.25], r: 0.18 }, { p: [0, 1.305, 0.46], r: 0.13 }, { p: [0, 1.305, 0.6], r: 0.095 }], 12, 3), c.pale),
      part(ball(0.095, 1), c.pale, { p: [0, 1.305, 0.6] }),
      paint(tube([{ p: [0, 1.45, 0.3], r: 0.085 }, { p: [0, 1.385, 0.46], r: 0.075 }, { p: [0, 1.36, 0.6], r: 0.055 }], 9, 3), c.fur),
      part(ball(0.058, 1), c.nose, { p: [0, 1.365, 0.675], s: [1.2, 0.85, 0.8] }),
      part(torus(0.085, 0.012, 11, 3, Math.PI), c.smile, { p: [0, 1.285, 0.605], r: [0.95, 0, Math.PI], s: [1.05, 1.1, 1] }),
      ...cheeks(head, 0.26, 1.35, c.cheek, 0.046),
      ...BOTH.flatMap(ear),
      // Half-moon glasses, low down, so that he looks over them.
      ...BOTH.flatMap((side) => [
        part(torus(0.07, 0.011, 10, 4, Math.PI), c.rims, { p: [side * 0.135, glassY, glassZ], r: [0, side * 0.2, Math.PI] }),
        paint(rod([side * 0.066, glassY, glassZ + side * side * 0.012], [side * 0.204, glassY, glassZ - 0.014], 0.011, 5), c.rims),
      ]),
      paint(rod([-0.066, glassY + 0.004, glassZ + 0.012], [0.066, glassY + 0.004, glassZ + 0.012], 0.01, 5), c.rims),
      // His scarf, wound round once, with two long ends.
      part(torus(0.3, 0.085, 18, 6), c.scarf, { p: [0, 1.06, 0.02], r: [Math.PI / 2 + 0.08, 0, 0] }),
      part(softBox(0.15, 0.42, 0.05, 0.022, 1), c.scarf, { p: [0.13, 0.82, 0.41], r: [0.0, 0.12, 0.09] }),
      part(softBox(0.14, 0.3, 0.05, 0.022, 1), c.scarf, { p: [0.0, 0.88, 0.4], r: [-0.06, 0, -0.16] }),
      ...[0.71, 0.65].map((y) => part(box(0.155, 0.03, 0.056), c.scarfBand, { p: [0.13 + (0.82 - y) * 0.09, y, 0.41], r: [0, 0.12, 0.09] })),
      // His storybook hangs at his side: green covers, gold corners and a strap over his shoulder.
      band(trunk, 0.75, 0.05, 0.022, c.strap, 0.1),
      part(box(0.032, 0.36, 0.29), c.book, { p: [-0.425, 0.42, 0.13], r: [0, -0.12, 0.05] }),
      part(box(0.032, 0.36, 0.29), c.book, { p: [-0.525, 0.415, 0.143], r: [0, -0.12, 0.05] }),
      part(box(0.09, 0.36, 0.03), c.book, { p: [-0.495, 0.417, 0.005], r: [0, -0.12, 0.05] }),
      part(box(0.076, 0.33, 0.25), c.pages, { p: [-0.475, 0.417, 0.142], r: [0, -0.12, 0.05] }),
      part(extrude(heartShape(0.075), 0.01, 0.004, 4), c.bookTrim, { p: [-0.547, 0.43, 0.15], r: [0, -Math.PI / 2 - 0.12, 0] }),
    ],
    eyes: eyePair(eyeX, skinZ(head, eyeX, eyeY) - 0.012, 0.052),
    eyeY,
    arm: softArm(c.fur, c.shade, c.pale),
    shoulder: [0.39, 0.96, 0.03],
    radius: 0.7,
    armRest: 0.26,
  });
}

// ---------------------------------------------------------------------------
// Pandora the Panda: round, black and white, in a librarian's apron with
// books in its pocket and a pencil behind her ear
// ---------------------------------------------------------------------------

export function buildPanda(c: ColoursOf<"panda"> = FRIENDS.panda): FriendModel {
  const trunk: Egg = { centre: [0, 0.6, 0], radii: [0.48, 0.57, 0.43] };
  const head: Egg = { centre: [0, 1.4, 0.04], radii: [0.47, 0.4, 0.41] };
  const eyeY = 1.43;
  const eyeX = 0.165;
  const eyeZ = skinZ(head, eyeX, eyeY);
  const bookAt = (i: number) => (i - 1) * 0.15;
  return friend({
    body: [
      paintGradient(egg(trunk), c.shade, c.white),
      // Black over her shoulders and down her legs.
      cloth(trunk, 0.8, 1.06, 0, Math.PI * 2, 0.012, c.black, 26, 4),
      ...BOTH.flatMap((side) => [
        part(ball(0.2, 2), c.black, { p: [side * 0.25, 0.14, 0.14], s: [1, 0.72, 1.4] }),
        part(ball(0.1, 1), c.shade, { p: [side * 0.25, 0.14, 0.395], s: [1, 0.95, 0.35] }),
      ]),
      part(ball(0.09, 1), c.white, { p: [0, 0.4, -0.43] }),
      paintGradient(egg(head), c.shade, c.white),
      ...BOTH.flatMap((side) => [
        part(ball(0.145, 2), c.black, { p: [side * 0.34, 1.745, -0.01], s: [1, 1, 0.6] }),
        // A soft dark patch round each eye, drooping outwards.
        onSkin(head, side * (eyeX + 0.018), eyeY - 0.02, 0.135, c.black, [0.86, 1.12], side * 0.5),
      ]),
      part(ball(1, 2), c.white, { p: [0, 1.265, 0.36], s: [0.17, 0.115, 0.12] }),
      part(ball(0.05, 1), c.nose, { p: [0, 1.32, 0.468], s: [1.35, 0.85, 0.8] }),
      part(torus(0.045, 0.011, 9, 4, Math.PI), c.mouth, { p: [0, 1.255, 0.476], r: [0.1, 0, Math.PI] }),
      ...cheeks(head, 0.31, 1.29, c.cheek, 0.058),
      // Her apron, tied at the neck and behind, and its deep pocket with three books in it.
      cloth(trunk, 0.2, 0.92, -0.72, 0.72, 0.035, c.apron, 10, 6),
      ...BOTH.map((side) => paint(tube([{ p: [side * 0.25, 0.9, 0.31], r: 0.022 }, { p: [side * 0.27, 1.04, 0.2], r: 0.022 }, { p: [side * 0.2, 1.1, 0.05], r: 0.022 }], 5, 3), c.apron)),
      band(trunk, 0, 0.045, 0.03, c.pocket, 0.02),
      cloth(trunk, 0.27, 0.57, -0.58, 0.58, 0.1, c.pocket, 10, 3),
      ...c.books.flatMap((color, i) => {
        const x = bookAt(i);
        const z = skinZ(trunk, x, 0.6) + 0.06;
        const turn = x * 1.3;
        const lean = (i - 1) * -0.09;
        return [
          part(box(0.12, 0.28, 0.05), color, { p: [x, 0.62 + i * 0.016, z], r: [0, turn, lean] }),
          part(box(0.1, 0.012, 0.034), c.page, { p: [x - lean * 0.14, 0.761 + i * 0.016, z], r: [0, turn, lean] }),
        ];
      }),
      // A pencil behind one ear.
      part(cylinder(0.02, 0.02, 0.3, 6), c.pencil, { p: [0.455, 1.55, 0.06], r: [Math.PI / 2 - 0.3, 0, 0] }),
      part(cone(0.02, 0.055, 6), c.lead, { p: [0.455, 1.602, 0.23], r: [Math.PI / 2 - 0.3, 0, 0] }),
    ],
    // Her eyes have a pale rim, or they would be lost in the dark round them; it shuts as they do.
    eyes: merge([
      ...BOTH.map((side) => part(ball(0.063, 1), c.eyeRim, { p: [side * eyeX, 0, eyeZ - 0.004], s: [1, 1.12, 0.42] })),
      eyePair(eyeX, eyeZ + 0.007, 0.053),
    ]),
    eyeY,
    arm: [paintGradient(at(capsule(0.115, 0.28, 9, 3), { p: [0, -0.22, 0] }), c.blackShade, c.black), part(ball(0.13, 1), c.black, { p: [0, -0.43, 0.02] })],
    shoulder: [0.42, 0.92, 0.03],
    radius: 0.72,
    armRest: 0.24,
  });
}

// ---------------------------------------------------------------------------
// The dragonets
// ---------------------------------------------------------------------------

/** A dragonet: Esme in little, all in one piece, with two horn buds, two small wings and a leaf at the end of its tail. */
export function buildDragonet(): THREE.BufferGeometry {
  const c = FRIENDS.dragonet;
  const trunk: Egg = { centre: [0, 0.225, -0.02], radii: [0.16, 0.19, 0.16] };
  const head: Egg = { centre: [0, 0.47, 0.05], radii: [0.165, 0.145, 0.155] };
  const snout: Egg = { centre: [0, 0.425, 0.18], radii: [0.1, 0.07, 0.085] };
  const eyeX = 0.07;
  const eyeY = 0.5;
  return merge([
    paintGradient(egg(trunk, 2), c.shade, c.skin),
    patch(trunk, [0, -0.1], 0.1, 0.145, c.belly, { proud: 0.008, sides: 12, rings: 3 }),
    ...BOTH.map((side) => drop(c.skin, { p: [side * 0.085, 0.036, 0.06], r: [Math.PI / 2, 0, 0], s: [0.062, 0.088, 0.037] })),
    limb([{ p: [0, 0.14, -0.12], r: 0.08 }, { p: [0, 0.07, -0.27], r: 0.05 }, { p: [0, 0.15, -0.37], r: 0.026 }], c.shade, c.skin, 7, 2),
    part(extrude(heartShape(0.068), 0.016, 0.01, 2), c.leaf, { p: [0, 0.21, -0.385], r: [0.25, 0, Math.PI] }),
    ...BOTH.flatMap((side) => dragonWing(side, [0.06, 0.33, -0.15], [[0.17, 0.54, -0.2], [0.33, 0.45, -0.24], [0.24, 0.29, -0.22]], c.wing, c.wing, 0.014)),
    paintGradient(egg(head, 2), c.shade, c.skin),
    part(egg(snout, 1), c.skin),
    smile(snout, 0.412, 0.034, c.mouth, 0.4),
    ...BOTH.flatMap((side) => [
      onSkin(snout, side * 0.034, 0.455, 0.013, c.nostril, [1, 0.8]),
      drop(c.horn, { p: [side * 0.08, 0.605, 0.01], r: [-0.2, 0, side * -0.3], s: [0.031, 0.056, 0.031] }),
      part(ball(0.028, 1), EYE, { p: [side * eyeX, eyeY, skinZ(head, eyeX, eyeY) - 0.004], s: [1, 1.15, 0.7] }),
      part(ball(0.009, 0), "#ffffff", { p: [side * eyeX + 0.009, eyeY + 0.013, skinZ(head, eyeX, eyeY) + 0.016] }),
      onSkin(head, side * 0.12, 0.435, 0.027, c.cheek),
    ]),
    ...[
      [0.61, -0.02, 0.034, 0.1],
      [0.545, -0.1, 0.036, 0.8],
      [0.34, -0.18, 0.036, 0.8],
      [0.2, -0.2, 0.034, 0.7],
    ].map(([y, z, size, lean]) => plate(y, z, size, lean, c.spine)),
  ]);
}

/** Every friend of Storybook Castle, by the animal they are (`friendParts` adds these to the friends of the other worlds). */
export const CASTLE_FRIENDS_BY_ANIMAL = {
  dragon: buildDragon,
  lion: buildLion,
  tiger: buildTiger,
  swan: buildSwan,
  peacock: () => buildPeacock(),
  wolf: buildWolf,
  panda: buildPanda,
} as const;
