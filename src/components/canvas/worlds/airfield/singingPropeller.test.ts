import { describe, expect, it } from "vitest";
import { wrapAngle } from "@/game/core/math";
import { CHIMES } from "@/game/world/airfield/layout";
import { apart } from "@/test/colours";
import { bounds, corners, facesOf, holes, lookingDownOn, out, ready, triangles } from "@/test/models";
import { GEM_RAINBOW } from "../../lib/palette";
import { buildChime } from "../../world/chimeModels";
import { GROUND } from "./palette";
import { SINGING_PROPELLER, WHIRR, whirr } from "./singingPropeller";

const { PI, hypot, max } = Math;
const model = buildChime("propellers");
const down = lookingDownOn(facesOf(model));
/** What is painted under a point of it: true where it takes the colour of its note. */
const own = (x: number, z: number) => down(x, z)!.is("#ffffff");

describe("a singing propeller", () => {
  it("is a propeller with three broad blades in the colour of its note, on a dark round plate", () => {
    ready(model);
    expect(triangles(model)).toBeLessThan(420);
    // Round and round half way out: blade, plate, blade, plate, blade, plate.
    const round = Array.from({ length: 180 }, (_, i) => own(Math.sin(((i + 0.4) / 180) * PI * 2) * 0.5, Math.cos(((i + 0.4) / 180) * PI * 2) * 0.5));
    expect(round.filter((mine, i) => mine !== round[(i + 1) % round.length])).toHaveLength(6);
    const share = round.filter(Boolean).length / round.length;
    expect(share).toBeGreaterThan(0.4);
    expect(share).toBeLessThan(0.7);
    expect(down(0, 0)!.is(SINGING_PROPELLER.hub)).toBe(true);
    // The plate shows between the blades, dark beside every note.
    const between = round.findIndex((mine) => !mine);
    const angle = ((between + 4.4) / 180) * PI * 2;
    expect(down(Math.sin(angle) * 0.5, Math.cos(angle) * 0.5)!.is(SINGING_PROPELLER.plate)).toBe(true);
    for (const colour of GEM_RAINBOW) expect(apart(colour, SINGING_PROPELLER.plate), colour).toBeGreaterThan(0.25);
  });

  it("shows the colour of its note on half of it or more, for whoever copies a tune", () => {
    let [mine, all] = [0, 0];
    for (let x = -1; x <= 1; x += 0.021) {
      for (let z = -1; z <= 1; z += 0.021) {
        if (hypot(x, z) > 0.96) continue;
        all++;
        if (own(x, z)) mine++;
      }
    }
    expect(mine / all).toBeGreaterThan(0.5);
    // Round its edge as well, so that it shows on the grass from every side.
    for (let i = 0; i < 24; i++) expect(own(Math.sin(i * 0.27) * 0.9, Math.cos(i * 0.27) * 0.9), `side ${i}`).toBe(true);
    expect(apart(SINGING_PROPELLER.rim, GROUND.grass)).toBeGreaterThan(0.15);
  });

  it("looks the same after a third of a turn, and all but the blades after any turn", () => {
    for (const [far, angle] of [[0.3, 0.2], [0.45, 1.1], [0.6, 2.4], [0.7, 4], [0.9, 5], [0.98, 6]]) {
      const at = (turn: number) => down(Math.sin(angle + turn) * far, Math.cos(angle + turn) * far)!.colour.getHexString();
      expect(at((PI * 2) / 3), `${far} ${angle}`).toBe(at(0));
      if (far > 0.85) for (let turn = 0; turn < 6; turn += 0.4) expect(at(turn), `${far} ${turn}`).toBe(at(0));
    }
  });

  it("lies in the grass, flat enough to step onto, with nothing to see through", () => {
    expect(holes(model, 400)).toEqual([]);
    const { min: low, max: high } = bounds(corners(model));
    expect(high.y).toBeLessThan(0.068);
    expect(low.y).toBeLessThan(-0.2);
    // The blades lie over the plate, as thick as a board, and inside the edge.
    const tips = corners(model).filter((p) => p.y > 0.03 && out(p) > 0.3);
    expect(max(...tips.map(out))).toBeLessThan(0.86);
    // Each is a little higher at the edge that goes first, as it turns to the left seen from above.
    const highest = tips.reduce((a, b) => (b.y > a.y ? b : a));
    const across = tips.filter((p) => Math.abs(out(p) - out(highest)) < 0.02).map((p) => ({ y: p.y, behind: wrapAngle(Math.atan2(highest.x, highest.z) - Math.atan2(p.x, p.z)) }));
    const trailing = across.filter(({ behind }) => behind > 0.9 && behind < 1.4);
    expect(trailing.length).toBeGreaterThan(0);
    for (const { y } of trailing) expect(y).toBeLessThan(highest.y - 0.005);
    expect(CHIMES).toHaveLength(8);
  });
});

describe("how a propeller whirrs on its note", () => {
  const run = (rate: number, seconds: number) => {
    let speed: number = WHIRR.full;
    let turned = 0;
    for (let i = 0; i < Math.round(seconds * rate); i++) {
      const step = whirr(speed, 1 / rate);
      speed = step.speed;
      turned += step.turned;
    }
    return { speed, turned };
  };

  it("spins up on the note and has slowed down to nothing when the next bar begins", () => {
    // Fast enough to be seen to whirr, slow enough not to flicker: no more than four blades a second pass a spot.
    expect((WHIRR.full * 3) / (PI * 2)).toBeLessThan(4);
    expect(run(60, 0.5).turned).toBeGreaterThan((PI * 2) / 5);
    expect(run(60, 2.5).speed).toBeLessThan(WHIRR.full * 0.03);
    const { turned } = run(60, 6);
    expect(turned).toBeGreaterThan(PI);
    expect(turned).toBeLessThan(PI * 3);
    expect(run(60, 6).speed).toBe(0);
  });

  it("turns as far on a slow screen as on a quick one", () => {
    for (const seconds of [0.3, 1, 2]) for (const rate of [30, 144]) expect(run(rate, seconds).turned).toBeCloseTo(run(60, seconds).turned, 1);
  });

  it("lies still until it sings", () => {
    expect(whirr(0, 0.016)).toEqual({ turned: 0, speed: 0 });
  });
});
