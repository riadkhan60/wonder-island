import { describe, expect, it } from "vitest";
import { AGAIN_MOST, newMatWait, passWait, touchWait, type MatHelp, type MatWait } from "./matWait";
import { WAIT } from "./waiting";

/** Lets seconds go by a tenth at a time, and tells what came when. */
function sit(wait: MatWait, seconds: number): [at: number, what: MatHelp][] {
  const came: [number, MatHelp][] = [];
  for (let i = 1; i <= Math.round(seconds * 10); i++) {
    const what = passWait(wait, 0.1);
    if (what) came.push([Math.round(i) / 10, what]);
  }
  return came;
}

describe("a child who only looks at the mat", () => {
  it("hears the task again after twelve seconds, is shown the place after twenty-five, and is then left in peace", () => {
    const came = sit(newMatWait(), 300);
    expect(came.map(([, what]) => what)).toEqual(["again", "help"]);
    expect(came[0][0]).toBeCloseTo(WAIT.again, 0);
    expect(came[1][0]).toBeCloseTo(WAIT.help, 0);
  });

  it("is waited for anew after every touch", () => {
    const wait = newMatWait();
    expect(sit(wait, WAIT.again - 1)).toEqual([]);
    touchWait(wait);
    expect(sit(wait, WAIT.again - 1)).toEqual([]);
    expect(sit(wait, 2).map(([, what]) => what)).toEqual(["again"]);
  });

  it("is told the task by itself no more than twice in a round; what hops and what glows still comes", () => {
    const wait = newMatWait();
    const came: MatHelp[] = [];
    for (let i = 0; i < 4; i++) {
      came.push(...sit(wait, WAIT.help + 1).map(([, what]) => what));
      touchWait(wait);
    }
    expect(AGAIN_MOST).toBe(2);
    expect(came).toEqual(["again", "help", "again", "help", "hop", "help", "hop", "help"]);
  });
});
