/** Tile the Stage at Lantern Fair: floors to cover with nothing left over, and squares to count. */
import { describe, expect, it } from "vitest";
import { createRng, pick, randInt } from "@/game/core/rng";
import { playOut, typesOf, waitOn, waitUntil } from "@/test/fairPlay";
import { TURNS, WHOLE, coverWith, floorOf, hasRoom, placesFor, tileSquares, without, type TileKind } from "./stageShapes";
import {
  FLOORS,
  FROM_TRAY,
  answerStage,
  freeParts,
  handLying,
  pressStage,
  stageFree,
  stageHelp,
  startStage,
  tapStage,
  tickStage,
  touchOn,
  type StageEvent,
  type StageState,
} from "./stageTiles";

const PRESSES = ["left", "right", "up", "down", "go", "turn", "next"] as const;
const SEEDS = Array.from({ length: 40 }, (_, i) => 191 * i + 7);
const KINDS: readonly TileKind[] = ["two", "three", "four", "corner", "half"];

const helped = (state: StageState) => {
  const next = stageHelp(state);
  return next ? pressStage(state, next.press) : { state, events: [] as StageEvent[] };
};
const play = (state: StageState, step = 0.1) => playOut(tickStage, state, stageFree, helped, step);
/** The floors of a round, one after the other, as they come before the child. */
function turnsOf(round: number, seed: number): StageState[] {
  const turns: StageState[] = [];
  let s = startStage(round, seed, 0);
  for (let i = 0; i < 9000 && s.phase !== "done"; i++) {
    if (stageFree(s) && turns.length === s.right) turns.push(s);
    s = tickStage(s, s.time + 0.1).state;
    if (stageFree(s) && s.right === turns.length - 1) s = { ...helped({ ...s, lit: true }).state, lit: false };
  }
  return turns;
}
const left = (state: StageState) => state.tiles.filter((_, i) => !state.laid[i]);

describe("tiles and floors", () => {
  it("are counted in squares, and two halves make a whole one", () => {
    const house = floorOf("house", ["◢◣.", "###"]);
    expect(house).toMatchObject({ wide: 3, deep: 2, squares: 4 });
    expect(house.parts[2]).toBe(0);
    expect(house.parts[3]).toBe(WHOLE);
    // The two halves that make a square leave nothing between them and share nothing.
    const [a, , c] = [0, 1, 2, 3].map((turn) => tileSquares("half", turn)[0].part);
    expect(a | c).toBe(WHOLE);
    expect(a & c).toBe(0);
  });

  it("turn a quarter at a time and come round again, always as big as they were", () => {
    const signs = (kind: TileKind, turn: number) =>
      tileSquares(kind, turn)
        .map((s) => `${s.x} ${s.z} ${s.part}`)
        .sort()
        .join(" / ");
    for (const kind of KINDS) {
      const ways = Array.from({ length: TURNS[kind] }, (_, turn) => signs(kind, turn));
      expect(new Set(ways).size, kind).toBe(TURNS[kind]);
      expect(signs(kind, TURNS[kind])).toBe(ways[0]);
      for (let turn = 0; turn < TURNS[kind]; turn++) {
        const squares = tileSquares(kind, turn);
        expect(Math.min(...squares.map((s) => s.x))).toBe(0);
        expect(Math.min(...squares.map((s) => s.z))).toBe(0);
      }
    }
    // A corner turned to the right: from standing at the left with its foot to the right, to lying along the top.
    expect(signs("corner", 1)).toBe("0 0 15 / 0 1 15 / 1 0 15");
    // And a half square turned to the right: from the far left corner to the far right one.
    expect(tileSquares("half", 0)[0].part).toBe(floorOf("", ["◤"]).parts[0]);
    expect(tileSquares("half", 1)[0].part).toBe(floorOf("", ["◥"]).parts[0]);
  });

  it("fit only on what is there and free", () => {
    const boat = floorOf("boat", ["###", "◥#◤"]);
    expect(hasRoom(boat, boat.parts, { kind: "three", turn: 0, x: 0, z: 0 })).toBe(true);
    expect(hasRoom(boat, boat.parts, { kind: "three", turn: 0, x: 0, z: 1 })).toBe(false);
    expect(hasRoom(boat, boat.parts, { kind: "three", turn: 0, x: 1, z: 0 })).toBe(false);
    expect(placesFor(boat, boat.parts, "half").filter((p) => p.z === 1 && p.x === 0)).toHaveLength(1);
    const free = without(boat, boat.parts, { kind: "two", turn: 0, x: 0, z: 0 });
    expect(hasRoom(boat, free, { kind: "two", turn: 0, x: 1, z: 0 })).toBe(false);
    const below = without(boat, boat.parts, { kind: "three", turn: 0, x: 0, z: 0 });
    // Two halves at the ends, and two more for the square between them.
    expect(coverWith(boat, below, ["half", "half", "half", "half"])).toHaveLength(4);
    expect(coverWith(boat, below, ["half", "half", "half"])).toBeNull();
    expect(coverWith(boat, below, ["two"])).toBeNull();
    // Nor is a floor covered while there are tiles over.
    expect(coverWith(boat, below, ["half", "half", "half", "half", "two"])).toBeNull();
  });
});

