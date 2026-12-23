import * as THREE from "three";
import { beforeAll, describe, expect, it } from "vitest";
import { BALL } from "@/game/logic/ball";
import { MARBLE_FRIENDS } from "@/game/logic/marbleRun";
import { RIDERS } from "@/game/logic/bigWheel";
import { corners, ready, triangles } from "@/test/models";
import { finish } from "../../lib/background";
import { simplifierReady } from "../../lib/simplify";
import { batlingPlaces, buildPerch, buildRider, riderIn, riderSteps, RIDER_DETAIL, RidersDrawn, type RiderShapes } from "./riders";
import { BALL_FLOOR } from "./rolling";
import { CABIN } from "./turning";

const inBall = (point: THREE.Vector3) => point.clone().add(new THREE.Vector3(0, BALL_FLOOR - BALL.radius, 0)).length();

let shapes: RiderShapes;
beforeAll(async () => {
  expect(await simplifierReady()).toBe(true);
  shapes = finish(riderSteps(true));
}, 60_000);

describe("the friends who ride", () => {
  it("each stand at the bottom of a ball, their feet on the round of it, and fit in it with room all round", () => {
    for (const id of MARBLE_FRIENDS) {
      const rider = buildRider(id);
      ready(rider);
      const points = corners(rider);
      const [low, high] = [Math.min(...points.map((p) => p.y)), Math.max(...points.map((p) => p.y))];
      // Big feet do not reach the very lowest spot of a round ball.
      expect(low, id).toBeGreaterThan(-0.01);
      expect(low, id).toBeLessThan(0.13);
      expect(high, `${id} is big enough to be known from afar`).toBeGreaterThan(1.15);
      for (const point of points) expect(inBall(point), id).toBeLessThan(BALL.radius - 0.03);
      // Running, they hop and sway a little to both sides, and still do not come through it.
      const seen = new Set<string>();
      for (const stride of [0, 0.25, 0.5, 1, 1.25, 1.5]) {
        const moved = riderIn("ball", { x: 0, y: 0, z: 0, yaw: 0 }, stride, new THREE.Matrix4());
        const head = new THREE.Vector3(0, 1, 0).applyMatrix4(moved);
        expect(Math.abs(head.x)).toBeLessThan(0.1);
        expect(head.y).toBeLessThan(1.08);
        seen.add(head.toArray().map((v) => Math.round(v * 1000) + 0).join());
        for (const point of points) expect(inBall(point.clone().applyMatrix4(moved)), `${id} on the run`).toBeLessThan(BALL.radius);
      }
      expect(seen.size).toBe(5);
    }
  }, 60_000);

  it("are simpler from further off, and never cost much together", () => {
    const total = RIDER_DETAIL.map((_, level) => MARBLE_FRIENDS.reduce((sum, id) => sum + triangles(shapes.friends.get(id)![level]), 0));
    expect(total[0]).toBeLessThan(24_000);
    expect(total[1]).toBeLessThan(13_000);
    expect(total[2]).toBeLessThan(6_500);
    for (const id of MARBLE_FRIENDS) {
      const levels = shapes.friends.get(id)!;
      expect(levels).toHaveLength(RIDER_DETAIL.length);
      // Even the simplest is as tall and as wide as the friend is.
      const [full, least] = [levels[0], levels[levels.length - 1]].map((shape) => new THREE.Box3().setFromPoints(corners(shape)));
      expect(least.max.y / full.max.y, id).toBeGreaterThan(0.94);
      expect((least.max.x - least.min.x) / (full.max.x - full.min.x), id).toBeGreaterThan(0.9);
    }
  });

  it("are all there, simple or not, where the browser cannot make them simpler", () => {
    const plain = finish(riderSteps(false));
    for (const id of MARBLE_FRIENDS) expect(plain.friends.get(id)!.length).toBe(1);
    expect(plain.perches.map((levels) => levels.length)).toEqual([1, 1, 1, 1, 1]);
  }, 60_000);

  it("fit in the cabins of the big wheel, under its roof and between its poles", () => {
    for (const id of RIDERS) {
      const matrix = riderIn("cabin", { x: 0, y: 0, z: 0, yaw: 0 }, 0, new THREE.Matrix4());
      for (const point of corners(buildRider(id))) {
        point.applyMatrix4(matrix);
        expect(point.y, id).toBeLessThan(CABIN.room);
        expect(Math.hypot(point.x, point.z), id).toBeLessThan(CABIN.radius);
      }
    }
  }, 60_000);
});

