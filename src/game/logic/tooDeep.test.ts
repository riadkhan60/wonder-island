/** What a child hears where the water is too deep for Milo. */
import { describe, expect, it } from "vitest";
import { TOO_DEEP, deepLine, newDeep, pushOut } from "./tooDeep";

const DT = 1 / 60;

/** Pushes on for so many seconds, and says at which moments something was heard. */
function push(seconds: number, deep = newDeep(), from = 0, held = true) {
  const heard: [number, string][] = [];
  for (let t = 0; t < seconds; t += DT) {
    const what = pushOut(deep, held, from + t, DT);
    if (what) heard.push([from + t, what]);
  }
  return heard;
}

describe("the water that is too deep", () => {
  it("answers whoever goes on pushing: at once with words, then with a soft splash now and then", () => {
    const heard = push(20);
    expect(heard[0][0]).toBeCloseTo(TOO_DEEP.pushes, 1);
    expect(heard.map(([, what]) => what)).toEqual(["say", ...Array(heard.length - 1).fill("splash")]);
    for (let i = 1; i < heard.length; i++) expect(heard[i][0] - heard[i - 1][0]).toBeGreaterThan(2);
  });

  it("says nothing to one who only touches it, or walks along the shore", () => {
    const deep = newDeep();
    for (let i = 0; i < 20; i++) expect([...push(0.4, deep, i), ...push(0.6, deep, i + 0.4, false)]).toEqual([]);
  });

  it("says it again only much later", () => {
    const deep = newDeep();
    push(1, deep);
    push(1, deep, 1, false);
    expect(push(1, deep, 10).map(([, what]) => what)).toEqual(["splash"]);
    push(1, deep, 11, false);
    expect(push(1, deep, 60).map(([, what]) => what)).toEqual(["say"]);
  });

  it("tells where to go instead", () => {
    expect(deepLine("forest")).toBe("That is deep! Let's go back to dry land.");
    expect(deepLine("reef")).toBe("That is deep! Let's go back to the reef.");
  });
});
