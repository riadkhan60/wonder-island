import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { PLAYER, viewAngle } from "@/game/config/player";
import { BALL, standingBall, type Ball } from "@/game/logic/ball";
import { BALL_HOME, FAIR_GROUND } from "@/game/logic/fairSite";
import { poseAt } from "@/game/world/track";
import { RUN_TRACK, SHORT_TRACK } from "@/game/world/funfair/run";
import { miloBody, STANDING } from "@/test/miloBody";
import { newCarry } from "../peaks/carry";
import { newShot } from "../peaks/shots";
import { BALL_FLOOR, ballHeading, ballShade, carryInBall, newDrawn, rollTo, smearOf, watchBall, type DrawnBall } from "./rolling";

const flat = { support: () => 0 };
const ballAt = (x: number, z: number, more: Partial<Ball> = {}, world: { support(x: number, z: number): number } = flat): Ball => ({ ...standingBall(world, { x, z, yaw: 0 }), ...more });

/** Rolls a drawn ball from where it is to somewhere else in little steps, in so many seconds. */
function rolled(drawn: DrawnBall, to: { x: number; z: number }, seconds: number, world: { support(x: number, z: number): number } = flat): void {
  const from = { x: drawn.x, z: drawn.z };
  const steps = Math.ceil(seconds * 60);
  const speed = Math.hypot(to.x - from.x, to.z - from.z) / seconds;
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    rollTo(drawn, ballAt(from.x + (to.x - from.x) * t, from.z + (to.z - from.z) * t, { speed }, world), world, seconds / steps);
  }
}

/** Where a spot painted on a ball is now, seen from the ball's middle. */
const painted = (drawn: DrawnBall, x: number, y: number, z: number) => new THREE.Vector3(x, y, z).applyQuaternion(drawn.turn);

describe("a ball as it is drawn", () => {
  it("lies on the ground wherever it rolls, touching it and nowhere sunk into it, on the banks of the run too", () => {
    const { support } = FAIR_GROUND;
    let [sunk, up] = [0, 0];
    for (const track of [RUN_TRACK, SHORT_TRACK]) {
      for (let along = 0; along < track.length; along += 5) {
        const pose = poseAt(track, along);
        for (const side of [-3, -1.5, 0, 1.5, 3]) {
          const [x, z] = [pose.x - pose.dirZ * side, pose.z + pose.dirX * side];
          const drawn = newDrawn();
          rollTo(drawn, ballAt(x, z, {}, FAIR_GROUND), FAIR_GROUND, 0);
          // How near the ground all round comes to its middle.
          let near = Infinity;
          for (let dx = -1.1; dx <= 1.1; dx += 0.22) {
            for (let dz = -1.1; dz <= 1.1; dz += 0.22) near = Math.min(near, Math.hypot(dx, support(x + dx, z + dz) - drawn.y, dz));
          }
          sunk = Math.max(sunk, BALL.radius - near);
          up = Math.max(up, near - BALL.radius);
        }
      }
    }
    expect(sunk).toBeLessThan(0.09);
    expect(up).toBeLessThan(0.09);
  });

  it("turns just as far as it rolls, its top going the way it goes", () => {
    for (const heading of [0, 1, 2.4, -2]) {
      const [dirX, dirZ] = [Math.sin(heading), Math.cos(heading)];
      const drawn = newDrawn();
      rollTo(drawn, ballAt(3, -4), flat, 0);
      // A quarter of the way round: what was on top is in front now.
      const quarter = (BALL.radius * Math.PI) / 2;
      rolled(drawn, { x: 3 + dirX * quarter, z: -4 + dirZ * quarter }, 1);
      const top = painted(drawn, 0, 1, 0);
      expect(top.distanceTo(new THREE.Vector3(dirX, 0, dirZ)), `heading ${heading}`).toBeLessThan(0.01);
      // The whole way round: just as it was.
      rolled(drawn, { x: 3 + dirX * quarter * 4, z: -4 + dirZ * quarter * 4 }, 3);
      expect(painted(drawn, 0, 1, 0).distanceTo(new THREE.Vector3(0, 1, 0)), `heading ${heading}`).toBeLessThan(0.01);
      // What it turns about lies level, across the way it goes.
      const axle = painted(drawn, drawn.axle.x, drawn.axle.y, drawn.axle.z);
      expect(Math.abs(axle.y)).toBeLessThan(0.01);
      expect(Math.abs(axle.x * dirX + axle.z * dirZ)).toBeLessThan(0.01);
      expect(axle.length()).toBeCloseTo(1, 5);
    }
  });

  it("does not spin when it is set down somewhere else, nor while it stands still", () => {
    const drawn = newDrawn();
    rollTo(drawn, ballAt(0, 0), flat, 1 / 60);
    rolled(drawn, { x: 0, z: 1 }, 0.5);
    const before = drawn.turn.clone();
    rollTo(drawn, ballAt(0, 1), flat, 1 / 60);
    rollTo(drawn, ballAt(40, -12), flat, 1 / 60);
    expect(drawn.turn.equals(before)).toBe(true);
    expect([drawn.x, drawn.z]).toEqual([40, -12]);
  });

  it("melts its pattern into still rings before the windows go by more than three times in a second, a little at a time", () => {
    let last = 0;
    for (let speed = 0; speed <= BALL.top; speed += 0.1) {
      const windows = (4 * speed) / (2 * Math.PI * BALL.radius);
      const smear = smearOf(speed);
      expect(smear).toBeGreaterThanOrEqual(last);
      expect(smear - last).toBeLessThan(0.12);
      if (windows > 2.9) expect(smear, `${speed.toFixed(1)} m/s`).toBe(1);
      last = smear;
    }
    // Rolling slowly, it is plain to see that it rolls.
    expect(smearOf(1.5)).toBe(0);
    expect(smearOf(-9)).toBe(1);
  });
});

