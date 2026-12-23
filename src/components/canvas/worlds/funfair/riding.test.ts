/** Milo on the two rides: how he holds himself, what goes with him, and what the camera sees of him from where it stands. */
import { beforeAll, describe, expect, it } from "vitest";
import * as THREE from "three";
import { CAMERA, viewAngle } from "@/game/config/player";
import { carouselAngle, fairRideAt, fairRideOff, fairRideTime, HELTER_TIMES, startFairRide, type FairRide, type FairRideId } from "@/game/logic/fairRides";
import type { ShotRuntime } from "@/game/state/runtime";
import { CAROUSEL, GEMS, HELTER, LANTERN_STRINGS, NPCS, STANDING, STARS } from "@/game/world/funfair/layout";
import { BASKET, CAROUSEL_RING, helterPoint, SLIDE, SLIDE_LENGTH, slideAt } from "@/game/world/funfair/rides";
import { getScenery } from "@/game/world/funfair/scenery";
import { terrainHeight } from "@/game/world/funfair/terrain";
import type { Point3 } from "@/game/world/types";
import { skeleton } from "@/test/miloBody";
import { bounds, corners, triangles } from "@/test/models";
import { ARMS_UP, heldPose } from "../../characters/miloRide";
import { newCarry } from "../peaks/carry";
import { newShot } from "../peaks/shots";
import { joined, stood } from "./kit";
import { buildHelter } from "./landmarks";
import { stringAt } from "./lanterns";
import { basketAt, buildMat, carryOnRide, fairRideShot, legsOnRide, MAT, matAt, newLegs, type LastHelter } from "./riding";
import { polesOf } from "./turning";

const RIDES: readonly FairRideId[] = ["helter", "carousel"];
const SCREENS = [[1280, 720], [1024, 768], [844, 390], [640, 360], [360, 640], [390, 664], [375, 553]] as const;
/** A ride from somewhere before the door of the helter-skelter, or beside the carousel. */
function ride(id: FairRideId, since = 0): FairRide {
  const at = id === "helter" ? helterPoint(0.7, 4.9) : { x: CAROUSEL.x + Math.sin(CAROUSEL.yaw + since) * 6, z: CAROUSEL.z + Math.cos(CAROUSEL.yaw + since) * 6 };
  return startFairRide(id, { ...at, y: terrainHeight(at.x, at.z), yaw: 0.4 }, since);
}
const HELTER_RIDE = ride("helter");
const HELTER_TIME = fairRideTime(HELTER_RIDE);
/** When he sits down on his mat, and when he hops off it at the end. */
const { slide: SITS, off: SLID } = HELTER_TIMES;

