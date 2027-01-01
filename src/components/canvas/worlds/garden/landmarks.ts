/**
 * Everything that stands once in Dewdrop Garden: the teapot Milo lives in,
 * Lacey's house folded from a leaf and the nest beside it, the flowerpots,
 * the watering can, the fallen apple, the lily pads, the landing leaves, the
 * giant dewdrop, the silk bridge and the twigs round the vegetable patch.
 * Each is built looking along +z with its foot on the origin.
 */
import * as THREE from "three";
import { bridgeDeckHeight, BRIDGE_RAIL_INSET } from "@/game/world/props";
import { APPLE, BUGLET_BEDS, FLUFF_NEST, HOME, LEAF_HOUSE, POT_HOUSES, WATERING_CAN } from "@/game/world/garden/layout";
import { CABBAGE, CABBAGES, CARROTS, PATCH } from "@/game/world/garden/sites";
import { terrainHeight } from "@/game/world/garden/terrain";
import type { BouncerSpec, BridgeSpec, Point3, StepSpec } from "@/game/world/types";
import { at, ball, capsule, circleShape, cone, cylinder, dome, extrude, faceted, insideOut, merge, paint, paintGradient, part, rod, sheet, skin, softBox, torus, tube, turned, type Vec3 } from "../../lib/geometry";
import { laidDown } from "../../lib/laid";
import { blade, dewdrop } from "./models";
import { APPLE_PAINT, CAN, CHINA, CLOVER, DEW, DOOR, FLOWER, FLUFF, GROUND, LANDING, LEAFY, PAD, POT, POT_TRIMS, SILK, TWIG, VEGETABLES } from "./palette";

const standing = (geometry: THREE.BufferGeometry, place: Point3 & { yaw: number }) => at(geometry, { p: [place.x, place.y, place.z], r: [0, place.yaw, 0] });

/**
 * A round-topped door with its frame, its foot on the origin, looking along
 * +z. `back` is how far its frame reaches back into the house, for a wall that
 * leans or curves away behind it.
 */
function door(wide: number, tall: number, frame: string, { wood = DOOR.wood, back = 0 }: { wood?: string; back?: number } = {}): THREE.BufferGeometry {
  const arch = (half: number, high: number) => {
    const shape = new THREE.Shape();
    shape.moveTo(-half, 0);
    shape.lineTo(-half, high - half);
    shape.absarc(0, high - half, half, Math.PI, 0, true);
    shape.lineTo(half, 0);
    return shape;
  };
  return merge([
    part(extrude(arch(wide / 2 + 0.14, tall + 0.14), 0.16 + back, 0.02), frame, { p: [0, 0, -back / 2] }),
    part(extrude(arch(wide / 2, tall), 0.1, 0.02), wood, { p: [0, 0, 0.12] }),
    ...[-0.25, 0.25].map((x) => part(softBox(0.05, tall * 0.68, 0.04, 0.01), DOOR.woodLight, { p: [x * wide, tall * 0.4, 0.23] })),
    part(ball(0.09, 1), DOOR.knob, { p: [wide * 0.33, tall * 0.45, 0.27] }),
  ]);
}

/** A round window with a lamp on behind it, in a painted frame, looking along +z. */
function roundWindow(radius: number, frame: string): THREE.BufferGeometry {
  return merge([
    part(ball(radius, 1), DOOR.glass, { s: [1, 1, 0.16] }),
    part(torus(radius, radius * 0.18, 16, 6), frame),
    part(rod([0, -radius, 0.06], [0, radius, 0.06], radius * 0.08, 5), frame),
    part(rod([-radius, 0, 0.06], [radius, 0, 0.06], radius * 0.08, 5), frame),
  ]);
}

/** A round dot of paint, a little proud of what it is painted on, looking along +z. */
const dot = (radius: number, colour: string) => part(turned([[radius, -0.02], [radius, 0.014], [radius * 0.72, 0.036], [0, 0.045]], 14), colour, { r: [Math.PI / 2, 0, 0] });

/** The outline of something round, as `turned` takes it: how wide it is at each height, from the foot upward. */
type Outline = readonly (readonly [radius: number, height: number])[];

