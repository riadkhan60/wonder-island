/**
 * The karts of Turbo Canyon, and everyone who drives one against Milo in the
 * Canyon Cup: the canyon's own three racers, Skip the jackrabbit, Pepper the
 * meerkat and Monty the tortoise, in their helmets; the three marmots who
 * race down the sled run in Breezy Peaks; and every friend from every world
 * of the island, each sat down in a kart of their own.
 *
 * Every model faces +z. A kart stands on y = 0, all of it inside the reach
 * of its bumpers, so nothing of it pokes into whatever it bumps. Its wheels
 * are separate, so that they can spin and the front ones can steer. A racer
 * sits with their seat at the origin. Every kart is the same but for its
 * colours, the colour of the pennant flying high over it on its whip as well,
 * so that a child can tell from far off whose kart is whose: Milo's own red,
 * the canyon's racers' and the marmots' own colours, and for the friends the
 * colour of the world they come from. A grown-up whose little ones Milo has
 * brought home takes them along, in wicker baskets hung on their kart.
 */
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { clamp } from "@/game/core/math";
import { CUP_WORLDS, type RacerId } from "@/game/logic/cupField";
import type { MarmotId } from "@/game/logic/sledRace";
import type { LittleKind, Species } from "@/game/world/types";
import { lookingOut, lyingOn, patch, placeAt, type Bump } from "../../characters/eggs";
import { grown } from "../../characters/harbourFriends";
import { littleEyes } from "../../characters/littleParts";
import { buildPeacock } from "../../characters/castleFriends";
import { getFriendModel, getLittleOneGeometry, restingArm, type FriendModel } from "../../characters/friendParts";
import { at, ball, box, clipBelow, cylinder, disc, dome, merge, paintGradient, part, rod, softBox, torus, tube, turned, twoSided, type Vec3 } from "../../lib/geometry";
import { finish } from "../../lib/background";
import { MILO } from "../../lib/palette";
import { simplified, welded } from "../../lib/simplify";
import { buildMarmot } from "../peaks/creatures";
import { RACERS as SLED_COLOURS } from "../peaks/palette";
import { JACKRABBIT, KART_BASKET, KART_TEAMS, KART_TRIM, KARTS, MEERKAT, TORTOISE } from "./palette";

/** Whoever drives a kart: Milo, or anyone racing him in the Canyon Cup. */
export type Driver = "milo" | RacerId;

/** The colours of a kart: its own, and its trim a shade darker. */
export interface KartLook {
  color: string;
  dark: string;
}

/** The canyon's own racers, who wear helmets. */
type CanyonRacer = "skip" | "pepper" | "monty";
const isCanyonRacer = (driver: Driver): driver is CanyonRacer => driver === "skip" || driver === "pepper" || driver === "monty";
const isMarmot = (driver: Driver): driver is MarmotId => driver !== "milo" && driver in SLED_COLOURS;

/** Every friend of every world that has joined the Cup: the world they come from, and what kind of animal they are. */
const HOMES = new Map(CUP_WORLDS.flatMap((world) => world.npcs.map((npc) => [npc.id as RacerId, { world: world.id, species: npc.species }] as const)));

function homeOf(id: RacerId): { world: keyof typeof KART_TEAMS; species: Species } {
  const home = HOMES.get(id);
  if (!home) throw new Error(`Nobody called ${id} races in the Canyon Cup.`);
  return home;
}

/** The colours of a driver's kart: Milo's and the canyon's racers' own, the marmots' the colours of their sleds, and each friend's their world's. */
export function kartLook(driver: Driver): KartLook {
  if (driver === "milo" || isCanyonRacer(driver)) return KARTS[driver];
  if (isMarmot(driver)) return SLED_COLOURS[driver];
  return KART_TEAMS[homeOf(driver).world];
}

/** Where a driver sits: the top of the seat's cushion, and how far behind the kart's middle the driver's own middle is. */
export const KART_SEAT = { y: 0.3, z: -0.12 } as const;

/**
 * Where the driver's hand on the +x side holds the handlebars; the other
 * hand holds the same place on the other side (x < 0). The grips are either
 * side of Milo's round tummy, where his short arms reach, as the rope of his
 * sled is in the mountains; the racers reach out to them too.
 */
export const KART_HANDS: Vec3 = [0.27, 0.62, 0.22];

/** The tub the driver sits in: the height of its top, where a friend sitting in it goes down inside it. */
export const KART_TUB = { top: 0.285 } as const;

/** Each wheel on the +x side (its twin is at -x): where its middle is along the kart, how big it is, and how wide. */
export const KART_WHEELS = {
  front: { x: 0.43, z: 0.5, radius: 0.17, width: 0.14 },
  rear: { x: 0.44, z: -0.46, radius: 0.21, width: 0.2 },
} as const;

/** Turns a part made standing up, round the y axis, to lie along the x axis, like an axle. */
const ACROSS: Vec3 = [0, 0, Math.PI / 2];
/** How far the back of the seat leans back, in radians. */
const LEAN = 0.2;

/** An egg-shaped part: where its middle is, and how far it reaches each way. */
interface Egg {
  centre: Vec3;
  radii: Vec3;
}

const egg = ({ centre, radii }: Egg, detail = 2) => at(ball(1, detail), { p: centre, s: radii });

/** How far forward the skin of an egg comes at (x, y), from the front. */
function skinZ({ centre, radii }: Egg, x: number, y: number): number {
  const across = (x - centre[0]) / radii[0];
  const up = (y - centre[1]) / radii[1];
  return centre[2] + radii[2] * Math.sqrt(Math.max(0, 1 - across * across - up * up));
}

