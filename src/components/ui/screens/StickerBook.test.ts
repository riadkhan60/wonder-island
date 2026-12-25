import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { GUEST_WORLDS } from "@/game/chapter/cast";
import { BADGES, BADGE_ORDER, bringHome, createProgress, finishPicture, takePhotograph, type Progress } from "@/game/logic/progression";
import { WORLD_IDS, type WorldId } from "@/game/world/types";
import { getWorld } from "@/game/world/worlds";
import { invitedProgress } from "@/test/invited";
import { FamilyPhoto, FlowerButterfly } from "../art/chapterArt";
import { FriendsSticker } from "../art/Stickers";
import { StickerBook } from "./StickerBook";

/**
 * Rendered to text, the stores answer with the state they started with, so
 * the world Milo is in and what the child has done are handed to the sticker
 * book here instead.
 */
const shown = vi.hoisted(() => ({ world: "forest" as WorldId, progress: null as unknown, openWorlds: false }));

vi.mock("@/game/state/progressStore", async (importOriginal) => {
  const real = await importOriginal<typeof import("@/game/state/progressStore")>();
  const { getWorld: worldOf } = await import("@/game/world/worlds");
  return { ...real, useWorld: () => worldOf(shown.world), useProgressStore: (pick: (state: unknown) => unknown) => pick(shown) };
});
vi.mock("@/game/state/settingsStore", async (importOriginal) => {
  const real = await importOriginal<typeof import("@/game/state/settingsStore")>();
  return { ...real, useSettingsStore: (pick: (state: unknown) => unknown) => pick(shown) };
});

beforeEach(() => {
  shown.progress = createProgress();
  shown.openWorlds = false;
});

/** The sticker book as text, while Milo is in the given world. As long as nothing else is said, he has not done anything yet. */
function stickerBook(world: WorldId, progress?: Progress): string {
  shown.world = world;
  if (progress) shown.progress = progress;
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

  it("begins with the Big Rescue at the airfield once Suki has invited him: how many are at the party, with a dot for every island, the big photograph, and a picture out of flowers", () => {
    const RESCUE = "The Big Rescue";
    const things = (html: string) => {
      const [, list = ""] = html.match(new RegExp(`${RESCUE}</h2><ul[^>]*>(.*?)</ul>`)) ?? [];
      return (list.match(/<li.*?<\/li>/g) ?? []).map((one) => ({
        html: one,
        // What can be read there, with a bar wherever something else begins.
        says: one.replace(/<svg.*?<\/svg>/g, "").replace(/(<[^>]*>)+/g, "|").split("|").filter(Boolean),
        dots: (one.match(/<i( |>)/g) ?? []).length,
        lit: (one.match(/<i data-on/g) ?? []).length,
      }));
    };

    const some = [...GUEST_WORLDS.slice(0, 2), "castle" as const].reduce((progress, world) => bringHome(progress, world), invitedProgress());
    const html = stickerBook("airfield", some);
    expect(html.indexOf(RESCUE)).toBeGreaterThan(0);
    expect(html.indexOf(RESCUE)).toBeLessThan(html.indexOf("Things to do in Skylark Airfield"));
    const [gather, photograph, picture, ...more] = things(html);
    expect(more).toEqual([]);
    expect(gather).toMatchObject({ says: ["Fetch everybody to the party", "32 / 200"], dots: 18, lit: 3 });
    expect(photograph).toMatchObject({ says: ["Take the big photograph", "0 / 1"], dots: 1, lit: 0 });
    expect(picture).toMatchObject({ says: ["Open a flower picture", "0 / 1"], dots: 1, lit: 0 });
    expect(gather.html).toContain(renderToStaticMarkup(createElement(FriendsSticker)));
    expect(photograph.html).toContain(renderToStaticMarkup(createElement(FamilyPhoto)));
    expect(picture.html).toContain(renderToStaticMarkup(createElement(FlowerButterfly)));

    const all = takePhotograph(GUEST_WORLDS.reduce((progress, world) => bringHome(progress, world), invitedProgress()));
    expect(things(stickerBook("airfield", all)).map(({ says, dots, lit }) => [says, dots, lit])).toEqual([
      [["Fetch everybody to the party", "Done"], 18, 18],
      [["Take the big photograph", "Done"], 1, 1],
      [["Open a flower picture", "0 / 1"], 1, 0],
    ]);
    // More than one picture is still one thing done.
    expect(things(stickerBook("airfield", finishPicture(finishPicture(all, 0), 1)))[2]).toMatchObject({ says: ["Open a flower picture", "Done"], dots: 1, lit: 1 });

    // Not before, and not on the other islands: there is enough to do there.
    expect(stickerBook("airfield", createProgress())).not.toContain(RESCUE);
    for (const world of ["forest", "castle"] as const) expect(stickerBook(world, some), world).not.toContain(RESCUE);
    // What has been done of it is to be seen in any case, even if the grown-ups' switch is off again and Suki's gliders are still out.
    expect(things(stickerBook("airfield", bringHome(createProgress(), "castle"))).map(({ says }) => says[1])).toEqual(["20 / 200", "0 / 1", "0 / 1"]);
    expect(things(stickerBook("airfield", finishPicture(createProgress(), 0))).map(({ says }) => says[1])).toEqual(["0 / 200", "0 / 1", "Done"]);
    // Where a grown-up has opened everything there is, it can be flown at once.
    shown.openWorlds = true;
    expect(things(stickerBook("airfield", createProgress())).map(({ says }) => says[1])).toEqual(["0 / 200", "0 / 1", "0 / 1"]);
  });
});
