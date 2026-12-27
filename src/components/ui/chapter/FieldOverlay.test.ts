/** The screen in Friendship Field as it stands on the page: the four calls, the little map, the name plate, the words, and the button for the next picture. */
import { createElement, isValidElement, type ReactElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { passenger } from "@/game/chapter/cast";
import type { Chapter } from "@/game/chapter/chapter";
import { newField, type FieldState } from "@/game/chapter/field";
import { fieldWelcome } from "@/game/chapter/words";
import type { SpareKey } from "@/game/input/input";
import { getWorld } from "@/game/world/worlds";
import { Icon } from "../kit/Icon";
import { Calls, FieldOverlay } from "./FieldOverlay";
import { pressInField } from "./fieldKeys";
import { CALLS, callLook, fieldView } from "./fieldView";
import { Portrait } from "./Portrait";

const shown = vi.hoisted(() => ({ game: {} as Record<string, unknown>, touch: false, told: [] as string[] }));

vi.mock("@/game/state/gameStore", async (importOriginal) => {
  const real = await importOriginal<typeof import("@/game/state/gameStore")>();
  type State = ReturnType<typeof real.useGameStore.getInitialState>;
  const heard = Object.fromEntries((["callEverybody", "lookFromAbove", "sowAgain"] as const).map((what) => [what, (...to: unknown[]) => void shown.told.push([what, ...to].join(" "))]));
  const getState = () => ({ ...real.useGameStore.getInitialState(), phase: "playing", ...heard, ...shown.game }) as State;
  return { ...real, useGameStore: Object.assign(<T>(pick: (state: State) => T): T => pick(getState()), real.useGameStore, { getState }) };
});
vi.mock("../hooks/useTouchMode", () => ({ useTouchMode: () => shown.touch }));

beforeEach(() => {
  Object.assign(shown, { game: {}, touch: false, told: [] });
});

const TOGETHER_NOW: FieldState = { ...newField(0, 0, false), stage: "together", now: 40, since: 6 };
const page = (field: Partial<FieldState> | null, game: Record<string, unknown> = {}): string => {
  shown.game = { ...game, chapter: field && ({ stage: "field", field: { ...TOGETHER_NOW, ...field } } satisfies Chapter) };
  return renderToStaticMarkup(createElement(FieldOverlay));
};
const plain = (html: string) => html.replace(/<\/?bdi[^>]*>/g, "").replace(/<[^>]*>/g, "|").replace(/\|+/g, "|").replace(/&#x27;/g, "'");
const buttons = (html: string) => html.match(/<button[^>]*>.*?<\/button>/g) ?? [];
const names = (html: string) => buttons(html).map((button) => /aria-label="([^"]*)"/.exec(button)![1]);

/** Everything in a tree that has been drawn, down to the plain elements. */
function parts(node: ReactNode): ReactElement<Record<string, unknown>>[] {
  if (Array.isArray(node)) return node.flatMap(parts);
  if (!isValidElement<Record<string, unknown>>(node)) return [];
  return [node, ...parts(node.props.children as ReactNode)];
}

describe("the four calls in the field", () => {
  it("are four buttons with a picture and a word each, together under one name", () => {
    const html = page({});
    const group = /<div class="field__calls"[^>]*>.*?<\/div>/.exec(html)![0];
    expect(group).toMatch(/role="group" aria-label="[^"]+"/);
    expect(buttons(group)).toHaveLength(4);
    CALLS.forEach((name, i) => {
      const { icon, word, label } = callLook(name, fieldView(TOGETHER_NOW));
      const button = buttons(group)[i];
      expect(button, name).toContain(renderToStaticMarkup(createElement(Icon, { name: icon })));
      expect(plain(button), name).toContain(`|${word}|`);
      expect(names(group)[i], name).toBe(label);
    });
  });

  it("have the numbers of their keys on them, but not where there are no keys", () => {
    const keys = (html: string) => [...html.matchAll(/<kbd[^>]*>([^<]*)<\/kbd>/g)].map(([, key]) => key);
    expect(keys(page({}))).toEqual(["M", "1", "2", "3", "4"]);
    expect(keys(page({ painted: { at: 20, x: 0, z: 0 } }))).toEqual(["M", "1", "2", "3", "4", "N"]);
    shown.touch = true;
    expect(keys(page({ painted: { at: 20, x: 0, z: 0 } }))).toEqual([]);
  });

  it("call everybody, each for its own thing", () => {
    page({});
    const pressed = parts(Calls({ view: fieldView(TOGETHER_NOW), touch: true })).flatMap(({ props }) => (props.onClick ? [props.onClick as () => void] : []));
    // Drawn one level down: each of them is a button of its own.
    expect(pressed).toHaveLength(4);
    pressed.forEach((press) => press());
    expect(shown.told).toEqual(CALLS.map((name) => `callEverybody ${name}`));
  });

  it("do the same by their keys, and so do the map and the button for the next picture", () => {
    const keys = [1, 2, 3, 4, "map", "new"] as const satisfies readonly SpareKey[];
    page({ painted: { at: 20, x: 0, z: 0 } });
    keys.forEach(pressInField);
    expect(shown.told).toEqual([...CALLS.map((name) => `callEverybody ${name}`), "lookFromAbove", "sowAgain"]);
    // A key does nothing for which there is no button to be seen, and none of them does anything elsewhere.
    page({});
    pressInField("new");
    page(null);
    keys.forEach(pressInField);
    expect(shown.told).toHaveLength(6);
  });

  it("the one for the line stays pressed as long as they stand in it, for it is pressed again to end that", () => {
    const line = (html: string) => buttons(html).find((button) => plain(button).includes("|Line|"))!;
    expect(line(page({}))).toContain('aria-pressed="false"');
    const pressed = line(page({ call: { kind: "line", at: 38, yaw: 0 } }));
    expect(pressed).toContain('aria-pressed="true"');
    expect(pressed).toMatch(/data-pressed=""/);
    // The others are pressed once and that is that.
    expect(page({}).match(/aria-pressed/g)).toHaveLength(1);
  });

  it("the one that waits for him to stand still stays down until it begins", () => {
    const down = (html: string) => buttons(html).filter((button) => button.includes("data-pressed")).map((button) => plain(button).split("|").find((word) => /^[A-Z][a-z]+$/.test(word)));
    expect(down(page({}))).toEqual([]);
    for (const [call, word] of [["shape", "Heart"], ["hug", "Hug"]] as const) {
      const html = page({ waits: { call, at: 39, told: false } });
      expect(down(html)).toEqual([word]);
      // It is no switch: another press changes nothing.
      expect(html.match(/aria-pressed/g)).toHaveLength(1);
    }
    expect(down(page({ waits: { call: "hug", at: 39, told: true }, call: { kind: "line", at: 30, yaw: 0 } }))).toEqual(["Line", "Hug"]);
  });

  it("are gone while he comes, while the field is looked at from above, and while a card is open", () => {
    expect(page({})).toContain("field__calls");
    for (const stage of ["arrival", "rises", "looks", "lands"] as const) expect(page({ stage }), stage).not.toContain("<button");
    expect(page({}, { panel: "worlds" })).not.toContain("<button");
    expect(page({}, { phase: "paused" })).not.toContain("<button");
  });
});

describe("the little map in the corner", () => {
  it("is a button that shows the field from above, with Milo on it", () => {
    const [map] = buttons(page({}));
    expect(map).toMatch(/class="field__map[^"]*"/);
    expect(map).toMatch(/aria-label="[^"]*from above[^"]*"/i);
    expect(map).toMatch(/<canvas[^>]*aria-hidden="true"/);
    expect(map).toContain("field__milo");
  });
});

describe("the button for the next picture", () => {
  it("comes when this one is done, away from the calls, and says what it does", () => {
    expect(page({})).not.toContain("field__again");
    const html = page({ painted: { at: 20, x: 0, z: 0 } });
    const again = buttons(html).find((button) => button.includes("field__again"))!;
    expect(/aria-label="([^"]*)"/.exec(again)![1]).toMatch(/new picture/i);
    expect(plain(again)).toContain("|New|");
    expect(/<div class="field__calls".*?<\/div>/.exec(html)![0]).not.toContain("field__again");
  });
});

