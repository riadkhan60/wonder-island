import { describe, expect, it } from "vitest";
import { CLIMB, pickHold, startClimb, tickClimb, type ClimbState } from "@/game/logic/abcClimb";
import { FLIGHT } from "@/game/logic/eagleFlight";
import { CAMERA } from "@/game/config/player";
import { RACE_COURSE } from "@/game/logic/activities";
import { SLED, startRace, tickRace, type Side } from "@/game/logic/sledRace";
import type { ShotRuntime } from "@/game/state/runtime";
import { CLIMBING_WALL } from "@/game/world/peaks/courses";
import { FORK_MARKERS, type ForkMarkerSpec } from "@/game/world/peaks/layout";
import { RUN_FORKS, RUN_TRACK, runHalfWidth } from "@/game/world/peaks/run";
import { terrainHeight } from "@/game/world/peaks/terrain";
import { poseAt } from "@/game/world/track";
import type { Point3 } from "@/game/world/types";
import { buildForkMarker } from "./models";
import { SKY_PLACE } from "./skyPlaceShapes";
import { climberPlace, holdPlace, localPoint, sledPlace, type Place } from "./rides";
import { CLIMB_SHOT, climbShot, dampShot, FLIGHT_SHOT, flightShot, newShot, RACE_SHOT, raceShot, SHOT_DAMP } from "./shots";

const cameraOf = (shot: ShotRuntime): Point3 => ({ x: shot.x, y: shot.y, z: shot.z });
const lookOf = (shot: ShotRuntime): Point3 => ({ x: shot.lookX, y: shot.lookY, z: shot.lookZ });

/** How far off the middle of the picture a point is, as the angle at the camera, in degrees. */
function offCentre(shot: ShotRuntime, point: Point3): number {
  const a = { x: shot.lookX - shot.x, y: shot.lookY - shot.y, z: shot.lookZ - shot.z };
  const b = { x: point.x - shot.x, y: point.y - shot.y, z: point.z - shot.z };
  const dot = a.x * b.x + a.y * b.y + a.z * b.z;
  return (Math.acos(Math.min(1, dot / (Math.hypot(a.x, a.y, a.z) * Math.hypot(b.x, b.y, b.z)))) * 180) / Math.PI;
}

/** How far to one side of the middle of the picture a point is, as the angle at the camera seen from above, in degrees. */
function sidewaysOff(shot: ShotRuntime, point: Point3): number {
  const look = Math.atan2(shot.lookX - shot.x, shot.lookZ - shot.z);
  const there = Math.atan2(point.x - shot.x, point.z - shot.z);
  return Math.abs((((there - look) * 180) / Math.PI + 540) % 360 - 180);
}

/** Half the height of the picture, in degrees, on a sideways screen. */
const HALF_VIEW = CAMERA.fov / 2;
/** Half the width of the picture, in degrees, on the narrowest screen: a tall phone (19.5 by 9) held upright. */
const HALF_WIDTH_UPRIGHT = (Math.atan(Math.tan(((CAMERA.portraitFov / 2) * Math.PI) / 180) * (9 / 19.5)) * 180) / Math.PI;

/** The sides a sled has taken at the forks it has passed: the side it is on now, for want of anything better. */
const sidesTaken = (sled: { along: number; across: number }): Side[] =>
  RUN_FORKS.filter((fork) => fork.at <= sled.along).map(() => (sled.across < 0 ? "left" : "right"));

