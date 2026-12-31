/** The screen over the wide sea as it stands on the page: the plate, the words, the map, and what there is to press. */
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { GUEST_WORLDS, passengersOf } from "@/game/chapter/cast";
import type { Chapter } from "@/game/chapter/chapter";
import { newSea, type SeaState } from "@/game/chapter/rescue";
import { isletOf } from "@/game/chapter/sea";
import { snoresOf } from "@/game/chapter/snores";
import { seaWelcome } from "@/game/chapter/words";
import { bringHome, createProgress } from "@/game/logic/progression";
import type { WorldId } from "@/game/world/types";
import { ace, besideIsland, fly } from "@/test/bigRescue";
import { worldTone } from "../art/Stickers";
import { SeaMap, onMap } from "./SeaMap";
import { SeaOverlay } from "./SeaOverlay";

const shown = vi.hoisted(() => ({ touch: false, chapter: null as unknown, progress: null as unknown }));

vi.mock("../hooks/useTouchMode", () => ({ useTouchMode: () => shown.touch }));
vi.mock("@/game/state/gameStore", async (importOriginal) => {
  const real = await importOriginal<typeof import("@/game/state/gameStore")>();
  type State = ReturnType<typeof real.useGameStore.getInitialState>;
  const getState = () => ({ ...real.useGameStore.getInitialState(), phase: "playing", chapter: shown.chapter }) as State;
  return { ...real, useGameStore: Object.assign(<T>(pick: (state: State) => T): T => pick(getState()), real.useGameStore, { getState }) };
});
vi.mock("@/game/state/progressStore", async (importOriginal) => {
  const real = await importOriginal<typeof import("@/game/state/progressStore")>();
  const getState = () => ({ ...real.useProgressStore.getInitialState(), progress: shown.progress });
  return { ...real, useProgressStore: Object.assign(<T>(pick: (state: ReturnType<typeof getState>) => T): T => pick(getState()), real.useProgressStore, { getState }) };
});

beforeEach(() => {
  shown.progress = createProgress();
});

/** The page over such a sea, on a touch screen or with a keyboard. */
function page(sea: SeaState | null, touch = false): string {
  shown.touch = touch;
  shown.chapter = sea && ({ stage: "sea", sea } satisfies Chapter);
  return renderToStaticMarkup(createElement(SeaOverlay));
}
const plain = (html: string) => html.replace(/<\/?bdi[^>]*>/g, "").replace(/<[^>]*>/g, "|").replace(/\|+/g, "|");
const names = (html: string) => (html.match(/<button[^>]*>.*?<\/button>/g) ?? []).map((button) => /aria-label="([^"]*)"/.exec(button)?.[1] ?? plain(button).replace(/\|/g, ""));
/** What a picture with this class is called, for whoever cannot see it. */
const called = (html: string, part: string) => new RegExp(`<[a-z]+[^>]*class="[^"]*${part}[^"]*"[^>]*aria-label="([^"]*)"`).exec(html)?.[1];
/** A flight from an island on, until something is so. */
const until = (from: SeaState, done: (sea: SeaState) => boolean) => fly(ace, { from, done }).sea;

describe("the plate over the sea", () => {
  it("says what this is, how many are with him, and what there is to do", () => {
    const three = GUEST_WORLDS.slice(0, 3);
    const aboard = three.reduce((sum, world) => sum + passengersOf(world).length, 0);
    const html = page(newSea(three, 0));
    expect(plain(html)).toContain("|The Big Rescue|");
    expect(plain(html)).toContain(`|${aboard}| / 200|`);
    expect(called(html, "sea__count")).toBe(`${aboard} of 200 friends are with you`);
    expect(plain(html)).toContain("|Follow the arrow to the next cloud!|");
    // Out on the open sea there is nothing to count.
    expect(html).not.toContain("tally");
  });

  it("has a mark for every snore, with a tick for those that have popped", () => {
    const sea = until(besideIsland("forest"), ({ islands }) => islands.forest.popped.filter((at) => at !== null).length === 2);
    const html = page(sea);
    expect(called(html, "sea__marks")).toBe(`2 of ${snoresOf("forest")} snores popped`);
    expect(html.match(/class="tally__one"/g)).toHaveLength(5);
    expect(html.match(/class="tally__one" data-done=""/g)).toHaveLength(2);
    // Those that still float about are drawn as they are.
    expect(html.match(/data-snore=""/g)).toHaveLength(3);
  });

  it("then has one for every little one, by what they are", () => {
    const sea = until(besideIsland("snow"), ({ islands }) => islands.snow.stage === "boarding" && islands.snow.caught.some((at) => at !== null));
    expect(called(page(sea), "sea__marks")).toBe("1 of 3 penguin chicks fetched");
    expect(called(page(until(besideIsland("castle"), ({ islands }) => islands.castle.stage === "boarding")), "sea__marks")).toBe("0 of 5 dragonets fetched");
  });
});

