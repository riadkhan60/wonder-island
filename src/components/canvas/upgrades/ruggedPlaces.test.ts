/** The rocks of the islands with their dents and ridges: they still fit what hangs on them, what runs over them and what stops Milo, and he still stands on them. */
import { readFileSync } from "node:fs";
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { CLIMB } from "@/game/logic/abcClimb";
import { POOL_STONES } from "@/game/world/jungle/layout";
import { terrainHeight as jungleHeight } from "@/game/world/jungle/terrain";
import { TOWERS } from "@/game/world/moon/layout";
import { LOOKOUT } from "@/game/world/peaks/layout";
import { HOLE_STONES, SOUTH_ROCKS } from "@/game/world/savanna/layout";
import type { StepSpec } from "@/game/world/types";
import { LAKE_STONES, WEST_PILLARS } from "@/game/world/valley/layout";
import { finish } from "../lib/background";
import { madeAt, type Vec3 } from "../lib/geometry";
import { SURFACES } from "../lib/surfaces";
import { buildFallsRock, buildFallsSheet, buildPoolStone } from "../worlds/jungle/models";
import { buildTower } from "../worlds/moon/models";
import { buildClimbingRock, buildLookoutStone, buildRock as buildPeakRock } from "../worlds/peaks/models";
import { CLIMBED_FACE, CLING, holdMiddle } from "../worlds/peaks/rides";
import { buildHoleStone, buildRockPile } from "../worlds/savanna/models";
import { buildLakeStone, buildPillar } from "../worlds/valley/models";
import { TREAD } from "./dents";
import { roughened, type Rough } from "./rugged";

const FINE: Rough = { finest: 0.5, rounds: 3 };
const make = (geometry: THREE.BufferGeometry, how: Partial<Rough>) => finish(roughened(geometry, { ...FINE, ...how }));

/** What a line meets first of a shape, coming from a point. */
function meets(shape: THREE.BufferGeometry, from: THREE.Vector3, way: THREE.Vector3): number {
  const material = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
  const [first] = new THREE.Raycaster(from, way.clone().normalize()).intersectObject(new THREE.Mesh(shape, material));
  return first ? first.distance : Infinity;
}
const BACK = new THREE.Vector3(0, 0, -1);
const DOWN = new THREE.Vector3(0, -1, 0);

describe("the climbing rock", () => {
  const [plain, rugged] = [buildClimbingRock(), make(buildClimbingRock(), CLIMBED_FACE as Partial<Rough>)];

  it("is as it was behind every hold, so that the letters neither float nor sink in", () => {
    for (let row = 0; row < CLIMB.rows; row++) {
      for (let column = 0; column < CLIMB.columns; column++) {
        const [x, y] = holdMiddle(row, column);
        for (const [aside, up] of [[0, 0], [0.18, 0], [-0.18, 0], [0, 0.16], [0, -0.16]]) {
          const from = new THREE.Vector3(x + aside, y + up, 3);
          expect(Math.abs(meets(rugged, from, BACK) - meets(plain, from, BACK)), `row ${row}, column ${column}`).toBeLessThan(0.02);
        }
      }
    }
  });

  it("stands out of its face nowhere so far that it would reach Milo's tummy as he climbs", () => {
    let furthest = 0;
    for (let x = -2.6; x <= 2.6; x += 0.2) for (let y = 0.6; y < 9.6; y += 0.2) furthest = Math.max(furthest, meets(plain, new THREE.Vector3(x, y, 3), BACK) - meets(rugged, new THREE.Vector3(x, y, 3), BACK));
    expect(furthest).toBeGreaterThan(0.03);
    expect(furthest).toBeLessThan(0.13);
    expect(furthest).toBeLessThan(CLING.out / 3);
  });
});

describe("the Falls", () => {
  it("run over their rock as before: it comes up through them nowhere", () => {
    const [cliff, sheet] = [buildFallsRock(), buildFallsSheet()];
    const { position } = sheet.attributes;
    const wet = Array.from({ length: position.count }, (_, i): Vec3 => [position.getX(i), position.getY(i), position.getZ(i)]);
    const rugged = make(cliff, { ground: jungleHeight, still: wet, finest: 1.2 });
    let [before, after, looked] = [Infinity, Infinity, 0];
    const corners = sheet.index!.array;
    // In the middle of every triangle of the water, where it is furthest from the corners of it.
    for (let t = 0; t < corners.length; t += 3) {
      const [x, y, z] = [0, 1, 2].map((k) => (wet[corners[t]][k] + wet[corners[t + 1]][k] + wet[corners[t + 2]][k]) / 3);
      const from = new THREE.Vector3(x, y + 4, z);
      const [was, is] = [meets(cliff, from, DOWN), meets(rugged, from, DOWN)];
      if (was === Infinity || is === Infinity) continue;
      before = Math.min(before, was - 4);
      after = Math.min(after, is - 4);
      looked++;
    }
    expect(looked).toBeGreaterThan(100);
    expect(after).toBeGreaterThan(0.03);
    expect(after).toBeGreaterThan(before - 0.05);
    // And beside them it has more corners than it had.
    expect(rugged.attributes.position.count).toBeGreaterThan(cliff.attributes.position.count);
  });
});

