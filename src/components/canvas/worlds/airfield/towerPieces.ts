/**
 * What High and Low is played with, beside the friends' planes and the mast:
 * the card with a plane's number that hangs under it, the cloud it waits in,
 * the lines that go from the numbers of the mast across the sky, and the two
 * numbers that a plane belongs between. Everything is looked at from the south.
 * No React in here: only shapes.
 */
import * as THREE from "three";
import { planeUp } from "@/game/logic/highLow";
import { MAST } from "@/game/world/airfield/layout";
import { WAITING_SKY } from "@/game/world/airfield/sites";
import { at, ball, box, clipBelow, extrude, merge, paint, paintGradient, part, type Vec3 } from "../../lib/geometry";
import { plainGlyph } from "../../minigames/glyphs";
import { bar, type Geo } from "./kit";
import { MAST_BOARD, MAST_NUMBERS } from "./mast";
import { PAINT, PUFF } from "./palette";
import { CARD } from "./waiting";

/** A number on a plate, that stands up and looks to the south: the middle of the plate at `middle`. */
function plate(n: number, { halfWide, high, digits, weight, face, edge, thick }: { halfWide: number; high: number; digits: number; weight: number; face: string; edge: number; thick: number }, middle: Vec3): Geo[] {
  const [x, y, z] = middle;
  return [
    part(box(halfWide * 2, high, thick), PAINT.navy, { p: middle }),
    part(box((halfWide - edge) * 2, high - edge * 2, thick + 0.05), face, { p: middle }),
    part(plainGlyph(String(n), digits, weight).rotateX(Math.PI / 2), PAINT.ink, { p: [x, y, z + thick / 2 + 0.045] }),
  ];
}

// ---------------------------------------------------------------------------
// The cards
// ---------------------------------------------------------------------------

/** How thick a card is and how broad its edge; where its strings are tied, to the sides, and how far they go up into the floats of the plane; and the points at both its sides, how far they stand out and how high they are. */
const PAPER = { thick: 0.1, edge: 0.1, string: 0.62, up: 0.2, point: 0.2, pointHigh: 0.5 } as const;
/** The middle of a card, under the wheels of its plane. */
const MIDDLE = -(CARD.gap + CARD.halfHigh);

/** A plane's number on its card, as it hangs under the plane: its wheels at nothing. The points at the sides tell which height is meant: that of its middle. */
export function buildCard(n: number): Geo {
  const { halfWide, halfHigh, gap, weight } = CARD;
  const { thick, edge, string, up, point, pointHigh } = PAPER;
  const tip = new THREE.Shape([new THREE.Vector2(-0.05, -pointHigh / 2), new THREE.Vector2(point, 0), new THREE.Vector2(-0.05, pointHigh / 2)]);
  return merge([
    ...plate(n, { halfWide, high: halfHigh * 2, digits: n >= 1000 ? CARD.four : CARD.digits, weight, face: PAINT.white, edge, thick }, [0, MIDDLE, 0]),
    ...[0, Math.PI].map((turn) => part(extrude(tip, thick * 0.8), PAINT.navy, { p: [turn === 0 ? halfWide : -halfWide, MIDDLE, 0], r: [0, 0, turn] })),
    ...[-1, 1].map((side) => bar([side * string, -gap - 0.03, 0], [side * string, up, 0], 0.03, PAINT.navy, 4)),
  ]);
}

/** How broad the frame round a card is that is picked out or lit, how far it goes under the card's edge, and how far it stands out before it. */
const FRAME = { broad: 0.24, under: 0.06, out: 0.1 } as const;

/** A frame round a card, which hangs where the card does. */
export function buildCardFrame(colour: string): Geo {
  const { broad, under, out } = FRAME;
  const [wide, high] = [CARD.halfWide - under, CARD.halfHigh - under];
  const deep = PAPER.thick + out;
  return merge([
    ...[-1, 1].map((side) => part(box(broad, (high + broad) * 2, deep), colour, { p: [side * (wide + broad / 2), MIDDLE, out / 2] })),
    ...[-1, 1].map((side) => part(box(wide * 2, broad, deep), colour, { p: [0, MIDDLE + side * (high + broad / 2), out / 2] })),
  ]);
}