describe("the words over the sea", () => {
  it("begin with what this flight is about, and with how many clouds are left on the next one", () => {
    for (const home of [[], GUEST_WORLDS.slice(0, 6)]) {
      const sea = newSea(home, 0);
      expect(plain(page(sea))).toContain(`|${seaWelcome(sea, false)}|`);
    }
  });

  it("do not tell him that everybody is asleep when it is a flight for fun", () => {
    shown.progress = GUEST_WORLDS.reduce((progress, world) => bringHome(progress, world), createProgress());
    const sea = newSea([], 0);
    expect(plain(page(sea))).toContain(`|${seaWelcome(sea, true)}|`);
    expect(seaWelcome(sea, true)).not.toBe(seaWelcome(sea, false));
  });
});

describe("what there is to press over the sea", () => {
  const WHEEL = ["Steer left", "Steer right", "Fly down", "Fly up", "Loop the loop"];

  it("is the plane's own pad on a touch screen, and with a keyboard a card of its keys", () => {
    expect(names(page(newSea([], 0), true))).toEqual(WHEEL);
    const keys = page(newSea([], 0));
    expect(names(keys)).toEqual([]);
    for (const what of ["Up", "Down", "Turn", "Loop", "Space"]) expect(plain(keys)).toContain(`|${what}|`);
  });

  it("stays where it is while something is shown, only paler, so that a thumb can stay on it", () => {
    const waking = until(besideIsland("forest"), ({ show }) => show?.kind === "waking");
    const joining = until(waking, ({ show }) => show?.kind === "joining");
    for (const sea of [waking, joining]) {
      expect(names(page(sea, true))).toEqual(WHEEL);
      expect(page(sea, true)).toMatch(/class="sea"[^>]*data-rests=""/);
    }
    expect(page(newSea([], 0), true)).not.toContain("data-rests");
    // As he looks back at the parade he can have her back at once, and what is said is over nobody.
    expect(page(newSea(GUEST_WORLDS, 0), true)).not.toContain("data-looks");
    const looks = page(until(besideIsland("city", GUEST_WORLDS.filter((world) => world !== "city")), ({ show }) => show?.kind === "parade"), true);
    expect(names(looks)).toEqual(WHEEL);
    expect(looks).toMatch(/class="sea"[^>]*data-looks=""/);
    expect(looks).not.toMatch(/data-rests|lead-arrow/);
  });

  it("is one big Hooray at the great cloud", () => {
    const round = until(newSea(GUEST_WORLDS, 0), ({ phase }) => phase === "round");
    for (const touch of [true, false]) {
      const html = page(round, touch);
      expect(names(html)).toEqual([touch ? "Hooray!" : "Hooray!Space"]);
      expect(html).not.toContain("drives");
      // It glows only when it is heard at once.
      expect(html).not.toContain("data-ready");
      expect(page({ ...round, now: round.now + 3 }, touch)).toMatch(/sea__hooray"[^>]*data-ready=""/);
      // How many are with him stays; the map, on which everything is ticked now, makes room.
      expect(called(html, "sea__count")).toBe("200 of 200 friends are with you");
      expect(html).not.toContain("sea__map");
    }
    // Nothing is left to do but to look on when it has opened its eyes, and nothing is in the way.
    const opening = page(until(round, ({ phase }) => phase === "opening"), true);
    expect(names(opening)).toEqual([]);
    expect(opening).not.toMatch(/sea__plate|sea__map|lead-arrow/);
  });

  it("has an arrow only while he is flying himself", () => {
    expect(page(newSea([], 0))).toContain("lead-arrow");
    expect(page(until(besideIsland("forest"), ({ show }) => show !== null))).not.toContain("lead-arrow");
    expect(page(until(newSea(GUEST_WORLDS, 0), ({ phase }) => phase === "round"))).not.toContain("lead-arrow");
  });

  it("is nothing when he is not over the sea", () => {
    expect(page(null)).toBe("");
  });
});

describe("the map", () => {
  const map = (islets: Partial<Record<WorldId, "awake" | "aboard">>, target: WorldId = "forest") => {
    const states = GUEST_WORLDS.map((world) => islets[world] ?? "asleep");
    return renderToStaticMarkup(createElement(SeaMap, { islets: states, awake: states.filter((state) => state !== "asleep").length, target }));
  };
  const placed = (html: string) => [...html.matchAll(/<g[^>]*data-islet="([a-z]+)"[^>]*data-state="([a-z]+)"[^>]*transform="translate\((-?[\d.]+) (-?[\d.]+)\)"/g)].map(([, world, state, x, z]) => ({ world, state, x: Number(x), z: Number(z) }));

  it("has every island where it lies, north up", () => {
    const islets = placed(map({}));
    expect(islets.map(({ world }) => world)).toEqual([...GUEST_WORLDS]);
    for (const { world, x, z } of islets) {
      const islet = isletOf(world as WorldId);
      expect(x).toBeCloseTo(islet.x, 0);
      expect(z).toBeCloseTo(islet.z, 0);
    }
  });

  it("shows a cloud over an island that is asleep, and the island in its own color once it is awake, with a tick when everybody is aboard", () => {
    const html = map({ forest: "aboard", snow: "awake" });
    expect(placed(html).filter(({ state }) => state === "asleep")).toHaveLength(16);
    expect(called(html, "sea__chart")).toBe("Map: 2 of 18 clouds are awake");
    const one = (world: string) => new RegExp(`data-islet="${world}".*?(?=data-islet|data-plane)`).exec(html)![0];
    expect(one("beach")).not.toContain(worldTone("beach"));
    expect(one("snow")).toContain(worldTone("snow"));
    expect(one("snow")).not.toContain("data-tick");
    expect(one("forest")).toContain(worldTone("forest"));
    expect(one("forest")).toContain("data-tick");
  });

  it("rings the one that the arrow points to, the great cloud in the middle too", () => {
    const ring = (html: string) => /data-ring=""[^>]*cx="(-?[\d.]+)" cy="(-?[\d.]+)"/.exec(html)!.slice(1).map(Number);
    expect(ring(map({}, "forest"))).toEqual([isletOf("forest").x, isletOf("forest").z].map((n) => Math.round(n)));
    expect(ring(map({}, "airfield"))).toEqual([0, 0]);
  });

  it("has room for all of them, the ring round the farthest one too, inside its round rim", () => {
    for (const world of GUEST_WORLDS) {
      const html = map({}, world);
      const [, left, top, wide, high] = /viewBox="(-?\d+) (-?\d+) (\d+) (\d+)"/.exec(html)!.map(Number);
      expect([left, top, high]).toEqual([-wide / 2, -wide / 2, wide]);
      const [, x, z, r] = /data-ring=""[^>]*cx="(-?[\d.]+)" cy="(-?[\d.]+)" r="(\d+)"/.exec(html)!.map(Number);
      const thick = Number(/data-ring=""[^>]*stroke-width="(\d+)"/.exec(html)![1]);
      expect(Math.hypot(x, z) + r + thick / 2, world).toBeLessThan(wide / 2);
      // And no bigger than it has to be: on a phone it is the size of a thumb.
      expect(wide / 2).toBeLessThan(320);
    }
  });

  it("has a tick that can be seen on every color: dark, with a light edge", () => {
    const html = map({ moon: "aboard" }, "forest");
    expect(html.match(/<path[^>]*d="M-16 2-4 14 17-12"[^>]*stroke="(#[0-9a-f]+)"/g)).toHaveLength(2);
  });

  it("turns the little plane the way she flies, and never lets her leave the map", () => {
    expect(onMap({ x: 0, z: 100, yaw: Math.PI })).toBe("translate(0.0 100.0) rotate(0.0)");
    expect(onMap({ x: 10, z: 0, yaw: 0 })).toBe("translate(10.0 0.0) rotate(180.0)");
    expect(onMap({ x: 0, z: 0, yaw: Math.PI / 2 })).toBe("translate(0.0 0.0) rotate(90.0)");
    const [, x, z] = /translate\((-?[\d.]+) (-?[\d.]+)\)/.exec(onMap({ x: 600, z: 800, yaw: 0 }))!.map(Number);
    expect(x / z).toBeCloseTo(0.75, 1);
    expect(Math.hypot(x, z)).toBeLessThan(270);
  });
});
