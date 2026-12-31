/**
 * Where things live and grow in Cogwheel City: the Copper Pot, which is
 * Milo's house here (a gum tree in a giant flowerpot, with a round door in
 * the pot), the saucer with a cushion in it for each joey, and the Glass Garden
 * with its copper frame and its four tubs.
 */
import { GARDEN_LEGS, GLASS_GARDEN, JOEY_BEDS, SAUCER } from "@/game/world/city/layout";
import { ball, cylinder, dome, madeOf, merge, paint, paintGradient, part, rod, sheet, torus, tube, turned, type Vec3 } from "../../lib/geometry";
import { moved, porthole, type Geo } from "./kit";
import { BRASS, COPPER, ENAMEL, LEAF, PANE, WALL, WOOD } from "./palette";

const TO_SOUTH: Vec3 = [Math.PI / 2, 0, 0];

/** The pot: how wide it is at the ground and at its rim, how high, and how high its tree stands. */
export const POT = { foot: 2, rim: 2.72, high: 2.75, tree: 8.4 } as const;

/** The Copper Pot, its door to the south. */
export function buildHome(): Geo {
  const { foot, rim, high } = POT;
  const wide = (y: number) => foot + ((rim - 0.12 - foot) * y) / high;
  // The crown of the gum tree: clouds of leaves at the ends of three branches, with narrow leaves hanging from them.
  const clouds: [x: number, y: number, z: number, size: number][] = [
    [-1.6, 6.5, 0.3, 1.45],
    [1.7, 6.9, -0.2, 1.35],
    [0.1, 7.5, -0.7, 1.55],
    [-0.4, 6.2, 1.2, 1.05],
    [0.9, 6, 0.9, 0.9],
  ];
  return merge([
    paintGradient(turned([[foot + 0.12, -0.35], [foot + 0.12, 0.18], [foot, 0.26], [wide(high - 0.45), high - 0.45]], 24), COPPER.dark, COPPER.light),
    paint(turned([[rim - 0.16, high - 0.5], [rim + 0.08, high - 0.42], [rim + 0.12, high + 0.06], [rim - 0.12, high + 0.1], [rim - 0.22, high - 0.12]], 24), COPPER.mid),
    part(cylinder(rim - 0.18, rim - 0.18, 0.1, 20), WOOD.dark, { p: [0, high - 0.16, 0] }),
    part(torus(wide(1.45) + 0.03, 0.055, 26, 5), COPPER.deep, { p: [0, 1.45, 0], r: TO_SOUTH }),
    // The round door, a step before it, a window either side and a lamp over it.
    part(cylinder(1.02, 1.12, 0.9, 20), COPPER.deep, { p: [0, 0.98, foot - 0.22], r: TO_SOUTH }),
    part(cylinder(0.84, 0.84, 1, 20), ENAMEL.teal, { p: [0, 0.98, foot - 0.22], r: TO_SOUTH }),
    part(torus(0.84, 0.06, 20, 4), BRASS.mid, { p: [0, 0.98, foot + 0.28] }),
    part(cylinder(0.24, 0.24, 1.06, 12), PANE.warm, { p: [0, 1.28, foot - 0.22], r: TO_SOUTH }),
    part(ball(0.085, 1), BRASS.light, { p: [0.5, 0.92, foot + 0.33] }),
    part(cylinder(0.95, 1.05, 0.34, 16), WALL.plinth, { p: [0, -0.04, foot + 0.25] }),
    ...[-0.75, 0.75].flatMap((a) => moved(porthole(0.36, PANE.warm, COPPER.deep), Math.sin(a) * (wide(1.8) + 0.02), 1.8, Math.cos(a) * (wide(1.8) + 0.02), a)),
    paint(rod([0, 2.05, foot + 0.1], [0, 2.2, foot + 0.62], 0.04, 5), COPPER.deep),
    part(ball(0.15, 1), PANE.warm, { p: [0, 2.08, foot + 0.64] }),
    part(dome(0.2, 9, 3), COPPER.dark, { p: [0, 2.12, foot + 0.64] }),
    // Small plants round the rim.
    ...Array.from({ length: 10 }, (_, i) => {
      const a = 0.35 + (i * Math.PI * 2) / 10;
      return part(ball(0.34, 0), i % 2 ? LEAF.mid : LEAF.light, { p: [Math.cos(a) * 2.1, high + 0.02, Math.sin(a) * 2.1], s: [1, 0.75, 1] });
    }),
    ...[0, 2, 5, 7].map((i) => part(ball(0.13, 0), [ENAMEL.red, ENAMEL.yellow, "#f59ac0", ENAMEL.cream][i % 4], { p: [Math.cos(0.35 + (i * Math.PI) / 5) * 2.15, high + 0.32, Math.sin(0.35 + (i * Math.PI) / 5) * 2.15] })),
    // The gum tree: a smooth pale trunk that parts in three.
    ...[
      paintGradient(tube([{ p: [0, high - 0.3, -0.2], r: 0.52 }, { p: [0.08, high + 1.1, -0.2], r: 0.4 }, { p: [-0.1, high + 2.2, -0.15], r: 0.34 }, { p: [0.05, 6.9, -0.5], r: 0.2 }], 9, 3), "#d8c3a4", "#efe4cf"),
      paint(tube([{ p: [-0.05, 4.7, -0.15], r: 0.24 }, { p: [-0.8, 5.5, 0.1], r: 0.18 }, { p: [-1.5, 6.4, 0.3], r: 0.1 }], 7, 2), "#efe4cf"),
      paint(tube([{ p: [0, 4.4, -0.15], r: 0.24 }, { p: [0.9, 5.4, -0.1], r: 0.18 }, { p: [1.6, 6.7, -0.2], r: 0.1 }], 7, 2), "#efe4cf"),
    ].map((limb) => madeOf(limb, "bark")),
    ...[[0.36, 3.9, 0.12], [-0.26, 4.6, 0.12], [0.3, 5.0, -0.02]].map(([x, y, z]) => part(ball(0.16, 0), "#c89f7a", { p: [x, y, z], s: [0.5, 1.3, 0.5] })),
    ...clouds.map(([x, y, z, size], i) => paintGradient(part(ball(1, 2), LEAF.gum, { p: [x, y, z], s: [size, size * 0.72, size] }), LEAF.gumDeep, i % 2 ? LEAF.gum : "#a5cbb0")),
    ...clouds.flatMap(([x, y, z, size], i) =>
      [0, 1, 2, 3].map((k) => {
        const a = i * 1.3 + (k * Math.PI) / 2;
        return part(ball(1, 0), k % 2 ? LEAF.gumDeep : LEAF.gum, { p: [x + Math.cos(a) * size * 0.72, y - size * 0.62, z + Math.sin(a) * size * 0.72], r: [Math.sin(a) * 0.3, 0, Math.cos(a) * 0.3], s: [0.12, 0.46, 0.12] });
      }),
    ),
  ]);
}

