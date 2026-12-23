import * as THREE from "three";
import { beforeAll, describe, expect, it } from "vitest";
import { HOVER } from "@/game/logic/hover";
import { HOVER_RACERS } from "@/game/logic/hoverCup";
import { apart } from "@/test/colours";
import { STANDING, miloBody, skeleton } from "@/test/miloBody";
import { bounds, corners, paintedIn, triangles } from "@/test/models";
import { JOEYS } from "@/game/world/city/layout";
import { heldPose } from "../../characters/miloRide";
import { getFriendModel } from "../../characters/friendParts";
import { simplifierReady } from "../../lib/simplify";
import { finish } from "../../lib/background";
import { getWorld } from "@/game/world/worlds";
import { BRASS, RACER_TRIM, RACERS } from "./palette";
import { buildDriver, buildJoeyRider, buildKey, buildNest, buildRacer, buildWayArrow, driverSeat, JOEY_SEATS, KEY_AT, RACER, RACER_HANDS, RACER_SEAT, racerSteps, type RacerDriver } from "./racers";

const EVERYONE: readonly RacerDriver[] = ["milo", ...HOVER_RACERS];
const sizeOf = (model: THREE.BufferGeometry) => bounds(corners(model));
const out = (p: THREE.Vector3) => Math.hypot(p.x, p.z);
/** Where a ray straight down from over a place first meets a model. */
const topOf = (model: THREE.BufferGeometry, x: number, z: number): number | null => {
  const [hit] = new THREE.Raycaster(new THREE.Vector3(x, 5, z), new THREE.Vector3(0, -1, 0)).intersectObject(new THREE.Mesh(model, new THREE.MeshBasicMaterial()));
  return hit ? hit.point.y : null;
};
const sitting = (steer = 0) =>
  heldPose("sit", [
    [-RACER_HANDS[0], RACER_HANDS[1] - RACER_SEAT.y, RACER_HANDS[2] - RACER_SEAT.z],
    [RACER_HANDS[0], RACER_HANDS[1] - RACER_SEAT.y, RACER_HANDS[2] - RACER_SEAT.z],
  ], { steer, speed: 9, time: 0.3, cheer: 0 });
/** A point of Milo's, sat in his racer. */
const seated = (p: THREE.Vector3) => p.clone().add(new THREE.Vector3(0, RACER_SEAT.y, RACER_SEAT.z));

