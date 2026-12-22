import { describe, expect, it } from "vitest";
import { clamp } from "@/game/core/math";
import { CLIMB, pickHold, startClimb, tickClimb, type ClimbState } from "@/game/logic/abcClimb";
import { FLIGHT_COURSE } from "@/game/logic/activities";
import { FLIGHT, landNow, startFlight, tickFlight, type FlightState } from "@/game/logic/eagleFlight";
import { SLED } from "@/game/logic/sledRace";
import { CLIMBING_WALL, NEST, SKY_CORRIDOR, SKY_JOIN, SKY_TRACK } from "@/game/world/peaks/courses";
import { PERCH_YAW } from "@/game/world/peaks/skyPath";
import { nearestOnRun, RUN_TRACK, runHalfWidth } from "@/game/world/peaks/run";
import { terrainHeight } from "@/game/world/peaks/terrain";
import { poseAt } from "@/game/world/track";
import type { Point3 } from "@/game/world/types";
import { SKYE_AIR, SLED_SEAT } from "./creatures";
import {
  CLING,
  climberGrips,
  climberPlace,
  holdPlace,
  HOLDS,
  LEDGE,
  localPoint,
  PAW_GRIP,
  placePoint,
  seatOn,
  skyePlace,
  followSlide,
  newSlideTrack,
  SLED_TURN,
  sledPlace,
  slidingSled,
  type Place,
} from "./rides";

const close = (a: Point3, b: Point3) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
const facing = (place: Pick<Place, "yaw">) => ({ x: Math.sin(place.yaw), z: Math.cos(place.yaw) });
const wrap = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle));

describe("placing a point on something that is turned and tipped", () => {
  const still: Place = { x: 1, y: 2, z: 3, yaw: 0, pitch: 0, roll: 0 };

  it("just moves a point when nothing is turned", () => {
    expect(close(placePoint(still, [0.5, 0.25, -1]), { x: 1.5, y: 2.25, z: 2 })).toBeLessThan(1e-9);
  });

  it("turns by yaw the same way everything faces: yaw a quarter turn faces +x", () => {
    expect(close(placePoint({ ...still, yaw: Math.PI / 2 }, [0, 0, 1]), { x: 2, y: 2, z: 3 })).toBeLessThan(1e-9);
  });

  it("tips the nose down for a pitch above 0, in the direction it faces", () => {
    const nose = placePoint({ ...still, yaw: Math.PI / 2, pitch: 0.3 }, [0, 0, 1]);
    expect(close(nose, { x: 1 + Math.cos(0.3), y: 2 - Math.sin(0.3), z: 3 })).toBeLessThan(1e-9);
  });

  it("lowers the right side for a roll above 0 (a thing facing +z has its right at -x)", () => {
    const right = placePoint({ ...still, roll: 0.3 }, [-1, 0, 0]);
    expect(right.y).toBeCloseTo(2 - Math.sin(0.3), 9);
    const left = placePoint({ ...still, roll: 0.3 }, [1, 0, 0]);
    expect(left.y).toBeCloseTo(2 + Math.sin(0.3), 9);
  });

  it("seats a rider where the seat is, turned and tipped with what they ride", () => {
    const place: Place = { x: 4, y: 5, z: 6, yaw: 1, pitch: 0.4, roll: -0.2 };
    const seated = seatOn(place, [0.1, 0.3, -0.2]);
    expect(close(seated, placePoint(place, [0.1, 0.3, -0.2]))).toBeLessThan(1e-9);
    expect([seated.yaw, seated.pitch, seated.roll]).toEqual([1, 0.4, -0.2]);
  });

  it("finds where a point of the world lies in the frame of something turned and tipped: the way back from placing it", () => {
    const places: Place[] = [still, { x: 4, y: 5, z: 6, yaw: 1, pitch: 0.4, roll: -0.2 }, { x: -3, y: 1, z: 2, yaw: -2.5, pitch: -0.3, roll: 0.5 }];
    const points = [[0.5, 0.25, -1], [0, 0, 1], [-0.3, 1.2, 0.4]] as const;
    for (const place of places) {
      for (const point of points) {
        const [x, y, z] = localPoint(place, placePoint(place, point));
        expect(Math.hypot(x - point[0], y - point[1], z - point[2])).toBeLessThan(1e-9);
      }
    }
  });
});

