/**
 * What there is on the airfield for the party: a carrot cake with a candle
 * for every island, Quinn's camera on its three legs, paper lanterns on
 * strings down both sides of the way with little lamps between them, and
 * Buttercup, who has a rest beside the great cloud. What glows is painted with
 * its own light and lights nothing else; none of it blinks. No React in here.
 */
import * as THREE from "three";
import { BUTTERCUP_PLACE, CAKE, LANTERN_POLES, POLE, QUINNS_CAMERA, WAY_LAMPS } from "@/game/chapter/partyPlaces";
import { TAU, lerp } from "@/game/core/math";
import { WORLD_IDS, type Point2, type Point3 } from "@/game/world/types";
import { terrainHeight } from "@/game/world/airfield/terrain";
import { at, ball, capsule, cone, cylinder, disc, merge, paintGradient, part, rod, skin, softBox, torus, turned, type Vec3 } from "../lib/geometry";
import { GEM_RAINBOW } from "../lib/palette";
import { castersFirst } from "../lib/shadows";
import { drum, type Solid } from "../lib/solids";
import { SUN_DIRECTION } from "../world/Sky";
import { standsAt } from "../worlds/airfield/planeRide";
import { buildPlane, buildPropeller, buildWheel, PLANE_WHEELS, PROPELLER } from "../worlds/airfield/planes";
import { built, footLamp, joined, lantern, moved, stood, stripedPole, together, type Built, type LanternShape } from "../worlds/funfair/kit";
import { LAMP, ROPE, type LampTone } from "../worlds/funfair/palette";

type Geo = THREE.BufferGeometry;

const onGround = ({ x, z }: Point2): Point3 => ({ x, y: terrainHeight(x, z), z });

// ---------------------------------------------------------------------------
// The cake
// ---------------------------------------------------------------------------

export const CAKE_COLOURS = {
  plate: "#8fd0ff",
  rim: "#ffffff",
  sponge: "#d7a06a",
  cream: "#fff6e4",
  carrot: "#ff7f2e",
  leaf: "#5fc25a",
  /** The camera's. */
  body: "#ff7f6e",
  belt: "#fff3dc",
  metal: "#3f4660",
  brass: "#ffc93c",
  glass: "#a8e6ff",
  legs: "#d9a869",
} as const;

/** The tiers: how wide they are, where they begin and how high they are; how many drops of cream run down each, and how many candles are on it. */
const TIERS = [
  { r: 1.42, y: 0.5, h: 0.72, drops: 15, candles: 11 },
  { r: 0.98, y: 1.22, h: 0.62, drops: 11, candles: 8 },
  { r: 0.54, y: 1.84, h: 0.46, drops: 7, candles: 0 },
] as const;
const SIDES = 22;
/** How thick the cream lies on a tier, and how high a candle is over it. */
const CREAM = 0.07;
const CANDLE = 0.32;

const round = (radius: number, share: number, y: number): Vec3 => [Math.sin(share * TAU) * radius, y, Math.cos(share * TAU) * radius];
const lying = (tier: (typeof TIERS)[number]): number => tier.y + tier.h + CREAM;

/** The tips of the candles, round the two lower tiers: one for every island. */
export const CANDLES: readonly Vec3[] = TIERS.flatMap((tier) => Array.from({ length: tier.candles }, (_, i) => round(tier.r - 0.17, i / tier.candles, lying(tier) + CANDLE)));

/** A carrot with its tip in the cream, its leaves up. */
function littleCarrot(p: Vec3, size: number): Geo[] {
  const leaves = [0, 1, 2].map((i) => part(cone(0.055, 0.34, 4), CAKE_COLOURS.leaf, { p: [Math.sin((i / 3) * TAU) * 0.07, 0.4, Math.cos((i / 3) * TAU) * 0.07], r: [Math.cos((i / 3) * TAU) * 0.35, 0, -Math.sin((i / 3) * TAU) * 0.35] }));
  return [part(turned([[0.06, -0.06], [0.13, 0.16], [0.11, 0.26], [0, 0.29]], 7), CAKE_COLOURS.carrot), ...leaves].map((g) => at(g, { p, s: size }));
}

