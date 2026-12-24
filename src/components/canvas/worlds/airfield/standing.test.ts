import { describe, expect, it } from "vitest";
import { planeUp, startHighLow } from "@/game/logic/highLow";
import { startLevelLoad, type LevelLoadState } from "@/game/logic/levelLoad";
import { PLANE } from "@/game/logic/plane";
import { viewAngle } from "@/game/config/player";
import type { ShotRuntime } from "@/game/state/runtime";
import { waitingSpot } from "@/game/logic/family";
import { CARGO_PLANE, MAST, NPCS, supportHeight } from "@/game/world/airfield/layout";
import { PARKING, WAITING_SKY } from "@/game/world/airfield/sites";
import type { Point3 } from "@/game/world/types";
import { newShot } from "../peaks/shots";
import { roomOn, screenOf } from "../funfair/rooms";
import { CRATE, FREIGHTER, FREIGHTER_WINGS, holdSpot, tiltFor } from "./cargo";
import { crateSpots, inWorld, spotPoint } from "./crates";
import { MAST_BOARD, MAST_NUMBERS } from "./mast";
import { isStanding, MiloStands, sightOf, standFor, standShot, type StandingGame, waitFor } from "./standing";
import { CARD, columnsOf } from "./waiting";

const load = (more: Partial<LevelLoadState> = {}): StandingGame => ({ id: "balancing", state: { ...startLevelLoad(3, 5, 0), side: "tail", theirs: [2], crates: 2, ours: [], ...more } });

/** The screens it is looked at on: a wide one, two phones on their side, a phone and a tablet held upright. */
const SCREENS = [[1280, 720], [844, 390], [640, 360], [360, 640], [390, 664], [768, 1024]] as const;

/** Where a point is on the screen: from -1 to 1 across it, and up it. */
function seen(point: Point3, shot: ShotRuntime, aspect: number): { x: number; y: number; far: number } {
  const [dx, dy, dz] = [shot.lookX - shot.x, shot.lookY - shot.y, shot.lookZ - shot.z];
  const flat = Math.hypot(dx, dz);
  const long = Math.hypot(flat, dy);
  const [px, py, pz] = [point.x - shot.x, point.y - shot.y, point.z - shot.z];
  const far = (px * dx + py * dy + pz * dz) / long;
  const right = (px * -dz + pz * dx) / flat;
  const up = (py * flat - (dy * (px * dx + pz * dz)) / flat) / long;
  const tall = Math.tan((viewAngle(aspect) * Math.PI) / 360);
  return { x: right / (far * tall * aspect), y: up / (far * tall), far };
}

describe("where Milo stands", () => {
  it("is on the ground at his own end of the cargo plane, beside the crates that wait there, and he looks at her", () => {
    for (const side of ["nose", "tail"] as const) {
      const game = load({ side });
      const { x, y, z, yaw } = standFor(game);
      expect(y).toBeCloseTo(supportHeight(x, z), 2);
      const way = side === "nose" ? -1 : 1;
      expect(Math.sign(x - CARGO_PLANE.x)).toBe(way);
      // Clear of what she rests on, of her side, and of his crates.
      expect(Math.abs(x - CARGO_PLANE.x)).toBeGreaterThan(1.1);
      expect(z).toBeGreaterThan(CARGO_PLANE.z + FREIGHTER.halfWide + 0.9);
      for (const { spot } of crateSpots(game.state as LevelLoadState)) if (spot.on === "ground") expect(Math.hypot(spotPoint(spot, 0).x - x, spotPoint(spot, 0).z - z)).toBeGreaterThan(CRATE.half + 0.5);
      // His back is to the camera, and he is turned a little to his own end.
      expect(Math.cos(yaw)).toBeLessThan(-0.7);
      expect(Math.sign(Math.sin(yaw))).toBe(way);
    }
  });
});

