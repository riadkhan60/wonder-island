/**
 * The toys of the mini-games as painted geometries: berries and baskets for
 * Olive's colour game, chunky blocks and a puzzle board for Bruno's shapes,
 * plates of berries and number tiles for Finn's counting game, fish and
 * buckets for Wally's size game, shells and driftwood boards for Coral's
 * patterns, leaves of coconuts for Mango's sums, eleven things and their
 * letter cards for Sadie's first letters, and numbered pumpkins and the rows
 * they are missing from for Rosie's numbers. The toys of Dino Valley's four
 * games are built in `valleyPieces.ts`, those of Sunny Savanna's in
 * `savannaPieces.ts`, those of Jungle Falls' in `junglePieces.ts`, those of
 * Stardust Moon's in `moonPieces.ts`, and those of Sparkle Reef's in
 * `reefPieces.ts`. Every piece rests on y = 0.
 */
import * as THREE from "three";
import {
  PATTERN_PLACES,
  SEQUENCE_PLACES,
  SHADOW_TURNED,
  TRAY_HOLES,
  eggLook,
  patternPlaceX,
  sequenceGap,
  sequencePlaceX,
  stageShape,
  targetFocusX,
} from "@/game/logic/minigames";
import { SHELL_KINDS, type ShellKind } from "@/game/world/beach/shells";
// Only the games played on a mat have pieces: the action games of Breezy Peaks are played out in the world.
import type { MatPuzzleId } from "@/game/world/types";
import {
  at,
  ball,
  circleShape,
  cone,
  cylinder,
  disc,
  extrude,
  heartShape,
  insideOut,
  merge,
  paint,
  paintGradient,
  part,
  rod,
  softBox,
  squareShape,
  starShape,
  torus,
  triangleShape,
} from "../lib/geometry";
import {
  GAME_COLORS,
  GAME_DINOS,
  GAME_EGGS,
  GAME_JUNGLE,
  GAME_MIXES,
  GAME_MOON,
  GAME_NUMBERS,
  GAME_SAVANNA,
  GAME_SHAPES,
  GAME_SHELLS,
  GAME_SIZES,
  GAME_TOYS,
  MILO,
  WOOD,
} from "../lib/palette";
import { pumpkinBody, pumpkinTopAt, type PumpkinShape } from "../lib/pumpkin";
import { shellGeometry } from "../lib/shells";
import { canWrite, flatGlyph } from "./glyphs";
import {
  CARD_REST,
  CLOCK_REST,
  STAGE_REST,
  WEATHER_REST,
  clockGeometry,
  growingRowGeometry,
  hourTokenGeometry,
  oppositeCardGeometry,
  oppositePictureGeometry,
  stageGeometry,
  weatherCardGeometry,
  weatherColor,
  weatherRestX,
  weatherThingGeometry,
} from "./junglePieces";
import {
  ARROW_REST,
  PHASE_REST,
  SMALL_LETTER_REST,
  STAR_CARD_REST,
  arrowTokenGeometry,
  capitalCardGeometry,
  moonGeometry,
  moonRowGeometry,
  smallLetterGeometry,
  starCardGeometry,
  teenTileGeometry,
  wayCardGeometry,
} from "./moonPieces";
import { basketMark, berryMark } from "./colourMarks";
import { PANEL_TOP, PLATE_SPOT, ROW_HEIGHT, TILE_HEIGHT, cached, openPlace, shade, tile } from "./pieceKit";
import {
  PAIR_TILE_COLOR,
  PEARL_TRAY_REST,
  ROSETTE_COLOR,
  ROSETTE_REST,
  floatColor,
  floatPlaceGeometry,
  floatRest,
  floatThingGeometry,
  heapTrayGeometry,
  heapTrayRest,
  moreColor,
  moreSignGeometry,
  pairTileGeometry,
  pearlTrayGeometry,
  raceCardGeometry,
  rosetteGeometry,
} from "./reefPieces";
import {
  PLATE_REST_Y,
  SOLID_SPOT,
  TRACK_REST,
  acaciaGeometry,
  giraffePieceGeometry,
  giraffeRestX,
  melonPlateGeometry,
  melonTrayGeometry,
  solidBlockGeometry,
  solidColor,
  solidThingGeometry,
  trackAnimalGeometry,
  trackBoardGeometry,
  trackColor,
} from "./savannaPieces";
import { thingGeometry } from "./things";
import {
  EGG_TOP_REST,
  PALETTE_REST,
  SHADOW_BOARD_HEIGHT,
  branchGeometry,
  dinoPieceGeometry,
  dinoShadowGeometry,
  eggBottomGeometry,
  eggTopGeometry,
  paintPotGeometry,
  paletteGeometry,
} from "./valleyPieces";

function isShell(kind: string): kind is ShellKind {
  return (SHELL_KINDS as readonly string[]).includes(kind);
}

/** The colour that stands for a kind of piece: its basket, its block, its number tile, its sparkles. */
export function kindColor(kind: string): string {
  if (isShell(kind)) return GAME_SHELLS[kind].main;
  return GAME_COLORS[kind] ?? GAME_SHAPES[kind] ?? GAME_NUMBERS[kind] ?? GAME_SIZES[kind] ?? "#ffffff";
}

// ---------------------------------------------------------------------------
// Colour game
// ---------------------------------------------------------------------------

export const BERRY_RADIUS = 0.4;

