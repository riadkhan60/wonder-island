import { describe, expect, it } from "vitest";
import { GUEST_WORLDS } from "@/game/chapter/cast";
import { WORLD_IDS, type WorldId } from "@/game/world/types";
import { getWorld } from "@/game/world/worlds";
import {
  BADGES,
  BADGE_ORDER,
  PUZZLE_ROUNDS,
  bringHome,
  collectStar,
  createProgress,
  createWorldProgress,
  earnedBadges,
  finishPicture,
  followMilo,
  goals,
  takePhotograph,
  type BadgeId,
  type GoalId,
  type Progress,
  type WorldProgress,
} from "./progression";
import { BOOK_PAGES, NO_NEWS, clueOf, clueWords, hasNews, newsFrom, pageAfter, pageOfSticker, pageToOpenAt, stickersOn, wasLookedAt, wasTouched } from "./stickerBook";

/** Whoever has done one thing to do on an island, and nothing else anywhere. */
function only(world: WorldId, goal: GoalId): Progress {
  const { stars, mission, hunt, job } = getWorld(world);
  const page: WorldProgress = createWorldProgress(world);
  if (goal === "stars") page.stars = stars.map(({ id }) => id);
  else if (goal === "rescue") Object.assign(page, { mission: "complete", found: mission.littleOnes.map(({ id }) => id) });
  else if (goal === "hunt") page.treasures = hunt!.items.map(({ id }) => id);
  else if (goal === "job") page.jobs = job.spots.map(({ id }) => id);
  else if (goal === "tunes") page.tunes = 3;
  else page.puzzles[goal] = PUZZLE_ROUNDS;
  return { ...createProgress(), [world]: page };
}

const everything = (world: WorldId): Progress => ({
  ...createProgress(),
  [world]: goals(createProgress(), world).reduce<WorldProgress>((page, { id }) => {
    const { stars, found, mission, puzzles, treasures, jobs, tunes } = only(world, id)[world];
    return {
      stars: [...page.stars, ...stars],
      found: [...page.found, ...found],
      mission: mission === "complete" ? mission : page.mission,
      puzzles: { ...page.puzzles, ...Object.fromEntries(Object.entries(puzzles).filter(([, rounds]) => rounds > 0)) },
      treasures: [...page.treasures, ...treasures],
      jobs: [...page.jobs, ...jobs],
      tunes: page.tunes + tunes,
    };
  }, createWorldProgress(world)),
});

const FOR_STARS: readonly BadgeId[] = ["first-star", "star-collector", "super-star"];

describe("the pages of the sticker book", () => {
  it("are Milo's own, one for each island in their order, and the last chapter's", () => {
    expect(BOOK_PAGES).toEqual(["milo", ...WORLD_IDS, "rescue"]);
  });

  it("hold every sticker there is, each on one page", () => {
    const all = BOOK_PAGES.flatMap((page) => stickersOn(page));
    expect(all).toHaveLength(BADGE_ORDER.length);
    expect(new Set(all)).toEqual(new Set(BADGE_ORDER));
    for (const page of BOOK_PAGES) for (const id of stickersOn(page)) expect(pageOfSticker(id), id).toBe(page);
  });

  it("have what can be earned on an island on its page, and what counts everywhere on Milo's", () => {
    expect(stickersOn("milo")).toEqual(FOR_STARS);
    for (const world of WORLD_IDS) {
      const earned = earnedBadges(everything(world)).filter((id) => !FOR_STARS.includes(id));
      expect(new Set(stickersOn(world)), world).toEqual(new Set(earned));
      // The one for the whole island comes last.
      expect(stickersOn(world)[earned.length - 1], world).toBe(`${world}-champion`);
    }
    expect(stickersOn("rescue")).toEqual(["cloud-waker", "parade-leader", "everybodys-hero", "wonder-family", "follow-me", "flower-painter"]);
  });

  it("go round, so that there is no last page to be stuck on", () => {
    expect(pageAfter("milo", "next")).toBe("forest");
    expect(pageAfter("rescue", "next")).toBe("milo");
    expect(pageAfter("milo", "previous")).toBe("rescue");
    expect(pageAfter("airfield", "next")).toBe("rescue");
  });
});

