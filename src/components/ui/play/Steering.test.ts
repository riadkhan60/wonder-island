import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it } from "vitest";
import { driveFor, pressesFor, type PressKeys } from "@/game/logic/actionInput";
import { input, resetInput } from "@/game/input/input";
import { DrivePad, pedalPush, push, takeThumbsUpAgain } from "./Steering";

/** No key held: the pedals on the screen are all that drives here. */
const NO_KEYS: PressKeys = { left: false, right: false, up: false, down: false, jump: false };

/** What the digger's game reads from the input right now: its pedals, and the lever presses the keys would make. */
function read() {
  const pedals = driveFor(input.keys, input.stick, input.jumpHeld, "digging");
  const presses = pressesFor("digging", { ...NO_KEYS, jump: input.jumpHeld }, NO_KEYS);
  return { throttle: pedals.throttle, brake: pedals.brake, presses };
}

afterEach(() => {
  push("back", false);
  push("up", false);
  push("brake", false);
});

describe("the digger's pedals in Digger Dig", () => {
  it("push the stick back for the brake, as the jump key scoops there, and forward for go like every kart", () => {
    expect(pedalPush("dig", "brake")).toBe("back");
    expect(pedalPush("dig", "go")).toBe("up");
  });

  it("leave the karts' brake on the jump key's hold everywhere else", () => {
    expect(pedalPush("drive", "brake")).toBe("brake");
    expect(pedalPush("drive", "go")).toBe("up");
    expect(pedalPush("aim", "go")).toBe("up");
  });

  it("brake, and never scoop, when the brake pedal is held", () => {
    push(pedalPush("dig", "brake"), true);
    expect(read()).toEqual({ throttle: 0, brake: 1, presses: [] });
    expect(input.jumpHeld).toBe(false);
    push(pedalPush("dig", "brake"), false);
    expect(read()).toEqual({ throttle: 0, brake: 0, presses: [] });
  });

  it("let the brake win over the go pedal while both are held, and drive on when the brake lifts", () => {
    push(pedalPush("dig", "go"), true);
    expect(read()).toEqual({ throttle: 1, brake: 0, presses: [] });
    push(pedalPush("dig", "brake"), true);
    expect(read()).toEqual({ throttle: 0, brake: 1, presses: [] });
    push(pedalPush("dig", "brake"), false);
    expect(read()).toEqual({ throttle: 1, brake: 0, presses: [] });
  });

  it("would scoop from the karts' brake, which is why the digger's pedal is its own", () => {
    push(pedalPush("drive", "brake"), true);
    expect(read().presses).toEqual(["scoop"]);
  });
});

describe("a thumb that stays on its button right through a card", () => {
  it("counts again when the card has gone, on Go, the wheel and the brake", () => {
    push("up", true);
    push("right", true);
    resetInput();
    takeThumbsUpAgain();
    expect(input.stick).toEqual({ x: 1, y: 1 });
    push("right", false);
    push("up", false);
    push("brake", true);
    resetInput();
    takeThumbsUpAgain();
    expect(input.jumpHeld).toBe(true);
    push("brake", false);
  });

  it("does not count when it has been lifted, and makes no new hop", () => {
    push("up", true);
    push("rise", true);
    resetInput();
    push("up", false);
    takeThumbsUpAgain();
    expect(input.stick).toEqual({ x: 0, y: 0 });
    expect(input.jumpHeld).toBe(false);
    push("rise", false);
  });

  it("leaves the stick alone when no thumb is on a button: the joystick has it", () => {
    input.stick.x = 0.4;
    takeThumbsUpAgain();
    expect(input.stick.x).toBe(0.4);
    input.stick.x = 0;
  });
});

describe("the digger's pad", () => {
  /** The pad as text, with whatever is handed in to stand over its pedals. */
  const pad = (kind: "drive" | "aim" | "dig", over?: string) =>
    renderToStaticMarkup(createElement(DrivePad, { kind }, over ? createElement("i", { id: over }) : null));

  it("has the wheel and both pedals, like a kart's", () => {
    const html = pad("dig");
    expect(html).toContain('data-kind="dig"');
    for (const name of ["Steer left", "Steer right", "Brake, then back up"]) expect(html).toContain(`aria-label="${name}"`);
    expect(html).toContain("pedal--go");
    expect(html).toContain("pedal--brake");
  });

  it("lights the pedal it is told to, and no other", () => {
    const lit = (glow: "go" | "brake" | null) => {
      const html = renderToStaticMarkup(createElement(DrivePad, { kind: "drive", glow }));
      return [...html.matchAll(/<button[^>]*data-glow[^>]*>/g)].map(([tag]) => /pedal--(\w+)/.exec(tag)?.[1]);
    };
    expect(lit("go")).toEqual(["go"]);
    expect(lit("brake")).toEqual(["brake"]);
    expect(lit(null)).toEqual([]);
    expect(pad("drive")).not.toContain("data-glow");
  });

  it("stands what it is handed inside the pad, after the wheel and the pedals", () => {
    const html = pad("dig", "scoop-here");
    expect(html).toMatch(/drives__pedals.*<i id="scoop-here"><\/i><\/div>$/);
    expect(pad("drive")).not.toContain("<i");
  });
});
