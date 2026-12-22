import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { BOAT_TOP } from "@/game/logic/boat";
import { REGATTA_COURSES } from "@/game/logic/harbourSite";
import { CHART } from "@/game/world/harbour/sites";
import { apart, lightness } from "@/test/colours";
import { bounds, corners, facesOf, paintedIn, ready, reads, triangles } from "@/test/models";
import { newCarry } from "../peaks/carry";
import { BOAT_COLOURS, BOAT_HANDS, BOAT_SEAT, BOAT_SIZE, boatPlace, buildBoat, buildBoatLength, buildGull, buildWake, carryInBoat, wakeShare, WHARF_BOAT } from "./boats";
import { BUOY_NUMBER, buildBuoy, buildBuoyNumber, buildChartLines, buildChartSign, buildPointer, CHART_EDGES, chartSigns } from "./gamePieces";
import { PAINT } from "./palette";

const still = () => ({ x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0 });

describe("the little boats", () => {
  it("are painted, not too costly, and as long and wide as the water rules think", () => {
    for (const g of [buildBoat(), buildGull(), buildWake()]) ready(g);
    expect(triangles(buildBoat())).toBeLessThan(2600);
    expect(triangles(buildGull())).toBeLessThan(2600);
    const box = bounds(corners(buildBoat()));
    expect(box.max.x).toBeLessThan(1.3);
    expect(box.max.z).toBeLessThan(1.9);
    expect(box.min.y).toBeLessThan(-0.2);
  });

  it("keep the sea out: every part of the floor is over the water, however the boat rides", () => {
    // Looking down into the boat, no face that looks up lies under the water.
    const inside = facesOf(buildBoat()).filter((f) => f.looks.y > 0.7);
    expect(inside.length).toBeGreaterThan(20);
    const place = still();
    for (const speed of [-1.5, 0, BOAT_TOP / 2, BOAT_TOP]) {
      for (let time = 0; time < 12; time += 0.37) {
        boatPlace({ x: 0, z: 0, yaw: 0, speed, steer: 0 }, time, place);
        const turn = new THREE.Euler(place.pitch, 0, place.roll, "YXZ");
        for (const f of inside) expect(f.middle.clone().applyEuler(turn).y + place.y).toBeGreaterThan(0.01);
      }
    }
  });

  it("are all in colours of their own", () => {
    const colours = Object.values(BOAT_COLOURS);
    for (const [i, a] of colours.entries()) for (const b of colours.slice(i + 1)) expect(apart(a, b)).toBeGreaterThan(0.12);
  });

  it("have a seat, and a wheel where paws and wings reach it", () => {
    const [x, y, z] = BOAT_HANDS;
    for (const hand of [new THREE.Vector3(x, y, z), new THREE.Vector3(-x, y, z)]) {
      for (const g of [buildBoat(), buildGull()]) expect(Math.min(...corners(g).map((p) => p.distanceTo(hand)))).toBeLessThan(0.14);
    }
    const seat = corners(buildBoat()).filter((p) => Math.abs(p.z - BOAT_SEAT.z) < 0.35 && p.y > 0.2 && p.y < BOAT_SEAT.y + 0.03 && Math.abs(p.x) < 0.8);
    expect(Math.max(...seat.map((p) => p.y))).toBeCloseTo(BOAT_SEAT.y, 1);
  });

  it("lean into a turn, lift their bows with speed and bob gently on the spot", () => {
    const place = still();
    const mean = (speed: number, steer: number, of: "pitch" | "roll" | "y") => {
      let sum = 0;
      for (let i = 0; i < 400; i++) sum += boatPlace({ x: 0, z: 0, yaw: 1, speed, steer }, i * 0.31, place)[of];
      return sum / 400;
    };
    expect(mean(BOAT_TOP, 1, "roll")).toBeGreaterThan(0.08);
    expect(mean(BOAT_TOP, -1, "roll")).toBeLessThan(-0.08);
    expect(Math.abs(mean(0, 1, "roll"))).toBeLessThan(0.01);
    expect(mean(BOAT_TOP, 0, "pitch")).toBeLessThan(-0.03);
    for (let i = 0; i < 100; i++) expect(Math.abs(boatPlace({ x: 3, z: 4, yaw: 0, speed: 0, steer: 0 }, i * 0.2, place).y)).toBeLessThan(0.05);
  });

  it("trail a wake that lies flat behind, grows with speed and is gone when they lie still", () => {
    expect(wakeShare(0)).toBe(0);
    expect(wakeShare(-2)).toBe(0);
    expect(wakeShare(BOAT_TOP)).toBe(1);
    expect(wakeShare(3)).toBeLessThan(wakeShare(5));
    const box = bounds(corners(buildWake()));
    expect(box.max.y - box.min.y).toBeLessThan(0.01);
    expect(-box.min.z).toBeGreaterThan(BOAT_SIZE.long);
    for (const f of facesOf(buildWake())) expect(Math.abs(f.looks.y)).toBeGreaterThan(0.9);
  });

  it("carry Milo on the seat with his paws on the wheel, wherever the boat goes", () => {
    const place = { ...still(), x: 5, y: 0.02, z: -7, yaw: 1.2 };
    const carry = carryInBoat(place, { steer: 0.5, speed: 4 }, newCarry());
    expect([carry.pose, carry.steer, carry.speed]).toEqual(["sit", 0.5, 4]);
    expect(carry.x).toBeCloseTo(5 + Math.sin(1.2) * BOAT_SEAT.z);
    expect(carry.z).toBeCloseTo(-7 + Math.cos(1.2) * BOAT_SEAT.z);
    expect(carry.y).toBeCloseTo(0.02 + BOAT_SEAT.y);
    expect(carry.grips[0][0]).toBeLessThan(0);
    expect(carry.grips[1]).toEqual([BOAT_HANDS[0], BOAT_HANDS[1] - BOAT_SEAT.y, BOAT_HANDS[2] - BOAT_SEAT.z]);
  });
});

