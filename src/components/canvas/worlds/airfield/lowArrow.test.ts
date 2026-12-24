import { describe, expect, it } from "vitest";
import { pointWay, type ShownWay } from "./lowArrow";

const newWay = (): ShownWay => ({ x: 0, y: 12, z: 0, yaw: 0, size: 0 });
const her = { x: 10, z: -20 };

describe("the arrow beside Buttercup", () => {
  it("stands between her and what is asked for, and points there", () => {
    for (const [dx, dz] of [[40, 0], [0, 40], [-30, -30], [12, -35]]) {
      const way = newWay();
      for (let i = 0; i < 60; i++) pointWay(way, her, { x: her.x + dx, z: her.z + dz }, true, 1 / 60);
      const far = Math.hypot(dx, dz);
      expect(way.size).toBe(1);
      expect([Math.sin(way.yaw), Math.cos(way.yaw)]).toEqual([expect.closeTo(dx / far, 6), expect.closeTo(dz / far, 6)]);
      // Clear of her wings, and nearer to her than to the place.
      expect([way.x - her.x, way.z - her.z]).toEqual([expect.closeTo((dx / far) * 6.5, 6), expect.closeTo((dz / far) * 6.5, 6)]);
      // How high it is, is for the game to say.
      expect(way.y).toBe(12);
    }
  });

  it("comes in a quarter of a second and goes in the same time, without a jump, at any number of pictures a second", () => {
    for (const fps of [30, 60, 144]) {
      const way = newWay();
      const to = { x: 60, z: 0 };
      const run = (helps: boolean) => {
        let [frames, most] = [0, 0];
        for (; way.size !== (helps ? 1 : 0) && frames < fps; frames++) {
          const { size } = way;
          pointWay(way, her, to, helps, 1 / fps);
          most = Math.max(most, Math.abs(way.size - size));
        }
        expect(frames / fps).toBeGreaterThan(0.2);
        expect(frames / fps).toBeLessThan(0.31);
        expect(most).toBeLessThan(0.15);
      };
      run(true);
      run(false);
    }
  });

  it("is only there if the child is to be helped, and if the place is too far off to be seen beside her", () => {
    const size = (far: number, helps: boolean) => {
      const way = newWay();
      for (let i = 0; i < 60; i++) pointWay(way, her, { x: her.x + far, z: her.z }, helps, 1 / 60);
      return way.size;
    };
    expect([size(30, true), size(14, true), size(10, true), size(0, true), size(30, false)]).toEqual([1, 1, 0, 0, 0]);
  });

  it("does not whirl round as she flies right over the place", () => {
    const way = newWay();
    pointWay(way, her, { x: her.x + 5, z: her.z }, true, 1 / 60);
    const { yaw } = way;
    for (const [dx, dz] of [[0.6, 0.3], [0.1, -0.4], [-0.5, 0.2], [0, 0]]) {
      pointWay(way, her, { x: her.x + dx, z: her.z + dz }, true, 1 / 60);
      expect(way.yaw).toBe(yaw);
    }
  });
});
