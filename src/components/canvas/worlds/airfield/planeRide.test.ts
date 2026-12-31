import { readFileSync } from "node:fs";
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { PLAYER, viewAngle } from "@/game/config/player";
import { angleDelta } from "@/game/core/math";
import { AIRFIELD_SKY, planeAtHome } from "@/game/logic/airfieldSite";
import { asPlane, parkedPlane, PLANE, planePose, stepPlane, type Plane, type PlaneInput } from "@/game/logic/plane";
import { WORLD } from "@/game/world/airfield/config";
import { PARKED_PLANES } from "@/game/world/airfield/layout";
import { HANGAR, HANGARS, RUNWAY } from "@/game/world/airfield/sites";
import { getWorld } from "@/game/world/worlds";
import { skeleton } from "@/test/miloBody";
import { heldPose } from "../../characters/miloRide";
import { newCarry } from "../peaks/carry";
import { localPoint, placePoint, type Place } from "../peaks/rides";
import { dampShot, newShot } from "../peaks/shots";
import { followHeading } from "../canyon/drive";
import {
  blade,
  carryInPlane,
  clearOfRoofs,
  closingFlight,
  discOf,
  discShade,
  easeBearing,
  flyShot,
  FLY_SHOT,
  MIDDLE,
  newBearing,
  newWhirl,
  parkedPlace,
  planePlace,
  planeShade,
  planeShadow,
  riderPlace,
  Ridden,
  SEA,
  shadowSquare,
  throwsShadow,
  PLANE_SHADE,
  whirl,
  type Bearing,
} from "./planeRide";
import { LEGS, PLANE_HANDS, PLANE_SEAT, PLANE_WHEELS } from "./planes";

const world = getWorld("airfield");
const place = (): Place => ({ x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0 });
const NONE: PlaneInput = { steer: 0, throttle: 0, brake: 0 };
const GO: PlaneInput = { ...NONE, throttle: 1 };
const DOWN: PlaneInput = { ...NONE, brake: 1 };
/** Flying level, so high, from somewhere, that way. */
const flying = (x: number, z: number, yaw: number, y = 14): Plane => ({ ...asPlane(parkedPlane({ x, z, yaw }, AIRFIELD_SKY)), airborne: true, y, level: y, speed: PLANE.cruise });
/** Standing somewhere. */
const standing = (x: number, z: number, yaw = 0) => parkedPlane({ x, z, yaw }, AIRFIELD_SKY);
const settled = (plane: Plane, now = 0): Bearing => easeBearing(newBearing(), plane, now, 1, true);
const drawn = (plane: Plane, now = 0) => planePlace(plane, settled(plane, now), now, place());
const middleOf = (at: Place) => placePoint(at, [0, MIDDLE, 0]);
/** How high a point of her is over her middle. */
const highOf = (at: Place, x: number, z: number) => placePoint(at, [x, MIDDLE, z]).y - middleOf(at).y;

