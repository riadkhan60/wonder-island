import { describe, expect, it } from "vitest";
import { PLAYER, viewAngle } from "@/game/config/player";
import { RUNWAY } from "@/game/world/airfield/sites";
import { getWorld } from "@/game/world/worlds";
import { SCREENS, seen } from "@/test/screen";
import { EVERYBODY, EXTRAS, HOSTS } from "./cast";
import { GREAT_CLOUD, GREAT_STEPS, PHOTO_FRAME, PHOTO_PLACES, STAR, onTheSteps, photoShot, type PhotoPlace } from "./photo";
import { sizeOf } from "./sizes";

const ground = getWorld("airfield").groundHeight(STAR.x, STAR.z);
const standing = PHOTO_PLACES.filter((place) => !place.flies);
const shapes = [...SCREENS.map(([wide, high]) => wide / high), 390 / 844, 21 / 9];

/** What somebody's face covers: a disc at the top of them, as seen from in front. */
function face({ who, x, y, z }: PhotoPlace): { x: number; y: number; z: number; round: number } {
  const { wide, tall } = sizeOf(who);
  const round = Math.min(0.6, wide * 0.8, tall * 0.4);
  return { x, y: y + tall - round, z, round };
}

describe("on the big photograph", () => {
  it("everybody has a place, the airfield's own friends and Lola's lambs too", () => {
    expect(PHOTO_PLACES.map((place) => place.who.id).sort()).toEqual([...EVERYBODY, ...HOSTS, ...EXTRAS].map((one) => one.id).sort());
    expect(PHOTO_PLACES).toHaveLength(218);
  });

  it("nobody stands in anybody", () => {
    standing.forEach((a, i) =>
      standing.slice(i + 1).forEach((b) => {
        const [one, other] = [sizeOf(a.who), sizeOf(b.who)];
        const names = `${a.who.id} and ${b.who.id}`;
        // Side by side with a little air; one behind the other as close as their round bodies let them, their tails in the soft cloud.
        if (a.row === b.row) expect(Math.abs(a.x - b.x), names).toBeGreaterThan(0.94 * (one.wide + other.wide));
        else expect(Math.abs(a.z - b.z), names).toBeGreaterThan(0.95);
      }),
    );
  });

  it("the little ones are in front and the tall ones at the back, nobody behind anybody taller", () => {
    for (const a of standing) {
      for (const b of standing) {
        if (a.row >= b.row) continue;
        expect(b.z).toBeLessThan(a.z);
        expect(b.y).toBeGreaterThanOrEqual(a.y);
        expect(sizeOf(b.who).tall, `${b.who.id} behind ${a.who.id}`).toBeGreaterThanOrEqual(sizeOf(a.who).tall);
      }
    }
    expect(standing.filter((place) => place.row === 0).every((place) => place.who.kind === "little")).toBe(true);
  });

  it("brothers and sisters stand together", () => {
    const little = standing.filter((place) => place.who.kind === "little");
    for (const one of little) {
      const family = little.filter((other) => other.who.world === one.who.world && other !== one);
      const nearest = Math.min(...family.map((other) => Math.hypot(other.x - one.x, other.z - one.z)));
      // Milo's place may be between two of them.
      expect(nearest, one.who.id).toBeLessThan(one.row === 0 && Math.abs(one.x) < 2.5 ? 4.2 : 1.6);
    }
  });

  it("they all stand on something: the runway, or a step of the great cloud", () => {
    for (const { who, x, y, z, row } of standing) {
      expect(y, who.id).toBeCloseTo(row === 0 ? ground : onTheSteps(x, z), 5);
      expect(y, who.id).toBeGreaterThan(ground - 0.01);
      // Nor with a shoulder over the end of it.
      if (row > 0) expect(onTheSteps(x + Math.sign(x) * sizeOf(who).wide, z), who.id).toBeCloseTo(y, 5);
    }
  });

  it("they all look into the camera, those at the sides turned a little to the middle", () => {
    for (const { who, x, yaw } of PHOTO_PLACES) {
      expect(Math.abs(yaw), who.id).toBeLessThan(0.5);
      if (Math.abs(x) > 1) expect(Math.sign(yaw), who.id).toBe(-Math.sign(x));
    }
  });

  it("the dragonflies hover over the ends of the rows", () => {
    const flying = PHOTO_PLACES.filter((place) => place.flies);
    expect(flying.map((place) => place.who.name).sort()).toEqual(["Glint", "Shimmer", "Sunbeam", "Twizzle"]);
    for (const { who, x, y, z } of flying) {
      const heads = standing.filter((place) => Math.abs(place.x - x) < sizeOf(who).wide + sizeOf(place.who).wide).map((place) => place.y + sizeOf(place.who).tall);
      expect(y - sizeOf(who).tall / 2, who.id).toBeGreaterThan(Math.max(...heads) + 0.4);
      expect(z).toBeLessThan(GREAT_STEPS[0].front);
    }
  });

  it("there is a gap in the middle of the front row, with the star in front of it, for the one who is missing", () => {
    expect(STAR.x).toBe(0);
    for (const { who, x, z } of standing) {
      expect(Math.hypot(x - STAR.x, z - STAR.z), who.id).toBeGreaterThan(1.4);
      if (z > STAR.z - 1.5) expect(Math.abs(x) - sizeOf(who).wide, who.id).toBeGreaterThan(0.8);
    }
    // Right in front of the cloud, and on the runway, so that there is nothing to climb.
    expect(onTheSteps(STAR.x, STAR.z)).toBe(-Infinity);
    expect(STAR.z - GREAT_STEPS[0].front).toBeLessThan(2);
    expect(Math.abs(STAR.z - RUNWAY.z)).toBeLessThan(RUNWAY.halfWidth);
  });
});

