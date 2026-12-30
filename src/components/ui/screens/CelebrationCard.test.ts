import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { celebrationFromRewards } from "@/game/logic/celebrations";
import { BADGES, type BadgeId, type RewardEvent } from "@/game/logic/progression";
import { ALL_WORLDS } from "@/game/world/worlds";
import { MiloAloftSticker, WorldSticker, worldTone } from "../art/Stickers";
import { CelebrationCard } from "./CelebrationCard";

const card = (...rewards: RewardEvent[]) => renderToStaticMarkup(createElement(CelebrationCard, { celebration: { ...celebrationFromRewards(rewards)!, id: 1 } }));
/** What stands in the middle of its rays. */
const prize = (html: string) => html.match(/<div class="party__prize">.*?<\/div>/)![0];

describe("the reward card", () => {
  it("has a picture for every kind of news", () => {
    const news: RewardEvent[][] = [
      [{ type: "badge", badge: "bridge-builder" }],
      [{ type: "level-up", level: 3, title: "Star Finder" }],
      [{ type: "world-open", world: "snow" }],
      [{ type: "world-complete", world: "snow" }],
      [{ type: "chapter-open" }],
    ] as RewardEvent[][];
    for (const rewards of news) expect(prize(card(...rewards)), rewards[0].type).toContain("<svg");
  });

  it("shows the island that has opened, in its own colours, with the balloon that flies there at its edge", () => {
    for (const { id, name } of ALL_WORLDS) {
      const html = prize(card({ type: "world-open", world: id }));
      expect(html, name).toContain(renderToStaticMarkup(createElement(WorldSticker, { world: id })));
      expect(html, name).toContain(`background-color:${worldTone(id)}`);
      expect(html, name).toContain(renderToStaticMarkup(createElement(MiloAloftSticker, { className: "party__balloon" })));
    }
  });

  it("marks the stickers that have been won, and only those: they are what flies into the book", () => {
    const won = (html: string) => (html.match(/data-won=""/g) ?? []).length;
    const badge = (id: string) => ({ type: "badge", badge: id }) as RewardEvent;
    expect(won(card(badge("bridge-builder")))).toBe(1);
    expect(won(card(badge("bridge-builder"), badge("first-star")))).toBe(2);
    expect(won(card({ type: "world-complete", world: "snow" }, badge("snow-champion"), badge("bridge-builder")))).toBe(2);
    // The picture of an island, of everybody and of a level are no stickers.
    expect(won(card({ type: "world-open", world: "snow" }))).toBe(0);
    expect(won(card({ type: "chapter-open" }))).toBe(0);
    expect(won(card({ type: "level-up", level: 3, title: "Star Finder" } as RewardEvent, badge("first-star")))).toBe(1);
  });

  it("shows everybody on their cloud when the last chapter opens, and says who is waiting for him", () => {
    const html = card({ type: "chapter-open" });
    expect(html).toContain("The Big Rescue is open!");
    expect(html).toMatch(/Suki/);
    expect(prize(html)).toContain("badge--hero");
    // The stickers won with the same deed stand below.
    const both = card({ type: "chapter-open" }, { type: "badge", badge: "bridge-builder" } as RewardEvent);
    expect(prize(both)).toBe(prize(html));
    expect(both).toContain("party__stickers");
  });

  it("shows a champion's sticker once: as the prize, and not again in the row below", () => {
    for (const { id, name } of ALL_WORLDS) {
      const champion: RewardEvent = { type: "badge", badge: `${id}-champion` as BadgeId };
      const alone = card({ type: "world-complete", world: id }, champion);
      expect(alone, name).toContain(`${name.replace("'", "&#x27;")} Champion!`);
      expect(alone, name).not.toContain("party__stickers");
      const withAnother = card({ type: "world-complete", world: id }, champion, { type: "badge", badge: "bridge-builder" });
      expect(withAnother.match(/<li>/g), name).toHaveLength(1);
      expect(withAnother, name).toContain(BADGES["bridge-builder"].title);
    }
  });

  it("keeps its buttons outside the part that rolls, so that they are always on the screen", () => {
    const html = card({ type: "world-open", world: "snow" }, { type: "badge", badge: "bridge-builder" });
    const body = html.indexOf("sheet__body");
    expect(body).toBeGreaterThan(-1);
    expect(html.indexOf("party__stickers")).toBeGreaterThan(body);
    // The rolling part has ended where the buttons begin.
    expect(html).toMatch(/<\/ul><\/div><form class="sheet__actions sheet__actions--pair"/);
  });
});
