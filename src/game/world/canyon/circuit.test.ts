import { describe, expect, it } from "vitest";
import { bendAt, nearestOnTrack, poseAt } from "../track";
import { CIRCUIT_TRACK, GATE_OFFSETS, GATE_ROWS, GRID, GRID_ACROSS, HOME_SLOTS, LAP_LENGTH, LAP_MARKS, gateSpot, gridSpot, onRoad, roadNearest, roadSpot, roadWithin } from "./circuit";
import { CIRCUIT } from "./sites";

describe("the kart circuit", () => {
  it("is a loop long enough for a lap to feel like a journey, and short enough to do three", () => {
    expect(CIRCUIT_TRACK.closed).toBe(true);
    expect(LAP_LENGTH).toBe(CIRCUIT_TRACK.length);
    expect(LAP_LENGTH).toBeGreaterThan(440);
    expect(LAP_LENGTH).toBeLessThan(500);
  });

  it("starts in the middle of the long straight in the south, heading east", () => {
    const start = poseAt(CIRCUIT_TRACK, 0);
    expect(Math.abs(start.x)).toBeLessThan(2);
    expect(start.z).toBeCloseTo(46, 9);
    expect(start.dirX).toBeCloseTo(1, 9);
    // The straight runs on for a good way before and after the line.
    for (const s of [-36, -18, 18, 36]) expect(Math.abs(bendAt(CIRCUIT_TRACK, s)), `${s}`).toBeLessThan(1e-6);
  });

  it("has no bend tighter than a kart can take with a little braking", () => {
    let tightest = Infinity;
    for (let s = 0; s < LAP_LENGTH; s += 1) {
      const bend = Math.abs(bendAt(CIRCUIT_TRACK, s));
      if (bend > 1e-6) tightest = Math.min(tightest, 1 / bend);
    }
    expect(tightest).toBeGreaterThan(10.5);
    expect(tightest).toBeLessThan(12);
  });

  it("bends both ways, so a lap is more than turning left", () => {
    let left = 0;
    let right = 0;
    for (let s = 0; s < LAP_LENGTH; s += 1) {
      const bend = bendAt(CIRCUIT_TRACK, s);
      if (bend < -0.01) left++;
      if (bend > 0.01) right++;
    }
    expect(left).toBeGreaterThan(100);
    expect(right).toBeGreaterThan(40);
  });

  it("never comes back so close to itself that two stretches of road touch", () => {
    let closest = Infinity;
    for (let s = 0; s < LAP_LENGTH; s += 2) {
      const p = poseAt(CIRCUIT_TRACK, s);
      for (let t = s + 50; t < LAP_LENGTH; t += 2) {
        if (LAP_LENGTH - t + s < 50) continue;
        const q = poseAt(CIRCUIT_TRACK, t);
        closest = Math.min(closest, Math.hypot(p.x - q.x, p.z - q.z));
      }
    }
    // Two roads and both their verges fit between the middles, with room to spare.
    expect(closest).toBeGreaterThan(2 * (CIRCUIT.halfWidth + CIRCUIT.verge) + 6);
  });

  it("keeps well inside the island all the way round", () => {
    for (let s = 0; s < LAP_LENGTH; s += 1) {
      const p = poseAt(CIRCUIT_TRACK, s);
      expect(Math.hypot(p.x, p.z), `${s}`).toBeLessThan(71);
    }
  });
});

