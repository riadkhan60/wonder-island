import { describe, expect, it } from "vitest";
import { BOW_AT, FEET, buildBow } from "./bow";

describe("the rainbow of Rainbow Forest", () => {
  const { position, color } = buildBow().attributes;
  const corners = Array.from({ length: position.count }, (_, i) => ({ high: position.getY(i) + BOW_AT.y, seen: color.getW(i) }));

  it("has no straight edge over the sea: each foot fades away before it gets there", () => {
    expect(color.itemSize).toBe(4);
    for (const { high, seen } of corners.filter((corner) => corner.high <= FEET.gone)) expect(seen, `${high}`).toBe(0);
    expect(corners.filter(({ seen }) => seen > 0.05 && seen < 0.95).length).toBeGreaterThan(20);
  });

  it("is whole from there on, all the way over", () => {
    const over = corners.filter((corner) => corner.high >= FEET.whole);
    expect(over.length).toBeGreaterThan(corners.length / 2);
    for (const { seen } of over) expect(seen).toBe(1);
  });
});
