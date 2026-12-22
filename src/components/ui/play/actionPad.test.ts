import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { climbAskLine, flightCallLine, jumpAskLine, parcelAskLine, raceCallLine, skittleAskLine } from "@/game/logic/actionWords";
import { answerActivity, FLIGHT_COURSE, pickActivityHold, startActivity, tickActivity, type ActivityEvent, type ActivityGame } from "@/game/logic/activities";
import { upcomingSite } from "@/game/logic/eagleFlight";
import { IDLE, type KartInput } from "@/game/logic/kart";
import { SKITTLES } from "@/game/logic/kartSkittles";
import { lapsFor } from "@/game/logic/lapRace";
import { JUMP, padLabel } from "@/game/logic/longJump";
import { PARCELS } from "@/game/logic/parcelPost";
import { PARKING } from "@/game/logic/parkIt";
import { GATES } from "@/game/logic/sumGates";
import type { ActivitySession } from "@/game/state/gameStore";
import { ACTION_GAMES, DRIVING_GAMES } from "@/game/world/types";
import { activityView, answerButtons, callCard, climbStrip, freeDriveHints, holdButtons, keyHints, lambTokens, lapLine, padKind, padNow, pedalsFor, placeWord, raceCard, roundChoices, shotHeading, sumLine, talkByButtons, tally, taskCard, wayTurn } from "./actionPad";

const STEP = 1 / 60;
const FAR = { x: 0, z: -400 };

/**
 * A game moved on frame by frame until `until` says stop. In a race Milo
 * steers the way Yuki called; in the sky he steers the way Skye asked.
 */
function play(game: ActivityGame, until: (game: ActivityGame, events: ActivityEvent[]) => boolean, start = 0, seconds = 90): { game: ActivityGame; time: number } {
  let g = game;
  for (let t = start + STEP; t < start + seconds; t += STEP) {
    const step = tickActivity(g, t, { ...IDLE, steer: steering(g), milo: FAR });
    g = step.game;
    if (until(g, step.events)) return { game: g, time: t };
  }
  throw new Error("the game never got there");
}

function steering(game: ActivityGame): number {
  if (game.id === "racing") {
    const { calls, next, called } = game.state;
    return called > next ? (calls[next] === "left" ? -1 : 1) : 0;
  }
  if (game.id === "flying") {
    const up = upcomingSite(game.state, FLIGHT_COURSE);
    if (!up) return 0;
    const want = game.state.wants[up.index];
    return want === "high" || want === "over" ? 1 : -1;
  }
  return 0;
}

const called = (type: string) => (_: ActivityGame, events: ActivityEvent[]) => events.some((e) => e.event.type === type);

describe("how each mountain game is steered on screen", () => {
  it("is left and right on the sled, up and down on Skye's back, three holds on the rock, and Milo's own feet among the lambs", () => {
    expect(padKind("racing")).toBe("steer-x");
    expect(padKind("flying")).toBe("steer-y");
    expect(padKind("climbing")).toBe("holds");
    expect(padKind("herding")).toBe("walk");
  });

  it("names the keys that steer each one, where the usual keys are not enough", () => {
    expect(keyHints("racing").map((hint) => hint.keys)).toEqual([["←", "→"]]);
    expect(keyHints("flying").map((hint) => hint.keys)).toEqual([["↑", "↓"]]);
    expect(keyHints("climbing").map((hint) => hint.keys)).toEqual([["←", "↑", "→"]]);
    expect(keyHints("herding")).toEqual([]);
    for (const id of ["racing", "flying", "climbing"] as const) expect(keyHints(id)[0].what.length).toBeGreaterThan(3);
  });
});

describe("Yuki's call on screen", () => {
  it("is not shown before she calls the first fork", () => {
    expect(callCard(startActivity("racing", 1, 4, 0), true)).toBeNull();
  });

  it("shows her word, with the arrow and a glow on the button to press in the first round", () => {
    const { game } = play(startActivity("racing", 1, 4, 0), called("call"));
    if (game.id !== "racing") throw new Error("not a race");
    const side = game.state.calls[game.state.next];
    expect(callCard(game, true)).toEqual({ who: "yuki", word: raceCallLine(side), arrow: side, glow: true });
  });

  it("keeps the arrow but not the glow in the second round, and only the word in the third", () => {
    const second = play(startActivity("racing", 2, 4, 0), called("call")).game;
    const third = play(startActivity("racing", 3, 4, 0), called("call")).game;
    if (second.id !== "racing" || third.id !== "racing") throw new Error("not a race");
    expect(callCard(second, true)).toMatchObject({ arrow: second.state.calls[second.state.next], glow: false });
    expect(callCard(third, true)).toMatchObject({ word: raceCallLine(third.state.calls[third.state.next]), arrow: null, glow: false });
  });

  it("always shows the arrow when the voice is off, so a child who cannot hear her can still go her way", () => {
    const third = play(startActivity("racing", 3, 4, 0), called("call")).game;
    if (third.id !== "racing") throw new Error("not a race");
    expect(callCard(third, false)?.arrow).toBe(third.state.calls[third.state.next]);
  });

  it("goes once Milo is past the fork, until she calls the next", () => {
    const { game } = play(startActivity("racing", 1, 4, 0), called("whoosh"));
    if (game.id !== "racing") throw new Error("not a race");
    if (game.state.called > game.state.next) expect(callCard(game, true)?.word).toBe(raceCallLine(game.state.calls[game.state.next]));
    else expect(callCard(game, true)).toBeNull();
    const finished = play(game, (g) => g.state.phase === "finish" || g.state.phase === "done").game;
    expect(callCard(finished, true)).toBeNull();
  });
});

