/** Games played at a bench, with the words in a column at the left: what stands in that column has room for all that is in it. */
import { describe, expect, it } from "vitest";
import { rulesAt, styleRules } from "@/test/styles";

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
});
