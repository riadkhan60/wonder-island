import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { CAROUSEL, WHEEL } from "@/game/world/funfair/layout";
import { CAROUSEL_RING, seatAt } from "@/game/world/funfair/rides";
import { SPOTS } from "@/game/logic/bigWheel";
import { bounds, corners, ready, triangles } from "@/test/models";
import { type Built, joined } from "./kit";
import { buildWheelStand, WHEELWORK } from "./landmarks";
import { buildCabin, buildCarouselTop, buildGoose, buildPony, buildRim, CABIN, cabinAt, DECK, newWheel, polesOf, turnWheel, WHEEL_IDLE } from "./turning";

const points = (thing: Built) => [...thing.solid, ...thing.glow].flatMap(corners);

describe("the big wheel", () => {
  it("fits its stand: its rim turns clear of the ground and stays below the height it is meant to have", () => {
    const { min, max } = bounds(points(buildRim()));
    expect(max.y).toBeCloseTo(-min.y, 0);
    expect(WHEELWORK.hub + max.y).toBeLessThan(WHEEL.height);
    expect(WHEELWORK.hub + min.y).toBeGreaterThan(1.4);
    expect(max.z - min.z).toBeLessThan(2);
  });

  it("carries a cabin at each of its four places, the way the hands of a clock pass them, always upright", () => {
    const places = SPOTS.map((_, i) => cabinAt(i, 0));
    // The platform is at the bottom; the next one the way a clock goes, as seen from the lake, is on the left, which is west.
    expect(places[0].y).toBeCloseTo(WHEEL.y + WHEELWORK.hub - WHEELWORK.reach, 5);
    expect(places[1].x).toBeCloseTo(WHEEL.x - WHEELWORK.reach, 5);
    expect(places[2].y).toBeCloseTo(WHEEL.y + WHEELWORK.hub + WHEELWORK.reach, 5);
    expect(places[3].x).toBeCloseTo(WHEEL.x + WHEELWORK.reach, 5);
    // A quarter turn the way a clock goes brings the one at the platform to the left.
    const moved = cabinAt(0, 1);
    expect(moved.x).toBeCloseTo(places[1].x, 5);
    expect(moved.y).toBeCloseTo(places[1].y, 5);
  });

  it("lets a cabin come down to its platform without touching it, and pass between its legs", () => {
    const cabin = bounds(points(buildCabin()));
    expect(cabin.max.y).toBeLessThan(0.12);
    const low = WHEELWORK.hub - WHEELWORK.reach + cabin.min.y;
    expect(low).toBeGreaterThan(WHEELWORK.platform + 0.02);
    expect(low).toBeLessThan(WHEELWORK.platform + 0.3);
    // Its floor is where a rider's feet are, and there is room for a rider under its roof.
    expect(CABIN.floor).toBeGreaterThan(cabin.min.y);
    expect(CABIN.floor + CABIN.room).toBeLessThan(CABIN.eaves + 0.01);
    // The legs of the stand are never where a cabin goes.
    const legs = buildWheelStand().solid.flatMap(corners).filter((p) => p.y > 0.3 && p.y < WHEELWORK.hub - 0.7 && Math.abs(p.x) < 4.2 && p.z < 2.4);
    for (let quarter = 0; quarter < 1; quarter += 0.02) {
      const at = cabinAt(0, quarter);
      for (const leg of legs) {
        const [x, y] = [leg.x - (at.x - WHEEL.x), leg.y - (at.y - WHEEL.y)];
        if (y > cabin.min.y && y < cabin.max.y && Math.abs(x) < cabin.max.x) expect(Math.abs(leg.z), `${quarter} ${leg.y.toFixed(1)}`).toBeGreaterThan(cabin.max.z);
      }
    }
  });
});

