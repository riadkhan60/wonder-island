import { describe, expect, it } from "vitest";
import { STORIES, WORDS } from "@/game/logic/storyWords";
import { INKS, areaOf, type Layer } from "./drawing";
import { pictureOf } from "./pictures";
import { storyPictureOf } from "./storyPictures";

const xs = ({ points }: Layer) => points.filter((_, i) => i % 2 === 0);
const ys = ({ points }: Layer) => points.filter((_, i) => i % 2 === 1);
const corners = (layers: readonly Layer[]) => layers.reduce((sum, l) => sum + l.points.length / 2, 0);
const rgb = (hex: string) => [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16));
/** How unlike two colours look, from 0 to about 765, green counting most, as it does to the eye. */
const unlike = (a: string, b: string) => {
  const [p, q] = [rgb(a), rgb(b)];
  return Math.sqrt(2 * (p[0] - q[0]) ** 2 + 4 * (p[1] - q[1]) ** 2 + 3 * (p[2] - q[2]) ** 2);
};
/** The ground, the sea and the road, which go right across. */
const isGround = (layer: Layer) => Math.max(...xs(layer)) - Math.min(...xs(layer)) > 98;

const words = WORDS.map((word) => [word, pictureOf(word)] as const);
const stories = STORIES.flatMap((story) => story.lines.map((line, at) => [`${story.id} ${at}: ${line}`, storyPictureOf(story.id, at)] as const));

describe("the pictures of the castle's words", () => {
  it("are there for every word a child reads, and for every sentence of every story", () => {
    expect(words).toHaveLength(WORDS.length);
    expect(stories).toHaveLength(30);
    expect(() => pictureOf("dungeon")).toThrow(/dungeon/);
  });

  it("stay on their card, and are light enough to be drawn a few at a time", () => {
    for (const [name, { tone, layers }] of [...words, ...stories]) {
      expect(Object.values(INKS), name).toContain(tone);
      expect(layers.length, name).toBeGreaterThan(2);
      for (const layer of layers) for (const p of layer.points) expect(p >= -0.001 && p <= 100.001, `${name}: ${p}`).toBe(true);
    }
    for (const [name, { layers }] of words) expect(corners(layers), name).toBeLessThan(620);
    for (const [name, { layers }] of stories) expect(corners(layers), name).toBeLessThan(1250);
  });

  it("are big on it, and in its middle", () => {
    for (const [name, { layers }] of words) {
      const thing = layers.filter((l) => !isGround(l));
      const [left, right] = [Math.min(...thing.flatMap(xs)), Math.max(...thing.flatMap(xs))];
      const [top, bottom] = [Math.min(...thing.flatMap(ys)), Math.max(...thing.flatMap(ys))];
      expect(Math.max(right - left, bottom - top), name).toBeGreaterThan(66);
      expect(Math.abs((left + right) / 2 - 50), name).toBeLessThan(9);
      expect(Math.abs((top + bottom) / 2 - 50), name).toBeLessThan(15);
    }
  });

  it("stand out from what is behind them", () => {
    for (const [name, { tone, layers }] of words) {
      const thing = layers.filter((l) => !isGround(l));
      const most = Math.max(...thing.map((l) => areaOf(l)));
      // Whatever is nearly as big as the biggest shape, or half as big, can be told from the ground.
      const plain = thing.filter((l) => areaOf(l) > most / 3 && unlike(l.colour, tone) > 90);
      expect(plain.length, name).toBeGreaterThan(0);
    }
  });

  it("change from one of a story to the next", () => {
    for (const story of STORIES) {
      const five = story.lines.map((_, at) => JSON.stringify(storyPictureOf(story.id, at).layers));
      expect(new Set(five).size, story.id).toBe(5);
    }
  });
});
