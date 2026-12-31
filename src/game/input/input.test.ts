import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { beforeEach, describe, expect, it } from "vitest";
import { PLAYER } from "@/game/config/player";
import {
  bindKeyboard,
  consumeJump,
  focusOf,
  handsOn,
  holdJump,
  input,
  jumpNow,
  keyAction,
  queueJump,
  readMove,
  resetInput,
  takeKeysUpAgain,
  wantsRun,
  type KeyPress,
} from "./input";

beforeEach(() => resetInput());

describe("whether somebody is at the pads", () => {
  it("is told by every key, the stick, a hop and looking round, and by nothing else", () => {
    expect(handsOn()).toBe(false);
    const every: [string, () => void][] = [
      ...(Object.keys(input.keys) as (keyof typeof input.keys)[]).map((key): [string, () => void] => [key, () => (input.keys[key] = true)]),
      // Two that cancel each other out are held down all the same.
      ["left and right", () => (input.keys.left = input.keys.right = true)],
      ["the stick", () => (input.stick.y = -0.2)],
      ["a hop", () => holdJump(true)],
      ["looking to the side", () => (input.cameraDragX = -3)],
      ["looking up", () => (input.cameraDragY = 2)],
      ["nearer", () => (input.cameraZoom = 1)],
    ];
    expect(every).toHaveLength(13);
    for (const [what, press] of every) {
      press();
      expect(handsOn(), what).toBe(true);
      resetInput();
      expect(handsOn(), what).toBe(false);
    }
  });
});

describe("readMove", () => {
  it("is zero with no input", () => {
    expect(readMove()).toEqual({ x: 0, y: 0, magnitude: 0 });
  });

  it("maps the up key to forward", () => {
    input.keys.up = true;
    expect(readMove()).toEqual({ x: 0, y: 1, magnitude: 1 });
  });

  it("cancels opposite keys", () => {
    input.keys.left = true;
    input.keys.right = true;
    expect(readMove().magnitude).toBe(0);
  });

  it("does not make diagonal keys faster than straight ones", () => {
    input.keys.up = true;
    input.keys.right = true;
    const move = readMove();
    expect(move.x).toBeCloseTo(Math.SQRT1_2, 6);
    expect(move.y).toBeCloseTo(Math.SQRT1_2, 6);
    expect(move.magnitude).toBeCloseTo(1, 6);
  });

  it("keeps a gentle joystick push gentle", () => {
    input.stick.x = 0.3;
    input.stick.y = 0.4;
    const move = readMove();
    expect(move.x).toBeCloseTo(0.3, 6);
    expect(move.y).toBeCloseTo(0.4, 6);
    expect(move.magnitude).toBeCloseTo(0.5, 6);
  });

  it("never exceeds full speed when keys and joystick are used together", () => {
    input.keys.up = true;
    input.stick.x = 1;
    input.stick.y = 1;
    expect(readMove().magnitude).toBeCloseTo(1, 6);
  });
});

describe("jump", () => {
  it("is consumed exactly once per press", () => {
    expect(consumeJump()).toBe(false);
    queueJump();
    expect(consumeJump()).toBe(true);
    expect(consumeJump()).toBe(false);
  });
});

describe("holding jump", () => {
  it("knows while the jump button is down, and that it has been let go", () => {
    expect(input.jumpHeld).toBe(false);
    holdJump(true);
    expect(input.jumpHeld).toBe(true);
    // Being held is not a new press.
    expect(consumeJump()).toBe(false);
    holdJump(false);
    expect(input.jumpHeld).toBe(false);
  });

  it("lets go when a menu or a conversation takes over", () => {
    holdJump(true);
    resetInput();
    expect(input.jumpHeld).toBe(false);
  });
});

describe("jump, as the games look at it once a picture", () => {
  it("goes on for as long as it is held", () => {
    expect(jumpNow()).toBe(false);
    holdJump(true);
    expect([jumpNow(), jumpNow(), jumpNow()]).toEqual([true, true, true]);
    holdJump(false);
    expect(jumpNow()).toBe(false);
  });

  it("does not miss a tap that was over before the next picture, and counts it once", () => {
    for (let tap = 0; tap < 3; tap++) {
      holdJump(true);
      holdJump(false);
      expect([jumpNow(), jumpNow()]).toEqual([true, false]);
    }
  });

  it("forgets a tap when a menu or a conversation takes over", () => {
    holdJump(true);
    holdJump(false);
    resetInput();
    expect(jumpNow()).toBe(false);
  });

  it("is what every world's games take their presses from", () => {
    const worlds = join(process.cwd(), "src/components/canvas/worlds");
    const files = readdirSync(worlds, { recursive: true, encoding: "utf8" }).filter((name) => name.endsWith(".tsx"));
    const taking = files.filter((name) => /keys\.jump = /.test(readFileSync(join(worlds, name), "utf8")));
    expect(taking.length).toBeGreaterThanOrEqual(7);
    for (const name of taking) {
      const text = readFileSync(join(worlds, name), "utf8");
      expect(text.match(/jumpNow\(\)/g), name).toHaveLength(1);
      expect(text, name).not.toMatch(/input\.jumpHeld/);
    }
  });
});