describe("a hover racer", () => {
  it.each(EVERYONE)("of %s's is all inside the ring it bumps with, floats clear of the road and costs little", (driver) => {
    const racer = buildRacer(driver);
    const box = sizeOf(racer);
    expect(box.min.y).toBeGreaterThanOrEqual(-0.03);
    for (const p of corners(racer)) expect(out(p), `${p.x.toFixed(2)}, ${p.y.toFixed(2)}, ${p.z.toFixed(2)}`).toBeLessThanOrEqual(HOVER.radius);
    // The ring goes all the way out to where it bumps, so that nothing seems to be stopped by thin air.
    expect(box.max.z).toBeGreaterThan(0.9);
    expect(box.max.x).toBeGreaterThan(0.8);
    expect(triangles(racer)).toBeLessThan(1700);
    expect(racer.getAttribute("color")).toBeDefined();
  });

  it("is in a colour of its driver's own, that nobody takes for another's, and only Milo's is red", () => {
    for (const a of EVERYONE) {
      expect(paintedIn(buildRacer(a), RACERS[a].color).length).toBeGreaterThan(60);
      for (const b of EVERYONE) if (a !== b) expect(apart(RACERS[a].color, RACERS[b].color), `${a} and ${b}`).toBeGreaterThan(0.1);
      const { h, s } = new THREE.Color(RACERS[a].color).getHSL({ h: 0, s: 0, l: 0 }, THREE.SRGBColorSpace);
      expect(s > 0.6 && (h < 0.03 || h > 0.95), a).toBe(a === "milo");
    }
  });

  it("has Milo sit on its cushion with a paw on each grip, and nothing of him goes through its sides", () => {
    const racer = buildRacer("milo");
    expect(topOf(racer, 0, RACER_SEAT.z)).toBeCloseTo(RACER_SEAT.y, 2);
    for (const steer of [-1, 0, 1]) {
      const pose = sitting(steer);
      for (const i of [0, 1]) {
        const paw = seated(skeleton(pose).paw(i));
        const grip = new THREE.Vector3((i === 0 ? -1 : 1) * RACER_HANDS[0], RACER_HANDS[1], RACER_HANDS[2]);
        expect(paw.distanceTo(grip), `paw ${i} steering ${steer}`).toBeLessThan(0.1);
      }
      for (const { what, points } of miloBody(pose)) {
        for (const p of points.map(seated)) {
          // Low down, all of him is inside the tub.
          if (p.y < RACER.tub.rim) expect(Math.hypot(p.x / RACER.tub.halfX, p.z / RACER.tub.halfZ), `${what} at ${p.toArray().map((v) => v.toFixed(2))}`).toBeLessThan(1);
        }
      }
    }
    // And there is a soft grip just there, under each paw.
    for (const side of [-1, 1]) {
      const grip = bounds(paintedIn(racer, RACER_TRIM.grip).filter((p) => p.x * side > 0)).getCenter(new THREE.Vector3());
      expect(grip.distanceTo(new THREE.Vector3(side * RACER_HANDS[0], RACER_HANDS[1], RACER_HANDS[2]))).toBeLessThan(0.04);
    }
    // He sits in it, and does not stand in it.
    expect(STANDING.bodyY).toBe(0);
  });

  it("is wound up like everything clever here, with a key at its back that turns clear of it", () => {
    const key = buildKey();
    for (let turn = 0; turn < 6; turn++) {
      const turned = key.clone().rotateZ((turn * Math.PI) / 6).translate(...KEY_AT);
      for (const p of corners(turned)) {
        expect(out(p)).toBeLessThanOrEqual(HOVER.radius);
        expect(p.y).toBeGreaterThan(0.1);
      }
    }
    // Behind all of the racer but its ring, on its middle line.
    expect(KEY_AT[0]).toBe(0);
    expect(KEY_AT[2]).toBeLessThan(-0.7);
    expect(triangles(key)).toBeLessThan(140);
    const [wide, high] = [sizeOf(key).max.x - sizeOf(key).min.x, sizeOf(key).max.y - sizeOf(key).min.y];
    // Its two ears make its turning plain to see.
    expect(wide / high).toBeGreaterThan(1.8);
  });
});

describe("the arrow that shows the way", () => {
  it("is a plain flat arrow that points ahead, broad at its barbs and yellow on a dark rim, and costs next to nothing", () => {
    const arrow = buildWayArrow();
    const points = corners(arrow);
    const width = (from: number, to: number) => Math.max(...points.filter((p) => p.z >= from && p.z <= to).map((p) => Math.abs(p.x))) * 2;
    const [tail, tip] = [Math.min(...points.map((p) => p.z)), Math.max(...points.map((p) => p.z))];
    expect(tip - tail).toBeGreaterThan(1);
    expect(tip - tail).toBeLessThan(1.8);
    // It comes to a point in front, and is broadest behind the point, not at its tail.
    expect(width(tip - 0.12, tip)).toBeLessThan(0.45);
    expect(width(tail + (tip - tail) * 0.35, tip - 0.3)).toBeGreaterThan(width(tail, tail + 0.2) * 1.6);
    expect(Math.max(...points.map((p) => Math.abs(p.y)))).toBeLessThan(0.2);
    expect(apart(BRASS.light, RACER_TRIM.floor)).toBeGreaterThan(0.2);
    expect(triangles(arrow)).toBeLessThan(130);
  });
});

