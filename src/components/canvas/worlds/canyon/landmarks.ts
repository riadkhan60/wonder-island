/**
 * The landmarks of Turbo Canyon, each built once as one painted piece: the
 * village (eight little adobe houses with their mailboxes, the post office,
 * the garage and Milo's caravan) and the big rocks. The furniture of the
 * track has a file of its own. Every model stands at the origin on the
 * ground, looking out along +z, the way a landmark with no turn faces; where
 * it is put and what stops Milo there is for the scene to say (see Props).
 */
import * as THREE from "three";
import type { CompassPoint } from "@/game/world/compass";
import { HOUSES, MAILBOXES, ROCK_ARCH } from "@/game/world/canyon/layout";
import { at, ball, box, cone, cylinder, faceted, insideOut, madeOf, merge, paint, paintFaces, part, rod, softBox, torus, turned, type Triangle, type Vec3 } from "../../lib/geometry";
import { flatGlyph } from "../../minigames/glyphs";
import { rockAt, solid, stacked } from "./models";
import { ADOBE, CACTUS, CARAVAN, DEN, HOUSE_COLOURS, POST_PAINT, ROCKS, STRATA, TRACK, WORKSHOP } from "./palette";

const QUARTER = Math.PI / 2;
const TURN = Math.PI * 2;

// ---------------------------------------------------------------------------
// Writing
// ---------------------------------------------------------------------------

/** A point of the compass as it is written on a compass. */
export const COMPASS_LETTERS: Record<CompassPoint, string> = {
  north: "N",
  "north-east": "NE",
  east: "E",
  "south-east": "SE",
  south: "S",
  "south-west": "SW",
  west: "W",
  "north-west": "NW",
};

/** How big a piece of writing is: the height of its letters, and half the width of the strokes they are made of. */
export interface SignSize {
  size: number;
  weight: number;
}

/** The letters on the roofs of the houses, on the post office's board, over the garage's doorway and on the post office's vane. */
export const HOUSE_SIGN: SignSize = { size: 0.56, weight: 0.065 };
export const POST_SIGN: SignSize = { size: 0.6, weight: 0.07 };
export const GARAGE_SIGN: SignSize = { size: 0.4, weight: 0.05 };
export const VANE_SIGN: SignSize = { size: 0.3, weight: 0.04 };

/** How far writing stands proud of what it is written on: enough never to flicker against it. */
export const PROUD = 0.008;

/** Writing that stands upright and looks out along +z, its middle at the origin, to be read from in front. Not painted yet. */
export function upright(text: string, sign: SignSize): THREE.BufferGeometry {
  return at(flatGlyph(text, sign.size, sign.weight), { r: [QUARTER, 0, 0] });
}

/** A finished piece turned round the upright line through the origin, the way a landmark is turned. */
export function turnedBy(geometry: THREE.BufferGeometry, yaw: number): THREE.BufferGeometry {
  return at(geometry, { r: [0, yaw, 0] });
}

// ---------------------------------------------------------------------------
// Pieces the buildings share
// ---------------------------------------------------------------------------

/** A round terrace: a skirt down into the sand so no gap shows on a slope, a soft edge, and a flat top to walk on. */
function terraceOf(radius: number, height: number, colour: string, sides: number): THREE.BufferGeometry {
  return paint(
    turned(
      [
        [radius, -0.4],
        [radius, height - 0.04],
        [radius - 0.05, height],
        [0, height],
      ],
      sides,
    ),
    colour,
  );
}

/** A window on a wall that looks out along +z, its middle at the origin: a dark pane in a wooden frame, with a shutter either side if it has shutters. */
function windowOf(width: number, height: number, shutter: string | null = null): THREE.BufferGeometry[] {
  const parts = [part(box(width + 0.12, height + 0.12, 0.03), ADOBE.woodDark, { p: [0, 0, 0.015] }), part(box(width, height, 0.03), ADOBE.glass, { p: [0, 0, 0.03] })];
  if (shutter) for (const side of [-1, 1]) parts.push(part(box(0.2, height + 0.1, 0.05), shutter, { p: [side * (width / 2 + 0.17), 0, 0.025] }));
  return parts;
}

/** Moves and turns a set of finished parts together. */
function placed(parts: THREE.BufferGeometry[], transform: { p?: Vec3; r?: Vec3 }): THREE.BufferGeometry[] {
  return parts.map((geometry) => at(geometry, transform));
}

