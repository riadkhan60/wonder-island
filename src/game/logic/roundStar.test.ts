import { describe, expect, it } from "vitest";
import { TAU, angleDelta } from "@/game/core/math";
import { createRng, randRange } from "@/game/core/rng";
import { PLAYER } from "@/game/config/player";
import { STARS } from "@/game/world/airfield/layout";
import { SLOW_HANDS, slowly } from "@/test/airfieldGames";
import { startActivity } from "./activities";
import { AIRFIELD_SKY, planeAtHome } from "./airfieldSite";
import type { DriveState } from "./freeDrive";
import { PLANE, stepPlane, type Plane } from "./plane";
import { starsInReach } from "./proximity";
import { aboutTheSky, NO_TRIES, ROUND_STAR, roundStar, type SkyTries } from "./roundStar";
import { starReach, vehicleIn, waitingVehicle } from "./vehicles";

const HIGH_UP = { id: "high", x: 10, y: 14, z: -20, ride: "flying" as const };
const FAR = { id: "far", x: 150, y: 14, z: -20, ride: "flying" as const };
const STANDS = { id: "stands", x: 40, y: 2.8, z: 30 };
const all = [HIGH_UP, FAR, STANDS];

/** Goes round a star `turns` times (to the left if less than nothing), `out` metres off and `up` above it, and tells how far round she was as it was caught: null if it never was. */
function goRound(star: { x: number; y: number; z: number }, turns: number, { out = 12, up = 0, fps = 60, from = 0.7, stars = all, got = [] as string[] } = {}): number | null {
  const steps = Math.ceil((Math.abs(turns) * TAU * out) / (PLANE.cruise / fps));
  let was: SkyTries = NO_TRIES;
  for (let i = 0; i <= steps; i++) {
    const way = from + (turns * TAU * i) / steps;
    const { tries, caught } = roundStar(was, { x: star.x + Math.sin(way) * out, y: star.y + up, z: star.z + Math.cos(way) * out }, stars, got, 1 / fps);
    if (caught) return Math.abs(turns) * (i / steps);
    was = tries;
  }
  return null;
}
/** Goes to and fro beside a star, `out` metres off and `up` above it, never far round it, for so many seconds, and tells when it was caught, in seconds: null if it never was. */
function toAndFro(star: { x: number; y: number; z: number }, seconds: number, { out = 12, up = 0, fps = 60, was = NO_TRIES, stars = all } = {}): { tries: SkyTries; when: number | null } {
  let tries: SkyTries = was;
  for (let i = 0; i < seconds * fps; i++) {
    const way = Math.sin((i / fps) * 0.9) * 0.8;
    const flat = Math.sqrt(out * out - up * up);
    const step = roundStar(tries, { x: star.x + Math.sin(way) * flat, y: star.y + up, z: star.z + Math.cos(way) * flat }, stars, [], 1 / fps);
    tries = step.tries;
    if (step.caught) return { tries, when: (i + 1) / fps };
  }
  return { tries, when: null };
}

