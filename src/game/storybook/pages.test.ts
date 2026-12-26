import { describe, expect, it } from "vitest";
import { EVERYBODY, EXTRAS, HOSTS, passenger } from "@/game/chapter/cast";
import { WORLD_IDS } from "@/game/world/types";
import { getWorld } from "@/game/world/worlds";
import { NUMBER_OF_PAGES, PAGES, nextPage, pageOf, pagesOf, previousPage, type Page } from "./pages";
import { cutOutOf, thingOf } from "./things";

const everybody = [...EVERYBODY, ...HOSTS, ...EXTRAS];
const isLittle = (who: string) => who !== "milo" && passenger(who).kind === "little";
/** Small in the story too: a lamb's page is as short as a duckling's. */
const isShort = (who: string) => isLittle(who) || who.startsWith("lamb-");
const MARMOTS = ["barley", "bramble", "clover"];
const wordsOf = (page: Page) => page.story.flat().join(" ").split(/\s+/).length;
const twice = (texts: readonly string[]) => texts.filter((text, i) => texts.indexOf(text) !== i);

describe("the pages of the storybook", () => {
  it("has a page for Milo, who comes first, and one for everybody else", () => {
    expect(PAGES[0].who).toBe("milo");
    expect(twice(PAGES.map((page) => page.who))).toEqual([]);
    const written = new Set(PAGES.map((page) => page.world));
    // Whoever lives on an island of the book is in the book.
    for (const { id, world } of everybody) if (written.has(world)) expect(PAGES.some((page) => page.who === id), id).toBe(true);
    for (const { who } of PAGES) if (who !== "milo") expect(passenger(who).id).toBe(who);
  });

  it("goes from island to island in the order in which a child meets them, and numbers its pages", () => {
    const order = PAGES.map((page) => WORLD_IDS.indexOf(page.world));
    expect(order).toEqual([...order].sort((a, b) => a - b));
    expect(PAGES.map((page) => page.number)).toEqual(PAGES.map((_, i) => i + 1));
    expect(NUMBER_OF_PAGES).toBe(PAGES.length);
    for (const world of new Set(PAGES.map((page) => page.world))) expect(pagesOf(world)).toEqual(PAGES.filter((page) => page.world === world));
  });

  it("finds somebody's page, the next and the one before, and goes round at the ends", () => {
    expect(pageOf("olive").who).toBe("olive");
    expect(() => pageOf("nobody")).toThrow(/nobody/);
    const [first, second] = PAGES;
    const last = PAGES[PAGES.length - 1];
    expect(nextPage(first)).toBe(second);
    expect(previousPage(second)).toBe(first);
    expect(nextPage(last)).toBe(first);
    expect(previousPage(first)).toBe(last);
  });

  it("calls everybody what the game calls them", () => {
    for (const { id, name } of WORLD_IDS.flatMap((world) => getWorld(world).npcs)) {
      const page = PAGES.find((one) => one.who === id);
      if (page) expect(page.fullName).toBe(name);
    }
    for (const page of PAGES) {
      expect(page.island).toBe(getWorld(page.world).name);
      expect(page.fullName).toBe(`${page.name} the ${page.kind}`);
      // Whoever has a name of their own in the game has the same in the book. The others say whose they are.
      const own = page.who === "milo" ? "Milo" : passenger(page.who).name;
      const nameless = page.who.startsWith("lamb-") || own.includes("'s pony");
      expect(page.name === own, page.who).toBe(!nameless);
      expect(page.known, page.who).toBe(nameless ? (page.who.startsWith("lamb-") ? "Lola's lamb" : own) : null);
    }
    expect(twice(PAGES.map((page) => page.name))).toEqual([]);
  });

  describe.each(PAGES.map((page) => [page.name, page] as const))("%s", (_, page) => {
    it("has a story as long as a bedtime needs, in short sentences", () => {
      const words = wordsOf(page);
      expect(words).toBeGreaterThanOrEqual(isShort(page.who) ? 40 : 60);
      expect(words).toBeLessThanOrEqual(isShort(page.who) ? 80 : 100);
      expect(page.story.length).toBeGreaterThan(1);
      for (const line of page.story.flat()) {
        expect(line, line).toMatch(/^["A-Z0-9].*[.!?]"?$/);
        expect(line.split(" ").length, line).toBeLessThanOrEqual(24);
      }
    });

    it("has a whole profile, which reads on from its name", () => {
      expect(page.says).toMatch(/^[A-Z].*[!?.]$/);
      for (const rest of [page.loves, page.goodAt]) {
        // "Olive loves …" and no full stop: the page puts it there.
        expect(rest).toMatch(/^([a-z0-9]|[A-Z][a-z]+)/);
        expect(rest).not.toMatch(/[.!?]$/);
        expect(rest.split(" ").length, rest).toBeLessThanOrEqual(12);
      }
      expect(page.fact).toMatch(/^[A-Z].*[.!]$/);
      expect(page.fact.split(" ").length, page.fact).toBeLessThanOrEqual(34);
      expect(page.title.split(" ").length).toBeLessThanOrEqual(8);
    });

    it("has a best friend, whose best friend they are", () => {
      expect(page.friend).not.toBe(page.who);
      if (page.friend !== "milo") expect(passenger(page.friend).id).toBe(page.friend);
      const back = PAGES.find((one) => one.who === page.friend)?.friend;
      // The three marmots are all each other's: Barley's is Bramble, Bramble's is Clover, and Clover's is Barley.
      if (back !== undefined && !MARMOTS.includes(page.who)) expect(back).toBe(page.who);
    });

    it("shows only what there is", () => {
      const shown = page.scene.filter((prop) => typeof prop === "string");
      expect(shown.length).toBeGreaterThanOrEqual(2);
      expect(twice(shown)).toEqual([]);
      for (const prop of shown) {
        if (prop.startsWith("@")) {
          const who = prop.slice(1);
          expect(who).not.toBe(page.who);
          if (who !== "milo") expect(passenger(who).id).toBe(who);
        } else if (prop.startsWith("*")) expect(cutOutOf(prop), prop).not.toBeNull();
        else expect(thingOf(page.world, prop), prop).not.toBeNull();
      }
    });

    it("is written as the rest of the game is", () => {
      const all = [page.title, page.says, page.loves, page.goodAt, page.fact, ...page.story.flat()].join(" ");
      expect(all).toMatch(/^[\x20-\x7e]+$/);
      expect(all).not.toMatch(/ {2}/);
      expect(all).not.toMatch(/\b(\w*colou?r\w*our|colour\w*|grey|favourite|neighbour\w*|pyjamas|mum|mummy|autumn|biscuits?tin|centre|metres?|jewell\w+|travell\w+)\b/i);
      expect(all.split('"').length % 2, all).toBe(1);
    });
  });

  it("tells nothing twice", () => {
    expect(twice(PAGES.map((page) => page.title))).toEqual([]);
    expect(twice(PAGES.map((page) => page.fact))).toEqual([]);
    expect(twice(PAGES.map((page) => page.loves))).toEqual([]);
    expect(twice(PAGES.map((page) => page.goodAt))).toEqual([]);
  });
});
