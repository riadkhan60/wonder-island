import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { viewAngle } from "@/game/config/player";
import { DRUMMING, startDrumming } from "@/game/logic/beatAndRest";
import { DOUBLING } from "@/game/logic/doubleDew";
import { FLYING, startShimmer } from "@/game/logic/dragonflyFlight";
import { MIRRORING } from "@/game/logic/matchingWings";
import { SLICING } from "@/game/logic/petalCake";
import { PLANTING } from "@/game/logic/seedRows";
import { NPCS } from "@/game/world/garden/layout";
import { CAKE_TABLE, DEW_LEAVES, PATCH } from "@/game/world/garden/sites";
import { corners as cornersOf, bounds, paintedIn, triangles } from "@/test/models";
import { newCarry } from "../peaks/carry";
import { newShot } from "../peaks/shots";
import { buildDragonflyBody, buildSaddle, buildWing, carryOnShimmer, HINGES, SHIMMER_SEAT, shimmerPlace, wingLift, wingsShot } from "./dragonfly";
import { DRAGONFLY } from "./palette";
import {
  areaOf,
  BOARD,
  CAKE,
  cakeAside,
  cakeOutline,
  carryAtGame,
  cutterAt,
  DEW_LEAF,
  dropSpot,
  flyAway,
  gameShot,
  halvesOf,
  patchInView,
  placeAt,
  placeShown,
  placeSpot,
  quartersOf,
  seedSpot,
  sightsOf,
  squareAt,
  squareSpot,
  STAND,
  type StandingGame,
} from "./play";
import { buildSolids } from "./solids";

const GAMES: readonly StandingGame[] = ["planting", "doubling", "mirroring", "slicing", "drumming"];

describe("Seed Rows' patch", () => {
  it("keeps every seed of every size of patch on the dug earth, none on another", () => {
    const { west, east, north, south } = PATCH.ground;
    for (let rows = 1; rows <= PLANTING.mostRows; rows++) {
      for (let each = 1; each <= PLANTING.mostEach; each++) {
        const spots = Array.from({ length: rows * each }, (_, i) => seedSpot(rows, each, Math.floor(i / each), i % each));
        for (const s of spots) {
          expect(s.x).toBeGreaterThan(west + 0.8);
          expect(s.x).toBeLessThan(east - 0.8);
          expect(s.z).toBeGreaterThan(north + 0.8);
          expect(s.z).toBeLessThan(south - 6);
        }
        if (each > 1) expect(spots[1].x - spots[0].x).toBeGreaterThan(1.5);
        // A row is nearer to itself than to the next, so rows are seen as rows.
        if (rows > 1) expect(spots[each].z - spots[0].z).toBeGreaterThan(2.2);
      }
    }
  });
});

describe("the camera over the patch", () => {
  it("shows all that is planted and all that is asked for, from nearer when that is little", () => {
    const ask = { rows: 2, each: 5 };
    expect(patchInView({ round: 1, rows: 1, each: 1, ask })).toEqual({ rows: 3, each: 5 });
    expect(patchInView({ round: 1, rows: 5, each: 10, ask })).toEqual({ rows: 5, each: 10 });
    // The third round does not give away how many rows there will be.
    expect(patchInView({ round: 3, rows: 1, each: 4, ask: { rows: 3, each: 4 } })).toEqual({ rows: PLANTING.mostRows, each: 5 });
    const near = gameShot("planting", 1, 16 / 9, newShot(), { rows: 3, each: 5 });
    const far = gameShot("planting", 1, 16 / 9, newShot());
    expect(near.y).toBeLessThan(far.y - 1);
  });
});

describe("Double Dew's leaves", () => {
  it("hold all their drops, in fours, each leaf its own", () => {
    for (const side of [-1, 1] as const) {
      for (let i = 0; i < DOUBLING.most; i++) {
        const s = dropSpot(side, i);
        expect(Math.sign(s.x - DEW_LEAVES.x)).toBe(side);
        expect(Math.hypot(s.x - DEW_LEAVES.x - side * DEW_LEAF.out, s.z - DEW_LEAVES.z)).toBeLessThan(DEW_LEAF.reach);
      }
      expect(dropSpot(side, 4).z).toBeGreaterThan(dropSpot(side, 0).z);
      expect(dropSpot(side, 3).z).toBe(dropSpot(side, 0).z);
    }
  });
});

