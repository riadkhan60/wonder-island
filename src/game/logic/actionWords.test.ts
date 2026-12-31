import { beforeAll, describe, expect, it } from "vitest";
import { createRng } from "@/game/core/rng";
import { COMPASS } from "@/game/world/compass";
import { ACTION_GAMES, BUILDING_GAMES, type BuildingGameId } from "@/game/world/types";
import {
  activityOutcome,
  answerActivity,
  pressActivity,
  startActivity,
  tapActivity,
  tickActivity,
  type ActivityEvent,
  type ActivityGame,
  type ActivityInput,
  type ActivityStep,
} from "./activities";
import { activityWords, againWords, climbAskLine, digAskLine, flightCallLine, herdAskLine, plankAskLine, raceCallLine, wantGoesUp, weighAskLine, type ActionWords } from "./actionWords";
import { BRIDGING } from "./bridgeBuilder";
import { nextNeeded, type Block, type StackState } from "./craneStack";
import type { ClimbState } from "./abcClimb";
import type { Want } from "./eagleFlight";
import { SKITTLES } from "./kartSkittles";
import { parkedKart } from "./kart";
import type { HerdState } from "./lambRoundUp";
import { JUMP } from "./longJump";
import type { RacerId } from "./lapRace";
import { PARCELS } from "./parcelPost";
import { PARKING } from "./parkIt";
import { openings, type PipeBoard, type Side4 } from "./pipeTunnels";
import { ROLLING } from "./rampRoll";
import { GATES } from "./sumGates";
import { bondSum, makeSum, SUM_KINDS } from "./sums";
import { TOWN_DIG } from "./townSite";
import { WEIGHING } from "./weighbridge";

const STEP = 1 / 60;
const FAR = { x: 0, z: -400 };

/** A game moved on frame by frame until `until` says stop, with every event it gave. */
function play(game: ActivityGame, until: (game: ActivityGame, events: ActivityEvent[]) => boolean, seconds = 60): { game: ActivityGame; events: ActivityEvent[] } {
  const events: ActivityEvent[] = [];
  let g = game;
  for (let t = STEP; t < seconds; t += STEP) {
    const step = tickActivity(g, t, { steer: 0, throttle: 0, brake: 0, milo: FAR });
    g = step.game;
    events.push(...step.events);
    if (until(g, step.events)) return { game: g, events };
  }
  throw new Error("the game never got there");
}

/** A climb with Gus asking about `row`. */
function climbAt(round: number, row: number): ClimbState {
  const { game } = play(startActivity("climbing", round, 5, 0), (g) => g.state.phase === "choose");
  if (game.id !== "climbing") throw new Error("not a climb");
  return { ...game.state, row };
}

const racing = (state = startActivity("racing", 1, 3, 0)): ActivityGame => state;
const climbing = (state: ClimbState): ActivityGame => ({ id: "climbing", state });
const herding = (open: HerdState["open"]): ActivityGame => {
  const game = startActivity("herding", 1, 1, 0);
  if (game.id !== "herding") throw new Error("not a round-up");
  return { id: "herding", state: { ...game.state, open } };
};

/** Every event a friend might say something about, each with the game it came from. */
function everyEvent(): [ActivityEvent, ActivityGame][] {
  const race = racing();
  const flight = startActivity("flying", 1, 3, 0);
  const climb = climbing(climbAt(2, 3));
  const herd = herding(["blue"]);
  const both = herding(["blue", "yellow"]);
  const pairs: [ActivityEvent, ActivityGame][] = [];
  for (const event of [
    { type: "ready" },
    { type: "steady" },
    { type: "go" },
    { type: "call", fork: 0, side: "left" },
    { type: "remind", fork: 0, side: "right" },
    { type: "wait", fork: 1, side: "left" },
    { type: "whoosh", fork: 0, side: "left" },
    { type: "missed", fork: 0, called: "left", taken: "right" },
    { type: "overtake", marmot: "bramble" },
    { type: "again", left: 1 },
    { type: "again", left: 2 },
    { type: "finish", placing: 1, whooshes: 4 },
    { type: "finish", placing: 3, whooshes: 2 },
    { type: "done", placing: 1, whooshes: 4, passed: true },
  ] as const)
    pairs.push([{ game: "racing", event }, race]);
  for (const want of ["high", "low", "over", "under"] as const) {
    pairs.push([{ game: "flying", event: { type: "call", site: 0, want, cue: 2 } }, flight]);
    pairs.push([{ game: "flying", event: { type: "remind", site: 0, want } }, flight]);
    pairs.push([{ game: "flying", event: { type: "hover", site: 0, want } }, flight]);
    pairs.push([{ game: "flying", event: { type: "through", site: 0, want } }, flight]);
    pairs.push([{ game: "flying", event: { type: "missed", site: 0, want, went: want === "high" ? "low" : "high" } }, flight]);
  }
  for (const event of [{ type: "takeoff" }, { type: "star", index: 1 }, { type: "lap", lap: 1 }, { type: "home" }, { type: "landed" }] as const)
    pairs.push([{ game: "flying", event }, flight]);
  for (const event of [
    { type: "ask", row: 3, letter: "K" },
    { type: "reach", row: 3, column: 0, letter: "K" },
    { type: "nope", row: 3, column: 2, letter: "M", want: "K" },
    { type: "top" },
    { type: "down" },
    { type: "done" },
  ] as const)
    pairs.push([{ game: "climbing", event }, climb]);
  for (const [event, game] of [
    [{ type: "go" }, herd],
    [{ type: "trot", lamb: "lamb-1" }, herd],
    [{ type: "in", lamb: "lamb-1", pen: "pen-west", bell: "blue", count: 2, home: 2, of: 3 }, herd],
    [{ type: "in", lamb: "lamb-2", pen: "pen-east", bell: "yellow", count: 1, home: 4, of: 6 }, both],
    [{ type: "wrong", lamb: "lamb-2", pen: "pen-west", bell: "yellow" }, both],
    [{ type: "all", home: 5 }, herd],
    [{ type: "done" }, herd],
  ] as const)
    pairs.push([{ game: "herding", event }, game]);
  return pairs;
}

describe("Yuki's calls", () => {
  it("says the side, and nothing else", () => {
    expect(raceCallLine("left")).toBe("Left!");
    expect(raceCallLine("right")).toBe("Right!");
  });
});

describe("Skye's calls", () => {
  it("names the way and the place: through the high or low hoop, over or under the rainbow or cloud", () => {
    expect(flightCallLine("hoops", "high")).toBe("Through the high hoop!");
    expect(flightCallLine("hoops", "low")).toBe("Through the low hoop!");
    expect(flightCallLine("rainbow", "over")).toBe("Over the rainbow!");
    expect(flightCallLine("rainbow", "under")).toBe("Under the rainbow!");
    expect(flightCallLine("cloud", "over")).toBe("Over the cloud!");
    expect(flightCallLine("cloud", "under")).toBe("Under the cloud!");
    expect(flightCallLine("arch", "over")).toBe("Over the arch!");
  });

  it("goes up for high and over, and down for low and under", () => {
    const ups = (["high", "low", "over", "under"] as Want[]).filter(wantGoesUp);
    expect(ups).toEqual(["high", "over"]);
  });
});

describe("Gus's question", () => {
  it("names the letter to find while the alphabet is lit up to help", () => {
    const climb = climbAt(1, 0);
    expect(climb.cue).toBe(2);
    expect(climbAskLine(climb)).toBe(`Find ${climb.rows[0].letters[climb.rows[0].answer]}!`);
    const third = { ...climb, row: 2 };
    expect(climbAskLine(third)).toBe(`Find ${third.rows[2].letters[third.rows[2].answer]}!`);
  });

  it("asks what comes after the letter just climbed, once the help is less", () => {
    for (const round of [2, 3]) {
      const climb = climbAt(round, 3);
      expect(climb.cue).toBeLessThan(2);
      const before = climb.rows[2].letters[climb.rows[2].answer];
      expect(climbAskLine(climb)).toBe(`What comes after ${before}?`);
    }
  });

  it("says where to start on the first hold, with nothing climbed before it", () => {
    const climb = climbAt(2, 0);
    const first = climb.rows[0].letters[climb.rows[0].answer];
    expect(climbAskLine(climb)).toBe(`Start with ${first}!`);
  });

  it("is what Gus says as he asks", () => {
    const climb = climbAt(3, 4);
    const letter = climb.rows[4].letters[climb.rows[4].answer];
    expect(activityWords({ game: "climbing", event: { type: "ask", row: 4, letter } }, climbing(climb))).toEqual({
      line: climbAskLine(climb),
      tone: "call",
    });
  });
});