describe("the camera on the sled run", () => {
  const sleds: { along: number; across: number; speed: number }[] = [];
  for (let along = 0; along <= RUN_TRACK.length; along += 7) {
    for (const side of [-0.6, 0, 0.6]) sleds.push({ along, across: side * runHalfWidth(along), speed: 7 });
  }

  it("rides behind Milo and above him, clear of the snow", () => {
    for (const sled of sleds) {
      const shot = raceShot(sled, sidesTaken(sled), newShot());
      const milo = sledPlace(sled);
      const way = poseAt(RUN_TRACK, sled.along);
      const behind = (milo.x - shot.x) * way.dirX + (milo.z - shot.z) * way.dirZ;
      expect(behind, `at ${sled.along}`).toBeGreaterThan(RACE_SHOT.back * 0.7);
      expect(shot.y - milo.y, `at ${sled.along}`).toBeGreaterThan(1.5);
      expect(shot.y - terrainHeight(shot.x, shot.z), `at ${sled.along}`).toBeGreaterThanOrEqual(RACE_SHOT.clear - 1e-9);
    }
  });

  it("looks on down the run past him, with him well in the picture", () => {
    for (const sled of sleds) {
      const shot = raceShot(sled, sidesTaken(sled), newShot());
      const milo = sledPlace(sled);
      const way = poseAt(RUN_TRACK, sled.along);
      // Near the bottom the run ends, and the camera looks at where it stops.
      if (sled.along < RUN_TRACK.length - 2) {
        expect((shot.lookX - milo.x) * way.dirX + (shot.lookZ - milo.z) * way.dirZ, `at ${sled.along}`).toBeGreaterThan(1);
      }
      expect(offCentre(shot, { ...milo, y: milo.y + 0.6 }), `at ${sled.along}`).toBeLessThan(HALF_VIEW * 0.8);
    }
  });

  it("follows him part of the way across the run, so a turn of the sled shows", () => {
    // Here the camera is well clear of the forks, on the run between the first two.
    const middle = raceShot({ along: 28, across: 0, speed: 7 }, ["left"], newShot());
    const right = raceShot({ along: 28, across: 2, speed: 7 }, ["left"], newShot());
    const way = poseAt(RUN_TRACK, 28);
    const moved = (right.x - middle.x) * -way.dirZ + (right.z - middle.z) * way.dirX;
    expect(moved).toBeGreaterThan(0.5);
    expect(moved).toBeLessThan(2);
  });
});

