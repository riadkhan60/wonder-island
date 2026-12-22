import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { createRng } from "@/game/core/rng";
import { FLIGHT_COURSE } from "@/game/logic/activities";
import { FLIGHT, isUp, landNow, startFlight, tickFlight, upcomingSite, type FlightState } from "@/game/logic/eagleFlight";
import { SKY_CLEARANCE, SKY_CORRIDOR, SKY_SITES } from "@/game/world/peaks/courses";
import { getMiloParts, MILO_RIG } from "../../characters/miloParts";
import { heldPose, type Grips } from "../../characters/miloRide";
import { SKYE_AIR } from "./creatures";
import { skyePlace, type Place } from "./rides";
import { applyLegs, applyScarf, applyWing, buildSkyeAir, SKYE_SCARF, SKYE_WING, wingPose } from "./skye";
import { buildSkyPlace, distanceToSolids, lanePoint, placeColours, placeFrame, placeShown, placeSolids, wantedPoint } from "./skyPlaceShapes";

const DT = 1 / 60;
const ROOM = 0.25;
const course = FLIGHT_COURSE;
const indices = SKY_SITES.map((_, i) => i);

/** The turn of something at `place`, as three.js turns it. */
function matrixOf(place: Place): THREE.Matrix4 {
  return new THREE.Matrix4().compose(
    new THREE.Vector3(place.x, place.y, place.z),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(place.pitch, place.yaw, place.roll, "YXZ")),
    new THREE.Vector3(1, 1, 1),
  );
}

/**
 * The outside of Skye and Milo in flight, in her frame: every corner of
 * her far enough out to come near a place, her wings at every flap, her
 * feet tucked up and her scarf fluttering, and Milo riding however he
 * cheers and leans.
 */
function outsideOfThem(): THREE.Vector3[] {
  const found = new Map<string, THREE.Vector3>();
  const take = (geometry: THREE.BufferGeometry, object?: THREE.Object3D) => {
    if (object) object.updateMatrixWorld(true);
    const positions = geometry.attributes.position;
    for (let i = 0; i < positions.count; i++) {
      const p = new THREE.Vector3().fromBufferAttribute(positions, i);
      if (object) p.applyMatrix4(object.matrixWorld);
      if (Math.hypot(p.x, p.y) < 0.8 && Math.abs(p.z) < 0.9) continue;
      // One corner in every 5 cm cube is plenty.
      found.set(`${Math.round(p.x * 20)},${Math.round(p.y * 20)},${Math.round(p.z * 20)}`, p);
    }
  };
  const skye = buildSkyeAir();
  take(skye.body);
  const legs = new THREE.Object3D();
  applyLegs(legs, 1);
  take(skye.legs, legs);
  for (const wave of [-SKYE_SCARF.wave, 0, SKYE_SCARF.wave]) {
    const scarf = new THREE.Object3D();
    applyScarf(scarf, wave);
    take(skye.scarf, scarf);
  }
  for (const flap of [SKYE_WING.down, SKYE_WING.down / 2, 0, SKYE_WING.up / 2, SKYE_WING.up]) {
    for (const side of [-1, 1] as const) {
      const wing = new THREE.Object3D();
      applyWing(wing, side, wingPose(1, flap));
      take(skye.wing, wing);
    }
  }
  const milo = getMiloParts();
  const grips: Grips = [
    [-SKYE_AIR.grip[0], SKYE_AIR.grip[1], SKYE_AIR.grip[2]],
    [SKYE_AIR.grip[0], SKYE_AIR.grip[1], SKYE_AIR.grip[2]],
  ];
  for (const [cheer, steer] of [
    [0, 0],
    [0, -1],
    [0, 1],
    [1, 0],
  ]) {
    const pose = heldPose("ride", grips, { steer, speed: FLIGHT.speed, time: 0.3, cheer });
    const root = new THREE.Group();
    root.position.set(...SKYE_AIR.seat);
    const body = new THREE.Group();
    body.position.y = pose.bodyY;
    body.rotation.set(pose.lean, 0, pose.tilt);
    root.add(body);
    const head = new THREE.Group();
    head.position.set(...MILO_RIG.neck);
    head.rotation.set(pose.headPitch, pose.headTurn, 0);
    body.add(head);
    const ears = [MILO_RIG.earLeft, MILO_RIG.earRight].map((at, i) => {
      const ear = new THREE.Group();
      ear.position.set(at[0], at[1], at[2]);
      ear.rotation.set(pose.earBack, 0, (i === 0 ? 1 : -1) * pose.earSplay);
      head.add(ear);
      return ear;
    });
    const arms = [MILO_RIG.shoulderLeft, MILO_RIG.shoulderRight].map((at, i) => {
      const arm = new THREE.Group();
      arm.position.set(at[0], at[1], at[2]);
      arm.rotation.set(pose.arms[i].x, 0, pose.arms[i].z);
      body.add(arm);
      return arm;
    });
    root.updateMatrixWorld(true);
    take(milo.torso, body);
    take(milo.head, head);
    for (const ear of ears) take(milo.ear, ear);
    for (const arm of arms) take(milo.arm, arm);
  }
  return [...found.values()];
}

