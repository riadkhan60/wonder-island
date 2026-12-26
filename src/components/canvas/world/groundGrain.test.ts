/** The little picture that gives the ground its grain: blades of grass, pebbles, soft clouds and ripples, one to a channel. */
import { describe, expect, it } from "vitest";
import { GRAIN_SIZE, grainPixels } from "./groundGrain";

const pixels = grainPixels();
const CHANNELS = ["blades", "pebbles", "clouds", "ripples"] as const;
const value = (channel: number, x: number, y: number) => pixels[(((y + GRAIN_SIZE) % GRAIN_SIZE) * GRAIN_SIZE + ((x + GRAIN_SIZE) % GRAIN_SIZE)) * 4 + channel] / 255;
const every = Array.from({ length: GRAIN_SIZE * GRAIN_SIZE }, (_, i) => [i % GRAIN_SIZE, Math.floor(i / GRAIN_SIZE)] as const);

describe("the grain of the ground", () => {
  it("is as wide as a graphics card can make smaller by halves, and small enough to be made at once", () => {
    expect(Math.log2(GRAIN_SIZE) % 1).toBe(0);
    expect(GRAIN_SIZE).toBeLessThanOrEqual(256);
    expect(pixels.length).toBe(GRAIN_SIZE * GRAIN_SIZE * 4);
  });

  it.each(CHANNELS.map((name, channel) => [name, channel] as const))("has %s neither lighter nor darker than the ground on the whole, so that far off the ground keeps its colour", (_name, channel) => {
    const mean = every.reduce((sum, [x, y]) => sum + value(channel, x, y), 0) / every.length;
    expect(Math.abs(mean - 0.5)).toBeLessThan(0.04);
    // And there is something to be seen: light places and dark ones.
    expect(every.filter(([x, y]) => value(channel, x, y) > 0.6).length / every.length).toBeGreaterThan(0.05);
    expect(every.filter(([x, y]) => value(channel, x, y) < 0.4).length / every.length).toBeGreaterThan(0.05);
  });

  it.each(CHANNELS.map((name, channel) => [name, channel] as const))("goes on over its own edge without a seam in its %s", (_name, channel) => {
    // How much two neighbours differ, on average: along the edge no more than anywhere else.
    const step = (at: (i: number) => number) => Array.from({ length: GRAIN_SIZE }, (_, i) => at(i)).reduce((sum, d) => sum + d, 0) / GRAIN_SIZE;
    const across = (x: number) => step((i) => Math.abs(value(channel, x, i) - value(channel, x + 1, i)));
    const down = (y: number) => step((i) => Math.abs(value(channel, i, y) - value(channel, i, y + 1)));
    const inside = [20, 60, 100, 140, 180, 220];
    expect(across(GRAIN_SIZE - 1)).toBeLessThan(Math.max(...inside.map(across)) * 1.35 + 0.004);
    expect(down(GRAIN_SIZE - 1)).toBeLessThan(Math.max(...inside.map(down)) * 1.35 + 0.004);
  });

  it("is the same every time", () => {
    expect(Buffer.from(grainPixels()).equals(Buffer.from(pixels))).toBe(true);
  });
});