describe("where Buttercup is drawn", () => {
  it("is just where the rules have her, level, as long as she flies straight on", () => {
    const plane = flying(10, 40, 1.2);
    const at = drawn(plane);
    expect([at.x, at.y, at.z]).toEqual([expect.closeTo(plane.x, 9), expect.closeTo(plane.y, 9), expect.closeTo(plane.z, 9)]);
    expect([at.yaw, at.pitch, at.roll]).toEqual([1.2, expect.closeTo(0, 9), expect.closeTo(0, 9)]);
  });

  it("puts her nose up to climb and down to sink, and the wing down on the side she turns to", () => {
    const plane = flying(0, 0, 0.4);
    expect(highOf(drawn({ ...plane, lift: 5 }), 0, 1)).toBeGreaterThan(0.2);
    expect(highOf(drawn({ ...plane, lift: -5 }), 0, 1)).toBeLessThan(-0.2);
    // Her right side is at −x, for she looks towards +z.
    expect(highOf(drawn({ ...plane, turning: 1 }), -1, 0)).toBeLessThan(-0.3);
    expect(highOf(drawn({ ...plane, turning: -1 }), -1, 0)).toBeGreaterThan(0.3);
  });

  it("takes her round a loop with her wheels always on the outside, and brings her out of it just as she went in", () => {
    const plane = flying(0, 0, 0.7, 20);
    /** The middle of the loop: straight over her as she begins. */
    const hub = { x: 0, y: 20 + MIDDLE + PLANE.loopRadius, z: 0 };
    let highest = 0;
    for (let loop = 0.02; loop < 1; loop += 0.02) {
      const at = drawn({ ...plane, loop });
      const middle = middleOf(at);
      expect(Math.hypot(middle.x - hub.x, middle.y - hub.y, middle.z - hub.z)).toBeCloseTo(PLANE.loopRadius, 6);
      const wheels = placePoint(at, [0, 0, 0]);
      expect(Math.hypot(wheels.x - hub.x, wheels.y - hub.y, wheels.z - hub.z)).toBeCloseTo(PLANE.loopRadius + MIDDLE, 6);
      highest = Math.max(highest, middle.y);
    }
    expect(highest).toBeCloseTo(20 + MIDDLE + 2 * PLANE.loopRadius, 1);
    const [before, after] = [drawn(plane), drawn({ ...plane, loop: 0.999 })];
    expect(Math.hypot(after.x - before.x, after.y - before.y, after.z - before.z)).toBeLessThan(0.02);
  });

  it("draws the friends' planes the same way, from where the race has them", () => {
    const plane = { ...flying(3, 4, 1), lift: 3, turning: 0.8, loop: 0.3 };
    const [hers, theirs] = [drawn(plane), riderPlace(planePose(plane), place())];
    for (const key of ["x", "y", "z", "yaw", "pitch", "roll"] as const) expect(theirs[key], key).toBeCloseTo(hers[key], 6);
  });

  it("stands with all four wheels on the ground, on the flat and on a slope", () => {
    let steepest = 0;
    for (const [x, z] of [[RUNWAY.x, RUNWAY.z], [0, 22], [-50, 40], [-66, 52], [70, 30], [66, 20], [-90, 30], [30, 84]]) {
      for (const yaw of [0, 0.8, 2.2, 4]) {
        const plane = standing(x, z, yaw);
        if (AIRFIELD_SKY.water!(plane.x, plane.z)) continue;
        const at = drawn(plane);
        steepest = Math.max(steepest, Math.abs(at.pitch), Math.abs(at.roll));
        for (const [wx, , wz] of PLANE_WHEELS) {
          const foot = placePoint(at, [wx, 0, wz]);
          expect(Math.abs(foot.y - AIRFIELD_SKY.roads.support(foot.x, foot.z)), `${x} ${z} ${yaw}`).toBeLessThan(0.09);
        }
      }
    }
    // There was a slope among them.
    expect(steepest).toBeGreaterThan(0.06);
  });

  it("stands the friends' planes about where the rules have them, each with its three wheels on the ground", () => {
    for (const { id, x, z, yaw } of PARKED_PLANES) {
      const at = parkedPlace(id);
      expect([at.x, at.z, at.yaw], id).toEqual([expect.closeTo(x, 0), expect.closeTo(z, 0), yaw]);
      for (const [wx, wz] of LEGS) {
        const foot = placePoint(at, [wx, 0, wz]);
        expect(Math.abs(foot.y - AIRFIELD_SKY.roads.support(foot.x, foot.z)), `${id} ${wx} ${wz}`).toBeLessThan(0.03);
      }
    }
  });

  it("floats on the sea with her floats half in the water, rocking a little, and does not sink into the sand by the shore", () => {
    const [x, z] = [0, 120];
    expect(AIRFIELD_SKY.water!(x, z)).toBe(true);
    const plane = standing(x, z);
    const all = Array.from({ length: 200 }, (_, i) => drawn(plane, i / 10));
    const depths = all.map((at) => WORLD.seaLevel - at.y);
    expect(Math.min(...depths)).toBeGreaterThan(0.1);
    expect(Math.max(...depths)).toBeLessThan(0.28);
    expect(Math.max(...depths) - Math.min(...depths)).toBeGreaterThan(0.03);
    for (const turn of ["pitch", "roll"] as const) {
      const most = Math.max(...all.map((at) => Math.abs(at[turn])));
      expect(most, turn).toBeGreaterThan(0.01);
      expect(most, turn).toBeLessThan(0.06);
    }
    for (let far = 90; far < 130; far += 0.5) {
      const at = drawn(standing(0, far));
      expect(at.y, `${far}`).toBeGreaterThan(Math.min(world.groundHeight(0, far), AIRFIELD_SKY.roads.support(0, far)) - 0.05);
    }
  });

  it("eases from the air to the ground and back, and from land onto water: nothing of her jerks", () => {
    // Up from the runway and down on it again; and down on the sea, and out of it up the beach.
    const flights: [Plane, (t: number) => PlaneInput, number][] = [
      [standing(RUNWAY.x - 50, RUNWAY.z, Math.PI / 2), (t) => (t < 4.5 ? GO : DOWN), 14],
      [flying(0, 128, 0, 5), () => DOWN, 6],
      [standing(0, 112, Math.PI), () => ({ ...NONE, throttle: 0.6 }), 7],
    ];
    for (const rate of [30, 60, 144]) {
      for (const [from, hands, long] of flights) {
        let plane = from;
        const bearing = newBearing();
        easeBearing(bearing, plane, 0, 0, true);
        let [was, landed] = [planePlace(plane, bearing, 0, place()), false];
        for (let i = 1; i < long * rate; i++) {
          const now = i / rate;
          plane = stepPlane(plane, hands(now), 1 / rate, AIRFIELD_SKY).plane;
          landed ||= !plane.airborne;
          const at = planePlace(plane, easeBearing(bearing, plane, now, 1 / rate, false), now, place());
          expect(Math.abs(at.pitch - was.pitch) * rate, `pitch at ${now.toFixed(2)}`).toBeLessThan(1.6);
          // Out to sea the wind turns her for home, and she leans into that as quickly as for the wheel.
          expect(Math.abs(at.roll - was.roll) * rate, `roll at ${now.toFixed(2)}`).toBeLessThan(2);
          expect(Math.abs(at.y - was.y) * rate, `height at ${now.toFixed(2)}`).toBeLessThan(8);
          was = at;
        }
        expect(landed).toBe(true);
      }
    }
  });
});