describe("the camera passing what stands in each fork of the run", () => {
  /** How far each thing in a fork reaches out from its middle, and how tall it is, measured on its model. */
  const sizes = new Map<ForkMarkerSpec["kind"], { reach: number; top: number }>();
  const size = (kind: ForkMarkerSpec["kind"]) => {
    const known = sizes.get(kind);
    if (known) return known;
    const position = buildForkMarker(kind).getAttribute("position");
    let reach = 0;
    let top = 0;
    for (let i = 0; i < position.count; i++) {
      reach = Math.max(reach, Math.hypot(position.getX(i), position.getZ(i)));
      top = Math.max(top, position.getY(i));
    }
    sizes.set(kind, { reach, top });
    return { reach, top };
  };
  /** Room to spare round a thing, so it never fills the picture as the camera goes by. */
  const ROOM = 0.6;
  const clearOf = (camera: Point3, marker: ForkMarkerSpec) => {
    const { reach, top } = size(marker.kind);
    return Math.hypot(camera.x - marker.x, camera.z - marker.z) > reach + ROOM || camera.y > marker.y + top + ROOM;
  };
  const sign = (side: Side) => (side === "left" ? -1 : 1);

  it("goes round each one on the side Milo took, wherever he is across the run by then", () => {
    FORK_MARKERS.forEach((marker, k) => {
      for (const taken of ["left", "right"] as const) {
        for (let along = RUN_FORKS[k].at; along <= RUN_FORKS[k].at + RACE_SHOT.back + 8; along += 0.25) {
          for (const across of [-2.6, -1.3, 0, 1.3, 2.6]) {
            const sides: Side[] = [...RUN_FORKS.slice(0, k).map(() => "left" as const), taken];
            const shot = raceShot({ along, across, speed: 7 }, sides, newShot());
            expect(clearOf(cameraOf(shot), marker), `${marker.kind}, taken ${taken}, Milo at ${along} and ${across} across`).toBe(true);
          }
        }
      }
    });
  });

  it("stays clear as it glides after him at full speed while he steers straight back across past it", () => {
    const top = SLED.cruise + SLED.boost;
    FORK_MARKERS.forEach((marker, k) => {
      const fork = RUN_FORKS[k];
      for (const taken of ["left", "right"] as const) {
        const sled = { along: fork.at - 14, across: sign(taken) * 1.8, speed: top };
        const shot = newShot();
        let first = true;
        const sides: Side[] = RUN_FORKS.slice(0, k).map(() => "left" as const);
        for (let t = 0; sled.along < fork.at + RACE_SHOT.back + 10; t += 1 / 60) {
          sled.along += top / 60;
          if (sled.along >= fork.at && sides.length === k) sides.push(taken);
          // Once clear of the fork, the child steers hard for the other side.
          if (sled.along > fork.at + SLED.markerZone) sled.across = Math.max(-2.6, Math.min(2.6, sled.across - sign(taken) * (SLED.steer / 60)));
          dampShot(shot, raceShot(sled, sides, newShot()), 1 / 60, first);
          first = false;
          const where = `${marker.kind}, taken ${taken}, Milo at ${sled.along.toFixed(2)} and ${sled.across.toFixed(2)} across`;
          expect(clearOf(cameraOf(shot), marker), where).toBe(true);
          // And Milo is in the picture all the while, even on a tall phone held upright.
          expect(sidewaysOff(shot, sledPlace(sled)), where).toBeLessThan(HALF_WIDTH_UPRIGHT - 2);
        }
      }
    });
  });

  it("stays clear of them all, with Milo in the picture, through races in which the child follows every call", () => {
    for (let seed = 1; seed <= 12; seed++) {
      let state = startRace(1, 0, seed, 0, RACE_COURSE);
      const shot = newShot();
      let first = true;
      for (let t = 0; t < 90 && state.phase !== "done"; t += 1 / 60) {
        const call = state.called > state.next ? state.calls[state.next] : null;
        const want = call ? sign(call) * 2.4 : state.milo.across;
        const steer = Math.abs(want - state.milo.across) < 0.15 ? 0 : Math.sign(want - state.milo.across);
        state = tickRace(state, t, steer, RACE_COURSE).state;
        dampShot(shot, raceShot(state.milo, state.taken, newShot()), 1 / 60, first);
        first = false;
        const where = `seed ${seed}, calls ${state.calls.join(" ")}, Milo at ${state.milo.along.toFixed(2)} and ${state.milo.across.toFixed(2)} across`;
        for (const marker of FORK_MARKERS) expect(clearOf(cameraOf(shot), marker), `${marker.kind}, ${where}`).toBe(true);
        expect(sidewaysOff(shot, sledPlace(state.milo)), where).toBeLessThan(HALF_WIDTH_UPRIGHT - 2);
      }
      expect(state.phase, `seed ${seed}`).toBe("done");
    }
  });

  it("eases out to the side and back without a jump, however he steers", () => {
    for (const fork of RUN_FORKS) {
      for (const across of [-2.6, 0, 2.6]) {
        let last: ShotRuntime | null = null;
        for (let along = fork.at; along <= fork.at + RACE_SHOT.back + 8; along += 0.05) {
          const shot = raceShot({ along, across, speed: 7 }, RUN_FORKS.filter((f) => f.at <= fork.at).map(() => "right" as const), newShot());
          if (last) expect(Math.hypot(shot.x - last.x, shot.z - last.z), `at ${along}, ${across} across`).toBeLessThan(0.05 * 3);
          last = shot;
        }
      }
      // And steering right across while the camera goes by: no jump there either.
      const along = fork.at + RACE_SHOT.back;
      let last: ShotRuntime | null = null;
      for (let across = -2.6; across <= 2.6; across += 0.05) {
        const shot = raceShot({ along, across, speed: 7 }, RUN_FORKS.filter((f) => f.at <= fork.at).map(() => "left" as const), newShot());
        if (last) expect(Math.hypot(shot.x - last.x, shot.z - last.z), `${across} across`).toBeLessThan(0.05);
        last = shot;
      }
    }
  });

  it("is back to following him part of the way across a sled's length or so past each one", () => {
    RUN_FORKS.forEach((fork, k) => {
      // The camera 6 past the fork, Milo as far again ahead of it.
      const along = fork.at + 6 + RACE_SHOT.back;
      const sides: Side[] = RUN_FORKS.slice(0, k + 1).map(() => "left" as const);
      const middle = raceShot({ along, across: 0, speed: 7 }, sides, newShot());
      const right = raceShot({ along, across: 2, speed: 7 }, sides, newShot());
      const way = poseAt(RUN_TRACK, along - RACE_SHOT.back);
      expect((right.x - middle.x) * -way.dirZ + (right.z - middle.z) * way.dirX, fork.id).toBeCloseTo(2 * RACE_SHOT.follow, 5);
    });
  });
});

