import { describe, expect, it } from "vitest";
import { GREAT_GEARS } from "@/game/world/city/greatGears";
import { BALLOON, CHIMES, GEMS, HOUSES, JOEYS, LAMPS, LETTER_HOUSE, NPCS, POSTS, ROBOTS, STANDING, STARS, TOWER, TOWER_BALCONY, supportHeight } from "@/game/world/city/layout";
import { AVENUE, GEAR_TRAIN_Z, HOUSE_HALF, LAMP_SITES, TOWER_SITE } from "@/game/world/city/sites";
import { TUBE, TUBE_LINE, TUBE_STOPS } from "@/game/world/city/tube";
import { CABLE_CAR, CABIN_PATH } from "@/game/world/peaks/courses";
import { CABLE_REACH, rideDuration, startCableRide } from "./cableRide";
import { rideLine } from "./rideLines";
import { TUBE_TIME, tubeAt, tubeOver, tubeStopNear } from "./letterTube";

const first = TUBE_LINE[0];
const last = TUBE_LINE[TUBE_LINE.length - 1];
const LENGTH = TUBE_LINE.slice(1).reduce((sum, p, i) => sum + Math.hypot(p.x - TUBE_LINE[i].x, p.y - TUBE_LINE[i].y, p.z - TUBE_LINE[i].z), 0);
/** The nearest the middle of the tube comes to a place on the map, below a height. */
const nearest = (x: number, z: number, below = Infinity, from: typeof TUBE_LINE = TUBE_LINE) => Math.min(...from.filter((p) => p.y - TUBE.radius < below).map((p) => Math.hypot(p.x - x, p.z - z)), Infinity);

describe("the letter tube across the city", () => {
  it("runs from the front of the Letter House up through its roof, over the rooftops, and down to the tower's balcony", () => {
    expect(Math.hypot(first.x - LETTER_HOUSE.x, first.z - LETTER_HOUSE.z)).toBeLessThan(LETTER_HOUSE.radius + 0.6);
    expect(first.x).toBeGreaterThan(LETTER_HOUSE.x + 2);
    expect(first.y - TUBE.radius).toBeGreaterThan(supportHeight(first.x + 1, first.z) + 0.05);
    expect(first.y - TUBE.radius).toBeLessThan(supportHeight(first.x + 1, first.z) + 0.5);
    // Up through the middle of the roof.
    const through = TUBE_LINE.filter((p) => p.y > 5 && p.y < 9 && p.z > 25);
    expect(through.length).toBeGreaterThan(5);
    for (const p of through) expect(Math.hypot(p.x - LETTER_HOUSE.x, p.z - LETTER_HOUSE.z)).toBeLessThan(0.9);
    // And at the rim of the balcony, a step above its floor.
    expect(Math.hypot(last.x - TOWER.x, last.z - TOWER.z)).toBeCloseTo(TOWER_SITE.radius, 0);
    expect(last.y - TUBE.radius).toBeGreaterThan(TOWER_BALCONY.y + TOWER_BALCONY.height + 0.05);
    expect(last.y - TUBE.radius).toBeLessThan(TOWER_BALCONY.y + TOWER_BALCONY.height + 0.5);
  });

  it("is one smooth line: short even pieces, and no kink in it", () => {
    let sharpest = 0;
    for (let i = 1; i < TUBE_LINE.length; i++) {
      const [a, b] = [TUBE_LINE[i - 1], TUBE_LINE[i]];
      const long = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
      expect(long).toBeGreaterThan(0.3);
      expect(long).toBeLessThan(0.6);
      const c = TUBE_LINE[i + 1];
      if (!c) continue;
      const next = Math.hypot(c.x - b.x, c.y - b.y, c.z - b.z);
      sharpest = Math.max(sharpest, Math.acos(Math.min(1, ((b.x - a.x) * (c.x - b.x) + (b.y - a.y) * (c.y - b.y) + (b.z - a.z) * (c.z - b.z)) / (long * next))));
    }
    // No bend is tighter than twice as wide as the tube.
    expect((sharpest * 180) / Math.PI).toBeLessThan(14);
  });

  it("goes clear of every house, lamp and gear, and high over the avenue", () => {
    const away = TUBE_LINE.filter((p) => Math.hypot(p.x - LETTER_HOUSE.x, p.z - LETTER_HOUSE.z) > 3.4);
    for (const house of HOUSES) {
      const over = away.filter((p) => Math.max(Math.abs(p.x - house.x), Math.abs(p.z - house.z)) < HOUSE_HALF + TUBE.radius + 0.4);
      for (const p of over) expect(p.y - TUBE.radius, house.id).toBeGreaterThan(house.y + house.height + 2.6);
    }
    for (const lamp of LAMPS) expect(nearest(lamp.x, lamp.z, lamp.y + 7), lamp.id).toBeGreaterThan(TUBE.radius + 0.6);
    for (const gear of GREAT_GEARS) {
      const near = Math.min(...TUBE_LINE.filter((p) => Math.abs(p.z - GEAR_TRAIN_Z) < 2.4).map((p) => Math.hypot(p.x - gear.x, p.y - gear.y)));
      expect(near).toBeGreaterThan(gear.radius + TUBE.radius + 1);
    }
    for (const p of TUBE_LINE) if (Math.abs(p.x - AVENUE.x) < AVENUE.half) expect(p.y - TUBE.radius).toBeGreaterThan(9);
    // Round the tower's crown it stays outside.
    expect(nearest(TOWER.x, TOWER.z)).toBeGreaterThan(TOWER_SITE.crown + TUBE.radius + 1);
  });

  it("is held up by its posts: it runs over the top of every one", () => {
    expect(POSTS.length).toBeGreaterThanOrEqual(5);
    for (const post of POSTS) expect(nearest(post.x, post.z), post.id).toBeLessThan(0.5);
    // And nowhere far from the next thing that holds it.
    const held = [LETTER_HOUSE, ...POSTS, TOWER];
    let longest = 0;
    let since = 0;
    TUBE_LINE.forEach((p, i) => {
      if (i > 0) since += Math.hypot(p.x - TUBE_LINE[i - 1].x, p.z - TUBE_LINE[i - 1].z);
      if (held.some((h) => Math.hypot(p.x - h.x, p.z - h.z) < 1.5)) since = 0;
      longest = Math.max(longest, since);
    });
    expect(longest).toBeLessThan(33);
  });
});