describe("Buttercup from frame to frame", () => {
  it("leans over and back without a jerk when the stick is moved about, in the middle of a loop as well", () => {
    for (const rate of [60, 144]) {
      const [ridden, at] = [new Ridden(), place()];
      let plane = flying(0, 40, Math.PI / 2, 20);
      ridden.go(plane, 0, 0, at);
      expect(ridden.put).toBe(true);
      let [was, looped, most] = [at.roll, 0, 0];
      for (let i = 1; i < 8 * rate; i++) {
        const now = i / rate;
        // Hard over to one side, hard over to the other, and a loop now and then.
        const hands = { ...NONE, steer: Math.sin(now * 5) > 0 ? 1 : -1, hop: now % 2.5 < 0.2 };
        plane = stepPlane(plane, hands, 1 / rate, AIRFIELD_SKY).plane;
        ridden.go(plane, now, 1 / rate, at);
        if (plane.loop > 0) looped++;
        expect(ridden.put, `${now.toFixed(2)} s at ${rate}`).toBe(false);
        most = Math.max(most, Math.abs(angleDelta(was, at.roll)) * rate);
        was = at.roll;
      }
      expect(looped).toBeGreaterThan(3 * rate);
      expect(most, `${rate} frames a second`).toBeLessThan(6);
    }
  });

  it("is level at once where she has been put for the next round, and not still leaning as she was", () => {
    const [ridden, at] = [new Ridden(), place()];
    const turning = { ...flying(0, 40, 0, 20), turning: PLANE.turn, steer: 1 };
    ridden.go(turning, 0, 0, at);
    for (let i = 1; i < 60; i++) ridden.go(turning, i / 60, 1 / 60, at);
    expect(Math.abs(at.roll)).toBeGreaterThan(0.3);
    ridden.go(flying(60, -30, 2, 20), 1, 1 / 60, at);
    expect(ridden.put).toBe(true);
    expect(at.roll).toBeCloseTo(0, 6);
    // And she has been put there, too, if she was away in between.
    ridden.gone();
    ridden.go(flying(60, -30, 2, 20), 2, 1 / 60, at);
    expect(ridden.put).toBe(true);
  });
});

