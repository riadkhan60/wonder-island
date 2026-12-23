import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { startActivity, type ActivityGame } from "@/game/logic/activities";
import type { CastleActivity } from "@/game/logic/castleHub";
import { gameEvents } from "@/game/state/events";
import { coverOf } from "../../canvas/worlds/castle/palette";
import { Lettering } from "../art/WordPicture";
import { CastleButtons, CastleCardView, PonyPad, answered } from "./CastleButtons";
import { castleView } from "./castlePad";

const shown = vi.hoisted(() => ({ touch: true }));
vi.mock("../hooks/useTouchMode", () => ({ useTouchMode: () => shown.touch }));

type Of<I extends CastleActivity["id"]> = Extract<CastleActivity, { id: I }>;
function view<I extends CastleActivity["id"]>(id: I, round: number, change: Partial<Of<I>["state"]> = {}, voice = true) {
  const begun = startActivity(id, round, 5, 0);
  return castleView({ ...begun, state: { ...begun.state, said: true, phase: "play", played: 3, since: 3, told: 3, ...change } } as ActivityGame, voice)!;
}
const buttons = (...what: Parameters<typeof view>) => renderToStaticMarkup(createElement(CastleButtons, { pad: view(...what).pad }));
const card = (...what: Parameters<typeof view>) => renderToStaticMarkup(createElement(CastleCardView, { card: view(...what).card! }));
/** Every button of some markup, with its opening tag and what is inside. */
const all = (html: string) => [...html.matchAll(/<button([^>]*)>(.*?)<\/button>/g)].map(([, tag, inside]) => ({ tag, inside, label: /aria-label="([^"]*)"/.exec(tag)?.[1] ?? null }));

const HANG = { task: "hang", family: "at", word: "cat", offers: ["dog", "hat", "sun", "bat"], done: [3], pick: 1 } as const;
const SEED = { story: "seed", lines: ["First Hen put a seed in a pot.", "Then a green shoot came up.", "At last a big yellow flower opened."], laid: [1, 2, 0], hung: 0, pick: 0 };
const GAP = { task: "gap", shelf: ["apple", "cat", "fox", "sun"], trolley: ["dog"], pick: 0 } as const;

beforeEach(() => {
  shown.touch = true;
});

describe("the buttons of the castle's standing games", () => {
  it("have a word and its picture on each banner, and say which is done with", () => {
    const four = all(buttons("rhyming", 1, HANG));
    expect(four.map((b) => b.label)).toEqual(["dog", "hat", "sun", "bat"]);
    for (const b of four) expect(b.inside).toMatch(/<polygon.*<path/);
    expect(four.map((b) => b.tag.includes('aria-disabled="true"'))).toEqual([false, false, false, true]);
    // A tick says so too, not only the paler color.
    expect(four[3].tag).toContain('data-look="away"');
    expect(four[3].inside).toContain("castle-pad__tick");
    expect(four[0].inside).not.toContain("castle-pad__tick");
  });

  it("give each book the cover it has in the scene, and an empty place none", () => {
    const books = all(buttons("shelving", 1, { task: "first", shelf: ["apple"], trolley: ["moon", null, "sun", "kite"] }));
    for (const [i, word] of ["moon", null, "sun", "kite"].entries()) {
      if (word) expect(books[i].tag, word).toContain(`--spine:${coverOf(word)}`);
      else expect(books[i].tag).not.toContain("--spine");
    }
  });

  it("mark what is picked out by the keys only for who plays with them, and always where a tap picks out too", () => {
    const picked = (html: string) => all(html).map((b) => /data-picked/.test(b.tag));
    expect(picked(buttons("rhyming", 1, HANG))).toEqual([false, false, false, false]);
    expect(picked(buttons("telling", 1, SEED)).slice(0, 3)).toEqual([true, false, false]);
    shown.touch = false;
    expect(picked(buttons("rhyming", 1, HANG))).toEqual([false, true, false, false]);
  });

  it("have one big button where one is needed, with its key beside it for who has keys", () => {
    const big = (html: string) => all(html).filter((b) => /castle-pad__go/.test(b.tag));
    expect(big(buttons("rhyming", 1, HANG))).toHaveLength(0);
    expect(big(buttons("telling", 1, SEED))[0].inside).toBe("Hang it up");
    shown.touch = false;
    expect(big(buttons("telling", 1, SEED))[0].inside).toMatch(/^Hang it up<kbd[^>]*>Space/);
  });

  it("go along the shelf with an arrow either side of the big button, each at rest at its own end", () => {
    const row = all(buttons("shelving", 2, GAP));
    expect(row.map((b) => b.label ?? b.inside)).toEqual(["Further to the left", "Put it here", "Further to the right"]);
    expect(row.map((b) => b.tag.includes('aria-disabled="true"'))).toEqual([true, false, false]);
  });

  it("have the shelf beside them, with the book standing where it would go", () => {
    /** The words on the shelf from left to right, and which of them is the one still in his hands. */
    const row = (pick: number) => {
      const html = buttons("shelving", 2, { ...GAP, pick });
      const books = [...html.matchAll(/<span class="castle-pad__book"([^>]*)><span[^>]*>(.*?)<\/span><\/span>/g)];
      const words = ["apple", "cat", "dog", "fox", "sun"];
      const drawn = words.map((word) => renderToStaticMarkup(createElement(Lettering, { text: word })));
      return { words: books.map(([, , inside]) => words[drawn.indexOf(inside)]), held: books.findIndex(([, tag]) => tag.includes("data-held")), label: /castle-pad__shelf"[^>]*aria-label="([^"]*)"/.exec(html)?.[1] };
    };
    expect(row(0)).toEqual({ words: ["dog", "apple", "cat", "fox", "sun"], held: 0, label: "On the shelf: apple, cat, fox, sun. In front of apple: dog" });
    expect(row(2)).toEqual({ words: ["apple", "cat", "dog", "fox", "sun"], held: 2, label: "On the shelf: apple, cat, fox, sun. After cat: dog" });
    expect(row(4)).toEqual({ words: ["apple", "cat", "fox", "sun", "dog"], held: 4, label: "On the shelf: apple, cat, fox, sun. After sun: dog" });
    // Each in the cover it has in the scene.
    for (const word of ["apple", "cat", "dog", "fox", "sun"]) expect(buttons("shelving", 2, GAP)).toContain(`--spine:${coverOf(word)}`);
    expect(buttons("rhyming", 1, HANG)).not.toContain("castle-pad__shelf");
  });

  it("light what helps, and are not there at all while there is nothing to press", () => {
    const lit = all(buttons("rhyming", 1, { ...HANG, lit: true }));
    expect(lit.map((b) => b.tag.includes("data-hint"))).toEqual([false, true, false, false]);
    expect(buttons("shelving", 1, { task: "first", phase: "rest" })).toBe("");
    expect(buttons("spelling", 1, { phase: "rest", across: 3 })).toBe("");
  });

  it("answers a press that nothing comes of with a soft tap, and leaves one that does something to its own sound", () => {
    const taps = vi.fn();
    gameEvents.on("ui-tap", taps);
    answered(() => {});
    expect(taps).toHaveBeenCalledTimes(1);
    answered(() => gameEvents.emit("activity-event", { game: "rhyming", event: { type: "remind" } }));
    expect(taps).toHaveBeenCalledTimes(1);
    answered(() => {});
    expect(taps).toHaveBeenCalledTimes(2);
    // And it stops listening once the press is over: ten presses leave nobody behind who still does.
    const off = vi.fn();
    const on = vi.spyOn(gameEvents, "on").mockReturnValue(off);
    for (let i = 0; i < 10; i++) answered(() => {});
    expect(on).toHaveBeenCalledTimes(10);
    expect(off).toHaveBeenCalledTimes(10);
    on.mockRestore();
    gameEvents.clear();
  });
});

describe("the castle's cards", () => {
  it("show an order in its parts, with a tick beside what is done", () => {
    const html = card("reading", 3, { step: 1 });
    expect(html.match(/castle-card__line/g)).toHaveLength(2);
    expect(html.match(/data-done/g)).toHaveLength(1);
  });

  it("never give away the letters that are still to be found, neither to be seen nor to be heard", () => {
    const shed = { word: "shed", parts: ["sh", "e", "d"], stones: [["sh", "dr", "fr"], ["e", "a", "o"], ["d", "r", "m"]], across: 1, way: [0] } as const;
    const html = card("spelling", 2, shed);
    expect(html).toContain('aria-label="S H, and 2 more letters to find"');
    expect(html).not.toMatch(/shed/);
    // Two letters stand there, and two gaps, the first of them the one that is asked about.
    expect(html.match(/<path/g)!.length).toBeGreaterThanOrEqual(2);
    expect(html.match(/castle-card__gap/g)).toHaveLength(2);
    expect(html.match(/data-now/g)).toHaveLength(1);
    expect(card("spelling", 2, { ...shed, across: 3, way: [0, 0, 0], phase: "rest" })).toContain('aria-label="shed"');
  });

  it("have a story's picture with its sentence while it is told, and no letters to find", () => {
    const told = card("telling", 1, { ...SEED, hung: 3, phase: "rest", telling: 2 });
    expect(told).toMatch(/<span class="castle-card__page"><svg class="word-picture"/);
    expect(told).toContain("Then a green shoot came up.");
    expect(told).not.toContain("castle-card__word");
    // While the pictures are still to be hung they are on their buttons.
    expect(card("telling", 1, SEED)).not.toContain("castle-card__page");
    // And a word to be spelled has its picture beside it, not under it.
    expect(card("spelling", 1)).not.toContain("castle-card__page");
  });

  it("have the whole alphabet to look things up in, with the letters that tell marked by more than a color", () => {
    const html = card("shelving", 2, { ...GAP, lit: true });
    const letters = [...html.matchAll(/<span([^>]*)>([a-z])<\/span>/g)];
    expect(letters.map((m) => m[2]).join("")).toBe("abcdefghijklmnopqrstuvwxyz");
    expect(letters.filter((m) => m[1].includes("data-marked")).map((m) => m[2])).toEqual(["d"]);
    expect(card("shelving", 2, GAP)).not.toContain("data-marked");
  });

  it("have a speaker that says what it is for, with its key, and none where the game cannot speak", () => {
    expect(all(card("reading", 1)).map((b) => b.label)).toEqual(["Read it to me"]);
    expect(card("reading", 1)).not.toContain("<kbd");
    expect(card("reading", 1, { told: 15, played: 15 })).toContain("data-hint");
    shown.touch = false;
    expect(card("reading", 1)).toMatch(/<kbd[^>]*>E/);
    expect(all(card("reading", 1, {}, false))).toEqual([]);
  });
});

describe("Domino's buttons on a touch screen", () => {
  it("are a way to steer, a word to go, a word to stop, and a word to jump that lights up", () => {
    const pad = (jump: boolean) => all(renderToStaticMarkup(createElement(PonyPad, { jump })));
    expect(pad(false).map((b) => b.label ?? b.inside.replace(/<[^>]+>/g, ""))).toEqual(["Steer left", "Steer right", "Whoa", "Go", "Jump"]);
    expect(pad(false).some((b) => b.tag.includes("data-glow"))).toBe(false);
    expect(pad(true).filter((b) => b.tag.includes("data-glow")).map((b) => b.inside.replace(/<[^>]+>/g, ""))).toEqual(["Jump"]);
  });
});
