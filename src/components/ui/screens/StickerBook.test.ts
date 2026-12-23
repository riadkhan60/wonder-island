import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { BADGES, BADGE_ORDER } from "@/game/logic/progression";
import { WORLD_IDS, type WorldId } from "@/game/world/types";
import { getWorld } from "@/game/world/worlds";
import { StickerBook } from "./StickerBook";

/**
 * Rendered to text, the stores answer with the state they started with, so
 * the world Milo is in is handed to the sticker book here instead.
 */
const shown = vi.hoisted(() => ({ world: "forest" as WorldId }));

vi.mock("@/game/state/progressStore", async (importOriginal) => {
  const real = await importOriginal<typeof import("@/game/state/progressStore")>();
  const { getWorld: worldOf } = await import("@/game/world/worlds");
  return { ...real, useWorld: () => worldOf(shown.world) };
});

/** The sticker book as text, while Milo is in the given world and has not done anything yet. */
function stickerBook(world: WorldId): string {
  shown.world = world;
  return renderToStaticMarkup(createElement(StickerBook));
}

/** Words as they stand in a page's text. */
const inPage = (words: string) => words.replace(/&/g, "&amp;").replace(/'/g, "&#x27;").replace(/"/g, "&quot;");

describe("Milo's sticker book", () => {
  it("opens in every world, with that world's things to do and every sticker of the island", () => {
    for (const world of WORLD_IDS) {
      const html = stickerBook(world);
      expect(html, world).toContain(inPage(`Things to do in ${getWorld(world).name}`));
      for (const id of BADGE_ORDER) expect(html, `${world} ${id}`).toContain(inPage(BADGES[id].title));
    }
  });

  it("lists where the new doors of Builder's Town are bare, with a hint for each", () => {
    const html = stickerBook("town");
    expect(html).toContain("Where the new doors are bare");
    const doors = getWorld("town").job.spots;
    expect(doors).toHaveLength(6);
    for (const door of doors) expect(html).toContain(inPage(door.hint));
  });

  it("lists where the shutters of Storybook Castle are shut, with a hint for each", () => {
    const html = stickerBook("castle");
    expect(html).toContain("Where the shutters are shut");
    const windows = getWorld("castle").job.spots;
    expect(windows).toHaveLength(6);
    for (const { hint } of windows) expect(html).toContain(inPage(hint));
  });
});
