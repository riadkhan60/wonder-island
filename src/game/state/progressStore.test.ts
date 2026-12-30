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
import { NO_NEWS } from "@/game/logic/stickerBook";
import { activeWorld, getWorld } from "@/game/world/worlds";
import { NEW_BOOK } from "@/game/storybook/marks";
import { hasAnythingSaved, hasSavedProgress, useProgressStore } from "./progressStore";
import { PROGRESS_STORAGE_KEY } from "./save";

const store = () => useProgressStore.getState();

beforeEach(() => {
  localStorage.clear();
  useProgressStore.setState({ progress: createProgress(), world: "forest", book: NEW_BOOK, news: NO_NEWS, aside: null });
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

describe("the adventure that was put aside", () => {
  const star = getWorld("snow").stars[0].id;
  /** Some way into the game: a star on the snow, and a story read. */
  const play = () => {
    store().travel("snow");
    store().apply((p) => collectStar(p, star));
    store().readStory("olive");
  };

  it("is what starting over leaves behind, whole, and comes back whole", () => {
    expect(store().aside).toBeNull();
    play();
    const before = { progress: store().progress, world: store().world, book: store().book, news: store().news };
    store().reset();
    expect(store().aside).toEqual(before);

    store().bringBack();
    expect(store().progress).toEqual(before.progress);
    expect(store().book).toEqual(before.book);
    expect(store().world).toBe("snow");
    expect(activeWorld().id).toBe("snow");
    // Nothing had been done in between, so nothing is left to put aside.
    expect(store().aside).toBeNull();
  });

  it("changes places with the one that is played now, so that neither is ever lost", () => {
    play();
    const first = store().progress;
    store().reset();
    store().apply((p) => collectStar(p, getWorld("forest").stars[0].id));
    const second = store().progress;
    store().bringBack();
    expect(store().progress).toEqual(first);
    expect(store().aside?.progress).toEqual(second);
    store().bringBack();
    expect(store().progress).toEqual(second);
    expect(store().aside?.progress).toEqual(first);
  });

  it("stays when somebody starts over again before anything has happened", () => {
    play();
    store().reset();
    const { aside } = store();
    store().reset();
    expect(store().aside).toEqual(aside);
  });

  it("is nothing to bring back where nothing was put aside", () => {
    play();
    const now = store().progress;
    store().bringBack();
    expect(store().progress).toBe(now);
    expect(store().world).toBe("snow");
  });

  it("is kept on the device with the rest of the save, and read as carefully", async () => {
    play();
    const { progress } = store();
    store().reset();
    const kept = JSON.parse(localStorage.getItem(PROGRESS_STORAGE_KEY)!);
    await useProgressStore.persist.rehydrate();
    expect(store().aside).toEqual({ progress, world: "snow", book: { read: ["olive"], page: null }, news: { fresh: ["first-star"], unseen: true } });

    kept.state.aside = { progress: { snow: { stars: [star, "nobody"] } }, world: "nowhere", book: 7 };
    localStorage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify(kept));
    await useProgressStore.persist.rehydrate();
    expect(store().aside?.progress.snow.stars).toEqual([star]);
    expect(store().aside?.world).toBe("forest");
    expect(store().aside?.book).toEqual(NEW_BOOK);

    // A save from before there was such a thing, and one in which nothing is left of it.
    for (const aside of [undefined, null, "old", {}, { progress: {} }]) {
      kept.state.aside = aside;
      localStorage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify(kept));
      await useProgressStore.persist.rehydrate();
      expect(store().aside).toBeNull();
    }
  });
});

