import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { ORDER_SIGNS } from "@/game/world/city/signs";
import { ROBOT_YARD } from "@/game/world/city/sites";
import { apart } from "@/test/colours";
import { bounds, corners, facesOf, paintedIn, reach, ready, triangles } from "@/test/models";
import { PAVING, ROBOT_PAINT, WAY_PAINT } from "./palette";
import { buildCrate, buildFence, buildFloorArrow, buildMat, buildOrderSign, buildRobot, buildRobotKey, buildWay, buildWayStep, buildWheel, KEY_SEAT, ROBOT, ROBOTS, WHEELS } from "./robots";

const HALF = ROBOT_YARD.tile / 2;
/** How round a flat shape seen from above is: the nearest of its edge's corners to its middle against the furthest. */
const roundness = (points: readonly THREE.Vector3[], across: (p: THREE.Vector3) => readonly [number, number]) => {
  const box = new THREE.Box2().setFromPoints(points.map((p) => new THREE.Vector2(...across(p))));
  const middle = box.getCenter(new THREE.Vector2());
  const outs = Array.from({ length: 36 }, (_, i) => (i * Math.PI) / 18).map((angle) => Math.max(...points.map((p) => (across(p)[0] - middle.x) * Math.cos(angle) + (across(p)[1] - middle.y) * Math.sin(angle))));
  return Math.min(...outs) / Math.max(...outs);
};
const fromAbove = (p: THREE.Vector3) => [p.x, p.z] as const;
const fromTheFront = (p: THREE.Vector3) => [p.x, p.y] as const;

describe("Tock and Tick", () => {
  it("are plainly machines of a friendly size, light to draw, that stand on the ground within their tile", () => {
    for (const id of ROBOTS) {
      const model = buildRobot(id);
      ready(model);
      expect(triangles(model)).toBeLessThan(1500);
      const all = bounds(corners(model));
      expect(all.min.y).toBeGreaterThan(-0.001);
      expect(all.min.y).toBeLessThan(0.05);
      expect(all.max.y).toBeGreaterThan(1.3);
      expect(all.max.y).toBeLessThan(1.9);
      expect(reach(corners(model))).toBeLessThan(HALF - 0.1);
    }
  });

  it("look ahead with two dark eyes in a pale face, and have the key at their backs", () => {
    for (const id of ROBOTS) {
      const model = buildRobot(id);
      const eyes = paintedIn(model, ROBOT_PAINT.eye);
      expect(eyes.length).toBeGreaterThan(20);
      for (const p of eyes) expect(p.z).toBeGreaterThan(0.25);
      expect(Math.min(...eyes.map((p) => p.x))).toBeCloseTo(-Math.max(...eyes.map((p) => p.x)), 3);
      // The eyes lie in front of the face, and not in it.
      const face = paintedIn(model, ROBOT_PAINT.face).filter((p) => p.y > 1);
      expect(Math.max(...eyes.map((p) => p.z))).toBeGreaterThan(Math.max(...face.map((p) => p.z)));
      expect(KEY_SEAT.z).toBeLessThan(-0.3);
    }
    const key = corners(buildRobotKey());
    expect(Math.min(...key.map((p) => p.z))).toBeLessThan(-0.2);
    expect(Math.max(...key.map((p) => p.z))).toBeLessThan(0.05);
    // Turned about its stem, it is as long one way as the other.
    expect(Math.max(...key.map((p) => p.x))).toBeCloseTo(-Math.min(...key.map((p) => p.x)), 3);
  });

  it("are told apart by their shape as well as by their colour, and so are their mats", () => {
    expect(apart(ROBOT_PAINT.tock.coat, ROBOT_PAINT.tick.coat)).toBeGreaterThan(0.25);
    const shape = (id: (typeof ROBOTS)[number]) => {
      const sign = paintedIn(buildRobot(id), ROBOT_PAINT[id].coat).filter((p) => p.z > ROBOT.chest && p.y < 1);
      return roundness(sign, fromTheFront);
    };
    const mat = (id: (typeof ROBOTS)[number]) => roundness(corners(buildMat(id)), fromAbove);
    // A round one is as wide every way; a square one is not.
    expect(shape("tock")).toBeGreaterThan(0.95);
    expect(mat("tock")).toBeGreaterThan(0.95);
    expect(shape("tick")).toBeLessThan(0.75);
    expect(mat("tick")).toBeLessThan(0.75);
  });

  it("roll on two wheels that touch the ground, with spokes to be seen going round", () => {
    const wheel = buildWheel();
    ready(wheel);
    expect(triangles(wheel)).toBeLessThan(140);
    expect(WHEELS.map((w) => w.x)).toEqual([-WHEELS[1].x, WHEELS[1].x]);
    for (const w of WHEELS) expect(w.y).toBeCloseTo(ROBOT.wheel, 6);
    const points = corners(wheel);
    expect(roundness(points, (p) => [p.z, p.y])).toBeGreaterThan(0.95);
    expect(Math.max(...points.map((p) => p.y))).toBeCloseTo(ROBOT.wheel, 2);
  });
});