describe("the camera on Skye's back", () => {
  const skyes: Place[] = [
    { x: 0, y: 60, z: 0, yaw: 0, pitch: 0, roll: 0 },
    { x: -40, y: 75, z: 30, yaw: 2.2, pitch: -0.3, roll: 0.5 },
    { x: 25, y: 52, z: -60, yaw: -1.4, pitch: 0.4, roll: -0.6 },
  ];

  it("flies behind her and a little above, looking on the way she flies, with her in the picture", () => {
    for (const skye of skyes) {
      const shot = flightShot(skye, newShot());
      const ahead = { x: Math.sin(skye.yaw), z: Math.cos(skye.yaw) };
      expect((skye.x - shot.x) * ahead.x + (skye.z - shot.z) * ahead.z).toBeCloseTo(FLIGHT_SHOT.back, 9);
      expect(shot.y - skye.y).toBeCloseTo(FLIGHT_SHOT.up, 9);
      expect((shot.lookX - skye.x) * ahead.x + (shot.lookZ - skye.z) * ahead.z).toBeCloseTo(FLIGHT_SHOT.ahead, 9);
      expect(offCentre(shot, skye)).toBeLessThan(HALF_VIEW * 0.8);
      // Out ahead to the places in the sky, only a little down: not at the ground far below.
      const dip = Math.atan2(shot.y - shot.lookY, Math.hypot(shot.lookX - shot.x, shot.lookZ - shot.z));
      expect(dip).toBeGreaterThan(0);
      expect((dip * 180) / Math.PI).toBeLessThan(10);
    }
  });

  it("looks up while Skye asks, so that both hoops are seen between her words and the foot of a phone held sideways", () => {
    // Where her card ends there, of 390 lines. She hovers about a metre above the middle of the two hoops, a little way before them.
    const [card, high] = [156, 390];
    const reach = SKY_PLACE.ring.radius + SKY_PLACE.ring.tube;
    for (const skye of skyes) {
      const line = (shot: ShotRuntime, y: number) => {
        const flat = (p: { x: number; z: number }) => Math.hypot(p.x - shot.x, p.z - shot.z);
        const hoop = { x: skye.x + Math.sin(skye.yaw) * FLIGHT.guideAhead, z: skye.z + Math.cos(skye.yaw) * FLIGHT.guideAhead };
        const up = Math.atan2(skye.y - 1 + y - shot.y, flat(hoop)) - Math.atan2(shot.lookY - shot.y, flat({ x: shot.lookX, z: shot.lookZ }));
        return high / 2 - (Math.tan(up) / Math.tan((HALF_VIEW * Math.PI) / 180)) * (high / 2);
      };
      const [flying, asking] = [flightShot(skye, newShot()), flightShot(skye, newShot(), true)];
      expect(line(flying, FLIGHT.lane + reach)).toBeLessThan(card);
      expect(line(asking, FLIGHT.lane + reach)).toBeGreaterThan(card);
      expect(line(asking, -FLIGHT.lane - reach)).toBeLessThan(high);
      // And she is still in the picture herself.
      expect(offCentre(asking, skye)).toBeLessThan(HALF_VIEW * 0.9);
    }
  });

  it("stays level however she leans and tips, so the sky does not swing about", () => {
    const [a, b] = [skyes[1], { ...skyes[1], pitch: 0.4, roll: -0.6 }];
    expect(flightShot(b, newShot())).toEqual(flightShot(a, newShot()));
  });
});

