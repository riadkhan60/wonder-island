/** Friends who want something call to Milo as he comes nearer; and giggle when he bumps into them. */
import { describe, expect, it } from "vitest";
import { bumpedInto, CALLS, newBump, newCalls, whoCalls, type Caller } from "./friendCalls";

const olive: Caller = { id: "olive", x: 0, y: 0, z: 0, asking: true };
const dottie: Caller = { id: "dottie", x: 30, y: 0, z: 0, asking: true };
const DT = 1 / 30;

/** Milo goes from so far off to so near at walking pace; who calls on the way, and where he is then. */
function come(calls: ReturnType<typeof newCalls>, from: number, to: number, { friends = [olive], quiet = true, now = 100 } = {}) {
  const heard: { id: string; at: number; now: number }[] = [];
  let far = from;
  const step = Math.sign(to - from) * 3.6 * DT;
  while (Math.abs(far - to) > Math.abs(step)) {
    far += step;
    now += DT;
    const id = whoCalls(calls, friends, { x: 0, y: 0, z: far }, now, DT, quiet);
    if (id) heard.push({ id, at: far, now });
  }
  return { heard, now };
}

describe("a friend who still wants something", () => {
  it("calls once as Milo comes nearer, within some fourteen metres", () => {
    const { heard } = come(newCalls(), 25, 4);
    expect(heard.map(({ id }) => id)).toEqual(["olive"]);
    expect(heard[0].at).toBeLessThanOrEqual(14);
    expect(heard[0].at).toBeGreaterThan(9);
  });

  it("does not call after him as he goes away, nor when he only stands there", () => {
    expect(come(newCalls(), 6, 25).heard).toEqual([]);
    const calls = newCalls();
    for (let i = 0; i < 600; i++) expect(whoCalls(calls, [olive], { x: 0, y: 0, z: 10 }, 100 + i * DT, DT, true)).toBeNull();
  });

  it("does not call while something else is being said, but may once that is over", () => {
    const calls = newCalls();
    const { heard, now } = come(calls, 25, 11, { quiet: false });
    expect(heard).toEqual([]);
    expect(come(calls, 11, 5, { now }).heard).toHaveLength(1);
  });

  it("does not call again so soon, however often he goes to and fro", () => {
    const calls = newCalls();
    let now = 100;
    let heard = 0;
    for (let i = 0; i < 4; i++) {
      const near = come(calls, 16, 6, { now });
      const away = come(calls, 6, 16, { now: near.now });
      heard += near.heard.length + away.heard.length;
      now = away.now;
    }
    expect(now - 100).toBeLessThan(CALLS.again);
    expect(heard).toBe(1);
    expect(come(calls, 16, 6, { now: now + CALLS.again }).heard).toHaveLength(1);
  });

  it("is not joined by another one at once: two never call together", () => {
    const calls = newCalls();
    const { now } = come(calls, 25, 6);
    expect(come(calls, 14, 13, { now, friends: [{ ...dottie, x: 0 }] }).heard).toEqual([]);
    expect(CALLS.pause).toBeGreaterThanOrEqual(8);
  });

  it("is quiet when there is nothing more to do with them", () => {
    expect(come(newCalls(), 25, 4, { friends: [{ ...olive, asking: false }] }).heard).toEqual([]);
  });

  it("does not call to somebody high up over them, or far below", () => {
    const calls = newCalls();
    for (let far = 16; far > 6; far -= 0.1) expect(whoCalls(calls, [olive], { x: 0, y: 12, z: far }, 100 - far, DT, true)).toBeNull();
  });
});

describe("a friend whom Milo bumps into", () => {
  const TOUCH = 1.02;
  /** He runs or walks up to them and stays there. */
  const runInto = (speed: number, bump = newBump(), now = 50) => {
    let far = 3;
    let bumps = 0;
    for (let i = 0; i < 120; i++) {
      far = Math.max(TOUCH, far - speed * DT);
      now += DT;
      if (bumpedInto(bump, far, TOUCH, now, DT)) bumps++;
    }
    return { bumps, now };
  };

  it("notices it once, walking or running", () => {
    expect(runInto(3.6).bumps).toBe(1);
    expect(runInto(6.4).bumps).toBe(1);
  });

  it("does not notice somebody who only comes close softly, or stands there", () => {
    expect(runInto(0.6).bumps).toBe(0);
  });

  it("has to get over it first when it happens again and again", () => {
    const bump = newBump();
    const { now } = runInto(6.4, bump);
    // Half a second later.
    expect(runInto(20, bump, now - 3.5).bumps).toBe(0);
    expect(runInto(6.4, bump, now + 1).bumps).toBe(1);
  });
});