/**
 * Sets a window or a dot, made looking along +z, on the outside of a round
 * house at a height, `turn` of the way round it. It leans as the wall leans
 * there, so no part of it is sunk in the wall, and stands `proud` of it.
 */
function onWall(thing: THREE.BufferGeometry, wall: Outline, turn: number, y: number, proud = 0): THREE.BufferGeometry {
  const i = wall.findIndex(([, height], k) => k > 0 && height >= y);
  const [[low, foot], [high, top]] = [wall[i - 1], wall[i]];
  const out = low + ((high - low) * (y - foot)) / (top - foot) + proud;
  // Leaned back first, while it still looks along +z, and only then turned to its place.
  return at(at(thing, { r: [-Math.atan2(low - high, top - foot), 0, 0] }), { p: [Math.sin(turn) * out, y, Math.cos(turn) * out], r: [0, turn, 0] });
}

/** The teapot's outline: how wide it is at each height. */
const TEAPOT_LINE: Outline = [
  [1.75, 0],
  [1.9, 0.12],
  [2.35, 0.6],
  [2.6, 1.4],
  [2.55, 2.1],
  [2.15, 2.85],
  [1.4, 3.35],
];

/** Milo's house: an old china teapot, with a door in its side, a window, a spout for a porch lamp and a lid for a roof. */
export function buildTeapot(): THREE.BufferGeometry {
  // Pale dots on the shoulder and deep blue ones below the belly, all in the open: none behind the spout, the handle or the door.
  const dots = [
    ...[1.08, 2.7, 4.0, 5.5].map((turn) => onWall(dot(0.3, CHINA.blueLight), TEAPOT_LINE, turn, 2.475)),
    ...[2.1, 3.35, 5.1].map((turn) => onWall(dot(0.3, CHINA.blue), TEAPOT_LINE, turn, 1)),
  ];
  return merge([
    paintGradient(turned(TEAPOT_LINE, 28), CHINA.shade, CHINA.body),
    part(torus(1.82, 0.09, 28, 6), CHINA.blue, { p: [0, 0.1, 0], r: [Math.PI / 2, 0, 0] }),
    // The lid, sitting on the neck, with a round knob.
    part(torus(1.42, 0.12, 24, 6), CHINA.blue, { p: [0, 3.36, 0], r: [Math.PI / 2, 0, 0] }),
    paint(turned([[1.38, 3.38], [1.2, 3.72], [0.7, 3.98], [0, 4.06]], 24), CHINA.body),
    part(ball(0.3, 2), CHINA.blue, { p: [0, 4.28, 0] }),
    ...dots,
    // The spout on one side and the handle on the other, both above Milo's ears where they reach furthest.
    paintGradient(tube([{ p: [2.1, 1.25, 0], r: 0.6 }, { p: [2.95, 1.95, 0], r: 0.4 }, { p: [3.35, 3.1, 0], r: 0.28 }], 12, 5), CHINA.shade, CHINA.body),
    part(torus(0.28, 0.07, 12, 5), CHINA.blue, { p: [3.36, 3.12, 0], r: [Math.PI / 2, 0.25, 0] }),
    part(tube([{ p: [-2.1, 2.85, 0], r: 0.17 }, { p: [-3.05, 2.95, 0], r: 0.17 }, { p: [-3.25, 2.0, 0], r: 0.17 }, { p: [-2.45, 1.3, 0], r: 0.17 }], 9, 5), CHINA.blue),
    at(door(1.15, 1.8, CHINA.blue, { back: 1 }), { p: [0, 0, 2.57] }),
    onWall(roundWindow(0.38, CHINA.blue), TEAPOT_LINE, 0.62, 1.75, 0.02),
    part(softBox(1.5, 0.12, 0.7, 0.05), CHINA.shade, { p: [0, 0.05, 2.75] }),
  ]);
}

/** Half the width of the leaf house, and how high its walls lean in, `t` of the way up from the ground to the ridge. */
const leafWall = (t: number): [number, number] => [2.55 * Math.cos(t * Math.PI * 0.5) ** 0.72, 4.05 * Math.sin(t * Math.PI * 0.5)];