describe("Skye's call on screen", () => {
  it("is not shown while she takes off", () => {
    expect(callCard(startActivity("flying", 1, 4, 0), true)).toBeNull();
  });

  it("names the way and the place, with an arrow up or down and a glow in the first round", () => {
    const { game } = play(startActivity("flying", 1, 4, 0), called("call"));
    if (game.id !== "flying") throw new Error("not a flight");
    const up = upcomingSite(game.state, FLIGHT_COURSE)!;
    const want = game.state.wants[up.index];
    const goesUp = want === "high" || want === "over";
    expect(callCard(game, true)).toEqual({
      who: "skye",
      word: flightCallLine(FLIGHT_COURSE.sites[up.index].kind, want),
      arrow: goesUp ? "up" : "down",
      glow: true,
    });
  });

  it("is not shown on her loop before she asks about the next place", () => {
    const { game } = play(startActivity("flying", 1, 4, 0), (g) => {
      if (g.id !== "flying" || g.state.phase !== "loop") return false;
      const up = upcomingSite(g.state, FLIGHT_COURSE);
      return up !== null && g.state.calledPass < up.pass;
    });
    expect(callCard(game, true)).toBeNull();
  });

  it("brings the arrow back at a place that was passed the other way", () => {
    const { game } = play(startActivity("flying", 3, 4, 0), called("call"));
    if (game.id !== "flying") throw new Error("not a flight");
    const up = upcomingSite(game.state, FLIGHT_COURSE)!;
    const misses = game.state.misses.map((m, i) => (i === up.index ? m + 1 : m));
    expect(callCard({ id: "flying", state: { ...game.state, misses } }, true)?.arrow).toMatch(/^(up|down)$/);
  });

  it("keeps the arrow but not the glow in the second round", () => {
    const { game } = play(startActivity("flying", 2, 4, 0), called("call"));
    if (game.id !== "flying") throw new Error("not a flight");
    expect(callCard(game, true)).toMatchObject({ arrow: expect.stringMatching(/^(up|down)$/), glow: false });
  });

  it("leaves out the arrow in the third round unless the voice is off", () => {
    const { game } = play(startActivity("flying", 3, 4, 0), called("call"));
    if (game.id !== "flying") throw new Error("not a flight");
    expect(callCard(game, true)).toMatchObject({ arrow: null, glow: false });
    expect(callCard(game, false)?.arrow).toMatch(/^(up|down)$/);
  });

  it("is not shown once she heads home", () => {
    const { game } = play(startActivity("flying", 1, 4, 0), called("call"));
    if (game.id !== "flying") throw new Error("not a flight");
    expect(callCard({ id: "flying", state: { ...game.state, phase: "landing" } }, true)).toBeNull();
  });
});

/** A climb with Gus asking about the first row. */
function asking(round: number): { game: ActivityGame; time: number } {
  return play(startActivity("climbing", round, 9, 0), (g) => g.state.phase === "choose");
}

describe("Gus's question and the letter buttons", () => {
  it("shows his question while he waits for a hold to be picked, and no arrow", () => {
    const { game } = asking(2);
    if (game.id !== "climbing") throw new Error("not a climb");
    expect(callCard(game, true)).toEqual({ who: "gus", word: climbAskLine(game.state), arrow: null, glow: false });
    expect(callCard(startActivity("climbing", 2, 9, 0), true)).toBeNull();
  });

  it("puts the row's three letters on three buttons, left to right as on the rock", () => {
    const { game } = asking(1);
    if (game.id !== "climbing") throw new Error("not a climb");
    const row = game.state.rows[game.state.row];
    expect(holdButtons(game.state)).toEqual(row.letters.map((letter, column) => ({ column, letter, hint: false, picked: false, ready: true })));
  });

  it("lights the right button once two other holds have been tried", () => {
    const { game, time } = asking(1);
    if (game.id !== "climbing") throw new Error("not a climb");
    const { answer } = game.state.rows[0];
    const others = [0, 1, 2].filter((c) => c !== answer);
    let g = pickActivityHold(game, others[0], time).game;
    if (g.id !== "climbing") throw new Error("not a climb");
    expect(holdButtons(g.state)?.some((b) => b.hint)).toBe(false);
    g = pickActivityHold(g, others[1], time + 0.1).game;
    if (g.id !== "climbing") throw new Error("not a climb");
    expect(holdButtons(g.state)?.map((b) => b.hint)).toEqual([0, 1, 2].map((c) => c === answer));
  });

  it("marks the hold picked while Milo climbs to it, and takes no more picks", () => {
    const { game, time } = asking(1);
    if (game.id !== "climbing") throw new Error("not a climb");
    const { answer } = game.state.rows[0];
    const g = pickActivityHold(game, answer, time).game;
    if (g.id !== "climbing") throw new Error("not a climb");
    expect(g.state.phase).toBe("climbing");
    const buttons = holdButtons(g.state)!;
    expect(buttons.map((b) => b.picked)).toEqual([0, 1, 2].map((c) => c === answer));
    expect(buttons.every((b) => !b.ready)).toBe(true);
  });

  it("are not there before Gus asks, nor once Milo is at the top", () => {
    const start = startActivity("climbing", 1, 9, 0);
    if (start.id !== "climbing") throw new Error("not a climb");
    expect(holdButtons(start.state)).toBeNull();
    for (const phase of ["top", "down", "done"] as const) expect(holdButtons({ ...start.state, phase })).toBeNull();
  });
});

