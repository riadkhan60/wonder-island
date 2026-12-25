import { describe, expect, it } from "vitest";
import { GUEST_WORLDS, passengersOf, type GuestWorld } from "@/game/chapter/cast";
import { WORLD_IDS } from "@/game/world/types";
import { getWorld } from "@/game/world/worlds";
import { celebrationFromRewards } from "./celebrations";
import {
  BADGES,
  BADGE_ORDER,
  LEVELS,
  PUZZLE_ROUNDS,
  bringHome,
  chapterGoals,
  collectStar,
  collectTreasure,
  completeMission,
  completePuzzleRound,
  computeXp,
  createProgress,
  describeRewards,
  earnedBadges,
  findLittleOne,
  finishPicture,
  followMilo,
  goals,
  homeSoFar,
  isChapterComplete,
  isChapterOpen,
  isEverybodyHome,
  isFieldOpen,
  isWorldComplete,
  isWorldOpen,
  keepFlowers,
  levelForXp,
  levelProgress,
  takePhotograph,
  totalStars,
  type Progress,
} from "./progression";

const home = (worlds: readonly GuestWorld[], base: Progress = createProgress()): Progress => worlds.reduce(bringHome, base);
const gliders = (count = 5): Progress => getWorld("airfield").mission.littleOnes.slice(0, count).reduce((p, little) => findLittleOne(p, little.id), createProgress());
/** Everything there is to do on the nineteen islands, but for what gives no points. */
const islands = (): Progress =>
  WORLD_IDS.reduce((done, world) => {
    const def = getWorld(world);
    let p = def.stars.reduce((acc, star) => collectStar(acc, star.id), done);
    p = completeMission(def.mission.littleOnes.reduce((acc, little) => findLittleOne(acc, little.id), p), world);
    for (const puzzle of def.puzzles) for (let round = 1; round <= PUZZLE_ROUNDS; round++) p = completePuzzleRound(p, puzzle, round);
    return (def.hunt?.items ?? []).reduce((acc, item) => collectTreasure(acc, item.id), p);
  }, createProgress());