export function berryGeometry(kind: string): THREE.BufferGeometry {
  return cached(`berry-${kind}`, () => {
    const color = kindColor(kind);
    return merge([
      paintGradient(at(ball(BERRY_RADIUS, 2), { p: [0, 0.38, 0], s: [1, 0.95, 1] }), shade(color, -0.22), shade(color, 0.12)),
      // A glossy shine and a leafy top.
      part(ball(0.09, 1), shade(color, 0.7), { p: [-0.15, 0.58, 0.22], s: [1, 0.7, 0.5] }),
      part(cone(0.045, 0.16, 6), "#7a9a45", { p: [0.01, 0.8, 0], r: [0, 0, -0.2] }),
      part(ball(0.13, 1), "#69c765", { p: [0.11, 0.765, 0.01], s: [1.25, 0.24, 0.7] }),
      part(ball(0.13, 1), "#57b85a", { p: [-0.1, 0.765, 0.03], r: [0, 0.7, 0], s: [1.25, 0.24, 0.7] }),
      ...berryMark(kind, BERRY_RADIUS, [0, 0.38, 0]),
    ]);
  });
}

export const BASKET_HEIGHT = 0.6;
/** Where berries come to rest inside a basket. */
export const BASKET_FLOOR = 0.1;

export function basketGeometry(kind: string): THREE.BufferGeometry {
  return cached(`basket-${kind}`, () => {
    const color = kindColor(kind);
    const inner = shade(color, -0.3);
    return merge([
      paintGradient(at(cylinder(0.74, 0.56, BASKET_HEIGHT, 18, true), { p: [0, BASKET_HEIGHT / 2, 0] }), shade(color, -0.12), shade(color, 0.1)),
      paint(insideOut(at(cylinder(0.7, 0.53, BASKET_HEIGHT - 0.06, 18, true), { p: [0, BASKET_HEIGHT / 2 + 0.03, 0] })), inner),
      part(disc(0.53, 18), shade(color, -0.36), { p: [0, 0.06, 0] }),
      // Woven bands, a chunky rim and a handle.
      part(torus(0.615, 0.03, 20, 4), shade(color, 0.16), { p: [0, 0.2, 0], r: [Math.PI / 2, 0, 0] }),
      part(torus(0.675, 0.03, 20, 4), shade(color, 0.16), { p: [0, 0.4, 0], r: [Math.PI / 2, 0, 0] }),
      part(torus(0.73, 0.075, 20, 6), shade(color, 0.42), { p: [0, BASKET_HEIGHT, 0], r: [Math.PI / 2, 0, 0] }),
      part(torus(0.62, 0.05, 16, 5, Math.PI), shade(color, 0.42), { p: [0, BASKET_HEIGHT, 0], s: [1, 0.85, 1] }),
      ...basketMark(kind, { height: BASKET_HEIGHT, outerTop: 0.74, outerFoot: 0.56, innerTop: 0.7, innerFoot: 0.53, rim: 0.73 }),
    ]);
  });
}

// ---------------------------------------------------------------------------
// Shape game
// ---------------------------------------------------------------------------

function outline(kind: string, grow = 1): THREE.Shape {
  switch (kind) {
    case "circle":
      return circleShape(0.46 * grow);
    case "square":
      return squareShape(0.42 * grow, 0.1);
    case "triangle":
      return triangleShape(0.58 * grow);
    case "star":
      return starShape(0.58 * grow, 0.31 * grow);
    case "heart":
      return heartShape(0.4 * grow);
    default:
      return circleShape(0.46 * grow);
  }
}

/** Triangles, stars and hearts are not centred on their bounding box; this evens them out. */
function centreOnGround(geometry: THREE.BufferGeometry): THREE.BufferGeometry {
  geometry.computeBoundingBox();
  const boxed = geometry.boundingBox!;
  geometry.translate(-(boxed.min.x + boxed.max.x) / 2, -boxed.min.y, -(boxed.min.z + boxed.max.z) / 2);
  return geometry;
}

export const BLOCK_THICKNESS = 0.4;

export function blockGeometry(kind: string): THREE.BufferGeometry {
  return cached(`block-${kind}`, () => {
    const color = kindColor(kind);
    // Lay the shape flat, with its top edge pointing away from the camera.
    const solid = centreOnGround(at(extrude(outline(kind), BLOCK_THICKNESS - 0.14, 0.07, 10), { r: [-Math.PI / 2, 0, 0] }));
    return merge([paintGradient(solid, shade(color, -0.25), shade(color, 0.1))]);
  });
}

export const BOARD_HEIGHT = 0.24;

export function holeGeometry(kind: string): THREE.BufferGeometry {
  return cached(`hole-${kind}`, () => {
    const inset = centreOnGround(at(extrude(outline(kind, 1.13), 0.02, 0, 10), { r: [-Math.PI / 2, 0, 0] }));
    inset.translate(0, BOARD_HEIGHT - 0.005, 0);
    return merge([
      paintGradient(at(softBox(1.56, BOARD_HEIGHT, 1.56, 0.09, 2), { p: [0, BOARD_HEIGHT / 2, 0] }), WOOD.plankDark, WOOD.plank),
      paint(inset, "#8a623f"),
    ]);
  });
}

// ---------------------------------------------------------------------------
// Counting game
// ---------------------------------------------------------------------------

