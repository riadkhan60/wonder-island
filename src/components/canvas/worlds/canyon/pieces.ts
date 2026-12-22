/**
 * The pieces of Turbo Canyon's driving games, each built once and painted:
 * the rows of number gates over the circuit (a frame of two masts and a
 * beam, soft posts that hang from it, and a board for each gate), the
 * skittles, the parcel that rides on Milo's kart, the numbers on the signs of
 * the car park and on the floors of its bays, the boards behind the landing
 * pads and the arrow that shows the way. A piece that carries a number comes in three looks: plain, faded
 * to grey once it has been tried, and lit up in gold to help.
 */
import * as THREE from "three";
import { CANYON_JUMP, CANYON_PARK, CANYON_ROADS, GATE_MAST_RADIUS } from "@/game/logic/canyonDriving";
import { GATES } from "@/game/logic/sumGates";
import { GATE_OFFSETS, GATE_ROWS, roadSpot } from "@/game/world/canyon/circuit";
import { JUMP_STRIP } from "@/game/world/canyon/sites";
import { at, ball, box, cylinder, dome, merge, paint, paintFaces, part, rod, softBox, turned, type Vec3 } from "../../lib/geometry";
import { BAY_BOARD } from "./furniture";
import { PROUD, type SignSize, turnedBy, upright } from "./landmarks";
import { solid } from "./models";
import { flatGlyph } from "../../minigames/glyphs";
import { GAME_PIECES, ROAD, TRACK } from "./palette";
import { PAINT_LIFT, PAINT_TOP, ROAD_LIFT } from "./roads";

// ---------------------------------------------------------------------------
// Numbers and their looks
// ---------------------------------------------------------------------------

/** How a number looks: plain, already tried, or lit up as the one to choose. */
export type PieceLook = "plain" | "tried" | "glow";
export const PIECE_LOOKS: readonly PieceLook[] = ["plain", "tried", "glow"];

/** The board and the ink of a number in each look: dark on pale, grey on grey, and dark on gold. */
export const LOOK_PAINT: Readonly<Record<PieceLook, { readonly board: string; readonly ink: string }>> = {
  plain: { board: GAME_PIECES.board, ink: GAME_PIECES.ink },
  tried: { board: GAME_PIECES.triedBoard, ink: GAME_PIECES.triedInk },
  glow: { board: GAME_PIECES.litBoard, ink: GAME_PIECES.ink },
};

/** A flat oblong that stands upright and looks out along +z, its middle at the origin. */
function panel(width: number, height: number): THREE.BufferGeometry {
  const w = width / 2;
  const h = height / 2;
  return solid([
    [
      [-w, -h, 0],
      [w, -h, 0],
      [w, h, 0],
    ],
    [
      [-w, -h, 0],
      [w, h, 0],
      [-w, h, 0],
    ],
  ]);
}

/** How big a number board is: its panel, how thick it is, and how wide the rim round the panel is. */
interface BoardSize {
  readonly width: number;
  readonly height: number;
  readonly thick: number;
  readonly rim: number;
}

/**
 * A board with a number on it, its middle at the origin: a panel in the
 * look's colour inside a rim, and the number standing just proud of the panel
 * on its face towards +z and, if it is written on both, towards -z as well.
 */
function numberBoard(text: string, look: PieceLook, size: BoardSize, sign: SignSize, rim: string, faces: 1 | 2): THREE.BufferGeometry {
  const { board, ink } = LOOK_PAINT[look];
  const skin = 0.01;
  const face = size.thick / 2 + skin + PROUD;
  const parts = [
    part(box(size.width + 2 * size.rim, size.height + 2 * size.rim, size.thick), rim),
    part(box(size.width, size.height, size.thick + 2 * skin), board),
    part(upright(text, sign), ink, { p: [0, 0, face] }),
  ];
  if (faces === 2) parts.push(part(turnedBy(upright(text, sign), Math.PI), ink, { p: [0, 0, -face] }));
  return merge(parts);
}

// ---------------------------------------------------------------------------
// The number gates
// ---------------------------------------------------------------------------

/** The numbers on the gates, read from a kart coming up to them. */
export const GATE_NUMBER: SignSize = { size: 0.7, weight: 0.08 };

/** A gate's board: its panel, how high its middle hangs over the road, how thick it is and how wide its rim. */
export const GATE_BOARD = { width: 1.7, height: 1.1, middle: 3.65, thick: 0.1, rim: 0.08 } as const;

/** The frame of a row: how thick its masts are, and how high the middle of its beam is, how tall and how deep the beam is. */
export const GATE_FRAME = { mast: GATE_MAST_RADIUS, beam: 4.5, beamHigh: 0.3, beamDeep: 0.3 } as const;

