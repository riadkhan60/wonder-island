/** Games played at a bench, with the words in a column at the left: what stands in that column has room for all that is in it. */
import { describe, expect, it } from "vitest";
import { pixels, rulesAt, styleRules } from "@/test/styles";

const ALL = ["controls.css", "hud.css", "garden.css", "city.css"].flatMap((file) => styleRules(file));
const rem = (size: string) => Number(/^[\d.]+(?=rem)/.exec(size)![0]);

describe("the column of words beside a bench", () => {
  const SIZES = [[1024, 768], [1180, 820], [1280, 720], [1366, 768], [1920, 1080]];

  /** The garden's cards of keys are one line elsewhere: at the wings to paint that line was longer than the column is wide, and "Paint it" ran out over the edge. */
  it("breaks the card of keys into rows where one is longer than the column", () => {
    for (const [wide, high] of SIZES) {
      const all = rulesAt(ALL, wide, high);
      expect(all[".hints--garden"]["flex-wrap"], `${wide} × ${high}`).toBe("nowrap");
      expect(all[".activity[data-bench] .hints--action"], `${wide} × ${high}`).toMatchObject({ "max-inline-size": "var(--city-column)", "flex-wrap": "wrap" });
    }
  });

  /** The card's own margins, the face, two gaps, and "4 rows of" in its frame, which in the running game is 4.15 times as wide as its letters are big: the drawing gets the rest. */
  it("draws what is asked for no wider than the longest words beside it allow", () => {
    for (const [wide, high] of [...SIZES, [568, 320], [640, 360], [667, 375], [740, 360], [844, 390], [800, 700]]) {
      const all = rulesAt(ALL, wide, high);
      const bench = (what: string) => ({ ...all[what], ...all[`.activity[data-bench] ${what}`] });
      const [card, sum] = [bench(".task"), bench(".task__sum")];
      const [, right, , left] = card.padding.split(" ").map(rem);
      const frame = 2 * (rem(sum["padding-inline"] ?? sum.padding.split(" ")[1]) + parseFloat(sum["border-width"] ?? sum.border) / 16);
      const beside = left + right + rem(bench(".task__face")["inline-size"]) + 2 * rem(card.gap) + frame + 4.15 * rem(sum["font-size"]);
      expect(bench(".task__picture > .picture__wide")["max-inline-size"], `${wide} × ${high}`).toBe("calc(var(--city-column) - var(--city-words))");
      expect(rem(all[".activity[data-bench]"]["--city-words"]), `${wide} × ${high}`).toBeGreaterThanOrEqual(beside);
      // And something is left of it, that can still be seen.
      const column = Math.min(Math.max(15, (0.36 * wide) / 16), 24);
      expect(column - rem(all[".activity[data-bench]"]["--city-words"]), `${wide} × ${high}`).toBeGreaterThan(3.4);
    }
  });

  /** Some of the longest that are said there, each so many times as wide as its letters are big. */
  const SENTENCES = {
    "That is three rows of three.": 12.3,
    "Let's make four rows of five!": 12.72,
    "The boat is longer than that.": 12.98,
    "Look for the glowing number!": 13.24,
    "Let's count the rows together!": 13.6,
    "Ten skittles! Knock them down!": 13.77,
  };

  /** What is said stands under the card and ends where the buttons begin. With every sentence broken in two it had four lines, and the last was behind them. */
  it("has a line for each sentence that is said, on a phone held sideways", () => {
    for (const [wide, high] of [[568, 320], [640, 320], [640, 300], [667, 331], [720, 300], [740, 280]]) {
      const said = rulesAt(ALL, wide, high)[".activity[data-bench] .said span"];
      const column = 16 * Math.min(Math.max(15, (0.36 * wide) / 16), 24);
      const [, side] = said.padding.split(" ").map(rem);
      const room = column - 2 * (16 * side + parseFloat(said["border-width"]));
      for (const [sentence, times] of Object.entries(SENTENCES)) expect(times * 16 * rem(said["font-size"]), `"${sentence}" at ${wide} × ${high}`).toBeLessThanOrEqual(room);
    }
  });

  /** With the browser's bars on the screen as well, Dot's card and her buttons leave 46 px between them. */
  it("has room for two such lines on the lowest screens", () => {
    for (const [wide, high] of [[640, 300], [720, 300], [740, 280]]) {
      const said = rulesAt(ALL, wide, high)[".activity[data-bench] .said span"];
      const above = rem(said["padding-block"] ?? said.padding.split(" ")[0]);
      expect(2 * (1.15 * 16 * rem(said["font-size"]) + 16 * above + parseFloat(said["border-width"])), `${wide} × ${high}`).toBeLessThanOrEqual(46);
    }
  });
});

describe("Seed Rows on the smallest phone held sideways", () => {
  /** Two steppers leave 99 px there for the big button. "Plant" is 2.68 times as wide as its letters are big, and beside its seedling it stuck out at both ends. */
  it("has the seedling over the word on the button, and both inside it", () => {
    const all = rulesAt(ALL, 568, 320);
    const go = { ...all[".btn--xl"], ...all[".btn.garden-pad__go"], ...all['.garden-pad[data-steppers="2"] .btn.garden-pad__go'] };
    expect(go["flex-direction"]).toBe("column");
    const [letters, edge, seedling] = [16 * rem(go["font-size"]), parseFloat(go["border-width"]), 35];
    expect(Math.max(seedling, 2.68 * letters) + 2 * (16 * rem(go["padding-inline"]) + edge)).toBeLessThanOrEqual(99);
    expect(seedling + 1.2 * letters + 2 * edge).toBeLessThanOrEqual(16 * rem(go["min-block-size"]));
  });
});

describe("the Hover Cup on the smallest phone held upright", () => {
  /** What is said there is beside Hop, from 187 px down, and Back begins at 305. "Turn round! The race goes the other way!" has three lines if "the other way!" fits, 6.58 times as wide as its letters are big. */
  it("ends what is said above the pedals", () => {
    const [wide, high] = [320, 512];
    const all = rulesAt(ALL, wide, high);
    const race = '.activity:is([data-game="hovering"], [data-game="zooming"])';
    const px = (length: string) => pixels(length, wide, high, { "100%": wide - 24, "steer-edge": 0.85 * 16, ...Object.fromEntries(Object.entries(all[race]).map(([name, value]) => [name.replace("--", ""), value])) });
    const said = { ...all[":is(.cheer, .said) span"], ...all[`${race} .said span`] };
    const [above, side] = said.padding.split(" ").map(px);
    const [letters, edge] = [px(said["font-size"]), parseFloat(said.border)];
    expect(6.58 * letters).toBeLessThanOrEqual(px(all[`${race} .activity__talk`]["max-inline-size"]) - 2 * (0.375 * 16 + side + edge));
    expect(187 + 3 * 1.15 * letters + 2 * (above + edge)).toBeLessThan(305 - 8);
  });
});
