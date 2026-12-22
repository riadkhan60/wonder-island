import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { cabinAt, rideDuration, startCableRide } from "@/game/logic/cableRide";
import { CABIN_HANGER, CABIN_PATH, DOCK_FLOOR } from "@/game/world/peaks/courses";
import { CABLE_STATIONS, CABLE_TOWERS } from "@/game/world/peaks/layout";
import { terrainHeight } from "@/game/world/peaks/terrain";
import { getScenery, TREE_SIZE } from "@/game/world/peaks/scenery";
import type { Point3 } from "@/game/world/types";
import { buildRopes, cabinPose, cabinPoses, LINE_YAW, PATH_LENGTH, riderPose, ropeLine, STATION_RISE, STATION_YAW, TOWER_HEIGHTS, type RopeSide } from "./cable";
import { BULL_WHEEL, bullWheelHeight, CABIN_SIZE, CABLE_SPREAD, cabinTurn, ROPE_RADIUS } from "./models";

const SIDES: readonly RopeSide[] = [-1, 1];

/** A point in the frame of something standing at `at`, turned by `yaw`: x across it, z along it, y above its foot. */
function inFrame(p: Point3, at: Point3, yaw: number): Point3 {
  const dx = p.x - at.x;
  const dz = p.z - at.z;
  return { x: dx * Math.cos(yaw) - dz * Math.sin(yaw), y: p.y - at.y, z: dx * Math.sin(yaw) + dz * Math.cos(yaw) };
}

/** How far a point is from the nearest point of a line of straight pieces. */
function offLine(p: Point3, line: readonly Point3[]): number {
  let nearest = Infinity;
  for (let i = 1; i < line.length; i++) {
    const a = line[i - 1];
    const b = line[i];
    const ab = { x: b.x - a.x, y: b.y - a.y, z: b.z - a.z };
    const t = Math.min(1, Math.max(0, ((p.x - a.x) * ab.x + (p.y - a.y) * ab.y + (p.z - a.z) * ab.z) / (ab.x ** 2 + ab.y ** 2 + ab.z ** 2)));
    nearest = Math.min(nearest, Math.hypot(a.x + ab.x * t - p.x, a.y + ab.y * t - p.y, a.z + ab.z * t - p.z));
  }
  return nearest;
}

/** Whether two turns point the same way. */
const sameWay = (a: number, b: number) => Math.abs(Math.sin(a - b)) < 1e-6 && Math.cos(a - b) > 0;

const unit = (a: Point3, b: Point3) => {
  const length = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
  return { x: (b.x - a.x) / length, y: (b.y - a.y) / length, z: (b.z - a.z) / length };
};

/** How far along the line each tower stands, from the bottom station. */
const TOWER_DISTANCES = CABIN_PATH.slice(1, -1).map((_, i) =>
  CABIN_PATH.slice(1, i + 2).reduce((sum, b, j) => sum + Math.hypot(b.x - CABIN_PATH[j].x, b.y - CABIN_PATH[j].y, b.z - CABIN_PATH[j].z), 0),
);

