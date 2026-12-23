/**
 * The sleepy windows of Storybook Castle: a piece of honey stone wall under a
 * little plum roof, with one wide window in it. Before Milo helps, a silver
 * moon hangs over the window and the flowers beside it are shut; after, the
 * sun is up and they are open, in the colour of their place. The two shutters
 * themselves, the words on them and the picture behind them belong to the
 * castle's own scene (`worlds/castle/Shutters.tsx`), as no two windows have
 * the same. The front of the window looks along +z.
 */
import * as THREE from "three";
import { at, ball, box, cone, disc, extrude, merge, moonShape, paint, paintGradient, part, rod, starShape, turned, type Vec3 } from "../lib/geometry";
import { ROOF, STONE, THATCH } from "../worlds/castle/palette";
import type { JobModels } from "./jobModels";

export const SHUTTER = {
  /** The window: from its middle to each side, its foot and its top, and how far forward of the middle of the place the shutters hang. */
  half: 0.6,
  low: 0.27,
  high: 0.88,
  front: 0.17,
  /** Half the width of the wall, and how far it goes back. */
  wall: 0.76,
  back: -0.3,
  dark: "#4b3a4f",
  moon: "#c9d6ee",
  sun: "#ffcf3f",
} as const;

/** How high the moon hangs, and the sun after it: in front of the roof. */
const SKY: Vec3 = [0, 1.06, 0.23];

/** A pot of flowers to one side of the window: three on their stalks, shut or open. White where they take the colour of their place. */
function flowers(side: number, open: boolean): THREE.BufferGeometry[] {
  return [
    [0.7, 0.22, 0.3],
    [0.81, 0.16, 0.36],
    [0.6, 0.15, 0.37],
  ].flatMap(([x, y, z]) => {
    const head: Vec3 = [side * x, y + 0.05, z];
    const stalk = paint(rod([side * 0.7, 0.06, 0.32], [side * x, y, z], 0.014, 4), "#5c914c");
    if (!open) return [stalk, part(ball(0.036, 0), "#ffffff", { p: head, s: [0.8, 1.35, 0.8] }, 1)];
    const petals = Array.from({ length: 5 }, (_, i) => {
      const angle = (i / 5) * Math.PI * 2;
      return part(ball(0.048, 0), "#ffffff", { p: [head[0] + Math.cos(angle) * 0.055, head[1] + Math.sin(angle) * 0.05, head[2] + 0.01], s: [1, 1, 0.45] }, 1);
    });
    return [stalk, ...petals, part(ball(0.034, 0), "#ffd43b", { p: [head[0], head[1], head[2] + 0.035] })];
  });
}

/** The window's wall, its roof and its pots. */
function buildWindowWall(): THREE.BufferGeometry {
  const { half, low, high, wall, back, front, dark } = SHUTTER;
  const face = front - 0.05;
  const deep = face - back;
  const middle = (face + back) / 2;
  const top = high + 0.1;
  const parts: THREE.BufferGeometry[] = [
    // The wall round the window, in four pieces, and the dark room behind it.
    paintGradient(at(box(wall * 2, low + 0.2, deep), { p: [0, (low - 0.2) / 2, middle] }), STONE.dark, STONE.mid),
    part(box(wall * 2, top - high, deep), STONE.light, { p: [0, (top + high) / 2, middle] }),
    ...[-1, 1].map((side) => part(box(wall - half, high - low, deep), STONE.mid, { p: [side * (wall + half) * 0.5, (low + high) / 2, middle] })),
    part(box(half * 2, high - low, 0.02), dark, { p: [0, (low + high) / 2, middle] }),
    // A pale sill under it, and a pale stone at every corner of the wall.
    part(box(half * 2 + 0.16, 0.055, 0.09), STONE.pale, { p: [0, low - 0.03, face + 0.02] }),
    ...[-1, 1].flatMap((side) => [0.16, 0.72].map((y, i) => part(box(i ? 0.13 : 0.18, 0.17, deep + 0.03), STONE.pale, { p: [side * (wall - (i ? 0.05 : 0.075)), y, middle] }))),
  ];
  // The roof: two slopes of plum slates in three rows each, with a gold ball at either end of the ridge.
  const ridge = 1.2;
  const reach = deep / 2 + 0.11;
  for (const side of [-1, 1]) {
    for (let row = 0; row < 3; row++) {
      const [lower, upper] = [row / 3, (row + 1) / 3];
      const out = (t: number) => reach * (1 - t);
      const up = (t: number) => top - 0.03 + (ridge - top) * t;
      const run = Math.hypot(out(lower) - out(upper), up(upper) - up(lower));
      parts.push(
        part(box(wall * 2 + 0.2, 0.035, run + 0.05), ROOF.plum[row % 2], {
          p: [0, (up(lower) + up(upper)) / 2 + 0.012 * (2 - row), middle + (side * (out(lower) + out(upper))) / 2],
          r: [side * Math.atan2(up(upper) - up(lower), out(lower) - out(upper)), 0, 0],
        }),
      );
    }
    // The gable at each end is filled in.
    const gable = new THREE.Shape([new THREE.Vector2(-reach + 0.06, top - 0.02), new THREE.Vector2(reach - 0.06, top - 0.02), new THREE.Vector2(0, ridge - 0.03)]);
    parts.push(paint(at(extrude(gable, 0.04, 0, 1), { p: [side * (wall - 0.02), 0, middle], r: [0, Math.PI / 2, 0] }), STONE.light));
    parts.push(part(ball(0.042, 0), ROOF.gold, { p: [side * (wall + 0.06), ridge + 0.008, middle] }));
    // A pot of earth for the flowers.
    parts.push(paint(turned([[0.085, -0.03], [0.12, 0.105], [0.1, 0.105], [0.098, 0.085]], 9).translate(side * 0.7, 0, 0.32), "#c9744e"), part(disc(0.1, 9), THATCH.dark, { p: [side * 0.7, 0.088, 0.32] }));
  }
  return merge(parts);
}

export function buildSleepyWindow(): JobModels {
  const { moon, sun } = SHUTTER;
  const rays = Array.from({ length: 8 }, (_, i) => {
    const angle = (i / 8) * Math.PI * 2;
    return part(cone(0.026, 0.055, 4), sun, { p: [SKY[0] + Math.sin(angle) * 0.135, SKY[1] + Math.cos(angle) * 0.135, SKY[2]], r: [0, 0, -angle] });
  });
  return {
    base: buildWindowWall(),
    before: merge([
      paint(at(extrude(moonShape(0.12, 0.24, "left"), 0.03, 0.006, 8), { p: [SKY[0], SKY[1], SKY[2] - 0.015] }), moon),
      part(at(extrude(starShape(0.036, 0.016, 5), 0.016, 0, 1), {}), "#fff3b8", { p: [0.2, 1.1, SKY[2]] }),
      ...[-1, 1].flatMap((side) => flowers(side, false)),
    ]),
    after: merge([part(ball(0.1, 1), sun, { p: SKY, s: [1, 1, 0.4] }), ...rays, ...[-1, 1].flatMap((side) => flowers(side, true))]),
    focus: (SHUTTER.low + SHUTTER.high) / 2,
  };
}
