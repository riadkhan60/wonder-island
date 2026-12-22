import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { ActivityPress } from "@/game/logic/activities";
import { Icon } from "../kit/Icon";
import type { LeverButton, PlankButton } from "./actionPad";
import { LeverPad, leverHandlers, PlankButtons, type LeverKind } from "./LeverPad";

/** A lever as the game's view hands it over: ready to press and not lit, unless said otherwise. */
const lever = (press: ActivityPress, label: string, more: Partial<LeverButton> = {}): LeverButton => ({ press, label, icon: press, glow: false, ready: true, ...more });

/** The levers of the three machines, in the order the view lists them. */
const CRANE = [lever("left", "Swing left"), lever("right", "Swing right"), lever("down", "Lower")];
const SCALE = [lever("up", "Add a brick"), lever("down", "Take one off")];
const RAMP = [lever("up", "Higher"), lever("down", "Lower"), lever("go", "Let go")];

/** A machine's levers as text. */
const pad = (kind: LeverKind, levers: readonly LeverButton[]) => renderToStaticMarkup(createElement(LeverPad, { kind, levers }));

/** The names of the levers on each side of a pad, left side first, in the order they stand. */
function sides(html: string): string[][] {
  return html
    .split('class="levers__side')
    .slice(1)
    .map((side) => Array.from(side.matchAll(/aria-label="([^"]+)"/g), (found) => found[1]));
}

/** The whole of the button with this name, or nothing when no such button is drawn. */
function button(html: string, label: string): string {
  return new RegExp(`<button[^>]*aria-label="${label}"[^>]*>.*?</button>`).exec(html)?.[0] ?? "";
}

/** What is drawn on each lever, in the order they stand. */
const looks = (html: string) => Array.from(html.matchAll(/lever--([a-z]+)/g), (found) => found[1]);

describe("the levers of a machine game", () => {
  it("puts the crane's swing under the left thumb and Lower under the right", () => {
    expect(sides(pad("crane", CRANE))).toEqual([["Swing left", "Swing right"], ["Lower"]]);
  });

  it("stands both of the scale's levers on the right, under the truck they load, taking one off before adding one", () => {
    expect(sides(pad("scale", SCALE))).toEqual([[], ["Take one off", "Add a brick"]]);
  });

  it("puts the ramp's lower and higher on the left, and Let go on the right", () => {
    expect(sides(pad("ramp", RAMP))).toEqual([["Lower", "Higher"], ["Let go"]]);
  });

  it("draws arrows the way the crane and the ramp move, and a brick to take or to add on the scale", () => {
    expect(looks(pad("crane", CRANE))).toEqual(["left", "right", "down"]);
    expect(looks(pad("scale", SCALE))).toEqual(["take", "add"]);
    expect(looks(pad("ramp", RAMP))).toEqual(["down", "up", "go"]);
  });

  it("makes every lever a big round button with a picture and a name", () => {
    for (const [kind, levers] of [["crane", CRANE], ["scale", SCALE], ["ramp", RAMP]] as const) {
      const html = pad(kind, levers);
      for (const { label } of levers) {
        const drawn = button(html, label);
        expect(drawn, label).toContain("btn--xl btn--round lever");
        expect(drawn, label).toContain("<svg");
      }
      expect(html.match(/<button/g)?.length).toBe(levers.length);
    }
  });

  it("leaves out a lever the game does not list, and keeps the rest in their places", () => {
    expect(sides(pad("crane", [CRANE[2], CRANE[0]]))).toEqual([["Swing left"], ["Lower"]]);
  });

  it("lights the lever to press, and no other", () => {
    const html = pad("crane", [CRANE[0], { ...CRANE[1], glow: true }, CRANE[2]]);
    expect(button(html, "Swing right")).toContain("data-glow");
    expect(button(html, "Swing left")).not.toContain("data-glow");
    expect(button(html, "Lower")).not.toContain("data-glow");
  });

  it("keeps a resting lever on the screen under its name, marked as resting and still there for the keyboard", () => {
    const html = pad("ramp", [RAMP[0], RAMP[1], { ...RAMP[2], ready: false }]);
    expect(button(html, "Let go")).toContain('aria-disabled="true"');
    expect(button(html, "Let go")).not.toMatch(/\sdisabled(=|\s|>)/);
    expect(button(html, "Higher")).not.toContain("aria-disabled");
  });

  it("has its own picture for a brick to add, a brick to take and a scoop of sand", () => {
    const drawn = (["brickAdd", "brickTake", "scoop", "next"] as const).map((name) => renderToStaticMarkup(createElement(Icon, { name })));
    expect(new Set(drawn).size).toBe(4);
    for (const svg of drawn) expect(svg).toMatch(/<(path|rect|circle)/);
  });
});

describe("a press of a lever", () => {
  /** A finger going down on a button, as the browser tells of it. */
  const finger = (more: { pointerType?: string; button?: number } = {}) => ({
    pointerType: "touch",
    button: 0,
    preventDefault: vi.fn(),
    currentTarget: { setAttribute: vi.fn(), removeAttribute: vi.fn() },
    ...more,
  });

  it("is sent the moment a finger goes down, and the button sinks under it", () => {
    const send = vi.fn();
    const down = finger();
    leverHandlers(CRANE[2], send).onPointerDown(down);
    expect(send.mock.calls).toEqual([["down"]]);
    // No focus ring, text selection or second press from the tap that follows.
    expect(down.preventDefault).toHaveBeenCalled();
    expect(down.currentTarget.setAttribute).toHaveBeenCalledWith("data-pressed", "");
  });

  it("comes back up when the finger lifts or slides away", () => {
    const handlers = leverHandlers(CRANE[2], vi.fn());
    for (const lift of [handlers.onPointerUp, handlers.onPointerCancel, handlers.onPointerLeave]) {
      const up = finger();
      lift(up);
      expect(up.currentTarget.removeAttribute).toHaveBeenCalledWith("data-pressed");
    }
  });

  it("is sent by the mouse's main button and by no other", () => {
    const send = vi.fn();
    const handlers = leverHandlers(RAMP[2], send);
    handlers.onPointerDown(finger({ pointerType: "mouse", button: 2 }));
    expect(send).not.toHaveBeenCalled();
    handlers.onPointerDown(finger({ pointerType: "mouse", button: 0 }));
    expect(send.mock.calls).toEqual([["go"]]);
  });

  it("is sent by the keyboard, and not a second time by the click that follows a finger", () => {
    const send = vi.fn();
    const handlers = leverHandlers(SCALE[0], send);
    handlers.onClick({ detail: 1 });
    expect(send).not.toHaveBeenCalled();
    handlers.onClick({ detail: 0 });
    expect(send.mock.calls).toEqual([["up"]]);
  });

  it("is not sent while the machine is busy, and the resting button does not sink", () => {
    const send = vi.fn();
    const handlers = leverHandlers({ ...CRANE[0], ready: false }, send);
    const down = finger();
    handlers.onPointerDown(down);
    handlers.onClick({ detail: 0 });
    expect(send).not.toHaveBeenCalled();
    expect(down.currentTarget.setAttribute).not.toHaveBeenCalled();
    // Still no long-press menu or stray focus from a thumb on it.
    expect(down.preventDefault).toHaveBeenCalled();
  });

  it("opens no long-press menu under a thumb", () => {
    const event = { preventDefault: vi.fn() };
    leverHandlers(CRANE[0], vi.fn()).onContextMenu(event);
    expect(event.preventDefault).toHaveBeenCalled();
  });
});

/** A plank on offer: plain, ready and without its number, unless said otherwise. */
const plank = (length: number, more: Partial<PlankButton> = {}): PlankButton => ({ length, numbered: false, look: "plain", ready: true, ...more });

/** Hazel's planks as text. */
const offered = (planks: readonly PlankButton[]) => renderToStaticMarkup(createElement(PlankButtons, { planks }));

/** Each plank's button, in the order they lie. */
const each = (html: string) => html.match(/<button.*?<\/button>/g) ?? [];

describe("Hazel's planks", () => {
  it("draws each plank as long as it is, a step for every step", () => {
    const steps = each(offered([plank(3), plank(5), plank(2)])).map((drawn) => drawn.match(/plank__step/g)?.length);
    expect(steps).toEqual([3, 5, 2]);
  });

  it("draws them all to one scale, set by the longest on offer, so the longer plank is the longer picture", () => {
    expect(offered([plank(3), plank(5), plank(2)])).toContain("--plank-most:5");
    expect(offered([plank(9), plank(7), plank(8)])).toContain("--plank-most:9");
  });

  it("writes the number on a plank only where the planks are numbered", () => {
    const numbered = each(offered([plank(2, { numbered: true }), plank(4, { numbered: true }), plank(3, { numbered: true })]));
    expect(numbered.map((drawn) => /plank__count[^>]*>(\d+)</.exec(drawn)?.[1])).toEqual(["2", "4", "3"]);
    const plain = offered([plank(5), plank(7), plank(6)]);
    expect(plain).not.toContain("plank__count");
    expect(plain).not.toMatch(/>\d+</);
  });

  it("names every plank by its length for a screen reader, numbered or not", () => {
    const html = offered([plank(1), plank(3, { numbered: true }), plank(2)]);
    expect(each(html).map((drawn) => /aria-label="([^"]+)"/.exec(drawn)?.[1])).toEqual(["A plank 1 step long", "A plank 3 steps long", "A plank 2 steps long"]);
  });

  it("sets a plank that did not fit aside, and lights the one that fits when the game lights it", () => {
    const [tried, lit, other] = each(offered([plank(4, { look: "tried", ready: false }), plank(5, { look: "glow" }), plank(6)]));
    expect(tried).toMatch(/\sdisabled=""/);
    expect(tried).toContain('data-look="tried"');
    expect(lit).toContain("data-hint");
    expect(lit).not.toMatch(/\sdisabled=""/);
    expect(other).not.toContain("data-hint");
    expect(other).toContain('data-look="plain"');
  });

  it("offers them as one group with a name", () => {
    expect(offered([plank(2), plank(3), plank(4)])).toMatch(/<div class="planks" role="group" aria-label="Planks"/);
  });
});
