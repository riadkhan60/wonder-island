/** The screen at the party as it stands on the page: the name plate, the words, the arrow, and the first photograph with an empty place in it. */
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { passenger } from "@/game/chapter/cast";
import type { Chapter } from "@/game/chapter/chapter";
import { PARTY, newParty, type PartyState } from "@/game/chapter/party";
import { partyWelcome } from "@/game/chapter/words";
import { PAPER } from "@/game/chapter/photo";
import { getWorld } from "@/game/world/worlds";
import { WorldSticker } from "../art/Stickers";
import { PartyOverlay } from "./PartyOverlay";
import { Portrait } from "./Portrait";
import { starOnPaper } from "./partyView";

const shown = vi.hoisted(() => ({ chapter: null as unknown, dialog: null as unknown, panel: null as unknown, phase: "playing", pictures: {} as Partial<Record<1 | 2, unknown>> }));

vi.mock("@/game/state/gameStore", async (importOriginal) => {
  const real = await importOriginal<typeof import("@/game/state/gameStore")>();
  type State = ReturnType<typeof real.useGameStore.getInitialState>;
  const getState = () => ({ ...real.useGameStore.getInitialState(), phase: shown.phase, chapter: shown.chapter, dialog: shown.dialog, panel: shown.panel }) as State;
  return { ...real, useGameStore: Object.assign(<T>(pick: (state: State) => T): T => pick(getState()), real.useGameStore, { getState }) };
});
vi.mock("@/game/state/album", async (importOriginal) => {
  const real = await importOriginal<typeof import("@/game/state/album")>();
  const getState = () => ({ ...real.useAlbum.getInitialState(), pictures: shown.pictures });
  return { ...real, useAlbum: Object.assign(<T>(pick: (state: ReturnType<typeof getState>) => T): T => pick(getState() as ReturnType<typeof getState>), real.useAlbum, { getState }) };
});

beforeEach(() => {
  Object.assign(shown, { dialog: null, panel: null, phase: "playing", pictures: { 1: {}, 2: {} } });
});

const PARTY_NOW: PartyState = { ...newParty(0, false), stage: "party", now: 20, since: 7, says: 40 };
const page = (party: Partial<PartyState> | null): string => {
  shown.chapter = party && ({ stage: "party", party: { ...PARTY_NOW, ...party } } satisfies Chapter);
  return renderToStaticMarkup(createElement(PartyOverlay));
};
const plain = (html: string) => html.replace(/<\/?bdi[^>]*>/g, "").replace(/<[^>]*>/g, "|").replace(/\|+/g, "|");

describe("the name plate at the party", () => {
  it("has the face, the name and the island of whoever Milo is with", () => {
    for (const [id, name] of [["olive", "Olive"], ["pony-cordelia", passenger("pony-cordelia").name], ["quinn", "Quinn"], ["lamb-blue-2", "Lola's lamb"], ["puff", "Puff"]]) {
      const who = passenger(id);
      const html = page({ near: id });
      expect(plain(html).replace(/&#x27;/g, "'"), id).toContain(`|${name}|from ${getWorld(who.world).name}|`);
      expect(html, id).toContain(renderToStaticMarkup(createElement(Portrait, { who })));
      // Whoever cannot read sees where they come from.
      expect(html, id).toContain(renderToStaticMarkup(createElement(WorldSticker, { world: who.world })));
    }
  });

  it("is not there when nobody is near, nor while a friend speaks, who has a bubble of their own", () => {
    expect(page({ near: null })).not.toContain("gala__plate");
    shown.dialog = { script: { speaker: "suki", lines: ["Whee!"] }, index: 0 };
    expect(page({ near: "suki" })).not.toContain("gala__plate");
  });

  it("has a place that is always there, so that a new name is read out", () => {
    for (const near of [null, "olive"]) expect(page({ near })).toMatch(/<div class="gala__name" aria-live="polite">/);
  });
});

describe("the words at the party", () => {
  it("begin with a welcome, and with another one for whoever has been there before", () => {
    expect(plain(page({}))).toContain(`|${partyWelcome(false)}|`);
    expect(plain(page({ taken: 1 }))).toContain(`|${partyWelcome(true)}|`);
  });

  it("have a corner of their own while the photograph is taken", () => {
    expect(page({})).not.toContain("data-taking");
    for (const stage of ["gathering", "first", "missing", "smile", "second"] as const) expect(page({ stage })).toMatch(/<div class="gala" data-taking=""/);
  });
});

describe("the arrow at the party", () => {
  it("is there when Quinn has called and when Milo is missing, and not while a friend speaks", () => {
    const called = { says: 20 + PARTY.again };
    expect(page({})).not.toContain("lead-arrow");
    expect(page(called)).toContain("lead-arrow");
    expect(page({ stage: "missing" })).toContain("lead-arrow");
    shown.dialog = { script: { speaker: "suki", lines: ["Whee!"] }, index: 0 };
    expect(page(called)).not.toContain("lead-arrow");
  });
});

describe("the first photograph", () => {
  const first = { stage: "first", since: 18 } as const;

  it("is held up with a ring round the place that is empty, just where Milo belongs", () => {
    const html = page(first);
    expect(html).toMatch(/<figure class="gala__print"/);
    expect(html).toMatch(new RegExp(`<canvas[^>]*width="${PAPER.wide}"[^>]*height="${Math.round(PAPER.wide / PAPER.shape)}"`));
    const { x, y, across } = starOnPaper();
    const ring = /<span class="gala__gap" style="([^"]*)"/.exec(html)![1];
    const share = (name: string) => Number(new RegExp(`(?:^|;)${name}:([\\d.]+)%`).exec(ring)![1]) / 100;
    expect(share("left")).toBeCloseTo(x, 3);
    expect(share("top")).toBeCloseTo(y, 3);
    expect(share("width")).toBeCloseTo(across, 3);
    // What it shows is said in words that come right after it.
    expect(html).toMatch(/role="img" aria-label="[^"]*everybody[^"]*Milo[^"]*"/i);
  });

  it("is not there before it has been developed, nor if there is no picture to be had", () => {
    expect(page({ ...first, since: 19.8 })).not.toContain("gala__print");
    shown.pictures = {};
    expect(page(first)).not.toContain("gala__print");
  });
});

describe("the last card", () => {
  it("is up at the end, and steps aside for the pause and for any other card", () => {
    const end = { stage: "end" } as const;
    expect(page(end)).toContain("<dialog");
    expect(page({ stage: "second" })).not.toContain("<dialog");
    shown.phase = "paused";
    expect(page(end)).not.toContain("<dialog");
    Object.assign(shown, { phase: "playing", panel: "goals" });
    expect(page(end)).not.toContain("<dialog");
  });
});

it("is nothing when he is not at the party", () => {
  expect(page(null)).toBe("");
});
