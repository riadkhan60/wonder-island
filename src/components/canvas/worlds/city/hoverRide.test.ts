import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { CITY_AIR, CITY_CUP, RACER_HOME } from "@/game/logic/cityDriving";
import { viewAngle } from "@/game/config/player";
import { HOVER, restingHover, stepHover, type Hover, type HoverInput } from "@/game/logic/hover";
import { HOVER_RACERS } from "@/game/logic/hoverCup";
import { newCarry } from "../peaks/carry";
import { placePoint, type Place } from "../peaks/rides";
import { newShot } from "../peaks/shots";
import { CIRCUIT_TRACK, LAP_LENGTH, roadNearest, roadSpot } from "@/game/world/city/circuit";
import { WORLD } from "@/game/world/city/config";
import { terrainHeight } from "@/game/world/city/terrain";
import { poseAt } from "@/game/world/track";
import { hits } from "@/test/solids";
import { heldPose } from "../../characters/miloRide";
import { skeleton } from "@/test/miloBody";
import { carryInRacer, CLOSING, closingShot, crouching, HOVER_SHOT, keyTurn, LEAN, liftGlow, liftLight, racerPlace, racerShot, rejoice, wayArrow } from "./hoverRide";
import { RACER, RACER_HANDS, RACER_SEAT } from "./racers";
import { buildSolids } from "./solids";

const place = (): Place => ({ x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0 });
/** A racer on the middle of the road, `along` a lap, pointing along it. */
function onTheRoad(along: number): Hover {
  const { x, z } = roadSpot(along, 0);
  const pose = poseAt(CIRCUIT_TRACK, ((along % LAP_LENGTH) + LAP_LENGTH) % LAP_LENGTH);
  return restingHover({ x, z, yaw: Math.atan2(pose.dirX, pose.dirZ) }, CITY_AIR);
}
function driven(seconds: number, input: HoverInput, from: Hover = onTheRoad(20)): Hover[] {
  const all = [from];
  for (let i = 0; i < seconds * 60; i++) all.push(stepHover(all[all.length - 1], input, 1 / 60, CITY_AIR).hover);
  return all;
}
/** How high a point of a racer is over the racer's middle, as it is drawn. */
const highOf = (at: Place, [x, y, z]: [number, number, number]) => placePoint(at, [x, y, z]).y - at.y;
/** Its right side is at −x, for it looks towards +z. */
const RIGHT: [number, number, number] = [-0.8, 0, 0];
const NOSE: [number, number, number] = [0, 0, 0.8];

