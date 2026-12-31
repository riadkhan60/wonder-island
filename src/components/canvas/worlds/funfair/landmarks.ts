/**
 * Everything that stands at Lantern Fair and does not move: the helter-skelter,
 * the stands of the big wheel and the carousel, the stage and its shell, the
 * hoop tent, the golf green and its windmill, the coaster's frame, the bats'
 * Hanging House and their rail, Milo's tent, the wagons, the stalls and the
 * old tree. Each is built looking along +z with its foot on the origin, but
 * for the coaster's frame and the rail, which are built where they stand.
 */
import * as THREE from "three";
import { BRIDGE_RAIL_INSET, bridgeDeckHeight } from "@/game/world/props";
import { BATLING_RAIL, CAROUSEL, COASTER_BOARDED, COASTER_LEGS, HANGING_HOUSE, HELTER, HOME, HOOP_STALL, LANTERN_TREE, SHOW_DRUMS, STAGE_SHELL, STALLS, WAGONS, WHEEL, WINDMILL } from "@/game/world/funfair/layout";
import { BASKET, CAROUSEL_KERB, SLIDE, SLIDE_CUSHION, SLIDE_LENGTH, slideAt } from "@/game/world/funfair/rides";
import { COASTER_SITE, GOLF_SITE, RAIL, STAGE_SITE } from "@/game/world/funfair/sites";
import { terrainHeight } from "@/game/world/funfair/terrain";
import type { BouncerSpec, BridgeSpec, Point3, StepSpec } from "@/game/world/types";
import { at, ball, box, cone, cylinder, disc, dome, extrude, madeOf, merge, paint, paintFaces, paintGradient, part, rod, skin, softBox, starShape, torus, tube, turned, twoSided, type Vec3 } from "../../lib/geometry";
import { archShape, bulbs, built, door, lantern, moved, ring, ringOf, roundWall, roundWindow, sliceOf, star, steps, stood, stripedPole, STRIPES, tentRoof, together, valance, type Built } from "./kit";
import { CLOTH, CREAM, GOLD, GREEN, INSIDE, PAINT, ROPE, STAGE, WOOD } from "./palette";
import { buildHoop, buildPegs, HOOP } from "./pieces";

const TURN = Math.PI * 2;

// ---------------------------------------------------------------------------
// The helter-skelter
// ---------------------------------------------------------------------------

/** Its tower: how wide, in how many panels, and how many of those are left open at the front, so that whoever goes up inside can look out and be seen; and how high its roof begins over the lookout, clear of the ears of whoever hops out there. */
export const TOWER = { radius: 1.42, panels: 14, open: 2, floor: 0.12, eaves: 2.7, roof: 1.05 } as const;

/** A place on the map as the helter-skelter has it: how far to its left, how high over its foot, and how far to its front. */
function byHelter({ x, y, z }: Point3): THREE.Vector3 {
  const [c, s] = [Math.cos(HELTER.yaw), Math.sin(HELTER.yaw)];
  const [dx, dz] = [x - HELTER.x, z - HELTER.z];
  return new THREE.Vector3(dx * c - dz * s, y - HELTER.y, dx * s + dz * c);
}

/** The slide: a trough that winds down round the tower, sunny inside and striped outside, with a lip along either edge. */
function buildSlide(): THREE.BufferGeometry[] {
  const half = SLIDE.width / 2;
  const count = 76;
  const across = new THREE.Vector3();
  /** Rows of points along the slide, each at some places across it: so far from its middle, so far over its floor. */
  const rows = (places: readonly (readonly [side: number, over: number])[], from = 0, to = count) =>
    Array.from({ length: to - from + 1 }, (_, i) => {
      const along = ((from + i) / count) * SLIDE_LENGTH;
      const here = byHelter(slideAt(along));
      const ahead = byHelter(slideAt(Math.min(along + 0.05, SLIDE_LENGTH))).sub(byHelter(slideAt(Math.min(along, SLIDE_LENGTH - 0.05))));
      across.set(ahead.z, 0, -ahead.x).normalize();
      return places.map(([side, over]): Vec3 => [here.x + across.x * side, here.y + over, here.z + across.z * side]);
    });
  const floor = [[-half, 0.34], [-half * 0.84, 0.05], [-half * 0.5, 0], [half * 0.5, 0], [half * 0.84, 0.05], [half, 0.34]] as const;
  const under = [[-half - 0.08, 0.34], [-half * 0.95, -0.06], [half * 0.95, -0.06], [half + 0.08, 0.34]] as const;
  const parts = [paint(skin(rows(floor)), PAINT.sun)];
  const bands = 19;
  for (let k = 0; k < bands; k++) parts.push(paint(skin(rows(under, (k * count) / bands, ((k + 1) * count) / bands), true), k % 2 === 0 ? PAINT.orange : CREAM));
  for (const side of [-1, 1]) parts.push(paint(skin(rows(side < 0 ? [[-half - 0.08, 0.34], [-half, 0.34]] : [[half, 0.34], [half + 0.08, 0.34]])), CREAM));
  return parts;
}

export function buildHelter(): Built {
  const { radius, panels, open, floor, eaves, roof } = TOWER;
  const { deck } = SLIDE;
  const slice = TURN / panels;
  const shut = (i: number) => i < panels - open;
  const round = (angle: number, r: number, y: number): Vec3 => [Math.sin(angle) * r, y, Math.cos(angle) * r];
  const solid = [
    part(cylinder(1.62, 1.7, floor + 0.3, 18), WOOD.light, { p: [0, (floor - 0.3) / 2, 0] }),
    ...roundWall(radius, floor, deck, panels, (i) => (shut(i) ? (i % 2 ? PAINT.teal : CREAM) : null), INSIDE, open / 2),
    // The wall of the lookout at the top, open where the slide begins.
    ...roundWall(radius + 0.04, deck, deck + 0.7, panels, (i) => (shut(i) ? (i % 2 ? CREAM : PAINT.teal) : null), CLOTH.inside, open / 2),
    ...buildSlide(),
  ];
  // The posts at either side of the open front go all the way up, and four more carry the roof.
  for (const angle of [slice, -slice]) solid.push(part(rod(round(angle, radius, 0), round(angle, radius, deck + eaves), 0.075, 7), GOLD));
  for (const k of [2.75, 5.5, 8.5, 11.25]) solid.push(part(rod(round(k * slice, radius, deck), round(k * slice, radius, deck + eaves), 0.055, 6), CREAM));
  solid.push(
    ...tentRoof(1.85, roof, [PAINT.orange, CREAM], 14, CLOTH.inside).map((g) => at(g, { p: [0, deck + eaves, 0] })),
    ...valance(1.85, 14, 0.2, [PAINT.orange, CREAM]).map((g) => at(g, { p: [0, deck + eaves, 0] })),
    at(star(0.2, GOLD), { p: [0, deck + eaves + roof + 0.12, 0] }),
    // A board over the door with a star on it, higher than a hop.
    part(softBox(1.35, 0.3, 0.12, 0.06, 1), PAINT.violet, { p: [0, 2.8, radius * 0.97] }),
    at(star(0.13, PAINT.sun, 0.05), { p: [0, 2.8, radius * 0.97 + 0.08] }),
  );
  // Posts under the slide's outer edge wherever it is high enough, and arms from the tower to its inner edge; but none before or over the door.
  for (let k = 0; k < 14; k++) {
    const along = SLIDE_LENGTH - SLIDE.runOut - k * 1.92;
    const p = byHelter(slideAt(along));
    const angle = Math.atan2(p.x, p.z);
    if (p.y > 4 || Math.abs(angle) > 0.6) solid.push(part(rod(round(angle, radius - 0.05, p.y - 0.55), round(angle, SLIDE.reach - 0.2, p.y - 0.07), 0.05, 5), WOOD.deep));
    if (k > 0 && k < 9 && Math.abs(angle) > 0.75) solid.push(part(rod(round(angle, SLIDE.reach + 0.44, -0.2), round(angle, SLIDE.reach + 0.44, p.y + 0.1), 0.07, 6), WOOD.plain));
  }
  const cushion = byHelter({ ...SLIDE_CUSHION, y: terrainHeight(SLIDE_CUSHION.x, SLIDE_CUSHION.z) });
  solid.push(part(turned([[SLIDE_CUSHION.radius, -0.05], [SLIDE_CUSHION.radius + 0.06, 0.05], [SLIDE_CUSHION.radius - 0.08, 0.13], [0, 0.11]], 16), PAINT.rose, { p: [cushion.x, cushion.y, cushion.z] }));
  const glow: THREE.BufferGeometry[] = [];
  for (const [k, y] of [[4, 1.55], [7, 3.1], [10, 2.3], [5, 4.75], [9, 5.1]] as const) {
    const window = moved(roundWindow(0.27, GOLD), { p: round(k * slice, radius * Math.cos(slice / 2) + 0.03, y), r: [0, k * slice, 0] });
    solid.push(...window.solid);
    glow.push(...window.glow);
  }
  glow.push(...bulbs(ringOf(14, 1.87, deck + eaves + 0.02, 0.5), 0.06, ["gold", "rose"]), ...bulbs([slice, -slice].flatMap((a) => [1.2, 2.5, 3.8, 5.1].map((y) => round(a, radius + 0.1, y))), 0.055, ["gold"]));
  return built(solid, glow);
}