describe("Vera's batlings in her ball", () => {
  it("hang side by side from a perch at the top of it, heads down, as many as Milo has brought home", () => {
    for (let count = 1; count <= 5; count++) {
      const perch = buildPerch(count);
      ready(perch);
      for (const point of corners(perch)) expect(inBall(point), `${count} on the perch`).toBeLessThan(BALL.radius - 0.02);
      const places = batlingPlaces(count);
      expect(places).toHaveLength(count);
      // Evenly to both sides of the middle, and no two in one another's way.
      expect(places.reduce((sum, x) => sum + x, 0)).toBeCloseTo(0, 5);
      for (let i = 1; i < count; i++) expect(places[i] - places[i - 1]).toBeGreaterThan(0.2);
    }
    expect(triangles(buildPerch(5))).toBeLessThan(9_000);
    // Heads down: their faces, where all that is dark on them is, are lower than their feet, and look out behind.
    const one = buildPerch(1);
    const { position, color } = one.attributes;
    const dark: THREE.Vector3[] = [];
    for (let i = 0; i < position.count; i++) if (color.getX(i) + color.getY(i) + color.getZ(i) < 0.35) dark.push(new THREE.Vector3().fromBufferAttribute(position, i));
    expect(dark.length).toBeGreaterThan(20);
    const box = new THREE.Box3().setFromPoints(corners(one));
    const face = new THREE.Box3().setFromPoints(dark).getCenter(new THREE.Vector3());
    expect(face.y).toBeLessThan((box.min.y + box.max.y) / 2);
    expect(face.z).toBeLessThan((box.min.z + box.max.z) / 2);
  });

  it("are clear of Vera, who runs under them", () => {
    const vera = corners(buildRider("vera"));
    const hanging = corners(buildPerch(5));
    const low = Math.min(...hanging.map((p) => p.y));
    // Whatever of Vera is as high as they hang is in front of them or behind them.
    const box = new THREE.Box3().setFromPoints(hanging);
    for (const point of vera) if (point.y > low + 0.05) expect(point.z < box.min.z - 0.005 || point.z > box.max.z + 0.005, `Vera at ${point.toArray().map((v) => v.toFixed(2))}`).toBe(true);
  });
});

describe("drawing the riders", () => {
  it("shows whoever rides, wherever they ride, and nobody else, all in one go", () => {
    const drawn = new RidersDrawn(shapes, new THREE.MeshLambertMaterial());
    const at = new THREE.Matrix4();
    drawn.begin({ scale: 800, tolerance: 1 });
    drawn.show("kiri", at.makeTranslation(3, 1, 2), 5);
    drawn.show(3, at.makeTranslation(-3, 1, 2), 5);
    drawn.end();
    const { mesh } = drawn;
    const visible = () => Array.from({ length: MARBLE_FRIENDS.length + 5 }, (_, i) => mesh.getVisibleAt(i)).filter(Boolean).length;
    expect(visible()).toBe(2);
    expect(drawn.levelOf("kiri")).toBe(0);
    drawn.begin({ scale: 800, tolerance: 1 });
    drawn.show("kiri", at.makeTranslation(3, 1, 2), 400);
    drawn.end();
    expect(visible()).toBe(1);
    expect(drawn.levelOf("kiri")).toBe(RIDER_DETAIL.length - 1);
    // Nobody rides: there is nothing to draw at all.
    expect(mesh.visible).toBe(true);
    drawn.begin({ scale: 800, tolerance: 1 });
    drawn.end();
    expect(visible()).toBe(0);
    expect(mesh.visible).toBe(false);
  });
});