export const PLATE_RADIUS = 0.56;
const DISH_TOP = 0.1;
const PIP_RADIUS = 0.13;

/** Where the berries lie on a plate, the way the spots lie on a dice. */
const PIPS: Record<string, readonly (readonly [number, number])[]> = {
  "1": [[0, 0]],
  "2": [
    [-0.17, 0],
    [0.17, 0],
  ],
  "3": [
    [0, -0.19],
    [-0.18, 0.12],
    [0.18, 0.12],
  ],
  "4": [
    [-0.17, -0.17],
    [0.17, -0.17],
    [-0.17, 0.17],
    [0.17, 0.17],
  ],
  "5": [
    [-0.21, -0.21],
    [0.21, -0.21],
    [0, 0],
    [-0.21, 0.21],
    [0.21, 0.21],
  ],
};

/** A plate with one to five berries on it. Every plate looks the same but for the number of berries. */
export function plateGeometry(kind: string): THREE.BufferGeometry {
  return cached(`plate-${kind}`, () => {
    const toys = GAME_TOYS;
    const berries = (PIPS[kind] ?? PIPS["1"]).flatMap(([x, z]) => [
      paintGradient(
        at(ball(PIP_RADIUS, 2), { p: [x, DISH_TOP + 0.11, z], s: [1, 0.92, 1] }),
        shade(toys.berry, -0.2),
        shade(toys.berry, 0.1),
      ),
      part(ball(0.03, 1), shade(toys.berry, 0.7), { p: [x - 0.05, DISH_TOP + 0.17, z + 0.06], s: [1, 0.7, 0.6] }),
      part(ball(0.05, 1), toys.berryLeaf, { p: [x + 0.01, DISH_TOP + 0.225, z], s: [1.3, 0.3, 0.9] }),
    ]);
    return merge([
      paintGradient(at(cylinder(PLATE_RADIUS, 0.44, 0.09, 22), { p: [0, 0.045, 0] }), shade(toys.plateRim, -0.15), toys.plateRim),
      part(cylinder(0.47, 0.47, 0.012, 22), toys.plate, { p: [0, DISH_TOP - 0.006, 0] }),
      part(torus(PLATE_RADIUS - 0.03, 0.04, 22, 5), shade(toys.plateRim, 0.25), { p: [0, 0.09, 0], r: [Math.PI / 2, 0, 0] }),
      ...berries,
    ]);
  });
}

/** A plate shrinks to fit the spot on its number tile. */
const PLATE_REST_SCALE = 0.5;

/** A tile with a big numeral on the left and a spot for the matching plate on the right. */
export function numberTileGeometry(kind: string): THREE.BufferGeometry {
  return cached(`number-${kind}`, () => tile(kindColor(kind), kind));
}

// ---------------------------------------------------------------------------
// Size game
// ---------------------------------------------------------------------------

const FISH_LENGTH: Record<string, number> = { small: 0.55, medium: 0.8, big: 1.1 };
/** How long, and how thick, the model fish is before it is scaled to size. */
const FISH_MODEL_LENGTH = 0.94;
const FISH_MODEL_THICKNESS = 0.24;

const fishLength = (kind: string) => FISH_LENGTH[kind] ?? FISH_LENGTH.medium;
const fishScale = (kind: string) => fishLength(kind) / FISH_MODEL_LENGTH;

/** A fish lying on its side, nose to the right. Every fish looks the same but for its size. */
export function fishGeometry(kind: string): THREE.BufferGeometry {
  return cached(`fish-${kind}`, () => {
    const toys = GAME_TOYS;
    // Modelled swimming upright towards +x, so the belly can be painted paler than the back...
    const upright = [
      paintGradient(at(ball(0.5, 2), { p: [0.12, 0, 0], s: [0.68, 0.42, FISH_MODEL_THICKNESS] }), toys.fishBelly, toys.fish),
      part(cone(0.22, 0.3, 4), toys.fishFin, { p: [-0.33, 0, 0], r: [0, 0, -Math.PI / 2], s: [1, 1, 0.25] }),
      part(cone(0.12, 0.16, 4), toys.fishFin, { p: [0.08, 0.22, 0], r: [0, 0, 0.5], s: [1, 1, 0.25] }),
      part(ball(0.09, 1), toys.fishFin, { p: [0.06, -0.07, 0.105], r: [0, 0, -0.5], s: [1.2, 0.7, 0.3] }),
      part(ball(0.07, 1), "#ffffff", { p: [0.3, 0.05, 0.095], s: [1, 1, 0.5] }),
      part(ball(0.04, 1), MILO.eye, { p: [0.31, 0.05, 0.125], s: [1, 1, 0.5] }),
    ];
    // ...then laid on its side, so the whole fish shows from above.
    const size = fishScale(kind);
    return merge(
      upright.map((piece) =>
        at(at(piece, { p: [0.01, FISH_MODEL_THICKNESS / 2, 0], r: [-Math.PI / 2, 0, 0] }), { s: size }),
      ),
    );
  });
}

const BUCKET_SCALE: Record<string, number> = { small: 0.6, medium: 0.82, big: 1.08 };
const BUCKET_HEIGHT = 0.7;

const bucketScale = (kind: string) => BUCKET_SCALE[kind] ?? BUCKET_SCALE.medium;

