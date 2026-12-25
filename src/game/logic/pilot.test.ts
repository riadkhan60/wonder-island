import { describe, expect, it } from "vitest";
import { angleDelta } from "@/game/core/math";
import { AIRFIELD_SKY } from "./airfieldSite";
import { ALONE, handsAlong, handsRound, handsTowards, handsUpTo, leftAlone, steered } from "./pilot";
import { PLANE, parkedPlane, stepPlane, type AirSpace, type Plane } from "./plane";

/** A sky with nothing in it. */
const EMPTY: AirSpace = {
  roads: { support: () => 0, ground: () => 0, surface: () => "road", deepWater: -Infinity, obstacles: [] },
  top: () => 0,
  flat: () => false,
  rounds: [],
  halls: [],
  edge: 1000,
  ceiling: 60,
};
const flying = (over: Partial<Plane> = {}): Plane => ({ ...parkedPlane({ x: 0, z: 0, yaw: 0 }, AIRFIELD_SKY), y: 12, level: 12, airborne: true, speed: PLANE.cruise, ...over });

describe("the hands that fly her by themselves", () => {
  it("tell a child who flies her from one who has let go", () => {
    const none = { steer: 0, throttle: 0, brake: 0 };
    for (const held of [{ steer: -0.2 }, { steer: 1 }, { throttle: 1 }, { brake: 0.4 }, { steer: 1, hop: true }]) expect(steered({ ...none, ...held })).toBe(true);
    // A stick that is not quite in its middle is nobody's hand, and a Loop takes neither the wheel nor a pedal.
    for (const held of [{}, { steer: 0.03 }, { steer: -0.03 }, { hop: true }]) expect(steered({ ...none, ...held })).toBe(false);
    expect(steered(null)).toBe(false);
  });

  it("take her over when she has been left alone for long enough, and a tap is as good as nothing at all", () => {
    const [fps, after] = [60, 5];
    /** She has been left alone for `from` seconds, and then something is held for so long, and let go for so long, over and over. */
    const alone = (from: number, held: number, free: number, times = 1): number => {
      let now = { idle: from, press: 0 };
      for (let k = 0; k < times; k++) {
        for (let i = 0; i < Math.round(held * fps); i++) now = leftAlone(now, true, 1 / fps, after);
        for (let i = 0; i < Math.round(free * fps); i++) now = leftAlone(now, false, 1 / fps, after);
      }
      return now.idle;
    };
    expect(alone(0, 0, 3)).toBeCloseTo(3, 5);
    // Taps, one after another: the time goes on as if there were none, and she stays in her own hands.
    expect(alone(0, 0.3, 0.7, 6)).toBeCloseTo(6, 5);
    expect(alone(40, ALONE.tap - 0.05, 0.2)).toBeGreaterThan(40);
    // A second is enough to have her, however long nobody did; and the longer it is held, the longer she is left alone afterwards.
    expect(alone(40, 1, 0)).toBeLessThan(after);
    expect(alone(40, 1, 0)).toBeGreaterThan(2);
    expect(alone(40, 1.5, 0)).toBeLessThan(alone(40, 1, 0));
    expect(alone(40, 2.1, 0)).toBe(0);
    expect(alone(0, 30, 0)).toBe(0);
    // Letting go begins every press anew.
    expect(leftAlone({ idle: 1, press: 3 }, false, 0.1, after).press).toBe(0);
    expect(leftAlone({ idle: 1, press: 3 }, true, 0.1, after).press).toBeCloseTo(3.1, 9);
  });

  it("bring her to any place in the air that is not right beside her, at its height, and straight", () => {
    for (let a = 0; a < 360; a += 20) {
      for (const y of [6, 12, 20]) {
        const angle = (a * Math.PI) / 180;
        const to = { x: Math.sin(angle) * 60, y, z: Math.cos(angle) * 60 };
        let plane = flying();
        let nearest = Infinity;
        let steered = 0;
        for (let i = 0; i < 60 * 12 && nearest > 2.5; i++) {
          const hands = handsTowards(plane, to);
          const far = Math.hypot(to.x - plane.x, to.z - plane.z);
          nearest = Math.min(nearest, Math.hypot(far, (to.y - plane.y) * 2));
          // Well on her way there is hardly anything left to steer.
          if (far > 6 && far < 25) steered = Math.max(steered, Math.abs(hands.steer));
          plane = stepPlane(plane, hands, 1 / 60, EMPTY).plane;
        }
        expect(nearest, `${a} at ${y}`).toBeLessThan(2.6);
        expect(steered, `${a} at ${y}`).toBeLessThan(0.3);
      }
    }
  });

  it("leave the pedals alone at the right height, so she neither bobs nor hums", () => {
    let plane = flying();
    let pressed = 0;
    for (let i = 0; i < 300; i++) {
      const hands = handsTowards(plane, { x: 0, y: 12.3, z: 400 });
      pressed += hands.throttle + hands.brake;
      plane = stepPlane(plane, hands, 1 / 60, EMPTY).plane;
    }
    expect(pressed).toBe(0);
    // One pedal at a time, and it lets go in time not to climb past.
    let most = 0;
    for (let i = 0; i < 400; i++) {
      const hands = handsTowards(plane, { x: 0, y: 22, z: 400 });
      expect(hands.throttle * hands.brake).toBe(0);
      plane = stepPlane(plane, hands, 1 / 60, EMPTY).plane;
      most = Math.max(most, plane.y);
    }
    expect(most).toBeLessThan(23);
    expect(plane.y).toBeGreaterThan(21);
  });

  it("bring her up to a place right beside her or behind her as well: she flies on until there is room to turn to it", () => {
    for (let a = 0; a < 360; a += 15) {
      for (const far of [5, 9, 14, 20, 30]) {
        const angle = (a * Math.PI) / 180;
        const to = { x: Math.sin(angle) * far, y: 12, z: Math.cos(angle) * far };
        let plane = flying();
        let took = 0;
        while (took < 30 && Math.hypot(to.x - plane.x, to.z - plane.z) > 2.6) {
          plane = stepPlane(plane, handsUpTo(plane, to), 1 / 60, EMPTY).plane;
          took += 1 / 60;
        }
        expect(took, `${a} degrees, ${far} m off`).toBeLessThan(11);
      }
    }
  });

  it("bring her on to a way as well, going the way it goes, from wherever she comes: not only to a place on it, and never round and round", () => {
    const [to, wrong] = [{ x: 20, y: 14, z: -30, dirX: Math.sin(0.7), dirZ: Math.cos(0.7) }, [] as string[]];
    for (let a = 0; a < 360; a += 30) {
      for (const far of [4, 12, 24, 45, 90]) {
        for (let yaw = 0; yaw < 6; yaw += 0.75) {
          const angle = (a * Math.PI) / 180;
          let plane = flying({ x: to.x + Math.sin(angle) * far, z: to.z + Math.cos(angle) * far, y: 26, level: 26, yaw });
          let took = 0;
          const there = () => Math.hypot(to.x - plane.x, to.z - plane.z) < 5 && Math.abs(plane.y - to.y) < 2 && Math.abs(angleDelta(plane.yaw, 0.7)) < 1.4;
          while (took < 40 && !there()) {
            plane = stepPlane(plane, handsAlong(plane, to), 1 / 60, EMPTY).plane;
            took += 1 / 60;
            // Its height she goes to at once, whichever way round she has to come.
            if (took > 4 && Math.abs(plane.y - to.y) > 2) wrong.push(`${a} degrees, ${far} m off, heading ${yaw}: at a height of ${plane.y.toFixed(0)}`);
          }
          if (took > 17 + far / PLANE.cruise) wrong.push(`${a} degrees, ${far} m off, heading ${yaw}: ${took.toFixed(1)} s`);
        }
      }
    }
    expect(wrong.slice(0, 9)).toEqual([]);
  });

  it("take her round a place in a ring, whichever way she was going, from inside it and from outside", () => {
    for (const from of [10, 24, 47, 70]) {
      for (const turn of [1, -1] as const) {
        for (const yaw of [0, 2, 4]) {
          const ring = { x: 100, z: -40, radius: 47, y: 17, turn };
          let plane = flying({ x: 100 + from, z: -40, yaw });
          let round = 0;
          for (let i = 0; i < 60 * 12; i++) {
            const was = Math.atan2(plane.x - ring.x, plane.z - ring.z);
            plane = stepPlane(plane, handsRound(plane, ring), 1 / 60, EMPTY).plane;
            if (i > 60 * 6) round += angleDelta(was, Math.atan2(plane.x - ring.x, plane.z - ring.z));
          }
          const name = `from ${from} m, ${turn}, heading ${yaw}`;
          expect(Math.abs(Math.hypot(plane.x - ring.x, plane.z - ring.z) - ring.radius), name).toBeLessThan(5);
          expect(Math.abs(plane.y - ring.y), name).toBeLessThan(1);
          expect(Math.sign(round), name).toBe(turn);
          // Without weaving: she goes round at her own pace.
          expect(Math.abs(round), name).toBeGreaterThan(((6 * PLANE.cruise) / 47) * 0.9);
        }
      }
    }
  });
});