describe("finding the road", () => {
  it("agrees with a search of the whole circuit, near the road", () => {
    for (let i = 0; i < 300; i++) {
      const s = (i * 37.3) % LAP_LENGTH;
      const pose = poseAt(CIRCUIT_TRACK, s);
      const across = ((i * 7) % 23) - 11;
      const x = pose.x - pose.dirZ * across;
      const z = pose.z + pose.dirX * across;
      const whole = nearestOnTrack(CIRCUIT_TRACK, x, z)!;
      const near = roadNearest(x, z, 14)!;
      expect(near, `${x},${z}`).not.toBeNull();
      expect(near.distance).toBeCloseTo(whole.distance, 9);
      expect(near.along).toBeCloseTo(whole.along, 9);
      expect(near.side).toBeCloseTo(whole.side, 9);
    }
  });

  it("finds exactly what a search of the whole circuit finds, anywhere within reach, and nothing further away", () => {
    let seed = 99;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let n = 0; n < 6000; n++) {
      const k = Math.floor(random() * CIRCUIT_TRACK.xs.length);
      // Anywhere on the island, near the road, or right on one of its points where two stretches meet.
      const kind = n % 3;
      const x = kind === 0 ? -150 + random() * 300 : CIRCUIT_TRACK.xs[k] + (kind === 1 ? (random() - 0.5) * 30 : 0);
      const z = kind === 0 ? -150 + random() * 300 : CIRCUIT_TRACK.zs[k] + (kind === 1 ? (random() - 0.5) * 30 : 0);
      const reach = [3, 6, 8, 15, 30][n % 5];
      expect(roadNearest(x, z, reach), `${x},${z} within ${reach}`).toEqual(nearestOnTrack(CIRCUIT_TRACK, x, z, reach));
    }
  });

  it("knows whether the road comes within a distance of a spot, just as finding the nearest point of it would", () => {
    let seed = 4242;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    let near = 0;
    for (let n = 0; n < 6000; n++) {
      const k = Math.floor(random() * CIRCUIT_TRACK.xs.length);
      const x = n % 2 === 0 ? -150 + random() * 300 : CIRCUIT_TRACK.xs[k] + (random() - 0.5) * 30;
      const z = n % 2 === 0 ? -150 + random() * 300 : CIRCUIT_TRACK.zs[k] + (random() - 0.5) * 30;
      const within = [0.5, 5, 6.5, 13, 20][n % 5];
      const nearest = roadNearest(x, z, within);
      expect(roadWithin(x, z, within), `${x},${z} within ${within}`).toBe(nearest !== null);
      if (nearest) near++;
      // Right at the distance it is.
      if (nearest) expect(roadWithin(x, z, nearest.distance)).toBe(true);
    }
    expect(near).toBeGreaterThan(1000);
  });

  it("gives no answer far from the road", () => {
    // The post office, and out at sea.
    expect(roadNearest(-6, 0, 10)).toBeNull();
    expect(roadNearest(120, 120, 14)).toBeNull();
    expect(roadNearest(0, 46 + 9, 8)).toBeNull();
    expect(roadNearest(0, 46 + 7, 8)).not.toBeNull();
  });

  it("knows what is on the road and what is beside it", () => {
    expect(onRoad(0, 46)).toBe(true);
    expect(onRoad(10, 46 + CIRCUIT.halfWidth - 0.1)).toBe(true);
    expect(onRoad(10, 46 + CIRCUIT.halfWidth + 0.1)).toBe(false);
    expect(onRoad(-6, 0)).toBe(false);
  });
});