/** The basket that goes up inside the helter-skelter, its floor on the origin: wide enough to stand in, low enough to look out of. */
export function buildBasket(): THREE.BufferGeometry {
  const weave = (p: THREE.Vector3) => (sliceOf(p, 16) % 2 === Math.round(p.y * 8) % 2 ? WOOD.light : WOOD.plain);
  const side = (r: number) => turned([[r * 0.86, 0], [r * 0.93, 0.16], [r, 0.32], [r * 1.02, BASKET.rim - 0.06]], 16);
  return merge([
    paintFaces(side(BASKET.radius - 0.05), weave),
    paint(at(turned([[BASKET.radius - 0.04, BASKET.rim - 0.06], [0.69, 0.3], [0.62, 0.02]], 16), {}), WOOD.plain),
    part(disc(0.64, 16), WOOD.light, { p: [0, 0.03, 0] }),
    part(torus(BASKET.radius - 0.045, 0.045, 18, 5), WOOD.deep, { p: [0, BASKET.rim - 0.05, 0], r: [Math.PI / 2, 0, 0] }),
  ]);
}

// ---------------------------------------------------------------------------
// The stands of the big wheel and the carousel
// ---------------------------------------------------------------------------

/** The big wheel: how high its hub is, how far out its cabins hang, how high the platform is they come down to, and how far apart its two rims are. */
export const WHEELWORK = { hub: 8, reach: 6, platform: 0.26, gauge: 1.3 } as const;
/** Where Wallace's lever stands, from the middle of the wheel. */
export const WHEEL_LEVER = { x: 4.15, z: 3.95 } as const;

export function buildWheelStand(): Built {
  const { hub, platform } = WHEELWORK;
  const solid: THREE.BufferGeometry[] = [];
  for (const x of [-1, 1]) {
    for (const z of [-1, 1]) solid.push(part(rod([x * 3.9, -0.3, z * 1.95], [x * 0.2, hub + 0.1, z * 1.1], 0.19, 8), CREAM));
    solid.push(part(rod([x * 3.9, 0.05, 1.95], [x * 3.9, 0.05, -1.95], 0.14, 6), WOOD.deep));
  }
  for (const z of [-1, 1]) {
    solid.push(part(rod([-2.5, 3, z * 1.63], [2.5, 3, z * 1.63], 0.12, 6), GOLD));
    solid.push(part(cylinder(0.62, 0.62, 0.16, 18), PAINT.orange, { p: [0, hub, z * 1.25], r: [Math.PI / 2, 0, 0] }));
  }
  solid.push(part(rod([0, hub, -1.4], [0, hub, 1.4], 0.26, 10), GOLD), at(star(0.5, PAINT.sun, 0.1), { p: [0, hub, 1.4] }));
  // The platform the cabins come down to, a step up to it, and a rope along its back; its sides are open, as the cabins come in over them.
  solid.push(part(softBox(4.6, platform + 0.2, 3.7, 0.05, 1), WOOD.light, { p: [0, (platform - 0.2) / 2, 0.1] }));
  for (const [i, x] of [-1.72, -0.86, 0, 0.86, 1.72].entries()) solid.push(part(box(0.8, 0.03, 3.66), i % 2 ? WOOD.light : STAGE.boardDeep, { p: [x, platform + 0.005, 0.1] }));
  solid.push(part(softBox(3, 0.16, 0.5, 0.04, 1), WOOD.plain, { p: [0, 0.06, 2.2] }));
  for (const [x, z] of [[-2.2, -1.6], [0, -1.6], [2.2, -1.6], [-2.2, 1.8], [2.2, 1.8]]) solid.push(part(cylinder(0.06, 0.07, 1, 7), PAINT.rose, { p: [x, platform + 0.5, z] }), part(ball(0.1, 0), GOLD, { p: [x, platform + 1.04, z] }));
  solid.push(part(tube([-2.2, -1.1, 0, 1.1, 2.2].map((x, i) => ({ p: [x, platform + (i % 2 ? 0.72 : 0.92), -1.6] as Vec3, r: 0.03 })), 4, 3), ROPE));
  // A trough of flowers at either side, where the cabins come down low and nobody ought to stand.
  for (const x of [-1, 1]) {
    solid.push(part(softBox(1.3, 0.5, 1.3, 0.05, 1), WOOD.deep, { p: [x * 3.05, 0.08, 0.1] }), part(box(1.14, 0.16, 1.14), PAINT.leaf, { p: [x * 3.05, 0.34, 0.1] }));
    for (const [i, [dx, dz]] of [[-0.36, -0.3], [0.05, -0.36], [0.4, -0.12], [-0.2, 0.1], [0.24, 0.28], [-0.38, 0.38]].entries()) solid.push(part(ball(0.115, 0), [PAINT.sun, PAINT.rose, CREAM][i % 3], { p: [x * 3.05 + dx, 0.46, 0.1 + dz] }));
  }
  const lights = [-1, 1].flatMap((x) => [0.12, 0.27, 0.42, 0.57, 0.72, 0.87].map((t): Vec3 => [x * (3.9 - 3.7 * t), t * hub, 1.95 - 0.85 * t + 0.22]));
  return built([...solid, ...buildLever().map((g) => at(g, { p: [WHEEL_LEVER.x, 0, WHEEL_LEVER.z] }))], bulbs(lights, 0.095, ["gold", "peach"]));
}

/** The box a lever stands in; the lever itself moves, and is drawn with what the wheel's game is played with. */
function buildLever(): THREE.BufferGeometry[] {
  return [
    part(softBox(0.62, 0.62, 0.5, 0.06, 1), PAINT.violet, { p: [0, 0.26, 0] }),
    part(softBox(0.7, 0.08, 0.58, 0.03, 1), GOLD, { p: [0, 0.6, 0] }),
    part(box(0.1, 0.03, 0.4), WOOD.shadow, { p: [0, 0.645, 0] }),
  ];
}