describe("the alphabet over the climb", () => {
  it("lights the next letter in the first round, with the letters climbed marked", () => {
    const { game } = asking(1);
    if (game.id !== "climbing") throw new Error("not a climb");
    const climb = { ...game.state, row: 2 };
    const letters = climb.rows.map((row) => row.letters[row.answer]);
    expect(climbStrip(climb)).toEqual(letters.map((letter, i) => ({ letter, state: i < 2 ? "done" : i === 2 ? "next" : "plain" })));
  });

  it("is only the letters in the second round, and not shown in the third", () => {
    const second = asking(2).game;
    const third = asking(3).game;
    if (second.id !== "climbing" || third.id !== "climbing") throw new Error("not a climb");
    const strip = climbStrip({ ...second.state, row: 3 })!;
    expect(strip.map((l) => l.letter)).toEqual(second.state.rows.map((row) => row.letters[row.answer]));
    expect(strip.every((l) => l.state === "plain")).toBe(true);
    expect(climbStrip(third.state)).toBeNull();
  });

  it("is all climbed once Milo rings the bell", () => {
    const { game } = asking(1);
    if (game.id !== "climbing") throw new Error("not a climb");
    const top = { ...game.state, phase: "top" as const, row: game.state.rows.length };
    expect(climbStrip(top)?.every((l) => l.state === "done")).toBe(true);
  });
});

describe("the lambs counted in", () => {
  it("has one for each lamb, blue bells first, filling from the left as the lambs come home", () => {
    const game = startActivity("herding", 3, 1, 0);
    if (game.id !== "herding") throw new Error("not a round-up");
    const lambs = game.state.lambs.map((lamb, i) => (i === 1 || i === 2 ? { ...lamb, mode: "penned" as const } : lamb));
    const tokens = lambTokens({ ...game.state, lambs });
    expect(tokens).toHaveLength(lambs.length);
    const bells = tokens.map((t) => t.bell);
    expect(bells).toEqual([...bells].sort((a, b) => (a === b ? 0 : a === "blue" ? -1 : 1)));
    for (const bell of ["blue", "yellow"] as const) {
      const mine = tokens.filter((t) => t.bell === bell);
      const home = lambs.filter((l) => l.bell === bell && l.mode === "penned").length;
      expect(mine.map((t) => t.home)).toEqual(mine.map((_, i) => i < home));
    }
  });
});

describe("the choices after a round", () => {
  type Session = Pick<ActivitySession, "id" | "status" | "leaving">;
  const session = (status: ActivitySession["status"], leaving = false): Session => ({ id: "racing", status, leaving });
  const choicesFor = (s: Session) => roundChoices(s);

  it("are not shown while the game is on, or while Skye is flying Milo home", () => {
    expect(roundChoices(session("playing"))).toEqual([]);
    expect(choicesFor({ id: "flying", status: "playing", leaving: true })).toEqual([]);
  });

  it("are shown once Skye lands with every place done, even if the child had asked to go home", () => {
    expect(choicesFor({ id: "flying", status: "round-complete", leaving: true }).map((c) => c.action)).toEqual(["next", "stop"]);
  });

  it("go on to the next round, or stop for now", () => {
    expect(roundChoices(session("round-complete")).map((c) => c.action)).toEqual(["next", "stop"]);
  });

  it("try the same round again, or stop for now, with nothing lost", () => {
    expect(roundChoices(session("again")).map((c) => c.action)).toEqual(["again", "stop"]);
  });

  it("take Milo back to the friend who played once every round is done", () => {
    expect(roundChoices(session("finished"))).toEqual([{ action: "back", label: "Back to Yuki" }]);
    expect(choicesFor({ id: "herding", status: "finished", leaving: false })).toEqual([{ action: "back", label: "Back to Lola" }]);
  });

  it("each say what they do", () => {
    const labels = [...roundChoices(session("round-complete")), ...roundChoices(session("again"))].map((c) => c.label);
    expect(labels).toEqual(["Next round", "Stop for now", "Try again", "Stop for now"]);
  });
});

