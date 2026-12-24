import { describe, expect, it } from "vitest";
import { airfieldPlane } from "@/game/logic/airfieldActivities";
import type { LowPlane } from "@/game/logic/lowFlight";
import { photoField, photoThing, startPhotoFlight } from "@/game/logic/photoFlight";
import { SKY_FIELD, startSkyDrawing } from "@/game/logic/skyDrawing";
import { POST_FIELD, startWorldPost } from "@/game/logic/worldPost";
import { supportHeight } from "@/game/world/airfield/layout";
import type { Point3 } from "@/game/world/types";
import { SCREENS, seen } from "@/test/screen";
import { roomOn, screenOf } from "../funfair/rooms";
import { newShot } from "../peaks/shots";
import { isLow, LOW_SIZE, type LowGame, lowShot } from "./lowShots";
import { MIDDLE } from "./planeRide";

const at = (x: number, z: number, yaw = 0): Partial<LowPlane> => ({ x, z, yaw });
const drawing = (plane: Partial<LowPlane> = {}, round = 1): LowGame => {
  const state = startSkyDrawing(round, 3, 0);
  return { id: "drawing", state: { ...state, plane: { ...state.plane, ...plane } } };
};
const posting = (plane: Partial<LowPlane> = {}): LowGame => {
  const state = startWorldPost(1, 3, 0);
  return { id: "posting", state: { ...state, plane: { ...state.plane, ...plane } } };
};
const spotting = (plane: Partial<LowPlane> = {}, round = 1): LowGame => {
  const state = startPhotoFlight(round, 3, 0);
  return { id: "spotting", state: { ...state, plane: { ...state.plane, ...plane } } };
};
const fieldOf = (game: LowGame) => (game.id === "drawing" ? SKY_FIELD : game.id === "posting" ? POST_FIELD : photoField(game.state.round));
/** The same game with her somewhere else in its sky: so far of the way to each edge. */
const flownTo = (game: LowGame, east: number, south: number): LowGame => {
  const { x, z, halfX, halfZ } = fieldOf(game);
  const plane = { ...game.state.plane, ...at(x + east * halfX, z + south * halfZ) };
  return { ...game, state: { ...game.state, plane } } as LowGame;
};
const GAMES = [drawing(), posting(), spotting(), spotting({}, 2), spotting({}, 3)];
const SHARES = [-1, -0.7, -0.35, 0, 0.35, 0.7, 1];
/** Her middle, as large as she is drawn there. */
const middleOf = (game: LowGame): Point3 => {
  const { x, y, z } = airfieldPlane(game)!;
  return { x, y: y + MIDDLE * LOW_SIZE, z };
};
const label = (game: LowGame, wide: number, high: number) => `${game.id} ${game.state.round} on ${wide}x${high}`;

describe("the games that are flown low", () => {
  it("are three, and are told from the others", () => {
    expect((["drawing", "posting", "spotting"] as const).every((id) => isLow({ id } as LowGame))).toBe(true);
    expect((["zooming", "landing", "balancing"] as const).some((id) => isLow({ id } as unknown as LowGame))).toBe(false);
  });

  it("are looked at from the south and steeply from above, just as steeply all the time, with north straight up on the screen", () => {
    for (const game of GAMES) {
      for (const [wide, high] of SCREENS) {
        for (const [east, south] of [[0, 0], [1, -1], [-0.6, 0.9]]) {
          const shot = lowShot(flownTo(game, east, south), wide, high, newShot());
          expect(shot.lookX).toBeCloseTo(shot.x, 6);
          expect(shot.lookZ).toBeLessThan(shot.z);
          const down = Math.atan2(shot.y - shot.lookY, shot.z - shot.lookZ);
          expect(down, label(game, wide, high)).toBeCloseTo(1.12, 2);
          // And it is well over whatever stands about, and over her.
          expect(shot.y).toBeGreaterThan(middleOf(game).y + 12);
        }
      }
    }
  });

  it("keep her in the part of the screen that is left for the game, wherever in its sky she flies", () => {
    for (const game of GAMES) {
      for (const [wide, high] of SCREENS) {
        const room = roomOn("beside", screenOf(wide, high), high, 2);
        for (const east of SHARES) {
          for (const south of SHARES) {
            const flown = flownTo(game, east, south);
            const { x, y } = seen(middleOf(flown), lowShot(flown, wide, high, newShot()), wide / high);
            const what = `${label(game, wide, high)}, ${east} east and ${south} south`;
            // Out over the sea round the picture, which stands still, she may fly a little way behind the cards.
            const over = game.id === "drawing" ? 0.36 : 0.01;
            expect(x, what).toBeGreaterThan(room.left - over);
            expect(x, what).toBeLessThan(room.right + over);
            expect(y, what).toBeGreaterThan(room.bottom - over);
            expect(y, what).toBeLessThan(room.top + over);
            expect(Math.max(Math.abs(x), Math.abs(y)), what).toBeLessThan(1);
          }
        }
      }
    }
  });

  it("show her big enough to see which way she goes", () => {
    for (const game of GAMES) {
      for (const [wide, high] of SCREENS) {
        const flown = flownTo(game, 0.2, -0.3);
        const [left, right] = [-2, 2].map((side) => {
          const middle = middleOf(flown);
          return seen({ ...middle, x: middle.x + side * LOW_SIZE }, lowShot(flown, wide, high, newShot()), wide / high).x;
        });
        expect(((right - left) / 2) * wide, label(game, wide, high)).toBeGreaterThan(35);
      }
    }
  });
});

