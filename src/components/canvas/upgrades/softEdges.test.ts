import { describe, expect, it } from "vitest";
import { fourLooks, ONE_OF_FOUR } from "@/test/fourLooks";
import { worksOut } from "@/test/glsl";
import { asks, asksSquare, CLOSE, FEW, SQUARE_REACHES, WIDE, type Places } from "./softEdges";

/** How much of the light the graphics chip lets through for one place that lies so many dots outside an edge of shade: it smooths over the dots next to it by itself. */
const smoothed = (out: number) => {
  const x = Math.min(1, Math.max(-1, out));
  return x < 0 ? 0.5 * (1 + x) ** 2 : 1 - 0.5 * (1 - x) ** 2;
};

const TURNS = Array.from({ length: 180 }, (_, i) => (i / 180) * Math.PI * 2);
const STEPS = Array.from({ length: 121 }, (_, i) => i / 60 - 1);

/** How far the light is, at the worst, from growing evenly while a straight edge moves over a circle of so many dots, whichever way it runs. */
function unevenness(places: Places, dots: number): number {
  let worst = 0;
  for (const turn of TURNS) {
    const [across, along] = [Math.cos(turn), Math.sin(turn)];
    for (const step of STEPS) {
      const edge = step * (1 + 0.7 / dots);
      const lit = places.reduce((sum, [x, y]) => sum + smoothed((edge - x * across - y * along) * dots), 0) / places.length;
      const share = (step + 1) / 2;
      worst = Math.max(worst, Math.abs(lit - share * share * (3 - 2 * share)));
    }
  }
  return worst;
}

describe("the places round a spot at which the shade is asked for", () => {
  it.each<[string, Places, number, number]>([
    ["the few", FEW, 2.2, 0.09],
    ["those of a fine edge", CLOSE, 2.2, 0.025],
    ["the first half of the wide ones, for an edge that is not so wide", WIDE.slice(0, 16), 5, 0.055],
    ["all the wide ones", WIDE, 11, 0.045],
  ])("let an edge go evenly from light to shade, whichever way it runs, without the woven look of a few that are turned about: %s", (_name, places, dots, most) => {
    expect(unevenness(places, dots)).toBeLessThan(most);
  });

  it.each<[string, Places]>([["few", FEW], ["close", CLOSE], ["wide", WIDE], ["first of the wide", WIDE.slice(0, 16)]])("have the spot itself for their middle, so that no shade is moved, and stay within the circle: %s", (_name, places) => {
    for (const axis of [0, 1] as const) expect(Math.abs(places.reduce((sum, place) => sum + place[axis], 0)) / places.length).toBeLessThan(0.007);
    for (const [x, y] of places) expect(Math.hypot(x, y)).toBeLessThanOrEqual(1);
  });

  it.each<[string, Places, Places, number, number]>([
    ["the first four of a fine edge", CLOSE.slice(0, 4), CLOSE, 2.2, 0.03],
    ["the first eight of a wide one", WIDE.slice(0, 8), WIDE.slice(0, 16), 5, 0.01],
    ["the first eight of the widest", WIDE.slice(0, 8), WIDE, 11, 0.045],
  ])("lie so far out from the first few on that little of a shade is missed while these find none, for only then are the others asked: %s", (_name, first, all, dots, most) => {
    for (const turn of TURNS) {
      const along = ([x, y]: Places[number]) => x * Math.cos(turn) + y * Math.sin(turn);
      // The shade comes as near as it can without reaching any of the first.
      const edge = Math.max(...first.map(along)) + 1 / dots;
      expect(all.reduce((sum, place) => sum + 1 - smoothed((edge - along(place)) * dots), 0) / all.length).toBeLessThan(most);
    }
  });
});