describe("everything the overlay shows at once", () => {
  const session = (game: ActivityGame, round: number, status: ActivitySession["status"] = "playing", leaving = false): ActivitySession => ({
    id: game.id,
    round,
    game,
    status,
    leaving,
  });

  it("puts together the game, its round, the call, the letter buttons and the alphabet, and nothing that belongs to another game", () => {
    // Two rows up the rock, so the row the buttons are for is not the first.
    let { game, time } = asking(1);
    for (let row = 0; row < 2; row++) {
      if (game.id !== "climbing") throw new Error("not a climb");
      game = pickActivityHold(game, game.state.rows[row].answer, time).game;
      ({ game, time } = play(game, (g) => g.state.phase === "choose", time));
    }
    if (game.id !== "climbing") throw new Error("not a climb");
    expect(game.state.row).toBe(2);
    expect(activityView(session(game, 1), true)).toEqual({
      id: "climbing",
      round: 1,
      rounds: 3,
      status: "playing",
      leaving: false,
      card: callCard(game, true),
      holds: holdButtons(game.state),
      holdRow: 2,
      strip: climbStrip(game.state),
      lambs: null,
      task: null,
      answers: null,
      race: null,
      tally: null,
      quay: null,
      chart: null,
      choices: [],
    });
  });

  it("counts the lambs in the round-up, with no call, letter buttons or alphabet", () => {
    const game = startActivity("herding", 2, 1, 0);
    if (game.id !== "herding") throw new Error("not a round-up");
    const view = activityView(session(game, 2), true);
    expect(view.lambs).toEqual(lambTokens(game.state));
    expect(view.card).toBeNull();
    expect(view.holds).toBeNull();
    expect(view.strip).toBeNull();
  });

  it("passes the voice on to the call, so the arrow shows when no one can hear Yuki", () => {
    const third = play(startActivity("racing", 3, 4, 0), called("call")).game;
    expect(activityView(session(third, 3), false).card?.arrow).not.toBeNull();
    expect(activityView(session(third, 3), true).card?.arrow).toBeNull();
  });

  it("offers the round's choices once it is over, and says whether Skye is flying Milo home", () => {
    const race = startActivity("racing", 1, 4, 0);
    expect(activityView(session(race, 1, "round-complete"), true).choices).toEqual(roundChoices({ id: "racing", status: "round-complete" }));
    const flight = startActivity("flying", 1, 4, 0);
    expect(activityView(session(flight, 1, "playing", true), true)).toMatchObject({ leaving: true, choices: [] });
  });

  it("is the same, word for word, from one frame to the next while nothing on it changes, so the screen is not redrawn every frame", () => {
    const start = startActivity("racing", 1, 4, 0);
    const next = tickActivity(start, STEP, { ...IDLE, milo: FAR }).game;
    expect(next).not.toBe(start);
    expect(JSON.stringify(activityView(session(next, 1), true))).toBe(JSON.stringify(activityView(session(start, 1), true)));
  });
});

// ---------------------------------------------------------------------------
// The driving games of Turbo Canyon
// ---------------------------------------------------------------------------

const GO: KartInput = { ...IDLE, throttle: 1 };

/** A driving game moved on frame by frame, with the pedals and wheel as given, until `until` says stop. */
function drive(game: ActivityGame, pedals: KartInput, until: (game: ActivityGame, events: ActivityEvent[]) => boolean, start = 0, seconds = 90): { game: ActivityGame; time: number } {
  let g = game;
  for (let t = start + STEP; t < start + seconds; t += STEP) {
    const step = tickActivity(g, t, { ...pedals, milo: FAR });
    g = step.game;
    if (until(g, step.events)) return { game: g, time: t };
  }
  throw new Error("the game never got there");
}

/** A driving game a moment after it starts, once its friend has said what to do. */
const begun = (id: (typeof DRIVING_GAMES)[number], round: number, seed = 4) => drive(startActivity(id, round, seed, 0), IDLE, () => true);

/** Arlo's lane with his question asked: the kart driven straight at the skittles, which always knocks one over. */
function asked(round: number, seed = 4) {
  return drive(startActivity("skittles", round, seed, 0), GO, (g) => g.id === "skittles" && g.state.phase === "ask");
}

/** The words, written with none of the letters a compass is written with: the houses wear those on their roofs. */
const COMPASS_LETTERS = /(^|[^A-Za-z])(N|NE|E|SE|S|SW|W|NW)($|[^A-Za-z])/;

describe("how each driving game is driven on screen", () => {
  it("has the wheel on one side and the pedals on the other, with no brake at the Long Jump, where the kart is stopped for the child", () => {
    for (const id of ["laps", "gates", "parcels", "parking", "skittles"] as const) expect(padKind(id), id).toBe("drive");
    expect(padKind("jumps")).toBe("aim");
  });

  it("names the keys to go, to brake and back up, and to steer", () => {
    for (const id of ["laps", "gates", "parcels", "parking", "skittles"] as const) {
      expect(keyHints(id), id).toEqual([
        { keys: ["↑"], what: "Go" },
        { keys: ["↓"], what: "Brake, then back up" },
        { keys: ["←", "→"], what: "Steer" },
      ]);
    }
  });

  it("names the keys that pick a start line and set off at the Long Jump, and none for a brake", () => {
    expect(keyHints("jumps")).toEqual([
      { keys: ["←", "→"], what: "Pick a start line" },
      { keys: ["↑"], what: "Zoom off!" },
    ]);
  });

  it("puts the brake and the go pedal under the other thumb in a kart, the brake first, as a driver's feet find them", () => {
    expect(pedalsFor("drive")).toEqual(["brake", "go"]);
  });

  it("has the go pedal alone at the Long Jump, where the kart is stopped for the child", () => {
    expect(pedalsFor("aim")).toEqual(["go"]);
  });

  it("has no pedals in the mountain games, nor among the lambs", () => {
    for (const kind of ["steer-x", "steer-y", "holds", "walk"] as const) expect(pedalsFor(kind), kind).toEqual([]);
  });
});

