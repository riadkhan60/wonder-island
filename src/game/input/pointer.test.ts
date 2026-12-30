/** Fingers and the mouse on the 3D view: they look round, they zoom, and a short press means whoever stands there. */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { gameEvents } from "@/game/state/events";
import { input } from "./input";
import { bindCameraPointer } from "./pointer";
import { thumbs } from "./thumbStick";

/** A 3D view that lies somewhere in the window, and the window itself. */
const page = new EventTarget();
const view = Object.assign(new EventTarget(), { getBoundingClientRect: () => ({ left: 100, top: 50, width: 800, height: 400 }) });
let taps: { x: number; y: number }[] = [];
let letGo = () => {};

beforeEach(() => {
  vi.stubGlobal("window", page);
  taps = [];
  gameEvents.clear();
  gameEvents.on("view-tap", (at) => void taps.push(at));
  letGo = bindCameraPointer(view as unknown as HTMLElement);
  Object.assign(input, { cameraDragX: 0, cameraDragY: 0, cameraZoom: 0 });
});
afterEach(() => {
  thumbs.take = null;
  letGo();
  vi.unstubAllGlobals();
});

function pointer(type: "down" | "move" | "up", clientX: number, clientY: number, more: { pointerId?: number; pointerType?: string; button?: number } = {}): void {
  const event = Object.assign(new Event(`pointer${type}`), { clientX, clientY, pointerId: 1, pointerType: "touch", button: 0, ...more });
  (type === "down" ? view : page).dispatchEvent(event);
}

describe("the 3D view under a finger", () => {
  it("says where it was tapped: from -1 to 1 across it and up it", () => {
    pointer("down", 500, 250);
    pointer("up", 500, 250);
    pointer("down", 100, 50);
    pointer("up", 100, 50);
    pointer("down", 700, 350);
    pointer("up", 700, 350);
    expect(taps).toEqual([
      { x: 0, y: 0 },
      { x: -1, y: 1 },
      { x: 0.5, y: -0.5 },
    ]);
    expect([input.cameraDragX, input.cameraDragY]).toEqual([0, 0]);
  });

  it("is looked round in by dragging, and that is no tap", () => {
    pointer("down", 500, 250);
    pointer("move", 560, 240);
    pointer("up", 560, 240);
    expect([input.cameraDragX, input.cameraDragY]).toEqual([60, -10]);
    expect(taps).toEqual([]);
  });

  it("is tapped with the left button of a mouse and with a pen, but not with the other buttons", () => {
    for (const button of [1, 2]) {
      pointer("down", 500, 250, { pointerType: "mouse", button });
      pointer("up", 500, 250, { pointerType: "mouse", button });
    }
    expect(taps).toEqual([]);
    pointer("down", 500, 250, { pointerType: "mouse" });
    pointer("up", 500, 250, { pointerType: "mouse" });
    pointer("down", 500, 250, { pointerType: "pen" });
    pointer("up", 500, 250, { pointerType: "pen" });
    expect(taps).toHaveLength(2);
  });

  it("is not tapped by a finger that comes from somewhere else, nor once the page has lost the screen, nor after it is gone", () => {
    pointer("up", 500, 250);
    pointer("down", 500, 250);
    page.dispatchEvent(new Event("blur"));
    pointer("up", 500, 250);
    letGo();
    pointer("down", 500, 250);
    pointer("up", 500, 250);
    expect(taps).toEqual([]);
  });

  it("does not look round with the thumb that has the stick, but does with another finger at the same time", () => {
    thumbs.take = (event) => event.clientX < 400;
    pointer("down", 200, 350);
    pointer("move", 200, 300);
    expect([input.cameraDragX, input.cameraDragY]).toEqual([0, 0]);
    pointer("down", 700, 250, { pointerId: 2 });
    pointer("move", 730, 240, { pointerId: 2 });
    pointer("move", 200, 290);
    expect([input.cameraDragX, input.cameraDragY, input.cameraZoom]).toEqual([30, -10, 0]);
    pointer("up", 730, 240, { pointerId: 2 });
    pointer("up", 200, 290);
    expect(taps).toEqual([]);
  });

  it("is tapped where the stick may be as anywhere else, and by the other thumb while one is walking", () => {
    thumbs.take = (event) => event.clientX < 400;
    pointer("down", 300, 350);
    pointer("up", 303, 350);
    expect(taps).toHaveLength(1);
    pointer("down", 200, 350);
    pointer("move", 200, 300);
    pointer("down", 700, 250, { pointerId: 2 });
    pointer("up", 700, 250, { pointerId: 2 });
    expect(taps).toHaveLength(2);
    pointer("up", 200, 300);
    expect(taps).toHaveLength(2);
  });
});