/** Repaints the part of a painted geometry that faces backwards, towards -z. */
function paintBehind(geometry: THREE.BufferGeometry, color: string): THREE.BufferGeometry {
  const normals = geometry.attributes.normal;
  const colors = geometry.attributes.color;
  const paint = new THREE.Color(color);
  for (let i = 0; i < normals.count; i++) if (normals.getZ(i) < -0.5) colors.setXYZ(i, paint.r, paint.g, paint.b);
  return geometry;
}

/** Two dark eyes, each with a spark of light, looking out of the skin of `head` at height y. */
const eyes = (head: Egg, x: number, y: number, size: number) => littleEyes(x, y, skinZ(head, x, y) - size * 0.36, size);

/** A rosy cheek on the skin of `head`, low on its side. */
const cheek = (head: Egg, side: number, x: number, y: number, size: number, color: string) => lyingOn(head, side * x, y, size, color, { rings: 1, hem: true });

// ---------------------------------------------------------------------------
// The karts
// ---------------------------------------------------------------------------

/** A wheel, its middle at the origin and its axle along x: a dark tyre, a cream hub on each side, and a bar across the hub that shows it turning. */
export function buildWheel(which: keyof typeof KART_WHEELS): THREE.BufferGeometry {
  const { radius, width } = KART_WHEELS[which];
  return merge([
    part(cylinder(radius, radius, width, 16), KART_TRIM.tyre, { r: ACROSS }),
    part(cylinder(radius * 0.58, radius * 0.58, width + 0.012, 12), KART_TRIM.cream, { r: ACROSS }),
    part(box(width + 0.02, radius * 0.16, radius), KART_TRIM.metal),
  ]);
}

/**
 * The whip at the back of a kart, by the corner of the seat's back, where it
 * stays out of the way of the driver seen from behind: where it stands, the
 * height of its foot and of its top, and the corners of the pennant it flies.
 */
const WHIP = { x: -0.28, z: -0.66, foot: 0.3, top: 2.15 } as const;
const PENNANT: Vec3[] = [
  [WHIP.x, WHIP.top, WHIP.z],
  [WHIP.x, WHIP.top - 0.22, WHIP.z],
  [WHIP.x - 0.08, WHIP.top - 0.15, WHIP.z - 0.08],
  [WHIP.x - 0.09, WHIP.top - 0.04, WHIP.z - 0.07],
  [WHIP.x - 0.15, WHIP.top - 0.09, WHIP.z - 0.1],
];

/**
 * A kart for `driver`, without its wheels: a low tub and a long nose in their
 * colour, pods a shade darker along its sides, cream bumpers at both ends, a
 * seat that leans back a little, handlebars to steer it by, and a tall whip
 * at the back flying a pennant in their colour.
 */
export function buildKart(driver: Driver): THREE.BufferGeometry {
  const { color, dark } = kartLook(driver);
  const { cream, metal, seat, tyre } = KART_TRIM;
  const nose: Egg = { centre: [0, 0.22, 0.48], radii: [0.22, 0.12, 0.36] };
  // The front bumper wraps round the tip of the nose, a little out from it; the back one is gently bowed.
  const front = [-1.1, -0.55, 0, 0.55, 1.1].map((t) => ({ p: [0.23 * Math.sin(t), 0.17, 0.48 + 0.355 * Math.cos(t)] as Vec3, r: 0.045 }));
  const back: { p: Vec3; r: number }[] = [
    { p: [-0.3, 0.2, -0.74], r: 0.045 },
    { p: [-0.15, 0.2, -0.81], r: 0.045 },
    { p: [0, 0.2, -0.83], r: 0.045 },
    { p: [0.15, 0.2, -0.81], r: 0.045 },
    { p: [0.3, 0.2, -0.74], r: 0.045 },
  ];
  // The handlebars run through both hands and curve forward between them, clear of the driver's tummy.
  const [hx, hy, hz] = KART_HANDS;
  const bar = [-1, -0.45, 0, 0.45, 1].map((k) => {
    const x = k * (hx + 0.06);
    const forward = 0.14 * (1 - k * k) - 0.035 * k * k;
    return { p: [x, hy - 0.025 + 0.03 * k * k, hz + forward] as Vec3, r: 0.022 };
  });
  // A rubber grip round each end of the bar, the hand in its middle.
  const grip = (side: number) => {
    const along = new THREE.Vector3(side * 0.09, 0.012, -0.05).normalize().multiplyScalar(0.06);
    const point = (k: number): Vec3 => [side * hx + along.x * k, hy + along.y * k, hz + along.z * k];
    return part(
      tube(
        [
          { p: point(-1), r: 0.032 },
          { p: point(0), r: 0.035 },
          { p: point(1), r: 0.032 },
        ],
        6,
        1,
      ),
      tyre,
    );
  };
  const pod = (side: number) => [
    part(softBox(0.24, 0.16, 0.42, 0.06, 1), dark, { p: [side * 0.42, 0.22, 0.02] }),
    // A cream disc on the outside of each pod, like a racing number with no number on it.
    part(disc(0.075, 12), cream, { p: [side * 0.542, 0.22, 0.02], r: [0, 0, -side * (Math.PI / 2)] }),
  ];
  return merge([
    // The tub the driver sits in, its floor just under their feet, and the nose in front of it.
    part(softBox(0.6, 0.15, 0.86, 0.06, 1), color, { p: [0, KART_TUB.top - 0.075, -0.09] }),
    part(egg(nose, 1), color),
    ...pod(-1),
    ...pod(1),
    part(tube(front, 6, 1), cream),
    part(tube(back, 6, 1), cream),
    // The seat: a cushion, and a back leaning back a little, in the kart's colour behind.
    part(softBox(0.52, 0.07, 0.5, 0.03, 1), seat, { p: [0, KART_SEAT.y - 0.035, -0.21] }),
    paintBehind(part(softBox(0.52, 0.46, 0.12, 0.04, 1), seat, { p: [0, 0.5, -0.55], r: [-LEAN, 0, 0] }), color),
    // The engine behind the seat, with its little exhaust pipe.
    part(softBox(0.36, 0.16, 0.18, 0.05, 1), dark, { p: [0, 0.27, -0.69] }),
    part(rod([0.12, 0.3, -0.72], [0.15, 0.43, -0.8], 0.03, 6), metal),
    // The handlebars, on a column coming up out of the nose.
    part(tube(bar, 6, 1), metal),
    part(tube([{ p: [0, hy - 0.03, hz + 0.15], r: 0.03 }, { p: [0, 0.46, 0.5], r: 0.03 }, { p: [0, 0.3, 0.62], r: 0.032 }], 6, 1), metal),
    grip(-1),
    grip(1),
    // The whip, clamped to the back of the seat, and its pennant.
    part(rod([WHIP.x, WHIP.foot, WHIP.z], [WHIP.x, WHIP.top, WHIP.z], 0.016, 5), cream),
    part(ball(0.04, 0), metal, { p: [WHIP.x + 0.01, 0.45, WHIP.z + 0.02] }),
    part(
      twoSided(
        [
          [PENNANT[0], PENNANT[1], PENNANT[2]],
          [PENNANT[0], PENNANT[2], PENNANT[3]],
          [PENNANT[3], PENNANT[2], PENNANT[4]],
        ],
        "each",
      ),
      color,
    ),
  ]);
}

