/**
 * The toys of the four games of Stardust Moon: Luna's moons on their round
 * tiles of night sky and the rows they are missing from, Cosmo's cards with a
 * buggy and its flag and the arrows that point from the one to the other,
 * Nova's cards of stars and her number tiles from 11 to 20, and Dusty's
 * capital cards and the round tokens with the small letters. Every piece
 * rests on y = 0. A picture lying flat has its top pointing away from the
 * child, to -z, the way the camera sees it.
 */
import * as THREE from "three";
import {
  ARROW_WAYS,
  CAPITAL_KINDS,
  FRAME_STARS,
  MOON_PHASES,
  SEQUENCE_PLACES,
  SMALL_LETTERS,
  TEEN_NUMBERS,
  WAY_STEPS,
  phaseLook,
  sequenceGap,
  sequencePlaceX,
  stageShape,
  type CapitalKind,
  type PhaseKind,
  type WayKind,
} from "@/game/logic/minigames";
import { at, ball, box, cylinder, disc, dome, merge, moonShape, paintGradient, part, softBox, starShape } from "../lib/geometry";
import { GAME_MOON, GAME_TOYS } from "../lib/palette";
import { SMALL_WRITING, flatGlyph } from "./glyphs";
import { PANEL_TOP, PLATE_SPOT, ROW_HEIGHT, TILE_HEIGHT, cached, cutOut, onPicture, openPlace, shade, tile, type PicturePoint } from "./pieceKit";

type Point = PicturePoint;


// ---------------------------------------------------------------------------
// Luna's moons
// ---------------------------------------------------------------------------

const P = GAME_MOON.phases;
const isPhase = (kind: string): kind is PhaseKind => (MOON_PHASES as readonly string[]).includes(kind);

/** How far the moon reaches on its tile: the radius of its disc. */
export const MOON_DISC = 0.33;
/** The round tile of night sky under every moon. */
const MOON_TILE = { radius: 0.44, height: 0.06, sky: 0.405 };
/** How thick the dark body of the moon is, and the light that lies on it. */
const MOON_BODY = 0.014;
const MOON_LIGHT = { thickness: 0.012, bevel: 0.005, sunk: 0.004 };
/** Where a loose moon settles in the open place of a row: just above the board, and as small as the moons beside it. */
export const PHASE_REST = { y: ROW_HEIGHT + 0.008, scale: 0.6 } as const;

/**
 * The craters of the moon: where each one is on the disc, and how big. They
 * stay where they are while the light moves across, and none of them is cut
 * by the edge of the light in any of the eight shapes.
 */
const CRATERS: readonly { u: number; v: number; radius: number }[] = [
  { u: 0.085, v: 0.12, radius: 0.046 },
  { u: -0.095, v: -0.11, radius: 0.042 },
  { u: 0.235, v: -0.07, radius: 0.04 },
  { u: -0.225, v: 0.09, radius: 0.036 },
];

/** True where the moon is lit, when `lit` of the way across it is, from the side the light comes from. */
function inLight(u: number, v: number, lit: number, side: "left" | "right"): boolean {
  const half = Math.sqrt(Math.max(0, MOON_DISC * MOON_DISC - v * v));
  const edge = (1 - 2 * lit) * half;
  return side === "right" ? u > edge : -u > edge;
}

/** One shape of the moon on its tile of night sky, in pieces: the whole dark moon, the light on it, and its craters. */
function moonParts(kind: PhaseKind): THREE.BufferGeometry[] {
  const { lit, side } = phaseLook(kind);
  const top = MOON_TILE.height;
  const bodyTop = top + MOON_BODY;
  const lightTop = bodyTop - MOON_LIGHT.sunk + MOON_LIGHT.thickness + MOON_LIGHT.bevel * 2;
  const parts = [
    paintGradient(
      at(cylinder(MOON_TILE.radius, MOON_TILE.radius, MOON_TILE.height, 28), { p: [0, MOON_TILE.height / 2, 0] }),
      shade(P.tile, -0.2),
      P.tile,
    ),
    part(disc(MOON_TILE.sky, 28), P.sky, { p: [0, top + 0.0006, 0] }),
    part(cylinder(MOON_DISC, MOON_DISC, MOON_BODY, 32), P.dark, { p: [0, top + MOON_BODY / 2, 0] }),
  ];
  if (lit > 0) {
    // The bevel widens the outline again by as much as it is drawn smaller here.
    const light = moonShape(MOON_DISC - MOON_LIGHT.bevel, lit, side, 16);
    parts.push(cutOut(light, MOON_LIGHT.thickness, bodyTop - MOON_LIGHT.sunk, P.lit, MOON_LIGHT.bevel));
  }
  for (const crater of CRATERS) {
    const bright = inLight(crater.u, crater.v, lit, side);
    parts.push(
      part(disc(crater.radius, 12), bright ? P.litCrater : P.darkCrater, { p: onPicture(crater.u, crater.v, (bright ? lightTop : bodyTop) + 0.0012) }),
    );
  }
  return parts;
}

