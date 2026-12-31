/**
 * What goes round at Lantern Fair: the big wheel with its cabins, which hang
 * from it and stay upright, and the carousel with its painted ponies and
 * geese. No React in here: only shapes, and where each is.
 */
import * as THREE from "three";
import { WHEEL } from "@/game/world/funfair/layout";
import { CAROUSEL_RING } from "@/game/world/funfair/rides";
import type { Point3 } from "@/game/world/types";
import { at, ball, cone, cylinder, merge, paint, paintFaces, part, rod, torus, tube, turned, type Vec3 } from "../../lib/geometry";
import { bulbs, built, ring, ringOf, roundWall, sliceOf, star, tentRoof, valance, type Built } from "./kit";
import { WHEELWORK } from "./landmarks";
import { CLOTH, CREAM, GOLD, LAMP, PAINT, WOOD } from "./palette";

const TURN = Math.PI * 2;
const EYE = "#3a2a4a";

// ---------------------------------------------------------------------------
// The big wheel
// ---------------------------------------------------------------------------

/** Where the pin of a cabin is with the wheel turned so many quarters the way a clock goes, as seen from the lake. Cabin 0 is at the platform before it turns. */
export function cabinAt(cabin: number, quarters: number): Point3 {
  const angle = (cabin + quarters) * (Math.PI / 2);
  return { x: WHEEL.x - Math.sin(angle) * WHEELWORK.reach, y: WHEEL.y + WHEELWORK.hub - Math.cos(angle) * WHEELWORK.reach, z: WHEEL.z };
}

/** How fast the wheel goes round when nobody plays with it, in quarters a second: once round in eighty seconds. */
export const WHEEL_IDLE = 0.05;
/** How quickly it settles with a cabin at its platform when its game begins, in quarters a second. */
const WHEEL_SETTLE = 0.35;

/** The big wheel as it is shown. It turns by itself; and once its game begins it does what the game says, from the quarter it was nearest to. */
export interface WheelShown {
  /** How far it has turned, in quarters the way a clock goes. */
  turned: number;
  /** The quarter it was nearest to when the game began, and how far off that it still is; nothing with no game on. */
  game: { from: number; off: number } | null;
  /** Which of the cabins drawn is the one the game calls so. */
  cabinOf(cabin: number): number;
}

export function newWheel(): WheelShown {
  return {
    turned: 0,
    game: null,
    cabinOf(cabin) {
      return (((cabin - (this.game?.from ?? 0)) % 4) + 4) % 4;
    },
  };
}

/** Turns the wheel on by a frame. `quarters` is how far its game says it has turned, or null with no game on. */
export function turnWheel(wheel: WheelShown, quarters: number | null, dt: number): void {
  if (quarters === null) {
    wheel.game = null;
    wheel.turned += WHEEL_IDLE * dt;
    return;
  }
  if (!wheel.game) {
    const from = Math.round(wheel.turned);
    wheel.game = { from, off: wheel.turned - from };
  }
  const { game } = wheel;
  game.off -= Math.sign(game.off) * Math.min(Math.abs(game.off), WHEEL_SETTLE * dt);
  wheel.turned = game.from + quarters + game.off;
}

/** The wheel itself, its hub on the origin: two rims with spokes, a globe half-way between every two cabins, and little lights all round. */
export function buildRim(): Built {
  const { reach, gauge } = WHEELWORK;
  const solid: THREE.BufferGeometry[] = [];
  const on = (angle: number, r: number, z: number): Vec3 => [-Math.sin(angle) * r, -Math.cos(angle) * r, z];
  for (const side of [-1, 1]) {
    const z = (side * gauge) / 2;
    solid.push(part(torus(reach, 0.1, 44, 5), CREAM, { p: [0, 0, z] }), part(torus(reach * 0.52, 0.06, 28, 4), GOLD, { p: [0, 0, z * 0.94] }));
    for (let k = 0; k < 8; k++) {
      // The four spokes the cabins hang from are broad and red, so that a quarter of the wheel can be seen.
      const main = k % 2 === 0;
      solid.push(part(rod(on((k * TURN) / 8, 0.3, side * 0.5), on((k * TURN) / 8, reach, z), main ? 0.105 : 0.05, main ? 7 : 5), main ? PAINT.rose : CREAM));
    }
  }
  for (let k = 0; k < 24; k++) {
    const pin = k % 6 === 0;
    solid.push(part(rod(on((k * TURN) / 24, reach, -gauge / 2 - (pin ? 0.12 : 0)), on((k * TURN) / 24, reach, gauge / 2 + (pin ? 0.12 : 0)), pin ? 0.09 : 0.045, pin ? 6 : 4), pin ? GOLD : CREAM));
  }
  const lights = Array.from({ length: 24 }, (_, k) => k).filter((k) => k % 3 !== 0).flatMap((k) => [-1, 1].map((side) => on((k * TURN) / 24, reach, side * (gauge / 2 + 0.14))));
  const globes = [1, 3, 5, 7].map((k, i) => {
    const [pale, deep] = LAMP[(["aqua", "gold", "lilac", "peach"] as const)[i]];
    return paintFaces(at(ball(0.36, 1), { p: on((k * TURN) / 8, reach, 0) }), (p) => (Math.abs(p.z) < 0.17 ? pale : deep));
  });
  return built(solid, [...bulbs(lights, 0.085, ["gold", "rose"]), ...globes]);
}

