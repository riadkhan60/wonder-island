import { describe, expect, it } from "vitest";
import { ACTIVITY_HOSTS, type ActivityGame } from "@/game/logic/activities";
import { beamsHint } from "@/game/logic/beamCourt";
import { METAL, sparksHint } from "@/game/logic/brightSparks";
import { pressCity, startCity, tapCity, type CityGame } from "@/game/logic/cityGames";
import { GEAR_TEETH } from "@/game/logic/gearTrain";
import { ordersHint } from "@/game/logic/robotOrders";
import { fits } from "@/game/logic/sortMachine";
import type { ActivitySession } from "@/game/state/gameStore";
import { CITY_GAMES, type CityGameId } from "@/game/world/types";
import { atRandom, byTouch, playCity, readyCity, STANDING, type Hands } from "@/test/cityGames";
import { activityView, freeDriveHints, keyHints, lapLine, padKind, padNow, taskCard, type TaskCard } from "./actionPad";
import { cityPad, cityTask, cupCard, hoverKeys, type CityButton, type CityPad } from "./cityPad";

type Of<K extends CityGameId> = Extract<CityGame, { id: K }>;
const ROUNDS = [1, 2, 3] as const;

/** A game that has just asked, with some of its state changed. */
function game<K extends CityGameId>(id: K, round = 1, change: Partial<Of<K>["state"]> = {}, seed = 7): Of<K> {
  const begun = readyCity(id, round, seed) as Of<K>;
  return { ...begun, state: { ...begun.state, ...change } };
}
/** The same game some turns later in its round, just as it has asked. */
function later<K extends CityGameId>(id: K, round: number, turn: number, seed = 7): Of<K> {
  let now: CityGame = readyCity(id, round, seed);
  for (let i = 0; i < 4000; i++) {
    const { phase, right, asked } = now.state as { phase: string; right: number; asked: boolean };
    if (phase === "play" && right === turn && asked) return now as Of<K>;
    now = playCity(now, 0.1, right < turn ? byTouch : () => ({})).game;
  }
  throw new Error(`never came to turn ${turn} of ${id} ${round}`);
}
const pad = (g: CityGame): CityPad => cityPad(g)!;
const inRow = (p: CityPad): CityButton[] => (p.row?.cards ?? []).filter((card): card is CityButton => card !== null);
const buttons = (p: CityPad): CityButton[] => [...inRow(p), ...p.picks, ...(p.go ? [p.go] : [])];
const lit = (g: CityGame) => buttons(pad(g)).filter((button) => button.glow);
/** What a finger on a button does. */
function finger({ does }: CityButton): Hands {
  if ("answer" in does) return { number: does.answer };
  if ("tap" in does) return { tap: does.tap };
  return "press" in does ? { press: does.press as Hands["press"] } : { held: { steer: does.hold === "right" ? 1 : -1 } };
}
/** Every state that comes up while each turn of a round is played by somebody who presses whatever comes under their fingers. */
function* states(id: CityGameId, round: number): Generator<CityGame> {
  for (const [turn, seed] of [3, 8, 21].entries()) {
    const hands = atRandom(seed);
    let now: CityGame = later(id, round, turn, seed);
    for (let i = 0; i < 60; i++) {
      now = playCity(now, 0.7, hands).game;
      yield now;
    }
  }
}