/** What stands still at the carousel: the round step it turns on, and the low kerb that keeps balls off, which goes up and down with the ground. */
export function buildCarouselStand(): Built {
  const pieces = 40;
  const kerb = Array.from({ length: pieces }, (_, i) => {
    const point = (k: number, r: number, over: number): Vec3 => {
      const angle = (k / pieces) * TURN;
      const [x, z] = [CAROUSEL.x + Math.sin(angle + CAROUSEL.yaw) * r, CAROUSEL.z + Math.cos(angle + CAROUSEL.yaw) * r];
      return [Math.sin(angle) * r, terrainHeight(x, z) - CAROUSEL.y + over, Math.cos(angle) * r];
    };
    const [inner, outer] = [CAROUSEL_KERB - 0.1, CAROUSEL_KERB + 0.1];
    const loop = (k: number) => [point(k, inner, -0.06), point(k, inner, 0.1), point(k, outer, 0.1), point(k, outer, -0.06)];
    return paint(skin([loop(i), loop(i + 1)], true), i % 2 ? PAINT.rose : CREAM);
  });
  return built([part(cylinder(4.55, 4.7, 0.5, 32), WOOD.deep, { p: [0, -0.09, 0] }), ...kerb]);
}

// ---------------------------------------------------------------------------
// The stage
// ---------------------------------------------------------------------------

/** How far the boards of the stage reach, and the ring round them. */
export const BOARDS = { radius: 5.3, rim: 5.58 } as const;
/** How high a floor of boards or cloth lies over the grass. */
export const FLOOR = 0.022;

/**
 * The stage: a round floor of boards all but flush with the grass, and little
 * footlights along its front. The floor is a solid thing and not paint on the
 * grass, which is drawn nearer than it lies (`roadMaterial`), the more so the
 * farther off the camera is: the lines between the squares would be lost.
 */
export function buildStage(): Built {
  const floor: THREE.BufferGeometry[] = [];
  const { radius, rim } = BOARDS;
  const count = 18;
  for (let i = 0; i < count; i++) {
    // The ends of each board follow the round of the stage, up to the ring.
    const across = Array.from({ length: 5 }, (_, k): Vec3[] => {
      const z = -radius + ((i + k / 4) / count) * 2 * radius;
      const half = Math.sqrt(Math.max(0, radius * radius - z * z));
      return [[-half, FLOOR, z], [half, FLOOR, z]];
    });
    floor.push(paint(skin(across), i % 2 ? STAGE.board : STAGE.boardDeep));
  }
  floor.push(part(skin([radius - 0.12, rim].map((r) => Array.from({ length: 49 }, (_, k): Vec3 => [Math.sin((k / 48) * TURN) * r, FLOOR + 0.006, Math.cos((k / 48) * TURN) * r]))), PAINT.plum));
  const lights = Array.from({ length: 9 }, (_, i) => ((i - 4) / 9) * 2.5);
  const solid = lights.map((a) => part(dome(0.17, 8, 3), CREAM, { p: [Math.sin(a) * 5.85, -0.01, Math.cos(a) * 5.85], s: [1, 0.85, 1] }));
  return built([...floor, ...solid], bulbs(lights.map((a): Vec3 => [Math.sin(a) * 5.75, 0.1, Math.cos(a) * 5.75]), 0.09, ["gold", "peach"]));
}

/** One piece of the shell behind the stage: a tall petal that leans back a little, with ribs, and lights along its top. */
export function buildShellPanel(i: number): Built {
  const tall = 4.5;
  const shape = new THREE.Shape();
  shape.moveTo(-0.7, -0.1);
  shape.bezierCurveTo(-1.35, 1.6, -1.45, 3.2, -0.95, 3.95);
  shape.bezierCurveTo(-0.6, 4.6, 0.6, 4.6, 0.95, 3.95);
  shape.bezierCurveTo(1.45, 3.2, 1.35, 1.6, 0.7, -0.1);
  shape.closePath();
  const deep = new THREE.Color(STAGE.shell[i]);
  const pale = deep.clone().lerp(new THREE.Color(CREAM), 0.42);
  const lean = { r: [-0.1, 0, 0] as Vec3 };
  const solid = [at(paintGradient(extrude(shape, 0.12, 0.05, 6), deep, pale), lean)];
  for (const x of [-0.72, -0.25, 0.25, 0.72]) {
    const top = 4.05 - Math.abs(x) * 0.45;
    solid.push(at(part(tube([{ p: [x * 0.55, 0.1, 0.13], r: 0.045 }, { p: [x * 1.12, tall * 0.45, 0.13], r: 0.05 }, { p: [x * 0.98, top, 0.13], r: 0.045 }], 5, 2), STAGE.rib), lean));
  }
  const along = [-0.98, -0.72, -0.38, 0, 0.38, 0.72, 0.98].map((x): Vec3 => [x, 4.36 - x * x * 0.55, 0.12]);
  return built(solid, bulbs(along, 0.085, ["gold", "rose"]).map((g) => at(g, lean)));
}

// ---------------------------------------------------------------------------
// The hoop tent and the lantern golf
// ---------------------------------------------------------------------------

/** The counter round the hoop tent: how far out it stands, how deep and how high it is; and where the roof over it begins. */
export const COUNTER = { radius: 3.72, deep: 0.5, height: 0.92, eaves: 3.35 } as const;
/** How far round from its front the poles stand that hold the roof up, as shares of a whole turn: wide apart there, so that none is before a peg. */
const TENT_POLES = [0.17, 0.29, 0.41].flatMap((turn) => [-turn, turn]);

export function buildHoopTent(): Built {
  const { radius, deep, height, eaves } = COUNTER;
  const slices = 16;
  const roofed = (parts: THREE.BufferGeometry[]) => parts.map((g) => at(g, { p: [0, eaves, 0] }));
  const solid = [
    ...roundWall(radius + deep / 2 - 0.06, -0.1, height - 0.06, slices, (i) => (i % 2 ? CREAM : PAINT.blue), WOOD.light, 0.5),
    part(ring(radius - deep / 2, radius + deep / 2, 0.09, 32), WOOD.light, { p: [0, height, 0] }),
    ...TENT_POLES.flatMap((turn) => ringOf(1, radius, 0, turn)).map((p) => at(stripedPole(0.075, eaves + 0.1 - height, [PAINT.blue, CREAM]), { p: [p[0], height, p[2]] })),
    ...roofed(tentRoof(4.3, 1.6, [PAINT.blue, CREAM], slices, CLOTH.insideCool)),
    ...roofed(valance(4.3, slices, 0.42, [CREAM, PAINT.blue])),
    part(cylinder(0.03, 0.04, 0.75, 5), WOOD.deep, { p: [0, eaves + 1.82, 0] }),
    paint(twoSided([[[0, eaves + 2.17, 0], [0.72, eaves + 1.97, 0.06], [0, eaves + 1.77, 0]]], "each"), PAINT.rose),
    part(ball(0.1, 1), GOLD, { p: [0, eaves + 2.2, 0] }),
    part(disc(radius - deep / 2, 24), CLOTH.inside, { p: [0, FLOOR, 0] }),
  ];
  // More hoops lie ready at the back of the counter.
  const spare = [[-1.5, 0], [-1.5, 1], [1.3, 0]].map(([x, up]) => at(buildHoop(), { p: [x, height + 0.05 + up * HOOP.thick, -Math.sqrt(radius * radius - x * x)] }));
  return together(built([...solid, ...spare], bulbs(ringOf(slices, 4.34, eaves - 0.02), 0.09, ["gold", "aqua"])), buildPegs());
}

/** How high the walls round the green are, and how thick: low enough for Milo to step over. */
export const GREEN_WALL = { height: 0.24, thick: 0.28 } as const;
/** How high the felt of the green lies over the grass. */
export const FELT = 0.045;
const HALF_GREEN = 5.25;