describe("where the little gliders who come along wait meanwhile", () => {
  it("is a row at the other end of her, clear of Milo, of his crates and of what she rests on, and in the picture", () => {
    for (const side of ["nose", "tail"] as const) {
      const game = load({ side });
      const milo = standFor(game);
      const wait = waitFor(game);
      const row = Array.from({ length: 5 }, (_, i) => waitingSpot(wait, i)!);
      for (let i = 1; i < row.length; i++) expect(Math.hypot(row[i].x - row[i - 1].x, row[i].z - row[i - 1].z)).toBeGreaterThan(0.7);
      for (const spot of row) {
        const label = `${side} ${spot.x.toFixed(1)} ${spot.z.toFixed(1)}`;
        expect(wait.y).toBeCloseTo(supportHeight(spot.x, spot.z), 1);
        expect(Math.hypot(spot.x - milo.x, spot.z - milo.z), label).toBeGreaterThan(1.5);
        for (const crate of crateSpots(game.state as LevelLoadState)) if (crate.spot.on === "ground") expect(Math.hypot(spotPoint(crate.spot, 0).x - spot.x, spotPoint(crate.spot, 0).z - spot.z), label).toBeGreaterThan(1.5);
        expect(spot.z, label).toBeGreaterThan(CARGO_PLANE.z + FREIGHTER.halfWide + 0.9);
        for (const [wide, high] of SCREENS) {
          const at = seen({ ...spot, y: wait.y }, standShot(game, wide, high, newShot()), wide / high);
          expect(Math.abs(at.x), `${wide}x${high} ${label}`).toBeLessThan(0.97);
        }
      }
    }
  });
});

describe("Milo's way from one end of her to the other", () => {
  const [nose, tail] = (["nose", "tail"] as const).map((side) => standFor(load({ side })));

  it("begins right where he belongs", () => {
    const milo = new MiloStands();
    milo.go(nose, 1 / 60);
    expect(milo.at).toMatchObject(nose);
  });

  it("is two hops over the grass within a second and a bit, at any number of frames a second, and he looks where he goes", () => {
    for (const step of [1 / 24, 1 / 60, 1 / 144]) {
      const milo = new MiloStands();
      milo.go(nose, step);
      let [highest, turned, landed] = [0, false, 0];
      let before = { ...milo.at };
      for (let t = 0; t < 1.3; t += step) {
        milo.go(tail, step);
        const { x, y, z, yaw } = milo.at;
        const up = y - supportHeight(x, z);
        highest = Math.max(highest, up);
        if (up < 0.02 && before.y - supportHeight(before.x, before.z) >= 0.02) landed++;
        if (Math.sin(yaw) > 0.9) turned = true;
        expect(Math.hypot(x - before.x, z - before.z)).toBeLessThan(8 * step + 0.02);
        before = { ...milo.at };
      }
      expect(highest).toBeGreaterThan(0.3);
      expect(turned).toBe(true);
      expect(landed).toBeGreaterThanOrEqual(1);
      expect(milo.at.x).toBeCloseTo(tail.x, 2);
      expect(milo.at.y).toBeCloseTo(tail.y, 2);
      expect(Math.cos(milo.at.yaw - tail.yaw)).toBeGreaterThan(0.99);
    }
  });

  it("stops while the game is paused", () => {
    const milo = new MiloStands();
    milo.go(nose, 1 / 60);
    for (let i = 0; i < 20; i++) milo.go(tail, 1 / 60);
    const before = { ...milo.at };
    milo.go(tail, 0);
    expect(milo.at).toEqual(before);
  });
});