describe("the words of a mountain game", () => {
  const say = (event: ActivityEvent, game: ActivityGame): ActionWords | null => activityWords(event, game);

  it("cheers a whoosh, names a marmot passed, and gently says which way Yuki called", () => {
    const race = racing();
    expect(say({ game: "racing", event: { type: "call", fork: 2, side: "right" } }, race)).toEqual({ line: "Right!", tone: "call" });
    expect(say({ game: "racing", event: { type: "whoosh", fork: 2, side: "right" } }, race)?.tone).toBe("good");
    expect(say({ game: "racing", event: { type: "overtake", marmot: "clover" } }, race)).toEqual({ line: "You passed Clover!", tone: "good" });
    // Back at the top of the hill, how many times it still goes down.
    expect(say({ game: "racing", event: { type: "again", left: 1 } }, race)).toEqual({ line: "One more run!", tone: "go" });
    expect(say({ game: "racing", event: { type: "again", left: 2 } }, race)).toEqual({ line: "Two more runs!", tone: "go" });
    const missed = say({ game: "racing", event: { type: "missed", fork: 2, called: "left", taken: "right" } }, race);
    expect(missed?.tone).toBe("oops");
    expect(missed?.line).toContain("left");
  });

  it('says "Next one!" after a wrong turn only while there is a fork still to come', () => {
    const race = racing();
    const forks = race.id === "racing" ? race.state.calls.length : 0;
    expect(forks).toBeGreaterThan(1);
    const missed = (fork: number) => say({ game: "racing", event: { type: "missed", fork, called: "left", taken: "right" } }, race);
    for (let fork = 0; fork < forks - 1; fork++) expect(missed(fork)).toEqual({ line: "Yuki said left! Next one!", tone: "oops" });
    expect(missed(forks - 1)).toEqual({ line: "Yuki said left!", tone: "oops" });
  });

  it("says the side again when Yuki reminds Milo, or waits for him at a fork", () => {
    const race = racing();
    for (const side of ["left", "right"] as const) {
      for (const type of ["remind", "wait"] as const) {
        const words = say({ game: "racing", event: { type, fork: 1, side } }, race);
        expect(words?.tone).toBe("call");
        expect(words?.line.toLowerCase()).toContain(side);
      }
    }
  });

  it("counts Milo in at the finish without ever calling him last", () => {
    const race = racing();
    expect(say({ game: "racing", event: { type: "finish", placing: 1, whooshes: 3 } }, race)?.line).toMatch(/first/i);
    for (const placing of [2, 3, 4]) {
      const line = say({ game: "racing", event: { type: "finish", placing, whooshes: 1 } }, race)?.line ?? "";
      expect(line).not.toMatch(/\d|first|last|second|third|fourth/i);
      expect(say({ game: "racing", event: { type: "finish", placing, whooshes: 1 } }, race)?.tone).toBe("cheer");
    }
  });

  it("calls Skye's way at each place, and cheers each one done", () => {
    const flight = startActivity("flying", 1, 3, 0);
    const call = say({ game: "flying", event: { type: "call", site: 1, want: "under", cue: 1 } }, flight);
    expect(call).toEqual({ line: flightCallLine("rainbow", "under"), tone: "call" });
    expect(say({ game: "flying", event: { type: "remind", site: 1, want: "under" } }, flight)?.line).toMatch(/down/i);
    expect(say({ game: "flying", event: { type: "hover", site: 0, want: "high" } }, flight)?.line).toMatch(/up/i);
    expect(say({ game: "flying", event: { type: "through", site: 1, want: "under" } }, flight)?.tone).toBe("good");
    expect(say({ game: "flying", event: { type: "missed", site: 1, want: "under", went: "over" } }, flight)?.tone).toBe("oops");
    expect(say({ game: "flying", event: { type: "star", index: 0 } }, flight)?.tone).toBe("good");
  });

  it("names both letters when a hold is not the next one", () => {
    const climb = climbing(climbAt(1, 2));
    expect(say({ game: "climbing", event: { type: "nope", row: 2, column: 0, letter: "E", want: "C" } }, climb)).toEqual({
      line: "That's E. Find C!",
      tone: "oops",
    });
    expect(say({ game: "climbing", event: { type: "reach", row: 2, column: 1, letter: "C" } }, climb)).toEqual({ line: "C! Up you go!", tone: "good" });
    // Ringing the bell at the top is a big hooray, like the end of a race.
    expect(say({ game: "climbing", event: { type: "top" } }, climb)?.tone).toBe("cheer");
  });

  it("sends Milo off to the lambs, and tells how they are brought home, or whose pen is whose once both are open", () => {
    const go = { game: "herding", event: { type: "go" } } as const;
    expect(herdAskLine(["blue"])).toBe("Walk behind the lambs!");
    expect(herdAskLine(["blue", "yellow"])).toBe("Blue bells, blue pen! Yellow bells, yellow pen!");
    for (const open of [["blue"], ["blue", "yellow"]] as HerdState["open"][]) {
      expect(activityWords(go, herding(open))).toEqual({ line: "Round them up!", say: `Round them up! ${herdAskLine(open)}`, tone: "go" });
    }
  });

  it("counts the lambs in, one pen at a time when both are open", () => {
    expect(say({ game: "herding", event: { type: "in", lamb: "a", pen: "pen-west", bell: "blue", count: 1, home: 1, of: 3 } }, herding(["blue"]))).toEqual({
      line: "One!",
      tone: "count",
    });
    expect(say({ game: "herding", event: { type: "in", lamb: "a", pen: "pen-west", bell: "blue", count: 3, home: 3, of: 5 } }, herding(["blue"]))?.line).toBe(
      "Three!",
    );
    expect(
      say({ game: "herding", event: { type: "in", lamb: "a", pen: "pen-east", bell: "yellow", count: 2, home: 5, of: 6 } }, herding(["blue", "yellow"]))?.line,
    ).toBe("Two yellow!");
    expect(say({ game: "herding", event: { type: "wrong", lamb: "a", pen: "pen-west", bell: "yellow" } }, herding(["blue", "yellow"]))).toEqual({
      line: "Yellow lambs go in the yellow pen!",
      tone: "oops",
    });
    expect(say({ game: "herding", event: { type: "all", home: 6 } }, herding(["blue", "yellow"]))).toEqual({ line: "All six home!", tone: "cheer" });
  });

  it("says nothing for a lamb setting off, or once a game is over", () => {
    const quiet = everyEvent().filter(([event, game]) => activityWords(event, game) === null);
    expect(quiet.map(([event]) => `${event.game} ${event.event.type}`).sort()).toEqual([
      "climbing done",
      "flying landed",
      "herding done",
      "herding trot",
      "racing done",
    ]);
  });

  it("keeps every line short and kind, starting with a capital", () => {
    for (const [event, game] of everyEvent()) {
      const words = activityWords(event, game);
      if (!words) continue;
      const label = `${event.game} ${event.event.type}: ${words.line}`;
      expect(words.line.length, label).toBeLessThanOrEqual(36);
      expect(words.line, label).toMatch(/^[A-Z]/);
      expect(words.line, label).toMatch(/[!?.…]$/);
      expect(words.line, label).not.toMatch(/\b(wrong|fail|failed|lose|lost|bad|no)\b/i);
    }
  });
});

describe("a round to be played again", () => {
  it("cheers the ride and asks about another go, which the two buttons under it answer", () => {
    expect(againWords("racing")).toEqual({ line: "What a ride! Shall we race again?", tone: "cheer" });
    expect(againWords("flying")).toEqual({ line: "What a flight! Shall we fly again?", tone: "cheer" });
  });

  it("asks the same of the cup, the only driving game that can be raced again", () => {
    expect(againWords("laps")).toEqual({ line: "What a race! Shall we race again?", tone: "cheer" });
  });

  it("is short and kind for every game, and never says how it went wrong", () => {
    for (const id of ACTION_GAMES) {
      const { line, tone } = againWords(id);
      expect(tone, id).toBe("cheer");
      expect(line.length, id).toBeLessThanOrEqual(36);
      expect(line, id).toMatch(/^[A-Z].*\?$/);
      expect(line, id).not.toMatch(/\b(wrong|fail|failed|lose|lost|bad|no|missed|only)\b/i);
    }
  });

  it("has words of its own for every game", () => {
    expect(new Set(ACTION_GAMES.map((id) => againWords(id).line)).size).toBe(ACTION_GAMES.length);
  });
});

/** A game just set up, known to be the one asked for. */
function started<Id extends ActivityGame["id"]>(id: Id, round = 1): Extract<ActivityGame, { id: Id }> {
  const game = startActivity(id, round, 4, 0);
  if (game.id !== id) throw new Error(`not ${id}`);
  return game as Extract<ActivityGame, { id: Id }>;
}

const say = (event: ActivityEvent, game: ActivityGame): ActionWords | null => activityWords(event, game);

/** A sum of every kind, the same every time. */
const SUMS = SUM_KINDS.map((kind) => makeSum(kind, createRng(3), 3));

describe("Zola at the Canyon Cup", () => {
  it("starts the race with ready, steady, go: never a countdown in numbers", () => {
    const cup = started("laps");
    const words = (["ready", "steady", "go"] as const).map((type) => say({ game: "laps", event: { type } }, cup));
    expect(words).toEqual([
      { line: "Ready…", tone: "go" },
      { line: "Steady…", tone: "go" },
      { line: "Go!", tone: "go" },
    ]);
  });

  it("counts the laps as Milo crosses the line, and says when the last one begins", () => {
    const two = started("laps", 1);
    expect(two.state.laps).toBe(2);
    expect(say({ game: "laps", event: { type: "lap", lap: 1, last: false } }, two)).toEqual({ line: "Lap one of two!", tone: "count" });
    expect(say({ game: "laps", event: { type: "lap", lap: 2, last: true } }, two)).toEqual({ line: "Last lap!", tone: "count" });
    const three = started("laps", 2);
    expect(three.state.laps).toBe(3);
    expect(say({ game: "laps", event: { type: "lap", lap: 2, last: false } }, three)).toEqual({ line: "Lap two of three!", tone: "count" });
    expect(say({ game: "laps", event: { type: "lap", lap: 3, last: true } }, three)).toEqual({ line: "Last lap!", tone: "count" });
  });

  it("cheers a place gained, and says nothing of one given up", () => {
    const cup = started("laps");
    const place = (now: number, was: number) => say({ game: "laps", event: { type: "place", place: now, was, passed: now === was - 1 ? "pepper" : null } }, cup);
    expect(place(3, 4)).toEqual({ line: "Up to third place!", tone: "good" });
    expect(place(2, 3)).toEqual({ line: "Up to second place!", tone: "good" });
    expect(place(2, 4)).toEqual({ line: "Up to second place!", tone: "good" });
    expect(place(1, 2)).toEqual({ line: "You're in the lead!", tone: "good" });
    expect(place(1, 4)).toEqual({ line: "You're in the lead!", tone: "good" });
    expect(place(2, 1)).toBeNull();
    expect(place(4, 2)).toBeNull();
    expect(place(4, 3)).toBeNull();
    // A place that is only held is no news either.
    expect(place(2, 2)).toBeNull();
    expect(place(1, 1)).toBeNull();
  });

  it("names the friend Milo has just got past further down the field, and nobody for a place gained without a name or one given up", () => {
    const cup = started("laps");
    const place = (now: number, was: number, passed: RacerId | null) => say({ game: "laps", event: { type: "place", place: now, was, passed } }, cup);
    expect(place(12, 13, "juno")).toEqual({ line: "You passed Juno!", tone: "good" });
    expect(place(30, 31, "barley")).toEqual({ line: "You passed Barley!", tone: "good" });
    expect(place(4, 5, "skip")).toEqual({ line: "You passed Skip!", tone: "good" });
    expect(place(12, 13, null)).toBeNull();
    expect(place(11, 13, null)).toBeNull();
    expect(place(13, 12, null)).toBeNull();
    // Into the first three, the place is what is told of, whoever was got past for it.
    expect(place(3, 4, "juno")).toEqual({ line: "Up to third place!", tone: "good" });
  });

  it("sends a child back to a stripe that was left out, and round again when going the wrong way", () => {
    const cup = started("laps");
    expect(say({ game: "laps", event: { type: "missed", mark: 2 } }, cup)).toEqual({ line: "Back to the glowing stripe!", tone: "oops" });
    expect(say({ game: "laps", event: { type: "wrongWay" } }, cup)).toEqual({ line: "Turn round and follow the arrows!", tone: "oops" });
  });

  it("says why the Cup has not begun while the others are still coming, and keeps it said until it does", () => {
    // Words of this tone stay on the screen until something else is said.
    expect(say({ game: "laps", event: { type: "gather" } }, started("laps"))).toEqual({ line: "Here come all our friends!", tone: "count" });
  });

  it("tells a child who gets no further round what to do, naming the pedal by the word on it", () => {
    const cup = started("laps");
    const help = (how: "go" | "back" | "arrows") => say({ game: "laps", event: { type: "help", how } }, cup);
    expect(help("go")).toEqual({ line: "Hold Go to drive on!", tone: "help" });
    expect(help("back")).toEqual({ line: "Hold Brake to back up, then steer round!", tone: "help" });
    expect(help("arrows")).toEqual({ line: "Follow the arrows round the road!", tone: "help" });
  });

  it("tells Milo his place at the finish, whichever it is, with the same cheer for all of them, and never calls him last", () => {
    const cup = started("laps");
    const finish = (placing: number) => say({ game: "laps", event: { type: "finish", placing } }, cup);
    expect(finish(1)).toEqual({ line: "First over the line!", tone: "cheer" });
    expect(finish(2)).toEqual({ line: "Second place! What a race!", tone: "cheer" });
    expect(finish(3)).toEqual({ line: "Third place! What a race!", tone: "cheer" });
    expect(finish(4)).toEqual({ line: "4th! What a race!", tone: "cheer" });
    expect(finish(26)).toEqual({ line: "26th! What a race!", tone: "cheer" });
    expect(finish(111)).toEqual({ line: "111th! What a race!", tone: "cheer" });
    for (let placing = 1; placing <= 112; placing++) expect(finish(placing)?.line).not.toMatch(/last|only|try|more/i);
  });
});