/** A cabin of the wheel, measured down from the pin it hangs by: its floor, how high a rider in it may be, its eaves, and how wide it is. */
export const CABIN = { floor: -1.44, room: 1.02, eaves: -0.4, radius: 0.74 } as const;

/** A cabin, hung from the origin: a round basket under a little roof on four posts, open all round. Its basket and roof take the colour it is given. */
export function buildCabin(): Built {
  const { floor, eaves, radius } = CABIN;
  const rim = floor + 0.5;
  const tinted = (geometry: THREE.BufferGeometry, colour: string) => paint(geometry, colour, 1);
  const solid = [
    tinted(turned([[radius * 0.62, floor - 0.12], [radius * 0.86, floor + 0.02], [radius, floor + 0.26], [radius, rim]], 12), "#ffffff"),
    part(turned([[radius - 0.05, rim], [radius - 0.06, floor + 0.24], [radius * 0.6, floor], [0, floor]], 12), CLOTH.inside),
    part(ring(radius - 0.07, radius + 0.05, 0.08, 12), CREAM, { p: [0, rim + 0.03, 0] }),
    part(ring(radius * 0.99, radius + 0.025, 0.1, 12), CREAM, { p: [0, floor + 0.32, 0] }),
    part(cylinder(0.1, 0.32, 0.1, 10), WOOD.deep, { p: [0, floor - 0.13, 0] }),
    tinted(turned([[radius + 0.12, eaves], [radius * 0.6, eaves + 0.17], [0.045, eaves + 0.34]], 12), "#ffffff"),
    part(at(turned([[0.1, eaves + 0.3], [radius * 0.6, eaves + 0.14], [radius + 0.1, eaves - 0.02]], 12), {}), CLOTH.inside),
    part(cylinder(0.05, 0.05, 0.12, 6), GOLD, { p: [0, -0.02, 0] }),
    part(torus(0.07, 0.03, 8, 4), GOLD, { p: [0, 0.01, 0], r: [0, Math.PI / 2, 0] }),
  ];
  for (const [x, , z] of ringOf(4, radius - 0.02, 0, 0.5)) solid.push(part(rod([x, rim, z], [x, eaves + 0.06, z], 0.03, 5), GOLD));
  return built(solid, bulbs(ringOf(7, radius + 0.11, eaves - 0.03), 0.045, ["gold"]));
}

/** The colours of the four cabins, in the order they follow one another round the wheel. */
export const CABIN_TINTS = [PAINT.orange, PAINT.teal, PAINT.violet, PAINT.leaf] as const;

// ---------------------------------------------------------------------------
// The carousel
// ---------------------------------------------------------------------------

/** The carousel's floor and roof: how high the floor is, how far it reaches, and where the roof begins. */
export const DECK = { top: 0.3, radius: 4.6, eaves: 3.95 } as const;

/** Where the poles of the carousel's animals stand, turning with it: just before whoever rides. */
export const polesOf = (): Vec3[] =>
  Array.from({ length: CAROUSEL_RING.seats }, (_, seat): Vec3 => {
    const angle = (seat * TURN) / CAROUSEL_RING.seats;
    const ahead = angle - Math.PI / 2;
    return [Math.sin(angle) * CAROUSEL_RING.reach + Math.sin(ahead) * 0.33, 0, Math.cos(angle) * CAROUSEL_RING.reach + Math.cos(ahead) * 0.33];
  });