/** An awning of cloth stripes side by side, from the wall at `from` out and down to `to` (each a height and a distance out along +z), `width` wide round x = `middle`. */
function awningOf(colours: readonly string[], stripes: number, width: number, from: readonly [y: number, z: number], to: readonly [y: number, z: number], middle = 0): THREE.BufferGeometry[] {
  const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
  const dip = Math.atan2(from[0] - to[0], to[1] - from[1]);
  const each = width / stripes;
  return Array.from({ length: stripes }, (_, i) =>
    madeOf(part(box(each, 0.03, length), colours[i % colours.length], { r: [dip, 0, 0], p: [middle - width / 2 + (i + 0.5) * each, (from[0] + to[0]) / 2, (from[1] + to[1]) / 2] }), "cloth"),
  );
}

// ---------------------------------------------------------------------------
// The eight houses and their mailboxes
// ---------------------------------------------------------------------------

/**
 * A house, measured from its middle: the round terrace it stands on (how far
 * it reaches, how high its top is), half the width of its square walls and
 * how high they stand on the terrace, how far the eaves hang out past them,
 * and how high the roof rises above them.
 */
export const HOUSE_SIZE = { terrace: 2.42, step: 0.14, half: 1.7, wall: 2.25, eave: 0.32, roof: 1.45 } as const;

/** The plaque on each side of a roof: how wide and tall it is, how thick, and how far up the slope its middle lies, as a share of the slope. */
const PLAQUE = { width: 1.3, height: 0.8, thick: 0.03, up: 0.37 } as const;

/**
 * One of the eight houses: square walls of cream adobe on a round terrace,
 * under a pointed roof in the house's own colour, with its door (in the same
 * colour) in the middle of the front and a shuttered window in every wall.
 * On each of the roof's four sides a pale plaque says which point of the
 * compass the house stands at, to be read from any road that passes it.
 */
export function buildHouse(point: CompassPoint): THREE.BufferGeometry {
  const { terrace, step, half, wall, eave, roof } = HOUSE_SIZE;
  const colour = HOUSE_COLOURS[point];
  const eaves = step + wall;
  const out = half + eave;
  const parts: THREE.BufferGeometry[] = [
    terraceOf(terrace, step, ADOBE.terrace, 20),
    part(box(2 * half, wall, 2 * half), ADOBE.wall, { p: [0, step + wall / 2, 0] }),
    part(box(2 * half + 0.08, 0.34, 2 * half + 0.08), ADOBE.base, { p: [0, step + 0.17, 0] }),
    // The roof: a pyramid, its four sides in line with the walls.
    madeOf(paint(faceted(at(cone(out * Math.SQRT2, roof, 4), { r: [0, Math.PI / 4, 0], p: [0, eaves + roof / 2, 0] })), colour), "tiles"),
    // The door, in its frame, with a knob.
    part(box(0.98, 1.58, 0.05), ADOBE.woodDark, { p: [0, step + 0.79, half + 0.025] }),
    part(box(0.82, 1.5, 0.05), colour, { p: [0, step + 0.75, half + 0.05] }),
    part(ball(0.05, 0), ADOBE.plaque, { p: [0.28, step + 0.75, half + 0.1] }),
  ];
  // Windows: one either side of the door, and one in the middle of every other wall.
  const sill = step + 1.3;
  for (const x of [-1.05, 1.05]) parts.push(...placed(windowOf(0.5, 0.56, colour), { p: [x, sill, half] }));
  for (const yaw of [QUARTER, Math.PI, -QUARTER]) parts.push(...placed(placed(windowOf(0.5, 0.56, colour), { p: [0, sill, half] }), { r: [0, yaw, 0] }));

  // The plaques and their letters: made for the front of the roof, then turned to each side in turn.
  const pitch = Math.atan2(roof, out);
  const along = PLAQUE.up * Math.hypot(roof, out);
  const onRoof = (proud: number): Vec3 => [0, eaves + along * Math.sin(pitch) + proud * Math.cos(pitch), out - along * Math.cos(pitch) + proud * Math.sin(pitch)];
  for (let side = 0; side < 4; side++) {
    const plaque = part(box(PLAQUE.width, PLAQUE.thick, PLAQUE.height), ADOBE.plaque, { r: [pitch, 0, 0], p: onRoof(PLAQUE.thick / 2) });
    const letters = part(flatGlyph(COMPASS_LETTERS[point], HOUSE_SIGN.size, HOUSE_SIGN.weight), ADOBE.letter, { r: [pitch, 0, 0], p: onRoof(PLAQUE.thick + PROUD) });
    parts.push(turnedBy(plaque, side * QUARTER), turnedBy(letters, side * QUARTER));
  }
  return merge(parts);
}