describe("Ozzie at the Sum Gates", () => {
  it("asks each sum as it is written, with the way it is read out beside it", () => {
    const gates = started("gates");
    for (const sum of SUMS) {
      expect(say({ game: "gates", event: { type: "ask", sum, first: false } }, gates), sum.text).toEqual({
        line: `What is ${sum.text}?`,
        say: `What is ${sum.say}?`,
        tone: "call",
      });
    }
  });

  it("says the answer back when Milo drives through its gate", () => {
    const gates = started("gates");
    expect(say({ game: "gates", event: { type: "right", row: 0, gate: 1, answer: 12, right: 1, need: GATES.need } }, gates)).toEqual({ line: "Yes, 12!", tone: "good" });
  });

  it("meets another gate with the number on it, and whether to look for a bigger one or a smaller", () => {
    const gates = started("gates");
    const { answer } = gates.state.sum;
    const slip = (chosen: number) => say({ game: "gates", event: { type: "slip", row: 0, gate: 0, chosen } }, gates);
    expect(slip(answer + 2)).toEqual({ line: `That was ${answer + 2}. Try a smaller one!`, tone: "oops" });
    expect(slip(answer - 1)).toEqual({ line: `That was ${answer - 1}. Try a bigger one!`, tone: "oops" });
  });

  it("points to the glowing gate once it is lit, in the same breath", () => {
    const gates = started("gates");
    const lit: ActivityGame = { id: "gates", state: { ...gates.state, slips: GATES.glowAfter } };
    const chosen = gates.state.sum.answer + 1;
    expect(say({ game: "gates", event: { type: "slip", row: 1, gate: 0, chosen } }, lit)).toEqual({ line: `That was ${chosen}. Find the glowing gate!`, tone: "oops" });
    // The gate lights up only ever with a slip, whose own words have said so.
    expect(say({ game: "gates", event: { type: "glow" } }, lit)).toBeNull();
    // One that only a quiet while lit up has words of its own.
    expect(say({ game: "gates", event: { type: "glow" } }, started("gates"))).toEqual({ line: "Look for the glowing gate!", tone: "help" });
  });

  it("asks a child who drove round the gates to steer through one", () => {
    expect(say({ game: "gates", event: { type: "missed", row: 0 } }, started("gates"))).toEqual({ line: "Steer through a gate next time!", tone: "oops" });
  });

  it("cheers the last sum", () => {
    expect(say({ game: "gates", event: { type: "finish" } }, started("gates"))).toEqual({ line: "Every sum done! Hooray!", tone: "cheer" });
  });
});

describe("Roxy at the Long Jump", () => {
  it("asks for a pad by its number, and in the later rounds how many twos or tens that is", () => {
    expect(say({ game: "jumps", event: { type: "ask", pad: 6, label: 7, by: 1, first: true } }, started("jumps", 1))).toEqual({ line: "Land on pad 7!", tone: "call" });
    expect(say({ game: "jumps", event: { type: "ask", pad: 6, label: 14, by: 2, first: true } }, started("jumps", 2))).toEqual({
      line: "Land on 14! How many twos?",
      tone: "call",
    });
    expect(say({ game: "jumps", event: { type: "ask", pad: 6, label: 70, by: 10, first: false } }, started("jumps", 3))).toEqual({
      line: "Land on 70! How many tens?",
      tone: "call",
    });
  });

  it("sets off with a word, and cheers a landing on the pad asked for", () => {
    const jump = started("jumps", 2);
    expect(say({ game: "jumps", event: { type: "go", line: 6 } }, jump)).toEqual({ line: "Here we go!", tone: "go" });
    expect(say({ game: "jumps", event: { type: "right", pad: 6, label: 14, right: 1, need: JUMP.need } }, jump)).toEqual({
      line: "A perfect landing on 14!",
      tone: "good",
    });
  });

  it("says where the kart came down, and whether the pad asked for wants a longer run-up or a shorter", () => {
    const jump = started("jumps", 2);
    const miss = (pad: number, misses = 1) =>
      say({ game: "jumps", event: { type: "miss", pad, label: (pad + 1) * 2, target: 6, short: pad < 6, misses } }, jump);
    expect(miss(5)).toEqual({ line: "That's 12. A longer run-up for 14!", tone: "oops" });
    expect(miss(7)).toEqual({ line: "That's 16. A shorter run-up for 14!", tone: "oops" });
    // The numbers are those of the round being played: in tens in the third.
    const tens = started("jumps", 3);
    expect(say({ game: "jumps", event: { type: "miss", pad: 9, label: 100, target: 8, short: false, misses: 1 } }, tens)?.line).toBe("That's 100. A shorter run-up for 90!");
  });

  it("points to the glowing start line after the second miss, and promises a hand after the third", () => {
    const jump = started("jumps", 2);
    const miss = (misses: number) => say({ game: "jumps", event: { type: "miss", pad: 5, label: 12, target: 6, short: true, misses } }, jump);
    expect(JUMP.glowAfter).toBeLessThan(JUMP.leadAfter);
    expect(miss(JUMP.glowAfter - 1)?.line).toBe("That's 12. A longer run-up for 14!");
    expect(miss(JUMP.glowAfter)).toEqual({ line: "That's 12. Try the glowing line!", tone: "oops" });
    expect(miss(JUMP.leadAfter - 1)?.line).toBe("That's 12. Try the glowing line!");
    expect(miss(JUMP.leadAfter)).toEqual({ line: "That's 12. Roxy will line you up!", tone: "oops" });
    expect(miss(JUMP.leadAfter + 2)?.line).toBe("That's 12. Roxy will line you up!");
  });

  it("tells a child whose kart was put on the right line that it is the one", () => {
    const jump = started("jumps");
    expect(say({ game: "jumps", event: { type: "back", line: 6, led: true } }, jump)).toEqual({ line: "This is the line! Off you go!", tone: "help" });
    expect(say({ game: "jumps", event: { type: "back", line: 6, led: false } }, jump)).toBeNull();
  });

  it("cheers the last landing", () => {
    expect(say({ game: "jumps", event: { type: "finish" } }, started("jumps"))).toEqual({ line: "What jumping! Hooray!", tone: "cheer" });
  });
});

describe("Humphrey at the Parcel Post", () => {
  it("names the house a parcel is for by its point of the compass", () => {
    const post = started("parcels");
    for (const house of COMPASS) {
      expect(say({ game: "parcels", event: { type: "ask", clue: { house, turn: null }, parcel: 1, first: true } }, post)).toEqual({
        line: `A parcel for the ${house} house!`,
        tone: "call",
      });
      expect(say({ game: "parcels", event: { type: "ask", clue: { house, turn: null }, parcel: 2, first: false } }, post)).toEqual({
        line: `Next, the ${house} house!`,
        tone: "call",
      });
    }
  });

  it("gives a turn to work the house out from in the last round, and does not name it", () => {
    const post = started("parcels", 3);
    const ask = (house: (typeof COMPASS)[number], from: (typeof COMPASS)[number], quarters: 1 | 2 | 3, clockwise: boolean) =>
      say({ game: "parcels", event: { type: "ask", clue: { house, turn: { from, quarters, clockwise } }, parcel: 1, first: true } }, post);
    expect(ask("east", "north", 1, true)).toEqual({ line: "Face north, then a quarter turn clockwise!", tone: "call" });
    expect(ask("west", "north", 1, false)).toEqual({ line: "Face north, then a quarter turn counterclockwise!", tone: "call" });
    expect(ask("north-east", "south-west", 3, false)?.line).toBe("Face south-west, then a three-quarter turn counterclockwise!");
    // Half a turn comes to the same house either way round, so the way is left out.
    expect(ask("south", "north", 2, true)?.line).toBe("Face north, then a half turn!");
    expect(ask("south", "north", 2, false)?.line).toBe("Face north, then a half turn!");
    // The house is north-west, which the words must not give away.
    expect(ask("north-west", "south-west", 1, true)?.line).not.toMatch(/north/);
  });

  it("says a parcel is delivered, and where", () => {
    const post = started("parcels");
    expect(say({ game: "parcels", event: { type: "delivered", house: "south-west", right: 1, need: PARCELS.need } }, post)).toEqual({
      line: "Delivered to the south-west house!",
      tone: "good",
    });
  });

  it("says which point of the compass another house stands at, and what help there is to find the right one", () => {
    const post = started("parcels");
    const other = (stops: number, carried = 0) =>
      say({ game: "parcels", event: { type: "other", house: "north-east", stops } }, { id: "parcels", state: { ...post.state, stops, played: carried } });
    expect(other(1)).toEqual({ line: "This is north-east. Keep looking!", tone: "oops" });
    expect(other(PARCELS.glowAfter)).toEqual({ line: "This is north-east. Find the glow!", tone: "oops" });
    expect(other(PARCELS.leadAfter)).toEqual({ line: "This is north-east. Follow the arrow!", tone: "oops" });
    // The help a long drive has brought is pointed to as well.
    expect(other(1, PARCELS.glowTime)?.line).toBe("This is north-east. Find the glow!");
    expect(other(1, PARCELS.leadTime)?.line).toBe("This is north-east. Follow the arrow!");
  });

  it("speaks up when a long drive alone brings help, and leaves it to a stop's own words otherwise", () => {
    const post = started("parcels");
    const after = (stops: number): ActivityGame => ({ id: "parcels", state: { ...post.state, stops, played: PARCELS.leadTime } });
    expect(say({ game: "parcels", event: { type: "glow" } }, after(0))).toEqual({ line: "Look for the glowing house!", tone: "help" });
    expect(say({ game: "parcels", event: { type: "glow" } }, after(PARCELS.glowAfter - 1))).toEqual({ line: "Look for the glowing house!", tone: "help" });
    expect(say({ game: "parcels", event: { type: "glow" } }, after(PARCELS.glowAfter))).toBeNull();
    expect(say({ game: "parcels", event: { type: "lead" } }, after(PARCELS.leadAfter - 1))).toEqual({ line: "An arrow shows the way now!", tone: "help" });
    expect(say({ game: "parcels", event: { type: "lead" } }, after(PARCELS.leadAfter))).toBeNull();
  });

  it("cheers the last parcel", () => {
    expect(say({ game: "parcels", event: { type: "finish" } }, started("parcels"))).toEqual({ line: "Every parcel delivered! Hooray!", tone: "cheer" });
  });
});