describe("the starting grid", () => {
  it("lines up a kart for everyone in the Cup behind the start line: five lanes, every other one half a row further back, front first", () => {
    // A hundred and five friends, six racers, and Milo.
    expect(GRID).toHaveLength(112);
    const lanes = GRID_ACROSS.length;
    expect(lanes).toBe(5);
    for (let row = 0; row < GRID.length / lanes; row++) {
      const slots = GRID.slice(row * lanes, row * lanes + lanes);
      // Three in front, by either edge and in the middle of the road; and two behind them, each between two of those. The last row is as long as it has to be.
      expect(slots.map((slot) => slot.side), `row ${row}`).toEqual([0, 2, 4, 1, 3].slice(0, slots.length).map((lane) => GRID_ACROSS[lane]));
      expect(new Set(slots.slice(0, 3).map((slot) => slot.along)).size, `row ${row}`).toBe(1);
      expect(new Set(slots.slice(3).map((slot) => slot.along)).size, `row ${row}`).toBeLessThanOrEqual(1);
      const next = GRID[(row + 1) * lanes];
      // A kart's own length from nose to tail, and not quite half of it again to the one in front in its own lane.
      if (next) expect(slots[0].along - next.along, `row ${row}`).toBeCloseTo(2.65, 9);
      if (next) expect(slots[0].along - slots[3].along, `row ${row}`).toBeCloseTo((slots[0].along - next.along) / 2, 9);
    }
    // Nobody comes before a kart that stands further forward.
    for (let i = 1; i < GRID.length; i++) expect(GRID[i].along, `slot ${i}`).toBeLessThanOrEqual(GRID[i - 1].along);
    expect(GRID[0].along).toBeLessThan(-3);
    expect(GRID[0].along).toBeGreaterThan(-6);
    // The lanes are left to right across the road, evenly, with the middle one in the middle of it.
    for (let i = 1; i < lanes; i++) expect(GRID_ACROSS[i] - GRID_ACROSS[i - 1]).toBeCloseTo(1.75, 9);
    expect(GRID_ACROSS[2]).toBe(0);
  });

  it("keeps every kart on the tarmac, with room to steer either side, and the last row in the last bend, clear of the stripe in the middle of it", () => {
    for (const [i, slot] of GRID.entries()) {
      // A kart reaches 0.9 from its middle, and keeps a little more in from the edge.
      expect(Math.abs(slot.side) + 0.9 + 0.3, `slot ${i}`).toBeLessThanOrEqual(CIRCUIT.halfWidth);
      const spot = gridSpot(i);
      expect(onRoad(spot.x, spot.z), `slot ${i}`).toBe(true);
      // How far the stripe is in front of the line, going back.
      const stripe = LAP_MARKS[LAP_MARKS.length - 1] - LAP_LENGTH;
      expect(slot.along - 0.9 - stripe, `slot ${i}`).toBeGreaterThan(1);
    }
  });

  it("gives every kart room of its own", () => {
    for (let i = 0; i < GRID.length; i++) {
      for (let j = i + 1; j < GRID.length; j++) {
        const a = gridSpot(i);
        const b = gridSpot(j);
        // Two karts' reach and a little more.
        expect(Math.hypot(a.x - b.x, a.z - b.z), `${i} vs ${j}`).toBeGreaterThan(2);
      }
    }
  });

  it("points the front row east, the way the race goes", () => {
    for (let slot = 0; slot < GRID_ACROSS.length; slot++) expect(gridSpot(slot).yaw).toBeCloseTo(Math.PI / 2, 9);
  });
});

describe("the rows of number gates", () => {
  it("stand across straight stretches of road, well apart all round the lap", () => {
    expect(GATE_ROWS.length).toBe(6);
    for (const [i, along] of GATE_ROWS.entries()) {
      for (let s = along - 7; s <= along + 3; s += 1) expect(Math.abs(bendAt(CIRCUIT_TRACK, s)), `row ${i} at ${s}`).toBeLessThan(1e-6);
      const next = GATE_ROWS[(i + 1) % GATE_ROWS.length];
      const gap = (next - along + LAP_LENGTH) % LAP_LENGTH;
      expect(gap, `row ${i}`).toBeGreaterThan(40);
    }
    // In the order a kart meets them after the start line.
    expect([...GATE_ROWS].sort((a, b) => a - b)).toEqual([...GATE_ROWS]);
    expect(GATE_ROWS[0]).toBeGreaterThan(30);
  });

  it("have three gates each, side by side inside the road", () => {
    expect(GATE_OFFSETS).toHaveLength(3);
    expect(GATE_OFFSETS[0]).toBe(-GATE_OFFSETS[2]);
    expect(GATE_OFFSETS[1]).toBe(0);
    // A gate is as wide as the gap to the next one: together they fill the road, less a kerb's width each side.
    const width = GATE_OFFSETS[2] - GATE_OFFSETS[1];
    expect(GATE_OFFSETS[2] + width / 2).toBeLessThanOrEqual(CIRCUIT.halfWidth);
    expect(width).toBeGreaterThan(2.6);
    for (const [row] of GATE_ROWS.entries()) {
      for (let gate = 0; gate < 3; gate++) {
        const spot = gateSpot(row, gate);
        expect(onRoad(spot.x, spot.z), `row ${row} gate ${gate}`).toBe(true);
      }
    }
  });

  it("counts gates from the left of the way a kart drives", () => {
    // On the start straight a kart heads east, so its left is north (smaller z).
    const row = GATE_ROWS.length - 1;
    const left = gateSpot(row, 0);
    const right = gateSpot(row, 2);
    const pose = poseAt(CIRCUIT_TRACK, GATE_ROWS[row]);
    const across = (right.x - left.x) * -pose.dirZ + (right.z - left.z) * pose.dirX;
    expect(across).toBeGreaterThan(5);
  });
});