/** How much of what lies on a rock, in square metres, is under the rock when one looks straight at it, and how much there is of it. */
function covered(shape: THREE.BufferGeometry): { under: number; all: number } {
  const { position } = shape.attributes;
  const mesh = new THREE.Mesh(shape, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
  const isRock = (corner: number) => madeAt(shape, corner) === SURFACES.indexOf("rock");
  let [under, all] = [0, 0];
  for (let i = 0; i < position.count; i += 3) {
    if (isRock(i)) continue;
    const [a, b, c] = [0, 1, 2].map((k) => new THREE.Vector3().fromBufferAttribute(position, i + k));
    const out = b.clone().sub(a).cross(c.clone().sub(a));
    const size = out.length() / 2;
    out.normalize();
    const middle = a.clone().add(b).add(c).divideScalar(3);
    const hits = new THREE.Raycaster(middle.addScaledVector(out, 0.5), out.clone().negate()).intersectObject(mesh);
    all += size;
    if (hits.some(({ distance, face }) => distance < 0.499 && isRock(face!.a))) under += size;
  }
  return { under, all };
}

describe("the rocks of the mountain", () => {
  it("keep their caps of snow and their moss on top, at every size and however they are cut", () => {
    for (const snowy of [true, false]) {
      for (const scale of [[1.3, 0.9, 1.3], [0.8, 0.6, 0.8]] as Vec3[]) {
        for (const finest of [1.2, 0.7, 0.5]) {
          const rock = make(buildPeakRock(snowy), { scale, finest });
          const { under, all } = covered(rock.scale(...scale));
          expect(all).toBeGreaterThan(0.2);
          expect(under / all, `${snowy ? "snow" : "moss"} cut to ${finest}, ${scale[0]} wide`).toBeLessThan(0.01);
        }
      }
    }
  });
});

describe("what Milo hops onto", () => {
  const steps: [string, readonly StepSpec[], (step: StepSpec) => THREE.BufferGeometry][] = [
    ["the valley's pillars", WEST_PILLARS, buildPillar],
    ["the valley's lake stones", LAKE_STONES, buildLakeStone],
    ["the savanna's piles", SOUTH_ROCKS, buildRockPile],
    ["the savanna's stones in the water", HOLE_STONES, buildHoleStone],
    ["the jungle's stones in the pool", POOL_STONES, buildPoolStone],
    ["the mountain's lookout", LOOKOUT, buildLookoutStone],
  ];

  it("has its top where it was, all over", () => {
    for (const [name, all, build] of steps) {
      for (const step of all) {
        const [was, is] = [build(step), make(build(step), { climbed: true })];
        for (const [x, z] of [[0, 0], [0.4, 0], [-0.4, 0], [0, 0.4], [0, -0.4], [0.3, 0.3], [-0.3, -0.3]]) {
          const from = new THREE.Vector3(x * step.radius, step.height + 2, z * step.radius);
          expect(Math.abs(meets(is, from, DOWN) - meets(was, from, DOWN)), `${name}, ${step.id}`).toBeLessThan(TREAD * 1.5);
        }
      }
    }
  });

  it("is still about as wide as what stops him", () => {
    for (const tiers of TOWERS) {
      const [was, is] = [buildTower(tiers), make(buildTower(tiers), { climbed: true })];
      for (let turn = 0; turn < 12; turn++) {
        const way = new THREE.Vector3(Math.cos(turn * 0.52), 0, Math.sin(turn * 0.52));
        for (const y of [0.4, 1.2]) {
          const from = way.clone().multiplyScalar(9).setY(y);
          expect(Math.abs(meets(is, from, way.clone().negate()) - meets(was, from, way.clone().negate())), `${turn} at ${y}`).toBeLessThan(0.14);
        }
      }
    }
  });
});

describe("the single rocks of the islands", () => {
  it("are all drawn by something that can give them dents", () => {
    const drawn: Record<string, number> = {
      "world/Climbables.tsx": 1,
      "worlds/beach/Props.tsx": 1,
      "worlds/canyon/Props.tsx": 1,
      "worlds/jungle/Falls.tsx": 1,
      "worlds/jungle/Props.tsx": 1,
      "worlds/moon/Props.tsx": 4,
      "worlds/peaks/Props.tsx": 1,
      "worlds/reef/Props.tsx": 2,
      "worlds/savanna/Props.tsx": 1,
      "worlds/valley/Props.tsx": 1,
    };
    for (const [file, times] of Object.entries(drawn)) {
      expect(readFileSync(`src/components/canvas/${file}`, "utf8").match(/<RockMesh/g) ?? [], file).toHaveLength(times);
    }
  });
});
