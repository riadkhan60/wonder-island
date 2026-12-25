import { describe, expect, it } from "vitest";
import { TAU, angleDelta } from "@/game/core/math";
import { createRng, randRange } from "@/game/core/rng";
import { HELD, LITTLE_TAPS, SLOW_HANDS, anyButton, pointAt, slowly } from "@/test/airfieldGames";
import { newFair } from "./fairGame";
import { LOW, found, lowCraft, lowPlane, stepLow, type LowField, type LowGameState, type LowPlane } from "./lowFlight";
import { PLANE, planePose, type PlaneInput } from "./plane";

const FIELD: LowField = { x: 10, z: -40, halfX: 40, halfZ: 30, pace: 10, height: 12 };
/** So wide that nobody comes to its edge. */
const WIDE: LowField = { ...FIELD, halfX: 900, halfZ: 900 };
const NOTHING: PlaneInput = { steer: 0, throttle: 0, brake: 0 };
/** The stick pushed towards a direction on the map: 0 is north, a quarter turn is east. */
const push = (compass: number, far = 1): PlaneInput => {
  const [east, north] = [Math.sin(compass) * far, Math.cos(compass) * far];
  return { steer: east, throttle: Math.max(0, north), brake: Math.max(0, -north) };
};
/** Which way she flies, as the stick says it. */
const compass = (p: LowPlane) => Math.atan2(Math.sin(p.yaw), -Math.cos(p.yaw));
const start = (over: Partial<LowPlane> = {}): LowPlane => ({ ...lowPlane(FIELD, { x: FIELD.x, z: FIELD.z, yaw: 0 }), ...over });
function fly(from: LowPlane, seconds: number, hands: PlaneInput | null | ((p: LowPlane) => PlaneInput | null), { fps = 60, to = null, field = FIELD, late = false, look }: { fps?: number; to?: { x: number; z: number } | null; field?: LowField; late?: boolean; look?: (now: LowPlane, last: LowPlane) => void } = {}): LowPlane {
  let plane = from;
  for (let i = 0; i < Math.round(seconds * fps); i++) {
    const last = plane;
    plane = stepLow(plane, typeof hands === "function" ? hands(plane) : hands, 1 / fps, field, to, late);
    look?.(plane, last);
  }
  return plane;
}

