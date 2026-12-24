import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { BIG_FAN, CLOUDS, CUSHIONS, FAN_GRILLE, WINDSOCK } from "@/game/world/airfield/layout";
import { apart } from "@/test/colours";
import { bounds, corners, facesOf, holes, lookingDownOn, out, paintedIn, reads, ready, rightOf, triangles } from "@/test/models";
import { buildBlades, buildCushion, buildFanFrame, buildPerch, buildPerches, buildPetal, buildPole, buildSock, buildStroke, FAN, FLAG, GUST_BOUNDS, SOCK_AT, sockAt, WIND, windAt } from "./wind";
import { BUTTERCUP, PAINT, SKY } from "./palette";

const { PI, hypot, max, min } = Math;
const TIMES = Array.from({ length: 200 }, (_, i) => i * 0.173);

describe("the Big Fan", () => {
  const frame = buildFanFrame();
  const blades = buildBlades();

  it("lies in the grass in a red and cream frame, under a grille that Milo stands on", () => {
    ready(frame);
    expect(triangles(frame)).toBeLessThan(640);
    expect(holes(frame, 500)).toEqual([]);
    const points = corners(frame);
    expect(max(...points.map(out))).toBeLessThan(FAN_GRILLE.radius + 0.03);
    expect(max(...points.map(out))).toBeGreaterThan(FAN_GRILLE.radius - 0.03);
    const step = FAN_GRILLE.top - BIG_FAN.y;
    expect(bounds(points).max.y).toBeLessThan(step + 0.03);
    expect(bounds(points).max.y).toBeGreaterThan(step - 0.02);
    expect(bounds(points).min.y).toBeLessThan(-0.1);
    // Round the wind the frame changes its colour again and again.
    const down = lookingDownOn(facesOf(frame));
    const rim = Array.from({ length: 72 }, (_, i) => `#${down(Math.sin(((i + 0.3) / 72) * PI * 2) * 2.6, Math.cos(((i + 0.3) / 72) * PI * 2) * 2.6)!.colour.getHexString()}`);
    expect(new Set(rim)).toEqual(new Set([PAINT.red, PAINT.cream]));
    expect(rim.filter((colour, i) => colour !== rim[(i + 1) % rim.length]).length).toBeGreaterThanOrEqual(12);
  });

  it("has a grille with gaps no wider than his feet can stand over", () => {
    const down = lookingDownOn(facesOf(frame));
    const step = FAN_GRILLE.top - BIG_FAN.y;
    const bar = (x: number, z: number) => (down(x, z)?.corners[0].y ?? -1) > step - 0.06;
    for (let x = -2.2; x <= 2.2; x += 0.31) {
      for (let z = -2.2; z <= 2.2; z += 0.31) {
        if (hypot(x, z) > 2.2) continue;
        let near = false;
        for (let k = 0; k < 24 && !near; k++) for (let far = 0; far <= 0.36 && !near; far += 0.03) near = bar(x + Math.sin((k / 24) * PI * 2) * far, z + Math.cos((k / 24) * PI * 2) * far);
        expect(near, `${x.toFixed(2)} ${z.toFixed(2)}`).toBe(true);
      }
    }
  });

  it("turns its pale blades in the room between the dark bottom and the grille, and touches neither", () => {
    ready(blades);
    expect(triangles(blades)).toBeLessThan(160);
    const { min: low, max: high } = bounds(corners(blades));
    const step = FAN_GRILLE.top - BIG_FAN.y;
    // Under the bars, which are as thick as two fingers, and over the bottom.
    expect(high.y).toBeLessThan(step - 0.03);
    expect(low.y).toBeGreaterThan(0.02);
    expect(max(...corners(blades).map(out))).toBeLessThan(BIG_FAN.radius - 0.05);
    expect(max(...corners(blades).map(out))).toBeGreaterThan(BIG_FAN.radius * 0.85);
    const down = lookingDownOn(facesOf(blades));
    const pit = lookingDownOn(facesOf(frame))(1.31, 0.42)!;
    expect(apart(PAINT.cream, `#${pit.colour.getHexString()}`)).toBeGreaterThan(0.4);
    // The same all the way round, blade after blade, with as much gap as blade between them.
    const covered = Array.from({ length: 360 }, (_, i) => down(Math.sin((i / 180) * PI) * 1.5, Math.cos((i / 180) * PI) * 1.5) !== null);
    const share = covered.filter(Boolean).length / 360;
    expect(share).toBeGreaterThan(0.35);
    expect(share).toBeLessThan(0.75);
    expect(covered.filter((here, i) => here && !covered[(i + 1) % 360]).length).toBe(FAN.blades);
    // Nothing may flash: fewer than three blades go past any place in a second.
    expect((FAN.blades * FAN.turning) / (2 * PI)).toBeLessThan(2.5);
    expect((FAN.blades * FAN.turning) / (2 * PI)).toBeGreaterThan(1);
  });
});

