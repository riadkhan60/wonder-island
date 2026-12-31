/** What the water mirrors: the sky by its own sum, faintly under one's feet and well far off, and never so much that the water loses its colour. */
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { given, returned, worksOut } from "@/test/glsl";
import { SKY_SUM } from "../world/skySum";
import { MIRROR_SUMS, mirrorOn, mirrorsAt, STIRRED, tintOf } from "./mirror";

describe("how much is seen in the water", () => {
  it("is about a tenth looking straight down and about a half looking along it", () => {
    expect(mirrorsAt(1)).toBeCloseTo(0.1, 2);
    expect(mirrorsAt(0)).toBeCloseTo(0.5, 1);
  });

  it("grows the flatter one looks, and is little where one looks down at Milo's feet", () => {
    for (let down = 1; down > 0; down -= 0.05) expect(mirrorsAt(down - 0.05)).toBeGreaterThan(mirrorsAt(down));
    // The camera stands 5.4 m above his feet and 8.7 m behind them.
    expect(mirrorsAt(5.4 / Math.hypot(5.4, 8.7))).toBeLessThan(0.25);
  });

  it("is worked out by the graphics card as it is here", () => {
    const card = worksOut(returned(MIRROR_SUMS, "mirrorsAt"), "down");
    for (const down of [0, 0.1, 0.3, 0.6, 1]) expect(card(down)).toBeCloseTo(mirrorsAt(down), 3);
  });
});

describe("the sky in the water", () => {
  it("is worked out by the words the sky itself is painted with", () => {
    expect(MIRROR_SUMS).toContain(SKY_SUM);
  });

  it("is looked for a little higher up than it would be: at the horizon it is pale, and would take the blue out of the water", () => {
    const height = (over: number) => worksOut(/skyAt\( normalize\( vec3\( over\.x, (.+), over\.z \) \) \)/.exec(mirrorOn())![1], "over")({ y: over });
    // From about 0.2 on nothing of the pale band is left (see the sum of the sky).
    expect(height(0)).toBeGreaterThan(0.18);
    expect(height(0)).toBeLessThan(0.3);
    expect(height(1)).toBeLessThanOrEqual(1);
    // A wave may lean so far that it would mirror what is under the water: it shows the sky as well.
    expect(height(-0.2)).toBeCloseTo(height(0.2), 9);
  });

  it("comes back in the colour of the water it lies on, as bright as before", () => {
    // The turquoise of the shallows, as strong as it can be: the red goes, and the brightest of the three stays.
    const tint = tintOf("#7fd8d0");
    const shallow = new THREE.Color("#7fd8d0");
    expect(Math.max(tint.r, tint.g, tint.b)).toBeCloseTo(1, 9);
    expect(tint.r).toBeLessThan(0.5);
    expect(tint.r).toBeGreaterThan(shallow.r / shallow.g - 1e-9);
    // Water without a colour takes none away.
    expect(tintOf("#ffffff").toArray()).toEqual([1, 1, 1]);
    expect(mirrorOn()).toMatch(/seen = skyAt\([^;]+\) \* uTint;/);
  });

  it("lies on the water like a film: the less is seen through it the more it mirrors, and neither gets brighter than it is", () => {
    const text = mirrorOn();
    const whole = worksOut(given(text, "whole"), "body", "mirrors");
    const color = worksOut(/\n\s+color = ([^;]+);/.exec(text)![1], "color", "body", "seen", "mirrors", "whole");
    for (const [body, mirrors] of [[0.6, 0.1], [0.6, 0.5], [0.93, 0.3], [1, 0.4]]) {
      // The picture then puts it over the ground like any see-through thing: colour times how much of it there is.
      const all = whole(body, mirrors);
      const onScreen = (water: number, seen: number, ground: number) => color(water, body, seen, mirrors, all) * all + ground * (1 - all);
      expect(all).toBeCloseTo(1 - (1 - body) * (1 - mirrors), 9);
      expect(onScreen(0.4, 0.9, 0.2)).toBeCloseTo(0.9 * mirrors + (1 - mirrors) * (0.4 * body + 0.2 * (1 - body)), 9);
    }
  });
});

describe("the water that mirrors without ripples", () => {
  it("is stirred a little all the same, or it would be glass", () => {
    const lean = /vec2 lean = vec2\( ([^;]+) \) \* ([0-9.]+);/.exec(STIRRED)!;
    expect(Number(lean[2])).toBeGreaterThan(0.01);
    expect(Number(lean[2])).toBeLessThan(0.08);
    // It moves by the game's own clock, slowly.
    expect(STIRRED).toContain("time");
    expect(STIRRED).not.toContain("uTime");
  });
});