/** Lacey's house: one big leaf folded over, its tip curling up over the door, a round window either side. */
export function buildLeafHouse(): THREE.BufferGeometry {
  const steps = 7;
  /** The arch of the leaf at a place along it, from the left foot over the ridge to the right foot. */
  const arch = (z: number, size: number, lift: number): Vec3[] => {
    const row: Vec3[] = [];
    for (let i = -steps; i <= steps; i++) {
      const [x, y] = leafWall(1 - Math.abs(i) / steps);
      row.push([Math.sign(i) * x * size, y * size + lift, z]);
    }
    return row;
  };
  const rows = [arch(-2.9, 0.42, 0), arch(-2.3, 0.82, 0), arch(-1.2, 1, 0), arch(0.4, 1.03, 0), arch(1.7, 1, 0), arch(2.5, 0.9, 0.35), arch(3.0, 0.5, 2.3)];
  const wall = new THREE.Shape();
  for (let i = 0; i <= 12; i++) {
    const [x, y] = leafWall(i / 12);
    if (i === 0) wall.moveTo(-x * 0.98, y);
    else wall.lineTo(-x * 0.98, y * 0.98);
  }
  for (let i = 11; i >= 0; i--) {
    const [x, y] = leafWall(i / 12);
    wall.lineTo(x * 0.98, y * 0.98);
  }
  return merge([
    paintGradient(sheet(rows), LEAFY.roofShade, LEAFY.roof),
    // The leaf's ribs, down either side from the ridge.
    ...[-1.7, -0.5, 0.7, 1.7].flatMap((z) =>
      [-1, 1].map((side) => {
        const joints = [0.96, 0.7, 0.4, 0.15].map((t, i) => {
          const [x, y] = leafWall(t);
          return { p: [side * x * 1.02, y * 1.02, z - i * 0.12] as Vec3, r: 0.05 };
        });
        return part(tube(joints, 5, 3), LEAFY.vein);
      }),
    ),
    part(tube([{ p: [0, 3.35, -2.3], r: 0.1 }, { p: [0, 4.12, -1.2], r: 0.08 }, { p: [0, 4.22, 0.4], r: 0.07 }, { p: [0, 4.12, 1.7], r: 0.05 }], 6, 4), LEAFY.vein),
    part(tube([{ p: [0, 1.7, -2.85], r: 0.13 }, { p: [0, 1.2, -3.3], r: 0.11 }, { p: [0, 0.2, -3.2], r: 0.1 }], 7, 4), LEAFY.stalk),
    part(extrude(wall, 0.12, 0.02), LEAFY.wall, { p: [0, 0, 1.75] }),
    part(extrude(wall, 0.12, 0.02), LEAFY.wall, { p: [0, 0, -2.1], s: [0.8, 0.8, 1] }),
    // A red door with a spot on it: a ladybird lives here.
    at(door(1.15, 1.8, "#ec4a3c", { wood: "#ff7d63" }), { p: [0, 0, 1.85] }),
    ...[-1, 1].map((side) => at(roundWindow(0.3, "#ec4a3c"), { p: [side * 1.35, 1.5, 1.92] })),
    dewdrop(0.24, [0.5, 4.05, 1.2]),
    dewdrop(0.16, [-0.9, 3.45, 0.2]),
  ]);
}

/** The nest of dandelion fluff, low enough to step into, with a dip in it for each buglet. */
export function buildFluffNest(): THREE.BufferGeometry {
  const ring = Array.from({ length: 14 }, (_, i) => {
    const a = (i / 14) * Math.PI * 2;
    return part(ball(0.36 + (i % 3) * 0.04, 1), i % 2 ? FLUFF.white : FLUFF.shade, { p: [Math.cos(a) * 1.42, 0.08, Math.sin(a) * 1.42], s: [1, 0.7, 1] });
  });
  const beds = BUGLET_BEDS.map((bed) => part(ball(0.42, 1), "#fff6fb", { p: [bed.x - FLUFF_NEST.x, 0.0, bed.z - FLUFF_NEST.z], s: [1, 0.25, 1] }));
  return merge([part(cylinder(1.5, 1.55, 0.1, 18), FLUFF.shade, { p: [0, 0.03, 0] }), ...ring, ...beds, ...[0.4, 2.6, 4.5].map((a) => at(dandelionSeed(), { p: [Math.cos(a) * 1.5, 0.3, Math.sin(a) * 1.5], r: [0.25, a, 0.2] }))]);
}