describe("a sled on the run", () => {
  const alongs: number[] = [];
  for (let s = 0.5; s < RUN_TRACK.length - 0.5; s += 1) alongs.push(s);

  it("slides down the middle of the run on the snow, facing down it", () => {
    for (const along of alongs) {
      const place = sledPlace({ along, across: 0 });
      const middle = poseAt(RUN_TRACK, along);
      expect(Math.hypot(place.x - middle.x, place.z - middle.z)).toBeLessThan(1e-9);
      expect(place.y).toBeCloseTo(terrainHeight(place.x, place.z), 9);
      const ahead = facing(place);
      expect(ahead.x * middle.dirX + ahead.z * middle.dirZ).toBeGreaterThan(0.9999);
    }
  });

  it("is to the right of the way down when across is above 0, and to the left below", () => {
    for (const along of alongs) {
      for (const across of [-1.5, 1.5]) {
        const place = sledPlace({ along, across });
        const near = nearestOnRun(place.x, place.z)!;
        expect(Math.sign(near.side)).toBe(Math.sign(across));
        expect(near.distance).toBeCloseTo(1.5, 1);
      }
    }
  });

  it("lies along the snow under it in every lane, tipping down the slope and leaning with the ground", () => {
    let steepest = 0;
    let leaning = 0;
    for (const along of alongs) {
      // The middle, the lanes Milo keeps to and the marmots' lanes nearer the banks, either side.
      const lanes = [0, ...[SLED.innerMargin, SLED.outerMargin].flatMap((margin) => [-1, 1].map((side) => side * (runHalfWidth(along) - margin)))];
      for (const across of lanes) {
        const place = sledPlace({ along, across });
        steepest = Math.max(steepest, place.pitch);
        leaning = Math.max(leaning, Math.abs(place.roll));
        for (const corner of [
          [0.45, 0, 0.7],
          [-0.45, 0, 0.7],
          [0.45, 0, -0.7],
          [-0.45, 0, -0.7],
        ] as const) {
          const p = placePoint(place, corner);
          expect(Math.abs(p.y - terrainHeight(p.x, p.z))).toBeLessThan(0.06);
        }
      }
    }
    // Where the run is steep the sled's nose dips well down; near the banks it leans.
    expect(steepest).toBeGreaterThan(0.4);
    expect(leaning).toBeGreaterThan(0.15);
  });

  it("turns smoothly down the whole run at racing speed, in any lane, never in jumps", () => {
    for (const across of [-2, 0, 2]) {
      const step = (SLED.cruise + SLED.boost) / 60;
      let last = sledPlace({ along: 0, across });
      for (let along = step; along <= RUN_TRACK.length; along += step) {
        const place = sledPlace({ along, across });
        // The run's sharpest bend turns a sled about 0.006 a frame; a jump at a point of the run would be several times that.
        expect(Math.abs(wrap(place.yaw - last.yaw))).toBeLessThan(0.012);
        // Nor a sideways hop as the run bends.
        const moved = Math.hypot(place.x - last.x, place.z - last.z);
        expect(moved).toBeLessThan(step * 1.6);
        last = place;
      }
    }
  });

  it("seats Milo on the seat of his sled", () => {
    const place = sledPlace({ along: 20, across: -1 });
    const seat = seatOn(place, [0, SLED_SEAT.y, SLED_SEAT.z]);
    expect(close(seat, placePoint(place, [0, SLED_SEAT.y, SLED_SEAT.z]))).toBeLessThan(1e-9);
    expect(seat.y - place.y).toBeGreaterThan(SLED_SEAT.y * 0.8);
  });
});

describe("a sled sliding across the run", () => {
  const along = 30;
  const straight = sledPlace({ along, across: 0 });
  const middle = poseAt(RUN_TRACK, along);
  /** The right of the way down, where across grows. */
  const right = { x: -middle.dirZ, z: middle.dirX };
  const turn = (slide: number) => Math.abs(wrap(slidingSled(straight, slide).yaw - straight.yaw));

  it("points straight down the run while it is not sliding", () => {
    expect(slidingSled(straight, 0)).toEqual(straight);
  });

  it("turns its nose the way it slides: right while sliding right, left while sliding left", () => {
    for (const slide of [0.5, SLED.steer]) {
      const toRight = facing(slidingSled(straight, slide));
      const toLeft = facing(slidingSled(straight, -slide));
      expect(toRight.x * right.x + toRight.z * right.z).toBeGreaterThan(0);
      expect(toLeft.x * right.x + toLeft.z * right.z).toBeLessThan(0);
    }
  });

  it("turns a little for a slow slide, and at most SLED_TURN, at a full steer or faster", () => {
    expect(turn(SLED.steer)).toBeCloseTo(SLED_TURN, 9);
    expect(turn(-SLED.steer * 3)).toBeCloseTo(SLED_TURN, 9);
    expect(turn(SLED.steer / 2)).toBeCloseTo(SLED_TURN / 2, 9);
    // Enough to see the sled answer the stick, not so much that it seems to skid sideways down the run.
    expect(SLED_TURN).toBeGreaterThan(0.15);
    expect(SLED_TURN).toBeLessThan(0.45);
  });

  it("keeps its place, tip and lean on the snow as it turns", () => {
    const turned = slidingSled(straight, 2);
    expect(turned).toMatchObject({ x: straight.x, y: straight.y, z: straight.z, pitch: straight.pitch, roll: straight.roll });
  });
});