describe("where a racer is drawn", () => {
  it("floats a hand's breadth over the road, bobbing a little, and never touches it", () => {
    const racer = onTheRoad(20);
    const heights = Array.from({ length: 200 }, (_, i) => racerPlace(racer, i / 20, 0, CITY_AIR, place()).y - racer.y);
    expect(Math.max(...heights)).toBeLessThan(HOVER.float + 0.06);
    expect(Math.min(...heights)).toBeGreaterThan(HOVER.float - 0.06);
    expect(Math.max(...heights) - Math.min(...heights)).toBeGreaterThan(0.02);
    // Two side by side do not bob as one.
    const [a, b] = [0, 1].map((phase) => racerPlace(racer, 3, phase, CITY_AIR, place()).y);
    expect(Math.abs(a - b)).toBeGreaterThan(0.002);
  });

  it("leans into a bend, the more the faster it goes, and stands level when it stands still or goes straight on", () => {
    const still = racerPlace(onTheRoad(20), 0, 0, CITY_AIR, place());
    expect(Math.abs(still.roll)).toBeLessThan(0.02);
    const straight = driven(2, { steer: 0, throttle: 1, brake: 0 });
    expect(Math.abs(racerPlace(straight[120], 0, 0, CITY_AIR, place()).roll)).toBeLessThan(0.03);
    for (const [steer, side] of [[1, -1], [-1, 1]]) {
      const fast = { ...straight[120], steer, drift: -steer * 2 };
      const at = racerPlace(fast, 0, 0, CITY_AIR, place());
      // Steering right, its right side goes down; and nothing of it goes through the road.
      expect(Math.sign(highOf(at, RIGHT)) * steer).toBe(-1);
      expect(Math.abs(at.roll)).toBeGreaterThan(0.12);
      expect(Math.abs(at.roll)).toBeLessThanOrEqual(LEAN.most);
      expect(at.y + highOf(at, [side * RACER.ring.halfX, 0, 0]) - fast.y).toBeGreaterThan(0.05);
      const slow = racerPlace({ ...fast, speed: 2, drift: 0 }, 0, 0, CITY_AIR, place());
      expect(Math.abs(slow.roll)).toBeLessThan(Math.abs(at.roll) * 0.5);
    }
  });

  it("crouches on its cushion of air for a hop that waits, but not down on the road, and its light glows for it; and is up again as it hops", () => {
    const racer = driven(2, { steer: 0, throttle: 1, brake: 0 })[120];
    const [up, down] = [0, 1].map((crouch) => racerPlace(racer, 0, 0, CITY_AIR, place(), crouch).y - racer.y);
    // Far enough to be seen from behind it.
    expect(up - down).toBeGreaterThan(0.12);
    for (const [steer, side] of [[1, -1], [-1, 1]]) {
      const leaning = racerPlace({ ...racer, steer, drift: -steer * 4 }, 0, 0, CITY_AIR, place(), 1);
      expect(leaning.y + highOf(leaning, [side * (RACER.ring.halfX + RACER.ring.fat), RACER.ring.y, 0]) - racer.y, `steering ${steer}`).toBeGreaterThan(0.05);
    }
    // Down within a moment of the press, and up as quickly once it has hopped; the same at any rate of frames.
    for (const rate of [20, 60, 144]) {
      let crouch = 0;
      const after = (seconds: number, waits: boolean) => {
        for (let i = 0; i < Math.round(seconds * rate); i++) crouch = crouching(crouch, waits, 1 / rate);
        return crouch;
      };
      expect(after(0.05, true), `${rate}`).toBeLessThan(0.7);
      expect(after(0.25, true), `${rate}`).toBeGreaterThan(0.95);
      expect(after(0.3, false), `${rate}`).toBeLessThan(0.05);
    }
    // The light under it: what a boost makes of it, or the crouch, whichever is more.
    expect([liftGlow({ boost: 0 }, 0), liftGlow({ boost: 0 }, 1), liftGlow({ boost: HOVER.boostTime }, 0), liftGlow({ boost: HOVER.boostTime / 2 }, 1), liftGlow({ boost: 9 }, 0.2)]).toEqual([0, 1, 1, 1, 1]);
  });

  it("points its nose up as it hops and down as it comes back, and never stands on it", () => {
    const flying = driven(1.4, { steer: 0, throttle: 1, brake: 0, hop: true }, driven(2, { steer: 0, throttle: 1, brake: 0 })[120]);
    const up = flying.find((racer) => racer.airborne && racer.lift > 5)!;
    const down = flying.find((racer) => racer.airborne && racer.lift < -5)!;
    expect(highOf(racerPlace(up, 0, 0, CITY_AIR, place()), NOSE)).toBeGreaterThan(0.08);
    expect(highOf(racerPlace(down, 0, 0, CITY_AIR, place()), NOSE)).toBeLessThan(-0.08);
    for (const racer of flying) expect(Math.abs(racerPlace(racer, 0, 0, CITY_AIR, place()).pitch)).toBeLessThan(0.45);
  });

  it("lies along the bank as it goes down into the canal, and comes out of it nose first", () => {
    const { edge, far } = CITY_CUP.canal;
    const into = racerPlace(onTheRoad(edge + 1.4), 0, 0, CITY_AIR, place());
    const outOf = racerPlace(onTheRoad(far - 1.4), 0, 0, CITY_AIR, place());
    expect(highOf(into, NOSE)).toBeLessThan(-0.08);
    expect(highOf(outOf, NOSE)).toBeGreaterThan(0.08);
  });
});

