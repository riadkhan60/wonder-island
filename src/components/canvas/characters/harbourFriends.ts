/**
 * The friends of Puffin Harbour as painted geometries: Marnie the puffin,
 * Gulliver the albatross, Sylvie the heron, Lottie the lobster, Winnie the
 * manatee, Hector the seal and Flora the flamingo, and Marnie's pufflings.
 * They are made the way every friend is (see `friendParts`): facing +z, feet
 * on the origin, with their eyes and their wings or arms kept separate.
 */
import * as THREE from "three";
import { mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import { at, ball, capsule, cone, cylinder, dome, merge, paint, paintFaces, paintGradient, part, sheet, skin, softBox, torus, tube, type TubeJoint, type Vec3 } from "../lib/geometry";
import { FRIENDS, MILO } from "../lib/palette";
import { type Bump, lookingOut, lyingOn, towards } from "./eggs";
import type { FriendModel } from "./friendParts";
import { littleEyes } from "./littleParts";

const EYE = MILO.eye;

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

const cheeks = (of: Egg, x: number, y: number, color: string, size = 0.05) => [-1, 1].map((side) => lyingOn(of, side * x, y, size, color, { rings: 3 }));

/** Half a ring laid along the skin round (x, y), its ends up, as far round as `to`: a smile, or the chain of a watch. More `steps` make it rounder. */
export const looped = (on: Egg, x: number, y: number, size: number, thick: number, proud: number, color: string, to = Math.PI, steps = 1): THREE.BufferGeometry =>
  part(
    tube(
      [0, 1, 2, 3, 4, 5].map((i) => {
        const [across, low] = [x - Math.cos((i / 5) * to) * size, y - Math.sin((i / 5) * to) * size];
        return { p: [across, low, skinZ(on, across, low) + proud], r: thick };
      }),
      4,
      steps,
    ),
    color,
  );

/**
 * A neck that grows out of a body painted from `low` at its foot to `high` at
 * its top: near the body's skin it takes on the colour and the light of the
 * body, so that the two meet without a line between them.
 */
export function grown(neck: THREE.BufferGeometry, { centre, radii }: Egg, low: string, high: string): THREE.BufferGeometry {
  const { position, normal, color } = neck.attributes;
  const [foot, top, coat, own] = [new THREE.Color(low), new THREE.Color(high), new THREE.Color(), new THREE.Color()];
  const [out, light] = [new THREE.Vector3(), new THREE.Vector3()];
  for (let i = 0; i < position.count; i++) {
    out.set((position.getX(i) - centre[0]) / radii[0], (position.getY(i) - centre[1]) / radii[1], (position.getZ(i) - centre[2]) / radii[2]);
    // Wholly the body's at its skin, and wholly the neck's own from half as far out again.
    const share = THREE.MathUtils.clamp((1.5 - out.length()) * 2, 0, 1);
    coat.lerpColors(foot, top, THREE.MathUtils.clamp((out.y + 1) / 2, 0, 1));
    own.setRGB(color.getX(i), color.getY(i), color.getZ(i)).lerp(coat, share);
    color.setXYZ(i, own.r, own.g, own.b);
    out.set(out.x / radii[0], out.y / radii[1], out.z / radii[2]).normalize();
    light.fromBufferAttribute(normal, i).lerp(out, share).normalize();
    normal.setXYZ(i, light.x, light.y, light.z);
  }
  return neck;
}

/**
 * A tube that comes out of a body of another colour, such as a white neck out
 * of a grey chest, cut off along the body's skin: pushed into it, it would end
 * in a jagged line. `sides` is how many the tube was made with.
 */
export function cutAt(neck: THREE.BufferGeometry, { centre, radii }: Egg, sides: number): THREE.BufferGeometry {
  const { position } = neck.attributes;
  const out = (p: THREE.Vector3) => Math.hypot((p.x - centre[0]) / radii[0], (p.y - centre[1]) / radii[1], (p.z - centre[2]) / radii[2]);
  const corner = (ring: number, side: number) => new THREE.Vector3().fromBufferAttribute(position, ring * sides + side);
  // Down each of its sides to the first corner inside the body: that one is moved up to the skin, and all below it are left out.
  const foot = Array.from({ length: sides }, (_, side) => {
    let ring = Math.floor(position.count / sides) - 1;
    while (ring > 0 && out(corner(ring, side)) > 1) ring--;
    const [low, high] = [corner(ring, side), corner(ring + 1, side)];
    for (let i = 0; i < 16; i++) {
      const half = low.clone().lerp(high, 0.5);
      if (out(half) > 1) high.copy(half);
      else low.copy(half);
    }
    position.setXYZ(ring * sides + side, low.x, low.y, low.z);
    return ring;
  });
  const old = Array.from(neck.index!.array);
  const kept: number[] = [];
  for (let i = 0; i < old.length; i += 3) {
    const face = [0, 1, 2].map((k) => {
      const at0 = old[i + k];
      return at0 < sides * Math.floor(position.count / sides) ? Math.max(Math.floor(at0 / sides), foot[at0 % sides]) * sides + (at0 % sides) : at0;
    });
    // What shuts the tube at its foot is inside the body.
    if (new Set(face).size === 3 && !face.includes(position.count - 2)) kept.push(...face);
  }
  neck.setIndex(kept);
  neck.computeVertexNormals();
  return neck;
}

/**
 * A patch with its edge turned down into the egg it lies on, for something as
 * thin as a wing or an ear: seen edge-on, a plain patch would let one look in
 * under it. `sides` is how many corners the patch was made with.
 */
export function hemmed({ centre, radii }: Egg, piece: THREE.BufferGeometry, sides: number, color: string): THREE.BufferGeometry {
  const { position } = piece.attributes;
  const edge = Array.from({ length: sides + 1 }, (_, i) => new THREE.Vector3().fromBufferAttribute(position, position.count - sides + (i % sides)));
  const under = edge.map((p) => p.clone().addScaledVector(new THREE.Vector3((p.x - centre[0]) / radii[0] ** 2, (p.y - centre[1]) / radii[1] ** 2, (p.z - centre[2]) / radii[2] ** 2).normalize(), -0.018));
  return merge([piece, part(skin([edge, under].map((row) => row.map((p): Vec3 => [p.x, p.y, p.z]))), color)]);
}

/** The part of something that looks out of a wing or an arm, its edge turned in. */
export function outOf(arm: Egg, bump: Bump, color: string, sides = 12, rings = 3): THREE.BufferGeometry {
  return lookingOut(arm, bump, color, { sides, rings, proud: 0.004 });
}

/**
 * A tube in more than one colour, each ending along a ring of the tube, where
 * the next one begins. `color` is told how far along it is: 0 at the first
 * joint, 1 at the second, and so on.
 */
export function banded(joints: readonly TubeJoint[], sides: number, steps: number, color: (along: number) => string): THREE.BufferGeometry {
  const rounds = (joints.length - 1) * steps + 4;
  let face = 0;
  // A tube lists its triangles ring by ring, and last those that close its two ends, by turns.
  const painted = paintFaces(tube(joints, sides, steps), () => {
    const round = Math.floor(face / (2 * sides));
    const own = round < rounds ? round : face % 2 ? rounds - 1 : 0;
    face++;
    return color((own - 1.5) / steps);
  });
  return mergeVertices(painted);
}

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
const eyesOn = (head: Egg, x: number, y: number, radius: number) => eyePair(x, skinZ(head, x, y) - 0.008, radius);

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
  const white = (side: number): Egg => ({ centre: [side * 0.12, 1.25, 0.125], radii: [0.19, 0.2, 0.2] });
  const body = merge([
    paintGradient(egg(trunk, 3), c.shade, c.coat),
    lookingOut(trunk, { centre: [0, 0.54, 0.1], radii: [0.31, 0.43, 0.29] }, c.belly, { sides: 22 }),
    ...[-1, 1].flatMap((side) => [part(cylinder(0.04, 0.045, 0.12, 8), c.feet, { p: [side * 0.15, 0.09, 0.02] }), ...webbedFoot(side, 0.16, 0.1, c.feet)]),
    // A stub of a tail.
    part(cone(0.12, 0.2, 8), c.shade, { p: [0, 0.3, -0.4], r: [-1.9, 0, 0], s: [1, 1, 0.45] }),
    paintGradient(egg(head, 3), c.shade, c.coat),
    ...[-1, 1].map((side) => lookingOut(head, white(side), c.face, { sides: 20 })),
    ...puffinBeak(1.2, 0.29, 1, [c.slate, c.band, c.beak]),
    // The yellow rose at each corner of her beak, and pink cheeks.
    ...[-1, 1].map((side) => part(ball(0.035, 1), c.band, { p: [side * 0.085, 1.15, 0.3] })),
    ...[-1, 1].map((side) => lyingOn(white(side), side * 0.215, 1.175, 0.05, c.cheek, { rings: 3, proud: 0.01 })),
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
  return friend(body, eyesOn(white(1), eyeX, eyeY, 0.055), eyeY, arm, shoulder, 0.55);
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
    { p: [0, 1.5, 0.55], r: 0.051 },
    { p: [0, 1.48, 0.62], r: 0.045 },
    { p: [0, 1.42, 0.645], r: 0.018 },
  ];
  const body = merge([
    paintGradient(egg(trunk, 3), c.shade, c.body),
    ...[-1, 1].flatMap((side) => [part(cylinder(0.045, 0.05, 0.22, 8), c.feet, { p: [side * 0.17, 0.13, 0] }), ...webbedFoot(side, 0.18, 0.09, c.feet, 1.2)]),
    part(cone(0.16, 0.24, 8), c.wing, { p: [0, 0.42, -0.54], r: [-2, 0, 0], s: [1, 1, 0.4] }),
    grown(
      part(
        tube(
          [
            { p: [0, 1.05, -0.03], r: 0.25 },
            { p: [0, 1.32, 0.01], r: 0.19 },
            { p: [0, 1.5, 0.03], r: 0.2 },
          ],
          12,
          4,
        ),
        c.body,
      ),
      trunk,
      c.shade,
      c.body,
    ),
    paintGradient(egg(head, 3), c.shade, c.body),
    ...cheeks(head, 0.2, 1.52, c.cheek),
    banded(bill, 10, 3, (along) => (along < 2 ? c.beak : c.beakTip)),
    // A captain's cap: a white crown, a navy band with a gold badge, and a navy peak.
    part(cylinder(0.27, 0.27, 0.1, 22), c.capBand, { p: [0, 1.8, 0.03], s: [1, 1, 1.05] }),
    part(ball(1, 2), c.cap, { p: [0, 1.88, 0.03], s: [0.33, 0.1, 0.34] }),
    paint(peak(0.25, 0.14, 1.77, 0.03, 0.03), c.capBand),
    part(ball(0.045, 1), c.badge, { p: [0, 1.81, 0.315], s: [1, 1, 0.4] }),
  ]);
  const wing: Egg = { centre: [-0.02, -0.36, -0.04], radii: [0.076, 0.4, 0.22] };
  const feather = (i: number) => outOf(wing, { centre: [-0.02, -0.74 - 0.05 * (1 - Math.abs(i)), -0.05 + 0.075 * i], radii: [0.03, 0.17, 0.055], turn: [i * 0.22, 0, 0] }, c.wingTip);
  const arm = merge([part(egg(wing, 2), c.wing), feather(-1), feather(0), feather(1)]);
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
  const throat = part(cutAt(tube(neck, 14, 5), trunk, 14), c.neck);
  // The strap runs from the top of the satchel over her shoulder and her back, and round under her wing to the satchel again.
  const round = [-50, -25, 0, 25, 50, 75, 100, 125, 150, 175, 200, 225].map((turn): TubeJoint => {
    const angle = (turn / 180) * Math.PI;
    const { p, n } = towards(trunk, new THREE.Vector3(Math.sin(angle), Math.cos(angle), 0.14));
    return { p: p.addScaledVector(n, 0.01).toArray(), r: 0.02 };
  });
  const body = merge([
    ...[-1, 1].flatMap((side) => [
      part(cylinder(0.03, 0.032, 0.8, 7), c.legs, { p: [side * 0.13, 0.42, -0.02] }),
      part(ball(0.045, 1), c.legs, { p: [side * 0.13, 0.46, -0.02] }),
      ...[-1, 0, 1].map((toe) => part(capsule(0.02, 0.13, 5, 2), c.legs, { p: [side * 0.13 + toe * 0.06, 0.02, 0.07], r: [Math.PI / 2, 0, -toe * 0.5] })),
    ]),
    paintGradient(egg(trunk, 3), c.shade, c.body),
    part(cone(0.14, 0.3, 8), c.shade, { p: [0, 0.98, -0.56], r: [-1.85, 0, 0], s: [1, 1, 0.45] }),
    throat,
    // Dark streaks down the front of her neck, each leaning as her neck does there.
    ...[0, 1, 2].map((i) => {
      const [x, y] = [(i % 2 ? 1 : -1) * 0.03, 1.4 + i * 0.12];
      const [low, high] = [frontAt(throat, x, y - 0.03), frontAt(throat, x, y + 0.03)];
      return part(capsule(0.014, 0.07, 5, 2), c.streak, { p: [x, y, (low + high) / 2], r: [Math.atan2(high - low, 0.06), 0, 0] });
    }),
    part(egg(head, 3), c.neck),
    ...cheeks(head, 0.165, 2.03, c.cheek, 0.042),
    part(cone(0.062, 0.52, 10), c.beak, { p: [0, 2.03, 0.58], r: [Math.PI / 2 + 0.05, 0, 0], s: [1, 1, 0.9] }),
    // Her crest: a dark cap swept back into two long plumes.
    lookingOut(head, { centre: [0, 2.2, 0], radii: [0.2, 0.11, 0.25] }, c.crest, { sides: 20 }),
    ...[-1, 1].map((side) => part(cone(0.04, 0.42, 7), c.crest, { p: [side * 0.05, 2.17, -0.36], r: [-Math.PI / 2 - 0.3, 0, side * 0.12] })),
    ...spectacles(eyeX, eyeY, skinZ(head, eyeX, eyeY) + 0.055, 0.092, c.rims),
    // A satchel at her side with rolled charts standing in it, on a strap over her shoulder.
    part(tube([{ p: [-0.36, 0.97, 0], r: 0.02 }, { p: [-0.362, 1.12, -0.02], r: 0.02 }, { p: [-0.33, 1.24, -0.04], r: 0.02 }, ...round], 5, 1), c.strap),
    part(softBox(0.12, 0.26, 0.3, 0.04, 1), c.satchel, { p: [-0.38, 0.86, 0.06], r: [0, 0, -0.12] }),
    ...[-1, 0, 1].map((i) => part(cylinder(0.032, 0.032, 0.3, 8), c.chart, { p: [-0.36, 1.03, 0.06 + i * 0.075], r: [i * 0.16, 0, 0.08] })),
  ]);
  const wing: Egg = { centre: [0, -0.24, -0.08], radii: [0.0544, 0.2465, 0.2295] };
  const arm = merge([part(egg(wing, 2), c.wing), outOf(wing, { centre: [0.004, -0.42, -0.14], radii: [0.036, 0.132, 0.132] }, c.streak, 14)]);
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
    // Her tail: rings one behind another, down to a fan on the ground.
    ...[
      [0.4, -0.27, 0.22],
      [0.26, -0.37, 0.18],
      [0.14, -0.47, 0.135],
    ].map(([y, z, r], i) => part(ball(r, 1), i % 2 ? c.shell : c.shade, { p: [0, y, z], s: [1.1, 0.72, 0.8] })),
    ...tailFan,
    ...stripes,
    // The apron's string goes round her waist and over the apron.
    part(torus(0.345, 0.018, 24, 5), c.stripe, { p: [0, 0.6, 0.012], r: [Math.PI / 2, 0, 0], s: [1.05, 0.97, 1] }),
    // A round head, with her feelers curling up and out and a bow between them.
    paintGradient(egg(head, 3), c.shade, c.shell),
    ...cheeks(head, 0.23, 1.23, c.cheek, 0.055),
    looped(head, 0, 1.225, 0.06, 0.013, 0.003, c.mouth),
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
  /** A finger of a claw, pale at its tip. */
  const finger = (radii: Vec3, tip: number): THREE.BufferGeometry => {
    const whole: Egg = { centre: [0, 0, 0], radii };
    return merge([part(egg(whole, 1), c.claw), lookingOut(whole, { centre: [0, tip - radii[1], 0], radii: [tip * 2, tip * 2, tip * 1.8] }, c.clawTip, { sides: 10, rings: 3 })]);
  };
  // A claw: round and soft, two pale-tipped fingers a little apart.
  const arm = merge([
    part(capsule(0.065, 0.2, 8, 3), c.shell, { p: [0, -0.17, 0] }),
    part(ball(1, 2), c.claw, { p: [-0.01, -0.42, 0.03], s: [0.13, 0.17, 0.15] }),
    at(finger([0.085, 0.15, 0.075], 0.022), { p: [-0.01, -0.57, 0.1], r: [-0.35, 0, 0] }),
    at(finger([0.07, 0.11, 0.055], 0.018), { p: [-0.01, -0.55, -0.045], r: [0.35, 0, 0] }),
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
    lookingOut(trunk, { centre: [0, 0.6, 0.12], radii: [0.4, 0.5, 0.335] }, c.belly, { sides: 24 }),
    // She sits up on the round paddle of her tail, which shows on both sides and behind.
    part(ball(1, 2), c.shade, { p: [0, 0.055, -0.26], s: [0.5, 0.055, 0.46] }),
    ...[-1, 1].map((side) => part(ball(1, 2), c.skin, { p: [side * 0.24, 0.08, 0.26], s: [0.16, 0.08, 0.17] })),
    paintGradient(egg(head, 3), c.shade, c.skin),
    lookingOut(head, muzzle, c.muzzle, { sides: 22 }),
    ...[-1, 1].map((side) => lyingOn(muzzle, side * 0.08, 1.37, 0.026, c.nostril, { high: 0.8, thick: 0.4, proud: 0.008 })),
    ...[-1, 1].flatMap((side) => [0, 1, 2].map((i) => lyingOn(muzzle, side * (0.11 + 0.045 * i), 1.265 - 0.035 * (i % 2), 0.011, c.whisker, { high: 1, thick: 0.6, sides: 8, rings: 1, proud: 0.008 }))),
    looped(muzzle, 0, 1.2, 0.055, 0.012, 0.008, c.mouth),
    ...cheeks(head, 0.28, 1.36, c.cheek, 0.055),
    // A scarf wound once round, its end hanging down in front.
    part(torus(0.36, 0.075, 24, 8), c.scarf, { p: [0, 1.1, 0.005], r: [Math.PI / 2 + 0.1, 0, 0], s: [1.09, 1, 0.9] }),
    part(softBox(0.14, 0.34, 0.05, 0.022, 1), c.scarf, { p: [0.17, 0.9, 0.41], r: [0.04, 0.2, 0.1] }),
    part(softBox(0.143, 0.05, 0.054, 0.02, 1), c.scarfDark, { p: [0.18, 0.82, 0.415], r: [0.04, 0.2, 0.1] }),
    // A yellow sou'wester: a soft crown, and a brim that dips at the back.
    part(dome(1, 18, 6), c.hat, { p: [0, 1.58, 0.0], r: [-0.12, 0, 0], s: [0.34, 0.26, 0.35] }),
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
    // Spots at the sides of his face, below the edge of his cap.
    ...[
      [-0.235, 1.47],
      [0.27, 1.46],
      [-0.29, 1.4],
      [0.31, 1.39],
    ].map(([x, y]) => lyingOn(head, x, y, 0.032, c.spot, { high: 0.85, thick: 0.25 })),
    ...[-1, 1].map((side) => lookingOut(head, { centre: [side * 0.075, 1.27, 0.33], radii: [0.105, 0.085, 0.09] }, c.muzzle, { rings: 4 })),
    part(ball(0.055, 1), c.nose, { p: [0, 1.335, 0.395], s: [1.25, 0.8, 0.8] }),
    ...whiskers,
    part(ball(1, 1), c.mouth, { p: [0, 1.195, 0.35], s: [0.045, 0.03, 0.04] }),
    ...cheeks(head, 0.245, 1.3, c.cheek),
    // A knitted hat with a turned-up edge and a bobble.
    part(dome(1, 18, 6), c.cap, { p: [0, 1.55, 0.03], s: [0.31, 0.27, 0.31] }),
    part(torus(0.3, 0.05, 24, 7), c.jersey, { p: [0, 1.565, 0.035], r: [Math.PI / 2, 0, 0] }),
    part(ball(0.085, 1), c.bobble, { p: [0, 1.86, 0.03] }),
  ]);
  const flipper: Egg = { centre: [0, -0.28, 0.02], radii: [0.063, 0.2175, 0.15] };
  const arm = merge([outOf(flipper, { centre: [0, -0.09, 0.01], radii: [0.0806, 0.13, 0.1235] }, c.stripe, 16, 5), paintGradient(egg(flipper, 2), c.shade, c.coat)]);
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
    grown(part(tube(neck, 12, 4), c.body), trunk, c.shade, c.body),
    paintGradient(egg(head, 3), c.shade, c.body),
    ...cheeks(head, 0.165, 2.07, c.cheek, 0.042),
    banded(
      [
        { p: [0, 2.08, 0.3], r: 0.075 },
        { p: [0, 2.05, 0.43], r: 0.062 },
        { p: [0, 1.98, 0.495], r: 0.053 },
        { p: [0, 1.92, 0.51], r: 0.042 },
        { p: [0, 1.86, 0.5], r: 0.018 },
      ],
      10,
      3,
      (along) => (along < 2 ? c.beak : c.beakTip),
    ),
    // A wide straw hat with a teal ribbon, set back so her face shows.
    part(cylinder(1, 1.02, 0.03, 28), c.hat, { p: [0, 2.265, 0.04], r: [-0.16, 0, 0], s: [0.42, 1, 0.42] }),
    part(dome(1, 18, 5), c.hat, { p: [0, 2.265, 0.03], r: [-0.16, 0, 0], s: [0.22, 0.2, 0.22] }),
    part(cylinder(0.222, 0.226, 0.05, 22), c.ribbon, { p: [0, 2.3, 0.025], r: [-0.16, 0, 0] }),
    // Her pencil, for the tally marks.
    part(cylinder(0.018, 0.018, 0.26, 6), c.pencil, { p: [0.235, 2.14, 0.14], r: [Math.PI / 2 - 0.25, 0, 0] }),
    part(cone(0.018, 0.05, 6), c.lead, { p: [0.235, 2.178, 0.29], r: [Math.PI / 2 - 0.25, 0, 0] }),
  ]);
  const wing: Egg = { centre: [0, -0.22, -0.08], radii: [0.0612, 0.243, 0.243] };
  const arm = merge([part(egg(wing, 2), c.wing), ...[-1, 0, 1].map((i) => outOf(wing, { centre: [0, -0.43, -0.1 + i * 0.085], radii: [0.024, 0.112, 0.048], turn: [i * 0.25, 0, 0] }, c.wingTip))]);
  return friend(body, eyesOn(head, eyeX, eyeY, 0.046), eyeY, arm, shoulder, 0.55, 0.1);
}

