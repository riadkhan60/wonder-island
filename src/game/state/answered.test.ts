import { afterEach, describe, expect, it, vi } from "vitest";
import { answered } from "./answered";
import { gameEvents } from "./events";

afterEach(() => gameEvents.clear());

describe("a press in a game", () => {
  it("is answered with a soft tap when nothing comes of it, and left to its own sound when something does", () => {
    const taps = vi.fn();
    gameEvents.on("ui-tap", taps);
    answered(() => {});
    expect(taps).toHaveBeenCalledTimes(1);
    answered(() => gameEvents.emit("activity-event", { game: "rhyming", event: { type: "remind" } }));
    expect(taps).toHaveBeenCalledTimes(1);
    answered(() => {});
    expect(taps).toHaveBeenCalledTimes(2);
  });

  it("is listened to no longer than it lasts: ten presses leave nobody behind who still does", () => {
    const off = vi.fn();
    const on = vi.spyOn(gameEvents, "on").mockReturnValue(off);
    for (let i = 0; i < 10; i++) answered(() => {});
    expect(on).toHaveBeenCalledTimes(10);
    expect(off).toHaveBeenCalledTimes(10);
    on.mockRestore();
  });
});