describe("the stripes a lap is counted by", () => {
  it("begin with the start line and go on round the lap in order, well apart", () => {
    expect(LAP_MARKS).toHaveLength(6);
    expect(LAP_MARKS[0]).toBe(0);
    for (const [i, along] of LAP_MARKS.entries()) {
      const next = LAP_MARKS[(i + 1) % LAP_MARKS.length];
      const gap = (next - along + LAP_LENGTH) % LAP_LENGTH;
      // Far enough apart to be an event each, near enough that one is never long in coming.
      expect(gap, `stripe ${i}`).toBeGreaterThan(40);
      expect(gap, `stripe ${i}`).toBeLessThan(120);
    }
    expect([...LAP_MARKS].sort((a, b) => a - b)).toEqual([...LAP_MARKS]);
  });

  it("has one in the middle of each turn-round on the west side, where the road doubles back on itself", () => {
    // The hairpin: half way round it the road runs south.
    const hairpin = poseAt(CIRCUIT_TRACK, LAP_MARKS[4]);
    expect(hairpin.x).toBeCloseTo(-22, 0);
    expect(hairpin.z).toBeCloseTo(5, 0);
    expect(hairpin.dirZ).toBeGreaterThan(0.99);
    // The last bend: half way round it the road runs south too, on the far side.
    const last = poseAt(CIRCUIT_TRACK, LAP_MARKS[5]);
    expect(last.x).toBeCloseTo(-56, 0);
    expect(last.z).toBeCloseTo(31, 0);
    expect(last.dirZ).toBeGreaterThan(0.99);
  });

  it("has one under the rock arch at the mouth of the canyon", () => {
    const arch = poseAt(CIRCUIT_TRACK, LAP_MARKS[2]);
    expect(arch.x).toBeCloseTo(21, 0);
    expect(arch.z).toBeCloseTo(-60, 1);
  });
});

describe("where the karts pull up after a race", () => {
  it("is along the pit side of the start straight, past the line and short of the first bend: one place for each kart on the podium, and one more for Milo", () => {
    expect(HOME_SLOTS).toHaveLength(4);
    for (const [i, slot] of HOME_SLOTS.entries()) {
      expect(slot.along, `slot ${i}`).toBeGreaterThan(10);
      for (let s = slot.along - 4; s <= slot.along + 6; s += 1) expect(Math.abs(bendAt(CIRCUIT_TRACK, s)), `slot ${i} at ${s}`).toBeLessThan(1e-6);
      // On the road, at its right-hand edge: the south side, where the pit lane and the podium are.
      expect(slot.side).toBeGreaterThan(3);
      const spot = roadSpot(slot.along, slot.side);
      expect(onRoad(spot.x, spot.z)).toBe(true);
      expect(spot.z).toBeGreaterThan(46 + 3);
    }
  });

  it("gives the first kart home the place furthest along, so nobody has to pass a kart that has pulled up", () => {
    for (let i = 1; i < HOME_SLOTS.length; i++) {
      // A kart's length and a little more between one and the next.
      expect(HOME_SLOTS[i - 1].along - HOME_SLOTS[i].along, `slot ${i}`).toBeGreaterThan(4);
    }
  });
});
