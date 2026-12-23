import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { gearRadius } from "@/game/logic/gears";
import { GEARS, GEAR_TEETH } from "@/game/logic/gearTrain";
import { GEAR_BOARD } from "@/game/world/city/sites";
import { apart, lightness } from "@/test/colours";
import { bounds, corners, facesOf, paintedIn, ready, triangles } from "@/test/models";
import { cogReach } from "./cogs";
import {
  buildBell, buildBoardCog, buildBoardRail, buildBoardSign, buildClockHouse, buildCuckoo, buildCrank, buildMillSails, buildMillTower, buildPeg, buildPickRing, buildPin, buildRoundabout, buildRoundaboutTop, buildStrap, GEAR_THICK, OFF, PRIZE_ROOM, SAILS_AT,
} from "./gearPieces";
import { GEAR_PAINT, SIGN_PAINT } from "./palette";
import { BOARD_PAINT } from "./street";

const SIZES = [8, 12, 16, 32] as const;
const far = (points: readonly THREE.Vector3[]) => Math.max(...points.map((p) => Math.hypot(p.x, p.y)));

describe("the gears of Gordon's board", () => {
  it("come in every size there is to choose from, each as big as the rules have it, light to draw", () => {
    expect([...new Set(Object.values(GEAR_TEETH).flat())].sort((a, b) => a - b)).toEqual([...SIZES]);
    for (const teeth of SIZES) {
      const model = buildBoardCog(teeth);
      ready(model);
      expect(far(corners(model))).toBeCloseTo(cogReach(teeth, GEARS.per).tip, 2);
      expect(triangles(model), `${teeth}`).toBeLessThan(teeth === 32 ? 900 : 520);
      // Flat enough that what is before it is not hidden in it, and with no back for nobody to see.
      const all = bounds(corners(model));
      expect(all.max.z - all.min.z).toBeLessThan(0.32);
      expect(facesOf(model).filter((face) => face.looks.z < -0.9)).toHaveLength(0);
    }
  });

  it("have a colour for each size that stands out on the board and is unlike the others", () => {
    for (const teeth of SIZES) {
      expect(paintedIn(buildBoardCog(teeth), GEAR_PAINT[teeth].face).length).toBeGreaterThan(20);
      expect(apart(GEAR_PAINT[teeth].face, BOARD_PAINT.gears)).toBeGreaterThan(0.3);
      for (const other of SIZES) if (other !== teeth) expect(apart(GEAR_PAINT[teeth].face, GEAR_PAINT[other].face), `${teeth} and ${other}`).toBeGreaterThan(0.12);
    }
  });

  it("have one tooth to follow with the eyes, the one that points right", () => {
    for (const teeth of SIZES) {
      const marked = paintedIn(buildBoardCog(teeth), GEAR_PAINT[teeth].mark);
      expect(marked.length).toBeGreaterThan(0);
      for (const p of marked) expect(p.x).toBeGreaterThan(teeth * GEARS.per * 0.7);
      expect(apart(GEAR_PAINT[teeth].mark, GEAR_PAINT[teeth].face)).toBeGreaterThan(0.2);
    }
  });
});