describe("Milo on the slide", () => {
  it("sits on his mat, which goes down with him and lies along the slide", () => {
    const [carry, mat] = [newCarry(), new THREE.Matrix4()];
    const last: LastHelter = { ride: HELTER_RIDE, off: null };
    let steepest = 0;
    for (let t = SITS; t < SLID; t += 0.05) {
      carryOnRide(HELTER_RIDE, t, carry);
      expect(carry.pose).toBe("sit");
      const seat = new THREE.Vector3(carry.x, carry.y, carry.z).applyMatrix4(matAt(last, t, mat).invert());
      expect(Math.hypot(seat.x, seat.y - MAT.thick, seat.z), t.toFixed(2)).toBeLessThan(0.02);
      // The mat lies on the slide's floor, at its front as at its back, and Milo leans with it.
      matAt(last, t, mat);
      const along = Array.from({ length: 3200 }, (_, i) => i / 100).reduce((best, s) => {
        const p = slideAt(s);
        return Math.hypot(p.x - carry.x, p.y - carry.y, p.z - carry.z) < Math.hypot(slideAt(best).x - carry.x, slideAt(best).y - carry.y, slideAt(best).z - carry.z) ? s : best;
      }, 0);
      if (along > 1 && along < SLIDE_LENGTH - 1) {
        for (const ahead of [-0.4, 0.4]) {
          const end = new THREE.Vector3(0, 0, ahead).applyMatrix4(mat);
          expect(Math.abs(end.y - slideAt(along + ahead).y), `${along}`).toBeLessThan(0.05);
        }
      }
      steepest = Math.max(steepest, carry.pitch);
      expect(carry.roll).toBe(0);
    }
    expect(steepest).toBeGreaterThan(0.15);
    expect(steepest).toBeLessThan(0.45);
  });

  it("holds on to the mat at the top and at the end, and has his arms up in the air between, with nothing sudden about it", () => {
    const carry = newCarry();
    const up = (t: number) => carryOnRide(HELTER_RIDE, t, carry).grips[1][1];
    expect(up(SITS + 0.05)).toBeLessThan(0.3);
    expect(up(SLID - 0.5)).toBeLessThan(0.3);
    expect(up((SITS + SLID) / 2)).toBeCloseTo(ARMS_UP[1][1], 1);
    for (let t = SITS; t < SLID - 1 / 30; t += 1 / 30) expect(Math.abs(up(t + 1 / 30) - up(t))).toBeLessThan(0.06);
  });

  it("has a little striped mat, as wide as the slide allows, that costs next to nothing", () => {
    const mat = buildMat();
    const { min, max } = bounds(corners(mat));
    expect(max.x - min.x).toBeLessThan(SLIDE.width * 0.84);
    expect(min.y).toBeGreaterThanOrEqual(0);
    expect(max.z).toBeGreaterThan(0.45);
    expect(triangles(mat)).toBeLessThan(120);
  });
});

describe("Milo on the carousel", () => {
  it("holds the pole of his animal with both paws, wherever that has got to", () => {
    const carry = newCarry();
    for (const since of [0, 11.3, 40.9]) {
      const round = ride("carousel", since);
      const [x, , z] = polesOf()[round.seat];
      for (let t = since + 1.4; t < since + fairRideTime(round) - 1.4; t += 0.37) {
        carryOnRide(round, t, carry);
        expect(carry.pose).toBe("ride");
        const turned = carouselAngle(round, t);
        const pole = { x: CAROUSEL.x + x * Math.cos(turned) + z * Math.sin(turned), z: CAROUSEL.z - x * Math.sin(turned) + z * Math.cos(turned) };
        const body = skeleton(heldPose("ride", carry.grips, { steer: carry.steer, speed: carry.speed, time: t, cheer: 0 }));
        const placed = new THREE.Matrix4().makeRotationY(carry.yaw).setPosition(carry.x, carry.y, carry.z);
        for (const i of [0, 1]) {
          const paw = body.paw(i).applyMatrix4(placed);
          expect(Math.hypot(paw.x - pole.x, paw.z - pole.z), `${t.toFixed(1)}`).toBeLessThan(0.14);
        }
        expect(carry.y - CAROUSEL.y).toBeGreaterThan(CAROUSEL_RING.back - CAROUSEL_RING.bob - 0.01);
      }
    }
  });
});

describe("Milo's legs on a ride", () => {
  it("walk him to the door, tuck up as he hops, and rest while something carries him", () => {
    const legs = newLegs();
    const seen: string[] = [];
    let [up, down] = [0, 0];
    for (let t = 0; t < SITS; t += 1 / 60) {
      const before = legs.stride;
      legsOnRide(HELTER_RIDE, t, 1 / 60, legs);
      const { feet } = fairRideAt(HELTER_RIDE, t);
      if (seen[seen.length - 1] !== feet) seen.push(feet);
      if (feet === "walk" && t > 0.4 && t < 1.5) {
        expect(legs.stride).toBeGreaterThan(before);
        expect(legs.speed).toBeGreaterThan(0.5);
        expect(legs.speed).toBeLessThan(4.5);
      }
      if (feet !== "walk") expect(legs.stride).toBe(before);
      if (feet === "stand") expect(legs.speed).toBe(0);
      expect(legs.grounded).toBe(feet !== "air");
      if (feet === "air") [up, down] = [Math.max(up, legs.verticalSpeed), Math.min(down, legs.verticalSpeed)];
      else expect(legs.verticalSpeed).toBe(0);
    }
    expect(seen.join()).toBe("walk,air,stand,air,stand");
    expect(up).toBeGreaterThan(1);
    expect(down).toBeLessThan(-1);
    // The first moment of a ride has no moment before it.
    expect(legsOnRide(HELTER_RIDE, 0, 0, newLegs()).speed).toBe(0);
  });
});

