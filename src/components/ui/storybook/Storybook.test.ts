/** The storybook as it stands on the screen: all that is on a page, the list of everybody, and the cover while it opens. */
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { NEW_BOOK, type Book } from "@/game/storybook/marks";
import { NUMBER_OF_PAGES, PAGES, pageOf, pagesOf, type Page } from "@/game/storybook/pages";
import { familyOf } from "@/game/storybook/family";
import { spokenPieces } from "@/game/storybook/spoken";
import { WORLD_IDS } from "@/game/world/types";
import { getWorld } from "@/game/world/worlds";
import { ClosedBook } from "./ClosedBook";
import { Contents } from "./Contents";
import { Storybook } from "./Storybook";
import { StoryWords } from "./StoryWords";
import { typeset } from "./typeset";

/** Rendered to text, the stores answer with the state they started with, so the child's own is handed to the book here instead. */
const child = vi.hoisted(() => ({ book: { read: [], page: null } as Book, voice: true, speaks: true }));
vi.mock("@/game/state/progressStore", async (importOriginal) => {
  const real = await importOriginal<typeof import("@/game/state/progressStore")>();
  return { ...real, useProgressStore: (pick: (state: unknown) => unknown) => pick({ ...real.useProgressStore.getInitialState(), book: child.book }) };
});
vi.mock("@/game/state/settingsStore", async (importOriginal) => {
  const real = await importOriginal<typeof import("@/game/state/settingsStore")>();
  return { ...real, useSettingsStore: (pick: (state: unknown) => unknown) => pick({ ...real.useSettingsStore.getInitialState(), voice: child.voice }) };
});
vi.mock("../hooks/useCanSpeak", () => ({ useCanSpeak: () => child.speaks }));

beforeEach(() => Object.assign(child, { book: NEW_BOOK, voice: true, speaks: true }));