describe("flying low over something to be looked at", () => {
  it("goes where the stick points on the map, from whichever way she flew before, by the shorter turn", () => {
    for (let from = 0; from < 8; from++) {
      for (let to = 0; to < 8; to++) {
        const yaw = (from / 8) * TAU;
        const way = (to / 8) * TAU;
        let turned = 0;
        const plane = fly(start({ yaw }), 2.6, push(way), { field: WIDE, look: (now, last) => (turned += Math.abs(angleDelta(last.yaw, now.yaw))) });
        expect(Math.abs(angleDelta(compass(plane), way)), `${from} to ${to}`).toBeLessThan(0.03);
        expect(turned).toBeLessThan(Math.PI + 0.1);
      }
    }
    // North is up, and east is to the right.
    expect(fly(start({ yaw: 0.4 }), 3, push(0)).z).toBeLessThan(FIELD.z - 12);
    expect(fly(start({ yaw: 0.4 }), 3, push(TAU / 4)).x).toBeGreaterThan(FIELD.x + 12);
    // A stick only just off its middle points nowhere.
    expect(Math.abs(angleDelta(fly(start({ yaw: 1 }), 2, push(0, 0.15), { field: WIDE }).yaw, 1))).toBeLessThan(1e-6);
    // Half a push is as good as a whole one.
    expect(Math.abs(angleDelta(compass(fly(start(), 2.6, push(1, 0.5), { field: WIDE })), 1))).toBeLessThan(0.03);
  });

  it("never stops and never jumps: a little slower in a bend, and into it and out of it softly", () => {
    let [slowest, quickest, sharpest] = [Infinity, 0, 0];
    const rng = createRng(4);
    let way = 0;
    fly(start(), 60, () => (rng() < 0.02 ? push((way = rng() * TAU)) : push(way)), {
      look: (now, last) => {
        const pace = Math.hypot(now.x - last.x, now.z - last.z) * 60;
        slowest = Math.min(slowest, pace);
        quickest = Math.max(quickest, pace);
        sharpest = Math.max(sharpest, Math.abs(now.turning - last.turning) * 60);
        expect(Math.abs(now.turning)).toBeLessThanOrEqual(LOW.turn + 1e-9);
      },
    });
    expect(slowest).toBeGreaterThan(FIELD.pace * 0.55);
    expect(slowest).toBeLessThan(FIELD.pace * 0.75);
    expect(quickest).toBeLessThan(FIELD.pace * 1.001);
    expect(sharpest).toBeLessThan(9.1);
  });

  it("flies straight on while nothing is touched, and after a quiet while finds her own way to what is asked for", () => {
    const to = { x: FIELD.x - 25, z: FIELD.z - 14 };
    const plane = fly(start({ yaw: 0 }), LOW.quiet - 0.5, NOTHING, { to, field: WIDE });
    // Straight on, as far as there is sky: long enough for a hand to come back to the stick, and not for ever.
    expect(plane.led).toBe(false);
    expect(fly(start({ yaw: 0 }), 4.5, NOTHING, { to, field: WIDE }).led).toBe(false);
    expect(fly(start({ yaw: 0 }), 9, NOTHING, { to, field: WIDE }).led).toBe(true);
    expect(plane.x).toBeCloseTo(FIELD.x, 0);
    const rng = createRng(9);
    for (let i = 0; i < 60; i++) {
      const goal = { x: FIELD.x + randRange(rng, -1, 1) * (FIELD.halfX - LOW.edge), z: FIELD.z + randRange(rng, -1, 1) * (FIELD.halfZ - LOW.edge) };
      const from = start({ x: FIELD.x + randRange(rng, -1, 1) * FIELD.halfX * 0.9, z: FIELD.z + randRange(rng, -1, 1) * FIELD.halfZ * 0.9, yaw: rng() * TAU });
      let nearest = Infinity;
      let there = Infinity;
      let t = 0;
      fly(from, 24, NOTHING, {
        to: goal,
        look: (now) => {
          t += 1 / 60;
          if (!now.led) return;
          nearest = Math.min(nearest, Math.hypot(now.x - goal.x, now.z - goal.z));
          if (nearest < 1.5) there = Math.min(there, t);
        },
      });
      expect(nearest, `${i}`).toBeLessThan(1.5);
      expect(there, `${i}`).toBeLessThan(LOW.quiet + 16);
    }
    // With nothing asked for she only flies on.
    expect(fly(start({ yaw: 0.3 }), 8, null).led).toBe(false);
  });

  it("goes where the child points at the first touch, is the child's after a press, and hers again only after another quiet while", () => {
    const to = { x: FIELD.x - 25, z: FIELD.z };
    const east = push(TAU / 4);
    const led = fly(start({ yaw: 0 }), LOW.quiet + 0.6, null, { to, field: WIDE });
    expect(led.led).toBe(true);
    const off = (plane: LowPlane) => Math.abs(angleDelta(compass(plane), TAU / 4));
    // A tap turns her for as long as it lasts, and then she finds her way again as if there had been none.
    const tapped = fly(led, 0.3, east, { to, field: WIDE });
    expect(off(tapped)).toBeLessThan(off(fly(led, 0.3, null, { to, field: WIDE })) - 0.08);
    expect(fly(tapped, 0.1, NOTHING, { to, field: WIDE }).led).toBe(true);
    const mine = fly(led, 2.6, east, { to, field: WIDE });
    expect(mine.led).toBe(false);
    expect(mine.idle).toBe(0);
    expect(off(mine)).toBeLessThan(0.03);
    expect(fly(mine, LOW.quiet - 0.3, NOTHING, { to, field: WIDE }).led).toBe(false);
    expect(fly(mine, LOW.quiet + 0.3, NOTHING, { to, field: WIDE }).led).toBe(true);
    // The button alone is no hand on the stick.
    expect(fly(led, 3, { ...NOTHING, hop: true }, { to, field: WIDE }).led).toBe(true);
  });

  it("finds her own way for a child who only taps, whichever way the stick is tapped", () => {
    const to = { x: FIELD.x - 25, z: FIELD.z - 14 };
    for (const [hold, every] of LITTLE_TAPS) {
      let t = 0;
      let there = Infinity;
      fly(start({ yaw: 0 }), 24, anyButton<LowPlane>(hold, every, 3, () => t), {
        to,
        look: (now) => {
          t += 1 / 60;
          if (Math.hypot(now.x - to.x, now.z - to.z) < 2.5) there = Math.min(there, t);
        },
      });
      expect(there, `${hold} of ${every}`).toBeLessThan(20);
    }
  });

  it("goes to what is asked for whatever is pressed once it has been looked for long enough, and is the child's again right after", () => {
    const to = { x: FIELD.x - 25, z: FIELD.z - 14 };
    for (const hands of HELD) {
      let near = Infinity;
      fly(start({ yaw: 0 }), 12, hands, { to, late: true, look: (now) => (near = Math.min(near, Math.hypot(now.x - to.x, now.z - to.z))) });
      expect(near, JSON.stringify(hands)).toBeLessThan(1.5);
    }
    // Then she finds her own way, as if nobody had touched her: and with nothing to go to there is no way to find.
    const east = push(TAU / 4);
    expect(fly(start(), 1, east, { to, late: true }).led).toBe(true);
    expect(fly(start(), 1, east, { late: true }).led).toBe(false);
    expect(Math.abs(angleDelta(compass(fly(start(), 2.6, east, { late: true, field: WIDE })), TAU / 4))).toBeLessThan(0.03);
    const after = fly(fly(start(), 1, east, { to, late: true }), 2.6, east, { to, field: WIDE });
    expect(after.led).toBe(false);
    expect(Math.abs(angleDelta(compass(after), TAU / 4))).toBeLessThan(0.03);
  });

  it("takes whoever had to be flown to a thing to the next one sooner, and leaves whoever has found it all the time there is", () => {
    const game = { ...newFair(1, 1, 0, 3), plane: start(), pressed: false, sought: 7, late: false, played: 20 } satisfies LowGameState;
    const left = (s: LowGameState) => 16 + LOW.seeks - (s.played - s.sought);
    expect(left(found(game, 16))).toBe(16 + LOW.seeks);
    expect(left(found({ ...game, late: true, played: 40 }, 16))).toBe(LOW.sooner);
    expect(LOW.sooner).toBeLessThan(16);
    // But not at once: there is time to look for it, and to fly some of the way there oneself.
    expect(LOW.sooner).toBeGreaterThanOrEqual(10);
    expect(found({ ...game, late: true }, 16).late).toBe(false);
  });

  it("goes in to what is asked for once she has been steered all the way round it, so that nobody circles for ever", () => {
    const rng = createRng(17);
    for (const [late, every] of SLOW_HANDS) {
      for (let i = 0; i < 30; i++) {
        const to = { x: FIELD.x + randRange(rng, -1, 1) * (FIELD.halfX - LOW.edge - 3), z: FIELD.z + randRange(rng, -1, 1) * (FIELD.halfZ - LOW.edge - 3) };
        const from = start({ x: FIELD.x + randRange(rng, -1, 1) * FIELD.halfX * 0.8, z: FIELD.z + randRange(rng, -1, 1) * FIELD.halfZ * 0.8, yaw: rng() * TAU });
        let there = Infinity;
        let t = 0;
        let led = false;
        fly(from, 32, slowly((p: LowPlane) => pointAt(p, to, i % 2 === 1), late, every), {
          to,
          look: (now) => {
            t += 1 / 60;
            led ||= now.led;
            if (Math.hypot(now.x - to.x, now.z - to.z) < 2) there = Math.min(there, t);
          },
        });
        expect(there, `${late} s late, ${i}`).toBeLessThan(30);
        // It is still the child who flies her there: whatever she may do only by herself, she does not do.
        expect(led).toBe(false);
      }
    }
  });

  it("obeys whoever steers her away from there, or round anything else, at any time", () => {
    // Round and round a place on purpose, with the wheel turned by hand.
    const to = { x: FIELD.x, z: FIELD.z };
    const round = (middle: { x: number; z: number }, far: number) => (p: LowPlane) => {
      const way = Math.atan2(p.x - middle.x, p.z - middle.z) + 0.6;
      return pointAt(p, { x: middle.x + Math.sin(way) * far, z: middle.z + Math.cos(way) * far });
    };
    const other = { x: FIELD.x + 22, z: FIELD.z };
    const circling = (asked: { x: number; z: number } | null) => fly(start({ x: other.x + 8, z: other.z, yaw: 0 }), 14, round(other, 8), { to: asked, field: WIDE });
    expect(circling(to)).toMatchObject({ x: circling(null).x, z: circling(null).z });
    // Once round what is asked for, and then away from it: she turns away at once.
    let gone = fly(start({ x: to.x + 7, z: to.z, yaw: 0 }), 5, round(to, 7), { to, field: WIDE });
    let furthest = 0;
    for (let i = 0; i < 90; i++) {
      gone = stepLow(gone, pointAt(to, gone), 1 / 60, WIDE, to);
      furthest = Math.max(furthest, Math.hypot(gone.x - to.x, gone.z - to.z));
    }
    expect(Math.hypot(gone.x - to.x, gone.z - to.z)).toBe(furthest);
    expect(furthest).toBeGreaterThan(17);
  });

  it("is turned round softly by the wind at the edge of the sky, however hard she is steered out of it", () => {
    for (let k = 0; k < 16; k++) {
      let out = -Infinity;
      let sharpest = 0;
      fly(start(), 40, push((k / 16) * TAU), {
        look: (now, last) => {
          out = Math.max(out, Math.abs(now.x - FIELD.x) - FIELD.halfX, Math.abs(now.z - FIELD.z) - FIELD.halfZ);
          sharpest = Math.max(sharpest, Math.abs(now.turning - last.turning) * 60);
        },
      });
      expect(out, `${k}`).toBeLessThan(0);
      expect(sharpest).toBeLessThan(9.1);
    }
    const rng = createRng(21);
    let way = 0;
    let out = -Infinity;
    fly(start(), 240, () => (rng() < 0.01 ? push((way = rng() * TAU)) : push(way)), { look: (now) => (out = Math.max(out, Math.abs(now.x - FIELD.x) - FIELD.halfX, Math.abs(now.z - FIELD.z) - FIELD.halfZ)) });
    expect(out).toBeLessThan(0);
    // And nobody who has let go is blown out of it either.
    out = -Infinity;
    for (let k = 0; k < 16; k++) fly(start({ yaw: (k / 16) * TAU }), 30, NOTHING, { look: (now) => (out = Math.max(out, Math.abs(now.x - FIELD.x) - FIELD.halfX, Math.abs(now.z - FIELD.z) - FIELD.halfZ)) });
    expect(out).toBeLessThan(0);
  });

  it("flies the same way at any number of pictures a second, and takes no leap after a pause", () => {
    const hands = (p: LowPlane) => push(p.x > FIELD.x + 10 ? -1.9 : 1.2);
    const ends = [30, 45, 60, 90, 144].map((fps) => fly(start(), 12, hands, { fps }));
    for (const end of ends) expect(Math.hypot(end.x - ends[2].x, end.z - ends[2].z)).toBeLessThan(2.5);
    // Even in the few big steps of a picture that stutters she turns as she always does.
    const [smooth, rough] = [60, 10].map((fps) => fly(start({ yaw: 0 }), 2, push(-1.4), { fps, field: WIDE }));
    expect(Math.hypot(smooth.x - rough.x, smooth.z - rough.z)).toBeLessThan(0.05);
    const plane = start();
    const after = stepLow(plane, push(0), 60, FIELD, null);
    expect(Math.hypot(after.x - plane.x, after.z - plane.z)).toBeLessThan(FIELD.pace * 0.11);
    expect(stepLow(plane, push(0), 0, FIELD, null)).toEqual(plane);
  });

  it("is drawn level at the height of the field, leaning into her bends as Buttercup does", () => {
    const drawn = (plane: LowPlane) => planePose(lowCraft(plane, FIELD));
    const right = drawn(fly(start({ yaw: 0 }), 0.5, push(-TAU / 4)));
    expect(right.y).toBe(FIELD.height);
    expect(right.pitch).toBe(0);
    // She flies south there, so west is to her right.
    expect(right.lean).toBeGreaterThan(0.2);
    expect(right.lean).toBeLessThanOrEqual(PLANE.leanMost);
    expect(drawn(fly(start({ yaw: 0 }), 0.5, push(TAU / 4))).lean).toBeCloseTo(-right.lean, 5);
    expect(drawn(start()).lean).toBeCloseTo(0, 6);
    const plane = fly(start({ yaw: 1 }), 0.4, push(2));
    expect(drawn(plane)).toMatchObject({ x: plane.x, z: plane.z, yaw: plane.yaw });
    expect(lowCraft(plane, FIELD)).toMatchObject({ airborne: true, speed: plane.speed, lift: 0, touching: false });
  });
});
