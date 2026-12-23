/**
 * The lanterns Lantern Fair is named after: the poles they are hung from, the
 * strings between them, the arch over the run's starting line, the ones that
 * float on the lake, and the fireflies that have come to look at them. What
 * glows is painted with its own light: none of it lights anything else, and
 * none of it ever blinks. No React in here: only shapes and places.
 */
import type * as THREE from "three";
import { lerp } from "@/game/core/math";
import { LANTERN_POLES, LANTERN_STRINGS, START_ARCH_POLES, type StringSpec } from "@/game/world/funfair/layout";
import { LAKE, LANTERN_TREE_SITE } from "@/game/world/funfair/sites";
import { terrainHeight } from "@/game/world/funfair/terrain";
import type { Point3 } from "@/game/world/types";
import { at, ball, cylinder, paint, part, sheet, skin, tube, turned, type Vec3 } from "../../lib/geometry";
import { bunting, built, lantern, star, stripedPole, together, type Built, type LanternShape } from "./kit";
import { CREAM, GOLD, PAINT, ROPE, WOOD, type LampTone } from "./palette";
import { buildPathLamps } from "./placing";

const TURN = Math.PI * 2;
const isArch = (string: StringSpec): boolean => string.from === START_ARCH_POLES[0];

/** Where a string is, so much of the way along it: it hangs down between its poles like any rope. */
export function stringAt(string: StringSpec, t: number): Point3 {
  const [a, b] = [LANTERN_POLES[string.from], LANTERN_POLES[string.to]];
  return { x: lerp(a.x, b.x, t), y: lerp(a.y + a.height, b.y + b.height, t) - 0.1 - 4 * string.sag * t * (1 - t), z: lerp(a.z, b.z, t) };
}

/** A lantern on a string. */
export interface HangingLamp extends Point3 {
  string: number;
  shape: LanternShape;
  tone: LampTone;
  size: number;
}

const TONES: readonly LampTone[] = ["gold", "rose", "aqua", "peach", "lilac", "leaf"];
const SHAPES: readonly LanternShape[] = ["round", "long", "round", "star", "tulip"];

/** Every lantern on the strings: a metre and a half apart, no two alike side by side, and bigger ones on the arch. */
export const HANGING: readonly HangingLamp[] = LANTERN_STRINGS.flatMap((string, i) => {
  const [a, b] = [LANTERN_POLES[string.from], LANTERN_POLES[string.to]];
  const count = Math.max(3, Math.round(Math.hypot(a.x - b.x, a.z - b.z) / 1.45));
  return Array.from({ length: count }, (_, k): HangingLamp => {
    const place = stringAt(string, (k + 0.5) / count);
    if (isArch(string)) return { ...place, string: i, shape: k % 2 === 0 ? "star" : "round", tone: k % 2 === 0 ? "gold" : "rose", size: 0.92 };
    return { ...place, string: i, shape: SHAPES[(i * 2 + k) % SHAPES.length], tone: TONES[(i * 5 + k) % TONES.length], size: 0.46 + ((i + k) % 3) * 0.05 };
  });
});

/** The ropes of all the strings, and all the lanterns on them. */
export function buildStrings(): Built {
  const steps = 7;
  const point = (string: StringSpec, t: number): Vec3 => {
    const { x, y, z } = stringAt(string, t);
    return [x, y, z];
  };
  // A string is three-cornered: nobody sees that of something as thin as this.
  const round = (string: StringSpec, t: number): Vec3[] => {
    const [x, y, z] = point(string, t);
    const [a, b] = [LANTERN_POLES[string.from], LANTERN_POLES[string.to]];
    const wide = Math.hypot(b.x - a.x, b.z - a.z);
    const [dx, dz] = [(-(b.z - a.z) / wide) * 0.022, ((b.x - a.x) / wide) * 0.022];
    return [[x, y + 0.025, z], [x + dx, y - 0.014, z + dz], [x - dx, y - 0.014, z - dz], [x, y + 0.025, z]];
  };
  const ropes = LANTERN_STRINGS.map((string) => paint(skin(Array.from({ length: steps + 1 }, (_, k) => round(string, k / steps)), true), ROPE));
  return built(ropes, HANGING.flatMap((lamp) => lantern(lamp.shape, lamp.tone, lamp.size, 6).map((g) => at(g, { p: [lamp.x, lamp.y, lamp.z], r: [0, lamp.shape === "star" ? starYaw(lamp.string) : 0, 0] }))));
}

