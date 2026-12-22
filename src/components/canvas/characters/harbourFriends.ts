/**
 * The friends of Puffin Harbour as painted geometries: Marnie the puffin,
 * Gulliver the albatross, Sylvie the heron, Lottie the lobster, Winnie the
 * manatee, Hector the seal and Flora the flamingo, and Marnie's pufflings.
 * They are made the way every friend is (see `friendParts`): facing +z, feet
 * on the origin, with their eyes and their wings or arms kept separate.
 */
import * as THREE from "three";
import { at, ball, capsule, cone, cylinder, dome, merge, paint, paintGradient, part, sheet, softBox, torus, tube, turnTo, type TubeJoint, type Vec3 } from "../lib/geometry";
import { FRIENDS, MILO } from "../lib/palette";
import type { FriendModel } from "./friendParts";

const EYE = MILO.eye;
const FORWARD = new THREE.Vector3(0, 0, 1);

// ---------------------------------------------------------------------------
// Building blocks
// ---------------------------------------------------------------------------

/** A ball stretched its own way in each direction: a body or a head. */
interface Egg {
  centre: Vec3;
  radii: Vec3;
}

const egg = ({ centre, radii }: Egg, detail: number) => at(ball(1, detail), { p: centre, s: radii });

/** How far forward the skin of an egg is at (x, y). */
function skinZ({ centre, radii }: Egg, x: number, y: number): number {
  const inside = 1 - ((x - centre[0]) / radii[0]) ** 2 - ((y - centre[1]) / radii[1]) ** 2;
  return centre[2] + radii[2] * Math.sqrt(Math.max(0, inside));
}

/** Something small lying on the front of an egg at (x, y), facing the way its skin does there. */
function onSkin(of: Egg, x: number, y: number, size: number, color: string, s: Vec3 = [1, 0.7, 0.3]): THREE.BufferGeometry {
  const p = new THREE.Vector3(x, y, skinZ(of, x, y));
  const { centre, radii } = of;
  const n = new THREE.Vector3((p.x - centre[0]) / radii[0] ** 2, (p.y - centre[1]) / radii[1] ** 2, (p.z - centre[2]) / radii[2] ** 2).normalize();
  return part(ball(size, 1), color, { p: [p.x, p.y, p.z], r: turnTo(n, FORWARD), s });
}

const cheeks = (of: Egg, x: number, y: number, color: string, size = 0.05) => [-1, 1].map((side) => onSkin(of, side * x, y, size, color));

/** Two dark eyes with a spark of light in each. */
function eyePair(spread: number, forward: number, radius: number): THREE.BufferGeometry {
  const shine = radius * 0.36;
  return merge(
    [-1, 1].flatMap((side) => [
      part(ball(radius, 2), EYE, { p: [side * spread, 0, forward], s: [1, 1.15, 0.55] }),
      part(ball(shine, 1), "#ffffff", { p: [side * spread + radius * 0.3, radius * 0.45, forward + radius * 0.45] }),
    ]),
  );
}

/** Two eyes on the front of a head, just proud of it. */
const eyesOn = (head: Egg, x: number, y: number, radius: number) => eyePair(x, skinZ(head, x, y) - 0.012, radius);

function topOf(body: THREE.BufferGeometry): number {
  body.computeBoundingBox();
  return body.boundingBox!.max.y;
}

