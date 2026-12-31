import { describe, expect, it } from "vitest";
import { STREAM as GARDEN } from "./garden/sites";
import { STREAM as RAILWAY } from "./railway/sites";
import { streamCut } from "./streams";
import { STREAM as TOWN } from "./town/sites";

const GROUND = 1.6;

describe.each([["garden", GARDEN], ["town", TOWN], ["railway", RAILWAY]] as const)("the stream of the %s", (_, stream) => {
  const at = (from: number) => streamCut(GROUND, from, stream);

  it("has its edge where it is said to be, on lower and on higher ground", () => {
    for (const ground of [1.35, 1.6, 1.85]) {
      let edge = stream.halfWidth + stream.bank;
      while (streamCut(ground, edge, stream) > 0) edge -= 0.01;
      expect(Math.abs(edge - stream.halfWidth)).toBeLessThan(0.4);
    }
  });

  it("goes under the water at a slope, not along a shelf", () => {
    for (let from = stream.halfWidth - 0.6; from < stream.halfWidth + 0.6; from += 0.1) expect((at(from + 0.1) - at(from)) / 0.1).toBeGreaterThan(0.35);
  });

  it("slopes one way all along, and nowhere more steeply than a child can walk", () => {
    for (let from = 0; from < 9; from += 0.1) {
      const slope = (at(from + 0.1) - at(from)) / 0.1;
      expect(slope).toBeGreaterThanOrEqual(0);
      expect(slope).toBeLessThan(0.75);
    }
  });

  it("is close to its full depth in the middle, and leaves the ground beyond its banks alone", () => {
    expect(at(0)).toBeLessThan(stream.bed + 0.2);
    expect(at(stream.halfWidth + stream.bank)).toBe(GROUND);
    expect(streamCut(stream.bed - 1, 0, stream)).toBe(stream.bed - 1);
  });
});
