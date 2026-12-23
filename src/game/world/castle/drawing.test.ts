import { describe, expect, it } from "vitest";
import { INKS, areaOf, layersOf, mirroredLayers, withinCard, type Layer } from "./drawing";

/** The corners of an outline, two by two. */
const corners = ({ points }: Layer): [number, number][] => Array.from({ length: points.length / 2 }, (_, i) => [points[2 * i], points[2 * i + 1]]);
const wide = (layer: Layer): number => Math.max(...corners(layer).map(([x]) => x)) - Math.min(...corners(layer).map(([x]) => x));
const high = (layer: Layer): number => Math.max(...corners(layer).map(([, y]) => y)) - Math.min(...corners(layer).map(([, y]) => y));
/** Whether a spot lies inside an outline: how often a line to the side crosses it. */
const inside = (layer: Layer, x: number, y: number): boolean => {
  const all = corners(layer);
  return all.reduce((is, [ax, ay], i) => {
    const [bx, by] = all[(i + 1) % all.length];
    return ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax ? !is : is;
  }, false);
};
const one = (line: string): Layer => layersOf(line)[0];

describe("the shapes a picture is written in", () => {
  it("are round where they should be", () => {
    const disc = one("disc red 50 40 20");
    expect(disc.colour).toBe(INKS.red);
    for (const [x, y] of corners(disc)) expect(Math.hypot(x - 50, y - 40)).toBeCloseTo(20, 1);
    expect(areaOf(disc)).toBeGreaterThan(Math.PI * 400 * 0.96);
    const oval = one("oval red 50 50 30 10");
    expect(wide(oval)).toBeCloseTo(60, 0);
    expect(high(oval)).toBeCloseTo(20, 0);
    // Turned a quarter, it stands up.
    const turned = one("oval red 50 50 30 10 90");
    expect(wide(turned)).toBeCloseTo(20, 0);
    expect(high(turned)).toBeCloseTo(60, 0);
  });

  it("are boxes by their left top corner, wide and high, with corners as round as asked", () => {
    const box = one("box red 10 20 40 30");
    expect(corners(box)).toHaveLength(4);
    expect(areaOf(box)).toBeCloseTo(1200, 1);
    expect(inside(box, 11, 21)).toBe(true);
    const round = one("box red 10 20 40 30 10");
    expect(inside(round, 11, 21)).toBe(false);
    expect([wide(round), high(round)]).toEqual([40, 30]);
  });

  it("are corners joined straight, or smoothly through every one of them", () => {
    const three = corners(one("poly red 0 0 10 0 10 10"));
    expect(three).toHaveLength(3);
    for (const corner of [[0, 0], [10, 0], [10, 10]]) expect(three).toContainEqual(corner);
    const blob = one("blob red 20 50 50 20 80 50 50 80");
    for (const [x, y] of [[20, 50], [50, 20], [80, 50], [50, 80]]) expect(corners(blob).some(([a, b]) => Math.hypot(a - x, b - y) < 0.1), `${x} ${y}`).toBe(true);
    expect(areaOf(blob)).toBeGreaterThan(areaOf(one("poly red 20 50 50 20 80 50 50 80")) * 1.2);
  });

  it("are thick lines with round ends, as wide round a corner as along it", () => {
    const line = one("line red 6 20 50 80 50");
    expect(wide(line)).toBeCloseTo(66, 0);
    expect(high(line)).toBeCloseTo(6, 0);
    expect(inside(line, 18, 50)).toBe(true);
    expect(inside(line, 17.4, 52.6)).toBe(false);
    const bent = one("line red 6 20 20 60 20 60 70");
    expect(inside(bent, 62, 18)).toBe(true);
    expect(inside(bent, 63.5, 16.5)).toBe(false);
    expect(inside(bent, 56, 24)).toBe(false);
    const curve = one("curve red 4 10 50 50 20 90 50");
    expect(inside(curve, 50, 20)).toBe(true);
    expect(inside(curve, 50, 23)).toBe(false);
  });

  it("are tails that get thinner, leaves with two points, and arcs", () => {
    const tail = one("taper red 10 2 10 50 90 50");
    expect(inside(tail, 12, 54)).toBe(true);
    expect(inside(tail, 88, 54)).toBe(false);
    expect(inside(tail, 88, 50.6)).toBe(true);
    const leaf = one("leaf red 10 50 90 50 20");
    expect(high(leaf)).toBeCloseTo(20, 0);
    expect(inside(leaf, 50, 58)).toBe(true);
    expect(inside(leaf, 14, 57)).toBe(false);
    // From the right, going down round to the left: the lower half.
    const arc = one("arc red 4 50 50 20 0 180");
    expect(inside(arc, 50, 70)).toBe(true);
    expect(inside(arc, 50, 30)).toBe(false);
  });

  it("are stars and cogs, and rings with a hole in them", () => {
    const star = one("star red 50 50 30");
    expect(corners(star)).toHaveLength(10);
    // One point straight up.
    expect(inside(star, 50, 23)).toBe(true);
    expect(inside(star, 50, 77)).toBe(false);
    expect(corners(one("star red 50 50 30 8 0.7"))).toHaveLength(16);
    const cog = one("cog red 50 50 30 8 6");
    expect(inside(cog, 50, 21)).toBe(true);
    const between = 22.5 * (Math.PI / 180);
    expect(inside(cog, 50 + 28 * Math.sin(between), 50 - 28 * Math.cos(between))).toBe(false);
    const ring = one("ring red 50 50 20 6");
    expect(inside(ring, 50, 30)).toBe(true);
    expect(inside(ring, 50, 50)).toBe(false);
    expect(areaOf(ring)).toBeGreaterThan(2 * Math.PI * 20 * 6 * 0.94);
  });

  it("are slices of a round, as of a fan or an umbrella", () => {
    const pie = one("pie red 50 50 30 180 270");
    expect(inside(pie, 35, 35)).toBe(true);
    expect(inside(pie, 65, 35)).toBe(false);
    expect(areaOf(pie)).toBeCloseTo((Math.PI * 900) / 4, -1);
  });

  it("are eyes that shine, one or a pair, and smiles", () => {
    const [left, , right] = layersOf("eyes 50 30 12 4");
    expect(inside(left, 38, 30)).toBe(true);
    expect(inside(right, 62, 30)).toBe(true);
    const [dark, shine] = layersOf("eye 40 30 4");
    expect(inside(dark, 40, 30)).toBe(true);
    expect(wide(shine)).toBeLessThan(wide(dark) / 2);
    expect(shine.colour).toBe(INKS.white);
    const smile = one("smile 50 60 20");
    expect(wide(smile)).toBeGreaterThan(19);
    // The ends are higher up than the middle.
    const middle = Math.max(...corners(smile).map(([, y]) => y));
    expect(middle).toBeGreaterThan(62);
  });
});

