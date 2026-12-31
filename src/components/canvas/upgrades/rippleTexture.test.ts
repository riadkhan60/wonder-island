/** The map of the ripples is made once, a little at a time, and is in the graphics card's hands only while there is water that shows it. */
import * as THREE from "three";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SIZE } from "./rippleMap";
import { keepRipples, raiseRipples, RISES, rippleUniforms } from "./rippleTexture";

/** The turns that wait to be taken in the background. */
const waiting = vi.hoisted(() => [] as { turn: () => boolean; done?: () => void; stopped: boolean }[]);
vi.mock("../lib/background", async (actual) => ({
  ...(await actual<typeof import("../lib/background")>()),
  inBackground: (turn: () => boolean, done?: () => void) => {
    const work = { turn, done, stopped: false };
    waiting.push(work);
    return () => void (work.stopped = true);
  },
}));

const { uRipples, uRippling } = rippleUniforms;
const still = uRipples.value;
/** Does what waits in the background to its end. */
const finishAll = () => {
  for (const work of waiting.splice(0)) {
    if (work.stopped) continue;
    while (!work.turn());
    work.done?.();
  }
};
const given: (() => void)[] = [];
const keep = (sharp = 4) => {
  const back = keepRipples(sharp);
  given.push(back);
  return back;
};

afterEach(() => {
  for (const back of given.splice(0)) back();
  waiting.length = 0;
});

describe("the map of the ripples in the graphics card's hands", () => {
  it("is still water until it is made, and then the ripples rise over about a second", () => {
    keep();
    expect(uRipples.value).toBe(still);
    expect(Array.from((still.image as { data: Uint8Array }).data)).toEqual([128, 128, 0, 255]);
    raiseRipples(5);
    expect(uRippling.value).toBe(0);

    finishAll();
    expect(uRipples.value).not.toBe(still);
    expect(uRippling.value).toBe(0);
    for (let i = 0; i < 5; i++) raiseRipples(RISES / 20);
    expect(uRippling.value).toBeCloseTo(0.25, 6);
    // A picture that took long does not make them jump up.
    raiseRipples(30);
    expect(uRippling.value).toBeLessThan(0.4);
    for (let i = 0; i < 60; i++) raiseRipples(0.05);
    expect(uRippling.value).toBe(1);
    expect(RISES).toBeGreaterThanOrEqual(1);
  });

  it("goes on without a seam, and has smaller pictures of itself for far off", () => {
    keep(4);
    finishAll();
    const texture = uRipples.value;
    expect(texture.wrapS).toBe(THREE.RepeatWrapping);
    expect(texture.wrapT).toBe(THREE.RepeatWrapping);
    expect(texture.generateMipmaps).toBe(true);
    expect(texture.minFilter).toBe(THREE.LinearMipmapLinearFilter);
    expect(texture.magFilter).toBe(THREE.LinearFilter);
    expect(texture.anisotropy).toBe(4);
    // Numbers, not colours: nothing is to be made lighter or darker on the way.
    expect(texture.colorSpace).toBe(THREE.NoColorSpace);
    expect((texture.image as { width: number }).width).toBe(SIZE);
    // three only sends a texture that says there is something new in it.
    expect(texture.version).toBeGreaterThan(0);
  });

  it("is given back when the last water goes, and its place is taken by still water at once", () => {
    const back = keep();
    finishAll();
    raiseRipples(0.1);
    const texture = uRipples.value;
    const gone = vi.fn();
    texture.addEventListener("dispose", gone);
    back();
    expect(gone).toHaveBeenCalledTimes(1);
    expect(uRipples.value).toBe(still);
    expect(uRippling.value).toBe(0);
  });

  it("is not made a second time, on whatever island there is water next", () => {
    keep()();
    finishAll();
    keep();
    finishAll();
    const { data } = uRipples.value.image as { data: Uint8Array };
    given.pop()!();
    keep();
    // There at once, with nothing to wait for.
    expect(waiting).toHaveLength(0);
    expect((uRipples.value.image as { data: Uint8Array }).data).toBe(data);
  });
});

it("is no longer waited for by water that went before it was made", async () => {
  vi.resetModules();
  const fresh = await import("./rippleTexture");
  const none = fresh.rippleUniforms.uRipples.value;
  const back = fresh.keepRipples(4);
  expect(waiting).toHaveLength(1);
  back();
  expect(waiting[0].stopped).toBe(true);
  expect(fresh.rippleUniforms.uRipples.value).toBe(none);
});