describe("the picture of Level Load", () => {
  it("shows all of her holds, both her ends and Milo with his crates, in the part of the screen that is left for it", () => {
    for (const [wide, high] of SCREENS) {
      const aspect = wide / high;
      const screen = screenOf(wide, high);
      const room = roomOn("across", screen, high, 1);
      for (const side of ["nose", "tail"] as const) {
        const game = load({ side });
        const shot = standShot(game, wide, high, newShot());
        const inRoom = (p: Point3, what: string) => {
          const { x, y } = seen(p, shot, aspect);
          const label = `${wide}x${high} ${side} ${what}`;
          expect(x, label).toBeGreaterThan(room.left - 0.01);
          expect(x, label).toBeLessThan(room.right + 0.01);
          expect(y, label).toBeGreaterThan(room.bottom - 0.01);
          expect(y, label).toBeLessThan(room.top + 0.01);
        };
        for (const tilt of [0, tiltFor(9), tiltFor(-9)]) {
          for (const z of [-5.95, 5.95]) {
            inRoom(inWorld({ x: FREIGHTER.halfWide, y: FREIGHTER.floor, z }, tilt), `floor ${z}`);
            inRoom(inWorld({ x: FREIGHTER.halfWide, y: FREIGHTER.ceiling, z }, tilt), `roof ${z}`);
          }
          // One sees which end is her nose: the glass in it is in the picture.
          inRoom(inWorld({ x: 0, y: 3.2, z: 7.1 }, tilt), "windscreen");
        }
        const milo = standFor(game);
        inRoom(milo, "his feet");
        inRoom({ ...milo, y: milo.y + 1.4 }, "his ears");
        for (const { spot } of crateSpots(game.state as LevelLoadState)) inRoom(spotPoint(spot, 0), "a crate");
      }
    }
  });

  it("shows the whole front of every crate that is in a hold, wherever that is in her", () => {
    for (const [wide, high] of SCREENS) {
      const shot = standShot(load(), wide, high, newShot());
      for (const end of ["nose", "tail"] as const) {
        for (const step of [1, 2, 3, 4]) {
          const { x, y, z } = holdSpot(end, step, 0);
          const [hold, crate] = [FREIGHTER.hold / 2, CRATE.half].map((half, i) =>
            [-half, half].map((side) => seen(inWorld({ x: i === 0 ? FREIGHTER.halfWide : x + CRATE.half, y, z: z + side }, 0), shot, wide / high).x).sort((a, b) => a - b),
          );
          expect(crate[0], `${wide}x${high} ${end} ${step}`).toBeGreaterThan(hold[0]);
          expect(crate[1], `${wide}x${high} ${end} ${step}`).toBeLessThan(hold[1]);
        }
      }
    }
  });

  it("is so near that a finger finds a hold", () => {
    for (const [wide, high] of SCREENS) {
      const shot = standShot(load(), wide, high, newShot());
      const [a, b] = [1, 2].map((step) => seen(inWorld({ x: FREIGHTER.halfWide, y: 3, z: -step * FREIGHTER.step }, 0), shot, wide / high));
      const across = (Math.abs(a.x - b.x) / 2) * wide;
      expect(across, `${wide}x${high}`).toBeGreaterThan(Math.min(wide, high) < 380 ? 29 : 32);
    }
  });

  it("looks from the south, nearly level, so that nothing hides a hold: neither her near wing, nor Milo, nor a crate that waits", () => {
    for (const [wide, high] of SCREENS) {
      for (const side of ["nose", "tail"] as const) {
        const game = load({ side });
        const shot = standShot(game, wide, high, newShot());
        expect(shot.lookX).toBeCloseTo(shot.x, 9);
        expect(shot.z).toBeGreaterThan(CARGO_PLANE.z + 12);
        // Under the tip of her near wing one still sees all of the sign in her middle, and no hold is behind it.
        const wing = inWorld({ x: FREIGHTER_WINGS.reach, y: FREIGHTER_WINGS.top - FREIGHTER_WINGS.thick, z: 0 }, 0);
        const sign = inWorld({ x: FREIGHTER.halfWide, y: 3.5, z: 0 }, 0);
        expect(seen(sign, shot, wide / high).y).toBeLessThan(seen(wing, shot, wide / high).y);
        // Of a crate in the hold behind him he hides no more than its foot, though she is tipped right down at his end; and those that wait hide nothing.
        const milo = standFor(game);
        const waiting = crateSpots(game.state as LevelLoadState).flatMap(({ spot }) => (spot.on === "ground" ? [spotPoint(spot, 0)] : []));
        for (const { at, up } of [{ at: { ...milo, y: milo.y + 1.4 }, up: 0.2 }, ...waiting.map((p) => ({ at: { ...p, y: p.y + CRATE.half }, up: 0 }))]) {
          for (const tilt of [0, tiltFor(9), tiltFor(-9)]) {
            const floor = inWorld({ x: FREIGHTER.halfWide, y: FREIGHTER.floor + up, z: CARGO_PLANE.x - at.x }, tilt);
            expect(seen(at, shot, wide / high).y, `${wide}x${high} ${side}`).toBeLessThan(seen(floor, shot, wide / high).y);
          }
        }
      }
    }
  });

  it("does not move from turn to turn: it is the same whichever end is Milo's", () => {
    for (const [wide, high] of SCREENS) expect(standShot(load({ side: "nose" }), wide, high, newShot())).toEqual(standShot(load({ side: "tail" }), wide, high, newShot()));
    expect(sightOf(load(), "wide").length).toBeGreaterThan(0);
  });
});