/** All of the carousel that turns, but for its animals, its foot on the origin. */
export function buildCarouselTop(): Built {
  const { top, radius, eaves } = DECK;
  const slices = 16;
  const round = (parts: THREE.BufferGeometry[]) => parts.map((g) => at(g, { p: [0, eaves, 0] }));
  const inner = 0.92;
  const solid = [
    paintFaces(turned([[radius, top], [radius * 0.55, top], [inner, top]], slices * 2), (p) => ((sliceOf(p, slices * 2) + (Math.hypot(p.x, p.z) > radius * 0.55 ? 0 : 1)) % 2 ? WOOD.light : CREAM)),
    part(turned([[radius - 0.06, top - 0.17], [radius + 0.04, top - 0.12], [radius + 0.04, top - 0.01], [radius, top]], slices * 2), PAINT.rose),
    // The middle: painted panels round the works, wider at the top.
    ...roundWall(inner, top, 2.7, 8, (i) => (i % 2 ? PAINT.teal : PAINT.violet), CREAM),
    paintFaces(turned([[inner, 2.7], [inner + 0.55, 3.5], [inner + 0.55, eaves + 0.1]], 8), (p) => (sliceOf(p, 8) % 2 ? CREAM : PAINT.rose)),
    part(ring(inner - 0.05, inner + 0.08, 0.12, 16), GOLD, { p: [0, 2.74, 0] }),
    part(ring(inner - 0.05, inner + 0.08, 0.14, 16), GOLD, { p: [0, top + 0.13, 0] }),
    ...round(tentRoof(4.92, 1.42, [PAINT.rose, CREAM], slices, CLOTH.inside)),
    ...round(valance(4.92, slices, 0.46, [CREAM, PAINT.rose])),
    at(star(0.27, GOLD, 0.1), { p: [0, eaves + 1.55, 0] }),
    part(torus(4.7, 0.06, 24, 3), WOOD.plain, { p: [0, eaves, 0], r: [Math.PI / 2, 0, 0] }),
  ];
  for (const [x, , z] of polesOf()) solid.push(part(cylinder(0.042, 0.042, eaves + 0.3 - top, 6), GOLD, { p: [x, (top + eaves + 0.3) / 2, z] }));
  for (let k = 0; k < 8; k++) {
    const angle = ((k + 0.5) / 8) * TURN;
    solid.push(at(star(0.26, k % 2 ? PAINT.sun : CREAM, 0.04), { p: [Math.sin(angle) * inner * 0.945, 1.75, Math.cos(angle) * inner * 0.945], r: [0, angle, 0] }));
  }
  return built(solid, [...bulbs(ringOf(slices * 2, 4.97, eaves + 0.03), 0.075, ["gold", "rose"]), ...bulbs(ringOf(16, inner + 0.6, 3.52), 0.06, ["aqua", "gold"])]);
}

/** The blanket of a carousel's animal: a band round the middle of its body, a little bigger than the body is there. */
const blanket = (wide: number, high: number, long: number, down: number) =>
  part(turned([[0.965, -0.36], [1.045, -0.12], [1.045, 0.12], [0.965, 0.36]], 12), "#ffffff", { p: [0, down, -0.02], r: [Math.PI / 2, 0, 0], s: [wide, long, high] }, 1);

/** Its saddle, plum with a gold roll at either end. */
const saddle = (wide: number) => [
  part(ball(1, 1), PAINT.plum, { p: [0, -0.03, -0.02], s: [wide, 0.057, 0.22] }),
  ...[-1, 1].map((z) => part(ball(1, 0), GOLD, { p: [0, 0.005, -0.02 + z * 0.22], s: [wide * 0.8, 0.055, 0.055] })),
];