describe("a star in the sky that Milo flies all the way round", () => {
  it("is his after one whole turn, either way round, wherever he began and however many pictures a second there are", () => {
    for (const fps of [20, 30, 60, 144]) for (const turns of [1.5, -1.5]) for (const from of [0, 1.9, -3.1]) {
      const when = goRound(HIGH_UP, turns, { fps, from });
      expect(when, `${fps} ${turns} ${from}`).not.toBeNull();
      expect(when!).toBeGreaterThan(0.99);
      expect(when!).toBeLessThan(1.05);
    }
  });

  it("is not his for flying past it, nor for less than a whole turn, nor for going to and fro", () => {
    expect(goRound(HIGH_UP, 0.96)).toBeNull();
    let was: SkyTries = NO_TRIES;
    for (let i = 0; i <= 600; i++) {
      // Half a turn and back again, and again.
      const way = Math.PI * Math.abs(((i / 100) % 2) - 1);
      const { tries, caught } = roundStar(was, { x: HIGH_UP.x + Math.sin(way) * 12, y: 14, z: HIGH_UP.z + Math.cos(way) * 12 }, all, [], 1 / 60);
      expect(caught).toBeNull();
      was = tries;
    }
    was = NO_TRIES;
    for (let i = 0; i <= 400; i++) {
      const { tries, caught } = roundStar(was, { x: HIGH_UP.x + 9, y: 14, z: HIGH_UP.z - 50 + i * 0.25 }, all, [], 1 / 60);
      expect(caught).toBeNull();
      was = tries;
    }
  });

  it("is not his from far below or far off, where he goes round other things", () => {
    for (const up of [-ROUND_STAR.high - 0.5, ROUND_STAR.high + 0.5]) expect(goRound(HIGH_UP, 3, { up }), `${up}`).toBeNull();
    expect(goRound(HIGH_UP, 3, { out: ROUND_STAR.about + 1 })).toBeNull();
    expect(goRound(HIGH_UP, 3, { out: ROUND_STAR.about - 1 })).toBeCloseTo(1, 1);
    expect(goRound(HIGH_UP, 3, { up: ROUND_STAR.high - 0.5 })).toBeCloseTo(1, 1);
    // As wide as she turns with the wheel hard over, and a good deal more.
    expect(ROUND_STAR.about).toBeGreaterThan((PLANE.cruise / PLANE.turn) * 1.8);
  });

  it("has to hang in the sky, and still be there", () => {
    expect(goRound(STANDS, 3, { up: 3 })).toBeNull();
    expect(goRound(HIGH_UP, 3, { got: ["high"] })).toBeNull();
    expect(goRound(HIGH_UP, 3, { stars: [] })).toBeNull();
  });

  it("counts from the beginning again once he has flown away from it, or to another", () => {
    let was: SkyTries = NO_TRIES;
    const near = (way: number) => ({ x: HIGH_UP.x + Math.sin(way) * 12, y: 14, z: HIGH_UP.z + Math.cos(way) * 12 });
    for (let i = 0; i <= 60; i++) was = roundStar(was, near((i / 60) * TAU * 0.9), all, [], 1 / 60).tries;
    expect(Math.abs(was.round)).toBeCloseTo(0.9 * TAU, 6);
    const away = roundStar(was, { x: HIGH_UP.x, y: 14, z: HIGH_UP.z + 60 }, all, [], 1 / 60);
    expect(away.caught).toBeNull();
    expect(away.tries).toMatchObject({ id: null, round: 0 });
    expect(roundStar(away.tries, near(0.9 * TAU), all, [], 1 / 60).tries).toMatchObject({ id: "high", round: 0 });
    // The other star is nearer now: nothing of the way round the first counts for it.
    const other = roundStar(was, { x: FAR.x + 5, y: 14, z: FAR.z }, all, [], 1 / 60);
    expect(other.tries).toMatchObject({ id: "far", round: 0 });
    expect(other.caught).toBeNull();
  });

  it("is only counted while he flies about by himself, not on foot, on the ground or in a game", () => {
    const seat = { ...waitingVehicle(vehicleIn("airfield")!, 0), mode: "driving" } as DriveState;
    const flies = { ...seat, kart: { ...seat.kart, airborne: true } };
    expect(aboutTheSky("airfield", flies, null)).toBe(true);
    expect(aboutTheSky("airfield", seat, null)).toBe(false);
    expect(aboutTheSky("airfield", { ...flies, mode: "parked" }, null)).toBe(false);
    expect(aboutTheSky("airfield", null, null)).toBe(false);
    for (const id of ["zooming", "drawing", "landing"] as const) expect(aboutTheSky("airfield", flies, startActivity(id, 1, 1, 0)), id).toBe(false);
    // A kart in the air over its ramp is not a plane.
    const kart = { ...waitingVehicle(vehicleIn("canyon")!, 0), mode: "driving" } as DriveState;
    expect(aboutTheSky("canyon", { ...kart, kart: { ...kart.kart, airborne: true } }, null)).toBe(false);
  });
});

