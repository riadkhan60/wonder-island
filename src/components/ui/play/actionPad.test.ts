import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { createRng, pick } from "@/game/core/rng";
import { pressesFor, type PressKeys } from "@/game/logic/actionInput";
import { climbAskLine, flightCallLine, herdAskLine, jumpAskLine, parcelAskLine, placeWord, raceCallLine, skittleAskLine } from "@/game/logic/actionWords";
import { answerActivity, FLIGHT_COURSE, pickActivityHold, pressActivity, roundCount, startActivity, tickActivity, type ActivityEvent, type ActivityGame, type ActivityPress } from "@/game/logic/activities";
import { BRIDGING, bridgeGuide } from "@/game/logic/bridgeBuilder";
import { CANYON_POST } from "@/game/logic/canyonDriving";
import { nextNeeded, stopCount } from "@/game/logic/craneStack";
import { DIGGING, digGuide } from "@/game/logic/diggerDig";
import { upcomingSite } from "@/game/logic/eagleFlight";
import { IDLE, parkedKart, type KartInput } from "@/game/logic/kart";
import { SKITTLES } from "@/game/logic/kartSkittles";
import type { HerdState } from "@/game/logic/lambRoundUp";
import { lapsFor, type CupState } from "@/game/logic/lapRace";
import { JUMP, padLabel } from "@/game/logic/longJump";
import { PARCELS, postGuide } from "@/game/logic/parcelPost";
import { PARKING } from "@/game/logic/parkIt";
import { PIPING, pipeGlow } from "@/game/logic/pipeTunnels";
import { ROLLING } from "@/game/logic/rampRoll";
import { GATES } from "@/game/logic/sumGates";
import { TOWN_BRIDGE, TOWN_DIG } from "@/game/logic/townSite";
import { WEIGHING } from "@/game/logic/weighbridge";
import type { ActivitySession } from "@/game/state/gameStore";
import { ACTION_GAMES, BUILDING_GAMES, DRIVING_GAMES, type BuildingGameId } from "@/game/world/types";
import { activityView, answerButtons, callCard, climbStrip, freeDriveHints, holdButtons, keyHints, lambTokens, lapLine, leverButtons, padKind, padNow, pedalsFor, plankButtons, raceCard, roundChoices, shotHeading, sumLine, onTheCard, talkByButtons, taskCard, wayGuide, wayTurn } from "./actionPad";

const STEP = 1 / 60;
const FAR = { x: 0, z: -400 };

/**
 * A game moved on frame by frame until `until` says stop. In a race Milo
 * steers the way Yuki called; in the sky he steers the way Skye asked.
 */