describe("the places to get in", () => {
  it("are in front of either end of it, on firm ground, with nothing in the way", () => {
    for (const [stop, end] of [[TUBE_STOPS.bottom, first], [TUBE_STOPS.top, last]] as const) {
      const away = Math.hypot(stop.x - end.x, stop.z - end.z);
      expect(away).toBeGreaterThan(1.1);
      expect(away).toBeLessThan(2);
      // Milo comes out with his back to it.
      expect(Math.sin(stop.yaw) * (stop.x - end.x) + Math.cos(stop.yaw) * (stop.z - end.z)).toBeGreaterThanOrEqual(-0.01);
    }
    const { bottom, top } = TUBE_STOPS;
    expect(supportHeight(top.x, top.z)).toBeCloseTo(TOWER_BALCONY.y + TOWER_BALCONY.height, 5);
    const out = Math.hypot(top.x - TOWER.x, top.z - TOWER.z);
    expect(out).toBeGreaterThan(TOWER_SITE.crown + 0.8);
    expect(out).toBeLessThan(TOWER_SITE.radius - 0.8);
    for (const solid of STANDING) if (solid !== TOWER) expect(Math.hypot(solid.x - bottom.x, solid.z - bottom.z) - solid.radius, solid.id).toBeGreaterThan(1);
    // Nobody else is to be spoken to or picked up from there.
    for (const thing of [...NPCS, ...JOEYS, ...ROBOTS, ...CHIMES, ...GEMS, ...STARS, BALLOON, ...LAMP_SITES]) expect(Math.hypot(thing.x - bottom.x, thing.z - bottom.z)).toBeGreaterThan(CABLE_REACH + 1.2);
    for (const friend of [...NPCS, ...JOEYS, ...ROBOTS]) expect(Math.hypot(friend.x - top.x, friend.z - top.z)).toBeGreaterThan(CABLE_REACH + 3);
  });

  it("are found where he stands in front of them, and the one on the tower not from down below", () => {
    const { bottom, top } = TUBE_STOPS;
    const at = (x: number, z: number, y = supportHeight(x, z)) => tubeStopNear({ x, y, z });
    expect(at(bottom.x + 1, bottom.z)).toBe("bottom");
    expect(at(bottom.x, bottom.z + CABLE_REACH + 0.1)).toBeNull();
    expect(at(top.x, top.z + 1)).toBe("top");
    // Just outside the wall of the tower, on the ground, he is as near on the map.
    const wall = TOWER.x + TOWER_SITE.radius + 0.5;
    expect(Math.hypot(wall - top.x, 0)).toBeLessThan(CABLE_REACH);
    expect(at(wall, top.z)).toBeNull();
    // Jumping up and down does not lose it.
    expect(at(top.x, top.z, supportHeight(top.x, top.z) + 0.9)).toBe("top");
    expect(at(0, 0)).toBeNull();
  });
});