describe("the floors there are", () => {
  it("can each be covered with their tiles, mirrored too, in few enough ways to be something to think about", () => {
    for (const { rows, tiles, name } of FLOORS.flat(2)) {
      const floor = floorOf(name, rows);
      const mirrored = floorOf(name, rows.map((line) => [...line].reverse().map((sign) => ({ "◤": "◥", "◥": "◤", "◢": "◣", "◣": "◢" })[sign] ?? sign).join("")));
      const count = { ways: 0 };
      coverWith(floor, floor.parts, tiles, count);
      expect(count.ways, name).toBeGreaterThanOrEqual(1);
      expect(count.ways, name).toBeLessThanOrEqual(20);
      const other = { ways: 0 };
      coverWith(mirrored, mirrored.parts, tiles, other);
      expect(other.ways, name).toBe(count.ways);
      // They fit on the round stage, and are no more than a child can keep in view.
      expect(Math.hypot(floor.wide, floor.deep)).toBeLessThan(6.6);
      expect(tiles.length).toBeLessThanOrEqual(6);
      expect(Number.isInteger(floor.squares)).toBe(true);
    }
  });

  it("are laid with straight tiles first, and with corners and halves after that", () => {
    for (const { tiles } of FLOORS[0].flat()) for (const kind of tiles) expect(["two", "three", "four"]).toContain(kind);
    for (const round of [1, 2]) {
      for (const { tiles } of FLOORS[round].flat()) {
        expect(tiles).toContain("corner");
        expect(tiles.filter((kind) => kind === "half").length).toBe(2);
      }
    }
  });
});