/** Where the soft light round each hanging lantern is, in the middle of its paper, and in what colour. */
export const HALOS: readonly (Point3 & { tone: LampTone })[] = HANGING.map(({ x, y, z, shape, size, tone }) => ({ x, y: y - size * (shape === "long" ? 0.74 : 0.6), z, tone }));

/** How bright the lanterns are at a moment, against their brightest: they breathe, slowly and only a little. With less motion asked for they hold still. */
export const breath = (now: number, still: boolean): number => (still ? 1 : 0.95 + 0.05 * Math.sin((now * 2 * Math.PI) / 7));

/** The way a flat star looks on its string: across it. */
function starYaw(string: number): number {
  const [a, b] = [LANTERN_POLES[LANTERN_STRINGS[string].from], LANTERN_POLES[LANTERN_STRINGS[string].to]];
  return Math.atan2(b.x - a.x, b.z - a.z) + Math.PI / 2;
}

/** The poles, each with a painted foot and a gold ball on top; and the arch over the starting line, a bent beam with chequered flags. */
export function buildPoles(): Built {
  const solid: THREE.BufferGeometry[] = [];
  LANTERN_POLES.forEach((pole, i) => {
    const put = (geometry: THREE.BufferGeometry) => solid.push(at(geometry, { p: [pole.x, pole.y, pole.z] }));
    if ((START_ARCH_POLES as readonly number[]).includes(i)) {
      put(at(stripedPole(0.17, pole.height + 0.5, [PAINT.rose, CREAM]), { p: [0, -0.4, 0] }));
      put(part(cylinder(0.32, 0.38, 0.75, 10), PAINT.plum, { p: [0, 0.05, 0] }));
      put(part(ball(0.26, 2), GOLD, { p: [0, pole.height + 0.2, 0] }));
      return;
    }
    put(part(cylinder(0.07, 0.1, pole.height + 0.3, 7, true), WOOD.dark, { p: [0, (pole.height - 0.3) / 2, 0] }));
    put(part(turned([[0.2, -0.35], [0.2, 0.22], [0.08, 0.44]], 8), [PAINT.violet, PAINT.teal, PAINT.rose][i % 3]));
    // The gold ring near the top and the gold ball on it are turned in one piece.
    put(part(turned([[0.06, -0.24], [0.115, -0.2], [0.115, -0.11], [0.05, -0.08], [0.13, 0.02], [0.09, 0.13], [0, 0.17]], 6), GOLD, { p: [0, pole.height, 0] }));
  });
  const [a, b] = START_ARCH_POLES.map((i) => LANTERN_POLES[i]);
  const top = (t: number, over: number): Vec3 => [lerp(a.x, b.x, t), lerp(a.y + a.height, b.y + b.height, t) - 0.15 + Math.sin(Math.PI * t) * 1.15 + over, lerp(a.z, b.z, t)];
  solid.push(part(tube([0, 0.25, 0.5, 0.75, 1].map((t) => ({ p: top(t, 0), r: 0.15 })), 7, 4), PAINT.violet));
  solid.push(at(star(0.62, PAINT.sun, 0.16), { p: top(0.5, 0.35), r: [0, Math.PI / 2, 0] }));
  // Two lines of flags, dark and pale like the squares on the ground under them.
  for (const [t0, t1] of [[0.03, 0.5], [0.5, 0.97]]) solid.push(...bunting(top(t0, -0.15), top(t1, -0.15), 0.15, 9, [PAINT.plum, CREAM], 0.44));
  return built(solid);
}