describe("Matching Wings' board", () => {
  it("mirrors the two wings across the middle, square for square, on the board", () => {
    for (const { rows, cols } of MIRRORING.rounds) {
      for (let cell = 0; cell < rows * cols; cell++) {
        const [left, right] = [squareSpot(rows, cols, cell, -1), squareSpot(rows, cols, cell, 1)];
        expect(left.x).toBeCloseTo(-right.x, 9);
        expect(left.y).toBe(right.y);
        expect(Math.abs(right.x) + 0.42).toBeLessThan(BOARD.halfWide);
        expect(Math.abs(right.y) + 0.42).toBeLessThan(BOARD.halfHigh);
      }
    }
  });

  it("finds the square under a finger, and none on Bert's wing or off the child's", () => {
    for (const { rows, cols } of MIRRORING.rounds) {
      for (let cell = 0; cell < rows * cols; cell++) {
        const s = squareSpot(rows, cols, cell, 1);
        for (const [dx, dy] of [[0, 0], [0.35, 0.35], [-0.35, -0.35]]) expect(squareAt(rows, cols, BOARD.x + s.x + dx, BOARD.y + s.y + dy)).toBe(cell);
        const other = squareSpot(rows, cols, cell, -1);
        expect(squareAt(rows, cols, BOARD.x + other.x, BOARD.y + other.y)).toBe(-1);
      }
      expect(squareAt(rows, cols, BOARD.x + 9, BOARD.y)).toBe(-1);
      expect(squareAt(rows, cols, BOARD.x + 1, BOARD.y + 5)).toBe(-1);
    }
  });

  it("flies the butterfly up and away, wings beating, all within its time", () => {
    expect(flyAway(0)).toEqual({ fold: 0, up: 0, off: 0 });
    expect(flyAway(MIRRORING.flap).up).toBeGreaterThan(5);
    expect(flyAway(MIRRORING.flap / 2).up).toBeLessThan(flyAway(MIRRORING.flap).up);
  });
});

describe("Petal Cake's parts", () => {
  it("makes two parts the same size only for a cut through the middle, whatever the shape", () => {
    for (const shape of SLICING.shapes) {
      const whole = areaOf(cakeOutline(shape));
      for (let off = -3; off <= 3; off++) {
        const [a, b] = halvesOf(shape, off * CAKE.stop).map((part) => areaOf(part.outline));
        expect(a + b).toBeCloseTo(whole, 5);
        if (off === 0) expect(a).toBeCloseTo(b, 5);
        // Plainly not the same to look at.
        else expect(Math.min(a, b) / Math.max(a, b)).toBeLessThan(0.7);
        if (off > 0) expect(a).toBeGreaterThan(b);
        expect(Math.min(a, b)).toBeGreaterThan(0);
      }
    }
  });

  it("makes four parts the same size only for a quarter turn", () => {
    for (const degrees of SLICING.angles) {
      const areas = quartersOf(degrees).map((part) => areaOf(part.outline));
      expect(areas.reduce((a, b) => a + b, 0)).toBeCloseTo(areaOf(cakeOutline("round")), 5);
      const even = Math.max(...areas) - Math.min(...areas) < 0.02;
      expect(even).toBe(degrees === 90);
    }
  });

  it("draws every part aside the way it lies from the middle", () => {
    for (const part of [...halvesOf("round", 0), ...SLICING.angles.flatMap(quartersOf)]) {
      const middle = part.outline.reduce(([x, z], c) => [x + c[0], z + c[1]], [0, 0]);
      expect(middle[0] * part.away[0] + middle[1] * part.away[1]).toBeGreaterThan(0);
    }
  });

  it("puts the cutter over the cake's middle at the fair stop, and at a right angle to the first cut at the fair turn", () => {
    for (let want = 1; want <= SLICING.stops - 2; want++) expect(cutterAt({ round: 1, at: want }).x).toBeCloseTo(cakeAside({ round: 1, want }), 9);
    expect(cutterAt({ round: 2, at: SLICING.angles.indexOf(90) }).turn).toBeCloseTo(0, 9);
  });

  it("holds the cutter along the very line it will cut", () => {
    SLICING.angles.forEach((degrees, at) => {
      const { turn } = cutterAt({ round: 2, at });
      // Its edge runs along +z, so along (sin, cos) once turned; the back of the cake is -z.
      const edge = [Math.sin(turn), -Math.cos(turn)];
      const line = [Math.cos((degrees * Math.PI) / 180), Math.sin((degrees * Math.PI) / 180)];
      expect(Math.abs(edge[0] * line[0] + edge[1] * line[1])).toBeCloseTo(1, 9);
    });
  });

  it("keeps the cake and the plate on the table", () => {
    for (let want = 1; want <= SLICING.stops - 2; want++) expect(Math.abs(cakeAside({ round: 1, want })) + CAKE.reach).toBeLessThan(2);
    expect(CAKE.aside + CAKE.reach * CAKE.served).toBeLessThan(2);
    expect(CAKE.reach * CAKE.served).toBeLessThan(CAKE.aside);
  });
});