describe("what a sticker is still waiting for", () => {
  it("is the very thing that earns it", () => {
    for (const world of WORLD_IDS) {
      for (const { id, label } of goals(createProgress(), world)) {
        const earned = earnedBadges(only(world, id)).filter((badge) => !FOR_STARS.includes(badge));
        // The forest's stars have no sticker of their own there: they are the first ten of all.
        expect(earned, `${world} ${id}`).toHaveLength(world === "forest" && id === "stars" ? 0 : 1);
        if (earned.length === 0) continue;
        const [before, after] = [clueOf(earned[0], createProgress()), clueOf(earned[0], only(world, id))];
        expect(before.line, `${world} ${id}`).toContain(label);
        expect(before.current).toBe(0);
        expect(after.current).toBe(after.total);
      }
    }
  });

  it("says where the next one of several is, and never where one was that has been found", () => {
    const { stars, hunt, job, music } = getWorld("snow");
    expect(clueOf("snow-star", createProgress())).toEqual({ line: `Find the stars! ${stars[0].hint}`, current: 0, total: 10 });
    expect(clueOf("snow-star", collectStar(createProgress(), stars[0].id))).toEqual({ line: `Find the stars! ${stars[1].hint}`, current: 1, total: 10 });
    expect(clueOf("snow-gems", createProgress()).line).toBe(`Find the hidden gems! ${hunt!.items[0].hint}`);
    expect(clueOf("snow-lanterns", createProgress()).line).toBe(`Light the ice lanterns! ${job.spots[0].hint}`);
    expect(clueOf("snow-tunes", createProgress()).line).toBe(`Copy the music box tunes! ${music.hint}`);
    // Whose game it is stands in its name.
    expect(clueOf("counting-star", createProgress()).line).toBe("Count Finn's berries!");
  });

  it("counts for a whole island what has to be done for it, and not what is only for fun", () => {
    const forest = clueOf("forest-champion", createProgress());
    expect(forest).toEqual({ line: "Finish everything in Rainbow Forest!", current: 0, total: 4 });
    expect(clueOf("forest-champion", only("forest", "colors")).current).toBe(1);
    expect(clueOf("forest-champion", only("forest", "hunt")).current).toBe(0);
    // On the big islands the gems count as well.
    expect(clueOf("moon-champion", only("moon", "hunt"))).toMatchObject({ current: 1, line: "Finish everything on Stardust Moon!" });
    for (const world of WORLD_IDS) {
      const done = clueOf(`${world}-champion` as BadgeId, everything(world));
      expect(done.current, world).toBe(done.total);
    }
  });

  it("counts the stars of all islands on Milo's page, and never past what is wanted", () => {
    const three = getWorld("snow").stars.slice(0, 3).reduce((progress, { id }) => collectStar(progress, id), createProgress());
    expect(clueOf("first-star", three)).toMatchObject({ current: 1, total: 1 });
    expect(clueOf("star-collector", three)).toMatchObject({ current: 3, total: 5 });
    expect(clueOf("super-star", three)).toMatchObject({ current: 3, total: 10 });
  });

  it("follows the last chapter", () => {
    let progress = createProgress();
    const now = () => stickersOn("rescue").map((id) => clueOf(id, progress)).map(({ current, total }) => `${current}/${total}`);
    expect(now()).toEqual(["0/1", "0/9", "0/200", "0/1", "0/1", "0/1"]);
    progress = bringHome(progress, GUEST_WORLDS[0]);
    expect(now().slice(0, 2)).toEqual(["1/1", "1/9"]);
    progress = finishPicture(followMilo(takePhotograph(GUEST_WORLDS.reduce(bringHome, progress))), 0);
    expect(now()).toEqual(["1/1", "9/9", "200/200", "1/1", "1/1", "1/1"]);
  });

  it("is full for every sticker that has been earned, and for no other", () => {
    const some = [everything("forest"), everything("reef"), only("town", "job"), bringHome(createProgress(), "snow"), createProgress()];
    for (const progress of some) {
      const earned = new Set(earnedBadges(progress));
      for (const id of BADGE_ORDER) {
        const { current, total } = clueOf(id, progress);
        expect(current >= total, id).toBe(earned.has(id));
      }
    }
  });

  it("is not full while the little ones have been found and are not home yet", () => {
    for (const world of WORLD_IDS) {
      const { littleOnes } = getWorld(world).mission;
      const found = { ...createWorldProgress(world), mission: "active" as const, found: littleOnes.map(({ id }) => id) };
      const progress = { ...createProgress(), [world]: found };
      const id = stickersOn(world).find((one) => !earnedBadges(progress).includes(one) && earnedBadges(only(world, "rescue")).includes(one))!;
      const { current, total } = clueOf(id, progress);
      expect(current, id).toBe(total - 1);
    }
  });

  it("is short, ends as a sentence does, and blames nobody", () => {
    for (const id of BADGE_ORDER) {
      const { line } = clueOf(id, createProgress());
      expect(line, id).toMatch(/[.!]$/);
      expect(line.length, `${id}: ${line}`).toBeLessThan(95);
      expect(line, id).not.toMatch(/not yet|wrong|missing|only|must/i);
    }
  });

  it("is said with how far it has come, once somebody has begun with it", () => {
    expect(clueWords({ line: "Count Finn's berries!", current: 0, total: 3 })).toBe("Count Finn's berries!");
    expect(clueWords({ line: "Count Finn's berries!", current: 2, total: 3 })).toBe("Count Finn's berries! 2 of 3 so far.");
  });
});