/** Her outside as one flat list of x, y, z, quick to turn and measure. */
const OUTSIDE = Float64Array.from(outsideOfThem().flatMap((p) => [p.x, p.y, p.z]));

/** Steers to the way Skye asks at every place, or the other way on the first lap round. */
function steering(contrary: boolean) {
  return (state: FlightState): number => {
    const next = upcomingSite(state, course);
    if (!next || state.calledPass < next.pass) return 0;
    const firstLap = next.pass < course.sites.length;
    const up = isUp(state.wants[next.index]) !== (contrary && firstLap);
    const want = (up ? 1 : -1) * FLIGHT.lane;
    return Math.abs(want - state.rise) < 0.2 ? 0 : Math.sign(want - state.rise);
  };
}

/** A child who pushes the stick about at random. */
function wiggling(seed: number) {
  const rng = createRng(seed);
  let steer = 0;
  let until = 0;
  return (_state: FlightState, now: number): number => {
    if (now >= until) {
      steer = rng() < 0.2 ? 0 : rng() < 0.5 ? -1 : 1;
      until = now + 0.2 + rng() * 0.8;
    }
    return steer;
  };
}

/**
 * Flies a whole flight, and finds how close Skye and Milo ever come to each
 * place while it is out in the sky: her nose and her lean as drawn may lag
 * a little behind her flight, so she is also tipped and leant a little more
 * each way.
 */
function closestApproach(round: number, seed: number, steer: (state: FlightState, now: number) => number): number[] {
  const frames = indices.map((i) => matrixOf(placeFrame(i)).invert());
  const solids = indices.map((i) => placeSolids(i));
  const closest = indices.map(() => Infinity);
  const p = [0, 0, 0];
  const local = new THREE.Matrix4();
  let state = startFlight(round, seed, 0, course);
  let rise = state.rise;
  let riseRate = 0;
  for (let now = DT; now < 600 && state.phase !== "done"; now += DT) {
    state = tickFlight(state, now, steer(state, now), course).state;
    riseRate += (((state.rise - rise) / DT) - riseRate) * (1 - Math.exp(-5 * DT));
    rise = state.rise;
    const her = skyePlace(state, now, state.phase === "loop" ? riseRate : 0);
    for (const i of indices) {
      if (!placeShown(state, i)) continue;
      const frameOf = placeFrame(i);
      if (Math.hypot(her.x - frameOf.x, her.y - frameOf.y, her.z - frameOf.z) > 6.5) continue;
      for (const [pitch, roll] of [
        [0, 0],
        [0.12, 0.12],
        [0.12, -0.12],
        [-0.12, 0.12],
        [-0.12, -0.12],
      ]) {
        const e = local.multiplyMatrices(frames[i], matrixOf({ ...her, pitch: her.pitch + pitch, roll: her.roll + roll })).elements;
        for (let k = 0; k < OUTSIDE.length; k += 3) {
          const [x, y, z] = [OUTSIDE[k], OUTSIDE[k + 1], OUTSIDE[k + 2]];
          p[0] = e[0] * x + e[4] * y + e[8] * z + e[12];
          p[1] = e[1] * x + e[5] * y + e[9] * z + e[13];
          p[2] = e[2] * x + e[6] * y + e[10] * z + e[14];
          closest[i] = Math.min(closest[i], distanceToSolids(solids[i], p));
        }
      }
    }
  }
  expect(state.phase).toBe("done");
  return closest;
}

