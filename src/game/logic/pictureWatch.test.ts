/** That a child is not left before an empty screen when a phone takes the graphics away and does not give them back. */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GONE_FOR, watchPicture } from "./pictureWatch";

describe("a picture that is taken away", () => {
  let canvas: EventTarget;
  let told: boolean[];
  let end: () => void;
  beforeEach(() => {
    vi.useFakeTimers();
    canvas = new EventTarget();
    told = [];
    end = watchPicture(canvas, (gone) => told.push(gone));
  });
  afterEach(() => {
    end();
    vi.useRealTimers();
  });
  const lose = () => canvas.dispatchEvent(new Event("webglcontextlost"));
  const giveBack = () => canvas.dispatchEvent(new Event("webglcontextrestored"));

  it("is not spoken of where it is back a moment later, as it mostly is", () => {
    lose();
    vi.advanceTimersByTime(GONE_FOR - 1);
    giveBack();
    vi.advanceTimersByTime(60_000);
    expect(told).toEqual([false]);
  });

  it("is told of once it has been gone for a while, and again when it comes back after all", () => {
    lose();
    vi.advanceTimersByTime(GONE_FOR + 1);
    expect(told).toEqual([true]);
    vi.advanceTimersByTime(60_000);
    expect(told).toEqual([true]);
    giveBack();
    expect(told).toEqual([true, false]);
  });

  it("is waited for no longer than a child would wait, and not so short that a card flashes up for nothing", () => {
    expect(GONE_FOR).toBeGreaterThanOrEqual(1500);
    expect(GONE_FOR).toBeLessThanOrEqual(4000);
  });

  it("is of no more interest once the canvas has gone, not even one that was lost before", () => {
    lose();
    end();
    vi.advanceTimersByTime(60_000);
    lose();
    vi.advanceTimersByTime(60_000);
    giveBack();
    expect(told).toEqual([]);
  });
});
