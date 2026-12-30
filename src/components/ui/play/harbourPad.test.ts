import { describe, expect, it } from "vitest";
import { answerActivity, pressActivity, roundCount, type ActivityGame } from "@/game/logic/activities";
import { startCompass } from "@/game/logic/captainsCompass";
import { startShares } from "@/game/logic/fairShares";
import { COMPASS_COURSE, REGATTA_COURSES } from "@/game/logic/harbourSite";
import { startShop } from "@/game/logic/harbourShop";
import { startBerth } from "@/game/logic/measureBerth";
import { nextBuoy, startRegatta } from "@/game/logic/regatta";
import { startTally } from "@/game/logic/tallyCatch";
import { activityView, keyHints, padKind, talkByButtons, taskCard, wayGuide } from "./actionPad";
import { chartSpot, chartView, harbourTask, harbourWay, quayPad, regattaCard, type QuayButton } from "./harbourPad";

const shop = (round: number, seed = 1): ActivityGame => ({ id: "paying", state: { ...startShop(round, seed, 0), said: true } });
const shares = (round: number, seed = 1): ActivityGame => ({ id: "sharing", state: { ...startShares(round, seed, 0), said: true } });
const berth = (round: number, seed = 1): ActivityGame => ({ id: "mooring", state: { ...startBerth(round, seed, 0), said: true } });
const catching = (round: number, seed = 1): ActivityGame => ({ id: "tallying", state: { ...startTally(round, seed, 0), said: true, played: 1 } });
const regatta = (round: number): ActivityGame => ({ id: "sailing", state: { ...startRegatta(round, 1, 0, REGATTA_COURSES[round - 1]), phase: "race" } });
const compass = (round: number): ActivityGame => ({ id: "charting", state: { ...startCompass(round, 1, 0, COMPASS_COURSE), said: true } });

/** What pressing a button on the screen does to the game. */
const press = (game: ActivityGame, button: QuayButton) => ("answer" in button.does ? answerActivity(game, button.does.answer) : pressActivity(game, button.does.press)).game;
const all = (game: ActivityGame) => {
  const pad = quayPad(game);
  return pad ? [...pad.picks, ...pad.acts] : [];
};
const lit = (game: ActivityGame): ActivityGame => ({ ...game, state: { ...game.state, lit: true } }) as ActivityGame;

/** Presses the glowing button again and again, as a child who follows the light would, until the round is over. */
function followTheLight(start: ActivityGame): { game: ActivityGame; presses: number } {
  let game = start;
  let presses = 0;
  for (; presses < 400; presses++) {
    if (game.state.phase === "rest") {
      return { game, presses };
    }
    const glowing = all(lit(game)).filter((b) => b.glow);
    expect(glowing).toHaveLength(1);
    expect(glowing[0].ready).toBe(true);
    if (game.id === "tallying") game = { ...game, state: { ...game.state, played: game.state.played + 1 } };
    const next = press(game, glowing[0]);
    if (next.state.phase === "finish") return { game: next, presses: presses + 1 };
    game = next;
  }
  throw new Error("the light led nowhere");
}

describe("the buttons of the quay's games", () => {
  it("are there for the four games played on the quay, and for no other", () => {
    for (const game of [shop(1), shares(1), berth(1), catching(1)]) {
      expect(quayPad(game)).not.toBeNull();
      expect(padKind(game.id)).toBe("quay");
    }
    for (const game of [regatta(1), compass(1)]) {
      expect(quayPad(game)).toBeNull();
      expect(padKind(game.id)).toBe("drive");
    }
  });

  it("light one button at a time when help is wanted, and the light leads all the way to the end of a turn, by touch alone", () => {
    for (const round of [1, 2, 3]) for (const seed of [1, 2, 3, 4]) for (const game of [shop(round, seed), shares(round, seed), berth(round, seed), catching(round, seed)]) followTheLight(game);
  });

  it("light nothing before help is wanted", () => {
    for (const game of [shop(1), shares(2), berth(3), catching(1)]) expect(all(game).some((b) => b.glow)).toBe(false);
  });

  it("at the shop are the coins there are to use, taking one back, and paying", () => {
    const pad = quayPad(shop(2))!;
    expect(pad.picks.map((b) => b.coin)).toEqual([1, 2, 5, 10, 20]);
    expect(pad.acts.map((b) => b.label)).toEqual(["Take one back", "Pay!"]);
    // A picture of its own: the round arrow is for turning and for starting again.
    expect(pad.acts[0].icon).toBe("undo");
    expect(quayPad(shop(3))!.acts[1].label).toBe("Give the change!");
  });

  it("at Fair Shares go along the boats, a crate in and a crate out; and are numbers once Winnie asks how many", () => {
    const game = shares(1);
    expect(all(game).map((b) => b.label)).toEqual(["The boat to the left", "Take a crate out", "Put a crate in", "The boat to the right", "All fair!"]);
    const { game: rest } = followTheLight(game);
    expect(rest.state.phase).toBe("rest");
    const asked = { ...game, state: { ...(game.state as ReturnType<typeof startShares>), step: "each" as const, choices: [2, 3, 4] } } as ActivityGame;
    expect(quayPad(asked)!.picks.map((b) => b.number)).toEqual([2, 3, 4]);
    expect(quayPad(asked)!.acts).toEqual([]);
  });

  it("at the wharf lay one more, pick one up, and say it is just as long", () => {
    expect(all(berth(1)).map((b) => b.label)).toEqual(["Pick one up", "Lay one more", "Just as long!"]);
  });

  it("at the tally board are the pictures of what comes ashore, by name", () => {
    expect(quayPad(catching(1))!.picks.map((b) => b.item)).toEqual(["biscuit", "shell", "weed"]);
    expect(quayPad(catching(1))!.picks.map((b) => b.label)).toEqual(["fish biscuits", "shells", "seaweed"]);
  });

  it("show the one the keys have picked out", () => {
    const moved = pressActivity(shop(1), "right").game;
    expect(quayPad(moved)!.picks.map((b) => b.picked)).toEqual([false, true, false]);
  });

  it("have names a screen reader can say, no two alike", () => {
    for (const game of [shop(3), shares(3), berth(1), catching(2)]) {
      const labels = all(game).map((b) => b.label);
      expect(new Set(labels).size).toBe(labels.length);
      for (const label of labels) expect(label.length).toBeGreaterThan(0);
    }
  });

  it("go away once the round is over", () => {
    for (const game of [shop(1), shares(1)]) {
      for (const phase of ["finish", "done"] as const) expect(quayPad({ ...game, state: { ...game.state, phase } } as ActivityGame)).toBeNull();
    }
  });
});

