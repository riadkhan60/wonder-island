import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { viewAngle } from "@/game/config/player";
import { angleDelta, TAU } from "@/game/core/math";
import { asPlane, PLANE, type Plane } from "@/game/logic/plane";
import { RING_RACE, startRingRace, type RingRaceState } from "@/game/logic/ringRace";
import { RINGS, RING_REACH } from "@/game/world/airfield/courses";
import type { Point3 } from "@/game/world/types";
import { apart, shown } from "@/test/colours";
import { bounds, corners, facesOf, floating, holes, paintedIn, ready, triangles } from "@/test/models";
import { newShot, SHOT_DAMP } from "../peaks/shots";
import { GROUND, SKY, WATER } from "./palette";
import { flyShot, MIDDLE } from "./planeRide";
import { ARROW_COLOURS, ARROW_ENDS, arrowUp, buildArrow, buildRing, HOOP, hoopLight, HOOP_LIGHT, newPointer, pointTo, ringArrow, ringLit, ringPlace, ringPop } from "./rings";

const plain = buildRing(false);
const line = buildRing(true);
const both = [["a ring", plain, HOOP.stripes], ["the ring over the line", line, HOOP.checks]] as const;
const off = (p: THREE.Vector3) => Math.hypot(p.x, p.y);

describe("a ring of the Ring Race", () => {
  it("leaves free all the room that counts as flown through, with nothing hanging into it", () => {
    for (const [what, geometry] of both) {
      ready(geometry);
      expect(Math.min(...corners(geometry).map(off)), what).toBeGreaterThan(RING_REACH - 0.02);
      expect(Math.min(...corners(geometry).map(off)), what).toBeLessThan(RING_REACH + 0.12);
      // It is a hoop to fly through, and no pipe.
      const { min, max } = bounds(corners(geometry));
      expect(max.z - min.z, what).toBeLessThan(2.4);
    }
  });

  it("is a hoop all the way round, in stripes that take turns, and in checks over the line", () => {
    for (const [what, geometry, colours] of both) {
      // What whoever flies up to it sees of it: the half towards the middle, and the half outside that.
      const [inner, outer] = [false, true].map((outside) => {
        const towards = facesOf(geometry).filter((face) => face.looks.z < -0.2 && off(face.middle) < RING_REACH + HOOP.thick * 2.1 && off(face.middle) > RING_REACH + HOOP.thick === outside);
        return Array.from({ length: 144 }, (_, i) => {
          const angle = ((i + 0.5) / 144) * TAU;
          const [nearest] = towards.map((face) => ({ face, away: Math.abs(angleDelta(Math.atan2(face.middle.y, face.middle.x), angle)) })).sort((a, b) => a.away - b.away);
          expect(nearest.away, `${what} at ${angle.toFixed(2)}`).toBeLessThan(0.1);
          return colours.findIndex((hex) => nearest.face.is(hex));
        });
      });
      const changes = (row: number[]) => row.filter((colour, i) => colour !== row[(i + 143) % 144]).length;
      expect([Math.min(...inner), Math.min(...outer)], what).toEqual([0, 0]);
      expect([changes(inner), changes(outer)], what).toEqual([HOOP.many, HOOP.many]);
      const same = inner.filter((colour, i) => colour === outer[i]).length;
      if (geometry === plain) expect(same, what).toBe(144);
      else expect(same, what).toBeLessThan(8);
      // Thick enough to be seen a whole ring ahead on a small phone: two rows of dots at least.
      expect(HOOP.thick * 2 * (360 / (2 * 56 * Math.tan((viewAngle(1.78) * Math.PI) / 360))), what).toBeGreaterThan(2);
    }
  });

  it("takes the gold on its light stripes alone, so that it stays striped when it is lit", () => {
    for (const [what, geometry, [dark, light]] of both) {
      const { color, traits } = geometry.attributes;
      const at = (hex: string) => {
        const { r, g, b } = new THREE.Color(hex);
        return Array.from({ length: color.count }, (_, i) => i).filter((i) => Math.hypot(color.getX(i) - r, color.getY(i) - g, color.getZ(i) - b) < 0.005);
      };
      expect(at(light).length, what).toBeGreaterThan(500);
      expect(at(dark).length, what).toBeGreaterThan(500);
      expect(at(light).every((i) => traits.getX(i) === 1), what).toBe(true);
      expect(at(dark).every((i) => traits.getX(i) === 0), what).toBe(true);
    }
  });

  it("hangs from three balloons, each by a string", () => {
    for (const [what, geometry] of both) {
      const low = bounds(corners(geometry)).min.y;
      expect(floating(geometry, () => low), what).toEqual([]);
      for (const hex of HOOP.balloons) {
        const balloon = bounds(paintedIn(geometry, hex));
        expect(balloon.min.y, what).toBeGreaterThan(RING_REACH + 0.5);
        expect(balloon.max.y - balloon.min.y, what).toBeGreaterThan(1.4);
      }
    }
  });

  it("is closed all round and costs little", () => {
    for (const [what, geometry] of both) {
      expect(holes(geometry, 700), what).toEqual([]);
      expect(triangles(geometry), what).toBeLessThan(1050);
    }
  });

  it("shows up against the sky, the sea and the grass, by one of its two colours at least", () => {
    for (const [what, , colours] of both) {
      for (const behind of [shown(SKY.middle), shown(SKY.horizon), new THREE.Color(WATER.deep), new THREE.Color(GROUND.grass)]) {
        expect(Math.max(...colours.map((hex) => apart(hex, behind))), what).toBeGreaterThan(0.2);
      }
      expect(apart(colours[0], colours[1]), what).toBeGreaterThan(0.25);
    }
  });
});

