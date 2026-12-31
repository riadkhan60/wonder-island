import { readFileSync, readdirSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { lettersAt } from "@/test/styles";
import { inUsualLetters } from "./usualLetters";

/** The window as the cameras are told of it, with the letters that the page really has in it. */
const told = (width: number, height: number, wished = 16) => inUsualLetters({ width, height }, lettersAt(width, height, wished));

describe("the window in letters of the usual size", () => {
  afterEach(() => void vi.unstubAllGlobals());

  it("is the window itself on every phone and tablet, and up to 1280 by 720", () => {
    for (const [width, height] of [[320, 480], [390, 664], [844, 390], [820, 1180], [1180, 820], [1280, 720], [1280, 960]]) expect(told(width, height)).toEqual({ width, height });
  });

  it("is a smaller one where the letters have grown with it, for a card covers as much of the picture there as in that one", () => {
    const big = told(1920, 1080);
    expect(big.width).toBeCloseTo(1280);
    expect(big.height).toBeCloseTo(720);
    const wide = told(2560, 1080);
    expect(wide.width / wide.height).toBeCloseTo(2560 / 1080);
    expect(wide.height).toBeCloseTo(720);
    const upright = told(1440, 2560);
    expect(upright.width).toBeCloseTo(1280);
  });

  it("is a smaller one too for somebody who has set bigger letters for all their pages", () => {
    const { width, height } = told(1280, 720, 24);
    expect(width).toBeCloseTo(853.3, 1);
    expect(height).toBeCloseTo(480);
  });

  it("is never smaller than the smallest that the games are laid out for, unless the window itself is", () => {
    for (const [width, height] of [[320, 480], [360, 480], [390, 664], [844, 390], [640, 320], [280, 653], [1024, 600]]) {
      const small = told(width, height, 32);
      expect(small.width / small.height, `${width} × ${height}`).toBeCloseTo(width / height);
      expect(small.width, `${width} × ${height}`).toBeGreaterThanOrEqual(Math.min(width, 320) - 1e-6);
      expect(small.height, `${width} × ${height}`).toBeGreaterThanOrEqual(Math.min(height, 480) - 1e-6);
    }
  });

  it("is the window itself where letters are smaller than the usual ones", () => {
    expect(inUsualLetters({ width: 1024, height: 600 }, 12)).toEqual({ width: 1024, height: 600 });
  });

  it("asks the page how big its letters are, and only once for each size of the window: a camera wants to know in every frame", () => {
    const asked = vi.fn(() => ({ fontSize: "24px" }));
    vi.stubGlobal("document", { documentElement: {} });
    vi.stubGlobal("getComputedStyle", asked);
    for (let frame = 0; frame < 5; frame++) expect(inUsualLetters({ width: 1920, height: 1080 })).toEqual({ width: 1280, height: 720 });
    expect(asked).toHaveBeenCalledTimes(1);
    expect(inUsualLetters({ width: 1920, height: 1080 })).toBe(inUsualLetters({ width: 1920, height: 1080 }));
    inUsualLetters({ width: 1080, height: 1920 });
    expect(asked).toHaveBeenCalledTimes(2);
  });

  // How wide a picture is for its height is the same in both; how many pixels a thing far off takes up is no card's business.
  it("is what every game that keeps clear of cards is given, never the window in pixels", () => {
    const folder = "src/components/canvas/worlds";
    const files = readdirSync(folder, { recursive: true, encoding: "utf8" }).filter((file) => /\.tsx$/.test(file));
    expect(files.length).toBeGreaterThan(100);
    for (const file of files) {
      const code = readFileSync(`${folder}/${file}`, "utf8")
        .replace(/((three\.)?size)\.width \/ (Math\.max\(1, \1\.height\)|\1\.height)/g, "")
        .replace(/sight(Scale|OfCrowd)\(three\.size\.height/g, "");
      expect(code.match(/\b(three\.size|size)\.(width|height)\b(?! [*+])/g) ?? [], file).toEqual([]);
      for (const [taken] of code.matchAll(/\{ width, height \} = [^;]+/g)) expect(taken, file).toMatch(/= inUsualLetters\((three\.)?size\)$/);
    }
  });
});
