import { describe, expect, it } from "vitest";
import { LAP_LENGTH, roadSpot } from "@/game/world/canyon/circuit";
import { CIRCUIT } from "@/game/world/canyon/sites";
import { roundedLoop } from "@/game/world/track";
import { CIRCUIT_ROAD } from "./canyonDriving";
import { crossed, pastMarks, roadPlace, spotOn } from "./roadMarks";

const track = CIRCUIT_ROAD.track;

describe("a place on a road", () => {
  it("is a spot on the ground and the way the road runs there", () => {
    expect(spotOn(track, { along: 120, side: -2.5 })).toEqual(roadSpot(120, -2.5));
    // The start straight runs east along z = 46: two metres to the right of its middle is two metres further south.
    const spot = spotOn(track, { along: 10, side: 2 });
    expect(spot.x).toBeCloseTo(9.5, 1);
    expect(spot.z).toBeCloseTo(48, 5);
    expect(spot.yaw).toBeCloseTo(Math.PI / 2, 5);
  });
});

describe("where a kart is on a road", () => {
  it("is how far along it, how far from its middle, and on which side", () => {
    for (const [along, side] of [
      [100, 2],
      [250, -3.5],
      [LAP_LENGTH - 4, 0.5],
    ]) {
      const spot = roadSpot(along, side);
      const place = roadPlace(CIRCUIT_ROAD, spot.x, spot.z, along - 6);
      expect(place.along).toBeCloseTo(along, 1);
      expect(place.side).toBeCloseTo(side, 1);
      expect(place.distance).toBeCloseTo(Math.abs(side), 1);
    }
  });

  it("is found again on the whole road by a kart that has left the stretch it was on", () => {
    // Lifted from the start straight to the far side of the island: it was at 20 a moment ago.
    const spot = roadSpot(300, 1);
    const place = roadPlace(CIRCUIT_ROAD, spot.x, spot.z, 20);
    expect(place.along).toBeCloseTo(300, 1);
    expect(place.side).toBeCloseTo(1, 1);
  });

  it("is still the stretch it was on for a kart just off the edge of it", () => {
    const spot = roadSpot(100, CIRCUIT.halfWidth + 1.5);
    expect(roadPlace(CIRCUIT_ROAD, spot.x, spot.z, 98).along).toBeCloseTo(100, 1);
  });

  it("is never taken to be on another stretch that happens to pass close by, until the kart is well off its own", () => {
    // A long thin loop: east along z = 0, round, and back west along z = 12, each side five metres wide.
    const thin = { track: roundedLoop([{ x: -40, z: 0, radius: 6 }, { x: 40, z: 0, radius: 6 }, { x: 40, z: 12, radius: 6 }, { x: -40, z: 12, radius: 6 }]), halfWidth: 5 };
    const back = roadPlace(thin, 0, 12, 0);
    const out = roadPlace(thin, 0, 0, 0);
    expect(back.distance).toBeCloseTo(0, 6);
    expect(out.distance).toBeCloseTo(0, 6);
    expect(back.along - out.along).toBeGreaterThan(60);
    // On its way back, the kart has run wide: off the edge of its own side, and nearer the middle of the other.
    const wide = roadPlace(thin, 0, 5.5, back.along - 2);
    expect(wide.along).toBeCloseTo(back.along, 1);
    expect(wide.distance).toBeCloseTo(6.5, 6);
    expect(wide.side).toBeCloseTo(6.5, 6);
    // Further still, and it is on the other side of the loop for good.
    const over = roadPlace(thin, 0, 4.5, back.along - 2);
    expect(over.along).toBeCloseTo(out.along, 1);
    expect(over.distance).toBeCloseTo(4.5, 6);
    expect(over.side).toBeCloseTo(4.5, 6);
  });

  it("is the nearest of the road for a kart far out on the sand", () => {
    // Twenty metres south of the start straight, with nothing known of where it was.
    const place = roadPlace(CIRCUIT_ROAD, 10, 66, 250);
    expect(place.along).toBeCloseTo(10.5, 0);
    expect(place.distance).toBeCloseTo(20, 1);
    expect(place.side).toBeCloseTo(20, 1);
  });
});

describe("marks across a road", () => {
  const marks = [0, 95, 200];
  const at = (along: number, distance = 0) => ({ along, distance, side: distance });

  it("are before a kart or behind it by so far, for the marks it is at", () => {
    expect(pastMarks(track, marks, at(93), 10, 5)).toEqual([null, -2, null]);
    expect(pastMarks(track, marks, at(97.5), 10, 5)).toEqual([null, 2.5, null]);
    expect(pastMarks(track, marks, at(200), 10, 5)).toEqual([null, null, 0]);
  });

  it("are met across the end of the lap as anywhere else", () => {
    const [start] = pastMarks(track, marks, at(LAP_LENGTH - 3), 10, 5);
    expect(start).toBeCloseTo(-3, 9);
    expect(pastMarks(track, marks, at(1.5), 10, 5)[0]).toBeCloseTo(1.5, 9);
  });

  it("are none of a kart's business from further along the road than the band, or from off the road", () => {
    expect(pastMarks(track, marks, at(89.9), 10, 5)).toEqual([null, null, null]);
    expect(pastMarks(track, marks, at(100.1), 10, 5)).toEqual([null, null, null]);
    expect(pastMarks(track, marks, at(95, 10.1), 10, 5)).toEqual([null, null, null]);
    expect(pastMarks(track, marks, at(95, 10), 10, 5)).toEqual([null, 0, null]);
    // Right at the edge of the band counts, either side.
    expect(pastMarks(track, marks, at(90), 10, 5)).toEqual([null, -5, null]);
    expect(pastMarks(track, marks, at(100), 10, 5)).toEqual([null, 5, null]);
    // A wider band and a longer reach take them in.
    expect(pastMarks(track, marks, at(89, 12), 14, 7)).toEqual([null, -6, null]);
  });

  it("are crossed the way the road runs, or against it, by a kart that was on one side and is now on the other", () => {
    expect(crossed(-0.4, 0.3)).toBe(1);
    expect(crossed(-0.4, 0)).toBe(1);
    expect(crossed(0.3, -0.4)).toBe(-1);
    expect(crossed(0, -0.1)).toBe(-1);
  });

  it("are not crossed by a kart that stays on one side, or was not at the mark both times", () => {
    expect(crossed(-0.4, -0.1)).toBe(0);
    expect(crossed(0, 0.3)).toBe(0);
    expect(crossed(0.3, 0.1)).toBe(0);
    expect(crossed(null, 0.3)).toBe(0);
    expect(crossed(-0.4, null)).toBe(0);
    expect(crossed(null, null)).toBe(0);
  });
});