describe("the boats at the wharves", () => {
  it("are made of lengths that are just one long and join without a gap", () => {
    for (const which of ["bow", "middle", "stern"] as const) {
      const g = buildBoatLength(which);
      ready(g);
      const box = bounds(corners(g));
      expect(box.min.z, which).toBeCloseTo(-0.5, 1);
      expect(box.max.z, which).toBeCloseTo(0.5, 1);
      expect(box.max.z - box.min.z).toBeLessThan(1.15);
      expect(triangles(g)).toBeLessThan(700);
    }
    const end = (g: THREE.BufferGeometry, z: number) => Math.max(...corners(g).filter((p) => Math.abs(p.z - z) < 0.02).map((p) => p.x));
    expect(end(buildBoatLength("stern"), 0.5)).toBeCloseTo(end(buildBoatLength("middle"), -0.5), 2);
    expect(end(buildBoatLength("middle"), 0.5)).toBeCloseTo(end(buildBoatLength("bow"), -0.5), 2);
  });

  it("have a dry floor", () => {
    for (const which of ["bow", "middle", "stern"] as const) for (const f of facesOf(buildBoatLength(which))) if (f.looks.y > 0.8) expect(f.middle.y).toBeGreaterThan(WHARF_BOAT.floor - 0.06);
  });
});

describe("the buoys", () => {
  it("carry a number that reads the right way round, dark on white, over the water", () => {
    const most = Math.max(...REGATTA_COURSES.map((c) => c.buoys.length));
    for (let n = 1; n <= most; n++) {
      const g = buildBuoyNumber(n);
      ready(g);
      const ink = paintedIn(g, PAINT.navy).filter((p) => p.z > 0.06);
      expect(reads(ink, new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0), String(n), { size: 0.76, weight: 0.76 * 0.09 }), `${n}`).toBe(true);
    }
    expect(lightness(PAINT.white) - lightness(PAINT.navy)).toBeGreaterThan(0.4);
    ready(buildBuoy());
    expect(bounds(corners(buildBuoy())).max.y).toBeLessThan(BUOY_NUMBER);
    expect(bounds(corners(buildPointer())).min.y).toBeGreaterThan(-0.1);
  });
});

describe("the chart on the water", () => {
  it("has a line at every edge of every square, just over the water", () => {
    expect(CHART_EDGES.x).toHaveLength(5);
    CHART.columns.forEach((x, i) => expect([CHART_EDGES.x[i], CHART_EDGES.x[i + 1]]).toEqual([x - CHART.size / 2, x + CHART.size / 2]));
    CHART.rows.forEach((z, i) => expect([CHART_EDGES.z[i], CHART_EDGES.z[i + 1]]).toEqual([z + CHART.size / 2, z - CHART.size / 2]));
    const box = bounds(corners(buildChartLines()));
    expect(box.min.x).toBeLessThan(CHART_EDGES.x[0]);
    expect(box.max.y).toBeLessThan(0.5);
  });

  it("has its letters along two sides and its numbers along the other two, each by its own column or row", () => {
    const signs = chartSigns();
    expect(signs).toHaveLength(16);
    for (const [i, letter] of [..."ABCD"].entries()) for (const sign of signs.filter((s) => s.text === letter)) expect(sign.x).toBe(CHART.columns[i]);
    for (const [i, z] of CHART.rows.entries()) for (const sign of signs.filter((s) => s.text === String(i + 1))) expect(sign.z).toBe(z);
    for (const text of "ABCD1234") {
      const ink = paintedIn(buildChartSign(text), PAINT.navy);
      expect(reads(ink, new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0), text, { size: 1.1, weight: 1.1 * 0.09 }), text).toBe(true);
    }
  });
});