describe("Daisy at Park It!", () => {
  it("asks each sum as it is written, and where to park for it", () => {
    const park = started("parking");
    for (const sum of SUMS) {
      expect(say({ game: "parking", event: { type: "ask", sum, shown: sum.choices, first: true } }, park), sum.text).toEqual({
        line: `What is ${sum.text}? Park in that bay!`,
        say: `What is ${sum.say}? Park in that bay!`,
        tone: "call",
      });
    }
  });

  it("says the answer when Milo parks in its bay, and praises a neat job", () => {
    const park = started("parking");
    const parked = (neat: boolean) => say({ game: "parking", event: { type: "parked", bay: 2, answer: 47, neat, right: 1, need: PARKING.need } }, park);
    expect(parked(true)).toEqual({ line: "Yes, 47! Neatly parked!", tone: "good" });
    expect(parked(false)).toEqual({ line: "Yes, 47! That's the bay!", tone: "good" });
  });

  it("meets another bay with the number on its sign, and whether to look for a bigger one or a smaller", () => {
    const park = started("parking");
    const { answer } = park.state.sum;
    const slip = (chosen: number, state = park.state) => say({ game: "parking", event: { type: "slip", bay: 0, chosen, slips: 1 } }, { id: "parking", state });
    expect(slip(answer + 10)).toEqual({ line: `That bay is ${answer + 10}. Try a smaller one!`, tone: "oops" });
    expect(slip(answer - 1)).toEqual({ line: `That bay is ${answer - 1}. Try a bigger one!`, tone: "oops" });
    // Once the right bay is lit, by the stops or by the clock, it is pointed to instead.
    expect(slip(answer + 1, { ...park.state, slips: PARKING.glowAfter })?.line).toBe(`That bay is ${answer + 1}. Find the glowing bay!`);
    expect(slip(answer + 1, { ...park.state, slips: 1, played: PARKING.glowTime })?.line).toBe(`That bay is ${answer + 1}. Find the glowing bay!`);
  });

  it("speaks up when a long while alone lights the bay, and leaves it to a stop's own words otherwise", () => {
    const park = started("parking");
    const after = (slips: number): ActivityGame => ({ id: "parking", state: { ...park.state, slips, played: PARKING.glowTime } });
    expect(say({ game: "parking", event: { type: "glow" } }, after(0))).toEqual({ line: "Look for the glowing bay!", tone: "help" });
    expect(say({ game: "parking", event: { type: "glow" } }, after(PARKING.glowAfter - 1))).toEqual({ line: "Look for the glowing bay!", tone: "help" });
    expect(say({ game: "parking", event: { type: "glow" } }, after(PARKING.glowAfter))).toBeNull();
  });

  it("cheers the last sum", () => {
    expect(say({ game: "parking", event: { type: "finish" } }, started("parking"))).toEqual({ line: "Parked every time! Hooray!", tone: "cheer" });
  });
});

describe("Arlo at Kart Skittles", () => {
  /** A game with `part` of its skittles given and the rest asked for. */
  function asking(round: number, part: number): Extract<ActivityGame, { id: "skittles" }> {
    const game = started("skittles", round);
    const sum = bondSum(game.state.pins.length, part, createRng(2), SKITTLES.choices);
    return { id: "skittles", state: { ...game.state, phase: "ask", sum } };
  }

  it("says how many skittles are stood up, and when they are stood nearer for a child who keeps missing", () => {
    const ten = started("skittles", 1);
    const twenty = started("skittles", 3);
    expect(ten.state.pins).toHaveLength(10);
    expect(twenty.state.pins).toHaveLength(20);
    const set = (game: Extract<ActivityGame, { id: "skittles" }>, frame: number, eased = false) =>
      say({ game: "skittles", event: { type: "set", frame, pins: game.state.pins, eased } }, game);
    expect(set(ten, 1)).toEqual({ line: "Ten skittles! Knock them down!", tone: "go" });
    expect(set(twenty, 1)).toEqual({ line: "Twenty skittles! Knock them down!", tone: "go" });
    expect(set(ten, 2)).toEqual({ line: "Ten new skittles! Off you go!", tone: "go" });
    expect(set(twenty, 3)).toEqual({ line: "Twenty new skittles! Off you go!", tone: "go" });
    expect(set(ten, 1, true)).toEqual({ line: "Here they are, right in the middle!", tone: "help" });
  });

  it("gives one number and asks for the other: how many are left, or how many fell", () => {
    const left = asking(1, 6);
    expect(say({ game: "skittles", event: { type: "ask", sum: left.state.sum!, about: "left" } }, left)).toEqual({ line: "Six fell. How many are left?", tone: "call" });
    const fell = asking(2, 4);
    expect(say({ game: "skittles", event: { type: "ask", sum: fell.state.sum!, about: "fell" } }, fell)).toEqual({ line: "Four are left. How many fell?", tone: "call" });
    const big = asking(3, 13);
    expect(say({ game: "skittles", event: { type: "ask", sum: big.state.sum!, about: "left" } }, big)?.line).toBe("Thirteen fell. How many are left?");
    // One skittle is one that is left, not one that are.
    const one = asking(2, 1);
    expect(say({ game: "skittles", event: { type: "ask", sum: one.state.sum!, about: "fell" } }, one)?.line).toBe("One is left. How many fell?");
    expect(say({ game: "skittles", event: { type: "ask", sum: one.state.sum!, about: "left" } }, one)?.line).toBe("One fell. How many are left?");
    // With every skittle down there are none left to tell of, and nothing for an answer.
    const all = asking(2, 0);
    expect(say({ game: "skittles", event: { type: "ask", sum: all.state.sum!, about: "fell" } }, all)?.line).toBe("None are left. How many fell?");
    const strike = asking(1, 10);
    expect(say({ game: "skittles", event: { type: "ask", sum: strike.state.sum!, about: "left" } }, strike)?.line).toBe("Ten fell. How many are left?");
    expect(say({ game: "skittles", event: { type: "right", answer: 0, right: 1, need: SKITTLES.need } }, strike)?.line).toBe("Ten and zero make ten!");
  });

  it("says the whole number bond when the answer is right", () => {
    const ten = asking(1, 6);
    expect(say({ game: "skittles", event: { type: "right", answer: 4, right: 1, need: SKITTLES.need } }, ten)).toEqual({ line: "Six and four make ten!", tone: "good" });
    const twenty = asking(3, 13);
    expect(say({ game: "skittles", event: { type: "right", answer: 7, right: 1, need: SKITTLES.need } }, twenty)).toEqual({
      line: "Thirteen and seven make twenty!",
      tone: "good",
    });
  });

  it("says whether to look for a bigger number or a smaller after another answer, and points to the glowing one once it is lit", () => {
    const game = asking(1, 6);
    // Standing about before the skittles it is Go that is lit.
    const { state: before } = started("skittles", 1);
    expect(say({ game: "skittles", event: { type: "glow" } }, { id: "skittles", state: { ...before, still: SKITTLES.glowTime } })).toEqual({ line: "Hold Go to drive!", tone: "help" });
    const slip = (chosen: number, state = game.state) => say({ game: "skittles", event: { type: "slip", chosen, slips: 1 } }, { id: "skittles", state });
    expect(slip(5)).toEqual({ line: "Try a smaller one!", tone: "oops" });
    expect(slip(3)).toEqual({ line: "Try a bigger one!", tone: "oops" });
    expect(slip(5, { ...game.state, slips: SKITTLES.glowAfter })).toEqual({ line: "Look for the glowing number!", tone: "oops" });
    expect(slip(5, { ...game.state, slips: 1, played: SKITTLES.glowTime })).toEqual({ line: "Look for the glowing number!", tone: "oops" });
  });

  it("speaks up when a long while alone lights the answer, and leaves it to a slip's own words otherwise", () => {
    const game = asking(1, 6);
    const after = (slips: number): ActivityGame => ({ id: "skittles", state: { ...game.state, slips, played: SKITTLES.glowTime } });
    expect(say({ game: "skittles", event: { type: "glow" } }, after(0))).toEqual({ line: "Look for the glowing number!", tone: "help" });
    expect(say({ game: "skittles", event: { type: "glow" } }, after(SKITTLES.glowAfter - 1))).toEqual({ line: "Look for the glowing number!", tone: "help" });
    expect(say({ game: "skittles", event: { type: "glow" } }, after(SKITTLES.glowAfter))).toBeNull();
  });

  it("is kind about a go that touched nothing, and sends the kart at the ones still standing", () => {
    const game = started("skittles");
    expect(say({ game: "skittles", event: { type: "miss", misses: 1 } }, game)).toEqual({ line: "All still standing! Try once more!", tone: "oops" });
    expect(say({ game: "skittles", event: { type: "back", go: 2 } }, game)).toEqual({ line: "Now for the ones still standing!", tone: "go" });
    // Back for a first go there is a set newly stood up, or a miss, and each has words of its own.
    expect(say({ game: "skittles", event: { type: "back", go: 1 } }, game)).toBeNull();
  });

  it("counts what a second go knocked down, and cheers them all", () => {
    const game = started("skittles");
    const spare = (fell: number, left: number) => say({ game: "skittles", event: { type: "spare", fell, left } }, game);
    expect(spare(3, 2)).toEqual({ line: "Three more down!", tone: "good" });
    expect(spare(1, 4)).toEqual({ line: "One more down!", tone: "good" });
    expect(spare(4, 0)).toEqual({ line: "Every skittle down! Hooray!", tone: "good" });
    expect(spare(0, 4)).toEqual({ line: "Good try! On we go!", tone: "good" });
  });

  it("cheers the last frame", () => {
    expect(say({ game: "skittles", event: { type: "finish" } }, started("skittles"))).toEqual({ line: "What bowling! Hooray!", tone: "cheer" });
  });
});