// ---------------------------------------------------------------------------
// The pufflings
// ---------------------------------------------------------------------------

/** A puffling: a ball of grey fluff with a pale face and a small beak, orange only at its tip. */
export function buildPuffling(): THREE.BufferGeometry {
  const c = FRIENDS.puffling;
  const trunk: Egg = { centre: [0, 0.21, -0.01], radii: [0.2, 0.21, 0.196] };
  const head: Egg = { centre: [0, 0.48, 0.03], radii: [0.165, 0.165, 0.165] };
  const face: Egg = { centre: [0, 0.475, 0.1], radii: [0.14, 0.1235, 0.1105] };
  const beak: Egg = { centre: [0, 0.455, 0.227], radii: [0.028, 0.05, 0.055] };
  // Its face stands proud of its fluff, so it still shows once the puffling is drawn more simply far off.
  return merge([
    paintGradient(egg(trunk, 3), c.shade, c.body),
    lookingOut(trunk, { centre: [0, 0.19, 0.075], radii: [0.15, 0.1575, 0.132] }, c.belly, { sides: 16 }),
    part(egg(head, 3), c.body),
    lookingOut(head, face, c.face, { sides: 18 }),
    // A tuft of fluff that never lies down.
    ...[-1, 0, 1].map((i) => part(cone(0.024, 0.1, 5), c.shade, { p: [i * 0.03, 0.655 - Math.abs(i) * 0.012, 0.01], r: [-0.2, 0, -i * 0.4] })),
    part(egg(beak, 1), c.beak),
    lookingOut(beak, { centre: [0, 0.445, 0.267], radii: [0.02, 0.034, 0.03] }, c.beakTip, { sides: 12, rings: 3, proud: 0.003, hem: false }),
    ...littleEyes(0.066, 0.505, 0.198, 0.026),
    ...[-1, 1].flatMap((side) => [
      lyingOn(face, side * 0.1, 0.455, 0.026, c.cheek, { proud: 0.008 }),
      outOf(trunk, { centre: [side * 0.195, 0.22, -0.01], radii: [0.03, 0.0935, 0.0765] }, c.shade, 14),
      part(ball(0.05, 1), c.feet, { p: [side * 0.08, 0.02, 0.06], s: [1.2, 0.4, 1.5] }),
    ]),
  ]);
}