/** The colour of each joey's cushion. */
const CUSHIONS = [ENAMEL.red, ENAMEL.yellow, ENAMEL.blue, ENAMEL.green, "#f08bb0"];

/** The Copper Pot's own saucer, which lies beside it: with a cream quilt in it, a nest for the joeys, and a cushion for each. */
export function buildSaucer(): Geo {
  const { radius } = SAUCER;
  return merge([
    paint(turned([[radius - 0.18, -0.2], [radius - 0.06, 0.04], [radius, 0.3], [radius - 0.07, 0.34], [radius - 0.16, 0.08], [0, 0.05]], 26), COPPER.mid),
    part(torus(radius - 0.04, 0.09, 28, 6), COPPER.light, { p: [0, 0.32, 0], r: TO_SOUTH }),
    part(ball(radius - 0.14, 2), WALL.cream, { p: [0, 0.05, 0], s: [1, 0.06, 1] }),
    ...JOEY_BEDS.map((bed, i) => part(ball(0.46, 1), CUSHIONS[i], { p: [bed.x - SAUCER.x, 0.09, bed.z - SAUCER.z], s: [1, 0.24, 1] })),
  ]);
}

/** The glass dome: how high its copper ring is on the legs, how far round it reaches, and how high it goes. */
export const GLASS = { ring: 3.3, reach: GLASS_GARDEN.radius - 0.4, top: 7.4 } as const;

/** The curve of the dome, from the ring up to its top. */
export function domeCurve(steps: number): [reach: number, y: number][] {
  return Array.from({ length: steps + 1 }, (_, i) => {
    const angle = (i * Math.PI) / 2 / steps;
    return [Math.cos(angle) * GLASS.reach, GLASS.ring + Math.sin(angle) * (GLASS.top - GLASS.ring)];
  });
}