export function buildGolfGreen(): Built {
  const { height, thick } = GREEN_WALL;
  const middle = HALF_GREEN + thick / 2;
  const solid: THREE.BufferGeometry[] = [];
  for (const [x, z, turn] of [[0, 1, 0], [0, -1, 0], [1, 0, Math.PI / 2], [-1, 0, Math.PI / 2]] as const) {
    // Boards laid end to end, one painted and the next left plain.
    for (let k = 0; k < 6; k++) {
      const along = ((k - 2.5) / 6) * (HALF_GREEN * 2 + thick);
      solid.push(part(box((HALF_GREEN * 2 + thick) / 6, height + 0.3, thick), k % 2 ? CREAM : PAINT.orange, { p: [x * middle + (z ? along : 0), (height - 0.3) / 2, z * middle + (x ? along : 0)], r: [0, turn, 0] }));
    }
  }
  const posts = [-1, 1].flatMap((x) => [-1, 1].map((z): Vec3 => [x * middle, height, z * middle]));
  for (const [x, y, z] of posts) solid.push(part(cylinder(0.2, 0.22, height + 0.3, 8), WOOD.deep, { p: [x, y - (height + 0.3) / 2 + 0.01, z] }));
  // The felt is mown in broad bands, like a lawn. It is as solid as the stage's floor, for the rings that lie on it.
  const felt = Array.from({ length: 7 }, (_, i) => {
    const wide = (HALF_GREEN * 2 + 0.1) / 7;
    return part(disc(1, 4), i % 2 ? GREEN.felt : GREEN.feltDeep, { p: [(i - 3) * wide, FELT, 0], r: [0, Math.PI / 4, 0], s: 1 });
  }).map((g, i) => squareTo(g, ((HALF_GREEN * 2 + 0.1) / 7) * (i - 3), (HALF_GREEN * 2 + 0.1) / 7, HALF_GREEN * 2 + 0.1));
  return built([...solid, ...felt], bulbs(posts.map(([x, , z]): Vec3 => [x, height + 0.01, z]), 0.075, ["gold"]));
}

/** Stretches a flat four-cornered piece to a band `wide` across and `deep` along, its middle at `x`. */
function squareTo(geometry: THREE.BufferGeometry, x: number, wide: number, deep: number): THREE.BufferGeometry {
  geometry.computeBoundingBox();
  const { min, max } = geometry.boundingBox!;
  return at(at(geometry, { p: [-(min.x + max.x) / 2, 0, -(min.z + max.z) / 2] }), { s: [wide / (max.x - min.x), 1, deep / (max.z - min.z)], p: [x, 0, 0] });
}

/** The windmill in the middle of the green, without its sails. The ball goes in at one of the round mouths in its foot. */
export function buildWindmill(): Built {
  const foot = 0.78;
  const solid = [
    part(cylinder(1.0, 1.06, foot + 0.2, 20), WOOD.light, { p: [0, (foot - 0.2) / 2, 0] }),
    part(ring(0.6, 1.1, 0.1, 20), PAINT.orange, { p: [0, foot + 0.08, 0] }),
    paintFaces(turned([[0.82, foot], [0.74, foot + 0.6], [0.66, foot + 1.2], [0.6, foot + 1.75]], 12), (p) => ((sliceOf(p, 12) + Math.floor((p.y - foot) / 0.6)) % 4 < 2 ? CREAM : PAINT.orange)),
    part(dome(0.72, 14, 5), PAINT.rose, { p: [0, foot + 1.72, 0], s: [1, 0.95, 1] }),
    part(ball(0.09, 1), GOLD, { p: [0, foot + 2.45, 0] }),
    part(rod([0, 2.35, 0.5], [0, 2.35, 0.92], 0.07, 7), WOOD.deep),
  ];
  for (let k = 0; k < 4; k++) solid.push(at(part(extrude(archShape(0.34, 0.62), 0.12, 0.02), WOOD.deep), { p: [Math.sin((k * TURN) / 4) * 0.98, 0, Math.cos((k * TURN) / 4) * 0.98], r: [0, (k * TURN) / 4, 0] }), at(part(extrude(archShape(0.26, 0.52), 0.12, 0), INSIDE), { p: [Math.sin((k * TURN) / 4) * 1.0, 0, Math.cos((k * TURN) / 4) * 1.0], r: [0, (k * TURN) / 4, 0] }));
  const window = moved(roundWindow(0.17, WOOD.deep), { p: [0, 1.62, 0.7], r: [-0.08, 0, 0] });
  return built([...solid, ...window.solid], window.glow);
}

/** The four sails of the windmill, spinning round the origin in the picture's plane, looking along +z. */
export function buildSails(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [part(ball(0.13, 1), GOLD)];
  for (let k = 0; k < 4; k++) {
    const turn = { r: [0, 0, (k * TURN) / 4] as Vec3 };
    parts.push(at(part(rod([0, 0, 0], [0, 1.18, 0], 0.03, 5), WOOD.deep), turn));
    for (let row = 0; row < 4; row++) parts.push(at(part(box(0.3, 0.19, 0.02), row % 2 ? CREAM : PAINT.violet, { p: [0.17, 0.32 + row * 0.23, 0] }), turn));
  }
  return merge(parts);
}

// ---------------------------------------------------------------------------
// The coaster's frame
// ---------------------------------------------------------------------------

/** The frame the coaster's hills stand on, built where it stands: two long beams on legs, sleepers across them, and steps up to its start. Where it is low its sides are boarded. */
export function buildCoasterFrame(): Built {
  const { from, to, z, deck } = COASTER_SITE;
  const [west, east] = [from - 1.4, to + 1.2];
  const solid: THREE.BufferGeometry[] = [];
  const beams = 9;
  for (const side of [-1, 1]) {
    for (let k = 0; k < beams; k++) {
      const long = (east - west) / beams;
      solid.push(part(box(long, 0.24, 0.16), k % 2 ? CREAM : PAINT.rose, { p: [west + (k + 0.5) * long, deck - 0.12, z + side * 0.62] }));
    }
  }
  for (let x = west + 0.4; x < east; x += 1.06) solid.push(part(box(0.2, 0.09, 1.56), WOOD.plain, { p: [x, deck - 0.05, z] }));
  for (const leg of COASTER_LEGS) {
    // Behind the boards nobody sees them.
    if (leg.x < COASTER_BOARDED.to) continue;
    for (const side of [-1, 1]) {
      const foot = z + side * 1.02;
      solid.push(part(rod([leg.x, terrainHeight(leg.x, foot) - 0.25, foot], [leg.x, deck - 0.2, z + side * 0.62], 0.12, 7), CREAM));
    }
    const low = leg.y + leg.height * 0.25;
    solid.push(part(rod([leg.x, low, z - 0.95], [leg.x, deck - 0.5, z + 0.7], 0.06, 5), WOOD.deep), part(rod([leg.x, low, z + 0.95], [leg.x, deck - 0.5, z - 0.7], 0.06, 5), WOOD.deep));
  }
  // The low end is boarded in, so that nobody walks into the beams.
  for (let k = 0; k < COASTER_BOARDS.count; k++) {
    const x = COASTER_BOARDS.from + (k + 0.5) * COASTER_BOARDS.wide;
    for (const side of [-1, 1]) {
      const low = Math.min(...[-0.5, 0, 0.5].map((t) => terrainHeight(x + t * COASTER_BOARDS.wide, z + side * 0.8))) - 0.2;
      solid.push(part(box(COASTER_BOARDS.wide - 0.04, deck - 0.24 - low, 0.08), k % 2 ? PAINT.violet : PAINT.teal, { p: [x, (deck - 0.24 + low) / 2, z + side * 0.8] }));
      solid.push(at(star(0.24, k % 2 ? PAINT.sun : CREAM, 0.03), { p: [x, deck - 0.68, z + side * 0.86], r: [0, side > 0 ? 0 : Math.PI, 0] }));
    }
  }
  const ground = terrainHeight(west - 0.6, z);
  solid.push(...steps(4, 1.5, (deck - ground) / 4, 0.42, WOOD.light).map((g) => at(g, { p: [west - 1.68, ground, z], r: [0, -Math.PI / 2, 0] })));
  const lamps = [west, east].flatMap((x) => [-1, 1].map((side): Vec3 => [x, deck + 0.98, z + side * 0.75]));
  for (const [x, y, zz] of lamps) solid.push(part(cylinder(0.05, 0.06, 1, 6), WOOD.deep, { p: [x, y - 0.52, zz] }));
  return built(solid, bulbs(lamps, 0.14, ["gold", "rose"]));
}
/** The boarded part of the coaster's frame: where it begins, how wide a board is and how many there are to a side. */
export const COASTER_BOARDS = { from: COASTER_BOARDED.from, wide: (COASTER_BOARDED.to - COASTER_BOARDED.from) / 8, count: 8 } as const;