describe("what the harbour's friends ask, kept up on a card", () => {
  it("says what is to be done as long as it is to be done", () => {
    for (const round of [1, 2, 3]) {
      for (const game of [shop(round), shares(round), berth(round), catching(round), compass(round), regatta(round)]) {
        const card = harbourTask(game);
        expect(card?.words, `${game.id} ${round}`).toBeTruthy();
        expect(card!.words!.length).toBeLessThan(75);
        expect(taskCard(game)).toEqual(card);
      }
    }
    expect(harbourTask({ ...shop(1), state: { ...shop(1).state, said: false } } as ActivityGame)).toBeNull();
    expect(harbourTask({ ...shop(1), state: { ...shop(1).state, phase: "rest" } } as ActivityGame)).toBeNull();
  });

  it("names the next buoy, with an arrow, all through the race, and no point of the compass that would change beside it", () => {
    const game = regatta(1);
    if (game.id !== "sailing") return;
    expect(harbourTask(game)).toMatchObject({ who: "gulliver", way: true });
    expect(harbourTask(game)!.words).toBe(`Buoy\u00a0${nextBuoy(game.state, game.state.milo) + 1}!`);
    const way = harbourWay(game)!;
    const buoy = REGATTA_COURSES[0].buoys[0];
    const boat = game.state.milo.boat;
    expect(Math.sin(way)).toBeCloseTo((buoy.x - boat.x) / Math.hypot(buoy.x - boat.x, buoy.z - boat.z), 6);
    // The card's arrow is turned by the rule every game shares, which hands the harbour's way on.
    expect(wayGuide(game)).toEqual({ yaw: way });
  });

  it("leads to a square with an arrow only once the search has been long", () => {
    expect(harbourTask(compass(1))!.way).toBe(false);
    expect(harbourWay(compass(1))).toBeNull();
    const long = compass(1);
    const helped = { ...long, state: { ...long.state, stops: 3 } } as ActivityGame;
    expect(harbourTask(helped)!.way).toBe(true);
    expect(harbourWay(helped)).not.toBeNull();
    expect(wayGuide(compass(1))).toBeNull();
    expect(wayGuide(helped)).toEqual({ yaw: harbourWay(helped) });
  });
});

describe("how much is done", () => {
  it("counts turns, squares and answers out of what finishes the round, and laps in the regatta", () => {
    for (const game of [shop(1), shares(1), berth(1), catching(1), compass(1)]) {
      expect(roundCount(game)!.done).toBe(0);
      expect(roundCount(game)!.need).toBeGreaterThan(1);
      expect(roundCount({ ...game, state: { ...game.state, right: 2 } } as ActivityGame)!.done).toBe(2);
    }
    const game = regatta(3);
    if (game.id !== "sailing") return;
    expect(roundCount(game)).toBeNull();
    expect(regattaCard(game.state)).toEqual({ lap: 1, laps: 3, place: 4, karts: 4, home: false });
    expect(regattaCard({ ...game.state, phase: "finish", place: 2, milo: { ...game.state.milo, home: 2 } })).toMatchObject({ place: 2, home: true });
  });
});