/** All the lanterns that stand still, with whatever carries them: poles, strings, and the little lamps along the paths. */
export const buildLanterns = (): Built => together(buildPoles(), buildStrings(), buildPathLamps());

// ---------------------------------------------------------------------------
// On the lake, and in the air
// ---------------------------------------------------------------------------

/** The lanterns that float on the lake: where each belongs, and its colour. Those in the south keep clear of the jetty. */
export const FLOATS: readonly { x: number; z: number; tone: LampTone }[] = [
  [4.4, 70], [4.6, 190], [4.3, 300], [9.4, 42], [9, 92], [9.6, 140], [9.2, 186], [9.5, 232], [9.1, 275], [9.4, 320],
].map(([r, degrees], i) => ({ x: LAKE.x + Math.sin((degrees * Math.PI) / 180) * r, z: LAKE.z + Math.cos((degrees * Math.PI) / 180) * r, tone: TONES[(i * 5) % TONES.length] }));

/** Where a floating lantern is, and how it is turned: each goes slowly round a small circle of its own. */
export function floatAt(i: number, now: number): Point3 & { yaw: number } {
  const { x, z } = FLOATS[i];
  const angle = now * 0.11 * (i % 2 ? 1 : -1) + i * 1.7;
  return { x: x + Math.sin(angle) * 0.55, y: 0.03 + Math.sin(now * 0.7 + i) * 0.025, z: z + Math.cos(angle) * 0.55, yaw: angle * 0.6 };
}

/** A lantern that floats: a paper lily on a round leaf, its light in the middle. Petals and light take the colour it is given. */
export function buildFloat(): Built {
  /** One petal, bent up and outward from the middle. */
  const petal = (angle: number, out: number, up: number) =>
    at(paint(sheet([[0, 0.05], [0.4, 0.15], [0.78, 0.12], [1, 0.01]].map(([t, wide]) => [-wide, wide].map((x): Vec3 => [x, 0.03 + up * t * t, 0.1 + out * t]))), "#ffffff", 1), { r: [0, angle, 0] });
  const solid = [
    part(turned([[0.02, -0.04], [0.56, -0.05], [0.62, 0.02], [0.55, 0.035], [0, 0.03]], 12), "#5fae7d"),
    ...Array.from({ length: 7 }, (_, k) => petal((k / 7) * TURN, 0.42, 0.3)),
    ...Array.from({ length: 5 }, (_, k) => petal(((k + 0.5) / 5) * TURN, 0.22, 0.42)),
  ];
  return built(solid, [part(ball(0.15, 1), "#fff6cf", { p: [0, 0.24, 0], s: [1, 1.25, 1] })]);
}

/** How many fireflies there are. */
export const FIREFLIES = 34;
/** Where they like to be: along the lake's bank, and under the old tree. */
const HAUNTS: readonly Point3[] = Array.from({ length: FIREFLIES }, (_, i) => {
  const angle = i * 2.39996;
  if (i % 5 === 4) return { x: LANTERN_TREE_SITE.x + Math.sin(angle) * 4.5, y: 1.5 + (i % 3) * 0.7, z: LANTERN_TREE_SITE.z + Math.cos(angle) * 4.5 };
  return { x: LAKE.x + Math.sin(angle) * (12.5 + (i % 4) * 2.1), y: 0.95 + (i % 4) * 0.42, z: LAKE.z + Math.cos(angle) * (12.5 + (i % 4) * 2.1) };
});

/** Where a firefly is at this moment: it drifts to and fro, and its light never goes out. */
export function fireflyAt(i: number, now: number): Point3 {
  const home = HAUNTS[i];
  const p = i * 1.93;
  const x = home.x + Math.sin(now * 0.23 + p) * 1.3 + Math.sin(now * 0.51 + p * 2) * 0.35;
  const z = home.z + Math.cos(now * 0.19 + p * 1.3) * 1.3 + Math.sin(now * 0.43 + p) * 0.35;
  const y = Math.max(0, terrainHeight(home.x, home.z), terrainHeight(x, z)) + home.y + Math.sin(now * 0.37 + p) * 0.3;
  return { x, y, z };
}