describe("Milo at the wheel of his racer", () => {
  it("sits on its seat wherever it leans, with his paws on its grips", () => {
    const racer = { ...driven(2, { steer: 1, throttle: 1, brake: 0 })[120] };
    const at = racerPlace(racer, 0, 0, CITY_AIR, place());
    const carry = carryInRacer(at, racer, newCarry());
    expect(carry.pose).toBe("sit");
    const seat = placePoint(at, [0, RACER_SEAT.y, RACER_SEAT.z]);
    expect(Math.hypot(carry.x - seat.x, carry.y - seat.y, carry.z - seat.z)).toBeLessThan(1e-6);
    expect([carry.yaw, carry.pitch, carry.roll]).toEqual([at.yaw, at.pitch, at.roll]);
    expect(carry.speed).toBe(racer.speed);
    const pose = heldPose("sit", carry.grips, { steer: carry.steer, speed: carry.speed, time: 0, cheer: 0 });
    for (const i of [0, 1]) {
      const paw = skeleton(pose).paw(i);
      expect(Math.hypot(paw.x - (i === 0 ? -1 : 1) * RACER_HANDS[0], paw.y + RACER_SEAT.y - RACER_HANDS[1], paw.z + RACER_SEAT.z - RACER_HANDS[2])).toBeLessThan(0.1);
    }
    // His middle is where the rules pick up stars from.
    expect(carry.y + 0.43 - racer.y).toBeCloseTo(HOVER.float + HOVER.seat, 0);
  });
});

describe("the camera behind the racer", () => {
  const solids = buildSolids();
  const shotFrom = (racer: Hover) => racerShot(racer, racer.yaw, newShot());

  it("stands clear of every wall and over the ground all the way round the lap, on either side of the road", () => {
    for (let along = 0; along < LAP_LENGTH; along += 1.5) {
      for (const side of [-3.6, 0, 3.6]) {
        const racer = onTheRoad(along);
        const { x, z } = roadSpot(along, side);
        const shot = shotFrom({ ...racer, x, z });
        const where = `at ${along}, ${side}`;
        const inWall = solids.filter((solid) => shot.y < solid.y + solid.half + 0.2 && shot.y > solid.y - solid.half && hits(solid, shot.x, shot.z, 0.35));
        expect(inWall.map((solid) => solid.of), where).toEqual([]);
        expect(shot.y - Math.max(terrainHeight(shot.x, shot.z), WORLD.seaLevel), where).toBeGreaterThan(1.2);
      }
    }
  });

  it("shows him from behind with a good long piece of the road in front of him", () => {
    const camera = new THREE.PerspectiveCamera(50, 16 / 9, 0.1, 400);
    for (let along = 0; along < LAP_LENGTH; along += 6) {
      const racer = onTheRoad(along);
      const shot = shotFrom(racer);
      camera.position.set(shot.x, shot.y, shot.z);
      camera.lookAt(shot.lookX, shot.lookY, shot.lookZ);
      camera.updateMatrixWorld();
      const seen = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z).project(camera);
      const milo = seen(racer.x, racer.y + HOVER.float + HOVER.seat, racer.z);
      expect(Math.abs(milo.x)).toBeLessThan(0.05);
      // In the lower half of the picture, but over the buttons at its foot.
      expect(milo.y, `at ${along}`).toBeLessThan(0.02);
      expect(milo.y).toBeGreaterThan(-0.5);
      const ahead = roadSpot(along + 24, 0);
      const road = seen(ahead.x, terrainHeight(ahead.x, ahead.z), ahead.z);
      expect(road.z).toBeLessThan(1);
      expect(road.y, `the road at ${along}`).toBeGreaterThan(milo.y);
      expect(road.y).toBeLessThan(0.75);
    }
  });

  it("keeps its distance with a lamp, a mast, a bush or a tree behind him, for those melt away before it, and comes nearer only for a wall", () => {
    const big = CITY_AIR.obstacles.filter((thing) => thing.reach > 1.2);
    const small = CITY_AIR.obstacles.filter((thing) => thing.reach <= 1.1);
    expect(small.length).toBeGreaterThan(150);
    let looked = 0;
    for (const thing of small) {
      for (const heading of [0, 2, 4]) {
        const racer = { x: thing.x + Math.sin(heading) * 3, y: CITY_AIR.floor(thing.x, thing.z, 9), z: thing.z + Math.cos(heading) * 3 };
        const [backX, backZ] = [racer.x - Math.sin(heading) * 6.4, racer.z - Math.cos(heading) * 6.4];
        if (big.some((wall) => Math.hypot(wall.x - (racer.x + backX) / 2, wall.z - (racer.z + backZ) / 2) < wall.reach + 4)) continue;
        looked += 1;
        const shot = racerShot(racer, heading, newShot());
        expect(Math.hypot(shot.x - racer.x, shot.z - racer.z), `${thing.x.toFixed(1)}, ${thing.z.toFixed(1)}`).toBeCloseTo(HOVER_SHOT.back, 6);
      }
    }
    expect(looked).toBeGreaterThan(150);
    // With the wall of a house right behind him, it does come nearer.
    const house = [...big].sort((a, b) => b.reach - a.reach)[0];
    const near = racerShot({ x: house.x, y: 2, z: house.z + house.reach + 3 }, 0, newShot());
    expect(near.z).toBeGreaterThan(house.z + house.reach);
  });

  it("does not tip or bounce with him", () => {
    const calm = onTheRoad(20);
    const leaning: Hover = { ...calm, steer: 1, speed: 14, drift: -3 };
    expect(racerPlace(leaning, 0, 0, CITY_AIR, place()).roll).not.toBe(0);
    expect(racerShot(leaning, 1, newShot())).toEqual(racerShot(calm, 1, newShot()));
    // Over level road it flies on as level as the road is.
    const heights = driven(3, { steer: 0, throttle: 1, brake: 0 }).map((racer) => racerShot(racer, racer.yaw, newShot()).y - racer.y);
    expect(Math.max(...heights) - Math.min(...heights)).toBeLessThan(0.02);
  });
});

