import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { written } from "@/game/logic/lettering";
import { STORIES, WORDS } from "@/game/logic/storyWords";
import { pictureOf } from "@/game/world/castle/pictures";
import { storyPictureOf } from "@/game/world/castle/storyPictures";
import { Lettering, WordPicture } from "./WordPicture";

const picture = (name: string) => renderToStaticMarkup(createElement(WordPicture, { name }));
const word = (text: string) => renderToStaticMarkup(createElement(Lettering, { text }));
/** How wide the drawing of some letters is, in the size of the letters, and the window it looks through. */
function sizeOf(html: string): { wide: number; high: number; box: number[] } {
  const [, wide] = /width:([\d.]+)em/.exec(html)!;
  const [, high] = /height:([\d.]+)em/.exec(html)!;
  return { wide: Number(wide), high: Number(high), box: /viewBox="([^"]+)"/.exec(html)![1].split(" ").map(Number) };
}

describe("a word's picture on the screen", () => {
  it("is the one the scene shows, in the same colours on the same card", () => {
    for (const [name, { tone, layers }] of [...WORDS.map((w) => [w, pictureOf(w)] as const), ...STORIES.flatMap((s) => [0, 1, 2, 3, 4].map((at) => [`${s.id}:${at}`, storyPictureOf(s.id, at)] as const))]) {
      const html = picture(name);
      expect(html, name).toContain(tone);
      for (const { colour } of layers) expect(html, `${name} ${colour}`).toContain(colour);
      expect(html.match(/<polygon/g)!.length, name).toBe(layers.length);
      // It stands beside the word it shows, or on a button that says what it is.
      expect(html, name).toContain('aria-hidden="true"');
    }
  });
});

describe("letters written on the screen", () => {
  it("are the strokes the castle's signs are written in, one path to a letter", () => {
    for (const text of ["cat", "sheep", "umbrella", "sh", "j"]) {
      const paths = [...word(text).matchAll(/<path d="([^"]+)"/g)].map((m) => m[1]);
      const { letters } = written(text);
      expect(paths, text).toHaveLength(letters.length);
      letters.forEach(({ letter, strokes }, i) => expect(paths[i].match(/M/g)!.length, `${letter} of ${text}`).toBe(strokes.length));
    }
  });

  it("all stand on one line and are of one size, however tall or long the word is", () => {
    for (const text of ["cat", "sheep", "umbrella", "sh", "o", "yak"]) {
      const { wide, high, box } = sizeOf(word(text));
      expect(high, text).toBe(sizeOf(word("cat")).high);
      expect([box[1], box[3]], text).toEqual([sizeOf(word("cat")).box[1], sizeOf(word("cat")).box[3]]);
      expect(wide / high, text).toBeCloseTo(box[2] / box[3], 2);
      // The strokes are all in the window, with the breadth of the pen.
      for (const { strokes } of written(text).letters) for (const [x, y] of strokes.flat()) {
        expect(x - 0.06, text).toBeGreaterThan(box[0]);
        expect(x + 0.06, text).toBeLessThan(box[0] + box[2]);
        expect(-y - 0.06, text).toBeGreaterThan(box[1]);
        expect(-y + 0.06, text).toBeLessThan(box[1] + box[3]);
      }
    }
    expect(sizeOf(word("umbrella")).wide).toBeGreaterThan(sizeOf(word("cat")).wide * 2);
  });

  it("dots an i where a stroke is only a point", () => {
    // A point is a line to where it began: the pen's round end is what is seen.
    expect(word("i")).toMatch(/M(-?[\d.]+) (-?[\d.]+)L\1 \2/);
  });
});
