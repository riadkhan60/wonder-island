import { describe, expect, it } from "vitest";
import { createRng } from "@/game/core/rng";
import { TOLD_AGAIN, hurriedOn, mixedUp, movedAmong, newCastle, pickedNext, tickCastle, turnRests, type CastleEvent, type CastleState } from "./castleGame";
import { QUAY, stirred, turnDone } from "./quayGame";

type Asked = { type: "ask"; first: boolean };
const ask = (_: CastleState, first: boolean): Asked => ({ type: "ask", first });

/** Lets `seconds` go by, and says what was told and when. */
function wait(state: CastleState, from: number, seconds: number): { state: CastleState; heard: [number, string][] } {
  let s = state;
  const heard: [number, string][] = [];
  for (let i = 1; i <= seconds * 20; i++) {
    const step: { state: CastleState; events: (Asked | CastleEvent)[] } = tickCastle(s, from + i / 20, ask, (t) => t);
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

  it("moves what is picked out past the places that are empty, and stops at each end", () => {
    const at = (pick: number): CastleState => ({ ...newCastle(1, 5, 0, 2), pick, played: 7 });
    const open = [false, true, false, false, true, false];
    expect(movedAmong(at(1), "right", open)).toMatchObject({ pick: 4, since: 7 });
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
