import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { input } from "@/game/input/input";
import { hoverFor } from "@/game/logic/actionInput";
import { SPARK_THINGS } from "@/game/logic/brightSparks";
import type { CityGame } from "@/game/logic/cityGames";
import { GEAR_TEETH } from "@/game/logic/gearTrain";
import { SORT_FEATURES, type SortRule } from "@/game/logic/sortMachine";
import { gameEvents } from "@/game/state/events";
import { useGameStore } from "@/game/state/gameStore";
import type { CityGameId } from "@/game/world/types";
import { byTouch, playCity, readyCity, STANDING } from "@/test/cityGames";
import { rulesAt, styleRules } from "@/test/styles";
import { ButtonPicture } from "../art/cityButtonArt";
import { act, CityButtons, holdHandlers, HoverPad, PEDALS, pressHandlers, type HoverPedal } from "./CityPads";
import { cityPad, type CityPad, type CityPicture } from "./cityPad";
import { push } from "./Steering";

const shown = vi.hoisted(() => ({ touch: false }));
vi.mock("../hooks/useTouchMode", () => ({ useTouchMode: () => shown.touch }));

/** A game that has just asked, with some of its state changed. */
function game(id: CityGameId, round = 1, change: object = {}): CityGame {
  const begun = readyCity(id, round, 7);
  return { ...begun, state: { ...begun.state, ...change } } as CityGame;
}
const drawn = (pad: CityPad, touch = true) => {
  shown.touch = touch;
  return renderToStaticMarkup(createElement(CityButtons, { pad }));
};
/** The tags of all buttons, in the order they stand. */
const tags = (html: string) => html.match(/<button[^>]*>/g) ?? [];
const named = (tag: string) => (/aria-label="([^"]*)"/.exec(tag)?.[1] ?? "").replace(/&#x27;/g, "'");
const all = (pad: CityPad) => [...(pad.row?.cards ?? []), ...pad.picks, pad.go].flatMap((button) => (button ? [button] : []));

afterEach(() => {
  vi.restoreAllMocks();
  for (const what of ["left", "right", "up", "back", "rise"] as const) push(what, false);
});