describe("Milo in his plane", () => {
  it("sits on her cushion however she is turned, even upside down, with a paw on each grip", () => {
    for (const plane of [flying(0, 0, 0), { ...flying(20, 0, 2), turning: 1, lift: 4 }, { ...flying(0, 30, 1), loop: 0.5 }, standing(0, 22)]) {
      const at = drawn(plane);
      const carry = carryInPlane(at, plane, newCarry());
      const [x, y, z] = localPoint(at, carry);
      expect(Math.hypot(x, y - PLANE_SEAT.y, z - PLANE_SEAT.z)).toBeLessThan(1e-9);
      expect([carry.yaw, carry.pitch, carry.roll, carry.pose]).toEqual([at.yaw, at.pitch, at.roll, "sit"]);
      const pose = heldPose("sit", carry.grips, { steer: 0, speed: carry.speed, time: 0, cheer: 0 });
      for (const i of [0, 1]) {
        const paw = skeleton(pose).paw(i);
        expect(Math.hypot(paw.x - (i === 0 ? -1 : 1) * PLANE_HANDS[0], paw.y + PLANE_SEAT.y - PLANE_HANDS[1], paw.z + PLANE_SEAT.z - PLANE_HANDS[2])).toBeLessThan(0.1);
      }
    }
  });

  it("sits just as well in her where she is drawn bigger, and is as much bigger himself", () => {
    for (const plane of [flying(0, 0, 0.8), { ...flying(20, 0, 2), turning: 1 }]) {
      const at = drawn(plane);
      const [as, bigger] = [1, 1.8].map((size) => carryInPlane(at, plane, newCarry(), size));
      expect([as.size, bigger.size]).toEqual([1, 1.8]);
      const [x, y, z] = localPoint(at, bigger);
      expect(Math.hypot(x, y - PLANE_SEAT.y * 1.8, z - PLANE_SEAT.z * 1.8)).toBeLessThan(1e-9);
      // His paws hold on in his own measure.
      expect(bigger.grips).toEqual(as.grips);
      expect([bigger.yaw, bigger.pitch, bigger.roll]).toEqual([as.yaw, as.pitch, as.roll]);
    }
  });

  it("jumps out from where he sits", () => {
    const plane = flying(0, 0, 0);
    expect(carryInPlane(drawn(plane), plane, newCarry()).y).toBeCloseTo(plane.y + PLANE.seat - PLAYER.centerHeight, 9);
  });
});

describe("her propeller", () => {
  it("stands still while she waits, turns slowly as he gets in and quicker as she flies, but never so quick that it flickers", () => {
    for (const rate of [30, 60, 144]) {
      const spin = newWhirl();
      const run = (seconds: number, speed: number, running: boolean) => {
        const from = spin.turned;
        for (let i = 0; i < seconds * rate; i++) {
          const was = spin.turned;
          whirl(spin, speed, running, 1 / rate);
          // Three blades: fewer than three of them pass a place in a second.
          expect(((spin.turned - was) * rate) / (Math.PI * 2)).toBeLessThan(1);
        }
        return (spin.turned - from) / seconds;
      };
      expect(run(1, 0, false)).toBe(0);
      expect(discOf(spin)).toBe(0);
      // It gathers speed, as anything heavy does.
      expect(run(0.1, 0, true)).toBeLessThan(0.7);
      run(1, 0, true);
      const idle = run(2, 0, true);
      expect(idle).toBeGreaterThan(0.8);
      expect(discOf(spin)).toBeLessThan(0.3);
      run(1.5, PLANE.cruise, true);
      expect(run(1, PLANE.cruise, true)).toBeGreaterThan(idle * 1.5);
      expect(discOf(spin)).toBeGreaterThan(0.9);
      // It runs out slowly, and comes to rest altogether.
      expect(run(0.2, 0, false)).toBeGreaterThan(idle * 0.8);
      run(5, 0, false);
      expect(run(1, 0, false)).toBe(0);
      expect(discOf(spin)).toBe(0);
    }
  });

  it("stands still behind its soft disc for whoever wants less motion", () => {
    const spin = newWhirl();
    for (let i = 0; i < 200; i++) whirl(spin, PLANE.cruise, true, 1 / 60);
    expect(blade(spin, true)).toBe(blade(newWhirl(), true));
    expect(blade(spin, false)).not.toBe(blade(newWhirl(), false));
  });
});

// ---------------------------------------------------------------------------
// The camera
// ---------------------------------------------------------------------------