/** One seed of a dandelion clock, with its parasol of fluff. */
export function dandelionSeed(): THREE.BufferGeometry {
  return merge([
    part(rod([0, 0, 0], [0, 0.6, 0], 0.018, 4), FLUFF.seed),
    ...Array.from({ length: 7 }, (_, i) => {
      const a = (i / 7) * Math.PI * 2;
      return part(rod([0, 0.6, 0], [Math.cos(a) * 0.28, 0.8, Math.sin(a) * 0.28], 0.014, 3), FLUFF.white);
    }),
  ]);
}

/** The outline of a flowerpot upside down, above its rim. */
const potLine = (top: number, high: number, foot: number, rim: number): Outline => [[foot * 0.97, rim * 0.9], [top, high - 0.06], [top - 0.07, high], [0, high]];

/** A flowerpot upside down: its rim on the ground, its flat bottom on top. `top` is how far the top reaches; it is `high`. */
function upturnedPot(top: number, high: number, foot: number, rim: number): THREE.BufferGeometry[] {
  return [
    paintGradient(turned(potLine(top, high, foot, rim), 26), POT.clayShade, POT.clay),
    paint(turned([[foot, 0], [foot, rim], [foot * 0.93, rim + 0.05]], 26), POT.rim),
    part(cylinder(top - 0.12, top - 0.12, 0.01, 22), POT.top, { p: [0, high - 0.002, 0] }),
  ];
}

/** A pot house: a flowerpot upside down with a door, two windows, a chimney out of its drain hole and a flower box. */
export function buildPotHouse(trim: string): THREE.BufferGeometry {
  const size = [1.95, 4.2, 2.7, 0.85] as const;
  const wall = potLine(...size);
  return merge([
    ...upturnedPot(...size),
    at(door(1.2, 1.8, trim, { back: 0.3 }), { p: [0, 0, 2.55] }),
    ...[-1, 1].map((side) => onWall(roundWindow(0.38, trim), wall, side * 0.75, 2.35, 0.02)),
    part(cylinder(0.3, 0.34, 0.75, 10), POT.hole, { p: [0, 4.4, 0] }),
    part(cone(0.55, 0.36, 12), trim, { p: [0, 4.92, 0] }),
    // Three dots of paint over the door.
    ...[-0.5, 0, 0.5].map((a) => onWall(dot(0.15, trim), wall, a, 3.25)),
  ]);
}

/** A pot of the stair, or one of the tall ones: these wear the yellow ring that says Shimmer can land here. */
export function buildPotStep(step: StepSpec): THREE.BufferGeometry {
  const { radius, height } = step;
  const rim = Math.min(0.85, height * 0.3);
  const parts = upturnedPot(radius * 0.98, height, radius * 1.04, rim);
  if (step.ride) {
    parts.push(part(torus(radius * 0.68, 0.09, 26, 5), LANDING.ring, { p: [0, height, 0], r: [Math.PI / 2, 0, 0], s: [1, 1, 0.4] }), at(wingMark(), { p: [0, height + 0.02, 0], s: [0.8, 1, 0.8] }));
  }
  return merge(parts);
}

/** The mark of Shimmer's four wings, flat and white, about 1.8 across. */
function wingMark(): THREE.BufferGeometry {
  return merge(
    [0.62, -0.62, Math.PI - 0.62, Math.PI + 0.62].map((turn) =>
      at(paint(blade([[0.12, 0.01, 0.05], [0.5, 0.01, 0.2], [0.8, 0.01, 0.18], [0.95, 0.01, 0]]), LANDING.mark), { r: [0, Math.PI / 2 + turn, 0] }),
    ),
  );
}