describe("wantsRun", () => {
  it("runs while the run key is held", () => {
    input.keys.up = true;
    expect(wantsRun(readMove().magnitude)).toBe(false);
    input.keys.run = true;
    expect(wantsRun(readMove().magnitude)).toBe(true);
  });

  it("runs when the joystick is pushed nearly all the way", () => {
    input.stick.y = PLAYER.runThreshold + 0.05;
    expect(wantsRun(readMove().magnitude)).toBe(true);
    input.stick.y = PLAYER.runThreshold - 0.2;
    expect(wantsRun(readMove().magnitude)).toBe(false);
  });
});

describe("resetInput", () => {
  it("lets go of everything, so Milo never keeps walking after a menu opens", () => {
    input.keys.up = true;
    input.keys.run = true;
    input.stick.x = 1;
    queueJump();
    resetInput();
    expect(readMove().magnitude).toBe(0);
    expect(consumeJump()).toBe(false);
    expect(input.keys.run).toBe(false);
  });
});

const press = (code: string, overrides: Partial<KeyPress> = {}): KeyPress => ({
  code,
  repeat: false,
  modified: false,
  focus: "page",
  ...overrides,
});

describe("keyAction", () => {
  it("holds a movement key down", () => {
    expect(keyAction(press("KeyW"))).toEqual({ type: "hold", key: "up", preventDefault: false });
    expect(keyAction(press("ShiftLeft"))).toEqual({ type: "hold", key: "run", preventDefault: false });
  });

  it("stops the arrow keys from scrolling the page under the game", () => {
    expect(keyAction(press("ArrowLeft"))).toEqual({ type: "hold", key: "left", preventDefault: true });
  });

  it("keeps a movement key held while it repeats", () => {
    expect(keyAction(press("KeyD", { repeat: true }))).toEqual({ type: "hold", key: "right", preventDefault: false });
  });

  it("jumps with Space, talks with E or Enter, pauses with Escape or P", () => {
    expect(keyAction(press("Space"))).toEqual({ type: "jump" });
    expect(keyAction(press("KeyE"))).toEqual({ type: "interact" });
    expect(keyAction(press("Enter"))).toEqual({ type: "interact" });
    expect(keyAction(press("Escape"))).toEqual({ type: "pause" });
    expect(keyAction(press("KeyP"))).toEqual({ type: "pause" });
  });

  it("does not repeat one-shot actions while a key is held down", () => {
    for (const code of ["Space", "KeyE", "Enter", "Escape", "KeyP"]) {
      expect(keyAction(press(code, { repeat: true }))).toEqual({ type: "none" });
    }
  });

  it("leaves Space and Enter to a focused button, which presses itself", () => {
    expect(keyAction(press("Space", { focus: "button" }))).toEqual({ type: "none" });
    expect(keyAction(press("Enter", { focus: "button" }))).toEqual({ type: "none" });
  });

  it("still talks with E and pauses with Escape while a button has the focus", () => {
    expect(keyAction(press("KeyE", { focus: "button" }))).toEqual({ type: "interact" });
    expect(keyAction(press("Escape", { focus: "button" }))).toEqual({ type: "pause" });
  });

  it("leaves every key to an open card, which closes itself with Escape", () => {
    for (const code of ["KeyW", "ArrowDown", "ShiftLeft", "Space", "KeyE", "Enter", "Escape", "KeyP"]) {
      expect(keyAction(press(code, { focus: "card" }))).toEqual({ type: "none" });
    }
  });

  it("leaves keys alone while a slider or switch is being adjusted", () => {
    for (const code of ["ArrowLeft", "KeyA", "Space", "KeyE", "KeyP"]) {
      expect(keyAction(press(code, { focus: "field" }))).toEqual({ type: "none" });
    }
  });

  it("ignores browser shortcuts made with Ctrl, Alt or Cmd", () => {
    expect(keyAction(press("KeyP", { modified: true }))).toEqual({ type: "none" });
    expect(keyAction(press("KeyW", { modified: true }))).toEqual({ type: "none" });
  });

  it("hands on the numbers from 1 to 4, M and N, which mean something only in some places", () => {
    for (const row of ["Digit", "Numpad"]) for (const key of [1, 2, 3, 4] as const) expect(keyAction(press(`${row}${key}`)), row).toEqual({ type: "spare", key });
    expect(keyAction(press("KeyM"))).toEqual({ type: "spare", key: "map" });
    expect(keyAction(press("KeyN"))).toEqual({ type: "spare", key: "new" });
    for (const code of ["Digit0", "Digit5", "Numpad9"]) expect(keyAction(press(code)), code).toEqual({ type: "none" });
  });

  it("hands them on once a press, and with the focus on a button too, but not from an open card or with Ctrl", () => {
    expect(keyAction(press("Digit1", { focus: "button" }))).toEqual({ type: "spare", key: 1 });
    for (const more of [{ repeat: true }, { focus: "card" }, { focus: "field" }, { modified: true }] as const) expect(keyAction(press("Digit1", more)), JSON.stringify(more)).toEqual({ type: "none" });
  });

  it("ignores keys the game does not use", () => {
    expect(keyAction(press("KeyQ"))).toEqual({ type: "none" });
  });
});

