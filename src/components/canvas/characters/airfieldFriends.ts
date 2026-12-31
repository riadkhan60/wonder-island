/**
 * The friends of Skylark Airfield as painted geometries: Suki the sugar
 * glider, Amelia the goose, Marco the macaw, Stefan the stork, Quinn the
 * quokka, Yasmin the yak and Rufus the rhino, and Suki's five little gliders.
 * They are made the way every friend is (see `friendParts`): facing +z, feet
 * on the origin, with their eyes and their wings or arms kept separate. Beaks
 * and horns all end as round as a fingertip.
 */
import * as THREE from "three";
import { at, ball, box, capsule, cone, cylinder, merge, paint, paintFaces, paintGradient, part, rod, sheet, skin, softBox, torus, tube, turnTo, turned, UPWARD, type TubeJoint, type Vec3 } from "../lib/geometry";
import { type ColoursOf, FRIENDS, MILO } from "../lib/palette";
import { egg, lookingOut, lyingOn, patch, placeAt, skinZ, type Egg } from "./eggs";
import type { FriendModel } from "./friendParts";
import { feet } from "./gardenFriends";
import { littleEyes } from "./littleParts";

const TURN = Math.PI * 2;
const BOTH = [-1, 1] as const;

// ---------------------------------------------------------------------------
// Building blocks
// ---------------------------------------------------------------------------

const cheeks = (of: Egg, x: number, y: number, color: string, size = 0.05) => BOTH.map((side) => lyingOn(of, side * x, y, size, color, { rings: 2, proud: 0.009 }));