describe("the task on screen in a driving game", () => {
  it("is Ozzie's sum, written big with a question mark for the answer, once he has asked it", () => {
    expect(taskCard(startActivity("gates", 1, 4, 0))).toBeNull();
    for (const round of [1, 2, 3]) {
      const { game } = begun("gates", round);
      if (game.id !== "gates") throw new Error("not the gates");
      expect(taskCard(game)).toEqual({ who: "ozzie", words: null, sum: `${game.state.sum.text} = ?`, way: false });
    }
  });

  it("is Daisy's sum, written the same way, once she has asked it", () => {
    expect(taskCard(startActivity("parking", 1, 4, 0))).toBeNull();
    for (const round of [1, 2, 3]) {
      const { game } = begun("parking", round);
      if (game.id !== "parking") throw new Error("not the car park");
      expect(taskCard(game)).toEqual({ who: "daisy", words: null, sum: `${game.state.sum.text} = ?`, way: false });
    }
  });

  it("is the pad Roxy asks for, in her words, and in the later rounds how many twos or tens make it", () => {
    expect(taskCard(startActivity("jumps", 1, 4, 0))).toBeNull();
    for (const round of [1, 2, 3]) {
      const { game } = begun("jumps", round);
      if (game.id !== "jumps") throw new Error("not the jump");
      const label = padLabel(round, game.state.target);
      expect(taskCard(game)).toEqual({ who: "roxy", words: jumpAskLine(label, JUMP.by[round - 1]), sum: null, way: false });
      // It stays up through the run, the flight and the landing.
      for (const phase of ["run", "fly", "landed"] as const) expect(taskCard({ id: "jumps", state: { ...game.state, phase } })).toEqual(taskCard(game));
    }
    expect(taskCard(begun("jumps", 2).game)?.words).toMatch(/How many twos\?$/);
    expect(taskCard(begun("jumps", 3).game)?.words).toMatch(/How many tens\?$/);
  });

  it("names the house a parcel is for in words, never by the letters on its roof, and in the last round gives only the turn that leads to it", () => {
    expect(taskCard(startActivity("parcels", 1, 4, 0))).toBeNull();
    for (const round of [1, 2, 3]) {
      for (let seed = 1; seed <= 30; seed++) {
        const { game } = begun("parcels", round, seed);
        if (game.id !== "parcels") throw new Error("not the post");
        const { clue } = game.state;
        const card = taskCard(game);
        expect(card).toEqual({ who: "humphrey", words: parcelAskLine(clue, true), sum: null, way: false });
        expect(card?.words).not.toMatch(COMPASS_LETTERS);
        if (round < 3) {
          expect(card?.words).toContain(`${clue.house} house`);
        } else {
          const named = new RegExp(`(^|[^a-z-])${clue.house}($|[^a-z-])`);
          expect(card?.words, `seed ${seed}`).not.toMatch(named);
        }
      }
    }
  });

  it("puts an arrow on Humphrey's card to show the way once the help has come to that, after three stops at other houses or two minutes' driving with the parcel, and not before", () => {
    const { game } = begun("parcels", 1);
    if (game.id !== "parcels") throw new Error("not the post");
    const card = (stops: number, carried: number) => taskCard({ id: "parcels", state: { ...game.state, stops, played: game.state.since + carried } });
    expect(card(0, 0)?.way).toBe(false);
    expect(card(PARCELS.leadAfter - 1, PARCELS.leadTime - 1)?.way).toBe(false);
    expect(card(PARCELS.leadAfter, 0)?.way).toBe(true);
    expect(card(0, PARCELS.leadTime)?.way).toBe(true);
  });

  it("is Arlo's question, with the number bond written big, while he asks it, and nothing while the skittles are bowled at", () => {
    const { game: bowling } = begun("skittles", 1);
    expect(bowling.state.phase).toBe("go");
    expect(taskCard(bowling)).toBeNull();
    for (const round of [1, 2, 3]) {
      const { game } = asked(round);
      if (game.id !== "skittles" || !game.state.sum) throw new Error("no question");
      const { sum, pins } = game.state;
      expect(taskCard(game)).toEqual({ who: "arlo", words: skittleAskLine(pins.length - sum.answer, SKITTLES.rounds[round - 1].about), sum: sum.text, way: false });
    }
  });

  it("goes once the last sum, pad, parcel or question is done", () => {
    for (const id of ["gates", "jumps", "parcels", "parking"] as const) {
      const { game } = begun(id, 1);
      for (const phase of ["finish", "done"] as const) expect(taskCard({ ...game, state: { ...game.state, phase } } as ActivityGame), `${id} ${phase}`).toBeNull();
    }
    const { game } = asked(1);
    if (game.id !== "skittles") throw new Error("not the skittles");
    // The last question stays with the game through the cheer, but is done.
    for (const phase of ["finish", "done"] as const) expect(taskCard({ id: "skittles", state: { ...game.state, phase } }), phase).toBeNull();
  });

  it("is not there in the Canyon Cup, nor in the mountain games, which have calls of their own", () => {
    expect(taskCard(begun("laps", 1).game)).toBeNull();
    for (const id of ["racing", "flying", "climbing", "herding"] as const) expect(taskCard(startActivity(id, 1, 4, 0)), id).toBeNull();
  });
});

describe("a sum written on the task card", () => {
  const NB = "\u00a0";

  it("never breaks a short sum, so the answer's question mark stays with it", () => {
    expect(sumLine("2 + 3 = ?")).toBe(`2${NB}+${NB}3${NB}=${NB}?`);
    expect(sumLine("6 + ? = 10")).toBe(`6${NB}+${NB}?${NB}=${NB}10`);
    expect(sumLine("12 − 5 = ?")).toBe(`12${NB}−${NB}5${NB}=${NB}?`);
  });

  it("may break a long one only after a little joining word, never between a number and its word", () => {
    expect(sumLine("9 tens and 3 ones = ?")).toBe(`9${NB}tens${NB}and 3${NB}ones${NB}=${NB}?`);
    expect(sumLine("10 more than 45 = ?")).toBe(`10${NB}more${NB}than 45${NB}=${NB}?`);
    expect(sumLine("half of 24 = ?")).toBe(`half${NB}of 24${NB}=${NB}?`);
    expect(sumLine("double 13 = ?")).toBe(`double${NB}13${NB}=${NB}?`);
  });

  it("reads the same as the sum, space for space", () => {
    for (const sum of ["2 + 3 = ?", "9 tens and 3 ones = ?", "1 less than 30 = ?"]) expect(sumLine(sum).replaceAll(NB, " ")).toBe(sum);
  });
});

