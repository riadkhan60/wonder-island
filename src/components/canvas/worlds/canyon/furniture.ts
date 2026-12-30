/**
 * The furniture of Turbo Canyon's track, each piece built once and painted:
 * the start gantry, the stacks of old tyres round the bends, the hay bales
 * behind the skittles, the signs and posts of the car park, the winners'
 * podium, the jump ramp and the two bouncy tyres. Every model stands on the
 * origin looking out along +z, the way a landmark with no turn faces.
 */
import * as THREE from "three";
import { roadSpot } from "@/game/world/canyon/circuit";
import { BAY_POSTS, BAY_SIGNS, GANTRY_POSTS, HAY_WALL, STEPS } from "@/game/world/canyon/layout";
import { PIT_LANE } from "@/game/world/canyon/sites";
import { bridgeDeckHeight } from "@/game/world/props";
import type { BouncerSpec, BridgeSpec, StepSpec } from "@/game/world/types";
import { at, box, cone, cylinder, disc, dome, faceted, merge, paint, paintFaces, paintGradient, part, rod, softBox, torus, turned, type Triangle, type Vec3 } from "../../lib/geometry";
import { PROUD, type SignSize, turnedBy, upright } from "./landmarks";
import { solid } from "./models";
import { ADOBE, TRACK } from "./palette";

const TURN = Math.PI * 2;

/** A flat face turned to be seen from above, whichever way round its corners were given. */
function seenFromAbove([a, b, c]: Triangle): Triangle {
  const up = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]);
  return up < 0 ? [a, c, b] : [a, b, c];
}

/** A flat square that stands upright and looks out along +z, its middle at the origin. */
function square(size: number): THREE.BufferGeometry {
  const h = size / 2;
  return solid([
    [
      [-h, -h, 0],
      [h, -h, 0],
      [h, h, 0],
    ],
    [
      [-h, -h, 0],
      [h, h, 0],
      [-h, h, 0],
    ],
  ]);
}

/** A model stood at a spot of the layout, turned the way the spot says. */
function stood(model: THREE.BufferGeometry, spot: { x: number; y: number; z: number; yaw: number }): THREE.BufferGeometry {
  return at(model, { r: [0, spot.yaw, 0], p: [spot.x, spot.y, spot.z] });
}

// ---------------------------------------------------------------------------
// The start gantry
// ---------------------------------------------------------------------------

const [GANTRY_FIRST, GANTRY_SECOND] = GANTRY_POSTS;
const START_LINE = roadSpot(0, 0);

/**
 * Where the gantry stands: midway between its two posts, on the lower of
 * their two feet, turned the way the karts drive. Its first post is then on
 * its own +x side, and the drivers come up to its -z face.
 */
export const GANTRY_PLACE = {
  x: (GANTRY_FIRST.x + GANTRY_SECOND.x) / 2,
  y: Math.min(GANTRY_FIRST.y, GANTRY_SECOND.y),
  z: (GANTRY_FIRST.z + GANTRY_SECOND.z) / 2,
  yaw: GANTRY_FIRST.yaw,
} as const;

/**
 * The gantry: half the way from post to post, how thick its posts are, how
 * tall it is to the tips of them, and how high the lowest thing that hangs
 * from it is: well over a kart and the eye that follows it.
 */
export const GANTRY_SIZE = {
  half: Math.hypot(GANTRY_FIRST.x - GANTRY_SECOND.x, GANTRY_FIRST.z - GANTRY_SECOND.z) / 2,
  post: 0.4,
  height: 7.75,
  clear: 5,
} as const;

/** The writing on the banner over the road, and on the board over the pit lane. */
export const GANTRY_SIGN: SignSize = { size: 1.3, weight: 0.13 };
export const PITS_SIGN: SignSize = { size: 0.8, weight: 0.085 };

/** How far along the gantry, towards its first post, a place in the world is. */
function alongGantry(x: number, z: number): number {
  return (x - GANTRY_PLACE.x) * Math.cos(GANTRY_PLACE.yaw) - (z - GANTRY_PLACE.z) * Math.sin(GANTRY_PLACE.yaw);
}

/**
 * The start gantry: two posts in red and white bands with a beam across, a
 * red banner that says START over the middle of the road above a strip of
 * black and white checks, and a blue board that says PITS over the pit lane.
 * Both are written on both faces. There are no lamps on it: nothing here
 * counts a child down.
 */