describe("the view of everybody together, once Milo is home", () => {
  const SCREENS: [number, number][] = [[1280, 720], [844, 390], [640, 360], [360, 640]];
  const solids = buildSolids();
  const front = roadSpot(CITY_CUP.front.along, CITY_CUP.front.side);
  const friends = CITY_CUP.home.map(({ along, side }) => roadSpot(along, side));
  /** The camera behind him, standing in his place at the front. */
  const chase = racerShot({ x: front.x, y: terrainHeight(front.x, front.z), z: front.z }, front.yaw, newShot());
  const after = CLOSING.after + CLOSING.lasts;
  const seenFrom = (shot: ReturnType<typeof newShot>, [wide, high]: [number, number]) => {
    const camera = new THREE.PerspectiveCamera(viewAngle(wide / high), wide / high, 0.1, 400);
    camera.position.set(shot.x, shot.y, shot.z);
    camera.lookAt(shot.lookX, shot.lookY, shot.lookZ);
    camera.updateMatrixWorld();
    return (spot: { x: number; z: number }, up: number) => new THREE.Vector3(spot.x, terrainHeight(spot.x, spot.z) + up, spot.z).project(camera);
  };

  it.each(SCREENS)("shows Milo's face and every friend's, from in front, on a screen of %i by %i", (wide, high) => {
    const shot = closingShot(after + 1, chase, wide / high, high, false, newShot());
    const seen = seenFrom(shot, [wide, high]);
    // From in front, so that every face is seen and no back.
    expect((shot.x - front.x) * Math.sin(front.yaw) + (shot.z - front.z) * Math.cos(front.yaw)).toBeGreaterThan(5);
    const [feet, ears] = [seen(front, 0.2), seen(front, 2.4)];
    for (const at of [feet, ears]) expect(Math.abs(at.x)).toBeLessThan(0.45);
    // Under the card and its words, and over the buttons.
    expect(ears.y).toBeLessThan(high < 500 ? 0.36 : 0.52);
    expect(feet.y).toBeGreaterThan(wide < high ? -0.5 : -0.62);
    // Big enough to see him cheer.
    expect((ears.y - feet.y) / 2).toBeGreaterThan(wide < high ? 0.1 : 0.14);
    const heads = friends.map((spot) => seen(spot, 1.5));
    for (const [i, head] of heads.entries()) {
      expect(Math.abs(head.x), `friend ${i}`).toBeLessThan(0.96);
      expect(head.y, `friend ${i}`).toBeLessThan(0.7);
      // Past the shoulders of those in front: no two heads in one place.
      for (const [k, other] of heads.entries()) if (k > i) expect(Math.hypot((head.x - other.x) * wide, (head.y - other.y) * high) / 2, `${i} and ${k}`).toBeGreaterThan(high * (wide < high ? 0.042 : 0.055));
    }
  });

  it("starts where the camera was, and swings round softly by the open side of the road, clear of everybody and everything", () => {
    for (const [wide, high] of SCREENS) {
      let before = closingShot(0, chase, wide / high, high, false, newShot());
      expect([before.x, before.y, before.z]).toEqual([chase.x, chase.y, chase.z]);
      expect([before.lookX, before.lookY, before.lookZ]).toEqual([chase.lookX, chase.lookY, chase.lookZ]);
      let [quickest, turned] = [0, 0];
      const way = (shot: typeof before) => Math.atan2(shot.lookX - shot.x, shot.lookZ - shot.z);
      for (let t = 1 / 60; t < after + 0.5; t += 1 / 60) {
        const shot = closingShot(t, chase, wide / high, high, false, newShot());
        quickest = Math.max(quickest, Math.hypot(shot.x - before.x, shot.y - before.y, shot.z - before.z) * 60);
        turned = Math.max(turned, Math.abs(Math.atan2(Math.sin(way(shot) - way(before)), Math.cos(way(shot) - way(before)))) * 60);
        for (const spot of [front, ...friends]) expect(Math.hypot(shot.x - spot.x, shot.y - terrainHeight(spot.x, spot.z) - 1.5, shot.z - spot.z), `at ${t}`).toBeGreaterThan(2.6);
        const inWall = solids.filter((solid) => shot.y < solid.y + solid.half + 0.2 && shot.y > solid.y - solid.half && hits(solid, shot.x, shot.z, 0.5));
        expect(inWall.map((solid) => solid.of), `at ${t}`).toEqual([]);
        expect(shot.y - terrainHeight(shot.x, shot.z)).toBeGreaterThan(1.4);
        before = shot;
      }
      // By the side of the road where only his racer's bay is, and not by the one with the houses.
      const half = closingShot(CLOSING.after + CLOSING.lasts / 2, chase, wide / high, high, false, newShot());
      expect(roadNearest(half.x, half.z).side).toBeGreaterThan(3);
      expect(quickest).toBeLessThan(wide < high ? 26 : 20);
      expect(turned).toBeLessThan(3);
    }
  });

  it("cuts straight to it, without a swing, for whoever has asked for less motion", () => {
    const shots = new Set<string>();
    for (let t = 0; t < after + 1; t += 1 / 30) {
      const { x, y, z } = closingShot(t, chase, 16 / 9, 720, true, newShot());
      shots.add([x, y, z].map((v) => v.toFixed(3)).join());
    }
    expect(shots.size).toBe(2);
  });

  it("has the friends bob with joy once everybody is there, each in their own time, and never far", () => {
    const at = place();
    const heights = Array.from({ length: 120 }, (_, i) => rejoice(i / 30, 3, { ...at }).y);
    expect(heights[0]).toBe(0);
    expect(Math.max(...heights)).toBeGreaterThan(0.12);
    expect(Math.max(...heights)).toBeLessThan(0.35);
    expect(Math.min(...heights)).toBeGreaterThanOrEqual(0);
    expect(rejoice(1.3, 1, { ...at }).y).not.toBeCloseTo(rejoice(1.3, 2, { ...at }).y, 2);
    for (const [i, y] of heights.entries()) if (i > 0) expect(Math.abs(y - heights[i - 1]) * 30).toBeLessThan(1.6);
  });
});