describe("the places in the sky", () => {
  it("lets Skye fly Milo through the high hoop or the low one, and over or under each rainbow and cloud, never touching one", () => {
    // Every place the wrong way on the first lap round, then the right way.
    const closest = closestApproach(3, 5, steering(true));
    for (const i of indices) expect(closest[i], SKY_SITES[i].id).toBeGreaterThan(ROOM);
  }, 15_000);

  it("never touches a place however a child pushes the stick about", () => {
    for (const seed of [11, 12]) {
      const closest = closestApproach(3, seed, wiggling(seed));
      for (const i of indices) expect(closest[i], `${SKY_SITES[i].id}, seed ${seed}`).toBeGreaterThan(ROOM);
    }
  }, 15_000);

  it("hangs each hoop straight above or below the loop, where she flies through its middle", () => {
    for (const i of indices.filter((i) => SKY_SITES[i].kind === "hoops")) {
      const { rings } = placeSolids(i);
      expect(rings).toHaveLength(2);
      for (const [ring, up] of [
        [rings[0], true],
        [rings[1], false],
      ] as const) {
        const lane = lanePoint(i, up);
        for (let k = 0; k < 3; k++) expect(ring.centre[k]).toBeCloseTo(lane[k], 6);
        // Upright across the way she flies, so its middle is all open.
        expect(distanceToSolids({ ...placeSolids(i), puffs: [] }, lane)).toBeGreaterThan(2);
      }
    }
  });

  it("stands square across her way: turned and tipped just as she is when she flies through its middle", () => {
    const start = startFlight(3, 5, 0, course);
    for (const i of indices) {
      const her = skyePlace({ ...start, phase: "loop", flown: course.sites[i].at, rise: 0, speed: FLIGHT.speed }, 0);
      const frame = placeFrame(i);
      for (const key of ["x", "y", "z", "pitch"] as const) expect(frame[key], `${SKY_SITES[i].id} ${key}`).toBeCloseTo(her[key], 6);
      expect(Math.cos(frame.yaw - her.yaw), `${SKY_SITES[i].id} yaw`).toBeCloseTo(1, 9);
      expect(frame.roll).toBe(0);
    }
  });

  it("marks the way she would like to go straight above the loop for high or over, and straight below it for low or under", () => {
    for (const i of indices) {
      const frame = matrixOf(placeFrame(i));
      for (const [want, up] of [
        ["high", 1],
        ["over", 1],
        ["low", -1],
        ["under", -1],
      ] as const) {
        const world = new THREE.Vector3(...wantedPoint(i, want)).applyMatrix4(frame);
        const { x, y, z } = placeFrame(i);
        expect(world.x, `${SKY_SITES[i].id} ${want}`).toBeCloseTo(x, 6);
        expect(world.y, `${SKY_SITES[i].id} ${want}`).toBeCloseTo(y + up * FLIGHT.lane, 6);
        expect(world.z, `${SKY_SITES[i].id} ${want}`).toBeCloseTo(z, 6);
      }
    }
  });

  it("keeps every place within the room kept clear round her loop, and short enough along it that she holds her height all the way past", () => {
    const side = SKY_CORRIDOR.side + SKY_CLEARANCE.side;
    const below = SKY_CORRIDOR.down + SKY_CLEARANCE.below;
    for (const i of indices) {
      const positions = buildSkyPlace(i).attributes.position;
      for (let k = 0; k < positions.count; k++) {
        const [x, y, z] = [positions.getX(k), positions.getY(k), positions.getZ(k)];
        expect(Math.abs(x), SKY_SITES[i].id).toBeLessThan(side);
        expect(y, SKY_SITES[i].id).toBeGreaterThan(-below);
        expect(Math.abs(z), SKY_SITES[i].id).toBeLessThan(FLIGHT.passZone - 1);
      }
    }
  });

  it("is drawn just as it is measured: nothing of a place sticks out of its solids", () => {
    for (const i of indices) {
      const solids = placeSolids(i);
      const positions = buildSkyPlace(i).attributes.position;
      let furthest = -Infinity;
      for (let k = 0; k < positions.count; k++) {
        furthest = Math.max(furthest, distanceToSolids(solids, [positions.getX(k), positions.getY(k), positions.getZ(k)]));
      }
      expect(furthest, SKY_SITES[i].id).toBeLessThan(0.01);
    }
  });

  it("shows the places of a round from takeoff, takes each away as she flies through it, and the rest as she heads home", () => {
    const hoops = indices.filter((i) => SKY_SITES[i].kind === "hoops");
    let state = startFlight(1, 5, 0, course);
    for (const i of indices) expect(placeShown(state, i)).toBe(hoops.includes(i));
    const listen = steering(false);
    let now = 0;
    while (state.pending.filter(Boolean).length > 3) {
      now += DT;
      state = tickFlight(state, now, listen(state), course).state;
    }
    const done = hoops.filter((i) => !state.pending[i]);
    expect(done).toHaveLength(1);
    expect(placeShown(state, done[0])).toBe(false);
    for (const i of hoops.filter((i) => state.pending[i])) expect(placeShown(state, i)).toBe(true);
    state = landNow(state, now, course).state;
    for (const i of indices) expect(placeShown(state, i)).toBe(false);
  });

  it("knows the colours each place is painted, for the sparkles it pops into", () => {
    const colour = new THREE.Color();
    for (const i of indices) {
      const painted = new Set<string>();
      const colours = buildSkyPlace(i).attributes.color;
      for (let k = 0; k < colours.count; k++) painted.add(colour.fromBufferAttribute(colours, k).getHexString());
      const named = placeColours(i);
      expect(named.length, SKY_SITES[i].id).toBeGreaterThan(1);
      for (const each of named) expect(painted.has(new THREE.Color(each).getHexString()), `${SKY_SITES[i].id} ${each}`).toBe(true);
    }
    // A rainbow pops into every colour of the rainbow.
    expect(placeColours(indices.find((i) => SKY_SITES[i].kind === "rainbow")!).length).toBeGreaterThanOrEqual(7);
  });

  it("draws all eight places in under 16,000 triangles", () => {
    const triangles = (geometry: THREE.BufferGeometry) => (geometry.index ? geometry.index.count : geometry.attributes.position.count) / 3;
    const total = indices.reduce((sum, i) => sum + triangles(buildSkyPlace(i)), 0);
    expect(total).toBeLessThan(16000);
  });
});