describe("following how fast a sled slides across the run", () => {
  const DT = 1 / 60;

  it("is still for a sled going straight down the run", () => {
    const track = newSlideTrack();
    for (let i = 0; i < 120; i++) expect(followSlide(track, { along: 10 + i * SLED.cruise * DT, across: 1.2 }, DT)).toBe(0);
  });

  it("settles smoothly on how fast a steered sled is really sliding, within half a second, without overshooting", () => {
    const track = newSlideTrack();
    let across = 0;
    let last = followSlide(track, { along: 10, across }, DT);
    for (let i = 1; i <= 30; i++) {
      across += SLED.steer * DT;
      const slide = followSlide(track, { along: 10 + i * SLED.cruise * DT, across }, DT);
      expect(slide).toBeGreaterThanOrEqual(last);
      expect(slide).toBeLessThanOrEqual(SLED.steer + 1e-9);
      // Settled smoothly: a little more each frame, never all at once.
      expect(slide - last).toBeLessThan(SLED.steer * 0.25);
      last = slide;
    }
    expect(last).toBeGreaterThan(SLED.steer * 0.9);
  });

  it("starts over without a jolt when the sleds are set back at the top for a new race", () => {
    const track = newSlideTrack();
    let across = 0;
    for (let i = 0; i <= 30; i++) followSlide(track, { along: 80 + i * SLED.cruise * DT, across: (across += SLED.steer * DT) }, DT);
    expect(followSlide(track, { along: 0, across: -2 }, DT)).toBe(0);
    expect(followSlide(track, { along: 0.05, across: -2 }, DT)).toBe(0);
  });

  it("holds still while the game is paused", () => {
    const track = newSlideTrack();
    let across = 0;
    let slide = 0;
    for (let i = 0; i <= 10; i++) slide = followSlide(track, { along: 10 + i * 0.1, across: (across += SLED.steer * DT) }, DT);
    expect(followSlide(track, { along: 11, across }, 0)).toBe(slide);
  });
});