describe("Beat and Rest's row", () => {
  it("hangs its places left to right, each found again under a finger", () => {
    for (const places of [4, 8]) {
      for (let i = 0; i < places; i++) {
        const s = placeSpot(places, i);
        expect(placeAt(places, s.x + 0.3, s.y - 0.3)).toBe(i);
        if (i > 0) expect(s.x).toBeGreaterThan(placeSpot(places, i - 1).x + 0.9);
      }
      expect(placeAt(places, placeSpot(places, 0).x - 3, placeSpot(places, 0).y)).toBe(-1);
    }
  });

  it("shows Griff's row only as the light comes to it, and the child's row all the time", () => {
    const s = { ...startDrumming(1, 3, 0), at: 1 };
    expect([0, 1, 2, 3].map((i) => placeShown(s, i, false))).toEqual([true, true, false, false]);
    expect(placeShown({ ...s, phase: "turn" }, 0, false)).toBe(false);
    expect(placeShown({ ...s, phase: "turn" }, 3, true)).toBe(true);
    expect(placeShown({ ...s, phase: "make" }, DRUMMING.places - 1, false)).toBe(true);
  });
});

describe("Milo at the garden's standing games", () => {
  it("stands on the ground by each, clear of what is solid and of every friend", () => {
    for (const id of GAMES) {
      const milo = carryAtGame(id, newCarry());
      expect(milo.pose).toBe("stand");
      for (const solid of buildSolids()) {
        const reach = solid.shape === "drum" ? solid.radius : solid.halfWide;
        expect(Math.hypot(milo.x - solid.x, milo.z - solid.z), `${id} and ${solid.of}`).toBeGreaterThan(reach + 0.4);
      }
      for (const npc of NPCS) expect(Math.hypot(milo.x - npc.x, milo.z - npc.z), `${id} and ${npc.id}`).toBeGreaterThan(1.3);
    }
    expect(STAND.slicing.x).toBeGreaterThan(CAKE_TABLE.x + 2.4);
  });

  /** Where each sight of a game is on a screen, in pixels from its left and its top. */
  const seen = (id: (typeof GAMES)[number], round: number, wide: number, high: number, planted?: Parameters<typeof gameShot>[4]) => {
    const aspect = wide / high;
    const shot = gameShot(id, round, aspect, newShot(), planted, high);
    const camera = new THREE.PerspectiveCamera(viewAngle(aspect), aspect, 0.1, 400);
    camera.position.set(shot.x, shot.y, shot.z);
    camera.lookAt(shot.lookX, shot.lookY, shot.lookZ);
    camera.updateMatrixWorld();
    return sightsOf(id, round, planted).map((p) => {
      const at = new THREE.Vector3(p.x, p.y, p.z).project(camera);
      return { x: ((at.x + 1) / 2) * wide, y: ((1 - at.y) / 2) * high };
    });
  };

  it("keeps what is played with clear of the plate, of the friend's card and words, and of the buttons", () => {
    // Measured in the running game, in pixels: how far in from the left the words reach, how far down what is written, and where the buttons begin.
    const screens = [[1280, 720, 396, 56, 617], [1024, 768, 381, 56, 665], [844, 390, 316, 56, 287], [667, 375, 252, 56, 272], [568, 320, 252, 56, 217], [360, 640, 0, 246, 448], [390, 664, 0, 246, 465]];
    for (const id of GAMES) {
      if (id === "drumming") continue;
      for (const [round, wide, high, left, top, foot] of [1, 2, 3].flatMap((r) => screens.map((screen) => [r, ...screen]))) {
        const what = `${id} ${round} on ${wide}x${high}`;
        const at = seen(id, round, wide, high);
        expect(Math.min(...at.map((p) => p.x)), what).toBeGreaterThan(left);
        expect(Math.max(...at.map((p) => p.x)), what).toBeLessThan(wide);
        expect(Math.min(...at.map((p) => p.y)), what).toBeGreaterThan(top);
        // The butterfly's squares are tapped themselves: there are no buttons under them.
        expect(Math.max(...at.map((p) => p.y)), what).toBeLessThan(id === "mirroring" ? high : foot);
      }
    }
  });

  it("keeps Griff's flowers and drum under the plate and his card, and over the button", () => {
    for (const [round, wide, high, top, bottom] of [1, 2, 3].flatMap((r) => [[1280, 720, 0.3, -0.66], [844, 390, 0.2, -0.86], [640, 360, 0.18, -0.86], [360, 640, 0.2, -0.4]].map((screen) => [r, ...screen]))) {
      const heights = seen("drumming", round, wide, high).map((p) => 1 - (2 * p.y) / high);
      expect(Math.max(...heights), `${round}`).toBeLessThan(top);
      expect(Math.min(...heights), `${round}`).toBeGreaterThan(bottom);
    }
  });

  it("comes near enough for the seeds and the leaves to be counted on a phone held sideways", () => {
    const wideOf = (at: { x: number }[]) => Math.max(...at.map((p) => p.x)) - Math.min(...at.map((p) => p.x));
    // A small patch, five in a row, and Ember's two leaves of twelve drops each.
    expect(wideOf(seen("planting", 1, 844, 390, { rows: 3, each: 5 })) / 5).toBeGreaterThan(38);
    expect(wideOf(seen("doubling", 1, 844, 390))).toBeGreaterThan(330);
  });

  it("is watched from the south, from near enough that nothing is a speck on any screen", () => {
    for (const id of GAMES) {
      for (const round of [1, 2, 3]) {
        for (const aspect of [16 / 9, 844 / 390, 360 / 640]) {
          const shot = gameShot(id, round, aspect, newShot());
          const middle = sightsOf(id, round).reduce((sum, p) => sum + p.z / sightsOf(id, round).length, 0);
          expect(shot.z, `${id} ${aspect}`).toBeGreaterThan(middle + 1);
          expect(shot.y).toBeGreaterThan(1.5);
          expect(Math.hypot(shot.x - shot.lookX, shot.y - shot.lookY, shot.z - shot.lookZ)).toBeGreaterThan(0);
          const away = Math.min(...sightsOf(id, round).map((p) => Math.hypot(p.x - shot.x, p.y - shot.y, p.z - shot.z)));
          expect(away, `${id} ${aspect}`).toBeLessThan(aspect < 1 ? 42 : 26);
        }
      }
    }
  });
});

