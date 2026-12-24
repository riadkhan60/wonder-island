/**
 * The friends of Skylark Airfield as painted geometries. They are made the way
 * every friend is (see `friendParts`): facing +z, feet on the origin, with
 * their eyes and their wings or arms kept separate.
 */
import * as THREE from "three";
import { at, ball, capsule, cone, cylinder, merge, paint, paintGradient, part, sheet, softBox, torus, tube, turnTo, type TubeJoint, type Vec3 } from "../lib/geometry";
import { type ColoursOf, FRIENDS, MILO } from "../lib/palette";
import type { FriendModel } from "./friendParts";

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
  const z = skinZ(of, x, y);
  const { centre, radii } = of;
  const n = new THREE.Vector3((x - centre[0]) / radii[0] ** 2, (y - centre[1]) / radii[1] ** 2, (z - centre[2]) / radii[2] ** 2).normalize();
  return part(ball(size, 1), color, { p: [x, y, z], r: turnTo(n, FORWARD), s });
}

const cheeks = (of: Egg, x: number, y: number, color: string, size = 0.05) => [-1, 1].map((side) => onSkin(of, side * x, y, size, color));

/** Two dark eyes on the front of a head, just proud of it, with a spark of light in each. */
function eyesOn(head: Egg, x: number, y: number, radius: number): THREE.BufferGeometry {
  const [shine, forward] = [radius * 0.36, skinZ(head, x, y) - 0.012];
  return merge(
    [-1, 1].flatMap((side) => [
      part(ball(radius, 2), MILO.eye, { p: [side * x, 0, forward], s: [1, 1.15, 0.55] }),
      part(ball(shine, 1), "#ffffff", { p: [side * x + radius * 0.3, radius * 0.45, forward + radius * 0.45] }),
    ]),
  );
}

interface FriendParts {
  body: THREE.BufferGeometry;
  eyes: THREE.BufferGeometry;
  eyeY: number;
  /** One arm or wing, hanging from its shoulder at the origin, and where the right shoulder is. */
  arm: THREE.BufferGeometry;
  shoulder: Vec3;
  radius: number;
  armRest?: number;
}