/** What is flown to try the camera: from where, and what is pressed when. */
const FLIGHTS: Record<string, { from: Plane; hands: (t: number, plane: Plane) => PlaneInput; long: number }> = {
  "up from the runway, round over the garden and down again": { from: standing(RUNWAY.x - 50, RUNWAY.z, Math.PI / 2), hands: (t) => (t < 5 ? GO : t < 12 ? { ...NONE, steer: 1, throttle: t < 8 ? 1 : 0 } : { ...DOWN, steer: t < 15 ? 1 : 0 }), long: 24 },
  "from side to side": { from: flying(-60, 60, 1.6, 12), hands: (t) => ({ ...NONE, steer: Math.sign(Math.sin(t * 1.3)) }), long: 14 },
  "over the hills and the trees as low as she goes": { from: flying(60, 90, -1.7, 6), hands: () => DOWN, long: 18 },
  "loop after loop": { from: flying(-40, 60, 1.2, 16), hands: (t) => ({ ...NONE, hop: t % 2.4 < 0.2 }), long: 12 },
  "a loop low over the grass": { from: flying(-48, 60, 1.5, 4), hands: (t) => ({ ...NONE, hop: t > 0.8 && t < 1 }), long: 4 },
  "out to the edge of the sky and home": { from: flying(60, 100, 0.7, 20), hands: () => NONE, long: 16 },
  "about on the sea": { from: standing(0, 125, 2), hands: (t) => ({ ...NONE, throttle: 0.5, steer: Math.sin(t) }), long: 8 },
};
/** Flies one of them with the camera after her, and tells what is seen in each picture: of a flight that begins in the air, once the camera has fallen in behind her. */
function watched(name: string, aspect: number, tell: (seen: { t: number; plane: Plane; at: Place; camera: THREE.PerspectiveCamera; moved: number }) => void, rate = 60) {
  const { from, hands, long } = FLIGHTS[name];
  let plane = from;
  let heading = plane.yaw;
  const [bearing, target, shot] = [newBearing(), newShot(), newShot()];
  const camera = new THREE.PerspectiveCamera(viewAngle(aspect), aspect, 0.3, 900);
  for (let i = 0; i < long * rate; i++) {
    const t = i / rate;
    plane = stepPlane(plane, hands(t, plane), 1 / rate, AIRFIELD_SKY).plane;
    heading = followHeading(heading, plane.yaw, 1 / rate);
    const at = planePlace(plane, easeBearing(bearing, plane, t, 1 / rate, i === 0), t, place());
    flyShot(plane, heading, aspect, target);
    const was = { ...shot };
    clearOfRoofs(dampShot(shot, target, 1 / rate, i === 0), plane);
    camera.position.set(shot.x, shot.y, shot.z);
    camera.lookAt(shot.lookX, shot.lookY, shot.lookZ);
    camera.updateMatrixWorld(true);
    if (from.airborne && t < 0.6) continue;
    tell({ t, plane, at, camera, moved: i === 0 ? 0 : Math.hypot(shot.x - was.x, shot.y - was.y, shot.z - was.z) * rate });
  }
}
const onScreen = (camera: THREE.Camera, { x, y, z }: { x: number; y: number; z: number }) => new THREE.Vector3(x, y, z).project(camera);

describe("the camera behind her", () => {
  it.each(Object.keys(FLIGHTS))("keeps the whole of her in the picture %s, and stays out of the ground and the sea", (name) => {
    for (const [aspect, wide, tall] of [[16 / 9, 0.62, 0.8], [844 / 390, 0.62, 0.8], [360 / 640, 0.92, 0.72]]) {
      const lost: string[] = [];
      watched(name, aspect, ({ t, at, camera, moved }) => {
        for (const [x, y, z] of [[1.9, 0.8, 0], [-1.9, 0.8, 0], [0, 1.7, -1.8], [0, 0.2, 1.2], [0, 1.9, 0]] as const) {
          const seen = onScreen(camera, placePoint(at, [x, y, z]));
          if (Math.abs(seen.x) > wide || Math.abs(seen.y) > tall || seen.z > 1) lost.push(`${aspect.toFixed(2)} at ${t.toFixed(2)}: ${seen.x.toFixed(2)} ${seen.y.toFixed(2)}`);
        }
        const { x, y, z } = camera.position;
        const floor = Math.max(world.groundHeight(x, z), WORLD.seaLevel);
        if (y < floor + 0.7) lost.push(`${aspect.toFixed(2)} at ${t.toFixed(2)}: only ${(y - floor).toFixed(2)} over the ground`);
        if (moved > 60) lost.push(`${aspect.toFixed(2)} at ${t.toFixed(2)}: the camera goes ${moved.toFixed(0)} m/s`);
      });
      expect(lost.slice(0, 5)).toEqual([]);
    }
  });

  it("sees her from behind and above, near enough for Milo to be plain to see, with the sky and the land ahead", () => {
    watched("from side to side", 16 / 9, ({ t, plane, camera }) => {
      if (t < 1) return;
      const away = Math.hypot(camera.position.x - plane.x, camera.position.z - plane.z);
      expect(away).toBeGreaterThan(5);
      expect(away).toBeLessThan(12);
      expect(camera.position.y - plane.y).toBeGreaterThan(1.8);
      // The horizon lies in the upper half of the picture.
      const far = onScreen(camera, { x: camera.position.x + Math.sin(plane.yaw) * 400, y: camera.position.y, z: camera.position.z + Math.cos(plane.yaw) * 400 });
      if (Math.abs(far.x) < 1) expect(far.y).toBeGreaterThan(0.05);
      expect(far.y).toBeLessThan(0.75);
    });
    expect(FLY_SHOT.back).toBeGreaterThan(4);
  });

  it("goes through a hangar with her, under its roof and between its walls", () => {
    for (const hangar of HANGARS) {
      // Straight on, and climbing up under the roof as far as she can.
      for (const [side, aside, up, hands] of [[1, 0, 2, NONE], [-1, 0, 5, NONE], [1, 4, 2, NONE], [-1, -3, 4, NONE], [1, 5, 1, NONE], [1, 0, 4, GO], [-1, 2, 4, GO]] as const) {
        const floor = world.groundHeight(hangar.x, hangar.z);
        let plane = flying(hangar.x + side * 32, hangar.z + aside, (-side * Math.PI) / 2, floor + up);
        let heading = plane.yaw;
        const [target, shot] = [newShot(), newShot()];
        let through = 0;
        for (let i = 0; i < 5 * 60; i++) {
          // She comes in level, and is pulled up once she is under the roof.
          plane = stepPlane(plane, Math.abs(plane.x - hangar.x) < HANGAR.halfLength + 2 ? hands : NONE, 1 / 60, AIRFIELD_SKY).plane;
          heading = followHeading(heading, plane.yaw, 1 / 60);
          clearOfRoofs(dampShot(shot, flyShot(plane, heading, 16 / 9, target), 1 / 60, i === 0), plane);
          if (Math.abs(shot.x - hangar.x) > HANGAR.halfLength + 0.4) continue;
          through++;
          expect(Math.hypot(shot.z - hangar.z, shot.y - floor), `${side} ${aside} ${up} at ${(shot.x - hangar.x).toFixed(1)}`).toBeLessThan(HANGAR.radius - 0.4);
          expect(shot.y).toBeGreaterThan(floor + 0.8);
        }
        expect(through).toBeGreaterThan(40);
      }
    }
  });
});