const signs: Record<string, string> = { "&#x27;": "'", "&quot;": '"', "&amp;": "&" };
/** The words of a piece of the page, as they are read: without its pictures. */
const words = (html: string) =>
  html
    .replace(/<svg.*?<\/svg>/g, "")
    .replace(/<[^>]*>/g, "")
    .replace(/&[#\w]+;/g, (sign) => signs[sign] ?? sign)
    .trim();
const openAt = (who: string | null, read: readonly string[] = []) => {
  child.book = { page: who, read };
  return renderToStaticMarkup(createElement(Storybook, { titleId: "title" }));
};
const wordsOf = (page: Page, more: Partial<Parameters<typeof StoryWords>[0]> = {}) =>
  renderToStaticMarkup(createElement(StoryWords, { page, piece: null, read: false, hellos: 0, onVisit: () => {}, ...more }));
/** What each button is called. */
const buttons = (html: string) => [...html.matchAll(/<button([^>]*)>(.*?)<\/button>/g)].map(([, tag, inside]) => words(tag.match(/aria-label="([^"]*)"/)?.[1] ?? inside));
/** Every piece that can be read aloud, in the order in which it stands on the page. */
const pieces = (html: string) => [...html.matchAll(/<span data-piece="([^"]*)"( data-now="")?>(.*?)<\/span>/g)].map(([, id, now, text]) => ({ id, now: now !== undefined, text: words(text) }));

describe("a page of the storybook", () => {
  it("has all that there is to say about each of the 219: who it is, the profile, the whole story, the fact, and who belongs to them", () => {
    expect(PAGES).toHaveLength(219);
    for (const page of PAGES) {
      const html = wordsOf(page);
      const said = new Map(pieces(html).map(({ id, text }) => [id, text]));
      expect(said.get("name"), page.who).toBe(`${page.name} the ${page.kind}`);
      expect(said.get("says")).toBe(typeset(`"${page.says}"`));
      expect(said.get("loves")).toBe(typeset(page.loves));
      expect(said.get("goodAt")).toBe(typeset(page.goodAt));
      expect(said.get("title")).toBe(typeset(page.title));
      expect(said.get("fact")).toBe(typeset(page.fact));
      expect([...said].filter(([id]) => id.startsWith("story-")).map(([, text]) => text), page.who).toEqual(page.story.flat().map(typeset));
      expect(words(html)).toContain(page.known === null ? `from ${page.island}` : `${page.known}, from ${page.island}`);
      expect(words(html)).toContain(`Page ${page.number} of ${NUMBER_OF_PAGES}`);
      expect(buttons(html), page.who).toEqual([page.friend, ...familyOf(page.who).flatMap(({ who }) => who)].map((who) => pageOf(who).name));
    }
  });

  it("has each piece that is read aloud once, in the order in which it is read", () => {
    for (const page of PAGES) expect(pieces(wordsOf(page)).map(({ id }) => id), page.who).toEqual(spokenPieces(page).map(({ id }) => id));
  });

  it("marks what is being read, and nothing else", () => {
    const olive = pageOf("olive");
    expect(pieces(wordsOf(olive)).filter(({ now }) => now)).toEqual([]);
    for (const { id } of spokenPieces(olive)) expect(pieces(wordsOf(olive, { piece: id })).filter(({ now }) => now).map((piece) => piece.id)).toEqual([id]);
  });

  it("has a ribbon once its story has been read", () => {
    expect(words(openAt("olive"))).not.toContain("You have read this story.");
    expect(words(openAt("olive", ["bruno"]))).not.toContain("You have read this story.");
    expect(words(openAt("olive", ["bruno", "olive"])).split("You have read this story.")).toHaveLength(2);
  });
});

describe("the open book", () => {
  it("begins with Milo, and after that opens where it was closed", () => {
    expect(words(openAt(null))).toContain("Page 1: Milo the Bunny");
    expect(words(openAt("lola"))).toContain(`Page ${pageOf("lola").number}: Lola the Llama`);
  });

  it("has a name for each of its buttons, in the order in which the keyboard meets them", () => {
    const all = buttons(openAt("olive"));
    expect([all[0], all[1]]).toEqual(["Everybody", "Say hello to Olive"]);
    expect(all.slice(-4)).toEqual(["Page before", "Read to me", "Next page", "Close the book"]);
  });

  it("offers no reading aloud where nobody would be heard, and leaves nothing in its place", () => {
    for (const mute of [{ voice: false }, { speaks: false }]) {
      Object.assign(child, { voice: true, speaks: true }, mute);
      const html = openAt("olive");
      expect(buttons(html).slice(-3)).toEqual(["Page before", "Next page", "Close the book"]);
      expect(html).not.toContain("story__read");
    }
  });

  it("starts the keyboard at reading aloud, and at the next page where there is none", () => {
    const first = (html: string) => [...html.matchAll(/<button[^>]*data-first=""[^>]*>.*?<\/button>/g)].flatMap(([button]) => buttons(button));
    expect(first(openAt("olive"))).toEqual(["Read to me"]);
    child.speaks = false;
    expect(first(openAt("olive"))).toEqual(["Next page"]);
  });
});

describe("the list of everybody", () => {
  const listAt = (island: (typeof WORLD_IDS)[number], who: string, read: readonly string[] = []) =>
    renderToStaticMarkup(createElement(Contents, { island, onIsland: () => {}, who, read, onChoose: () => {} }));
  const tabs = (html: string) => [...html.matchAll(/<button([^>]*role="tab"[^>]*)>(.*?)<\/button>/g)].map(([, tag, inside]) => ({ name: words(inside), chosen: tag.includes('aria-selected="true"'), stop: tag.includes('tabindex="0"') }));
  const people = (html: string) => [...html.slice(html.indexOf('role="tabpanel"')).matchAll(/<button([^>]*)>(.*?)<\/button>/g)].map(([, tag, inside]) => ({ words: words(inside), here: tag.includes('aria-current="page"') }));

  it("has a tab for each of the nineteen islands, of which the chosen one is where the keyboard stops", () => {
    const row = tabs(listAt("moon", "olive"));
    expect(row.map(({ name }) => name)).toEqual(WORLD_IDS.map((world) => getWorld(world).name));
    expect(row.filter(({ chosen }) => chosen).map(({ name }) => name)).toEqual(["Stardust Moon"]);
    expect(row.filter(({ stop }) => stop).map(({ name }) => name)).toEqual(["Stardust Moon"]);
  });

  it("shows all who live on the chosen island, and everybody on one island or another", () => {
    let all = 0;
    for (const world of WORLD_IDS) {
      const shown = people(listAt(world, "milo")).map((one) => one.words);
      expect(shown, world).toEqual(pagesOf(world).map((page) => `${page.name}${page.kind}`));
      all += shown.length;
    }
    expect(all).toBe(NUMBER_OF_PAGES);
  });

  it("marks where the book is open, and whose stories have been read", () => {
    const shown = people(listAt("forest", "olive", ["bruno", "pepper"]));
    expect(shown.filter(({ here }) => here).map((one) => one.words)).toEqual(["OliveOwl"]);
    expect(shown.filter((one) => one.words.includes("You have read this story.")).map((one) => one.words)).toEqual(["BrunoBearYou have read this story."]);
  });
});

describe("the cover of the book", () => {
  const cover = (lost: boolean) => renderToStaticMarkup(createElement(ClosedBook, { titleId: "title", lost, onAgain: () => {} }));

  it("says that the book is opening, and lets a child go", () => {
    const html = cover(false);
    expect(html).toMatch(/<h1 id="title"/);
    expect(words(html)).toContain("Opening the book");
    expect(buttons(html)).toEqual(["Close"]);
  });

  it("says what is wrong when it does not come, and offers to ask again", () => {
    const html = cover(true);
    expect(words(html)).toContain("The book did not come. Is there internet here?");
    expect(buttons(html)).toEqual(["Try again", "Close"]);
  });
});