/** A mailbox: how high the top of its box is. */
export const MAILBOX_SIZE = { height: 1.32 } as const;

/**
 * A mailbox on a wooden post: a rounded box in its house's colour, with a
 * pale flap at the front where the parcel goes in and a little red flag up
 * on its side.
 */
export function buildMailbox(colour: string): THREE.BufferGeometry {
  const top = MAILBOX_SIZE.height;
  return merge([
    part(box(0.1, top, 0.1), ADOBE.wood, { p: [0, top / 2 - 0.32, 0] }),
    part(softBox(0.34, 0.32, 0.46, 0.13, 1), colour, { p: [0, top - 0.16, 0] }),
    part(box(0.2, 0.18, 0.02), ADOBE.plaque, { p: [0, top - 0.18, 0.235] }),
    part(box(0.02, 0.2, 0.07), TRACK.red, { p: [0.18, top - 0.1, 0.05] }),
  ]);
}

/**
 * The whole village in one piece, where it stands on the island: every house
 * on its site with its door towards the post office, and every mailbox in
 * front of its house.
 */
export function buildVillage(): THREE.BufferGeometry {
  return merge([
    ...HOUSES.map((house) => at(buildHouse(house.point), { p: [house.x, house.y, house.z], r: [0, house.yaw, 0] })),
    ...MAILBOXES.map((mailbox) => at(buildMailbox(HOUSE_COLOURS[mailbox.point]), { p: [mailbox.x, mailbox.y, mailbox.z], r: [0, mailbox.yaw, 0] })),
  ]);
}

// ---------------------------------------------------------------------------
// The post office
// ---------------------------------------------------------------------------

/** The post office, measured like a house: its terrace, half the width of its walls and how high they stand. */
export const POST_SIZE = { terrace: 2.94, step: 0.14, half: 2.05, wall: 3 } as const;

/** The board on the roof: how wide and tall, how thick, how far back from the front wall its middle is, and how high its foot is over the roof. */
const POST_BOARD = { width: 2.5, height: 0.9, thick: 0.1, back: 0.15, lift: 0.36 } as const;

/** The vane: how high its pole stands over the roof, how high up it its arms are, how long each arm is, and how far out the letters are. */
const VANE = { pole: 2, arms: 1.25, arm: 0.6, letters: 0.82 } as const;

/**
 * The post office: a big adobe house with a flat roof behind a parapet, the
 * ends of its roof beams poking out of the front, a red double door under a
 * striped awning, POST on a red board on the roof (to read from either
 * side), and a vane that points to the four winds.
 */
