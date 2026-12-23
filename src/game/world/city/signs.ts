/**
 * The pictures of Cogwheel City that are both out in the world and on the
 * screen's buttons, as plain outlines, so that a card a child lays is the
 * very card that is seen over the robot's head.
 */
import type { LampId } from "@/game/logic/brightSparks";
import type { OrderCard } from "@/game/logic/robotOrders";

/** A shape by the corners of its edge, in a square from -1 to 1: x to the right, y up. */
export type Outline = readonly (readonly [x: number, y: number])[];

/** An arrow straight up: from its foot, its shoulders at `neck`, to its tip. */
const arrowUp = (foot: number, neck: number, tip: number): Outline => [[-0.19, foot], [0.19, foot], [0.19, neck], [0.56, neck], [0, tip], [-0.56, neck], [-0.19, neck]];

/** A part of a round, from one angle to another. */
const arc = (x: number, y: number, radius: number, from: number, to: number, steps = 5): Outline =>
  Array.from({ length: steps + 1 }, (_, i) => from + ((to - from) * i) / steps).map((angle) => [x + Math.cos(angle) * radius, y + Math.sin(angle) * radius] as const);

/** Up, and round to the left. */
const ROUND_TO_THE_LEFT: Outline = [
  ...([[0.14, -0.8], [0.52, -0.8]] as const),
  ...arc(0, -0.08, 0.52, 0, Math.PI / 2),
  ...([[-0.18, 0.44], [-0.18, 0.82], [-0.82, 0.25], [-0.18, -0.32], [-0.18, 0.06]] as const),
  ...arc(0, -0.08, 0.14, Math.PI / 2, 0, 3),
];
const inMirror = (outline: Outline): Outline => outline.map(([x, y]) => [-x, y] as const).reverse();

/** What a card tells the robot to do: on one tile, turn left, turn right, or on until there is something in the way. */
export const ORDER_SIGNS: Readonly<Record<OrderCard, readonly Outline[]>> = {
  forward: [arrowUp(-0.8, 0.12, 0.82)],
  left: [ROUND_TO_THE_LEFT],
  right: [inMirror(ROUND_TO_THE_LEFT)],
  until: [arrowUp(-0.86, -0.16, 0.42), [[-0.78, 0.56], [0.78, 0.56], [0.78, 0.86], [-0.78, 0.86]]],
};

/** A band of one width along a line from point to point. */
function band(line: Outline, half: number): Outline {
  const sides = line.map(([x, y], i) => {
    const [ax, ay] = line[Math.max(0, i - 1)];
    const [bx, by] = line[Math.min(line.length - 1, i + 1)];
    const long = Math.hypot(bx - ax, by - ay);
    return [x, y, (-(by - ay) / long) * half, ((bx - ax) / long) * half] as const;
  });
  return [...sides.map(([x, y, across, up]) => [x + across, y + up] as const), ...sides.map(([x, y, across, up]) => [x - across, y - up] as const).reverse()];
}

const deg = (degrees: number) => (degrees * Math.PI) / 180;
/** The point so far out from the middle, in that direction. */
const out = (degrees: number, far: number) => [Math.cos(deg(degrees)) * far, Math.sin(deg(degrees)) * far] as const;

/** A round arrow, over the top and down on the right: the way a clock goes. */
const CLOCKWISE: Outline = [...arc(0, 0, 0.72, deg(238), deg(4), 13), out(4, 0.9), out(-38, 0.6), out(4, 0.26), ...arc(0, 0, 0.46, deg(4), deg(238), 13)];
/** Which way a gear turns: 1 the way a clock goes, -1 the other. */
const WAY_SIGNS = { 1: [CLOCKWISE], [-1]: [inMirror(CLOCKWISE)] } as const;
export const waySign = (way: 1 | -1): readonly Outline[] => WAY_SIGNS[way];

/** What nobody has said yet. */
export const QUESTION_SIGN: readonly Outline[] = [band([...arc(0, 0.4, 0.34, deg(170), deg(-42), 9), [0.07, -0.02], [0, -0.36]], 0.13), arc(0, -0.72, 0.16, 0, deg(330), 11)];
/** The bell of the third round, and the handle that is turned for it. */
export const BELL_SIGN: readonly Outline[] = [
  [...arc(0, 0.3, 0.46, 0, Math.PI, 8), [-0.52, -0.16], [-0.8, -0.44], [-0.8, -0.56], [0.8, -0.56], [0.8, -0.44], [0.52, -0.16]],
  arc(0, -0.66, 0.2, Math.PI, Math.PI * 2, 6),
];
export const HANDLE_SIGN: readonly Outline[] = [arc(-0.42, -0.42, 0.42, 0, deg(330), 11), band([[-0.3, -0.3], [0.5, 0.5]], 0.13), arc(0.54, 0.54, 0.3, 0, deg(330), 11)];

/** The lamps of Bright Sparks as they are drawn while they are dark: a bulb with its screw, a star, and a moon. */
export const LAMP_SIGNS: Readonly<Record<LampId, readonly Outline[]>> = {
  lamp: [
    [...arc(0, 0.28, 0.58, deg(-50), deg(230), 14), [-0.27, -0.42], [0.27, -0.42]],
    [[-0.27, -0.5], [0.27, -0.5], [0.27, -0.66], [-0.27, -0.66]],
    [[-0.2, -0.74], [0.2, -0.74], [0.13, -0.9], [-0.13, -0.9]],
  ],
  star: [Array.from({ length: 10 }, (_, i) => out(90 + i * 36, i % 2 ? 0.42 : 0.92))],
  // The hollow is a part of another round, which goes through both of the moon's tips.
  moon: [[...arc(0.12, 0, 0.78, deg(50), deg(310), 16), ...arc(0.5, 0, 0.612, deg(275), deg(85), 11)]],
};
/** How much smaller a lamp is drawn when it is lit, to leave room for the light round it. */
const LIT = 0.6;
const RAYS: readonly Outline[] = Array.from({ length: 8 }, (_, i) => 22.5 + i * 45).map((angle) => band([out(angle, 0.68), out(angle, 0.96)], 0.07));
/** One of the lamps lit: smaller, with rays all round it. */
export const litSign = (lamp: LampId): readonly Outline[] => [...LAMP_SIGNS[lamp].map((outline) => outline.map(([x, y]) => [x * LIT, y * LIT] as const)), ...RAYS];

/** The outlines as the path of a picture on the screen, so many units wide and high, where y goes down. */
export function outlinePath(outlines: readonly Outline[], size: number): string {
  const to = (value: number) => +(((value + 1) / 2) * size).toFixed(2);
  return outlines.map((outline) => `M${outline.map(([x, y]) => `${to(x)} ${to(-y)}`).join("L")}Z`).join("");
}