export function buildCake(): Built {
  const { plate, rim, sponge, cream } = CAKE_COLOURS;
  const solid: Geo[] = [
    part(turned([[1.05, -0.15], [0.95, 0.06], [0.5, 0.2], [0.5, 0.32], [1.62, 0.4], [1.68, 0.46]], SIDES), plate),
    part(turned([[1.68, 0.46], [1.62, 0.5], [0, 0.5]], SIDES), rim),
  ];
  for (const [t, tier] of TIERS.entries()) {
    const { r, y, h, drops, candles } = tier;
    const top = y + h;
    // Two layers of sponge with cream between them, and cream all over the top that runs down the side.
    solid.push(
      part(turned([[r, y], [r, y + h * 0.42]], SIDES), sponge),
      part(turned([[r, y + h * 0.42], [r + 0.025, y + h * 0.48], [r, y + h * 0.54]], SIDES), cream),
      part(turned([[r, y + h * 0.54], [r, top]], SIDES), sponge),
      part(turned([[r + 0.05, top - 0.1], [r + 0.065, top - 0.02], [r - 0.06, top + CREAM], [0, top + CREAM]], SIDES), cream),
    );
    for (let i = 0; i < drops; i++) {
      const long = [0.1, 0.22, 0.06, 0.16][(i * 3 + t) % 4];
      solid.push(part(capsule(0.095, long, 6, 2), cream, { p: round(r + 0.005, (i + 0.3) / drops, top - 0.08 - long / 2) }));
    }
    for (let i = 0; i < candles; i++) solid.push(...littleCarrot(round(r - 0.17, (i + 0.5) / candles, top + CREAM), 0.62));
  }
  solid.push(...littleCarrot([0, lying(TIERS[2]), 0], 1.75));
  const glow: Geo[] = [];
  CANDLES.forEach(([x, y, z], i) => {
    solid.push(part(cylinder(0.042, 0.042, CANDLE, 6, true), GEM_RAINBOW[i % GEM_RAINBOW.length], { p: [x, y - CANDLE / 2, z] }));
    glow.push(at(paintGradient(ball(1, 0), LAMP.gold[1], LAMP.gold[0]), { p: [x, y + 0.09, z], s: [0.055, 0.11, 0.055] }));
  });
  return built(solid, glow);
}

// ---------------------------------------------------------------------------
// The camera
// ---------------------------------------------------------------------------

/** Quinn's camera on its three legs, looking along +z. */
export function buildPhotoCamera(): Built {
  const { body, belt, metal, brass, glass, legs } = CAKE_COLOURS;
  const along: Vec3 = [Math.PI / 2, 0, 0];
  return built([
    ...[0, 1, 2].map((i) => part(rod([0, 1.22, 0], round(0.5, (i + 0.5) / 3, -0.02), 0.035, 6), legs)),
    part(cylinder(0.13, 0.09, 0.12, 10), metal, { p: [0, 1.25, 0] }),
    part(softBox(0.7, 0.46, 0.34, 0.09, 2), body, { p: [0, 1.53, 0] }),
    part(softBox(0.715, 0.13, 0.355, 0.05, 1), belt, { p: [0, 1.5, 0] }),
    part(softBox(0.26, 0.14, 0.24, 0.05, 1), metal, { p: [0, 1.79, 0] }),
    part(cylinder(0.055, 0.055, 0.08, 8), brass, { p: [0.23, 1.78, 0] }),
    part(cylinder(0.175, 0.19, 0.22, 14), metal, { p: [0, 1.5, 0.25], r: along }),
    part(torus(0.175, 0.026, 14, 5), brass, { p: [0, 1.5, 0.36] }),
    part(disc(0.16, 14), glass, { p: [0, 1.5, 0.375], r: along }),
  ]);
}

// ---------------------------------------------------------------------------
// The lanterns
// ---------------------------------------------------------------------------

interface HungLamp extends Point3 {
  shape: LanternShape;
  tone: LampTone;
  size: number;
  /** The way the string goes: a flat star hangs across it. */
  along: number;
}

const TONES: readonly LampTone[] = ["rose", "gold", "aqua", "peach", "lilac", "leaf"];
const SHAPES: readonly LanternShape[] = ["round", "star", "long", "round", "tulip"];
/** How many hang between two poles, how far down the string hangs in the middle, and how far under the top of the pole it is tied. */
const STRING = { lamps: 4, sag: 0.7, tied: 0.12 } as const;

function onString(from: Point2, to: Point2, t: number): Point3 {
  const [a, b] = [onGround(from), onGround(to)];
  return { x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t) + POLE.high - STRING.tied - 4 * STRING.sag * t * (1 - t), z: lerp(a.z, b.z, t) };
}

const SPANS = LANTERN_POLES.flatMap((poles) => poles.slice(1).map((to, i) => ({ from: poles[i], to })));