describe("the great cloud's steps", () => {
  it("go up from the front to the back, each no higher than Milo can hop", () => {
    const hop = PLAYER.jumpSpeed ** 2 / (2 * PLAYER.gravity);
    let [top, back] = [ground, GREAT_STEPS[0].front];
    for (const step of GREAT_STEPS) {
      expect(step.front).toBeCloseTo(back, 5);
      expect(step.back).toBeLessThan(step.front - 0.8);
      expect(step.top - top).toBeGreaterThan(0.3);
      expect(step.top - top).toBeLessThan(hop * 0.75);
      [top, back] = [step.top, step.back];
    }
    expect(GREAT_STEPS).toHaveLength(11);
  });

  it("are as high as they say, and nowhere else", () => {
    for (const { front, back, half, top } of GREAT_STEPS) {
      const middle = (front + back) / 2;
      for (const x of [0, half - 0.05, -half + 0.05]) expect(onTheSteps(x, middle)).toBe(top);
      for (const x of [half + 0.05, -half - 0.05]) expect(onTheSteps(x, middle)).toBeLessThan(top);
    }
    expect(onTheSteps(0, GREAT_STEPS[0].front + 0.05)).toBe(-Infinity);
    expect(onTheSteps(0, 40)).toBe(-Infinity);
  });

  it("belong to a cloud that reaches beyond them on every side and stands up behind the last row", () => {
    for (const { back, half } of GREAT_STEPS) {
      expect(half).toBeLessThan(GREAT_CLOUD.half);
      expect(back).toBeGreaterThan(GREAT_CLOUD.back);
    }
    const heads = standing.map((place) => place.y + sizeOf(place.who).tall);
    expect(GREAT_CLOUD.top).toBeGreaterThan(Math.max(...heads) + 2);
    // It lies on the flat ground about the runway, off the slope to the lagoon.
    const { groundHeight } = getWorld("airfield");
    for (const x of [-GREAT_CLOUD.half, 0, GREAT_CLOUD.half]) for (const z of [GREAT_CLOUD.back, GREAT_STEPS[0].front]) expect(groundHeight(x, z)).toBeCloseTo(ground, 1);
  });
});

describe("Quinn's camera", () => {
  it("has everybody in the picture, on every screen, and fills it with them", () => {
    for (const aspect of shapes) {
      const shot = { ...photoShot(aspect) };
      const spots = PHOTO_PLACES.flatMap(({ who, x, y, z }) => {
        const { wide, tall } = sizeOf(who);
        return [
          { x: x - wide, y, z },
          { x: x + wide, y: y + tall, z },
        ];
      }).map((point) => seen(point, shot, aspect));
      for (const spot of spots) {
        expect(Math.abs(spot.x)).toBeLessThan(0.97);
        expect(Math.abs(spot.y)).toBeLessThan(0.93);
        expect(spot.far).toBeGreaterThan(6);
      }
      const reach = [Math.max(...spots.map((spot) => Math.abs(spot.x))), Math.max(...spots.map((spot) => spot.y)) - Math.min(...spots.map((spot) => spot.y))];
      expect(Math.max(reach[0], reach[1] / 2), `${aspect}`).toBeGreaterThan(0.68);
    }
  });

  it("sees everybody's face", () => {
    for (const aspect of shapes) {
      const shot = photoShot(aspect);
      const tall = Math.tan((viewAngle(aspect) * Math.PI) / 360);
      const faces = PHOTO_PLACES.map((place) => {
        const { round, ...middle } = face(place);
        const at = seen(middle, shot, aspect);
        // In shares of the screen's height, both ways.
        return { id: place.who.id, x: at.x * aspect, y: at.y, far: at.far, round: round / (at.far * tall) };
      });
      for (const one of faces) {
        let hidden = 0;
        const nearer = faces.filter((other) => other.far < one.far - 0.3 && Math.hypot(other.x - one.x, other.y - one.y) < other.round + one.round);
        const spots = [[0, 0], ...[0.45, 0.9].flatMap((r) => Array.from({ length: 12 }, (_, i) => [r * Math.cos((i * Math.PI) / 6), r * Math.sin((i * Math.PI) / 6)]))];
        for (const [dx, dy] of spots) if (nearer.some((other) => Math.hypot(one.x + dx * one.round - other.x, one.y + dy * one.round - other.y) < other.round)) hidden++;
        expect(hidden / spots.length, `${one.id} at ${aspect}`).toBeLessThan(0.3);
      }
    }
  });

  it("stands over the ground, looks straight at them and is held level", () => {
    for (const aspect of shapes) {
      const shot = photoShot(aspect);
      expect(shot.x).toBe(0);
      expect(shot.lookX).toBe(0);
      expect(shot.y).toBeGreaterThan(ground + 3);
      expect(shot.lookZ).toBeLessThan(shot.z - 10);
      expect(Math.abs(shot.y - shot.lookY)).toBeLessThan(5);
      // Between the tower and the terminal at the furthest.
      expect(shot.z).toBeLessThan(46);
    }
  });

  it("cuts a picture out of the screen that holds them all, and the face of the great cloud", () => {
    for (const { who, x, y, z } of PHOTO_PLACES) {
      const { wide, tall } = sizeOf(who);
      expect(Math.abs(x) + wide, who.id).toBeLessThan(PHOTO_FRAME.half);
      expect(y, who.id).toBeGreaterThanOrEqual(PHOTO_FRAME.bottom);
      expect(y + tall, who.id).toBeLessThan(PHOTO_FRAME.top);
      expect(z).toBeLessThan(PHOTO_FRAME.front);
    }
    expect(PHOTO_FRAME.top).toBeGreaterThanOrEqual(GREAT_CLOUD.top);
  });
});