describe("the drawn buttons of the city's games", () => {
  it("are all there, plain ones that answer as a finger lands, each called by its name", () => {
    for (const id of STANDING) {
      for (const round of [1, 2, 3]) {
        const pad = cityPad(game(id, round))!;
        const found = tags(drawn(pad));
        expect(found.map(named), `${id} ${round}`).toEqual(all(pad).map(({ label }) => label));
        for (const tag of found) expect(tag).toMatch(/type="button"/);
      }
    }
  });

  it("keep their places while they rest, so that a finger on one is felt to lift and the keyboard does not lose its way", () => {
    for (const id of STANDING) {
      const html = drawn(cityPad(game(id, 1, { phase: "rest" }))!);
      const found = tags(html);
      expect(found.length, id).toBeGreaterThan(0);
      for (const tag of found) {
        expect(tag).toMatch(/aria-disabled="true"/);
        expect(tag).not.toMatch(/\sdisabled/);
      }
      for (const tag of tags(drawn(cityPad(game(id))!))) expect(tag).not.toMatch(/aria-disabled/);
    }
  });

  it("light the one that helps, and none before", () => {
    for (const id of STANDING) {
      for (const round of [1, 2, 3]) {
        const lit = (g: CityGame) => tags(drawn(cityPad(g)!)).filter((tag) => /data-hint/.test(tag)).map(named);
        expect(lit(game(id, round))).toEqual([]);
        const helped = game(id, round, { lit: true });
        expect(lit(helped)).toEqual(all(cityPad(helped)!).filter(({ glow }) => glow).map(({ label }) => label));
      }
    }
  });

  it("say which key presses them where there is a keyboard, and show what the keys have picked out only there", () => {
    const pad = cityPad(game("sifting", 3))!;
    const [keys, fingers] = [drawn(pad, false), drawn(pad, true)];
    expect(keys).toMatch(/<kbd[^>]*>Space<\/kbd>/);
    expect(keys.match(/data-picked/g)).toHaveLength(1);
    expect(fingers).not.toMatch(/<kbd|data-picked/);
    expect(drawn(cityPad(game("sifting", 1))!, false).match(/<kbd[^>]*>(←|→)<\/kbd>/g)).toHaveLength(2);
  });

  it("have a place for every card there is room for, the next one marked, and say how often the row is done", () => {
    const g = game("coding", 2);
    if (g.id !== "coding") throw new Error("not the yard");
    const { slots } = g.state.board;
    const places = (html: string) => html.match(/city-pad__place/g) ?? [];
    const empty = drawn(cityPad(g)!);
    expect(places(empty)).toHaveLength(slots);
    expect(empty.match(/data-next/g)).toHaveLength(1);
    expect(empty).toContain("×3");
    const full = drawn(cityPad({ ...g, state: { ...g.state, row: Array(slots).fill("forward") } })!);
    expect(places(full)).toHaveLength(slots);
    expect(full).not.toMatch(/data-next/);
    expect(drawn(cityPad(game("coding", 1))!)).not.toContain("×");
    // Which time over it is, by as many marks.
    const third = drawn({ ...cityPad(g)!, row: { ...cityPad(g)!.row!, pass: 3 } });
    expect(third.match(/data-done/g)).toHaveLength(3);
    expect(empty).not.toMatch(/data-done/);
  });

  it("say by a sign, and not by its colour alone, whether a thing lets a spark through", () => {
    const g = game("wiring", 2);
    if (g.id !== "wiring") throw new Error("not the board");
    const html = drawn(cityPad({ ...g, state: { ...g.state, known: g.state.board.things.map((_, i) => (i === 0 ? true : i === 1 ? false : null)) } })!);
    expect(html.match(/data-lets="yes"/g)).toHaveLength(1);
    expect(html.match(/data-lets="no"/g)).toHaveLength(1);
    const marks = Array.from(html.matchAll(/<span class="city-btn__lets[^>]*>([\s\S]*?)<\/span>/g), ([, inside]) => inside);
    expect(new Set(marks).size).toBe(2);
  });

  it("keep pressed what is pressed, and set aside what was not it", () => {
    const g = game("sifting", 3);
    if (g.id !== "sifting") throw new Error("not the machine");
    const html = drawn(cityPad({ ...g, state: { ...g.state, phase: "run", card: 1, out: [true, false, false] } })!);
    const found = tags(html);
    expect(found.map((tag) => /data-down/.test(tag))).toEqual([false, true, false, false]);
    expect(found.map((tag) => /data-out/.test(tag))).toEqual([true, false, false, false]);
  });
});

describe("a finger on one of them", () => {
  const finger = (more: object = {}) => ({ pointerType: "touch", button: 0, preventDefault: vi.fn(), currentTarget: { setAttribute: vi.fn(), removeAttribute: vi.fn() }, ...more });

  it("counts as it lands, once", () => {
    const send = vi.fn();
    const hands = pressHandlers({ ready: true }, send);
    hands.onPointerDown(finger());
    expect(send).toHaveBeenCalledTimes(1);
    // The click that comes after it is the same press; and the mouse's other button is none.
    hands.onClick({ detail: 1 });
    hands.onPointerDown(finger({ pointerType: "mouse", button: 2 }));
    expect(send).toHaveBeenCalledTimes(1);
    // The keyboard's own click is a press.
    hands.onClick({ detail: 0 });
    expect(send).toHaveBeenCalledTimes(2);
  });

  it("is answered softly by one that rests, which gives a little and does nothing", () => {
    const taps = vi.fn();
    const stop = gameEvents.on("ui-tap", taps);
    const send = vi.fn();
    const hands = pressHandlers({ ready: false }, send);
    const landing = finger();
    hands.onPointerDown(landing);
    expect(landing.currentTarget.setAttribute).toHaveBeenCalledWith("data-pressed", "");
    expect([send.mock.calls.length, taps.mock.calls.length]).toEqual([0, 1]);
    // One that does something has the game's own sound for it, and no tap on top.
    pressHandlers({ ready: true }, send).onPointerDown(finger());
    expect([send.mock.calls.length, taps.mock.calls.length]).toEqual([1, 1]);
    stop();
  });

  it("on a button that turns something for as long as it is held is answered softly too while that rests, and holds it all the same", () => {
    const taps = vi.fn();
    const stop = gameEvents.on("ui-tap", taps);
    const hold = { onPointerDown: vi.fn(), onPointerUp: vi.fn() };
    const [resting, ready] = [false, true].map((is) => holdHandlers({ ready: is }, hold));
    const landing = finger();
    resting.onPointerDown(landing as never);
    expect(hold.onPointerDown).toHaveBeenCalledWith(landing);
    expect(taps).toHaveBeenCalledTimes(1);
    ready.onPointerDown(finger() as never);
    expect(hold.onPointerDown).toHaveBeenCalledTimes(2);
    expect(taps).toHaveBeenCalledTimes(1);
    // The mouse's other button is no press here either.
    resting.onPointerDown(finger({ pointerType: "mouse", button: 2 }) as never);
    expect(taps).toHaveBeenCalledTimes(1);
    expect(resting.onPointerUp).toBe(hold.onPointerUp);
    stop();
  });

  it("gives the answer, touches the place or presses the button that it stands for", () => {
    const state = useGameStore.getState();
    const calls = { answer: vi.spyOn(state, "answerActivity"), tap: vi.spyOn(state, "tapActivity"), press: vi.spyOn(state, "pressActivity") };
    act({ answer: 16 });
    expect(calls.answer).toHaveBeenCalledWith(16);
    act({ tap: 2 });
    expect(calls.tap).toHaveBeenCalledWith(2);
    act({ press: "go" });
    expect(calls.press).toHaveBeenCalledWith("go");
    expect([calls.answer, calls.tap, calls.press].map((call) => call.mock.calls.length)).toEqual([1, 1, 1]);
  });
});

describe("the pictures on the buttons", () => {
  const picture = (of: CityPicture) => renderToStaticMarkup(createElement(ButtonPicture, { of }));
  const rules: SortRule[] = [...SORT_FEATURES.flatMap((is) => [[{ is, not: false }], [{ is, not: true }]]), [{ is: "round", not: false }, { is: "striped", not: false }], [{ is: "striped", not: false }, { is: "bow", not: true }]];

  it("are all different, and there is one for everything a button can show", () => {
    const every: CityPicture[] = [
      ...(["forward", "left", "right", "until"] as const).map((card) => ({ of: "order", card }) as const),
      ...[1, 3].flatMap((round) => GEAR_TEETH[round as 1 | 3].map((teeth) => ({ of: "gear", teeth, most: Math.max(...GEAR_TEETH[round as 1 | 3]) }) as const)),
      { of: "way", way: 1 },
      { of: "way", way: -1 },
      ...SPARK_THINGS.map((thing) => ({ of: "thing", thing }) as const),
      ...rules.map((rule) => ({ of: "rule", rule }) as const),
      { of: "arrow", to: "left" },
      ...(["others", "go", "handle", "switch", "mirror", "lever"] as const).map((of) => ({ of }) as const),
    ];
    const seen = new Map<string, CityPicture>();
    for (const one of every) {
      const html = picture(one);
      expect(html).toMatch(/^<svg[^>]*aria-hidden="true"/);
      expect(html, JSON.stringify(one)).not.toMatch(/NaN|undefined/);
      expect(seen.get(html), JSON.stringify(one)).toBeUndefined();
      seen.set(html, one);
    }
  });

  it("show every tooth of a gear, and the bigger gear bigger", () => {
    for (const round of [1, 3] as const) {
      const sizes = GEAR_TEETH[round].map((teeth) => {
        const html = picture({ of: "gear", teeth, most: Math.max(...GEAR_TEETH[round]) });
        const [, edge] = /d="M([^"]*)Z"/.exec(html)!;
        const corners = edge.split("L").map((point) => point.trim().split(" ").map(Number));
        // Four corners to a tooth.
        expect(corners).toHaveLength(teeth * 4);
        expect(html).toContain(`>${teeth}</text>`);
        return Math.max(...corners.map(([x, y]) => Math.hypot(x, y)));
      });
      expect(sizes[1]).toBeGreaterThan(sizes[0] * 1.1);
      expect(sizes[2]).toBeGreaterThan(sizes[1] * 1.08);
      // It stays on its page.
      expect(sizes[2]).toBeLessThan(24);
    }
  });
});

