import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { BALLOON_QUESTION } from "@/game/logic/narration";
import { collectStar, createProgress, type Progress } from "@/game/logic/progression";
import type { WorldId } from "@/game/world/types";
import { ALL_WORLDS, getWorld } from "@/game/world/worlds";
import { WorldPicker } from "./WorldPicker";

/** Rendered to text, the stores answer with the state they started with, so the child's progress is handed to the card here instead. */
const child = vi.hoisted(() => ({ progress: null as unknown, world: "forest" as WorldId, openWorlds: false }));

vi.mock("@/game/state/progressStore", async (importOriginal) => {
  const real = await importOriginal<typeof import("@/game/state/progressStore")>();
  return { ...real, useProgressStore: (pick: (state: unknown) => unknown) => pick(child) };
});
vi.mock("@/game/state/settingsStore", async (importOriginal) => {
  const real = await importOriginal<typeof import("@/game/state/settingsStore")>();
  return { ...real, useSettingsStore: (pick: (state: unknown) => unknown) => pick(child) };
});

/** The card as text, cut into its places: one piece for every world, by the world's id. */
function places(): Record<WorldId, string> {
  const html = renderToStaticMarkup(createElement(WorldPicker));
  expect(html).toContain(BALLOON_QUESTION);
  const items = html.match(/<li.*?<\/li>/g) ?? [];
  expect(items).toHaveLength(ALL_WORLDS.length);
  return Object.fromEntries(ALL_WORLDS.map((world, i) => [world.id, items[i]])) as Record<WorldId, string>;
}

/** What a screen reader says of a piece: its label, or the words in it that are not hidden from it. */
function heard(piece: string): string {
  const label = piece.match(/aria-label="([^"]*)"/)?.[1];
  const words = label ?? piece.replace(/<(\w+)[^>]*aria-hidden="true"[^>]*>.*?<\/\1>/g, "").replace(/<[^>]*>/g, "");
  return words.replace(/&#x27;/g, "'");
}

/** The words that can be seen on a piece. */
const seen = (piece: string) => piece.replace(/<(\w+)[^>]*class="sr-only"[^>]*>.*?<\/\1>/g, "").replace(/<[^>]*>/g, "").replace(/&#x27;/g, "'");

/** A child who has found every star of the first so many worlds. */
function finished(worlds: number): Progress {
  let progress = createProgress();
  for (const world of ALL_WORLDS.slice(0, worlds)) for (const star of world.stars) progress = collectStar(progress, star.id);
  return progress;
}

beforeEach(() => {
  child.progress = createProgress();
  child.world = "forest";
  child.openWorlds = false;
});

describe("the balloon's card", () => {
  it("makes the whole of an open world's place its button, named for a child who cannot see it", () => {
    child.openWorlds = true;
    child.world = "snow";
    const all = places();
    for (const world of ALL_WORLDS) {
      const piece = all[world.id];
      expect(piece.match(/<button/g), world.id).toHaveLength(1);
      // Nothing of the place is outside its button: wherever a finger lands on it, it counts.
      expect(piece, world.id).toMatch(/^<li[^>]*><button.*<\/button><\/li>$/);
      expect(piece, world.id).toContain('type="submit"');
      expect(piece, world.id).toContain(`value="${world.id === "snow" ? "stay" : world.id}"`);
      expect(heard(piece), world.id).toBe(world.id === "snow" ? `Stay here in ${world.name}` : `Fly to ${world.name}. 0 of ${world.stars.length} stars found`);
      expect(seen(piece), world.id).toContain(world.name);
    }
  });

  it("shows a closed world as a place with nothing to press, and says how many stars it still wants", () => {
    child.progress = finished(1);
    const all = places();
    const found = getWorld("forest").stars.length;
    for (const world of ALL_WORLDS) {
      const missing = world.unlockStars - found;
      if (world.id === "forest" || missing <= 0) continue;
      const piece = all[world.id];
      expect(piece, world.id).not.toContain("<button");
      expect(heard(piece), world.id).toBe(`${world.name}. Find ${missing} more ${missing === 1 ? "star" : "stars"} to fly here`);
      expect(seen(piece), world.id).toContain(world.name);
      expect(seen(piece), world.id).toContain(`${missing} more`);
    }
  });

  it("counts the stars found in every open world, and marks a world whose stars are all found", () => {
    child.progress = finished(3);
    child.world = "beach";
    const all = places();
    expect(heard(all.forest)).toBe(`Fly to Rainbow Forest. ${getWorld("forest").stars.length} of ${getWorld("forest").stars.length} stars found`);
    expect(all.forest).toContain("data-full");
    expect(all.meadow).not.toContain("data-full");
    expect(seen(all.meadow)).toContain("0");
  });

  it("has the first world to fly to ready for the keys, or the way out when there is none", () => {
    const ready = () => renderToStaticMarkup(createElement(WorldPicker)).match(/<button[^>]*data-autofocus[^>]*>/)?.[0];
    expect(ready()).toContain('value="stay"');
    child.openWorlds = true;
    expect(ready()).toContain('value="snow"');
    child.world = "beach";
    expect(ready()).toContain('value="forest"');
  });

  it("makes as many rows as the worlds need, for a screen of either shape", () => {
    const html = renderToStaticMarkup(createElement(WorldPicker));
    expect(html).toContain(`--rows-of-three:${Math.ceil(ALL_WORLDS.length / 3)}`);
    expect(html).toContain(`--rows-of-four:${Math.ceil(ALL_WORLDS.length / 4)}`);
    expect(html).toContain(`--rows-of-six:${Math.ceil(ALL_WORLDS.length / 6)}`);
  });

  it("always has a way out: the place Milo is in, and a button below", () => {
    for (const openWorlds of [false, true]) {
      child.openWorlds = openWorlds;
      expect(places().forest).toContain('value="stay"');
      const html = renderToStaticMarkup(createElement(WorldPicker));
      expect(html.match(/value="stay"/g)).toHaveLength(2);
      expect(html).toContain(openWorlds ? "Stay here</button>" : "OK</button>");
    }
  });
});