export function buildPostOffice(): THREE.BufferGeometry {
  const { terrace, step, half, wall } = POST_SIZE;
  const top = step + wall;
  const parts: THREE.BufferGeometry[] = [
    terraceOf(terrace, step, ADOBE.terrace, 24),
    part(box(2 * half, wall, 2 * half), ADOBE.wall, { p: [0, step + wall / 2, 0] }),
    part(box(2 * half + 0.08, 0.36, 2 * half + 0.08), ADOBE.base, { p: [0, step + 0.18, 0] }),
    part(box(2 * half + 0.2, 0.32, 2 * half + 0.2), ADOBE.wall, { p: [0, top + 0.1, 0] }),
    // The door: two red leaves in a wooden frame, a knob on each.
    part(box(1.5, 1.92, 0.05), ADOBE.woodDark, { p: [0, step + 0.96, half + 0.025] }),
    ...[-1, 1].map((side) => part(box(0.62, 1.76, 0.05), POST_PAINT.sign, { p: [side * 0.33, step + 0.88, half + 0.05] })),
    ...[-1, 1].map((side) => part(ball(0.05, 0), ADOBE.plaque, { p: [side * 0.1, step + 0.9, half + 0.1] })),
    ...awningOf(POST_PAINT.awning, 7, 2.38, [step + 2.45, half + 0.02], [step + 2.1, half + 0.95]),
  ];
  for (const x of [-1.5, -0.75, 0, 0.75, 1.5]) parts.push(part(cylinder(0.09, 0.09, 0.4, 6), ADOBE.wood, { r: [QUARTER, 0, 0], p: [x, top - 0.45, half + 0.12] }));
  for (const x of [-1.5, 1.5]) parts.push(...placed(windowOf(0.45, 0.6), { p: [x, step + 1.45, half] }));
  for (const yaw of [QUARTER, Math.PI, -QUARTER]) parts.push(...placed(placed(windowOf(0.6, 0.6), { p: [0, step + 1.6, half] }), { r: [0, yaw, 0] }));

  // The board on the roof, on two short legs, with POST on both its faces.
  const boardZ = half - POST_BOARD.back;
  const boardY = top + POST_BOARD.lift + POST_BOARD.height / 2;
  const face = POST_BOARD.thick / 2 + PROUD;
  parts.push(
    part(box(POST_BOARD.width, POST_BOARD.height, POST_BOARD.thick), POST_PAINT.sign, { p: [0, boardY, boardZ] }),
    ...[-1, 1].map((side) => part(box(0.1, POST_BOARD.lift, 0.08), TRACK.metalDark, { p: [side * 0.9, top + POST_BOARD.lift / 2 + 0.05, boardZ] })),
    part(upright("POST", POST_SIGN), POST_PAINT.lettering, { p: [0, boardY, boardZ + face] }),
    part(turnedBy(upright("POST", POST_SIGN), Math.PI), POST_PAINT.lettering, { p: [0, boardY, boardZ - face] }),
  );

  // The vane: a pole in the middle of the roof, two arms across it, a letter at the end of each arm and a gold tip.
  const arms = top + VANE.arms;
  parts.push(
    paint(rod([0, top, 0], [0, top + VANE.pole, 0], 0.035, 6), POST_PAINT.vane),
    paint(rod([-VANE.arm, arms, 0], [VANE.arm, arms, 0], 0.02, 5), POST_PAINT.vane),
    paint(rod([0, arms, -VANE.arm], [0, arms, VANE.arm], 0.02, 5), POST_PAINT.vane),
    part(cone(0.07, 0.22, 6), POST_PAINT.vaneTip, { p: [0, top + VANE.pole + 0.11, 0] }),
  );
  // The post office is not turned, so its back is the island's north and its right, as it looks out, the east.
  const winds: readonly (readonly [string, number, number])[] = [
    ["N", 0, -VANE.letters],
    ["S", 0, VANE.letters],
    ["E", VANE.letters, 0],
    ["W", -VANE.letters, 0],
  ];
  for (const [letter, x, z] of winds) {
    // Drawn on both sides, so each shows from all round.
    parts.push(part(upright(letter, VANE_SIGN), ADOBE.letter, { p: [x, arms, z] }), part(insideOut(upright(letter, VANE_SIGN)), ADOBE.letter, { p: [x, arms, z] }));
  }
  return merge(parts);
}

// ---------------------------------------------------------------------------
// The garage
// ---------------------------------------------------------------------------

/**
 * The garage, measured from its middle: the round apron it stands on and how
 * high the apron's top is, half its width and depth, how high its walls
 * stand, and its doorway (half its width, and its height).
 */
export const GARAGE_SIZE = { apron: 3.14, step: 0.1, halfWidth: 2.2, halfDepth: 1.9, wall: 2.75, door: { halfWidth: 1.5, height: 2.05 } } as const;

/** A sign of the garage: a yellow board with GARAGE on it, to hang on a wall that looks out along +z, its back at the origin. */
function garageSign(): THREE.BufferGeometry[] {
  return [part(box(2.1, 0.6, 0.06), WORKSHOP.sign, { p: [0, 0, 0.03] }), part(upright("GARAGE", GARAGE_SIGN), ADOBE.letter, { p: [0, 0, 0.06 + PROUD] })];
}

/**
 * The garage: a workshop of pale blocks on a round apron of concrete, under
 * a tin roof that slopes up to the front and hangs out over a wide doorway.
 * It is dark inside, with the shutter rolled most of the way up; a red tool
 * chest stands in the doorway, an oil drum beside it and an old tyre leans
 * against the wall. GARAGE is written over the doorway and on the back wall.
 */