describe("the basket and the mat", () => {
  it("has the basket under him all the way up, then lets it sink down again by itself, softly, whenever he leaves it", () => {
    expect(basketAt(null, 50)).toBe(BASKET.floor);
    for (const off of [null, 1, 2.9, 4.4, 5.6, 6.9, 7.6, 12]) {
      const last: LastHelter = { ride: HELTER_RIDE, off };
      let before = basketAt(last, 0);
      expect(before).toBe(BASKET.floor);
      let highest = 0;
      for (let t = 0; t < 30; t += 0.02) {
        const floor = basketAt(last, t);
        const place = fairRideAt(HELTER_RIDE, t);
        if (place.part === "up" && (off === null || t < off)) expect(floor + HELTER.y, `${off} ${t.toFixed(2)}`).toBeCloseTo(place.y, 5);
        if (place.part === "out" && place.feet === "air" && (off === null || t < off)) expect(floor, "still there as he hops").toBeCloseTo(SLIDE.deck, 5);
        expect(Math.abs(floor - before) / 0.02, `${off} ${t.toFixed(2)}`).toBeLessThan(2.3);
        highest = Math.max(highest, floor);
        before = floor;
      }
      expect(before, `${off}`).toBeCloseTo(BASKET.floor, 5);
      if (off === null || off > 7) expect(highest).toBeCloseTo(SLIDE.deck, 5);
      else expect(highest).toBeLessThan(SLIDE.deck);
    }
  });

  it("has the mat lie ready at the top of the slide, and at the end of it once somebody has come down on it", () => {
    const at = (last: LastHelter | null, t: number) => new THREE.Vector3().setFromMatrixPosition(matAt(last, t, new THREE.Matrix4()));
    const near = (place: THREE.Vector3, along: number) => place.distanceTo(new THREE.Vector3().copy(slideAt(along) as THREE.Vector3));
    expect(near(at(null, 9), 0)).toBeLessThan(0.05);
    expect(near(at({ ride: HELTER_RIDE, off: null }, 3), 0)).toBeLessThan(0.05);
    // He got off on the way up: nobody slides, and nothing does.
    for (const t of [6, 12, 60]) expect(near(at({ ride: HELTER_RIDE, off: 5 }, t), 0)).toBeLessThan(0.05);
    // He got off half way down: the mat comes down after him.
    expect(near(at({ ride: HELTER_RIDE, off: SITS + 4 }, 60), SLIDE_LENGTH)).toBeLessThan(0.05);
    expect(near(at({ ride: HELTER_RIDE, off: HELTER_TIME }, 200), SLIDE_LENGTH)).toBeLessThan(0.05);
  });
});

interface Upright {
  x: number;
  y: number;
  z: number;
  radius: number;
  height: number;
  what: string;
}