/** Every event of a driving game that a friend might say something about, each with a game it could have come from. */
function everyDrivingEvent(): [ActivityEvent, ActivityGame][] {
  const pairs: [ActivityEvent, ActivityGame][] = [];
  const bump = { type: "kart", event: { type: "bump", x: 0, z: 0, speed: 3 } } as const;

  const cup = started("laps", 2);
  for (const event of [
    { type: "gather" },
    { type: "ready" },
    { type: "steady" },
    { type: "go" },
    { type: "mark", mark: 1 },
    { type: "lap", lap: 1, last: false },
    { type: "lap", lap: 3, last: true },
    { type: "missed", mark: 2 },
    { type: "wrongWay" },
    { type: "help", how: "go" },
    { type: "help", how: "back" },
    { type: "help", how: "arrows" },
    { type: "place", place: 1, was: 2, passed: "skip" },
    { type: "place", place: 2, was: 4, passed: null },
    { type: "place", place: 3, was: 4, passed: "pepper" },
    { type: "place", place: 4, was: 3, passed: null },
    { type: "nudge", racer: "skip", x: 0, z: 0, speed: 2 },
    bump,
    { type: "home", racer: "monty", placing: 1 },
    { type: "finish", placing: 1 },
    { type: "finish", placing: 2 },
    { type: "finish", placing: 3 },
    { type: "finish", placing: 4 },
    { type: "done", placing: 4, passed: true },
  ] as const)
    pairs.push([{ game: "laps", event }, cup]);

  for (const round of [1, 2, 3]) {
    const gates = started("gates", round);
    const lit: ActivityGame = { id: "gates", state: { ...gates.state, slips: GATES.glowAfter } };
    const { answer } = gates.state.sum;
    for (const sum of SUMS) pairs.push([{ game: "gates", event: { type: "ask", sum, first: true } }, gates]);
    pairs.push([{ game: "gates", event: { type: "right", row: 0, gate: 0, answer: 100, right: 1, need: GATES.need } }, gates]);
    pairs.push([{ game: "gates", event: { type: "slip", row: 0, gate: 0, chosen: answer + 10 } }, gates]);
    pairs.push([{ game: "gates", event: { type: "slip", row: 0, gate: 0, chosen: Math.max(0, answer - 2) } }, gates]);
    pairs.push([{ game: "gates", event: { type: "slip", row: 0, gate: 0, chosen: 110 } }, lit]);
    pairs.push([{ game: "gates", event: { type: "glow" } }, lit]);
    pairs.push([{ game: "gates", event: { type: "glow" } }, gates]);
    pairs.push([{ game: "gates", event: { type: "missed", row: 0 } }, gates]);
    pairs.push([{ game: "gates", event: bump }, gates]);
    pairs.push([{ game: "gates", event: { type: "finish" } }, gates]);
    pairs.push([{ game: "gates", event: { type: "done", passed: true } }, gates]);
  }

  for (const round of [1, 2, 3]) {
    const jump = started("jumps", round);
    const by = JUMP.by[round - 1];
    pairs.push([{ game: "jumps", event: { type: "ask", pad: 9, label: 10 * by, by, first: true } }, jump]);
    pairs.push([{ game: "jumps", event: { type: "line", line: 3 } }, jump]);
    pairs.push([{ game: "jumps", event: { type: "go", line: 3 } }, jump]);
    pairs.push([{ game: "jumps", event: { type: "takeoff", line: 3, speed: 9 } }, jump]);
    pairs.push([{ game: "jumps", event: { type: "land", pad: 3 } }, jump]);
    pairs.push([{ game: "jumps", event: { type: "right", pad: 9, label: 10 * by, right: 1, need: JUMP.need } }, jump]);
    for (const misses of [1, JUMP.glowAfter, JUMP.leadAfter]) {
      pairs.push([{ game: "jumps", event: { type: "miss", pad: 9, label: 10 * by, target: 8, short: false, misses } }, jump]);
      pairs.push([{ game: "jumps", event: { type: "miss", pad: 8, label: 9 * by, target: 9, short: true, misses } }, jump]);
    }
    pairs.push([{ game: "jumps", event: { type: "show" } }, jump]);
    pairs.push([{ game: "jumps", event: { type: "glow" } }, jump]);
    pairs.push([{ game: "jumps", event: { type: "glow" } }, { id: "jumps", state: { ...jump.state, misses: JUMP.glowAfter } }]);
    pairs.push([{ game: "jumps", event: { type: "back", line: 3, led: true } }, jump]);
    pairs.push([{ game: "jumps", event: { type: "back", line: 3, led: false } }, jump]);
    pairs.push([{ game: "jumps", event: { type: "finish" } }, jump]);
    pairs.push([{ game: "jumps", event: { type: "done", passed: true } }, jump]);
  }

  const post = started("parcels", 3);
  const helped = (stops: number, carried: number): ActivityGame => ({ id: "parcels", state: { ...post.state, stops, played: carried } });
  for (const house of COMPASS) {
    pairs.push([{ game: "parcels", event: { type: "ask", clue: { house, turn: null }, parcel: 1, first: true } }, post]);
    pairs.push([{ game: "parcels", event: { type: "ask", clue: { house, turn: null }, parcel: 2, first: false } }, post]);
    for (const quarters of [1, 2, 3] as const) {
      for (const clockwise of [true, false])
        pairs.push([{ game: "parcels", event: { type: "ask", clue: { house: "north", turn: { from: house, quarters, clockwise } }, parcel: 2, first: false } }, post]);
    }
    pairs.push([{ game: "parcels", event: { type: "delivered", house, right: 1, need: PARCELS.need } }, post]);
    for (const stops of [1, PARCELS.glowAfter, PARCELS.leadAfter]) pairs.push([{ game: "parcels", event: { type: "other", house, stops } }, helped(stops, 0)]);
  }
  pairs.push([{ game: "parcels", event: { type: "glow" } }, helped(0, PARCELS.glowTime)]);
  pairs.push([{ game: "parcels", event: { type: "glow" } }, helped(PARCELS.glowAfter, 0)]);
  pairs.push([{ game: "parcels", event: { type: "lead" } }, helped(0, PARCELS.leadTime)]);
  pairs.push([{ game: "parcels", event: { type: "lead" } }, helped(PARCELS.leadAfter, 0)]);
  pairs.push([{ game: "parcels", event: bump }, post]);
  pairs.push([{ game: "parcels", event: { type: "finish" } }, post]);
  pairs.push([{ game: "parcels", event: { type: "done", passed: true } }, post]);

  for (const round of [1, 2, 3]) {
    const park = started("parking", round);
    const lit = (slips: number, carried: number): ActivityGame => ({ id: "parking", state: { ...park.state, slips, played: carried } });
    const { answer } = park.state.sum;
    for (const sum of SUMS) pairs.push([{ game: "parking", event: { type: "ask", sum, shown: sum.choices, first: true } }, park]);
    for (const neat of [true, false]) pairs.push([{ game: "parking", event: { type: "parked", bay: 0, answer: 100, neat, right: 1, need: PARKING.need } }, park]);
    pairs.push([{ game: "parking", event: { type: "slip", bay: 0, chosen: answer + 10, slips: 1 } }, park]);
    pairs.push([{ game: "parking", event: { type: "slip", bay: 0, chosen: Math.max(0, answer - 10), slips: 1 } }, park]);
    pairs.push([{ game: "parking", event: { type: "slip", bay: 0, chosen: 110, slips: PARKING.glowAfter } }, lit(PARKING.glowAfter, 0)]);
    pairs.push([{ game: "parking", event: { type: "glow" } }, lit(0, PARKING.glowTime)]);
    pairs.push([{ game: "parking", event: { type: "glow" } }, lit(PARKING.glowAfter, 0)]);
    pairs.push([{ game: "parking", event: bump }, park]);
    pairs.push([{ game: "parking", event: { type: "finish" } }, park]);
    pairs.push([{ game: "parking", event: { type: "done", passed: true } }, park]);
  }

  for (const round of [1, 2, 3]) {
    const game = started("skittles", round);
    const whole = game.state.pins.length;
    const about = SKITTLES.rounds[round - 1].about;
    for (const part of [0, 1, 7, whole - 1, whole]) {
      const sum = bondSum(whole, part, createRng(2), SKITTLES.choices);
      const asked = (slips: number, carried: number): ActivityGame => ({ id: "skittles", state: { ...game.state, phase: "ask", sum, slips, played: carried } });
      pairs.push([{ game: "skittles", event: { type: "count", fell: part, left: whole - part } }, asked(0, 0)]);
      pairs.push([{ game: "skittles", event: { type: "ask", sum, about } }, asked(0, 0)]);
      pairs.push([{ game: "skittles", event: { type: "right", answer: sum.answer, right: 1, need: SKITTLES.need } }, asked(0, 0)]);
      pairs.push([{ game: "skittles", event: { type: "slip", chosen: sum.answer + 1, slips: 1 } }, asked(1, 0)]);
      pairs.push([{ game: "skittles", event: { type: "slip", chosen: sum.answer - 1, slips: SKITTLES.glowAfter } }, asked(SKITTLES.glowAfter, 0)]);
      pairs.push([{ game: "skittles", event: { type: "glow" } }, asked(0, SKITTLES.glowTime)]);
      pairs.push([{ game: "skittles", event: { type: "glow" } }, asked(SKITTLES.glowAfter, 0)]);
      pairs.push([{ game: "skittles", event: { type: "spare", fell: part, left: whole - part } }, game]);
    }
    for (const frame of [1, 2, 3]) {
      for (const eased of [false, true]) pairs.push([{ game: "skittles", event: { type: "set", frame, pins: game.state.pins, eased } }, game]);
    }
    for (const go of [1, 2] as const) pairs.push([{ game: "skittles", event: { type: "back", go } }, game]);
    pairs.push([{ game: "skittles", event: { type: "fall", pin: 0, yaw: 0 } }, game]);
    pairs.push([{ game: "skittles", event: { type: "miss", misses: 1 } }, game]);
    pairs.push([{ game: "skittles", event: { type: "spare", fell: 0, left: whole } }, game]);
    pairs.push([{ game: "skittles", event: { type: "spare", fell: whole, left: 0 } }, game]);
    pairs.push([{ game: "skittles", event: bump }, game]);
    pairs.push([{ game: "skittles", event: { type: "finish" } }, game]);
    pairs.push([{ game: "skittles", event: { type: "done", passed: true } }, game]);
  }
  return pairs;
}

