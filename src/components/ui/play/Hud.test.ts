/** The strip along the top of the screen: what it counts on an island, over the sea, at the party and in Friendship Field, and when Leave takes the place of the count. */
import { createElement, isValidElement, type ReactElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { GUEST_WORLDS, passengersOf } from "@/game/chapter/cast";
import type { Chapter } from "@/game/chapter/chapter";
import { newField, type FieldState } from "@/game/chapter/field";
import { FLIERS, WALKERS } from "@/game/chapter/formations";
import { newParty, type PartyState } from "@/game/chapter/party";
import { newSea, type SeaState } from "@/game/chapter/rescue";
import { createProgress } from "@/game/logic/progression";
import { WORLD_IDS } from "@/game/world/types";
import { getWorld } from "@/game/world/worlds";
import { Hud } from "./Hud";

const shown = vi.hoisted(() => ({ game: {} as Record<string, unknown>, told: [] as string[] }));

vi.mock("@/game/state/gameStore", async (importOriginal) => {
  const real = await importOriginal<typeof import("@/game/state/gameStore")>();
  type State = ReturnType<typeof real.useGameStore.getInitialState>;
  const heard = Object.fromEntries((["pause", "openPanel", "exitMinigame", "leaveActivity", "takeOff"] as const).map((what) => [what, (...to: unknown[]) => void shown.told.push([what, ...to].join(" "))]));
  const held = () => ({ ...real.useGameStore.getInitialState(), phase: "playing", ...heard, ...shown.game }) as State;
  return { ...real, useGameStore: Object.assign(<T>(pick: (state: State) => T): T => pick(held()), real.useGameStore, { getState: held }) };
});
vi.mock("@/game/state/progressStore", async (importOriginal) => {
  const real = await importOriginal<typeof import("@/game/state/progressStore")>();
  const progress = createProgress();
  progress.airfield.stars = getWorld("airfield").stars.slice(0, 7).map(({ id }) => id);
  const held = () => ({ ...real.useProgressStore.getInitialState(), progress, world: "airfield" as const });
  return { ...real, useWorld: () => getWorld("airfield"), useProgressStore: Object.assign(<T>(pick: (state: ReturnType<typeof held>) => T): T => pick(held()), real.useProgressStore, { getState: held }) };
});

beforeEach(() => {
  shown.game = {};
  shown.told = [];
});

const sea = (over: Partial<SeaState> = {}): Chapter => ({ stage: "sea", sea: { ...newSea([], 0), ...over } });
const party = (over: Partial<PartyState> = {}): Chapter => ({ stage: "party", party: { ...newParty(0, false), ...over } });
const field = (over: Partial<FieldState> = {}): Chapter => ({ stage: "field", field: { ...newField(0, 0, false), stage: "together", ...over } });

const page = (game: Record<string, unknown>) => {
  shown.game = game;
  return renderToStaticMarkup(createElement(Hud));
};
const plain = (html: string) => html.replace(/<\/?bdi[^>]*>/g, "").replace(/<[^>]*>/g, "|").replace(/\|+/g, "|");
const names = (html: string) => (html.match(/<button[^>]*>.*?<\/button>/g) ?? []).map((button) => /aria-label="([^"]*)"/.exec(button)?.[1] ?? plain(button).replace(/\|/g, ""));

/** Everything drawn by it, as it is before the page has it. */
function parts(node: ReactNode): ReactElement<Record<string, unknown>>[] {
  if (Array.isArray(node)) return node.flatMap(parts);
  if (!isValidElement<Record<string, unknown>>(node)) return [];
  return [node, ...parts(node.props.children as ReactNode)];
}
/** What the game is told when a button is pressed. */
function press(game: Record<string, unknown>, part: string): string[] {
  shown.game = game;
  shown.told = [];
  const [button] = parts(Hud()).filter(({ props }) => props.className === part || props["aria-label"] === part);
  (button.props.onClick as () => void)();
  return shown.told;
}