/** A loose moon in one of its eight shapes, ready to be picked up. */
export function moonGeometry(kind: string): THREE.BufferGeometry {
  const phase: PhaseKind = isPhase(kind) ? kind : "full";
  return cached(`moon-phase-${phase}`, () => merge(moonParts(phase)));
}

/**
 * A board with four shapes of the moon on it, in the order they come round.
 * One place is open, and a dotted ring shows that a moon is still to come
 * there. The moons in a row are the loose ones, shrunk to fit.
 */
export function moonRowGeometry(shows: readonly string[]): THREE.BufferGeometry {
  return cached(`moon-row-${shows.join("-")}`, () => {
    const board = stageShape("phases");
    const gap = sequenceGap(shows);
    const parts: THREE.BufferGeometry[] = [
      paintGradient(at(softBox(board.targetWidth, ROW_HEIGHT, board.targetDepth, 0.07, 2), { p: [0, ROW_HEIGHT / 2, 0] }), P.boardEdge, P.board),
    ];
    for (let place = 0; place < SEQUENCE_PLACES; place++) {
      const x = sequencePlaceX(place);
      const kind = shows[place];
      if (place === gap) parts.push(...openPlace(x, ROW_HEIGHT, P.board));
      else if (kind !== undefined && isPhase(kind)) {
        parts.push(...moonParts(kind).map((piece) => at(piece, { p: [x, PHASE_REST.y, 0], s: PHASE_REST.scale })));
      }
    }
    return merge(parts);
  });
}

// ---------------------------------------------------------------------------
// Cosmo's arrows
// ---------------------------------------------------------------------------

const A = GAME_MOON.arrows;
const isWay = (kind: string): kind is WayKind => (ARROW_WAYS as readonly string[]).includes(kind);

/** A card of moon ground: how big it is, how high, and how wide the ground on it. */
const WAY_CARD = { size: 1.56, height: 0.1, ground: 1.36 };
/** The top of the ground of a card: the buggy and the flag are on it. */
const GROUND_TOP = WAY_CARD.height + 0.02;
/** The ring in the middle of every card that is kept for its arrow, by its radius. */
export const ARROW_SPOT = 0.24;
/**
 * How far from the middle of a card the buggy and its flag are: across from
 * each other, with the ring between them. Corner to corner they are this far
 * along each side.
 */
const WAY_REACH = { straight: 0.47, slanted: 0.43 };
const ARROW_TOKEN = { radius: 0.42, height: 0.09, face: 0.36 };
/** An arrow shrinks to lie inside the ring, on the ground of its card. */
export const ARROW_REST = { y: GROUND_TOP + 0.014, scale: 0.55 } as const;

/** Small craters in the ground of a card, the same on every card: where each one is, and how big. */
const GROUND_CRATERS: readonly { u: number; v: number; radius: number }[] = [
  { u: 0.56, v: 0.22, radius: 0.07 },
  { u: -0.5, v: 0.56, radius: 0.05 },
  { u: -0.28, v: -0.58, radius: 0.06 },
  { u: 0.24, v: 0.6, radius: 0.04 },
  { u: 0.58, v: -0.52, radius: 0.055 },
  { u: -0.6, v: -0.14, radius: 0.04 },
];

/**
 * Cosmo's moon buggy, with its middle over the origin: four ball wheels, a
 * body, a glass dome and a lamp on top. It looks the same from every side,
 * so it does not give away which way it has to drive.
 */