describe("a ride through it", () => {
  const up = startCableRide("bottom", 10);
  const down = startCableRide("top", 10);

  it("takes Milo from one end to the other and back, in a dozen seconds or so", () => {
    expect(TUBE_TIME).toBeGreaterThan(10);
    expect(TUBE_TIME).toBeLessThan(14);
    expect(tubeAt(up, 10)).toMatchObject({ x: first.x, y: first.y, z: first.z, along: 0 });
    expect(tubeAt(up, 9)).toEqual(tubeAt(up, 10));
    const end = tubeAt(up, 10 + TUBE_TIME);
    expect(Math.hypot(end.x - last.x, end.y - last.y, end.z - last.z)).toBeLessThan(1e-6);
    expect(end.along).toBe(1);
    const back = tubeAt(down, 10 + TUBE_TIME);
    expect(Math.hypot(back.x - first.x, back.y - first.y, back.z - first.z)).toBeLessThan(1e-6);
    expect(tubeOver(up, 10 + TUBE_TIME - 0.01)).toBe(false);
    expect(tubeOver(up, 10 + TUBE_TIME)).toBe(true);
  });

  it("sets off and comes in gently, whooshes on the way, and never jumps", () => {
    for (const ride of [up, down]) {
      let was = tubeAt(ride, 10);
      let quickest = 0;
      let turned = 0;
      let jerked = 0;
      let rate = 0;
      let far = 0;
      const dt = 1 / 60;
      for (let t = dt; t <= TUBE_TIME; t += dt) {
        const is = tubeAt(ride, 10 + t);
        const speed = Math.hypot(is.x - was.x, is.y - was.y, is.z - was.z) / dt;
        if (t < 0.3 || t > TUBE_TIME - 0.3) expect(speed).toBeLessThan(2.5);
        quickest = Math.max(quickest, speed);
        far += speed * dt;
        const turning = Math.atan2(Math.sin(is.yaw - was.yaw), Math.cos(is.yaw - was.yaw)) / dt;
        turned = Math.max(turned, Math.abs(turning));
        jerked = Math.max(jerked, Math.abs(turning - rate));
        rate = turning;
        was = is;
      }
      expect(far).toBeCloseTo(LENGTH, 0);
      expect(quickest).toBeGreaterThan(8);
      expect(quickest).toBeLessThan(15);
      // He turns with the bends, never on the spot, and never with a jerk.
      expect((turned * 180) / Math.PI).toBeLessThan(200);
      expect((jerked * 180) / Math.PI).toBeLessThan(40);
    }
  });

  it("has him look the way he is going, sitting upright all the while", () => {
    for (const [ride, way] of [[up, 1], [down, -1]] as const) {
      for (let t = 4; t < TUBE_TIME - 2.5; t += 0.2) {
        const [a, b] = [tubeAt(ride, 10 + t - 0.05), tubeAt(ride, 10 + t + 0.05)];
        const { yaw } = tubeAt(ride, 10 + t);
        const flat = Math.hypot(b.x - a.x, b.z - a.z);
        expect((Math.sin(yaw) * (b.x - a.x) + Math.cos(yaw) * (b.z - a.z)) / flat, `${way} at ${t}`).toBeGreaterThan(0.9);
      }
    }
  });

  it("goes into the house looking at it, and comes out looking away", () => {
    expect(Math.cos(tubeAt(up, 10).yaw - Math.atan2(LETTER_HOUSE.x - first.x, LETTER_HOUSE.z - first.z))).toBeGreaterThan(0.9);
    expect(Math.cos(tubeAt(down, 10 + TUBE_TIME).yaw - Math.atan2(first.x - LETTER_HOUSE.x, first.z - LETTER_HOUSE.z))).toBeGreaterThan(0.9);
  });
});

describe("the ride of each world", () => {
  it("is the letter tube in the city, and the cable car on the peaks as it was", () => {
    const city = rideLine("city");
    expect(city.stops).toBe(TUBE_STOPS);
    expect(city.over(startCableRide("top", 3), 3 + TUBE_TIME - 0.1)).toBe(false);
    expect(city.over(startCableRide("top", 3), 3 + TUBE_TIME + 0.1)).toBe(true);
    const peaks = rideLine("peaks");
    expect(peaks.stops).toBe(CABLE_CAR);
    const time = rideDuration(CABIN_PATH);
    expect(peaks.over(startCableRide("top", 3), 3 + time - 0.1)).toBe(false);
    expect(peaks.over(startCableRide("top", 3), 3 + time + 0.1)).toBe(true);
  });
});
