import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { viewAngle } from "@/game/config/player";
import { answerActivity, pressActivity, tickActivity, type ActivityGame } from "@/game/logic/activities";
import { sharesHelp, startShares } from "@/game/logic/fairShares";
import { COINS, shopHelp, startShop, WARES } from "@/game/logic/harbourShop";
import { berthHelp, startBerth } from "@/game/logic/measureBerth";
import { CATCH, startTally, tallyHelp } from "@/game/logic/tallyCatch";
import { SHOP, WHARF_EAST, WHARF_WEST, supportHeight } from "@/game/world/harbour/layout";
import { apart } from "@/test/colours";
import { bounds, corners, paintedIn, ready, reads, triangles } from "@/test/models";
import { newShot } from "../peaks/shots";
import { buildCatch, buildCatchTable, buildCoin, buildCoinTray, buildEndPole, buildMark, buildPriceBoard, buildTallyBoard, buildUnit, buildWare, standingText } from "./gamePieces";
import { COIN_LOOK, PAINT } from "./palette";
import { berthStart, boatTapped, isQuayGame, miloAt, mostOf, quayShot, SHARE_WATER, shareBoatX, quayThings, sightsOf, type QuayGame, type Thing } from "./quayKit";

const SEEDS = [1, 2, 3, 4, 5, 6];
const begin = (id: QuayGame["id"], round: number, seed: number): QuayGame => {
  switch (id) {
    case "paying":
      return { id, state: startShop(round, seed, 0) };
    case "sharing":
      return { id, state: startShares(round, seed, 0) };
    case "mooring":
      return { id, state: startBerth(round, seed, 0) };
    case "tallying":
      return { id, state: startTally(round, seed, 0) };
  }
};
const IDS = ["paying", "sharing", "mooring", "tallying"] as const;

/** The next thing a child who does well would do. */
function step(game: QuayGame): ActivityGame {
  const lit = { lit: true } as const;
  switch (game.id) {
    case "paying": {
      const help = shopHelp({ ...game.state, ...lit });
      return typeof help === "number" ? answerActivity(game, help).game : pressActivity(game, help === "back" ? "down" : "go").game;
    }
    case "sharing": {
      const help = sharesHelp({ ...game.state, ...lit });
      if (!help) return game;
      if (help.do === "answer") return answerActivity(game, help.answer).game;
      if (help.do === "fair") return pressActivity(game, "go").game;
      return pressActivity(game.state.at === help.boat ? game : { ...game, state: { ...game.state, at: help.boat } }, help.do === "load" ? "up" : "down").game;
    }
    case "mooring": {
      const help = berthHelp({ ...game.state, ...lit });
      if (!help) return game;
      if (help.do === "answer") return answerActivity(game, help.answer).game;
      return pressActivity(game, help.do === "lay" ? "right" : help.do === "lift" ? "left" : "go").game;
    }
    case "tallying": {
      const help = tallyHelp({ ...game.state, ...lit });
      return help === null ? game : answerActivity(game, help).game;
    }
  }
}

/** Every state of a whole round played well. */
function* played(id: QuayGame["id"], round: number, seed: number): Generator<QuayGame> {
  let game: ActivityGame = begin(id, round, seed);
  for (let i = 0; i < 4000 && game.state.phase !== "done"; i++) {
    if (!isQuayGame(game)) return;
    yield game;
    if (game.state.phase === "play") game = step(game);
    game = tickActivity(game, i * 0.1, { steer: 0, throttle: 0, brake: 0, milo: { x: 0, z: 0 } } as never).game;
  }
  expect(game.state.phase).toBe("done");
}

const of = (things: readonly Thing[], kind: Thing["kind"]) => things.filter((t) => t.kind === kind);