/** A bucket of water. Every bucket looks the same but for its size. */
export function bucketGeometry(kind: string): THREE.BufferGeometry {
  return cached(`bucket-${kind}`, () => {
    const toys = GAME_TOYS;
    const parts = [
      paintGradient(
        at(cylinder(0.6, 0.46, BUCKET_HEIGHT, 20, true), { p: [0, BUCKET_HEIGHT / 2, 0] }),
        shade(toys.bucket, -0.14),
        toys.bucket,
      ),
      paint(
        insideOut(at(cylinder(0.565, 0.43, BUCKET_HEIGHT - 0.06, 20, true), { p: [0, BUCKET_HEIGHT / 2 + 0.03, 0] })),
        toys.bucketInside,
      ),
      part(disc(0.51, 20), toys.water, { p: [0, 0.42, 0] }),
      part(torus(0.535, 0.032, 20, 4), toys.bucketBand, { p: [0, BUCKET_HEIGHT / 2, 0], r: [Math.PI / 2, 0, 0] }),
      part(torus(0.6, 0.05, 20, 6), shade(toys.bucket, 0.35), { p: [0, BUCKET_HEIGHT, 0], r: [Math.PI / 2, 0, 0] }),
      // The handle, folded down at the back and out of the way.
      part(torus(0.6, 0.028, 16, 5, Math.PI), toys.bucketHandle, { p: [0, BUCKET_HEIGHT - 0.04, 0], r: [-1.25, 0, 0] }),
    ];
    return merge(parts.map((piece) => at(piece, { s: bucketScale(kind) })));
  });
}

// ---------------------------------------------------------------------------
// Pattern game
// ---------------------------------------------------------------------------

/** How big a loose shell is, and one that lies in a row. The model is one unit across. */
const LOOSE_SHELL = 0.92;
const ROW_SHELL = 0.37;

/** A shell to pick up. */
export function looseShellGeometry(kind: string): THREE.BufferGeometry {
  return cached(`shell-${kind}`, () => at(shellGeometry(isShell(kind) ? kind : "fan").clone(), { s: LOOSE_SHELL }));
}

/**
 * A board of driftwood with a row of shells on it. The last place is empty,
 * and a dotted ring shows that something is still to come there. The board
 * itself is plain, so its colour never gives the answer away.
 */
export function rowGeometry(shows: readonly string[]): THREE.BufferGeometry {
  return cached(`row-${shows.join("-")}`, () => {
    const toys = GAME_TOYS;
    const top = ROW_HEIGHT;
    const board = stageShape("patterns");
    const parts: THREE.BufferGeometry[] = [
      paintGradient(
        at(softBox(board.targetWidth, ROW_HEIGHT, board.targetDepth, 0.07, 2), { p: [0, ROW_HEIGHT / 2, 0] }),
        toys.boardEdge,
        toys.board,
      ),
    ];
    for (let place = 0; place < PATTERN_PLACES; place++) {
      const x = patternPlaceX(place);
      const kind = shows[place];
      if (kind !== undefined && isShell(kind)) {
        // Every shell lies in a shallow hollow of its own.
        parts.push(
          part(cylinder(0.185, 0.185, 0.01, 16), shade(toys.board, -0.1), { p: [x, top + 0.003, 0] }),
          at(shellGeometry(kind).clone(), { p: [x, top + 0.008, 0], s: ROW_SHELL }),
        );
        continue;
      }
      // The open place: a darker hollow inside a dotted white ring.
      parts.push(part(cylinder(0.19, 0.19, 0.012, 18), shade(toys.board, -0.3), { p: [x, top + 0.004, 0] }));
      const dots = 10;
      for (let i = 0; i < dots; i++) {
        const angle = (i / dots) * Math.PI * 2;
        parts.push(part(ball(0.03, 1), toys.gap, { p: [x + Math.cos(angle) * 0.19, top + 0.012, Math.sin(angle) * 0.19], s: [1, 0.5, 1] }));
      }
    }
    return merge(parts);
  });
}

// ---------------------------------------------------------------------------
// Adding game
// ---------------------------------------------------------------------------

const LEAF_TOP = 0.09;
/** Coconuts are as big as the berries on Finn's plates: easy to count one by one. */
const COCONUT_RADIUS = 0.135;
/** How far each pile lies from the middle of the leaf. */
const PILE_X = 0.43;

/** Where the coconuts of a pile lie, around the middle of the pile. */
const PILES: Record<string, readonly (readonly [number, number])[]> = {
  "1": [[0, 0]],
  "2": [
    [-0.125, 0.1],
    [0.125, -0.1],
  ],
  "3": [
    [0, -0.15],
    [-0.15, 0.11],
    [0.15, 0.11],
  ],
};

/** A broad leaf with a point at each end, 1.6 long. */
function leafShape(): THREE.Shape {
  const shape = new THREE.Shape();
  shape.moveTo(-0.8, 0);
  shape.bezierCurveTo(-0.55, 0.62, 0.5, 0.62, 0.8, 0);
  shape.bezierCurveTo(0.5, -0.62, -0.55, -0.62, -0.8, 0);
  return shape;
}