/** A painted wooden pony, its back on the origin, running along +z. Its mane, its tail and its blanket take the colour it is given. */
export function buildPony(): THREE.BufferGeometry {
  const coat = "#fff0da";
  const leg = (x: number, hip: Vec3, knee: Vec3, hoof: Vec3) => [
    part(tube([{ p: [x, hip[1], hip[2]], r: 0.09 }, { p: [x, knee[1], knee[2]], r: 0.06 }, { p: [x, hoof[1], hoof[2]], r: 0.045 }], 5, 1), coat),
    part(cylinder(0.05, 0.065, 0.08, 6), GOLD, { p: [x, hoof[1] - 0.02, hoof[2]] }),
  ];
  return merge([
    part(ball(1, 2), coat, { p: [0, -0.3, -0.02], s: [0.27, 0.285, 0.5] }),
    part(ball(1, 1), coat, { p: [0, -0.24, 0.34], s: [0.21, 0.26, 0.25] }),
    part(tube([{ p: [0, -0.18, 0.4], r: 0.17 }, { p: [0, 0.18, 0.58], r: 0.125 }, { p: [0, 0.42, 0.65], r: 0.11 }], 7, 2), coat),
    part(ball(1, 1), coat, { p: [0, 0.46, 0.78], r: [0.45, 0, 0], s: [0.12, 0.135, 0.235] }),
    part(ball(1, 0), "#ffcfb0", { p: [0, 0.37, 0.96], s: [0.09, 0.09, 0.09] }),
    ...[-1, 1].flatMap((x) => [part(cone(0.045, 0.15, 5), coat, { p: [x * 0.065, 0.63, 0.68], r: [0, 0, -x * 0.2] }), part(ball(0.03, 0), EYE, { p: [x * 0.1, 0.5, 0.85] })]),
    ...[[0.6, 0.6], [0.46, 0.53], [0.3, 0.5], [0.13, 0.42], [-0.02, 0.32]].map(([y, z], i) => part(ball(1, 0), "#ffffff", { p: [0, y, z], r: [i, 0, 0], s: [0.06, 0.11, 0.12 + i * 0.008] }, 1)),
    part(tube([{ p: [0, -0.14, -0.46], r: 0.05 }, { p: [0, -0.18, -0.68], r: 0.1 }, { p: [0, -0.5, -0.78], r: 0.05 }], 6, 2), "#ffffff", {}, 1),
    blanket(0.27, 0.285, 0.5, -0.3),
    ...saddle(0.17),
    ...leg(-0.14, [0, -0.42, 0.34], [0, -0.52, 0.6], [0, -0.68, 0.5]),
    ...leg(0.14, [0, -0.42, 0.34], [0, -0.57, 0.5], [0, -0.7, 0.34]),
    ...leg(-0.15, [0, -0.42, -0.32], [0, -0.55, -0.46], [0, -0.68, -0.66]),
    ...leg(0.15, [0, -0.42, -0.32], [0, -0.58, -0.38], [0, -0.7, -0.5]),
  ]);
}

/** A painted wooden goose, its back on the origin, swimming along +z. Its wings and its collar take the colour it is given. */
export function buildGoose(): THREE.BufferGeometry {
  const down = "#FFFAF0";
  return merge([
    part(ball(1, 2), down, { p: [0, -0.31, -0.02], s: [0.3, 0.3, 0.55] }),
    part(cone(0.17, 0.36, 7), down, { p: [0, -0.18, -0.6], r: [-2.0, 0, 0] }),
    part(tube([{ p: [0, -0.2, 0.36], r: 0.18 }, { p: [0, 0.1, 0.56], r: 0.115 }, { p: [0, 0.4, 0.53], r: 0.09 }, { p: [0, 0.6, 0.6], r: 0.1 }], 7, 2), down),
    part(ball(1, 1), down, { p: [0, 0.65, 0.68], s: [0.125, 0.13, 0.165] }),
    part(cone(0.07, 0.24, 6), PAINT.orange, { p: [0, 0.62, 0.9], r: [Math.PI / 2 + 0.12, 0, 0] }),
    ...[-1, 1].flatMap((x) => [
      part(ball(0.03, 0), EYE, { p: [x * 0.095, 0.7, 0.76] }),
      part(ball(1, 1), "#ffffff", { p: [x * 0.29, -0.27, -0.12], r: [-0.18, 0, x * 0.12], s: [0.08, 0.205, 0.43] }, 1),
      part(ball(1, 0), "#ffffff", { p: [x * 0.27, -0.12, -0.46], r: [-0.3, 0, 0], s: [0.055, 0.11, 0.21] }, 1),
      part(ball(1, 0), PAINT.orange, { p: [x * 0.13, -0.62, 0.02], s: [0.075, 0.04, 0.15] }),
    ]),
    part(torus(0.125, 0.045, 10, 4), "#ffffff", { p: [0, 0.03, 0.52], r: [Math.PI / 2 - 0.45, 0, 0] }, 1),
    part(ball(0.058, 0), GOLD, { p: [0, -0.02, 0.66] }),
    ...saddle(0.18),
  ]);
}

/** The colours the carousel's animals are given, one after another round it. */
export const RIDER_TINTS = [PAINT.rose, PAINT.blue, PAINT.sun, PAINT.teal, PAINT.orange, PAINT.violet, PAINT.leaf, "#ff9ec4"] as const;
