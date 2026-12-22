import { describe, expect, it } from "vitest";
import type { DrawnEngine } from "./railView";
import { newSteam, PUFFS, puffSize, stepSteam } from "./steam";

const engine = (shown: boolean, speed = 0): DrawnEngine => ({ shown, x: 3, z: 4, yaw: 0, speed, turned: 0, sway: 0, puffing: false });
const only = (speed: number) => ({ milo: engine(true, speed), marigold: engine(false), bluebell: engine(false) });
const alive = (steam: ReturnType<typeof newSteam>) => steam.puffs.filter((puff) => puff.age < puff.life);

function run(speed: number, seconds: number, density = 1, steam = newSteam()) {
  for (let t = 0; t < seconds; t += 1 / 60) stepSteam(steam, only(speed), 1 / 60, density);
  return steam;
}

describe("steam", () => {
  it("puffs more the faster the engine goes, and never more than there are puffs", () => {
    expect(alive(run(9, 3)).length).toBeGreaterThan(alive(run(0, 3)).length);
    expect(alive(run(11, 20)).length).toBeLessThan(PUFFS);
  });

  it("rises from the funnel, and is gone in the end", () => {
    const steam = run(9, 0.5);
    for (const puff of alive(steam)) expect(puff.y).toBeGreaterThan(2);
    const away = { milo: engine(false), marigold: engine(false), bluebell: engine(false) };
    for (let t = 0; t < 3; t += 1 / 60) stepSteam(steam, away, 1 / 60);
    expect(alive(steam)).toHaveLength(0);
  });

  it("stands still while the game is paused", () => {
    const steam = run(9, 1);
    const before = JSON.stringify(steam);
    stepSteam(steam, only(9), 0);
    expect(JSON.stringify(steam)).toBe(before);
  });

  it("blows a plume while the whistle sounds, and is thinner on lower settings", () => {
    const quiet = alive(run(0, 0.4)).length;
    const steam = newSteam();
    steam.whistle = 0.5;
    expect(alive(run(0, 0.4, 1, steam)).length).toBeGreaterThan(quiet + 3);
    expect(alive(run(9, 3, 0.5)).length).toBeLessThan(alive(run(9, 3)).length);
  });

  it("swells, and shrinks to nothing", () => {
    const puff = { x: 0, y: 0, z: 0, age: 0, life: 1, size: 1, rise: 0 };
    expect(puffSize({ ...puff, age: 0.5 })).toBeGreaterThan(puffSize(puff));
    expect(puffSize({ ...puff, age: 1 })).toBeCloseTo(0);
  });
});
