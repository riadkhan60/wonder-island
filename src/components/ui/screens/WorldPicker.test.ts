import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { BALLOON_QUESTION, FIELD_LOCKED, RESCUE_LOCKED, lockedLine } from "@/game/logic/narration";
import { GUEST_WORLDS } from "@/game/chapter/cast";
import { bringHome, collectStar, createProgress, takePhotograph, type Progress } from "@/game/logic/progression";
import type { WorldId } from "@/game/world/types";
import { ALL_WORLDS, getWorld } from "@/game/world/worlds";
import { gameEvents } from "@/game/state/events";
import { invitedProgress } from "@/test/invited";
import { LittleSticker, StarSticker } from "../art/Stickers";
import { Icon } from "../kit/Icon";
import { ClosedTile, WorldPicker } from "./WorldPicker";

/** Rendered to text, the stores answer with the state they started with, so the child's progress is handed to the card here instead. */
const child = vi.hoisted(() => ({ progress: null as unknown, world: "forest" as WorldId, openWorlds: false, chapter: null as { stage: "sea" | "party" | "field" } | null }));

vi.mock("@/game/state/progressStore", async (importOriginal) => {
  const real = await importOriginal<typeof import("@/game/state/progressStore")>();
  return { ...real, useProgressStore: Object.assign((pick: (state: unknown) => unknown) => pick(child), real.useProgressStore) };
});
vi.mock("@/game/state/settingsStore", async (importOriginal) => {
  const real = await importOriginal<typeof import("@/game/state/settingsStore")>();
  return { ...real, useSettingsStore: Object.assign((pick: (state: unknown) => unknown) => pick(child), real.useSettingsStore) };
});
vi.mock("@/game/state/gameStore", async (importOriginal) => {
  const real = await importOriginal<typeof import("@/game/state/gameStore")>();
  return { ...real, useGameStore: Object.assign((pick: (state: unknown) => unknown) => pick({ ...real.useGameStore.getInitialState(), chapter: child.chapter }), real.useGameStore) };
});

/** The card as text, cut into its places: one piece for every world, by the world's id, and after them one for the last chapter and one for Friendship Field. */
function places(): Record<WorldId | "rescue" | "field", string> {
  const html = renderToStaticMarkup(createElement(WorldPicker));
  expect(html).toContain(BALLOON_QUESTION);
  const items = html.match(/<li.*?<\/li>/g) ?? [];
  expect(items).toHaveLength(ALL_WORLDS.length + 2);
  return Object.fromEntries([...ALL_WORLDS.map((world) => world.id), "rescue", "field"].map((id, i) => [id, items[i]])) as Record<WorldId | "rescue" | "field", string>;
}

/** What a screen reader says of a piece: its label, or the words in it that are not hidden from it. */
function heard(piece: string): string {
  const label = piece.match(/aria-label="([^"]*)"/)?.[1];
  const words = label ?? piece.replace(/<(\w+)[^>]*aria-hidden="true"[^>]*>.*?<\/\1>/g, "").replace(/<[^>]*>/g, "");
  return words.replace(/&#x27;/g, "'");
}

/** The words that can be seen on a piece, beside its pictures. */
const seen = (piece: string) => piece.replace(/<svg.*?<\/svg>/g, "").replace(/<(\w+)[^>]*class="sr-only"[^>]*>.*?<\/\1>/g, "").replace(/<[^>]*>/g, "").replace(/&#x27;/g, "'");

/** A closed place is a button that only answers: a tap on it leaves the card where it is. */
function answersOnly(piece: string): void {
  expect(piece).toMatch(/^<li[^>]*><button.*<\/button><\/li>$/);
  expect(piece).toContain('type="button"');
  expect(piece).not.toContain("value=");
  expect(piece).not.toContain("disabled");
}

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
  child.chapter = null;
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

  it("shows a closed world as a place that answers a tap but flies nowhere, and says how many stars it still wants", () => {
    child.progress = finished(1);
    const all = places();
    const found = getWorld("forest").stars.length;
    for (const world of ALL_WORLDS) {
      const missing = world.unlockStars - found;
      if (world.id === "forest" || missing <= 0) continue;
      const piece = all[world.id];
      answersOnly(piece);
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
    expect(html).toContain(`--rows-of-four:${Math.ceil((ALL_WORLDS.length + 2) / 4)}`);
    expect(html).toContain(`--rows-of-seven:${Math.ceil((ALL_WORLDS.length + 2) / 7)}`);
  });

  it("always has a way out: the place Milo is in, and a button below", () => {
    for (const openWorlds of [false, true]) {
      child.openWorlds = openWorlds;
      expect(places().forest).toContain('value="stay"');
      const html = renderToStaticMarkup(createElement(WorldPicker));
      expect(html.match(/value="stay"/g)).toHaveLength(2);
      // It says what it does, with Milo's face for who cannot read it, whether or not there is somewhere else to fly.
      const below = html.slice(html.indexOf("sheet__actions"));
      expect(below).toMatch(/<svg.*Stay here<\/button>/);
    }
  });
});

describe("a tap on a closed place", () => {
  it("says what opens it, and shakes its lock", () => {
    const said: string[] = [];
    const off = gameEvents.on("say", ({ text }) => said.push(text));
    const shaken: string[] = [];
    const currentTarget = { setAttribute: (name: string) => shaken.push(name), removeAttribute: (name: string) => shaken.push(`no ${name}`) };
    for (const says of [lockedLine("beach", 7), RESCUE_LOCKED, FIELD_LOCKED]) {
      const tile = ClosedTile({ name: "Somewhere", picture: null, children: null, wants: "Something first", says });
      tile.props.onClick({ currentTarget });
      tile.props.onAnimationEnd({ currentTarget });
    }
    off();
    expect(said).toEqual(["Find 7 more stars to fly to Seashell Bay.", "Bring Suki's gliders home, and the Big Rescue opens!", "Take the big photograph with everybody, and Friendship Field opens!"]);
    expect(shaken).toEqual(Array(3).fill(["data-asked", "no data-asked"]).flat());
  });
});

