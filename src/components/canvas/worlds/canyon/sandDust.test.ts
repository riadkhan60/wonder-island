import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { CANYON_ROADS } from "@/game/logic/canyonDriving";
import { parkedKart, topSpeedOn, type DriveSurface } from "@/game/logic/kart";
import { DUNES } from "@/game/world/canyon/sites";
import { Puffs } from "../../effects/puffs";
import { kartPlace } from "./drive";
import { DUST, dustRate, throwDust } from "./sandDust";
import { KART_WHEELS } from "./karts";

const on = (surface: DriveSurface) => ({ surface: () => surface, support: () => 1 });
const at = (y = 1, yaw = 0) => ({ x: 3, y, z: 4, yaw, pitch: 0, roll: 0 });

describe("the dust behind a kart", () => {
  it("is there on open sand at a good pace, and more of it the faster the kart goes", () => {
    const rates = [4.5, 7, topSpeedOn("sand"), 17].map((speed) => dustRate(at(), speed, on("sand")));
    expect(rates[0]).toBeGreaterThan(0);
    expect(rates[1]).toBeGreaterThan(rates[0]);
    expect(rates[2]).toBeGreaterThan(rates[1]);
    expect(rates[3]).toBe(rates[2]);
    // There are enough puffs that none is taken out of the air for the next.
    expect(rates[3] * DUST.kind.life).toBeLessThanOrEqual(DUST.most);
  });

  it("is not there on the road, in the water, in the air, or while the kart goes slowly or stands", () => {
    for (const speed of [0, 2, -2, DUST.from]) expect(dustRate(at(), speed, on("sand"))).toBe(0);
    expect(dustRate(at(), 10, on("road"))).toBe(0);
    expect(dustRate(at(), 10, on("water"))).toBe(0);
    expect(dustRate(at(1.4), 10, on("sand"))).toBe(0);
  });

  it("is there on the canyon's own dunes, and not on its track", () => {
    const place = (x: number, z: number) => kartPlace(parkedKart({ x, z, yaw: 0 }, CANYON_ROADS), CANYON_ROADS);
    expect(dustRate(place(DUNES[0].x, DUNES[0].z), 10, CANYON_ROADS)).toBeGreaterThan(0);
    expect(dustRate(place(0, 46), 10, CANYON_ROADS)).toBe(0);
  });

  it("comes from behind each back wheel, whichever way the kart points, and goes up and out", () => {
    for (const yaw of [0, 1, Math.PI / 2, -2.5]) {
      for (const side of [-1, 1] as const) {
        const puffs = new Puffs(4, DUST.kind);
        const matrix = new THREE.Matrix4();
        const seen = () => {
          puffs.mesh.getMatrixAt(0, matrix);
          return new THREE.Vector3().setFromMatrixPosition(matrix).sub(new THREE.Vector3(3, 1, 4)).applyAxisAngle(new THREE.Vector3(0, 1, 0), -yaw);
        };
        throwDust(puffs, at(1, yaw), 10, side, () => 0.5);
        puffs.step(0.001);
        const first = seen();
        expect(first.x).toBeCloseTo(side * KART_WHEELS.rear.x, 1);
        expect(first.z).toBeLessThan(KART_WHEELS.rear.z);
        puffs.step(0.2);
        const then = seen();
        expect(then.y).toBeGreaterThan(first.y);
        expect((then.x - first.x) * side).toBeGreaterThan(0);
        // It is left behind: it goes after the kart far slower than the kart goes on.
        expect(then.z - first.z).toBeLessThan(0.2 * 10 * 0.2);
        // Backwards the wheel throws it the other way, from its front.
        const back = new Puffs(4, DUST.kind);
        throwDust(back, at(1, yaw), -6, side, () => 0.5);
        back.step(0.001);
        back.mesh.getMatrixAt(0, matrix);
        const other = new THREE.Vector3().setFromMatrixPosition(matrix).sub(new THREE.Vector3(3, 1, 4)).applyAxisAngle(new THREE.Vector3(0, 1, 0), -yaw);
        expect(other.z).toBeGreaterThan(KART_WHEELS.rear.z);
      }
    }
  });
});