describe("the wind over the fan", () => {
  it("can be seen all the way up to where it lets go, and only where it blows", () => {
    for (const time of TIMES) {
      const seen = Array.from({ length: WIND.strokes + WIND.petals }, (_, i) => windAt(i, time));
      for (const one of seen) {
        expect(hypot(one.x, one.z)).toBeLessThan(BIG_FAN.radius);
        expect(one.y).toBeGreaterThan(0);
        expect(one.y).toBeLessThan(BIG_FAN.top - BIG_FAN.y);
        expect(one.size).toBeGreaterThanOrEqual(0);
        expect(one.size).toBeLessThanOrEqual(1);
        // None of it, a stroke's whole length included, is ever outside of what is looked for in the picture.
        for (const end of [-0.9, 0.9]) expect(GUST_BOUNDS.containsPoint(new THREE.Vector3(BIG_FAN.x + one.x, BIG_FAN.y + one.y + end, BIG_FAN.z + one.z))).toBe(true);
      }
      // There is always something to see at every height.
      const heights = seen.filter((one) => one.size > 0.5).map((one) => one.y).sort((a, b) => a - b);
      const top = BIG_FAN.top - BIG_FAN.y;
      expect(heights[0]).toBeLessThan(top * 0.2);
      expect(heights[heights.length - 1]).toBeGreaterThan(top * 0.8);
      for (let k = 1; k < heights.length; k++) expect(heights[k] - heights[k - 1]).toBeLessThan(top * 0.16);
    }
  });

  it("goes up smoothly, and what reaches the top is gone before it begins again at the bottom", () => {
    const dt = 1 / 60;
    for (let i = 0; i < WIND.strokes + WIND.petals; i++) {
      for (let time = 0; time < 14; time += dt) {
        const [a, b] = [windAt(i, time), windAt(i, time + dt)];
        if (b.y < a.y) {
          expect(a.size).toBeLessThan(0.08);
          expect(b.size).toBeLessThan(0.08);
        } else {
          expect((b.y - a.y) / dt).toBeCloseTo(WIND.rising, 3);
          expect(hypot(b.x - a.x, b.z - a.z) / dt).toBeLessThan(2.2);
          expect(Math.abs(b.size - a.size)).toBeLessThan(0.08);
        }
      }
    }
  });

  it("is drawn as slim white strokes that stand up, and as petals", () => {
    const [stroke, petal] = [buildStroke(), buildPetal()];
    for (const shape of [stroke, petal]) {
      ready(shape);
      expect(triangles(shape)).toBeLessThan(24);
    }
    const { min: low, max: high } = bounds(corners(stroke));
    expect(high.y - low.y).toBeGreaterThan(1.2);
    expect(max(high.x - low.x, high.z - low.z)).toBeLessThan(0.6);
    expect(max(...corners(petal).map((p) => p.length()))).toBeLessThan(0.3);
    // The petals take a colour each.
    expect(Array.from(petal.attributes.traits.array).filter((_, i) => i % 2 === 0).every((tint) => tint === 1)).toBe(true);
  });
});