describe("the words of a driving game", () => {
  it("says nothing for the things that only make a sound, or that other words have already told of", () => {
    const quiet = new Set<string>();
    const spoken = new Set<string>();
    for (const [event, game] of everyDrivingEvent()) (activityWords(event, game) === null ? quiet : spoken).add(`${event.game} ${event.event.type}`);
    // Never said at all.
    expect([...quiet].filter((kind) => !spoken.has(kind)).sort()).toEqual([
      "gates done",
      "gates kart",
      "jumps done",
      "jumps land",
      "jumps line",
      "jumps show",
      "jumps takeoff",
      "laps done",
      "laps home",
      "laps kart",
      "laps mark",
      "laps nudge",
      "parcels done",
      "parcels kart",
      "parking done",
      "parking kart",
      "skittles count",
      "skittles done",
      "skittles fall",
      "skittles kart",
    ]);
    // Said at some times and not at others.
    expect([...quiet].filter((kind) => spoken.has(kind)).sort()).toEqual(["gates glow", "jumps back", "jumps glow", "laps place", "parcels glow", "parcels lead", "parking glow", "skittles back", "skittles glow"]);
  });

  it("keeps every line short and kind, starting with a capital", () => {
    for (const [event, game] of everyDrivingEvent()) {
      const words = activityWords(event, game);
      if (!words) continue;
      const label = `${event.game} ${event.event.type}: ${words.line}`;
      // A question has a card of its own to be written on; everything else shares one line of the screen.
      expect(words.line.length, label).toBeLessThanOrEqual(words.tone === "call" ? 64 : 40);
      for (const line of [words.line, words.say ?? words.line]) {
        // But for a place in the Cup, told as it stands on the plate: "26th!".
        expect(line, label).toMatch(event.game === "laps" && event.event.type === "finish" ? /^([A-Z]|\d+(st|nd|rd|th)! )/ : /^[A-Z]/);
        expect(line, label).toMatch(/[!?.…]$/);
        expect(line, label).not.toMatch(/\b(wrong|fail|failed|lose|lost|bad|no|not|missed|mistake|last place)\b/i);
        expect(line, label).not.toMatch(/undefined|NaN|null/);
      }
    }
  });

  it("asks every question as a call, cheers every finish, and holds out help as help", () => {
    for (const [event, game] of everyDrivingEvent()) {
      const words = activityWords(event, game);
      if (!words) continue;
      const label = `${event.game} ${event.event.type}: ${words.line}`;
      const { type } = event.event;
      if (type === "ask") expect(words.tone, label).toBe("call");
      else expect(words.tone, label).not.toBe("call");
      if (type === "finish") expect(words.tone, label).toBe("cheer");
      if (type === "glow" || type === "lead" || type === "help") expect(words.tone, label).toBe("help");
      if (type === "slip" || type === "miss" || type === "other" || type === "missed" || type === "wrongWay") expect(words.tone, label).toBe("oops");
    }
  });

  it("reads a sum out in words wherever it is written in signs, and otherwise says just what is written", () => {
    for (const [event, game] of everyDrivingEvent()) {
      const words = activityWords(event, game);
      if (!words) continue;
      const label = `${event.game} ${event.event.type}: ${words.line}`;
      if (/[+−×=]/.test(words.line)) {
        expect(words.say, label).toBeDefined();
        expect(words.say, label).not.toMatch(/[+−×=]/);
      } else if (words.say !== undefined) {
        expect(words.say, label).toBe(words.line);
      }
    }
  });

  it("says nothing of an event that did not come from the game being played", () => {
    const games = (["laps", "gates", "jumps", "parcels", "parking", "skittles"] as const).map((id) => started(id));
    for (const [event, game] of everyDrivingEvent()) {
      if (activityWords(event, game) === null) continue;
      for (const other of games) {
        if (other.id !== event.game) expect(activityWords(event, other), `${event.game} ${event.event.type} in ${other.id}`).toBeNull();
      }
    }
  });

  it("has words for every kind of sum written in signs", () => {
    const signed = SUMS.filter((sum) => /[+−×]/.test(sum.text));
    expect(signed.length).toBeGreaterThanOrEqual(3);
    for (const sum of signed) expect(sum.say).not.toMatch(/[+−×]/);
  });
});

// ---------------------------------------------------------------------------
// Builder's Town
// ---------------------------------------------------------------------------

/** An event a town game gave, with the game just after it: what a friend's words are chosen from. */
type Heard = [ActivityEvent, ActivityGame];

/** How a scripted child plays a round: carefully, muddling on purpose to hear every kind of help, or waiting quietly for the help to light up by itself. */
type Mood = "careful" | "muddled" | "quiet";

/** A scripted child: after each tick, what it does to the game, if anything. */
type Child = (game: ActivityGame) => ActivityStep | null;

const TOWN_TICK = 1 / 30;
const STILL: ActivityInput = { steer: 0, throttle: 0, brake: 0, milo: FAR };
const GO: ActivityInput = { steer: 0, throttle: 1, brake: 0, milo: FAR };

/** The first seed waits for the help, the even ones muddle, and the rest play carefully. */
const moodOf = (seed: number): Mood => (seed === 1 ? "quiet" : seed % 2 === 0 ? "muddled" : "careful");

/** A town game's round played from its start to its end, with every event it gave and the game just after each. */
function playTown(start: ActivityGame, child: Child, input: (game: ActivityGame) => ActivityInput): Heard[] {
  const heard: Heard[] = [];
  let game = start;
  for (let t = TOWN_TICK; t < 400; t += TOWN_TICK) {
    const ticked = tickActivity(game, t, input(game));
    game = ticked.game;
    for (const event of ticked.events) heard.push([event, game]);
    if (activityOutcome(game) !== null) return heard;
    const acted = child(game);
    if (!acted) continue;
    game = acted.game;
    for (const event of acted.events) heard.push([event, game]);
  }
  throw new Error(`${start.id} was never finished`);
}

type Spot = { x: number; z: number; yaw: number };

/** Where the digger stands to reach a place: half a metre inside its arm's reach, on the side it starts from, facing it. */
function reaching(place: { x: number; z: number; reach: number }): Spot {
  const { start } = TOWN_DIG;
  const k = (place.reach - 0.5) / Math.hypot(start.x - place.x, start.z - place.z);
  return { x: place.x + (start.x - place.x) * k, z: place.z + (start.z - place.z) * k, yaw: Math.atan2(place.x - start.x, place.z - start.z) };
}

const PILE_SIDE = reaching(TOWN_DIG.pile);
const TRUCK_SIDE = reaching(TOWN_DIG.truck);

/**
 * Fills the trucks, the digger set down at the pile or the truck for each
 * scoop. Muddling, it first scoops away from both, then at the truck with the
 * bucket empty, and once the bucket is full, at the pile, then away again.
 */
function digger(mood: Mood): Child {
  const muddles: { at: Spot; full: boolean }[] =
    mood === "muddled"
      ? [
          { at: TOWN_DIG.start, full: false },
          { at: TRUCK_SIDE, full: false },
          { at: PILE_SIDE, full: false },
          { at: PILE_SIDE, full: true },
          { at: TOWN_DIG.start, full: true },
        ]
      : [];
  let waited = mood !== "quiet";
  return (game) => {
    if (game.id !== "digging") return null;
    const s = game.state;
    if (s.phase !== "dig" || s.bucket === "scooping" || s.bucket === "tipping" || s.truck.leaving !== null) return null;
    if (!waited) {
      if (!s.lit) return null;
      waited = true;
    }
    const full = s.bucket === "full";
    let at = full ? TRUCK_SIDE : PILE_SIDE;
    if (muddles.length > 0 && muddles[0].full === full) at = muddles.splice(0, 1)[0].at;
    return pressActivity({ id: "digging", state: { ...s, kart: parkedKart(at, TOWN_DIG.world) } }, "scoop");
  };
}

const sameBlock = (a: Block, b: Block) => a.shape === b.shape && a.colour === b.colour;

/**
 * Where a muddling crane driver lowers the hook next, stage by stage: on the
 * pad with nothing held; twice, a block the picture does not want next, onto
 * the first tower still going up; the right block over a yard spot with a
 * block on it; then, once a block is placed, over its empty spot; and once a
 * tower is built, over it with a block held. Null leaves it to play carefully.
 */
function craneMuddle(s: StackState, stage: number): number | null {
  const held = s.hook.holding;
  const pad = (place: number) => s.yard.length + place;
  const open = s.plan.findIndex((tower, place) => s.pad[place].length < tower.length);
  const next = nextNeeded(s);
  if (open < 0 || !next) return null;
  const wanted = s.plan[open][s.pad[open].length];
  const found = (spot: number) => (spot < 0 ? null : spot);
  switch (stage) {
    case 0:
      return held === null ? pad(0) : null;
    case 1:
    case 3:
      return held === null ? found(s.yard.findIndex((block) => block !== null && !sameBlock(block, wanted))) : null;
    case 2:
    case 4:
      return held !== null ? pad(open) : null;
    case 5:
      return held === null ? next.from : null;
    case 6:
      return held !== null ? found(s.yard.findIndex((block) => block !== null)) : null;
    case 7:
      return held !== null ? pad(next.place) : null;
    case 8:
      return held === null && s.right > 0 ? found(s.yard.indexOf(null)) : null;
    case 9: {
      const built = s.plan.findIndex((tower, place) => s.pad[place].length === tower.length);
      return held !== null && built >= 0 ? pad(built) : null;
    }
    default:
      return null;
  }
}

/** Builds the picture block by block, swinging the hook a stop at a time and lowering it where the next block waits or goes. */
function crane(mood: Mood): Child {
  let stage = mood === "muddled" ? 0 : 10;
  let waited = mood !== "quiet";
  return (game) => {
    if (game.id !== "stacking") return null;
    const s = game.state;
    if (s.phase !== "build" || s.played < s.hook.busy || s.right >= s.need) return null;
    if (!waited) {
      if (!s.lit) return null;
      waited = true;
    }
    const next = nextNeeded(s);
    if (!next) return null;
    const muddle = craneMuddle(s, stage);
    const goal = muddle ?? (s.hook.holding === null ? (next.from ?? 0) : s.yard.length + next.place);
    if (s.hook.stop !== goal) return pressActivity(game, s.hook.stop < goal ? "right" : "left");
    if (muddle !== null) stage++;
    return pressActivity(game, "down");
  };
}

/** Go held all the way up the new road; or, waiting for the help, not until the way is shown: standing till then, not backing away across the town. */
const upTheRoad = (mood: Mood) => (game: ActivityGame): ActivityInput =>
  mood === "quiet" && game.id === "bridging" && game.state.phase === "drive" && !game.state.lit ? { ...STILL, brake: game.state.kart.speed > 0.5 ? 1 : 0 } : GO;