describe("the big wheel as it is shown", () => {
  const dt = 1 / 60;
  const step = (now: { turned: number }, before: number) => Math.abs(now.turned - before);

  it("goes slowly round when nobody plays with it: once in more than a minute", () => {
    const wheel = newWheel();
    for (let i = 0; i < 60; i++) turnWheel(wheel, null, dt);
    expect(wheel.turned).toBeCloseTo(WHEEL_IDLE, 5);
    expect(4 / WHEEL_IDLE).toBeGreaterThan(60);
  });

  it("settles into place when its game begins, from wherever it is and without a jump, with a cabin at the platform", () => {
    for (const from of [0, 0.3, 0.5, 0.74, 2.9, 7.49]) {
      const wheel = { ...newWheel(), turned: from };
      const offs = [];
      for (let i = 0; i < 240; i++) {
        const before = wheel.turned;
        turnWheel(wheel, 0, dt);
        expect(step(wheel, before)).toBeLessThan(0.6 * dt);
        offs.push(Math.abs(wheel.turned - Math.round(wheel.turned)));
      }
      expect(offs[offs.length - 1]).toBeCloseTo(0, 5);
      // The cabin the game calls its first is the one at the platform.
      const first = [0, 1, 2, 3].find((cabin) => Math.abs(cabinAt(cabin, wheel.turned).y - (WHEEL.y + WHEELWORK.hub - WHEELWORK.reach)) < 0.01)!;
      expect(wheel.cabinOf(0)).toBe(first);
    }
  });

  it("then follows the game to the quarter, and goes on from there when the game is over", () => {
    const wheel = { ...newWheel(), turned: 5.2 };
    for (let i = 0; i < 240; i++) turnWheel(wheel, 0, dt);
    const at = wheel.turned;
    turnWheel(wheel, 0.4, dt);
    expect(wheel.turned - at).toBeCloseTo(0.4, 6);
    // Whoever the game has in its second cabin is seen a quarter further on.
    const spot = cabinAt(wheel.cabinOf(1), wheel.turned);
    expect(spot.x).toBeCloseTo(cabinAt(1, 0.4).x, 5);
    expect(spot.y).toBeCloseTo(cabinAt(1, 0.4).y, 5);
    const before = wheel.turned;
    turnWheel(wheel, null, dt);
    expect(step(wheel, before)).toBeLessThan(0.01);
  });
});

describe("the carousel", () => {
  it("stands on its step under a striped roof no higher than it is meant to be", () => {
    const { min, max } = bounds(points(buildCarouselTop()));
    expect(min.y).toBeGreaterThan(0.1);
    expect(max.y).toBeLessThan(CAROUSEL.height + 0.35);
    expect(Math.max(...points(buildCarouselTop()).map((p) => Math.hypot(p.x, p.z)))).toBeLessThan(CAROUSEL.radius);
  });

  it("has its animals clear of its floor at the lowest and of its roof with Milo on their backs, each on a pole of its own", () => {
    for (const animal of [buildPony(), buildGoose()]) {
      const { min, max } = bounds(corners(animal));
      // The back Milo sits on is at the origin.
      const back = new THREE.Raycaster(new THREE.Vector3(0, 2, 0), new THREE.Vector3(0, -1, 0)).intersectObject(new THREE.Mesh(animal, new THREE.MeshBasicMaterial()))[0];
      expect(Math.abs(back.point.y)).toBeLessThan(0.07);
      expect(CAROUSEL_RING.back - CAROUSEL_RING.bob + min.y).toBeGreaterThan(DECK.top);
      expect(max.z - min.z).toBeLessThan(((2 * Math.PI) / CAROUSEL_RING.seats) * CAROUSEL_RING.reach * 0.82);
      expect(max.z).toBeGreaterThan(-min.z * 0.7);
    }
    expect(CAROUSEL_RING.back + CAROUSEL_RING.bob + 1.75).toBeLessThan(DECK.eaves);
    const poles = polesOf();
    expect(poles).toHaveLength(CAROUSEL_RING.seats);
    poles.forEach(([x, , z], seat) => {
      const at = seatAt(seat, 0, 0);
      const [dx, dz] = [CAROUSEL.x + x - at.x, CAROUSEL.z + z - at.z];
      // Just before whoever sits there, the way the animal goes.
      expect(dx * Math.sin(at.yaw) + dz * Math.cos(at.yaw)).toBeGreaterThan(0.2);
      expect(Math.hypot(dx, dz)).toBeLessThan(0.45);
    });
  });
});

it("costs little to turn: everything that moves together is painted, lit and under eighteen thousand triangles", () => {
  let count = 0;
  const add = (geometry: THREE.BufferGeometry | null, times = 1) => {
    if (!geometry) return;
    ready(geometry);
    count += triangles(geometry) * times;
  };
  for (const [thing, times] of [[buildRim(), 1], [buildCabin(), 4], [buildCarouselTop(), 1]] as const) {
    const { solid, glow } = joined(thing);
    add(solid, times);
    add(glow, times);
  }
  add(buildPony(), 4);
  add(buildGoose(), 4);
  expect(count).toBeLessThan(18_000);
});
