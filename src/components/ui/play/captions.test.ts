import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { sayingTime } from "@/game/audio/director";
import { activityWords } from "@/game/logic/actionWords";
import { startActivity } from "@/game/logic/activities";
import { byTheWay } from "@/game/logic/castleWords";
import type { GallopEvent } from "@/game/logic/gallopRace";
import { captions } from "./captions";

describe("what takes the place of the words on the screen", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  const race = startActivity("galloping", 1, 7, 0);
  const onScreen = () => captions(byTheWay);
  /** Something that happens in the race, and whether its words come up. */
  const shown = (screen: ReturnType<typeof onScreen>, event: GallopEvent) => screen.takes({ game: "galloping", event }, lineOf(event));
  const lineOf = (event: GallopEvent) => activityWords({ game: "galloping", event }, race)!.line;

  it("leaves what is still being read, and said, where it is when Milo rides past somebody", () => {
    const screen = onScreen();
    const lap: GallopEvent = { type: "lap", lap: 1, left: 1 };
    expect(shown(screen, lap)).toBe(true);
    vi.advanceTimersByTime(200);
    expect(shown(screen, { type: "passed", rider: "pandora" })).toBe(false);
    vi.advanceTimersByTime(sayingTime(lineOf(lap)) - 201);
    expect(shown(screen, { type: "passed", rider: "leo" })).toBe(false);
    vi.advanceTimersByTime(2);
    expect(shown(screen, { type: "passed", rider: "percy" })).toBe(true);
  });

  it("has all else come up at once, whatever stood there", () => {
    const screen = onScreen();
    expect(shown(screen, { type: "passed", rider: "leo" })).toBe(true);
    expect(shown(screen, { type: "call" })).toBe(true);
    expect(shown(screen, { type: "wide" })).toBe(true);
    expect(shown(screen, { type: "lap", lap: 1, left: 1 })).toBe(true);
  });

  it("goes by what is a remark by the way where the words are shown", () => {
    const over = captions<{ type: "count" | "call" }>(({ type }) => type === "count");
    expect(over.takes({ type: "call" }, "Which island is this?")).toBe(true);
    expect(over.takes({ type: "count" }, "Four more!")).toBe(false);
    vi.advanceTimersByTime(sayingTime("Which island is this?"));
    expect(over.takes({ type: "count" }, "Three more!")).toBe(true);
    // What is said before anything has happened is heard out as well.
    vi.advanceTimersByTime(60_000);
    over.says("Welcome to the wide sea!");
    expect(over.takes({ type: "count" }, "Two more!")).toBe(false);
    expect(over.takes({ type: "call" }, "Which island is this?")).toBe(true);
  });

  it("knows a remark by the way: who is ridden past, and nothing else", () => {
    expect(byTheWay({ game: "galloping", event: { type: "passed", rider: "leo" } })).toBe(true);
    for (const event of [{ type: "go" }, { type: "call" }, { type: "wide" }, { type: "waiting" }, { type: "astray" }, { type: "lap", lap: 1, left: 1 }] as GallopEvent[]) {
      expect(byTheWay({ game: "galloping", event }), event.type).toBe(false);
    }
  });
});