describe("the camera at a ride", () => {
  let standing: Upright[] = [];
  beforeAll(() => {
    const { trees, bushes, rocks } = getScenery();
    standing = [
      ...STANDING.map((s) => ({ ...s, what: `a ${s.radius} wide thing at ${s.x.toFixed(0)},${s.z.toFixed(0)}` })),
      ...trees.map((t) => ({ x: t.x, y: t.y, z: t.z, radius: 1.7 * t.scale, height: 7.6 * t.scale, what: `a tree at ${t.x.toFixed(0)},${t.z.toFixed(0)}` })),
      ...[...bushes, ...rocks].map((t) => ({ x: t.x, y: t.y, z: t.z, radius: 0.8 * t.scale, height: 1.1 * t.scale, what: `a bush at ${t.x.toFixed(0)},${t.z.toFixed(0)}` })),
      ...NPCS.map((n) => ({ x: n.x, y: n.y, z: n.z, radius: 0.6, height: 2, what: n.id })),
      ...[...STARS, ...GEMS].map((s) => ({ x: s.x, y: s.y - 0.4, z: s.z, radius: 0.45, height: 6.5, what: s.id })),
      ...LANTERN_STRINGS.flatMap((string, i) => Array.from({ length: 25 }, (_, k) => stringAt(string, k / 24)).map((p) => ({ ...p, y: p.y - 0.85, radius: 0.45, height: 0.95, what: `string ${i}` }))),
    ];
  });
  const own = (id: FairRideId, thing: Upright) => Math.hypot(thing.x - (id === "helter" ? HELTER : CAROUSEL).x, thing.z - (id === "helter" ? HELTER : CAROUSEL).z) < 1;
  function behind(eye: Point3, point: Point3, thing: Upright): boolean {
    const [dx, dy, dz] = [point.x - eye.x, point.y - eye.y, point.z - eye.z];
    const flat = dx * dx + dz * dz;
    const along = ((thing.x - eye.x) * dx + (thing.z - eye.z) * dz) / flat;
    const near = Math.hypot(eye.x + dx * along - thing.x, eye.z + dz * along - thing.z);
    if (near >= thing.radius) return false;
    const half = Math.sqrt((thing.radius ** 2 - near ** 2) / flat);
    const [a, b] = [Math.max(0, along - half), Math.min(0.985, along + half)];
    if (a >= b) return false;
    const [low, high] = [eye.y + dy * a, eye.y + dy * b].sort((p, q) => p - q);
    return high > thing.y && low < thing.y + thing.height;
  }
  function onScreen(shot: ShotRuntime, aspect: number, { x, y, z }: Point3) {
    const camera = new THREE.PerspectiveCamera(viewAngle(aspect), aspect, 0.1, 500);
    camera.position.set(shot.x, shot.y, shot.z);
    camera.lookAt(shot.lookX, shot.lookY, shot.lookZ);
    camera.updateMatrixWorld();
    return new THREE.Vector3(x, y, z).project(camera);
  }

  it("stands still where it has all of the ride and of Milo in view, from getting on to getting off, on every kind of screen", () => {
    for (const id of RIDES) {
      for (const [wide, high] of SCREENS) {
        const name = `${id} on ${wide}x${high}`;
        const shot = fairRideShot(id, wide / high, newShot());
        expect(shot.y - terrainHeight(shot.x, shot.z), name).toBeGreaterThan(1.4);
        // It looks a little down and never steeply.
        const pitch = Math.atan2(shot.y - shot.lookY, Math.hypot(shot.x - shot.lookX, shot.z - shot.lookZ));
        expect(pitch, name).toBeGreaterThan(-0.05);
        expect(pitch, name).toBeLessThan(0.35);
        for (const since of id === "helter" ? [0] : [0, 1.1, 2.6, 4.2, 5.5]) {
          const round = ride(id, since);
          for (let t = 0; t <= fairRideTime(round); t += 0.25) {
            const { x, y, z } = fairRideAt(round, since + t);
            expect(Math.hypot(shot.x - x, shot.y - y, shot.z - z), name).toBeGreaterThan(4);
            for (const up of [0.1, 1.8]) {
              const on = onScreen(shot, wide / high, { x, y: y + up, z });
              expect(Math.abs(on.x), `${name} ${t}`).toBeLessThan(0.95);
              expect(Math.abs(on.y), `${name} ${t}`).toBeLessThan(0.95);
            }
          }
        }
      }
    }
  });

  it("has nothing between it and him but the ride itself", () => {
    const hidden = new Set<string>();
    for (const id of RIDES) {
      const others = standing.filter((thing) => !own(id, thing));
      for (const [wide, high] of SCREENS) {
        const shot = fairRideShot(id, wide / high, newShot());
        const round = ride(id);
        for (let t = 0; t <= fairRideTime(round); t += 0.2) {
          const { x, y, z } = fairRideAt(round, t);
          for (const other of others) if (behind(shot, { x, y: y + 0.9, z }, other)) hidden.add(`${id} on ${wide}x${high}: ${other.what}`);
        }
        for (const other of others) expect(Math.hypot(other.x - shot.x, other.z - shot.z) - other.radius, `${id}: ${other.what}`).toBeGreaterThan(0.6);
      }
    }
    expect([...hidden]).toEqual([]);
  });

  it("comes over to its place behind him when he gets off, round the ride and never through it, and has nothing before it there", () => {
    const crossed = new Set<string>();
    const hidden = new Set<string>();
    for (const id of RIDES) {
      const middle = id === "helter" ? HELTER : CAROUSEL;
      const others = standing.filter((thing) => !own(id, thing));
      for (const [wide, high] of SCREENS) {
        const shot = fairRideShot(id, wide / high, newShot());
        const distance = wide < high ? CAMERA.portraitDistance : CAMERA.distance;
        for (const since of id === "helter" ? [0] : [0, 1.1, 2.6, 4.2, 5.5]) {
          const round = ride(id, since);
          const time = fairRideTime(round);
          for (const t of [...Array.from({ length: 24 }, (_, i) => (i * time) / 24), time]) {
            const { x, z, yaw } = fairRideOff(round, since + t);
            const at = { x, y: terrainHeight(x, z), z };
            const flat = Math.cos(CAMERA.pitch) * distance;
            const eye = { x: x - Math.sin(yaw) * flat, y: at.y + CAMERA.targetHeight + Math.sin(CAMERA.pitch) * distance, z: z - Math.cos(yaw) * flat };
            // It glides there in a straight line.
            let near = Infinity;
            for (let s = 0; s <= 1; s += 0.02) near = Math.min(near, Math.hypot(shot.x + (eye.x - shot.x) * s - middle.x, shot.z + (eye.z - shot.z) * s - middle.z));
            if (near < (id === "helter" ? 3.4 : 4.2)) crossed.add(`${id} on ${wide}x${high} after ${t.toFixed(1)}: ${near.toFixed(1)}`);
            // Ridden to its end, a ride leaves him where nothing at all is before the camera; from in between, a tree may melt away.
            if (t === time) for (const other of others) if (behind(eye, { ...at, y: at.y + 0.9 }, other)) hidden.add(`${id} on ${wide}x${high}: ${other.what}`);
          }
        }
      }
    }
    expect([...crossed]).toEqual([]);
    expect([...hidden]).toEqual([]);
  });

  it("sees him through the open front of the tower for most of his way up", () => {
    const tower = new THREE.Mesh(joined(stood(buildHelter(), HELTER)).solid!, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
    const ray = new THREE.Raycaster();
    const [eye, point] = [new THREE.Vector3(), new THREE.Vector3()];
    for (const [wide, high] of SCREENS) {
      const shot = fairRideShot("helter", wide / high, newShot());
      eye.set(shot.x, shot.y, shot.z);
      let [seen, all] = [0, 0];
      for (let t = 0; t < SITS; t += 0.1) {
        const place = fairRideAt(HELTER_RIDE, t);
        for (const up of [0.75, 1.1]) {
          point.set(place.x, place.y + up, place.z);
          ray.set(eye, point.clone().sub(eye).normalize());
          all++;
          if (!ray.intersectObject(tower).some((hit) => hit.distance < eye.distanceTo(point))) seen++;
        }
      }
      expect(seen / all, `${wide}x${high}`).toBeGreaterThan(0.75);
    }
  });
});
