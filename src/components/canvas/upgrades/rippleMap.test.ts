/** The map the ripples are read from: it repeats without a seam, is round and calm, leans no way, and is the same every time. */
import { beforeAll, describe, expect, it } from "vitest";
import { finish } from "../lib/background";
import { CHANNELS, rippleSteps, SIZE } from "./rippleMap";

const { slopeX, slopeZ, net } = CHANNELS;
let map: Uint8Array;
const at = (x: number, z: number, channel: number) => map[(((z + SIZE) % SIZE) * SIZE + ((x + SIZE) % SIZE)) * 4 + channel];
/** The same as a slope, from -1 to 1. */
const slope = (x: number, z: number, channel: number) => at(x, z, channel) / 127.5 - 1;
const everywhere = <T>(read: (x: number, z: number) => T): T[] => Array.from({ length: SIZE * SIZE }, (_, i) => read(i % SIZE, Math.floor(i / SIZE)));
const mean = (values: readonly number[]) => values.reduce((sum, value) => sum + value, 0) / values.length;

beforeAll(() => {
  map = finish(rippleSteps());
});

describe("the map of the ripples", () => {
  it("has four numbers for each of its dots, and as many dots each way as a power of two", () => {
    expect(map).toHaveLength(SIZE * SIZE * 4);
    expect(Math.log2(SIZE) % 1).toBe(0);
  });

  it("goes on over its edges as smoothly as anywhere in it", () => {
    for (const channel of Object.values(CHANNELS)) {
      const step = (x: number, z: number) => Math.max(Math.abs(at(x, z, channel) - at(x + 1, z, channel)), Math.abs(at(x, z, channel) - at(x, z + 1, channel)));
      const inside = Math.max(...everywhere((x, z) => (x < SIZE - 1 && z < SIZE - 1 ? step(x, z) : 0)));
      for (let i = 0; i < SIZE; i++) {
        expect(step(SIZE - 1, i), `row ${i}`).toBeLessThanOrEqual(inside);
        expect(step(i, SIZE - 1), `column ${i}`).toBeLessThanOrEqual(inside);
      }
    }
  });

  it("does not lean: far away, where only its average is left, the water is level", () => {
    for (const channel of [slopeX, slopeZ]) expect(Math.abs(mean(everywhere((x, z) => slope(x, z, channel))))).toBeLessThan(0.004);
  });

  it("uses all of the room there is for its slopes, and never more", () => {
    const steepest = Math.max(...everywhere((x, z) => Math.hypot(slope(x, z, slopeX), slope(x, z, slopeZ))));
    expect(steepest).toBeGreaterThan(0.97);
    expect(steepest).toBeLessThan(1.02);
  });

  it("tells slopes of one and the same water: whoever goes round a square of it comes back as high as before", () => {
    const side = 24;
    for (let start = 0; start < SIZE; start += 20) {
      const [x, z] = [start, (start * 7) % SIZE];
      let [up, way] = [0, 0];
      const go = (rises: number) => {
        up += rises;
        way += Math.abs(rises);
      };
      for (let i = 0; i < side; i++) {
        go((slope(x + i, z, slopeX) + slope(x + i + 1, z, slopeX)) / 2);
        go((slope(x + side, z + i, slopeZ) + slope(x + side, z + i + 1, slopeZ)) / 2);
        go(-(slope(x + i, z + side, slopeX) + slope(x + i + 1, z + side, slopeX)) / 2);
        go(-(slope(x, z + i, slopeZ) + slope(x, z + i + 1, slopeZ)) / 2);
      }
      expect(Math.abs(up) / way, `from ${x}, ${z}`).toBeLessThan(0.02);
    }
  });

  it("is round and calm, with nothing small and sharp in it like the skin of an orange", () => {
    const steepness = Math.sqrt(mean(everywhere((x, z) => slope(x, z, slopeX) ** 2 + slope(x, z, slopeZ) ** 2)));
    const bend = Math.sqrt(mean(everywhere((x, z) => (slope(x + 1, z, slopeX) - slope(x, z, slopeX)) ** 2 + (slope(x, z + 1, slopeZ) - slope(x, z, slopeZ)) ** 2)));
    // From one dot to the next it changes by a small part of how steep it is at all: the smallest swell is many dots long.
    expect(bend / steepness).toBeLessThan(0.12);
  });

  it("comes from several sides, so that no stripes run through it", () => {
    let [xx, zz, xz] = [0, 0, 0];
    everywhere((x, z) => {
      const [sx, sz] = [slope(x, z, slopeX), slope(x, z, slopeZ)];
      xx += sx * sx;
      zz += sz * sz;
      xz += sx * sz;
    });
    const [middle, apart] = [(xx + zz) / 2, Math.hypot((xx - zz) / 2, xz)];
    // How much less goes on along the calmest way than along the liveliest.
    expect((middle - apart) / (middle + apart)).toBeGreaterThan(0.45);
  });

  it("gathers light in a net of lines with calm water between them", () => {
    const light = everywhere((x, z) => at(x, z, net) / 255).sort((a, b) => a - b);
    const part = (share: number) => light[Math.floor(share * (light.length - 1))];
    expect(part(0.5)).toBeLessThan(0.3);
    expect(part(0.97)).toBeGreaterThan(0.6);
    expect(part(0.999)).toBeLessThanOrEqual(1);
  });

  it("is made in short steps, and comes out the same every time", () => {
    let steps = 0;
    const work = rippleSteps();
    let step = work.next();
    for (; !step.done; step = work.next()) steps++;
    expect(steps).toBeGreaterThan(60);
    expect(step.value).toEqual(map);
  });
});