describe("where a ring hangs", () => {
  it("is right round where her middle goes through, across the way, and it sways a little on its balloons", () => {
    const highs: number[] = [];
    for (const ring of RINGS.flat()) {
      for (const now of [0, 0.7, 1.9, 3.3]) {
        const place = ringPlace(ring, 2, now, 0, new THREE.Matrix4());
        const middle = new THREE.Vector3().setFromMatrixPosition(place);
        expect(Math.hypot(middle.x - ring.x, middle.z - ring.z)).toBeLessThan(1e-9);
        expect(Math.abs(middle.y - ring.y - MIDDLE)).toBeLessThan(0.16);
        highs.push(middle.y - ring.y);
        const through = new THREE.Vector3(0, 0, 1).transformDirection(place);
        expect(through.x * ring.dirX + through.z * ring.dirZ).toBeCloseTo(1, 9);
        expect(new THREE.Vector3().setFromMatrixScale(place).x).toBeCloseTo(1, 9);
      }
    }
    expect(Math.max(...highs) - Math.min(...highs)).toBeGreaterThan(0.1);
    // Not all of them at once.
    const [a, b] = [0, 1].map((i) => new THREE.Vector3().setFromMatrixPosition(ringPlace(RINGS[0][0], i, 1, 0, new THREE.Matrix4())).y);
    expect(Math.abs(a - b)).toBeGreaterThan(0.02);
  });

  it("hangs quite still for whoever wants less motion", () => {
    const at = (now: number) => ringPlace(RINGS[0][3], 3, now, 0, new THREE.Matrix4(), true).elements;
    expect(at(1.7)).toEqual(at(0.2));
  });

  it("springs open as she flies through, and is itself again before long", () => {
    expect(ringPop(0)).toBe(0);
    const all = Array.from({ length: 90 }, (_, i) => ringPop(i / 60));
    expect(Math.max(...all)).toBeGreaterThan(0.06);
    expect(Math.max(...all)).toBeLessThan(0.25);
    expect(Math.min(...all)).toBeGreaterThanOrEqual(0);
    expect(ringPop(0.9)).toBeLessThan(0.002);
    expect(ringPop(30)).toBe(0);
    all.forEach((pop, i) => i > 0 && expect(Math.abs(pop - all[i - 1])).toBeLessThan(0.05));
    const popped = ringPlace(RINGS[0][3], 3, 1, 0.1, new THREE.Matrix4());
    expect(new THREE.Vector3().setFromMatrixScale(popped).x).toBeCloseTo(1.1, 9);
  });
});