describe("the four looks of a phone", () => {
  /** Whether a dot of the picture is in the sun, by its column and its row. */
  type Sunny = (column: number, row: number) => number;
  /** What the graphics chip says of a place between four dots: it mixes their answers, by how near they are. */
  const mixed = (x: number, y: number, sunny: Sunny) => {
    const [column, row] = [Math.floor(x - 0.5), Math.floor(y - 0.5)];
    const [u, v] = [x - 0.5 - column, y - 0.5 - row];
    return (1 - v) * ((1 - u) * sunny(column, row) + u * sunny(column + 1, row)) + v * ((1 - u) * sunny(column, row + 1) + u * sunny(column + 1, row + 1));
  };
  const words = asksSquare("at", "right", "up");
  const places = Array.from(words.matchAll(ONE_OF_FOUR), ([, , x, y]) => [x, y] as ["before" | "past", "before" | "past"]);
  let names = 0;
  const sums = worksOut(words.replace(ONE_OF_FOUR, () => `said[ ${names++} ]`), "low", "high", "said");

  /** How sunny a spot of the picture is, worked out from the shader's own words. */
  function says(x: number, y: number, sunny: Sunny): number {
    const looks = fourLooks(x, y);
    return sums(looks.low, looks.high, places.map(([column, row]) => mixed(x + looks[column].x, y + looks[row].y, sunny)));
  }

  it("count every dot of the picture by how much of it lies under a square round the spot that is three dots wide", () => {
    const under = (dot: number, middle: number) => Math.max(0, Math.min(dot + 1, middle + 1.5) - Math.max(dot, middle - 1.5));
    for (const [x, y] of [[20, 30], [20.5, 30.5], [20.13, 30.77], [20.5, 30.01], [20.92, 30.49], [20.501, 30.499]]) {
      for (let column = 17; column <= 23; column++) for (let row = 27; row <= 33; row++) {
        const only = says(x, y, (i, j) => (i === column && j === row ? 1 : 0));
        expect(only, `dot ${column}, ${row} for a spot at ${x}, ${y}`).toBeCloseTo((under(column, x) * under(row, y)) / 9, 6);
      }
    }
    expect(places).toHaveLength(4);
  });

  it("let a straight edge come out straight, whichever way it runs, though the picture shows it as a flight of steps", () => {
    let [worst, squares, count] = [0, 0, 0];
    for (let turn = 2; turn < 90; turn += 7) {
      const [x, y] = [Math.cos((turn * Math.PI) / 180), Math.sin((turn * Math.PI) / 180)];
      const edge: Sunny = (column, row) => ((column + 0.5) * x + (row + 0.5) * y < 200 ? 0 : 1);
      for (const off of [-1.5, -0.8, 0, 0.6, 1.3]) {
        let last = NaN;
        for (let along = 0; along < 24; along += 0.1) {
          const now = says((200 + off) * x - along * y, (200 + off) * y + along * x, edge);
          if (!Number.isNaN(last)) {
            const change = Math.abs(now - last) / 0.1;
            worst = Math.max(worst, change);
            squares += change * change;
            count++;
          }
          last = now;
        }
      }
    }
    // By how much the light changes from one dot to the next along the edge, where it should not change at all. Five places that are always the same let it change by a third at the worst, and by twice as much as these on average.
    expect(worst).toBeLessThan(0.17);
    expect(Math.sqrt(squares / count)).toBeLessThan(0.045);
  });

  it("lie no farther from the spot than they say, as what has a surface of its own must not find itself there", () => {
    let farthest = 0;
    for (let share = 0; share < 1; share += 0.01) {
      const looks = fourLooks(300 + share, 500);
      for (const place of [looks.before, looks.past]) farthest = Math.max(farthest, Math.abs(place.x));
    }
    expect(farthest * Math.SQRT2).toBeCloseTo(SQUARE_REACHES, 6);
  });
});

describe("the question put to the picture of the shadows", () => {
  it("is asked once for each place, so far along the one way and the other from the spot as the place lies", () => {
    expect(asks([[0.5, -0.25], [-1, 0]], "deep", "right", "up")).toBe("texture( shadowMap, deep + 0.500 * right + -0.250 * up ) + texture( shadowMap, deep + -1.000 * right + 0.000 * up )");
  });
});