describe("the camera at the climbing rock", () => {
  const rock: Place = { x: CLIMBING_WALL.x, y: CLIMBING_WALL.y, z: CLIMBING_WALL.z, yaw: CLIMBING_WALL.yaw, pitch: 0, roll: 0 };

  /** A climb played right through, each moment of it. */
  function moments(seed: number): { state: ClimbState; now: number }[] {
    const out: { state: ClimbState; now: number }[] = [];
    let state = tickClimb(startClimb(1, seed, 0), CLIMB.startTime).state;
    let now = CLIMB.startTime;
    const hold = (until: number) => {
      for (; now < until; now += 0.1) out.push({ state, now });
    };
    while (state.phase === "choose") {
      hold(now + 0.5);
      state = pickHold(state, state.rows[state.row].answer, now).state;
      hold(now + CLIMB.climbTime);
      state = tickClimb(state, now).state;
    }
    hold(now + CLIMB.topTime);
    state = tickClimb(state, now).state;
    hold(now + CLIMB.slideTime);
    return out;
  }

  it("stands out in front of the face, clear of the ground, looking at it with Milo in the picture", () => {
    for (const { state, now } of moments(2)) {
      const milo = climberPlace(state, now);
      const shot = climbShot(milo, newShot());
      const [, , out] = localPoint(rock, cameraOf(shot));
      const [, , lookOut] = localPoint(rock, lookOf(shot));
      expect(out).toBeCloseTo(CLIMB_SHOT.out, 9);
      expect(lookOut).toBeLessThan(out - 5);
      expect(shot.y - terrainHeight(shot.x, shot.z)).toBeGreaterThanOrEqual(CLIMB_SHOT.clear - 1e-9);
      expect(offCentre(shot, { ...milo, y: milo.y + 0.5 }), `${state.phase}`).toBeLessThan(HALF_VIEW * 0.8);
    }
  });

  it("shows all three holds of the row he is asked about, even on a tall phone held upright", () => {
    for (const { state, now } of moments(5)) {
      if (state.phase !== "choose") continue;
      const shot = climbShot(climberPlace(state, now), newShot());
      for (let column = 0; column < CLIMB.columns; column++) {
        // With a little room to spare for the hold itself and the letter on it.
        expect(offCentre(shot, holdPlace(state.row, column)), `row ${state.row}, column ${column}`).toBeLessThan(HALF_WIDTH_UPRIGHT - 2);
      }
    }
  });

  it("follows him part of the way across the face", () => {
    const left = climbShot(localToWorld(rock, -1.6, 4, 0.55), newShot());
    const [x] = localPoint(rock, cameraOf(left));
    expect(x).toBeCloseTo(-1.6 * CLIMB_SHOT.follow, 9);
  });
});

/** A point given across, up and out from the foot of the rock. */
function localToWorld(rock: Place, x: number, y: number, out: number): Point3 {
  return {
    x: rock.x + x * Math.cos(rock.yaw) + out * Math.sin(rock.yaw),
    y: rock.y + y,
    z: rock.z - x * Math.sin(rock.yaw) + out * Math.cos(rock.yaw),
  };
}

describe("a camera gliding after its shot", () => {
  const target: ShotRuntime = { x: 10, y: 5, z: -3, lookX: 12, lookY: 4, lookZ: 1 };

  it("starts right on it", () => {
    expect(dampShot(newShot(), target, 0.016, true)).toEqual(target);
  });

  it("glides part of the way there each frame, the place it looks at faster than where it is", () => {
    const shot = { ...target, x: 9, lookX: 11 };
    dampShot(shot, target, 0.05, false);
    expect(shot.x).toBeGreaterThan(9);
    expect(shot.x).toBeLessThan(10);
    expect(shot.lookX).toBeGreaterThan(11);
    expect(shot.lookX).toBeLessThan(12);
    expect(shot.lookX - 11).toBeGreaterThan(shot.x - 9);
    expect(SHOT_DAMP.look).toBeGreaterThan(SHOT_DAMP.position);
  });

  it("cuts straight to a shot far away, rather than flying across the mountain to it", () => {
    const shot = { ...target, x: target.x - SHOT_DAMP.jump - 1 };
    expect(dampShot(shot, target, 0.016, false)).toEqual(target);
  });
});
