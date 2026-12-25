import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { celebrationFromRewards } from "@/game/logic/celebrations";
import type { RewardEvent } from "@/game/logic/progression";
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
});
