import type { ReactElement } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { VeilClouds } from "./VeilParts";

/** A sky whose clouds have set out at these times, or have not set out yet. */
function skyOf(...since: (number | null)[]) {
  const clouds = since.map((startTime) => ({ startTime, ready: Promise.resolve() }));
  return { sky: { getAnimations: () => clouds } as unknown as Element, clouds, since: () => clouds.map(({ startTime }) => startTime) };
}

/** What is asked for only once the page is here, afresh for every test. */
async function onPage(sky: Element | null = null) {
  vi.resetModules();
  vi.stubGlobal("document", { querySelector: (what: string) => (what === ".veil__sky" ? sky : null) });
  return (await import("./driftOn")).driftOn;
}

// The picture that comes with the page is exchanged twice: as the page comes to life, and as the game's code is here. Each time that is a new sky.
describe("the clouds of the loading picture", () => {
  beforeEach(() => vi.resetModules());
  afterEach(() => vi.unstubAllGlobals());

  it("go on from where those of the page itself were, on every sky that takes its place: they do not jump back", async () => {
    const driftOn = await onPage(skyOf(120, 121, 122, 123).sky);
    for (let i = 0; i < 2; i++) {
      const next = skyOf(null, null, null, null);
      driftOn(next.sky);
      driftOn(null);
      expect(next.since()).toEqual([120, 121, 122, 123]);
    }
  });

  it("set out by themselves where there were none before them, and are followed by the next", async () => {
    const driftOn = await onPage();
    const first = skyOf(null, null);
    driftOn(first.sky);
    expect(first.since()).toEqual([null, null]);
    first.clouds[0].startTime = 340;
    first.clouds[1].startTime = 341;
    await vi.waitFor(() => {
      const next = skyOf(null, null);
      driftOn(next.sky);
      expect(next.since()).toEqual([340, 341]);
    });
  });

  it("stay where they are if nothing is to move, or the browser cannot tell", async () => {
    const driftOn = await onPage({} as Element);
    expect(() => driftOn(skyOf().sky)).not.toThrow();
    expect(() => driftOn({} as Element)).not.toThrow();
    const next = skyOf(null);
    driftOn(next.sky);
    expect(next.since()).toEqual([null]);
  });

  it("are nothing to a server that writes the page", async () => {
    vi.stubGlobal("document", undefined);
    await expect(import("./driftOn")).resolves.toBeDefined();
  });

  it("are looked after on every veil", async () => {
    const driftOn = await onPage();
    const parts = (await import("./VeilParts")) as { VeilClouds: typeof VeilClouds };
    expect((parts.VeilClouds() as ReactElement<{ ref?: unknown }>).props.ref).toBe(driftOn);
  });
});