function play(game: ActivityGame, until: (game: ActivityGame, events: ActivityEvent[]) => boolean, start = 0, seconds = 90, steers = steering): { game: ActivityGame; time: number } {
  let g = game;
  for (let t = start + STEP; t < start + seconds; t += STEP) {
    const step = tickActivity(g, t, { ...IDLE, steer: steers(g), milo: FAR });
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

  it("shows the arrow, and the button to press, to a child who lets the sled wait for a while, in the later rounds too", () => {
    for (const round of [2, 3]) {
      const { game } = play(startActivity("racing", round, 4, 0), called("wait"), 0, 90, () => 0);
      if (game.id !== "racing") throw new Error("not a race");
      expect(callCard(game, true)?.glow).toBe(false);
      expect(callCard({ id: "racing", state: { ...game.state, reminds: 2 } }, true)).toMatchObject({ arrow: game.state.calls[game.state.next], glow: true });
    }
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

  it("shows the arrow, and the button to press, to a child who lets her hover for a while, in the later rounds too", () => {
    for (const round of [2, 3]) {
      const { game } = play(startActivity("flying", round, 4, 0), called("hover"), 0, 90, () => 0);
      if (game.id !== "flying") throw new Error("not a flight");
      expect(callCard(game, true)?.glow).toBe(false);
      expect(callCard({ id: "flying", state: { ...game.state, reminds: 2 } }, true)).toMatchObject({ arrow: expect.stringMatching(/^(up|down)$/), glow: true });
    }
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
      levers: null,
      planks: null,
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

describe("the pedal that lights up in the Cup", () => {
  const session = (game: ActivityGame): ActivitySession => ({ id: game.id, round: 1, game, status: "playing", leaving: false });
  /** The Cup with Milo told this to help him on. */
  const cup = (helped: CupState["milo"]["helped"]): ActivityGame => {
    const game = drive(startActivity("laps", 1, 4, 0), GO, called("go")).game;
    if (game.id !== "laps") throw new Error("not the cup");
    return { id: "laps", state: { ...game.state, milo: { ...game.state.milo, helped } } };
  };

  it("is the one a child is told to hold, and neither while there is nothing to tell", () => {
    expect(activityView(session(cup("go")), true).pedal).toBe("go");
    expect(activityView(session(cup("back")), true).pedal).toBe("brake");
    expect(activityView(session(cup("arrows")), true).pedal).toBeUndefined();
    expect(activityView(session(cup(null)), true).pedal).toBeUndefined();
  });

  it("is lit in no other driving game", () => {
    for (const id of DRIVING_GAMES) {
      if (id !== "laps") expect(activityView(session(startActivity(id, 1, 4, 0)), true).pedal, id).toBeUndefined();
      // At Kart Skittles it lights up for a kart that has long been standing.
      const game = startActivity(id, 1, 4, 0);
      if (game.id === "skittles") expect(activityView(session({ ...game, state: { ...game.state, still: SKITTLES.glowTime } }), true).pedal).toBe("go");
    }
  });
});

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

  it("is Arlo's question, with the number bond written big, while he asks it, and to knock the skittles down while they are bowled at", () => {
    const { game: bowling } = begun("skittles", 1);
    if (bowling.id !== "skittles") throw new Error("not the skittles");
    expect(bowling.state.phase).toBe("go");
    expect(taskCard(bowling)).toEqual({ who: "arlo", words: "Knock them down!", sum: null, way: false });
    // While the kart is brought to a stop there is nothing to do.
    expect(taskCard({ ...bowling, state: { ...bowling.state, phase: "roll" } })).toBeNull();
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
    for (const id of ["racing", "flying", "climbing"] as const) expect(taskCard(startActivity(id, 1, 4, 0)), id).toBeNull();
  });

  it("is Lola's word on how the lambs are brought home, from the first moment of a round for as long as one is still out", () => {
    for (const round of [1, 2, 3]) {
      const game = startActivity("herding", round, 4, 0);
      if (game.id !== "herding") throw new Error("not the round-up");
      const during = (phase: HerdState["phase"]) => taskCard({ id: "herding", state: { ...game.state, phase } });
      for (const phase of ["ready", "herd"] as const) expect(during(phase), `${round} ${phase}`).toEqual({ who: "lola", words: herdAskLine(game.state.open), sum: null, way: false });
      for (const phase of ["cheer", "done"] as const) expect(during(phase), `${round} ${phase}`).toBeNull();
    }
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

  it("are left out of an upright phone where they only say again which buoy is next, as the card does; not what the card does not say", () => {
    expect(onTheCard({ game: "sailing", event: { type: "buoy", buoy: 1, next: 2, point: "north" } })).toBe(true);
    expect(onTheCard({ game: "sailing", event: { type: "go", next: 1, point: "north" } })).toBe(true);
    expect(onTheCard({ game: "sailing", event: { type: "hint", hint: "back", next: 1, point: "north" } })).toBe(false);
    expect(onTheCard({ game: "sailing", event: { type: "home", boat: "plum", placing: 1 } })).toBe(false);
    expect(onTheCard({ game: "laps", event: { type: "go" } })).toBe(false);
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
      expect(roundCount(game), id).toEqual({ done: 0, need: need[id] });
      expect(roundCount({ ...game, state: { ...game.state, right: 2 } } as ActivityGame), id).toEqual({ done: 2, need: need[id] });
    }
  });

  it("is not there in the race, which counts laps, nor in the mountain games", () => {
    for (const id of ["laps", "racing", "flying", "climbing", "herding"] as const) expect(roundCount(startActivity(id, 1, 4, 0)), id).toBeNull();
  });
});

describe("the choices after a driving game", () => {
  it("take Milo back to the canyon friend whose game it was", () => {
    expect(roundChoices({ id: "laps", status: "finished" })).toEqual([{ action: "back", label: "Back to Zola" }]);
    expect(roundChoices({ id: "skittles", status: "finished" })).toEqual([{ action: "back", label: "Back to Arlo" }]);
    expect(roundChoices({ id: "parcels", status: "finished" })).toEqual([{ action: "back", label: "Back to Humphrey" }]);
    // After the Ring Race he is still up in the air, far from Amelia. After a flight over a map he stands beside his friend again.
    expect(roundChoices({ id: "zooming", status: "finished" })).toEqual([{ action: "back", label: "Fly on!" }]);
    expect(roundChoices({ id: "spotting", status: "finished" })).toEqual([{ action: "back", label: "Back to Quinn" }]);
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
      tally: roundCount(game),
      levers: null,
      planks: null,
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

  it("has Scoop on it in the digger, as in Digger Dig", () => {
    expect(freeDriveHints("kart-out", "digger")).toEqual([...keyHints("digging"), { keys: ["E"], what: "Hop out" }]);
    expect(freeDriveHints(null, "kart")).toEqual(keyHints("laps"));
  });

  it("hands out a fresh card each time", () => {
    const card = freeDriveHints("kart-out");
    card[0].keys.push("W");
    card.pop();
    expect(freeDriveHints("kart-out")[0].keys).toEqual(["↑"]);
    expect(freeDriveHints("kart-out")).toHaveLength(4);
  });
});

// ---------------------------------------------------------------------------
// The machine games of Builder's Town
// ---------------------------------------------------------------------------

type TownGame<Id extends BuildingGameId> = Extract<ActivityGame, { id: Id }>;

/** A town game a moment after it starts, once its friend has said what to do. */
function townGame<Id extends BuildingGameId>(id: Id, round = 1, seed = 4): TownGame<Id> {
  const game = tickActivity(startActivity(id, round, seed, 0), STEP, { ...IDLE, milo: FAR }).game;
  if (game.id !== id) throw new Error(`not ${id}`);
  return game as TownGame<Id>;
}

/** The same game with some of its state as given, as if it had been played to there. */
function withState<G extends ActivityGame>(game: G, state: Partial<G["state"]>): G {
  return { ...game, state: { ...game.state, ...state } };
}

/** Digger Dig with the digger standing at a spot, as if the child had driven it there. */
const digAt = (game: TownGame<"digging">, spot: { x: number; z: number }, more: Partial<TownGame<"digging">["state"]> = {}) =>
  withState(game, { kart: parkedKart({ x: spot.x, z: spot.z, yaw: 0 }, TOWN_DIG.world), ...more });

/** Well away from both the sand pile and the truck. */
const NOWHERE = { x: TOWN_DIG.pile.x + 40, z: TOWN_DIG.pile.z + 40 };

/** Bridge Builder with the digger driven up the new road to the first ditch, and Hazel's planks offered. */
function choosing(round: number, seed = 4): { game: TownGame<"bridging">; time: number } {
  const { game, time } = drive(startActivity("bridging", round, seed, 0), GO, (g) => g.id === "bridging" && g.state.phase === "choose");
  if (game.id !== "bridging") throw new Error("not the bridge");
  return { game, time };
}

/** A press of a lever, and the game after it. */
const pressed = (game: ActivityGame, press: ActivityPress) => pressActivity(game, press).game;

/** The presses of the levers that glow. */
const glowing = (game: ActivityGame) => (leverButtons(game) ?? []).filter((button) => button.glow).map((button) => button.press);

/** The presses of the levers that can be pressed. */
const readyOnes = (game: ActivityGame) => (leverButtons(game) ?? []).filter((button) => button.ready).map((button) => button.press);

const LEVER_GAMES = ["stacking", "weighing", "rolling", "piping"] as const;

describe("how each town game is worked on screen", () => {
  it("gives each town game its own pad and the digger games their pedals", () => {
    expect(padKind("digging")).toBe("dig");
    expect(padKind("bridging")).toBe("drive");
    expect(padKind("stacking")).toBe("crane");
    expect(padKind("weighing")).toBe("scale");
    expect(padKind("rolling")).toBe("ramp");
    expect(padKind("piping")).toBe("pipes");
    expect(pedalsFor("dig")).toEqual(["brake", "go"]);
    expect(pedalsFor(padKind("bridging"))).toEqual(["brake", "go"]);
    for (const kind of ["crane", "scale", "ramp", "pipes"] as const) expect(pedalsFor(kind), kind).toEqual([]);
  });

  it("names the digger's driving keys with Space to scoop, and the same driving keys on the new road", () => {
    expect(keyHints("digging")).toEqual([...keyHints("laps"), { keys: ["Space"], what: "Scoop" }]);
    expect(keyHints("bridging")).toEqual(keyHints("laps"));
  });

  it("names the keys that swing and lower the crane, load the scale, set the ramp and let go, and pick and turn a pipe", () => {
    expect(keyHints("stacking")).toEqual([
      { keys: ["←", "→"], what: "Swing" },
      { keys: ["↓", "Space"], what: "Lower" },
    ]);
    expect(keyHints("weighing")).toEqual([
      { keys: ["↑"], what: "Add a brick" },
      { keys: ["↓"], what: "Take one off" },
    ]);
    expect(keyHints("rolling")).toEqual([
      { keys: ["↑"], what: "Higher" },
      { keys: ["↓"], what: "Lower" },
      { keys: ["Space"], what: "Let go" },
    ]);
    expect(keyHints("piping")).toEqual([
      { keys: ["←", "↑", "↓", "→"], what: "Pick a pipe" },
      { keys: ["Space"], what: "Turn it" },
    ]);
  });

  it("names on each machine's card just the keys its game takes a press from, so no key on the card does nothing", () => {
    const signs: Record<keyof PressKeys, string> = { left: "←", right: "→", up: "↑", down: "↓", jump: "Space", turn: "Z", next: "X" };
    const none: PressKeys = { left: false, right: false, up: false, down: false, jump: false };
    for (const id of LEVER_GAMES) {
      const onCard = keyHints(id).flatMap((hint) => hint.keys);
      for (const key of Object.keys(signs) as (keyof PressKeys)[]) {
        const taken = pressesFor(id, { ...none, [key]: true }, none).length > 0;
        expect(onCard.includes(signs[key]), `${id} ${key}`).toBe(taken);
      }
    }
    // In the digger the arrows drive; Space is the one key that presses a button.
    expect(pressesFor("digging", { ...none, jump: true }, none)).toEqual(["scoop"]);
  });

  it("hands out a fresh card each time", () => {
    for (const id of BUILDING_GAMES) {
      const card = keyHints(id);
      const before = JSON.stringify(card);
      card[0].keys.push("W");
      card.pop();
      expect(JSON.stringify(keyHints(id)), id).toBe(before);
    }
  });
});

describe("the lever buttons of the town's machines", () => {
  const named = (id: BuildingGameId) => leverButtons(townGame(id))?.map(({ press, label, icon }) => ({ press, label, icon }));

  it("labels the crane's buttons Swing and Lower, the scale's Add a brick and Take one off, the ramp's Higher, Lower and Let go", () => {
    expect(named("stacking")).toEqual([
      { press: "left", label: "Swing left", icon: "left" },
      { press: "right", label: "Swing right", icon: "right" },
      { press: "down", label: "Lower", icon: "down" },
    ]);
    expect(named("weighing")).toEqual([
      { press: "up", label: "Add a brick", icon: "up" },
      { press: "down", label: "Take one off", icon: "down" },
    ]);
    expect(named("rolling")).toEqual([
      { press: "up", label: "Higher", icon: "up" },
      { press: "down", label: "Lower", icon: "down" },
      { press: "go", label: "Let go", icon: "go" },
    ]);
  });

  it("gives the pipe yard four arrows to pick a pipe and a button to turn it, and the digger its Scoop", () => {
    expect(named("piping")).toEqual([
      { press: "left", label: "Left", icon: "left" },
      { press: "right", label: "Right", icon: "right" },
      { press: "up", label: "Up", icon: "up" },
      { press: "down", label: "Down", icon: "down" },
      { press: "go", label: "Turn it", icon: "go" },
    ]);
    expect(named("digging")).toEqual([{ press: "scoop", label: "Scoop", icon: "scoop" }]);
  });

  it("has none on the new road, where the digger is only driven, nor in the games of the other worlds", () => {
    const withLevers: readonly string[] = [...LEVER_GAMES, "digging"];
    for (const id of ACTION_GAMES.filter((game) => !withLevers.includes(game))) expect(leverButtons(startActivity(id, 1, 4, 0)), id).toBeNull();
  });

  it("gives each button a name of its own, short enough to stand under it", () => {
    for (const id of [...LEVER_GAMES, "digging"] as const) {
      const labels = (leverButtons(townGame(id)) ?? []).map((button) => button.label);
      expect(new Set(labels).size, id).toBe(labels.length);
      for (const label of labels) expect(label.length, label).toBeLessThanOrEqual(12);
    }
  });

  it("lights nothing until the rules light the way", () => {
    for (const id of [...LEVER_GAMES, "digging"] as const) expect(glowing(townGame(id)), id).toEqual([]);
    // At the first scoop of all it is lit from the start; from then on, only once help is wanted.
    expect(glowing(digAt(townGame("digging"), TOWN_DIG.pile))).toEqual(["scoop"]);
    const digger = townGame("digging", 2);
    expect(glowing(digAt(digger, TOWN_DIG.pile))).toEqual([]);
  });

  it("lights the lever the rules light", () => {
    // The scale: a brick more while Mabel's side is heavier, one off while the truck's is, and nothing once it is level.
    const scale = townGame("weighing");
    const { weight } = scale.state;
    expect(glowing(withState(scale, { lit: true, bricks: 0 }))).toEqual(["up"]);
    expect(glowing(withState(scale, { lit: true, bricks: weight + 2 }))).toEqual(["down"]);
    expect(glowing(withState(scale, { lit: true, bricks: weight }))).toEqual([]);
    // The ramp: higher or lower towards the cart's notch, and Let go once it is there.
    const ramp = townGame("rolling", 2);
    expect(glowing(withState(ramp, { lit: true, notch: 2, target: 4 }))).toEqual(["up"]);
    expect(glowing(withState(ramp, { lit: true, notch: 5, target: 4 }))).toEqual(["down"]);
    expect(glowing(withState(ramp, { lit: true, notch: 4, target: 4 }))).toEqual(["go"]);
    expect(glowing(withState(ramp, { lit: true, notch: 4, target: 4, phase: "roll" }))).toEqual([]);
  });

  it("lights the crane's lever that brings the hook to the lit block, then the one that lowers it", () => {
    const crane = withState(townGame("stacking", 2), { lit: true });
    const next = nextNeeded(crane.state);
    if (!next || next.from === null) throw new Error("the first block should wait in the yard");
    let seen = 0;
    for (let stop = 0; stop < stopCount(crane.state); stop++) {
      const there = withState(crane, { hook: { ...crane.state.hook, stop } });
      expect(glowing(there), `hook at stop ${stop}`).toEqual([stop < next.from ? "right" : stop > next.from ? "left" : "down"]);
      seen++;
    }
    expect(seen).toBeGreaterThan(3);
  });

  it("lights the pipe yard's arrow that brings the cursor to the lit pipe, then the button that turns it", () => {
    const yard = withState(townGame("piping", 3), { lit: true });
    const cell = pipeGlow(yard.state);
    if (cell === null) throw new Error("no pipe is lit");
    const { across, tiles } = yard.state.board;
    const lit = new Set<ActivityPress>();
    for (let cursor = 0; cursor < tiles.length; cursor++) {
      const col = (cursor % across) - (cell % across);
      const row = Math.floor(cursor / across) - Math.floor(cell / across);
      const want: ActivityPress = col < 0 ? "right" : col > 0 ? "left" : row < 0 ? "down" : row > 0 ? "up" : "go";
      expect(glowing(withState(yard, { cursor })), `cursor on ${cursor}`).toEqual([want]);
      lit.add(want);
    }
    expect(lit.has("go")).toBe(true);
    expect(lit.size).toBeGreaterThanOrEqual(3);
  });

  it("lights Scoop where it would work while the way is lit: at the pile with the bucket empty, at the truck with it full", () => {
    const digger = townGame("digging");
    expect(glowing(digAt(digger, TOWN_DIG.pile, { lit: true }))).toEqual(["scoop"]);
    expect(glowing(digAt(digger, TOWN_DIG.truck, { lit: true, bucket: "full" }))).toEqual(["scoop"]);
    // Led there, not there yet: the light on the ground shows the way, and the button waits.
    expect(glowing(digAt(digger, NOWHERE, { lit: true }))).toEqual([]);
    expect(glowing(digAt(digger, TOWN_DIG.truck, { lit: true }))).toEqual([]);
    expect(glowing(digAt(digger, TOWN_DIG.pile, { lit: true, bucket: "full" }))).toEqual([]);
  });

  it("is ready just when its game would take the press, through a long go at each machine", () => {
    for (const id of LEVER_GAMES) {
      const rng = createRng(11);
      let game: ActivityGame = townGame(id, 2);
      let time = STEP;
      const seen = { ready: 0, resting: 0 };
      for (let step = 0; step < 600; step++) {
        const buttons = leverButtons(game);
        if (!buttons) throw new Error("no levers");
        for (const button of buttons) {
          const after = pressActivity(game, button.press);
          const taken = after.game !== game || after.events.length > 0;
          expect(button.ready, `${id} ${button.press} at step ${step}`).toBe(taken);
          seen[taken ? "ready" : "resting"]++;
        }
        // A press now and then, and the game left to run between them.
        if (rng() < 0.4) game = pressed(game, pick(rng, buttons).press);
        time += pick(rng, [STEP, 0.1, 0.1]);
        game = tickActivity(game, time, { ...IDLE, milo: FAR }).game;
      }
      expect(seen.ready, id).toBeGreaterThan(100);
      expect(seen.resting, id).toBeGreaterThan(20);
    }
  });

  it("rests the crane's swing at either end of its reach", () => {
    const crane = townGame("stacking");
    expect(readyOnes(withState(crane, { hook: { ...crane.state.hook, stop: 0 } }))).toEqual(["right", "down"]);
    expect(readyOnes(withState(crane, { hook: { ...crane.state.hook, stop: stopCount(crane.state) - 1 } }))).toEqual(["left", "down"]);
    expect(readyOnes(withState(crane, { hook: { ...crane.state.hook, stop: 1 } }))).toEqual(["left", "right", "down"]);
  });

  it("keeps Scoop ready wherever the digger stands, for a press away from the pile is how Digby comes to help, and rests it only while the bucket moves", () => {
    const digger = townGame("digging");
    for (const spot of [TOWN_DIG.pile, TOWN_DIG.truck, NOWHERE]) {
      expect(readyOnes(digAt(digger, spot)), `${spot.x}, ${spot.z}`).toEqual(["scoop"]);
      expect(readyOnes(digAt(digger, spot, { bucket: "full" })), `${spot.x}, ${spot.z}`).toEqual(["scoop"]);
    }
    const scooping = pressed(digAt(digger, TOWN_DIG.pile), "scoop");
    if (scooping.id !== "digging") throw new Error("not the digger");
    expect(scooping.state.bucket).toBe("scooping");
    expect(readyOnes(scooping)).toEqual([]);
    const full = tickActivity(scooping, STEP + DIGGING.scoopTime + 0.05, { ...IDLE, milo: FAR }).game;
    expect(readyOnes(full)).toEqual([]);
    const settled = drive(scooping, IDLE, (g) => g.id === "digging" && g.state.bucket === "full", STEP, 5).game;
    expect(readyOnes(settled)).toEqual(["scoop"]);
  });

  it("rests every lever once the round is over", () => {
    for (const id of [...LEVER_GAMES, "digging"] as const) {
      for (const phase of ["finish", "done"] as const) {
        expect(readyOnes({ ...townGame(id), state: { ...townGame(id).state, phase, lit: true } } as ActivityGame), `${id} ${phase}`).toEqual([]);
        expect(glowing({ ...townGame(id), state: { ...townGame(id).state, phase, lit: true } } as ActivityGame), `${id} ${phase}`).toEqual([]);
      }
    }
  });
});

describe("Hazel's planks", () => {
  it("are not there until she has measured the ditch", () => {
    const start = townGame("bridging");
    expect(plankButtons(start.state)).toBeNull();
    const measuring = drive(start, GO, (g) => g.id === "bridging" && g.state.phase === "measure", STEP).game;
    if (measuring.id !== "bridging") throw new Error("not the bridge");
    expect(plankButtons(measuring.state)).toBeNull();
  });

  it("offer her planks in the order they lie, each ready to lay", () => {
    const { game } = choosing(1);
    expect(game.state.choices).toHaveLength(BRIDGING.choices);
    expect(plankButtons(game.state)).toEqual(game.state.choices.map((length) => ({ length, numbered: true, look: "plain", ready: true })));
  });

  it("shows the planks with numbers in the first round and only notches after", () => {
    expect(plankButtons(choosing(1).game.state)?.map((plank) => plank.numbered)).toEqual([true, true, true]);
    for (const round of [2, 3]) expect(plankButtons(choosing(round).game.state)?.map((plank) => plank.numbered), `round ${round}`).toEqual([false, false, false]);
  });

  it("set a plank that did not fit aside, so it is not pressed again, and light the one that fits after two", () => {
    const { game } = choosing(1);
    const { choices } = game.state;
    const fits = game.state.ditches[game.state.at].width;
    const others = choices.filter((length) => length !== fits);
    expect(others).toHaveLength(2);
    let g = answerActivity(game, others[0]).game;
    if (g.id !== "bridging") throw new Error("not the bridge");
    expect(plankButtons(g.state)).toEqual(choices.map((length) => ({ length, numbered: true, look: length === others[0] ? "tried" : "plain", ready: length !== others[0] })));
    g = answerActivity(g, others[1]).game;
    if (g.id !== "bridging") throw new Error("not the bridge");
    expect(plankButtons(g.state)).toEqual(choices.map((length) => ({ length, numbered: true, look: length === fits ? "glow" : "tried", ready: length === fits })));
  });

  it("go while a plank is laid, and come back for the rest of a ditch that takes two", () => {
    const { game, time } = choosing(3);
    const laid = answerActivity(game, game.state.choices[0]).game;
    if (laid.id !== "bridging") throw new Error("not the bridge");
    expect(laid.state.phase).toBe("lay");
    expect(plankButtons(laid.state)).toBeNull();
    const again = drive(laid, IDLE, (g) => g.id === "bridging" && g.state.phase === "choose", time, 10).game;
    if (again.id !== "bridging") throw new Error("not the bridge");
    expect(plankButtons(again.state)).toHaveLength(BRIDGING.choices);
  });

  it("go once the round is over", () => {
    const { game } = choosing(1);
    for (const phase of ["finish", "done"] as const) expect(plankButtons({ ...game.state, phase }), phase).toBeNull();
  });
});

describe("the task on screen in a town game", () => {
  const TRUCK = { boxes: 3, already: 0, load: 0, leaving: null };

  it("is the truck to fill, with its scoops written big, and in the last round the sum that counts on to ten", () => {
    const digger = townGame("digging", 2);
    expect(taskCard(withState(digger, { truck: TRUCK }))).toEqual({ who: "digby", words: "Fill the truck!", sum: "3 scoops", way: false });
    expect(taskCard(withState(digger, { truck: { ...TRUCK, boxes: 1 } }))?.sum).toBe("1 scoop");
    expect(taskCard(withState(digger, { truck: { boxes: 10, already: 4, load: 4, leaving: null } }))).toEqual({ who: "digby", words: "Fill the truck!", sum: "4 + ? = 10", way: false });
    // As the rounds deal them: a few scoops at first, and counting on to ten in the last.
    for (const round of [1, 2]) {
      const { boxes, already } = townGame("digging", round).state.truck;
      expect(already).toBe(0);
      expect(taskCard(townGame("digging", round))?.sum, `round ${round}`).toBe(`${boxes} scoop${boxes === 1 ? "" : "s"}`);
    }
    const last = townGame("digging", 3).state.truck;
    expect(taskCard(townGame("digging", 3))?.sum).toBe(`${last.already} + ? = 10`);
  });

  it("keeps the truck's number as the scoops go in, for the boxes on the truck show how many are in", () => {
    const digger = townGame("digging", 2);
    expect(taskCard(withState(digger, { truck: { ...TRUCK, load: 2 } }))?.sum).toBe("3 scoops");
    expect(taskCard(withState(digger, { truck: { boxes: 10, already: 4, load: 7, leaving: null } }))?.sum).toBe("4 + ? = 10");
  });

  it("gains the arrow that shows the way while the way to the sand pile or the truck is lit, and loses it when the light goes out", () => {
    const digger = townGame("digging", 2);
    expect(taskCard(digger)?.way).toBe(false);
    // One press that can do nothing lights nothing; the second lights the way, and the arrow comes with it.
    const once = pressed(digAt(digger, NOWHERE), "scoop");
    expect(taskCard(once)?.way).toBe(false);
    const lit = pressed(once, "scoop");
    if (lit.id !== "digging") throw new Error("not the digger's game");
    expect(taskCard(lit)).toEqual({ who: "digby", words: "Fill the truck!", sum: `${lit.state.truck.boxes} scoop${lit.state.truck.boxes === 1 ? "" : "s"}`, way: true });
    // To the truck too, with the bucket full.
    expect(taskCard(withState(lit, { bucket: "full" }))?.way).toBe(true);
    // A scoop puts the light out, and the arrow goes with it.
    expect(taskCard(pressed(digAt(lit, TOWN_DIG.pile), "scoop"))?.way).toBe(false);
    expect(taskCard(withState(lit, { lit: false }))?.way).toBe(false);
  });

  it("goes while a full truck drives away, and is there again for the next", () => {
    const digger = townGame("digging", 2);
    expect(taskCard(withState(digger, { truck: { ...TRUCK, load: 3, leaving: 2 } }))).toBeNull();
    expect(taskCard(withState(digger, { truck: { ...TRUCK, boxes: 2 } }))?.sum).toBe("2 scoops");
  });

  it("is to build what the picture shows, at the crane", () => {
    for (const round of [1, 2, 3]) {
      expect(taskCard(townGame("stacking", round)), `round ${round}`).toEqual({ who: "nell", words: "Build what is in the picture!", sum: null, way: false });
    }
  });

  it("is how wide Hazel has measured the ditch, once she has, and after a first plank how much of it is left", () => {
    const { game } = choosing(1);
    const ditch = game.state.ditches[game.state.at];
    expect(taskCard(game)).toEqual({ who: "hazel", words: null, sum: `${ditch.width} steps wide`, way: false });
    expect(taskCard(withState(game, { phase: "measure" }))).toEqual(taskCard(game));
    const part = (laid: number[]) => withState(game, { ditches: game.state.ditches.map((each, i) => (i === game.state.at ? { ...each, width: 8, laid } : each)) });
    expect(taskCard(part([]))?.sum).toBe("8 steps wide");
    expect(taskCard(part([5]))?.sum).toBe("3 more steps");
    expect(taskCard(part([7]))?.sum).toBe("1 more step");
  });

  it("goes while the digger drives to a ditch, lays a plank or crosses, when there is nothing to measure", () => {
    const { game } = choosing(1);
    for (const phase of ["lay", "finish", "done"] as const) expect(taskCard(withState(game, { phase })), phase).toBeNull();
    expect(taskCard(withState(game, { phase: "drive", at: 1 }))).toBeNull();
  });

  it("is there from the start of a round with the way to the first ditch, and Go glows until the digger is off", () => {
    const start = townGame("bridging");
    expect(taskCard(start)).toEqual({ who: "hazel", words: "Drive to the ditch!", sum: null, way: true });
    const pedal = (game: ActivityGame) => activityView({ id: game.id, round: 1, game, status: "playing", leaving: false }, true).pedal;
    expect(pedal(start)).toBe("go");
    expect(pedal(withState(start, { kart: { ...start.state.kart, x: start.state.kart.x + 1 } }))).toBeUndefined();
    expect(pedal(townGame("digging"))).toBeUndefined();
  });

  it("is back with the arrow on it while the way to the ditch is shown, and over the bridge once there is one", () => {
    const off = withState(townGame("bridging"), { lit: true });
    expect(taskCard(off)).toEqual({ who: "hazel", words: "Drive to the ditch!", sum: null, way: true });
    expect(taskCard(withState(off, { lit: false, at: 1 }))).toBeNull();
    const bridged = withState(off, { ditches: off.state.ditches.map((ditch, i) => (i === 0 ? { ...ditch, laid: [ditch.width] } : ditch)) });
    expect(taskCard(bridged)).toEqual({ who: "hazel", words: "Drive across the bridge!", sum: null, way: true });
    // At the ditch the light is on a plank instead, and the card is what Hazel measured.
    const { game } = choosing(1);
    expect(taskCard(withState(game, { lit: true }))).toEqual(taskCard(game));
  });

  it("is Mabel's load to match, written big, and what a big block weighs once the loads are big blocks", () => {
    const scale = townGame("weighing");
    expect(taskCard(withState(scale, { show: "bricks", count: 3, weight: 3 }))).toEqual({ who: "mabel", words: "Make it level!", sum: "3 bricks", way: false });
    expect(taskCard(withState(scale, { show: "bricks", count: 1, weight: 1 }))?.sum).toBe("1 brick");
    expect(taskCard(withState(scale, { show: "sack", count: 1, weight: 6 }))).toEqual({ who: "mabel", words: "Make it level!", sum: "1 sack", way: false });
    expect(taskCard(withState(scale, { show: "blocks", count: 2, weight: 4 }))).toEqual({ who: "mabel", words: "A big block weighs 2 bricks", sum: "2 big blocks", way: false });
    expect(taskCard(withState(scale, { show: "blocks", count: 1, weight: 2 }))?.sum).toBe("1 big block");
    // The sack never tells its weight: finding it is the game.
    for (const seed of [1, 2, 3]) expect(taskCard(townGame("weighing", 2, seed))?.sum, `seed ${seed}`).toBe("1 sack");
  });

  it("goes while the scale rests level, and is there again for the next load", () => {
    const scale = townGame("weighing");
    expect(taskCard(withState(scale, { phase: "level" }))).toBeNull();
    expect(taskCard(scale)).not.toBeNull();
  });

  it("is to roll the barrel into the cart, with the notch the ramp is set at written big", () => {
    const ramp = townGame("rolling", 2);
    expect(taskCard(ramp)).toEqual({ who: "sprout", words: "Roll it into the yellow cart!", sum: "Notch 1", way: false });
    const higher = pressed(pressed(ramp, "up"), "up");
    expect(taskCard(higher)?.sum).toBe("Notch 3");
    // The barrel on its way, and on its way back, is still from that notch.
    expect(taskCard(pressed(higher, "go"))).toEqual(taskCard(higher));
    if (higher.id !== "rolling") throw new Error("not the ramp");
    expect(taskCard(withState(higher, { phase: "back" }))).toEqual(taskCard(higher));
  });

  it("is to bring the water to the fountain, until the water runs", () => {
    const yard = townGame("piping");
    expect(taskCard(yard)).toEqual({ who: "wilf", words: "Bring water to the fountain!", sum: null, way: false });
    expect(taskCard(withState(yard, { phase: "flow" }))).toBeNull();
  });

  it("is not there before the friend has spoken, nor once the round is over", () => {
    for (const id of BUILDING_GAMES) {
      expect(taskCard(startActivity(id, 1, 4, 0)), `${id} at the start`).toBeNull();
      for (const phase of ["finish", "done"] as const) {
        expect(taskCard({ ...townGame(id), state: { ...townGame(id).state, phase } } as ActivityGame), `${id} ${phase}`).toBeNull();
      }
    }
  });

  it("is short enough for one line of a small screen held sideways", () => {
    const led = withState(townGame("bridging"), { lit: true });
    const cards = [
      ...([1, 2, 3] as const).flatMap((round) => BUILDING_GAMES.filter((id) => id !== "bridging").map((id) => taskCard(townGame(id, round)))),
      ...([1, 2, 3] as const).map((round) => taskCard(choosing(round).game)),
      taskCard(led),
      taskCard(withState(led, { ditches: led.state.ditches.map((ditch) => ({ ...ditch, laid: [ditch.width] })) })),
    ];
    expect(cards).toHaveLength(20);
    for (const card of cards) {
      if (!card) throw new Error("no card");
      expect((card.words ?? "").length, card.words ?? "").toBeLessThanOrEqual(30);
      expect((card.sum ?? "").length, card.sum ?? "").toBeLessThanOrEqual(14);
    }
  });
});

describe("the way the arrow on a card points", () => {
  it("is the way to the lit sand pile while the digger's bucket is empty, and to the lit truck once it is full", () => {
    const digger = townGame("digging", 2);
    expect(wayGuide(digger)).toBeNull();
    for (const spot of [NOWHERE, { x: TOWN_DIG.pile.x - 9, z: TOWN_DIG.pile.z + 6 }]) {
      const toPile = digAt(digger, spot, { lit: true });
      expect(wayGuide(toPile)?.yaw).toBeCloseTo(Math.atan2(TOWN_DIG.pile.x - spot.x, TOWN_DIG.pile.z - spot.z), 9);
      const toTruck = digAt(digger, spot, { lit: true, bucket: "full" });
      expect(wayGuide(toTruck)?.yaw).toBeCloseTo(Math.atan2(TOWN_DIG.truck.x - spot.x, TOWN_DIG.truck.z - spot.z), 9);
      expect(wayGuide(toTruck)).toEqual(digGuide(toTruck.state, TOWN_DIG));
      expect(wayGuide(toTruck)?.yaw).not.toBeCloseTo(wayGuide(toPile)!.yaw, 2);
    }
  });

  it("points up the card and a little aside for a digger at its start, beside whose cab the sand pile stands, and down it for the pile left behind", () => {
    const lit = withState(townGame("digging"), { lit: true });
    const { kart } = lit.state;
    expect(Math.abs(wayTurn(wayGuide(lit)!.yaw, kart.yaw))).toBeLessThan(0.3);
    expect(Math.abs(wayTurn(wayGuide(lit)!.yaw, kart.yaw + Math.PI))).toBeGreaterThan(Math.PI - 0.3);
  });

  it("is on the digger's card just when there is a way to point", () => {
    const digger = townGame("digging", 2);
    for (const game of [digger, withState(digger, { lit: true }), withState(digger, { lit: true, bucket: "full" }), withState(digger, { lit: true, bucket: "scooping" })]) {
      expect(taskCard(game)?.way, `${game.state.bucket}, lit ${game.state.lit}`).toBe(wayGuide(game) !== null);
    }
  });

  it("is Humphrey's lead to the parcel's house, once the help has come to that", () => {
    const { game } = begun("parcels", 1);
    if (game.id !== "parcels") throw new Error("not the post");
    expect(wayGuide(game)).toBeNull();
    const led: ActivityGame = { id: "parcels", state: { ...game.state, stops: PARCELS.leadAfter } };
    if (led.id !== "parcels") throw new Error("not the post");
    expect(wayGuide(led)).not.toBeNull();
    expect(wayGuide(led)).toEqual(postGuide(led.state, CANYON_POST));
  });

  it("is the way up the new road to the ditch, or over it, while Hazel shows it, and up the card for a digger at its start", () => {
    const road = townGame("bridging");
    expect(wayGuide(withState(road, { at: 1 }))).toBeNull();
    const lit = withState(road, { lit: true });
    expect(wayGuide(lit)).toEqual(bridgeGuide(lit.state, TOWN_BRIDGE));
    expect(Math.abs(wayTurn(wayGuide(lit)!.yaw, lit.state.kart.yaw))).toBeLessThan(0.05);
    // Beside the road, outside its fence, the way is not straight at the ditch but back round the end of the fence.
    const { road: strip, ditches } = TOWN_BRIDGE;
    const spot = { x: strip.x - 14, z: strip.z - ditches[0], yaw: Math.PI / 2 };
    const outside = withState(lit, { kart: parkedKart(spot, TOWN_BRIDGE.world) });
    expect(Math.abs(wayTurn(wayGuide(outside)!.yaw, Math.PI / 2))).toBeGreaterThan(0.4);
    for (const game of [road, lit, outside]) expect(taskCard(game)?.way ?? false).toBe(wayGuide(game) !== null);
  });

  it("is no way in a game whose card has no arrow", () => {
    for (const id of ACTION_GAMES) {
      if (id === "parcels" || id === "digging") continue;
      expect(wayGuide(startActivity(id, 1, 4, 0)), id).toBeNull();
    }
    for (const id of BUILDING_GAMES) if (id !== "digging" && id !== "bridging") expect(wayGuide(townGame(id)), id).toBeNull();
  });
});

describe("the count of what is done in a town game", () => {
  it("tallies trucks, blocks, ditches, loads, targets and yards, towards the number that finishes the round", () => {
    const need: Record<BuildingGameId, number> = {
      digging: DIGGING.rounds[0].trucks,
      stacking: 3,
      bridging: TOWN_BRIDGE.ditches.length,
      weighing: WEIGHING.loads,
      rolling: ROLLING.targets,
      piping: PIPING.rounds[0].boards,
    };
    for (const id of BUILDING_GAMES) {
      const game = startActivity(id, 1, 4, 0);
      expect(roundCount(game), id).toEqual({ done: 0, need: need[id] });
      expect(roundCount({ ...game, state: { ...game.state, right: 2 } } as ActivityGame), id).toEqual({ done: 2, need: need[id] });
    }
    expect(Object.values(need)).toEqual([3, 3, 3, 3, 3, 3]);
  });

  it("counts every block of the picture at the crane, and the fewer, bigger yards of the last round of pipes", () => {
    expect(roundCount(startActivity("stacking", 2, 4, 0))).toEqual({ done: 0, need: 5 });
    expect(roundCount(startActivity("stacking", 3, 4, 0))).toEqual({ done: 0, need: 7 });
    expect(roundCount(startActivity("piping", 3, 4, 0))).toEqual({ done: 0, need: 2 });
  });
});

describe("the buttons under the thumbs in a town game", () => {
  const session = (game: ActivityGame, status: ActivitySession["status"] = "playing"): ActivitySession => ({ id: game.id, round: 1, game, status, leaving: false });

  it("are the wheel and pedals on the new road, give way to Hazel's planks while she offers them, and come back to drive across", () => {
    const { game, time } = choosing(1);
    expect(padNow(activityView(session(townGame("bridging")), true))).toBe("drive");
    expect(padNow(activityView(session(game), true))).toBeNull();
    const fits = game.state.ditches[game.state.at].width;
    const across = drive(answerActivity(game, fits).game, IDLE, (g) => g.id === "bridging" && g.state.phase === "drive", time, 10).game;
    expect(padNow(activityView(session(across), true))).toBe("drive");
  });

  it("stay through a machine's round, whatever it is doing, so no button jumps out from under a thumb", () => {
    for (const id of [...LEVER_GAMES, "digging"] as const) {
      const rng = createRng(5);
      let game: ActivityGame = townGame(id, 1);
      let time = STEP;
      for (let step = 0; step < 200; step++) {
        const view = activityView(session(game), true);
        expect(padNow(view), `${id} at step ${step}`).toBe(padKind(id));
        expect(view.levers?.map((button) => button.press), `${id} at step ${step}`).toEqual(leverButtons(townGame(id))?.map((button) => button.press));
        if (rng() < 0.4 && view.levers) game = pressed(game, pick(rng, view.levers).press);
        time += 0.1;
        game = tickActivity(game, time, { ...IDLE, milo: FAR }).game;
        if (game.state.phase === "finish" || game.state.phase === "done") break;
      }
    }
  });
});

describe("everything the overlay shows at once in a town game", () => {
  const session = (game: ActivityGame, round: number, status: ActivitySession["status"] = "playing"): ActivitySession => ({ id: game.id, round, game, status, leaving: false });

  it("puts the levers in with the task and the count at a machine, and nothing that belongs to another game", () => {
    const game = townGame("weighing");
    expect(activityView(session(game, 1), true)).toEqual({
      id: "weighing",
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
      picture: { kind: "load", show: "bricks", count: game.id === "weighing" ? game.state.count : 0 },
      answers: null,
      race: null,
      tally: roundCount(game),
      levers: leverButtons(game),
      planks: null,
      quay: null,
      chart: null,
      choices: [],
    });
    expect(leverButtons(game)).toHaveLength(2);
  });

  it("puts Hazel's planks in while she offers them, and the digger's Scoop in Digger Dig", () => {
    const { game } = choosing(2);
    expect(activityView(session(game, 2), true)).toMatchObject({ task: taskCard(game), levers: null, planks: plankButtons(game.state), tally: roundCount(game) });
    expect(plankButtons(game.state)).toHaveLength(3);
    const digger = townGame("digging", 2);
    expect(activityView(session(digger, 1), true)).toMatchObject({ levers: [{ press: "scoop", label: "Scoop", icon: "scoop", glow: false, ready: true }], planks: null });
  });

  it("keeps every town game's view word-for-word the same between frames, so the screen is not redrawn every frame", () => {
    for (const id of BUILDING_GAMES) {
      const game = townGame(id);
      const on = tickActivity(game, STEP + 0.05, { ...GO, milo: FAR }).game;
      expect(on, id).not.toBe(game);
      expect(JSON.stringify(activityView(session(on, 1), true)), id).toBe(JSON.stringify(activityView(session(game, 1), true)));
    }
  });

  it("stays the same, word for word, while the digger drives about the quarry and up the new road", () => {
    for (const id of ["digging", "bridging"] as const) {
      let game: ActivityGame = townGame(id);
      const seen = new Set([JSON.stringify(activityView(session(game, 1), true))]);
      for (let frame = 2; frame <= 60; frame++) {
        game = tickActivity(game, frame * STEP, { ...GO, milo: FAR }).game;
        seen.add(JSON.stringify(activityView(session(game, 1), true)));
      }
      // On the new road Go glows until the digger is off: that is the one change.
      expect(seen.size, id).toBe(id === "bridging" ? 2 : 1);
    }
  });
});