// ---------------------------------------------------------------------------
// The racers
// ---------------------------------------------------------------------------

/** A helmet in `driver`'s colour over the top of a head: a dome, a rim a shade darker, and a cream stripe over the top from front to back. */
function helmet(driver: CanyonRacer, centre: Vec3, radius: number): THREE.BufferGeometry[] {
  const { color, dark } = KARTS[driver];
  const [x, y, z] = centre;
  const stripe = Array.from({ length: 7 }, (_, i) => {
    const angle = 0.3 + ((Math.PI - 0.6) * i) / 6;
    return { p: [x, y + radius * 1.03 * Math.sin(angle), z + radius * 1.03 * Math.cos(angle)] as Vec3, r: 0.028 };
  });
  return [
    part(dome(radius, 12, 4), color, { p: centre }),
    part(torus(radius * 0.99, 0.018, 12, 3), dark, { p: [x, y + 0.01, z], r: [Math.PI / 2, 0, 0] }),
    part(tube(stripe, 6, 1), KART_TRIM.cream),
  ];
}

/** An arm reaching from the shoulder to where the hand holds a grip, and the hand. */
function arm(side: number, shoulder: Vec3, thick: number, fur: [string, string], paw: string, pawSize: number): THREE.BufferGeometry[] {
  const [hx, hy, hz] = KART_HANDS;
  const hand: Vec3 = [side * hx, hy - KART_SEAT.y, hz - KART_SEAT.z];
  return [
    paintGradient(
      tube(
        [
          { p: [side * shoulder[0], shoulder[1], shoulder[2]], r: thick },
          { p: [side * (hx - 0.025), (shoulder[1] + hand[1]) / 2 + 0.01, (shoulder[2] + hand[2]) / 2 + 0.02], r: thick * 0.85 },
          { p: [hand[0], hand[1] + 0.005, hand[2] - 0.04], r: thick * 0.75 },
        ],
        6,
        2,
      ),
      fur[0],
      fur[1],
    ),
    part(ball(pawSize, 1), paw, { p: hand, s: [1, 0.85, 1.1] }),
  ];
}

/** Skip the jackrabbit: sandy fur, a pale tummy, big hind feet, and long ears standing up through his helmet, pink inside and black at the tips. */
function buildSkip(): THREE.BufferGeometry {
  const c = JACKRABBIT;
  const trunk: Egg = { centre: [0, 0.3, -0.06], radii: [0.22, 0.3, 0.2] };
  const head: Egg = { centre: [0, 0.8, 0.02], radii: [0.19, 0.18, 0.18] };
  const muzzle: Egg = { centre: [0, 0.735, 0.15], radii: [0.085, 0.06, 0.06] };
  // Each ear is made standing straight up from its own middle, then leaned out a little. Its fur turns black along a ring.
  const earSkin: Egg = { centre: [0, 0, 0], radii: [0.065, 0.31, 0.035] };
  const inside: Bump = { centre: [0, -0.02, 0.02], radii: [0.04, 0.22, 0.02] };
  const stretch = (from: number, to: number) => at(turned([0, 1, 2, 3].map((i) => from + ((to - from) * i) / 3).map((up) => [Math.abs(up) === Math.PI / 2 ? 0 : Math.cos(up), Math.sin(up)] as const), 10), { s: earSkin.radii });
  const ear = (side: number) =>
    at(
      merge([
        part(stretch(-0.9, 0.6), c.fur),
        part(stretch(0.6, Math.PI / 2), c.earTip),
        lookingOut(earSkin, inside, c.earInside, { sides: 14, rings: 1, proud: 0.004, hem: false }),
      ]),
      { p: [side * 0.1, 1.2, -0.01], r: [0, 0, -side * 0.12] },
    );
  const leg = (side: number) => [
    part(egg({ centre: [side * 0.14, 0.1, 0.03], radii: [0.1, 0.1, 0.17] }, 1), c.shade),
    part(egg({ centre: [side * 0.13, 0.05, 0.3], radii: [0.07, 0.05, 0.16] }, 1), c.fur),
  ];
  return merge([
    paintGradient(egg(trunk), c.shade, c.fur),
    patch(trunk, placeAt(trunk, 0, 0.29), 0.17, 0.225, c.belly, { sides: 16, rings: 3 }),
    grown(part(tube([{ p: [0, 0.54, -0.04], r: 0.1 }, { p: [0, 0.68, 0], r: 0.09 }], 8, 2), c.fur), trunk, c.shade, c.fur),
    ...leg(-1),
    ...leg(1),
    ...arm(-1, [0.15, 0.46, -0.02], 0.055, [c.shade, c.fur], c.belly, 0.048),
    ...arm(1, [0.15, 0.46, -0.02], 0.055, [c.shade, c.fur], c.belly, 0.048),
    paintGradient(egg(head), c.shade, c.fur),
    lookingOut(head, muzzle, c.belly, { sides: 14, rings: 2 }),
    part(ball(0.026, 0), c.nose, { p: [0, 0.77, skinZ(muzzle, 0, 0.77) - 0.004], s: [1.3, 0.9, 0.8] }),
    ...eyes(head, 0.08, 0.81, 0.036),
    cheek(head, -1, 0.125, 0.745, 0.034, c.cheek),
    cheek(head, 1, 0.125, 0.745, 0.034, c.cheek),
    ear(-1),
    ear(1),
    ...helmet("skip", [0, 0.875, 0.02], 0.2),
  ]);
}