/** A leaf lying on the grass for Shimmer to land on: pale, ringed in yellow, with the mark of her wings. */
export function buildLandingLeaf(): THREE.BufferGeometry {
  const rib = (t: number): [number, number] => [-2.3 + t * 4.9, 2.05 * Math.sin(Math.min(1, t * 1.05) * Math.PI) ** 0.6];
  const row = (t: number, y: number, size = 1): Vec3[] => {
    const [z, half] = rib(t);
    return [-1, -0.5, 0, 0.5, 1].map((k): Vec3 => [half * k * size, y, z * size]);
  };
  const ts = [0.0, 0.08, 0.2, 0.38, 0.55, 0.72, 0.87, 1];
  return laidDown(
    merge([
      paint(sheet(ts.map((t) => row(t, 0.05, 1.05))), LANDING.edge),
      paint(sheet(ts.map((t) => row(t, 0.075))), LANDING.leaf),
      part(rod([0, 0.07, -2.9], [0, 0.07, 2.2], 0.045, 5), LANDING.edge),
      part(torus(1.45, 0.1, 26, 4), LANDING.ring, { p: [0, 0.08, 0], r: [Math.PI / 2, 0, 0], s: [1, 1, 0.45] }),
      at(wingMark(), { p: [0, 0.12, 0] }),
    ]),
  );
}

/** A lily pad: a round leaf with a notch, its top at the step's height, on a stalk from the bed of the pond. */
export function buildLilyPad(step: StepSpec): THREE.BufferGeometry {
  const r = step.radius;
  const notch = 0.22;
  const ring = (size: number, y: number): Vec3[] => Array.from({ length: 23 }, (_, i) => {
    const a = notch + (i / 22) * (Math.PI * 2 - notch * 2);
    return [Math.sin(a) * size, y, Math.cos(a) * size];
  });
  const h = step.height;
  const middle: Vec3[] = Array.from({ length: 23 }, () => [0, h, 0]);
  const parts = [
    paint(skin([ring(r, h), middle], true), PAD.top),
    paint(skin([ring(r * 0.94, h - 0.14), ring(r * 1.02, h - 0.02), ring(r, h)], true), PAD.edge),
    ...[0.9, 1.9, 3.14, 4.4, 5.4].map((a) => part(rod([0, h, 0], [Math.sin(a) * r * 0.86, h, Math.cos(a) * r * 0.86], 0.022, 4), PAD.vein)),
    part(cylinder(0.09, 0.12, h, 6, true), PAD.edge, { p: [0, h / 2 - 0.1, 0] }),
  ];
  // A pink water lily rests by the edge of every other pad.
  if (Number(step.id.slice(-1)) % 2 === 0) {
    const x = -r * 0.98;
    for (let i = 0; i < 8; i++) parts.push(at(at(paint(blade([[0.02, 0, 0.05], [0.18, 0.1, 0.11], [0.34, 0.24, 0]]), PAD.flower), { r: [0, (i / 8) * Math.PI * 2, 0] }), { p: [x, h - 0.02, 0.2] }));
    parts.push(part(ball(0.09, 1), PAD.heart, { p: [x, h + 0.08, 0.2] }));
  }
  return merge(parts);
}

/**
 * A round leaf of lady's mantle, the plant that gathers the morning's dew:
 * pleated like a fan, with nine lobes round its edge and a pale rim. It lies
 * on the ground, dark enough to show on the grass; its middle, `under` across,
 * is left out, as whatever lies on it hides that.
 */
function mantleLeaf(under: number, reach: number): THREE.BufferGeometry {
  const lobes = 9;
  const ring = (dip: number, tip: number, low: number, high: number) =>
    Array.from({ length: lobes * 2 + 1 }, (_, i): Vec3 => {
      const a = (i / (lobes * 2)) * Math.PI * 2;
      const out = i % 2 ? tip : dip;
      return [Math.sin(a) * out, i % 2 ? high : low, Math.cos(a) * out];
    });
  const edge = ring(reach * 0.86, reach * 0.96, 0.03, 0.13);
  return merge([
    paint(faceted(skin([ring(under, under, 0.03, 0.07), edge])), FLOWER.stemFoot),
    paint(faceted(skin([edge, ring(reach * 0.89, reach, 0.03, 0.12)])), CLOVER.mark),
  ]);
}

/** The giant dewdrop: a wobbly round drop resting on a dark, pleated leaf. */
export function buildGiantDewdrop(spec: BouncerSpec): THREE.BufferGeometry {
  const { capRadius: r, capHeight: h } = spec;
  return merge([
    mantleLeaf(r * 0.8, r * 1.75),
    paintGradient(turned([[r * 0.86, 0.02], [r, h * 0.3], [r * 0.93, h * 0.62], [r * 0.66, h * 0.88], [r * 0.32, h * 0.98], [0, h]], 24), DEW.low, DEW.high),
    part(ball(0.2, 1), DEW.shine, { p: [-r * 0.45, h * 0.86, r * 0.42], r: [0.5, 0, 0.5], s: [1.5, 0.35, 0.9] }),
    part(ball(0.09, 1), DEW.shine, { p: [-r * 0.1, h * 0.93, r * 0.55], s: [1, 0.5, 1] }),
  ]);
}