describe("what the quay's games are played with", () => {
  it.each(IDS)("%s: every thing has a name of its own, a finite place, and room among its kind, through every round", (id) => {
    for (const round of [1, 2, 3]) {
      for (const seed of SEEDS) {
        for (const game of played(id, round, seed)) {
          const things = quayThings(game);
          expect(new Set(things.map((t) => t.key)).size).toBe(things.length);
          const counts = new Map<string, number>();
          for (const t of things) {
            for (const v of [t.x, t.y, t.z]) expect(Number.isFinite(v)).toBe(true);
            counts.set(t.kind, (counts.get(t.kind) ?? 0) + 1);
          }
          for (const [kind, n] of counts) expect(n, kind).toBeLessThanOrEqual(mostOf(kind as Thing["kind"]));
        }
      }
    }
  }, 60000);

  it("shows at the shop the thing for sale, its price in numbers from left to right, and every coin put down", () => {
    for (const round of [1, 2, 3]) {
      for (const seed of SEEDS) {
        for (const game of played("paying", round, seed)) {
          if (game.id !== "paying") return;
          const { state } = game;
          const things = quayThings(game);
          expect(of(things, `ware-${state.ware}`)).toHaveLength(1);
          // The child looks south, so further right is further west.
          const digits = things.filter((t) => t.kind.startsWith("digit-")).sort((a, b) => b.x - a.x);
          expect(digits.map((t) => t.kind.slice(6)).join("")).toBe(String(state.price));
          for (const coin of COINS) expect(of(things, `coin-${coin}`)).toHaveLength(state.counter.filter((c) => c === coin).length + (state.paid === coin ? 1 : 0));
        }
      }
    }
  });

  it("lays twelve coins of the biggest kind on the tray without one on top of another", () => {
    const game = begin("paying", 2, 1);
    if (game.id !== "paying") return;
    const coins = of(quayThings({ ...game, state: { ...game.state, counter: Array.from({ length: 12 }, () => 20 as const) } }), "coin-20");
    expect(coins).toHaveLength(12);
    coins.forEach((a, i) => coins.slice(i + 1).forEach((b) => expect(Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z)).toBeGreaterThan(0.36)));
    for (const c of coins) expect(Math.abs(c.x - SHOP.x)).toBeLessThan(1.9);
  });

  it("shows every crate there is to share, on the wharf or in its own boat, and none in two places", () => {
    for (const round of [1, 2, 3]) {
      for (const seed of SEEDS) {
        for (const game of played("sharing", round, seed)) {
          if (game.id !== "sharing") return;
          const crates = of(quayThings(game), "crate");
          expect(crates).toHaveLength(game.state.crates);
          expect(crates.filter((c) => c.z > WHARF_WEST.z - 2.5)).toHaveLength(game.state.left);
          for (const [i, a] of crates.entries()) for (const b of crates.slice(i + 1)) expect(Math.abs(a.x - b.x) > 0.7 || Math.abs(a.z - b.z) > 0.55).toBe(true);
          const boats = of(quayThings(game), "bow");
          expect(boats).toHaveLength(game.state.boats.length);
          boats.forEach((boat, b) => expect(crates.filter((c) => c.z < WHARF_WEST.z - 2.5 && Math.abs(c.x - boat.x) < 0.9)).toHaveLength(game.state.boats[b]));
        }
      }
    }
  });

  it("makes a row of crates just as long as the boat when it measures right, and boxes half as long", () => {
    for (const round of [1, 2, 3]) {
      for (const seed of SEEDS) {
        for (const game of played("mooring", round, seed)) {
          if (game.id !== "mooring" || berthHelp({ ...game.state, lit: true })?.do !== "measured") continue;
          const things = quayThings(game);
          const unit = of(things, game.state.unit).filter((t) => t.key.startsWith(`laid-${round === 3 ? 0 : game.state.boat}`));
          const long = (unit[0].size ?? 1) * (game.state.unit === "box" ? 0.5 : 1);
          const poles = of(things, "pole").map((p) => p.x);
          expect(Math.min(...unit.map((t) => t.x)) - long / 2).toBeCloseTo(Math.min(...poles), 5);
          expect(Math.max(...unit.map((t) => t.x)) + long / 2).toBeCloseTo(Math.max(...poles), 5);
          // The poles stand level with the ends of the boat that is measured.
          const hull = things.filter((t) => t.key.startsWith(`boat-${game.state.dealt.length}-${game.state.boat}-`));
          expect(hull).toHaveLength(game.state.boats[game.state.boat]);
          expect(Math.min(...hull.map((t) => t.x)) - hull[0].size! / 2).toBeCloseTo(Math.min(...poles), 5);
          expect(Math.max(...hull.map((t) => t.x)) + hull[0].size! / 2).toBeCloseTo(Math.max(...poles), 5);
          for (const x of poles) expect(Math.abs(x - WHARF_EAST.x)).toBeLessThan(13);
          expect(berthStart(game.state.boats)).toBeCloseTo(Math.min(...poles), 5);
        }
      }
    }
  });

  it("makes a mark for each thing marked, then a chart with a picture for each, one step apart in every row", () => {
    for (const round of [1, 2, 3]) {
      for (const seed of SEEDS) {
        for (const game of played("tallying", round, seed)) {
          if (game.id !== "tallying") return;
          const { state } = game;
          const things = quayThings(game);
          const total = state.marks.reduce((a, b) => a + b, 0);
          if (state.asking === null) {
            expect(of(things, "mark")).toHaveLength(total);
            expect(of(things, "mark").filter((m) => m.lean)).toHaveLength(state.marks.reduce((n, m) => n + Math.floor(m / 5), 0));
            continue;
          }
          expect(of(things, "mark")).toHaveLength(0);
          const firsts = CATCH.map((item, r) => {
            const row = things.filter((t) => t.key.startsWith(`chart-${item}-`)).map((t) => t.x);
            expect(row).toHaveLength(state.marks[r]);
            for (let i = 2; i < row.length; i++) expect(row[i] - row[i - 1]).toBeCloseTo(row[1] - row[0], 6);
            return row[0];
          });
          expect(new Set(firsts.map((x) => x.toFixed(4))).size).toBe(1);
        }
      }
    }
  });
});

