import { describe, expect, it } from "vitest";
import { CAMERA } from "@/game/config/player";
import { HILLS } from "@/game/world/moon/sites";
import { getWorld } from "@/game/world/worlds";
import { createRng } from "@/game/core/rng";
import { EARTH_PLACE, PLANET_PLACE, shootingStarPath, skyDirection } from "./sky";

const DEGREES = 180 / Math.PI;
const moon = getWorld("moon");
/** How far down the camera looks when Milo arrives, in degrees. */
const pitch = (moon.cameraPitch ?? CAMERA.pitch) * DEGREES;
/** A turn, the short way round, in degrees. */
const shortWay = (turn: number) => ((turn + 540) % 360) - 180;
/** Which way Milo looks as he arrives, in degrees from north to the east. */
const ahead = 180 - moon.spawn.yaw * DEGREES;
/** How far to the right of straight ahead a place in the sky is, when Milo arrives. */
const toTheRight = (bearing: number) => shortWay(bearing - ahead);

describe("places in the moon's sky", () => {
  it("points north along -z, east along +x and up along +y", () => {
    const north = skyDirection(0, 0);
    expect(north.x).toBeCloseTo(0, 9);
    expect(north.y).toBeCloseTo(0, 9);
    expect(north.z).toBeCloseTo(-1, 9);
    const east = skyDirection(90, 0);
    expect(east.x).toBeCloseTo(1, 9);
    expect(east.z).toBeCloseTo(0, 9);
    expect(skyDirection(40, 90).y).toBeCloseTo(1, 9);
    for (const [bearing, rise] of [[12, 6], [200, 33], [-75, 80]]) expect(skyDirection(bearing, rise).length()).toBeCloseTo(1, 9);
    // A place halfway up the sky in the north-east.
    const place = skyDirection(45, 45);
    expect(place.x).toBeCloseTo(0.5, 9);
    expect(place.z).toBeCloseTo(-0.5, 9);
    expect(place.y).toBeCloseTo(Math.SQRT1_2, 9);
  });

  it("writes the direction into the vector it is given", () => {
    const out = skyDirection(0, 0);
    expect(skyDirection(90, 0, out)).toBe(out);
    expect(out.x).toBeCloseTo(1, 9);
  });

  it("faces nearly north when Milo arrives, which is where the Earth hangs", () => {
    expect(Math.cos(moon.spawn.yaw)).toBeLessThan(-0.95);
  });

  it("hangs the whole Earth just above the edge of the sky", () => {
    expect(EARTH_PLACE.size).toBeGreaterThanOrEqual(3.5);
    expect(EARTH_PLACE.rise - EARTH_PLACE.size).toBeGreaterThan(1);
    expect(EARTH_PLACE.rise - EARTH_PLACE.size).toBeLessThan(3);
  });

  it("shows the whole Earth on a wide screen when Milo arrives, clear of the buttons in the corners", () => {
    // The top of the picture is half the lens's angle above where the camera looks.
    const top = CAMERA.fov / 2 - pitch;
    expect(EARTH_PLACE.rise + EARTH_PLACE.size).toBeLessThan(top - 1);
    // The star counter is in the left corner and the pause button in the right one: the Earth is near the middle.
    expect(Math.abs(toTheRight(EARTH_PLACE.bearing)) + EARTH_PLACE.size).toBeLessThan(15);
  });

  it("shows the whole Earth on an upright phone when Milo arrives", () => {
    // A phone held upright has a wider lens, but its picture is narrow: this is the narrowest there is.
    const aspect = 0.45;
    const half = Math.atan(Math.tan((CAMERA.portraitFov / 2) / DEGREES) * aspect) * DEGREES;
    expect(Math.abs(toTheRight(EARTH_PLACE.bearing)) + EARTH_PLACE.size).toBeLessThan(half - 1.5);
    expect(EARTH_PLACE.rise + EARTH_PLACE.size).toBeLessThan(CAMERA.portraitFov / 2 - pitch - 1);
  });

  it("keeps the Earth a little to one side, so the flag on Flag Hill does not stand right in front of it", () => {
    const flag = HILLS.find((hill) => hill.id === "flag-hill")!;
    const toFlag = toTheRight(Math.atan2(flag.x - moon.spawn.x, -(flag.z - moon.spawn.z)) * DEGREES);
    expect(Math.abs(toTheRight(EARTH_PLACE.bearing) - toFlag)).toBeGreaterThan(EARTH_PLACE.size);
  });

  it("puts the little ringed planet low in the east, ring and all above the edge of the sky", () => {
    expect(toTheRight(PLANET_PLACE.bearing)).toBeGreaterThan(55);
    expect(toTheRight(PLANET_PLACE.bearing)).toBeLessThan(125);
    // Its ring reaches a little over twice as far as the ball does.
    expect(PLANET_PLACE.rise - PLANET_PLACE.size * 2.2).toBeGreaterThan(1);
    expect(PLANET_PLACE.rise + PLANET_PLACE.size * 2.2).toBeLessThan(CAMERA.fov / 2 - pitch - 1);
    // Much smaller than the Earth: it is far away.
    expect(PLANET_PLACE.size).toBeLessThan(EARTH_PLACE.size / 2.5);
  });
});