describe("Skye flying with Milo on her back", () => {
  const perch: Point3 = { x: NEST.x, y: NEST.y + NEST.height + SKYE_AIR.stand, z: NEST.z };
  const start = startFlight(1, 7, 0, FLIGHT_COURSE);
  const loopAt = (flown: number, rise: number, speed: number = FLIGHT.speed): FlightState => ({ ...start, phase: "loop", since: FLIGHT.takeoff, flown, rise, speed });
  const onLoop = (flown: number, rise: number): Point3 => {
    const p = poseAt(SKY_TRACK, SKY_JOIN + flown);
    return { x: p.x, y: p.y + rise, z: p.z };
  };
  const clearOfGround = (place: Point3) => place.y - terrainHeight(place.x, place.z);

  it("stands on her perch with her wings folded before she takes off, facing along the circle up to her loop", () => {
    const place = skyePlace(start, 0);
    expect(close(place, perch)).toBeLessThan(1e-9);
    expect(place.yaw).toBe(PERCH_YAW);
    // The circle that leaves the perch facing that way and meets the loop where she joins it, going its way.
    const join = onLoop(0, 0);
    const way = poseAt(SKY_TRACK, SKY_JOIN);
    const chord = Math.atan2(join.x - perch.x, join.z - perch.z);
    expect(wrap(chord - PERCH_YAW)).toBeCloseTo(wrap(Math.atan2(way.dirX, way.dirZ) - chord), 9);
    expect([place.pitch, place.roll, place.spread]).toEqual([0, 0, 0]);
  });

  it("rises to where she joins her loop as she ends her takeoff, flying the way it goes", () => {
    const place = skyePlace(start, FLIGHT.takeoff - 1e-6);
    expect(close(place, onLoop(0, 0))).toBeLessThan(0.01);
    const way = poseAt(SKY_TRACK, SKY_JOIN);
    expect(Math.abs(wrap(place.yaw - Math.atan2(way.dirX, way.dirZ)))).toBeLessThan(0.02);
    expect(place.spread).toBe(1);
  });

  it("flies smoothly from her perch into her loop, never jumping, spinning or changing speed suddenly, and leans into her turn", () => {
    let state = start;
    let last = skyePlace(state, 0);
    let lastStep = 0;
    let leaned = 0;
    for (let frame = 1; frame <= 60 * (FLIGHT.takeoff + 2); frame++) {
      const now = frame / 60;
      state = tickFlight(state, now, 0, FLIGHT_COURSE).state;
      const place = skyePlace(state, now);
      const step = close(place, last);
      const turn = wrap(place.yaw - last.yaw);
      expect(step).toBeLessThan((FLIGHT.speed * 1.25) / 60);
      expect(Math.abs(step - lastStep)).toBeLessThan(0.04);
      expect(Math.abs(turn)).toBeLessThan(0.06);
      if (state.phase === "takeoff" && Math.abs(turn) > 0.01) {
        expect(place.roll * turn).toBeLessThan(0);
        leaned++;
      }
      last = place;
      lastStep = step;
    }
    expect(state.phase).toBe("loop");
    expect(leaned).toBeGreaterThan(30);
  });

  it("keeps well clear of the mountain as she takes off", () => {
    for (let t = 0; t <= FLIGHT.takeoff; t += 0.05) expect(clearOfGround(skyePlace(start, t))).toBeGreaterThan(0.8);
  });

  it("flies round her loop, as far above or below it as the child has steered her", () => {
    for (const [flown, rise] of [
      [40, 2.2],
      [150, -2.2],
      [400, 0],
    ] as const) {
      const place = skyePlace(loopAt(flown, rise), 10);
      expect(close(place, onLoop(flown, rise))).toBeLessThan(1e-9);
      const way = poseAt(SKY_TRACK, SKY_JOIN + flown);
      expect(Math.abs(wrap(place.yaw - Math.atan2(way.dirX, way.dirZ)))).toBeLessThan(1e-9);
    }
  });

  it("turns smoothly all the way round her loop, a little each moment, never in jumps", () => {
    let last = skyePlace(loopAt(0, 0), 10);
    let sharpest = 0;
    for (let flown = FLIGHT.speed / 60; flown <= SKY_TRACK.length + 1; flown += FLIGHT.speed / 60) {
      const place = skyePlace(loopAt(flown, 0), 10);
      sharpest = Math.max(sharpest, Math.abs(wrap(place.yaw - last.yaw)));
      last = place;
    }
    expect(sharpest).toBeLessThan(0.02);
  });

  it("leans into the loop's turns and lifts her nose as the loop or the child takes her up", () => {
    let leaned = 0;
    for (let flown = 0; flown < SKY_TRACK.length; flown += 2) {
      const place = skyePlace(loopAt(flown, 0), 10);
      const yawAt = (s: number) => {
        const p = poseAt(SKY_TRACK, SKY_JOIN + s);
        return Math.atan2(p.dirX, p.dirZ);
      };
      // A turn to the right lowers yaw; she leans right (roll above 0) into it.
      const turn = wrap(yawAt(flown + 3) - yawAt(flown - 3));
      expect(Math.abs(place.roll)).toBeLessThanOrEqual(0.6);
      if (Math.abs(turn) > 0.08) {
        expect(Math.sign(place.roll)).toBe(-Math.sign(turn));
        leaned++;
      }
      const climb = poseAt(SKY_TRACK, SKY_JOIN + flown).climb;
      if (climb > 0.1) expect(place.pitch).toBeLessThan(0);
      if (climb < -0.1) expect(place.pitch).toBeGreaterThan(0);
    }
    expect(leaned).toBeGreaterThan(10);
    expect(skyePlace(loopAt(60, 0), 10, FLIGHT.climb).pitch).toBeLessThan(skyePlace(loopAt(60, 0), 10, 0).pitch - 0.2);
  });

  it("glides home from anywhere on her loop and lands on her perch, clear of the mountain all the way", () => {
    for (let flown = 0; flown < SKY_TRACK.length; flown += 12) {
      for (const rise of [-3.2, 0, 3.2]) {
        for (const speed of [0, FLIGHT.speed]) {
          const landing = landNow(loopAt(flown, rise, speed), 20, FLIGHT_COURSE).state;
          expect(close(skyePlace(landing, 20), onLoop(flown, rise))).toBeLessThan(1e-9);
          for (let t = 0; t <= landing.landing; t += 0.05) expect(clearOfGround(skyePlace(landing, 20 + t))).toBeGreaterThan(0.8);
          const down = skyePlace(landing, 20 + landing.landing - 1e-6);
          expect(close(down, perch)).toBeLessThan(0.01);
          // Facing the way she flew in.
          const coming = skyePlace(landing, 20 + landing.landing * 0.97);
          expect(Math.abs(wrap(down.yaw - Math.atan2(perch.x - coming.x, perch.z - coming.z)))).toBeLessThan(0.05);
        }
      }
    }
  });

  it("flies on smoothly from her loop into her landing at the end of a lap, turning steadily for home", () => {
    const flying = loopAt(SKY_TRACK.length - (FLIGHT.speed * 30) / 60, 0);
    let state = flying;
    let last = skyePlace(state, 10);
    let lastStep = FLIGHT.speed / 60;
    let leaned = 0;
    for (let frame = 1; frame <= 60 * 4; frame++) {
      const now = 10 + frame / 60;
      const flown = { ...state, flown: state.flown + FLIGHT.speed / 60 };
      state = frame < 30 ? flown : frame === 30 ? landNow(flown, now, FLIGHT_COURSE).state : state;
      const place = skyePlace(state, now);
      const step = close(place, last);
      expect(step).toBeLessThan((FLIGHT.speed * 1.5) / 60);
      // No sudden stop or burst of speed as she turns for home.
      expect(Math.abs(step - lastStep)).toBeLessThan(0.04);
      const turn = wrap(place.yaw - last.yaw);
      expect(Math.abs(turn)).toBeLessThan(0.06);
      if (state.phase === "landing" && Math.abs(turn) > 0.01) {
        expect(place.roll * turn).toBeLessThan(0);
        leaned++;
      }
      last = place;
      lastStep = step;
    }
    expect(leaned).toBeGreaterThan(30);
  });

  it("turns for home one way only, never circling right round, and then glides straight in, never turning back on herself or spinning", () => {
    for (let flown = 0; flown < SKY_TRACK.length; flown += 6) {
      for (const rise of [-SKY_CORRIDOR.down, 0, SKY_CORRIDOR.up]) {
        for (const speed of [0, FLIGHT.speed]) {
          const landing = landNow(loopAt(flown, rise, speed), 20, FLIGHT_COURSE).state;
          let last = skyePlace(landing, 20);
          let left = 0;
          let right = 0;
          let straightFrom = -1;
          for (let frame = 1; frame <= Math.ceil(landing.landing * 60); frame++) {
            const place = skyePlace(landing, 20 + Math.min(frame / 60, landing.landing - 1e-6));
            const turn = wrap(place.yaw - last.yaw);
            expect(Math.abs(turn)).toBeLessThan(0.06);
            if (turn > 1e-9) left += turn;
            if (turn < -1e-9) right -= turn;
            if (Math.abs(turn) > 1e-9) straightFrom = -1;
            else if (straightFrom < 0) straightFrom = frame;
            last = place;
          }
          // All of one way: a turn to the left, or to the right, but never some of each.
          expect(Math.min(left, right)).toBeLessThan(1e-6);
          // The short way round: never most of the way round a circle before she heads in.
          expect(left + right).toBeLessThan(1.5 * Math.PI);
          // And at the end a straight glide in, however short.
          expect(straightFrom).toBeGreaterThan(0);
        }
      }
    }
  });

  it("glides home at a gentle pace from anywhere on her loop, taking as long as the way home needs", () => {
    let longest = 0;
    for (let flown = 0; flown < SKY_TRACK.length; flown += 6) {
      for (const rise of [-SKY_CORRIDOR.down, 0, SKY_CORRIDOR.up]) {
        for (const speed of [0, FLIGHT.speed]) {
          const landing = landNow(loopAt(flown, rise, speed), 20, FLIGHT_COURSE).state;
          const steps = 240;
          let way = 0;
          let fastest = 0;
          let last = skyePlace(landing, 20);
          for (let i = 1; i <= steps; i++) {
            const place = skyePlace(landing, 20 + (landing.landing * i) / steps);
            const step = close(place, last);
            way += step;
            fastest = Math.max(fastest, step / (landing.landing / steps));
            last = place;
          }
          // The rules time her glide by the way she flies it.
          expect(Math.abs(FLIGHT_COURSE.home(flown, rise) - way)).toBeLessThan(0.01 * way);
          // On average no faster than she glides, and never much faster than she flies her loop.
          expect(way / landing.landing).toBeLessThan(FLIGHT.homeSpeed * 1.01);
          expect(fastest).toBeLessThan(FLIGHT.speed * 1.55);
          longest = Math.max(longest, landing.landing);
        }
      }
    }
    // From the far side of the mountain it is a long way home.
    expect(longest).toBeGreaterThan(9);
  });

  it("is down on her perch just as the rules say she has landed, with no jump", () => {
    for (const flown of [45, 150, 260]) {
      const going = landNow(loopAt(flown, 0), 20, FLIGHT_COURSE).state;
      let state = going;
      let now = 20;
      let last = skyePlace(state, now);
      while (state.phase !== "done") {
        now += 1 / 60;
        state = tickFlight(state, now, 0, FLIGHT_COURSE).state;
        const place = skyePlace(state, now);
        expect(close(place, last)).toBeLessThan((FLIGHT.speed * 1.55) / 60);
        last = place;
      }
      expect(close(last, perch)).toBeLessThan(1e-9);
      // Not perched and waiting before then: half a second before she lands she is still coming in.
      expect(close(skyePlace(going, 20 + going.landing - 0.5), perch)).toBeGreaterThan(0.05);
    }
  });

  it("points her nose the way she glides home, down as she comes down and up as she climbs, and levels it to land", () => {
    let downs = 0;
    let ups = 0;
    for (let flown = 0; flown < SKY_TRACK.length; flown += 12) {
      for (const rise of [-SKY_CORRIDOR.down, 0, SKY_CORRIDOR.up]) {
        const landing = landNow(loopAt(flown, rise), 20, FLIGHT_COURSE).state;
        const frames = Math.ceil(landing.landing * 60);
        const at = (frame: number) => skyePlace(landing, 20 + (landing.landing * frame) / frames);
        // Until she is most of the way home her nose follows the slope she is flying, from the moment she turns.
        for (let frame = 1; frame < frames * 0.7; frame++) {
          const before = at(frame - 1);
          const after = at(frame + 1);
          const slope = (after.y - before.y) / Math.hypot(after.x - before.x, after.z - before.z);
          expect(Math.abs(at(frame).pitch - clamp(-Math.atan(slope), -0.6, 0.6))).toBeLessThan(0.02);
          if (slope < -0.1) downs++;
          if (slope > 0.1) ups++;
        }
        expect(Math.abs(skyePlace(landing, 20 + landing.landing - 1e-6).pitch)).toBeLessThan(1e-6);
      }
    }
    expect(downs).toBeGreaterThan(200);
    expect(ups).toBeGreaterThan(50);
  });

  it("comes down onto her perch from just above it, gently, as a bird lands", () => {
    for (let flown = 0; flown < SKY_TRACK.length; flown += 12) {
      for (const rise of [-SKY_CORRIDOR.down, 0, SKY_CORRIDOR.up]) {
        const landing = landNow(loopAt(flown, rise), 20, FLIGHT_COURSE).state;
        const near = skyePlace(landing, 20 + landing.landing * 0.97);
        const down = skyePlace(landing, 20 + landing.landing - 1e-6);
        const slope = (down.y - near.y) / Math.hypot(down.x - near.x, down.z - near.z);
        expect(slope).toBeLessThan(-0.15);
        expect(slope).toBeGreaterThan(-0.45);
      }
    }
  });

  it("flies smoothly up and home again when a child would like to stop as she takes off, never jumping", () => {
    for (const stopAt of [0.2, 1, 2.5]) {
      let state = start;
      let last = skyePlace(state, 0);
      let lastStep = 0;
      for (let frame = 1; frame < 60 * 30 && state.phase !== "done"; frame++) {
        const now = frame / 60;
        state = tickFlight(state, now, 0, FLIGHT_COURSE).state;
        if (frame === Math.round(stopAt * 60)) state = landNow(state, now, FLIGHT_COURSE).state;
        const place = skyePlace(state, now);
        const step = close(place, last);
        expect(step).toBeLessThan((FLIGHT.speed * 1.55) / 60);
        expect(Math.abs(step - lastStep)).toBeLessThan(0.04);
        expect(Math.abs(wrap(place.yaw - last.yaw))).toBeLessThan(0.06);
        last = place;
        lastStep = step;
      }
      expect(state.phase).toBe("done");
      expect(close(last, perch)).toBeLessThan(1e-9);
    }
  });

  it("folds her wings on her perch once she has landed, still facing the way she flew in", () => {
    const landing = landNow(loopAt(30, 0), 20, FLIGHT_COURSE).state;
    const landed = { ...landing, phase: "done" as const, since: 20 + landing.landing };
    const place = skyePlace(landed, 40);
    expect(close(place, perch)).toBeLessThan(1e-9);
    expect(Math.abs(wrap(place.yaw - skyePlace(landing, 20 + landing.landing - 1e-6).yaw))).toBeLessThan(1e-9);
    expect([place.pitch, place.roll, place.spread]).toEqual([0, 0, 0]);
  });
});