describe("the buttons of the city's games", () => {
  it("are there for the five that are played standing, and for no other game", () => {
    for (const id of CITY_GAMES) expect(cityPad(game(id)) !== null, id).toBe(id !== "hovering");
    expect(cityPad({ id: "drumming" } as ActivityGame)).toBeNull();
  });

  it("lay the cards in a row of places, take each back by itself, and say how often the row is done", () => {
    const empty = pad(game("coding", 1));
    const { board } = game("coding", 1).state;
    expect(empty.row!.cards).toEqual(board.cards.length === 0 ? [] : Array(board.slots).fill(null));
    expect(empty.row!.times).toBe(1);
    expect(empty.picks.map(({ does }) => does)).toEqual(board.cards.map((_, answer) => ({ answer })));
    expect(empty.picks.map(({ picture }) => picture)).toEqual(board.cards.map((card) => ({ of: "order", card })));
    expect(empty.go).toMatchObject({ word: "Go", does: { press: "go" }, key: "Space" });
    // A card that is laid stands where the first free place was, and is taken back with a touch.
    let laid: CityGame = game("coding", 1);
    for (const at of [1, 0]) laid = playCity(laid, 0.1, () => finger(pad(laid).picks[at]), {}, 9).game;
    const { row } = pad(laid);
    expect(row!.cards.map((card) => card && card.picture)).toEqual([
      { of: "order", card: board.cards[1] },
      { of: "order", card: board.cards[0] },
      ...Array(board.slots - 2).fill(null),
    ]);
    expect(row!.cards[1]!.does).toEqual({ tap: 1 });
    expect(pad(game("coding", 2)).row!.times).toBe(3);
    expect(pad(game("coding", 3)).row!.times).toBe(1);
  });

  it("say which time over it is while the row is done three times, and nothing before and after", () => {
    const times: number[] = [];
    let now: CityGame = game("coding", 2);
    for (let i = 0; i < 700; i++) {
      now = playCity(now, 0.05, byTouch).game;
      if (now.id !== "coding") throw new Error("not the yard");
      const { phase, at, steps, right } = now.state;
      const { pass } = pad(now).row!;
      expect(pass).toBe(phase === "run" && at >= 0 ? steps[at].pass + 1 : 0);
      if (right === 0 && pass !== times[times.length - 1]) times.push(pass);
    }
    expect(times).toEqual([0, 1, 2, 3]);
  });

  it("show in the row which card the robot is doing", () => {
    const seen = new Set<number>();
    let on: CityGame = game("coding", 1);
    for (let i = 0; i < 900; i++) {
      on = playCity(on, 0.05, byTouch).game;
      if (on.id !== "coding") throw new Error("not the yard");
      const { phase, at, steps } = on.state;
      const down = pad(on).row!.cards.flatMap((card, place) => (card?.down ? [place] : []));
      expect(down).toEqual(phase === "run" && at >= 0 ? [steps[at].card] : []);
      down.forEach((place) => seen.add(place));
    }
    expect(seen.size).toBeGreaterThan(1);
  });

  it("have a gear of each size with its teeth on it, the one on the peg pressed, and arrows to the pegs only where there are more than one", () => {
    let single = false;
    let several = false;
    for (const [round, turn] of [[1, 0], [1, 1], [1, 2], [3, 0], [3, 1]] as const) {
      for (let seed = 1; seed < 6; seed++) {
        const g = later("gearing", round, turn, seed);
        const p = pad(g);
        const gears = p.picks.filter(({ picture }) => picture?.of === "gear");
        expect(gears.map(({ does }) => does)).toEqual(GEAR_TEETH[round].map((answer) => ({ answer })));
        expect(gears.map(({ word }) => word)).toEqual(GEAR_TEETH[round].map(String));
        // Each is drawn as big as it is beside the biggest there is.
        expect(gears.map(({ picture }) => picture)).toEqual(GEAR_TEETH[round].map((teeth) => ({ of: "gear", teeth, most: Math.max(...GEAR_TEETH[round]) })));
        expect(gears.some(({ down }) => down)).toBe(false);
        const arrows = p.picks.filter(({ picture }) => picture?.of === "arrow");
        const { open } = g.state.board;
        expect(arrows.map(({ does }) => does)).toEqual(open.length > 1 ? [{ press: "left" }, { press: "right" }] : []);
        if (open.length > 1) {
          several = true;
          // The one that leads nowhere rests.
          expect(arrows.map(({ ready }) => ready)).toEqual([open.includes(g.state.pick - 1), open.includes(g.state.pick + 1)]);
          // They stand at either side of the gears, as the pegs do.
          expect([p.picks[0], p.picks[p.picks.length - 1]]).toEqual(arrows);
        } else single = true;
        const put = playCity(g, 0.1, () => finger(gears[1]), {}, 9).game;
        expect(pad(put).picks.filter(({ down }) => down).map(({ does }) => does)).toEqual([{ answer: GEAR_TEETH[round][1] }]);
        expect(p.go).toMatchObject({ word: "Turn", does: { press: "go" }, key: "Space" });
      }
    }
    expect([single, several]).toEqual([true, true]);
  });

  it("have a round arrow for each way in the second round of the gears, and the one that was said stays pressed", () => {
    const g = game("gearing", 2);
    const p = pad(g);
    expect(p.picks.map(({ picture, does, key }) => [picture, does, key])).toEqual([
      [{ of: "way", way: -1 }, { answer: -1 }, "←"],
      [{ of: "way", way: 1 }, { answer: 1 }, "→"],
    ]);
    expect(p.picks.map(({ down }) => down)).toEqual([false, false]);
    const said = playCity(g, 0.1, () => finger(p.picks[1]), {}, 9).game;
    expect(pad(said).picks.map(({ down }) => down)).toEqual([false, true]);
  });

  it("have only the big switch where gaps and switches are pressed on the board itself", () => {
    for (const round of [1, 3]) {
      const p = pad(game("wiring", round));
      expect(p.picks).toEqual([]);
      expect(p.go).toMatchObject({ does: { press: "go" }, picture: { of: "switch" } });
    }
  });

  it("have everything in the box, pressed while it is in the gap, with what has been found out about it", () => {
    const g = game("wiring", 2);
    const p = pad(g);
    const { things } = g.state.board;
    expect(p.picks.map(({ picture }) => picture)).toEqual(things.map((thing) => ({ of: "thing", thing })));
    expect(p.picks.every(({ lets, down }) => lets === null && !down)).toBe(true);
    const cork = things.findIndex((thing) => !METAL.has(thing));
    const tried = playCity(playCity(g, 0.1, () => ({ number: cork }), {}, 9).game, 0.1).game;
    expect(pad(tried).picks.map(({ down }) => down)).toEqual(things.map((_, i) => i === cork));
    // The spark stops at it: from then on its button says so, in words too.
    const after = playCity(pressCity(tried, "go").game, 12).game;
    const told = pad(after).picks[cork];
    expect(told).toMatchObject({ lets: false, down: false });
    expect(told.label).toMatch(/stops a spark/i);
    const metal = things.findIndex((thing) => METAL.has(thing));
    const found = { ...(after as Of<"wiring">), state: { ...(after as Of<"wiring">).state, known: things.map((_, i) => (i === metal ? true : null)) } };
    expect(pad(found).picks[metal]).toMatchObject({ lets: true });
    expect(pad(found).picks[metal].label).toMatch(/lets a spark through/i);
  });

  it("turn the mirror while they are held, with the next mirror between them where there is one", () => {
    const one = pad(game("beaming", 1));
    expect(one.picks.map(({ does }) => does)).toEqual([{ hold: "left" }, { hold: "right" }]);
    for (const [round, turn] of [[2, 0], [2, 2], [3, 1]] as const) {
      const more = pad(later("beaming", round, turn));
      expect(more.picks.map(({ does }) => does)).toEqual([{ hold: "left" }, { press: "go" }, { hold: "right" }]);
      expect(more.picks[1].word).toBe("Next");
    }
    expect(one.go).toBeNull();
  });

  it("sort into the left box and the right, each with its own picture, and in the third round choose a card or pull the lever", () => {
    for (const round of [1, 2]) {
      const g = game("sifting", round);
      const [left, right] = pad(g).picks;
      expect(left).toMatchObject({ does: { tap: 0 }, picture: { of: "rule", rule: g.state.board.rule }, key: "←" });
      expect(right).toMatchObject({ does: { tap: 1 }, picture: { of: "others" }, word: "Others", key: "→" });
      expect(pad(g).go).toBeNull();
    }
    const g = game("sifting", 3);
    const third = pad(g);
    expect(third.picks.map(({ does, picture }) => [does, picture])).toEqual(g.state.board.cards.map((rule, answer) => [{ answer }, { of: "rule", rule }]));
    expect(third.go).toMatchObject({ word: "Pull", does: { press: "go" } });
    // One that was not it is set aside, and says so itself when it is pressed again.
    const out = pad({ ...g, state: { ...g.state, out: g.state.out.map((_, i) => i === 1) } });
    expect(out.picks.map((card) => card.out)).toEqual([false, true, false]);
    expect(out.picks[1].ready).toBe(true);
    // The one the machine is looking at stays pressed.
    const looking = pad({ ...g, state: { ...g.state, phase: "run", card: 2 } });
    expect(looking.picks.map(({ down }) => down)).toEqual([false, false, true]);
  });

  it("have a name of their own each, which begins with the word that is on them, and no key is on two of them", () => {
    for (const id of STANDING) {
      for (const round of ROUNDS) {
        for (const now of states(id, round)) {
          const p = pad(now);
          const all = buttons(p);
          expect(new Set(all.map((button) => button.id)).size).toBe(all.length);
          expect(new Set(all.map((button) => button.label)).size, all.map((button) => button.label).join(" | ")).toBe(all.length);
          for (const { word, label, picture } of all) {
            expect(label).toMatch(/^[A-Z0-9]/);
            if (word !== null) expect(label.toLowerCase().startsWith(word.toLowerCase()), `${word}: ${label}`).toBe(true);
            // Nobody has to read to know what a button does.
            expect(picture).not.toBeNull();
          }
          const keys = [...all.flatMap(({ key }) => (key ? [key] : [])), ...p.hints.flatMap((hint) => hint.keys)];
          expect(new Set(keys).size, keys.join(" ")).toBe(keys.length);
        }
      }
    }
  });

  it("tell of every key their game listens to, and of no other", () => {
    const signs = { left: "←", right: "→", up: "↑", down: "↓", go: "Space" } as const;
    for (const id of STANDING) {
      for (const round of ROUNDS) {
        const heard = new Set<string>();
        for (const now of [...states(id, round), later(id, round, 2)]) {
          if (now.state.phase !== "play") continue;
          for (const press of ["left", "right", "up", "down", "go"] as const) if (pressCity(now, press).events.some(({ event }) => event.type !== "nudge" && event.type !== "end")) heard.add(signs[press]);
          if (id === "beaming") ["←", "→"].forEach((key) => heard.add(key));
        }
        const p = pad(later(id, round, 2));
        const told = new Set([...buttons(p).flatMap(({ key }) => (key ? [key] : [])), ...p.hints.flatMap((hint) => hint.keys)]);
        // Some keys do just what another does: those need no telling.
        const same: Record<string, string[]> = { "beaming 2": ["↑", "↓"], "beaming 3": ["↑", "↓"], "sifting 3": ["↓"] };
        expect([...heard].filter((key) => !told.has(key)).sort(), `${id} ${round}`).toEqual([...(same[`${id} ${round}`] ?? [])].sort());
        expect([...told].filter((key) => !heard.has(key)), `${id} ${round}`).toEqual([]);
      }
    }
  });

  it("all rest while something runs by itself, and at the end", () => {
    for (const id of STANDING) {
      for (const round of ROUNDS) {
        const phases = new Set<string>();
        for (const now of [...states(id, round), { ...game(id, round), state: { ...game(id, round).state, phase: "rest" } } as CityGame]) {
          const { phase } = now.state;
          phases.add(phase === "play" ? "play" : "rest");
          const all = buttons(pad(now));
          if (phase !== "play") expect(all.filter(({ ready, glow }) => ready || glow)).toEqual([]);
          // Only an arrow that leads nowhere rests while there is something to do.
          else for (const button of all) expect(button.ready || button.picture?.of === "arrow", `${id}: ${button.label}`).toBe(true);
        }
        expect(phases.size, `${id} ${round}`).toBe(2);
      }
    }
  });

  it("light the one that the friend means once the help is lit, and none before", () => {
    for (const id of STANDING) {
      for (const round of ROUNDS) {
        for (const now of states(id, round)) {
          if (now.state.phase !== "play") continue;
          expect(lit({ ...now, state: { ...now.state, lit: false } } as CityGame)).toEqual([]);
          const helped = { ...now, state: { ...now.state, lit: true } } as CityGame;
          // A gap, a switch or a thing in a gap is lit on the board itself; and nobody has to press anything while a flower wakes.
          const elsewhere = (helped.id === "wiring" && sparksHint(helped.state).kind === "place") || (helped.id === "beaming" && beamsHint(helped.state).kind === "wait");
          expect(lit(helped).length, `${id} ${round}`).toBe(elsewhere ? 0 : 1);
        }
      }
    }
  });

  it("lead to the end of every round when nothing but what is lit is ever pressed", () => {
    for (const id of STANDING) {
      for (const round of ROUNDS) {
        const { game: end, events } = playCity(startCity(id, round, 11, 0), 900, (now) => {
          const [only] = lit(now);
          if (only) return finger(only);
          // Where the board itself is lit, the finger goes there.
          if (now.id === "wiring" && now.state.lit && now.state.phase === "play") {
            const hint = sparksHint(now.state);
            if (hint.kind === "place") return { tap: hint.place };
          }
          return {};
        });
        expect(end.state.phase, `${id} ${round}`).toBe("done");
        expect(events.filter(({ event }) => event.type === "other" || event.type === "nudge"), `${id} ${round}`).toEqual([]);
      }
    }
  });

  it("light the arrow towards the peg that wants a gear before the gear itself", () => {
    const g = later("gearing", 1, 2);
    const last = g.state.board.open[g.state.board.open.length - 1];
    const away = { ...g, state: { ...g.state, lit: true, pick: last } } as CityGame;
    expect(lit(away).map(({ does }) => does)).toEqual([{ press: "left" }]);
  });

  it("have the card picked out with the keys told from the others, and one of them always", () => {
    for (const [id, round] of [["coding", 1], ["coding", 3], ["wiring", 2], ["sifting", 3]] as const) {
      const g = game(id, round);
      expect(pad(g).picks.map(({ picked }) => picked).filter(Boolean), id).toHaveLength(1);
      const next = pressCity(g, "right").game;
      const at = (now: CityGame) => pad(now).picks.findIndex(({ picked }) => picked);
      expect(at(next), id).toBe(at(g) + 1);
    }
  });
});