export function buildGantry(): THREE.BufferGeometry {
  const { half, post, height, clear } = GANTRY_SIZE;
  const cap = 0.15;
  const top = height - cap;
  const beam = { high: 0.28, deep: 0.3 };
  const hung = top - beam.high;
  const parts: THREE.BufferGeometry[] = [part(box(2 * half, beam.high, beam.deep), TRACK.metalDark, { p: [0, top - beam.high / 2, 0] })];

  // The posts: a dark collar in the sand, eight bands of paint and a pointed cap.
  const bands = 8;
  const band = top / bands;
  for (const side of [-1, 1]) {
    const x = side * half;
    parts.push(part(cylinder(GANTRY_FIRST.radius, GANTRY_FIRST.radius, 0.7, 10), TRACK.metalDark, { p: [x, -0.05, 0] }));
    for (let k = 0; k < bands; k++) parts.push(part(cylinder(post, post, band, 10, true), k % 2 ? TRACK.white : TRACK.red, { p: [x, (k + 0.5) * band, 0] }));
    parts.push(part(cone(post, cap, 10), TRACK.metalDark, { p: [x, top + cap / 2, 0] }));
  }

  // The banner over the road, and the strip of checks under it: twenty checks along and two up.
  const road = alongGantry(START_LINE.x, START_LINE.z);
  const banner = { wide: 5.2, thick: 0.14 };
  const check = banner.wide / 20;
  const strip = { high: 2 * check, thick: 0.1 };
  const bannerFoot = clear + strip.high;
  const bannerMiddle = (bannerFoot + hung) / 2;
  parts.push(part(box(banner.wide, hung - bannerFoot, banner.thick), TRACK.banner, { p: [road, bannerMiddle, 0] }), part(box(banner.wide, strip.high, strip.thick), TRACK.white, { p: [road, clear + strip.high / 2, 0] }));
  for (const side of [-1, 1]) {
    for (let row = 0; row < 2; row++) {
      for (let column = (row + (side > 0 ? 0 : 1)) % 2; column < 20; column += 2) {
        parts.push(part(square(check), ADOBE.letter, { r: [0, side > 0 ? 0 : Math.PI, 0], p: [road - banner.wide / 2 + (column + 0.5) * check, clear + (row + 0.5) * check, side * (strip.thick / 2 + 0.006)] }));
      }
    }
  }
  const bannerFace = banner.thick / 2 + PROUD;
  parts.push(
    part(upright("START", GANTRY_SIGN), TRACK.lettering, { p: [road, bannerMiddle, bannerFace] }),
    part(turnedBy(upright("START", GANTRY_SIGN), Math.PI), TRACK.lettering, { p: [road, bannerMiddle, -bannerFace] }),
  );

  // The board over the pit lane, on two short hangers.
  const pits = alongGantry(START_LINE.x, (PIT_LANE.north + PIT_LANE.south) / 2);
  const board = { wide: 2.3, high: 1.2, thick: 0.1, drop: 0.18 };
  const boardMiddle = hung - board.drop - board.high / 2;
  const boardFace = board.thick / 2 + PROUD;
  parts.push(
    part(box(board.wide, board.high, board.thick), TRACK.boardRim, { p: [pits, boardMiddle, 0] }),
    ...[-1, 1].map((side) => part(box(0.08, board.drop, 0.06), TRACK.metal, { p: [pits + side * 0.8, hung - board.drop / 2, 0] })),
    part(upright("PITS", PITS_SIGN), TRACK.lettering, { p: [pits, boardMiddle, boardFace] }),
    part(turnedBy(upright("PITS", PITS_SIGN), Math.PI), TRACK.lettering, { p: [pits, boardMiddle, -boardFace] }),
  );
  return merge(parts);
}

// ---------------------------------------------------------------------------
// The tyre walls
// ---------------------------------------------------------------------------

/** A stack of tyres: how far it reaches from its middle, how high it stands, and how many tyres are in it. */
export const TYRE_STACK = { radius: 0.68, height: 0.96, tyres: 3 } as const;

/**
 * A stack of three old tyres, to be drawn many times over. The tread of each
 * tyre is white and takes the paint of the place it stands (red and white by
 * turns along a wall); the shoulders between the treads, the rim round the
 * top and the hole down the middle are dark rubber.
 */
