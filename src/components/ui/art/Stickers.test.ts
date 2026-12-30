import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { BADGE_ORDER } from "@/game/logic/progression";
import { BUILDING_GAMES, JOB_KINDS, WORLD_IDS } from "@/game/world/types";
import { getWorld } from "@/game/world/worlds";
import { apart, blueness, lightness } from "@/test/colours";
import { BadgeSticker, JobSticker, LittleSticker, MusicSticker, PuzzleSticker, WorldSticker, worldTone } from "./Stickers";

/** What is drawn inside a sticker's frame: nothing at all for a picture that was never drawn. */
function drawn(html: string): string {
  const start = html.indexOf(">", html.indexOf("<svg")) + 1;
  return html.slice(start, html.lastIndexOf("</svg>"));
}

/** The colour a sticker is stuck on. */
function tone(html: string): string {
  return /background-color:(#[0-9a-f]{6})/.exec(html)?.[1] ?? "";
}

const badge = (id: (typeof BADGE_ORDER)[number], earned = true) => renderToStaticMarkup(createElement(BadgeSticker, { id, earned }));
const game = (id: Parameters<typeof PuzzleSticker>[0]["id"]) => renderToStaticMarkup(createElement(PuzzleSticker, { id }));
const stickersFrom = (first: (typeof BADGE_ORDER)[number]) => BADGE_ORDER.slice(BADGE_ORDER.indexOf(first), BADGE_ORDER.indexOf(first) + 12);
const TOWN_STICKERS = stickersFrom("town-star");
const HARBOUR_STICKERS = stickersFrom("harbour-star");
/** And Dewdrop Garden's, after them. */
const GARDEN_STICKERS = stickersFrom("garden-star");
/** And Lantern Fair's. */
const FUNFAIR_STICKERS = stickersFrom("funfair-star");
/** And Skylark Airfield's, the last before those of the last chapter. */
const AIRFIELD_STICKERS = stickersFrom("airfield-star");

describe("the stickers to earn", () => {
  it("has a picture of its own for every sticker on the island, on a colour", () => {
    const pictures = new Map<string, string>();
    for (const id of BADGE_ORDER) {
      const html = badge(id);
      expect(drawn(html), id).not.toBe("");
      expect(tone(html), id).toMatch(/^#[0-9a-f]{6}$/);
      expect(pictures.get(drawn(html)), `${id} has the picture of another sticker`).toBeUndefined();
      pictures.set(drawn(html), id);
    }
  });

  it("shows a sticker not yet earned as its own shape, without its colour, whichever it is", () => {
    const drawing = (html: string) => html.slice(html.indexOf("<svg"));
    for (const id of BADGE_ORDER) {
      const html = badge(id, false);
      expect(html, id).toContain("badge--waiting");
      expect(html, id).not.toMatch(/\?|background-color/);
      expect(drawing(html), id).toBe(drawing(badge(id)));
      expect(badge(id), id).not.toContain("badge--waiting");
    }
  });

  it("needs no picture for a sticker not yet earned, so one still to be drawn cannot stop the page", () => {
    expect(badge("not-drawn-yet" as (typeof BADGE_ORDER)[number], false)).toContain("?");
  });

  it("has twelve for Builder's Town, each on a colour light enough for its picture to show", () => {
    expect(TOWN_STICKERS).toHaveLength(12);
    for (const id of TOWN_STICKERS) expect(lightness(tone(badge(id))), id).toBeGreaterThan(0.85);
    // The whole town's own sticker is on the colour of its ticket.
    expect(tone(badge("town-champion"))).toBe(worldTone("town"));
  });

  it("has twelve for Puffin Harbour, the last on the island, as light, its champion's on the colour of its ticket", () => {
    expect(HARBOUR_STICKERS).toHaveLength(12);
    expect(HARBOUR_STICKERS[11]).toBe("harbour-tunes");
    for (const id of HARBOUR_STICKERS) expect(lightness(tone(badge(id))), id).toBeGreaterThan(0.85);
    expect(tone(badge("harbour-champion"))).toBe(worldTone("harbour"));
  });

  it("has twelve for Dewdrop Garden as well, on colours as light", () => {
    expect(GARDEN_STICKERS).toHaveLength(12);
    for (const id of GARDEN_STICKERS) expect(lightness(tone(badge(id))), id).toBeGreaterThan(0.85);
    expect(tone(badge("garden-champion"))).toBe(worldTone("garden"));
  });

  it("has twelve for Lantern Fair, on colours as light, no two of its games' alike", () => {
    expect(FUNFAIR_STICKERS).toHaveLength(12);
    expect(FUNFAIR_STICKERS[11]).toBe("funfair-tunes");
    for (const id of FUNFAIR_STICKERS) expect(lightness(tone(badge(id))), id).toBeGreaterThan(0.85);
    expect(new Set(FUNFAIR_STICKERS.map((id) => tone(badge(id)))).size).toBeGreaterThan(8);
    expect(tone(badge("funfair-champion"))).toBe(worldTone("funfair"));
  });

  it("has twelve for Skylark Airfield, each on a color of its own", () => {
    expect(AIRFIELD_STICKERS).toHaveLength(12);
    expect(AIRFIELD_STICKERS[11]).toBe("airfield-tunes");
    // The airfield's own blue is a little deeper than most tickets, for its white clouds and yellow plane to show on.
    for (const id of AIRFIELD_STICKERS) expect(lightness(tone(badge(id))), id).toBeGreaterThan(id === "airfield-champion" ? 0.8 : 0.85);
    expect(new Set(AIRFIELD_STICKERS.map((id) => tone(badge(id)))).size).toBe(12);
    expect(tone(badge("airfield-champion"))).toBe(worldTone("airfield"));
  });
});

describe("the pictures of the worlds", () => {
  it("puts the garden's ticket on a colour well apart from every other world's", () => {
    for (const world of WORLD_IDS) if (world !== "garden") expect(apart(worldTone("garden"), worldTone(world)), world).toBeGreaterThan(0.05);
  });

  it("puts the fair's ticket on a dusky pink well apart from every other world's", () => {
    for (const world of WORLD_IDS) if (world !== "funfair") expect(apart(worldTone("funfair"), worldTone(world)), world).toBeGreaterThan(0.07);
  });

  it("puts the airfield's ticket on the blue of the sky high up, well apart from every other world's", () => {
    for (const world of WORLD_IDS) if (world !== "airfield") expect(apart(worldTone("airfield"), worldTone(world)), world).toBeGreaterThan(0.08);
    expect(blueness(worldTone("airfield"))).toBeGreaterThan(0.05);
  });

  it("has a picture and a colour for every world, no two the same", () => {
    const pictures = WORLD_IDS.map((world) => drawn(renderToStaticMarkup(createElement(WorldSticker, { world }))));
    for (const picture of pictures) expect(picture).not.toBe("");
    expect(new Set(pictures).size).toBe(WORLD_IDS.length);
    const tones = WORLD_IDS.map((world) => worldTone(world));
    for (const colour of tones) expect(colour).toMatch(/^#[0-9a-f]{6}$/);
    expect(new Set(tones).size).toBe(WORLD_IDS.length);
  });

  it("puts Builder's Town on a pale yellow that is not taken for the beach's sand or the meadow's green", () => {
    const town = worldTone("town");
    expect(lightness(town)).toBeGreaterThan(0.9);
    // Yellow: well to the yellow side of grey, and neither red nor green with it.
    expect(blueness(town)).toBeLessThan(-0.09);
    for (const world of WORLD_IDS) {
      if (world !== "town") expect(apart(town, worldTone(world)), world).toBeGreaterThan(0.05);
    }
  });

  it("puts Whistle Junction on a colour of its own, a ticket nobody takes for another world's", () => {
    const railway = worldTone("railway");
    expect(lightness(railway)).toBeGreaterThan(0.85);
    for (const world of WORLD_IDS) {
      if (world !== "railway") expect(apart(railway, worldTone(world)), world).toBeGreaterThan(0.05);
    }
    expect(tone(badge("railway-champion"))).toBe(railway);
  });

  it("has a music box for every world", () => {
    const boxes = WORLD_IDS.map((world) => drawn(renderToStaticMarkup(createElement(MusicSticker, { world }))));
    for (const box of boxes) expect(box).not.toBe("");
  });
});

describe("the pictures of the games, the little ones and the helping jobs", () => {
  it("has a picture of its own for every game on the island", () => {
    const pictures = new Map<string, string>();
    for (const world of WORLD_IDS) {
      for (const id of getWorld(world).puzzles) {
        const picture = drawn(game(id));
        expect(picture, id).not.toBe("");
        expect(pictures.get(picture), `${id} has the picture of another game`).toBeUndefined();
        pictures.set(picture, id);
      }
    }
  });

  it("draws the six games of Builder's Town", () => {
    expect(getWorld("town").puzzles).toEqual(BUILDING_GAMES);
    for (const id of BUILDING_GAMES) expect(drawn(game(id)).length, id).toBeGreaterThan(200);
  });

  it("has a picture of its own for every kind of little one", () => {
    const kinds = WORLD_IDS.map((world) => getWorld(world).mission.kind);
    const pictures = kinds.map((kind) => drawn(renderToStaticMarkup(createElement(LittleSticker, { kind }))));
    for (const picture of pictures) expect(picture).not.toBe("");
    expect(new Set(pictures).size).toBe(new Set(kinds).size);
  });

  it("has a picture of its own for every kind of helping job", () => {
    const pictures = JOB_KINDS.map((kind) => drawn(renderToStaticMarkup(createElement(JobSticker, { kind }))));
    for (const picture of pictures) expect(picture).not.toBe("");
    expect(new Set(pictures).size).toBe(JOB_KINDS.length);
  });
});