/** Pepper the meerkat: slim and upright, dark patches round her eyes, small dark ears and paws, and a thin tail standing up behind her, dark at its tip. */
function buildPepper(): THREE.BufferGeometry {
  const c = MEERKAT;
  const trunk: Egg = { centre: [0, 0.32, -0.05], radii: [0.17, 0.32, 0.16] };
  const head: Egg = { centre: [0, 0.83, 0.03], radii: [0.15, 0.15, 0.15] };
  const snout: Egg = { centre: [0, 0.775, 0.15], radii: [0.07, 0.055, 0.1] };
  const eyeX = 0.072;
  const eyeY = 0.845;
  const eyePatch = (side: number) => patch(head, placeAt(head, side * eyeX, eyeY - 0.006), 0.058, 0.052, c.patch, { sides: 14, rings: 2, proud: 0.005, hem: false });
  const leg = (side: number) => [
    part(egg({ centre: [side * 0.11, 0.08, 0.04], radii: [0.075, 0.08, 0.14] }, 1), c.shade),
    part(egg({ centre: [side * 0.1, 0.035, 0.22], radii: [0.05, 0.035, 0.08] }, 0), c.patch),
  ];
  return merge([
    paintGradient(egg(trunk), c.shade, c.fur),
    patch(trunk, placeAt(trunk, 0, 0.32), 0.132, 0.245, c.belly, { sides: 16, rings: 3 }),
    ...leg(-1),
    ...leg(1),
    ...arm(-1, [0.11, 0.49, -0.02], 0.045, [c.shade, c.fur], c.patch, 0.04),
    ...arm(1, [0.11, 0.49, -0.02], 0.045, [c.shade, c.fur], c.patch, 0.04),
    // Her tail comes out from under her and stands up behind her back, in front of the seat's back, its dark tip over the top of it.
    paintGradient(
      tube(
        [
          { p: [0.04, 0.06, -0.18], r: 0.04 },
          { p: [0.12, 0.1, -0.27], r: 0.034 },
          { p: [0.16, 0.3, -0.3], r: 0.03 },
          { p: [0.17, 0.52, -0.29], r: 0.026 },
        ],
        6,
        2,
      ),
      c.shade,
      c.fur,
    ),
    part(egg({ centre: [0.17, 0.6, -0.29], radii: [0.036, 0.09, 0.036] }, 1), c.patch),
    grown(part(tube([{ p: [0, 0.56, -0.04], r: 0.085 }, { p: [0, 0.7, 0.01], r: 0.075 }], 8, 2), c.fur), trunk, c.shade, c.fur),
    paintGradient(egg(head), c.shade, c.fur),
    lookingOut(head, snout, c.belly, { sides: 14, rings: 3 }),
    part(ball(0.026, 0), c.nose, { p: [0, 0.79, skinZ(snout, 0, 0.79) - 0.003], s: [1.2, 0.9, 0.9] }),
    eyePatch(-1),
    eyePatch(1),
    ...eyes(head, eyeX, eyeY, 0.03),
    cheek(head, -1, 0.105, 0.77, 0.026, c.cheek),
    cheek(head, 1, 0.105, 0.77, 0.026, c.cheek),
    part(ball(0.04, 0), c.patch, { p: [-0.148, 0.835, -0.005], s: [0.55, 0.8, 0.9] }),
    part(ball(0.04, 0), c.patch, { p: [0.148, 0.835, -0.005], s: [0.55, 0.8, 0.9] }),
    ...helmet("pepper", [0, 0.9, 0.03], 0.165),
  ]);
}

/** Monty the tortoise: a tall brown shell on his back with darker plates on it, a pale front, and a round head out in front on his neck. */
function buildMonty(): THREE.BufferGeometry {
  const c = TORTOISE;
  const shell: Egg = { centre: [0, 0.38, -0.12], radii: [0.25, 0.38, 0.17] };
  const front: Egg = { centre: [0, 0.3, -0.01], radii: [0.21, 0.28, 0.14] };
  const head: Egg = { centre: [0, 0.8, 0.12], radii: [0.15, 0.14, 0.15] };
  // Plates on the back of the shell, in rows, each lying flat on it.
  const rows: [number, number[]][] = [
    [0.2, [-0.13, 0, 0.13]],
    [0.38, [-0.07, 0.07]],
    [0.56, [-0.13, 0, 0.13]],
    [0.71, [0]],
  ];
  const plates = rows.flatMap(([y, xs]) =>
    xs.map((x) => {
      const [round, up] = placeAt(shell, x, y);
      return patch(shell, [Math.PI - round, up], 0.053, 0.053, c.shellDark, { sides: 6, proud: 0.012 });
    }),
  );
  const leg = (side: number) => part(egg({ centre: [side * 0.12, 0.07, 0.16], radii: [0.08, 0.07, 0.15] }, 1), c.shade);
  return merge([
    part(egg(shell), c.shell),
    ...plates,
    lookingOut(shell, front, c.belly, { sides: 18, rings: 4 }),
    leg(-1),
    leg(1),
    ...arm(-1, [0.16, 0.47, -0.02], 0.06, [c.shade, c.skin], c.skin, 0.05),
    ...arm(1, [0.16, 0.47, -0.02], 0.06, [c.shade, c.skin], c.skin, 0.05),
    paintGradient(tube([{ p: [0, 0.5, -0.02], r: 0.08 }, { p: [0, 0.62, 0.04], r: 0.075 }, { p: [0, 0.72, 0.1], r: 0.07 }], 8, 2), c.shade, c.skin),
    paintGradient(egg(head), c.shade, c.skin),
    ...[-1, 1].map((side) => part(ball(0.014, 0), c.nose, { p: [side * 0.025, 0.785, skinZ(head, side * 0.025, 0.785) - 0.003] })),
    ...eyes(head, 0.07, 0.83, 0.03),
    cheek(head, -1, 0.1, 0.77, 0.032, c.cheek),
    cheek(head, 1, 0.1, 0.77, 0.032, c.cheek),
    ...helmet("monty", [0, 0.885, 0.12], 0.16),
  ]);
}

