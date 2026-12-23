import { describe, expect, it } from "vitest";
import { bendAt, nearestOnTrack, poseAt } from "../track";
import { HOVER } from "@/game/logic/hover";
import { BOOST_STRIPS, CIRCUIT_TRACK, GRID, HOP_LINE, LAP_LENGTH, ROAD_CALLS, lapAlong, onRoad, raceLine, roadBend, roadNearest, roadSpot, stripAt } from "./circuit";
import { CANAL, CIRCUIT, SPAWN } from "./sites";
import { canalDistance } from "./terrain";

describe("the race road of Cogwheel City", () => {
  it("is a lap of a good length that starts in front of where Milo lands, heading east", () => {
    expect(LAP_LENGTH).toBeGreaterThan(390);
    expect(LAP_LENGTH).toBeLessThan(470);
    const start = poseAt(CIRCUIT_TRACK, 0);
    expect(Math.hypot(start.x - SPAWN.x, start.z - SPAWN.z)).toBeLessThan(24);
    expect(start.dirX).toBeCloseTo(1, 3);
  });

  it("bends both ways, some bends wide and some tighter, none too tight for something that slides", () => {
    let left = 0;
    let right = 0;
    let tightest = Infinity;
    for (let s = 0; s < LAP_LENGTH; s += 1) {
      const bend = bendAt(CIRCUIT_TRACK, s);
      if (bend > 0.02) right++;
      if (bend < -0.02) left++;
      if (Math.abs(bend) > 1e-6) tightest = Math.min(tightest, 1 / Math.abs(bend));
    }
    expect(left).toBeGreaterThan(80);
    expect(right).toBeGreaterThan(20);
    expect(tightest).toBeGreaterThan(14);
  });

  it("never comes back within two widths of itself", () => {
    const { xs, zs, along } = CIRCUIT_TRACK;
    for (let i = 0; i < xs.length - 1; i += 2) {
      for (let j = i + 1; j < xs.length - 1; j += 2) {
        const apart = Math.min(along[j] - along[i], LAP_LENGTH - (along[j] - along[i]));
        if (apart < 45) continue;
        expect(Math.hypot(xs[i] - xs[j], zs[i] - zs[j]), `${i} and ${j}`).toBeGreaterThan(CIRCUIT.halfWidth * 4 + 4);
      }
    }
  });

  it("finds the nearest point of the road from anywhere, just as a search of the whole of it does", () => {
    for (let x = -104; x <= 104; x += 5.3) {
      for (let z = -104; z <= 104; z += 4.7) {
        const quick = roadNearest(x, z);
        const whole = nearestOnTrack(CIRCUIT_TRACK, x, z)!;
        expect(quick.distance, `${x},${z}`).toBeCloseTo(whole.distance, 6);
        // Halfway between two stretches of road either will do.
        const here = poseAt(CIRCUIT_TRACK, quick.along);
        expect(Math.hypot(here.x - x, here.z - z), `${x},${z}`).toBeCloseTo(whole.distance, 4);
        expect(Math.abs(quick.side), `${x},${z}`).toBeLessThanOrEqual(quick.distance + 1e-6);
      }
    }
  });

  it("puts a spot to the right of the way it runs at a side more than nothing", () => {
    // Heading east at the start, the right is the south.
    const spot = roadSpot(0, 3);
    const middle = roadSpot(0, 0);
    expect(spot.z - middle.z).toBeCloseTo(3, 5);
    expect(middle.yaw).toBeCloseTo(Math.PI / 2, 3);
    for (let s = 0; s < LAP_LENGTH; s += 7) {
      for (const side of [-3, 0, 2.5]) {
        const at = roadSpot(s, side);
        const found = roadNearest(at.x, at.z);
        expect(found.side).toBeCloseTo(side, 1);
        expect(onRoad(at.x, at.z)).toBe(true);
        const off = Math.abs(lapAlong(at.x, at.z) - s);
        expect(Math.min(off, LAP_LENGTH - off)).toBeLessThan(0.6);
      }
      const outside = roadSpot(s, CIRCUIT.halfWidth + 1);
      expect(onRoad(outside.x, outside.z)).toBe(false);
    }
  });

  it("has room on the grid for Milo and all seven friends, behind the line and clear of one another", () => {
    expect(GRID).toHaveLength(8);
    GRID.forEach((slot, i) => {
      expect(slot.along).toBeLessThan(-2);
      expect(Math.abs(slot.side)).toBeLessThan(CIRCUIT.halfWidth - 1);
      // On the straight, so that everybody faces the way they will go.
      expect(Math.abs(bendAt(CIRCUIT_TRACK, slot.along))).toBeLessThan(1e-3);
      for (const other of GRID.slice(i + 1)) expect(Math.hypot(slot.along - other.along, slot.side - other.side)).toBeGreaterThan(2.6);
    });
  });

  it("tells where the hop over the canal begins: a straight run up to its near bank, and a straight road beyond", () => {
    const edge = roadSpot(HOP_LINE.edge, 0);
    expect(canalDistance(edge.x, edge.z)).toBeCloseTo(CANAL.bank, 0);
    const far = roadSpot(HOP_LINE.far, 0);
    expect(canalDistance(far.x, far.z)).toBeCloseTo(CANAL.bank, 0);
    expect(HOP_LINE.far - HOP_LINE.edge).toBeGreaterThan(8);
    expect(HOP_LINE.far - HOP_LINE.edge).toBeLessThan(12.5);
    // Long enough for a child to see it and press: well over a second, flat out.
    expect((HOP_LINE.edge - HOP_LINE.from) / HOVER.top).toBeGreaterThan(1.3);
    for (let s = HOP_LINE.from; s < HOP_LINE.far + 9; s += 1) expect(Math.abs(bendAt(CIRCUIT_TRACK, s)), `${s}`).toBeLessThan(1e-3);
  });

  it("lays boost strips along the lap on different sides of the road, none on the hop or on the grid", () => {
    expect(BOOST_STRIPS.length).toBeGreaterThanOrEqual(6);
    expect(new Set(BOOST_STRIPS.map((strip) => Math.sign(strip.side))).size).toBe(3);
    for (const strip of BOOST_STRIPS) {
      expect(Math.abs(strip.side) + strip.halfWidth).toBeLessThan(CIRCUIT.halfWidth);
      expect(strip.along + strip.length < HOP_LINE.from || strip.along > HOP_LINE.far + 4, `${strip.along}`).toBe(true);
      expect(strip.along).toBeGreaterThan(12);
      expect(strip.along).toBeLessThan(LAP_LENGTH - 30);
      const middle = roadSpot(strip.along + strip.length / 2, strip.side);
      expect(stripAt(middle.x, middle.z)).toBe(BOOST_STRIPS.indexOf(strip));
      const beside = roadSpot(strip.along + strip.length / 2, strip.side + (strip.side > 0 ? -1 : 1) * (strip.halfWidth + 0.6));
      expect(stripAt(beside.x, beside.z)).toBe(-1);
    }
    expect(stripAt(0, 0)).toBe(-1);
  });

  it("knows how sharply it bends at any place, round and round", () => {
    for (let s = 0.3; s < LAP_LENGTH; s += 3.7) {
      expect(Math.abs(roadBend(s) - bendAt(CIRCUIT_TRACK, s, 2)), `${s}`).toBeLessThan(0.012);
      expect(roadBend(s + LAP_LENGTH)).toBeCloseTo(roadBend(s), 9);
      expect(roadBend(s - LAP_LENGTH)).toBeCloseTo(roadBend(s), 9);
    }
  });

  it("has a quick way round it that never leaves it: wide into a bend and close by the inside, so that every bend is gentler", () => {
    /** The sharpest bend of a way along the road, over a few metres. */
    const sharpest = (side: (s: number) => number) => {
      let most = 0;
      for (let s = 0; s < LAP_LENGTH; s++) {
        const [a, b, c] = [-5, 0, 5].map((d) => roadSpot(s + d, side(s + d)));
        const turn = Math.atan2((b.x - a.x) * (c.z - b.z) - (b.z - a.z) * (c.x - b.x), (b.x - a.x) * (c.x - b.x) + (b.z - a.z) * (c.z - b.z));
        most = Math.max(most, Math.abs(turn) / ((Math.hypot(b.x - a.x, b.z - a.z) + Math.hypot(c.x - b.x, c.z - b.z)) / 2));
      }
      return most;
    };
    expect(sharpest(raceLine)).toBeLessThan(sharpest(() => 0) * 0.8);
    for (let s = 0; s < LAP_LENGTH; s++) {
      expect(Math.abs(raceLine(s)), `${s}`).toBeLessThan(CIRCUIT.halfWidth - 1.2);
      expect(Math.abs(raceLine(s + 1) - raceLine(s)), `${s}`).toBeLessThan(0.4);
    }
    // In the middle of the tightest bend it is on the inside, which is the left.
    expect(raceLine(268)).toBeLessThan(-1.5);
  });

  it("has bends worth calling out, each called in good time, on the side they go", () => {
    expect(ROAD_CALLS.length).toBeGreaterThanOrEqual(3);
    expect(new Set(ROAD_CALLS.map((call) => call.way)).size).toBeGreaterThan(1);
    for (const call of ROAD_CALLS) {
      // The next bend to begin: he may be coming out of the one before as it is called.
      let begins = call.along;
      while (Math.abs(roadBend(begins)) >= 1 / 60) begins++;
      while (Math.abs(roadBend(begins)) < 1 / 60) begins++;
      expect(begins - call.along, `the call at ${call.along}`).toBeGreaterThan(15);
      expect(begins - call.along, `the call at ${call.along}`).toBeLessThan(45);
      // Which ways it goes in the seventy metres from there, one after another.
      const ways: string[] = [];
      for (let s = begins; s < begins + 70; s++) {
        const way = Math.abs(roadBend(s)) < 1 / 60 ? null : roadBend(s) > 0 ? "right" : "left";
        if (way && way !== ways[ways.length - 1]) ways.push(way);
      }
      if (call.way === "zigzag") expect(ways, `the call at ${call.along}`).toEqual(["left", "right", "left"]);
      else expect(ways[0], `the call at ${call.along}`).toBe(call.way);
      // None runs into the words about the canal, or the hop itself.
      expect(call.along < HOP_LINE.from - 60 || call.along > HOP_LINE.far + 5).toBe(true);
    }
  });
});