describe("whoever runs inside a ball", () => {
  it("stands on its floor, the right way up and facing the way he steers, with all of him inside", () => {
    const carry = newCarry();
    const drawn = newDrawn();
    const ball = ballAt(BALL_HOME.x, BALL_HOME.z, { yaw: 1.2, speed: 6, steer: -1 }, FAIR_GROUND);
    rollTo(drawn, ball, FAIR_GROUND, 1 / 60);
    // However the ball itself is turned by now.
    drawn.turn.setFromEuler(new THREE.Euler(2, 1, -1));
    carryInBall(drawn, ball, carry);
    expect(carry).toMatchObject({ x: drawn.x, z: drawn.z, yaw: 1.2, pitch: 0, pose: "stand" });
    expect(carry.y).toBeCloseTo(drawn.y - BALL.radius + BALL_FLOOR, 5);
    // He leans a little with the turn, to his left here, and no more than a little.
    expect(carry.roll).toBeLessThan(0);
    expect(Math.abs(carry.roll)).toBeLessThan(0.15);
    const lean = new THREE.Euler(0, 0, 0.12);
    for (const pose of [STANDING, { ...STANDING, bodyY: 0.1, lean: 0.27, earBack: -0.8 }, { ...STANDING, bodyY: 0.1, lean: 0.27 }]) {
      for (const part of miloBody(pose, { arms: true })) {
        for (const point of part.points) expect(point.clone().applyEuler(lean).add(new THREE.Vector3(0, BALL_FLOOR - BALL.radius, 0)).length(), part.what).toBeLessThan(BALL.radius);
      }
    }
  });

  it("runs as fast as the ball rolls, up to as fast as legs go, and steps back when it rolls back", () => {
    const steps = (speed: number, seconds = 2) => {
      const drawn = newDrawn();
      for (let i = 0; i < seconds * 60; i++) rollTo(drawn, ballAt(0, 0, { speed }), flat, 1 / 60);
      return { steps: drawn.stride / seconds, pace: drawn.pace };
    };
    expect(steps(0)).toEqual({ steps: 0, pace: 0 });
    expect(steps(3).pace).toBe(3);
    expect(steps(3).steps).toBeGreaterThan(1.5);
    expect(steps(6).steps).toBeGreaterThan(steps(3).steps);
    // Down a hill the ball is quicker than any legs: his go no faster than they do at a run.
    expect(steps(16).pace).toBe(PLAYER.runSpeed);
    expect(steps(16).steps).toBeLessThan(5.6);
    expect(steps(16).steps).toBeCloseTo(steps(9).steps, 5);
    expect(steps(-2.5).steps).toBeLessThan(-1.2);
    expect(steps(-2.5).pace).toBe(2.5);
  });
});

