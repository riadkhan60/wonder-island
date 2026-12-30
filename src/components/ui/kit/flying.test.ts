import { describe, expect, it } from "vitest";
import { FLIGHT_MS, HOP, MOST, pathOf } from "./flying";

const box = (left: number, top: number, width: number) => ({ left, top, width, height: width });

/** Where the middle of what flies is, and how big it is, at one point of its way. */
function at(from: ReturnType<typeof box>, transform: string) {
  const [, x, y, scale] = transform.match(/^translate\((-?[\d.]+)px, (-?[\d.]+)px\) scale\(([\d.]+)\)$/)!.map(Number);
  return { x: from.left + from.width / 2 + x, y: from.top + from.height / 2 + y, wide: from.width * scale };
}

describe("a sticker on its way into the book", () => {
  const card = box(350, 60, 136);
  const button = { left: 12, top: 12, width: 180, height: 60 };
  const path = pathOf(card, button);

  it("starts exactly where it was on its card, and ends small in the middle of the button", () => {
    expect(at(card, path[0].transform)).toEqual({ x: 418, y: 128, wide: 136 });
    const end = at(card, path[path.length - 1].transform);
    expect(end.x).toBeCloseTo(102, 5);
    expect(end.y).toBeCloseTo(42, 5);
    expect(end.wide).toBeLessThan(button.height);
    expect(end.wide).toBeGreaterThan(20);
  });

  it("goes up in an arc, and is to be seen until it is there", () => {
    const ys = path.map(({ transform }) => at(card, transform).y);
    const straight = card.top + card.height / 2 + (42 - 128) * 0.4;
    expect(ys[1]).toBeLessThan(straight);
    expect(path.slice(0, -1).every(({ opacity }) => opacity === 1)).toBe(true);
    expect(path[path.length - 1].opacity).toBe(0);
    expect(path[path.length - 2].offset).toBeGreaterThan(0.85);
  });

  it("changes nothing but what costs nothing to change", () => {
    for (const frame of path) expect(Object.keys(frame).filter((name) => !["offset", "easing"].includes(name)).sort()).toEqual(["opacity", "transform"]);
    for (const frame of HOP) expect(Object.keys(frame).filter((name) => name !== "offset").sort()).toEqual(["scale", "translate"]);
    // The button is afterwards as it was.
    expect(HOP[HOP.length - 1]).toMatchObject({ scale: 1, translate: "0 0" });
  });

  it("is soon there, and never comes in a crowd", () => {
    expect(FLIGHT_MS).toBeLessThanOrEqual(700);
    expect(MOST).toBe(3);
  });
});
