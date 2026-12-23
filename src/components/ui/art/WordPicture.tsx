import { memo } from "react";
import { written, type Point } from "@/game/logic/lettering";
import { withinCard } from "@/game/world/castle/drawing";
import { CARD_CORNER, pictureOf } from "@/game/world/castle/pictures";
import { storyPictureOf } from "@/game/world/castle/storyPictures";
import { cx } from "../kit/cx";

/**
 * What Storybook Castle has to be read, on the screen: the pictures of its
 * words and stories, and its letters. Both come from the drawings and the
 * strokes the scene is made of, so a word on a button is the word on the
 * banner, in the hand a child is taught to write.
 */

const pairs = (points: readonly number[]) => points.map((v, i) => `${Math.round(v * 10) / 10}${i % 2 === 0 ? "," : " "}`).join("").trim();

/** The picture of a word, or one of a story's five: "cat", or "seed:2". It is always beside its word, or on a button that says what it is. */
export const WordPicture = memo(function WordPicture({ name, className }: { name: string; className?: string }) {
  const [what, at] = name.split(":");
  const { tone, layers } = at === undefined ? pictureOf(what) : storyPictureOf(what, Number(at));
  return (
    <svg className={cx("word-picture", className)} viewBox="0 0 100 100" aria-hidden="true">
      <rect width="100" height="100" rx={CARD_CORNER} fill={tone} />
      {withinCard(layers, CARD_CORNER).map(({ colour, points }, i) => (
        <polygon key={i} points={pairs(points)} fill={colour} />
      ))}
    </svg>
  );
});

/** Half the breadth of the pen, and the room left round what it writes, in the size of the letters. */
const PEN = 0.068;
const ROOM = 0.08;
/** From the top of a tall letter to the end of a tail: the same for every word, so that all of them stand on one line. */
const HIGH = 1 + 2 * ROOM;

const place = ([x, y]: Point) => `${Math.round(x * 1000) / 1000} ${Math.round(-y * 1000) / 1000}`;
/** One stroke of the pen. A dot is a line to where it began: the round end of the pen is what is seen of it. */
const inked = (stroke: readonly Point[]) => `M${place(stroke[0])}${(stroke.length > 1 ? stroke.slice(1) : stroke).map((p) => `L${place(p)}`).join("")}`;

/** Some letters or a word, written out in strokes, as big as the type around it. */
export const Lettering = memo(function Lettering({ text, className }: { text: string; className?: string }) {
  const { letters, width } = written(text);
  const wide = width + 2 * ROOM;
  return (
    <svg
      className={cx("lettering", className)}
      viewBox={`${(-wide / 2).toFixed(3)} ${-HIGH / 2} ${wide.toFixed(3)} ${HIGH}`}
      style={{ width: `${wide.toFixed(3)}em`, height: `${HIGH}em` }}
      fill="none"
      stroke="currentColor"
      strokeWidth={PEN * 2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {letters.map(({ strokes }, i) => (
        <path key={i} d={strokes.map(inked).join("")} />
      ))}
    </svg>
  );
});