// ---------------------------------------------------------------------------
// The bats' house
// ---------------------------------------------------------------------------

/** The Hanging House: how high its floor is, which is on top, how high its eaves are, and how low its ridge hangs. */
export const HOUSE = { floor: 5.05, eaves: 2.95, ridge: 1.15, half: 1.65, deep: 1.25 } as const;

/** A cottage hung upside down from a timber arch: its roof points at the ground, its door is at the top, and its flowers grow downwards. */
export function buildHangingHouse(): Built {
  const { floor, eaves, ridge, half, deep } = HOUSE;
  const frame: THREE.BufferGeometry[] = [];
  for (const z of [-0.95, 0.95]) {
    frame.push(part(tube([{ p: [-2.75, -0.4, z * 1.5], r: 0.23 }, { p: [-2.6, 2.6, z * 1.25], r: 0.2 }, { p: [-1.6, 5.3, z], r: 0.18 }, { p: [0, 6.15, z], r: 0.18 }, { p: [1.6, 5.3, z], r: 0.18 }, { p: [2.6, 2.6, z * 1.25], r: 0.2 }, { p: [2.75, -0.4, z * 1.5], r: 0.23 }], 7, 2), WOOD.deep));
  }
  for (const [x, y] of [[-1.6, 5.3], [0, 6.2], [1.6, 5.3]] as const) frame.push(part(rod([x, y, -1.35], [x, y, 1.35], 0.13, 7), WOOD.plain));
  const ropes = [-1, 1].flatMap((x) => [-1, 1].map((z) => part(rod([x * half * 0.86, floor, z * deep * 0.8], [x * 1.0, 5.75, z * 0.95], 0.045, 5), ROPE)));

  const wall = "#c3aef2";
  const house: THREE.BufferGeometry[] = [madeOf(part(softBox(half * 2, floor - eaves, deep * 2, 0.06, 1), wall, { p: [0, (floor + eaves) / 2, 0] }), "painted"), part(softBox(half * 2 + 0.24, 0.16, deep * 2 + 0.24, 0.05, 1), CREAM, { p: [0, floor, 0] })];
  // The roof, pointing down: two slopes of tiles in rows, and the gables between them.
  const [over, out] = [half + 0.3, deep + 0.22];
  const rows = 5;
  for (const side of [-1, 1]) {
    for (let k = 0; k < rows; k++) {
      const [from, to] = [k / rows, (k + 1) / rows];
      const [x0, x1] = [over * (1 - from), over * (1 - to)].map((x) => x * side);
      const [y0, y1] = [from, to].map((t) => eaves + 0.08 - t * (eaves + 0.08 - ridge));
      const [lap, tile] = [0.05 * side, k % 2 ? "#7d5bc4" : PAINT.plum];
      house.push(madeOf(paint(twoSided([[[x0 + lap, y0, -out], [x0 + lap, y0, out], [x1, y1, out]], [[x0 + lap, y0, -out], [x1, y1, out], [x1, y1, -out]]], "each"), tile), "tiles"));
    }
  }
  for (const z of [-1, 1]) house.push(madeOf(paint(twoSided([[[-half, eaves + 0.02, z * deep], [half, eaves + 0.02, z * deep], [0, ridge + 0.12, z * deep]]], "each"), wall), "painted"));
  house.push(part(rod([0, ridge, -out - 0.05], [0, ridge, out + 0.05], 0.09, 6), GOLD), part(softBox(0.42, 0.95, 0.42, 0.05, 1), "#e2738f", { p: [0.8, 1.6, -0.4] }), part(softBox(0.54, 0.14, 0.54, 0.04, 1), CREAM, { p: [0.8, 1.13, -0.4] }));
  // Its front looks south: the door with its round top down, two round windows with a light on, and flowers hanging from their boxes.
  house.push(...door(0.85, 1.35, CREAM, PAINT.rose).map((g) => at(g, { r: [0, 0, Math.PI], p: [0, floor - 0.08, deep + 0.03] })));
  const windows = [-1.05, 1.05].map((x) => moved(roundWindow(0.32, CREAM), { p: [x, 4.1, deep + 0.03] }));
  windows.push(moved(roundWindow(0.2, CREAM), { p: [0, 2.62, deep + 0.03] }), ...[-1, 1].map((x) => moved(roundWindow(0.3, CREAM), { p: [x * (half + 0.02), 4.05, 0], r: [0, (x * Math.PI) / 2, 0] })));
  for (const x of [-1.05, 1.05]) {
    house.push(part(box(0.8, 0.16, 0.2), WOOD.plain, { p: [x, 4.62, deep + 0.12] }));
    for (const [k, dx] of [-0.26, 0, 0.26].entries()) house.push(part(ball(0.13, 0), [PAINT.sun, PAINT.rose, CREAM][k], { p: [x + dx, 4.48, deep + 0.18] }));
  }
  for (const g of house) g.userData.hung = true;
  const lamps = [-1, 1].flatMap((x) => lantern("round", "lilac", 0.55).map((g) => at(g, { p: [x * 1.95, 4.75, 1.02] })));
  return built([...frame, ...ropes, ...house, ...windows.flatMap((w) => w.solid.map((g) => Object.assign(g, { userData: { hung: true } })))], [...windows.flatMap((w) => w.glow), ...lamps]);
}

/** The rail before the house, built where it stands: a smooth pole between two posts, a lantern at either end. */
export function buildRail(): Built {
  const reach = RAIL.gap * 2 + 0.62;
  const solid = [part(rod([RAIL.x - reach - 0.2, BATLING_RAIL, RAIL.z], [RAIL.x + reach + 0.2, BATLING_RAIL, RAIL.z], 0.065, 8), WOOD.light)];
  const glow: THREE.BufferGeometry[] = [];
  for (const side of [-1, 1]) {
    const x = RAIL.x + side * reach;
    const ground = terrainHeight(x, RAIL.z);
    solid.push(at(stripedPole(0.1, BATLING_RAIL + 0.32 - ground, [PAINT.violet, CREAM]), { p: [x, ground - 0.1, RAIL.z] }), part(ball(0.15, 1), GOLD, { p: [x, BATLING_RAIL + 0.3, RAIL.z] }));
    solid.push(part(rod([x, BATLING_RAIL + 0.12, RAIL.z], [x + side * 0.45, BATLING_RAIL + 0.28, RAIL.z], 0.035, 5), WOOD.deep));
    glow.push(...lantern("tulip", side < 0 ? "peach" : "aqua", 0.5).map((g) => at(g, { p: [x + side * 0.42, BATLING_RAIL + 0.27, RAIL.z] })));
  }
  return built(solid, glow);
}

// ---------------------------------------------------------------------------
// Milo's tent, the wagons and the stalls
// ---------------------------------------------------------------------------

/** Milo's tent: how wide and how high its wall is, and how high its top. */
export const TENT = { radius: 2.45, wall: 1.15, top: 4.1 } as const;