const BUILDERS: Record<CanyonRacer, () => THREE.BufferGeometry> = { skip: buildSkip, pepper: buildPepper, monty: buildMonty };

// ---------------------------------------------------------------------------
// The friends
// ---------------------------------------------------------------------------

/**
 * How a friend fits into a kart. A friend is the same at the wheel as at
 * home, only smaller, sat down in the tub with their legs inside it.
 */
const FIT = {
  /** The most a friend is shrunk by: the smaller friends are this much smaller than at home. */
  most: 0.62,
  /** The widest and the longest a friend may be in their kart, and the tallest, from the top of its tub. */
  width: 1.0,
  length: 1.5,
  tall: 1.55,
  /** How high over the top of the tub a friend's eyes come, where that leaves enough of them inside it. */
  eyes: 0.45,
  /** How much of a friend's height is down inside the kart: at least, and at most. */
  sunkFrom: 0.1,
  sunkTo: 0.3,
  /** How far below the top of the tub the friend is cut off, out of sight inside it. */
  dip: 0.04,
  /** How far in front of or behind the middle of the kart a friend may come: inside its bumpers. */
  reach: 0.86,
  /** How far in front of a shoulder the grip must be, and how much forward rather than up or down, for the arm to reach for it. */
  ahead: 0.08,
  forward: 0.35,
  /** How far past the grip a paw may come: an arm any longer than that, like a horse's front leg, is drawn up smaller. */
  past: 0.05,
} as const;

/** How a friend sits in their kart. */
export interface FriendSeat {
  /** How much smaller they are than at home. */
  scale: number;
  /** How far up them, as they stand at home, comes level with the top of the tub: what is below it is inside the kart. */
  sunk: number;
  /** How far in front of the middle of the kart their feet are. */
  forward: number;
  /** Each arm that reaches for the handlebars: where its shoulder is and where its paw gets to, measured from the seat. */
  arms: { shoulder: THREE.Vector3; hand: THREE.Vector3 }[];
}

/** The end of an arm, away from its shoulder: the middle of what of it is furthest from the shoulder. */
function farEnd(arm: THREE.BufferGeometry): THREE.Vector3 {
  const positions = arm.attributes.position;
  const corner = new THREE.Vector3();
  let furthest = 0;
  for (let i = 0; i < positions.count; i++) furthest = Math.max(furthest, corner.fromBufferAttribute(positions, i).length());
  const end = new THREE.Vector3();
  let count = 0;
  for (let i = 0; i < positions.count; i++) {
    if (corner.fromBufferAttribute(positions, i).length() < furthest * 0.9) continue;
    end.add(corner);
    count++;
  }
  return end.divideScalar(count);
}

const shoulderOf = (model: FriendModel, side: number): Vec3 => (side < 0 ? model.rig.armLeft : model.rig.armRight);

/** Fits a friend into a kart, and turns their arms to reach for its handlebars: everything of them that goes into their driving model. */
function fitFriend(model: FriendModel): { seat: FriendSeat; parts: THREE.BufferGeometry[] } {
  const eyes = model.eyes.clone().translate(...model.rig.eyes);
  const arms = [-1, 1].map((side) => ({ resting: restingArm(model, side), shoulder: shoulderOf(model, side) }));
  // How big they are at home, standing with their arms at rest.
  const home = new THREE.Box3();
  for (const geometry of [model.body, eyes, ...arms.map(({ resting, shoulder }) => resting.clone().translate(...shoulder))]) {
    geometry.computeBoundingBox();
    home.union(geometry.boundingBox!);
  }
  const height = home.max.y;
  const fits = Math.min(FIT.most, FIT.width / (2 * Math.max(-home.min.x, home.max.x)), FIT.length / (home.max.z - home.min.z));
  const sunk = clamp(model.rig.eyes[1] - FIT.eyes / fits, FIT.sunkFrom * height, FIT.sunkTo * height);
  const scale = Math.min(fits, FIT.tall / (height - sunk));
  // Their middle over the seat, their front and back between the bumpers.
  const middle = KART_SEAT.z - (scale * (home.min.z + home.max.z)) / 2;
  const forward = clamp(middle, -FIT.reach - scale * home.min.z, FIT.reach - scale * home.max.z);
  const inKart = (point: THREE.Vector3) => new THREE.Vector3(point.x * scale, (point.y - sunk) * scale + KART_TUB.top - KART_SEAT.y, point.z * scale + forward - KART_SEAT.z);
  const turn = new THREE.Matrix4();
  const reaching: FriendSeat["arms"] = [];
  const placed = arms.map(({ resting, shoulder }) => {
    const from = inKart(new THREE.Vector3(...shoulder));
    const end = farEnd(resting);
    // From the shoulder to the grip on the same side, seen from the side of the kart.
    const up = KART_HANDS[1] - KART_SEAT.y - from.y;
    const ahead = KART_HANDS[2] - KART_SEAT.z - from.z;
    const reaches = from.y > KART_TUB.top - KART_SEAT.y && ahead > FIT.ahead && ahead / Math.hypot(up, ahead) > FIT.forward;
    if (!reaches) return resting.clone().translate(...shoulder);
    // Swing the arm forward about its shoulder until its end points at the grip, drawn up if it would come out past it.
    const long = Math.min(1, (Math.hypot(up, ahead) + FIT.past) / (Math.hypot(end.y, end.z) * scale));
    turn.makeRotationX(Math.atan2(ahead, up) - Math.atan2(end.z, end.y)).scale(new THREE.Vector3(long, long, long));
    reaching.push({ shoulder: from, hand: inKart(end.applyMatrix4(turn).add(new THREE.Vector3(...shoulder))) });
    return resting.clone().applyMatrix4(turn).translate(...shoulder);
  });
  return { seat: { scale, sunk, forward, arms: reaching }, parts: [model.body, eyes, ...placed] };
}