/** A coconut: brown, with the three dark dots every coconut has. */
function coconut(x: number, z: number): THREE.BufferGeometry[] {
  const toys = GAME_TOYS;
  const y = LEAF_TOP + COCONUT_RADIUS * 0.9;
  const dot = (dx: number, dz: number) =>
    part(ball(0.021, 0), shade(toys.coconut, -0.45), { p: [x + dx, y + COCONUT_RADIUS * 0.8, z + COCONUT_RADIUS * 0.52 + dz] });
  return [
    paintGradient(at(ball(COCONUT_RADIUS, 2), { p: [x, y, z], s: [1, 0.96, 1] }), toys.coconut, toys.coconutLight),
    dot(-0.038, 0.015),
    dot(0.038, 0.015),
    dot(0, -0.038),
  ];
}

/**
 * A leaf with two little piles of coconuts and a plus sign between them.
 * Every leaf looks the same but for how many coconuts lie in each pile.
 */
export function leafGeometry(left: string, right: string): THREE.BufferGeometry {
  return cached(`leaf-${left}-${right}`, () => {
    const toys = GAME_TOYS;
    const blade = at(at(extrude(leafShape(), 0.05, 0.02, 10), { r: [-Math.PI / 2, 0, 0] }), { p: [0, LEAF_TOP / 2, 0] });
    const pile = (count: string, side: number) =>
      (PILES[count] ?? PILES["1"]).flatMap(([x, z]) => coconut(side * PILE_X + x, z));
    return merge([
      paintGradient(blade, shade(toys.leaf, -0.22), toys.leaf),
      // The rib down the middle, and the stalk.
      part(rod([-0.76, 0, 0], [0.76, 0, 0], 0.022, 5), toys.leafVein, { p: [0, LEAF_TOP, 0], s: [1, 0.4, 1] }),
      part(rod([-0.78, 0, 0], [-0.9, 0, 0.03], 0.03, 5), toys.leafVein, { p: [0, LEAF_TOP / 2, 0] }),
      ...pile(left, -1),
      ...pile(right, 1),
      part(softBox(0.22, 0.05, 0.07, 0.02, 1), toys.plus, { p: [0, LEAF_TOP + 0.02, 0] }),
      part(softBox(0.07, 0.05, 0.22, 0.02, 1), toys.plus, { p: [0, LEAF_TOP + 0.02, 0] }),
    ]);
  });
}

/** A leaf shrinks to fit the spot on its number tile. */
const LEAF_REST_SCALE = 0.38;

// ---------------------------------------------------------------------------
// Letter game
// ---------------------------------------------------------------------------

/** The letters stand a little prouder of their cards than the numbers of Finn's tiles: they are all there is to go by. */
const LETTER_LIFT = 0.01;
/** A thing shrinks to fit the spot on its card. */
const THING_REST_SCALE = 0.55;

/**
 * A card with a big letter on the left and a spot on the right for the thing
 * that begins with it. Every card is the same colour: only the letter tells
 * them apart.
 */
export function letterCardGeometry(letter: string): THREE.BufferGeometry {
  return cached(`letter-${letter}`, () => tile(GAME_TOYS.letterCard, letter, LETTER_LIFT));
}

// ---------------------------------------------------------------------------
// Missing-number game
// ---------------------------------------------------------------------------

/** Rosie's pumpkins are low and plump, so the label on top of each is wide and easy to read. */
const NUMBER_PUMPKIN: PumpkinShape = { radius: 0.45, squash: 0.62, ribs: 8, crease: 0.12, aroundPerRib: 4, rings: 8 };
/**
 * The pumpkins that stand in a row already are smaller, and get by with fewer
 * rings. They are as many-sided as the loose ones: a pumpkin that joins its
 * row looks just like its neighbours.
 */
const ROW_PUMPKIN: PumpkinShape = { ...NUMBER_PUMPKIN, rings: 6 };
const ROW_PUMPKIN_SCALE = 0.6;
const LABEL_RADIUS = 0.29;
/** The label is a flat lid that lies just clear of the highest ribs. */
const LABEL_TOP =
  Math.max(...Array.from({ length: 41 }, (_, i) => pumpkinTopAt(NUMBER_PUMPKIN, (i / 40) * NUMBER_PUMPKIN.radius))) + 0.012;
/** How tall the number on a label is, and half the width of its strokes. */
const LABEL_NUMBER = { size: 0.42, weight: 0.032 };

/** A pumpkin with a number on its label, in pieces: the body, the label, the number, and the stalk behind the label. */
function numberedPumpkinParts(n: string, body: PumpkinShape, leafy: boolean): THREE.BufferGeometry[] {
  const toys = GAME_TOYS;
  // The stalk grows where the label leaves room for it: at the back, leaning away.
  const back = 0.33;
  const shoulder = pumpkinTopAt(NUMBER_PUMPKIN, back);
  const parts = [
    paintGradient(pumpkinBody(body), toys.pumpkinShade, toys.pumpkin),
    paintGradient(
      at(cylinder(LABEL_RADIUS - 0.012, LABEL_RADIUS + 0.004, LABEL_TOP - 0.44, 20, true), { p: [0, (LABEL_TOP + 0.44) / 2, 0] }),
      toys.labelRim,
      toys.label,
    ),
    part(disc(LABEL_RADIUS - 0.012, 20), toys.label, { p: [0, LABEL_TOP, 0] }),
    part(flatGlyph(n, LABEL_NUMBER.size, LABEL_NUMBER.weight), toys.numeral, { p: [0, LABEL_TOP + 0.004, 0] }),
    part(cylinder(0.035, 0.055, 0.2, 6), toys.pumpkinStalk, { p: [0, shoulder + 0.06, -back - 0.03], r: [-0.55, 0, 0] }),
    part(cylinder(0.028, 0.035, 0.12, 6), toys.pumpkinStalk, { p: [0.025, shoulder + 0.165, -back - 0.115], r: [-1.2, 0, -0.4] }),
  ];
  if (leafy) {
    parts.push(part(ball(0.11, 1), toys.pumpkinLeaf, { p: [0.15, shoulder + 0.03, -back + 0.02], r: [0.35, 0.5, 0.25], s: [1.3, 0.2, 0.8] }));
  }
  return parts;
}

