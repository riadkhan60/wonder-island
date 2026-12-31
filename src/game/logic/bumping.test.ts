import { describe, expect, it } from "vitest";
import { answerTo, newBumping, swell, BUMP, type Bumpable } from "./bumping";

const TOYS: readonly Bumpable[] = [
  { x: 0, y: 0, z: 0, radius: 1, tall: 2 },
  { x: 4, y: 0, z: 0, radius: 1, tall: 2 },
];

/** Which things answer as he goes from place to place at three metres a second, and when. */
function goes(places: readonly (readonly [x: number, feet: number])[], toys = TOYS, state = newBumping(), from = 0) {
  const answers: { i: number; at: number }[] = [];
  let now = from;
  for (let p = 1; p < places.length; p++) {
    const [[ax, ay], [bx, by]] = [places[p - 1], places[p]];
    const frames = Math.max(1, Math.round((Math.abs(bx - ax) / 3) * 60));
    for (let k = 0; k <= frames; k++) {
      now += 1 / 60;
      const i = answerTo(state, toys, ax + ((bx - ax) * k) / frames, ay + ((by - ay) * k) / frames, 0, now);
      if (i >= 0) answers.push({ i, at: now });
    }
  }
  return answers;
}

describe("something that answers when Milo bumps into it", () => {
  it("answers once, at the touch, however long he pushes against it, and again only after he has stepped away", () => {
    expect(goes([[-3, 0], [-1.4, 0], [-1.35, 0], [-1.4, 0]]).map((a) => a.i)).toEqual([0]);
    expect(goes([[-3, 0], [-1.4, 0], [-1.8, 0], [-1.4, 0]]).map((a) => a.i)).toEqual([0]);
    expect(goes([[-3, 0], [-1.4, 0], [-3, 0], [-1.4, 0]]).map((a) => a.i)).toEqual([0, 0]);
  });

  it("answers when he hops onto it as well, but not when he flies over it or walks on a bridge above", () => {
    expect(goes([[-3, 2], [0, 2]]).map((a) => a.i)).toEqual([0]);
    expect(goes([[-3, 3], [6, 3]])).toEqual([]);
    expect(goes([[-3, -3], [6, -3]])).toEqual([]);
  });

  it("says nothing where he only starts or is set down, until he has gone and come back", () => {
    expect(goes([[-1.4, 0], [-1.3, 0], [-1.4, 0]])).toEqual([]);
    expect(goes([[-1.4, 0], [-3, 0], [-1.4, 0]]).map((a) => a.i)).toEqual([0]);
  });

  it("is never heard more than three times a second, however close together the things stand; the next is heard a moment later", () => {
    const row = Array.from({ length: 30 }, (_, i) => ({ x: i * 0.4, y: 0, z: 0, radius: 0.1, tall: 1 }));
    const answers = goes([[-2, 0], [12, 0]], row);
    expect(answers.length).toBeGreaterThan(8);
    for (let k = 1; k < answers.length; k++) expect(answers[k].at - answers[k - 1].at).toBeGreaterThan(0.33);
  });
});

describe("how much bigger it is meanwhile", () => {
  it("is nothing before and after, most of all early on, and it never jumps", () => {
    expect(swell(-0.1)).toBe(0);
    expect(swell(0)).toBe(0);
    expect(swell(BUMP.seconds)).toBeCloseTo(0, 5);
    expect(swell(10)).toBe(0);
    let most = 0;
    for (let t = 0; t < BUMP.seconds; t += 0.01) {
      expect(Math.abs(swell(t + 0.01) - swell(t))).toBeLessThan(0.13);
      most = Math.max(most, swell(t));
    }
    expect(most).toBeCloseTo(1, 1);
  });
});
