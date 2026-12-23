import { describe, expect, it } from "vitest";
import { createRng } from "@/game/core/rng";
import { HUSH, TOLD_AGAIN, goesOn, hurriedOn, mixedUp, movedAmong, newCastle, pickedNext, pressedTwice, tickCastle, turnRests, type CastleEvent, type CastleState } from "./castleGame";
import { QUAY, stepDone, stirred, tried, turnDone } from "./quayGame";

type Asked = { type: "ask"; first: boolean };
const ask = (_: CastleState, first: boolean): Asked => ({ type: "ask", first });

/** Lets `seconds` go by, and says what was told and when. `talking` is whether somebody is being heard to talk so many seconds on. */
function wait(state: CastleState, from: number, seconds: number, talking: (at: number) => boolean = () => false): { state: CastleState; heard: [number, string][] } {
  let s = state;
  const heard: [number, string][] = [];
  for (let i = 1; i <= seconds * 20; i++) {
    const step: { state: CastleState; events: (Asked | CastleEvent)[] } = tickCastle(s, from + i / 20, ask, (t) => t, talking(i / 20));
    s = step.state;
    for (const e of step.events) heard.push([Math.round(i / 20), e.type]);
  }
  return { state: s, heard };
}

describe("what the castle's games of words have in common", () => {
  it("asks, tells again every twelve seconds for as long as nothing comes of it, and helps", () => {
    const { heard } = wait(newCastle(1, 5, 0, 3), 0, 64);
    expect(heard).toEqual([
      [0, "ask"],
      [12, "remind"],
      [25, "glow"],
      [37, "remind"],
      [49, "remind"],
      [61, "remind"],
    ]);
    expect(TOLD_AGAIN).toBeGreaterThanOrEqual(8);
    expect(TOLD_AGAIN).toBeLessThanOrEqual(14);
  });

  it("counts from the last thing the child did, and never tells twice within a few seconds", () => {
    let { state } = wait(newCastle(1, 5, 0, 3), 0, 10);
    state = stirred(state);
    const { heard } = wait(state, 10, 50);
    expect(heard.map(([at]) => at)).toEqual([12, 25, 37, 49]);
    for (let i = 1; i < heard.length; i++) expect(heard[i][0] - heard[i - 1][0]).toBeGreaterThan(8);
  });

  it("counts a look at something else for half of the time gone by: a child who only ever looks is told as well, and helped", () => {
    for (const every of [0.15, 0.5, 2, 5, 9, 11, 16]) {
      let s: CastleState = newCastle(1, 5, 0, 3);
      const heard: [number, string][] = [];
      for (let i = 1; i <= 200 * 20; i++) {
        const step = tickCastle<CastleState, Asked>(s, i / 20, ask, (t) => t);
        s = step.state;
        for (const e of step.events) heard.push([i / 20, e.type]);
        if (Math.floor(i / 20 / every) > Math.floor((i - 1) / 20 / every)) s = movedAmong(s, s.pick === 0 ? "right" : "left", [true, true]);
      }
      const what = `a look every ${every} s: ${heard.map(([at, type]) => `${at} ${type}`).join(", ")}`;
      expect(heard[1][0], what).toBeGreaterThan(TOLD_AGAIN - 0.1);
      expect(heard[1][0], what).toBeLessThan(2 * TOLD_AGAIN + 0.1);
      expect(heard.find(([, type]) => type === "glow")![0], what).toBeLessThan(2 * QUAY.litTime + 0.1);
      for (let i = 2; i < heard.length; i++) {
        expect(heard[i][0] - heard[i - 1][0], what).toBeGreaterThan(5.5);
        expect(heard[i][0] - heard[i - 1][0], what).toBeLessThan(18.5);
      }
    }
  });

  it("takes a press for the second half of the last one, for a moment after anything has come of that, right or wrong", () => {
    const later = (state: CastleState, seconds: number): CastleState => ({ ...state, played: state.played + seconds });
    const begun: CastleState = { ...newCastle(1, 5, 0, 2), played: 7 };
    expect(pressedTwice(begun)).toBe(false);
    for (const did of [stepDone(begun), tried(begun).state]) {
      expect(pressedTwice(later(did, 0.1))).toBe(true);
      expect(pressedTwice(later(did, 0.38))).toBe(true);
      expect(pressedTwice(later(did, 0.45))).toBe(false);
      // Whoever has picked out something else since means it.
      expect(pressedTwice(movedAmong(later(did, 0.1), "right", [true, true]))).toBe(false);
    }
  });

  it("says nothing of the kind while a turn is being cheered, or once the round is over", () => {
    const begun = wait(newCastle(1, 5, 0, 1), 0, 1).state;
    const { state, heard } = wait(turnDone(begun), 1, 60);
    expect(heard.map(([, what]) => what)).toEqual(["finish", "done"]);
    expect(heard[0][0]).toBe(Math.round(QUAY.rest));
    expect(state.phase).toBe("done");
  });

  it("rests longer where there is something to hear, and goes on sooner when asked, but never before the cheer is seen", () => {
    const begun = wait(newCastle(1, 5, 0, 2), 0, 1).state;
    const long = wait(turnRests(begun, 6), 1, 20);
    expect(long.heard[0]).toEqual([6, "ask"]);
    // Asked at once it does not go on yet; a moment later it does.
    const early = hurriedOn(turnRests(begun, 6));
    expect(wait(early, 1, 20).heard[0]).toEqual([6, "ask"]);
    const later = hurriedOn(wait(turnRests(begun, 6), 1, 2).state);
    expect(wait(later, 3, 20).heard[0]).toEqual([0, "ask"]);
    // In the middle of a turn, asking to go on changes nothing.
    expect(hurriedOn(begun)).toBe(begun);
  });

  it("does not go on while a friend is still talking of the last turn, waits a breath after them, and never for ever", () => {
    const begun = wait(newCastle(1, 5, 0, 2), 0, 1).state;
    const cheered = turnRests(begun);
    // Nobody talks: on it goes after its rest.
    expect(wait(cheered, 1, 30).heard[0]).toEqual([QUAY.rest, "ask"]);
    // Somebody talks for five seconds: after them, and not a moment sooner.
    const until = (seconds: number) => {
      let s = cheered;
      for (let i = 1; i <= 60 * 20; i++) {
        const step = tickCastle<CastleState, Asked>(s, 1 + i / 20, ask, (t) => t, i / 20 <= seconds);
        s = step.state;
        if (step.events.length > 0) return i / 20;
      }
      return Infinity;
    };
    for (const seconds of [2.5, 5, 9]) {
      expect(until(seconds) - seconds, `after ${seconds} s of talk`).toBeGreaterThan(HUSH.breath - 0.1);
      expect(until(seconds) - seconds, `after ${seconds} s of talk`).toBeLessThan(HUSH.breath + 0.15);
    }
    // Over before the rest is, it changes nothing.
    expect(until(1)).toBeCloseTo(QUAY.rest, 1);
    // A voice that never ends holds nobody up for good.
    expect(until(1000)).toBeLessThan(QUAY.rest + HUSH.most + 0.2);
    expect(HUSH.most).toBeGreaterThanOrEqual(10);
    expect(HUSH.most).toBeLessThanOrEqual(15);
  });

  it("waits for nobody once the child wants to go on, and tells that they do", () => {
    const begun = wait(newCastle(1, 5, 0, 2), 0, 1).state;
    const talked = wait(turnRests(begun), 1, 4, () => true).state;
    expect(talked.phase).toBe("rest");
    const on = goesOn(talked);
    expect(on.events).toEqual([{ type: "onward" }]);
    expect(wait(on.state, 5, 5, () => true).heard[0]).toEqual([0, "ask"]);
    // Too soon, or in the middle of a turn, nothing comes of it and nothing is told.
    const soon = turnRests(begun);
    expect(goesOn(soon)).toEqual({ state: soon, events: [] });
    expect(goesOn(begun)).toEqual({ state: begun, events: [] });
    // Pressed again and again, it is told once.
    expect(goesOn(on.state).events).toEqual([]);
    // The next turn's rest waits again.
    const next = wait(on.state, 5, 1, () => true).state;
    expect(next.phase).toBe("play");
    expect(wait(turnRests(next), 6, 6, () => true).heard).toEqual([]);
  });

  it("holds up nobody who is still choosing: talk or no talk, a turn goes on", () => {
    const begun = newCastle(1, 5, 0, 3);
    expect(wait(begun, 0, 64, () => true).heard).toEqual(wait(begun, 0, 64).heard);
  });

  it("moves what is picked out past the places that are empty, and stops at each end", () => {
    const at = (pick: number): CastleState => ({ ...newCastle(1, 5, 0, 2), pick, played: 7 });
    const open = [false, true, false, false, true, false];
    expect(movedAmong(at(1), "right", open)).toMatchObject({ pick: 4, since: 3.5 });
    expect(movedAmong(at(4), "left", open).pick).toBe(1);
    const end = at(4);
    expect(movedAmong(end, "right", open)).toBe(end);
    expect(movedAmong(at(1), "left", open).pick).toBe(1);
    // Something was taken from where the pick was: on to the next, or back if that was the last.
    expect(pickedNext(at(2), open).pick).toBe(4);
    expect(pickedNext(at(5), open).pick).toBe(4);
    expect(pickedNext(at(0), [false, false]).pick).toBe(0);
  });

  it("mixes things up so that they are never in order, and the first may be anywhere", () => {
    for (const count of [3, 4, 5]) {
      const rng = createRng(count);
      const first = Array.from({ length: count }, () => 0);
      const orders = new Set<string>();
      for (let i = 0; i < 900; i++) {
        const order = mixedUp(rng, count);
        expect([...order].sort()).toEqual(Array.from({ length: count }, (_, at) => at));
        orders.add(order.join(" "));
        first[order.indexOf(0)]++;
      }
      expect(orders.has(Array.from({ length: count }, (_, at) => at).join(" "))).toBe(false);
      for (const times of first) expect(Math.abs(times / 900 - 1 / count)).toBeLessThan(0.06);
    }
  });
});