/** A friend put together from their parts. */
function friend(body: THREE.BufferGeometry, eyes: THREE.BufferGeometry, eyeY: number, arm: THREE.BufferGeometry, shoulder: Vec3, radius: number, armRest = 0.14): FriendModel {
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

/** A webbed foot: flat, with three toes out in front. */
function webbedFoot(side: number, x: number, z: number, color: string, size = 1): THREE.BufferGeometry[] {
  return [
    part(ball(1, 1), color, { p: [side * x, 0.028 * size, z], s: [0.1 * size, 0.028 * size, 0.13 * size] }),
    ...[-1, 0, 1].map((toe) => part(ball(1, 1), color, { p: [side * x + toe * 0.065 * size, 0.026 * size, z + (0.11 - Math.abs(toe) * 0.02) * size], s: [0.035 * size, 0.026 * size, 0.065 * size] })),
  ];
}

/** The peak of a cap: half a ring of cloth standing out over the eyes. */
function peak(width: number, out: number, y: number, z: number, dip: number): THREE.BufferGeometry {
  const rows: Vec3[][] = [[], []];
  for (let k = 0; k <= 12; k++) {
    const a = -Math.PI / 2 + (Math.PI * k) / 12;
    rows[0].push([Math.sin(a) * width, y, z + Math.cos(a) * width]);
    rows[1].push([Math.sin(a) * width * 1.06, y - dip, z + Math.cos(a) * (width + out)]);
  }
  return sheet(rows, "each");
}

// ---------------------------------------------------------------------------
// Marnie the Puffin: slate and white, with a tall bright beak striped yellow,
// orange feet, and a knitted shawl round her shoulders
// ---------------------------------------------------------------------------

/** A puffin's beak, tall and thin: three slices, each a colour of its own, tapering to the tip. */
function puffinBeak(y: number, z: number, size: number, colors: readonly [string, string, string]): THREE.BufferGeometry[] {
  const slice = (from: number, to: number, color: string) => {
    const high = (along: number) => 0.15 * (1 - 0.86 * along * along);
    const wide = (along: number) => 0.075 * (1 - 0.75 * along);
    const joints = [from, (from + to) / 2, to].map((along) => ({ along, h: high(along), w: wide(along) }));
    // Each slice is a short stretch of a flattened tube.
    return joints.slice(0, 2).map((a, i) => {
      const b = joints[i + 1];
      const length = (b.along - a.along) * 0.3;
      return part(cylinder(1, a.h / b.h, 1, 12), color, {
        p: [0, y - 0.03 * ((a.along + b.along) / 2) * size, z + ((a.along + b.along) / 2) * 0.3 * size],
        r: [Math.PI / 2, 0, 0],
        s: [((a.w + b.w) / 2) * size, (length + 0.004) * size, b.h * size],
      });
    });
  };
  return [...slice(0, 0.3, colors[0]), ...slice(0.3, 0.42, colors[1]), ...slice(0.42, 0.98, colors[2])];
}

export function buildPuffin(): FriendModel {
  const c = FRIENDS.puffin;
  const trunk: Egg = { centre: [0, 0.6, -0.04], radii: [0.4, 0.52, 0.38] };
  const head: Egg = { centre: [0, 1.24, 0.02], radii: [0.32, 0.3, 0.31] };
  const eyeY = 1.31;
  const eyeX = 0.15;
  const shoulder: Vec3 = [0.36, 0.86, -0.02];
  const face = [-1, 1].map((side) => part(ball(1, 3), c.face, { p: [side * 0.12, 1.25, 0.125], s: [0.19, 0.2, 0.2] }));
  const body = merge([
    paintGradient(egg(trunk, 3), c.shade, c.coat),
    part(ball(1, 3), c.belly, { p: [0, 0.54, 0.1], s: [0.31, 0.43, 0.29] }),
    ...[-1, 1].flatMap((side) => [part(cylinder(0.04, 0.045, 0.12, 8), c.feet, { p: [side * 0.15, 0.09, 0.02] }), ...webbedFoot(side, 0.16, 0.1, c.feet)]),
    // A stub of a tail.
    part(cone(0.12, 0.2, 8), c.shade, { p: [0, 0.3, -0.4], r: [-1.9, 0, 0], s: [1, 1, 0.45] }),
    paintGradient(egg(head, 3), c.shade, c.coat),
    ...face,
    ...puffinBeak(1.2, 0.29, 1, [c.slate, c.band, c.beak]),
    // The yellow rose at each corner of her beak, and pink cheeks.
    ...[-1, 1].map((side) => part(ball(0.035, 1), c.band, { p: [side * 0.085, 1.15, 0.3] })),
    ...[-1, 1].map((side) => part(ball(0.05, 1), c.cheek, { p: [side * 0.225, 1.17, 0.245], r: [0, side * 0.8, 0], s: [1, 0.7, 0.3] })),
    // A knitted shawl round her shoulders, knotted in front, with a fringe.
    part(torus(0.31, 0.085, 22, 8), c.shawl, { p: [0, 0.97, -0.02], r: [Math.PI / 2 + 0.12, 0, 0], s: [1, 0.98, 1.1] }),
    part(ball(0.075, 1), c.shawl, { p: [0, 0.9, 0.36] }),
    ...[-1, 1].flatMap((side) => [
      part(softBox(0.1, 0.2, 0.04, 0.018, 1), c.shawl, { p: [side * 0.07, 0.77, 0.38], r: [0.12, 0, side * 0.3] }),
      ...[-1, 0, 1].map((i) => part(capsule(0.012, 0.03, 5, 2), c.fringe, { p: [side * 0.1 + i * 0.032, 0.655 + side * i * 0.01, 0.39], r: [0.12, 0, side * 0.3] })),
    ]),
  ]);
  const arm = merge([paintGradient(at(ball(0.17, 2), { p: [0, -0.24, -0.02], s: [0.36, 1.6, 1] }), c.shade, c.coat)]);
  // Her eyes sit on the white of her face.
  const forward = Math.max(...face.map((white) => frontAt(white, eyeX, eyeY)));
  return friend(body, eyePair(eyeX, forward - 0.012, 0.055), eyeY, arm, shoulder, 0.55);
}

/** How far forward a small model reaches near (x, y). */
function frontAt(geometry: THREE.BufferGeometry, x: number, y: number): number {
  const ray = new THREE.Raycaster(new THREE.Vector3(x, y, 5), new THREE.Vector3(0, 0, -1));
  const hit = ray.intersectObject(new THREE.Mesh(geometry))[0];
  return hit ? hit.point.z : -Infinity;
}

// ---------------------------------------------------------------------------
// Gulliver the Albatross: a great white bird with slate wings that reach
// nearly to the ground, a long pink beak hooked at its tip, and a captain's cap
// ---------------------------------------------------------------------------

export function buildAlbatross(): FriendModel {
  const c = FRIENDS.albatross;
  const trunk: Egg = { centre: [0, 0.72, -0.06], radii: [0.44, 0.56, 0.44] };
  const head: Egg = { centre: [0, 1.58, 0.05], radii: [0.29, 0.28, 0.31] };
  const eyeY = 1.63;
  const eyeX = 0.14;
  const shoulder: Vec3 = [0.38, 1.1, -0.04];
  const bill: TubeJoint[] = [
    { p: [0, 1.54, 0.28], r: 0.075 },
    { p: [0, 1.52, 0.42], r: 0.06 },
    { p: [0, 1.5, 0.56], r: 0.05 },
  ];
  const hook: TubeJoint[] = [
    { p: [0, 1.5, 0.55], r: 0.052 },
    { p: [0, 1.48, 0.62], r: 0.045 },
    { p: [0, 1.42, 0.645], r: 0.018 },
  ];
  const body = merge([
    paintGradient(egg(trunk, 3), c.shade, c.body),
    ...[-1, 1].flatMap((side) => [part(cylinder(0.045, 0.05, 0.22, 8), c.feet, { p: [side * 0.17, 0.13, 0] }), ...webbedFoot(side, 0.18, 0.09, c.feet, 1.2)]),
    part(cone(0.16, 0.24, 8), c.wing, { p: [0, 0.42, -0.54], r: [-2, 0, 0], s: [1, 1, 0.4] }),
    part(
      tube(
        [
          { p: [0, 1.05, -0.03], r: 0.25 },
          { p: [0, 1.32, 0.01], r: 0.19 },
          { p: [0, 1.5, 0.03], r: 0.2 },
        ],
        12,
        3,
      ),
      c.body,
    ),
    paintGradient(egg(head, 3), c.shade, c.body),
    ...cheeks(head, 0.2, 1.52, c.cheek),
    part(tube(bill, 10, 3), c.beak),
    part(tube(hook, 8, 3), c.beakTip),
    // A captain's cap: a white crown, a navy band with a gold badge, and a navy peak.
    part(cylinder(0.27, 0.27, 0.1, 22), c.capBand, { p: [0, 1.8, 0.03], s: [1, 1, 1.05] }),
    part(ball(1, 2), c.cap, { p: [0, 1.88, 0.03], s: [0.33, 0.1, 0.34] }),
    paint(peak(0.25, 0.14, 1.77, 0.03, 0.03), c.capBand),
    part(ball(0.045, 1), c.badge, { p: [0, 1.81, 0.315], s: [1, 1, 0.4] }),
  ]);
  const feather = (i: number) => part(ball(0.1, 1), c.wingTip, { p: [-0.02, -0.74 - 0.05 * (1 - Math.abs(i)), -0.05 + 0.075 * i], r: [i * 0.22, 0, 0], s: [0.3, 1.7, 0.55] });
  const arm = merge([part(ball(0.2, 2), c.wing, { p: [-0.02, -0.36, -0.04], s: [0.38, 2, 1.1] }), feather(-1), feather(0), feather(1)]);
  return friend(body, eyesOn(head, eyeX, eyeY, 0.055), eyeY, arm, shoulder, 0.62, 0.12);
}

// ---------------------------------------------------------------------------
// Sylvie the Heron: tall and grey-blue on long thin legs, with a curved neck,
// a long yellow beak, a dark crest, purple spectacles and a satchel of charts
// ---------------------------------------------------------------------------

/** Round spectacles in front of a pair of eyes, with a bridge between them. */
function spectacles(x: number, y: number, z: number, size: number, color: string): THREE.BufferGeometry[] {
  return [
    ...[-1, 1].map((side) => part(torus(size, 0.013, 18, 5), color, { p: [side * x, y, z], r: [0, side * 0.12, 0] })),
    part(capsule(0.011, Math.max(0.01, (x - size) * 2), 5, 2), color, { p: [0, y + 0.01, z + 0.01], r: [0, 0, Math.PI / 2] }),
  ];
}

export function buildHeron(): FriendModel {
  const c = FRIENDS.heron;
  const trunk: Egg = { centre: [0, 1.1, -0.1], radii: [0.34, 0.36, 0.44] };
  const head: Egg = { centre: [0, 2.08, 0.1], radii: [0.24, 0.22, 0.26] };
  const eyeY = 2.12;
  const eyeX = 0.115;
  const shoulder: Vec3 = [0.3, 1.24, -0.04];
  const neck: TubeJoint[] = [
    { p: [0, 1.22, 0.16], r: 0.15 },
    { p: [0, 1.45, 0.24], r: 0.1 },
    { p: [0, 1.7, 0.1], r: 0.09 },
    { p: [0, 1.95, 0.06], r: 0.11 },
  ];
  const body = merge([
    ...[-1, 1].flatMap((side) => [
      part(cylinder(0.03, 0.032, 0.8, 7), c.legs, { p: [side * 0.13, 0.42, -0.02] }),
      part(ball(0.045, 1), c.legs, { p: [side * 0.13, 0.46, -0.02] }),
      ...[-1, 0, 1].map((toe) => part(capsule(0.02, 0.13, 5, 2), c.legs, { p: [side * 0.13 + toe * 0.06, 0.02, 0.07], r: [Math.PI / 2, 0, -toe * 0.5] })),
    ]),
    paintGradient(egg(trunk, 3), c.shade, c.body),
    part(cone(0.14, 0.3, 8), c.shade, { p: [0, 0.98, -0.56], r: [-1.85, 0, 0], s: [1, 1, 0.45] }),
    part(tube(neck, 12, 4), c.neck),
    // Dark streaks down the front of her neck.
    ...[0, 1, 2].map((i) => part(capsule(0.014, 0.07, 5, 2), c.streak, { p: [(i % 2 ? 1 : -1) * 0.03, 1.4 + i * 0.12, [0.335, 0.31, 0.245][i]], r: [i ? -0.5 : 0, 0, 0] })),
    part(egg(head, 3), c.neck),
    ...cheeks(head, 0.165, 2.03, c.cheek, 0.042),
    part(cone(0.062, 0.52, 10), c.beak, { p: [0, 2.03, 0.58], r: [Math.PI / 2 + 0.05, 0, 0], s: [1, 1, 0.9] }),
    // Her crest: a dark cap swept back into two long plumes.
    part(ball(1, 2), c.crest, { p: [0, 2.2, 0.0], s: [0.2, 0.11, 0.25] }),
    ...[-1, 1].map((side) => part(cone(0.04, 0.42, 7), c.crest, { p: [side * 0.05, 2.17, -0.36], r: [-Math.PI / 2 - 0.3, 0, side * 0.12] })),
    ...spectacles(eyeX, eyeY, skinZ(head, eyeX, eyeY) + 0.055, 0.092, c.rims),
    // A satchel at her side with rolled charts standing in it, on a strap over her shoulder.
    part(torus(0.36, 0.022, 24, 5), c.strap, { p: [0.02, 1.14, -0.04], r: [0.05, 0, 0.62], s: [0.98, 1.12, 1] }),
    part(softBox(0.12, 0.26, 0.3, 0.04, 1), c.satchel, { p: [-0.38, 0.86, 0.06], r: [0, 0, -0.12] }),
    ...[-1, 0, 1].map((i) => part(cylinder(0.032, 0.032, 0.3, 8), c.chart, { p: [-0.36, 1.03, 0.06 + i * 0.075], r: [i * 0.16, 0, 0.08] })),
  ]);
  const arm = merge([part(ball(0.17, 2), c.wing, { p: [0, -0.24, -0.08], s: [0.32, 1.45, 1.35] }), part(ball(0.12, 1), c.streak, { p: [0.004, -0.42, -0.14], s: [0.3, 1.1, 1.1] })]);
  return friend(body, eyesOn(head, eyeX, eyeY, 0.045), eyeY, arm, shoulder, 0.55, 0.1);
}

// ---------------------------------------------------------------------------
// Lottie the Lobster: a rosy shopkeeper with two big round claws, long
// feelers, a fan of a tail, and a striped apron
// ---------------------------------------------------------------------------

export function buildLobster(): FriendModel {
  const c = FRIENDS.lobster;
  const trunk: Egg = { centre: [0, 0.66, 0], radii: [0.36, 0.52, 0.32] };
  const head: Egg = { centre: [0, 1.28, 0.03], radii: [0.34, 0.3, 0.3] };
  const eyeY = 1.35;
  const eyeX = 0.14;
  const shoulder: Vec3 = [0.34, 0.98, 0.02];
  const apronZ = (x: number, y: number) => skinZ(trunk, x, y) + 0.022;
  // The apron follows her front, striped down its length.
  const stripes = Array.from({ length: 7 }, (_, i) => {
    const x0 = -0.21 + (i * 0.42) / 7;
    const x1 = x0 + 0.42 / 7;
    const rows: Vec3[][] = [];
    for (let k = 0; k <= 8; k++) {
      const y = 0.32 + (k * 0.54) / 8;
      rows.push([x1, x0].map((x) => [x, y, apronZ(x, y)] as Vec3));
    }
    return paint(sheet(rows, "each"), i % 2 ? c.stripe : c.apron);
  });
  const tailFan = [-2, -1, 0, 1, 2].map((i) => part(ball(1, 1), i % 2 ? c.shade : c.shell, { p: [i * 0.11, 0.05, -0.62 + Math.abs(i) * 0.035], r: [0, -i * 0.32, 0], s: [0.075, 0.03, 0.15] }));
  const body = merge([
    // Small walking feet in a row, two on each side.
    ...[-1, 1].flatMap((side) => [0.1, -0.1].map((z) => part(capsule(0.05, 0.14, 7, 3), c.shade, { p: [side * 0.2, 0.12, z], r: [0, 0, side * 0.16] }))),
    paintGradient(egg(trunk, 3), c.shade, c.shell),
    part(ball(1, 2), c.belly, { p: [0, 0.64, 0.075], s: [0.26, 0.4, 0.255] }),
    // Her tail: rings one behind another, down to a fan on the ground.
    ...[
      [0.4, -0.27, 0.22],
      [0.26, -0.37, 0.18],
      [0.14, -0.47, 0.135],
    ].map(([y, z, r], i) => part(ball(r, 1), i % 2 ? c.shell : c.shade, { p: [0, y, z], s: [1.1, 0.72, 0.8] })),
    ...tailFan,
    ...stripes,
    part(torus(0.345, 0.022, 14, 4), c.stripe, { p: [0, 0.6, 0], r: [Math.PI / 2, 0, 0], s: [1.04, 0.95, 1] }),
    // A round head, with her feelers curling up and out and a bow between them.
    paintGradient(egg(head, 3), c.shade, c.shell),
    ...cheeks(head, 0.23, 1.23, c.cheek, 0.055),
    part(torus(0.06, 0.013, 12, 5, Math.PI), c.mouth, { p: [0, 1.225, skinZ(head, 0, 1.2) + 0.002], r: [0.18, 0, Math.PI] }),
    ...[-1, 1].map((side) =>
      part(
        tube(
          [
            { p: [side * 0.12, 1.5, 0.08], r: 0.024 },
            { p: [side * 0.24, 1.74, 0.1], r: 0.018 },
            { p: [side * 0.42, 1.84, 0.02], r: 0.013 },
            { p: [side * 0.52, 1.74, -0.08], r: 0.009 },
          ],
          7,
          4,
        ),
        c.feeler,
      ),
    ),
    part(ball(0.04, 1), c.bow, { p: [0, 1.6, 0.07] }),
    ...[-1, 1].map((side) => part(cone(0.075, 0.13, 8), c.bow, { p: [side * 0.085, 1.61, 0.07], r: [0, 0, side * (Math.PI / 2)], s: [1, 1, 0.5] })),
  ]);
  // A claw: round and soft, two pale-tipped fingers a little apart.
  const arm = merge([
    part(capsule(0.065, 0.2, 8, 3), c.shell, { p: [0, -0.17, 0] }),
    part(ball(1, 2), c.claw, { p: [-0.01, -0.42, 0.03], s: [0.13, 0.17, 0.15] }),
    part(ball(1, 1), c.claw, { p: [-0.01, -0.57, 0.1], r: [-0.35, 0, 0], s: [0.085, 0.15, 0.075] }),
    part(ball(1, 1), c.claw, { p: [-0.01, -0.55, -0.045], r: [0.35, 0, 0], s: [0.07, 0.11, 0.055] }),
    part(ball(0.045, 1), c.clawTip, { p: [-0.01, -0.695, 0.135], s: [1, 1, 0.9] }),
    part(ball(0.036, 0), c.clawTip, { p: [-0.01, -0.64, -0.075], s: [1, 1, 0.9] }),
  ]);
  return friend(body, eyesOn(head, eyeX, eyeY, 0.06), eyeY, arm, shoulder, 0.62, 0.32);
}

// ---------------------------------------------------------------------------
// Winnie the Manatee: big, round and grey, with a soft whiskery muzzle, two
// flippers, a paddle of a tail, a yellow scarf and a sou'wester
// ---------------------------------------------------------------------------

export function buildManatee(): FriendModel {
  const c = FRIENDS.manatee;
  const trunk: Egg = { centre: [0, 0.68, -0.04], radii: [0.52, 0.66, 0.46] };
  const head: Egg = { centre: [0, 1.4, 0.06], radii: [0.37, 0.33, 0.35] };
  const muzzle: Egg = { centre: [0, 1.27, 0.33], radii: [0.25, 0.18, 0.19] };
  const eyeY = 1.47;
  const eyeX = 0.18;
  const shoulder: Vec3 = [0.46, 1.0, 0.04];
  const body = merge([
    paintGradient(egg(trunk, 3), c.shade, c.skin),
    part(ball(1, 3), c.belly, { p: [0, 0.6, 0.12], s: [0.4, 0.5, 0.335] }),
    // She sits up on the round paddle of her tail, which shows on both sides and behind.
    part(ball(1, 2), c.shade, { p: [0, 0.055, -0.26], s: [0.5, 0.055, 0.46] }),
    ...[-1, 1].map((side) => part(ball(1, 2), c.skin, { p: [side * 0.24, 0.08, 0.26], s: [0.16, 0.08, 0.17] })),
    paintGradient(egg(head, 3), c.shade, c.skin),
    part(egg(muzzle, 3), c.muzzle),
    ...[-1, 1].map((side) => onSkin(muzzle, side * 0.08, 1.37, 0.026, c.nostril, [1, 0.8, 0.4])),
    ...[-1, 1].flatMap((side) => [0, 1, 2].map((i) => onSkin(muzzle, side * (0.11 + 0.045 * i), 1.265 - 0.035 * (i % 2), 0.011, c.whisker, [1, 1, 0.8]))),
    part(torus(0.055, 0.012, 12, 5, Math.PI), c.mouth, { p: [0, 1.2, skinZ(muzzle, 0, 1.17) + 0.004], r: [0.5, 0, Math.PI] }),
    ...cheeks(head, 0.28, 1.36, c.cheek, 0.055),
    // A scarf wound once round, its end hanging down in front.
    part(torus(0.36, 0.075, 24, 8), c.scarf, { p: [0, 1.1, 0.01], r: [Math.PI / 2 + 0.1, 0, 0], s: [1.02, 0.95, 0.9] }),
    part(softBox(0.14, 0.34, 0.05, 0.022, 1), c.scarf, { p: [0.17, 0.9, 0.41], r: [0.04, 0.2, 0.1] }),
    part(softBox(0.143, 0.05, 0.054, 0.02, 1), c.scarfDark, { p: [0.18, 0.82, 0.415], r: [0.04, 0.2, 0.1] }),
    // A yellow sou'wester: a soft crown, and a brim that dips at the back.
    part(dome(1, 18, 6), c.hat, { p: [0, 1.57, 0.02], s: [0.34, 0.27, 0.35] }),
    paintGradient(at(cylinder(1, 1.04, 0.035, 26), { p: [0, 1.585, -0.02], r: [-0.12, 0, 0], s: [0.44, 1, 0.5] }), c.scarfDark, c.hat),
  ]);
  const arm = merge([paintGradient(at(ball(0.16, 2), { p: [0, -0.27, 0.02], s: [0.55, 1.85, 1.05] }), c.shade, c.skin)]);
  return friend(body, eyesOn(head, eyeX, eyeY, 0.055), eyeY, arm, shoulder, 0.72, 0.24);
}

// ---------------------------------------------------------------------------
// Hector the Seal: silver and spotted, with long whiskers, a striped jersey
// and a woolly hat with a bobble
// ---------------------------------------------------------------------------

export function buildSeal(): FriendModel {
  const c = FRIENDS.seal;
  const trunk: Egg = { centre: [0, 0.62, -0.03], radii: [0.42, 0.6, 0.38] };
  const head: Egg = { centre: [0, 1.36, 0.05], radii: [0.34, 0.32, 0.33] };
  const eyeY = 1.42;
  const eyeX = 0.145;
  const shoulder: Vec3 = [0.4, 0.94, 0.03];
  // His jersey: hoops of white and blue round him, each hugging his shape.
  const hoops = Array.from({ length: 6 }, (_, i) => {
    const y0 = 0.42 + i * 0.1;
    const ring = (y: number) => {
      const k = Math.sqrt(Math.max(0, 1 - ((y - trunk.centre[1]) / trunk.radii[1]) ** 2));
      return { x: trunk.radii[0] * k + 0.018, z: trunk.radii[2] * k + 0.018 };
    };
    const a = ring(y0);
    const b = ring(y0 + 0.1);
    const side = cylinder(1, 1, 1, 26, true);
    const p = side.attributes.position;
    for (let v = 0; v < p.count; v++) {
      const top = p.getY(v) > 0;
      const r = top ? b : a;
      p.setXYZ(v, p.getX(v) * r.x, top ? y0 + 0.1 : y0, p.getZ(v) * r.z + trunk.centre[2]);
    }
    side.computeVertexNormals();
    return paint(side, i % 2 ? c.stripe : c.jersey);
  });
  const whiskers = [-1, 1].flatMap((side) =>
    [-1, 0, 1].map((i) => part(capsule(0.007, 0.2, 4, 2), c.whisker, { p: [side * 0.25, 1.26 + i * 0.035, 0.36], r: [0, side * 0.35, Math.PI / 2 + side * i * 0.16] })),
  );
  const body = merge([
    paintGradient(egg(trunk, 3), c.shade, c.coat),
    ...hoops,
    // His tail flippers, together on the ground in front, and a round behind to sit on.
    ...[-1, 1].map((side) => part(ball(1, 2), c.shade, { p: [side * 0.17, 0.055, 0.26], r: [0, side * 0.4, 0], s: [0.12, 0.055, 0.2] })),
    part(ball(1, 2), c.shade, { p: [0, 0.16, -0.18], s: [0.32, 0.16, 0.26] }),
    paintGradient(egg(head, 3), c.shade, c.coat),
    ...[
      [-0.24, 1.5],
      [0.27, 1.46],
      [-0.29, 1.4],
      [0.22, 1.54],
    ].map(([x, y]) => onSkin(head, x, y, 0.032, c.spot, [1, 0.85, 0.25])),
    ...[-1, 1].map((side) => part(ball(1, 2), c.muzzle, { p: [side * 0.075, 1.27, 0.33], s: [0.105, 0.085, 0.09] })),
    part(ball(0.055, 1), c.nose, { p: [0, 1.335, 0.395], s: [1.25, 0.8, 0.8] }),
    ...whiskers,
    part(ball(1, 1), c.mouth, { p: [0, 1.195, 0.35], s: [0.045, 0.03, 0.04] }),
    ...cheeks(head, 0.245, 1.3, c.cheek),
    // A knitted hat with a turned-up edge and a bobble.
    part(dome(1, 18, 6), c.cap, { p: [0, 1.55, 0.03], s: [0.31, 0.27, 0.31] }),
    part(torus(0.3, 0.05, 24, 7), c.jersey, { p: [0, 1.565, 0.035], r: [Math.PI / 2, 0, 0] }),
    part(ball(0.085, 1), c.bobble, { p: [0, 1.86, 0.03] }),
  ]);
  const arm = merge([part(ball(0.13, 2), c.stripe, { p: [0, -0.09, 0.01], s: [0.62, 1, 0.95] }), paintGradient(at(ball(0.15, 2), { p: [0, -0.28, 0.02], s: [0.42, 1.45, 1] }), c.shade, c.coat)]);
  return friend(body, eyesOn(head, eyeX, eyeY, 0.06), eyeY, arm, shoulder, 0.6, 0.26);
}

// ---------------------------------------------------------------------------
// Flora the Flamingo: pink on long legs, with a tall curved neck, a bent beak
// dark at its tip, a straw hat with a ribbon, and a pencil behind her ear
// ---------------------------------------------------------------------------

export function buildFlamingo(): FriendModel {
  const c = FRIENDS.flamingo;
  const trunk: Egg = { centre: [0, 1.12, -0.08], radii: [0.36, 0.33, 0.42] };
  const head: Egg = { centre: [0, 2.1, 0.12], radii: [0.23, 0.22, 0.24] };
  const eyeY = 2.15;
  const eyeX = 0.115;
  const shoulder: Vec3 = [0.32, 1.24, -0.04];
  const neck: TubeJoint[] = [
    { p: [0, 1.22, 0.2], r: 0.13 },
    { p: [0, 1.4, 0.32], r: 0.085 },
    { p: [0, 1.64, 0.2], r: 0.075 },
    { p: [0, 1.82, 0.04], r: 0.078 },
    { p: [0, 2.02, 0.06], r: 0.1 },
  ];
  const body = merge([
    ...[-1, 1].flatMap((side) => [
      part(cylinder(0.028, 0.03, 0.84, 7), c.legs, { p: [side * 0.12, 0.44, -0.02] }),
      part(ball(0.045, 1), c.legs, { p: [side * 0.12, 0.48, -0.02] }),
      ...webbedFoot(side, 0.13, 0.05, c.legs, 0.9),
    ]),
    paintGradient(egg(trunk, 3), c.shade, c.body),
    ...[-1, 0, 1].map((i) => part(ball(1, 1), i ? c.shade : c.body, { p: [i * 0.09, 1.16, -0.5], r: [0.5, i * 0.3, 0], s: [0.08, 0.06, 0.18] })),
    part(tube(neck, 12, 4), c.body),
    paintGradient(egg(head, 3), c.shade, c.body),
    ...cheeks(head, 0.165, 2.07, c.cheek, 0.042),
    part(
      tube(
        [
          { p: [0, 2.08, 0.3], r: 0.075 },
          { p: [0, 2.05, 0.43], r: 0.062 },
          { p: [0, 1.97, 0.5], r: 0.052 },
        ],
        10,
        3,
      ),
      c.beak,
    ),
    part(
      tube(
        [
          { p: [0, 1.99, 0.488], r: 0.054 },
          { p: [0, 1.92, 0.51], r: 0.042 },
          { p: [0, 1.86, 0.5], r: 0.018 },
        ],
        9,
        3,
      ),
      c.beakTip,
    ),
    // A wide straw hat with a teal ribbon, set back so her face shows.
    paintGradient(at(cylinder(1, 1.02, 0.03, 28), { p: [0, 2.265, 0.04], r: [-0.16, 0, 0], s: [0.42, 1, 0.42] }), c.ribbon, c.hat),
    part(dome(1, 18, 5), c.hat, { p: [0, 2.265, 0.03], r: [-0.16, 0, 0], s: [0.22, 0.2, 0.22] }),
    part(cylinder(0.222, 0.226, 0.05, 22), c.ribbon, { p: [0, 2.3, 0.025], r: [-0.16, 0, 0] }),
    // Her pencil, for the tally marks.
    part(cylinder(0.018, 0.018, 0.26, 6), c.pencil, { p: [0.235, 2.14, 0.14], r: [Math.PI / 2 - 0.25, 0, 0] }),
    part(cone(0.018, 0.05, 6), c.lead, { p: [0.235, 2.178, 0.29], r: [Math.PI / 2 - 0.25, 0, 0] }),
  ]);
  const arm = merge([part(ball(0.18, 2), c.wing, { p: [0, -0.22, -0.08], s: [0.34, 1.35, 1.35] }), ...[-1, 0, 1].map((i) => part(ball(0.08, 1), c.wingTip, { p: [0, -0.43, -0.1 + i * 0.085], r: [i * 0.25, 0, 0], s: [0.3, 1.4, 0.6] }))]);
  return friend(body, eyesOn(head, eyeX, eyeY, 0.046), eyeY, arm, shoulder, 0.55, 0.1);
}

// ---------------------------------------------------------------------------
// The pufflings
// ---------------------------------------------------------------------------

/** A puffling: a ball of grey fluff with a pale face and a small beak, orange only at its tip. */
export function buildPuffling(): THREE.BufferGeometry {
  const c = FRIENDS.puffling;
  // Its face stands proud of its fluff, so it still shows once the puffling is drawn more simply far off.
  return merge([
    paintGradient(at(ball(0.2, 2), { p: [0, 0.21, -0.01], s: [1, 1.05, 0.98] }), c.shade, c.body),
    part(ball(0.15, 2), c.belly, { p: [0, 0.19, 0.075], s: [1, 1.05, 0.88] }),
    part(ball(0.165, 2), c.body, { p: [0, 0.48, 0.03] }),
    part(ball(0.13, 2), c.face, { p: [0, 0.475, 0.1], s: [1.08, 0.95, 0.85] }),
    // A tuft of fluff that never lies down.
    ...[-1, 0, 1].map((i) => part(cone(0.024, 0.1, 5), c.shade, { p: [i * 0.03, 0.655 - Math.abs(i) * 0.012, 0.01], r: [-0.2, 0, -i * 0.4] })),
    part(ball(1, 1), c.beak, { p: [0, 0.455, 0.227], s: [0.028, 0.05, 0.055] }),
    part(ball(1, 1), c.beakTip, { p: [0, 0.445, 0.267], s: [0.02, 0.034, 0.03] }),
    ...[-1, 1].flatMap((side) => [
      part(ball(0.026, 1), EYE, { p: [side * 0.066, 0.505, 0.198] }),
      part(ball(0.026, 1), c.cheek, { p: [side * 0.105, 0.455, 0.174], s: [1, 0.7, 0.4] }),
      part(ball(0.085, 1), c.shade, { p: [side * 0.195, 0.22, -0.01], s: [0.35, 1.1, 0.9] }),
      part(ball(0.05, 1), c.feet, { p: [side * 0.08, 0.02, 0.06], s: [1.2, 0.4, 1.5] }),
    ]),
  ]);
}