describe("the pieces", () => {
  it("are painted and not too costly", () => {
    const all = [...COINS.map(buildCoin), ...WARES.map(buildWare), ...CATCH.map(buildCatch), buildCoinTray(), buildEndPole(), buildMark(), buildPriceBoard(), buildUnit("crate"), buildUnit("box"), buildCatchTable(), buildTallyBoard(), standingText("8", 1, PAINT.navy)];
    for (const g of all) {
      ready(g);
      expect(triangles(g)).toBeLessThan(1600);
    }
  });

  it("have coins of five sizes and colours, each with its own number the right way round", () => {
    COINS.forEach((coin, i) => {
      const ink = paintedIn(buildCoin(coin), PAINT.navy);
      const size = COIN_LOOK[coin].radius * 1.1;
      expect(reads(ink, new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 0, -1), String(coin), { size, weight: COIN_LOOK[coin].radius * 0.11 }), `${coin}`).toBe(true);
      for (const other of COINS.slice(i + 1)) {
        expect(COIN_LOOK[other].radius).toBeGreaterThan(COIN_LOOK[coin].radius);
        expect(apart(COIN_LOOK[coin].face, COIN_LOOK[other].face)).toBeGreaterThan(0.06);
      }
    });
  });

  it("have a crate just one long and a box just half", () => {
    const long = (unit: "crate" | "box") => {
      const box = bounds(corners(buildUnit(unit)));
      return box.max.x - box.min.x;
    };
    expect(long("crate")).toBeGreaterThan(0.94);
    expect(long("crate")).toBeLessThanOrEqual(1);
    expect(long("box")).toBeGreaterThan(0.44);
    expect(long("box")).toBeLessThanOrEqual(0.5);
  });
});

describe("tapping a boat at Fair Shares", () => {
  it("finds the boat under the finger, or the nearest one a little beside it, and none far from them all", () => {
    for (const count of [2, 3, 4]) {
      for (let b = 0; b < count; b++) {
        const x = shareBoatX(b, count);
        for (const beside of [0, -0.9, 0.9]) expect(boatTapped(count, x + beside)).toBe(b);
        expect(Math.abs(x - SHARE_WATER.x) + 1).toBeLessThan(SHARE_WATER.width / 2);
      }
      expect(boatTapped(count, shareBoatX(0, count) - 3)).toBe(-1);
      expect(boatTapped(count, shareBoatX(count - 1, count) + 3)).toBe(-1);
    }
  });
});

