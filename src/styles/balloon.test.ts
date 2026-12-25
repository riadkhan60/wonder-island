/** The balloon's card on every screen: with a place for every world, and two for the last chapter, each has to be big enough for a picture to be seen on it. */
import { describe, expect, it } from "vitest";
import { ALL_WORLDS } from "@/game/world/worlds";
import { pixels, rulesAt, styleRules } from "@/test/styles";

const SHEET = styleRules("balloon.css");
const PLACES = ALL_WORLDS.length + 2;
/** What the edge of the screen keeps free on either side, as everywhere (see tokens.css). */
const SAFE = 12;
/** So high a place has to be for a picture of 26 pixels, with a name on two lines under it. */
const LEAST = 69.5;

const range = (from: number, to: number, step: number) => Array.from({ length: Math.floor((to - from) / step) + 1 }, (_, i) => from + i * step);
/** Phones held upright, from a folding phone's outer screen up, with and without the browser's bars; tablets; phones held sideways; and windows. */
const SIZES: readonly (readonly [number, number])[] = [
  ...[280, 300, 320, 344, 360, 375, 390, 412, 430, 480].flatMap((wide) => range(480, 1000, 5).map((high) => [wide, high] as const)),
  ...[540, 576, 600, 768, 834, 1024].flatMap((wide) => range(720, 1400, 20).map((high) => [wide, high] as const)),
  ...[480, 568, 640, 667, 740, 800, 844, 932, 1000].flatMap((wide) => range(280, 470, 5).map((high) => [wide, high] as const)),
  ...[1024, 1280, 1440, 1920, 2560].flatMap((wide) => range(470, 1440, 10).map((high) => [wide, high] as const)),
];

/** How big a place on the card is, and how much of the screen's height the card takes. */
function cardOn(wide: number, high: number) {
  const all = rulesAt(SHEET, wide, high);
  const names: Record<string, string | number> = {
    "seen-vh": high / 100,
    "safe-left": SAFE,
    "safe-right": SAFE,
    "rows-of-four": Math.ceil(PLACES / 4),
    "rows-of-seven": Math.ceil(PLACES / 7),
  };
  for (const [name, value] of [...Object.entries(all[".sheet--worlds"]), ...Object.entries(all[".worlds"])]) if (name.startsWith("--") && name !== "--seen-vh") names[name.slice(2)] = value;
  const px = (length: string) => pixels(length, wide, high, names);
  const place = px(all[".world"]["block-size"]);
  const rows = px("var(--down)");
  return { place, across: px(all[".world"]["inline-size"]), all: rows * place + (rows - 1) * px("var(--gap)") + px("var(--around)") };
}

describe("the balloon's card", () => {
  it("has all its places in view at once, each big enough for its picture and for a small finger", () => {
    const wrong = SIZES.flatMap(([wide, high]) => {
      const { place, across, all } = cardOn(wide, high);
      return [place < LEAST && `${wide}x${high}: a place is ${place.toFixed(1)} high`, across < 60 && `${wide}x${high}: a place is ${across.toFixed(1)} wide`, all > high + 1 && `${wide}x${high}: ${(all - high).toFixed(1)} too much`].filter((one) => one !== false);
    });
    expect(wrong.slice(0, 5), `${wrong.length} of ${SIZES.length}`).toEqual([]);
  });
});