describe("the strip at the top", () => {
  it("counts an island's stars, and opens the sticker book", () => {
    const html = page({});
    expect(names(html)).toEqual([expect.stringMatching(/^Sticker book\. 7 of \d+ stars found\. Level \d+\.$/), "Pause"]);
    expect(press({}, "pill")).toEqual(["openPanel goals"]);
  });

  it("offers Leave in a game", () => {
    expect(names(page({ minigame: {} }))).toEqual(["Leave", "Pause"]);
    expect(press({ minigame: {} }, "hud__leave")).toEqual(["exitMinigame"]);
    expect(press({ activity: { status: "playing", leaving: false } }, "hud__leave")).toEqual(["leaveActivity"]);
  });

  it("offers Leave over the sea: it takes him back to the airfield, where nothing is lost", () => {
    const html = page({ chapter: sea() });
    expect(names(html)).toEqual(["Leave", "Pause"]);
    // Laid out by the stylesheet for the sea: small on a small phone, beside the plate.
    expect(html).toContain('data-chapter="sea"');
    expect(press({ chapter: sea() }, "hud__leave")).toEqual(["takeOff airfield"]);
    expect(html).not.toContain("disabled");
  });

  it("does not offer it once the great cloud opens its eyes: then they are on their way down to the party", () => {
    for (const phase of ["opening", "done"] as const) expect(page({ chapter: sea({ phase }) })).toMatch(/<button[^>]*class="[^"]*hud__leave[^"]*"[^>]*disabled=""/);
    expect(page({ chapter: sea({ phase: "round" }) })).not.toContain("disabled");
  });

  it("counts who has come at the party, and opens the sticker book there too", () => {
    const [forest, snow] = GUEST_WORLDS;
    const none = newParty(0, false).came;
    const count = passengersOf(forest).length + passengersOf(snow).length;
    const some = page({ chapter: party({ came: { ...none, [forest]: 1, [snow]: 1.3 } }) });
    expect(plain(some)).toContain(`|${count}|/ 200|`);
    expect(names(some)).toEqual([expect.stringMatching(new RegExp(`^Sticker book\\. ${count} of 200 friends are at the party\\. Level \\d+\\.$`)), "Pause"]);
    const all = page({ chapter: party({ came: Object.fromEntries(GUEST_WORLDS.map((world) => [world, 1])) as PartyState["came"] }) });
    expect(plain(all)).toContain("|200|/ 200|");
    // The airfield's own stars wait until the party is over.
    expect(all).not.toContain("stars");
    expect(press({ chapter: party() }, "pill")).toEqual(["openPanel goals"]);
  });

  it("counts how many are with him in Friendship Field, and nothing else there", () => {
    const none = newField(0, 0, false).came;
    const some = page({ chapter: field({ came: { ...none, forest: 1 } }) });
    const [, count] = /^Sticker book\. (\d+) friends are with Milo\. Level \d+\.$/.exec(names(some)[0])!;
    expect(Number(count)).toBeGreaterThan(5);
    expect(plain(some)).toContain(`|${count}|`);
    const all = page({ chapter: field({ came: Object.fromEntries(WORLD_IDS.map((world) => [world, 1])) as FieldState["came"] }) });
    expect(plain(all)).toContain(`|${WALKERS.length + FLIERS.length}|`);
    // No other number, not even out of how many: nobody is missing.
    expect(plain(all)).not.toContain("/");
    expect(all).not.toContain("stars");
    expect(names(all)).toHaveLength(2);
    expect(press({ chapter: field() }, "pill")).toEqual(["openPanel goals"]);
  });

  it("counts nobody while the field is looked at from above, and Pause stays where it is", () => {
    for (const stage of ["rises", "looks", "lands"] as const) {
      const html = page({ chapter: field({ stage }) });
      expect(names(html), stage).toEqual(["Pause"]);
      expect(html, stage).toMatch(/^<div class="hud"><span><\/span><button/);
    }
    for (const stage of ["arrival", "together"] as const) expect(names(page({ chapter: field({ stage }) })), stage).toHaveLength(2);
  });

  it("counts nobody while the photograph is taken: that corner is for what Quinn calls, and Pause stays where it is", () => {
    for (const stage of ["gathering", "first", "missing", "fetched", "smile", "second", "end"] as const) {
      const html = page({ chapter: party({ stage }) });
      expect(names(html), stage).toEqual(["Pause"]);
      expect(html, stage).toMatch(/^<div class="hud"><span><\/span><button/);
    }
    for (const stage of ["arrival", "party", "leaps", "back"] as const) expect(names(page({ chapter: party({ stage }) })), stage).toHaveLength(2);
  });
});
