/**
 * The tall mast beside the control tower: a board at every hundred, from one
 * hundred to a thousand, just as high over the ground as a plane with that
 * number flies in Yasmin's game. It is read from the south, where her game is
 * watched from, and from the north, where the runway is. It stands on the
 * ground at nothing.
 */
import { planeUp } from "@/game/logic/highLow";
import { MAST } from "@/game/world/airfield/layout";
import { at, ball, box, merge, part, rod, turned } from "../../lib/geometry";
import { plainGlyph } from "../../minigames/glyphs";
import type { Geo } from "./kit";
import { PAINT, STONE } from "./palette";

export const MAST_NUMBERS: readonly number[] = Array.from({ length: 10 }, (_, i) => (i + 1) * 100);

/** The boards: how tall and how heavy their numbers are, how big and how thick each board is, and the colour of the five hundred and the thousand, by which one counts. */
export const MAST_BOARD = { digits: 1.1, weight: 0.12, high: 1.5, halfWide: 1.45, thick: 0.2, picked: "#ffc2a6" } as const;

/** The pole: half as thick as this at its foot and at its top, and how wide its plinth is. */
export const MAST_POLE = { foot: 0.2, top: 0.13, plinth: 0.56 } as const;
const SIDES = 8;
const LAMP = 0.2;

/** A piece of the pole between two heights, closed at both ends, which stand out a little before the boards. */
function piece(from: number, to: number, colour: string): Geo {
  const thick = (y: number) => MAST_POLE.foot + ((MAST_POLE.top - MAST_POLE.foot) * y) / MAST.height;
  return part(turned([[0.001, from], [thick(from), from], [thick(to), to], [0.001, to]], SIDES), colour);
}

/** The board at a number's height, with the number on both its sides. */
function board(n: number): Geo[] {
  const { digits, weight, high, halfWide, thick } = MAST_BOARD;
  const y = planeUp(n);
  const face = n % 500 === 0 ? MAST_BOARD.picked : PAINT.white;
  const written = plainGlyph(String(n), digits, weight).rotateX(Math.PI / 2).translate(0, 0, thick / 2 + 0.05);
  return [
    part(box(halfWide * 2, high, thick), PAINT.navy, { p: [0, y, 0] }),
    // One plate goes right through and shows on both sides.
    part(box(halfWide * 2 - 0.16, high - 0.16, thick + 0.06), face, { p: [0, y, 0] }),
    part(written.clone(), PAINT.ink, { p: [0, y, 0] }),
    part(at(written, { r: [0, Math.PI, 0] }), PAINT.ink, { p: [0, y, 0] }),
  ];
}

export function buildMast(): Geo {
  const half = MAST_BOARD.high / 2;
  const first = planeUp(MAST_NUMBERS[0]);
  /** The stripes of the pole: three of them up to the first board, and one between every two. It is thicker than the boards, and would come through the numbers if it went on behind them. */
  const lowest = [0.3, 1.1, 1.9];
  const stripes = [
    ...lowest.map((y, i) => [y, lowest[i + 1] ?? first - half + 0.02, i % 2 === 0 ? PAINT.white : PAINT.red] as const),
    ...MAST_NUMBERS.map((n) => [planeUp(n) + half - 0.02, n === 1000 ? MAST.height - LAMP : planeUp(n + 100) - half + 0.02, PAINT.red] as const),
  ];
  return merge([
    part(turned([[MAST_POLE.plinth + 0.02, -0.3], [MAST_POLE.plinth - 0.02, 0.3], [MAST_POLE.foot, 0.38]], 10), STONE.mid),
    // Four struts from the foot hold the pole.
    ...[0, 1, 2, 3].map((i) => part(rod([0.34, 0.3, 0], [0.14, 1.3, 0], 0.045, 5), PAINT.navy, { r: [0, (i + 0.5) * (Math.PI / 2), 0] })),
    ...stripes.map(([from, to, colour]) => piece(from, to, colour)),
    ...MAST_NUMBERS.flatMap(board),
    // A lamp at the very top, for whoever flies by in the evening.
    part(ball(LAMP, 1), PAINT.red, { p: [0, MAST.height - LAMP, 0] }),
  ]);
}
