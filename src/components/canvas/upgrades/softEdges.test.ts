import { describe, expect, it } from "vitest";
import { asks, CLOSE, FEW, WIDE, type Places } from "./softEdges";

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
    ["the few of a phone", FEW, 2.2, 0.09],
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

describe("the question put to the picture of the shadows", () => {
  it("is asked once for each place, so many dots away from the spot and as deep as is said", () => {
    const text = asks([[0.5, -0.25], [-1, 0]], "at.z - 0.5", "radius");
    expect(text.match(/texture\( shadowMap,/g)).toHaveLength(2);
    expect(text).toBe(
      "texture( shadowMap, vec3( at.xy + vec2( 0.500, -0.250 ) * ( one * radius ) + ( 0.500 * aside + -0.250 * down ), at.z - 0.5 ) ) + texture( shadowMap, vec3( at.xy + vec2( -1.000, 0.000 ) * ( one * radius ) + ( -1.000 * aside + 0.000 * down ), at.z - 0.5 ) )",
    );
  });
});