describe.each([1, 2, 3])("round %i of Tile the Stage", (round) => {
  it("starts by saying what to do, once, and ends done and passed by following the help, with nothing taken up again", () => {
    for (const seed of SEEDS) {
      const { state, events } = play(startStage(round, seed, 0));
      const types = typesOf(events);
      expect(state.phase, `${seed}`).toBe("done");
      expect(state.right).toBe(state.need);
      expect(types[0]).toBe("ask");
      expect((events as StageEvent[]).filter((e) => e.type === "ask" && e.first)).toHaveLength(1);
      expect(types.filter((t) => t === "right")).toHaveLength(state.need);
      expect(types.filter((t) => t === "covered")).toHaveLength(state.need);
      for (const word of ["lift", "stuck", "other", "nudge", "remind"]) expect(types, word).not.toContain(word);
      expect(types.slice(-2)).toEqual(["finish", "done"]);
    }
  });

  it("is the same from the same seed, and not from every other", () => {
    expect(startStage(round, 5, 0)).toEqual(startStage(round, 5, 0));
    expect(new Set(SEEDS.map((seed) => JSON.stringify({ ...startStage(round, seed, 0), seed: 0 }))).size).toBeGreaterThan(12);
  });

  it("starts with an empty floor, all its tiles still to be laid, and one in hand; and never the same floor twice", () => {
    for (const seed of SEEDS) {
      const turns = turnsOf(round, seed);
      expect(turns).toHaveLength(turns[0].need);
      for (const state of turns) {
        expect(state.laid.every((place) => place === null)).toBe(true);
        expect(state.hand).not.toBeNull();
        expect(coverWith(state.floor, state.floor.parts, state.tiles)).not.toBeNull();
      }
      expect(new Set(turns.map((s) => s.floor.name)).size).toBe(turns.length);
    }
  });

  it("can be finished after three thousand presses of anything", () => {
    const rng = createRng(round);
    for (const seed of [77, 78, 79]) {
      let state = startStage(round, seed, 0);
      for (let i = 0; i < 1000 && state.phase === "play"; i++) {
        const what = rng();
        const place = rng() < 0.3 ? FROM_TRAY + randInt(rng, -1, 6) : randInt(rng, -1, state.floor.wide * state.floor.deep);
        state = (what < 0.6 ? pressStage(state, pick(rng, PRESSES)) : what < 0.95 ? tapStage(state, place) : answerStage(state, randInt(rng, -1, 3))).state;
        state = tickStage(state, state.time + 0.1).state;
        // Every tile is in one place only, and nothing lies on anything else or over the edge.
        let free: readonly number[] = state.floor.parts;
        for (const tile of state.laid) {
          if (!tile) continue;
          expect(hasRoom(state.floor, free, tile)).toBe(true);
          free = without(state.floor, free, tile);
        }
        expect(freeParts(state)).toEqual(free);
        if (state.hand !== null) expect(state.laid[state.hand]).toBeNull();
        expect(state.at.x).toBeGreaterThanOrEqual(0);
        expect(state.at.x).toBeLessThan(state.floor.wide);
        expect(state.at.z).toBeGreaterThanOrEqual(0);
        expect(state.at.z).toBeLessThan(state.floor.deep);
      }
      expect(play(state).state.phase, `${seed}`).toBe("done");
    }
  }, 30000);

  it("helps truly from every state it can be in, by the buttons and by touch", () => {
    const rng = createRng(round + 20);
    for (let k = 0; k < 60; k++) {
      let start = tickStage(startStage(round, k, 0), 0.1).state;
      // Tiles laid anywhere they have room, whether they lead anywhere or not.
      for (let i = 0; i < randInt(rng, 0, start.tiles.length); i++) {
        if (start.hand === null) break;
        const places = placesFor(start.floor, freeParts(start), start.tiles[start.hand]);
        if (places.length === 0) break;
        const place = pick(rng, places);
        const laid = [...start.laid];
        laid[start.hand] = place;
        const turns = start.turns.map((turn, tile) => (tile === start.hand ? place.turn : turn));
        const hand = laid.findIndex((tile) => tile === null);
        start = { ...start, laid, turns, order: [...start.order, start.hand], hand: hand < 0 ? null : hand };
        if (hand < 0) break;
      }
      if (start.hand === null) continue;
      let byKeys: StageState = { ...start, lit: true };
      let steps = 0;
      while (byKeys.step === "lay" && steps < 150) {
        const help = stageHelp(byKeys)!;
        const next = helped(byKeys);
        expect(typesOf(next.events)).not.toContain("nudge");
        expect(typesOf(next.events)).not.toContain("stuck");
        // Told to take up the tile that is lit, he goes to it and presses the one button: nothing else is ever wanted for it.
        if (help.tile !== null) {
          expect(help.press).not.toBe("turn");
          if (help.press === "go") expect(typesOf(next.events)).toEqual(["lift"]);
        }
        byKeys = { ...next.state, lit: true };
        steps++;
      }
      expect(byKeys.step, `${k} by the buttons`).toBe("count");
      let byTouch: StageState = { ...start, lit: true };
      steps = 0;
      while (byTouch.step === "lay" && steps < 60) {
        const next = stageHelp(byTouch)!;
        const { tile, place } = next;
        if (tile !== null) {
          // Wherever on the lit tile the touch lands it comes up, a half with room for another beside it too; and so it does from the tray.
          const lying = byTouch.laid[tile]!;
          for (const s of tileSquares(lying.kind, lying.turn)) {
            const up = tapStage(byTouch, (lying.z + s.z) * byTouch.floor.wide + lying.x + s.x);
            expect(typesOf(up.events), `${k} ${lying.kind}`).toEqual(["lift"]);
            expect(up.state.hand).toBe(tile);
          }
          byTouch = tapStage(byTouch, FROM_TRAY + tile).state;
        }
        else if (place!.turn % TURNS[place!.kind] !== handLying(byTouch)!.turn % TURNS[place!.kind]) byTouch = pressStage(byTouch, "turn").state;
        else {
          const s = tileSquares(place!.kind, place!.turn)[0];
          const before = left(byTouch).length;
          byTouch = tapStage(byTouch, (place!.z + s.z) * byTouch.floor.wide + place!.x + s.x).state;
          expect(left(byTouch).length).toBe(before - 1);
        }
        byTouch = { ...byTouch, lit: true };
        steps++;
      }
      expect(byTouch.step, `${k} by touch`).toBe("count");
    }
  }, 30000);

  it("says again what to do after a quiet while, and lights the way in time", () => {
    const { at } = waitOn(tickStage, startStage(round, 9, 0), 60);
    const reminds = at.filter((e) => e.type === "remind").map((e) => e.at);
    expect(reminds[0]).toBeGreaterThanOrEqual(8);
    expect(reminds[0]).toBeLessThanOrEqual(14);
    expect(reminds.length).toBeGreaterThanOrEqual(4);
    expect(at.filter((e) => e.type === "glow")).toHaveLength(1);
  });

  it("goes the same at any number of frames a second", () => {
    const told = [30, 60, 90, 120, 144].map((fps) => JSON.stringify(play(startStage(round, 21, 0), 1 / fps).events));
    expect(new Set(told).size).toBe(1);
  });
});