describe("the arrow on Humphrey's card", () => {
  it("points straight up for a way straight on from where the camera looks, round to the right for a way to the right, to the left for one to the left, and down for one behind", () => {
    for (const heading of [0, 1, -2.5, Math.PI]) {
      const label = `looking ${heading}`;
      expect(wayTurn(heading, heading), label).toBeCloseTo(0, 9);
      // A way to the right is at a smaller heading, as a kart's wheel turned right turns it.
      expect(wayTurn(heading - Math.PI / 2, heading), label).toBeCloseTo(Math.PI / 2, 9);
      expect(wayTurn(heading + Math.PI / 2, heading), label).toBeCloseTo(-Math.PI / 2, 9);
      expect(Math.abs(wayTurn(heading + Math.PI, heading)), label).toBeCloseTo(Math.PI, 9);
      // However many times round either heading has been counted.
      expect(wayTurn(heading - 0.3 + 4 * Math.PI, heading - 2 * Math.PI), label).toBeCloseTo(0.3, 9);
    }
  });

  it("points left for a house to the east while the camera looks south, for east is on the left looking south", () => {
    const south = Math.atan2(0, 1);
    const east = Math.atan2(1, 0);
    expect(wayTurn(east, south)).toBeCloseTo(-Math.PI / 2, 9);
  });

  it("reads which way the camera looks along the ground from where it stands and the spot it looks at", () => {
    expect(shotHeading({ x: 2, y: 6, z: 2, lookX: 5, lookY: 1, lookZ: 2 })).toBeCloseTo(Math.atan2(1, 0), 9);
    expect(shotHeading({ x: 0, y: 6, z: 0, lookX: 0, lookY: 1, lookZ: 4 })).toBeCloseTo(0, 9);
    expect(Math.abs(shotHeading({ x: 0, y: 6, z: 0, lookX: 0, lookY: 1, lookZ: -4 }))).toBeCloseTo(Math.PI, 9);
  });

  it("points left, right, up or down on the screen as a spot down that way is seen through the camera, wherever the camera looks", () => {
    const camera = new THREE.PerspectiveCamera(50, 16 / 9, 0.3, 900);
    for (const heading of [0, 0.8, -2.2, 3]) {
      // Behind and over a kart, looking past it along the ground, as the chase camera does.
      const kart = new THREE.Vector3(10, 0, -5);
      const look = new THREE.Vector3(kart.x + Math.sin(heading) * 4, 1, kart.z + Math.cos(heading) * 4);
      camera.position.set(kart.x - Math.sin(heading) * 6, 3.5, kart.z - Math.cos(heading) * 6);
      camera.lookAt(look);
      camera.updateMatrixWorld();
      const shot = { x: camera.position.x, y: camera.position.y, z: camera.position.z, lookX: look.x, lookY: look.y, lookZ: look.z };
      for (let i = 0; i < 16; i++) {
        const way = heading + (i * Math.PI) / 8 + 0.1;
        const from = kart.clone().project(camera);
        const to = kart.clone().add(new THREE.Vector3(Math.sin(way), 0, Math.cos(way))).project(camera);
        const across = (to.x - from.x) * camera.aspect;
        const up = to.y - from.y;
        const turn = wayTurn(way, shotHeading(shot));
        const label = `looking ${heading}, the way ${(way - heading).toFixed(2)} round`;
        // The arrow, drawn pointing up and turned clockwise by the turn, points right by its sine and up by its cosine.
        if (Math.abs(Math.sin(turn)) > 0.2) expect(Math.sign(across), label).toBe(Math.sign(Math.sin(turn)));
        if (Math.abs(Math.cos(turn)) > 0.2) expect(Math.sign(up), label).toBe(Math.sign(Math.cos(turn)));
      }
    }
  });
});