/** Where Milo lives here: a round bell tent, its door open to the start, with a carrot on top. */
export function buildMiloTent(): Built {
  const { radius, wall, top } = TENT;
  const slices = 16;
  const open = (i: number) => i === 0 || i === slices - 1;
  const stripes = [PAINT.orange, CREAM];
  const round = (angle: number, r: number, y: number): Vec3 => [Math.sin(angle) * r, y, Math.cos(angle) * r];
  const solid = [
    ...roundWall(radius, -0.15, wall, slices, (i) => (open(i) ? null : stripes[i % 2]), CLOTH.inside),
    ...tentRoof(radius + 0.18, top - wall, stripes, slices, CLOTH.inside).map((g) => at(g, { p: [0, wall, 0] })),
    ...valance(radius + 0.18, slices, 0.3, [CREAM, PAINT.orange]).map((g) => at(g, { p: [0, wall + 0.01, 0] })).filter((_, i) => !open(i)),
    part(cylinder(radius - 0.05, radius - 0.05, 0.08, 20), WOOD.light, { p: [0, 0.02, 0] }),
    // Inside, a round bed with a blanket.
    part(cylinder(0.95, 1, 0.34, 14), WOOD.plain, { p: [0, 0.2, -0.95] }),
    part(dome(0.92, 14, 4), PAINT.teal, { p: [0, 0.36, -0.95], s: [1, 0.34, 1] }),
    part(ball(0.34, 1), CREAM, { p: [0, 0.52, -1.5], s: [1.3, 0.5, 0.8] }),
  ];
  // The two curtains of the door, tied back.
  const slice = TURN / slices;
  for (const side of [-1, 1]) {
    const on = (share: number, y: number, proud = 0.04) => round(side * slice * share, radius + proud, y);
    const [tied, above] = [on(0.86, 0.5, 0.07), on(1, wall)];
    solid.push(paint(twoSided([[on(0, wall), on(0.5, 0.92), above], [on(0.5, 0.92), tied, above], [tied, on(0.6, 0.01), on(1, 0.01)], [tied, on(1, 0.01), above]], "each"), PAINT.rose));
    solid.push(part(torus(0.09, 0.03, 8, 4), GOLD, { p: on(0.88, 0.5, 0.08), r: [Math.PI / 2, 0, 0] }));
  }
  // A carrot for a weather vane.
  solid.push(
    part(cylinder(0.035, 0.05, 0.7, 5), WOOD.deep, { p: [0, top + 0.25, 0] }),
    part(turned([[0.02, -0.55], [0.13, -0.15], [0.18, 0.16], [0.1, 0.26], [0, 0.28]], 9), PAINT.orange, { p: [0, top + 0.7, 0], r: [0, 0, Math.PI / 2] }),
    ...[-0.5, 0, 0.5].map((k) => part(ball(1, 1), PAINT.leaf, { p: [-0.42, top + 0.7 + k * 0.16, 0], r: [0, 0, 1.4 + k], s: [0.05, 0.2, 0.05] })),
  );
  return built(solid, [...lantern("round", "gold", 0.5).map((g) => at(g, { p: [0, wall + 0.58, 0.9] })), ...bulbs(ringOf(slices, radius + 0.2, wall + 0.03, 0.5).filter((_, i) => i > 0 && i < slices - 2), 0.06, ["gold"])]);
}

const WAGON_PAINT = [
  { body: PAINT.teal, roof: PAINT.sun, trim: CREAM, sign: PAINT.orange },
  { body: PAINT.rose, roof: PAINT.violet, trim: CREAM, sign: PAINT.sun },
  { body: PAINT.blue, roof: PAINT.orange, trim: CREAM, sign: PAINT.rose },
] as const;

/** One of the painted wagons the fair came in: a round roof, a door with steps, windows with a light on, and four spoked wheels. */
export function buildWagon(i: number): Built {
  const { body, roof, trim, sign } = WAGON_PAINT[i];
  const [half, deep, low, high] = [1.75, 0.92, 0.72, 2.3];
  const solid = [part(softBox(half * 2, high - low, deep * 2, 0.07, 1), body, { p: [0, (high + low) / 2, 0] }), part(softBox(half * 2 + 0.16, 0.14, deep * 2 + 0.16, 0.04, 1), WOOD.deep, { p: [0, low, 0] })];
  // The roof, bent over from side to side in bands.
  const bands = 6;
  const bow = (t: number): [number, number] => [Math.cos(Math.PI * t) * (deep + 0.2), high - 0.05 + Math.sin(Math.PI * t) * 0.78];
  for (let k = 0; k < bands; k++) {
    const [x0, x1] = [k / bands, (k + 1) / bands].map((t) => (t * 2 - 1) * (half + 0.16));
    const arc = (x: number) => Array.from({ length: 9 }, (_, n): Vec3 => { const [z, y] = bow(n / 8); return [x, y, z]; });
    solid.push(paint(skin([arc(x0), arc(x1)], true), k % 2 ? trim : roof));
  }
  for (const x of [-1, 1]) {
    const end = Array.from({ length: 9 }, (_, n): Vec3 => { const [z, y] = bow(n / 8); return [x * half, y, z * 0.9]; });
    solid.push(paint(twoSided(end.slice(1).map((p, n) => [[x * half, high - 0.1, 0], end[n], p] as const), "each"), body));
  }
  solid.push(...door(0.62, 1.12, trim, sign).map((g) => at(g, { p: [0.95, low + 0.06, deep + 0.02] })), ...steps(3, 0.7, 0.21, 0.24, WOOD.light).map((g) => at(g, { p: [0.95, 0, deep + 0.78] })));
  const windows = [-1.1, -0.2].map((x) => moved(roundWindow(0.25, trim), { p: [x, 1.6, deep + 0.03] }));
  windows.push(moved(roundWindow(0.25, trim), { p: [0.6, 1.6, -deep - 0.03], r: [0, Math.PI, 0] }), moved(roundWindow(0.25, trim), { p: [-0.7, 1.6, -deep - 0.03], r: [0, Math.PI, 0] }));
  for (const x of [-1.05, 1.05]) {
    for (const z of [-1, 1]) {
      const place: Vec3 = [x, 0.46, z * (deep + 0.06)];
      if (x > 0 && z > 0) place[0] = -0.05;
      solid.push(part(torus(0.4, 0.06, 12, 4), sign, { p: place }), part(cylinder(0.1, 0.1, 0.18, 7), GOLD, { p: place, r: [Math.PI / 2, 0, 0] }));
      for (let k = 0; k < 4; k++) solid.push(part(box(0.05, 0.8, 0.04), trim, { p: place, r: [0, 0, (k * Math.PI) / 4] }));
    }
  }
  // Something cut out of wood on its side: a sun, a star, a moon.
  const badge = extrude(i === 0 ? starShape(0.24, 0.15, 9) : i === 1 ? starShape(0.24, 0.12) : crescent(0.24), 0.08, 0, 5);
  solid.push(part(badge, sign, { p: [-0.65, 1.98, deep + 0.05] }));
  return built([...solid, ...windows.flatMap((w) => w.solid)], [...windows.flatMap((w) => w.glow), ...lantern("round", "gold", 0.36).map((g) => at(g, { p: [1.62, 2.28, deep + 0.22] }))]);
}

function crescent(radius: number): THREE.Shape {
  const shape = new THREE.Shape();
  shape.absarc(0, 0, radius, Math.PI * 0.35, Math.PI * 1.65, false);
  shape.absarc(radius * 0.42, 0, radius * 0.86, Math.PI * 1.5, Math.PI * 0.5, true);
  return shape;
}

const STALL_STRIPES: Record<string, readonly string[]> = { apples: STRIPES.rose, cocoa: STRIPES.orange, kites: STRIPES.teal, hats: STRIPES.violet };

