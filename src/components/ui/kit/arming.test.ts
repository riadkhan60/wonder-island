import { describe, expect, it } from "vitest";
import { createArming } from "./arming";

describe("a card that has just come up", () => {
  it("does not take an answer for a moment, so that a press on its way does not answer it", () => {
    const arming = createArming(700);
    arming.start(1000);
    expect(arming.ready(1000)).toBe(false);
    expect(arming.ready(1690)).toBe(false);
    expect(arming.ready(1700)).toBe(true);
    expect(arming.ready(9000)).toBe(true);
  });

  it("takes none before it is up", () => {
    expect(createArming(700).ready(50000)).toBe(false);
  });

  it("waits as long again when the next one comes up in its place", () => {
    const arming = createArming(700);
    arming.start(0);
    expect(arming.ready(900)).toBe(true);
    arming.start(1000);
    expect(arming.ready(1100)).toBe(false);
    expect(arming.ready(1700)).toBe(true);
  });

  it("is no more in a hurry if somebody hammers on it, unless it asks for calm", () => {
    const arming = createArming(700);
    arming.start(0);
    for (let at = 0; at < 700; at += 150) expect(arming.ready(at)).toBe(false);
    expect(arming.ready(750)).toBe(true);
  });
});

describe("a card that asks for calm", () => {
  it("waits again from the start with every press that comes too early, so hammering never answers it", () => {
    const arming = createArming(1000, "calm");
    arming.start(0);
    for (let at = 80; at < 8000; at += 160) expect(arming.ready(at)).toBe(false);
  });

  it("takes the first press after a second of quiet", () => {
    const arming = createArming(1000, "calm");
    arming.start(0);
    expect(arming.ready(400)).toBe(false);
    expect(arming.ready(1300)).toBe(false);
    expect(arming.ready(2300)).toBe(true);
  });
});