function buggyParts(): THREE.BufferGeometry[] {
  const parts = [
    part(softBox(0.27, 0.085, 0.27, 0.04, 1), A.buggy, { p: [0, 0.105, 0] }),
    part(dome(0.092, 10, 4), A.dome, { p: [0, 0.145, 0] }),
    part(ball(0.022, 0), A.lamp, { p: [0, 0.25, 0] }),
  ];
  for (const x of [-1, 1]) {
    for (const z of [-1, 1]) parts.push(part(ball(0.062, 1), A.wheel, { p: [x * 0.118, 0.062, z * 0.118] }));
  }
  return parts;
}

/** The flag, lying flat like a picture with its middle over the origin: a pole with a round foot, and a pennant at its top. */
function flagParts(): THREE.BufferGeometry[] {
  const pole = -0.085;
  return [
    part(box(0.03, 0.014, 0.32), A.pole, { p: [pole, 0.007, 0] }),
    part(ball(0.025, 0), A.pole, { p: onPicture(pole, -0.16, 0.01), s: [1, 0.5, 1] }),
    cutOut(
      [
        [pole + 0.015, 0.16],
        [pole + 0.015, -0.01],
        [pole + 0.2, 0.075],
      ],
      0.012,
      0.002,
      A.flag,
      0.004,
    ),
  ];
}

/**
 * One of Cosmo's cards: a piece of moon ground with a buggy on one side and
 * its flag on the other, and a dotted ring between them for the arrow that
 * points from the buggy to the flag.
 */
export function wayCardGeometry(kind: string): THREE.BufferGeometry {
  const way: WayKind = isWay(kind) ? kind : "up";
  return cached(`moon-way-${way}`, () => {
    const step = WAY_STEPS[way];
    const reach = step.x !== 0 && step.y !== 0 ? WAY_REACH.slanted : WAY_REACH.straight;
    return merge([
      paintGradient(
        at(softBox(WAY_CARD.size, WAY_CARD.height, WAY_CARD.size, 0.07, 2), { p: [0, WAY_CARD.height / 2, 0] }),
        shade(A.card, -0.18),
        A.card,
      ),
      part(softBox(WAY_CARD.ground, 0.04, WAY_CARD.ground, 0.018, 1), A.ground, { p: [0, WAY_CARD.height, 0] }),
      ...GROUND_CRATERS.map((crater) => part(disc(crater.radius, 12), A.crater, { p: onPicture(crater.u, crater.v, GROUND_TOP + 0.0008) })),
      ...openPlace(0, GROUND_TOP, A.ground),
      ...buggyParts().map((piece) => at(piece, { p: onPicture(-step.x * reach, -step.y * reach, GROUND_TOP) })),
      ...flagParts().map((piece) => at(piece, { p: onPicture(step.x * reach, step.y * reach, GROUND_TOP) })),
    ]);
  });
}

/**
 * An arrow that points up the card, before it is turned its way: a shaft and
 * a head. It lies a little ahead of the middle, so that the head has room.
 */
const ARROW_OUTLINE: readonly Point[] = [
  [-0.055, -0.25],
  [0.055, -0.25],
  [0.055, 0.07],
  [0.17, 0.07],
  [0, 0.31],
  [-0.17, 0.07],
  [-0.055, 0.07],
];

/** How far round from up the card a way points, clockwise as seen from above. */
export function wayAngle(kind: WayKind): number {
  const { x, y } = WAY_STEPS[kind];
  return Math.atan2(x, y);
}

/** A round token with a big arrow on it. All eight tokens are alike but for the way the arrow points. */
export function arrowTokenGeometry(kind: string): THREE.BufferGeometry {
  const way: WayKind = isWay(kind) ? kind : "up";
  return cached(`moon-arrow-${way}`, () =>
    merge([
      paintGradient(
        at(cylinder(ARROW_TOKEN.radius, ARROW_TOKEN.radius, ARROW_TOKEN.height, 32), { p: [0, ARROW_TOKEN.height / 2, 0] }),
        shade(A.token, -0.15),
        A.token,
      ),
      part(cylinder(ARROW_TOKEN.face, ARROW_TOKEN.face, 0.006, 32), A.face, { p: [0, ARROW_TOKEN.height, 0] }),
      at(cutOut(ARROW_OUTLINE, 0.016, ARROW_TOKEN.height + 0.002, A.arrow, 0.006), { r: [0, -wayAngle(way), 0] }),
    ]),
  );
}