/** Two dark eyes on the front of a head, just proud of it, with a spark of light in each. */
function eyesOn(head: Egg, x: number, y: number, radius: number, proud = -0.012): THREE.BufferGeometry {
  const [shine, forward] = [radius * 0.36, skinZ(head, x, y) + proud];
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

/** The peak of a cap: half a ring of cloth standing out over the eyes, and dipping most in front. It begins a little inside the cap, so that the two meet in an even line. */
function peak(width: number, out: number, y: number, z: number, dip: number): THREE.BufferGeometry {
  const rows: Vec3[][] = [[], []];
  for (let k = 0; k <= 12; k++) {
    const a = -Math.PI / 2 + (Math.PI * k) / 12;
    const low = dip * (0.4 + 0.6 * Math.cos(a));
    rows[0].push([Math.sin(a) * width * 0.9, y + low * 0.2, z + Math.cos(a) * width * 0.9]);
    rows[1].push([Math.sin(a) * width * 1.06, y - low, z + Math.cos(a) * (width + out)]);
  }
  return sheet(rows, "each");
}

/**
 * The same sheet with a hem that goes straight down all round into the egg it lies on, for a wing or a stripe. The hem of
 * a patch leans towards the middle of its egg, and on a wing, which is long and thin, it would show beside the edge.
 */
function hemmed(sheet: THREE.BufferGeometry, on: Egg): THREE.BufferGeometry {
  const index = Array.from(sheet.index!.array);
  const rim = new Map<string, readonly [from: number, to: number]>();
  index.forEach((from, i) => {
    const to = index[i % 3 === 2 ? i - 2 : i + 1];
    // Two triangles that share an edge run along it in opposite ways. The edges left over are the rim.
    if (!rim.delete(`${to} ${from}`)) rim.set(`${from} ${to}`, [from, to]);
  });
  const [positions, normals] = [sheet.attributes.position, sheet.attributes.normal].map((own) => Array.from(own.array));
  const under = new Map<number, number>();
  for (const [from] of rim.values()) {
    under.set(from, positions.length / 3);
    const p = new THREE.Vector3().fromArray(positions, from * 3);
    const inwards = new THREE.Vector3(...on.centre.map((middle, k) => (middle - p.getComponent(k)) / on.radii[k] ** 2)).setLength(0.025);
    positions.push(...p.add(inwards).toArray());
    normals.push(...normals.slice(from * 3, from * 3 + 3));
  }
  for (const [from, to] of rim.values()) index.push(from, under.get(to)!, to, from, under.get(from)!, under.get(to)!);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  geometry.setIndex(index);
  return paint(geometry, new THREE.Color().fromBufferAttribute(sheet.attributes.color, 0));
}

/** A band of colour that lies on an egg along the middle of it, over the top from front to back: from and to are how far round, 0 straight ahead and half a turn straight behind. */
function stripe(of: Egg, from: number, to: number, wide: (t: number) => number, color: string, steps = 8, [edge, ridge] = [0.003, 0.014]): THREE.BufferGeometry {
  const { centre: [cx, cy, cz], radii: [rx, ry, rz] } = of;
  const rows = Array.from({ length: steps + 1 }, (_, i) => {
    const t = i / steps;
    const round = from + (to - from) * t;
    // Proud of the skin in the middle, and hardly so at both edges.
    return [-1, 0, 1].map((k): Vec3 => {
      const x = k * wide(t);
      const [inward, proud] = [Math.sqrt(1 - (x / rx) ** 2), k ? edge : ridge];
      return [cx + x, cy + Math.sin(round) * (ry * inward + proud), cz + Math.cos(round) * (rz * inward + proud)];
    });
  });
  return hemmed(part(skin(rows, true), color), of);
}

/** A sheet of thin skin stretched between two lines of points, seen from both sides, with a hem along the second of them. */
function stretched(held: readonly Vec3[], free: readonly Vec3[], hem: number, color: string, hemColor: string): THREE.BufferGeometry[] {
  const between = held.map((p, i) => p.map((v, k) => v + (free[i][k] - v) * (1 - hem)) as Vec3);
  return [paint(sheet([held, between], "each"), color), paint(sheet([between, free], "each"), hemColor)];
}

/** A pair of broad ears, or whatever else stands up on either side of a head: a flat round leaf, and a smaller one on the front of it. */
function leaves(p: Vec3, size: readonly [wide: number, tall: number], lean: number, color: string, inside: string, detail = 2): THREE.BufferGeometry[] {
  const [wide, tall] = size;
  const leaf: Egg = { centre: [0, 0, 0], radii: [wide, tall, 0.05] };
  return BOTH.flatMap((side) => {
    const stand = { p: [side * p[0], p[1], p[2]] as Vec3, r: [-0.05, side * 0.25, -side * lean] as Vec3 };
    const lining = lookingOut(leaf, { centre: [0, -tall * 0.06, 0.03], radii: [wide * 0.66, tall * 0.72, 0.036] }, inside, { sides: 8 + detail * 4, rings: detail, proud: 0.004 });
    return [part(egg(leaf, detail), color, stand), at(lining, stand)];
  });
}

/** A tail or a horn with a darker end, which begins in a level line at one of its joints. */
function dippedTube(joints: readonly TubeJoint[], from: number, color: string, end: string, sides: number, steps: number): THREE.BufferGeometry {
  const [before, line, after] = [-1, 0, 1].map((k) => new THREE.Vector3(...joints[from + k].p));
  const along = after.sub(before);
  return paintFaces(tube(joints, sides, steps), (p) => (p.clone().sub(line).dot(along) > 0 ? end : color));
}

/** A ring of fleece, lying in the xy plane as a torus does: as thick as an arm, and all in lumps. */
function fleecy(radius: number, thick: number, lumps: number): THREE.BufferGeometry {
  const geometry = torus(radius, thick, lumps * 3, 6);
  const positions = geometry.attributes.position;
  const p = new THREE.Vector3();
  const core = new THREE.Vector3();
  for (let i = 0; i < positions.count; i++) {
    p.fromBufferAttribute(positions, i);
    const angle = Math.atan2(p.y, p.x);
    core.set(Math.cos(angle) * radius, Math.sin(angle) * radius, 0);
    p.sub(core).multiplyScalar(1 + 0.2 * Math.cos(angle * lumps)).add(core);
    positions.setXYZ(i, p.x, p.y, p.z);
  }
  geometry.computeVertexNormals();
  return geometry;
}

/** A smile on the front of an egg. */
const smile = (of: Egg, y: number, wide: number, color: string, thick = 0.012) => part(torus(wide, thick, 12, 4, Math.PI), color, { p: [0, y, skinZ(of, 0, y) + 0.002], r: [0.3, 0, Math.PI], s: [1, 0.75, 1] });

/** A waistcoat: a body once more, turned on its own outline a little bigger, and left open in front by so much of a turn. */
function waistcoat(outline: readonly (readonly [out: number, up: number])[], deep: number, open: number, sides: number): THREE.BufferGeometry {
  const rows = outline.map(([out, up]) =>
    Array.from({ length: sides + 1 }, (_, i): Vec3 => {
      const angle = open / 2 + (TURN - open) * (i / sides);
      return [Math.sin(angle) * out, up, Math.cos(angle) * out * deep];
    }),
  );
  return sheet(rows, "each");
}

// ---------------------------------------------------------------------------
// Suki the Sugar Glider: blue-grey, with a dark stripe from her nose to her
// tail, and between her arms and her sides the skin she sails on
// ---------------------------------------------------------------------------

export function buildSugarGlider(c: ColoursOf<"sugarglider"> = FRIENDS.sugarglider): FriendModel {
  const trunk: Egg = { centre: [0, 0.6, 0], radii: [0.35, 0.53, 0.33] };
  const head: Egg = { centre: [0, 1.27, 0.05], radii: [0.4, 0.33, 0.34] };
  const snout: Egg = { centre: [0, 1.165, 0.37], radii: [0.12, 0.09, 0.1] };
  const tail: TubeJoint[] = [
    { p: [0.03, 0.24, -0.26], r: 0.075 },
    { p: [0.24, 0.15, -0.46], r: 0.095 },
    { p: [0.5, 0.26, -0.5], r: 0.11 },
    { p: [0.66, 0.56, -0.46], r: 0.112 },
    { p: [0.68, 0.87, -0.42], r: 0.11 },
    { p: [0.67, 1.12, -0.4], r: 0.1 },
    { p: [0.58, 1.3, -0.38], r: 0.055 },
  ];
  const neck = { y: 0.985, z: 0.02, wide: 0.25, thick: 0.072 };
  const body = merge([
    paintGradient(egg(trunk, 3), c.shade, c.fur),
    lookingOut(trunk, { centre: [0, 0.57, 0.11], radii: [0.26, 0.42, 0.25] }, c.belly, { sides: 20 }),
    stripe(trunk, 2.0, 3.75, () => 0.075, c.stripe, 8),
    paintGradient(egg(head, 3), c.shade, c.fur),
    patch(head, placeAt(head, 0, 1.225), 0.3, 0.195, c.face, { sides: 24, rings: 4, proud: 0.004 }),
    stripe(head, 0, 3.5, (t) => 0.022 + 0.064 * Math.sin(t * 2.76), c.stripe, 14, [0.007, 0.016]),
    ...leaves([0.31, 1.62, 0], [0.165, 0.195], 0.42, c.fur, c.earInside),
    lookingOut(head, snout, c.face, { proud: 0.003 }),
    part(ball(0.042, 1), c.nose, { p: [0, 1.205, 0.455], s: [1.2, 0.85, 0.75] }),
    smile(snout, 1.135, 0.042, c.mouth),
    ...cheeks(head, 0.24, 1.16, c.cheek, 0.056),
    // Her tail, thick and soft, curls up beside her where it shows.
    dippedTube(tail, 4, c.fur, c.stripe, 8, 2),
    // The skin at her sides, from under her arms to her ankles. The rest of it moves with her arms.
    ...BOTH.flatMap((side) =>
      stretched(
        ([[0.26, 0.1, 0], [0.3, 0.28, 0], [0.32, 0.45, 0], [0.32, 0.62, 0], [0.3, 0.74, 0]] as const).map(([x, y, z]) => [side * x, y, z]),
        ([[0.3, 0.04, 0.02], [0.44, 0.2, 0.02], [0.52, 0.38, 0.01], [0.57, 0.57, 0], [0.59, 0.71, 0]] as const).map(([x, y, z]) => [side * x, y, z]),
        0.13,
        c.skin,
        c.hem,
      ),
    ),
    // Her scarf, in the stripes of the windsock: round her neck, and one end of it blowing out behind her.
    paintFaces(at(torus(neck.wide, neck.thick, 28, 6), { p: [0, neck.y, neck.z], r: [Math.PI / 2, 0, 0], s: [1.06, 1, 1] }), (p) => (Math.floor(((Math.atan2(p.x, p.z - neck.z) / TURN + 1) % 1) * 14) % 2 ? c.scarf : c.scarfPale)),
    ...Array.from({ length: 5 }, (_, i) => {
      const edge = (t: number): Vec3[] => {
        const [x, y, z] = [-0.12 - 0.4 * t, 1.0 + 0.05 * Math.sin(t * 5) + 0.05 * t, -0.18 - 0.42 * t];
        return [[x, y - 0.06 - 0.02 * t, z], [x, y + 0.06 + 0.02 * t, z]];
      };
      return paint(sheet([edge(i / 5), edge((i + 1) / 5)], "each"), i % 2 ? c.scarfPale : c.scarf);
    }),
    ...feet(c.paw, 0.17, 0.1),
  ]);
  const arm = merge([
    part(capsule(0.07, 0.26, 8, 2), c.fur, { p: [0, -0.2, 0] }),
    part(ball(0.085, 1), c.paw, { p: [0, -0.4, 0.01] }),
    paint(sheet([[[0.04, 0, 0.004], [0.2, -0.08, 0.004]], [[0, -0.4, 0.004], [0.24, -0.27, 0.004]]], "each"), c.skin),
  ]);
  return friend({ body, eyes: eyesOn(head, 0.15, 1.3, 0.09, -0.002), eyeY: 1.3, arm, shoulder: [0.25, 0.93, 0.02], radius: 0.7, armRest: 1.05 });
}

// ---------------------------------------------------------------------------
// Amelia the Goose: plump and soft grey, on short legs, in a leather flying cap
// with her goggles pushed up, and a collar of fleece
// ---------------------------------------------------------------------------

/** One webbed foot: three toes with the skin between them, flat on the ground. */
function webbedFoot(x: number, z: number, color: string): THREE.BufferGeometry[] {
  const [heel, ...toes]: Vec3[] = [[x, 0.05, z - 0.06], [x - 0.12, 0.022, z + 0.17], [x, 0.022, z + 0.22], [x + 0.12, 0.022, z + 0.17]];
  const dips: Vec3[] = [[x - 0.05, 0.026, z + 0.15], [x + 0.05, 0.026, z + 0.15]];
  return [
    ...toes.map((toe) => part(rod(heel, toe, 0.024, 5), color)),
    ...toes.map((toe) => part(ball(0.027, 0), color, { p: toe, s: [1, 0.8, 1] })),
    paint(sheet([[toes[0], dips[0], toes[1], dips[1], toes[2]], [heel, heel, heel, heel, heel]]), color),
  ];
}

export function buildGoose(c: ColoursOf<"goose"> = FRIENDS.goose): FriendModel {
  const trunk: Egg = { centre: [0, 0.68, -0.06], radii: [0.4, 0.42, 0.5] };
  const head: Egg = { centre: [0, 1.6, 0.15], radii: [0.245, 0.225, 0.265] };
  const eyeY = 1.6;
  const neck: TubeJoint[] = [
    { p: [0, 0.84, 0.16], r: 0.23 },
    { p: [0, 1.08, 0.24], r: 0.14 },
    { p: [0, 1.32, 0.19], r: 0.12 },
    { p: [0, 1.52, 0.12], r: 0.15 },
  ];
  /** Something made for a ball a metre in radius, laid round her head, so much bigger than it. */
  const onHead = (geometry: THREE.BufferGeometry, bigger: number, color: string, turn = 0) => part(at(geometry, { r: [turn, 0, 0] }), color, { p: head.centre, s: head.radii.map((r) => r * bigger) as Vec3 });
  // Her cap leans back: its rim runs over her forehead, before her ears and round under the back of her head.
  const [lean, rim] = [-0.68, 1.76];
  const dome = turned(Array.from({ length: 8 }, (_, i): [number, number] => [Math.sin(rim * (1 - i / 7)), Math.cos(rim * (1 - i / 7))]), 18);
  const lens = (side: number, up: number, proud: number) => {
    const way = new THREE.Vector3(side * 0.42, Math.sin(up), Math.cos(up)).normalize();
    const out = new THREE.Vector3(way.x / head.radii[0], way.y / head.radii[1], way.z / head.radii[2]).normalize();
    const p = new THREE.Vector3(...head.radii).multiply(way).multiplyScalar(1.07).add(new THREE.Vector3(...head.centre)).addScaledVector(out, proud);
    return { p: p.toArray() as Vec3, r: turnTo(out, UPWARD) };
  };
  const body = merge([
    paintGradient(egg(trunk, 3), c.shade, c.body),
    lookingOut(trunk, { centre: [0, 0.6, 0.05], radii: [0.33, 0.34, 0.43] }, c.breast, { sides: 24 }),
    // A short tail, pale under and grey over.
    ...[-1, 0, 1].map((k) => part(ball(1, 1), c.wing, { p: [k * 0.1, 0.79, -0.56], r: [-1.15, 0, k * 0.28], s: [0.09, 0.2, 0.035] })),
    part(ball(1, 1), c.breast, { p: [0, 0.71, -0.53], r: [-1.15, 0, 0], s: [0.15, 0.15, 0.05] }),
    part(tube(neck, 10, 3), c.body),
    part(egg(head, 2), c.body),
    // Her beak: broad where it begins, and round at its pale end.
    part(tube([{ p: [0, 1.56, 0.35], r: 0.094 }, { p: [0, 1.53, 0.47], r: 0.08 }, { p: [0, 1.51, 0.57], r: 0.058 }], 8, 2), c.beak),
    part(ball(0.05, 1), c.beakTip, { p: [0, 1.512, 0.612], s: [0.95, 0.7, 0.6] }),
    ...cheeks(head, 0.155, 1.525, c.cheek, 0.045),
    // Her flying cap, with a rolled rim, a flap over either ear and a strap under her chin.
    onHead(dome, 1.07, c.leather, lean),
    onHead(at(torus(Math.sin(rim), 0.055, 22, 4), { p: [0, Math.cos(rim), 0], r: [Math.PI / 2, 0, 0] }), 1.07, c.leatherDeep, lean),
    ...BOTH.flatMap((side) => [
      part(ball(1, 1), c.leatherDeep, { p: [side * 0.25, 1.555, 0.13], s: [0.045, 0.12, 0.09] }),
      part(ball(0.022, 0), c.rim, { p: [side * 0.294, 1.53, 0.13] }),
    ]),
    // The goggles on her forehead: their strap runs right round, and there is sky in the glass.
    onHead(at(torus(1, 0.055, 22, 4), { r: [0.85, 0, 0] }), 1.08, c.strap),
    ...BOTH.flatMap((side) => {
      const [frame, glass] = [lens(side, 0.72, 0.012), lens(side, 0.72, 0.03)];
      return [
        part(cylinder(0.07, 0.078, 0.05, 12), c.rim, frame),
        part(ball(1, 1), c.glass, { ...glass, s: [0.056, 0.022, 0.056] }),
      ];
    }),
    // A thick collar of fleece where her neck begins.
    part(fleecy(0.2, 0.088, 9), c.fleece, { p: [0, 1.0, 0.2], r: [Math.PI / 2 + 0.26, 0, 0] }),
    ...BOTH.flatMap((side) => [part(rod([side * 0.16, 0.36, 0.02], [side * 0.17, 0.04, 0.06], 0.036, 6), c.feet), ...webbedFoot(side * 0.17, 0.08, c.feet)]),
  ]);
  // Her wing leans back as a whole. Its dark tip looks out from under the grey, which has a pale edge drawn on its outer side.
  const plain: Egg = { centre: [-0.01, -0.167, 0.008], radii: [0.07, 0.24, 0.2] };
  const wing = at(
    merge([
      part(egg(plain, 2), c.body),
      hemmed(lookingOut(plain, { centre: [0, -0.33, -0.029], radii: [0.055, 0.23, 0.13], turn: [0.25, 0, 0] }, c.wing, { sides: 14, rings: 3, proud: 0.003, hem: false }), plain),
      patch(plain, [-Math.PI / 2, -0.51], 0.1, 0.011, c.wingEdge, { sides: 8, proud: 0.005 }),
    ]),
    { r: [0.35, 0, 0] },
  );
  return friend({ body, eyes: eyesOn(head, 0.12, eyeY, 0.054), eyeY, arm: wing, shoulder: [0.38, 0.95, -0.02], radius: 0.62, armRest: 0.12 });
}

// ---------------------------------------------------------------------------
// Marco the Macaw: red all over, his wings green and blue at their ends, with a
// great hooked beak; a painter's cap, and a brush stuck in it
// ---------------------------------------------------------------------------

export function buildMacaw(c: ColoursOf<"macaw"> = FRIENDS.macaw): FriendModel {
  const trunk: Egg = { centre: [0, 0.72, 0], radii: [0.35, 0.48, 0.34] };
  const head: Egg = { centre: [0, 1.34, 0.05], radii: [0.37, 0.315, 0.32] };
  const eyeY = 1.37;
  const beret = { x: -0.07, y: 1.635, z: 0.0, lean: 0.3 };
  const inBeret = new THREE.Euler(-0.12, 0, beret.lean);
  /** A point of the painter's cap, measured from the middle of its foot before it is put on aslant. */
  const capped = (x: number, y: number, z: number): Vec3 => {
    const p = new THREE.Vector3(x, y, z).applyEuler(inBeret);
    return [p.x + beret.x, p.y + beret.y, p.z + beret.z];
  };
  const on = { p: [beret.x, beret.y, beret.z] as Vec3, r: [inBeret.x, inBeret.y, inBeret.z] as Vec3 };
  const body = merge([
    paintGradient(egg(trunk, 3), c.shade, c.body),
    // His long tail: red in the middle with a blue feather on either side.
    ...[-1, 0, 1].map((k) => part(ball(1, 1), k ? c.blue : c.shade, { p: [k * 0.085, k ? 0.38 : 0.33, k ? -0.4 : -0.43], r: [0.5, 0, k * 0.06], s: [0.07, k ? 0.3 : 0.36, 0.04] })),
    paintGradient(egg(head, 3), c.shade, c.body),
    patch(head, placeAt(head, 0, 1.328), 0.43, 0.132, c.face, { sides: 24, rings: 4, proud: 0.006 }),
    // A row of tiny feathers crosses the white of his face under either eye, as it does on every macaw.
    ...BOTH.map((side) => lyingOn(head, side * 0.255, 1.292, 0.055, c.body, { high: 0.14, rings: 2, proud: 0.009 })),
    ...cheeks(head, 0.225, 1.245, c.cheek, 0.042),
    part(tube([{ p: [0, 1.36, 0.34], r: 0.1 }, { p: [0, 1.375, 0.47], r: 0.108 }, { p: [0, 1.31, 0.59], r: 0.092 }, { p: [0, 1.19, 0.62], r: 0.06 }, { p: [0, 1.11, 0.6], r: 0.038 }], 10, 3), c.beak),
    part(tube([{ p: [0, 1.22, 0.33], r: 0.088 }, { p: [0, 1.175, 0.43], r: 0.08 }, { p: [0, 1.175, 0.52], r: 0.052 }], 8, 2), c.beakDark),
    // The painter's cap, worn aslant, and the brush he keeps in it, wet with the colour of his smoke.
    part(cylinder(0.27, 0.262, 0.07, 18), c.beretRim, on),
    part(ball(1, 2), c.beret, { p: capped(-0.03, 0.085, 0), r: on.r, s: [0.35, 0.11, 0.34] }),
    part(capsule(0.02, 0.05, 5, 2), c.beretRim, { p: capped(-0.03, 0.21, 0), r: [0, 0, 0.5] }),
    ...(() => {
      const [from, to]: Vec3[] = [[0.25, 1.52, 0.12], [0.36, 1.86, 0.02]];
      const along = (t: number): Vec3 => from.map((v, k) => v + (to[k] - v) * t) as Vec3;
      return [
        part(rod(from, along(0.72), 0.019, 6), c.brush),
        part(rod(along(0.7), along(0.84), 0.027, 6), c.ferrule),
        part(tube([{ p: along(0.84), r: 0.021 }, { p: along(1), r: 0.046 }, { p: along(1.16), r: 0.02 }], 7, 2), c.paint),
      ];
    })(),
    // Two toes before and two behind.
    ...BOTH.flatMap((side) => [
      part(rod([side * 0.14, 0.32, 0], [side * 0.15, 0.06, 0.02], 0.045, 6), c.leg),
      ...[[0.16, 0.24], [0.16, -0.24], [-0.1, 0.5], [-0.1, -0.5]].map(([long, turn]) => part(capsule(0.03, Math.abs(long) * 0.8, 5, 2), c.leg, { p: [side * 0.15 + Math.sin(turn) * long * 0.5, 0.03, 0.02 + Math.cos(turn) * long * 0.6], r: [Math.PI / 2, 0, -turn] })),
    ]),
  ]);
  // His wing is red, then green, then blue, each lying over the next, and leans back as a whole.
  const [upper, lower]: Egg[] = [{ centre: [-0.01, -0.119, 0.014], radii: [0.075, 0.2, 0.17] }, { centre: [-0.008, -0.272, 0.003], radii: [0.068, 0.14, 0.145] }];
  const wing = at(
    merge([
      part(egg(upper, 2), c.body),
      hemmed(lookingOut(upper, lower, c.green, { sides: 14, rings: 3, proud: 0.003, hem: false }), upper),
      hemmed(lookingOut([upper, lower], { centre: [0, -0.427, -0.029], radii: [0.054, 0.19, 0.11], turn: [0.2, 0, 0] }, c.blue, { sides: 14, rings: 3, proud: 0.003, hem: false }), lower),
    ]),
    { r: [0.12, 0, 0] },
  );
  return friend({ body, eyes: eyesOn(head, 0.19, eyeY, 0.06, 0.006), eyeY, arm: wing, shoulder: [0.35, 1.02, 0.02], radius: 0.58, armRest: 0.12 });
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
    part(turned([[0.225, -0.035], [0.27, 0.033], [0.254, 0.053], [0.19, 0.075], [0.092, 0.088], [0, 0.092]], 20), c.cap, { p: [0, cap.y + 0.068, cap.z - 0.007], r: [cap.tilt, 0, 0] }),
    part(peak(0.215, 0.11, -0.01, 0, 0.065), c.visor, { p: [0, cap.y, cap.z], r: [cap.tilt, 0, 0] }),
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

// ---------------------------------------------------------------------------
// Quinn the Quokka: round, with full cheeks and always a wide smile; in a
// photographer's waistcoat, both paws on the camera
// ---------------------------------------------------------------------------

export function buildQuokka(c: ColoursOf<"quokka"> = FRIENDS.quokka): FriendModel {
  const trunk: Egg = { centre: [0, 0.55, 0], radii: [0.45, 0.51, 0.42] };
  const head: Egg = { centre: [0, 1.28, 0.05], radii: [0.42, 0.34, 0.36] };
  const muzzle: Egg = { centre: [0, 1.185, 0.2], radii: [0.21, 0.165, 0.255] };
  const pouches = BOTH.map((side): Egg => ({ centre: [side * 0.175, 1.15, 0.19], radii: [0.185, 0.16, 0.185] }));
  const eyeY = 1.375;
  const camera: Vec3 = [0, 0.7, 0.5];
  /** How far forward the lower part of the face is at (x, y): the nose's own round or one of the cheeks'. */
  const front = (x: number, y: number) => Math.max(...[muzzle, ...pouches].map((of) => skinZ(of, x, y)));
  /** A piece of the open mouth, lying on the face between two curves, from one corner of the smile to the other. */
  const mouth = (wide: number, top: (x: number) => number, bottom: (x: number) => number, proud: number, across: number, color: string) =>
    paint(
      skin(
        Array.from({ length: 4 }, (_, row) =>
          Array.from({ length: across + 1 }, (_, i): Vec3 => {
            const x = -wide + (2 * wide * i) / across;
            const y = bottom(x) + (top(x) - bottom(x)) * (row / 3);
            return [x, y, front(x, y) + proud];
          }),
        ),
        true,
      ),
      color,
    );
  const lip = (x: number) => 1.112 + 2.6 * x * x;
  const chin = (x: number) => 1.032 + 5.8 * x * x;
  const body = merge([
    paintGradient(egg(trunk, 3), c.shade, c.fur),
    lookingOut(trunk, { centre: [0, 0.5, 0.13], radii: [0.33, 0.42, 0.31] }, c.belly, { sides: 20 }),
    paint(waistcoat([[0.42, 0.3], [0.485, 0.45], [0.49, 0.62], [0.435, 0.8], [0.31, 0.98]], 0.94, 1.35, 16), c.vest),
    ...BOTH.map((side) => part(box(0.13, 0.11, 0.03), c.pocket, { p: [side * 0.375, 0.45, 0.295], r: [0, side * 0.88, 0] })),
    paintGradient(egg(head, 3), c.shade, c.fur),
    lookingOut([head, ...pouches], muzzle, c.face, { sides: 20, proud: 0.0015 }),
    ...pouches.map((of) => lookingOut(head, of, c.face, { sides: 16, proud: 0.0015 })),
    // Two small round ears, far apart.
    ...leaves([0.29, 1.56, 0], [0.1, 0.105], 0.4, c.fur, c.earInside),
    part(ball(1, 1), c.nose, { p: [0, 1.265, 0.44], s: [0.06, 0.042, 0.036] }),
    // The smile that everybody knows a quokka by.
    mouth(0.158, lip, chin, 0.012, 10, c.mouth),
    mouth(0.075, () => 1.082, (x) => 1.04 + 6 * x * x, 0.017, 4, c.tongue),
    ...pouches.map((of, i) => lyingOn(of, BOTH[i] * 0.262, 1.205, 0.052, c.cheek, { rings: 2 })),
    // The camera, and the strap it hangs by.
    part(box(0.29, 0.18, 0.11), c.camera, { p: camera }),
    part(box(0.292, 0.05, 0.112), c.silver, { p: [camera[0], camera[1] + 0.07, camera[2]] }),
    part(box(0.1, 0.05, 0.08), c.silver, { p: [camera[0], camera[1] + 0.115, camera[2]] }),
    part(cylinder(0.03, 0.03, 0.025, 8), c.button, { p: [camera[0] - 0.1, camera[1] + 0.105, camera[2]] }),
    part(cylinder(0.075, 0.082, 0.09, 14), c.silver, { p: [camera[0], camera[1] - 0.02, camera[2] + 0.085], r: [Math.PI / 2, 0, 0] }),
    part(ball(1, 1), c.glass, { p: [camera[0], camera[1] - 0.02, camera[2] + 0.128], s: [0.06, 0.06, 0.024] }),
    ...BOTH.map((side) => part(tube([{ p: [side * 0.14, camera[1] + 0.05, camera[2]], r: 0.018 }, { p: [side * 0.25, 0.86, 0.34], r: 0.018 }, { p: [side * 0.27, 0.99, 0.06], r: 0.018 }, { p: [side * 0.13, 1.03, -0.21], r: 0.018 }, { p: [0, 1.035, -0.26], r: 0.018 }], 5, 2), c.strap)),
    // Long hopping feet, and a thin tail that lies round to one side.
    ...BOTH.map((side) => part(ball(1, 2), c.foot, { p: [side * 0.2, 0.06, 0.14], s: [0.115, 0.06, 0.25] })),
    part(tube([{ p: [0, 0.2, -0.35], r: 0.07 }, { p: [0.16, 0.08, -0.52], r: 0.052 }, { p: [0.42, 0.05, -0.56], r: 0.04 }, { p: [0.62, 0.06, -0.46], r: 0.028 }], 7, 2), c.shade),
  ]);
  // Arms bent at the elbow, so that the paws meet at the camera.
  const arm = merge([
    part(tube([{ p: [0, 0, 0], r: 0.075 }, { p: [-0.02, -0.17, 0.06], r: 0.074 }, { p: [0.05, -0.25, 0.22], r: 0.064 }, { p: [0.15, -0.27, 0.34], r: 0.056 }], 8, 2), c.fur),
    part(ball(0.075, 1), c.shade, { p: [0.18, -0.27, 0.385] }),
  ]);
  return friend({ body, eyes: eyesOn(head, 0.18, eyeY, 0.07), eyeY, arm, shoulder: [0.41, 0.93, 0.08], radius: 0.66, armRest: 0.1 });
}

// ---------------------------------------------------------------------------
// Yasmin the Yak: long dark hair all round her down to her hooves, two wide
// horns, and the headset with which she calls the planes down
// ---------------------------------------------------------------------------

export function buildYak(c: ColoursOf<"yak"> = FRIENDS.yak): FriendModel {
  const trunk: Egg = { centre: [0, 0.7, -0.02], radii: [0.48, 0.58, 0.44] };
  const head: Egg = { centre: [0, 1.38, 0.1], radii: [0.34, 0.31, 0.32] };
  const face: Egg = { centre: [0, 1.36, 0.17], radii: [0.31, 0.25, 0.295] };
  const muzzle: Egg = { centre: [0, 1.215, 0.35], radii: [0.215, 0.145, 0.165] };
  const eyeY = 1.42;
  // Hair in long locks: one row over another, the lowest nearly on the ground.
  const locks = ([[0.98, 0.4, 13, 0.4], [0.7, 0.455, 14, 0.42], [0.38, 0.46, 15, 0.4]] as const).flatMap(([y, out, count, long], row) =>
    Array.from({ length: count }, (_, i) => {
      const angle = ((i + (row % 2) * 0.5) / count) * TURN;
      const way = new THREE.Vector3(Math.sin(angle) * 0.2, -1, Math.cos(angle) * 0.2);
      return part(cone(0.15, long, 5), (i + row) % 3 === 0 ? c.fringe : row % 2 ? c.shade : c.hair, { p: [Math.sin(angle) * (out + 0.03), y - long * 0.36, -0.02 + Math.cos(angle) * (out * 0.92 + 0.03)], r: turnTo(way, UPWARD), s: [1, 1, 0.6] });
    }),
  );
  const cup = { x: 0.365, y: 1.4, z: 0.06 };
  const body = merge([
    paintGradient(egg(trunk, 3), c.shade, c.hair),
    ...locks,
    paintGradient(egg(head, 3), c.shade, c.hair),
    lookingOut(head, face, c.face, { sides: 24, proud: 0.004 }),
    lookingOut([head, face], muzzle, c.muzzle, { sides: 20, proud: 0.003 }),
    ...BOTH.map((side) => lyingOn(muzzle, side * 0.075, 1.265, 0.028, c.nostril, { thick: 0.4, rings: 2 })),
    smile(muzzle, 1.15, 0.06, c.mouth),
    ...cheeks(face, 0.225, 1.305, c.cheek, 0.05),
    // Her forelock, parted over her eyes.
    ...[-0.2, -0.12, -0.04, 0.05, 0.13, 0.21].map((x, i) => part(cone(0.065, 0.24, 5), i % 2 ? c.fringe : c.hair, { p: [x, 1.6 - Math.abs(x) * 0.12, 0.33 - Math.abs(x) * 0.45], r: [Math.PI - 0.55, 0, x * 1.7], s: [1, 1, 0.6] })),
    part(ball(1, 1), c.hair, { p: [0, 1.67, 0.1], s: [0.22, 0.09, 0.2] }),
    // Her horns grow out sideways, curve up and end round.
    ...BOTH.flatMap((side) => [
      dippedTube([{ p: [side * 0.18, 1.6, 0.04], r: 0.085 }, { p: [side * 0.42, 1.66, 0.03], r: 0.078 }, { p: [side * 0.6, 1.8, 0.05], r: 0.064 }, { p: [side * 0.645, 1.95, 0.08], r: 0.052 }, { p: [side * 0.6, 2.07, 0.11], r: 0.036 }], 2, c.horn, c.hornTip, 8, 3),
      // Ears that hang a little, under the horns.
      part(ball(1, 1), c.hair, { p: [side * 0.44, 1.5, -0.02], r: [0, side * 0.2, -side * 1.15], s: [0.07, 0.15, 0.05] }),
      // The headset: a red cup with a soft cushion over either ear.
      part(cylinder(0.12, 0.12, 0.05, 14, true), c.cushion, { p: [side * (cup.x - 0.035), cup.y, cup.z], r: [0, 0, Math.PI / 2] }),
      part(ball(1, 2), c.cup, { p: [side * cup.x, cup.y, cup.z], s: [0.06, 0.115, 0.115] }),
    ]),
    part(torus(cup.x, 0.026, 18, 5, Math.PI), c.band, { p: [0, cup.y, cup.z - 0.1], r: [-0.16, 0, 0], s: [1, 0.98, 1] }),
    part(tube([{ p: [-cup.x, cup.y - 0.09, cup.z + 0.04], r: 0.014 }, { p: [-0.33, 1.18, 0.34], r: 0.014 }, { p: [-0.17, 1.12, 0.52], r: 0.014 }], 5, 3), c.band),
    part(ball(0.045, 1), c.microphone, { p: [-0.14, 1.115, 0.545], s: [1.2, 1, 1] }),
    // Hooves under the hair.
    ...BOTH.map((side) => part(cylinder(0.11, 0.14, 0.26, 10), c.hoof, { p: [side * 0.2, 0.13, 0.16] })),
  ]);
  const arm = merge([
    part(capsule(0.09, 0.26, 8, 2), c.hair, { p: [0, -0.21, 0] }),
    ...[-1, 0, 1].map((k) => part(cone(0.075, 0.3, 5), k ? c.shade : c.fringe, { p: [-0.02 - 0.02 * Math.abs(k), -0.3, k * 0.07], r: [Math.PI, 0, 0.08], s: [0.8, 1, 0.8] })),
    part(cylinder(0.075, 0.09, 0.1, 9), c.hoof, { p: [0, -0.45, 0.01] }),
  ]);
  return friend({ body, eyes: eyesOn(face, 0.135, eyeY, 0.066, -0.004), eyeY, arm, shoulder: [0.45, 0.98, 0.06], radius: 0.78, armRest: 0.22 });
}

// ---------------------------------------------------------------------------
// Rufus the Rhino: broad and grey, with a great horn and a small one, and the
// orange waistcoat of those who load planes
// ---------------------------------------------------------------------------

export function buildRhino(c: ColoursOf<"rhino"> = FRIENDS.rhino): FriendModel {
  const trunk: Egg = { centre: [0, 0.68, 0], radii: [0.54, 0.6, 0.47] };
  const head: Egg = { centre: [0, 1.42, 0.05], radii: [0.36, 0.32, 0.34] };
  const snout: Egg = { centre: [0, 1.3, 0.35], radii: [0.27, 0.2, 0.26] };
  const eyeY = 1.49;
  const outline: [number, number][] = [[0.52, 0.36], [0.57, 0.5], [0.587, 0.62], [0.58, 0.74], [0.55, 0.86], [0.49, 0.99], [0.38, 1.12]];
  /** A pale band round the waistcoat, a little proud of it, between two of its rows. */
  const banded = (row: number) => {
    const [[a, low], [b, high]] = [outline[row], outline[row + 1]];
    return paint(waistcoat([[a + 0.012, low + 0.02], [b + 0.012, high - 0.02]], 0.88, 0.94, 22), c.band);
  };
  const body = merge([
    paintGradient(egg(trunk, 3), c.shade, c.skin),
    // His tummy reaches under the waistcoat on both sides.
    patch(trunk, placeAt(trunk, 0, 0.47), 0.32, 0.33, c.belly, { sides: 20, rings: 4 }),
    paint(waistcoat(outline, 0.88, 0.9, 22), c.vest),
    banded(1),
    banded(3),
    paintGradient(egg(head, 3), c.shade, c.skin),
    paintGradient(egg(snout, 2), c.skin, c.face),
    ...BOTH.map((side) => lyingOn(snout, side * 0.12, 1.345, 0.03, c.nostril, { high: 0.75, thick: 0.4, rings: 2 })),
    smile(snout, 1.235, 0.075, c.mouth, 0.013),
    ...cheeks(head, 0.265, 1.385, c.cheek, 0.055),
    // The great horn on his nose leans back a little, and the small one stands behind it.
    part(tube([{ p: [0, 1.42, 0.5], r: 0.11 }, { p: [0, 1.56, 0.565], r: 0.088 }, { p: [0, 1.71, 0.575], r: 0.06 }, { p: [0, 1.82, 0.55], r: 0.036 }], 10, 3), c.horn),
    part(tube([{ p: [0, 1.6, 0.3], r: 0.075 }, { p: [0, 1.72, 0.325], r: 0.05 }, { p: [0, 1.79, 0.32], r: 0.033 }], 8, 2), c.horn),
    // Ears like two little trumpets.
    ...leaves([0.27, 1.72, -0.03], [0.095, 0.145], 0.4, c.skin, c.earInside),
    ...BOTH.flatMap((side) => [
      part(cylinder(0.17, 0.19, 0.22, 12), c.shade, { p: [side * 0.26, 0.11, 0.06] }),
      ...[-1, 0, 1].map((k) => part(ball(1, 0), c.toe, { p: [side * 0.26 + k * 0.1, 0.055, 0.215 - Math.abs(k) * 0.035], s: [0.046, 0.054, 0.042] })),
    ]),
    part(tube([{ p: [0, 0.5, -0.44], r: 0.035 }, { p: [0.03, 0.34, -0.55], r: 0.027 }, { p: [0.05, 0.22, -0.56], r: 0.04 }], 6, 2), c.shade),
  ]);
  const arm = merge([
    part(capsule(0.115, 0.24, 9, 2), c.skin, { p: [0, -0.22, 0] }),
    part(ball(0.125, 1), c.shade, { p: [0, -0.42, 0.01] }),
    ...[-1, 0, 1].map((k) => part(ball(0.034, 0), c.toe, { p: [k * 0.06, -0.475, 0.095 - Math.abs(k) * 0.02] })),
  ]);
  return friend({ body, eyes: eyesOn(head, 0.185, eyeY, 0.06), eyeY, arm, shoulder: [0.54, 1.0, 0.04], radius: 0.8, armRest: 0.2 });
}

// ---------------------------------------------------------------------------
// Suki's five little gliders
// ---------------------------------------------------------------------------

/** A little glider in a single piece: mostly head, with its arms spread and the skin between them and its feet like a kite. */
export function buildGlider(c: ColoursOf<"glider"> = FRIENDS.glider): THREE.BufferGeometry {
  const trunk: Egg = { centre: [0, 0.19, 0], radii: [0.115, 0.165, 0.11] };
  const head: Egg = { centre: [0, 0.42, 0.03], radii: [0.17, 0.142, 0.148] };
  return merge([
    paintGradient(egg(trunk, 1), c.shade, c.fur),
    patch(trunk, placeAt(trunk, 0, 0.17), 0.075, 0.11, c.belly, { sides: 16, rings: 2, proud: 0.002 }),
    stripe(trunk, 2.1, 3.7, () => 0.03, c.stripe, 4, [0, 0.004]),
    paintGradient(egg(head, 2), c.shade, c.fur),
    patch(head, placeAt(head, 0, 0.402), 0.13, 0.088, c.face, { sides: 18, rings: 2, proud: 0.003 }),
    stripe(head, 0.1, 3.5, (t) => 0.011 + 0.026 * Math.sin(t * 2.76), c.stripe, 9, [0.007, 0.01]),
    ...leaves([0.125, 0.57, 0.01], [0.07, 0.082], 0.4, c.fur, c.earInside, 1),
    part(ball(0.018, 0), c.nose, { p: [0, 0.392, skinZ(head, 0, 0.392) + 0.01], s: [1.3, 0.9, 0.9] }),
    ...BOTH.map((side) => lyingOn(head, side * 0.1, 0.36, 0.027, c.cheek, { sides: 8, rings: 1, proud: 0.005 })),
    ...littleEyes(0.066, 0.43, skinZ(head, 0.066, 0.43) - 0.01, 0.037),
    ...BOTH.flatMap((side) => [
      part(rod([side * 0.08, 0.29, 0], [side * 0.235, 0.33, 0.01], 0.026, 6), c.fur),
      part(ball(0.036, 0), c.paw, { p: [side * 0.25, 0.335, 0.01] }),
      part(ball(0.046, 0), c.paw, { p: [side * 0.065, 0.032, 0.03], s: [1, 0.7, 1.3] }),
      ...stretched(
        ([[0.07, 0.27, 0], [0.09, 0.19, 0], [0.07, 0.08, 0]] as const).map(([x, y, z]) => [side * x, y, z]),
        ([[0.235, 0.31, 0.01], [0.2, 0.17, 0.005], [0.1, 0.035, 0.01]] as const).map(([x, y, z]) => [side * x, y, z]),
        0.18,
        c.skin,
        c.hem,
      ),
    ]),
    dippedTube([{ p: [0, 0.09, -0.08], r: 0.026 }, { p: [0.03, 0.08, -0.17], r: 0.036 }, { p: [0.05, 0.145, -0.247], r: 0.036 }, { p: [0.05, 0.22, -0.27], r: 0.02 }], 2, c.fur, c.stripe, 6, 2),
  ]);
}

/** Who lives at Skylark Airfield, for the list of all friends. */
export const AIRFIELD_FRIENDS_BY_ANIMAL = {
  sugarglider: () => buildSugarGlider(),
  goose: () => buildGoose(),
  macaw: () => buildMacaw(),
  stork: () => buildStork(),
  quokka: () => buildQuokka(),
  yak: () => buildYak(),
  rhino: () => buildRhino(),
} as const;