/** Is driven up the road, and taps the plank that fits; muddling, it first taps two that do not, on each ditch's last plank. */
function bridger(mood: Mood): Child {
  let waited = mood !== "quiet";
  return (game) => {
    if (game.id !== "bridging") return null;
    const s = game.state;
    if (s.phase !== "choose") return null;
    if (!waited) {
      if (!s.lit) return null;
      waited = true;
    }
    const ditch = s.ditches[s.at];
    const gap = ditch.width - ditch.laid.reduce((sum, length) => sum + length, 0);
    const last = ditch.laid.length >= BRIDGING.rounds[s.round - 1].planks - 1;
    const misfits = s.choices.filter((length) => length !== gap && !s.tried.includes(length)).sort((a, b) => a - b);
    const plank = !last ? s.choices[0] : mood === "muddled" && s.slips < 2 && misfits.length > 0 ? misfits[0] : gap;
    return answerActivity(game, plank);
  };
}

/**
 * Brings each load level a brick at a time. Muddling, it presses Take one off
 * with the truck empty, once a round; one brick the wrong way, once a load;
 * and, once a round, at a load lighter than the bricks already in the truck,
 * adds bricks up to a full truck and one more.
 */
function weigher(mood: Mood): Child {
  let waited = mood !== "quiet";
  let emptied = mood !== "muddled";
  let filled = mood !== "muddled";
  let filling = false;
  let wrongFor = -1;
  return (game) => {
    if (game.id !== "weighing") return null;
    const s = game.state;
    if (s.phase !== "load" || s.played < s.busy) return null;
    if (!waited) {
      if (!s.lit) return null;
      waited = true;
    }
    if (!emptied && s.bricks === 0) {
      emptied = true;
      return pressActivity(game, "down");
    }
    if (!filled && (filling || (s.presses === 0 && s.bricks > s.weight))) {
      filling = s.bricks < WEIGHING.most;
      filled = !filling;
      return pressActivity(game, "up");
    }
    const toward = s.bricks < s.weight ? "up" : "down";
    if (mood === "muddled" && wrongFor !== s.asked.length && s.bricks > 0 && s.bricks < WEIGHING.most) {
      wrongFor = s.asked.length;
      return pressActivity(game, toward === "up" ? "down" : "up");
    }
    return pressActivity(game, toward);
  };
}

/**
 * Sets the ramp to the cart's notch and lets go. Muddling, it first presses
 * Lower at the bottom notch and Higher at the top, then rolls from a notch
 * beside the cart's: three times at the round's first cart, once at the rest.
 * Waiting quietly, it sets the ramp right and waits for Let go to light up.
 */
function roller(mood: Mood): Child {
  let waited = mood !== "quiet";
  let bottomed = mood !== "muddled";
  let topped = mood !== "muddled";
  return (game) => {
    if (game.id !== "rolling") return null;
    const s = game.state;
    if (s.phase !== "set") return null;
    const top = ROLLING.rounds[s.round - 1].notches;
    if (!waited) {
      if (s.notch !== s.target) return pressActivity(game, s.notch < s.target ? "up" : "down");
      if (!s.lit) return null;
      waited = true;
    }
    if (!bottomed) {
      bottomed = true;
      return pressActivity(game, "down");
    }
    if (!topped) {
      topped = s.notch === top;
      return pressActivity(game, "up");
    }
    let aim = s.target;
    if (mood === "muddled" && s.misses < (s.asked.length === 1 ? 3 : 1)) {
      const side = (s.misses + s.round) % 2 === 0 ? 1 : -1;
      aim = s.target + side >= 1 && s.target + side <= top ? s.target + side : s.target - side;
    }
    if (s.notch !== aim) return pressActivity(game, s.notch < aim ? "up" : "down");
    return pressActivity(game, "go");
  };
}

/** The side of a cell that faces the cell beside it. */
function facingSide(board: PipeBoard, cell: number, next: number): Side4 {
  if (next === cell - board.across) return 0;
  if (next === cell + 1) return 1;
  return next === cell + board.across ? 2 : 3;
}

/** The first pipe along the way the yard was laid that does not carry the water on. */
function firstWrongPipe(board: PipeBoard): number | undefined {
  return board.path.find((cell, i) => {
    const into = i === 0 ? board.from.side : facingSide(board, cell, board.path[i - 1]);
    const out = i === board.path.length - 1 ? board.to.side : facingSide(board, cell, board.path[i + 1]);
    const open = openings(board.tiles[cell]);
    return !open.includes(into) || !open.includes(out);
  });
}

/** Turns the first pipe along the way that does not carry the water on: tapping it, or, muddling, walking the arrows to it and pressing Go. */
function piper(mood: Mood): Child {
  let waited = mood !== "quiet";
  return (game) => {
    if (game.id !== "piping") return null;
    const s = game.state;
    if (s.phase !== "turn" || s.played < s.busy) return null;
    if (!waited) {
      if (!s.lit) return null;
      waited = true;
    }
    const cell = firstWrongPipe(s.board);
    if (cell === undefined) return null;
    if (mood !== "muddled") return tapActivity(game, cell);
    if (s.cursor === cell) return pressActivity(game, "go");
    const { across } = s.board;
    if (s.cursor % across !== cell % across) return pressActivity(game, s.cursor % across < cell % across ? "right" : "left");
    return pressActivity(game, s.cursor < cell ? "down" : "up");
  };
}

const TOWN_CHILDREN: Record<BuildingGameId, (mood: Mood) => Child> = {
  digging: digger,
  stacking: crane,
  bridging: bridger,
  weighing: weigher,
  rolling: roller,
  piping: piper,
};

let townHeard: Heard[] | null = null;

/** Every town game played through every round by a child of every mood, ten seeds each: every event heard, with the game just after it. Played once, when first asked for. */
function everyTownEvent(): Heard[] {
  if (townHeard) return townHeard;
  const heard: Heard[] = [];
  for (const id of BUILDING_GAMES) {
    for (let round = 1; round <= 3; round++) {
      for (let seed = 1; seed <= 10; seed++) {
        heard.push(...playTown(startActivity(id, round, seed, 0), TOWN_CHILDREN[id](moodOf(seed)), id === "bridging" ? upTheRoad(moodOf(seed)) : () => STILL));
      }
    }
  }
  townHeard = heard;
  return heard;
}

/** The way an event's words can turn: why a nudge came, which way the beam tipped, which button lit, how a barrel stopped, how a load looks, whether a truck comes part full, or whether the way is to a ditch or over it. */
function turnOf(event: ActivityEvent): string | null {
  const e: Record<string, unknown> = { ...event.event };
  let detail = e.why ?? e.side ?? e.press ?? e.show;
  if (e.type === "stop") detail = e.hit ? "hit" : e.short ? "short" : "long";
  if (event.game === "digging" && e.type === "ask") detail = e.already ? "part full" : "empty";
  if (e.type === "way") detail = e.over ? "over" : "to";
  return detail === undefined ? null : `${event.game} ${String(e.type)} ${String(detail)}`;
}

/** Each different thing the town's friends say, once, with the kind of event it was said of. */
function townLines(): { kind: string; type: string; words: ActionWords }[] {
  const lines = new Map<string, { kind: string; type: string; words: ActionWords }>();
  for (const [event, game] of everyTownEvent()) {
    const words = activityWords(event, game);
    if (!words) continue;
    const kind = `${event.game} ${event.event.type}`;
    lines.set(`${kind}|${words.tone}|${words.line}|${words.say ?? ""}`, { kind, type: event.event.type, words });
  }
  return [...lines.values()];
}

/** Every number said as a count, from none up to the most a truck holds. */
const COUNTED = ["Zero!", "One!", "Two!", "Three!", "Four!", "Five!", "Six!", "Seven!", "Eight!", "Nine!", "Ten!"];