describe("the cable car's ropes", () => {
  it("runs each rope through a dock of each station, as high as a docked cabin hangs from", () => {
    for (const side of SIDES) {
      const rope = ropeLine(side);
      const bottom = inFrame(rope[1], CABLE_STATIONS[0], STATION_YAW.bottom);
      expect(Math.abs(bottom.x - side * CABLE_SPREAD)).toBeLessThan(0.02);
      expect(Math.abs(bottom.z)).toBeLessThan(0.04);
      expect(bottom.y).toBeCloseTo(DOCK_FLOOR + CABIN_HANGER, 5);
      // The top station faces back down the line, so the rope on the same side is on its other hand.
      const top = inFrame(rope[4], CABLE_STATIONS[1], STATION_YAW.top);
      expect(Math.abs(top.x + side * CABLE_SPREAD)).toBeLessThan(0.02);
      expect(Math.abs(top.z)).toBeLessThan(0.04);
      expect(top.y).toBeCloseTo(DOCK_FLOOR + CABIN_HANGER, 5);
    }
  });

  it("rests each rope on a wheel of each tower", () => {
    for (const side of SIDES) {
      const rope = ropeLine(side);
      CABLE_TOWERS.forEach((tower, i) => {
        const p = inFrame(rope[i + 2], tower, LINE_YAW);
        expect(p.x).toBeCloseTo(side * CABLE_SPREAD, 5);
        expect(p.z).toBeCloseTo(0, 5);
        expect(p.y).toBeCloseTo(TOWER_HEIGHTS[i], 5);
      });
    }
  });

  it("turns each rope round the big wheel behind each station, running straight from it through the dock and on up the line", () => {
    for (const side of SIDES) {
      const rope = ropeLine(side);
      const bottom = inFrame(rope[0], CABLE_STATIONS[0], STATION_YAW.bottom);
      expect(Math.abs(bottom.x - side * CABLE_SPREAD)).toBeLessThan(0.02);
      expect(Math.abs(bottom.z - BULL_WHEEL.z)).toBeLessThan(0.04);
      expect(Math.abs(bottom.y - bullWheelHeight(STATION_RISE.bottom))).toBeLessThan(0.02);
      const top = inFrame(rope[5], CABLE_STATIONS[1], STATION_YAW.top);
      expect(Math.abs(top.x + side * CABLE_SPREAD)).toBeLessThan(0.02);
      expect(Math.abs(top.z - BULL_WHEEL.z)).toBeLessThan(0.04);
      expect(Math.abs(top.y - bullWheelHeight(STATION_RISE.top))).toBeLessThan(0.02);
      for (const [wheel, dock, next] of [
        [rope[0], rope[1], rope[2]],
        [rope[5], rope[4], rope[3]],
      ]) {
        const into = unit(wheel, dock);
        const on = unit(dock, next);
        expect(into.x * on.x + into.y * on.y + into.z * on.z).toBeGreaterThan(1 - 1e-9);
      }
    }
  });

  it("climbs out of each station as steeply as that station's wheel is set for", () => {
    const rope = ropeLine(1);
    const climb = (a: Point3, b: Point3) => (b.y - a.y) / Math.hypot(b.x - a.x, b.z - a.z);
    expect(climb(rope[1], rope[2])).toBeCloseTo(STATION_RISE.bottom, 9);
    expect(climb(rope[4], rope[3])).toBeCloseTo(STATION_RISE.top, 9);
  });
});