describe("what is to be done in the city's games", () => {
  const card = (g: CityGame): TaskCard => cityTask(g)!;

  it("stands on a card from the friend whose game it is, once it has been told, until the cheer", () => {
    for (const id of STANDING) {
      for (const round of ROUNDS) {
        const begun = startCity(id, round, 5, 0);
        expect(cityTask({ ...begun, state: { ...begun.state, asked: false } } as CityGame), `${id} ${round}`).toBeNull();
        const told = game(id, round);
        expect(card(told)).toMatchObject({ who: ACTIVITY_HOSTS[id], way: false });
        for (const phase of ["run", "rest"]) expect(cityTask({ ...told, state: { ...told.state, phase } } as CityGame), phase).toEqual(card(told));
        for (const phase of ["finish", "done"]) expect(cityTask({ ...told, state: { ...told.state, phase } } as CityGame), phase).toBeNull();
      }
    }
    expect(cityTask(game("hovering"))).toBeNull();
  });

  it("is short, and as kind as everything else", () => {
    for (const id of STANDING) {
      for (const round of ROUNDS) {
        for (const now of states(id, round)) {
          const told = cityTask(now);
          if (!told) continue;
          const { words, sum } = told;
          // One line or two beside the friend's face, or a sum on a line of its own.
          expect([words, sum].filter(Boolean)).toHaveLength(1);
          expect((words ?? "").length, `${words}`).toBeLessThanOrEqual(id === "sifting" ? 48 : 36);
          expect(words ?? sum).toMatch(/^[A-Z0-9]/);
          expect(`${words} ${sum}`).not.toMatch(/wrong|undefined|NaN/i);
          if (sum !== null) expect(sum.length).toBeLessThanOrEqual(17);
        }
      }
    }
  });

  it("tells of the very lamps that are wished for, and of the bell just as it is to ring", () => {
    const seen = new Set<string>();
    for (let seed = 1; seed < 60; seed++) {
      const wires = game("wiring", 3, {}, seed);
      const { wish } = wires.state.board;
      const { words } = card(wires);
      seen.add(words!);
      for (const lamp of ["star", "moon"] as const) expect(new RegExp(lamp).test(words!), `${words}`).toBe(wish!.includes(lamp));
      expect(/only/.test(words!)).toBe(wish!.length === 1);
      const bell = game("gearing", 3, {}, seed);
      const { rings, turns } = bell.state.board.wish!;
      expect(card(bell)).toMatchObject({ words: null, sum: `${turns} ${turns === 1 ? "turn" : "turns"} = ${rings} ${rings === 1 ? "ring" : "rings"}` });
    }
    expect(seen.size).toBeGreaterThan(1);
    // The last turn of the second round is the other way round.
    const dark = game("wiring", 2);
    expect(card(dark).words).toMatch(/light the lamp/i);
    expect(card({ ...dark, state: { ...dark.state, board: { ...dark.state.board, dark: true } } }).words).toMatch(/keep the lamp dark/i);
  });

  it("names the rule in the first two rounds of the sorting, and keeps it secret in the third", () => {
    for (let seed = 1; seed < 40; seed++) {
      for (const round of [1, 2] as const) {
        const g = game("sifting", round, {}, seed);
        const { words } = card(g);
        expect(words).toMatch(/[a-z] go left!$/);
        for (const { is, not } of g.state.board.rule) {
          expect(words!.toLowerCase()).toContain(is);
          expect(/not|without/.test(words!)).toBe(g.state.board.rule.some((part) => part.not));
          if (not) expect(words!.toLowerCase()).toMatch(new RegExp(`(not ${is}|without a ${is})`));
        }
        // Whatever fits goes to the box with the rule on it: what the card says is what counts.
        const well = tapCity(g, fits(g.state.board.rule, g.state.board.things[g.state.at]) ? 0 : 1).game as Of<"sifting">;
        expect(well.state.sent?.well).toBe(true);
      }
      const secret = game("sifting", 3, {}, seed);
      for (const { is } of secret.state.board.rule) expect(card(secret).words!.toLowerCase()).not.toContain(is);
    }
  });

  it("says how often the row is done, and how many robots it is for", () => {
    expect(card(game("coding", 1)).words).toMatch(/Tock/);
    expect(card(game("coding", 2)).words).toBe("Tock does your row three times!");
    expect(card(game("coding", 3)).words).toMatch(/both/i);
  });
});