/** A pumpkin to pick up, with a number from 1 to 10 on its label. Every pumpkin looks the same but for the number. */
export function numberedPumpkinGeometry(n: string): THREE.BufferGeometry {
  return cached(`pumpkin-${n}`, () => merge(numberedPumpkinParts(n, NUMBER_PUMPKIN, true)));
}

/**
 * A board with a row of numbered pumpkins that count up or down. One place is
 * open, and a dotted ring shows that a pumpkin is still to come there.
 */
export function numberRowGeometry(shows: readonly string[]): THREE.BufferGeometry {
  return cached(`numbers-${shows.join("-")}`, () => {
    const toys = GAME_TOYS;
    const top = ROW_HEIGHT;
    const board = stageShape("sequence");
    const gap = sequenceGap(shows);
    const parts: THREE.BufferGeometry[] = [
      paintGradient(
        at(softBox(board.targetWidth, ROW_HEIGHT, board.targetDepth, 0.07, 2), { p: [0, ROW_HEIGHT / 2, 0] }),
        toys.boardEdge,
        toys.board,
      ),
    ];
    for (let place = 0; place < SEQUENCE_PLACES; place++) {
      const x = sequencePlaceX(place);
      const n = shows[place];
      if (place === gap) {
        // The open place, as wide as the pumpkin that belongs there.
        parts.push(...openPlace(x, top, toys.board));
      } else if (n !== undefined && canWrite(n)) {
        parts.push(...numberedPumpkinParts(n, ROW_PUMPKIN, false).map((piece) => at(piece, { p: [x, top + 0.008, 0], s: ROW_PUMPKIN_SCALE })));
      }
    }
    return merge(parts);
  });
}

export { ROW_HEIGHT, TILE_HEIGHT };

// ---------------------------------------------------------------------------
// What each game is played with
// ---------------------------------------------------------------------------

/** A piece or a target as the games describe it: its kind, and what it shows where that is more. */
export interface Piece {
  kind: string;
  shows?: readonly string[];
}

/** The piece a child picks up. */
export function itemGeometry(game: MatPuzzleId, { kind, shows }: Piece): THREE.BufferGeometry {
  switch (game) {
    case "colors":
      return berryGeometry(kind);
    case "shapes":
      return blockGeometry(kind);
    case "counting":
      return plateGeometry(kind);
    case "sizes":
      return fishGeometry(kind);
    case "patterns":
      return looseShellGeometry(kind);
    case "adding":
      return leafGeometry(shows?.[0] ?? "1", shows?.[1] ?? "1");
    case "letters":
      return thingGeometry(shows?.[0] ?? "apple");
    case "sequence":
      return numberedPumpkinGeometry(kind);
    case "halves":
      return eggTopGeometry(kind);
    case "shadows":
      return dinoPieceGeometry(kind);
    case "subtracting":
      return branchGeometry(shows?.[0] ?? "1", shows?.[1] ?? "0");
    case "mixing":
      return paletteGeometry(shows?.[0] ?? "red", shows?.[1] ?? "yellow");
    case "heights":
      return giraffePieceGeometry(kind);
    case "fives":
      return melonPlateGeometry(kind);
    case "tracks":
      return trackAnimalGeometry(kind);
    case "solids":
      return solidBlockGeometry(kind);
    case "opposites":
      return oppositePictureGeometry(shows?.[0] ?? "happy");
    case "weather":
      return weatherThingGeometry(shows?.[0] ?? "sun-hat");
    case "growing":
      return stageGeometry(kind);
    case "clocks":
      return hourTokenGeometry(kind);
    case "phases":
      return moonGeometry(kind);
    case "arrows":
      return arrowTokenGeometry(kind);
    case "teens":
      // A card shows a full frame of ten and how many more: together they make its kind.
      return starCardGeometry(shows?.[0] ?? "10", shows?.[1] ?? String(Number(kind) - 10));
    case "lowercase":
      return smallLetterGeometry(shows?.[0] ?? kind.toLowerCase());
    case "floating":
      return floatThingGeometry(shows?.[0] ?? "ball");
    case "twos":
      // A tray shows its pairs; its kind is how many pearls that makes.
      return pearlTrayGeometry(shows?.[0] ?? String(Number(kind) / 2));
    case "ordinals":
      return rosetteGeometry(kind);
    case "comparing":
      return heapTrayGeometry(shows?.[0] ?? "1", shows?.[1] ?? "1");
  }
}

