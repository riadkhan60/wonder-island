/** The two rides of Lantern Fair: getting on, going round or down, and being set down on the ground again. */
import { describe, expect, it } from "vitest";
import { wrapAngle } from "@/game/core/math";
import { CAROUSEL, HELTER, STANDING } from "@/game/world/funfair/layout";
import { BASKET, CAROUSEL_RING, carouselTurn, helterPoint, slideAt, SLIDE, SLIDE_CUSHION } from "@/game/world/funfair/rides";
import { terrainHeight } from "@/game/world/funfair/terrain";
import { BALL } from "./ball";
import {
  FAIR_RIDES,
  SEEN_FROM,
  carouselAngle,
  fairRideAt,
  fairRideNear,
  fairRideOff,
  fairRideTime,
  leaveCarousel,
  spinNow,
  startFairRide,
  tickFairRide,
  type FairRide,
  type FairRideId,
  type FairRidePart,
} from "./fairRides";

const onGround = (x: number, z: number, yaw = 0) => ({ x, y: terrainHeight(x, z), z, yaw });
/** Places Milo can stand at a ride and get on, looking this way and that. */
function placesAt(id: FairRideId) {
  const places = [];
  for (let i = 0; i < 16; i++) {
    const yaw = (i * 5 * Math.PI) / 16;
    if (id === "carousel") {
      const angle = (i * Math.PI) / 8;
      const out = CAROUSEL.radius + 0.35 + (i % 3) * 0.3;
      places.push(onGround(CAROUSEL.x + Math.sin(angle) * out, CAROUSEL.z + Math.cos(angle) * out, yaw));
    } else {
      const spot = helterPoint(((i % 4) - 1.5) * 0.8, HELTER.radius + 0.35 + (i % 3) * 0.6);
      places.push(onGround(spot.x, spot.z, yaw));
    }
  }
  return places.filter((place) => fairRideNear(place) === id);
}
const RIDE_IDS = Object.keys(FAIR_RIDES) as FairRideId[];

describe("getting on", () => {
  it("is offered on the ground at the foot of a ride, and nowhere else", () => {
    for (const id of RIDE_IDS) expect(placesAt(id).length, id).toBeGreaterThanOrEqual(12);
    const door = helterPoint(0, 4.6);
    expect(fairRideNear(onGround(door.x, door.z))).toBe("helter");
    // Not from the back of the tower, where there is no door, nor in the air over it.
    const back = helterPoint(0, -4.4);
    expect(fairRideNear(onGround(back.x, back.z))).toBeNull();
    expect(fairRideNear({ ...onGround(door.x, door.z), y: terrainHeight(door.x, door.z) + 2.5 })).toBeNull();
    expect(fairRideNear(onGround(CAROUSEL.x + 9, CAROUSEL.z))).toBeNull();
    expect(fairRideNear(onGround(-4, 76))).toBeNull();
    // Where he is set down he can get on again without looking for the place.
    const ride = startFairRide("carousel", placesAt("carousel")[0], 3);
    const off = fairRideOff(ride, ride.since + fairRideTime(ride));
    expect(fairRideNear(onGround(off.x, off.z))).toBe("carousel");
  });
});

describe("getting on with the ball standing by", () => {
  it("is offered but for right at the ball, which is then what the button is for; a step towards the ride brings it back", () => {
    for (const id of RIDE_IDS) {
      for (const place of placesAt(id)) {
        const out = Math.atan2(place.x - FAIR_RIDES[id].x, place.z - FAIR_RIDES[id].z);
        const ballAt = (gap: number) => ({ x: place.x + Math.sin(out) * (BALL.radius + gap), z: place.z + Math.cos(out) * (BALL.radius + gap) });
        expect(fairRideNear(place, ballAt(0.45)), id).toBeNull();
        expect(fairRideNear(place, ballAt(0.75)), id).toBe(id);
        expect(fairRideNear(place, null), id).toBe(id);
      }
    }
  });
});