/** What is laid out at a stall, for looking at. */
function goods(id: string): THREE.BufferGeometry[] {
  const parts: THREE.BufferGeometry[] = [];
  const top = 0.93;
  if (id === "apples") {
    parts.push(part(softBox(1.7, 0.1, 0.5, 0.04, 1), WOOD.plain, { p: [0, top + 0.04, 0.55] }));
    for (let k = 0; k < 10; k++) {
      const [x, z, y] = k < 7 ? [-0.66 + k * 0.22, 0.5 + (k % 2) * 0.13, top + 0.2] : [-0.33 + (k - 7) * 0.3, 0.56, top + 0.37];
      parts.push(part(ball(0.13, 1), k % 3 === 1 ? "#a6cf4b" : "#e2433f", { p: [x, y, z] }), part(ball(0.05, 0), PAINT.leaf, { p: [x + 0.04, y + 0.14, z], s: [1.2, 0.5, 0.7] }));
    }
  } else if (id === "cocoa") {
    parts.push(part(turned([[0.2, 0], [0.32, 0.1], [0.34, 0.3], [0.22, 0.46], [0.05, 0.52]], 12), "#e08a4f", { p: [-0.55, top, 0.5] }), part(ball(0.06, 1), GOLD, { p: [-0.55, top + 0.56, 0.5] }), part(rod([-0.26, top + 0.18, 0.5], [-0.04, top + 0.4, 0.5], 0.045, 6), "#e08a4f"));
    for (const [k, x] of [0.22, 0.52, 0.82].entries()) {
      const p: Vec3 = [x, top, 0.52 + (k % 2) * 0.12];
      parts.push(part(cylinder(0.11, 0.1, 0.22, 10), [PAINT.teal, PAINT.rose, PAINT.blue][k], { p: [p[0], p[1] + 0.11, p[2]] }), part(cylinder(0.09, 0.09, 0.02, 10), "#8a5136", { p: [p[0], p[1] + 0.225, p[2]] }), part(ball(0.05, 1), "#ffffff", { p: [p[0] + 0.02, p[1] + 0.24, p[2]] }), part(torus(0.06, 0.02, 8, 4), CREAM, { p: [p[0] + 0.13, p[1] + 0.12, p[2]] }));
    }
  } else if (id === "kites") {
    for (const [k, x] of [-0.68, 0, 0.68].entries()) {
      const y = 1.72 + (k % 2) * 0.16;
      const [one, other] = [[PAINT.sun, PAINT.orange], [PAINT.rose, PAINT.violet], [PAINT.leaf, PAINT.blue]][k];
      const z = -0.2;
      parts.push(paint(twoSided([[[x, y + 0.36, z], [x - 0.26, y + 0.06, z], [x, y - 0.42, z]]], "each"), one), paint(twoSided([[[x, y + 0.36, z], [x, y - 0.42, z], [x + 0.26, y + 0.06, z]]], "each"), other));
      for (let n = 0; n < 3; n++) parts.push(part(ball(0.05, 0), n % 2 ? one : other, { p: [x + (n % 2 ? 0.06 : -0.04), y - 0.52 - n * 0.11, z] }));
    }
    parts.push(part(softBox(0.5, 0.16, 0.3, 0.04, 1), PAINT.sun, { p: [-0.5, top + 0.06, 0.55] }), part(cylinder(0.1, 0.1, 0.34, 8), PAINT.rose, { p: [0.45, top + 0.08, 0.55], r: [0, 0, Math.PI / 2] }));
  } else {
    for (const [k, x] of [-0.7, -0.23, 0.23, 0.7].entries()) {
      const [hat, band] = [[PAINT.rose, PAINT.sun], [PAINT.blue, CREAM], [PAINT.leaf, PAINT.orange], [PAINT.sun, PAINT.violet]][k];
      parts.push(part(cone(0.19, 0.46, 10), hat, { p: [x, top + 0.23, 0.55] }), part(torus(0.185, 0.035, 10, 4), band, { p: [x, top + 0.03, 0.55], r: [Math.PI / 2, 0, 0] }), part(ball(0.07, 1), band, { p: [x, top + 0.48, 0.55] }));
    }
  }
  return parts;
}

/** A stall by the way round the lake: a counter, a striped awning on four posts, and its goods. Nothing is sold at it. */
export function buildStall(id: string): Built {
  const stripes = STALL_STRIPES[id];
  const solid = [
    part(softBox(2.3, 0.9, 0.62, 0.05, 1), WOOD.light, { p: [0, 0.4, 0.55] }),
    part(softBox(2.44, 0.09, 0.76, 0.03, 1), WOOD.plain, { p: [0, 0.89, 0.55] }),
    part(box(2.2, 1.5, 0.08), stripes[0], { p: [0, 0.7, -0.62] }),
  ];
  for (let k = 0; k < 5; k++) solid.push(part(box(0.2, 0.56, 0.03), k % 2 ? CREAM : stripes[0], { p: [(k - 2) * 0.44, 0.46, 0.875] }));
  for (const x of [-1.1, 1.1]) solid.push(part(cylinder(0.055, 0.06, 2.7, 6), WOOD.deep, { p: [x, 1.2, 0.9] }), part(cylinder(0.055, 0.06, 3.2, 6), WOOD.deep, { p: [x, 1.4, -0.62] }));
  const bands = 6;
  for (let k = 0; k < bands; k++) {
    const [x0, x1] = [k, k + 1].map((n) => -1.4 + (n / bands) * 2.8);
    const colour = stripes[k % 2];
    solid.push(paint(skin([[[x0, 3.02, -0.72], [x0, 2.86, 0.2], [x0, 2.5, 1.2]], [[x1, 3.02, -0.72], [x1, 2.86, 0.2], [x1, 2.5, 1.2]]], true), colour), paint(skin([[[x0, 2.98, -0.72], [x0, 2.82, 0.2], [x0, 2.46, 1.2]], [[x1, 2.98, -0.72], [x1, 2.82, 0.2], [x1, 2.46, 1.2]]]), CLOTH.inside));
    const middle = (x0 + x1) / 2;
    solid.push(paint(twoSided([[[x0, 2.5, 1.2], [x0 + 0.05, 2.28, 1.22], [middle, 2.5, 1.2]], [[x0 + 0.05, 2.28, 1.22], [middle, 2.2, 1.23], [middle, 2.5, 1.2]], [[middle, 2.5, 1.2], [middle, 2.2, 1.23], [x1 - 0.05, 2.28, 1.22]], [[middle, 2.5, 1.2], [x1 - 0.05, 2.28, 1.22], [x1, 2.5, 1.2]]], "each"), colour));
  }
  const glow = [-1.22, 1.22].flatMap((x, k) => lantern(k ? "long" : "round", k ? "rose" : "gold", 0.42).map((g) => at(g, { p: [x, 2.46, 1.08] })));
  return built([...solid, ...goods(id)], glow);
}

// ---------------------------------------------------------------------------
// The old tree, and what is climbed, crossed and bounced on
// ---------------------------------------------------------------------------