/** Something on the page that has the keyboard. */
const element = (tagName: string, insideDialog = false, isContentEditable = false) => ({
  tagName,
  isContentEditable,
  closest: (selector: string) => (insideDialog && selector === "dialog" ? {} : null),
});

describe("focusOf", () => {
  it("is the page when nothing in particular has the focus", () => {
    expect(focusOf(null)).toBe("page");
    expect(focusOf(new EventTarget())).toBe("page");
    expect(focusOf(element("BODY") as unknown as EventTarget)).toBe("page");
    expect(focusOf(element("CANVAS") as unknown as EventTarget)).toBe("page");
  });

  it("recognises buttons", () => {
    expect(focusOf(element("BUTTON") as unknown as EventTarget)).toBe("button");
  });

  it("recognises controls that use the keyboard themselves", () => {
    expect(focusOf(element("INPUT") as unknown as EventTarget)).toBe("field");
    expect(focusOf(element("TEXTAREA") as unknown as EventTarget)).toBe("field");
    expect(focusOf(element("SELECT") as unknown as EventTarget)).toBe("field");
    expect(focusOf(element("DIV", false, true) as unknown as EventTarget)).toBe("field");
  });

  it("gives everything inside a dialog to the card", () => {
    expect(focusOf(element("BUTTON", true) as unknown as EventTarget)).toBe("card");
    expect(focusOf(element("INPUT", true) as unknown as EventTarget)).toBe("card");
    expect(focusOf(element("DIALOG", true) as unknown as EventTarget)).toBe("card");
  });
});

