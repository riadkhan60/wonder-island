/** The buttons of Lantern Fair's games as they stand on the page, and what a finger, a mouse and a key do with them. */
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { startActivity, type ActivityGame } from "@/game/logic/activities";
import { gameEvents } from "@/game/state/events";
import { useGameStore } from "@/game/state/gameStore";
import { FairButtons, fairHandlers } from "./FairButtons";
import { fairPad, type FairDoes } from "./funfairPad";

type Standing = "coasting" | "putting" | "tossing" | "wheeling" | "tiling";
const touching = vi.hoisted(() => ({ now: false }));
vi.mock("../hooks/useTouchMode", () => ({ useTouchMode: () => touching.now }));

/** The buttons of a game as text, some way into it. */
function buttons(id: Standing, round: number, changes: object = {}): string {
  const game = startActivity(id, round, 3, 0);
  return renderToStaticMarkup(createElement(FairButtons, { pad: fairPad({ ...game, state: { ...game.state, said: true, ...changes } } as ActivityGame)! }));
}
/** Every button's opening tag. */
const tags = (html: string) => html.match(/<button[^>]*>/g) ?? [];

afterEach(() => {
  touching.now = false;
  vi.restoreAllMocks();
});

describe("the buttons of the fair's games on the page", () => {
  it("are all plain buttons with a name, marked with what they do", () => {
    const marks = (id: Standing, round: number, changes?: object) => tags(buttons(id, round, changes)).map((tag) => /data-(press|tap|answer)="[^"]*"/.exec(tag)?.[0]);
    expect(marks("coasting", 1)).toEqual(['data-tap="0"']);
    expect(marks("coasting", 3)).toEqual(['data-press="down"', 'data-press="up"', 'data-tap="0"']);
    expect(marks("putting", 1)).toEqual(['data-press="left"', 'data-press="right"', 'data-press="down"', 'data-press="up"', 'data-press="go"']);
    expect(marks("tossing", 1)).toEqual(['data-press="down"', 'data-tap="0"', 'data-tap="1"', 'data-tap="2"', 'data-tap="3"']);
    expect(marks("wheeling", 3)).toEqual(['data-answer="0"', 'data-answer="1"', 'data-answer="2"', 'data-answer="3"']);
    expect(marks("tiling", 1).slice(-1)).toEqual(['data-press="turn"']);
    for (const id of ["coasting", "putting", "tossing", "wheeling", "tiling"] as const) {
      for (const tag of tags(buttons(id, 3))) {
        expect(tag, id).toContain('type="button"');
        expect(tag, id).toMatch(/aria-label="[A-Z0-9][^"]*"/);
        // A button is there all the while: the keyboard keeps its place on it, and a finger still on it is felt to lift.
        expect(tag, id).not.toMatch(/\sdisabled=""/);
      }
    }
  });

  it("light up the one to press, mark the one picked and the tile in hand, and say when they rest", () => {
    expect(tags(buttons("putting", 1)).join()).not.toContain("data-hint");
    expect(tags(buttons("wheeling", 1, { lit: true })).filter((tag) => tag.includes('data-hint=""'))).toHaveLength(1);
    expect(tags(buttons("wheeling", 2, { pick: 2 })).map((tag) => tag.includes('data-picked=""'))).toEqual([false, false, true]);
    expect(tags(buttons("putting", 1)).join()).not.toContain("aria-disabled");
    for (const tag of tags(buttons("putting", 1, { phase: "rest" }))) expect(tag).toContain('aria-disabled="true"');
  });

  it("say which key does the same where there is a keyboard, and not on a touch screen", () => {
    expect(buttons("putting", 1)).toMatch(/class="kbd[^>]*>Space</);
    touching.now = true;
    expect(buttons("putting", 1)).not.toContain("kbd");
  });

  it("have the sum of the hoops beside them for all to hear, and the way it was made before", () => {
    const html = buttons("tossing", 3, { total: 12, over: [5, 2], before: [5, 5, 2] });
    expect(html).toMatch(/<output[^>]*>[^<]*5 \+ 2 = 7</);
    expect(html).toContain("5 + 5 + 2 = 12");
    expect(buttons("tossing", 1)).not.toContain("First");
  });

  it("have the turn that is asked about drawn beside the faces, with its name for a screen reader", () => {
    expect(buttons("wheeling", 3)).toMatch(/role="img" aria-label="(a|half|three|all|right)[^"]*"/i);
    expect(buttons("wheeling", 1)).not.toContain('role="img"');
  });
});

describe("a press", () => {
  const landed = () => ({ pointerType: "touch", button: 0, preventDefault: vi.fn(), currentTarget: { setAttribute: vi.fn(), removeAttribute: vi.fn() } });
  /** Everything the game or the ear is given while something is done. */
  function heard(does: FairDoes, ready: boolean, go: (on: ReturnType<typeof fairHandlers>) => void) {
    const store = useGameStore.getState();
    const got: string[] = [];
    vi.spyOn(store, "pressActivity").mockImplementation((press) => void got.push(`press ${press}`));
    vi.spyOn(store, "tapActivity").mockImplementation((place) => void got.push(`tap ${place}`));
    vi.spyOn(store, "answerActivity").mockImplementation((answer) => void got.push(`answer ${answer}`));
    const stop = gameEvents.on("ui-tap", () => void got.push("soft tap"));
    go(fairHandlers({ does, ready }));
    stop();
    vi.restoreAllMocks();
    return got;
  }

  it("counts as the finger lands, once, wherever it slides after that", () => {
    for (const [does, what] of [[{ press: "turn" }, "press turn"], [{ tap: 101 }, "tap 101"], [{ answer: 2 }, "answer 2"]] as const) {
      expect(heard(does, true, (on) => on.onPointerDown(landed()))).toEqual([what]);
      expect(
        heard(does, true, (on) => {
          const finger = landed();
          on.onPointerDown(finger);
          expect(finger.currentTarget.setAttribute).toHaveBeenCalledWith("data-pressed", "");
          on.onPointerLeave(finger);
          on.onPointerUp(finger);
          // The click a browser sends after it is no second press.
          on.onClick({ detail: 1 });
        }),
      ).toEqual([what]);
    }
  });

  it("counts from the keyboard too, and not from the other buttons of a mouse", () => {
    expect(heard({ tap: 3 }, true, (on) => on.onClick({ detail: 0 }))).toEqual(["tap 3"]);
    expect(heard({ tap: 3 }, true, (on) => on.onPointerDown({ ...landed(), pointerType: "mouse", button: 2 }))).toEqual([]);
  });

  it("answers with a soft tap while it can do nothing", () => {
    expect(heard({ press: "go" }, false, (on) => on.onPointerDown(landed()))).toEqual(["soft tap"]);
    expect(heard({ answer: 0 }, false, (on) => on.onClick({ detail: 0 }))).toEqual(["soft tap"]);
  });
});