describe.each(RIDE_IDS)("a ride on the %s", (id) => {
  const starts = placesAt(id).map((place, i) => ({ place, now: 3.7 * i }));

  it("begins just where Milo stands and as he stands, goes without a step, never fast, and ends on the ground", () => {
    for (const { place, now } of starts) {
      const ride = startFairRide(id, place, now);
      const time = fairRideTime(ride);
      const first = fairRideAt(ride, now);
      expect(Math.hypot(first.x - place.x, first.y - place.y, first.z - place.z)).toBeLessThan(1e-6);
      expect(Math.abs(wrapAngle(first.yaw - place.yaw))).toBeLessThan(1e-6);
      expect(time).toBeGreaterThan(12);
      expect(time).toBeLessThan(34);
      const step = 1 / 120;
      let before = first;
      for (let t = step; t <= time; t += step) {
        const at = fairRideAt(ride, now + t);
        expect(Math.hypot(at.x - before.x, at.y - before.y, at.z - before.z) / step, `${id} ${t.toFixed(2)}`).toBeLessThan(5);
        expect(Math.abs(wrapAngle(at.yaw - before.yaw)) / step, `turning ${t.toFixed(2)}`).toBeLessThan(6.5);
        expect(at.y - terrainHeight(at.x, at.z)).toBeGreaterThan(-0.06);
        before = at;
      }
      const last = fairRideAt(ride, now + time);
      expect(last.y).toBeCloseTo(terrainHeight(last.x, last.z), 1);
      expect(Math.hypot(last.x - before.x, last.z - before.z)).toBeLessThan(0.05);
    }
  });

  it("sets him down where it leaves him, clear of everything that stands there", () => {
    for (const { place, now } of starts) {
      const ride = startFairRide(id, place, now);
      const last = fairRideAt(ride, now + fairRideTime(ride));
      const off = fairRideOff(ride, now + fairRideTime(ride));
      expect(Math.hypot(off.x - last.x, off.z - last.z)).toBeLessThan(0.02);
      expect(Math.abs(wrapAngle(off.yaw - last.yaw))).toBeLessThan(0.02);
      for (const thing of STANDING) expect(Math.hypot(thing.x - off.x, thing.z - off.z)).toBeGreaterThan(thing.radius + 0.44);
    }
  });

  it("can be left at any moment, onto free ground beside it", () => {
    const { place, now } = starts[3];
    const ride = startFairRide(id, place, now);
    for (let t = 0; t <= fairRideTime(ride); t += 0.25) {
      const off = fairRideOff(ride, now + t);
      for (const thing of STANDING) expect(Math.hypot(thing.x - off.x, thing.z - off.z)).toBeGreaterThan(thing.radius + 0.44);
      expect(Math.hypot(off.x - FAIR_RIDES[id].x, off.z - FAIR_RIDES[id].z)).toBeLessThan(7);
    }
  });

  it("leaves him looking back at it, so that the camera, which goes behind him, comes to stand on the open grass on the side it looked on from", () => {
    for (const { place, now } of starts) {
      const ride = startFairRide(id, place, now);
      const time = fairRideTime(ride);
      for (let t = 0; t <= time; t += time / 12) {
        const { x, z, yaw } = fairRideOff(ride, now + t);
        const middle = FAIR_RIDES[id];
        const camera = { x: x - Math.sin(yaw) * 8.75 - middle.x, z: z - Math.cos(yaw) * 8.75 - middle.z };
        expect(Math.hypot(camera.x, camera.z), `${id} ${t.toFixed(1)}`).toBeGreaterThan(10);
        // Never further round than a quarter of the way from where it stood during the ride.
        expect(Math.abs(wrapAngle(Math.atan2(camera.x, camera.z) - SEEN_FROM[id])), `${id} ${t.toFixed(1)}`).toBeLessThan((Math.PI / 2) * 1.4);
        // The ride is before him, and not behind his back.
        expect(Math.sin(yaw) * (middle.x - x) + Math.cos(yaw) * (middle.z - z), `${id} ${t.toFixed(1)}`).toBeGreaterThan(-0.01);
      }
    }
  });

  it("tells each part of the way once, in order, at any number of frames a second, and that it is over at the end", () => {
    const told = [15, 30, 60, 144].map((fps) => {
      let ride: FairRide | null = startFairRide(id, starts[1].place, 5);
      const parts: string[] = [];
      let now = 5;
      for (let i = 0; i < 40 * fps && ride; i++) {
        now += 1 / fps;
        const step = tickFairRide(ride, now);
        ride = step.ride;
        parts.push(...step.events.map((e) => (e.type === "part" ? e.part : e.type)));
      }
      expect(ride).toBeNull();
      return parts.join();
    });
    expect(new Set(told).size).toBe(1);
    expect(told[0]).toBe(id === "helter" ? "up,out,slide,off,over" : "round,down,over");
    // One who comes back after a long while finds it over, and nothing left out.
    const late = tickFairRide(startFairRide(id, starts[1].place, 5), 500);
    expect(late.ride).toBeNull();
    expect(late.events.map((e) => (e.type === "part" ? e.part : e.type)).join()).toBe(told[0]);
  });
});