export function buildTyreStack(): THREE.BufferGeometry {
  const { radius, height, tyres } = TYRE_STACK;
  const thick = height / tyres;
  const shoulder = 0.07;
  const waist = radius - 0.16;
  const hole = { wide: 0.36, deep: 0.22 };
  const sides = 8;
  const parts: THREE.BufferGeometry[] = [
    // Down into the sand, so no gap shows on a slope.
    part(cylinder(waist, waist, 0.3, sides, true), TRACK.rubber, { p: [0, -0.15, 0] }),
    // The rim round the top, the wall of the hole and its floor.
    paint(
      faceted(
        turned(
          [
            [waist, height],
            [hole.wide, height],
            [hole.wide, height - hole.deep],
            [0, height - hole.deep],
          ],
          sides,
        ),
      ),
      TRACK.rubberLight,
    ),
  ];
  for (let k = 0; k < tyres; k++) {
    const foot = k * thick;
    parts.push(
      part(cylinder(radius, waist, shoulder, sides, true), TRACK.rubber, { p: [0, foot + shoulder / 2, 0] }),
      part(cylinder(radius, radius, thick - 2 * shoulder, sides, true), "#ffffff", { p: [0, foot + thick / 2, 0] }, 1),
      part(cylinder(waist, radius, shoulder, sides, true), TRACK.rubber, { p: [0, foot + thick - shoulder / 2, 0] }),
    );
  }
  return merge(parts);
}

// ---------------------------------------------------------------------------
// The hay bales
// ---------------------------------------------------------------------------

/** A hay bale: how long it is (along x), how deep, and how high it stands out of the sand. */
export const HAY_BALE = { length: 1.9, depth: 0.9, height: 0.9 } as const;

/** How far into the sand a bale goes. */
const HAY_SINK = 0.2;

/** An oblong bale of golden straw, tied round with two bands of red twine. */
export function buildHayBale(): THREE.BufferGeometry {
  const { length, depth, height } = HAY_BALE;
  const tall = height + HAY_SINK;
  const middle = height - tall / 2;
  return merge([
    paintGradient(at(softBox(length, tall, depth, 0.1, 1), { p: [0, middle, 0] }), TRACK.strawDark, TRACK.straw),
    ...[-1, 1].map((side) => part(box(0.07, tall + 0.02, depth + 0.02), TRACK.twine, { p: [side * length * 0.26, middle, 0] })),
  ]);
}

/** The wall of bales behind the skittles, in one piece where it stands on the island. */
export function buildHayWall(): THREE.BufferGeometry {
  return merge(HAY_WALL.map((spot) => stood(buildHayBale(), spot)));
}

// ---------------------------------------------------------------------------
// The car park
// ---------------------------------------------------------------------------

/**
 * The board of a bay's sign, which the game writes the bay's number on: how
 * wide and tall it is, how high its middle is over the sand, and how far in
 * front of the middle of its post its face is.
 */
export const BAY_BOARD = { width: 1.2, height: 1, middle: 2.15, face: 0.09 } as const;

/** A sign at the back of a bay: a blank pale board with a blue rim, held up on a post over the height of a kart. */
export function buildBaySign(): THREE.BufferGeometry {
  const { width, height, middle, face } = BAY_BOARD;
  const rim = 0.07;
  return merge([
    part(cylinder(0.14, 0.2, 0.5, 8), TRACK.metalDark, { p: [0, -0.05, 0] }),
    paint(rod([0, -0.3, 0], [0, middle + height / 2 + rim, 0], 0.07, 6), TRACK.metal),
    part(box(width + 2 * rim, height + 2 * rim, 0.04), TRACK.boardRim, { p: [0, middle, face - 0.035] }),
    part(box(width, height, 0.03), TRACK.board, { p: [0, middle, face - 0.015] }),
  ]);
}

/** A post between two bays: how thick it is and how high. */
export const BAY_POST_SIZE = { radius: 0.2, height: 0.9 } as const;