describe("the friends at the wheel", () => {
  it.each(HOVER_RACERS)("have %s sat in the tub with eyes over its rim, both hands at the grips and all of them over their own racer", (id) => {
    const driver = buildDriver(id);
    const { scale, sunk, arms, forward } = driverSeat(id);
    const model = getFriendModel(getWorld("city").npcs.find((npc) => npc.id === id)!.species);
    const box = sizeOf(driver);
    // What of them is lower than the rim is cut off out of sight inside the tub.
    expect(box.min.y).toBeGreaterThan(RACER.tub.floor);
    expect(box.min.y).toBeLessThan(RACER.tub.rim);
    const eyes = (model.rig.eyes[1] - sunk) * scale + RACER.tub.rim;
    expect(eyes).toBeGreaterThan(RACER.tub.rim + 0.3);
    expect(box.max.y).toBeLessThan(2);
    expect(scale).toBeGreaterThan(0.55);
    expect(scale).toBeLessThan(0.75);
    for (const p of corners(driver)) expect(out(p), `${p.toArray().map((v) => v.toFixed(2))}`).toBeLessThan(HOVER.radius + 0.08);
    // Where they are cut off is inside the tub, or under the deck where a tail goes through it: nobody sees the cut.
    const racer = buildRacer(id);
    for (const p of corners(driver).filter((p) => p.y < box.min.y + 1e-3)) {
      const inTub = Math.hypot(p.x / RACER.tub.halfX, p.z / RACER.tub.halfZ) < 1;
      expect(inTub || topOf(racer, p.x, p.z)! > p.y, `${p.toArray().map((v) => v.toFixed(2))}`).toBe(true);
    }
    expect(Math.abs(forward)).toBeLessThan(0.35);
    expect(arms).toHaveLength(2);
    for (const { shoulder, hand } of arms) {
      const grip = new THREE.Vector3(Math.sign(shoulder.x) * RACER_HANDS[0], RACER_HANDS[1], RACER_HANDS[2]);
      expect(Math.hypot(hand.y - grip.y, hand.z - grip.z), `${id}'s hand`).toBeLessThan(0.1);
      expect(Math.abs(hand.x - grip.x), `${id}'s hand to the side`).toBeLessThan(0.3);
    }
  });
});

describe("the joeys, riding with Kora", () => {
  it("sit in five snug cups round her racer, each with its eyes out over the rim, clear of her and of each other", () => {
    expect(JOEY_SEATS).toHaveLength(JOEYS.length);
    const rider = buildJoeyRider();
    const size = sizeOf(rider);
    const nest = buildNest();
    const kora = corners(buildDriver("kora"));
    for (const [i, [x, y, z]] of JOEY_SEATS.entries()) {
      const here = corners(rider).map((p) => p.clone().add(new THREE.Vector3(x, y, z)));
      for (const p of here) expect(out(p), `joey ${i}`).toBeLessThan(HOVER.radius + 0.03);
      // Down in the cup its feet are out of sight, and most of it looks out.
      expect(size.min.y).toBeLessThan(0);
      expect(size.max.y).toBeGreaterThan(0.18);
      // The cup holds what is down in it.
      expect(topOf(nest, x, z)).toBeLessThanOrEqual(y + 1e-6);
      expect(topOf(nest, x, z)).toBeGreaterThan(y - 0.1);
      for (const [j, other] of JOEY_SEATS.entries()) if (j > i) expect(Math.hypot(x - other[0], z - other[2]), `joeys ${i} and ${j}`).toBeGreaterThan(0.26);
      const middle = new THREE.Vector3(x, y + 0.12, z);
      expect(Math.min(...kora.map((p) => p.distanceTo(middle))), `Kora and joey ${i}`).toBeGreaterThan(0.1);
    }
    for (const p of corners(nest)) expect(out(p)).toBeLessThanOrEqual(HOVER.radius);
    expect(triangles(nest)).toBeLessThan(700);
    // Their little faces look the way they go.
    expect(size.max.z - size.min.z).toBeLessThan(0.34);
  });
});

describe("the field of the Hover Cup", () => {
  beforeAll(async () => {
    expect(await simplifierReady()).toBe(true);
  });

  it("is made ready a friend at a time, each simpler the further off it is drawn, and light enough all together", () => {
    let [near, far] = [0, 0];
    for (const id of HOVER_RACERS) {
      const levels = finish(racerSteps(id, true));
      expect(levels.length).toBeGreaterThan(2);
      const costs = levels.map((shape) => triangles(shape));
      for (let i = 1; i < costs.length; i++) expect(costs[i], `${id} at level ${i}`).toBeLessThan(costs[i - 1] * 0.85);
      near += costs[1];
      far += costs[costs.length - 1];
      // The same size and place at every level: nothing jumps as it comes nearer.
      const whole = sizeOf(levels[0]);
      for (const shape of levels) for (const side of ["min", "max"] as const) expect(sizeOf(shape)[side].distanceTo(whole[side])).toBeLessThan(0.12);
    }
    expect(near).toBeLessThan(26000);
    expect(far).toBeLessThan(11000);
  });

  it("is made as it is where the browser cannot make shapes simpler", () => {
    expect(finish(racerSteps("jett", false))).toHaveLength(1);
  });
});