// ---------------------------------------------------------------------------
// The clouds
// ---------------------------------------------------------------------------

/** The puffs of a cloud: the middle of each and how big it is. The big ones are before the plane that waits behind them. */
const PUFFS: readonly (readonly [x: number, y: number, z: number, radius: number])[] = [
  [0.05, 0.95, 1.05, 1.35],
  [-1.15, 0.85, 0.95, 1.15],
  [1.25, 0.8, 0.95, 1.15],
  [-1.85, 0.72, 0.6, 0.84],
  [1.88, 0.66, 0.6, 0.86],
  [-0.65, 1.62, 0.65, 0.95],
  [0.85, 1.55, 0.6, 0.85],
];
/** How far under the wheels of the plane a cloud is flat. */
const FLAT = -0.14;

/** A cloud that a plane waits in till it is called, the wheels of the plane at nothing. */
export function buildHideout(): Geo {
  const puffs = PUFFS.map(([x, y, z, radius], i) => at(ball(radius, 2), { p: [x, y, z], r: [i, i * 2, 0] }));
  return paintGradient(clipBelow(merge(puffs.map((puff) => paint(puff, "#ffffff"))), FLAT), PUFF.below, PUFF.top);
}

// ---------------------------------------------------------------------------
// The lines, and the two numbers of the last round
// ---------------------------------------------------------------------------

/** Where the lines begin and end, and where the middle of the two plates is, to the east of the mast. */
export const SPAN = { from: MAST_BOARD.halfWide + 0.1, to: WAITING_SKY.to - MAST.x + CARD.halfWide + 0.35, plate: 3.6 } as const;
/** How thick a line is, and how far behind the cards. */
const LINE = { thick: 0.1, behind: 0.22 } as const;

/** A flat band that looks to the south. */
function band(from: number, to: number, y: number, high: number, z: number, colour: string): Geo {
  const flat = new THREE.PlaneGeometry(to - from, high).toNonIndexed();
  flat.deleteAttribute("uv");
  return part(flat, colour, { p: [(from + to) / 2, y, z] });
}

/** The lines from every number of the mast across the sky, the foot of the mast at nothing; those of the five hundred and the thousand in the colour of their boards. */
export const buildGuides = (): Geo => merge(MAST_NUMBERS.map((n) => band(SPAN.from, SPAN.to, planeUp(n), LINE.thick, -LINE.behind, n % 500 === 0 ? MAST_BOARD.picked : PAINT.white)));

/** The two plates: their size, how tall and how heavy their numbers are, and their colours; `line` is that of the lines that go on from them. */
export const BOUND = { halfWide: 1.8, high: 1.75, digits: 1.2, weight: 0.14, face: "#ffcf3a", line: "#ffb000", thick: 0.12 } as const;

/** The two numbers a plane belongs between, each at its own height beside the mast, with a line across the row: the lower plate hangs under its line and the upper one stands on it, so that the room for the plane is left free. */
export function buildBetween(low: number, high: number): Geo {
  const { halfWide, high: tall, digits, weight, face, line, thick } = BOUND;
  return merge(
    ([[low, -1], [high, 1]] as const).flatMap(([n, way]) => [
      ...plate(n, { halfWide, high: tall, digits, weight, face, edge: 0.09, thick }, [SPAN.plate, planeUp(n) + (way * tall) / 2, 0]),
      band(SPAN.from, SPAN.to, planeUp(n) + way * LINE.thick * 0.8, LINE.thick * 1.6, -LINE.behind + 0.03, line),
    ]),
  );
}

/** The strip of sky between the two lines, a metre wide and high till it is stretched to its size. */
export const buildStrip = (): Geo => band(-0.5, 0.5, 0, 1, 0, BOUND.face);

/** Where it belongs: its middle, from the foot of the mast, and its size. */
export const stripOf = (low: number, high: number): { x: number; y: number; z: number; wide: number; high: number } => ({
  x: (SPAN.from + SPAN.to) / 2,
  y: (planeUp(low) + planeUp(high)) / 2,
  z: -LINE.behind - 0.03,
  wide: SPAN.to - SPAN.from,
  high: planeUp(high) - planeUp(low),
});