describe("a star in the sky that Milo flies about without ever going round it", () => {
  it("comes to him from further and further off the longer he does, however many pictures a second there are", () => {
    for (const fps of [20, 30, 60, 144]) for (const [out, up] of [[8, 0], [12, 0], [12, -6], [17, 5]]) {
      const { when } = toAndFro(HIGH_UP, 60, { out, up, fps });
      expect(when, `${fps} ${out} ${up}`).not.toBeNull();
      expect(Math.abs(when! - out / ROUND_STAR.nearer), `${fps} ${out} ${up}`).toBeLessThan(0.1);
    }
    // Quick enough for a child who tries, and no gift for one who only flies past.
    expect(12 / ROUND_STAR.nearer).toBeGreaterThan(12);
    expect(12 / ROUND_STAR.nearer).toBeLessThan(30);
  });

  it("does not come from ever so far off, nor while he is not about it at all", () => {
    expect(toAndFro(HIGH_UP, 300, { out: ROUND_STAR.most + 1 }).when).toBeNull();
    expect(toAndFro(HIGH_UP, 300, { out: ROUND_STAR.most - 1 }).when).not.toBeNull();
    const far = toAndFro(HIGH_UP, 100, { out: ROUND_STAR.about + 1 });
    expect(far.when).toBeNull();
    expect(toAndFro(HIGH_UP, 60, { was: far.tries }).when).toBeCloseTo(12 / ROUND_STAR.nearer, 0);
    expect(ROUND_STAR.most).toBeLessThan(ROUND_STAR.about);
  });

  it("minds what he has tried when he comes back from somewhere else, each star by itself", () => {
    const first = toAndFro(HIGH_UP, 15);
    expect(first.when).toBeNull();
    const other = toAndFro(FAR, 15, { was: first.tries });
    expect(other.when).toBeNull();
    // On foot or in a game there is no star in his sky, and nothing is forgotten.
    const down = roundStar(other.tries, HIGH_UP, [], [], 5);
    expect(down.caught).toBeNull();
    const left = 12 / ROUND_STAR.nearer - 15;
    expect(toAndFro(HIGH_UP, 60, { was: down.tries }).when).toBeCloseTo(left, 0);
    expect(toAndFro(FAR, 60, { was: down.tries }).when).toBeCloseTo(left, 0);
    // What is handed in stays as it was.
    expect(NO_TRIES).toEqual({ id: null, side: 0, round: 0, about: {} });
  });
});

describe("the stars in the airfield's sky", () => {
  const sky = STARS.filter((s) => s.ride === "flying");
  /** Steers full to the left or to the right until a star is about in front of her, and Up or Down until it is at her height. */
  const at = (star: { x: number; y: number; z: number }) => (plane: Plane) => {
    const off = angleDelta(plane.yaw, Math.atan2(star.x - plane.x, star.z - plane.z));
    const up = star.y - (plane.y + PLAYER.centerHeight);
    return { steer: off > 0.15 ? -1 : off < -0.15 ? 1 : 0, throttle: up > 1.2 ? 1 : 0, brake: up < -1.2 ? 1 : 0 };
  };

  it("are caught by a child who steers straight at them, however late that child sees how far she has turned", { timeout: 60000 }, () => {
    const never: string[] = [];
    const reach = starReach("airfield", { ...waitingVehicle(vehicleIn("airfield")!, 0), mode: "driving", kart: { ...planeAtHome(), airborne: true } } as DriveState, null);
    const fps = 30;
    for (const [late, every] of [[0, 0], [0.3, 0.25], ...SLOW_HANDS.slice(0, 3)]) for (const star of sky) for (let seed = 1; seed <= 6; seed++) {
      const rng = createRng(seed * 77 + 5);
      const [side, far] = [randRange(rng, -3.1, 3.1), randRange(rng, 35, 80)];
      let plane: Plane = { ...planeAtHome(), x: star.x + Math.sin(side) * far, z: star.z + Math.cos(side) * far, y: 14, level: 14, yaw: randRange(rng, -3.1, 3.1), airborne: true, speed: PLANE.cruise };
      const child = slowly(at(star), late, every, fps);
      let was: SkyTries = NO_TRIES;
      let got = false;
      for (let i = 0; i < 150 * fps && !got; i++) {
        plane = stepPlane(plane, child(plane)!, 1 / fps, AIRFIELD_SKY).plane;
        const centre = { x: plane.x, y: plane.y + PLAYER.centerHeight, z: plane.z };
        const { tries, caught } = roundStar(was, centre, sky, [], 1 / fps);
        was = tries;
        got = caught === star.id || starsInReach(centre, sky, [], reach).includes(star.id);
      }
      if (!got) never.push(`${star.id} ${late} ${seed}`);
    }
    expect(never).toEqual([]);
  });
});