describe("the Hover Cup on the screen", () => {
  it("shows the lap and the place, and that Milo is home", () => {
    const race = game("hovering", 1);
    expect(cupCard(race.state)).toEqual({ lap: 1, laps: 2, place: 8, karts: 8, home: false });
    expect(lapLine(cupCard({ ...race.state, lap: 2, place: 3 }))).toBe("Lap 2 of 2");
    for (const phase of ["finish", "done"] as const) {
      const home = cupCard({ ...race.state, phase, lap: 2, place: 2 });
      expect(home).toMatchObject({ place: 2, home: true });
      expect(lapLine(home)).toBe("Finished!");
    }
  });

  it("names the keys of the racer, with the way out while there is one", () => {
    expect(hoverKeys(null)).toEqual([
      { keys: ["↑"], what: "Go" },
      { keys: ["↓"], what: "Back" },
      { keys: ["←", "→"], what: "Steer" },
      { keys: ["Space"], what: "Hop" },
    ]);
    expect(hoverKeys("kart-out")).toEqual([...hoverKeys(null), { keys: ["E"], what: "Hop out" }]);
    // Whoever is handed the card may change it.
    hoverKeys(null)[0].keys.push("W");
    expect(hoverKeys(null)[0].keys).toEqual(["↑"]);
    expect(freeDriveHints("kart-out")).not.toEqual(hoverKeys("kart-out"));
  });
});