export function buildGarage(): THREE.BufferGeometry {
  const { apron, step, halfWidth: hw, halfDepth: hd, wall, door } = GARAGE_SIZE;
  const parts: THREE.BufferGeometry[] = [
    terraceOf(apron, step, WORKSHOP.wall, 24),
    part(box(2 * hw, wall, 2 * hd), WORKSHOP.wall, { p: [0, step + wall / 2, 0] }),
    part(box(2 * door.halfWidth, door.height, 0.04), ADOBE.inside, { p: [0, step + door.height / 2, hd + 0.02] }),
    part(box(2 * hw + 0.5, 0.12, 2 * hd + 0.9), WORKSHOP.roof, { r: [-0.1, 0, 0], p: [0, step + wall + 0.2, 0.15] }),
    // The tool chest, with three drawers.
    part(box(0.7, 0.85, 0.42), WORKSHOP.chest, { p: [-1, step + 0.425, hd + 0.23] }),
    ...[0.22, 0.45, 0.68].map((y) => part(box(0.58, 0.03, 0.012), ADOBE.plaque, { p: [-1, step + y, hd + 0.445] })),
    part(cylinder(0.24, 0.24, 0.8, 10), WORKSHOP.drum, { p: [-1.8, step + 0.4, hd + 0.27] }),
    part(torus(0.27, 0.1, 12, 6), TRACK.rubber, { r: [-0.2, 0, 0], p: [1.8, step + 0.36, hd + 0.2] }),
  ];
  for (let slat = 0; slat < 4; slat++) parts.push(part(box(2 * door.halfWidth, 0.13, 0.05), WORKSHOP.shutter, { p: [0, step + door.height - 0.07 - slat * 0.15, hd + 0.065] }));
  for (const side of [-1, 1]) parts.push(...placed(placed(windowOf(0.6, 0.5), { p: [0, step + 1.6, hw] }), { r: [0, side * QUARTER, 0] }));
  parts.push(...placed(garageSign(), { p: [0, step + door.height + 0.37, hd] }), ...placed(placed(garageSign(), { p: [0, step + 1.9, hd] }), { r: [0, Math.PI, 0] }));
  return merge(parts);
}

// ---------------------------------------------------------------------------
// Milo's caravan
// ---------------------------------------------------------------------------

/** Milo's caravan, measured from its middle: half its length (along x) and width, how high its floor is off the sand, and how high its roof. */
export const CARAVAN_SIZE = { halfLength: 1.8, halfWidth: 0.95, floor: 0.55, top: 2.3 } as const;

/**
 * Milo's caravan: a little rounded box on two wheels, cream with a turquoise
 * stripe, its red door and a window in the long side that looks out along
 * +z, under an awning on two poles. A tow bar with a jockey wheel holds up
 * one end and two steady legs the other, and a cactus in a pot stands by
 * the step.
 */
