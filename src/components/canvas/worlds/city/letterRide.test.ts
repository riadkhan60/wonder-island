import * as THREE from "three";
import { beforeAll, describe, expect, it } from "vitest";
import { getMiloParts } from "@/components/canvas/characters/miloParts";
import { heldPose } from "@/components/canvas/characters/miloRide";
import { startCableRide, type CableStop } from "@/game/logic/cableRide";
import { CAMERA } from "@/game/config/player";
import { TUBE_TIME, tubeAt } from "@/game/logic/letterTube";
import { GLASS_GARDEN, supportHeight, TOWER } from "@/game/world/city/layout";
import { terrainHeight } from "@/game/world/city/terrain";
import { TUBE, TUBE_LINE, TUBE_STOPS } from "@/game/world/city/tube";
import type { ShotRuntime } from "@/game/state/runtime";
import { miloBody } from "@/test/miloBody";
import { bounds, corners, triangles } from "@/test/models";
import { hits } from "@/test/solids";
import { newCarry } from "../peaks/carry";
import { newShot } from "../peaks/shots";
import { buildDistrict, DISTRICTS } from "./districts";
import { buildDomeGlass, buildTubeGlass } from "./glass";
import { domeCurve, GLASS } from "./homes";
import { buildSolids } from "./solids";
import { buildLetter, buildPod, carryInPod, HOP, letterAt, LETTERS, POD, podHome, tubeShot } from "./letterRide";

const nearLine = (p: THREE.Vector3) => Math.min(...TUBE_LINE.map((q) => Math.hypot(q.x - p.x, q.y - p.y, q.z - p.z)));
const STOPS: CableStop[] = ["bottom", "top"];
const on = (stop: CableStop) => ({ x: TUBE_STOPS[stop].x, y: supportHeight(TUBE_STOPS[stop].x, TUBE_STOPS[stop].z), z: TUBE_STOPS[stop].z });