describe("a sticker that is new", () => {
  const won = newsFrom(NO_NEWS, ["first-star", "duck-hero"]);

  it("opens the book at its page, once", () => {
    expect(pageToOpenAt(NO_NEWS, "snow")).toBe("snow");
    expect(pageToOpenAt(won, "snow")).toBe("forest");
    // The page is open now. The next time the book opens where Milo is.
    const seen = wasLookedAt(won, "forest");
    expect(pageToOpenAt(seen, "snow")).toBe("snow");
    // Another page has shown nothing of it.
    expect(wasLookedAt(won, "beach")).toBe(won);
    expect(pageToOpenAt(newsFrom(seen, ["snow-star"]), "forest")).toBe("snow");
  });

  it("is new until it has been touched, and one at a time glows on a page: the newest", () => {
    expect(hasNews(won, "forest")).toBe("duck-hero");
    expect(hasNews(won, "milo")).toBe("first-star");
    expect(hasNews(won, "snow")).toBeNull();
    const two = newsFrom(won, ["shape-master"]);
    expect(hasNews(two, "forest")).toBe("shape-master");
    expect(hasNews(wasTouched(two, "shape-master"), "forest")).toBe("duck-hero");
    expect(hasNews(wasLookedAt(won, "forest"), "forest")).toBe("duck-hero");
  });

  it("changes nothing where there is nothing to change", () => {
    expect(newsFrom(won, [])).toBe(won);
    expect(newsFrom(won, ["duck-hero"]).fresh).toEqual(won.fresh);
    expect(wasTouched(won, "snow-star")).toBe(won);
    expect(wasLookedAt(NO_NEWS, "forest")).toBe(NO_NEWS);
  });
});

it("every sticker says what it was for", () => {
  for (const id of BADGE_ORDER) expect(BADGES[id].description, id).toMatch(/[.!]$/);
});
