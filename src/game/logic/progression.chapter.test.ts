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
  goals,
  homeSoFar,
  isChapterComplete,
  isChapterOpen,
  isEverybodyHome,
  isWorldComplete,
  isWorldOpen,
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
    expect(start.chapter).toEqual({ home: [], photo: false });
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

  it("has four stickers of its own, the last of all", () => {
    expect(BADGE_ORDER).toHaveLength(206);
    const mine = BADGE_ORDER.slice(202);
    expect(mine).toEqual(["cloud-waker", "parade-leader", "everybodys-hero", "wonder-family"]);
    for (const badge of mine) {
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

  it("has two things to do in the sticker book", () => {
    expect(chapterGoals(home(["snow"]))).toMatchObject([
      { id: "gather", current: 6, total: 200, done: false },
      { id: "photograph", current: 0, total: 1, done: false },
    ]);
    expect(chapterGoals(takePhotograph(home(GUEST_WORLDS))).map((goal) => [goal.current, goal.done])).toEqual([
      [200, true],
      [1, true],
    ]);
    for (const goal of chapterGoals(createProgress())) {
      expect(goal.label.length).toBeGreaterThan(8);
      expect(goal.label.length).toBeLessThanOrEqual(30);
      expect(goal.icon.length).toBeGreaterThan(0);
    }
  });
});