/** The old tree on the north hill: a bent trunk under a broad round crown, hung with lanterns. */
export function buildLanternTree(): Built {
  const solid = [
    part(tube([{ p: [0, 0, 0], r: 0.95 }, { p: [0.1, 0.8, 0.05], r: 0.7 }, { p: [-0.25, 2.2, 0.1], r: 0.56 }, { p: [0.15, 4, -0.1], r: 0.5 }, { p: [0.1, 5.4, 0], r: 0.3 }], 9, 3), WOOD.dark),
    ...[[-2.7, 4.7, 0.7], [2.6, 5, 0.5], [0.5, 4.9, 2.7], [-0.6, 5.2, -2.5]].map((to) => part(tube([{ p: [0, 3.1, 0], r: 0.3 }, { p: [to[0] * 0.5, 4.1, to[2] * 0.5], r: 0.22 }, { p: to as Vec3, r: 0.12 }], 6, 2), WOOD.dark)),
  ].map((limb) => madeOf(limb, "bark"));
  const crown: readonly (readonly [Vec3, number])[] = [[[0, 7.1, 0], 2.3], [[-2.9, 5.7, 0.8], 1.9], [[2.8, 5.9, 0.4], 2], [[0.6, 5.6, 2.8], 1.9], [[-0.7, 5.9, -2.6], 2], [[-2.1, 6.4, -1.6], 1.7], [[2, 6.5, -1.9], 1.6], [[-1.7, 6.2, 2.3], 1.6]];
  for (const [p, r] of crown) solid.push(at(madeOf(paintGradient(ball(r, 2), "#3f8c78", "#8fcf84"), "crown"), { p, s: [1, 0.72, 1] }));
  const tones = ["gold", "rose", "aqua", "peach", "lilac"] as const;
  const glow = Array.from({ length: 15 }, (_, i) => {
    const angle = i * 2.4;
    const r = 1.9 + ((i * 7) % 5) * 0.72;
    return lantern((["round", "tulip", "long"] as const)[i % 3], tones[i % 5], 0.62 + (i % 3) * 0.12, 7).map((g) => at(g, { p: [Math.sin(angle) * r, 4.75 - ((i * 3) % 4) * 0.35, Math.cos(angle) * r] }));
  }).flat();
  return built(solid, glow);
}

/** A big painted drum to hop onto, its skin at the step's height. */
export function buildDrum(step: StepSpec): THREE.BufferGeometry {
  const { radius, height } = step;
  const [one, other] = [PAINT.rose, PAINT.sun];
  const wall = 12;
  const zigzag: THREE.BufferGeometry[] = [];
  for (let i = 0; i < wall; i++) {
    const on = (k: number, y: number): Vec3 => [Math.sin((k / wall) * TURN) * (radius + 0.015), y, Math.cos((k / wall) * TURN) * (radius + 0.015)];
    zigzag.push(paint(twoSided([[on(i, 0.12), on(i + 1, 0.12), on(i + 0.5, height - 0.14)]], "each"), CREAM));
  }
  return merge([
    part(cylinder(radius, radius, height, wall * 2, true), one, { p: [0, height / 2, 0] }),
    // It stands on a block that levels the ground under it.
    part(cylinder(radius - 0.06, radius - 0.06, 0.6, wall * 2), WOOD.deep, { p: [0, -0.24, 0] }),
    ...zigzag,
    part(torus(radius, 0.08, 24, 5), other, { p: [0, 0.08, 0], r: [Math.PI / 2, 0, 0] }),
    part(torus(radius, 0.08, 24, 5), other, { p: [0, height - 0.09, 0], r: [Math.PI / 2, 0, 0] }),
    part(cylinder(radius + 0.02, radius + 0.02, 0.08, 24), CREAM, { p: [0, height - 0.04, 0] }),
    part(extrude(starShape(radius * 0.62, radius * 0.31), 0.01, 0), one, { p: [0, height + 0.004, 0], r: [-Math.PI / 2, 0, 0] }),
  ]);
}

/** The jetty over the lake: planks in two tones on posts that go down to the lake's bed, a rope at either side. */
export function buildJetty(bridge: BridgeSpec): THREE.BufferGeometry {
  const [half, long] = [bridge.width / 2, bridge.length];
  const deck = (s: number) => bridgeDeckHeight(bridge, s);
  const parts: THREE.BufferGeometry[] = [];
  const planks = 27;
  for (let i = 0; i < planks; i++) {
    const s = -long / 2 + ((i + 0.5) / planks) * long;
    parts.push(part(box(bridge.width - (i % 3) * 0.05, 0.12, long / planks - 0.03), i % 2 ? WOOD.light : STAGE.boardDeep, { p: [0, deck(s) - 0.06, s] }));
  }
  const line = half - BRIDGE_RAIL_INSET;
  const posts = 5;
  for (const side of [-1, 1]) {
    parts.push(part(rod([side * (half - 0.35), deck(-long / 2) - 0.2, -long / 2], [side * (half - 0.35), deck(long / 2) - 0.2, long / 2], 0.09, 5), WOOD.deep));
    for (let k = 0; k <= posts; k++) {
      const s = -long / 2 + 0.2 + (k / posts) * (long - 0.4);
      parts.push(part(cylinder(0.09, 0.11, 3.6, 7), WOOD.deep, { p: [side * line, deck(s) - 0.9, s] }), part(ball(0.13, 1), PAINT.rose, { p: [side * line, deck(s) + 0.96, s] }));
      if (k === posts) continue;
      const next = s + (long - 0.4) / posts;
      parts.push(part(tube([{ p: [side * line, deck(s) + 0.8, s], r: 0.035 }, { p: [side * line, deck((s + next) / 2) + 0.58, (s + next) / 2], r: 0.035 }, { p: [side * line, deck(next) + 0.8, next], r: 0.035 }], 5, 3), ROPE));
    }
  }
  return merge(parts);
}

/** The jumping cloth: striped cloth stretched over a ring on short legs. */
export function buildCloth(spec: BouncerSpec): THREE.BufferGeometry {
  const { capRadius: r, capHeight: h } = spec;
  return merge([
    paintFaces(turned([[r - 0.1, h - 0.03], [r * 0.66, h], [r * 0.33, h + 0.01], [0, h + 0.015]], 16), (p) => (sliceOf(p, 16) % 2 ? CREAM : PAINT.orange)),
    part(torus(r, 0.09, 28, 6), PAINT.violet, { p: [0, h - 0.05, 0], r: [Math.PI / 2, 0, 0] }),
    ...ringOf(8, r - 0.02, 0, 0.5).map((p) => part(cylinder(0.07, 0.09, h + 0.2, 6), WOOD.deep, { p: [p[0], (h - 0.3) / 2, p[2]] })),
    ...valance(r + 0.05, 16, 0.26, [PAINT.orange, CREAM]).map((g) => at(g, { p: [0, h - 0.1, 0] })),
  ]);
}

// ---------------------------------------------------------------------------
// All of it, place by place
// ---------------------------------------------------------------------------

const stall = (id: string) => stood(buildStall(id), STALLS.find((s) => s.id === id)!);
const golf = { x: GOLF_SITE.x, y: terrainHeight(GOLF_SITE.x, GOLF_SITE.z), z: GOLF_SITE.z };
const stage = { x: STAGE_SITE.x, y: terrainHeight(STAGE_SITE.x, STAGE_SITE.z), z: STAGE_SITE.z };

/** Everything that stands still, in a few lots, each of things that are seen together: what is out of the picture is not drawn. */
export const PLACES: Record<string, () => Built> = {
  start: () => together(stood(buildMiloTent(), HOME), ...WAGONS.map((wagon, i) => stood(buildWagon(i), wagon))),
  west: () => together(stood(buildCarouselStand(), CAROUSEL), stall("apples"), stall("cocoa"), ...SHOW_DRUMS.map((step) => stood(built([buildDrum(step)]), step))),
  northWest: () => together(stood(buildHelter(), HELTER), stood(buildStage(), stage), ...STAGE_SHELL.map((panel, i) => stood(buildShellPanel(i), panel))),
  north: () => together(stood(buildWheelStand(), WHEEL), stall("kites"), stall("hats"), stood(buildLanternTree(), LANTERN_TREE)),
  east: () => together(stood(buildHoopTent(), HOOP_STALL), stood(buildGolfGreen(), golf), stood(buildWindmill(), WINDMILL), stood(buildHangingHouse(), HANGING_HOUSE), buildRail()),
  southEast: buildCoasterFrame,
};
