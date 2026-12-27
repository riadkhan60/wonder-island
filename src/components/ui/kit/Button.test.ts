import { describe, expect, it, vi } from "vitest";
import { sinking } from "./Button";

const finger = (more = {}) => ({ pointerType: "touch", button: 0, currentTarget: { setAttribute: vi.fn(), removeAttribute: vi.fn() }, ...more }) as never as Parameters<ReturnType<typeof sinking>["onPointerDown"]>[0];

describe("a button under a finger", () => {
  it("sinks as the finger lands, and comes up again when it lifts, slides away or is lost", () => {
    const down = finger();
    sinking({}).onPointerDown(down);
    expect(down.currentTarget.setAttribute).toHaveBeenCalledWith("data-pressed", "");
    for (const end of ["onPointerUp", "onPointerLeave", "onPointerCancel"] as const) {
      const up = finger();
      sinking({})[end](up);
      expect(up.currentTarget.removeAttribute, end).toHaveBeenCalledWith("data-pressed");
    }
  });

  it("does not sink under the mouse's other buttons, nor when it cannot be pressed", () => {
    for (const [more, rest] of [[{ pointerType: "mouse", button: 2 }, {}], [{}, { disabled: true }], [{}, { "aria-disabled": true }]] as const) {
      const down = finger(more);
      sinking(rest).onPointerDown(down);
      expect(down.currentTarget.setAttribute).not.toHaveBeenCalled();
    }
  });

  it("still tells whoever uses it", () => {
    const onPointerDown = vi.fn();
    const onPointerUp = vi.fn();
    const handlers = sinking({ onPointerDown, onPointerUp });
    handlers.onPointerDown(finger());
    handlers.onPointerUp(finger());
    expect([onPointerDown.mock.calls.length, onPointerUp.mock.calls.length]).toEqual([1, 1]);
  });
});