describe("the light on the rings", () => {
  const race = (over: Partial<RingRaceState>): RingRaceState => ({ ...startRingRace(1, 5, 0), phase: "race", ...over });

  it("is on the ring that comes next, much less on the one after it, and on no other", () => {
    for (const next of [0, 3, 6, 7, 8, 12]) {
      const lit = RINGS[0].map((_, i) => ringLit(race({ next }), i));
      expect(lit[next % 8], `${next}`).toBe(1);
      expect(lit[(next + 1) % 8], `${next}`).toBeGreaterThan(0.2);
      expect(lit[(next + 1) % 8], `${next}`).toBeLessThan(0.5);
      expect(lit.filter((l) => l > 0), `${next}`).toHaveLength(2);
    }
  });

  it("is on the last one alone when there is none after it, and on none once all are behind him", () => {
    expect(RINGS[0].map((_, i) => ringLit(race({ next: 15 }), i)).filter((l) => l > 0)).toEqual([1]);
    expect(RINGS[0].map((_, i) => ringLit(race({ next: 16 }), i)).filter((l) => l > 0)).toEqual([]);
    expect(RINGS[0].map((_, i) => ringLit(race({ next: 9, phase: "finish" }), i)).filter((l) => l > 0)).toEqual([]);
  });

  it("lies round the hoop, runs out softly, and leaves what is in the middle to be seen", () => {
    const at = (far: number) => hoopLight(far / HOOP_LIGHT, 0);
    expect(at(RING_REACH + HOOP.thick)).toBeGreaterThan(0.9);
    expect(at(0)).toBeLessThan(0.12);
    expect(at(RING_REACH * 0.6)).toBeLessThan(0.2);
    expect(at(HOOP_LIGHT * 0.995)).toBeLessThan(0.02);
    expect(hoopLight(0.999, 0.999)).toBeLessThan(0.01);
    for (let a = 0; a < 6; a++) expect(hoopLight((Math.sin(a) * 4) / HOOP_LIGHT, (Math.cos(a) * 4) / HOOP_LIGHT)).toBeCloseTo(at(4), 6);
    for (let r = 0; r < HOOP_LIGHT; r += 0.05) expect(Math.abs(at(r + 0.05) - at(r))).toBeLessThan(0.16);
  });
});

