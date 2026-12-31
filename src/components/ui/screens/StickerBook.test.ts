import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { GUEST_WORLDS } from "@/game/chapter/cast";
import { BADGES, BADGE_ORDER, bringHome, collectStar, completePuzzleRound, createProgress, finishPicture, type BadgeId, type Progress } from "@/game/logic/progression";
import { hidingHint } from "@/game/logic/dialogs";
import { BOOK_PAGES, NO_NEWS, stickersOn, type StickerNews } from "@/game/logic/stickerBook";
import { WORLD_IDS, type WorldId } from "@/game/world/types";
import { getWorld } from "@/game/world/worlds";
import { invitedProgress } from "@/test/invited";
import { pageLook } from "../stickerbook/pageLook";
import { StickerBook } from "./StickerBook";

/**
 * Rendered to text, the stores answer with the state they started with, so
 * the world Milo is in and what the child has done are handed to the sticker
 * book here instead.
 */
const shown = vi.hoisted(() => ({
  world: "forest" as WorldId,
  progress: null as unknown,
  news: null as unknown,
  openWorlds: false,
  voice: true,
  chapter: null as unknown,
  speaks: true,
}));

vi.mock("@/game/state/progressStore", async (importOriginal) => {
  const real = await importOriginal<typeof import("@/game/state/progressStore")>();
  const { getWorld: worldOf } = await import("@/game/world/worlds");
  return { ...real, useWorld: () => worldOf(shown.world), useProgressStore: Object.assign((pick: (state: unknown) => unknown) => pick(shown), real.useProgressStore) };
});
vi.mock("@/game/state/settingsStore", async (importOriginal) => {
  const real = await importOriginal<typeof import("@/game/state/settingsStore")>();
  return { ...real, useSettingsStore: Object.assign((pick: (state: unknown) => unknown) => pick(shown), real.useSettingsStore) };
});
vi.mock("@/game/state/gameStore", async (importOriginal) => {
  const real = await importOriginal<typeof import("@/game/state/gameStore")>();
  return { ...real, useGameStore: Object.assign((pick: (state: unknown) => unknown) => pick(shown), real.useGameStore) };
});
vi.mock("../hooks/useCanSpeak", () => ({ useCanSpeak: () => shown.speaks }));

beforeEach(() => {
  Object.assign(shown, { progress: createProgress(), news: NO_NEWS, openWorlds: false, voice: true, chapter: null, speaks: true });
});

/** The sticker book as text, while Milo is in the given world. As long as nothing else is said, he has not done anything yet. */
function stickerBook(world: WorldId, progress?: Progress, news?: StickerNews): string {
  shown.world = world;
  if (progress) shown.progress = progress;
  if (news) shown.news = news;
  return renderToStaticMarkup(createElement(StickerBook));
}

