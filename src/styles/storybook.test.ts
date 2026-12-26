/** The storybook in every window: its five buttons, the room for the picture and the words, and the list of everybody. */
import { describe, expect, it } from "vitest";
import { partsOf, pixels, rulesFor, styleRules, toldTo } from "@/test/styles";
import { WINDOWS, everywhere, over, type Box, type Rim } from "@/test/windows";

const SHEETS = ["controls.css", "sheets.css", "storybook.css"].flatMap(styleRules);

/** The least a small finger needs, and what the buttons of a page have. */
const FINGER = 60;
/** "Read to me" in letters as wide as they are high, and its picture with the gap beside that, as measured. */
const READ = { words: 5.05, picture: 1.75 };
/** The name of the book in the same measure, and the longer of its two words. */
const NAME = { whole: 10.5, word: 5.6 };
/** The lip under a button. */
const LIP = 6;

type Told = Record<string, string>;

/** Where everything of an open page is, from the stylesheets alone. `letters` is how high the browser is told to make its letters; most people leave them at 16. */
function bookIn(wide: number, high: number, rim: Rim, letters = 16) {
  // The rules ask how many letters fit into the window.
  const [across, up] = [(wide * 16) / letters, (high * 16) / letters];
  const rules = rulesFor(SHEETS, across, up);
  /** What one thing is told that has these classes. */
  const told = (...names: string[]): Told => toldTo(rules, across, up, (selector) => names.some((name) => selector === name || selector === `.story ${name}`));
  const names = { rem: letters, "safe-top": rim.top, "safe-right": rim.right, "safe-bottom": rim.bottom, "safe-left": rim.left, drop: LIP };
  const px = (length: string | undefined, whole = 0) => pixels((length ?? "0px").replace(/dvh/g, "vh"), wide, high, { ...names, "100%": whole });

  const sheet = told(".sheet", ".sheet--wide", ".sheet--story");
  const size = { wide: px(sheet["inline-size"]), high: px(sheet["block-size"]) };
  const book: Box = { left: (wide - size.wide) / 2, right: (wide + size.wide) / 2, top: (high - size.high) / 2, bottom: (high + size.high) / 2 };
  const cover = px(told(".story")["padding-block-start"]);
  const paper: Box = { left: book.left + cover, right: book.right - cover, top: book.top + cover, bottom: book.bottom - cover };

  /** A button that has its place at an edge of the book. */
  const pinned = (...classes: string[]): Box => {
    const says = told(".btn", ".btn--round", ...classes);
    const across = Math.max(px(says["min-inline-size"]), px(says["inline-size"]));
    const up = Math.max(px(says["min-block-size"]), px(says["block-size"]));
    const [start, end] = [says["inset-inline-start"], says["inset-inline-end"]];
    const left = start && start !== "auto" ? book.left + px(start) : book.right - px(end) - across;
    if (says["margin-block-start"] === "auto") return { left, right: left + across, top: (book.top + book.bottom - up) / 2, bottom: (book.top + book.bottom + up) / 2 };
    const top = says["inset-block-start"] ? book.top + px(says["inset-block-start"]) : book.bottom - px(says["inset-block-end"]) - px(says["margin-block-end"]) - up;
    return { left, right: left + across, top, bottom: top + up };
  };
  const corner = (name: string): Box => {
    const { left, right, top } = pinned(name);
    // The button in its form is as big as every round one.
    const big = px(told(".btn")["min-block-size"]);
    return name === ".story__close" ? { left: right - big, right, top, bottom: top + big } : { left, right: left + big, top, bottom: top + big };
  };

  const spread = told(".story__spread");
  const [rows, columns] = spread["grid-template"].split(/ \/ (?=[^"]*$)/);
  const beside = /picture (tale|words)/.test(rows);
  const words = told(".story__words");
  const read = told(".btn", ".btn--sun", ".story__read");
  const type = px(read["font-size"] ?? / (\S+rem) /.exec(` ${read.font} `)![1]);
  // Where there is no room for its words they are only heard, and it is a round button with a picture.
  const hasWords = told(".story__read span")["clip-path"] === undefined;
  const readWide = Math.max(px(read["min-inline-size"]), hasWords ? (READ.words + READ.picture) * type + 2 * px(read["padding-inline-start"].replace(/([\d.]+)em/, (_, times: string) => `${Number(times) * type}px`)) + 8 : 0);

  const box: Record<"list" | "close" | "back" | "next" | "read" | "picture" | "words", Box> = {} as never;
  box.list = corner(".story__list");
  box.close = corner(".story__close");
  if (!beside) {
    // Upright: the picture, the words, and the row of buttons under them.
    const side = told(".btn", ".btn--round", ".story__turn", ".story__turn--back");
    const other = told(".btn", ".btn--round", ".story__turn", ".story__turn--next");
    const [across, up] = [px(side["min-inline-size"]), px(side["min-block-size"])];
    const foot = paper.bottom - px(side["margin-block-end"]);
    box.back = { left: paper.left + px(side["margin-inline-start"]), right: paper.left + px(side["margin-inline-start"]) + across, top: foot - up, bottom: foot };
    box.next = { left: paper.right - px(other["margin-inline-end"]) - across, right: paper.right - px(other["margin-inline-end"]), top: foot - up, bottom: foot };
    const middle = (box.back.right + box.next.left) / 2;
    box.read = { left: middle - readWide / 2, right: middle + readWide / 2, top: foot - px(read["min-block-size"]), bottom: foot };
    const share = px(/minmax\(0, ([\d.]+%)\)/.exec(rows)![1], paper.bottom - paper.top);
    box.picture = { ...paper, bottom: paper.top + share };
    box.words = { left: paper.left + px(words["padding-inline-start"]), right: paper.right - px(words["padding-inline-end"]), top: box.picture.bottom, bottom: foot - up - px(side["margin-block-start"]) };
  } else {
    box.back = pinned(".story__turn", ".story__turn--back");
    box.next = pinned(".story__turn", ".story__turn--next");
    const [one, two] = partsOf(spread["grid-template-columns"] ?? columns).map((part) => Number(/([\d.]+)fr/.exec(part)![1]));
    const fold = paper.left + ((paper.right - paper.left) * one) / (one + two);
    box.picture = { ...paper, right: fold };
    if (read.position === "absolute") {
      box.read = pinned(".story__read");
      box.words = { ...paper, left: fold + px(words["padding-inline-start"]), right: paper.right - px(words["padding-inline-end"]) };
    } else {
      // The profile under it may be long; then it is that which goes on out of sight, and not the picture that gets small.
      box.picture.bottom = paper.top + px(/minmax\(([\w.]+), 1fr\)/.exec(rows)![1]);
      const tale = told(".story__tale");
      const foot = paper.bottom - px(read["margin-block-end"]);
      box.read = { left: (fold + paper.right - readWide) / 2, right: (fold + paper.right + readWide) / 2, top: foot - px(read["min-block-size"]), bottom: foot };
      box.words = { left: fold + px(tale["padding-inline-start"]), right: paper.right - px(tale["padding-inline-end"]), top: paper.top, bottom: box.read.top - px(read["margin-block-start"]) };
    }
  }
  return { ...box, book, paper, told, px };
}

const BUTTONS = ["list", "close", "back", "read", "next"] as const;

describe("a page of the storybook", () => {
  it("has its five buttons on the screen, clear of a notch and of the bar at its foot, big enough, and none over another", () => {
    const wrong: string[] = [];
    for (const { wide, high, rim, name } of everywhere([true])) {
      const page = bookIn(wide, high, rim);
      for (const one of BUTTONS) {
        const { left, right, top, bottom } = page[one];
        if (![left, right, top, bottom].every(Number.isFinite)) wrong.push(`${name}: ${one} is nowhere`);
        if (left < rim.left - 6 || right > wide - rim.right + 6 || top < Math.min(rim.top, 12) - 0.5 || bottom + LIP > high - rim.bottom + LIP + 0.5) wrong.push(`${name}: ${one} at ${[left, top, right, bottom].map(Math.round)}`);
        if (right - left < FINGER || bottom - top < FINGER) wrong.push(`${name}: ${one} is ${Math.round(right - left)}x${Math.round(bottom - top)}`);
        for (const other of BUTTONS) if (one < other && over({ ...page[one], bottom: bottom + LIP }, page[other])) wrong.push(`${name}: ${one} and ${other}`);
      }
    }
    expect(wrong).toEqual([]);
  });

  it("keeps its buttons apart and on the screen for whoever has bigger letters, up to half as big again", () => {
    const wrong: string[] = [];
    // The narrowest is a phone that is folded shut.
    for (const letters of [20, 24])
      for (const [wide, high] of [[280, 653], ...WINDOWS]) {
        const page = bookIn(wide, high, { left: 12, top: 12, right: 12, bottom: 12 }, letters);
        for (const one of BUTTONS) {
          const { left, right, top, bottom } = page[one];
          const name = `${wide}x${high} at ${letters}: ${one}`;
          if (![left, right, top, bottom].every(Number.isFinite)) wrong.push(`${name} is nowhere`);
          if (left < 0 || right > wide || top < 0 || bottom + LIP > high) wrong.push(`${name} at ${[left, top, right, bottom].map(Math.round)}`);
          if (right - left < FINGER || bottom - top < FINGER) wrong.push(`${name} is ${Math.round(right - left)}x${Math.round(bottom - top)}`);
          for (const other of BUTTONS) if (one < other && over({ ...page[one], bottom: bottom + LIP }, page[other])) wrong.push(`${name} and ${other}`);
        }
      }
    expect(wrong).toEqual([]);
  });

  it("has the picture and the words beside or under each other, both with room enough, and no button over the words", () => {
    const wrong: string[] = [];
    for (const { wide, high, rim, name } of everywhere([true])) {
      const { picture, words, ...page } = bookIn(wide, high, rim);
      const size = ({ left, right, top, bottom }: Box) => [right - left, bottom - top];
      const [seen, free] = [size(picture), size(words)];
      if (seen[0] < 220 || seen[1] < 190) wrong.push(`${name}: the picture has ${seen.map(Math.round)}`);
      if (free[0] < 210 || free[1] < 170) wrong.push(`${name}: the words have ${free.map(Math.round)}`);
      if (over(picture, words)) wrong.push(`${name}: the words are over the picture`);
      for (const one of BUTTONS) if (over(page[one], words)) wrong.push(`${name}: ${one} over the words`);
    }
    expect(wrong).toEqual([]);
  });

  it("draws the keyboard's ring for a profile that goes on out of sight, whose own would fade out with its words", () => {
    // The keyboard can stop at whatever scrolls and has no button in it.
    const { outline } = styleRules("theme.css").find(({ selector }) => selector.endsWith(":focus-visible"))!.says;
    const scrolling = WINDOWS.filter(([wide, high]) => {
      const rules = rulesFor(SHEETS, wide, high);
      const told = (name: string) => toldTo(rules, wide, high, (selector) => selector === name);
      const profile = told(".story__profile");
      if (profile["overflow-y"] !== "auto") return false;
      expect(profile["mask-image"]).toContain("transparent");
      expect(told(".story__profile:focus-visible").outline).toBe("none");
      const ring = told(".story__spread:has(.story__profile:focus-visible)::before");
      expect(ring).toMatchObject({ content: '""', "grid-area": profile["grid-area"], outline });
      return true;
    });
    expect(scrolling.length).toBeGreaterThan(100);
  });

  it("is a book of two pages in a wide window, and a picture over its words in a high one", () => {
    const beside = (wide: number, high: number) => {
      const { picture, words } = bookIn(wide, high, { left: 12, top: 12, right: 12, bottom: 12 });
      return words.left >= picture.right;
    };
    for (const [wide, high] of WINDOWS) expect(beside(wide, high), `${wide}x${high}`).toBe(wide >= 1.25 * high);
  });
});

describe("the list of everybody", () => {
  it("has its name and its islands clear of a notch, and of the two buttons over them", () => {
    const wrong: string[] = [];
    for (const { wide, high, rim, name } of everywhere([true])) {
      const { list, close, book, paper, told, px } = bookIn(wide, high, rim);
      /** How much of a part stands free at one side of the paper. */
      const free = (part: string, side: "start" | "end") => px(told(part)[`margin-inline-${side}`]) + px(told(part)[`padding-inline-${side}`]);
      const row: Box = {
        left: paper.left + px(told(".story__islands")["margin-inline-start"]),
        right: paper.right - px(told(".story__islands")["margin-inline-end"]),
        top: paper.top + px(told(".story__contents")["padding-block-start"]) + px(told(".story__islands")["padding-block-start"]),
        bottom: 0,
      };
      row.bottom = row.top + px(told(".story__island")["block-size"]);
      if (row.top < rim.top) wrong.push(`${name}: the islands are ${Math.round(row.top)} from the top`);
      for (const button of [list, close]) if (over(row, { ...button, bottom: button.bottom + LIP })) wrong.push(`${name}: the islands are under a button`);

      const title = told(".story__all");
      if (title["clip-path"] !== "inset(50%)") {
        const box: Box = { left: book.left + px(title["inset-inline-start"]), right: book.right - px(title["inset-inline-end"]), top: book.top + px(title["inset-block-start"]), bottom: 0 };
        // On a narrow phone it takes two lines.
        const lines = box.right - box.left < NAME.whole * px(title["font-size"]) ? 2 : 1;
        const words = lines * px(title["line-height"].replace(/^([\d.]+)$/, (_, times: string) => `${Number(times) * px(title["font-size"])}px`));
        if (title["block-size"]) box.top += (px(title["block-size"]) - words) / 2;
        box.bottom = box.top + words;
        if (box.top < rim.top) wrong.push(`${name}: the name is ${Math.round(box.top)} from the top`);
        if (box.right - box.left < NAME.word * px(title["font-size"])) wrong.push(`${name}: the name has ${Math.round(box.right - box.left)}`);
        for (const [what, other] of Object.entries({ list, close, row })) if (over(box, other)) wrong.push(`${name}: the name is over the ${what}`);
      }

      for (const side of ["start", "end"] as const) for (const part of [".story__islands", ".story__everybody"]) {
        const [out, needs] = side === "start" ? [paper.left, rim.left] : [wide - paper.right, rim.right];
        if (out + free(part, side) < needs - 0.5) wrong.push(`${name}: ${part} is ${Math.round(out + free(part, side))} from the ${side}`);
      }
      // Room for a row of faces at least, and for so much of the next that one sees that there are more.
      const [first, isle] = [told(".story__everybody"), told(".story__isle")];
      const left = paper.bottom - row.bottom - px(told(".story__islands")["padding-block-end"]) - 3 - px(first["padding-block-start"]) - 1.15 * px(isle["font-size"]) - px(isle["margin-block-end"]);
      if (left < 150) wrong.push(`${name}: the faces have ${Math.round(left)}`);
    }
    expect(wrong).toEqual([]);
  });
});