describe("the three clouds", () => {
  it.each(CLOUDS.map((cloud, i) => [i + 1, cloud] as const))("number %i is flat on top exactly as far as it holds Milo, soft and round everywhere else, and wears its number", (n, cloud) => {
    const perch = buildPerch(n);
    ready(perch);
    expect(triangles(perch)).toBeLessThan(1800);
    expect(holes(perch, 400)).toEqual([]);
    const down = lookingDownOn(facesOf(perch));
    const height = (x: number, z: number) => {
      const face = down(x, z)!;
      const [a] = face.corners;
      return a.y - ((x - a.x) * face.looks.x + (z - a.z) * face.looks.z) / face.looks.y;
    };
    for (let k = 0; k < 48; k++) {
      const angle = ((k + 0.21) / 48) * PI * 2;
      const at = (far: number) => height(Math.sin(angle) * far, Math.cos(angle) * far);
      for (const far of [0.2, 0.9, 1.6]) expect(Math.abs(at(far)), `${k} ${far}`).toBeLessThan(0.01);
      // Its rim is a little higher, never so high that it hides his feet, and falls away where it stops holding him.
      for (const far of [2.2, 2.7, 3.05]) {
        expect(at(far), `${k} ${far}`).toBeGreaterThan(-0.12);
        expect(at(far), `${k} ${far}`).toBeLessThan(0.2);
      }
      const beyond = down(Math.sin(angle) * (cloud.radius + 0.42), Math.cos(angle) * (cloud.radius + 0.42));
      if (beyond && !paintedIn(perch, PAINT.red).some((p) => hypot(p.x - Math.sin(angle) * 3.6, p.z - Math.cos(angle) * 3.6) < 1)) expect(beyond.corners[0].y).toBeLessThan(0);
    }
    const flag = paintedIn(perch, PAINT.red);
    const ink = paintedIn(perch, PAINT.white).filter((p) => p.y > 0.9);
    // It can be read from the wind, and just as well from behind.
    for (const facing of [1, -1]) {
      const side = ink.filter((p) => Math.sign(p.z - bounds(flag).min.z - (bounds(flag).max.z - bounds(flag).min.z) / 2) === facing);
      expect(reads(side, new THREE.Vector3(facing, 0, 0), new THREE.Vector3(0, 1, 0), String(n), FLAG.writing), `${facing}`).toBe(true);
    }
    expect(apart(PAINT.red, PAINT.white)).toBeGreaterThan(0.25);
    expect(apart(PAINT.red, SKY.middle)).toBeGreaterThan(0.2);
  });

  it("hang where the map has them, each with its flag on the side away from the wind and its number towards it", () => {
    const perches = buildPerches();
    const points = corners(perches);
    const flags = paintedIn(perches, PAINT.red);
    for (const cloud of CLOUDS) {
      const mine = points.filter((p) => hypot(p.x - cloud.x, p.z - cloud.z) < 4.5 && Math.abs(p.y - cloud.y) < 3);
      expect(max(...mine.map((p) => hypot(p.x - cloud.x, p.z - cloud.z)))).toBeGreaterThan(cloud.radius);
      expect(min(...mine.map((p) => hypot(p.x - BIG_FAN.x, p.z - BIG_FAN.z)))).toBeGreaterThan(BIG_FAN.radius);
      const flag = flags.filter((p) => mine.some((q) => q.distanceTo(p) < 1e-6));
      const middle = bounds(flag).min.add(bounds(flag).max).multiplyScalar(0.5);
      const [ax, az] = [cloud.x - BIG_FAN.x, cloud.z - BIG_FAN.z];
      const [bx, bz] = [middle.x - cloud.x, middle.z - cloud.z];
      expect(ax * bx + az * bz).toBeGreaterThan(0.93 * hypot(ax, az) * hypot(bx, bz));
      expect(hypot(bx, bz)).toBeGreaterThan(cloud.radius - 0.1);
      // Its own number: the lowest is the first.
      const facing = new THREE.Vector3(-ax, 0, -az).normalize();
      const ink = paintedIn(perches, PAINT.white).filter((p) => p.distanceTo(middle) < 1 && p.clone().sub(middle).dot(facing) > 0);
      expect(reads(ink, rightOf(facing), new THREE.Vector3(0, 1, 0), String([...CLOUDS].sort((a, b) => a.y - b.y).indexOf(cloud) + 1), FLAG.writing)).toBe(true);
    }
  });
});