describe("how the quay's games are looked at", () => {
  /**
   * Screens, and what is written on them in pixels: how far down the friend's
   * words reach, and how far up from the bottom each game's buttons do. On a
   * computer the card of keys lies under them, and takes the same room
   * however small the window is.
   */
  const keys = { words: 231, buttons: { paying: 219, sharing: 219, mooring: 190, tallying: 179 } } as const;
  const touch = (words: number, buttons: number, two = buttons) => ({ words, buttons: { paying: two, sharing: two, mooring: buttons, tallying: buttons } });
  const SCREENS = [
    { width: 1280, height: 720, ...keys },
    { width: 1366, height: 650, ...keys },
    { width: 1024, height: 600, ...keys },
    { width: 1920, height: 1080, ...keys },
    { width: 1024, height: 768, ...touch(231, 120) },
    { width: 844, height: 390, ...touch(114, 98) },
    { width: 640, height: 360, ...touch(114, 92) },
    { width: 360, height: 640, ...touch(206, 111, 192) },
    { width: 390, height: 844, ...touch(206, 111, 197) },
    { width: 768, height: 1024, ...touch(309, 120) },
  ] as const;

  /** The camera a game is looked at with on a screen. */
  function eye(game: QuayGame, { width, height }: { width: number; height: number }): THREE.PerspectiveCamera {
    const aspect = width / height;
    const shot = quayShot(game, width, height, newShot());
    expect(shot.y).toBeGreaterThan(supportHeight(shot.x, shot.z) + 1);
    const camera = new THREE.PerspectiveCamera(viewAngle(aspect), aspect, 0.1, 400);
    camera.position.set(shot.x, shot.y, shot.z);
    camera.lookAt(shot.lookX, shot.lookY, shot.lookZ);
    camera.updateMatrixWorld();
    return camera;
  }
  /** Where a point is on a screen, in pixels from its left and its top. */
  const pixel = (camera: THREE.Camera, { width, height }: { width: number; height: number }, p: { x: number; y: number; z: number }) => {
    const seen = new THREE.Vector3(p.x, p.y, p.z).project(camera);
    return { x: ((seen.x + 1) / 2) * width, y: ((1 - seen.y) / 2) * height };
  };

  it.each(IDS)("%s: everything it is played with is on every screen, clear of the plate and the buttons", (id) => {
    for (const round of [1, 2, 3]) {
      for (const seed of SEEDS) {
        const game = begin(id, round, seed);
        for (const screen of SCREENS) {
          const camera = eye(game, screen);
          for (const p of sightsOf(game).played) {
            const at = pixel(camera, screen, p);
            const what = `${id} ${screen.width}x${screen.height}`;
            expect(at.x, what).toBeGreaterThan(0);
            expect(at.x, what).toBeLessThan(screen.width);
            expect(at.y, what).toBeGreaterThan(screen.words);
            expect(at.y, what).toBeLessThan(screen.height - screen.buttons[id]);
          }
        }
      }
    }
  });

  it("sharing: every crate that waits on the wharf can be seen and counted over the buttons, however many there are", () => {
    for (const [round, most] of [[1, 10], [2, 12], [3, 15]] as const) {
      // The biggest pile the round can ask for.
      const seed = Array.from({ length: 400 }, (_, i) => i + 1).find((s) => startShares(round, s, 0).crates === most);
      expect(seed, `round ${round}`).toBeDefined();
      const game = begin("sharing", round, seed!);
      const pile = quayThings(game).filter((t) => t.key.startsWith("spare-"));
      expect(pile).toHaveLength(most);
      for (const screen of SCREENS) {
        const camera = eye(game, screen);
        for (const crate of pile) {
          for (const [x, y, z] of [[-1, 0, 1], [1, 0, 1], [-1, 1, -1], [1, 1, -1]]) {
            const half = crate.size! / 2;
            const at = pixel(camera, screen, { x: crate.x + x * half, y: crate.y + y * half * 1.24, z: crate.z + z * half });
            const what = `${most} crates, ${screen.width}x${screen.height}`;
            expect(at.y, what).toBeLessThan(screen.height - screen.buttons.sharing);
            expect(at.y, what).toBeGreaterThan(screen.words);
            expect(at.x, what).toBeGreaterThan(0);
            expect(at.x, what).toBeLessThan(screen.width);
          }
        }
      }
    }
  });

  it("stands Milo on the ground or the wharf, clear of what he plays with", () => {
    for (const id of IDS) {
      const game = begin(id, 1, 1);
      const spot = miloAt(game);
      expect(spot.y).toBeCloseTo(supportHeight(spot.x, spot.z), 5);
      if (id === "sharing" || id === "mooring") expect(spot.y).toBeGreaterThan(1.4);
      for (const t of quayThings(game)) expect(Math.hypot(t.x - spot.x, t.z - spot.z), t.key).toBeGreaterThan(1.1);
    }
  });
});