describe("the name plate in the field", () => {
  it("is the one of the party", () => {
    const who = passenger("olive");
    const html = page({ near: "olive" });
    expect(plain(html)).toContain(`|Olive|from ${getWorld(who.world).name}|`);
    expect(html).toContain(renderToStaticMarkup(createElement(Portrait, { who })));
    expect(page({ near: null })).not.toContain("gala__plate");
    for (const near of [null, "olive"]) expect(page({ near })).toMatch(/<div class="field__name" aria-live="polite">/);
  });
});

describe("the words in the field", () => {
  it("begin with a welcome, and with another one for whoever they have followed before", () => {
    expect(plain(page({ stage: "arrival" }))).toContain(`|${fieldWelcome(false)}|`);
    expect(plain(page({ stage: "arrival", followed: true }))).toContain(`|${fieldWelcome(true)}|`);
  });

  it("have a corner of their own while the field is looked at from above", () => {
    expect(page({})).not.toContain("data-above");
    expect(page({ stage: "looks" })).toMatch(/<div class="field" data-above=""/);
  });
});

describe("the room for what everybody makes", () => {
  it("is kept free on the screen all the time, so that nothing jumps when the field is looked at from above or a card opens", () => {
    const shapes: Partial<FieldState>[] = [{}, { stage: "arrival" }, { stage: "rises" }, { stage: "looks" }, { stage: "lands" }];
    for (const field of shapes) expect(page(field), field.stage).toMatch(/<div class="field__room" aria-hidden="true"><\/div>/);
    expect(page({}, { panel: "worlds" })).toContain("field__room");
  });
});

it("is nothing when he is somewhere else", () => {
  expect(page(null)).toBe("");
});