describe("the windsock", () => {
  it("hangs from the top of a pole as high as the map says, striped in red and white, open at both ends", () => {
    const [pole, sock] = [buildPole(), buildSock()];
    for (const shape of [pole, sock]) ready(shape);
    expect(triangles(pole) + triangles(sock)).toBeLessThan(420);
    const high = bounds(corners(pole)).max.y;
    expect(high).toBeGreaterThan(WINDSOCK.height - 0.02);
    expect(high).toBeLessThan(WINDSOCK.height + 0.25);
    expect(max(...corners(pole).filter((p) => p.y > 0.4 && p.y < 4).map(out))).toBeLessThan(WINDSOCK.radius + 0.02);
    // Its mouth is held at the top of the pole, no higher than the pole goes.
    expect(SOCK_AT[0]).toBe(0);
    expect(SOCK_AT[2]).toBe(0);
    const mouth = bounds(corners(sock).filter((p) => p.z < 0.05));
    expect(SOCK_AT[1] + mouth.max.y).toBeLessThan(high);
    expect(SOCK_AT[1] + mouth.max.y).toBeGreaterThan(high - 0.4);
    // The sock blows out along +z, wide at its mouth and narrow at its tail.
    const { min: low, max: far } = bounds(corners(sock));
    expect(far.z).toBeGreaterThan(2.2);
    expect(far.z).toBeLessThan(3);
    expect(low.z).toBeGreaterThan(-0.1);
    const wide = (from: number, to: number) => max(...corners(sock).filter((p) => p.z >= from && p.z <= to).map((p) => Math.abs(p.x)));
    expect(wide(0, 0.4)).toBeGreaterThan(wide(2.1, 3) * 1.4);
    // Five bands, red and white in turn, seen from the side.
    const mesh = new THREE.Mesh(sock, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
    const faces = facesOf(sock);
    const bands: string[] = [];
    for (let z = 0.06; z < far.z - 0.03; z += 0.04) {
      const middle = corners(sock).filter((p) => Math.abs(p.z - z) < 0.45);
      const hit = new THREE.Raycaster(new THREE.Vector3(4, bounds(middle).min.y / 2 + bounds(middle).max.y / 2, z), new THREE.Vector3(-1, 0, 0)).intersectObject(mesh)[0];
      const colour = `#${faces[hit.faceIndex!].colour.getHexString()}`;
      if (bands[bands.length - 1] !== colour) bands.push(colour);
    }
    expect(bands).toEqual([PAINT.red, PAINT.white, PAINT.red, PAINT.white, PAINT.red]);
    // One can look into it, from the front and from behind, and sees cloth.
    expect(holes(sock, 400)).toEqual([]);
    for (const [y, z] of [[0.3, -3], [-0.5, 6]]) {
      const [hit] = new THREE.Raycaster(new THREE.Vector3(0.04, y, z), new THREE.Vector3(0, 0, -Math.sign(z))).intersectObject(mesh);
      expect(hit.point.z).toBeGreaterThan(0.3);
      expect(hit.point.z).toBeLessThan(2.4);
      expect([PAINT.redDeep, PAINT.creamDeep]).toContain(`#${faces[hit.faceIndex!].colour.getHexString()}`);
    }
  });

  it("swings to and fro in the breeze, slowly and never far", () => {
    const dt = 1 / 60;
    const yaws = Array.from({ length: 6000 }, (_, i) => sockAt(i * dt));
    for (let i = 1; i < yaws.length; i++) {
      expect(Math.abs(yaws[i].yaw - yaws[i - 1].yaw) / dt).toBeLessThan(0.5);
      expect(Math.abs(yaws[i].droop - yaws[i - 1].droop) / dt).toBeLessThan(0.4);
      expect(yaws[i].droop).toBeGreaterThan(0.02);
      expect(yaws[i].droop).toBeLessThan(0.45);
    }
    const swing = max(...yaws.map((pose) => pose.yaw)) - min(...yaws.map((pose) => pose.yaw));
    expect(swing).toBeGreaterThan(0.3);
    expect(swing).toBeLessThan(0.9);
  });
});

it("makes the landing cushion as wide and as high as the map says, with a target on it in rings", () => {
  const [spec] = CUSHIONS;
  const cushion = buildCushion(spec);
  ready(cushion);
  expect(triangles(cushion)).toBeLessThan(700);
  expect(holes(cushion, 400)).toEqual([]);
  const points = corners(cushion);
  expect(max(...points.map(out))).toBeLessThan(spec.capRadius + 0.06);
  expect(max(...points.map(out))).toBeGreaterThan(spec.capRadius - 0.03);
  expect(bounds(points).max.y).toBeLessThan(spec.capHeight + 0.03);
  expect(bounds(points).min.y).toBeLessThan(0);
  const down = lookingDownOn(facesOf(cushion));
  const rings: string[] = [];
  for (let far = 0.05; far < spec.capRadius - 0.2; far += 0.05) {
    const face = down(far, 0.013)!;
    expect(face.corners[0].y).toBeGreaterThan(spec.capHeight - 0.14);
    const colour = `#${face.colour.getHexString()}`;
    if (rings[rings.length - 1] !== colour) rings.push(colour);
  }
  expect(rings).toEqual([PAINT.white, PAINT.red, PAINT.white, PAINT.red]);
  // Nothing here is as yellow as Buttercup.
  for (const shape of [cushion, buildFanFrame(), buildSock(), buildPole(), buildPerch(1)]) for (const face of facesOf(shape)) expect(apart(`#${face.colour.getHexString()}`, BUTTERCUP)).toBeGreaterThan(0.08);
});