describe("the storybook's marks", () => {
  const saved = () => JSON.parse(localStorage.getItem(PROGRESS_STORAGE_KEY)!).state as { book?: unknown; world: string };

  it("begin with nothing read, and are kept on the device with the rest of the save", () => {
    expect(store().book).toEqual({ read: [], page: null });
    store().openBookAt("olive");
    store().readStory("olive");
    store().readStory("milo");
    store().readStory("olive");
    expect(store().book).toEqual({ read: ["olive", "milo"], page: "olive" });
    expect(saved().book).toEqual({ read: ["olive", "milo"], page: "olive" });
  });

  it("come back with the save: what is good of them", async () => {
    store().travel("snow");
    store().readStory("pip");
    const kept = saved();
    localStorage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify({ version: 2, state: { ...kept, book: { read: ["pip", "nobody", 7, "pip"], page: "nobody" } } }));
    await useProgressStore.persist.rehydrate();
    expect(store().book).toEqual({ read: ["pip"], page: null });
    // A save from before there was a book has none.
    localStorage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify({ version: 2, state: { ...kept, book: undefined } }));
    await useProgressStore.persist.rehydrate();
    expect(store().book).toEqual(NEW_BOOK);
    expect(store().world).toBe("snow");
  });

  it("go when everything starts over", () => {
    store().openBookAt("pip");
    store().readStory("pip");
    store().reset();
    expect(store().book).toEqual(NEW_BOOK);
  });

  it("are no reason to save again when nothing about them has changed", () => {
    store().openBookAt("olive");
    store().readStory("olive");
    const before = store();
    store().openBookAt("olive");
    store().readStory("olive");
    expect(store()).toBe(before);
  });

  it("do not make a new game look like one that has been played", () => {
    store().readStory("olive");
    expect(hasSavedProgress(store().progress)).toBe(false);
  });

  it("are something to start over with all the same, and so is the page at which it is open", () => {
    expect(hasAnythingSaved(store())).toBe(false);
    store().openBookAt("olive");
    expect(hasAnythingSaved(store())).toBe(true);
    store().reset();
    expect(hasAnythingSaved(store())).toBe(false);
    store().readStory("olive");
    expect(hasAnythingSaved(store())).toBe(true);
    store().reset();
    store().apply((p) => collectStar(p, getWorld("snow").stars[0].id));
    expect(hasAnythingSaved(store())).toBe(true);
  });
});

describe("the new stickers", () => {
  const star = () => store().apply((p) => collectStar(p, getWorld("snow").stars[0].id));

  it("are kept from the moment they are won until they are touched, and with the save", async () => {
    expect(store().news).toEqual(NO_NEWS);
    star();
    expect(store().news).toEqual({ fresh: ["first-star"], unseen: true });
    // Another star brings no other sticker, and changes nothing about this one.
    store().apply((p) => collectStar(p, getWorld("snow").stars[1].id));
    await useProgressStore.persist.rehydrate();
    expect(store().news).toEqual({ fresh: ["first-star"], unseen: true });
    store().lookAtStickers("milo");
    expect(store().news).toEqual({ fresh: ["first-star"], unseen: false });
    store().touchSticker("first-star");
    await useProgressStore.persist.rehydrate();
    expect(store().news).toEqual(NO_NEWS);
  });

  it("are no reason to save again when nothing about them has changed", () => {
    star();
    store().lookAtStickers("milo");
    const before = store();
    store().lookAtStickers("milo");
    store().lookAtStickers("snow");
    store().touchSticker("duck-hero");
    expect(store()).toBe(before);
  });

  it("are none in a save from before there was such a thing, and only such as have been won in a damaged one", async () => {
    star();
    const kept = JSON.parse(localStorage.getItem(PROGRESS_STORAGE_KEY)!);
    for (const [news, read] of [
      [undefined, NO_NEWS],
      [7, NO_NEWS],
      [{ fresh: "first-star" }, NO_NEWS],
      [{ fresh: ["duck-hero", "nobody", "first-star", "first-star"], unseen: "yes" }, { fresh: ["first-star"], unseen: false }],
    ]) {
      kept.state.news = news;
      localStorage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify(kept));
      await useProgressStore.persist.rehydrate();
      expect(store().news).toEqual(read);
    }
  });

  it("go with the adventure they were won in", () => {
    star();
    store().reset();
    expect(store().news).toEqual(NO_NEWS);
    store().bringBack();
    expect(store().news.fresh).toEqual(["first-star"]);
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