describe("drawing with what is there already", () => {
  const known = { ball: "tone sky\ndisc red 70 50 10\nbox blue 0 90 100 10" };

  it("draws a thing on both sides of the middle", () => {
    const [left, right] = layersOf("both disc red 30 40 5");
    expect(inside(left, 30, 40)).toBe(true);
    expect(inside(right, 70, 40)).toBe(true);
  });

  it("puts one picture into another, smaller, turned or the other way round, without what is behind it", () => {
    const [ball, floor] = layersOf("use ball 20 30 0.5", known);
    // The middle of the picture comes to where it is put.
    expect(inside(ball, 30, 30)).toBe(true);
    expect(wide(ball)).toBeCloseTo(10, 0);
    expect(floor.colour).toBe(INKS.blue);
    expect(layersOf("use ball 20 30 0.5", known)).toHaveLength(2);
    expect(inside(layersOf("flip ball 20 30 0.5", known)[0], 10, 30)).toBe(true);
    // A quarter turn, the way the hands of a clock go: what was right of the middle is below it.
    expect(inside(layersOf("use ball 50 50 1 90", known)[0], 50, 70)).toBe(true);
  });

  it("has every shape going the same way round, however it was written, mirrored or not", () => {
    const layers = layersOf("poly red 0 0 10 0 10 10\npoly red 0 0 10 10 10 0\ndisc red 5 5 5\nline red 2 0 0 10 10\nring red 50 50 20 4\nleaf red 0 0 10 10 4\nbox red 1 1 5 5 2");
    for (const layer of [...layers, ...mirroredLayers(layers)]) expect(areaOf(layer, true)).toBeLessThan(0);
  });
});

describe("a slip of the pen", () => {
  it("is found out rather than drawn", () => {
    expect(() => layersOf("disk red 1 2 3")).toThrow(/disk/);
    expect(() => layersOf("disc reddish 1 2 3")).toThrow(/reddish/);
    expect(() => layersOf("disc red 1 2")).toThrow();
    expect(() => layersOf("disc red 1 two 3")).toThrow();
    expect(() => layersOf("poly red 1 2 3 4 5")).toThrow();
    expect(() => layersOf("use nobody 50 50 1")).toThrow(/nobody/);
  });
});

describe("a picture on its card", () => {
  it("is cut off at the edge of the card and at its round corners", () => {
    const [cut] = withinCard(layersOf("disc red 100 50 30"), 0);
    expect(Math.max(...corners(cut).map(([x]) => x))).toBeCloseTo(100, 5);
    expect(areaOf(cut)).toBeCloseTo(areaOf(one("disc red 100 50 30")) / 2, -1);
    const [ground] = withinCard(layersOf("box red 0 80 100 20"), 12);
    expect(inside(ground, 1, 99)).toBe(false);
    expect(inside(ground, 8, 92)).toBe(true);
    // What is off the card altogether is not drawn.
    expect(withinCard(layersOf("disc red 150 50 10"), 0)).toHaveLength(0);
  });
});