/** A friend as they are when they drive: as they are at home, but for a peacock, who half closes the great fan of his tail; there is no room beside him for the whole of it. */
const atTheWheel = (species: Species): FriendModel => (species === "peacock" ? buildPeacock("half") : getFriendModel(species));

/** How a friend of this kind sits in their kart. */
export function seatFriend(species: Species): FriendSeat {
  return fitFriend(atTheWheel(species)).seat;
}

/**
 * A friend at the wheel, with their seat at the origin, facing +z: themselves
 * as they are at home, made smaller to fit, sitting down in the tub with
 * their legs inside it, out of sight, and their arms reaching forward for the
 * handlebars where their shoulders are up over its top.
 */
function buildFriendDriver(species: Species): THREE.BufferGeometry {
  const { seat, parts } = fitFriend(atTheWheel(species));
  const { scale, sunk, forward } = seat;
  return clipBelow(merge(parts), sunk - FIT.dip / scale)
    .translate(0, -sunk, 0)
    .scale(scale, scale, scale)
    .translate(0, KART_TUB.top - KART_SEAT.y, forward - KART_SEAT.z);
}

/** A racer sitting down, with their seat at the origin, facing +z, holding the grips of their handlebars or reaching for them. */
export function buildDriver(id: RacerId): THREE.BufferGeometry {
  if (isCanyonRacer(id)) return BUILDERS[id]();
  if (isMarmot(id)) return buildMarmot(id, [KART_HANDS[0], KART_HANDS[1] - KART_SEAT.y, KART_HANDS[2] - KART_SEAT.z]);
  return buildFriendDriver(homeOf(id).species);
}

/** A kart with its driver sat in its seat. */
function seated(kart: THREE.BufferGeometry, driver: THREE.BufferGeometry): THREE.BufferGeometry {
  return merge([kart, driver.translate(0, KART_SEAT.y, KART_SEAT.z)]);
}

/** A racer in their kart, without its wheels. */
export function buildRacerKart(id: RacerId): THREE.BufferGeometry {
  return seated(buildKart(id), buildDriver(id));
}

// ---------------------------------------------------------------------------
// The little ones, riding with their grown-up
// ---------------------------------------------------------------------------

/** The baskets a grown-up's little ones ride in: how high their rims are, where the little ones come up out of them. */
export const KART_BASKETS = { rim: 0.4 } as const;

/**
 * Where the baskets go. There is no room for the little ones in the kart
 * itself, which the bigger grown-ups fill from its nose to past the back of
 * its seat, so they ride in a basket hung on each side of it, outside its
 * wheels, two to a basket one behind the other, and the odd one out in a
 * basket on its nose, in front of the handlebars.
 */
const BASKETS = {
  /** How far out to the side the little ones in the side baskets sit. */
  side: 0.665,
  /** Each side basket, from just outside the kart's side pod and the bulge of its back tyre, outwards. */
  inner: 0.555,
  outer: 0.78,
  /** Where along the kart the little ones in a side basket sit, one or two of them. */
  along: [[], [0.03], [0.165, -0.105]] as const,
  /** How far in front of and behind its little ones a side basket reaches at the least, and how thick a basket's wall is round what of them is down inside it. */
  reach: 0.13,
  wall: 0.015,
  /** Where the one on the nose sits, how wide its basket is, and how far forward along the nose it reaches. */
  nose: 0.72,
  noseWidth: 0.22,
  noseTo: 0.858,
  /** How low the baskets come: those at the sides hang beside the side pods, the nose one sits down on the nose. */
  bottom: 0.25,
  noseBottom: 0.23,
} as const;

/** How a little one rides in a basket. */
const RIDE = {
  /** The most a little one is shrunk by. */
  most: 0.55,
  /** How high its eyes come over the rim of its basket. */
  eyes: 0.07,
  /** How far down inside the basket it is cut off, out of sight. */
  dip: 0.03,
  /** The longest and the widest what shows of it may be, so that it keeps clear of the little one in front of it and of its grown-up. */
  length: 0.24,
  width: 0.3,
  /** And how far out to either side it may be where it is down inside its basket, between the two walls. */
  inside: 0.112,
} as const;

/** Where each of a family's little ones sits in their grown-up's kart: the middle of their seat, on the rim of their basket. */
export function familySeats(count: number): Vec3[] {
  const along = BASKETS.along[Math.floor(count / 2)];
  if (!along) throw new Error(`There is room for five little ones in a kart, not ${count}.`);
  const seats = along.flatMap((z): Vec3[] => [
    [-BASKETS.side, KART_BASKETS.rim, z],
    [BASKETS.side, KART_BASKETS.rim, z],
  ]);
  if (count % 2) seats.push([0, KART_BASKETS.rim, BASKETS.nose]);
  return seats;
}