/** Where the watering can's round body stands in its own patch of ground, and how wide it is. */
export const CAN_BODY = { back: 1.1, radius: 2.3, height: 3.9 } as const;

/** The watering can: a blue tin body with a white band, a long spout with a yellow rose, and a handle over the top. */
export function buildWateringCan(): THREE.BufferGeometry {
  const { back, radius: r, height: h } = CAN_BODY;
  const z = -back;
  return merge([
    paintGradient(at(turned([[r, 0], [r, 0.12], [r * 0.97, 0.2], [r * 0.88, h - 0.1], [r * 0.9, h]], 28), { p: [0, 0, z] }), CAN.shade, CAN.body),
    paint(at(insideOut(turned([[r * 0.7, h - 1.2], [r * 0.86, h]], 24)), { p: [0, 0, z] }), CAN.inside),
    part(cylinder(r * 0.84, r * 0.84, 0.02, 24), DEW.low, { p: [0, h - 0.7, z] }),
    paint(at(turned([[r * 0.955, 1.5], [r * 0.93, 2.1]], 28), { p: [0, 0, z] }), CAN.band),
    part(torus(r * 0.89, 0.09, 28, 6), CAN.band, { p: [0, h, z], r: [Math.PI / 2, 0, 0] }),
    paintGradient(tube([{ p: [0, 0.8, z + r * 0.8], r: 0.62 }, { p: [0, 2.2, 2.3], r: 0.42 }, { p: [0, 4.3, 3.5], r: 0.3 }], 12, 5), CAN.shade, CAN.body),
    // The rose at the end of the spout, with its little holes.
    part(cylinder(0.78, 0.32, 0.5, 16), CAN.rose, { p: [0, 4.5, 3.62], r: [0.52, 0, 0] }),
    ...Array.from({ length: 7 }, (_, i) => {
      const a = (i / 6) * Math.PI * 2;
      const out = i === 6 ? 0 : 0.45;
      const [x, y] = [Math.cos(a) * out, Math.sin(a) * out];
      return part(ball(0.07, 0), CAN.roseHole, { p: [x, 4.5 + 0.25 * Math.cos(0.52) - y * Math.sin(0.52), 3.62 + 0.25 * Math.sin(0.52) + y * Math.cos(0.52)], s: [1, 0.6, 1] });
    }),
    part(tube([{ p: [0, h, z + r * 0.75], r: 0.16 }, { p: [0, h + 1.55, z + 0.5], r: 0.16 }, { p: [0, h + 1.3, z - 1.5], r: 0.16 }, { p: [0, h - 1.2, z - r * 0.95], r: 0.16 }], 9, 6), CAN.band),
  ]);
}

/** The fallen apple: red with a sunny cheek, a stalk, and its leaf still on. */
export function buildApple(): THREE.BufferGeometry {
  const line: [number, number][] = [[0.9, 0], [1.9, 0.35], [2.75, 1.5], [3.0, 2.75], [2.7, 3.85], [1.9, 4.5], [1.0, 4.6], [0.35, 4.2], [0, 4.0]];
  return merge([
    paintGradient(turned(line, 30), APPLE_PAINT.glow, APPLE_PAINT.red),
    part(tube([{ p: [0, 3.95, 0], r: 0.13 }, { p: [0.1, 4.7, 0.1], r: 0.12 }, { p: [0.4, 5.35, 0.2], r: 0.15 }], 7, 4), APPLE_PAINT.stalk),
    at(paint(blade([[0, 0, 0.05], [0.6, 0.3, 0.5], [1.3, 0.35, 0.6], [2.0, 0.1, 0.35], [2.5, -0.2, 0]], 0.15), APPLE_PAINT.leaf), { p: [0.1, 4.75, 0.1], r: [0, 2.1, 0] }),
    part(ball(1, 1), APPLE_PAINT.shine, { p: [-1.35, 3.45, 2.1], r: [-0.45, -0.55, 0.3], s: [0.28, 0.55, 0.1] }),
    dewdrop(0.26, [1.6, 4.55, 1.0]),
    dewdrop(0.18, [2.0, 4.15, 1.45]),
  ]);
}

