import { describe, expect, it } from "vitest";
import { angleDelta } from "@/game/core/math";
import { AIRFIELD_SKY } from "./airfieldSite";
import { handsOn, handsRound, handsTowards, handsUpTo } from "./pilot";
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
    expect(handsOn(null)).toBe(false);
    expect(handsOn(none)).toBe(false);
    // A stick that is not quite in its middle is nobody's hand.
    expect(handsOn({ ...none, steer: 0.03 })).toBe(false);
    for (const held of [{ steer: -0.2 }, { steer: 1 }, { throttle: 1 }, { brake: 0.4 }, { hop: true }]) expect(handsOn({ ...none, ...held })).toBe(true);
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