/** Where a gate's middle is across its row, from the middle of the road: a kart's left is +x, so a gate to the right is at -x. */
export function gateMiddle(gate: number): number {
  return -GATE_OFFSETS[gate];
}

/** The edges of the gates across a row, from -x to +x: where a kart stops counting for one gate and starts counting for the next. */
const GATE_EDGES: readonly number[] = [...new Set(GATE_OFFSETS.flatMap((_, gate) => [gateMiddle(gate) - GATES.reach, gateMiddle(gate) + GATES.reach]).map((x) => Math.round(x * 1e6) / 1e6))].sort((a, b) => a - b);

/** The two masts that hold up a row, on its two outer edges. */
export const GATE_MASTS: readonly number[] = [GATE_EDGES[0], GATE_EDGES[GATE_EDGES.length - 1]];

/** The soft posts between the gates: where they hang, how thick they are, and how high their tops (under the beam) and their feet are. */
export const GATE_POSTS = {
  at: GATE_EDGES.slice(1, -1) as readonly number[],
  radius: 0.2,
  top: GATE_FRAME.beam - GATE_FRAME.beamHigh / 2,
  foot: 0.22,
} as const;

/** Where a row of gates stands: on the middle of the road at the row, turned the way the karts drive through it. */
export function gateRowPlace(row: number): { x: number; y: number; z: number; yaw: number } {
  const spot = roadSpot(GATE_ROWS[row], 0);
  return { ...spot, y: CANYON_ROADS.support(spot.x, spot.z) };
}

/** Bands of paint up a round upright piece: `bands` of them from `from` to `to`, by turns in the first colour and the second. */
function bandedRound(radius: number, from: number, to: number, bands: number, x: number, first: string, second: string): THREE.BufferGeometry[] {
  const band = (to - from) / bands;
  return Array.from({ length: bands }, (_, k) => part(cylinder(radius, radius, band, 8, true), k % 2 ? second : first, { p: [x, from + (k + 0.5) * band, 0] }));
}

/**
 * The frame of a row of gates, standing on the middle of the road and
 * looking along the way the karts drive: two masts in violet and cream bands
 * at the outer edges of the row, a violet beam across from one to the other,
 * a hinge under the beam for each post, and two straps for each board.
 */
export function buildGateFrame(): THREE.BufferGeometry {
  const { mast, beam, beamHigh, beamDeep } = GATE_FRAME;
  const top = beam + beamHigh / 2;
  const under = beam - beamHigh / 2;
  const span = Math.max(...GATE_MASTS);
  const parts: THREE.BufferGeometry[] = [part(softBox(2 * span, beamHigh, beamDeep, 0.06, 1), GAME_PIECES.gate, { p: [0, beam, 0] })];
  for (const x of GATE_MASTS) {
    parts.push(...bandedRound(mast, -0.4, top, 7, x, GAME_PIECES.gate, GAME_PIECES.gateBand), part(ball(mast * 1.25, 1), GAME_PIECES.gate, { p: [x, top + mast, 0] }));
  }
  for (const x of GATE_POSTS.at) parts.push(part(box(0.16, 0.1, 0.16), TRACK.metalDark, { p: [x, under - 0.05, 0] }));
  const rimTop = GATE_BOARD.middle + GATE_BOARD.height / 2 + GATE_BOARD.rim;
  for (let gate = 0; gate < GATE_OFFSETS.length; gate++) {
    for (const side of [-1, 1]) parts.push(part(box(0.06, under - rimTop, 0.04), TRACK.metalDark, { p: [gateMiddle(gate) + side * 0.55, (under + rimTop) / 2, 0] }));
  }
  return merge(parts);
}

/**
 * A soft post that hangs from its hinge under the beam, its top at the
 * origin: a padded round in violet and cream bands with a rounded foot, clear
 * of the road so that it can swing out of a kart's way.
 */
export function buildGatePost(): THREE.BufferGeometry {
  const { radius, top, foot } = GATE_POSTS;
  const length = top - foot;
  return merge([
    ...bandedRound(radius, -(length - radius), 0, 7, 0, GAME_PIECES.gate, GAME_PIECES.gateBand),
    part(dome(radius, 8, 3), GAME_PIECES.gate, { r: [Math.PI, 0, 0], p: [0, -(length - radius), 0] }),
  ]);
}

/** A gate's board, its middle at the origin, its number written on both faces. */
export function buildGateBoard(text: string, look: PieceLook): THREE.BufferGeometry {
  return numberBoard(text, look, GATE_BOARD, GATE_NUMBER, GAME_PIECES.boardRim, 2);
}

// ---------------------------------------------------------------------------
// The skittles
// ---------------------------------------------------------------------------