/** The size of what is above a height of a model, its box. */
function above(geometry: THREE.BufferGeometry, y: number): THREE.Box3 {
  const positions = geometry.attributes.position;
  const shown = new THREE.Box3();
  const corner = new THREE.Vector3();
  for (let i = 0; i < positions.count; i++) if (positions.getY(i) >= y) shown.expandByPoint(corner.fromBufferAttribute(positions, i));
  return shown;
}

/** How far out to either side a model reaches below a height. */
function halfWidthBelow(geometry: THREE.BufferGeometry, y: number): number {
  const positions = geometry.attributes.position;
  let widest = 0;
  for (let i = 0; i < positions.count; i++) if (positions.getY(i) <= y) widest = Math.max(widest, Math.abs(positions.getX(i)));
  return widest;
}

/** How high the top of a little one's eyes is, as it stands at home. */
function eyeHeight(geometry: THREE.BufferGeometry): number {
  const eye = new THREE.Color(MILO.eye);
  const colors = geometry.attributes.color;
  let top = -Infinity;
  for (let i = 0; i < colors.count; i++) {
    if (Math.abs(colors.getX(i) - eye.r) < 1e-4 && Math.abs(colors.getY(i) - eye.g) < 1e-4 && Math.abs(colors.getZ(i) - eye.b) < 1e-4) top = Math.max(top, geometry.attributes.position.getY(i));
  }
  return top;
}

/**
 * A little one riding in a basket, its seat at the origin, facing +z: itself
 * as it is at home, made smaller, sitting down in the basket with its eyes
 * just over the rim and the rest of it out of sight inside. It is made as big
 * as it can be, up to a most, with what shows of it no longer or wider than
 * its seat; the smaller it is made, the further its eyes are from the rim of
 * the model's own size and the more of it shows, so the two are settled
 * together, a few times over. One that holds its arms out is made smaller
 * still, until they are over the rim and not through the sides of the basket.
 * What shows of it is in the middle of its seat.
 */
export function buildRider(kind: LittleKind): THREE.BufferGeometry {
  const model = getLittleOneGeometry(kind);
  const eyes = eyeHeight(model);
  let scale: number = RIDE.most;
  for (let i = 0; i < 12; i++) {
    const shown = above(model, eyes - RIDE.eyes / scale);
    scale = Math.min(RIDE.most, RIDE.length / (shown.max.z - shown.min.z), RIDE.width / (shown.max.x - shown.min.x));
  }
  const reaches = () => halfWidthBelow(clipBelow(model, eyes - (RIDE.eyes + RIDE.dip) / scale), eyes - RIDE.eyes / scale) * scale;
  while (reaches() > RIDE.inside) scale *= 0.98;
  const rim = eyes - RIDE.eyes / scale;
  const shown = above(model, rim);
  return clipBelow(model, rim - RIDE.dip / scale)
    .translate(0, -rim, -(shown.min.z + shown.max.z) / 2)
    .scale(scale, scale, scale);
}

/** A wicker basket, its blanket on top level with the rim, between two sides and two ends, from a bottom up to the rim. */
function basket(fromX: number, toX: number, fromZ: number, toZ: number, bottom: number): THREE.BufferGeometry[] {
  const { wicker, weave, blanket } = KART_BASKET;
  const { rim } = KART_BASKETS;
  const middle = (from: number, to: number) => (from + to) / 2;
  const width = toX - fromX;
  const length = toZ - fromZ;
  const x = middle(fromX, toX);
  const z = middle(fromZ, toZ);
  return [
    part(softBox(width, rim - 0.02 - bottom, length, 0.04, 1), wicker, { p: [x, middle(bottom, rim - 0.02), z] }),
    // A darker woven lip round its top, standing a little proud of its sides.
    part(softBox(width + 0.008, 0.03, length + 0.01, 0.012, 1), weave, { p: [x + 0.002 * Math.sign(x), rim - 0.03, z] }),
    part(softBox(width - 0.03, 0.03, length - 0.03, 0.012, 1), blanket, { p: [x, rim - 0.015, z] }),
  ];
}

const riders = new Map<LittleKind, THREE.BufferGeometry>();

/** A little one of this kind riding in a basket, built once. */
function riderOf(kind: LittleKind): THREE.BufferGeometry {
  let rider = riders.get(kind);
  if (!rider) {
    rider = buildRider(kind);
    riders.set(kind, rider);
  }
  return rider;
}

/**
 * The baskets a family of little ones rides in: one on each side of the kart,
 * for two of them or four, and one on its nose for the odd one out, each big
 * enough to hold what of its little ones is down inside it. The nose basket
 * reaches no further back than it must, clear of a long nose or trunk.
 */
export function buildBaskets(kind: LittleKind, count: number): THREE.BufferGeometry {
  const seats = familySeats(count);
  // What of a little one is down inside its basket, around its seat.
  const inside = new THREE.Box3();
  const positions = riderOf(kind).attributes.position;
  const corner = new THREE.Vector3();
  for (let i = 0; i < positions.count; i++) if (positions.getY(i) <= 0) inside.expandByPoint(corner.fromBufferAttribute(positions, i));
  const { wall } = BASKETS;
  const parts: THREE.BufferGeometry[] = [];
  const along = seats.filter(([x]) => x > 0).map(([, , z]) => z);
  if (along.length) {
    const fromZ = Math.min(...along) + Math.min(inside.min.z - wall, -BASKETS.reach);
    const toZ = Math.max(...along) + Math.max(inside.max.z + wall, BASKETS.reach);
    parts.push(...basket(BASKETS.inner, BASKETS.outer, fromZ, toZ, BASKETS.bottom), ...basket(-BASKETS.outer, -BASKETS.inner, fromZ, toZ, BASKETS.bottom));
  }
  if (count % 2) parts.push(...basket(-BASKETS.noseWidth / 2, BASKETS.noseWidth / 2, BASKETS.nose + inside.min.z - wall, BASKETS.noseTo, BASKETS.noseBottom));
  return merge(parts);
}