describe("the last chapter", () => {
  it("opens as soon as Suki's gliders are home, whatever else there is still to do", () => {
    expect(isChapterOpen(createProgress())).toBe(false);
    expect(isChapterOpen(gliders())).toBe(false);
    expect(isChapterOpen(completeMission(gliders(), "airfield"))).toBe(true);
    // And for whoever has every world open.
    expect(isChapterOpen(createProgress(), true)).toBe(true);
  });

  it("is told of as the last glider comes home, and only then", () => {
    const before = gliders();
    const after = completeMission(before, "airfield");
    expect(describeRewards(before, after)).toContainEqual({ type: "chapter-open" });
    expect(describeRewards(gliders(4), before)).not.toContainEqual({ type: "chapter-open" });
    expect(describeRewards(after, collectStar(after, getWorld("airfield").stars[0].id))).not.toContainEqual({ type: "chapter-open" });
    const card = celebrationFromRewards(describeRewards(before, after))!;
    expect(card.kind).toBe("chapter-open");
    expect(`${card.title} ${card.subtitle}`).toMatch(/Suki/);
    expect(card.badges).toEqual(["glider-friend"]);
  });

  it("remembers every island that is home, once, and nothing else", () => {
    const start = createProgress();
    expect(start.chapter).toEqual({ home: [], photo: false, field: { followed: false, pictures: 0, open: "" } });
    const one = bringHome(start, "reef");
    expect(one.chapter.home).toEqual(["reef"]);
    expect(start.chapter.home).toEqual([]);
    expect(bringHome(one, "reef")).toBe(one);
    expect(bringHome(one, "airfield" as GuestWorld)).toBe(one);
    expect(bringHome(one, "atlantis" as GuestWorld)).toBe(one);
    for (const world of WORLD_IDS) expect(one[world]).toBe(start[world]);
  });

  it("knows how many animals are home, up to all two hundred", () => {
    expect(homeSoFar(createProgress())).toBe(0);
    expect(homeSoFar(home(["forest", "castle"]))).toBe(passengersOf("forest").length + passengersOf("castle").length);
    expect(isEverybodyHome(home(GUEST_WORLDS.slice(1)))).toBe(false);
    expect(isEverybodyHome(home(GUEST_WORLDS))).toBe(true);
    expect(homeSoFar(home(GUEST_WORLDS))).toBe(200);
  });

  it("ends with a photograph of everybody, which cannot be taken before everybody is there", () => {
    const nearly = home(GUEST_WORLDS.slice(1));
    expect(takePhotograph(nearly)).toBe(nearly);
    const all = home(GUEST_WORLDS);
    expect(isChapterComplete(all)).toBe(false);
    const done = takePhotograph(all);
    expect(done.chapter.photo).toBe(true);
    expect(isChapterComplete(done)).toBe(true);
    expect(takePhotograph(done)).toBe(done);
    expect(bringHome(done, "forest")).toBe(done);
  });

  it("gives ten points for every island and sixty-five for the photograph, which makes ten thousand for the whole of Wonder Island", () => {
    expect(computeXp(home(["forest"]))).toBe(10);
    expect(computeXp(home(GUEST_WORLDS))).toBe(180);
    expect(computeXp(takePhotograph(home(GUEST_WORLDS)))).toBe(245);
    const all = islands();
    expect(computeXp(all)).toBe(9755);
    const done = takePhotograph(home(GUEST_WORLDS, all));
    expect(computeXp(done)).toBe(10_000);
    expect(levelForXp(computeXp(done))).toEqual({ level: 105, title: "Hero of Wonder Island", xp: 10_000 });
    expect(LEVELS).toHaveLength(105);
    expect(levelProgress(10_000)).toMatchObject({ level: 105, needed: null, fraction: 1 });
    // Whoever has finished all nineteen islands has one more to reach, and reaches it with the photograph.
    expect(levelProgress(9755)).toMatchObject({ level: 104, current: 5, needed: 250 });
    expect(levelForXp(computeXp(home(GUEST_WORLDS, all))).level).toBe(104);
  });

  it("changes nothing about the islands themselves", () => {
    const all = islands();
    const done = takePhotograph(home(GUEST_WORLDS, all));
    const nothing = takePhotograph(home(GUEST_WORLDS));
    expect(totalStars(done)).toBe(totalStars(all));
    for (const world of WORLD_IDS) {
      expect(isWorldComplete(done, world), world).toBe(isWorldComplete(all, world));
      expect(isWorldComplete(nothing, world), world).toBe(false);
      expect(isWorldOpen(nothing, world), world).toBe(isWorldOpen(createProgress(), world));
      expect(goals(done, world), world).toEqual(goals(all, world));
    }
  });

  it("has four stickers of its own, and Friendship Field two, the last of all", () => {
    expect(BADGE_ORDER).toHaveLength(208);
    const [mine, fields] = [BADGE_ORDER.slice(202, 206), BADGE_ORDER.slice(206)];
    expect(mine).toEqual(["cloud-waker", "parade-leader", "everybodys-hero", "wonder-family"]);
    expect(fields).toEqual(["follow-me", "flower-painter"]);
    for (const badge of [...mine, ...fields]) {
      expect(BADGES[badge].id).toBe(badge);
      expect(BADGES[badge].icon.length, badge).toBeGreaterThan(0);
      expect(BADGES[badge].description.length, badge).toBeGreaterThan(15);
      expect(BADGES[badge].description.length, badge).toBeLessThanOrEqual(62);
    }
    expect(new Set(BADGE_ORDER.map((badge) => BADGES[badge].title)).size).toBe(BADGE_ORDER.length);
    expect(earnedBadges(createProgress())).toEqual([]);
    expect(earnedBadges(home(["moon"]))).toEqual(["cloud-waker"]);
    expect(earnedBadges(home(GUEST_WORLDS.slice(0, 8)))).toEqual(["cloud-waker"]);
    expect(earnedBadges(home(GUEST_WORLDS.slice(3, 12)))).toEqual(["cloud-waker", "parade-leader"]);
    expect(earnedBadges(home(GUEST_WORLDS.slice(1)))).toEqual(["cloud-waker", "parade-leader"]);
    expect(earnedBadges(home(GUEST_WORLDS))).toEqual(["cloud-waker", "parade-leader", "everybodys-hero"]);
    expect(earnedBadges(takePhotograph(home(GUEST_WORLDS)))).toEqual(mine);
    expect(describeRewards(home(GUEST_WORLDS), takePhotograph(home(GUEST_WORLDS)))).toContainEqual({ type: "badge", badge: "wonder-family" });
  });

  it("has three things to do in the sticker book", () => {
    expect(chapterGoals(home(["snow"]))).toMatchObject([
      { id: "gather", current: 6, total: 200, done: false },
      { id: "photograph", current: 0, total: 1, done: false },
      { id: "picture", current: 0, total: 1, done: false },
    ]);
    expect(chapterGoals(finishPicture(takePhotograph(home(GUEST_WORLDS)), 0)).map((goal) => [goal.current, goal.done])).toEqual([
      [200, true],
      [1, true],
      [1, true],
    ]);
    for (const goal of chapterGoals(createProgress())) {
      expect(goal.label.length).toBeGreaterThan(8);
      expect(goal.label.length).toBeLessThanOrEqual(30);
      expect(goal.icon.length).toBeGreaterThan(0);
    }
  });
});