describe("Shimmer", () => {
  it("is a long dragonfly with four wide wings, big friendly eyes, a ringed tail and a saddle to sit on", () => {
    const body = buildDragonflyBody();
    const box = bounds(cornersOf(body));
    expect(box.max.z - box.min.z).toBeGreaterThan(3);
    expect(-box.min.y).toBeLessThan(FLYING.hover);
    const eyes = paintedIn(body, DRAGONFLY.eye);
    expect(eyes.filter((p) => p.x > 0).length).toBe(eyes.filter((p) => p.x < 0).length);
    expect(bounds(eyes).min.z).toBeGreaterThan(0.9);
    expect(bounds(cornersOf(buildWing())).max.x).toBeGreaterThan(1.9);
    expect(HINGES).toHaveLength(2);
    // Milo's seat is on the saddle, not in it or over it.
    const top = Math.max(...cornersOf(buildSaddle()).filter((p) => Math.abs(p.x) < 0.1 && Math.abs(p.z - SHIMMER_SEAT[2]) < 0.15).map((p) => p.y));
    expect(SHIMMER_SEAT[1]).toBeGreaterThan(top - 0.05);
    expect(SHIMMER_SEAT[1]).toBeLessThan(top + 0.05);
    expect(triangles(body) + triangles(buildSaddle()) + 4 * triangles(buildWing())).toBeLessThan(5500);
  });

  it("beats her wings fast in the air, the back pair against the front, and holds them nearly still at rest", () => {
    const spread = (pair: number, flying: number) => {
      const lifts = Array.from({ length: 200 }, (_, i) => wingLift(i * 0.01, pair, flying));
      return Math.max(...lifts) - Math.min(...lifts);
    };
    expect(spread(0, 1)).toBeGreaterThan(0.6);
    // Never so far that a wing folds over Milo or under her.
    expect(spread(0, 1)).toBeLessThan(1.1);
    expect(spread(0, 0)).toBeLessThan(0.25);
    expect(Math.sign(wingLift(0.07, 0, 1) - 0.1)).toBe(-Math.sign(wingLift(0.07, 1, 1) - 0.1));
  });

  it("carries Milo in her seat whichever way she leans, and tips her nose up as she climbs", () => {
    const parked = startShimmer({ x: 3, y: 2, z: 4 }, 0, 0);
    const flying = { ...parked, mode: "flying" as const, climb: 4, speed: 6, lean: 0.3, yaw: 1 };
    const place = shimmerPlace(flying, 0, { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0 });
    expect(place.pitch).toBeLessThan(0);
    expect(place.roll).toBe(0.3);
    const milo = carryOnShimmer(place, flying, newCarry());
    expect(milo.pose).toBe("ride");
    expect(Math.hypot(milo.x - flying.x, milo.y - flying.y, milo.z - flying.z)).toBeCloseTo(Math.hypot(...SHIMMER_SEAT), 1);
    expect(milo.y).toBeGreaterThan(flying.y);
    expect(milo.speed).toBe(6);
  });

  it("is followed from behind and above, never from under the ground", () => {
    const shot = wingsShot({ x: 0, y: 5, z: 0 }, 0, () => 0, newShot());
    expect(shot.z).toBeLessThan(-6);
    expect(shot.y).toBeGreaterThan(6);
    expect(shot.lookZ).toBeGreaterThan(0);
    expect(wingsShot({ x: 0, y: 5, z: 0 }, 0, () => 12, newShot()).y).toBeGreaterThan(13);
  });
});