/** One of the four plants in the tubs: a fan of great leaves, a little orange tree, a trellis of flowers, and a round prickly one with a flower on top. */
const PLANTS: readonly (() => Geo[])[] = [
  () => [0, 1, 2, 3, 4, 5, 6].map((i) => {
    const a = i * 0.9;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const point = (out: number, up: number, across: number): Vec3 => [c * out - s * across, up, s * out + c * across];
    return paintGradient(sheet([[point(0.05, 0.6, 0), point(0.05, 0.6, 0), point(0.05, 0.6, 0)], [point(0.5, 1.75, -0.32), point(0.5, 1.6, 0), point(0.5, 1.75, 0.32)], [point(1.05, 2.25, -0.4), point(1.1, 2.1, 0), point(1.05, 2.25, 0.4)], [point(1.65, 2.0, 0), point(1.65, 2.0, 0), point(1.65, 2.0, 0)]]), LEAF.deep, LEAF.light);
  }),
  () => [
    paint(rod([0, 0.6, 0], [0, 1.8, 0], 0.1, 6), WOOD.dark),
    part(ball(0.95, 2), LEAF.mid, { p: [0, 2.35, 0] }),
    ...Array.from({ length: 8 }, (_, i) => part(ball(0.15, 0), "#f79a36", { p: [Math.cos(i * 2.4) * 0.85, 2.05 + (i % 4) * 0.24, Math.sin(i * 2.4) * 0.85] })),
  ],
  () => [
    ...[-0.55, 0, 0.55].map((x) => paint(rod([x, 0.5, 0], [x * 0.9, 2.5, 0], 0.045, 4), WOOD.light)),
    ...[1.1, 1.7, 2.3].map((y) => paint(rod([-0.62, y, 0], [0.62, y, 0], 0.04, 4), WOOD.light)),
    ...Array.from({ length: 9 }, (_, i) => part(ball(0.26, 0), i % 2 ? LEAF.mid : LEAF.light, { p: [-0.5 + (i % 3) * 0.5, 0.85 + Math.floor(i / 3) * 0.68, (i % 2 ? 0.1 : -0.1)] })),
    ...Array.from({ length: 7 }, (_, i) => part(ball(0.17, 0), [ENAMEL.red, "#f59ac0", ENAMEL.yellow][i % 3], { p: [-0.45 + (i % 3) * 0.44, 1.05 + Math.floor(i / 3) * 0.62, i % 2 ? 0.24 : -0.24] })),
  ],
  () => [
    part(ball(0.62, 2), LEAF.deep, { p: [0, 1.15, 0], s: [1, 1.15, 1] }),
    ...[0, 1, 2, 3].map((i) => part(torus(0.66, 0.045, 14, 3), LEAF.light, { p: [0, 1.15, 0], r: [0, (i * Math.PI) / 4, 0], s: [0.96, 1.12, 0.96] })),
    ...[0, 1, 2, 3, 4].map((i) => part(ball(0.17, 0), "#f58ab4", { p: [Math.cos(i * 1.257) * 0.17, 1.9, Math.sin(i * 1.257) * 0.17] })),
    part(ball(0.12, 0), ENAMEL.yellow, { p: [0, 1.98, 0] }),
  ],
];

/** One of the copper tubs, with its plant. */
export function buildTub(index: number, radius: number): Geo {
  return merge([
    paintGradient(turned([[radius * 0.78, -0.25], [radius * 0.8, 0], [radius * 0.94, 0.62], [radius, 0.66], [radius, 0.8], [radius * 0.86, 0.8], [radius * 0.84, 0.64]], 16), COPPER.dark, COPPER.light),
    part(cylinder(radius * 0.86, radius * 0.86, 0.08, 14), WOOD.dark, { p: [0, 0.62, 0] }),
    ...PLANTS[index % PLANTS.length](),
  ]);
}

/** The copper frame of the Glass Garden, standing where it stands: eight legs, a ring on them, eight ribs and two hoops, and a brass sun on top. */
export function buildGardenFrame(): Geo {
  const { ring, reach, top } = GLASS;
  const curve = domeCurve(5);
  return merge([
    ...GARDEN_LEGS.flatMap((leg) => {
      const [x, z] = [leg.x - GLASS_GARDEN.x, leg.z - GLASS_GARDEN.z];
      const along = (share: number, y: number): Vec3 => [(x / reach) * share, y, (z / reach) * share];
      return [
        part(cylinder(0.15, 0.2, ring + 0.3, 8), COPPER.mid, { p: [x, ring / 2 - 0.1, z] }),
        part(cylinder(0.3, 0.36, 0.5, 8), COPPER.deep, { p: [x, 0.06, z] }),
        paint(tube(curve.slice(0, 5).map(([out, y]) => ({ p: along(out, y), r: 0.09 })).concat([{ p: along(0.35, top - 0.02), r: 0.09 }]), 6, 2), COPPER.mid),
      ];
    }),
    part(torus(reach, 0.16, 40, 6), COPPER.dark, { p: [0, ring, 0], r: TO_SOUTH }),
    part(torus(curve[2][0], 0.075, 32, 5), COPPER.light, { p: [0, curve[2][1], 0], r: TO_SOUTH }),
    part(torus(curve[4][0], 0.075, 20, 5), COPPER.light, { p: [0, curve[4][1], 0], r: TO_SOUTH }),
    part(cylinder(0.5, 0.62, 0.3, 12), COPPER.dark, { p: [0, top + 0.02, 0] }),
    part(ball(0.42, 2), BRASS.light, { p: [0, top + 0.72, 0] }),
    ...Array.from({ length: 8 }, (_, i) => paint(rod([Math.cos((i * Math.PI) / 4) * 0.46, top + 0.72 + Math.sin((i * Math.PI) / 4) * 0.46, 0], [Math.cos((i * Math.PI) / 4) * 0.86, top + 0.72 + Math.sin((i * Math.PI) / 4) * 0.86, 0], 0.055, 5), BRASS.mid)),
    // A copper hoop set in the floor, round the middle.
    part(torus(2.6, 0.07, 32, 4), COPPER.light, { p: [0, 0.02, 0], r: TO_SOUTH }),
  ]);
}