describe("the city's games among the others", () => {
  const session = (g: CityGame, status: ActivitySession["status"] = "playing") => ({ id: g.id, round: 2, status, leaving: false, game: g }) as unknown as ActivitySession;

  it("have their pads, their cards, their keys and their ticks on the overlay", () => {
    for (const id of STANDING) {
      expect(padKind(id)).toBe("city");
      expect(keyHints(id)).toEqual([]);
      const g = game(id, 2);
      const view = activityView(session(g), true);
      expect(view.city, id).toEqual(cityPad(g));
      expect(view.task, id).toEqual(cityTask(g));
      expect(taskCard(g), id).toEqual(cityTask(g));
      expect(view.tally).toEqual({ done: 0, need: g.state.need });
      expect(view.race).toBeNull();
      expect(padNow(view)).toBe("city");
      expect(padNow({ ...view, status: "round-complete" })).toBeNull();
      expect(view.answers).toBeNull();
      expect(view.pad).toBeUndefined();
    }
  });

  it("have the race's own pad with Hop, its lap and place, and the button that is lit", () => {
    expect(padKind("hovering")).toBe("hover");
    expect(keyHints("hovering")).toEqual(hoverKeys(null));
    const race = game("hovering", 1);
    const view = activityView(session(race), true);
    expect(view.race).toEqual(cupCard(race.state));
    expect(view.city).toBeUndefined();
    expect(view.tally).toBeNull();
    expect(padNow(view)).toBe("hover");
    expect(view.hover).toBeUndefined();
    const told = (hint: "go" | "back") => activityView(session({ ...race, state: { ...race.state, phase: "race", hint } }), true).hover;
    expect(told("go")).toBe("go");
    expect(told("back")).toBe("back");
    // Hop, pressed on the way to the canal, stays down until he is there.
    expect(view.kept).toBeUndefined();
    const { racer } = race.state.milo;
    expect(activityView(session({ ...race, state: { ...race.state, phase: "race", milo: { ...race.state.milo, racer: { ...racer, waits: true } } } }), true).kept).toBe(true);
  });

  it("change what is on the screen only when something changes: the overlay is not drawn afresh every frame", () => {
    for (const id of CITY_GAMES) {
      const seen = new Set<string>();
      let now = readyCity(id, 1);
      for (let i = 0; i < 90; i++) {
        now = playCity(now, 1 / 30, () => ({})).game;
        seen.add(JSON.stringify(activityView(session(now), true)));
      }
      expect(seen.size, id).toBeLessThanOrEqual(id === "hovering" ? 4 : 1);
    }
  });

  it("obeys the help of the orders to the letter: the lit card is the one that is named", () => {
    const g = game("coding", 1, { lit: true });
    const hint = ordersHint(g.state);
    if (hint.kind !== "lay") throw new Error("nothing to lay");
    expect(lit(g)[0].picture).toEqual({ of: "order", card: hint.card });
  });
});
