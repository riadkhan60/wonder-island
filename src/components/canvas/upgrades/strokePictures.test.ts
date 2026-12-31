import { describe, expect, it } from "vitest";
import { finish } from "../lib/background";
import { WALL_BRICK } from "../worlds/town/landmarks";
import { DOTS } from "./brush";
import { paintedPicture, pictureOf, PICTURES, type PictureName } from "./strokePictures";
import { RULES } from "./strokeRules";

const painted = Object.fromEntries(PICTURES.map((name) => [name, finish(paintedPicture(name))])) as Record<PictureName, Uint8Array>;

/** How much two neighbours differ on average, over all pairs that `beside` puts side by side. */
function step(dots: Uint8Array, beside: (row: number, column: number) => readonly [number, number] | null): number {
  let [sum, many] = [0, 0];
  for (let row = 0; row < DOTS; row++) {
    for (let column = 0; column < DOTS; column++) {
      const other = beside(row, column);
      if (!other) continue;
      sum += Math.abs(dots[row * DOTS + column] - dots[other[0] * DOTS + other[1]]);
      many++;
    }
  }
  return sum / many;
}

/** The mean of every square of so many dots. */
function squares(dots: Uint8Array, size: number): number[] {
  const many = DOTS / size;
  const sums = new Array<number>(many * many).fill(0);
  for (let i = 0; i < dots.length; i++) sums[Math.floor(Math.floor(i / DOTS) / size) * many + Math.floor((i % DOTS) / size)] += dots[i] / (size * size);
  return sums;
}

/** How light each row of a picture is on the whole, or each column. */
const rows = (dots: Uint8Array) => Array.from({ length: DOTS }, (_, row) => dots.slice(row * DOTS, (row + 1) * DOTS).reduce((sum, dot) => sum + dot, 0) / DOTS);
const columns = (dots: Uint8Array) => Array.from({ length: DOTS }, (_, column) => Array.from({ length: DOTS }, (_, row) => dots[row * DOTS + column]).reduce((sum, dot) => sum + dot, 0) / DOTS);

describe("the pictures of the strokes", () => {
  it("leave a thing its colour: each is exactly half way between black and white on the whole", () => {
    for (const name of PICTURES) expect(painted[name].reduce((sum, dot) => sum + dot, 0), name).toBe(127.5 * DOTS * DOTS);
  });

  it("have no large dark or light patch, which would be seen again and again from far off", () => {
    for (const name of PICTURES) {
      // Four boards side by side are four boards, and the clouds are nothing else.
      if (pictureOf(name).parted) continue;
      const patches = squares(painted[name], DOTS / 4).map((mean) => Math.abs(mean - 127.5));
      expect(Math.max(...patches), name).toBeLessThan(16);
    }
  });

  it("go on without a seam where one ends and the next begins", () => {
    for (const name of PICTURES) {
      const dots = painted[name];
      const [inside, seam] = [step(dots, (row, column) => (column + 1 < DOTS ? [row, column + 1] : null)), step(dots, (row, column) => (column + 1 === DOTS ? [row, 0] : null))];
      const [above, top] = [step(dots, (row, column) => (row + 1 < DOTS ? [row + 1, column] : null)), step(dots, (row, column) => (row + 1 === DOTS ? [0, column] : null))];
      // Boards, stones and tiles have a gap there, as they have it elsewhere.
      const gaps = ["boards", "painted", "brick", "stone", "tiles"].includes(name) ? 12 : 1.6;
      expect(seam, name).toBeLessThan(inside * gaps + 1);
      expect(top, name).toBeLessThan(above * gaps + 1);
    }
  });

  it("are soft: no dot stands out from its neighbours like a scratch or a speck of dirt", () => {
    for (const name of PICTURES) {
      const dots = painted[name];
      let specks = 0;
      for (let i = 0; i < dots.length; i++) {
        const [row, column] = [Math.floor(i / DOTS), i % DOTS];
        const around = [((row + 1) % DOTS) * DOTS + column, ((row + DOTS - 1) % DOTS) * DOTS + column, row * DOTS + ((column + 1) % DOTS), row * DOTS + ((column + DOTS - 1) % DOTS)].map((k) => dots[k]);
        if (dots[i] > Math.max(...around) + 24 || dots[i] < Math.min(...around) - 24) specks++;
      }
      expect(specks, name).toBeLessThan(DOTS);
    }
  });

  it("run along the grain where there is one", () => {
    for (const name of ["brush", "painted", "boards", "grain", "bark", "straw", "cloth"] as const) {
      const { wide, long } = pictureOf(name);
      const across = step(painted[name], (row, column) => (column + 1 < DOTS ? [row, column + 1] : null)) / (wide / DOTS);
      const along = step(painted[name], (row, column) => (row + 1 < DOTS ? [row + 1, column] : null)) / (long / DOTS);
      expect(across / along, name).toBeGreaterThan(2);
    }
  });

  it("have as many boards, stones and rows as a face is told to hold whole ones of", () => {
    /** Whether so many times over, evenly apart, there is a line that is darker than all between it and the next. */
    const parted = (lines: number[], parts: number, first = 0) => {
      const darkest = (from: number, to: number) => Math.min(...Array.from({ length: to - from + 1 }, (_, i) => lines[(from + i + DOTS) % DOTS]));
      const apart = DOTS / parts;
      return Array.from({ length: parts }, (_, i) => first + i * apart).every((edge) => darkest(edge - 3, edge + 3) < darkest(edge + apart * 0.25, edge + apart * 0.75) - 8);
    };
    expect(parted(columns(painted.boards), 4)).toBe(true);
    expect(parted(columns(painted.painted), 4)).toBe(true);
    expect(parted(rows(painted.stone), 4)).toBe(true);
    // A tile ends below the place where the next row begins.
    expect(parted(rows(painted.tiles), 4, -12)).toBe(true);
    // Mortar is lighter than bricks.
    expect(parted(rows(painted.brick).map((line) => -line), 8)).toBe(true);
    // And not of anything else.
    expect(parted(columns(painted.brush), 4)).toBe(false);
    expect(parted(rows(painted.stone), 8)).toBe(false);
    const coats = [RULES.wood!, RULES.painted!, RULES.stone!, RULES.tiles!, RULES.brick!].map(({ coat }) => coat(1, 1, false));
    expect(coats.map(({ picture, parts }) => [picture, ...parts!])).toEqual([["boards", 4, 0], ["painted", 4, 0], ["stone", 0, 4], ["tiles", 8, 4], ["brick", 8, 8]]);
  });

  it("are as large as such things are beside Milo", () => {
    const board = pictureOf("boards").wide / 4;
    expect(board).toBeGreaterThanOrEqual(0.2);
    expect(board).toBeLessThanOrEqual(0.28);
    // Bricks are as large as the few that show in the walls of the town, so that these lie in the rows of the others.
    const [brick, course] = [pictureOf("brick").wide / 4, pictureOf("brick").long / 8];
    expect([brick, course]).toEqual([WALL_BRICK.long, WALL_BRICK.high]);
    const [tile, row] = [pictureOf("tiles").wide / 4, pictureOf("tiles").long / 4];
    expect([tile, row]).toEqual([0.25, 0.25]);
  });

  it("are the same every time", () => {
    expect(finish(paintedPicture("rock"))).toEqual(painted.rock);
  });
});