/** Twigs laid round the vegetable patch, with a gap in the east where Anton stands. */
function buildPatchEdge(): THREE.BufferGeometry {
  const { west, east, north, south } = PATCH.ground;
  const parts: THREE.BufferGeometry[] = [];
  const lay = (x0: number, z0: number, x1: number, z1: number) => {
    const count = Math.round(Math.hypot(x1 - x0, z1 - z0) / 3);
    for (let i = 0; i < count; i++) {
      const p = (t: number): Vec3 => {
        const x = x0 + (x1 - x0) * t;
        const z = z0 + (z1 - z0) * t;
        return [x, terrainHeight(x, z) + 0.06, z];
      };
      parts.push(part(rod(p((i + 0.03) / count), p((i + 0.97) / count), 0.13, 6), i % 2 ? TWIG.wood : TWIG.light));
    }
  };
  lay(west, north, east, north);
  lay(west, south, east, south);
  lay(west, north, west, south);
  lay(east, north, east, 20);
  lay(east, 29, east, south);
  return merge(parts);
}

/** A cabbage: a firm heart in two rings of leaves that open round it. Every third is a red one. */
export function buildCabbage(red: boolean): THREE.BufferGeometry {
  const { heart, height, reach } = CABBAGE;
  const colours = red ? VEGETABLES.redCabbage : VEGETABLES.cabbage;
  const ring = (count: number, out: number, up: number, wide: number, turn: number, colour: string) =>
    Array.from({ length: count }, (_, i) => {
      const leaf = blade([[0.2, 0.06, 0.14], [out * 0.8, up * 0.5, wide], [out, up, wide * 0.55]], 0.3);
      return at(paint(leaf, colour), { r: [0, turn + (i / count) * Math.PI * 2, 0] });
    });
  return merge([
    paintGradient(at(ball(heart, 1), { p: [0, height - heart * 0.93, 0], s: [1, 0.93, 1] }), colours.leaf, colours.heart),
    ...ring(5, heart * 1.22, height * 0.82, 0.46, 0.5, colours.leaf),
    ...ring(5, reach - 0.1, height * 0.5, 0.62, 0, colours.outer),
  ]);
}

/** A carrot in the ground: its orange shoulders, and a plume of leaves. */
export function buildCarrot(): THREE.BufferGeometry {
  return merge([
    part(turned([[0.36, -0.1], [0.37, 0.12], [0.26, 0.27], [0, 0.3]], 7), VEGETABLES.carrot),
    ...[0, 1, 2, 3, 4, 5].map((i) => {
      const out = i % 2 ? 0.62 : 0.34;
      const high = i % 2 ? 1.05 : 1.4;
      return at(paint(blade([[0.04, 0.24, 0.05], [out * 0.55, high * 0.75, 0.2], [out, high, 0.03]]), i % 2 ? VEGETABLES.carrotLeaf : VEGETABLES.carrotLeafLight), { r: [0, i * 1.05, 0] });
    }),
  ]);
}

/** What grows along the edges of Anton's patch, each row on a low ridge of dug earth. */
export function buildVegetables(): THREE.BufferGeometry {
  const ridge = (row: readonly { x: number; z: number }[]) => {
    const [a, b] = [row[0], row[row.length - 1]];
    const long = Math.hypot(b.x - a.x, b.z - a.z) + 1.8;
    const [x, z] = [(a.x + b.x) / 2, (a.z + b.z) / 2];
    return paintGradient(at(at(cylinder(0.85, 0.85, long, 8), { r: [0, 0, Math.PI / 2], s: [0.2, 1, 1] }), { p: [x, terrainHeight(x, z), z], r: [0, a.x === b.x ? Math.PI / 2 : 0, 0] }), VEGETABLES.ridge, VEGETABLES.ridgeTop);
  };
  const rows = [CABBAGES.slice(0, 8), CABBAGES.slice(8), CARROTS.slice(0, 9), CARROTS.slice(9)];
  const planted = (geometry: THREE.BufferGeometry, { x, z }: { x: number; z: number }, i: number) => at(geometry, { p: [x, terrainHeight(x, z) + 0.1, z], r: [0, i * 1.7, 0], s: [1, 1, 1].map(() => 0.88 + ((i * 5) % 7) * 0.035) as Vec3 });
  return merge([...rows.map(ridge), ...CABBAGES.map((spot, i) => planted(buildCabbage(i % 3 === 1), spot, i)), ...CARROTS.map((spot, i) => planted(buildCarrot(), spot, i))]);
}