/** A floor of three by two with these tiles, as it stands before anything is laid. */
const small = (tiles: readonly TileKind[], rows = ["###", "###"]): StageState => {
  const start = startStage(1, 3, 0);
  return { ...start, said: true, floor: floorOf("small", rows), tiles, laid: tiles.map(() => null), order: [], turns: tiles.map(() => 0), hand: 0, at: { x: 1, z: 0 } };
};

describe("Tile the Stage", () => {
  it("moves the tile in hand by the arrows, turns it on the spot, takes another, and lays it", () => {
    let state = small(["three", "three"]);
    expect(handLying(state)).toEqual({ kind: "three", turn: 0, x: 0, z: 0 });
    // Its middle stays on the floor, so it can be moved over the edge a little but never away.
    expect(pressStage(state, "right").state.at).toEqual({ x: 2, z: 0 });
    expect(pressStage(pressStage(state, "right").state, "right").events).toEqual([{ type: "nudge", why: "end" }]);
    expect(pressStage(state, "down").state.at).toEqual({ x: 1, z: 1 });
    const turned = pressStage(state, "turn");
    expect(turned.events).toEqual([{ type: "turn", kind: "three" }]);
    expect(turned.state.at).toEqual({ x: 1, z: 0 });
    expect(handLying(turned.state)).toMatchObject({ turn: 1, x: 1, z: -1 });
    // Over the edge it cannot be laid, and says so.
    expect(pressStage(turned.state, "go").events).toEqual([{ type: "nudge", why: "edge" }]);
    const laid = pressStage(state, "go");
    expect(laid.events).toEqual([{ type: "lay", kind: "three", left: 1 }]);
    expect(laid.state).toMatchObject({ hand: 1, laid: [{ x: 0, z: 0 }, null] });
    state = pressStage(laid.state, "down").state;
    expect(typesOf(pressStage(state, "go").events)).toEqual(["lay", "covered", "question"]);
    // Another tile, and round again to the first; each is as it was left.
    const three = small(["two", "two", "two"]);
    const second = pressStage(pressStage(three, "turn").state, "next");
    expect(second.events).toEqual([{ type: "hold", kind: "two" }]);
    expect(second.state.hand).toBe(1);
    const again = pressStage(pressStage(second.state, "next").state, "next").state;
    expect(again.hand).toBe(0);
    expect(handLying(again)!.turn).toBe(1);
    expect(pressStage(small(["two"], ["##"]), "next").events).toEqual([{ type: "nudge", why: "last" }]);
  });

  it("takes a laid tile up again, by the buttons, by touch and from the tray, and has the other wait its turn", () => {
    const state = pressStage(small(["two", "two", "two"]), "go").state;
    expect(state.laid[0]).toMatchObject({ x: 0, z: 0 });
    const lifted = [pressStage(state, "go"), tapStage(state, 0), tapStage(state, FROM_TRAY)];
    for (const { state: after, events } of lifted) {
      expect(events).toEqual([{ type: "lift", kind: "two" }]);
      expect(after.hand).toBe(0);
      expect(after.laid.every((tile) => tile === null)).toBe(true);
    }
  });

  it("lays a touched tile with its middle there if it can, else so that it covers the square, and says when it has to be turned", () => {
    expect(tapStage(small(["two", "two", "two"]), 1).state.laid[0]).toMatchObject({ x: 0, z: 0 });
    expect(tapStage(small(["three", "three"], ["####", "##.."]), 1).state.laid[0]).toMatchObject({ x: 0, z: 0 });
    expect(tapStage(small(["three", "three"], ["####", "##.."]), 2).state.laid[0]).toMatchObject({ x: 1, z: 0 });
    const state = small(["two", "two", "two"]);
    const { state: laid } = tapStage(state, 5);
    expect(laid.laid[0]).toMatchObject({ x: 1, z: 1, turn: 0 });
    // One square is free beside it, and one above that: only standing does a tile fit there.
    const narrow = small(["two", "two"], ["##.", "#.#"]);
    const first = tapStage(narrow, 1).state;
    expect(first.laid[0]).toMatchObject({ x: 0, z: 0 });
    const tall = small(["two", "three"], ["#..", "#..", "###"]);
    expect(tapStage(tall, 0).events).toEqual([{ type: "nudge", why: "turn" }]);
    // Where nothing would fit whatever way it is turned, it says that.
    expect(tapStage(small(["three", "two"], ["##.", "###"]), 1).events).toEqual([{ type: "nudge", why: "room" }]);
    expect(tapStage(small(["three", "two"], ["##.", "###"]), 2).events).toEqual([{ type: "nudge", why: "edge" }]);
  });

  it("lays a tile where its own middle is touched, though the finger is a little off, and takes one up where its star is touched", () => {
    let [tried, onAnother, lifted] = [0, 0, 0];
    for (const round of [1, 2, 3]) {
      for (let seed = 0; seed < 150; seed++) {
        let state: StageState = { ...startStage(round, seed, 0), said: true };
        const touch = (x: number, z: number) => tapStage(state, touchOn(Math.floor(z) * state.floor.wide + Math.floor(x), x % 1, z % 1));
        for (let turn = 0; turn < 4; turn++) {
          const { floor, hand } = state;
          const kind = state.tiles[hand!];
          const places = placesFor(floor, freeParts(state), kind).filter((place) => place.turn === state.turns[hand!]);
          for (const place of places) {
            const squares = tileSquares(place.kind, place.turn);
            const middle = { x: place.x + (Math.max(...squares.map((s) => s.x)) + 1) / 2, z: place.z + (Math.max(...squares.map((s) => s.z)) + 1) / 2 };
            for (const [dx, dz] of [[-0.15, -0.15], [0.15, -0.15], [-0.15, 0.15], [0.15, 0.15]]) {
              const [x, z] = [middle.x + dx, middle.z + dz];
              if (state.laid.some((tile) => tile && tileSquares(tile.kind, tile.turn).some((s) => tile.x + s.x === Math.floor(x) && tile.z + s.z === Math.floor(z)))) onAnother++;
              tried++;
              expect(touch(x, z).state.laid[hand!], `${floor.name}, ${JSON.stringify(place)}, touched at ${x},${z}`).toEqual(place);
            }
          }
          for (const tile of state.laid) {
            // Two halves may share a square, and then a touch is for the one in hand.
            if (!tile || (kind === "half" && tile.kind === "half")) continue;
            for (const s of tileSquares(tile.kind, tile.turn)) {
              for (const [dx, dz] of [[-0.2, -0.2], [0.2, -0.2], [-0.2, 0.2], [0.2, 0.2]]) {
                lifted++;
                expect(touch(tile.x + s.x + 0.5 + dx, tile.z + s.z + 0.5 + dz).events, `${floor.name}, ${JSON.stringify(tile)}`).toEqual([{ type: "lift", kind: tile.kind }]);
              }
            }
          }
          if (places.length === 0) break;
          // One of them is laid, and the next tile comes to hand.
          const { x, z } = places[seed % places.length];
          state = waitOn(tickStage, { ...state, at: { x, z } }, 0.5).state;
          state = waitOn(tickStage, tapStage(state, touchOn(z * floor.wide + x)).state, 1).state;
          if (state.step !== "lay" || state.hand === null) break;
        }
      }
    }
    expect(tried).toBeGreaterThan(1500);
    expect(onAnother).toBeGreaterThan(40);
    expect(lifted).toBeGreaterThan(1500);
  });

  it("lays the tile on the lit place at a touch on the middle of that place, though another tile lies under the finger", () => {
    let onAnother = 0;
    for (const round of [1, 2, 3]) {
      for (const seed of SEEDS) {
        let state: StageState = { ...startStage(round, seed, 0), said: true };
        for (let i = 0; i < 60 && state.step === "lay" && state.hand !== null; i++) {
          const help = stageHelp({ ...state, lit: true })!;
          if (help.place && help.press !== "turn") {
            const squares = tileSquares(help.place.kind, help.place.turn);
            const middle = { x: help.place.x + (Math.max(...squares.map((s) => s.x)) + 1) / 2, z: help.place.z + (Math.max(...squares.map((s) => s.z)) + 1) / 2 };
            for (const [dx, dz] of [[-0.15, -0.15], [0.15, -0.15], [-0.15, 0.15], [0.15, 0.15]]) {
              const [x, z] = [middle.x + dx, middle.z + dz];
              if (!squares.some((s) => help.place!.x + s.x === Math.floor(x) && help.place!.z + s.z === Math.floor(z)) && state.laid.some((tile) => tile && tile.x <= x && tile.z <= z)) onAnother++;
              expect(tapStage({ ...state, lit: true }, touchOn(Math.floor(z) * state.floor.wide + Math.floor(x), x % 1, z % 1)).state.laid[state.hand!]).toEqual(help.place);
            }
          }
          state = waitOn(tickStage, pressStage(state, help.press).state, 0.5).state;
        }
      }
    }
    expect(onAnother).toBeGreaterThan(20);
  });

  it("knows a touch on a square without more as one on its middle, and one at its very edge as one on it", () => {
    for (const square of [0, 7, 19]) {
      expect(touchOn(square)).toBe(square);
      for (const [across, deep] of [[0, 0], [1, 0], [0, 1], [1, 1], [0.5, 0.5]]) expect(Math.floor(touchOn(square, across, deep))).toBe(square);
      expect(new Set([0.05, 0.5, 0.95].flatMap((x) => [0.05, 0.5, 0.95].map((z) => touchOn(square, x, z)))).size).toBe(9);
    }
    const state = small(["two", "two"], ["####"]);
    for (const square of [0, 1, 2, 3]) expect(tapStage(state, touchOn(square)).state).toEqual(tapStage(state, touchOn(square, 0.5, 0.5)).state);
  });

  it("takes up what lies in the bend of a corner at a touch on it, rather than laying the corner round it", () => {
    const bend = [0, 1, 2, 3].find((turn) => !tileSquares("corner", turn).some((s) => s.x === 1 && s.z === 1))!;
    const first = tapStage(small(["half", "corner"], ["##", "##"]), 3).state;
    const state = { ...first, hand: 1, turns: [first.turns[0], bend] };
    expect(tapStage(state, 3).events).toEqual([{ type: "lift", kind: "half" }]);
    expect(tapStage(state, 0).state.laid[1]).toEqual({ kind: "corner", turn: bend, x: 0, z: 0 });
  });

  it("lets two halves share a square, and turns the second rather than taking up the first", () => {
    const state = small(["half", "half", "two"], ["###"]);
    const first = tapStage(state, 0).state;
    expect(freeParts(first)[0]).not.toBe(0);
    expect(tapStage(first, 0).events).toEqual([{ type: "nudge", why: "turn" }]);
    const turned = pressStage(pressStage(first, "turn").state, "turn").state;
    const both = tapStage(turned, 0).state;
    expect(freeParts(both)[0]).toBe(0);
    // From the tray the first one can be had back at any time.
    expect(tapStage(first, FROM_TRAY).events).toEqual([{ type: "lift", kind: "half" }]);
  });

  it("says when no tile that is left has room any more, and lights the way after the second time", () => {
    // Two bars of two laid so that the last square and its neighbour are apart.
    const start = small(["two", "two"], ["####"]);
    const stuck = tapStage({ ...start, at: { x: 2, z: 0 } }, 1);
    // A touch lays it from the square touched on, or before it: whichever leaves its middle nearest.
    expect(stuck.state.laid[0]).not.toBeNull();
    const middle = pressStage({ ...start, at: { x: 2, z: 0 } }, "go");
    expect(middle.state.laid[0]).toMatchObject({ x: 1 });
    expect(middle.events).toContainEqual({ type: "stuck" });
    expect(middle.state.tries).toBe(1);
    const again = pressStage(pressStage(middle.state, "go").state, "go");
    expect(again.events).toContainEqual({ type: "stuck" });
    expect(again.state.lit).toBe(true);
    expect(stageHelp(again.state)).toMatchObject({ tile: 0 });
  });

  it("has just the tile taken up that is in the way, however long ago it was laid", () => {
    // The first bar lies where it belongs, the second across the two places left, and the third has no room.
    const floor = floorOf("small", ["##..", "####"]);
    const lie = (kind: TileKind, x: number, z: number) => ({ kind, turn: 0, x, z });
    const start = { ...small(["two", "two", "two"]), floor, lit: true };
    const wrong: StageState = { ...start, laid: [lie("two", 0, 0), lie("two", 1, 1), null], order: [0, 1], hand: 2, at: { x: 1, z: 0 } };
    expect(stageHelp(wrong)).toEqual({ press: "down", place: null, tile: 1 });
    const other: StageState = { ...wrong, laid: [lie("two", 1, 1), lie("two", 0, 0), null] };
    expect(stageHelp(other)?.tile).toBe(0);
    // A half square that has to go comes up at once, though the one in hand would go beside it.
    const roof = { ...small(["half", "half", "two"], ["##", "◤◥"]), lit: true };
    const beside: StageState = { ...roof, laid: [{ kind: "half", turn: 0, x: 0, z: 0 }, null, null], order: [0], turns: [0, 2, 0], hand: 1, at: { x: 0, z: 0 } };
    expect(stageHelp(beside)).toEqual({ press: "go", place: null, tile: 0 });
    expect(pressStage(beside, "go").events).toEqual([{ type: "lift", kind: "half" }]);
  });

  it("has a half that is lit come up at a touch and by the button, though the other half in hand would go beside it", () => {
    let met = 0;
    for (let seed = 0; seed < 40; seed++) {
      const start = startStage(2, seed, 0);
      const [one, other] = start.tiles.flatMap((kind, i) => (kind === "half" ? [i] : []));
      if (one === undefined || other === undefined) continue;
      const { floor } = start;
      // The first half in a whole square, where it cannot stay, and the second one in hand.
      const spot = floor.parts.indexOf(WHOLE);
      const place = { kind: "half" as const, turn: 0, x: spot % floor.wide, z: Math.floor(spot / floor.wide) };
      const laid = start.laid.map((tile, i) => (i === one ? place : tile));
      const state: StageState = { ...start, said: true, lit: true, laid, order: [one], hand: other, turns: start.turns.map((turn, i) => (i === other ? 2 : turn)) };
      if (stageHelp(state)!.tile !== one) continue;
      met++;
      const up = tapStage(state, spot);
      expect(typesOf(up.events), floor.name).toEqual(["lift"]);
      expect(up.state.hand, floor.name).toBe(one);
      const over = { ...state, at: { x: place.x, z: place.z } };
      const byKey = pressStage(over, "go");
      expect(typesOf(byKey.events), floor.name).toEqual(["lift"]);
      expect(byKey.state.hand, floor.name).toBe(one);
      expect(typesOf(pressStage({ ...over, lit: false }, "go").events)[0], floor.name).toBe("lay");
      // A touch on another square is not meant for it.
      const elsewhere = floor.parts.findIndex((part, i) => part === WHOLE && i !== spot);
      expect(typesOf(tapStage(state, elsewhere).events), floor.name).not.toContain("lift");
      // While nothing is lit two halves may well share a square.
      expect(typesOf(tapStage({ ...state, lit: false }, spot).events)[0], floor.name).toBe("lay");
    }
    expect(met).toBeGreaterThan(10);
  });

  it("lights the way for one who keeps trying where nothing fits", () => {
    let state = pressStage(small(["three", "three"]), "turn").state;
    let glows = 0;
    for (let i = 0; i < 6; i++) {
      const step = pressStage(state, "go");
      glows += typesOf(step.events).filter((t) => t === "glow").length;
      state = step.state;
    }
    expect(glows).toBe(1);
    expect(state.lit).toBe(true);
    expect(stageHelp(state)?.press).toBe("turn");
  });

  it("asks how many squares once the floor is covered, and counts two halves as one", () => {
    for (const round of [1, 2, 3]) {
      for (const seed of SEEDS.slice(0, 15)) {
        for (const turn of turnsOf(round, seed)) {
          const done = waitUntil((s: StageState, now) => tickStage(stageFree(s) ? helped({ ...s, lit: true }).state : s, now), turn, (s) => s.step === "count", 60).state;
          expect(done.choices).toHaveLength(3);
          expect(done.choices).toContain(turn.floor.squares);
          const sizes = { two: 2, three: 3, four: 4, corner: 3, half: 0.5 };
          expect(turn.tiles.reduce((sum, kind) => sum + sizes[kind], 0)).toBe(turn.floor.squares);
          const wrong = done.choices.findIndex((n) => n !== turn.floor.squares);
          const miss = answerStage({ ...done, lit: false }, wrong);
          expect(miss.events[0]).toEqual({ type: "other", answer: done.choices[wrong], right: done.choices[wrong] < turn.floor.squares ? "more" : "less" });
          expect(miss.state).toMatchObject({ step: "count", right: turn.right, tries: 1 });
          expect(answerStage(done, done.choices.indexOf(turn.floor.squares)).events[0]).toMatchObject({ type: "right", squares: turn.floor.squares });
        }
      }
    }
  });

  it("covers two floors that look quite different with the very same tiles in the last round, as many squares each", () => {
    for (const seed of SEEDS) {
      const [first, second] = turnsOf(3, seed);
      expect([...second.tiles]).toEqual([...first.tiles]);
      expect(second.floor.squares).toBe(first.floor.squares);
      expect(second.floor.parts.join()).not.toBe(first.floor.parts.join());
    }
  });

  it("does not give the answer away by where things stand", () => {
    const places = [0, 0, 0];
    const turned = [0, 0];
    for (let seed = 0; seed < 300; seed++) {
      const state = { ...startStage(1, seed, 0) };
      const covered = { ...state, step: "lay" as const };
      const solution = coverWith(covered.floor, covered.floor.parts, covered.tiles)!;
      // All but the last tile laid, and that one laid by hand: the question comes, with its three numbers.
      const used = new Set<number>();
      const laid = covered.tiles.map((kind) => {
        const at = solution.findIndex((place, i) => place.kind === kind && !used.has(i));
        used.add(at);
        return solution[at];
      });
      const last = laid.length - 1;
      const almost = { ...covered, laid: laid.map((place, i) => (i === last ? null : place)), order: laid.slice(0, last).map((_, i) => i), hand: last, lit: true };
      let s: StageState = almost;
      for (let i = 0; i < 40 && s.step === "lay"; i++) s = { ...helped(s).state, lit: true };
      places[s.choices.indexOf(s.floor.squares)]++;
      turned[state.turns[0]]++;
    }
    for (const n of places) expect(n).toBeGreaterThan(65);
    // A floor is as often the one way round as the other.
    const drawn: Record<string, Set<string>> = {};
    for (let seed = 0; seed < 300; seed++) {
      const { floor } = startStage(1, seed, 0);
      (drawn[floor.name] ??= new Set()).add(floor.parts.join());
    }
    expect(drawn.boot.size).toBe(2);
    // Nor do the tiles come to hand lying the way they have to go.
    for (const n of turned) expect(n).toBeGreaterThan(100);
  });
});
