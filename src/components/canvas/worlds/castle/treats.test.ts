import { describe, expect, it } from "vitest";
import { bounds, corners, paintedIn, triangles } from "@/test/models";
import { CLOTH, FRUIT } from "./palette";
import { buildApple, buildHeart } from "./treats";

describe("what Domino is given", () => {
  it("is a red apple with a stalk and a leaf, small enough for her mouth", () => {
    const apple = buildApple();
    const box = bounds(corners(apple));
    expect(box.max.x - box.min.x).toBeGreaterThan(0.12);
    expect(box.max.x - box.min.x).toBeLessThan(0.22);
    expect(paintedIn(apple, FRUIT.apple).length).toBeGreaterThan(20);
    expect(triangles(apple)).toBeLessThan(160);
  });

  it("and hearts that go up over her, flat and looking at whoever looks at them", () => {
    const heart = buildHeart();
    const box = bounds(corners(heart));
    expect(box.max.z - box.min.z).toBeLessThan(0.02);
    expect(box.max.x - box.min.x).toBeGreaterThan(0.16);
    expect(box.max.x - box.min.x).toBeLessThan(0.42);
    expect(paintedIn(heart, CLOTH.rose).length).toBeGreaterThan(8);
    expect(triangles(heart)).toBeLessThan(60);
  });
});