describe("the way up and down", () => {
  it("goes in by the door, up inside with the front in view, out at the top and down sitting", () => {
    const ride = startFairRide("helter", placesAt("helter")[0], 0);
    const seen: Partial<Record<FairRidePart, { pose: string; low: number; high: number }>> = {};
    for (let t = 0; t < fairRideTime(ride); t += 0.05) {
      const at = fairRideAt(ride, t);
      const part = (seen[at.part] ??= { pose: at.pose, low: at.y, high: at.y });
      part.low = Math.min(part.low, at.y);
      part.high = Math.max(part.high, at.y);
      if (at.part === "up" && at.y > HELTER.y + 2.5) expect(Math.abs(wrapAngle(at.yaw - HELTER.yaw))).toBeLessThan(0.1);
      if (at.part === "up") expect(Math.hypot(at.x - HELTER.x, at.z - HELTER.z)).toBeLessThan(0.7);
    }
    expect(seen.up!.high - seen.up!.low).toBeGreaterThan(5.5);
    expect(seen.up!.pose).toBe("stand");
    expect(seen.slide!.pose).toBe("sit");
    expect(seen.slide!.high - seen.slide!.low).toBeGreaterThan(5.5);
  });

  it("hops over the rim of the basket on his way in, and out over it again to the top of the slide; before that his legs walk him to the door", () => {
    const middle = helterPoint(0, BASKET.inside);
    for (const place of placesAt("helter")) {
      const ride = startFairRide("helter", place, 0);
      const feet: string[] = [];
      for (let t = 0; t < fairRideTime(ride); t += 0.01) {
        const at = fairRideAt(ride, t);
        if (feet[feet.length - 1] !== at.feet) feet.push(at.feet);
        if (at.part !== "in" && at.part !== "out") continue;
        // His feet and his tummy reach three hand's breadths before and behind him: they never go through the woven side.
        const off = Math.abs(Math.hypot(at.x - middle.x, at.z - middle.z) - BASKET.radius);
        const floor = HELTER.y + (at.part === "in" ? BASKET.floor : SLIDE.deck);
        if (off < 0.29) expect(at.y - floor, `${at.part} ${t.toFixed(2)}`).toBeGreaterThan(BASKET.rim);
        // He walks on the grass, and never floats.
        if (at.feet === "walk") expect(at.y - terrainHeight(at.x, at.z)).toBeCloseTo(0, 1);
      }
      expect(feet.join()).toBe("walk,air,stand,air,stand,air");
    }
    const [there, top] = [fairRideAt(startFairRide("helter", placesAt("helter")[0], 0), 8.5), slideAt(0)];
    expect(there.part).toBe("out");
    expect(Math.hypot(there.x - top.x, there.y - top.y, there.z - top.z)).toBeLessThan(0.02);
  });

  it("hops onto his animal and down from it, and sits still between", () => {
    const ride = startFairRide("carousel", placesAt("carousel")[5], 0);
    const feet = new Map<string, Set<string>>();
    for (let t = 0; t < fairRideTime(ride); t += 0.05) {
      const at = fairRideAt(ride, t);
      feet.set(at.part, (feet.get(at.part) ?? new Set()).add(at.pose === "ride" ? "ride" : at.feet));
    }
    expect([...feet].map(([part, how]) => `${part}: ${[...how].join()}`)).toEqual(["on: air,ride", "round: ride", "down: ride,air"]);
  });

  it("hops off his mat at the end of the slide, over the cushion onto the grass, and turns to look up at it", () => {
    const ride = startFairRide("helter", placesAt("helter")[2], 0);
    const time = fairRideTime(ride);
    const parts = Array.from({ length: 200 }, (_, i) => fairRideAt(ride, time - 1.2 + (i * 1.2) / 199));
    const hop = parts.filter((at) => at.part === "off");
    expect(hop[0].pose).toBe("stand");
    expect(hop.every((at) => at.feet === "air")).toBe(true);
    expect(Math.hypot(hop[0].x - slideAt(99).x, hop[0].z - slideAt(99).z)).toBeLessThan(0.05);
    const last = hop[hop.length - 1];
    expect(Math.hypot(last.x - SLIDE_CUSHION.x, last.z - SLIDE_CUSHION.z)).toBeGreaterThan(SLIDE_CUSHION.radius + 0.35);
    expect(Math.max(...hop.map((at) => at.y - terrainHeight(at.x, at.z)))).toBeGreaterThan(0.3);
  });

  it("goes about twice round the carousel on the animal nearest to him, and is always brought round to where he is easy to see before he gets down", () => {
    for (const [i, place] of placesAt("carousel").entries()) {
      const ride = startFairRide("carousel", place, i * 2.3);
      const time = fairRideTime(ride);
      const angle = (t: number) => {
        const at = fairRideAt(ride, ride.since + t);
        return Math.atan2(at.x - CAROUSEL.x, at.z - CAROUSEL.z);
      };
      let round = 0;
      for (let t = 0.05; t <= time; t += 0.05) round += wrapAngle(angle(t) - angle(t - 0.05));
      expect(Math.abs(round)).toBeGreaterThan(3 * Math.PI);
      expect(Math.abs(round)).toBeLessThan(5.8 * Math.PI);
      // On the near side, a little to the left in the picture: he has just come by right in front.
      expect(wrapAngle(angle(time) - SEEN_FROM.carousel)).toBeGreaterThan(-0.6);
      expect(wrapAngle(angle(time) - SEEN_FROM.carousel)).toBeLessThan(-0.2);
      expect(Math.abs(wrapAngle(angle(time) - angle(time - 1.3)))).toBeLessThan(0.3);
      // Getting on is one hop, no walk round.
      const on = fairRideAt(ride, ride.since + 1.6);
      expect(Math.hypot(on.x - place.x, on.z - place.z)).toBeLessThan(4.2);
    }
  });

  it("leaves the carousel turning on as it always does, with no jerk when he gets on or off", () => {
    const place = placesAt("carousel")[0];
    const ride = startFairRide("carousel", place, 8);
    const end = 8 + fairRideTime(ride);
    let before = carouselAngle(ride, 7.99);
    for (let t = 8; t < end + 1; t += 0.01) {
      const at = carouselAngle(ride, t);
      expect(Math.abs(at - before) / 0.01).toBeLessThan(0.9);
      before = at;
    }
    expect(carouselAngle(null, 40)).toBe(carouselTurn(40));
    expect(CAROUSEL_RING.idle).toBeGreaterThan(0);
  });

  it("runs on a little when he gets off in the middle, and comes to its slow turning again; getting on once more it goes on from where it is", () => {
    const [first, second] = placesAt("carousel");
    for (const after of [0.6, 3, 9, 15, 24]) {
      const ride = startFairRide("carousel", first, 8);
      const off = 8 + after;
      const spin = leaveCarousel(ride, off);
      const angle = (now: number) => carouselTurn(now) - spinNow(spin, now);
      expect(angle(off)).toBeCloseTo(carouselAngle(ride, off), 9);
      let [before, speed] = [carouselAngle(ride, off), (carouselAngle(ride, off) - carouselAngle(ride, off - 0.01)) / 0.01];
      for (let t = off + 0.01; t < off + 12; t += 0.01) {
        const quick = (angle(t) - before) / 0.01;
        expect(Math.abs(quick - speed), `${after}`).toBeLessThan(0.02);
        [before, speed] = [angle(t), quick];
      }
      expect(speed).toBeCloseTo(-CAROUSEL_RING.idle, 2);
      // Getting on again, soon or late: no animal is anywhere else for it.
      for (const wait of [2.5, 6]) {
        const now = off + wait;
        const again = startFairRide("carousel", second, now, spinNow(spin, now));
        expect(carouselAngle(again, now)).toBeCloseTo(angle(now), 9);
        const landed = fairRideAt(again, now + 1.3);
        expect(Math.hypot(landed.x - second.x, landed.z - second.z)).toBeLessThan(4.2);
      }
    }
    // Ridden to its very end, it stays where it brought him, and turns on from there.
    const whole = startFairRide("carousel", first, 8);
    const end = 8 + fairRideTime(whole);
    const spin = leaveCarousel(whole, end);
    for (const later of [0, 3, 60]) expect(carouselTurn(end + later) - spinNow(spin, end + later)).toBeCloseTo(carouselAngle(whole, end) + carouselTurn(later), 6);
    expect(spinNow(leaveCarousel(null, 5), 9)).toBe(0);
  });
});