export function buildCaravan(): THREE.BufferGeometry {
  const { halfLength: hl, halfWidth: hw, floor, top } = CARAVAN_SIZE;
  const side = hw + 0.006;
  const band = 1.2;
  const door = { x: -0.7, width: 0.7, height: 1.4 };
  const parts: THREE.BufferGeometry[] = [
    part(softBox(2 * hl, top - floor, 2 * hw, 0.4, 2), CARAVAN.body, { p: [0, (floor + top) / 2, 0] }),
    // The stripe: along the back, either side of the door at the front, and across both ends.
    part(box(2.7, 0.22, 0.02), CARAVAN.stripe, { p: [0, band, -side] }),
    part(box(1.6, 0.22, 0.02), CARAVAN.stripe, { p: [0.55, band, side] }),
    part(box(0.2, 0.22, 0.02), CARAVAN.stripe, { p: [-1.25, band, side] }),
    ...[-1, 1].map((end) => part(box(0.02, 0.22, 1.1), CARAVAN.stripe, { p: [end * (hl + 0.006), band, 0] })),
    // The door, with a round window and a knob, and the step up to it.
    part(box(door.width, door.height, 0.04), CARAVAN.door, { p: [door.x, floor + 0.05 + door.height / 2, hw + 0.02] }),
    part(cylinder(0.14, 0.14, 0.02, 10), ADOBE.glass, { r: [QUARTER, 0, 0], p: [door.x, floor + 1.05, hw + 0.045] }),
    part(ball(0.045, 0), ADOBE.plaque, { p: [door.x + 0.24, floor + 0.7, hw + 0.06] }),
    part(box(0.6, 0.1, 0.3), ADOBE.wood, { p: [door.x, 0.3, hw + 0.2] }),
    ...[-1, 1].map((end) => part(box(0.06, 0.3, 0.26), ADOBE.wood, { p: [door.x + end * 0.25, 0.1, hw + 0.2] })),
    // Windows: beside the door, two in the back, one in each end.
    ...placed(windowOf(0.9, 0.5), { p: [0.6, 1.6, hw] }),
    ...[-0.8, 0.8].flatMap((x) => placed(placed(windowOf(0.7, 0.5), { p: [x, 1.6, hw] }), { r: [0, Math.PI, 0] })),
    ...[-1, 1].flatMap((end) => placed(placed(windowOf(0.7, 0.5), { p: [0, 1.6, hl] }), { r: [0, end * QUARTER, 0] })),
    // The tow bar and its jockey wheel at one end, two steady legs at the other.
    ...[-1, 1].map((end) => paint(rod([hl - 0.05, floor + 0.07, end * 0.5], [2.5, 0.5, 0], 0.04, 5), TRACK.metalDark)),
    paint(rod([2.4, 0.5, 0], [2.4, 0.14, 0], 0.03, 5), TRACK.metal),
    part(cylinder(0.12, 0.12, 0.08, 8), TRACK.rubber, { r: [QUARTER, 0, 0], p: [2.4, 0.12, 0] }),
    ...[-1, 1].map((end) => paint(rod([-1.55, floor, end * 0.7], [-1.55, 0, end * 0.7], 0.035, 5), TRACK.metal)),
    // The awning over the door and the window, and the two poles that hold up its outer edge.
    ...awningOf([CARAVAN.stripe, ADOBE.plaque], 6, 2.52, [2.12, hw], [1.86, 2]),
    ...[-1, 1].map((end) => paint(rod([end * 1.2, 1.86, 1.97], [end * 1.2, -0.2, 1.97], 0.03, 5), ADOBE.wood)),
    // A cactus in a pot by the step, with a flower on top.
    part(cylinder(0.17, 0.12, 0.22, 8), ROCKS.light, { p: [-1.45, 0.11, 1.3] }),
    part(ball(0.17, 1), CACTUS.greens[1], { p: [-1.45, 0.36, 1.3], s: [1, 1.35, 1] }),
    part(ball(0.06, 0), CACTUS.flowers[0], { p: [-1.45, 0.6, 1.3] }),
    // A little chimney on the roof.
    part(cylinder(0.07, 0.07, 0.26, 6), TRACK.metal, { p: [1, top + 0.1, -0.3] }),
    part(cone(0.13, 0.1, 6), TRACK.metalDark, { p: [1, top + 0.28, -0.3] }),
  ];
  // A wheel on each side, with a pale hub cap.
  for (const end of [-1, 1]) {
    parts.push(
      part(cylinder(0.36, 0.36, 0.18, 12), TRACK.rubber, { r: [QUARTER, 0, 0], p: [0.15, 0.36, end * (hw - 0.09)] }),
      part(cylinder(0.16, 0.16, 0.02, 8), CARAVAN.hub, { r: [QUARTER, 0, 0], p: [0.15, 0.36, end * (hw + 0.005)] }),
    );
  }
  return merge(parts);
}

// ---------------------------------------------------------------------------
// The big rocks
// ---------------------------------------------------------------------------

/**
 * The levels of a mesa, from under the ground to its flat top: how high each
 * is and how wide the mesa is there, for a mesa one across and one high.
 * Fallen rock lies in a skirt round its foot; above that the cliffs go nearly
 * straight up, stepping in at two ledges, under a cap of harder rock that
 * stands out a little.
 */
const MESA_LEVELS: readonly (readonly [height: number, wide: number])[] = [
  [-0.3, 1],
  [0, 1],
  [0.15, 0.8],
  [0.18, 0.76],
  [0.38, 0.75],
  [0.48, 0.74],
  [0.56, 0.74],
  [0.585, 0.7],
  [0.74, 0.69],
  [0.86, 0.67],
  [0.89, 0.71],
  [1, 0.7],
];