describe("Sylvie's chart on the screen", () => {
  it("has every square by its name, row 1 at the bottom, and shows the shut one", () => {
    const chart = chartView(compass(1))!;
    expect(chart.squares).toHaveLength(16);
    expect(chart.squares.slice(0, 4).map((s) => s.name)).toEqual(["A4", "B4", "C4", "D4"]);
    expect(chart.squares.slice(12).map((s) => s.name)).toEqual(["A1", "B1", "C1", "D1"]);
    expect(chart.squares.filter((s) => s.look === "shut").map((s) => s.name)).toEqual(["A3"]);
    expect(chartView(regatta(1))).toBeNull();
  });

  it("puts the boat where it is, north at the top, and keeps it on the chart", () => {
    const { columns, rows, size } = COMPASS_COURSE;
    expect(chartSpot({ x: columns[0], z: rows[0] })).toEqual({ across: 0.125, down: 0.875 });
    expect(chartSpot({ x: columns[3], z: rows[3] - size / 2 })).toEqual({ across: 0.875, down: 0 });
    expect(chartSpot({ x: 999, z: -999 })).toEqual({ across: 1, down: 0 });
  });

  it("never gives the answer away before help is wanted, and marks where the way starts for as long as it is looked for", () => {
    for (const round of [1, 2, 3]) {
      const chart = chartView(compass(round))!;
      expect(chart.squares.some((s) => s.look === "glow")).toBe(false);
      expect(chart.squares.filter((s) => s.from)).toHaveLength(round === 1 ? 0 : 1);
      const game = compass(round);
      if (round === 1 || game.id !== "charting") continue;
      const { from } = game.state.clue;
      const away = chartView({ ...game, state: { ...game.state, boat: { ...game.state.boat, x: COMPASS_COURSE.columns[3], z: COMPASS_COURSE.rows[3] } } })!;
      expect(away.squares.find((s) => s.from)!.name).toBe(`${"ABCD"[from!.col]}${from!.row + 1}`);
    }
  });
});

describe("the overlay", () => {
  it("shows all of this in one piece, that stays the same while nothing on screen changes", () => {
    const session = (game: ActivityGame) => ({ id: game.id, game, round: 1, status: "playing", leaving: false }) as never;
    expect(activityView(session(shop(1)), true).quay).toEqual(quayPad(shop(1)));
    expect(activityView(session(compass(1)), true).chart).toEqual(chartView(compass(1)));
    expect(activityView(session(regatta(1)), true).race).not.toBeNull();
    const a = shop(1);
    const later = { ...a, state: { ...a.state, time: 9, played: 3 } } as ActivityGame;
    expect(JSON.stringify(activityView(session(later), true))).toBe(JSON.stringify(activityView(session(a), true)));
  });

  it("tells the keys of each game", () => {
    for (const id of ["sailing", "charting"] as const) expect(keyHints(id).map((h) => h.what)).toContain("Steer");
    for (const id of ["paying", "sharing", "mooring", "tallying"] as const) expect(keyHints(id).some((h) => h.keys.includes("Space"))).toBe(true);
    expect(talkByButtons("sailing")).toBe(true);
    expect(talkByButtons("paying")).toBe(false);
  });

  it("tells on the card what the keys do just now: with numbers to choose from they choose one, and Space gives Lottie's change where it paid", () => {
    /** The first moment of a game, following the light, when there are numbers on the buttons. */
    const asked = (start: ActivityGame): ActivityGame => {
      let game = start;
      for (let i = 0; i < 60 && all(game).every((b) => b.number === undefined); i++) {
        if (game.id === "tallying") game = { ...game, state: { ...game.state, played: game.state.played + 1 } };
        const next = all(lit(game)).find((b) => b.glow);
        if (!next) throw new Error("nothing glows");
        game = press(game, next);
        if (game.state.phase === "rest") game = { ...game, state: { ...game.state, phase: "play" } } as ActivityGame;
      }
      return game;
    };
    for (const start of [shares(1), berth(1)]) {
      expect(quayPad(start)!.hints, start.id).toEqual(keyHints(start.id));
      const question = asked(start);
      const { picks, hints } = quayPad(question)!;
      expect(hints, start.id).toEqual([
        { keys: ["←", "→"], what: "Pick a number" },
        { keys: ["Space"], what: "Choose" },
      ]);
      // And so they do: the arrows go along the numbers, and Space gives the one picked out.
      expect(quayPad(pressActivity(question, "right").game)!.picks.map((b) => b.picked)).toEqual([false, true, false]);
      const right = all(lit(question)).findIndex((b) => b.glow);
      let there = question;
      for (let i = picks.findIndex((b) => b.picked); i < right; i++) there = pressActivity(there, "right").game;
      expect(pressActivity(there, "go").game, start.id).toEqual(answerActivity(there, picks[right].number!).game);
    }
    expect(quayPad(shop(1))!.hints).toEqual(keyHints("paying"));
    expect(quayPad(shop(3))!.hints.map((h) => h.what)).toEqual(["Pick a coin", "Put, take back", "Give the change"]);
    expect(quayPad(catching(1))!.hints).toEqual(keyHints("tallying"));
  });
});