describe("bindKeyboard", () => {
  const key = (type: "keydown" | "keyup", code: string) =>
    Object.assign(new Event(type, { cancelable: true }), {
      code,
      repeat: false,
      metaKey: false,
      ctrlKey: false,
      altKey: false,
    });

  function bind(paused = true) {
    const target = new EventTarget();
    const calls = { interact: 0, pause: 0, spare: [] as unknown[] };
    const unbind = bindKeyboard(
      {
        onInteract: () => {
          calls.interact += 1;
        },
        onPause: () => {
          calls.pause += 1;
          return paused;
        },
        onSpare: (key) => {
          calls.spare.push(key);
        },
      },
      target,
    );
    return { target, calls, unbind };
  }

  it("asks a play mat first: a key that was for the mat makes nobody walk, hop or talk", () => {
    const target = new EventTarget();
    const heard: string[] = [];
    let talked = 0;
    const unbind = bindKeyboard(
      {
        onInteract: () => (talked += 1),
        onPause: () => false,
        onSpare: () => {},
        onMat: ({ code }) => {
          heard.push(code);
          return code !== "KeyP";
        },
      },
      target,
    );
    for (const code of ["ArrowLeft", "Space", "Enter"]) {
      const event = key("keydown", code);
      target.dispatchEvent(event);
      expect(event.defaultPrevented, code).toBe(true);
    }
    expect(heard).toEqual(["ArrowLeft", "Space", "Enter"]);
    expect(input.keys.left).toBe(false);
    expect(consumeJump()).toBe(false);
    expect(talked).toBe(0);
    unbind();
  });

  it("lets an Enter that is held down press a button once, on a card as well, and not again and again", () => {
    // A browser presses a button anew with every repeat of the key, unless it is told not to.
    const { target, calls, unbind } = bind();
    const held = (code: string, repeat: boolean, on: string, card = false) => {
      const event = Object.assign(key("keydown", code), { repeat });
      Object.defineProperty(event, "target", { value: element(on, card) });
      target.dispatchEvent(event);
      return event.defaultPrevented;
    };
    for (const code of ["Enter", "NumpadEnter"]) {
      for (const [on, card] of [["BUTTON", false], ["BUTTON", true], ["SUMMARY", true]] as const) {
        expect(held(code, false, on, card), `${code}, the first press`).toBe(false);
        expect(held(code, true, on, card), `${code}, held`).toBe(true);
      }
    }
    // A slider goes on for as long as its key is down, and Space presses a button only as it comes up.
    expect(held("ArrowRight", true, "INPUT", true)).toBe(false);
    expect(held("Space", true, "BUTTON", true)).toBe(false);
    expect(calls.interact).toBe(0);
    unbind();
  });

  it("holds a movement key until it is released", () => {
    const { target, unbind } = bind();
    target.dispatchEvent(key("keydown", "KeyW"));
    expect(input.keys.up).toBe(true);
    target.dispatchEvent(key("keyup", "KeyW"));
    expect(input.keys.up).toBe(false);
    unbind();
  });

  it("counts a key again that was held right through a card, and none that came up behind it", () => {
    const { target, unbind } = bind();
    for (const code of ["ArrowUp", "ArrowLeft", "Space"]) target.dispatchEvent(key("keydown", code));
    // The card opens: everything is let go of. Behind it one of the keys comes up.
    resetInput();
    expect(input.keys.up).toBe(false);
    target.dispatchEvent(key("keyup", "ArrowLeft"));
    // It has gone again.
    resetInput();
    takeKeysUpAgain();
    expect([input.keys.up, input.keys.left]).toEqual([true, false]);
    // No hop that nobody asked for.
    expect([input.jumpHeld, consumeJump()]).toEqual([false, false]);
    target.dispatchEvent(key("keyup", "ArrowUp"));
    takeKeysUpAgain();
    expect(input.keys.up).toBe(false);
    unbind();
  });

  it("forgets the keys that are down when the window loses the keyboard: nobody would hear them come up", () => {
    const { target, unbind } = bind();
    target.dispatchEvent(key("keydown", "ArrowUp"));
    target.dispatchEvent(new Event("blur"));
    takeKeysUpAgain();
    expect(input.keys.up).toBe(false);
    unbind();
  });

  it("queues a jump for Space and keeps the page from scrolling", () => {
    const { target, unbind } = bind();
    const event = key("keydown", "Space");
    target.dispatchEvent(event);
    expect(consumeJump()).toBe(true);
    expect(event.defaultPrevented).toBe(true);
    unbind();
  });

  it("holds jump for as long as Space is down, for swimming", () => {
    const { target, unbind } = bind();
    target.dispatchEvent(key("keydown", "Space"));
    expect(input.jumpHeld).toBe(true);
    expect(consumeJump()).toBe(true);
    target.dispatchEvent(key("keyup", "Space"));
    expect(input.jumpHeld).toBe(false);
    // Letting go is not a press.
    expect(consumeJump()).toBe(false);
    unbind();
  });

  it("lets go of jump when the window loses the keyboard", () => {
    const { target, unbind } = bind();
    target.dispatchEvent(key("keydown", "Space"));
    target.dispatchEvent(new Event("blur"));
    expect(input.jumpHeld).toBe(false);
    unbind();
  });

  it("passes on the keys that mean something only in some places", () => {
    const { target, calls, unbind } = bind();
    for (const code of ["Digit3", "KeyM", "KeyN", "Digit7"]) target.dispatchEvent(key("keydown", code));
    expect(calls).toEqual({ interact: 0, pause: 0, spare: [3, "map", "new"] });
    unbind();
  });

  it("passes E on as the talk button", () => {
    const { target, calls, unbind } = bind();
    target.dispatchEvent(key("keydown", "KeyE"));
    expect(calls.interact).toBe(1);
    unbind();
  });

  it("cancels the Escape press that paused the game, so it cannot also close the pause card", () => {
    const { target, calls, unbind } = bind(true);
    const event = key("keydown", "Escape");
    target.dispatchEvent(event);
    expect(calls.pause).toBe(1);
    expect(event.defaultPrevented).toBe(true);
    unbind();
  });

  it("leaves Escape alone when there was nothing to pause", () => {
    const { target, calls, unbind } = bind(false);
    const event = key("keydown", "Escape");
    target.dispatchEvent(event);
    expect(calls.pause).toBe(1);
    expect(event.defaultPrevented).toBe(false);
    unbind();
  });

  it("lets go of every key when the window loses focus", () => {
    const { target, unbind } = bind();
    target.dispatchEvent(key("keydown", "KeyW"));
    target.dispatchEvent(new Event("blur"));
    expect(input.keys.up).toBe(false);
    unbind();
  });

  it("stops listening once it is unbound", () => {
    const { target, calls, unbind } = bind();
    unbind();
    target.dispatchEvent(key("keydown", "KeyW"));
    target.dispatchEvent(key("keydown", "Escape"));
    expect(input.keys.up).toBe(false);
    expect(calls.pause).toBe(0);
  });
});