describe("the cable car's cabins", () => {
  it("keeps each cabin's grip on its own rope all the way along", () => {
    for (const side of SIDES) {
      const rope = ropeLine(side);
      for (let distance = 0; distance <= PATH_LENGTH; distance += 0.5) {
        const pose = cabinPose(side, distance);
        expect(pose.side).toBe(side);
        expect(offLine({ x: pose.x, y: pose.y + CABIN_HANGER, z: pose.z }, rope), `${distance} m along`).toBeLessThan(0.01);
      }
      const end = cabinPose(side, PATH_LENGTH);
      expect(offLine({ x: end.x, y: end.y + CABIN_HANGER, z: end.z }, rope)).toBeLessThan(0.01);
    }
  });

  it("turns each cabin's arm out away from the middle, and tips its grip to lie along the rope under it", () => {
    for (const side of SIDES) {
      for (let distance = 0.25; distance < PATH_LENGTH; distance += 0.5) {
        if (TOWER_DISTANCES.some((at) => Math.abs(at - distance) < 0.05)) continue;
        const here = cabinPose(side, distance);
        const ahead = cabinPose(side, distance + 0.02);
        const slope = (ahead.y - here.y) / Math.hypot(ahead.x - here.x, ahead.z - here.z);
        expect(sameWay(here.yaw, LINE_YAW + cabinTurn(side, slope).yaw)).toBe(true);
        expect(here.pitch).toBeCloseTo(cabinTurn(side, slope).pitch, 4);
      }
    }
  });

  it("keeps every corner of each cabin's floor off the ground, all the way along", () => {
    for (const side of SIDES) {
      for (let distance = 0; distance <= PATH_LENGTH; distance += 0.25) {
        const pose = cabinPose(side, distance);
        for (const [across, along] of [
          [-1, -1],
          [-1, 1],
          [1, -1],
          [1, 1],
        ]) {
          const lx = (across * CABIN_SIZE.width) / 2;
          const lz = (along * CABIN_SIZE.depth) / 2;
          const x = pose.x + lx * Math.cos(pose.yaw) + lz * Math.sin(pose.yaw);
          const z = pose.z - lx * Math.sin(pose.yaw) + lz * Math.cos(pose.yaw);
          expect(pose.y - terrainHeight(x, z), `${side < 0 ? "left" : "right"} rope, ${distance} m along`).toBeGreaterThan(0.05);
        }
      }
    }
  });

  it("waits one cabin in each station while no one rides, the bottom one on the rope it is given", () => {
    for (const bottomSide of SIDES) {
      const [plus, minus] = cabinPoses(null, bottomSide, 12);
      expect(plus.side).toBe(1);
      expect(minus.side).toBe(-1);
      const atBottom = bottomSide > 0 ? plus : minus;
      const atTop = bottomSide > 0 ? minus : plus;
      expect(atBottom.distance).toBe(0);
      expect(atTop.distance).toBeCloseTo(PATH_LENGTH, 9);
    }
  });

  it("carries Milo's cabin to the other station as the other cabin comes the opposite way, passing it halfway, well apart", () => {
    const time = rideDuration(CABIN_PATH);
    for (const bottomSide of SIDES) {
      for (const from of ["bottom", "top"] as const) {
        const ride = startCableRide(from, 5);
        const riding = from === "bottom" ? bottomSide : (-bottomSide as RopeSide);
        const start = riderPose(ride, bottomSide, 5);
        expect(start.side).toBe(riding);
        expect(start.distance).toBeCloseTo(from === "bottom" ? 0 : PATH_LENGTH, 6);
        const end = riderPose(ride, bottomSide, 5 + time);
        expect(end.distance).toBeCloseTo(from === "bottom" ? PATH_LENGTH : 0, 6);
        const middle = cabinPoses(ride, bottomSide, 5 + time / 2);
        expect(middle[0].distance).toBeCloseTo(PATH_LENGTH / 2, 6);
        expect(middle[1].distance).toBeCloseTo(PATH_LENGTH / 2, 6);
        for (let t = 0; t <= time; t += 0.25) {
          const [a, b] = cabinPoses(ride, bottomSide, 5 + t);
          expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(CABIN_SIZE.width + 0.3);
          expect(a.distance + b.distance).toBeCloseTo(PATH_LENGTH, 6);
        }
      }
    }
  });

  it("faces Milo the way his cabin is going", () => {
    for (const from of ["bottom", "top"] as const) {
      const ride = startCableRide(from, 0);
      for (const now of [0, 3, 9]) expect(riderPose(ride, 1, now).facing).toBeCloseTo(cabinAt(ride, CABIN_PATH, now).yaw, 9);
    }
  });
});

describe("the cable car's way through the trees", () => {
  it("lets no tree reach into the space either cabin passes through", () => {
    // The tallest a tree is drawn: up to an eighth taller than its size, so no two look alike.
    const STRETCH = 1.12;
    const halfDiagonal = Math.hypot(CABIN_SIZE.width / 2, CABIN_SIZE.depth / 2);
    const { trees } = getScenery();
    for (const side of SIDES) {
      for (let distance = 0; distance <= PATH_LENGTH; distance += 0.5) {
        const cabin = cabinPose(side, distance);
        for (const tree of trees) {
          const size = TREE_SIZE[tree.kind];
          if (tree.y + size.height * tree.scale * STRETCH < cabin.y - 0.2) continue;
          const apart = Math.hypot(tree.x - cabin.x, tree.z - cabin.z);
          expect(apart, `a ${tree.kind} at ${tree.x.toFixed(1)}, ${tree.z.toFixed(1)}, by the ${side < 0 ? "left" : "right"} cabin ${distance} m along`).toBeGreaterThan(
            size.reach * tree.scale + halfDiagonal + 0.2,
          );
        }
      }
    }
  });
});