/** The rock of each layer of a mesa, from one level to the next, and of its flat top. A ledge is the top of the layer under it. */
const MESA_LAYERS: readonly string[] = [
  STRATA.rockDark,
  STRATA.rock,
  STRATA.rock,
  STRATA.rockDark,
  STRATA.rock,
  STRATA.pale,
  STRATA.pale,
  STRATA.rock,
  STRATA.rockDark,
  STRATA.rockDark,
  STRATA.rock,
  STRATA.rock,
];

/** How far out each of a mesa's twelve edges stands, as a share of how wide the mesa is at that level: no two neighbours alike. */
const MESA_EDGES = [1, 0.9, 0.96, 0.86, 0.93, 1, 0.88, 0.97, 0.9, 1, 0.87, 0.94] as const;

/**
 * A mesa: a table of the canyon's red rock in level layers, one of them pale,
 * with a flat top. One across and one high, to be made as wide and as tall
 * as each mesa of the island; it goes well down into the ground, for the
 * shore falls away under it. It keeps its own colours.
 */
export function buildMesa(): THREE.BufferGeometry {
  const sides = MESA_EDGES.length;
  const rings = MESA_LEVELS.map(([y, wide]) =>
    MESA_EDGES.map((edge, side): Vec3 => {
      const angle = (side / sides) * TURN;
      return [Math.cos(angle) * wide * edge, y, Math.sin(angle) * wide * edge];
    }),
  );
  const floors = MESA_LEVELS.slice(1).map(([y]) => y);
  return paintFaces(solid(stacked(rings)), rockAt(floors, MESA_LAYERS));
}

/** How far from the middle of the road each foot of the rock arch stands. */
const ARCH_FOOT_OUT = Math.hypot(ROCK_ARCH.feet[0].x - ROCK_ARCH.x, ROCK_ARCH.feet[0].z - ROCK_ARCH.z);

/**
 * A leg of the rock arch, level by level, from under the ground to where it
 * is lost in the span: how high the level is above the road, how far its
 * middle has leant in towards the road, and how far it reaches from that
 * middle across the road and along it. As high as a kart and its driver
 * reach it keeps inside the round that stops a kart; above that it leans in
 * over the verge, level on level, to carry the span.
 */
const ARCH_LEG: readonly (readonly [height: number, lean: number, across: number, along: number])[] = [
  [-0.7, 0, 1.58, 1.58],
  [0.9, 0, 1.55, 1.55],
  [1, 0, 1.38, 1.38],
  [2.6, 0, 1.34, 1.34],
  [3.7, 0.08, 1.62, 1.42],
  [4.8, 0.35, 1.95, 1.5],
  [6, 0.8, 2.3, 1.5],
  [6.8, 1.45, 2.75, 1.4],
  [7.3, 2.25, 3.25, 1.25],
  [7.9, 2.6, 3.3, 1],
];

/** How far out each of a leg's eight edges stands, as a share of its reach at that level. */
const ARCH_EDGES = [1, 0.88, 0.96, 0.86, 1, 0.9, 0.97, 0.87] as const;
/** How far round each level of a leg is turned from the one below. */
const ARCH_TWIST = 0.1;

/**
 * The span of the arch, level by level, from its flat underside to its
 * crown: how high the level is above the road, and half the span's length
 * across the road and half its thickness along it.
 */
const ARCH_SPAN: readonly (readonly [height: number, across: number, along: number])[] = [
  [ROCK_ARCH.height + 0.1, 9.9, 1.2],
  [8.4, 10.1, 1.45],
  [9.3, 9.6, 1.35],
  [10, 8.2, 0.95],
  [10.3, 5.5, 0.6],
];

/** The outline of the span seen from above, as shares of half its length and half its thickness: a long loaf with no two sides alike. */
const SPAN_OUTLINE: readonly (readonly [across: number, along: number])[] = [
  [1, 0],
  [0.93, 0.8],
  [0.55, 1],
  [0.15, 0.9],
  [-0.3, 1],
  [-0.7, 0.92],
  [-0.95, 0.75],
  [-1, 0],
  [-0.93, -0.85],
  [-0.6, -1],
  [-0.2, -0.88],
  [0.25, -1],
  [0.65, -0.9],
  [0.94, -0.78],
];