/** Everything still and solid, built where it stands, in one geometry. */
export function buildLandmarks(): THREE.BufferGeometry {
  return merge([
    standing(buildTeapot(), HOME),
    standing(buildLeafHouse(), LEAF_HOUSE),
    standing(buildFluffNest(), { ...FLUFF_NEST, y: terrainHeight(FLUFF_NEST.x, FLUFF_NEST.z), yaw: 0 }),
    ...POT_HOUSES.map((pot, i) => standing(buildPotHouse(POT_TRIMS[i]), pot)),
    standing(buildWateringCan(), WATERING_CAN),
    standing(buildApple(), APPLE),
    buildPatchEdge(),
    buildVegetables(),
  ]);
}

/** The silk bridge: a woven mat of spider silk between four twigs, with strands for rails and dew hung all along them. */
export function buildSilkBridge(bridge: BridgeSpec): THREE.BufferGeometry {
  const half = bridge.width / 2;
  const deck = (s: number) => bridgeDeckHeight(bridge, s);
  const rows = 26;
  const along = Array.from({ length: rows + 1 }, (_, i) => -bridge.length / 2 + (i / rows) * bridge.length);
  const mat = skin(along.map((s) => [-half, half].map((x): Vec3 => [x, deck(s) - 0.01, s])));
  const under = skin(along.map((s) => [-half, half].map((x): Vec3 => [x, deck(s) - 0.09, s])), true);
  const parts = [paint(mat, SILK.deck), paint(under, SILK.knot)];
  const strand = (x: number, up: (s: number) => number, r: number, color: string) =>
    parts.push(part(tube(along.filter((_, i) => i % 2 === 0).map((s) => ({ p: [x, deck(s) + up(s), s] as Vec3, r })), 4, 1), color));
  for (const x of [-half, -half / 2, 0, half / 2, half]) strand(x, () => 0.005, 0.035, SILK.strand);
  for (let i = 1; i < rows; i++) parts.push(part(rod([-half, deck(along[i]) + 0.01, along[i]], [half, deck(along[i]) + 0.01, along[i]], 0.022, 4), i % 2 ? SILK.strand : SILK.knot));
  const line = half - BRIDGE_RAIL_INSET;
  /** The rails hang in five gentle swags. */
  const swag = (s: number) => 0.82 + 0.24 * Math.abs(Math.cos(((s + bridge.length / 2) / bridge.length) * Math.PI * 5));
  for (const side of [-1, 1]) {
    strand(side * line, swag, 0.045, SILK.strand);
    strand(side * line, (s) => swag(s) * 0.5, 0.03, SILK.strand);
    for (let i = 0; i <= rows; i += 2) {
      const s = along[i];
      parts.push(part(rod([side * line, deck(s), s], [side * line, deck(s) + swag(s), s], 0.022, 4), SILK.strand));
      parts.push(dewdrop(0.085 + (i % 4) * 0.012, [side * line, deck(s) + swag(s) - 0.06, s], 0));
    }
    for (const end of [-1, 1]) {
      const s = (end * bridge.length) / 2;
      parts.push(part(capsule(0.17, 1.5, 7, 2), SILK.post, { p: [side * (half + 0.1), deck(s) + 0.35, s] }), part(dome(0.21, 8, 3), SILK.postTop, { p: [side * (half + 0.1), deck(s) + 1.2, s] }));
    }
  }
  return merge(parts);
}

/** A round leaf mat for under a game's things. */
export function buildMat(radius: number, color: string = GROUND.soilLight): THREE.BufferGeometry {
  return paint(at(extrude(circleShape(radius), 0.04, 0), { r: [-Math.PI / 2, 0, 0] }), color);
}