// ---------------------------------------------------------------------------
// Nova's stars
// ---------------------------------------------------------------------------

const N = GAME_MOON.teens;
const isTeen = (kind: string) => (TEEN_NUMBERS as readonly string[]).includes(kind);

/** How big a card of stars is. The mat keeps this much room for each. */
export const STAR_CARD = { width: 1.4, depth: 1.25, height: 0.07 } as const;
/**
 * The two frames of ten on a card: five places side by side in each of two
 * rows, every place this big, and how far in front of the middle of the card
 * the middle of each frame is. The far frame is the one that is always full.
 */
export const STAR_FRAME = { columns: 5, rows: 2, cell: 0.24, frames: [-0.29, 0.29] } as const;
/** How far a frame reaches beyond its places, all the way round. */
const FRAME_EDGE = 0.02;
const STAR = { outer: 0.098, inner: 0.045, thickness: 0.014 };

/** How many stars a frame shows: a whole number from none to a full frame. */
function starCount(shown: string): number {
  const count = Math.floor(Number(shown));
  return Number.isFinite(count) ? Math.max(0, Math.min(FRAME_STARS, count)) : 0;
}

/**
 * A card of night sky with two frames of ten, one behind the other. The far
 * frame shows `ten` stars and the near one `more`: each fills up from the
 * left, its far row first, the way a ten frame is filled at school.
 */
export function starCardGeometry(ten: string, more: string): THREE.BufferGeometry {
  const counts = [starCount(ten), starCount(more)];
  return cached(`moon-stars-${counts.join("-")}`, () => {
    const top = STAR_CARD.height;
    const wide = STAR_FRAME.columns * STAR_FRAME.cell;
    const deep = STAR_FRAME.rows * STAR_FRAME.cell;
    const parts: THREE.BufferGeometry[] = [
      paintGradient(
        at(softBox(STAR_CARD.width, STAR_CARD.height, STAR_CARD.depth, 0.06, 2), { p: [0, top / 2, 0] }),
        shade(N.card, -0.25),
        N.card,
      ),
    ];
    STAR_FRAME.frames.forEach((z, frame) => {
      parts.push(part(box(wide + FRAME_EDGE * 2, 0.012, deep + FRAME_EDGE * 2), N.frame, { p: [0, top + 0.004, z] }));
      // The lines between the places of a frame.
      for (let column = 1; column < STAR_FRAME.columns; column++) {
        parts.push(part(box(0.012, 0.004, deep), N.line, { p: [(column - STAR_FRAME.columns / 2) * STAR_FRAME.cell, top + 0.011, z] }));
      }
      for (let row = 1; row < STAR_FRAME.rows; row++) {
        parts.push(part(box(wide, 0.004, 0.012), N.line, { p: [0, top + 0.011, z + (row - STAR_FRAME.rows / 2) * STAR_FRAME.cell] }));
      }
      for (let i = 0; i < counts[frame]; i++) {
        const column = i % STAR_FRAME.columns;
        const row = Math.floor(i / STAR_FRAME.columns);
        const star = cutOut(starShape(STAR.outer, STAR.inner, 5), STAR.thickness, top + 0.01, N.star);
        parts.push(
          at(star, { p: [(column - (STAR_FRAME.columns - 1) / 2) * STAR_FRAME.cell, 0, z + (row - (STAR_FRAME.rows - 1) / 2) * STAR_FRAME.cell] }),
        );
      }
    });
    return merge(parts);
  });
}

/** Where the number is written on one of Nova's tiles: across the far half, with room between its two numerals. */
const TEEN_WRITING = { z: -0.375, size: 0.46, weight: 0.04, space: 0.24 };
/** The pale place in front of the number where its card of stars comes to rest, and how small the card is there. */
const CARD_PLACE = { z: 0.31, scale: 0.5, margin: 0.012 };
/** A card of stars shrinks to lie on the pale place of its number tile. */
export const STAR_CARD_REST = { y: PANEL_TOP + 0.012, z: CARD_PLACE.z, scale: CARD_PLACE.scale } as const;

/**
 * A tile with a number from 11 to 20 across its far half, and a pale place in
 * front of it for the card with that many stars. Every tile is the same
 * colour: only the number tells them apart.
 */