/** A friend put together from their parts. */
function friend({ body, eyes, eyeY, arm, shoulder, radius, armRest = 0.14 }: FriendParts): FriendModel {
  body.computeBoundingBox();
  return {
    body,
    eyes,
    arm,
    base: null,
    lift: 0,
    rig: { eyes: [0, eyeY, 0], armLeft: [-shoulder[0], shoulder[1], shoulder[2]], armRight: shoulder },
    height: body.boundingBox!.max.y,
    armRest,
    radius,
  };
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
// Stefan the Stork: white, on long red legs, with a long straight red beak and
// black feathers at the ends of his wings; a postman's cap, and a bag of
// letters at his side
// ---------------------------------------------------------------------------

export function buildStork(c: ColoursOf<"stork"> = FRIENDS.stork): FriendModel {
  const trunk: Egg = { centre: [0, 1.12, -0.1], radii: [0.34, 0.37, 0.46] };
  const head: Egg = { centre: [0, 2.06, 0.13], radii: [0.25, 0.235, 0.26] };
  const [eyeX, eyeY] = [0.12, 2.1];
  const neck: TubeJoint[] = [
    { p: [0, 1.2, 0.18], r: 0.19 },
    { p: [0, 1.46, 0.27], r: 0.125 },
    { p: [0, 1.72, 0.17], r: 0.105 },
    { p: [0, 1.95, 0.1], r: 0.13 },
  ];
  const cap = { y: 2.24, z: 0.08, tilt: -0.1 };
  const body = merge([
    ...[-1, 1].flatMap((side) => [
      part(cylinder(0.034, 0.036, 0.8, 7), c.legs, { p: [side * 0.13, 0.42, -0.04] }),
      part(ball(0.05, 1), c.legs, { p: [side * 0.13, 0.46, -0.04] }),
      ...[-1, 0, 1].map((toe) => part(capsule(0.023, 0.13, 5, 2), c.legs, { p: [side * 0.13 + toe * 0.06, 0.023, 0.05], r: [Math.PI / 2, 0, -toe * 0.5] })),
    ]),
    paintGradient(egg(trunk, 3), c.shade, c.body),
    // His tail: white, with the black ends of his folded wings lying over it.
    part(cone(0.16, 0.3, 8), c.body, { p: [0, 1.02, -0.58], r: [-1.9, 0, 0], s: [1, 1, 0.45] }),
    ...[-1, 0, 1].map((i) => part(ball(0.1, 1), c.feather, { p: [i * 0.09, 1.0, -0.62 - 0.03 * (1 - Math.abs(i))], r: [-0.35, i * 0.2, 0], s: [0.62, 0.32, 1.8] })),
    part(tube(neck, 10, 3), c.body),
    // The long loose feathers at the foot of a stork's neck.
    ...[-1, 0, 1].map((i) => part(cone(0.07, 0.26, 6), c.body, { p: [i * 0.085, 1.2, 0.345 - Math.abs(i) * 0.03], r: [Math.PI - 0.32, 0, i * 0.2], s: [1, 1, 0.6] })),
    part(egg(head, 3), c.body),
    ...cheeks(head, 0.175, 2.02, c.cheek, 0.045),
    part(cone(0.075, 0.66, 10), c.beak, { p: [0, 2.03, 0.68], r: [Math.PI / 2 + 0.06, 0, 0], s: [1, 1, 0.95] }),
    // His cap: a round crown over a red band, a gold badge in front and a peak over his eyes.
    part(cylinder(0.225, 0.215, 0.07, 20), c.capBand, { p: [0, cap.y, cap.z], r: [cap.tilt, 0, 0] }),
    part(cylinder(0.27, 0.225, 0.07, 20), c.cap, { p: [0, cap.y + 0.068, cap.z - 0.007], r: [cap.tilt, 0, 0] }),
    part(ball(1, 2), c.cap, { p: [0, cap.y + 0.1, cap.z - 0.01], r: [cap.tilt, 0, 0], s: [0.27, 0.06, 0.27] }),
    paint(peak(0.215, 0.11, cap.y - 0.01, cap.z, 0.035), c.visor),
    part(ball(1, 1), c.badge, { p: [0, cap.y + 0.05, cap.z + 0.243], s: [0.05, 0.05, 0.02] }),
    // His bag, on a strap over his shoulder, with letters looking out of it: the first is sealed in red.
    part(torus(0.375, 0.022, 18, 4), c.strap, { p: [0.02, 1.16, -0.06], r: [0.05, 0, 0.62], s: [0.98, 1.12, 1] }),
    part(softBox(0.15, 0.28, 0.38, 0.05, 1), c.bag, { p: [-0.41, 0.86, 0.04], r: [0, 0, -0.1] }),
    part(softBox(0.03, 0.15, 0.39, 0.012, 1), c.flap, { p: [-0.492, 0.91, 0.04], r: [0, 0, -0.1] }),
    ...[0, 1, 2].map((i) => part(softBox(0.02, 0.2, 0.26, 0.006, 1), c.letter, { p: [-0.445 + i * 0.04, 1.01 + i * 0.022, 0.02 + i * 0.03], r: [0.1 - i * 0.12, 0, -0.1] })),
    part(ball(1, 1), c.seal, { p: [-0.463, 1.06, 0.0], s: [0.012, 0.034, 0.034] }),
  ]);
  const arm = merge([
    part(ball(0.18, 2), c.body, { p: [0, -0.23, -0.08], s: [0.34, 1.4, 1.4] }),
    ...[-1, 0, 1].map((i) => part(ball(0.08, 1), c.feather, { p: [0, -0.45 + Math.abs(i) * 0.02, -0.11 + i * 0.09], r: [i * 0.25, 0, 0], s: [0.36, 1.6, 0.68] })),
  ]);
  return friend({ body, eyes: eyesOn(head, eyeX, eyeY, 0.05), eyeY, arm, shoulder: [0.31, 1.27, -0.05], radius: 0.6, armRest: 0.1 });
}
