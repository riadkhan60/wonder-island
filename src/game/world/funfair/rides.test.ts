/** The helter-skelter's slide and the carousel: shapes that the rides, the drawing and the ground have to agree on. */
import { describe, expect, it } from "vitest";
import { CAROUSEL, HELTER, STANDING } from "./layout";
import { CAROUSEL_RING, SLIDE, SLIDE_LENGTH, carouselTurn, helterPoint, seatAt, slideAt, slideHeading } from "./rides";
import { getScenery } from "./scenery";
import { terrainHeight } from "./terrain";

/** Where a point is in the helter-skelter's own frame: how far to its left, and how far before its front. */
const localOf = (p: { x: number; z: number }) => {
  const [x, z] = [p.x - HELTER.x, p.z - HELTER.z];
  return { x: x * Math.cos(HELTER.yaw) - z * Math.sin(HELTER.yaw), z: x * Math.sin(HELTER.yaw) + z * Math.cos(HELTER.yaw) };
};

describe("the slide of the helter-skelter", () => {
  it("goes down and round without a step, nowhere steep, and out onto level ground", () => {
    let before = slideAt(0);
    for (let s = 0.1; s <= SLIDE_LENGTH + 1e-9; s += 0.1) {
      const at = slideAt(s);
      expect(at.y).toBeLessThanOrEqual(before.y + 1e-9);
      const along = Math.hypot(at.x - before.x, at.z - before.z);
      expect(along).toBeGreaterThan(0.09);
      expect(along).toBeLessThan(0.105);
      expect((Math.atan2(before.y - at.y, along) * 180) / Math.PI).toBeLessThan(20);
      // It heads the way it goes, and turns evenly.
      const way = Math.atan2(at.x - before.x, at.z - before.z);
      expect(Math.cos(way - slideHeading(s - 0.05))).toBeGreaterThan(0.999);
      before = at;
    }
    const end = slideAt(SLIDE_LENGTH);
    expect(end.y).toBeCloseTo(terrainHeight(end.x, end.z), 1);
    expect(slideAt(0).y).toBeCloseTo(HELTER.y + SLIDE.deck, 6);
    expect(slideAt(-4)).toEqual(slideAt(0));
    expect(slideAt(999)).toEqual(slideAt(SLIDE_LENGTH));
  });

  it("starts over the door and comes out beside it, towards the front, and not into the way to the door", () => {
    const start = localOf(slideAt(0));
    expect(start.x).toBeCloseTo(0, 6);
    expect(start.z).toBeCloseTo(SLIDE.reach, 6);
    const end = localOf(slideAt(SLIDE_LENGTH));
    expect(end.x).toBeCloseTo(-SLIDE.reach, 6);
    // Out of the round patch the tower stands on.
    expect(Math.hypot(end.x, end.z)).toBeGreaterThan(HELTER.radius + 0.45);
    expect(slideHeading(SLIDE_LENGTH)).toBeCloseTo(HELTER.yaw, 6);
    for (let s = 0; s <= SLIDE_LENGTH; s += 0.1) {
      const at = slideAt(s);
      const local = localOf(at);
      if (Math.abs(local.x) < 1.5 && local.z > 0) expect(at.y - HELTER.y, `${s}`).toBeGreaterThan(2.3);
    }
  });

  it("clears the ground all the way down, and leaves head-room between one turn and the next", () => {
    const points = Array.from({ length: Math.floor(SLIDE_LENGTH / 0.2) }, (_, i) => ({ s: i * 0.2, ...slideAt(i * 0.2) }));
    for (const p of points) if (p.s < SLIDE_LENGTH - SLIDE.runOut) expect(p.y - terrainHeight(p.x, p.z), `${p.s}`).toBeGreaterThan(0.2);
    for (const a of points) for (const b of points) if (b.s > a.s + 3 && Math.hypot(a.x - b.x, a.z - b.z) < 0.4) expect(a.y - b.y).toBeGreaterThan(2);
  });

  it("places what is told in the tower's own frame", () => {
    const front = helterPoint(0, 5);
    expect(front.x).toBeCloseTo(HELTER.x + Math.sin(HELTER.yaw) * 5, 6);
    expect(front.z).toBeCloseTo(HELTER.z + Math.cos(HELTER.yaw) * 5, 6);
    const back = localOf(helterPoint(-2, 3));
    expect(back.x).toBeCloseTo(-2, 6);
    expect(back.z).toBeCloseTo(3, 6);
  });
});

describe("the carousel", () => {
  it("has its animals spread evenly round it, each heading the way it goes, up and down gently", () => {
    const now = 12.3;
    const seats = Array.from({ length: CAROUSEL_RING.seats }, (_, i) => seatAt(i, carouselTurn(now), now));
    for (const seat of seats) {
      expect(Math.hypot(seat.x - CAROUSEL.x, seat.z - CAROUSEL.z)).toBeCloseTo(CAROUSEL_RING.reach, 6);
      expect(seat.y - CAROUSEL.y).toBeGreaterThan(0.8);
      expect(seat.y - CAROUSEL.y).toBeLessThan(1.7);
    }
    const gaps = seats.map((seat, i) => Math.hypot(seat.x - seats[(i + 1) % seats.length].x, seat.z - seats[(i + 1) % seats.length].z));
    for (const gap of gaps) expect(gap).toBeCloseTo(gaps[0], 6);
    expect(gaps[0]).toBeGreaterThan(2);
    for (let i = 0; i < seats.length; i++) {
      const a = seatAt(i, carouselTurn(now), now);
      const b = seatAt(i, carouselTurn(now + 0.05), now + 0.05);
      expect(Math.cos(Math.atan2(b.x - a.x, b.z - a.z) - a.yaw)).toBeGreaterThan(0.999);
    }
  });

  it("turns slowly by itself all the time", () => {
    const turns = [0, 1, 2].map((t) => carouselTurn(t));
    expect(turns[1] - turns[0]).toBeCloseTo(turns[2] - turns[1], 9);
    expect(Math.abs(turns[1] - turns[0]) * CAROUSEL_RING.reach).toBeGreaterThan(0.2);
    expect(Math.abs(turns[1] - turns[0]) * CAROUSEL_RING.reach).toBeLessThan(0.6);
  });

  it("has room to step down all the way round", () => {
    const trees = getScenery().trees;
    for (let a = 0; a < 48; a++) {
      const x = CAROUSEL.x + Math.sin((a * Math.PI) / 24) * CAROUSEL_RING.off;
      const z = CAROUSEL.z + Math.cos((a * Math.PI) / 24) * CAROUSEL_RING.off;
      for (const thing of STANDING) if (thing.x !== CAROUSEL.x) expect(Math.hypot(thing.x - x, thing.z - z), `${a}`).toBeGreaterThan(thing.radius + 0.6);
      for (const tree of trees) expect(Math.hypot(tree.x - x, tree.z - z), `${a}`).toBeGreaterThan(1.4);
      expect(terrainHeight(x, z) - CAROUSEL.y).toBeLessThan(0.6);
    }
    expect(CAROUSEL_RING.off).toBeGreaterThan(CAROUSEL.radius + 0.4);
  });
});