describe("Friendship Field", () => {
  const start = createProgress();

  it("is open once the big photograph has been taken, or with a grown-up's switch", () => {
    expect(isFieldOpen(start)).toBe(false);
    expect(isFieldOpen(start, true)).toBe(true);
    expect(isFieldOpen(home(GUEST_WORLDS))).toBe(false);
    expect(isFieldOpen(takePhotograph(home(GUEST_WORLDS)))).toBe(true);
  });

  it("remembers the flowers that are open, and changes nothing where nothing has changed", () => {
    const some = keepFlowers(start, "abcd");
    expect(some.chapter.field).toEqual({ followed: false, pictures: 0, open: "abcd" });
    expect(keepFlowers(some, "abcd")).toBe(some);
    expect(start.chapter.field.open).toBe("");
    expect(keepFlowers(some, "").chapter.field.open).toBe("");
    for (const world of WORLD_IDS) expect(some[world]).toBe(start[world]);
    expect(some.chapter.home).toBe(start.chapter.home);
  });

  it("begins the next picture with buds when one is done, and none is done twice", () => {
    const one = finishPicture(keepFlowers(start, "abcd"), 0);
    expect(one.chapter.field).toMatchObject({ pictures: 1, open: "" });
    expect(finishPicture(one, 0)).toBe(one);
    expect(finishPicture(one, 1).chapter.field.pictures).toBe(2);
    // The flowers of the next one are not lost if the first is told of once more.
    const more = keepFlowers(one, "efgh");
    expect(finishPicture(more, 0)).toBe(more);
  });

  it("gives a sticker when everybody has run after him, one for the first picture, and no points, so that nothing is missing without them", () => {
    const followed = followMilo(start);
    expect(followed.chapter.field.followed).toBe(true);
    expect(followMilo(followed)).toBe(followed);
    expect(describeRewards(start, followed)).toEqual([{ type: "badge", badge: "follow-me" }]);
    expect(describeRewards(followed, finishPicture(followed, 0))).toEqual([{ type: "badge", badge: "flower-painter" }]);
    expect(describeRewards(finishPicture(start, 0), finishPicture(start, 1))).toEqual([]);
    expect(describeRewards(start, keepFlowers(start, "abcd"))).toEqual([]);
    expect(earnedBadges(finishPicture(followed, 0))).toEqual(["follow-me", "flower-painter"]);
    const all = takePhotograph(home(GUEST_WORLDS, islands()));
    expect(computeXp(finishPicture(followMilo(all), 0))).toBe(10_000);
    const card = celebrationFromRewards(describeRewards(start, followed))!;
    expect(card).toMatchObject({ kind: "badge", badges: ["follow-me"], title: BADGES["follow-me"].title });
  });
});