/** What can be read or heard of a piece of the page. */
const words = (html: string) =>
  html
    .replace(/<svg.*?<\/svg>/g, "")
    .replace(/<[^>]*>/g, "")
    .replace(/&#x27;|&rsquo;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, "&");

const buttons = (html: string, name: string) => [...html.matchAll(new RegExp(`<button([^>]*class="${name}[^>]*)>(.*?)</button>`, "g"))].map(([, tag, inside]) => ({ tag, inside, words: words(inside) }));
const spots = (html: string) => buttons(html, "stickerbook__spot");
const tabs = (html: string) => buttons(html, "stickerbook__tab");
const clues = (html: string) => buttons(html, "stickerbook__clue");
const nameOf = (id: BadgeId) => BADGES[id].title;

describe("Milo's sticker book", () => {
  it("opens at the page of the island where Milo is, with the stickers of that page and no others", () => {
    for (const world of WORLD_IDS) {
      const html = stickerBook(world);
      expect(tabs(html).filter(({ tag }) => tag.includes('aria-selected="true"')).map((one) => one.words), world).toEqual([getWorld(world).name]);
      expect(spots(html).map((one) => one.words), world).toEqual(stickersOn(world).map((id) => `${nameOf(id)}, still to come`));
    }
  });

  it("opens at the last chapter's page while Milo is in it", () => {
    shown.chapter = { stage: "party" };
    expect(spots(stickerBook("airfield", invitedProgress())).map((one) => one.words)).toEqual(stickersOn("rescue").map((id) => `${nameOf(id)}, still to come`));
  });

  it("opens at a new sticker nobody has seen in it, which glows alone, and says that it is new", () => {
    const won = getWorld("snow").stars.slice(0, 5).reduce((progress, { id }) => collectStar(progress, id), createProgress());
    const html = stickerBook("snow", won, { fresh: ["first-star", "star-collector"], unseen: true });
    expect(spots(html).map((one) => one.words)).toEqual(["First Star, yours", "Star Collector, new", "Super Star, 5 of 10 so far"]);
    expect(spots(html).filter(({ tag }) => tag.includes("data-fresh"))).toHaveLength(1);
    // The pictures at the top show where new ones are.
    expect(tabs(html).filter(({ tag }) => tag.includes("data-new"))).toHaveLength(1);
    expect(tabs(html)[0].words).toBe("Milo's sticker book, new sticker");
    // Seen there once, it opens where Milo is again.
    expect(words(stickerBook("snow", won, { fresh: ["star-collector"], unseen: false }))).toContain("Page 3 of 21: Snowflake Hills, 0 of 8 stickers");
  });

  it("shows a sticker one has in its colours, and one still to come as its shape with a ring that has come as far as the child", () => {
    const begun = completePuzzleRound(completePuzzleRound(createProgress(), "colors", 3), "shapes", 1);
    const html = stickerBook("forest", begun);
    const [, wizard, shapes] = spots(html);
    const champion = spots(html)[6];
    expect(wizard.words).toBe("Color Wizard, yours");
    expect(wizard.tag).toContain("data-earned");
    expect(wizard.inside).toContain("background-color");
    expect(wizard.inside).not.toMatch(/badge--waiting|stickerbook__ring/);
    expect(shapes.words).toBe("Shape Master, 1 of 3 so far");
    expect(shapes.inside).toMatch(/badge--waiting.*stickerbook__ring.*data-filled/);
    const [line, round] = shapes.inside.match(/stroke-dasharray="([\d.]+) ([\d.]+)"/i)!.slice(1).map(Number);
    expect(line / round).toBeCloseTo(1 / 3, 5);
    expect(champion.words).toBe("Rainbow Forest Champion, 1 of 4 so far");
    // Nothing done, nothing filled.
    expect(spots(html)[0].inside).not.toContain("data-filled");
    expect(words(html)).not.toContain("?");
    expect(words(html)).toContain("1 of 7");
  });

  it("has a picture for every page, those nobody can fly to yet marked as closed and to be looked at all the same", () => {
    const row = tabs(stickerBook("forest"));
    expect(row).toHaveLength(BOOK_PAGES.length);
    expect(row.map((one) => one.words)).toEqual(BOOK_PAGES.map((page) => `${pageLook(page).name}${page === "milo" || page === "forest" ? "" : ", not open yet"}`));
    for (const { tag } of row) expect(tag).not.toMatch(/disabled/);
    expect(row.filter(({ tag }) => tag.includes('tabindex="0"')).map((one) => one.words)).toEqual(["Rainbow Forest"]);
    shown.openWorlds = true;
    expect(tabs(stickerBook("forest")).some((one) => one.words.includes("not open"))).toBe(false);
  });

  it("has a button with a hint for each little one, each gem, each place to help and the music box, and a check mark where that is done", () => {
    for (const world of WORLD_IDS) {
      const { hunt, job, music, mission } = getWorld(world);
      const hints = [...mission.littleOnes.map(({ id }) => hidingHint(id)), ...[...(hunt?.items ?? []), ...job.spots, music].map(({ hint }) => hint)];
      expect(clues(stickerBook(world)).map((one) => one.words), world).toEqual(hints);
    }
    expect(words(stickerBook("town"))).toContain("Where the new doors are bare");
    expect(words(stickerBook("castle"))).toContain("Where the shutters are shut");
    const { items } = getWorld("snow").hunt!;
    const some = createProgress();
    some.snow.treasures = [items[1].id];
    const littleOnes = getWorld("snow").mission.littleOnes;
    some.snow.found = [littleOnes[1].id];
    const all = clues(stickerBook("snow", some));
    expect(all.slice(0, littleOnes.length).map(({ tag }) => tag.includes("data-found"))).toEqual(littleOnes.map((_, i) => i === 1));
    const [first, second] = all.slice(littleOnes.length);
    expect(second.tag).toContain("data-found");
    expect(second.words.startsWith(items[1].hint)).toBe(true);
    expect(second.words.length).toBeGreaterThan(items[1].hint.length);
    expect(first.tag).not.toContain("data-found");
  });

  it("has a speaker on its clues only where somebody would hear them", () => {
    const speakers = () => stickerBook("snow").split("data-speaker").length - 1;
    expect(speakers()).toBe(clues(stickerBook("snow")).length);
    shown.voice = false;
    expect(speakers()).toBe(0);
    Object.assign(shown, { voice: true, speaks: false });
    expect(speakers()).toBe(0);
  });

  it("says kindly how to get to an island that is not open, and gives none of its hiding places away", () => {
    // Milo's save may be on an island that a grown-up has closed again: where he is, is open.
    expect(words(stickerBook("moon"))).toContain("Touch a sticker!");
    const html = stickerBook("forest", bringHome(createProgress(), "castle"), { fresh: ["cloud-waker"], unseen: true });
    expect(words(html)).toContain("The Big Rescue");
    expect(words(html)).toContain("Touch a sticker!");
    const closed = stickerBook("forest", createProgress(), { fresh: ["moon-star"], unseen: true });
    expect(words(closed)).toMatch(/Find \d+ more stars/);
    expect(clues(closed)).toEqual([]);
    expect(words(stickerBook("forest", createProgress(), { fresh: ["cloud-waker"], unseen: true }))).toContain("Bring Suki's gliders home");
  });

  it("shows on the Big Rescue's page who has come to the party, and how far each thing is", () => {
    const some = [...GUEST_WORLDS.slice(0, 2), "castle" as const].reduce((progress, world) => bringHome(progress, world), invitedProgress());
    shown.chapter = { stage: "sea" };
    const html = stickerBook("airfield", some);
    expect(words(html)).toContain("At the party: 32 of 200");
    expect(spots(html).map((one) => one.words)).toEqual([
      "Cloud Waker, yours",
      "Parade Leader, 3 of 9 so far",
      "Everybody's Hero, 32 of 200 so far",
      "Wonder Island Family, still to come",
      "Follow Me!, still to come",
      "Flower Painter, still to come",
    ]);
    expect(html.match(/data-home="true"/g)).toHaveLength(3);
    expect(words(html).match(/, everybody is here/g)).toHaveLength(3);
    // What has been done of it is open in any case, even if Suki's gliders are still out.
    expect(words(stickerBook("airfield", finishPicture(createProgress(), 0)))).toContain("At the party: 0 of 200");
  });

  it("has Milo's level on his own page", () => {
    const html = stickerBook("forest", collectStar(createProgress(), getWorld("forest").stars[0].id), { fresh: ["first-star"], unseen: true });
    expect(words(html)).toContain("Little Hopper");
    expect(words(html)).toContain("Level 1");
    expect(words(html)).toContain("1 sticker");
    expect(html).toMatch(/aria-label="\d+ of \d+ points to the next level"/);
  });

  it("draws the stickers of one page only, however many there are", () => {
    for (const world of ["forest", "castle"] as const) {
      const html = stickerBook(world);
      expect(html.split('class="badge').length - 1).toBe(stickersOn(world).length);
    }
    expect(BADGE_ORDER.length).toBeGreaterThan(200);
  });

  it("names its buttons, starts the keyboard at the next page, and is called what its heading says", () => {
    const html = stickerBook("forest");
    for (const label of ["Page before", "Next page", "Close the book"]) expect(html).toContain(`aria-label="${label}"`);
    expect(html.match(/<button[^>]*data-autofocus=""[^>]*>/g)).toEqual([expect.stringContaining('aria-label="Next page"')]);
    const [, title] = html.match(/<dialog[^>]*aria-labelledby="([^"]+)"/)!;
    expect(html).toMatch(new RegExp(`<h1 id="${title}"[^>]*>Milo`));
    // Every tab leads to a page that says whose it is.
    expect(html).toMatch(/role="tabpanel" aria-label="Rainbow Forest, 0 of 7 stickers"/);
  });
});