/** A short round-topped post in red and white bands, to show where one bay ends and the next begins. */
export function buildBayPost(): THREE.BufferGeometry {
  const { radius, height } = BAY_POST_SIZE;
  const crown = 0.12;
  const band = (height - crown) / 3;
  return merge([
    part(cylinder(radius, radius, band + 0.3, 8, true), TRACK.red, { p: [0, (band - 0.3) / 2, 0] }),
    part(cylinder(radius, radius, band, 8, true), TRACK.white, { p: [0, band * 1.5, 0] }),
    part(cylinder(radius, radius, band, 8, true), TRACK.red, { p: [0, band * 2.5, 0] }),
    part(dome(radius, 8, 2), TRACK.red, { s: [1, crown / radius, 1], p: [0, band * 3, 0] }),
  ]);
}

/** Every sign and post of the car park, in one piece where they stand on the island. */
export function buildBays(): THREE.BufferGeometry {
  return merge([...BAY_SIGNS.map((spot) => stood(buildBaySign(), spot)), ...BAY_POSTS.map((spot) => stood(buildBayPost(), spot))]);
}

// ---------------------------------------------------------------------------
// The winners' podium
// ---------------------------------------------------------------------------

/** The numeral on each block of the podium. */
export const PODIUM_SIGN: SignSize = { size: 0.32, weight: 0.04 };

/**
 * A block of the podium: a drum in gold, silver or bronze (the highest block
 * is first place), with a white band round its top edge and its place in
 * dark numerals on the side towards the track and the side towards the
 * village. Its flat top is exactly as high as the step Milo hops onto.
 */
export function buildPodiumBlock(step: StepSpec): THREE.BufferGeometry {
  const place = 1 + STEPS.filter((other) => other.height > step.height).length;
  const medal = [TRACK.gold, TRACK.silver, TRACK.bronze][Math.min(place, 3) - 1];
  const drum = step.radius - 0.03;
  const band = 0.06;
  const top = step.height;
  const sides = 20;
  const numeral = () => upright(String(place), PODIUM_SIGN);
  // The numeral sits just under the band.
  const middle = top - band - 0.025 - (PODIUM_SIGN.size / 2 + PODIUM_SIGN.weight);
  const face = drum + 0.012;
  return merge([
    paint(
      turned(
        [
          [drum, -0.4],
          [drum, top - band],
        ],
        sides,
      ),
      medal,
    ),
    paint(
      turned(
        [
          [drum, top - band],
          [drum, top],
          [drum - 0.1, top],
        ],
        sides,
      ),
      TRACK.white,
    ),
    paint(
      turned(
        [
          [drum - 0.1, top],
          [0, top],
        ],
        sides,
      ),
      medal,
    ),
    part(numeral(), ADOBE.letter, { p: [0, middle, face] }),
    part(turnedBy(numeral(), Math.PI), ADOBE.letter, { p: [0, middle, -face] }),
  ]);
}

// ---------------------------------------------------------------------------
// The jump ramp
// ---------------------------------------------------------------------------

/** How high what stops Milo along each side of the ramp is: a little over the rail that is drawn, so that he does not step up on it but hops over it. */
export const RAMP_RAIL = 0.45;

/**
 * The jump ramp, made for the body of a bridge: its deck runs along +z and
 * its heights are heights in the world. A solid red wedge with a yellow deck
 * that follows the slope Milo walks up, three dark arrows that point up it,
 * a lip striped red and white and a low rail along each side.
 */