describe("Arlo's answer buttons", () => {
  it("are not there while the skittles are bowled at", () => {
    const { game } = begun("skittles", 1);
    if (game.id !== "skittles") throw new Error("not the skittles");
    expect(answerButtons(game.state)).toBeNull();
  });

  it("offer his answers in the order he gives them, each ready to press", () => {
    const { game } = asked(1);
    if (game.id !== "skittles" || !game.state.sum) throw new Error("no question");
    expect(answerButtons(game.state)).toEqual(game.state.sum.choices.map((number) => ({ number, look: "plain", picked: false, ready: true })));
  });

  it("set an answer that was tried aside, so it is not pressed again, and light the right one after two", () => {
    const { game } = asked(1);
    if (game.id !== "skittles" || !game.state.sum) throw new Error("no question");
    const { answer, choices } = game.state.sum;
    const others = choices.filter((number) => number !== answer);
    let g = answerActivity(game, others[0]).game;
    if (g.id !== "skittles") throw new Error("not the skittles");
    expect(answerButtons(g.state)).toEqual(choices.map((number) => ({ number, look: number === others[0] ? "tried" : "plain", picked: false, ready: number !== others[0] })));
    g = answerActivity(g, others[1]).game;
    if (g.id !== "skittles") throw new Error("not the skittles");
    expect(answerButtons(g.state)).toEqual(choices.map((number) => ({ number, look: number === answer ? "glow" : "tried", picked: false, ready: number === answer })));
  });

  it("keep the right answer pressed while Arlo rests after it, and take no more", () => {
    const { game } = asked(1);
    if (game.id !== "skittles" || !game.state.sum) throw new Error("no question");
    const { answer, choices } = game.state.sum;
    const g = answerActivity(game, answer).game;
    if (g.id !== "skittles") throw new Error("not the skittles");
    expect(g.state.phase).toBe("pause");
    expect(answerButtons(g.state)).toEqual(choices.map((number) => ({ number, look: "plain", picked: number === answer, ready: false })));
  });

  it("go once the next go at the skittles begins", () => {
    const { game, time } = asked(1);
    if (game.id !== "skittles" || !game.state.sum) throw new Error("no question");
    const next = drive(answerActivity(game, game.state.sum.answer).game, IDLE, (g) => g.state.phase === "go", time).game;
    if (next.id !== "skittles") throw new Error("not the skittles");
    expect(answerButtons(next.state)).toBeNull();
  });

  it("go once the last question is answered, though it stays with the game through the cheer", () => {
    const { game } = asked(1);
    if (game.id !== "skittles" || !game.state.sum) throw new Error("no question");
    for (const phase of ["finish", "done"] as const) expect(answerButtons({ ...game.state, phase }), phase).toBeNull();
  });
});

describe("the race on screen", () => {
  it("is the first of the round's laps on the grid, with Milo's place as it stands among all the karts", () => {
    for (const round of [1, 2, 3]) {
      const game = startActivity("laps", round, 4, 0);
      if (game.id !== "laps") throw new Error("not the cup");
      const karts = game.state.rivals.length + 1;
      const card = raceCard(game.state);
      expect(card).toEqual({ lap: 1, laps: lapsFor(round), place: game.state.place, karts, home: false });
      // Part-way down the grid, with karts in front of him and behind.
      expect(card.place, `${round}`).toBeGreaterThan(1);
      expect(card.place, `${round}`).toBeLessThan(karts);
    }
  });

  it("counts the laps as Milo crosses the line, and changes his place as he passes or is passed", () => {
    const { game } = drive(startActivity("laps", 1, 4, 0), GO, called("lap"));
    if (game.id !== "laps") throw new Error("not the cup");
    expect(raceCard(game.state)).toMatchObject({ lap: 1, place: game.state.place });
    const later = { ...game.state, milo: { ...game.state.milo, lap: 2 }, place: 2 };
    expect(raceCard(later)).toMatchObject({ lap: 2, laps: 2, place: 2, home: false });
  });

  it("shows the place Milo came home in once he is over the line, and never how long he took", () => {
    const game = startActivity("laps", 2, 4, 0);
    if (game.id !== "laps") throw new Error("not the cup");
    const over = { ...game.state, phase: "finish" as const, milo: { ...game.state.milo, lap: 3 }, place: 1, placing: 3, took: 83.25 };
    expect(raceCard(over)).toEqual({ lap: 3, laps: 3, place: 3, karts: game.state.rivals.length + 1, home: true });
  });

  it("names Milo's place in short, as on a podium", () => {
    expect([1, 2, 3, 4].map(placeWord)).toEqual(["1st", "2nd", "3rd", "4th"]);
  });

  it("names any place the way it is said, teens and all", () => {
    expect([11, 12, 13, 21, 22, 23, 101, 111].map(placeWord)).toEqual(["11th", "12th", "13th", "21st", "22nd", "23rd", "101st", "111th"]);
  });

  it("says the lap Milo is on, of the round's laps", () => {
    expect(lapLine({ lap: 1, laps: 2, place: 4, karts: 4, home: false })).toBe("Lap 1 of 2");
    expect(lapLine({ lap: 3, laps: 3, place: 1, karts: 4, home: false })).toBe("Lap 3 of 3");
  });

  it("says Milo has finished once he is over the line, whatever place he came", () => {
    for (const place of [1, 2, 3, 4]) expect(lapLine({ lap: 3, laps: 3, place, karts: 4, home: true }), String(place)).toBe("Finished!");
  });
});

describe("the buttons that steer or drive on a touch screen", () => {
  const session = (game: ActivityGame, status: ActivitySession["status"] = "playing", leaving = false): ActivitySession => ({ id: game.id, round: 1, game, status, leaving });

  it("are each game's own while a round is played", () => {
    for (const id of ACTION_GAMES) expect(padNow(activityView(session(startActivity(id, 1, 4, 0)), true)), id).toBe(padKind(id));
  });

  it("go once a round is over", () => {
    for (const id of ACTION_GAMES) {
      for (const status of ["round-complete", "again", "finished"] as const) {
        expect(padNow(activityView(session(startActivity(id, 1, 4, 0), status), true)), `${id} ${status}`).toBeNull();
      }
    }
  });

  it("go while Skye flies Milo home", () => {
    expect(padNow(activityView(session(startActivity("flying", 1, 4, 0), "playing", true), true))).toBeNull();
  });

  it("give way to Arlo's answers while he asks and rests, and come back for the next go at the skittles", () => {
    const { game, time } = asked(1);
    if (game.id !== "skittles" || !game.state.sum) throw new Error("no question");
    expect(padNow(activityView(session(game), true))).toBeNull();
    const rests = answerActivity(game, game.state.sum.answer).game;
    expect(padNow(activityView(session(rests), true))).toBeNull();
    const next = drive(rests, IDLE, (g) => g.state.phase === "go", time).game;
    expect(padNow(activityView(session(next), true))).toBe("drive");
  });
});