describe("shooting stars", () => {
  /** A screen: how wide it is for its height, and the camera's lens on it. */
  interface Screen {
    aspect: number;
    fov: number;
  }
  const WIDE: Screen = { aspect: 16 / 9, fov: CAMERA.fov };
  const UPRIGHT: Screen = { aspect: 0.45, fov: CAMERA.portraitFov };

  /** Half of what a screen shows from side to side, and how far above the edge of the sky its top is, in degrees. */
  const across = (screen: Screen) => Math.atan(Math.tan(screen.fov / 2 / DEGREES) * screen.aspect) * DEGREES;
  const top = (screen: Screen) => screen.fov / 2 - pitch;

  /**
   * Where a place in the sky is in the picture when the camera looks along
   * `ahead`, as far down as it does on the moon: from -1 at the left and the
   * bottom to 1 at the right and the top.
   */
  function inPicture(place: { bearing: number; rise: number }, ahead: number, screen: Screen): { x: number; y: number } {
    const d = skyDirection(place.bearing - ahead, place.rise);
    const down = pitch / DEGREES;
    const forward = -d.y * Math.sin(down) - d.z * Math.cos(down);
    const up = d.y * Math.cos(down) - d.z * Math.sin(down);
    const t = Math.tan(screen.fov / 2 / DEGREES);
    return { x: d.x / forward / (t * screen.aspect), y: up / forward / t };
  }

  /** How far to the side of a streak something in the sky is, in degrees: 0 when the streak passes over or under it. */
  function beside(streak: { from: { bearing: number }; to: { bearing: number } }, bearing: number, ahead: number): number {
    const b = ahead + shortWay(bearing - ahead);
    const left = Math.min(streak.from.bearing, streak.to.bearing);
    const right = Math.max(streak.from.bearing, streak.to.bearing);
    return Math.max(0, left - b, b - right);
  }

  const AHEADS = [0, 8, 30, 43, 78, 100, 180, -45, -90, 270];

  it.each([
    ["a wide screen", WIDE],
    ["an upright phone", UPRIGHT],
  ])("cross the part of the sky that %s shows, falling as they go", (_, screen) => {
    const rng = createRng(11);
    let seen = 0;
    for (const ahead of AHEADS) {
      for (let i = 0; i < 100; i++) {
        const streak = shootingStarPath(ahead, across(screen), top(screen), rng);
        if (!streak) continue;
        seen++;
        for (const end of [streak.from, streak.to]) {
          const { x, y } = inPicture(end, ahead, screen);
          expect(Math.abs(x), `${ahead}: ${JSON.stringify(streak)}`).toBeLessThan(0.95);
          expect(y, `${ahead}: ${JSON.stringify(streak)}`).toBeLessThan(0.96);
        }
        // It sets off high, falls, and burns out above the edge of the sky.
        expect(streak.from.rise - streak.to.rise).toBeGreaterThan(2);
        expect(streak.to.rise).toBeGreaterThanOrEqual(2.5);
        // Long enough to see, short enough to be gone in a blink.
        const length = Math.abs(streak.to.bearing - streak.from.bearing);
        expect(length).toBeGreaterThanOrEqual(6);
        expect(length).toBeLessThan(18);
      }
    }
    expect(seen).toBeGreaterThan(AHEADS.length * 60);
  });

  it("never pass behind the Earth or the little planet, where nobody would see them", () => {
    const rng = createRng(5);
    for (const screen of [WIDE, UPRIGHT]) {
      for (const ahead of AHEADS) {
        for (let i = 0; i < 100; i++) {
          const streak = shootingStarPath(ahead, across(screen), top(screen), rng);
          if (!streak) continue;
          // Clear of the Earth and all its light, and of the planet and its ring.
          expect(beside(streak, EARTH_PLACE.bearing, ahead), `${ahead}: ${JSON.stringify(streak)}`).toBeGreaterThan(EARTH_PLACE.size * 1.4 + 1);
          expect(beside(streak, PLANET_PLACE.bearing, ahead), `${ahead}: ${JSON.stringify(streak)}`).toBeGreaterThan(PLANET_PLACE.size * 2.2 + 1);
        }
      }
    }
  });

  it("always find room on a wide screen, and at the front door on an upright phone too", () => {
    const rng = createRng(21);
    for (const ahead of AHEADS) {
      for (let i = 0; i < 50; i++) expect(shootingStarPath(ahead, across(WIDE), top(WIDE), rng), `${ahead}`).not.toBeNull();
    }
    for (let i = 0; i < 50; i++) expect(shootingStarPath(0, across(UPRIGHT), top(UPRIGHT), rng)).not.toBeNull();
  });

  it("do not all go the same way", () => {
    const rng = createRng(3);
    const sweeps = Array.from({ length: 40 }, () => {
      const streak = shootingStarPath(180, across(WIDE), top(WIDE), rng)!;
      return Math.sign(streak.to.bearing - streak.from.bearing);
    });
    expect(sweeps).toContain(1);
    expect(sweeps).toContain(-1);
  });
});
