import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { WORLD_IDS } from "@/game/world/types";
import { getWorld } from "@/game/world/worlds";
import { LoadingScreen } from "../LoadingScreen";
import { FollowMeSticker, FriendsSticker, WorldSticker, worldTone } from "./art/Stickers";
import { Logo } from "./kit/Logo";
import { Veil } from "./Veil";

const veil = (flight: Parameters<typeof Veil>[0]["flight"], show = true) => renderToStaticMarkup(createElement(Veil, { show, flight }));
const words = (html: string) => html.replace(/<svg.*?<\/svg>/g, "").replace(/<[^>]*>/g, "|").replace(/&#x27;/g, "'").split("|").filter(Boolean);

describe("the veil", () => {
  it("has the name of the game in its rainbow letters at the start, as on the title screen", () => {
    expect(veil(null)).toContain(renderToStaticMarkup(createElement(Logo)));
    expect(words(veil(null))).toContain("Waking up the island…");
    expect(new Set(veil(null).match(/--tone:#\w+/g))).toHaveLength(7);
  });

  it("is the same from the first picture of the page on, but for one more star: nothing jumps once the game has been loaded", () => {
    const inside = (html: string) => html.slice(html.indexOf(">") + 1).replace(/ data-(lit|next|new)=""/g, "");
    expect(inside(renderToStaticMarkup(createElement(LoadingScreen)))).toBe(inside(veil(null)));
  });

  // On a slow line the code takes a quarter of a minute: a picture that never changes looks like one that is stuck.
  it("fills three stars, one after another: the page is here, the game is here, the island is here", () => {
    const stars = (html: string) => [...html.matchAll(/<span class="veil__step"([^>]*)>/g)].map(([, now]) => (now.includes("data-lit") ? "full" : now.includes("data-next") ? "at work" : "empty"));
    expect(stars(renderToStaticMarkup(createElement(LoadingScreen)))).toEqual(["full", "at work", "empty"]);
    expect(stars(veil(null))).toEqual(["full", "full", "at work"]);
    expect(stars(veil(null, false))).toEqual(["full", "full", "full"]);
    for (const place of [...WORLD_IDS, "sea", "party", "field"] as const) expect(stars(veil(place)), place).toEqual([]);
  });

  it("lets only the star that has just been filled hop up, not those that were full before", () => {
    const fresh = (html: string) => [...html.matchAll(/<span class="veil__step"([^>]*)>/g)].map(([, now]) => now.includes("data-new"));
    // The first is there with the page itself.
    expect(fresh(renderToStaticMarkup(createElement(LoadingScreen)))).toEqual([false, false, false]);
    expect(fresh(veil(null))).toEqual([false, true, false]);
    expect(fresh(veil(null, false))).toEqual([false, false, true]);
  });

  it("does not say the stars aloud, for they tell nothing that the words do not", () => {
    expect(veil(null)).toMatch(/<span class="veil__steps" aria-hidden="true">/);
  });

  it("shows on a flight where it goes: that island's own picture on its own sky, its name, and the balloon with Milo in it", () => {
    for (const world of WORLD_IDS) {
      const html = veil(world);
      expect(html, world).toContain(`--sky:${worldTone(world)}`);
      expect(html, world).toContain(renderToStaticMarkup(createElement(WorldSticker, { world })));
      expect(words(html), world).toEqual(["Up, up and away to", getWorld(world).name]);
      expect(html.match(/data-milo/g), world).toHaveLength(1);
      expect(html.match(/veil__cloud/g)!.length, world).toBeGreaterThanOrEqual(3);
    }
  });

  it("shows on the last chapter's flights who is waiting there, and says what goes on", () => {
    expect(veil("party")).toContain(renderToStaticMarkup(createElement(FriendsSticker)));
    expect(veil("field")).toContain(renderToStaticMarkup(createElement(FollowMeSticker)));
    expect(words(veil("sea"))).toEqual(["Up through the clouds!", "Flying out over the wide sea…"]);
    expect(words(veil("party"))).toEqual(["Down through the clouds!", "Everybody is flying to the party…"]);
    expect(words(veil("field"))).toEqual(["Over to the big field!", "Everybody is coming to play…"]);
  });

  it("is told aloud while it is up, and is nothing to anybody once it has gone", () => {
    expect(veil("snow")).toMatch(/^<div class="veil[^"]*"[^>]*role="status" aria-hidden="false"/);
    expect(veil("snow", false)).toMatch(/^<div class="veil[^"]*"[^>]*data-hidden=""[^>]*aria-hidden="true"/);
  });

  it("moves nothing that would have to be worked out anew while an island is got ready, and nothing at all for whoever wants it still", () => {
    const css = readFileSync("src/styles/veil.css", "utf8");
    const calm = css.indexOf("@media (prefers-reduced-motion: no-preference)");
    expect(calm).toBeGreaterThan(0);
    expect(css.slice(0, calm)).not.toMatch(/animation|@keyframes/);
    const frames = [...css.matchAll(/@keyframes [\w-]+ \{([^@]*?)\n {2}\}/g)].map(([, inside]) => inside);
    expect(frames.length).toBeGreaterThanOrEqual(3);
    for (const inside of frames) for (const [, name] of inside.matchAll(/([\w-]+):/g)) expect(["opacity", "translate", "rotate", "scale"]).toContain(name);
    // It stops where it is as the veil fades away: it does not jump. Only the last star is still filled then.
    expect(css).toMatch(/\.veil\[data-hidden\] \*:not\(\.veil__gold\)[^}]*animation-play-state: paused/);
  });
});