describe("the arrow to the next ring", () => {
  const flying = (yaw: number): Plane => asPlane({ x: 30, y: 12, z: -8, yaw, speed: 14, steer: 0, lift: 0, airborne: true, leftX: 0, leftZ: 0, held: 0, touching: false });
  const { tail, tip } = ARROW_ENDS;
  const ends = (matrix: THREE.Matrix4) => [tail, tip].map((z) => new THREE.Vector3(0, 0, z).applyMatrix4(matrix));
  const ways = (heading: number) =>
    [-3, -2, -1, -0.4, 0, 0.4, 1, 2, 3].flatMap((turn) => [-9, -3, 0, 3, 9].map((up) => ({ turn, up, to: { x: 30 + Math.sin(heading + turn) * 30, y: 12 + up, z: -8 + Math.cos(heading + turn) * 30 } })));
  /** Where it is once it has come round to where it belongs. */
  const arrow = (plane: Plane, to: Point3, heading: number, now = 0.4, calm = false) => ringArrow(pointTo(newPointer(), plane, to, heading, 0, true), plane, heading, now, calm, new THREE.Matrix4());

  it("is an arrow: pointed in front, broad behind its point, slim at its tail, in gold with a dark rim, and as good from both sides", () => {
    const geometry = buildArrow();
    ready(geometry);
    const points = corners(geometry);
    const { min, max } = bounds(points);
    expect([min.z, max.z]).toEqual([expect.closeTo(tail, 1), expect.closeTo(tip, 1)]);
    const wide = (from: number, to: number) => Math.max(...points.filter((p) => p.z >= from && p.z <= to).map((p) => Math.abs(p.x)));
    expect(wide(max.z - 0.05, max.z)).toBeLessThan(0.1);
    expect(wide(min.z, min.z + 0.1)).toBeLessThan(wide(-0.3, 0.4) * 0.6);
    expect(max.y).toBeCloseTo(-min.y, 6);
    for (const looks of [1, -1]) {
      const from = facesOf(geometry).filter((face) => face.looks.y * looks > 0.9);
      for (const hex of [ARROW_COLOURS.face, ARROW_COLOURS.rim]) expect(from.some((face) => face.is(hex))).toBe(true);
    }
    expect(apart(ARROW_COLOURS.face, ARROW_COLOURS.rim)).toBeGreaterThan(0.4);
    expect(holes(geometry, 200)).toEqual([]);
    expect(triangles(geometry)).toBeLessThan(80);
  });

  it("points to it, but further to the side and further up or down than it is, so that it can be told, and to her side for what is behind her", () => {
    for (const heading of [0, 1.3, -2.2]) {
      const plane = flying(heading);
      for (const { turn, up, to } of ways(heading)) {
        const [from, there] = ends(arrow(plane, to, heading));
        const what = `heading ${heading}, ${turn} to the left, ${up} up`;
        const way = angleDelta(heading, Math.atan2(there.x - from.x, there.z - from.z));
        const rise = Math.atan2(there.y - from.y, Math.hypot(there.x - from.x, there.z - from.z));
        if (turn === 0) expect(way, what).toBeCloseTo(0, 6);
        else {
          expect(Math.sign(way), what).toBe(Math.sign(turn));
          // For a quarter of a turn, or for half of one, it points right to the side.
          expect(Math.abs(way), what).toBeGreaterThan(Math.min(1.4, Math.abs(turn) * 1.4));
          expect(Math.abs(way), what).toBeLessThan(1.8);
        }
        if (up !== 0) expect(rise * Math.sign(up), what).toBeGreaterThan(0.5);
        // Straight on it is tipped up a little, for whoever looks from behind; to the side it is level.
        else if (turn === 0) expect(rise, what).toBeCloseTo(0.6, 1);
        else expect(rise, what).toBeLessThan(Math.abs(turn) < 0.6 ? 0.2 : 1e-9);
        if (up === 0) expect(rise, what).toBeGreaterThanOrEqual(0);
      }
    }
  });

  it("floats beside her on the side she has to turn to, and to her right with nothing to turn for, higher for up and lower for down, clear of her wings and of his ears", () => {
    const heading = 0.7;
    const plane = flying(heading);
    for (const { turn, up, to } of ways(heading)) {
      const [from, there] = ends(arrow(plane, to, heading, 1.1));
      const what = `${turn} to the left, ${up} up`;
      const middle = from.clone().lerp(there, 0.5);
      const left = (middle.x - plane.x) * Math.cos(heading) - (middle.z - plane.z) * Math.sin(heading);
      expect(Math.sign(left), what).toBe(turn > 0 ? 1 : -1);
      if (up !== 0 || turn === 0) expect(Math.sign(middle.y - plane.y - MIDDLE), what).toBe(up < 0 ? -1 : 1);
      if (Math.abs(turn) >= 1 && up === 0) expect(Math.abs(left), what).toBeGreaterThan(2 * Math.abs(middle.y - plane.y - MIDDLE));
      // His ears are half a metre to either side of the middle.
      expect(Math.abs(left), what).toBeGreaterThan(turn === 0.4 ? 0.75 : 1);
      expect(middle.distanceTo(new THREE.Vector3(plane.x, plane.y + MIDDLE, plane.z)), what).toBeGreaterThan(up < 0 ? 1.5 : 1.95);
    }
  });

  it("shows whoever flies behind her its broad side, and is on the screen of every shape, between what is written above and the buttons below", () => {
    const heading = 0.7;
    const plane = flying(heading);
    for (const [wide, high] of [[1280, 720], [844, 390], [640, 360], [360, 640]]) {
      const shot = flyShot(plane, heading, wide / high, newShot());
      const camera = new THREE.PerspectiveCamera(viewAngle(wide / high), wide / high, 0.1, 400);
      // The camera glides after her, and is this far behind where it is to be.
      const [eye, look] = [SHOT_DAMP.position, SHOT_DAMP.look].map((soon) => PLANE.cruise / soon);
      camera.position.set(shot.x - Math.sin(heading) * eye, shot.y, shot.z - Math.cos(heading) * eye);
      camera.lookAt(shot.lookX - Math.sin(heading) * look, shot.lookY, shot.lookZ - Math.cos(heading) * look);
      camera.updateMatrixWorld();
      for (const { turn, up, to } of ways(heading)) {
        const matrix = arrow(plane, to, heading);
        const what = `${wide} by ${high}: ${turn} to the left, ${up} up`;
        const seen = camera.position.clone().sub(new THREE.Vector3().setFromMatrixPosition(matrix)).normalize();
        expect(new THREE.Vector3(0, 1, 0).transformDirection(matrix).dot(seen), what).toBeGreaterThan(0.6);
        // It is turned, and not pulled out of shape.
        const [across, face, along] = [0, 1, 2].map((column) => new THREE.Vector3().setFromMatrixColumn(matrix, column));
        for (const skew of [across.dot(face), face.dot(along), along.dot(across), across.length() - 1, face.length() - 1, along.length() - 1]) expect(Math.abs(skew), what).toBeLessThan(1e-6);
        for (const p of ends(matrix)) {
          const at = p.project(camera);
          expect(Math.abs(at.x), what).toBeLessThan(0.92);
          expect(at.y, what).toBeLessThan(0.45);
          expect(at.y, what).toBeGreaterThan(-0.8);
        }
        // The line that is said lies over the picture down to here on the smallest phone: at least half of the arrow is under it.
        if (high === 360) expect(new THREE.Vector3().setFromMatrixPosition(matrix).project(camera).y, what).toBeLessThan(0.24);
      }
    }
  });

  it("goes round to another side and turns to another way softly, the same at every rate of frames, and by the short way", () => {
    const plane = flying(0);
    const [left, right] = [-1, 1].map((side) => ({ x: 30 - side * 30, y: 12, z: -7 }));
    const swung = (rate: number, seconds: number) => {
      const pointer = pointTo(newPointer(), plane, left, 0, 0, true);
      for (let i = 0; i < seconds * rate; i++) pointTo(pointer, plane, right, 0, 1 / rate, false);
      return pointer;
    };
    const [from, half, there] = [pointTo(newPointer(), plane, left, 0, 0, true), swung(60, 0.2), swung(60, 3)];
    const goal = pointTo(newPointer(), plane, right, 0, 0, true);
    for (const key of ["around", "turn"] as const) {
      expect(Math.abs(angleDelta(half[key], from[key])), key).toBeGreaterThan(0.2);
      expect(Math.abs(angleDelta(half[key], goal[key])), key).toBeGreaterThan(0.2);
      expect(Math.abs(angleDelta(there[key], goal[key])), key).toBeLessThan(0.01);
      expect(Math.abs(angleDelta(swung(30, 0.2)[key], half[key])), key).toBeLessThan(0.02);
    }
    // Over her head, and not through under her.
    expect(half.around).toBeGreaterThan(0);
    expect(half.around).toBeLessThan(Math.PI);
  });

  it("beckons softly, and not at all for whoever wants less motion", () => {
    const plane = flying(0);
    const spread = (calm: boolean) => {
      const outs = Array.from({ length: 60 }, (_, i) => new THREE.Vector3().setFromMatrixPosition(arrow(plane, { x: 60, y: 12, z: -8 }, 0, i / 10, calm)).x);
      return Math.max(...outs) - Math.min(...outs);
    };
    expect(spread(false)).toBeGreaterThan(0.12);
    expect(spread(false)).toBeLessThan(0.7);
    expect(spread(true)).toBe(0);
  });

  it("is there while the way back is shown, and while the rings are called and she has to turn or climb for the next", () => {
    const race = (over: Partial<RingRaceState>): RingRaceState => ({ ...startRingRace(2, 5, 0), phase: "race", next: 4, progress: RINGS[1][4].along - 20, calling: false, astray: false, ...over });
    const ring = RINGS[1][4];
    const before = (up: number, yaw: number) => asPlane({ x: ring.x - ring.dirX * 20, y: ring.y + up, z: ring.z - ring.dirZ * 20, yaw: Math.atan2(ring.dirX, ring.dirZ) + yaw, speed: 14, steer: 0, lift: 0, airborne: true, leftX: 0, leftZ: 0, held: 0, touching: false });
    expect(arrowUp(race({ plane: before(0, 0), astray: true }))).toBe(true);
    expect(arrowUp(race({ plane: before(-5, 0), calling: true }))).toBe(true);
    expect(arrowUp(race({ plane: before(0, 0), calling: true }))).toBe(false);
    expect(arrowUp(race({ plane: before(-5, 0) }))).toBe(false);
    // Whoever strays after the very last ring is shown the way too: the line is what he has to come back to.
    const last = RINGS[1].length * RING_RACE.laps[1];
    expect(arrowUp(race({ plane: before(0, 0), astray: true, next: last }))).toBe(true);
    expect(arrowUp(race({ plane: before(0, 0), next: last }))).toBe(false);
    for (const phase of ["ready", "finish", "done"] as const) expect(arrowUp(race({ plane: before(-5, 0), calling: true, astray: true, phase })), phase).toBe(false);
  });
});