describe("the camera once a race is over", () => {
  /** She flies on by herself, round the island: first straight on, then to the right and to the left. */
  const on = (t: number): PlaneInput => ({ ...NONE, steer: t < 2 ? 0 : t < 6 ? 0.5 : -0.5 });
  function afterwards(aspect: number, calm: boolean, tell: (seen: { t: number; plane: Plane; at: Place; camera: THREE.PerspectiveCamera; beside: THREE.Vector3; was: THREE.Vector3 }) => void) {
    let plane = flying(-60, 40, 1.3, 13);
    let heading = plane.yaw;
    const [bearing, target, behind, round] = [newBearing(), newShot(), newShot(), newShot()];
    const camera = new THREE.PerspectiveCamera(viewAngle(aspect), aspect, 0.3, 900);
    let was = new THREE.Vector3();
    // The first second is still the race, with the camera behind her.
    for (let i = -60; i < 11 * 60; i++) {
      const t = i / 60;
      plane = stepPlane(plane, on(t), 1 / 60, AIRFIELD_SKY).plane;
      heading = followHeading(heading, plane.yaw, 1 / 60);
      const at = planePlace(plane, easeBearing(bearing, plane, t, 1 / 60, i === -60), t, place());
      // The camera that follows her goes on doing so, and the closing view sets out from there.
      dampShot(behind, flyShot(plane, heading, aspect, target), 1 / 60, i === -60);
      const shot = t < 0 ? behind : closingFlight(t, behind, plane, heading, aspect, calm, round);
      camera.position.set(shot.x, shot.y, shot.z);
      camera.lookAt(shot.lookX, shot.lookY, shot.lookZ);
      camera.updateMatrixWorld(true);
      const beside = new THREE.Vector3(shot.x - plane.x, shot.y - plane.y, shot.z - plane.z);
      if (t >= 0) tell({ t, plane, at, camera, beside, was });
      was = beside;
    }
  }
  /** How far the camera is from being straight in front of her, in radians. */
  const fromFront = (plane: Plane, beside: THREE.Vector3) => Math.acos(Math.max(-1, Math.min(1, (beside.x * Math.sin(plane.yaw) + beside.z * Math.cos(plane.yaw)) / Math.hypot(beside.x, beside.z))));

  it("glides round to where Milo's face is seen, and flies along with him there, the whole of her always in the picture", () => {
    for (const [aspect, wide, tall] of [[16 / 9, 0.62, 0.8], [844 / 390, 0.62, 0.8], [360 / 640, 0.95, 0.72]]) {
      const wrong: string[] = [];
      let quickest = 0;
      afterwards(aspect, false, ({ t, plane, at, camera, beside, was }) => {
        for (const [x, y, z] of [[1.9, 0.8, 0], [-1.9, 0.8, 0], [0, 1.7, -1.8], [0, 0.2, 1.2], [0, 1.9, 0]] as const) {
          const seen = onScreen(camera, placePoint(at, [x, y, z]));
          if (Math.abs(seen.x) > wide || Math.abs(seen.y) > tall || seen.z > 1) wrong.push(`${aspect.toFixed(2)} at ${t.toFixed(2)}: ${seen.x.toFixed(2)} ${seen.y.toFixed(2)}`);
        }
        // What she turns herself it turns with her.
        const turning = beside.angleTo(was) * 60 - Math.abs(plane.turning);
        if (turning > 1.2) wrong.push(`${aspect.toFixed(2)} at ${t.toFixed(2)}: it swings round at ${turning.toFixed(2)} a second`);
        quickest = Math.max(quickest, turning);
        const off = fromFront(plane, beside);
        if (t < 0.5 && off < 2.6) wrong.push(`round too soon: ${off.toFixed(2)} at ${t.toFixed(2)}`);
        if (t > 4.5 && (off > 0.95 || off < 0.25)) wrong.push(`${off.toFixed(2)} from the front at ${t.toFixed(2)}`);
        if (t > 4.5 && (beside.length() < 5 || beside.length() > 11)) wrong.push(`${beside.length().toFixed(1)} m away at ${t.toFixed(2)}`);
      });
      expect(wrong.slice(0, 5)).toEqual([]);
      // About as fast as somebody turns their head to look round.
      expect(quickest).toBeGreaterThan(0.5);
    }
  });

  it("is there with one cut for whoever wants less motion", () => {
    let cuts = 0;
    let last = 0;
    afterwards(16 / 9, true, ({ t, plane, beside, was }) => {
      if (beside.distanceTo(was) > 0.5) cuts++;
      last = fromFront(plane, beside);
      if (t < 0.5) expect(last).toBeGreaterThan(2.6);
    });
    expect(cuts).toBe(1);
    expect(last).toBeLessThan(0.95);
  });

  it("keeps out of the ground, however low she flies and whatever hill is before her", () => {
    const low: string[] = [];
    for (let x = -90; x <= 90; x += 10) {
      for (let z = -90; z <= 90; z += 10) {
        for (let yaw = 0; yaw < 6; yaw += 1.2) {
          const plane = flying(x, z, yaw, Math.max(world.groundHeight(x, z), WORLD.seaLevel) + 0.6);
          for (let t = 0; t < 6; t += 0.5) {
            const shot = closingFlight(t, flyShot(plane, plane.yaw, 1.6, newShot()), plane, plane.yaw, 1.6, false, newShot());
            const over = shot.y - Math.max(world.groundHeight(shot.x, shot.z), WORLD.seaLevel);
            if (over < 0.9) low.push(`${over.toFixed(2)} over the ground at ${x} ${z}, ${yaw.toFixed(1)}, after ${t}`);
          }
        }
      }
    }
    expect(low.slice(0, 5)).toEqual([]);
  });
});