describe("Sky Drawing's picture", () => {
  it("is seen whole, every number of every round in the room for it, with the camera quite still", () => {
    for (const [wide, high] of SCREENS) {
      const room = roomOn("beside", screenOf(wide, high), high, 2);
      const still = lowShot(drawing(), wide, high, newShot());
      for (const [east, south] of [[1, 1], [-1, 0.3], [0, -1]]) expect(lowShot(flownTo(drawing(), east, south), wide, high, newShot())).toEqual(still);
      for (const round of [1, 2, 3]) {
        for (let seed = 1; seed < 9; seed++) {
          for (const { x, z, n } of startSkyDrawing(round, seed, 0).puffs) {
            for (const [dx, dz] of [[-3.4, 0], [3.4, 0], [0, -3], [0, 3]]) {
              const spot = seen({ x: x + dx, y: SKY_FIELD.height, z: z + dz }, still, wide / high);
              const what = `${n} of round ${round} on ${wide}x${high}`;
              expect(spot.x, what).toBeGreaterThan(room.left - 0.01);
              expect(spot.x, what).toBeLessThan(room.right + 0.01);
              expect(spot.y, what).toBeGreaterThan(room.bottom - 0.01);
              expect(spot.y, what).toBeLessThan(room.top + 0.01);
            }
          }
        }
      }
    }
  });
});

describe("the view of what lies under her", () => {
  it("goes along with her smoothly, never faster than she flies, and shows as much ahead of her wherever she turns", () => {
    for (const game of GAMES.slice(1)) {
      for (const [wide, high] of SCREENS) {
        let before = lowShot(flownTo(game, -1, -1), wide, high, newShot());
        const { halfX, halfZ } = fieldOf(game);
        for (let share = -0.95; share <= 1; share += 0.05) {
          const shot = lowShot(flownTo(game, share, share), wide, high, newShot());
          expect(shot.x - before.x).toBeGreaterThanOrEqual(0);
          expect(shot.x - before.x).toBeLessThan(0.05 * halfX + 1e-6);
          expect(shot.z - before.z).toBeGreaterThanOrEqual(0);
          expect(shot.z - before.z).toBeLessThan(0.05 * halfZ + 1e-6);
          before = shot;
        }
      }
    }
  });

  it("follows her only part of the way: at the edge of her sky she is near the edge of the picture, so that the child sees how far out she is", () => {
    for (const game of GAMES.slice(1)) {
      for (const [wide, high] of SCREENS) {
        const room = roomOn("beside", screenOf(wide, high), high, 2);
        const at = (east: number, south: number) => {
          const flown = flownTo(game, east, south);
          return seen(middleOf(flown), lowShot(flown, wide, high, newShot()), wide / high);
        };
        expect((at(1, 0).x - at(-1, 0).x) / (room.right - room.left), label(game, wide, high)).toBeGreaterThan(0.28);
        expect((at(0, -1).y - at(0, 1).y) / (room.top - room.bottom), label(game, wide, high)).toBeGreaterThan(0.22);
      }
    }
  });

  it("is the same in each of Photo Flight's three skies, wherever on the island they are", () => {
    for (const [wide, high] of SCREENS) {
      for (const [east, south] of [[0, 0], [1, -1], [-1, 1]]) {
        const [first, ...others] = [1, 2, 3].map((round) => {
          const flown = flownTo(spotting({}, round), east, south);
          const [shot, { x, z }] = [lowShot(flown, wide, high, newShot()), flown.state.plane];
          return [shot.x - x, shot.y, shot.z - z, shot.lookX - x, shot.lookY, shot.lookZ - z];
        });
        for (const each of others) each.forEach((value, i) => expect(value, `${wide}x${high}, ${east} east and ${south} south`).toBeCloseTo(first[i], 6));
      }
    }
  });

  it("of the World Garden reaches from its northern shore to its southern one at once, on every screen that is not upright", () => {
    for (const [wide, high] of SCREENS.filter(([w, h]) => w > h)) {
      for (const east of SHARES) {
        const shot = lowShot(flownTo(posting(), east, 0), wide, high, newShot());
        for (const z of [POST_FIELD.z - 28, POST_FIELD.z + 28]) expect(Math.abs(seen({ x: shot.x, y: 0.2, z }, shot, wide / high).y), `${wide}x${high}`).toBeLessThan(1);
      }
    }
  });

  it("of Photo Flight has the whole frame of the biggest photo on the screen, right under her, wherever a thing is that is asked for", () => {
    for (const round of [1, 2, 3]) {
      for (const [wide, high] of SCREENS) {
        const room = roomOn("beside", screenOf(wide, high), high, 2);
        for (const id of ["heart", "star", "spiral", "cargo", "pier", "lighthouse"] as const) {
          const { x, z, half } = photoThing(id);
          if (round > 1) continue;
          const shot = lowShot(spotting(at(x, z), round), wide, high, newShot());
          for (const [dx, dz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
            const corner = seen({ x: x + dx * half, y: supportHeight(x, z), z: z + dz * half }, shot, wide / high);
            const what = `${id} on ${wide}x${high}`;
            expect(corner.x, what).toBeGreaterThan(room.left - 0.06);
            expect(corner.x, what).toBeLessThan(room.right + 0.06);
            expect(corner.y, what).toBeGreaterThan(-0.97);
            expect(corner.y, what).toBeLessThan(room.top + 0.06);
          }
        }
      }
    }
  });
});