describe("the glass of Cogwheel City", () => {
  it("runs all along the letter tube, as wide as its rings hold it, open at both ends and seen from outside", () => {
    const glass = buildTubeGlass();
    const points = corners(glass);
    expect(triangles(glass)).toBeLessThan(2600);
    for (let i = 0; i < points.length; i += 7) {
      expect(nearLine(points[i])).toBeGreaterThan(TUBE.radius * 0.93);
      expect(nearLine(points[i])).toBeLessThan(TUBE.radius * 1.04);
    }
    // From one end to the other, with no gap: there are panes on every side of every point of the line.
    const flat = glass.index ? glass.toNonIndexed() : glass;
    const mesh = new THREE.Mesh(flat, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
    for (let i = 1; i < TUBE_LINE.length - 1; i += 3) {
      const [q, r] = [TUBE_LINE[i], TUBE_LINE[i + 1]].map((p) => new THREE.Vector3(p.x, p.y, p.z));
      const along = r.clone().sub(q).normalize();
      const side = new THREE.Vector3(Math.abs(along.y) > 0.8 ? 1 : 0, Math.abs(along.y) > 0.8 ? 0 : 1, 0).cross(along).normalize();
      for (const angle of [0.3, 2.4, 4.5]) {
        const [hit] = new THREE.Raycaster(q, side.clone().applyAxisAngle(along, angle)).intersectObject(mesh);
        expect(hit?.distance ?? 99, `${q.x.toFixed(1)}, ${q.z.toFixed(1)}`).toBeLessThan(TUBE.radius * 1.05);
      }
    }
    // Every pane faces outwards, away from the middle, and its corners are lit smoothly.
    const { position, normal } = flat.attributes;
    const [a, b, c, n, m] = Array.from({ length: 5 }, () => new THREE.Vector3());
    for (let i = 0; i < position.count; i += 3) {
      [a, b, c].forEach((v, k) => v.fromBufferAttribute(position, i + k));
      m.copy(a).add(b).add(c).divideScalar(3);
      const middle = TUBE_LINE.reduce((best, q) => (m.distanceToSquared(q as THREE.Vector3) < m.distanceToSquared(best as THREE.Vector3) ? q : best));
      const out = m.clone().sub(middle as THREE.Vector3).normalize();
      expect(n.copy(b).sub(a).cross(c.clone().sub(a)).normalize().dot(out)).toBeGreaterThan(0.6);
      for (const k of [0, 1, 2]) expect(m.fromBufferAttribute(normal, i + k).dot(out)).toBeGreaterThan(0.55);
    }
  });

  it("covers the Glass Garden from its ring to its top, on the copper that holds it", () => {
    const glass = buildDomeGlass();
    const dome = glass.index ? glass.toNonIndexed() : glass;
    const points = corners(dome);
    expect(triangles(dome)).toBeLessThan(420);
    const curve = domeCurve(60);
    for (const p of points) {
      const out = Math.hypot(p.x - GLASS_GARDEN.x, p.z - GLASS_GARDEN.z);
      const up = p.y - GLASS_GARDEN.y;
      expect(Math.min(...curve.map(([reach, y]) => Math.hypot(reach - out, y - up)))).toBeLessThan(0.16);
    }
    expect(bounds(points).min.y - GLASS_GARDEN.y).toBeCloseTo(GLASS.ring, 1);
    expect(bounds(points).max.y - GLASS_GARDEN.y).toBeCloseTo(GLASS.top, 1);
    // It is seen from outside: every pane looks away from the garden, or up.
    for (let i = 0; i < points.length; i += 3) {
      const [a, b, c] = [points[i], points[i + 1], points[i + 2]];
      const looks = b.clone().sub(a).cross(c.clone().sub(a));
      if (looks.length() < 1e-6) continue;
      expect(looks.x * (a.x + b.x + c.x - 3 * GLASS_GARDEN.x) + looks.z * (a.z + b.z + c.z - 3 * GLASS_GARDEN.z) + looks.y * 12).toBeGreaterThan(0);
    }
  });
});

describe("the pod in the letter tube", () => {
  beforeAll(() => void getMiloParts());

  it("fits in the glass with a little air all round it, and is open at the top", () => {
    const pod = buildPod();
    for (const name of ["color", "traits", "normal"]) expect(pod.attributes[name], name).toBeDefined();
    expect(triangles(pod)).toBeLessThan(520);
    const points = corners(pod);
    for (const p of points) expect(p.length()).toBeLessThan(TUBE.radius - 0.05);
    expect(Math.max(...points.map((p) => p.length()))).toBeGreaterThan(TUBE.radius - 0.16);
    expect(bounds(points).max.y).toBeLessThan(0.05);
  });

  it("holds Milo, from his toes to the tips of his ears, whether it stands or flies", () => {
    for (const speed of [0, 4, 13]) {
      for (const cheer of [0, 1]) {
        const pose = heldPose("sit", [[-POD.bar[0], POD.bar[1], POD.bar[2]], [...POD.bar]], { steer: 0, speed, time: 0.4, cheer });
        for (const { points } of miloBody(pose, { arms: true })) for (const p of points) {
          expect(Math.hypot(p.x, p.y + POD.seat, p.z + POD.back), `at speed ${speed}`).toBeLessThan(TUBE.radius - 0.06);
        }
      }
    }
  });

  it("gives his paws a bar to hold, just where they are", () => {
    for (const side of [-1, 1]) {
      const paw = new THREE.Vector3(side * POD.bar[0], POD.seat + POD.bar[1], POD.back + POD.bar[2]);
      const [hit] = new THREE.Raycaster(paw.clone().add(new THREE.Vector3(0, 0.3, 0)), new THREE.Vector3(0, -1, 0)).intersectObject(new THREE.Mesh(buildPod(), new THREE.MeshBasicMaterial()));
      expect(hit.point.distanceTo(paw)).toBeLessThan(0.05);
    }
    // And a cushion right under him.
    for (const [x, z] of [[0, 0], [0.2, 0.1], [-0.2, -0.1]]) {
      const [hit] = new THREE.Raycaster(new THREE.Vector3(x, 0, POD.back + z), new THREE.Vector3(0, -1, 0)).intersectObject(new THREE.Mesh(buildPod(), new THREE.MeshBasicMaterial()));
      expect(hit.point.y).toBeCloseTo(POD.seat, 3);
    }
  });

  it("waits in the mouth of the tube at whichever end is nearer to him", () => {
    const [first, last] = [TUBE_LINE[0], TUBE_LINE[TUBE_LINE.length - 1]];
    expect(podHome(on("bottom"))).toMatchObject({ x: first.x, y: first.y, z: first.z });
    expect(podHome(on("top"))).toMatchObject({ x: last.x, y: last.y, z: last.z });
    // Empty, it looks the way it will set off.
    for (const stop of STOPS) expect(Math.cos(podHome(on(stop)).yaw - tubeAt(startCableRide(stop, 0), 0).yaw)).toBeGreaterThan(0.99);
  });

  it.each(STOPS)("takes him from where he stands at the %s, sits him in it, and sets him down where the ride ends", (stop) => {
    const ride = startCableRide(stop, 50);
    const other = stop === "top" ? "bottom" : "top";
    const stood = { ...on(stop), x: on(stop).x + 0.4, z: on(stop).z + 0.5, yaw: 1.1 };
    const at = (t: number) => ({ ...carryInPod(ride, 50 + t, stood, newCarry()) });
    expect(Math.hypot(at(0).x - stood.x, at(0).y - stood.y, at(0).z - stood.z)).toBeLessThan(0.01);
    expect(at(0).yaw).toBeCloseTo(1.1);
    expect(Math.hypot(at(TUBE_TIME).x - on(other).x, at(TUBE_TIME).y - on(other).y, at(TUBE_TIME).z - on(other).z)).toBeLessThan(0.05);
    expect(Math.cos(at(TUBE_TIME).yaw - TUBE_STOPS[other].yaw)).toBeGreaterThan(0.99);
    // Between the two hops he sits still in the pod.
    for (let t = HOP; t <= TUBE_TIME - HOP; t += 0.05) {
      const [milo, pod] = [at(t), tubeAt(ride, 50 + t)];
      expect(milo.pose).toBe("sit");
      expect(milo.y - pod.y).toBeCloseTo(POD.seat, 5);
      expect(Math.hypot(milo.x - pod.x, milo.z - pod.z)).toBeCloseTo(Math.abs(POD.back), 5);
      expect(Math.cos(milo.yaw - pod.yaw)).toBeCloseTo(1, 5);
    }
    // He never jumps from one place to another, in either hop or between.
    let before = at(0);
    let turned = 0;
    for (let t = 1 / 60; t <= TUBE_TIME; t += 1 / 60) {
      const now = at(t);
      expect(Math.hypot(now.x - before.x, now.y - before.y, now.z - before.z), `at ${t.toFixed(2)}`).toBeLessThan(0.3);
      turned = Math.max(turned, Math.abs(Math.atan2(Math.sin(now.yaw - before.yaw), Math.cos(now.yaw - before.yaw))));
      before = now;
    }
    expect(turned).toBeLessThan(0.35);
    // Hopping in and out, he goes through the open end of the tube, not through its edge.
    const mouth = stop === "top" ? TUBE_LINE[TUBE_LINE.length - 1] : TUBE_LINE[0];
    for (let t = 0; t < HOP; t += 0.02) {
      const milo = at(t);
      if (Math.abs(milo.x - mouth.x) > 0.5) continue;
      expect(milo.y).toBeGreaterThan(mouth.y - TUBE.radius + 0.05);
      expect(milo.y + 1.7).toBeLessThan(mouth.y + TUBE.radius + 0.06);
    }
  });
});

describe("where the ride sets him down", () => {
  it.each(STOPS)("leaves the camera a clear view of him at the %s: no wall between them, and none round the camera", (stop) => {
    const { yaw } = TUBE_STOPS[stop];
    const { x, y, z } = on(stop);
    const solids = buildSolids();
    // The camera comes to stand behind him: from there to him nothing solid is in the way.
    for (let back = 1; back <= CAMERA.distance * Math.cos(CAMERA.pitch) + 0.5; back += 0.25) {
      const [cx, cz] = [x - Math.sin(yaw) * back, z - Math.cos(yaw) * back];
      const high = y + 1 + back * Math.tan(CAMERA.pitch);
      const inWay = solids.filter((solid) => {
        return high < solid.y + solid.half && high > solid.y - solid.half && hits(solid, cx, cz, 0.4);
      });
      expect(inWay.map((solid) => solid.of), `${back} m behind him`).toEqual([]);
    }
  });
});

describe("the letters in the tube", () => {
  it("go along the middle of the glass one after another, none on top of another, and look like letters", () => {
    const letter = buildLetter();
    expect(triangles(letter)).toBeLessThan(40);
    expect(LETTERS).toBeGreaterThan(2);
    const object = new THREE.Object3D();
    for (const seconds of [0, 3.3, 17, 211.7]) {
      const places = Array.from({ length: LETTERS }, (_, i) => {
        letterAt(i, seconds, object);
        object.updateMatrix();
        for (const p of corners(letter)) expect(nearLine(p.clone().applyMatrix4(object.matrix))).toBeLessThan(TUBE.radius - 0.1);
        return object.position.clone();
      });
      places.forEach((p, i) => places.slice(0, i).forEach((q) => expect(p.distanceTo(q)).toBeGreaterThan(4)));
    }
    // They fly on, up to the tower, and not too fast to see what they are.
    letterAt(1, 10, object);
    const before = object.position.clone();
    letterAt(1, 10.1, object);
    expect(object.position.distanceTo(before)).toBeGreaterThan(0.3);
    expect(object.position.distanceTo(before)).toBeLessThan(1);
  });
});

describe("the view from the letter tube", () => {
  const city = DISTRICTS.map((district) => corners(buildDistrict(district))).flat().filter((_, i) => i % 3 === 0);
  const flight = (stop: CableStop, aspect: number) => {
    const ride = startCableRide(stop, 0);
    return Array.from({ length: Math.round(TUBE_TIME * 30) + 1 }, (_, k) => {
      const shot: ShotRuntime = { ...tubeShot(ride, k / 30, aspect, newShot()) };
      return { shot, pod: tubeAt(ride, k / 30), t: k / 30 };
    });
  };

  it.each(STOPS)("keeps Milo in the middle of the picture all the way from the %s, close enough to see and never too close", (stop) => {
    for (const aspect of [16 / 9, 9 / 16]) {
      for (const { shot, pod, t } of flight(stop, aspect)) {
        const eye = new THREE.Vector3(shot.x, shot.y, shot.z);
        const toPod = new THREE.Vector3(pod.x, pod.y, pod.z).sub(eye);
        expect(toPod.length(), `at ${t.toFixed(1)}`).toBeGreaterThan(6);
        expect(toPod.length(), `at ${t.toFixed(1)}`).toBeLessThan(aspect < 1 ? 13 : 11);
        const looks = new THREE.Vector3(shot.lookX, shot.lookY, shot.lookZ).sub(eye).normalize();
        expect((looks.angleTo(toPod.normalize()) * 180) / Math.PI, `at ${t.toFixed(1)}`).toBeLessThan(aspect < 1 ? 13 : 20);
        // It looks out over the city, a little down, never at the sky or at its feet.
        expect((Math.asin(looks.y) * 180) / Math.PI).toBeLessThan(-6);
        expect((Math.asin(looks.y) * 180) / Math.PI).toBeGreaterThan(-32);
      }
    }
  });

  it.each(STOPS)("glides: from the %s it never jumps, and never swings round fast", (stop) => {
    const shots = flight(stop, 16 / 9);
    for (let i = 1; i < shots.length; i++) {
      const [a, b] = [shots[i - 1].shot, shots[i].shot];
      expect(Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z) * 30, `at ${shots[i].t.toFixed(1)}`).toBeLessThan(24);
      const yaw = (s: ShotRuntime) => Math.atan2(s.lookX - s.x, s.lookZ - s.z);
      const swing = Math.abs(Math.atan2(Math.sin(yaw(b) - yaw(a)), Math.cos(yaw(b) - yaw(a)))) * 30;
      expect((swing * 180) / Math.PI, `at ${shots[i].t.toFixed(1)}`).toBeLessThan(50);
    }
  });

  it.each(STOPS)("flies behind him, so that he sees where he is going, on the way from the %s", (stop) => {
    const shots = flight(stop, 16 / 9);
    for (let i = 90; i < shots.length - 105; i++) {
      const [a, b] = [shots[i - 1].pod, shots[i].pod];
      const on = new THREE.Vector3(b.x - a.x, 0, b.z - a.z).normalize();
      const from = new THREE.Vector3(b.x - shots[i].shot.x, 0, b.z - shots[i].shot.z).normalize();
      expect(on.dot(from), `at ${shots[i].t.toFixed(1)}`).toBeGreaterThan(0.45);
    }
  });

  it.each(STOPS)("flies clear of everything that stands, on the way from the %s", (stop) => {
    for (const aspect of [16 / 9, 9 / 16]) {
      for (const { shot, t } of flight(stop, aspect).filter((_, k) => k % 5 === 0)) {
        const eye = new THREE.Vector3(shot.x, shot.y, shot.z);
        expect(shot.y).toBeGreaterThan(terrainHeight(shot.x, shot.z) + 1.2);
        expect(nearLine(eye), `at ${t.toFixed(1)}`).toBeGreaterThan(TUBE.radius + 0.4);
        const near = city.reduce((best, p) => Math.min(best, p.distanceToSquared(eye)), Infinity);
        expect(Math.sqrt(near), `at ${t.toFixed(1)}: ${eye.toArray().map((v) => v.toFixed(1))}`).toBeGreaterThan(0.9);
        // Not inside the tower either, whose walls are far apart.
        if (eye.y < TOWER.y + 8) expect(Math.hypot(eye.x - TOWER.x, eye.z - TOWER.z)).toBeGreaterThan(6);
      }
    }
  });
});
