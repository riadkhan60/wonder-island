/** Whoever has never walked is told how: twice, and only while nobody does anything. */
import { describe, expect, it } from "vitest";
import { FIRST_STEPS, howToWalk, waitForSteps, type Waiting } from "./firstSteps";

/** The seconds at which it is said, when he stands for a minute; `busy` says when somebody does something. */
function toldAt(busy: (at: number) => boolean = () => false, sent: (at: number) => boolean = () => false): number[] {
  let waiting: Waiting = { stood: 0, told: 0 };
  const told: number[] = [];
  for (let at = 0.25; at <= 60; at += 0.25) {
    const next = waitForSteps(waiting, 0.25, busy(at), sent(at));
    waiting = next;
    if (next.tell) told.push(at);
  }
  return told;
}

describe("the first steps", () => {
  it("are explained after a while, once more later, and then nobody is bothered again", () => {
    expect(toldAt()).toEqual([...FIRST_STEPS.sayAfter]);
  });

  it("are not explained to somebody who is just trying: that time does not count", () => {
    expect(toldAt((at) => at <= 6)).toEqual([14, 31]);
    expect(toldAt(() => true)).toEqual([]);
  });

  it("are not explained while Milo is on his way to something a child has touched, and the wait begins anew after it", () => {
    const never = () => false;
    expect(toldAt(never, (at) => at > 6 && at <= 12)).toEqual([20, 37]);
    // Once it has been said, only the time since then is waited for again.
    expect(toldAt(never, (at) => at > 20 && at <= 24)).toEqual([8, 41]);
  });

  it("are told with what is on the screen: the blue ball for a thumb, the arrow for a key", () => {
    expect(howToWalk("forest", true)).toBe("Push the blue ball up, and Milo walks to the star!");
    expect(howToWalk("forest", false)).toBe("Press the up arrow, and Milo walks to the star!");
    expect(howToWalk("snow", true)).toBe("Push the blue ball up, and Milo walks!");
    expect(howToWalk("reef", true)).toBe("Push the blue ball up, and Milo swims!");
  });
});