export function buildRamp(bridge: BridgeSpec): THREE.BufferGeometry {
  const hw = bridge.width / 2;
  const hl = bridge.length / 2;
  const deck = (s: number) => bridgeDeckHeight(bridge, s);
  const low = deck(-hl);
  const high = deck(hl);
  const floor = bridge.startHeight - 0.45;
  const parts: THREE.BufferGeometry[] = [
    paint(
      solid(
        [
          [
            [-hw, low, -hl],
            [-hw, high, hl],
            [hw, high, hl],
          ],
          [
            [-hw, low, -hl],
            [hw, high, hl],
            [hw, low, -hl],
          ],
        ].map((face) => seenFromAbove(face as unknown as Triangle)),
      ),
      TRACK.ramp,
    ),
    // The two sides and the low end.
    paint(
      solid([
        [
          [-hw, floor, -hl],
          [-hw, floor, hl],
          [-hw, high, hl],
        ],
        [
          [-hw, floor, -hl],
          [-hw, high, hl],
          [-hw, low, -hl],
        ],
        [
          [hw, floor, -hl],
          [hw, high, hl],
          [hw, floor, hl],
        ],
        [
          [hw, floor, -hl],
          [hw, low, -hl],
          [hw, high, hl],
        ],
        [
          [-hw, floor, -hl],
          [-hw, low, -hl],
          [hw, low, -hl],
        ],
        [
          [-hw, floor, -hl],
          [hw, low, -hl],
          [hw, floor, -hl],
        ],
      ]),
      TRACK.red,
    ),
  ];
  // The lip: seven stripes, red at both ends.
  const stripes = 7;
  const stripe = bridge.width / stripes;
  for (let k = 0; k < stripes; k++) {
    const from = -hw + k * stripe;
    const to = from + stripe;
    parts.push(
      paint(
        solid([
          [
            [from, floor, hl],
            [to, floor, hl],
            [to, high, hl],
          ],
          [
            [from, floor, hl],
            [to, high, hl],
            [from, high, hl],
          ],
        ]),
        k % 2 ? TRACK.white : TRACK.red,
      ),
    );
  }
  // The arrows: each a pointed head lying on the deck, its point up the slope.
  const arrow = { reach: 0.7, thick: 0.28, from: -0.45, to: 0.45, proud: 0.012 };
  const onDeck = (x: number, s: number): Vec3 => [x, deck(s) + arrow.proud, s];
  for (const middle of [-1.8, 0, 1.8]) {
    const tip = onDeck(middle, arrow.to);
    const notch = onDeck(middle, arrow.to - arrow.thick * 1.3);
    const faces: Triangle[] = [];
    for (const side of [-1, 1]) {
      const outer = onDeck(middle + side * arrow.reach, arrow.from);
      const inner = onDeck(middle + side * (arrow.reach - arrow.thick), arrow.from);
      faces.push(seenFromAbove([tip, outer, inner]), seenFromAbove([tip, inner, notch]));
    }
    parts.push(paint(solid(faces), ADOBE.letter));
  }
  // The rails: one along each side, on two short legs.
  const inset = 0.14;
  const lift = 0.3;
  for (const side of [-1, 1]) {
    const x = side * (hw - inset);
    const ends = [-hl + 0.12, hl - 0.12];
    parts.push(paint(rod([x, deck(ends[0]) + lift, ends[0]], [x, deck(ends[1]) + lift, ends[1]], 0.04, 5), TRACK.metal));
    for (const s of [ends[0] + 0.25, ends[1] - 0.25]) parts.push(paint(rod([x, deck(s) - 0.05, s], [x, deck(s) + lift, s], 0.03, 5), TRACK.metal));
  }
  return merge(parts);
}

// ---------------------------------------------------------------------------
// The bouncy tyres
// ---------------------------------------------------------------------------

/**
 * A bouncy tyre: a fat old tractor tyre lying in the sand, with a springy
 * turquoise skin stretched over its hole at just the height Milo bounces
 * from, and a pale star in the middle of the skin.
 */
export function buildTyreBouncer(spec: BouncerSpec): THREE.BufferGeometry {
  const { capRadius: R, capHeight: H } = spec;
  const tube = 0.33;
  const ring = R - tube - 0.01;
  // The top of the tyre stands a little over the skin.
  const middle = H + 0.03 - tube;
  const blocks = 20;
  const tyre = paintFaces(at(torus(ring, tube, blocks, 8), { r: [Math.PI / 2, 0, 0], p: [0, middle, 0] }), (face) => {
    const outside = Math.hypot(face.x, face.z) > ring;
    const block = Math.floor(((Math.atan2(face.z, face.x) + Math.PI) / TURN) * blocks) % 2;
    return outside && block ? TRACK.rubberLight : TRACK.rubber;
  });
  const star: Triangle[] = [];
  const points = 5;
  const corner = (k: number): Vec3 => {
    const far = k % 2 ? 0.17 : 0.4;
    const angle = (k / (points * 2)) * TURN;
    return [Math.sin(angle) * far, H + 0.008, -Math.cos(angle) * far];
  };
  for (let k = 0; k < points * 2; k++) star.push(seenFromAbove([[0, H + 0.008, 0], corner(k), corner((k + 1) % (points * 2))]));
  return merge([tyre, part(disc(0.74, 24), TRACK.skin, { p: [0, H, 0] }), paint(solid(star), TRACK.skinMark)]);
}