describe("the soft disc of a quick propeller", () => {
  it("is round, clear in its middle and past its edge, and never hides what is behind it", () => {
    for (let turn = 0; turn < 6.2; turn += 0.7) {
      const at = (far: number) => discShade(Math.cos(turn) * far, Math.sin(turn) * far);
      expect(at(1)).toBe(0);
      expect(at(0.05)).toBeLessThan(0.1);
      expect(at(0.9)).toBeGreaterThan(at(0.5));
      expect(at(0.5)).toBeGreaterThan(0.1);
      for (let far = 0; far <= 1.4; far += 0.05) expect(at(far)).toBeLessThan(0.5);
      // As good as the same all the way round: what turns so fast has no spokes.
      expect(Math.abs(at(0.6) - discShade(0.6, 0))).toBeLessThan(0.06);
    }
  });
});

describe("her soft shadow", () => {
  it("is the only one while she is in the air; on her wheels, anywhere she stands, she throws one in the sun as well", () => {
    for (const { id: friend } of PARKED_PLANES) {
      const stands = parkedPlace(friend);
      expect(throwsShadow(stands), friend).toBe(true);
      expect(throwsShadow({ ...stands, y: stands.y + 1 }), friend).toBe(false);
    }
  });

  it("is asked about for every picture of the plane Milo flies", () => {
    expect(readFileSync("src/components/canvas/worlds/airfield/PlaneField.tsx", "utf8")).toContain("castShadow = throwsShadow(place);");
  });

  it("is dark and of no colour in particular", () => {
    const { r, g, b } = new THREE.Color(PLANE_SHADE);
    expect(Math.max(r, g, b)).toBeLessThan(0.1);
    expect(g).toBeLessThanOrEqual(Math.max(r, b));
  });

  it("lies right under her on whatever is there, turned as she is, and as wide as her wings", () => {
    for (const plane of [flying(0, 30, 0.6, 12), flying(-33, 90, 2, 9), flying(0, 125, 1, 8), standing(0, 22, 0.4), flying(-41, -17, 0, 30)]) {
      const at = drawn(plane);
      const shadow = planeShadow(at, new THREE.Matrix4());
      const middle = new THREE.Vector3().applyMatrix4(shadow);
      expect(Math.hypot(middle.x - at.x, middle.z - at.z)).toBeLessThan(0.3);
      const floor = Math.max(world.supportHeight(plane.x, plane.z), WORLD.seaLevel);
      expect(middle.y).toBeGreaterThan(floor + 0.02);
      const wing = new THREE.Vector3(1, 0, 0).applyMatrix4(shadow).sub(middle);
      expect(Math.hypot(wing.x, wing.z)).toBeGreaterThan(PLANE.wing);
      expect(Math.hypot(wing.x, wing.z)).toBeLessThan(PLANE.wing + 0.8);
      expect(Math.abs(Math.sin(Math.atan2(-wing.z, wing.x) - plane.yaw))).toBeLessThan(0.05);
    }
  });

  it("is as much bigger as she is", () => {
    const at = drawn(flying(0, 125, 1, 8));
    const [as, bigger] = [1, 1.8].map((size) => {
      const [across, up, along, middle] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
      planeShadow(at, new THREE.Matrix4(), size).extractBasis(across, up, along);
      const { x, y, z } = middle.setFromMatrixPosition(planeShadow(at, new THREE.Matrix4(), size));
      return { across: across.length(), along: along.length(), x, y, z };
    });
    expect(bigger.across / as.across).toBeCloseTo(1.8, 6);
    expect(bigger.along / as.along).toBeCloseTo(1.8, 6);
    // Its middle lies as many times as far behind hers.
    expect([bigger.x - at.x, bigger.z - at.z]).toEqual([expect.closeTo((as.x - at.x) * 1.8, 6), expect.closeTo((as.z - at.z) * 1.8, 6)]);
    expect(Math.hypot(as.x - at.x, as.z - at.z)).toBeGreaterThan(0.1);
    expect(bigger.y).toBeCloseTo(as.y, 6);
  });

  it("is drawn with its front to her nose, on a square that lies face up", () => {
    const square = shadowSquare();
    const [at, uv, normal] = [square.attributes.position, square.attributes.uv, square.attributes.normal];
    for (let i = 0; i < at.count; i++) {
      expect([Math.abs(at.getX(i)), at.getY(i)]).toEqual([expect.closeTo(1, 6), expect.closeTo(0, 6)]);
      // The top of the picture, where the nose is, lies towards +z.
      expect(at.getZ(i)).toBeCloseTo(uv.getY(i) * 2 - 1, 6);
      expect(normal.getY(i)).toBeCloseTo(1, 6);
    }
  });

  it("is on the cloud she is over, if there is one", () => {
    const cloud = world.clouds![1];
    const at = drawn(flying(cloud.x, cloud.z, 0, cloud.y + 6));
    expect(new THREE.Vector3().applyMatrix4(planeShadow(at, new THREE.Matrix4())).y).toBeCloseTo(cloud.y + 0.05, 1);
  });

  it("has the shape of a plane: dark under her body and her wings, and nothing beside her tail and before her wings", () => {
    for (const [u, v] of [[0, 0], [0, 0.6], [0, -0.7], [0.7, 0.07], [-0.7, 0.07]]) expect(planeShade(u, v), `${u} ${v}`).toBeGreaterThan(0.8);
    for (const [u, v] of [[0.7, 0.7], [-0.7, -0.6], [0.6, -0.4], [0.99, 0.05], [0, 0.99], [0, -0.99], [0.99, 0.99]]) expect(planeShade(u, v), `${u} ${v}`).toBeLessThan(0.08);
  });
});

it("has the sea where it draws her floating", () => {
  expect(SEA.deep(0, 125)).toBeGreaterThan(0.2);
  expect(SEA.deep(0, 22)).toBe(0);
  expect(planeAtHome().airborne).toBe(false);
});
