import { describe, expect, it, vi } from "vitest";
import { STANDING, byKeys, byTouch, kindsOf as kinds, playCity as play, readyCity as ready } from "@/test/cityGames";
import { WORLD } from "@/game/world/city/config";
import { terrainHeight } from "@/game/world/city/terrain";
import { CITY_GAMES } from "@/game/world/types";
import { cityCount, cityRacer, numberCity, pressCity, startCity, tapCity, type CityEvent, type CityGame } from "./cityGames";
import { HOVER } from "./hover";
import { BENCH } from "./workbench";

describe("the city's games, all in one way", () => {
  it("start at the round they are asked for, with the dice they are given", () => {
    for (const id of CITY_GAMES) {
      for (const round of [1, 2, 3]) {
        const game = startCity(id, round, 7, 12);
        expect(game.id).toBe(id);
        expect(game.state.round).toBe(round);
        expect(game.state.time).toBe(12);
      }
      const looks = [3, 7, 11, 18].map((seed) => JSON.stringify(startCity(id, 1, seed, 0).state));
      expect(new Set(looks).size, id).toBe(4);
    }
  });

  it("are won by the keys alone, doing what the help says, and by touch alone", { timeout: 120_000 }, () => {
    for (const [how, hands] of [["keys", byKeys], ["touch", byTouch]] as const) {
      for (const id of STANDING) {
        for (const round of [1, 2, 3]) {
          for (const seed of [3, 8]) {
            const { game, events } = play(startCity(id, round, seed, 5), 400, hands);
            expect(game.state.phase, `${id} ${round} ${seed} by ${how}`).toBe("done");
            const told = kinds(events);
            expect(told.filter((kind) => kind === "right")).toHaveLength(cityCount(game)!.need);
            expect(told.slice(-2)).toEqual(["finish", "done"]);
            for (const { game: from } of events) expect(from).toBe(id);
          }
        }
      }
    }
  });

  it("race round the city with the wheel, the pedal and a hop over the canal", { timeout: 60_000 }, () => {
    const { game, events } = play(startCity("hovering", 1, 3, 0), 300, byKeys);
    expect(game.state.phase).toBe("done");
    const over = events.filter(({ event }) => event.type === "over");
    expect(over.length).toBeGreaterThan(0);
    expect(kinds(events)).toContain("done");
    for (const event of events) expect(event.game).toBe("hovering");
  });

  it("look for the ways back to the road from the moment the racers line up, a little at a time, until they are known all over the city", async () => {
    // Nothing is known yet: not from another test, either.
    vi.resetModules();
    const [hub, { CITY_CUP, CITY_AIR }] = await Promise.all([import("./cityGames"), import("./cityDriving")]);
    const places: { x: number; z: number }[] = [];
    for (let x = -84; x <= 84; x += 6) for (let z = -84; z <= 84; z += 6) {
      const free = CITY_AIR.obstacles.every((o) => Math.hypot(o.x - x, o.z - z) > o.reach + HOVER.radius + 0.3);
      if (free && terrainHeight(x, z) > WORLD.deepWaterLimit + 0.3) places.push({ x, z });
    }
    const known = () => places.filter((place) => CITY_CUP.ways.toRoad(place) !== null).length;
    let game = hub.startCity("hovering", 1, 3, 0);
    const wait = (seconds: number) => {
      const until = game.state.time + seconds;
      while (game.state.time < until) game = hub.tickCity(game, game.state.time + 1 / 30, { steer: 0, throttle: 0, brake: 0 }).game;
    };
    expect(places.length).toBeGreaterThan(400);
    expect(known()).toBe(0);
    let last = 0;
    for (let i = 0; i < 6; i++) {
      wait(0.3);
      const now = known();
      expect(now - last, `known after ${((i + 1) * 0.3).toFixed(1)} s`).toBeGreaterThan(0);
      expect(now - last).toBeLessThan(places.length / 3);
      last = now;
    }
    wait(2.4);
    expect(known()).toBe(places.length);
  });

  it("give the racer to be drawn and steered in the race, and none in the others", () => {
    const race = play(startCity("hovering", 1, 3, 0), 12, byKeys).game;
    expect(cityRacer(race)).toMatchObject({ x: race.id === "hovering" && race.state.milo.racer.x });
    for (const id of STANDING) expect(cityRacer(startCity(id, 1, 3, 0)), id).toBeNull();
  });

  it("keep count of what is done and what there is to do; the race has places instead", () => {
    for (const id of STANDING) {
      const start = ready(id);
      expect(cityCount(start), id).toEqual({ done: 0, need: 3 });
      const some = play(start, 60, (game) => (cityCount(game)!.done === 0 ? byKeys(game) : {})).game;
      expect(cityCount(some), id).toEqual({ done: 1, need: 3 });
    }
    expect(cityCount(ready("hovering"))).toBeNull();
  });

  it("wait with their reminders while somebody talks", () => {
    const soon = BENCH.quiet + BENCH.longestHush * 0.7;
    for (const id of STANDING) {
      expect(kinds(play(ready(id), soon).events), id).toContain("remind");
      expect(kinds(play(ready(id), soon, undefined, { talking: true }).events), id).not.toContain("remind");
    }
  });
});

