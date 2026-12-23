import { describe, expect, it } from "vitest";
import { TOLD_AGAIN, newCastle, tickCastle, type CastleEvent, type CastleState } from "./castleGame";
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
});