/** Every lantern on the strings, where its loop is. */
export const STRING_LAMPS: readonly HungLamp[] = SPANS.flatMap(({ from, to }, s) =>
  Array.from({ length: STRING.lamps }, (_, k) => {
    const n = s * STRING.lamps + k;
    return { ...onString(from, to, (k + 0.5) / STRING.lamps), shape: SHAPES[n % SHAPES.length], tone: TONES[(n + s) % TONES.length], size: 0.66 + (n % 3) * 0.07, along: Math.atan2(to.x - from.x, to.z - from.z) };
  }),
);

/** A thin string, three-cornered: nobody sees that of something as thin as this. */
function buildString({ from, to }: (typeof SPANS)[number]): Geo {
  const steps = 8;
  return part(
    skin(
      Array.from({ length: steps + 1 }, (_, k) => {
        const { x, y, z } = onString(from, to, k / steps);
        return [[x, y + 0.03, z], [x + 0.026, y - 0.016, z], [x - 0.026, y - 0.016, z], [x, y + 0.03, z]] as Vec3[];
      }),
      true,
    ),
    ROPE,
  );
}

function buildLanterns(): Built {
  const poles = LANTERN_POLES.flat().map((pole, i) => {
    const stripes = [["#4aa8ff", "#fff3dc"], ["#ff7f6e", "#fff3dc"]] as const;
    return stood(
      built([
        at(stripedPole(0.085, POLE.high + 0.3, stripes[i % 2], 10), { p: [0, -0.3, 0] }),
        part(turned([[POLE.radius, -0.3], [POLE.radius, 0.16], [0.09, 0.34]], 8), "#5b6fc9"),
        part(ball(0.17, 1), CAKE_COLOURS.brass, { p: [0, POLE.high + 0.1, 0] }),
      ]),
      onGround(pole),
    );
  });
  const hung = STRING_LAMPS.map(({ shape, tone, size, along, ...p }) => built([], lantern(shape, tone, size, 7).map((g) => at(g, { p: [p.x, p.y, p.z], r: [0, along + Math.PI / 2, 0] }))));
  const lamps = WAY_LAMPS.map((lamp, i) => stood(moved(footLamp(TONES[i % TONES.length]), { s: 1.15 }), onGround(lamp)));
  return together(built(SPANS.map(buildString)), ...poles, ...hung, ...lamps);
}

/** The middle of the soft light round every lantern and lamp, and one round the candles; what colour it is and how wide. */
export const STRING_HALOS: readonly (Point3 & { tone: LampTone; wide: number })[] = [
  ...STRING_LAMPS.map(({ x, y, z, tone, size }) => ({ x, y: y - size * 0.6, z, tone, wide: 2.3 })),
  ...WAY_LAMPS.map((lamp, i) => ({ ...onGround(lamp), y: onGround(lamp).y + 0.3, tone: TONES[i % TONES.length], wide: 1.3 })),
  { x: CAKE.x, y: onGround(CAKE).y + lying(TIERS[1]) + CANDLE, z: CAKE.z + TIERS[1].r - 0.2, tone: "gold", wide: 3.4 },
];

// ---------------------------------------------------------------------------
// All of it in place
// ---------------------------------------------------------------------------

/** Buttercup on her wheels, with her propeller standing still. */
function buildButtercup(): Geo {
  const plane = merge([buildPlane("milo"), ...PLANE_WHEELS.map((wheel) => at(buildWheel(), { p: wheel })), at(buildPropeller(), { p: PROPELLER.at })]);
  const { x, y, z, yaw, pitch, roll } = standsAt(BUTTERCUP_PLACE);
  return plane.applyQuaternion(new THREE.Quaternion().setFromEuler(new THREE.Euler(pitch, yaw, roll, "YXZ"))).translate(x, y, z);
}

/** What the light falls on, ready to cast its shadow for less, and what glows by itself. */
export function buildPartyThings(): { solid: Geo; glow: Geo } {
  const { solid, glow } = joined(
    together(stood(buildCake(), onGround(CAKE)), stood(buildPhotoCamera(), { ...onGround(QUINNS_CAMERA), yaw: Math.PI }), buildLanterns(), built([buildButtercup()])),
  );
  return { solid: castersFirst(solid!, SUN_DIRECTION), glow: glow! };
}

/** What of it stops Milo. The little lamps do not: he runs over them. */
export const partySolids = (): Solid[] => [
  drum("cake", onGround(CAKE), CAKE.radius, 2.4),
  drum("camera", onGround(QUINNS_CAMERA), 0.42, 1.85),
  ...LANTERN_POLES.flat().map((pole) => drum("pole", onGround(pole), POLE.radius, POLE.high)),
];

if (CANDLES.length !== WORLD_IDS.length) throw new Error("There is a candle for every island.");