/** The place a piece goes. */
export function targetGeometry(game: MatPuzzleId, { kind, shows }: Piece): THREE.BufferGeometry {
  switch (game) {
    case "colors":
      return basketGeometry(kind);
    case "shapes":
      return holeGeometry(kind);
    case "counting":
    case "adding":
    case "subtracting":
      return numberTileGeometry(kind);
    case "sizes":
      return bucketGeometry(kind);
    case "patterns":
      return rowGeometry(shows ?? []);
    case "letters":
      return letterCardGeometry(kind);
    case "sequence":
      return numberRowGeometry(shows ?? []);
    case "halves":
      return eggBottomGeometry(kind);
    case "shadows":
      return dinoShadowGeometry(kind, shows?.includes(SHADOW_TURNED) ?? false);
    case "mixing":
      return paintPotGeometry(kind);
    case "heights":
      return acaciaGeometry(kind);
    case "fives":
      // A tray shows how many melons are in it already; its kind is how many more it needs.
      return melonTrayGeometry(Number(shows?.[0] ?? TRAY_HOLES - Number(kind)));
    case "tracks":
      return trackBoardGeometry(kind);
    case "solids":
      return solidThingGeometry(kind);
    case "opposites":
      return oppositeCardGeometry(shows?.[0] ?? "happy");
    case "weather":
      return weatherCardGeometry(kind);
    case "growing":
      return growingRowGeometry(shows ?? []);
    case "clocks":
      return clockGeometry(kind);
    case "phases":
      return moonRowGeometry(shows ?? []);
    case "arrows":
      return wayCardGeometry(kind);
    case "teens":
      return teenTileGeometry(kind);
    case "lowercase":
      return capitalCardGeometry(kind);
    case "floating":
      return floatPlaceGeometry(kind);
    case "twos":
      return pairTileGeometry(kind);
    case "ordinals":
      // A card shows how many fish race; its kind is the place of the orange one.
      return raceCardGeometry(kind, shows?.[0] ?? kind);
    case "comparing":
      return moreSignGeometry(kind);
  }
}

/** The colour of the sparkles when a piece finds its place: that of the place, where places have colours of their own. */
export function sparkleColor(game: MatPuzzleId, kind: string): string {
  if (game === "letters") return GAME_TOYS.letterCard;
  if (game === "sequence") return GAME_TOYS.pumpkin;
  if (game === "halves") return GAME_EGGS[eggLook(kind).color].shell;
  if (game === "shadows") return (GAME_DINOS as Record<string, string>)[kind] ?? "#ffffff";
  if (game === "mixing") return (GAME_MIXES as Record<string, string>)[kind] ?? "#ffffff";
  if (game === "heights") return GAME_SAVANNA.leaves;
  if (game === "fives") return GAME_SAVANNA.rind;
  if (game === "tracks") return trackColor(kind);
  if (game === "solids") return solidColor(kind);
  if (game === "opposites") return GAME_JUNGLE.cards.card;
  if (game === "weather") return weatherColor(kind);
  if (game === "growing") return GAME_JUNGLE.growing.tile;
  if (game === "clocks") return GAME_JUNGLE.clocks.rim;
  if (game === "phases") return GAME_MOON.phases.lit;
  if (game === "arrows") return GAME_MOON.arrows.card;
  if (game === "teens") return GAME_MOON.teens.star;
  if (game === "lowercase") return GAME_MOON.letters.card;
  if (game === "floating") return floatColor(kind);
  if (game === "twos") return PAIR_TILE_COLOR;
  if (game === "ordinals") return ROSETTE_COLOR;
  if (game === "comparing") return moreColor(kind);
  return kindColor(kind);
}

export interface RestPose {
  /** Where the piece settles, measured from the middle of its target's foot. */
  x: number;
  y: number;
  z: number;
  /** How big the piece is once it has settled. */
  scale: number;
  /** True for a fish, which dives in nose first and leaves its tail in the air. */
  noseDown: boolean;
  /** True for a dinosaur whose shadow faces the other way: it is turned over to lie on its other side. */
  turnedOver: boolean;
}

/**
 * How a piece settles once it is in the right place: on `target`. `slot`
 * counts the pieces already there, and `sharing` is how many will end up there.
 */