describe("climbing the rock", () => {
  const wall = CLIMBING_WALL;
  /** A point in the rock's own frame: x across its face (to the right of someone looking at it), y up from its foot, z out from its face. */
  const onWall = (p: Point3): Point3 => {
    const dx = p.x - wall.x;
    const dz = p.z - wall.z;
    return { x: dx * Math.cos(wall.yaw) - dz * Math.sin(wall.yaw), y: p.y - wall.y, z: dx * Math.sin(wall.yaw) + dz * Math.cos(wall.yaw) };
  };
  const facesTheRock = (place: Place) => {
    const way = facing(place);
    return -(way.x * Math.sin(wall.yaw) + way.z * Math.cos(wall.yaw));
  };

  /** A climb picked right all the way: its state just as each row is asked, and just as Milo reaches each hold. */
  function climbRight(seed: number): { asked: ClimbState[]; reaching: ClimbState[]; top: ClimbState; down: ClimbState; done: ClimbState } {
    let state = tickClimb(startClimb(1, seed, 0), CLIMB.startTime).state;
    const asked: ClimbState[] = [];
    const reaching: ClimbState[] = [];
    let now = CLIMB.startTime;
    while (state.phase === "choose") {
      asked.push(state);
      now += 0.5;
      state = pickHold(state, state.rows[state.row].answer, now).state;
      reaching.push(state);
      now += CLIMB.climbTime;
      state = tickClimb(state, now).state;
    }
    const top = state;
    const down = tickClimb(top, top.since + CLIMB.topTime).state;
    const done = tickClimb(down, down.since + CLIMB.slideTime).state;
    return { asked, reaching, top, down, done };
  }

  it("sets seven rows of three holds on the face, a row apart, the first column on a child's left", () => {
    for (let row = 0; row < CLIMB.rows; row++) {
      for (let column = 0; column < CLIMB.columns; column++) {
        const hold = onWall(holdPlace(row, column));
        expect(hold.x).toBeCloseTo((column - 1) * wall.columnGap, 9);
        expect(hold.y).toBeCloseTo(HOLDS.base + row * wall.rowGap, 9);
        expect(hold.z).toBeCloseTo(HOLDS.out, 9);
        expect(Math.abs(hold.x) + HOLDS.size[0]).toBeLessThan(wall.width / 2);
        expect(hold.y + HOLDS.size[1]).toBeLessThan(LEDGE.y - LEDGE.thick);
      }
    }
    // Someone looking at the face has the rock's +x on their right.
    const toRight = { x: Math.cos(wall.yaw), z: -Math.sin(wall.yaw) };
    const across = { x: holdPlace(0, 2).x - holdPlace(0, 0).x, z: holdPlace(0, 2).z - holdPlace(0, 0).z };
    expect(across.x * toRight.x + across.z * toRight.z).toBeGreaterThan(0);
  });

  it("stands Milo at the foot of the middle of the rock, facing it, ready to climb", () => {
    const { asked } = climbRight(3);
    for (const state of [startClimb(1, 3, 0), asked[0]]) {
      const place = climberPlace(state, state.since + 0.1);
      const feet = onWall(place);
      expect(feet.x).toBeCloseTo(0, 9);
      expect(place.y).toBeCloseTo(terrainHeight(place.x, place.z), 9);
      expect(feet.z).toBeGreaterThan(CLING.out);
      expect(facesTheRock(place)).toBeGreaterThan(0.9999);
      expect(place.pose).toBe("stand");
    }
  });

  it("hangs Milo from the hold he climbed to last, under it and out from the face", () => {
    const { asked } = climbRight(5);
    for (let row = 1; row < asked.length; row++) {
      const state = asked[row];
      const place = climberPlace(state, state.since + 1);
      const below = onWall(holdPlace(row - 1, state.rows[row - 1].answer));
      const feet = onWall(place);
      expect(feet.x).toBeCloseTo(below.x, 9);
      expect(feet.y).toBeCloseTo(below.y - CLING.hang, 9);
      expect(feet.z).toBeCloseTo(CLING.out, 9);
      expect(facesTheRock(place)).toBeGreaterThan(0.9999);
      expect(place.pose).toBe("climb");
    }
  });

  it("climbs him up to each hold he picks, reaching for it, and leaves his head clear of the row above", () => {
    const { reaching } = climbRight(11);
    for (const state of reaching) {
      const before = climberPlace(state, state.since);
      const middle = climberPlace(state, state.since + CLIMB.climbTime / 2);
      const after = climberPlace(state, state.since + CLIMB.climbTime - 1e-6);
      const hold = onWall(holdPlace(state.row, state.column));
      expect(onWall(after).x).toBeCloseTo(hold.x, 3);
      expect(onWall(after).y).toBeCloseTo(hold.y - CLING.hang, 3);
      expect(middle.y).toBeGreaterThan(before.y);
      expect(middle.y).toBeLessThan(after.y);
      expect(middle.reach).toBeGreaterThan(0);
      expect(middle.reach).toBeLessThan(1);
      // The top of Milo's ears stays below the next row's holds, so its letters show.
      if (state.row + 1 < CLIMB.rows) expect(hold.y - CLING.hang + 1.75).toBeLessThan(hold.y + wall.rowGap - HOLDS.size[1] * 0.5);
    }
  });

  it("pulls him up onto the deck at the top, where he turns round to ring the bell", () => {
    const { top } = climbRight(2);
    const place = climberPlace(top, top.since + CLIMB.topTime - 1e-6);
    const feet = onWall(place);
    expect(feet.y).toBeCloseTo(LEDGE.y, 9);
    // On the boards, behind the top of the face.
    expect(feet.z).toBeLessThan(-0.3);
    expect(feet.z).toBeGreaterThan(-(LEDGE.depth - 0.3));
    expect(Math.abs(feet.x)).toBeGreaterThan(0.5);
    expect(facesTheRock(place)).toBeLessThan(-0.9999);
    expect(place.pose).toBe("stand");
  });

  it("climbs him straight up the face past its top, and only then onto the deck", () => {
    for (const seed of [2, 5, 9]) {
      const { top } = climbRight(seed);
      for (let t = 0; t <= CLIMB.topTime; t += 0.02) {
        const feet = onWall(climberPlace(top, top.since + t));
        // Never further out from the face than he hangs from a hold: no swinging out over the drop...
        expect(feet.z, `${t.toFixed(2)} s`).toBeLessThan(CLING.out + 1e-9);
        // ...below the boards, still that far out in front of the face...
        if (feet.y < LEDGE.y - 1e-9) expect(feet.z, `${t.toFixed(2)} s`).toBeGreaterThan(CLING.out - 1e-9);
        // ...and over the deck, his feet are never below its boards.
        if (feet.z < LEDGE.lip) expect(feet.y, `${t.toFixed(2)} s`).toBeGreaterThan(LEDGE.y - 1e-9);
      }
    }
  });

  it("hops off the front of the deck before he drops down the face", () => {
    for (const seed of [2, 5, 9]) {
      const { down } = climbRight(seed);
      for (let t = 0; t <= CLIMB.slideTime; t += 0.02) {
        const feet = onWall(climberPlace(down, down.since + t));
        if (feet.z < LEDGE.lip + 0.5) expect(feet.y, `${t.toFixed(2)} s`).toBeGreaterThan(LEDGE.y - 1e-9);
      }
    }
  });

  it("slides him down between the columns of holds, sitting, back to the foot of the rock", () => {
    const { down, done } = climbRight(9);
    for (let t = 0.3; t < CLIMB.slideTime; t += 0.1) {
      const feet = onWall(climberPlace(down, down.since + t));
      const nearestColumn = Math.min(...[0, 1, 2].map((column) => Math.abs(feet.x - (column - 1) * wall.columnGap)));
      expect(nearestColumn).toBeGreaterThan(0.6);
    }
    const bottom = climberPlace(down, down.since + CLIMB.slideTime - 1e-6);
    expect(bottom.y).toBeCloseTo(terrainHeight(bottom.x, bottom.z), 3);
    expect(climberPlace(down, down.since + CLIMB.slideTime / 2).pose).toBe("sit");
    const after = climberPlace(done, done.since + 1);
    expect(close(after, bottom)).toBeLessThan(0.01);
    expect(facesTheRock(after)).toBeLessThan(-0.9999);
    expect(after.pose).toBe("stand");
  });

  it("moves him smoothly through a whole climb, with wrong picks on the way", () => {
    let state = startClimb(2, 21, 0);
    let last = climberPlace(state, 0);
    let wrongs = 0;
    for (let frame = 1; frame < 60 * 40 && state.phase !== "done"; frame++) {
      const now = frame / 60;
      state = tickClimb(state, now).state;
      if (state.phase === "choose" && now - state.since > 0.4) {
        const answer = state.rows[state.row].answer;
        const wrong = (answer + 1) % CLIMB.columns;
        state = pickHold(state, state.wrongs < 1 ? wrong : answer, now).state;
        if (state.phase === "choose") wrongs++;
      }
      const place = climberPlace(state, now);
      expect(close(place, last)).toBeLessThan(0.25);
      last = place;
    }
    expect(state.phase).toBe("done");
    expect(wrongs).toBe(CLIMB.rows);
  });

  describe("where his paws hold on", () => {
    const front = HOLDS.out + HOLDS.size[2] + PAW_GRIP.ahead;

    it("holds the hold he hangs from in both paws, one either side of its middle, at arm's length in front of him", () => {
      const { asked } = climbRight(5);
      for (const state of asked.slice(1)) {
        const hold = onWall(holdPlace(state.row - 1, state.rows[state.row - 1].answer));
        const now = state.since + 0.2;
        const place = climberPlace(state, now);
        const grips = climberGrips(state, now);
        expect(grips).not.toBeNull();
        for (const [i, grip] of grips!.entries()) {
          const onRock = onWall(grip);
          expect(onRock.y).toBeCloseTo(hold.y, 9);
          expect(onRock.z).toBeCloseTo(front, 9);
          expect(Math.abs(onRock.x - hold.x)).toBeCloseTo(PAW_GRIP.across, 9);
          // In his own frame: the first paw on his -x side, as high above his feet as he hangs below the hold.
          const [x, y, z] = localPoint(place, grip);
          expect(Math.sign(x), `paw ${i}`).toBe(i === 0 ? -1 : 1);
          expect(y).toBeCloseTo(CLING.hang, 6);
          expect(z).toBeCloseTo(CLING.out - front, 6);
        }
      }
    });

    it("reaches up for the next hold with one paw and then the other, a different one first each row", () => {
      const { asked, reaching } = climbRight(5);
      const leads: number[] = [];
      for (const state of reaching) {
        const hold = onWall(holdPlace(state.row, state.column));
        const early = climberGrips(state, state.since + 0.25 * CLIMB.climbTime)!;
        const ends = climberGrips(state, state.since + CLIMB.climbTime)!;
        for (const grip of ends) expect(Math.abs(onWall(grip).y - hold.y)).toBeLessThan(1e-9);
        // A quarter of the way up, the leading paw is well above the other.
        const lead = onWall(early[0]).y > onWall(early[1]).y ? 0 : 1;
        expect(onWall(early[lead]).y - onWall(early[1 - lead]).y).toBeGreaterThan(0.3);
        leads.push(lead);
        // And the other still holds the last hold.
        if (state.row > 0) {
          const before = asked[state.row];
          const held = climberGrips(before, before.since + 0.2)!;
          expect(close(early[1 - lead], held[1 - lead])).toBeLessThan(1e-9);
        }
      }
      for (let i = 1; i < leads.length; i++) expect(leads[i]).not.toBe(leads[i - 1]);
    });

    it("ends each reach on the hold he climbed to, so his paws never jump from one row to the next", () => {
      const { asked, reaching, top } = climbRight(5);
      for (const state of reaching) {
        const next = state.row + 1 < asked.length ? asked[state.row + 1] : top;
        const ends = climberGrips(state, state.since + CLIMB.climbTime)!;
        const starts = climberGrips(next, next.since)!;
        for (const i of [0, 1]) expect(close(ends[i], starts[i]), `row ${state.row}, paw ${i}`).toBeLessThan(1e-9);
      }
      // And the first reach starts from where the paws hang at his sides on the ground, below the first hold.
      const first = reaching[0];
      const hold = onWall(holdPlace(0, first.column));
      for (const grip of climberGrips(first, first.since)!) expect(onWall(grip).y).toBeLessThan(hold.y - 1);
    });

    it("pulls himself up onto the deck by the boards just behind its front edge", () => {
      const { top } = climbRight(5);
      for (const grip of climberGrips(top, top.since + 0.35)!) {
        const onRock = onWall(grip);
        expect(Math.abs(onRock.y - LEDGE.y)).toBeLessThan(0.1);
        expect(onRock.y).toBeGreaterThan(LEDGE.y);
        expect(onRock.z).toBeGreaterThan(-0.2);
        expect(onRock.z).toBeLessThan(0);
      }
    });

    it("holds nothing standing at the foot of the rock, on the ledge, or sliding back down", () => {
      const { asked, top, down, done } = climbRight(5);
      expect(climberGrips(startClimb(1, 5, 0), 0.1)).toBeNull();
      expect(climberGrips(asked[0], asked[0].since + 0.1)).toBeNull();
      expect(climberGrips(top, top.since + 1)).toBeNull();
      expect(climberGrips(down, down.since + 0.5)).toBeNull();
      expect(climberGrips(done, done.since + 0.5)).toBeNull();
    });
  });
});