/** The heights above the road at which one layer of the arch's rock gives way to the next: the levels of its legs and its span. */
const ARCH_FLOORS = [1, 2.6, 3.7, 4.8, 6, 6.8, 7.3, 8.4, 9.3] as const;
/** The rock of each layer of the arch, from the ground up: red and dark by turns, with one pale layer under the span. */
const ARCH_LAYERS: readonly string[] = [
  STRATA.rockDark,
  STRATA.rock,
  STRATA.rockDark,
  STRATA.rock,
  STRATA.rockDark,
  STRATA.rock,
  STRATA.pale,
  STRATA.rock,
  STRATA.rockDark,
  STRATA.rock,
];

/**
 * The rock arch over the road at the mouth of the canyon, in level layers of
 * the banks' own rock. It stands where the road passes under its middle, the
 * road running along z and a foot out to either side along x: the first foot
 * of the island's arch on +x. Its feet go into the ground, which is higher
 * under one than under the other. It keeps its own colours.
 */
export function buildRockArch(): THREE.BufferGeometry {
  const triangles: Triangle[] = [];
  const sides = ARCH_EDGES.length;
  for (const side of [1, -1]) {
    // The two legs are the same rock, turned differently, so they are not a pair.
    const turn = side > 0 ? 0 : 3;
    const rings = ARCH_LEG.map(([y, lean, across, along], level) =>
      ARCH_EDGES.map((_, corner): Vec3 => {
        const angle = (corner / sides) * TURN + level * ARCH_TWIST;
        const edge = ARCH_EDGES[(corner + turn) % sides];
        return [side * (ARCH_FOOT_OUT - lean) + Math.cos(angle) * across * edge, y, Math.sin(angle) * along * edge];
      }),
    );
    triangles.push(...stacked(rings));
  }
  const span = ARCH_SPAN.map(([y, across, along]) => SPAN_OUTLINE.map(([x, z]): Vec3 => [x * across, y, z * along]));
  triangles.push(...stacked(span, true));
  return paintFaces(solid(triangles), rockAt(ARCH_FLOORS, ARCH_LAYERS));
}

// ---------------------------------------------------------------------------
// The kits' den
// ---------------------------------------------------------------------------

/** The kits' den: how far its patch of sand reaches, and how wide and how high the mound in the middle of it is. */
export const DEN_SIZE = { reach: 1.66, mound: 0.5, top: 0.6 } as const;

/**
 * The kits' den: a low patch of pale sand for the kits to curl up on, and in
 * the middle of it a mound with a dark burrow in its side, under a little
 * hood. The burrow looks out along +z.
 */
export function buildKitDen(): THREE.BufferGeometry {
  const { reach, mound, top } = DEN_SIZE;
  const hood = { wide: 0.26, front: 0.52, long: 0.4 };
  const mouth = { wide: 0.19, foot: 0.09, steps: 6 };
  const hole: Triangle[] = [];
  const rim = (step: number): Vec3 => {
    const angle = (step / mouth.steps) * Math.PI;
    return [Math.cos(angle) * mouth.wide, mouth.foot + Math.sin(angle) * mouth.wide, hood.front + PROUD];
  };
  for (let step = 0; step < mouth.steps; step++) hole.push([[0, mouth.foot, hood.front + PROUD], rim(step), rim(step + 1)]);
  return merge([
    // The patch of sand: its edge goes into the ground, and it is nearly flat where the kits sit.
    paint(
      turned(
        [
          [reach, -0.14],
          [1.5, 0.03],
          [1, 0.08],
          [0.5, 0.1],
          [0, 0.1],
        ],
        18,
      ),
      DEN.sand,
    ),
    paint(
      turned(
        [
          [mound, 0.04],
          [0.46, 0.22],
          [0.34, 0.42],
          [0.18, 0.55],
          [0, top],
        ],
        10,
      ),
      DEN.mound,
    ),
    // The hood over the burrow: a short tunnel coming out of the side of the mound.
    part(cylinder(hood.wide, hood.wide, hood.long, 8), DEN.mound, { r: [QUARTER, 0, 0], p: [0, mouth.foot, hood.front - hood.long / 2] }),
    paint(solid(hole), DEN.burrow),
  ]);
}