/** A skittle: how tall it is, and how high its narrowest neck and the widest of its head are. */
export const SKITTLE = { height: 1.05, neckAt: 0.7, headAt: 0.87 } as const;

/** The outline of a skittle from its foot to its top, as [how wide, how high]. */
export const SKITTLE_OUTLINE: readonly (readonly [number, number])[] = [
  [0, 0],
  [0.17, 0],
  [0.25, 0.08],
  [0.28, 0.22],
  [0.25, 0.4],
  [0.17, 0.56],
  [0.115, SKITTLE.neckAt],
  [0.16, SKITTLE.headAt],
  [0.12, 1],
  [0, SKITTLE.height],
];

/** The two red bands round a skittle's neck, from and to these heights. */
const SKITTLE_BANDS: readonly (readonly [number, number])[] = [
  [0.6, 0.645],
  [0.735, 0.78],
];

/** How wide the outline of a skittle is at a height. */
function skittleWidth(y: number): number {
  for (let i = 1; i < SKITTLE_OUTLINE.length; i++) {
    const [r0, y0] = SKITTLE_OUTLINE[i - 1];
    const [r1, y1] = SKITTLE_OUTLINE[i];
    if (y <= y1 && y1 > y0) return r0 + ((r1 - r0) * (y - y0)) / (y1 - y0);
  }
  return 0;
}

/** A big white skittle with two red bands round its neck, standing on a flat round foot at the origin. */
export function buildSkittle(): THREE.BufferGeometry {
  // Cut the outline where the bands begin and end, then turn each piece in its own paint.
  const cuts = SKITTLE_BANDS.flat();
  const points = [...SKITTLE_OUTLINE, ...cuts.map((y) => [skittleWidth(y), y] as const)].sort((a, b) => a[1] - b[1] || a[0] - b[0]);
  const pieces: { red: boolean; outline: (readonly [number, number])[] }[] = [];
  for (const point of points) {
    const red = SKITTLE_BANDS.some(([from, to]) => point[1] > from && point[1] <= to);
    const last = pieces[pieces.length - 1];
    if (last && last.red === red) last.outline.push(point);
    else pieces.push({ red, outline: last ? [last.outline[last.outline.length - 1], point] : [point] });
  }
  return merge(pieces.map(({ red, outline }) => paint(turned(outline, 10), red ? GAME_PIECES.skittleBand : GAME_PIECES.skittle)));
}

// ---------------------------------------------------------------------------
// The parcel
// ---------------------------------------------------------------------------

/** A parcel: how wide, high and deep its box of paper is. */
export const PARCEL = { width: 0.26, height: 0.16, depth: 0.15 } as const;

/** Where the foot of a parcel rides on a kart: on the top of the engine, behind the seat. */
export const PARCEL_ON_KART: Vec3 = [-0.06, 0.35, -0.715];

/**
 * A parcel, the middle of its foot at the origin: a box of brown paper with
 * darker folds at its ends, tied with red string once round each way and in
 * a bow on top, and a label on its back, towards the camera behind the kart,
 * with a stamp and two lines of address. No house's letter is on it: when a
 * game asks a child which house it goes to, the parcel does not say.
 */
export function buildParcel(): THREE.BufferGeometry {
  const { width, height, depth } = PARCEL;
  const wrap = 0.006;
  const string = GAME_PIECES.string;
  const back = -depth / 2;
  const label = { x: 0.065, y: height / 2, width: 0.09, height: 0.065 };
  const facingBack = (geometry: THREE.BufferGeometry, color: string, x: number, y: number, lift: number) => part(geometry, color, { r: [0, Math.PI, 0], p: [x, y, back - lift] });
  return merge([
    paintFaces(at(box(width, height, depth), { p: [0, height / 2, 0] }), (middle) => (Math.abs(middle.x) > width / 2 - 1e-4 ? GAME_PIECES.paperDark : GAME_PIECES.paper)),
    part(box(width + 2 * wrap, height + wrap, 0.022), string, { p: [0, (height + wrap) / 2, 0] }),
    part(box(0.022, height + wrap, depth + 2 * wrap), string, { p: [0, (height + wrap) / 2, 0] }),
    ...[-1, 1].map((side) => part(ball(1, 1), string, { s: [0.045, 0.028, 0.02], r: [0, 0, side * 0.5], p: [side * 0.04, height + 0.035, 0] })),
    part(ball(0.022, 1), string, { p: [0, height + wrap + 0.012, 0] }),
    facingBack(panel(label.width, label.height), TRACK.white, label.x, label.y, 0.003),
    // Seen from behind, a viewer's right is -x: the stamp goes in the label's top right corner, the address under it.
    facingBack(panel(0.024, 0.028), TRACK.boardRim, label.x - label.width / 2 + 0.02, label.y + label.height / 2 - 0.02, 0.005),
    ...[-0.012, -0.026].map((dy) => facingBack(panel(0.06, 0.007), GAME_PIECES.ink, label.x + 0.008, label.y + dy, 0.005)),
  ]);
}