describe("the robots' yard in play", () => {
  it("has flat mats that fit their tiles, in the colours of their robots", () => {
    for (const id of ROBOTS) {
      const model = buildMat(id);
      ready(model);
      const all = bounds(corners(model));
      expect(all.max.y).toBeLessThan(0.08);
      expect(all.min.y).toBeGreaterThan(-0.05);
      expect(Math.max(all.max.x, all.max.z)).toBeLessThan(HALF - 0.05);
      expect(Math.max(all.max.x, all.max.z)).toBeGreaterThan(HALF * 0.75);
      expect(paintedIn(model, ROBOT_PAINT[id].coat).length).toBeGreaterThan(0);
      for (const tile of PAVING.yard) expect(apart(ROBOT_PAINT[id].coat, tile)).toBeGreaterThan(0.2);
      expect(triangles(model)).toBeLessThan(260);
    }
  });

  it("has crates that stand on a tile and leave a rim of it to be seen", () => {
    const crate = buildCrate();
    ready(crate);
    const all = bounds(corners(crate));
    expect(all.min.y).toBeCloseTo(0, 2);
    expect(all.max.y).toBeGreaterThan(0.8);
    expect(Math.max(all.max.x, all.max.z)).toBeLessThan(HALF - 0.15);
    expect(triangles(crate)).toBeLessThan(200);
  });

  it("paints the way home in three parts, each with a colour and a count of dots of its own", () => {
    for (let part = 0; part < 3; part++) {
      const step = buildWayStep(part);
      ready(step);
      const colours = facesOf(step);
      const dots = colours.filter((face) => face.is(WAY_PAINT.dot) && face.looks.y > 0.9);
      // Dots that do not touch: as many as the part's number.
      const middles: THREE.Vector3[] = [];
      for (const { middle } of dots) if (!middles.some((m) => m.distanceTo(middle) < 0.16)) middles.push(middle);
      expect(middles, `part ${part + 1}`).toHaveLength(part + 1);
      expect(paintedIn(step, WAY_PAINT.parts[part]).length).toBeGreaterThan(0);
      for (const tile of PAVING.yard) expect(apart(WAY_PAINT.parts[part], tile)).toBeGreaterThan(0.12);
      for (let other = 0; other < part; other++) expect(apart(WAY_PAINT.parts[part], WAY_PAINT.parts[other])).toBeGreaterThan(0.14);
      // The band that leads on to it is as long as the way from one tile to the next.
      const band = bounds(corners(buildWay(part)));
      expect(band.max.z - band.min.z).toBeCloseTo(ROBOT_YARD.tile, 2);
      expect(band.max.x - band.min.x).toBeLessThan(0.7);
      expect(paintedIn(buildWay(part), WAY_PAINT.parts[part]).length).toBeGreaterThan(0);
    }
  });

  it("shows each way the cards can say on a card of its own, the right way round for the child", () => {
    for (const card of Object.keys(ORDER_SIGNS) as (keyof typeof ORDER_SIGNS)[]) {
      const model = buildOrderSign(card);
      ready(model);
      expect(triangles(model)).toBeLessThan(260);
      const ink = facesOf(model).filter((face) => face.is(ROBOT_PAINT.eye) && face.looks.z > 0.9);
      expect(ink.length, card).toBeGreaterThan(0);
      const paper = paintedIn(model, ROBOT_PAINT.face);
      // The ink is on the front of the card, which looks south.
      expect(Math.max(...paper.map((p) => p.z))).toBeLessThan(ink[0].middle.z);
    }
    const tips = (card: "left" | "right") => corners(buildOrderSign(card)).filter((p) => p.z > 0.06).map((p) => p.x);
    expect(Math.min(...tips("left"))).toBeLessThan(-0.25);
    expect(Math.max(...tips("right"))).toBeGreaterThan(0.25);
    // Turning left leads up from the right and off to the left.
    const low = (card: "left" | "right") => corners(buildOrderSign(card)).filter((p) => p.z > 0.06).reduce((a, b) => (b.y < a.y ? b : a)).x;
    expect(low("left")).toBeGreaterThan(0);
    expect(low("right")).toBeLessThan(0);
  });

  it("has an arrow on the floor before each robot that points the way it looks", () => {
    for (const id of ROBOTS) {
      const model = buildFloorArrow(id);
      const points = corners(model);
      const tip = points.reduce((a, b) => (b.z > a.z ? b : a));
      expect(tip.x).toBeCloseTo(0, 6);
      const back = Math.min(...points.map((p) => p.z));
      expect(back).toBeGreaterThan(0.55);
      expect(tip.z).toBeLessThan(ROBOT_YARD.tile * 0.75);
      // It is widest behind its tip.
      const widest = points.reduce((a, b) => (Math.abs(b.x) > Math.abs(a.x) ? b : a));
      expect(widest.z).toBeLessThan(tip.z - 0.15);
      expect(bounds(points).max.y).toBeLessThan(0.08);
      expect(paintedIn(model, ROBOT_PAINT[id].coat).length).toBeGreaterThan(0);
    }
  });

  it("has a low fence all round, a wall to stop at that hides no tile", () => {
    const fence = buildFence();
    ready(fence);
    expect(triangles(fence)).toBeLessThan(700);
    const points = corners(fence);
    const all = bounds(points);
    const [halfX, halfZ] = [(ROBOT_YARD.cols * ROBOT_YARD.tile) / 2, (ROBOT_YARD.rows * ROBOT_YARD.tile) / 2];
    for (const p of points) expect(Math.abs(p.x) > halfX || Math.abs(p.z) > halfZ).toBe(true);
    expect(all.max.x).toBeLessThan(halfX + 0.45);
    expect(all.max.z).toBeLessThan(halfZ + 0.45);
    expect(all.max.y).toBeGreaterThan(0.25);
    expect(all.max.y).toBeLessThan(0.6);
    // Every side of it is there.
    for (const [x, z] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) expect(points.some((p) => p.x * x > halfX && Math.abs(p.z) < halfZ - 1) || points.some((p) => p.z * z > halfZ && Math.abs(p.x) < halfX - 1)).toBe(true);
  });
});