describe("where the friend's words go", () => {
  it("go down by the letter buttons on the climb, clear of the row of holds Gus asks about", () => {
    expect(talkByButtons("climbing")).toBe(true);
  });

  it("go down by the pedals at Sum Gates, clear of the number boards over the gates, which hang where the camera looks out along the road", () => {
    expect(talkByButtons("gates")).toBe(true);
  });

  it("go down by the pedals in the harbour's boat, clear of the number over the next buoy and of the squares ahead", () => {
    for (const id of ["sailing", "charting"] as const) expect(talkByButtons(id)).toBe(true);
  });

  it("stay under the name plate in every other game", () => {
    const low = ["climbing", "gates", "sailing", "charting"];
    for (const id of ACTION_GAMES.filter((game) => !low.includes(game))) expect(talkByButtons(id), id).toBe(false);
  });
});

describe("the count of what is done in a driving game", () => {
  it("counts the sums, pads, parcels, bays and questions done, towards the number that finishes the round", () => {
    const need = { gates: GATES.need, jumps: JUMP.need, parcels: PARCELS.need, parking: PARKING.need, skittles: SKITTLES.need } as const;
    for (const id of ["gates", "jumps", "parcels", "parking", "skittles"] as const) {
      const game = startActivity(id, 1, 4, 0);
      expect(tally(game), id).toEqual({ done: 0, need: need[id] });
      expect(tally({ ...game, state: { ...game.state, right: 2 } } as ActivityGame), id).toEqual({ done: 2, need: need[id] });
    }
  });

  it("is not there in the race, which counts laps, nor in the mountain games", () => {
    for (const id of ["laps", "racing", "flying", "climbing", "herding"] as const) expect(tally(startActivity(id, 1, 4, 0)), id).toBeNull();
  });
});

describe("the choices after a driving game", () => {
  it("take Milo back to the canyon friend whose game it was", () => {
    expect(roundChoices({ id: "laps", status: "finished" })).toEqual([{ action: "back", label: "Back to Zola" }]);
    expect(roundChoices({ id: "skittles", status: "finished" })).toEqual([{ action: "back", label: "Back to Arlo" }]);
    expect(roundChoices({ id: "parcels", status: "finished" })).toEqual([{ action: "back", label: "Back to Humphrey" }]);
  });

  it("race the Cup again, or stop for now, when Milo is not yet on the podium", () => {
    expect(roundChoices({ id: "laps", status: "again" }).map((c) => c.action)).toEqual(["again", "stop"]);
  });
});

describe("everything the overlay shows at once in a driving game", () => {
  const session = (game: ActivityGame, round: number, status: ActivitySession["status"] = "playing"): ActivitySession => ({ id: game.id, round, game, status, leaving: false });

  it("puts together the task, the answer buttons and the count, and nothing that belongs to the mountain games", () => {
    const { game } = asked(1);
    if (game.id !== "skittles") throw new Error("not the skittles");
    expect(activityView(session(game, 1), true)).toEqual({
      id: "skittles",
      round: 1,
      rounds: 3,
      status: "playing",
      leaving: false,
      card: null,
      holds: null,
      holdRow: 0,
      strip: null,
      lambs: null,
      task: taskCard(game),
      answers: answerButtons(game.state),
      race: null,
      tally: tally(game),
      quay: null,
      chart: null,
      choices: [],
    });
  });

  it("shows the race in the Canyon Cup, with no task or count", () => {
    const game = startActivity("laps", 1, 4, 0);
    if (game.id !== "laps") throw new Error("not the cup");
    expect(activityView(session(game, 1), true)).toMatchObject({ card: null, task: null, answers: null, race: raceCard(game.state), tally: null });
  });

  it("is the same, word for word, from one frame to the next while the kart drives about, so the screen is not redrawn every frame", () => {
    for (const id of ["laps", "gates", "jumps", "parcels", "parking", "skittles"] as const) {
      const { game, time } = begun(id, 1);
      const on = tickActivity(game, time + 0.05, { ...GO, milo: FAR }).game;
      expect(on, id).not.toBe(game);
      expect(JSON.stringify(activityView(session(on, 1), true)), id).toBe(JSON.stringify(activityView(session(game, 1), true)));
    }
  });
});

describe("the key card while Milo drives his kart about between the games", () => {
  it("has a kart's keys, the same as in the driving games, and E to hop out", () => {
    expect(freeDriveHints("kart-out")).toEqual([...keyHints("laps"), { keys: ["E"], what: "Hop out" }]);
  });

  it("leaves E off while it does something else from the seat, which that thing's own prompt shows", () => {
    for (const action of ["talk", "job", "balloon", null] as const) expect(freeDriveHints(action)).toEqual(keyHints("laps"));
  });

  it("hands out a fresh card each time", () => {
    const card = freeDriveHints("kart-out");
    card[0].keys.push("W");
    card.pop();
    expect(freeDriveHints("kart-out")[0].keys).toEqual(["↑"]);
    expect(freeDriveHints("kart-out")).toHaveLength(4);
  });
});