describe("the arrow that shows the way back to the road", () => {
  const racer = onTheRoad(20);
  const ends = (matrix: THREE.Matrix4) => [new THREE.Vector3(0, 0, -0.65), new THREE.Vector3(0, 0, 0.75)].map((p) => p.applyMatrix4(matrix));

  it("points the way he has to go, floats beside him on the side he has to turn to, and keeps off the ground", () => {
    for (const heading of [0, 1.3, -2.2]) {
      for (let turn = -3.1; turn <= 3.1; turn += 0.2) {
        const [tail, tip] = ends(wayArrow(racer, heading + turn, heading, 1.7, CITY_AIR, new THREE.Matrix4()));
        const what = `heading ${heading}, the way ${turn.toFixed(1)} to the left`;
        const points = Math.atan2(tip.x - tail.x, tip.z - tail.z);
        expect(Math.cos(points - heading - turn), what).toBeCloseTo(1, 9);
        // To his left (the turn above nothing) it is on his left, and so with his right.
        const middle = tail.clone().lerp(tip, 0.5);
        const left = (middle.x - racer.x) * Math.cos(heading) - (middle.z - racer.z) * Math.sin(heading);
        if (Math.abs(turn) > 0.15) expect(Math.sign(left), what).toBe(Math.sign(turn));
        for (const p of [tail, tip]) {
          expect(Math.hypot(p.x - racer.x, p.z - racer.z), what).toBeGreaterThan(RACER.ring.halfZ + 0.2);
          expect(p.y - terrainHeight(p.x, p.z), what).toBeGreaterThan(0.35);
        }
      }
    }
  });

  it("is on the screen however he stands to the road, on every shape of screen", () => {
    const heading = racer.yaw;
    const shot = racerShot(racer, heading, newShot());
    for (const [wide, high] of [[1280, 720], [844, 390], [640, 360], [360, 640]]) {
      const camera = new THREE.PerspectiveCamera(viewAngle(wide / high), wide / high, 0.1, 400);
      camera.position.set(shot.x, shot.y, shot.z);
      camera.lookAt(shot.lookX, shot.lookY, shot.lookZ);
      camera.updateMatrixWorld();
      for (let turn = -3.1; turn <= 3.1; turn += 0.2) {
        for (const p of ends(wayArrow(racer, heading + turn, heading, 0.4, CITY_AIR, new THREE.Matrix4()))) {
          const at = p.project(camera);
          expect(Math.abs(at.x), `${wide} by ${high}, the way ${turn.toFixed(1)} to the left`).toBeLessThan(0.94);
          expect(at.y, `${wide} by ${high}, the way ${turn.toFixed(1)} to the left`).toBeGreaterThan(-0.72);
        }
      }
    }
  });

  it("beckons, softly", () => {
    const outs = Array.from({ length: 60 }, (_, i) => new THREE.Vector3().applyMatrix4(wayArrow(racer, 0, 0, i / 10, CITY_AIR, new THREE.Matrix4())).z - racer.z);
    expect(Math.max(...outs) - Math.min(...outs)).toBeGreaterThan(0.15);
    expect(Math.max(...outs) - Math.min(...outs)).toBeLessThan(0.7);
  });
});