export function restPose(game: MatPuzzleId, target: Piece, slot: number, sharing: number): RestPose {
  const { kind } = target;
  const side = slot % 2 === 0 ? -1 : 1;
  switch (game) {
    case "colors":
      // Berries pile up side by side.
      return {
        x: side * BERRY_RADIUS * 0.66,
        y: BASKET_FLOOR + Math.floor(slot / 2) * 0.3,
        z: side * 0.1,
        scale: 0.8,
        noseDown: false,
        turnedOver: false,
      };
    case "shapes":
      // Blocks sink snugly into their hole.
      return { x: 0, y: BOARD_HEIGHT - 0.14, z: 0, scale: 1, noseDown: false, turnedOver: false };
    case "counting":
      return { x: PLATE_SPOT.x, y: PANEL_TOP + 0.015, z: 0, scale: PLATE_REST_SCALE, noseDown: false, turnedOver: false };
    case "patterns":
      // The shell takes the open place at the end of its row.
      return { x: targetFocusX(game, target), y: ROW_HEIGHT + 0.008, z: 0, scale: ROW_SHELL / LOOSE_SHELL, noseDown: false, turnedOver: false };
    case "adding":
    case "subtracting":
      // A leaf of coconuts and a branch are equally long, and shrink alike to fit the spot.
      return { x: PLATE_SPOT.x, y: PANEL_TOP + 0.015, z: 0, scale: LEAF_REST_SCALE, noseDown: false, turnedOver: false };
    case "halves":
      // The top half closes the egg.
      return { x: 0, y: EGG_TOP_REST.y, z: EGG_TOP_REST.z, scale: 1, noseDown: false, turnedOver: false };
    case "shadows":
      // The dinosaur lies down on its shadow, on its other side if the shadow faces the other way.
      return {
        x: 0,
        y: SHADOW_BOARD_HEIGHT + 0.006,
        z: 0,
        scale: 1,
        noseDown: false,
        turnedOver: target.shows?.includes(SHADOW_TURNED) ?? false,
      };
    case "mixing":
      return { x: 0, y: PALETTE_REST.y, z: 0, scale: PALETTE_REST.scale, noseDown: false, turnedOver: false };
    case "letters":
      return { x: PLATE_SPOT.x, y: PANEL_TOP + 0.015, z: 0, scale: THING_REST_SCALE, noseDown: false, turnedOver: false };
    case "sequence":
      // The pumpkin takes the open place of its row, wherever that is.
      return { x: targetFocusX(game, target), y: ROW_HEIGHT + 0.008, z: 0, scale: ROW_PUMPKIN_SCALE, noseDown: false, turnedOver: false };
    case "heights":
      // Life-size and level with its tree, so that the two are plainly just as tall, nibbling the edge of the leaves.
      return { x: giraffeRestX(kind), y: 0, z: 0, scale: 1, noseDown: false, turnedOver: false };
    case "fives":
      // The plate sinks into the tray, and its melons drop into the empty holes: the tray is full.
      return { x: targetFocusX(game, target), y: PLATE_REST_Y, z: 0, scale: 1, noseDown: false, turnedOver: false };
    case "tracks":
      // The animal stands at the end of the trail it made.
      return { ...TRACK_REST, noseDown: false, turnedOver: false };
    case "solids":
      // The block takes the place kept for it beside the thing of the same shape.
      return { x: SOLID_SPOT.x, y: SOLID_SPOT.y, z: 0, scale: 1, noseDown: false, turnedOver: false };
    case "opposites":
      // The picture lies life-size on the dotted spot beside the card's own picture.
      return { x: CARD_REST.x, y: CARD_REST.y, z: 0, scale: 1, noseDown: false, turnedOver: false };
    case "weather":
      // Things lie in front of their card: one in the middle, two side by side.
      return {
        x: weatherRestX(slot, sharing),
        y: WEATHER_REST.y,
        z: WEATHER_REST.z,
        scale: WEATHER_REST.scale,
        noseDown: false,
        turnedOver: false,
      };
    case "growing":
      // The picture takes the open place of its row, wherever that is.
      return { x: targetFocusX(game, target), y: STAGE_REST.y, z: 0, scale: STAGE_REST.scale, noseDown: false, turnedOver: false };
    case "clocks":
      // The hour token sits over the pin of the hands, in the middle of its clock.
      return { x: 0, y: CLOCK_REST.y, z: 0, scale: CLOCK_REST.scale, noseDown: false, turnedOver: false };
    case "phases":
      // The moon takes the open place of its row, wherever that is.
      return { x: targetFocusX(game, target), y: PHASE_REST.y, z: 0, scale: PHASE_REST.scale, noseDown: false, turnedOver: false };
    case "arrows":
      // The arrow lies in the ring between the buggy and its flag, pointing from the one to the other.
      return { x: 0, y: ARROW_REST.y, z: 0, scale: ARROW_REST.scale, noseDown: false, turnedOver: false };
    case "teens":
      // The card of stars lies on the pale place in front of its number.
      return { x: 0, y: STAR_CARD_REST.y, z: STAR_CARD_REST.z, scale: STAR_CARD_REST.scale, noseDown: false, turnedOver: false };
    case "lowercase":
      // The small letter settles on the spot beside its capital.
      return { x: SMALL_LETTER_REST.x, y: SMALL_LETTER_REST.y, z: 0, scale: SMALL_LETTER_REST.scale, noseDown: false, turnedOver: false };
    case "floating":
      // Up on the water or down on the sand, side by side with whatever is there already.
      return { ...floatRest(kind, slot, sharing), noseDown: false, turnedOver: false };
    case "twos":
      // The tray of pearls lies on the pale place in front of its number.
      return { x: 0, y: PEARL_TRAY_REST.y, z: PEARL_TRAY_REST.z, scale: PEARL_TRAY_REST.scale, noseDown: false, turnedOver: false };
    case "ordinals":
      // The rosette lies in the ring at the end of its card.
      return { x: targetFocusX(game, target), y: ROSETTE_REST.y, z: 0, scale: ROSETTE_REST.scale, noseDown: false, turnedOver: false };
    case "comparing":
      // The trays lie in front of their sign, one behind the other.
      return { ...heapTrayRest(slot, sharing), noseDown: false, turnedOver: false };
    case "sizes": {
      const size = fishScale(kind);
      return {
        // Two fish stand back to belly; one fish has the bucket to itself.
        x: sharing > 1 ? side * 0.22 * size : 0,
        y: 0.1 * bucketScale(kind) + fishLength(kind) / 2,
        // Standing up swings the fish forward by half its thickness; this puts it back in the middle.
        z: (-FISH_MODEL_THICKNESS / 2) * size,
        scale: 1,
        noseDown: true,
        turnedOver: false,
      };
    }
  }
}
