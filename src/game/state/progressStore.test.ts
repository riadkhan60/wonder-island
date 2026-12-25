import { beforeEach, describe, expect, it } from "vitest";
import { Meadow } from "@/game/chapter/flowers";
import {
  bringHome,
  collectStar,
  completePuzzleRound,
  createProgress,
  findLittleOne,
  finishPicture,
  followMilo,
  keepFlowers,
  startMission,
} from "@/game/logic/progression";
import { activeWorld, getWorld } from "@/game/world/worlds";
import { hasSavedProgress, useProgressStore } from "./progressStore";

const store = () => useProgressStore.getState();

beforeEach(() => {
  localStorage.clear();
  useProgressStore.setState({ progress: createProgress(), world: "forest" });
});

describe("the progress store", () => {
  it("starts in Rainbow Forest with nothing done", () => {
    expect(store().world).toBe("forest");
    expect(store().progress).toEqual(createProgress());
  });

  it("applies a change and reports what it earned", () => {
    const star = getWorld("forest").stars[0].id;
    const rewards = store().apply((p) => collectStar(p, star));
    expect(store().progress.forest.stars).toEqual([star]);
    expect(rewards).toContainEqual({ type: "xp", amount: 10 });
    expect(rewards).toContainEqual({ type: "badge", badge: "first-star" });
  });

  it("reports nothing for a change that changes nothing", () => {
    expect(store().apply((p) => p)).toEqual([]);
  });

  it("keeps the active world in step when Milo travels", () => {
    store().travel("snow");
    expect(store().world).toBe("snow");
    expect(activeWorld().id).toBe("snow");
    store().travel("forest");
    expect(activeWorld().id).toBe("forest");
  });

  it("goes back to the very beginning on reset", () => {
    store().travel("snow");
    store().apply((p) => bringHome(p, "reef"));
    store().apply((p) => collectStar(p, getWorld("snow").stars[0].id));
    store().reset();
    expect(store().world).toBe("forest");
    expect(activeWorld().id).toBe("forest");
    expect(store().progress).toEqual(createProgress());
  });
});

describe("hasSavedProgress", () => {
  it("is false for a brand new game", () => {
    expect(hasSavedProgress(createProgress())).toBe(false);
  });

  it("is true after anything worth continuing, in any world", () => {
    const snow = getWorld("snow");
    const forest = getWorld("forest");
    expect(hasSavedProgress(collectStar(createProgress(), forest.stars[0].id))).toBe(true);
    expect(hasSavedProgress(collectStar(createProgress(), snow.stars[0].id))).toBe(true);
    expect(hasSavedProgress(startMission(createProgress(), "forest"))).toBe(true);
    expect(hasSavedProgress(findLittleOne(createProgress(), snow.mission.littleOnes[0].id))).toBe(true);
    expect(hasSavedProgress(completePuzzleRound(createProgress(), "shapes", 1))).toBe(true);
    expect(hasSavedProgress(completePuzzleRound(createProgress(), "sizes", 1))).toBe(true);
    // Whoever has every world open can begin with the last chapter.
    expect(hasSavedProgress(bringHome(createProgress(), "meadow"))).toBe(true);
    // So is a flower that has opened in the big field, where a grown-up has let him go at once.
    const meadow = new Meadow();
    meadow.tread(3, 4);
    expect(hasSavedProgress(keepFlowers(createProgress(), meadow.pack()))).toBe(true);
    expect(hasSavedProgress(followMilo(createProgress()))).toBe(true);
    expect(hasSavedProgress(finishPicture(createProgress(), 0))).toBe(true);
  });
});