describe("a button, a number or a tap", () => {
  const same = (game: CityGame, step: { game: CityGame; events: readonly CityEvent[] }) => {
    expect(step.game).toBe(game);
    expect(step.events).toEqual([]);
  };

  it("does nothing in a game that has no use for it, and leaves the very same game", () => {
    for (const id of CITY_GAMES) {
      const game = ready(id);
      same(game, pressCity(game, "scoop"));
      same(game, tapCity(game, 99));
      same(game, numberCity(game, 99));
    }
    // The wheel and the pedals drive the race: its buttons are not presses.
    const race = ready("hovering");
    for (const press of ["left", "right", "up", "down", "go"] as const) same(race, pressCity(race, press));
    // Left and right turn a mirror for as long as they are held.
    const court = ready("beaming");
    for (const press of ["left", "right"] as const) same(court, pressCity(court, press));
  });

  it("is answered in every game that has one, though nothing changes: a nudge still comes", () => {
    const orders = ready("coding");
    expect(kinds(pressCity(orders, "go").events)).toEqual(["nudge"]);
    const belt = ready("sifting");
    expect(kinds(pressCity(belt, "go").events)).toEqual(["nudge"]);
  });

  it("means the numbers of its own game: a card, the teeth of a gear, a way round, a thing out of the box", () => {
    expect(numberCity(ready("coding"), 1).events[0]).toMatchObject({ game: "coding", event: { type: "lay", at: 0 } });
    expect(numberCity(ready("gearing"), 12).events[0]).toMatchObject({ game: "gearing", event: { type: "put", teeth: 12 } });
    expect(numberCity(ready("gearing", 2), -1).events[0]).toMatchObject({ game: "gearing", event: { type: "say", way: -1 } });
    expect(numberCity(ready("wiring", 2), 2).events[0]).toMatchObject({ game: "wiring", event: { type: "lay", place: 0 } });
    // In the first and the third there is no box to take a thing out of.
    const wire = ready("wiring");
    same(wire, numberCity(wire, 0));
    // The cards of the third belt; before a few things have gone through it says to watch first.
    expect(numberCity(ready("sifting", 3), 0).events[0]).toMatchObject({ game: "sifting", event: { type: "nudge", why: "watch" } });
  });

  it("means the places of its own game: a laid card, a peg, a gap in the wire, a mirror, a box", () => {
    const laid = numberCity(ready("coding"), 1).game;
    expect(tapCity(laid, 0).events[0]).toMatchObject({ game: "coding", event: { type: "take", at: 0 } });
    const board = ready("wiring");
    expect(tapCity(board, 0).events[0]).toMatchObject({ game: "wiring", event: { type: "put", place: 0 } });
    const court = ready("beaming", 2);
    if (court.id !== "beaming") throw new Error("not the court");
    const other = court.state.pick === 0 ? 1 : 0;
    expect(tapCity(court, other).events[0]).toMatchObject({ game: "beaming", event: { type: "pick", mirror: other } });
    // The left box, with the rule on it, is 0 and the other is 1.
    expect(tapCity(ready("sifting"), 0).events[0]).toMatchObject({ game: "sifting", event: { type: "send", yes: true } });
    expect(tapCity(ready("sifting"), 1).events[0]).toMatchObject({ game: "sifting", event: { type: "send", yes: false } });
    // The lever is 2: it is there to be pulled in the third round, when the machine does the sorting and not the child.
    expect(tapCity(ready("sifting", 3), 2).events[0]).toMatchObject({ game: "sifting", event: { type: "send" } });
    for (const box of [0, 1]) expect(tapCity(ready("sifting", 3), box).events).toEqual([]);
    for (const round of [1, 2] as const) expect(tapCity(ready("sifting", round), 2).events).toEqual([]);
    const train = ready("gearing", 1);
    if (train.id !== "gearing") throw new Error("not the board");
    const peg = train.state.board.open.find((open) => open !== train.state.pick);
    if (peg !== undefined) expect(tapCity(train, peg).events[0]).toMatchObject({ game: "gearing", event: { type: "pick", peg } });
  });

  it("means the handle where it is on its gear, and the big switch beside the board, just as the big button does", () => {
    for (const round of [1, 2, 3]) {
      const train = ready("gearing", round);
      if (train.id !== "gearing") throw new Error("not the board");
      expect(train.state.board.open).not.toContain(0);
      expect(tapCity(train, 0)).toEqual(pressCity(train, "go"));
      const wires = ready("wiring", round);
      if (wires.id !== "wiring") throw new Error("not the board");
      expect(tapCity(wires, wires.state.board.places.length)).toEqual(pressCity(wires, "go"));
    }
    expect(kinds(tapCity(ready("gearing", 1), 0).events)).toEqual(["turn"]);
    const wires = ready("wiring", 1);
    expect(kinds(tapCity(wires, wires.id === "wiring" ? wires.state.board.places.length : 0).events)).toEqual(["throw"]);
  });

  it("turns a mirror by what is held: the wheel of the race and the mirror's two buttons are the same push", () => {
    const court = ready("beaming");
    if (court.id !== "beaming") throw new Error("not the court");
    const turned = (steer: number) => {
      const { game } = play(court, 0.5, () => ({ held: { steer } }));
      if (game.id !== "beaming") throw new Error("not the court");
      return game.state.angles[game.state.pick] - court.state.angles[court.state.pick];
    };
    expect(turned(1) * turned(-1)).toBeLessThan(0);
    expect(turned(0)).toBe(0);
  });
});