describe("the words of a town game", () => {
  beforeAll(() => {
    everyTownEvent();
  }, 180_000);

  it("plays every way each town game can go, so that all of its words are heard", () => {
    const kinds = new Set<string>();
    const turns = new Set<string>();
    for (const [event] of everyTownEvent()) {
      if (event.event.type !== "kart") kinds.add(`${event.game} ${event.event.type}`);
      const turn = turnOf(event);
      if (turn) turns.add(turn);
    }
    const games: Record<BuildingGameId, string[]> = {
      digging: ["ask", "scoop", "tip", "full", "nudge", "glow", "finish", "done"],
      stacking: ["ask", "swing", "lift", "placed", "slip", "back", "nudge", "glow", "finish", "done"],
      bridging: ["ask", "measure", "choose", "laid", "slip", "across", "glow", "way", "finish", "done"],
      weighing: ["ask", "add", "take", "tip", "balanced", "nudge", "glow", "finish", "done"],
      rolling: ["ask", "set", "roll", "stop", "hit", "nudge", "glow", "finish", "done"],
      piping: ["ask", "move", "turn", "joined", "glow", "finish", "done"],
    };
    expect([...kinds].sort()).toEqual(BUILDING_GAMES.flatMap((id) => games[id].map((type) => `${id} ${type}`)).sort());
    expect([...turns].sort()).toEqual(
      [
        "digging ask empty",
        "digging ask part full",
        "digging nudge far",
        "digging nudge bucketFull",
        "digging nudge bucketEmpty",
        "bridging way to",
        "bridging way over",
        "stacking nudge empty",
        "stacking nudge finished",
        "stacking nudge taken",
        "weighing ask bricks",
        "weighing ask sack",
        "weighing ask blocks",
        "weighing tip left",
        "weighing tip right",
        "weighing tip level",
        "weighing nudge empty",
        "weighing nudge full",
        "weighing glow up",
        "weighing glow down",
        "rolling nudge top",
        "rolling nudge bottom",
        "rolling glow up",
        "rolling glow down",
        "rolling glow go",
        "rolling stop hit",
        "rolling stop short",
        "rolling stop long",
      ].sort(),
    );
  });

  it("has words for every event of every town game, or says nothing of it on purpose", () => {
    const quiet = new Set<string>();
    const spoken = new Set<string>();
    for (const [event, game] of everyTownEvent()) {
      const kind = `${event.game} ${event.event.type}`;
      (activityWords(event, game) === null ? quiet : spoken).add(kind);
    }
    // Never said at all: what only makes a sound or moves a piece, and what other words have just told of.
    expect([...quiet].filter((kind) => !spoken.has(kind)).sort()).toEqual(
      [
        "bridging done",
        "digging done",
        "digging scoop",
        "piping done",
        "piping move",
        "piping turn",
        "rolling done",
        "rolling set",
        "stacking back",
        "stacking done",
        "stacking lift",
        "stacking swing",
        "weighing add",
        "weighing done",
        "weighing take",
        ...[...quiet].filter((kind) => kind.endsWith(" kart")),
      ].sort(),
    );
    // Said at some times and not at others: a light that a nudge or a slip has just told of, and a barrel that went in.
    expect([...quiet].filter((kind) => spoken.has(kind)).sort()).toEqual(["bridging glow", "digging glow", "rolling stop", "stacking glow"]);
  });

  it("never tells a child they are wrong, in any town game, and keeps every line short", () => {
    const lines = townLines();
    expect(lines.length).toBeGreaterThan(100);
    for (const { kind, words } of lines) {
      const label = `${kind}: ${words.line}`;
      expect(words.line.length, label).toBeLessThanOrEqual(60);
      for (const line of [words.line, words.say ?? words.line]) {
        expect(line, label).toMatch(/^[A-Z]/);
        expect(line, label).toMatch(/[!?.…]$/);
        expect(line, label).not.toMatch(/\b(wrong|fail|failed|lose|lost|bad|no|not|missed|mistake|oops)\b/i);
        expect(line, label).not.toMatch(/undefined|NaN|null/);
      }
    }
  });

  it("asks every question as a call, cheers every finish, and holds out help as help", () => {
    const lines = townLines();
    expect(lines.length).toBeGreaterThan(100);
    for (const { kind, type, words } of lines) {
      const label = `${kind}: ${words.line}`;
      if (type === "ask" || kind === "bridging choose") expect(words.tone, label).toBe("call");
      else expect(words.tone, label).not.toBe("call");
      if (type === "finish") expect(words.tone, label).toBe("cheer");
      if (type === "glow" || type === "way") expect(words.tone, label).toBe("help");
      if (type === "slip" || type === "nudge") expect(words.tone, label).toBe("oops");
      if (words.say !== undefined) expect(words.say.length, label).toBeGreaterThan(words.line.length);
    }
  });

  it("says nothing of an event that did not come from the game being played", () => {
    const others = [...BUILDING_GAMES.map((id) => startActivity(id, 1, 4, 0)), started("laps"), started("racing")];
    const seen = new Set<string>();
    for (const [event, game] of everyTownEvent()) {
      const kind = `${event.game} ${event.event.type}`;
      if (seen.has(kind) || activityWords(event, game) === null) continue;
      seen.add(kind);
      for (const other of others) {
        if (other.id !== event.game) expect(activityWords(event, other), `${kind} in ${other.id}`).toBeNull();
      }
    }
    expect(seen.size).toBeGreaterThan(30);
  });

  it("counts each scoop out loud as it lands in the truck", () => {
    const truck = started("digging");
    expect(activityWords({ game: "digging", event: { type: "tip", load: 4, boxes: 6 } }, truck)).toEqual({ line: "Four!", tone: "count" });
    let countedOn = 0;
    for (const [event, game] of everyTownEvent()) {
      if (event.game !== "digging" || event.event.type !== "tip" || game.id !== "digging") continue;
      expect(activityWords(event, game)?.line).toBe(COUNTED[event.event.load]);
      // In the last round the truck comes part full: the first scoop counts on from the boxes with sand in them already.
      if (game.state.truck.already > 0 && event.event.load === game.state.truck.already + 1) countedOn++;
    }
    expect(countedOn).toBeGreaterThan(0);
  });

  it("asks for a truck's scoops, or for counting on from the boxes already full", () => {
    expect(digAskLine(3, 0)).toBe("Fill this truck with three scoops!");
    expect(digAskLine(1, 0)).toBe("Fill this truck with one scoop!");
    expect(digAskLine(10, 4)).toBe("Four boxes have sand. Count on to ten!");
    expect(digAskLine(10, 1)).toBe("One box has sand. Count on to ten!");
  });

  it("says how many notches short or long a barrel stopped", () => {
    const ramp = started("rolling");
    const stop = (hit: boolean, short: boolean, by: number) => activityWords({ game: "rolling", event: { type: "stop", hit, short, by } }, ramp);
    expect(stop(false, true, 2)).toEqual({ line: "It stopped short. Try two notches higher!", tone: "oops" });
    expect(stop(false, false, 1)).toEqual({ line: "It rolled too far. Try one notch lower!", tone: "oops" });
    // A barrel in the cart is cheered by the words for the hit.
    expect(stop(true, false, 0)).toBeNull();
  });

  it("names what happened and what to try, whenever something does not go in", () => {
    const bridge = started("bridging");
    expect(activityWords({ game: "bridging", event: { type: "slip", chosen: 3, gap: 5, short: true, slips: 1 } }, bridge)?.line).toBe("That plank is a bit short. Try a longer one!");
    expect(activityWords({ game: "bridging", event: { type: "slip", chosen: 7, gap: 5, short: false, slips: 1 } }, bridge)?.line).toBe("That plank is a bit long. Try a shorter one!");
    const scale = started("weighing");
    expect(activityWords({ game: "weighing", event: { type: "tip", side: "left", bricks: 2, weight: 4 } }, scale)?.line).toBe("Two! Your side is lighter, so it went up. Add a brick!");
    expect(activityWords({ game: "weighing", event: { type: "tip", side: "right", bricks: 5, weight: 4 } }, scale)?.line).toBe("Five! Your side is heavier, so it went down. Take one off!");
    const site = started("stacking");
    const wanted = { shape: "drum", colour: "blue" } as const;
    expect(activityWords({ game: "stacking", event: { type: "slip", block: { shape: "cube", colour: "red" }, place: 0, wanted, slips: 1 } }, site)?.line).toBe(
      "The picture has the blue drum there. Let's find it!",
    );
  });

  it("asks which plank fits the gap, with the notches to count once the planks have no numbers", () => {
    expect(plankAskLine(3, true)).toBe("Which plank is 3 steps long?");
    expect(plankAskLine(5, false)).toBe("Which plank is 5 steps long? Count the notches!");
  });

  it("tells of each of Mabel's loads as it looks on her plate", () => {
    expect(weighAskLine("bricks", 1)).toBe("Here is one brick. Make it level!");
    expect(weighAskLine("bricks", 4)).toBe("Here are four bricks. Make it level!");
    expect(weighAskLine("sack", 1)).toBe("How heavy is this sack? Make it level!");
    expect(weighAskLine("blocks", 3)).toBe("Three big blocks! Each weighs two bricks. Make it level!");
  });

  it("asks about another go at each town game in its own words", () => {
    expect(againWords("digging").line).toBe("What digging! Shall we dig again?");
    expect(againWords("stacking").line).toBe("What a tower! Shall we build again?");
    expect(againWords("bridging").line).toBe("What bridges! Shall we cross again?");
    expect(againWords("weighing").line).toBe("Just the same! Shall we weigh again?");
    expect(againWords("rolling").line).toBe("What rolling! Shall we roll again?");
    expect(againWords("piping").line).toBe("What a splash! Shall we play again?");
  });

  it("shows Nell's picture as one tower, as towers, or as the little house", () => {
    const ask = (round: number) => activityWords({ game: "stacking", event: { type: "ask", first: true } }, started("stacking", round))?.line;
    expect(ask(1)).toBe("Build the tower in the picture!");
    expect(ask(2)).toBe("Build the two towers in the picture!");
    expect(ask(3)).toBe("Build the little house in the picture!");
  });

  it("has Hazel measure each gap, and asks for any plank to start a ditch that takes two", () => {
    const narrow = started("bridging");
    const wide = started("bridging", 3);
    const say = (event: Extract<ActivityEvent, { game: "bridging" }>["event"], game: ActivityGame) => activityWords({ game: "bridging", event }, game)?.line;
    expect(say({ type: "measure", ditch: 0, width: 6, gap: 6 }, wide)).toBe("This ditch is 6 steps wide!");
    expect(say({ type: "measure", ditch: 0, width: 6, gap: 4 }, wide)).toBe("That leaves 4 more steps!");
    expect(say({ type: "choose", ditch: 0, gap: 7, choices: [2, 3, 4] }, wide)).toBe("Lay any plank to start the bridge!");
    const halfLaid = { ...wide, state: { ...wide.state, ditches: wide.state.ditches.map((ditch, i) => (i === 0 ? { ...ditch, laid: [3] } : ditch)) } };
    expect(say({ type: "choose", ditch: 0, gap: 4, choices: [3, 4, 5] }, halfLaid)).toBe("Which plank is 4 steps long? Count the notches!");
    expect(say({ type: "choose", ditch: 0, gap: 3, choices: [2, 3, 4] }, narrow)).toBe("Which plank is 3 steps long?");
  });

  it("leads the way to the sand pile with an empty bucket, and to the truck with a full one, by the arrow that is always in sight", () => {
    const truck = started("digging");
    const lit = (bucket: "empty" | "full") => ({ ...truck, state: { ...truck.state, bucket, lit: true } });
    const glow = { game: "digging", event: { type: "glow" } } as const;
    expect(activityWords(glow, lit("empty"))).toEqual({ line: "Follow the arrow to the sand pile!", tone: "help" });
    expect(activityWords(glow, lit("full"))).toEqual({ line: "Follow the arrow to the truck!", tone: "help" });
    expect(activityWords({ game: "digging", event: { type: "nudge", why: "far" } }, truck)?.line).toBe("Drive to the sand pile to scoop!");
    expect(activityWords({ game: "digging", event: { type: "nudge", why: "bucketFull" } }, lit("full"))?.line).toBe("The bucket is full. Follow the arrow to the truck!");
    expect(activityWords({ game: "digging", event: { type: "nudge", why: "bucketEmpty" } }, lit("empty"))?.line).toBe("The bucket is empty. Follow the arrow to the sand pile!");
    expect(activityWords({ game: "digging", event: { type: "nudge", why: "far" } }, lit("full"))?.line).toBe("Follow the arrow to the truck!");
  });

  it("leads the way to the ditch, and over the bridge once there is one, by the arrow on Hazel's card", () => {
    const road = started("bridging");
    expect(activityWords({ game: "bridging", event: { type: "way", ditch: 0, over: false } }, road)).toEqual({ line: "Follow the arrow to the ditch!", tone: "help" });
    expect(activityWords({ game: "bridging", event: { type: "way", ditch: 0, over: true } }, road)).toEqual({ line: "Follow the arrow over the bridge!", tone: "help" });
  });

  it("cheers each balanced load as it looked on Mabel's plate", () => {
    const level = (round: number, weight: number) =>
      activityWords({ game: "weighing", event: { type: "balanced", weight, right: 1, need: 3 } }, started("weighing", round))?.line;
    expect(level(1, 3)).toBe("Level! Three and three, just the same!");
    expect(level(2, 6)).toBe("Level! The sack weighs six bricks!");
    expect(level(3, 6)).toBe("Level! Three big blocks weigh six bricks!");
  });
});