/** A family riding with their grown-up, in kart space: the baskets, and a little one in each seat. */
export function buildFamily(kind: LittleKind, count: number): THREE.BufferGeometry {
  const rider = riderOf(kind);
  return merge([buildBaskets(kind, count), ...familySeats(count).map((seat) => rider.clone().translate(...seat))]);
}

// ---------------------------------------------------------------------------
// Far off: the whole field drawn at once, simpler the further off it is
// ---------------------------------------------------------------------------

/**
 * How far a racer's or a family's simpler shapes may move from them as they
 * are made, at each level of detail, nearest first: none close up (see
 * `simplified` and `detailFor`).
 */
export const KART_DETAIL = [0, 0.008, 0.03, 0.05, 0.12] as const;

/** The last of those levels is for a racer so far off that they are no more than a speck of their colours (see `simplified`). */
const SPECK = KART_DETAIL.length - 1;
/** How far that shape may move as it is made: less than it is taken to, since its colours move as well. */
const SPECK_ERROR = 0.08;

/**
 * How many of those levels the little ones' baskets and the karts' wheels
 * come in: all but the last two. They are down to very little by then, and
 * any simpler a whole family of the smallest would lose its shape.
 */
export const SMALL_LEVELS = KART_DETAIL.length - 2;

/** The level a racer's real shadow is cast at: it shows all a shadow can, and still fits them so closely that it never falls on themselves. */
export const SHADOW_LEVEL = 3;

/** What the whole field is drawn with: where each corner is, how it is lit and its colour. */
const FIELD_ATTRIBUTES = ["position", "normal", "color"] as const;

/** Whether a corner is on the whip or its pennant, up over the kart. */
const onWhip = (x: number, y: number, z: number) =>
  (y > WHIP.foot - 0.01 && Math.hypot(x - WHIP.x, z - WHIP.z) < 0.02) || (y > WHIP.top - 0.23 && Math.abs(x - WHIP.x + 0.065) < 0.1 && Math.abs(z - WHIP.z + 0.04) < 0.08);

/** A racer as no more than a speck of their colours, but for the whip and its pennant: that is what is still seen of them over all the others. */
function speck(racer: THREE.BufferGeometry): THREE.BufferGeometry {
  const { position } = racer.attributes;
  const index = racer.index!;
  const [rest, whip]: [number[], number[]] = [[], []];
  for (let i = 0; i < index.count; i += 3) {
    const corners = [index.getX(i), index.getX(i + 1), index.getX(i + 2)];
    (corners.every((corner) => onWhip(position.getX(corner), position.getY(corner), position.getZ(corner))) ? whip : rest).push(...corners);
  }
  const piece = (order: number[]) => racer.clone().setIndex(order);
  return mergeGeometries([simplified(piece(rest), SPECK_ERROR, true), simplified(piece(whip), KART_DETAIL[SPECK - 1])]);
}

/**
 * A model at each of so many levels of detail, nearest first, each corner
 * shared by the triangles that meet there, a level at a step; just as it is
 * made where the browser cannot make models `simpler`.
 */
function* levelSteps(model: THREE.BufferGeometry, simpler: boolean, levels: number = KART_DETAIL.length): Generator<void, THREE.BufferGeometry[], void> {
  const joined = welded(model, FIELD_ATTRIBUTES);
  const shapes = [joined];
  for (let level = 1; simpler && level < levels; level++) {
    yield;
    shapes.push(level === SPECK ? speck(joined) : simplified(joined, KART_DETAIL[level]));
  }
  return shapes;
}

/**
 * A racer in their kart, without its wheels, at each level of detail, nearest
 * first, for drawing the whole field at once, built a short step at a time:
 * the friend who drives (their own model, which is built once), their kart,
 * them sat down in it, and each level. Wait for `simplifierReady` first, and
 * say whether models can be made `simpler`.
 */
export function* racerSteps(id: RacerId, simpler = true): Generator<void, THREE.BufferGeometry[], void> {
  const home = HOMES.get(id);
  if (home) {
    getFriendModel(home.species);
    yield;
  }
  const kart = buildKart(id);
  yield;
  const driver = buildDriver(id);
  yield;
  const model = seated(kart, driver);
  yield;
  return yield* levelSteps(model, simpler);
}

/** `racerSteps` all at once. */
export function racerShapes(id: RacerId): THREE.BufferGeometry[] {
  return finish(racerSteps(id));
}

/** A family riding with their grown-up, in kart space, at each of the levels of detail it comes in, nearest first, a step at a time as `racerSteps`. */
export function* familySteps(kind: LittleKind, count: number, simpler = true): Generator<void, THREE.BufferGeometry[], void> {
  riderOf(kind);
  yield;
  const family = buildFamily(kind, count);
  yield;
  return yield* levelSteps(family, simpler, SMALL_LEVELS);
}

/** `familySteps` all at once. */
export function familyShapes(kind: LittleKind, count: number): THREE.BufferGeometry[] {
  return finish(familySteps(kind, count));
}

/** A wheel at each of the levels of detail it comes in, nearest first, a step at a time as `racerSteps`. */
export function* wheelSteps(which: keyof typeof KART_WHEELS, simpler = true): Generator<void, THREE.BufferGeometry[], void> {
  const wheel = buildWheel(which);
  yield;
  return yield* levelSteps(wheel, simpler, SMALL_LEVELS);
}

/** `wheelSteps` all at once. */
export function wheelShapes(which: keyof typeof KART_WHEELS): THREE.BufferGeometry[] {
  return finish(wheelSteps(which));
}
