import { afterEach, describe, expect, it, vi } from "vitest";
import { installDebugBridge, registerDebugView } from "./debugBridge";

type Bridge = { busy: () => boolean; stats: () => unknown };
const bridge = () => (window as unknown as { __WONDER__?: Bridge }).__WONDER__;

describe("the window for test scripts", () => {
  afterEach(() => {
    registerDebugView(null);
    vi.unstubAllGlobals();
  });

  it("says whether anything is still got ready beside the game, and that nothing is while there is no picture yet", () => {
    vi.stubGlobal("window", { location: { search: "?debug" } });
    const takeAway = installDebugBridge();
    expect(bridge()!.busy()).toBe(false);
    let busy = true;
    registerDebugView({ busy: () => busy } as Parameters<typeof registerDebugView>[0]);
    expect(bridge()!.busy()).toBe(true);
    busy = false;
    expect(bridge()!.busy()).toBe(false);
    takeAway();
    expect(bridge()).toBeUndefined();
  });
});