describe("the light under a racer", () => {
  it("lies on what it floats over, and gets paler and smaller the higher it hops", () => {
    const racer = onTheRoad(20);
    const matrix = liftLight(racer, 0, CITY_AIR, new THREE.Matrix4());
    const [middle, size] = [new THREE.Vector3().setFromMatrixPosition(matrix), new THREE.Vector3().setFromMatrixScale(matrix)];
    expect(middle.x).toBeCloseTo(racer.x);
    expect(middle.y - racer.y).toBeGreaterThan(0.01);
    expect(middle.y - racer.y).toBeLessThan(0.1);
    expect(size.x).toBeGreaterThan(1.2);
    const hopping: Hover = { ...racer, y: racer.y + 2, airborne: true };
    const high = liftLight(hopping, 0, CITY_AIR, new THREE.Matrix4());
    expect(new THREE.Vector3().setFromMatrixPosition(high).y).toBeCloseTo(middle.y, 1);
    expect(new THREE.Vector3().setFromMatrixScale(high).x).toBeLessThan(size.x * 0.8);
  });

  it("lies on the water in the canal, where a racer floats too", () => {
    const racer = onTheRoad((CITY_CUP.canal.edge + CITY_CUP.canal.far) / 2);
    const middle = new THREE.Vector3().setFromMatrixPosition(liftLight(racer, 0, CITY_AIR, new THREE.Matrix4()));
    expect(middle.y).toBeGreaterThan(WORLD.seaLevel);
    expect(middle.y).toBeLessThan(WORLD.seaLevel + 0.15);
  });
});

describe("the key at its back", () => {
  it("turns while somebody drives it, quicker the faster it goes, always the same way, and never too fast to follow", () => {
    expect(keyTurn(0, 0, 1)).toBeGreaterThan(0);
    expect(keyTurn(0, HOVER.top, 1)).toBeGreaterThan(keyTurn(0, 2, 1));
    expect(keyTurn(0, -HOVER.backTop, 1)).toBeGreaterThan(0);
    expect(keyTurn(0, HOVER.top * HOVER.boost, 1)).toBeLessThan(6);
    expect(keyTurn(1, 5, 0)).toBe(1);
  });
});

describe("where it waits", () => {
  it("is seen from the start of the world's story, standing level in its bay", () => {
    const parked = racerPlace(restingHover(RACER_HOME, CITY_AIR), 0, 0, CITY_AIR, place());
    expect(Math.abs(parked.pitch) + Math.abs(parked.roll)).toBeLessThan(0.06);
    expect(HOVER_RACERS).toHaveLength(7);
  });
});