describe("the racer's pad", () => {
  const pad = (glow?: "hop" | "go" | "back", kept?: boolean) => renderToStaticMarkup(createElement(HoverPad, { glow, kept }));

  it("has the wheel, Back and Go, and Hop, with the very words that Jett uses", () => {
    const html = pad();
    expect(tags(html)).toHaveLength(5);
    expect(tags(html).slice(0, 2).map(named)).toEqual(["Steer left", "Steer right"]);
    const words = Array.from(html.matchAll(/pedal__word">([^<]+)</g), ([, word]) => word);
    expect(words).toEqual(["Back", "Go", "Hop"]);
  });

  it("has Hop over the arrows, where Domino's Jump is, and not over the racer or the pedals", () => {
    for (const [wide, high] of [[390, 664], [844, 390], [1280, 720]]) {
      const hop = rulesAt(styleRules("city.css"), wide, high)['.drives[data-kind="hover"] .btn.hover-hop'];
      const jump = rulesAt(styleRules("castle.css"), wide, high)[".btn.reins__jump"];
      expect(hop["inset-inline"]).toBe(`${jump["inset-inline-start"]} auto`);
      expect(hop["inset-block-end"]).toBe(jump["inset-block-end"]);
    }
  });

  it("lights the one it is told to, and no other", () => {
    const lit = (glow?: "hop" | "go" | "back") => pad(glow).split("<button").slice(1).filter((button) => /data-glow/.test(button)).map((button) => /pedal__word">([^<]+)</.exec(button)?.[1]);
    expect(lit()).toEqual([]);
    expect(lit("hop")).toEqual(["Hop"]);
    expect(lit("go")).toEqual(["Go"]);
    expect(lit("back")).toEqual(["Back"]);
  });

  it("keeps Hop pressed in while a press of it is kept for the canal, whatever else is lit", () => {
    const down = (html: string) => html.split("<button").slice(1).filter((button) => /data-kept/.test(button)).map((button) => /pedal__word">([^<]+)</.exec(button)?.[1]);
    expect(down(pad())).toEqual([]);
    expect(down(pad("hop"))).toEqual([]);
    expect(down(pad(undefined, true))).toEqual(["Hop"]);
    expect(down(pad("go", true))).toEqual(["Hop"]);
  });

  it("drives the racer as the keys do: Go and Back on the stick, and Hop on the jump key's hold", () => {
    const now = () => hoverFor(input.keys, input.stick, input.jumpHeld);
    const still = now();
    /** What the racer is told while a thumb is on a pedal. */
    const under = (pedal: HoverPedal) => {
      push(PEDALS[pedal].push, true);
      const told = now();
      push(PEDALS[pedal].push, false);
      expect(now(), pedal).toEqual(still);
      return told;
    };
    expect(under("go")).toMatchObject({ throttle: 1, brake: 0, hop: false });
    expect(under("back")).toMatchObject({ throttle: 0, brake: 1, hop: false });
    expect(under("hop")).toEqual({ ...still, hop: true });
  });
});

describe("a round played on the drawn buttons", () => {
  it("shows a new picture whenever something changes on them, and the same one while nothing does", () => {
    for (const id of STANDING) {
      let now = game(id);
      const seen = new Set<string>();
      for (let i = 0; i < 200; i++) {
        now = playCity(now, 0.2, byTouch).game;
        seen.add(drawn(cityPad(now)!));
      }
      expect(seen.size, id).toBeGreaterThan(1);
    }
  });
});