describe("the view of a ball", () => {
  const { support } = FAIR_GROUND;

  it("is from behind and above, level, with all of the ball in it and the way ahead over the top of it", () => {
    for (const aspect of [16 / 9, 844 / 390, 9 / 16]) {
      for (const along of [6, 60, 150, 240, 300, 390]) {
        const pose = poseAt(RUN_TRACK, along);
        const heading = Math.atan2(pose.dirX, pose.dirZ);
        const drawn = newDrawn();
        rollTo(drawn, ballAt(pose.x, pose.z, { yaw: heading }, FAIR_GROUND), FAIR_GROUND, 0);
        const shot = watchBall(drawn, heading, newShot());
        const camera = new THREE.PerspectiveCamera(viewAngle(aspect), aspect, 0.1, 400);
        camera.position.set(shot.x, shot.y, shot.z);
        camera.lookAt(shot.lookX, shot.lookY, shot.lookZ);
        camera.updateMatrixWorld();
        const on = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z).project(camera);
        // The whole ball, in the lower half of the picture and well inside its sides.
        for (let a = 0; a < Math.PI * 2; a += 0.4) {
          for (let b = -1.5; b <= 1.5; b += 0.5) {
            const seen = on(drawn.x + Math.cos(a) * Math.cos(b) * BALL.radius, drawn.y + Math.sin(b) * BALL.radius, drawn.z + Math.sin(a) * Math.cos(b) * BALL.radius);
            expect(Math.abs(seen.x), `${along} m round, screen ${aspect.toFixed(2)}`).toBeLessThan(0.75);
            expect(seen.y, `${along} m round`).toBeGreaterThan(-0.86);
            expect(seen.y, `${along} m round`).toBeLessThan(0.36);
          }
        }
        // The run twelve metres on is seen over the ball, not through it.
        const next = poseAt(RUN_TRACK, along + 14);
        const ahead = on(next.x, support(next.x, next.z), next.z);
        const top = on(drawn.x, drawn.y + BALL.radius, drawn.z);
        expect(ahead.z).toBeLessThan(1);
        expect(ahead.y - top.y, `${along} m round, screen ${aspect.toFixed(2)}`).toBeGreaterThan(-0.12);
        expect(shot.y - support(shot.x, shot.z)).toBeGreaterThan(1.4);
      }
    }
  });

  it("comes round after the ball smoothly, by the short way, and never faster than Milo turns", () => {
    let heading = 3;
    let fastest = 0;
    for (let i = 0; i < 240; i++) {
      const yaw = 3 + Math.min(i / 60, 1) * BALL.turnSlow;
      const next = ballHeading(heading, yaw, 1 / 60);
      fastest = Math.max(fastest, (next - heading) * 60);
      heading = next;
    }
    expect(heading).toBeCloseTo(3 + BALL.turnSlow, 1);
    expect(fastest).toBeLessThanOrEqual(BALL.turnSlow);
    // From just this side of due north to just the other side, and not all the way round.
    expect(ballHeading(3.1, -3.1, 1 / 60)).toBeGreaterThan(3.1);
    // The same at any number of pictures a second.
    const after = (fps: number) => {
      let way = 0;
      for (let i = 0; i < fps; i++) way = ballHeading(way, 1, 1 / fps);
      return way;
    };
    expect(after(30)).toBeCloseTo(after(144), 2);
  });

  it("has a soft shade under the ball, lying along the ground however steep, and smaller when the ball is in the air", () => {
    const slope = { support: (x: number) => x * 0.5 };
    const drawn = newDrawn();
    rollTo(drawn, ballAt(2, 0, {}, slope), slope, 0);
    const matrix = ballShade(drawn, slope, new THREE.Matrix4());
    const corners = [[-1, 0, -1], [1, 0, -1], [1, 0, 1], [-1, 0, 1]].map(([x, y, z]) => new THREE.Vector3(x, y, z).applyMatrix4(matrix));
    for (const corner of corners) {
      expect(corner.y - corner.x * 0.5).toBeGreaterThan(0.01);
      expect(corner.y - corner.x * 0.5).toBeLessThan(0.08);
    }
    const wide = corners[0].distanceTo(corners[1]);
    expect(wide).toBeGreaterThan(BALL.radius * 1.4);
    rollTo(drawn, ballAt(2, 0, { y: 3.5, airborne: true }, slope), slope, 0);
    // In the hollow of the run no part of it that is dark lies in the ground, and it is nowhere seen to float.
    for (let along = 0; along < RUN_TRACK.length; along += 9) {
      const pose = poseAt(RUN_TRACK, along);
      for (const side of [-3, -1.5, 0, 1.5, 3]) {
        const [px, pz] = [pose.x - pose.dirZ * side, pose.z + pose.dirX * side];
        const there = newDrawn();
        rollTo(there, ballAt(px, pz, {}, FAIR_GROUND), FAIR_GROUND, 0);
        const lies = ballShade(there, FAIR_GROUND, new THREE.Matrix4());
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2;
          const spot = new THREE.Vector3(Math.cos(a) * 0.7, 0, Math.sin(a) * 0.7).applyMatrix4(lies);
          const over = spot.y - FAIR_GROUND.support(spot.x, spot.z);
          expect(over, `along ${along}, ${side} to the side`).toBeGreaterThan(0.005);
          expect(over, `along ${along}, ${side} to the side`).toBeLessThan(0.24);
        }
      }
    }
    const smaller = ballShade(drawn, slope, new THREE.Matrix4());
    const flown = [[-1, 0, -1], [1, 0, -1]].map(([x, y, z]) => new THREE.Vector3(x, y, z).applyMatrix4(smaller));
    expect(flown[0].distanceTo(flown[1])).toBeLessThan(wide * 0.8);
    expect(Math.abs(flown[0].y - flown[0].x * 0.5)).toBeLessThan(0.08);
  });
});