describe("the last chapter's ticket", () => {
  const home = GUEST_WORLDS.reduce(bringHome, invitedProgress());

  it("is a place with a lock and a glider until Suki's gliders are home", () => {
    const { rescue } = places();
    answersOnly(rescue);
    expect(rescue).toContain('data-state="closed"');
    expect(rescue).toContain(renderToStaticMarkup(createElement(LittleSticker, { kind: "glider" })));
    // It wants no stars, however many a child has.
    expect(rescue).not.toContain(renderToStaticMarkup(createElement(StarSticker)));
    expect(places().castle).toContain(renderToStaticMarkup(createElement(StarSticker)));
    expect(seen(rescue)).toBe("Big Rescue");
    expect(heard(rescue)).toBe("Big Rescue. Bring Suki's gliders home first");
  });

  it("then flies out over the sea, and says how many have been fetched", () => {
    child.progress = invitedProgress();
    expect(heard(places().rescue)).toBe("Fly out for the Big Rescue. 0 of 200 friends fetched");
    child.progress = GUEST_WORLDS.slice(0, 4).reduce(bringHome, invitedProgress());
    const { rescue } = places();
    expect(rescue).toMatch(/^<li[^>]*><button.*<\/button><\/li>$/);
    expect(rescue).toContain('value="sea"');
    expect(heard(rescue)).toBe("Fly out for the Big Rescue. 24 of 200 friends fetched");
    expect(seen(rescue)).toContain("24");
    expect(seen(rescue)).toContain("Big Rescue");
    expect(rescue).not.toContain("data-full");
  });

  it("flies to the party once everybody has been fetched", () => {
    child.progress = home;
    const { rescue } = places();
    expect(rescue).toContain('value="party"');
    expect(rescue).toContain("data-full");
    expect(heard(rescue)).toBe("Fly to the big party. All 200 friends are there");
    expect(seen(rescue)).toContain("Big Party");
  });

  it("is the way to stay at the party, and every world is a way out of it", () => {
    child.progress = home;
    child.world = "airfield";
    child.chapter = { stage: "party" };
    const all = places();
    expect(all.rescue).toContain('value="stay"');
    expect(all.rescue).toContain('data-state="here"');
    expect(heard(all.rescue)).toBe("Stay here at the big party");
    expect(all.airfield).toContain('value="airfield"');
    expect(heard(all.airfield)).toMatch(/^Fly to Skylark Airfield/);
    const html = renderToStaticMarkup(createElement(WorldPicker));
    expect(html.match(/value="stay"/g)).toHaveLength(2);
  });

  it("is what is ready for the keys where there is nowhere else to fly", () => {
    // Everything else on the island is still to be found.
    child.progress = invitedProgress();
    const html = renderToStaticMarkup(createElement(WorldPicker));
    expect(html.match(/<button[^>]*data-autofocus[^>]*>/)?.[0]).toContain('value="sea"');
    expect(html).toContain("Stay here</button>");
  });
});

describe("the ticket to Friendship Field", () => {
  const home = GUEST_WORLDS.reduce(bringHome, invitedProgress());
  const photographed = takePhotograph(home);

  it("is a place with a lock and a camera until the big photograph has been taken", () => {
    for (const progress of [createProgress(), invitedProgress(), home]) {
      child.progress = progress;
      const { field } = places();
      answersOnly(field);
      expect(field).toContain('data-state="closed"');
      expect(field).toContain(renderToStaticMarkup(createElement(Icon, { name: "camera" })));
      expect(field).not.toContain(renderToStaticMarkup(createElement(StarSticker)));
      expect(seen(field)).toBe("Friendship Field");
      expect(heard(field)).toBe("Friendship Field. Take the big photograph with everybody first");
    }
  });

  it("then flies there, and says how many flower pictures have opened", () => {
    child.progress = photographed;
    expect(heard(places().field)).toBe("Fly to Friendship Field. All the friends come to play");
    const pictures = (n: number) => ({ ...photographed, chapter: { ...photographed.chapter, field: { ...photographed.chapter.field, pictures: n } } });
    child.progress = pictures(1);
    expect(heard(places().field)).toBe("Fly to Friendship Field. 1 flower picture so far");
    child.progress = pictures(3);
    const { field } = places();
    expect(field).toMatch(/^<li[^>]*><button.*<\/button><\/li>$/);
    expect(field).toContain('value="field"');
    expect(heard(field)).toBe("Fly to Friendship Field. 3 flower pictures so far");
    expect(seen(field)).toContain("3");
    // There is always another picture to grow.
    expect(field).not.toContain("data-full");
  });

  it("is open with every world when a grown-up has opened them all", () => {
    child.openWorlds = true;
    expect(places().field).toContain('value="field"');
  });

  it("is the way to stay in the field, and every world is a way out of it", () => {
    child.progress = photographed;
    child.world = "airfield";
    child.chapter = { stage: "field" };
    const all = places();
    expect(all.field).toContain('value="stay"');
    expect(heard(all.field)).toBe("Stay here in Friendship Field");
    expect(all.airfield).toContain('value="airfield"');
    expect(all.rescue).toContain('value="party"');
    expect(renderToStaticMarkup(createElement(WorldPicker)).match(/value="stay"/g)).toHaveLength(2);
  });
});