// ---------------------------------------------------------------------------
// The numbers on the bays' signs
// ---------------------------------------------------------------------------

/** The numbers on the signs of the car park. */
export const BAY_NUMBER: SignSize = { size: 0.6, weight: 0.065 };

/** A bay's number, laid over the face of its sign's board in the sign's own frame: a plate in the look's colour, and the number on it. */
export function buildBayNumber(text: string, look: PieceLook): THREE.BufferGeometry {
  const { width, height, middle, face } = BAY_BOARD;
  const { board, ink } = LOOK_PAINT[look];
  const lift = 0.004;
  return merge([part(panel(width, height), board, { p: [0, middle, face + lift] }), part(upright(text, BAY_NUMBER), ink, { p: [0, middle, face + lift + PROUD] })]);
}

// ---------------------------------------------------------------------------
// The numbers painted on the floors of the bays
// ---------------------------------------------------------------------------

/** The number painted on the floor of a bay: big enough to read from high over the apron. */
export const BAY_FLOOR_NUMBER: SignSize = { size: 1.4, weight: 0.12 };

/** The patch of paint each one is on: how far it reaches across the bay, and along it. */
export const BAY_FLOOR = { width: 2.8, length: 2.1 } as const;

/** How far the patch lies over the road's own paint, and the number over the patch: just enough never to flicker against it. */
const FLOOR_LIFT = 0.003;
const FLOOR_INK = 0.004;
/** How high each patch lies over the ground a kart stands on: over the tarmac and the car park's paint. */
export const BAY_FLOOR_RISE = ROAD_LIFT + PAINT_LIFT + FLOOR_LIFT;

/** Where the number on the floor of a bay lies: in the middle of the bay, over the car park's paint, turned so that a driver coming in reads it with its top further in. */
export function bayFloorSpot(bay: number): { x: number; y: number; z: number; yaw: number } {
  const { x, z, yaw } = CANYON_PARK.bays[bay];
  return { x, y: PAINT_TOP + FLOOR_LIFT, z, yaw: yaw - Math.PI };
}

/** A bay's number painted on its floor, its middle at the origin: a patch in the look's colour, and the number on it, its top towards -z. */
export function buildBayFloorNumber(text: string, look: PieceLook): THREE.BufferGeometry {
  const { board, ink } = LOOK_PAINT[look];
  const w = BAY_FLOOR.width / 2;
  const l = BAY_FLOOR.length / 2;
  const patch = solid([
    [
      [-w, 0, -l],
      [-w, 0, l],
      [w, 0, l],
    ],
    [
      [-w, 0, -l],
      [w, 0, l],
      [w, 0, -l],
    ],
  ]);
  return merge([part(patch, board), part(flatGlyph(text, BAY_FLOOR_NUMBER.size, BAY_FLOOR_NUMBER.weight), ink, { p: [0, FLOOR_INK, 0] })]);
}

// ---------------------------------------------------------------------------
// The boards behind the landing pads
// ---------------------------------------------------------------------------

/** The numbers on the boards behind the pads. */
export const PAD_NUMBER: SignSize = { size: 0.55, weight: 0.065 };

/**
 * A pad's board: its panel, how high its middle stands, how thick it is and
 * how wide its rim; how far behind the strip its post stands, and how thick
 * the post is.
 */
export const PAD_BOARD = { width: 1.3, height: 0.95, middle: 1.5, thick: 0.08, rim: 0.08, behind: 0.7, post: 0.06 } as const;

/** Where the board of a pad (counted from nought, the nearest the ramp) stands: just off the north side of the strip, behind the pad's middle, facing across the strip. */
export function padBoardSpot(pad: number): { x: number; y: number; z: number; yaw: number } {
  const x = CANYON_JUMP.pads[pad];
  const z = JUMP_STRIP.z - JUMP_STRIP.halfWidth - PAD_BOARD.behind;
  return { x, y: CANYON_ROADS.ground(x, z), z, yaw: 0 };
}

/** The board behind a pad, the foot of its post at the origin: a number on a pale board, rimmed in the pad's own colour, held up on a post behind it. */
export function buildPadBoard(text: string, pad: number, look: PieceLook): THREE.BufferGeometry {
  const { middle, post, thick } = PAD_BOARD;
  const behind = -(thick / 2 + post);
  return merge([paint(rod([0, -0.4, behind], [0, middle, behind], post, 6), TRACK.metal), at(numberBoard(text, look, PAD_BOARD, PAD_NUMBER, ROAD.pads[pad], 1), { p: [0, middle, 0] })]);
}