describe("the ropes as they are drawn", () => {
  const ropes = buildRopes();
  const mesh = new THREE.Mesh(ropes);
  const ray = new THREE.Raycaster();

  /** The middle of the round the back of each station's big wheel, from the rope on its +x side to the one on its other side. */
  function roundTheWheel(station: Point3, yaw: number, rise: number): Point3[] {
    const points: Point3[] = [];
    for (let k = 0; k <= 24; k++) {
      const angle = (k / 24) * Math.PI;
      const x = Math.cos(angle) * BULL_WHEEL.radius;
      const z = BULL_WHEEL.z - Math.sin(angle) * BULL_WHEEL.radius;
      points.push({ x: station.x + x * Math.cos(yaw) + z * Math.sin(yaw), y: station.y + bullWheelHeight(rise), z: station.z - x * Math.sin(yaw) + z * Math.cos(yaw) });
    }
    return points;
  }

  /**
   * The whole loop of rope: up one side, round the top wheel, down the other
   * side and round the bottom wheel, back to where it began. Each rope comes
   * into a station on the station's other side (-x), so it goes round each
   * wheel from there.
   */
  const loop: Point3[] = [
    ...ropeLine(1),
    ...roundTheWheel(CABLE_STATIONS[1], STATION_YAW.top, STATION_RISE.top).reverse(),
    ...[...ropeLine(-1)].reverse(),
    ...roundTheWheel(CABLE_STATIONS[0], STATION_YAW.bottom, STATION_RISE.bottom).reverse(),
  ];

  it("follows one closed loop, with no jump across a station", () => {
    for (let i = 1; i < loop.length; i++) expect(Math.hypot(loop[i].x - loop[i - 1].x, loop[i].z - loop[i - 1].z), `step ${i}`).toBeLessThan(30);
    const step = (i: number) => Math.hypot(loop[i].x - loop[i - 1].x, loop[i].y - loop[i - 1].y, loop[i].z - loop[i - 1].z);
    // Round a wheel the loop moves in small steps, never straight across from one rope to the other.
    const wheelSteps = loop.map((_, i) => (i === 0 ? 0 : step(i))).filter((d) => d > 0 && d < 1);
    expect(Math.max(...wheelSteps)).toBeLessThan(0.2);
    // The ropes are spread square to the whole line and each station is turned to its own first stretch of it, a
    // degree or two apart, so a rope meets its wheel a finger's width off; well inside the rope, and its joint covers it.
    expect(Math.hypot(loop[0].x - loop[loop.length - 1].x, loop[0].y - loop[loop.length - 1].y, loop[0].z - loop[loop.length - 1].z)).toBeLessThan(ROPE_RADIUS / 2);
  });

  it("draws nothing that is not the rope's loop", () => {
    const positions = ropes.attributes.position;
    const corner = new THREE.Vector3();
    for (let i = 0; i < positions.count; i++) {
      corner.fromBufferAttribute(positions, i);
      expect(offLine(corner, loop), `corner ${i}`).toBeLessThan(ROPE_RADIUS + 0.012);
    }
  });

  it("leaves no gap anywhere in the loop, along the line or round the wheels", () => {
    let checked = 0;
    for (let i = 1; i < loop.length; i++) {
      const a = loop[i - 1];
      const b = loop[i];
      const length = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
      for (let d = 0; d < length; d += 0.5) {
        const t = d / length;
        const middle = new THREE.Vector3(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, a.z + (b.z - a.z) * t);
        // Straight down onto the rope from a little above it.
        ray.set(middle.clone().add(new THREE.Vector3(0, 0.3, 0)), new THREE.Vector3(0, -1, 0));
        ray.far = 0.3;
        expect(ray.intersectObject(mesh).length, `at ${middle.toArray().map((v) => v.toFixed(2))}`).toBeGreaterThan(0);
        checked++;
      }
    }
    expect(checked).toBeGreaterThan(150);
  });

  it("is light to draw", () => {
    expect(ropes.index ? ropes.index.count / 3 : ropes.attributes.position.count / 3).toBeLessThan(1200);
  });
});