export function teenTileGeometry(kind: string): THREE.BufferGeometry {
  const number = isTeen(kind) ? kind : "11";
  return cached(`moon-teen-${number}`, () => {
    const wide = STAR_CARD.width * CARD_PLACE.scale + CARD_PLACE.margin * 2;
    const deep = STAR_CARD.depth * CARD_PLACE.scale + CARD_PLACE.margin * 2;
    return merge([
      paintGradient(at(softBox(1.56, TILE_HEIGHT, 1.56, 0.07, 2), { p: [0, TILE_HEIGHT / 2, 0] }), shade(N.tile, -0.18), N.tile),
      part(softBox(1.36, 0.04, 1.36, 0.018, 1), GAME_TOYS.tilePanel, { p: [0, PANEL_TOP - 0.02, 0] }),
      part(box(wide + 0.04, 0.006, deep + 0.04), shade(N.tile, 0.15), { p: [0, PANEL_TOP + 0.003, CARD_PLACE.z] }),
      part(box(wide, 0.006, deep), shade(N.tile, 0.6), { p: [0, PANEL_TOP + 0.006, CARD_PLACE.z] }),
      part(flatGlyph(number, TEEN_WRITING.size, TEEN_WRITING.weight, TEEN_WRITING.space), GAME_TOYS.numeral, {
        p: [0, PANEL_TOP + 0.002, TEEN_WRITING.z],
      }),
    ]);
  });
}

// ---------------------------------------------------------------------------
// Dusty's letters
// ---------------------------------------------------------------------------

const L = GAME_MOON.letters;
const isCapital = (kind: string): kind is CapitalKind => (CAPITAL_KINDS as readonly string[]).includes(kind);
const SMALL_SIGNS: readonly string[] = Object.values(SMALL_LETTERS);

const LETTER_TOKEN = { radius: 0.5, height: 0.09, face: 0.44 };
/** How tall the box of a small letter is on its token, and half the width of its strokes. */
const TOKEN_WRITING = { size: 0.7, weight: 0.045 };
/** The capitals stand a little prouder of their cards than the numbers of Finn's tiles: they are all there is to go by. */
const CAPITAL_LIFT = 0.01;
/** A token shrinks to fit the spot beside its capital. */
export const SMALL_LETTER_REST = { x: PLATE_SPOT.x, y: PANEL_TOP + 0.015, scale: 0.58 } as const;

/**
 * A card with a big capital on the left and a spot on the right for its
 * small letter. Every card is the same colour: only the letter tells them
 * apart.
 */
export function capitalCardGeometry(letter: string): THREE.BufferGeometry {
  const capital: CapitalKind = isCapital(letter) ? letter : "A";
  return cached(`moon-capital-${capital}`, () => tile(L.card, capital, CAPITAL_LIFT));
}

/**
 * A round token with a small letter on it, standing on a line the way
 * letters do in a writing book: a tall letter reaches up from it, and a tail
 * hangs below it.
 */
export function smallLetterGeometry(letter: string): THREE.BufferGeometry {
  const small = SMALL_SIGNS.includes(letter) ? letter : "a";
  return cached(`moon-small-${small}`, () => {
    const top = LETTER_TOKEN.height;
    // The line lies just under the feet of the letters, which are half a stroke lower than the middle of the stroke.
    const ground = -SMALL_WRITING.line * TOKEN_WRITING.size + TOKEN_WRITING.weight + 0.012;
    const reach = Math.sqrt(LETTER_TOKEN.face * LETTER_TOKEN.face - ground * ground) - 0.05;
    return merge([
      paintGradient(
        at(cylinder(LETTER_TOKEN.radius, LETTER_TOKEN.radius, LETTER_TOKEN.height, 32), { p: [0, LETTER_TOKEN.height / 2, 0] }),
        shade(L.token, -0.15),
        L.token,
      ),
      part(cylinder(LETTER_TOKEN.face, LETTER_TOKEN.face, 0.006, 32), L.face, { p: [0, top, 0] }),
      part(box(reach * 2, 0.002, 0.02), L.line, { p: [0, top + 0.004, ground] }),
      part(flatGlyph(small, TOKEN_WRITING.size, TOKEN_WRITING.weight), GAME_TOYS.numeral, { p: [0, top + 0.0065, 0] }),
    ]);
  });
}