describe("what else is on the board", () => {
  it("has a peg to put a gear on, a rail for the one that slides, and a ring for each size that is just wider than the gear", () => {
    for (const model of [buildPeg(), buildBoardRail(), buildStrap(), buildCrank(), buildPin()]) {
      ready(model);
      expect(triangles(model)).toBeLessThan(260);
    }
    // The rail and the strap are one long, to be stretched to what is needed.
    const rail = bounds(corners(buildBoardRail()));
    expect([rail.min.x, rail.max.x]).toEqual([0, 1]);
    const strap = bounds(corners(buildStrap()));
    expect([strap.min.y, strap.max.y]).toEqual([0, 1]);
    for (const teeth of [0, ...SIZES] as const) {
      const ring = corners(buildPickRing(teeth));
      const inner = Math.min(...ring.map((p) => Math.hypot(p.x, p.y)));
      if (teeth > 0) expect(inner).toBeGreaterThan(cogReach(teeth, GEARS.per).tip);
      else expect(inner).toBeGreaterThan(far(corners(buildPeg())));
      expect(far(ring)).toBeLessThan(inner + 0.12);
    }
  });

  it("has a handle whose knob goes round outside the plate with the arrow, in front of the gears beside it", () => {
    const crank = corners(buildCrank());
    const knob = crank.filter((p) => p.x > 0.42);
    expect(Math.min(...knob.map((p) => p.x)) + 0.02).toBeGreaterThan(0.42);
    expect(knob.length).toBeGreaterThan(40);
    // The hub of the gear beside even the smallest is further away than it reaches.
    expect(far(crank)).toBeLessThan(gearRadius(16, GEARS.per) - 0.12);
    // Beyond its own gear it is in front of every gear's face.
    const front = OFF.gear + GEAR_THICK / 2;
    for (const p of crank) if (p.x > 0.2) expect(OFF.crank + p.z).toBeGreaterThan(front);
  });

  it("has signs that face the child, and lit ones that are brighter than those that are not", () => {
    for (const kind of ["clockwise", "against", "question", "bell", "handle"] as const) {
      for (const look of ["plain", "lit", "unlit"] as const) {
        const model = buildBoardSign(kind, look);
        ready(model);
        expect(triangles(model)).toBeLessThan(160);
        const faces = facesOf(model);
        expect(faces.every((face) => face.looks.z > 0.99)).toBe(true);
        expect(faces.some((face) => face.is(SIGN_PAINT[look]))).toBe(true);
      }
    }
    expect(lightness(SIGN_PAINT.lit) - lightness(SIGN_PAINT.unlit)).toBeGreaterThan(0.15);
    expect(apart(SIGN_PAINT.lit, SIGN_PAINT.unlit)).toBeGreaterThan(0.2);
    expect(apart(SIGN_PAINT.lit, SIGN_PAINT.plain)).toBeGreaterThan(0.1);
    // Not lit yet, they are pale, and still to be counted.
    expect(apart(SIGN_PAINT.unlit, BOARD_PAINT.gears)).toBeGreaterThan(0.17);
  });

  it("has a bell that hangs from its nail, with its mouth down where the pin goes by", () => {
    const bell = bounds(corners(buildBell()));
    expect(bell.max.y).toBeLessThan(0.02);
    expect(bell.min.y).toBeGreaterThan(-0.6);
    const mouth = corners(buildBell()).filter((p) => p.y < bell.min.y + 0.18);
    expect(Math.max(...mouth.map((p) => p.x))).toBeCloseTo(bell.max.x, 2);
    expect(triangles(buildBell())).toBeLessThan(400);
  });
});

describe("what the trains of the first round set going", () => {
  it("fits on top of the board, stands on it, and is light", () => {
    for (const model of [buildMillTower(), buildClockHouse(), buildRoundabout()]) {
      ready(model);
      const all = bounds(corners(model));
      expect(all.min.y).toBeCloseTo(0, 2);
      expect(all.max.y).toBeGreaterThan(0.6);
      expect(all.max.y).toBeLessThan(PRIZE_ROOM);
      expect(Math.max(all.max.x, -all.min.x)).toBeLessThan(0.6);
      expect(triangles(model)).toBeLessThan(700);
    }
    expect(PRIZE_ROOM).toBeLessThan(1.25);
    expect(GEAR_BOARD.width / 2).toBeGreaterThan(4);
  });

  it("has sails that go round before their tower, a bird that comes out of its door, and a top that goes round", () => {
    const sails = corners(buildMillSails());
    // As far one way as the other: four sails about their middle.
    const box = bounds(sails);
    expect(box.max.x).toBeCloseTo(-box.min.x, 2);
    expect(box.max.y).toBeCloseTo(-box.min.y, 2);
    expect(box.max.x).toBeCloseTo(box.max.y, 2);
    expect(SAILS_AT.y + box.max.y).toBeLessThan(PRIZE_ROOM);
    expect(SAILS_AT.y + box.min.y).toBeGreaterThan(-0.02);
    expect(SAILS_AT.z + box.min.z).toBeGreaterThan(Math.max(...corners(buildMillTower()).filter((p) => p.y > SAILS_AT.y - 0.1).map((p) => p.z)) - 0.09);
    const bird = bounds(corners(buildCuckoo()));
    const house = bounds(corners(buildClockHouse()));
    expect(bird.max.x - bird.min.x).toBeLessThan((house.max.x - house.min.x) * 0.6);
    const top = bounds(corners(buildRoundaboutTop()));
    expect(top.max.y).toBeLessThan(PRIZE_ROOM);
    expect(top.max.x).toBeCloseTo(-top.min.x, 1);
  });
});