const call = (round = 1): StandingGame => ({ id: "landing", state: startHighLow(round, 5, 0) });

describe("High and Low", () => {
  /** How high a friend's plane is from its wheels to the top of its tail. */
  const TALL = 1.9;
  const [ground, highest] = [supportHeight(WAITING_SKY.from, WAITING_SKY.z), MAST.y + planeUp(1000) + CARD.halfHigh + CARD.gap + TALL];

  it("is played standing up as well, and none of the flying games is", () => {
    expect(isStanding(call())).toBe(true);
    expect(isStanding(load())).toBe(true);
    for (const id of ["zooming", "drawing", "posting", "spotting"] as const) expect(isStanding({ id } as unknown as StandingGame)).toBe(false);
  });

  it("has Milo beside the mast, on the ground and clear of everything, looking to where the planes wait", () => {
    const { x, y, z, yaw } = standFor(call());
    expect(y).toBeCloseTo(supportHeight(x, z), 3);
    expect(Math.hypot(x - MAST.x, z - MAST.z)).toBeGreaterThan(1.3);
    expect(Math.hypot(x - MAST.x, z - MAST.z)).toBeLessThan(5);
    for (const column of [...columnsOf(1), ...columnsOf(3)]) expect(Math.hypot(column - x, WAITING_SKY.z - z)).toBeGreaterThan(PLANE.wing + 0.6);
    const yasmin = NPCS.find((n) => n.id === "yasmin")!;
    for (const other of [yasmin, PARKING.yasmin]) expect(Math.hypot(other.x - x, other.z - z)).toBeGreaterThan(2.4);
    // North and east.
    expect(Math.cos(yaw)).toBeLessThan(-0.6);
    expect(Math.sin(yaw)).toBeGreaterThan(0.2);
  });

  it("lets the little gliders watch from a row on the grass, clear of the planes that land, of Milo and of Yasmin's own plane", () => {
    const [milo, wait] = [standFor(call()), waitFor(call())];
    for (let i = 0; i < 5; i++) {
      const spot = waitingSpot(wait, i)!;
      if (i > 0) expect(Math.hypot(spot.x - waitingSpot(wait, i - 1)!.x, spot.z - waitingSpot(wait, i - 1)!.z)).toBeGreaterThan(0.7);
      expect(Math.abs(wait.y - supportHeight(spot.x, spot.z))).toBeLessThan(0.15);
      for (const column of [...columnsOf(1), ...columnsOf(3)]) expect(Math.hypot(Math.max(0, Math.abs(spot.x - column) - PLANE.wing), Math.max(0, Math.abs(spot.z - WAITING_SKY.z) - PLANE.wing))).toBeGreaterThan(1);
      expect(Math.hypot(spot.x - milo.x, spot.z - milo.z)).toBeGreaterThan(2);
      expect(Math.hypot(spot.x - PARKING.yasmin.x, spot.z - PARKING.yasmin.z)).toBeGreaterThan(PLANE.wing + 0.6);
      for (const [wide, high] of SCREENS) {
        const at = seen({ ...spot, y: wait.y }, standShot(call(), wide, high, newShot()), wide / high);
        for (const share of [at.x, at.y]) expect(Math.abs(share), `${wide}x${high} ${i}`).toBeLessThan(1);
      }
    }
  });

  it("shows every number of the mast, every plane as high as it can be with its card, and the grass they land on, in the part of the screen that is left for it", () => {
    for (const [wide, high] of SCREENS) {
      const aspect = wide / high;
      const room = roomOn("beside", screenOf(wide, high), high, 1);
      const shot = standShot(call(), wide, high, newShot());
      const inRoom = (p: Point3, what: string) => {
        const { x, y } = seen(p, shot, aspect);
        const label = `${wide}x${high} ${what}`;
        expect(x, label).toBeGreaterThan(room.left - 0.01);
        expect(x, label).toBeLessThan(room.right + 0.01);
        expect(y, label).toBeGreaterThan(room.bottom - 0.01);
        expect(y, label).toBeLessThan(room.top + 0.01);
      };
      for (const n of MAST_NUMBERS) for (const side of [-1, 1]) for (const up of [-1, 1]) inRoom({ x: MAST.x + side * MAST_BOARD.halfWide, y: MAST.y + planeUp(n) + (up * MAST_BOARD.high) / 2, z: MAST.z }, `the board ${n}`);
      for (const round of [1, 2, 3]) {
        for (const x of columnsOf(round)) {
          for (const side of [-1, 1]) {
            inRoom({ x: x + side * CARD.halfWide, y: highest, z: WAITING_SKY.z }, "the highest plane");
            inRoom({ x: x + side * PLANE.wing, y: ground, z: WAITING_SKY.z + 1.2 }, "a plane that has landed");
          }
        }
      }
      const milo = standFor(call());
      inRoom(milo, "his feet");
      inRoom({ ...milo, y: milo.y + 1.4 }, "his ears");
    }
  });

  it("is so near that the numbers are read and a finger finds its plane", () => {
    for (const [wide, high] of SCREENS) {
      const shot = standShot(call(), wide, high, newShot());
      // A numeral is a little higher than its size says: the pen has a width.
      const [low, up] = [0, 1].map((share) => seen({ x: 37, y: MAST.y + planeUp(500) + share * (CARD.digits + 2 * CARD.weight), z: WAITING_SKY.z }, shot, wide / high).y);
      expect(((up - low) / 2) * high, `${wide}x${high}`).toBeGreaterThan(20);
      const [a, b] = columnsOf(1).map((x) => seen({ x, y: MAST.y + planeUp(500), z: WAITING_SKY.z }, shot, wide / high).x);
      expect(((b - a) / 2) * wide, `${wide}x${high}`).toBeGreaterThan(48);
    }
  });

  it("looks from the south, over the cargo plane, so nearly level that a card is as high in the picture as its number on the mast", () => {
    for (const [wide, high] of SCREENS) {
      const shot = standShot(call(), wide, high, newShot());
      expect(shot.lookX).toBeCloseTo(shot.x, 9);
      if (shot.z > CARGO_PLANE.z - 8) expect(shot.y).toBeGreaterThan(CARGO_PLANE.y + CARGO_PLANE.height + 1.5);
      for (const n of [100, 500, 1000]) {
        const [mast, card] = [MAST.x, WAITING_SKY.to].map((x) => seen({ x, y: MAST.y + planeUp(n), z: WAITING_SKY.z }, shot, wide / high).y);
        expect(card).toBeCloseTo(mast, 6);
      }
    }
  });

  it("has nothing before a plane that has landed: not Milo, not the little gliders, and not the plane Yasmin left there", () => {
    for (const [wide, high] of SCREENS) {
      const shot = standShot(call(), wide, high, newShot());
      const wheels = seen({ x: 37, y: ground, z: WAITING_SKY.z + 0.6 }, shot, wide / high).y;
      const milo = standFor(call());
      const left = seen({ x: WAITING_SKY.from - PLANE.wing, y: ground, z: WAITING_SKY.z }, shot, wide / high).x;
      expect(seen({ ...milo, x: milo.x + 0.45 }, shot, wide / high).x, `${wide}x${high} Milo`).toBeLessThan(left);
      const wait = waitFor(call());
      expect(seen({ ...wait, y: wait.y + 0.9 }, shot, wide / high).y, `${wide}x${high} the gliders`).toBeLessThan(wheels + 0.02);
      expect(seen({ ...PARKING.yasmin, y: supportHeight(PARKING.yasmin.x, PARKING.yasmin.z) + 1.35 }, shot, wide / high).y, `${wide}x${high} her plane`).toBeLessThan(wheels + 0.03);
    }
  });

  it("does not move from round to round, nor as the planes land", () => {
    for (const [wide, high] of SCREENS) for (const round of [2, 3]) expect(standShot(call(round), wide, high, newShot())).toEqual(standShot(call(1), wide, high, newShot()));
  });
});
