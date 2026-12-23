import { beforeAll, describe, expect, it } from "vitest";
import { ARCHES, STABLES, DRAGONETS } from "@/game/world/castle/layout";
import { CASTLE, HALL_SITE, HILL, KITCHEN_GARDEN, LIBRARY_SITE, MAZE_SITE } from "@/game/world/castle/sites";
import { insideMoat } from "@/game/world/castle/terrain";
import { CASTLE_GAMES } from "@/game/world/types";
import { getWorld } from "@/game/world/worlds";
import { carryOut, rideRace, slow, skilled, eager } from "@/test/castleGames";
import { WORD_GAMES, playWords } from "@/test/castleWordGames";
import { activityWords, stillTrue, type ActionWords } from "./actionWords";
import { startActivity, type ActivityEvent, type ActivityGame } from "./activities";
import type { CastleActivity, CastleActivityEvent } from "./castleHub";
import type { LibraryState } from "./castleLibrary";
import { readAloud, tapestryAsks } from "./castleWords";
import { npcDialog } from "./dialogs";
import { MINIGAMES } from "./minigames";
import { startLetters, tapStone, tickLetters, type LettersState } from "./moatLetters";
import { jobAsk, jobLine, joinedLine, welcomeLine } from "./narration";
import { BADGES, completeMission, completePuzzleRound, createProgress, findLittleOne, startMission } from "./progression";
import type { GallopState } from "./gallopRace";
import type { BannersState } from "./rhymeBanners";
import { orderNow, orderText, startOrders, stepText, tickOrders, type OrdersState, type OrderStep } from "./royalOrders";
import { SPELLED, TELLING_WORDS, verseOf, type StoryLength } from "./storyWords";
import type { TapestryState } from "./storyTapestry";
import { CASTLE_PARK } from "./castleSite";

const castle = getWorld("castle");
const dragonets = castle.mission.littleOnes.map((b) => b.id);
const found = (ids: string[]) => ids.reduce((p, id) => findLittleOne(p, id), startMission(createProgress(), "castle"));
const done = CASTLE_GAMES.reduce((p, game) => completePuzzleRound(p, game, 3), createProgress());

describe("the words of Storybook Castle", () => {
  it("welcomes Milo and tells him that Domino is his to ride", () => {
    expect(welcomeLine("castle", createProgress())).toMatch(/Storybook Castle.*Domino the pony/);
    expect(jobAsk("open")).toMatch(/window.*asleep/);
  });

  it("asks for nothing on the plate of a game that is not so in every one of its rounds", () => {
    // Banners are hung in the first round only; then one is taken down, and in the third it is letters that are chosen.
    expect(MINIGAMES.rhyming.instruction).toMatch(/rhyme/);
    expect(MINIGAMES.rhyming.instruction).not.toMatch(/banner|letter|hang|wall/i);
    // One more book is put in its place in the second round, and in the third they all begin alike.
    expect(MINIGAMES.shelving.instruction).toMatch(/alphabet/);
    expect(MINIGAMES.shelving.instruction).not.toMatch(/first|trolley|gap/i);
    expect(MINIGAMES.telling.instruction).not.toMatch(/three|four|five/i);
  });

  it("tells the grown-ups only what is there to be practised: the words that stand on the arches, and pairs of letters that are spelled", () => {
    const paces = ["walk", "trot", "canter", "gallop"].filter((word) => new RegExp(`\\b${word}\\b`).test(MINIGAMES.galloping.practice));
    expect(paces).toEqual(["canter", "gallop"]);
    expect(new Set(ARCHES.map((arch) => arch.word).filter(Boolean))).toEqual(new Set(paces));
    const [, pairs] = MINIGAMES.spelling.practice.match(/like (.*)$/)!;
    const parts = new Set(SPELLED.flat().flatMap((word) => word.parts));
    expect(pairs.split(/, | and /).length).toBeGreaterThan(3);
    for (const pair of pairs.split(/, | and /)) expect(parts, pair).toContain(pair);
    // "st" is two sounds, and "oo" is one: they are pairs of letters.
    expect(MINIGAMES.spelling.practice).not.toMatch(/sound/);
  });

  it("has Esme ask for her five dragonets, count them, thank Milo, and tell him of her bubble", () => {
    const ask = npcDialog("esme", createProgress());
    expect(ask.action).toEqual({ type: "start-rescue" });
    expect(ask.lines.join(" ")).toMatch(/Toasty, Dimple, Wisp, Cinder and Waffle/);
    expect(npcDialog("esme", found([])).lines[0]).toBe("My five dragonets are still out, chasing my bubbles.");
    expect(npcDialog("esme", found(dragonets.slice(0, 4))).lines[0]).toBe("You found four! Only one more to find.");
    expect(npcDialog("esme", found(dragonets)).action).toEqual({ type: "complete-rescue" });
    const thanks = npcDialog("esme", completeMission(found(dragonets), "castle")).lines;
    expect(thanks[0]).toMatch(/^Thank you/);
    expect(thanks[1]).toMatch(/bubble/);
  });

  it("gives every dragonet a hint that is true", () => {
    const at = Object.fromEntries(DRAGONETS.map((b) => [b.id, b]));
    const hint = (n: number) => npcDialog("esme", found(dragonets.slice(0, n))).lines[1];
    // West is the way x falls, and north the way z falls.
    expect(hint(0)).toBe("Toasty is inside the castle, just west of the great hall.");
    expect(at.toasty.x).toBeLessThan(HALL_SITE.x - HALL_SITE.halfX);
    expect(at.toasty.x).toBeGreaterThan(CASTLE.west);
    expect(Math.abs(at.toasty.z - HALL_SITE.z)).toBeLessThan(HALL_SITE.halfZ);
    expect(hint(1)).toBe("Dimple is inside the castle, between the library and the pumpkins.");
    expect(at.dimple.z).toBeGreaterThan(LIBRARY_SITE.z + LIBRARY_SITE.radius);
    expect(at.dimple.z).toBeLessThan(KITCHEN_GARDEN.z - KITCHEN_GARDEN.halfZ);
    expect(Math.abs(at.dimple.x - LIBRARY_SITE.x)).toBeLessThan(5);
    expect(hint(2)).toBe("Wisp plays outside the walls, between the moat and the stables.");
    expect(insideMoat(at.wisp.x, at.wisp.z)).toBe(false);
    expect(at.wisp.z).toBeLessThan(STABLES.z);
    expect(Math.hypot(at.wisp.x - STABLES.x, at.wisp.z - STABLES.z)).toBeLessThan(18);
    expect(hint(3)).toBe("Cinder is in the hedge maze, far in the east.");
    expect(Math.abs(at.cinder.x - MAZE_SITE.x)).toBeLessThan(MAZE_SITE.half);
    expect(Math.abs(at.cinder.z - MAZE_SITE.z)).toBeLessThan(MAZE_SITE.half);
    expect(MAZE_SITE.x).toBeGreaterThan(50);
    expect(hint(4)).toBe("Waffle plays at the foot of Orchard Hill, far in the north.");
    expect(Math.hypot(at.waffle.x - HILL.x, at.waffle.z - HILL.z)).toBeLessThan(HILL.radius + 3);
    expect(at.waffle.z).toBeLessThan(-60);
  });

  it("hosts each game by a friend of its own, who says hello, how it is played, and afterwards the name on the sticker", () => {
    const stickers = { galloping: "pony-star", reading: "royal-reader", spelling: "stone-speller", rhyming: "rhyme-maker", telling: "story-weaver", shelving: "book-keeper" } as const;
    expect(CASTLE_GAMES.map((id) => MINIGAMES[id].host)).toEqual(["leo", "tabitha", "cordelia", "percy", "walter", "pandora"]);
    for (const game of CASTLE_GAMES) {
      const { host } = MINIGAMES[game];
      const invite = npcDialog(host, createProgress());
      expect(invite.action, game).toEqual({ type: "start-puzzle", puzzle: game });
      expect(invite.lines, game).toHaveLength(3);
      expect(invite.lines[0], game).toMatch(/^[A-Z][a-z, -]+! Hello, Milo! /);
      const again = npcDialog(host, done);
      expect(again.actionLabel, game).toBe("Play again!");
      expect(again.lines[0].toLowerCase(), game).toContain(`a ${BADGES[stickers[game]].title.toLowerCase()}, milo!`);
      expect(again.lines[1], game).toMatch(/^Do you want to .* again\?$/);
      for (const words of [...invite.lines, ...again.lines]) {
        expect(words.length, words).toBeLessThanOrEqual(90);
        expect(words, words).not.toMatch(/\b(win|won|lose|lost|hurry|quick|fast|late|crash|smash|hit|break|broke|bite|eat|catch|trap|sword|fight|guard|whip|kick|fire)\b/i);
      }
    }
  });

  it("reads the two halves of a window's word, and the word they make", () => {
    expect(joinedLine(castle.job.spots[0].id)).toBe("Rain, bow. Rainbow!");
    for (const spot of castle.job.spots) expect(joinedLine(spot.id), spot.id).toMatch(/^[A-Z][a-z]+, [a-z]+\. [A-Z][a-z]+!$/);
    expect(joinedLine("garden-twig-1")).toBeNull();
    // With the first, the half-way and the last cheer after it.
    expect(jobLine("open", 1, 6)).toMatch(/all six/);
  });
});

// ---------------------------------------------------------------------------
// What is said in the games
// ---------------------------------------------------------------------------

interface Heard {
  event: CastleActivityEvent;
  game: CastleActivity;
  words: ActionWords | null;
  label: string;
}

/** Everything that happens to pretend children of every kind, in every round, and what is said of it. */
let heard: Heard[] = [];
const note = (event: CastleActivityEvent, game: CastleActivity) =>
  heard.push({ event, game, words: activityWords(event as ActivityEvent, game as ActivityGame), label: `${event.game} ${game.state.round} ${JSON.stringify(event.event).slice(0, 160)}` });

beforeAll(() => {
  heard = [];
  for (const play of WORD_GAMES) for (const round of [1, 2, 3]) for (const seed of [1, 2, 3, 4]) for (const mood of ["deft", "muddled", "quiet", "random"] as const) {
    for (const { event, state } of playWords(play, round, seed, mood).heard) note({ game: play.id, event } as CastleActivityEvent, { id: play.id, state } as CastleActivity);
  }
  for (const round of [1, 2, 3]) {
    for (const mood of ["deft", "muddled"] as const) {
      const { state, events } = carryOut(round, round, mood);
      for (const event of events) note({ game: "reading", event }, { id: "reading", state });
    }
    for (const [rider, most] of [[skilled, 240], [eager, 90], [slow, 60]] as const) rideRace(round, 3, rider, { most, fps: 30, look: (state, events) => events.forEach((event) => note({ game: "galloping", event }, { id: "galloping", state })) });
  }
}, 90_000);

const of = <G extends CastleActivityEvent["game"]>(game: G) => heard.filter((h) => h.event.game === game) as (Heard & { event: Extract<CastleActivityEvent, { game: G }>; game: Extract<CastleActivity, { id: G }> })[];
/** All that a line puts in front of a child: written, and read aloud. */
const both = (words: ActionWords | null) => (words ? `${words.line} ${words.say ?? ""}` : "");
const says = (text: string, word: string) => new RegExp(`\\b${word}\\b`, "i").test(text);

describe("what is said in the castle's games", () => {
  it("is short and kind, and begins and ends as a sentence does", () => {
    expect(new Set(heard.map((h) => h.event.game)).size).toBe(6);
    for (const { words, label } of heard) {
      if (!words) continue;
      for (const line of [words.line, words.say ?? words.line]) {
        expect(line, label).toMatch(/^[A-Z]/);
        expect(line, label).toMatch(/[!?.]$/);
        expect(line, label).not.toMatch(/\b(wrong|fail|failed|lose|lost|bad|no|not|never|missed|mistake|last place|hurry|quick|too slow|undefined|NaN|null)\b/i);
      }
      // A call has a card of its own; everything else shares one or two lines of the screen.
      expect(words.line.length, words.line).toBeLessThanOrEqual(words.tone === "call" ? 110 : 60);
    }
  });

  it("asks as a call, cheers a finish, and meets another answer with what happened", () => {
    for (const { event, words, label } of heard) {
      const { type } = event.event;
      if (type === "ask" || type === "order") expect(words?.tone, label).toBe("call");
      if (type === "finish") expect(words?.tone, label).toBe("cheer");
      if (type === "glow" || type === "remind") expect(words?.tone, label).toBe("help");
      if (["plop", "far", "apart", "later", "gap", "other", "early"].includes(type)) expect(words?.tone, label).toBe("oops");
      if (type === "done") expect(words, label).toBeNull();
    }
    // Each of those was heard at least once.
    for (const type of ["ask", "order", "finish", "glow", "remind", "plop", "apart", "later", "gap", "other", "step", "tell", "verse", "spelled"]) expect(heard.some((h) => h.event.event.type === type), type).toBe(true);
  });

  it("says the word to be spelled aloud, and never writes it before it is spelled, nor names the letter that comes next", () => {
    for (const { event: { event }, game: { state }, words, label } of of("spelling")) {
      const { word, parts, way, lit } = state as LettersState;
      if (event.type === "ask" || (event.type === "remind" && !lit)) expect(says(words!.say!, word), label).toBe(true);
      if (event.type === "spelled") {
        expect(says(words!.line, event.word), label).toBe(true);
        expect(words!.line.replace(/[^A-Z]/g, "").toLowerCase(), label).toContain(event.word);
        continue;
      }
      if (words) expect(says(words.line, word), label).toBe(false);
      if (event.type === "ask" || event.type === "remind" || event.type === "plop") {
        const next = parts[way.length];
        if (event.type !== "plop" && next.length === 1) expect(both(words), label).not.toMatch(new RegExp(`\\b${next.toUpperCase()}\\b`));
        // What was on the stone is told, letter by letter.
        if (event.type === "plop") expect(words!.line, label).toContain(event.letters.toUpperCase().split("").join(" "));
      }
    }
  });

  it("gives a word whose middle is missing whole, in a sentence that is right for every one of them: nobody says a rain", () => {
    for (const { parts } of SPELLED[2]) {
      const word = parts.join("");
      const state: LettersState = { ...startLetters(3, 1, 0), word, parts };
      const words = activityWords({ game: "spelling", event: { type: "ask", word, first: false, lead: parts } }, { id: "spelling", state })!;
      expect(words.say).toBe(`The word is ${word}. Which letters go in the middle?`);
      expect(words.line).not.toContain(word);
    }
  });

  it("says so when a stone further on is tapped: one at a time", () => {
    const { state } = tickLetters(startLetters(1, 3, 0), 0.05);
    const step = tapStone(state, 7);
    expect(step.events.map((event) => activityWords({ game: "spelling", event }, { id: "spelling", state: step.state }))).toEqual([{ line: "One stone at a time! Hop to the next row!", tone: "oops" }]);
  });

  it("never says what is on the banners before it is chosen, and tells both words when they do not rhyme", () => {
    for (const { event: { event }, game: { state }, words, label } of of("rhyming")) {
      const { offers, task } = state as BannersState;
      if (event.type === "ask" || event.type === "remind" || event.type === "glow") {
        for (const offer of offers) expect(says(both(words), offer), label).toBe(false);
        if (event.type === "ask" && task !== "odd") expect(says(words!.line, event.word), label).toBe(true);
      }
      if (event.type === "apart") {
        expect(says(words!.line, event.word), label).toBe(true);
        expect(says(words!.line, event.with), label).toBe(true);
      }
      if (event.type === "verse") expect(words, label).toMatchObject({ line: verseOf(event.family), tone: "call" });
    }
  });

  it("has one thing to say when the last picture hangs: the word of the whole story", () => {
    const begun = startActivity("telling", 1, 1, 0);
    // Two of the three hang.
    const game = { ...begun, state: { ...begun.state, hung: 2 } } as ActivityGame;
    const say = (event: Extract<CastleActivityEvent, { game: "telling" }>["event"]) => activityWords({ game: "telling", event }, game);
    expect(say({ type: "hang", picture: 2, line: "", left: 0 })).toBeNull();
    expect(say({ type: "whole", story: "hat", right: 1, left: 1 })!.line).toMatch(/how it ends.*listen/);
    expect(say({ type: "hang", picture: 1, line: "", left: 1 })!.line).toMatch(/at last/);
  });

  it("leaves the story's sentences to be read until the tapestry tells them, one by one", () => {
    const told: string[] = [];
    for (const { event: { event }, game: { state }, words, label } of of("telling")) {
      const { lines } = state as TapestryState;
      if (event.type === "tell") {
        told.push(event.line);
        expect(words, label).toEqual({ line: event.line, tone: "call" });
      } else for (const line of lines) expect(both(words), label).not.toContain(line);
    }
    expect(new Set(told).size).toBeGreaterThan(12);
  });

  it("has Pandora speak of letters, truly, and leave the titles to be read until a book is on the shelf", () => {
    for (const { event: { event }, game: { state }, words, label } of of("shelving")) {
      const { shelf, trolley } = state as LibraryState;
      if (event.type === "ask" || event.type === "remind" || event.type === "glow") {
        for (const title of [...shelf, ...trolley]) if (title) expect(says(both(words), title), label).toBe(false);
      }
      const before = words?.line.match(/\b([A-Z]) comes before ([A-Z])\b/);
      const after = words?.line.match(/\b([A-Z]) comes after ([A-Z])\b/);
      if (event.type === "later" || event.type === "gap") expect(before ?? after, label).toBeTruthy();
      if (before) expect(before[1] < before[2], label).toBe(true);
      if (after) expect(after[1] > after[2], label).toBe(true);
      // The letter that decides it is one of the book's own: its first, or its second where the first are the same.
      if (event.type === "later") {
        const at = event.book[0] === event.sooner[0] ? 1 : 0;
        expect([before![1], before![2]].join("").toLowerCase(), label).toBe(event.sooner[at] + event.book[at]);
        expect(/second letters/.test(words!.line), label).toBe(at === 1);
      }
      if (event.type === "gap") expect((before ?? after)![1].toLowerCase(), label).toBe(event.book[0]);
      if (event.type === "gap") expect(words!.line, label).toContain(event.side === "before" ? "left" : "right");
      if (event.type === "shelve") expect(says(words?.line ?? event.book, event.book), label).toBe(true);
    }
  });

  it("does not read an order out until help comes, and then reads it as it is written", () => {
    const heardOrders = (lit: boolean) => {
      let s: OrdersState = startOrders(3, 5, 0);
      const out: { type: string; words: ActionWords | null; text: string }[] = [];
      for (let now = 0.05; now < (lit ? 45 : 20); now += 0.05) {
        const step = tickOrders(s, now, null, CASTLE_PARK);
        s = step.state;
        for (const event of step.events) out.push({ type: event.type, words: activityWords({ game: "reading", event } as ActivityEvent, { id: "reading", state: s } as ActivityGame), text: orderText(orderNow(s)) });
      }
      return out;
    };
    for (const { type, words, text } of heardOrders(false)) {
      expect(type).not.toBe("glow");
      expect(both(words), type).not.toContain(text.slice(0, -1));
    }
    const helped = heardOrders(true);
    const from = helped.findIndex((h) => h.type === "glow");
    expect(from).toBeGreaterThan(0);
    for (const { words, text } of helped.slice(from)) expect(words!.say ?? words!.line).toContain(text.slice(0, -1));
  });

  it("names what was done instead of the order, and what is done of it", () => {
    for (const { event: { event }, words, label } of of("reading")) {
      if (event.type === "other") expect(words!.line, label).toContain(event.did.do === "jump" ? `the ${event.did.what}` : stepText(event.did).replace("stop ", ""));
    }
    // The second thing before the first: that is told apart from something else altogether.
    const game = { id: "reading", state: startOrders(3, 1, 0) } as ActivityGame;
    const early = (did: OrderStep) => activityWords({ game: "reading", event: { type: "early", did } }, game);
    expect(early({ do: "jump", what: "moon" })).toEqual({ line: "That was the moon. That comes second!", tone: "oops" });
    expect(early({ do: "stop", where: "shed-behind" })).toEqual({ line: "That was behind the shed. That comes second!", tone: "oops" });
  });

  it("calls the laps to go, welcomes every rider home with their place, and says whom Milo rode past", () => {
    for (const { event: { event }, words, label } of of("galloping")) {
      if (event.type === "lap") expect(words!.line, label).toMatch(event.left === 1 ? /^One more lap to go!$/ : /^[A-Z][a-z]+ laps to go!$/);
      if (event.type === "passed") expect(words!.line.toLowerCase(), label).toContain(event.rider);
    }
    // Whatever the place, it is a cheer: the first three by their names, and the rest for the ride itself.
    const game = heard.find((h) => h.event.game === "galloping")!.game as ActivityGame;
    const home = [1, 2, 3, 4, 8].map((place) => activityWords({ game: "galloping", event: { type: "finish", place } }, game));
    expect(home.map((words) => words!.line.split(" ")[0])).toEqual(["First", "Second", "Third", "All", "All"]);
    for (const words of home) expect(words!.tone).toBe("cheer");
  });

  it("lets what is of the moment in the Gallop fade: the next jump, a lap begun, a friend passed, a bend taken wide", () => {
    const fading = ["go", "call", "lap", "passed", "wide"];
    const seen = new Set<string>();
    for (const { event: { event }, words, label } of of("galloping")) {
      if (!fading.includes(event.type)) continue;
      seen.add(event.type);
      expect(["go", "good"], label).toContain(words!.tone);
    }
    expect([...seen].sort()).toEqual([...fading].sort());
  });
});

describe("what stands on the screen after it has been said", () => {
  /** Whether each line that tells the child what to do still holds after what came next, for a game played on by `next`. */
  const at = (game: ActivityGame["id"], state: object, event: object, line = "") => stillTrue({ game, event } as unknown as ActivityEvent, { id: game, state } as unknown as ActivityGame, line, null);

  it("is taken away once it is no longer so: off she walks, back on the way, on to the next stone", () => {
    const race = startActivity("galloping", 1, 5, 0)!.state as GallopState;
    expect(at("galloping", { ...race, waiting: true }, { type: "waiting" })).toBe(true);
    expect(at("galloping", { ...race, waiting: false }, { type: "waiting" })).toBe(false);
    for (const game of ["galloping", "reading"] as const) {
      const { state } = startActivity(game, 1, 5, 0)!;
      expect(at(game, { ...state, astray: true }, { type: "astray" }), game).toBe(true);
      expect(at(game, { ...state, astray: false }, { type: "astray" }), game).toBe(false);
    }
    // A stone that was not the next letter, one too far on, and the one that glows: until he hops.
    let state = tickLetters(startLetters(1, 3, 0), 0.1).state;
    const wrong = state.stones[0].findIndex((letters) => letters !== "" && letters !== state.parts[0]);
    const plop = tapStone(state, wrong);
    const said = plop.events.find((event) => event.type === "plop")!;
    expect(at("spelling", plop.state, said)).toBe(true);
    const far = tapStone(plop.state, 7).events[0];
    expect(at("spelling", plop.state, far)).toBe(true);
    expect(at("spelling", { ...plop.state, lit: true }, { type: "glow" })).toBe(true);
    state = tapStone(tickLetters(plop.state, 2).state, state.stones[0].indexOf(state.parts[0])).state;
    expect(state.across).toBe(1);
    for (const event of [said, far, { type: "glow" }]) expect(at("spelling", state, event), event.type).toBe(false);
  });

  it("is taken away, if it told the child again what to do, once that would be said in other words", () => {
    const remind = { type: "remind" };
    const told = (game: "spelling" | "rhyming" | "telling" | "shelving" | "reading", state: object) => activityWords({ game, event: remind } as ActivityEvent, { id: game, state } as unknown as ActivityGame)!.line;
    // "What comes first?" until the first letter is there, and the one that glows until it glows no more.
    const first = tickLetters(startLetters(1, 3, 0), 0.1).state;
    expect(at("spelling", first, remind, told("spelling", first))).toBe(true);
    expect(at("spelling", { ...first, across: 1 }, remind, told("spelling", first))).toBe(false);
    for (const game of ["spelling", "rhyming", "telling", "shelving", "reading"] as const) {
      const { state } = startActivity(game, 1, 5, 0)!;
      const lit = { ...state, lit: true };
      expect(at(game, lit, remind, told(game, lit)), game).toBe(true);
      expect(at(game, { ...state, lit: false }, remind, told(game, lit)), game).toBe(false);
    }
  });

  it("is taken away, if it pointed at the picture that glows, once that one is picked out and it is the button that glows", () => {
    const { state } = startActivity("telling", 1, 5, 0) as { state: TapestryState };
    const lit = { ...state, lit: true };
    const glow = { type: "glow" };
    const line = activityWords({ game: "telling", event: glow } as ActivityEvent, { id: "telling", state: lit })!.line;
    expect(line).toBe("Look at the glowing picture!");
    expect(at("telling", lit, glow, line)).toBe(true);
    expect(at("telling", { ...lit, pick: state.laid.indexOf(1), chosen: 0 }, glow, line)).toBe(true);
    expect(at("telling", { ...lit, pick: state.laid.indexOf(0), chosen: 0 }, glow, line)).toBe(false);
  });

  it("stays, for everything else, until something new is said: in the other games, in the other worlds, and once nothing is played", () => {
    for (const { event, game, words, label } of heard) {
      const { type } = event.event;
      if (words === null || ["waiting", "astray", "plop", "far", "glow"].includes(type)) continue;
      expect(stillTrue(event as ActivityEvent, game as ActivityGame, words.line, game as ActivityGame), label).toBe(true);
    }
    // As they are said they are always so.
    for (const { event, game, words, label } of heard) if (["waiting", "astray", "plop", "far"].includes(event.event.type)) expect(stillTrue(event as ActivityEvent, game as ActivityGame, words!.line, game as ActivityGame), label).toBe(true);
    expect(stillTrue({ game: "skimming", event: { type: "astray" } } as ActivityEvent, startActivity("skimming", 1, 5, 0)!, "Over there!", null)).toBe(true);
    for (const type of ["waiting", "remind"]) expect(stillTrue({ game: type === "remind" ? "spelling" : "galloping", event: { type } } as ActivityEvent, null, "Press Go!", null)).toBe(true);
    // A reminder in another world is that world's own affair.
    expect(stillTrue({ game: "racing", event: { type: "remind", fork: 0, side: "left" } } as ActivityEvent, startActivity("racing", 1, 5, 0)!, "Steer left!", null)).toBe(true);
  });
});

describe("what a child who does nothing is told again and again", () => {
  const WORDY = ["spelling", "rhyming", "telling", "shelving"] as const;
  const said = (game: (typeof WORDY)[number], type: string, state: object) => activityWords({ game, event: { type } } as unknown as ActivityEvent, { id: game, state } as unknown as ActivityGame)!;

  it("is where to look, for as long as something glows", () => {
    for (const game of WORDY) for (const round of [1, 2, 3]) {
      const { state } = startActivity(game, round, 7, 0)!;
      const lit = { ...state, lit: true };
      expect(said(game, "remind", lit), `${game} ${round}`).toEqual(said(game, "glow", lit));
      expect(said(game, "remind", { ...state, lit: false }).line, `${game} ${round}`).not.toMatch(/glowing/);
    }
  });

  /** Stories told in `count` pictures, with so many of them hung and the one at a place picked out, or none. */
  const story = (count: StoryLength, hung: number, picture: number | null, lit = false): TapestryState => {
    const { state } = startActivity("telling", count - 2, 7, 0) as { state: TapestryState };
    return { ...state, hung, lit, said: true, pick: picture === null ? 0 : state.laid.indexOf(picture), chosen: picture === null ? null : 0 };
  };

  it("is how a picture is read, and how it is hung, and brings the child nearer from wherever they are, taken at its word", () => {
    for (const count of [3, 4, 5] as const) for (let hung = 0; hung < count; hung++) {
      for (const lit of [false, true]) {
        // None is picked out: one is to be tapped, or the one that glows.
        const none = said("telling", "remind", story(count, hung, null, lit)).line;
        expect(none).toMatch(lit ? /^Look at the glowing picture!$/ : /^Tap a picture to read it!/);
        for (let picture = hung; picture < count; picture++) {
          const { line } = said("telling", "remind", story(count, hung, picture, lit));
          const what = `${count} pictures, ${hung} hang, number ${picture + 1} is picked out${lit ? " and help is there" : ""}: ${line}`;
          // It is never told to be hung unless it is the one.
          if (lit) expect(line, what).toMatch(picture === hung ? /^That is the one! Tap it again to hang it up!$/ : /^Look at the glowing picture!$/);
          else expect(line, what).toMatch(/^If this one comes (first|now|at last), tap it again to hang it up!$/);
        }
      }
    }
  });

  it("asks for the next picture in no words that would send a child to the wrong one", () => {
    for (const count of [3, 4, 5] as const) for (let hung = 0; hung < count; hung++) {
      const lines = [said("telling", "remind", story(count, hung, null)).line, said("telling", "remind", story(count, hung, hung)).line, tapestryAsks(story(count, hung, null))];
      if (hung < count - 1) lines.push(activityWords({ game: "telling", event: { type: "later", line: "", hung, count } }, { id: "telling", state: story(count, hung, null) } as ActivityGame)!.line);
      if (hung > 0) lines.push(activityWords({ game: "telling", event: { type: "hang", picture: hung - 1, line: "", left: count - hung } }, { id: "telling", state: story(count, hung, null) } as ActivityGame)!.line);
      expect(lines.length).toBeGreaterThan(3);
      // A sentence opens with "Next, …" or "After that, …": those words are for the picture they belong to alone.
      for (const line of lines) for (const [i, opening] of TELLING_WORDS[count].entries()) {
        if (i !== hung) expect(line, `picture ${hung + 1} of ${count}`).not.toMatch(new RegExp(`\\b${opening}\\b`, "i"));
      }
    }
  });

  it("asks what comes first while no letter is there yet, and what comes next after that", () => {
    for (const round of [1, 2]) {
      const { state } = startActivity("spelling", round, 7, 0)! as { state: LettersState };
      expect(state.across).toBe(0);
      expect(said("spelling", "remind", state)).toEqual({ line: "Say the word slowly. What comes first?", say: `Say it slowly: ${state.word}. What comes first?`, tone: "help" });
      for (const across of [1, 2]) expect(said("spelling", "remind", { ...state, across }).line).toBe("Say the word slowly. What comes next?");
    }
  });
});

describe("what is read aloud when the child asks for it", () => {
  type StateOf<I extends CastleActivity["id"]> = Extract<CastleActivity, { id: I }>["state"];
  /** A round that has been asked about already, with some of its state changed. */
  const asked = <I extends CastleActivity["id"]>(id: I, round: number, change: Partial<StateOf<I>> = {}, seed = 5): ActivityGame => {
    const begun = startActivity(id, round, seed, 0);
    return { ...begun, state: { ...begun.state, said: true, phase: "play", ...change } } as ActivityGame;
  };
  const stateOf = <I extends CastleActivity["id"]>(game: ActivityGame) => game.state as unknown as StateOf<I>;

  it("reads an order just as it is written", () => {
    for (const round of [1, 2, 3]) {
      const game = asked("reading", round);
      expect(readAloud(game)).toBe(orderText(orderNow(stateOf<"reading">(game))));
    }
  });

  it("says the word of the picture that is to be spelled", () => {
    const game = asked("spelling", 1, { word: "cat" });
    expect(readAloud(game)).toBe("Cat!");
    expect(readAloud(asked("spelling", 3, { word: "sheep" }))).toBe("Sheep!");
  });

  it("reads the banners: the tower's and those hung beside it, and then those still on the line", () => {
    const hang = { task: "hang", family: "at", word: "cat", offers: ["dog", "hat", "sun", "bat"] } as const;
    expect(readAloud(asked("rhyming", 1, { ...hang, done: [] }))).toBe("Cat. Dog, hat, sun, bat.");
    expect(readAloud(asked("rhyming", 1, { ...hang, done: [3] }))).toBe("Cat, bat. Dog, hat, sun.");
    expect(readAloud(asked("rhyming", 2, { task: "odd", family: "at", word: "", offers: ["bat", "hat", "pig", "cat"], done: [] }))).toBe("Bat, hat, pig, cat.");
    expect(readAloud(asked("rhyming", 3, { task: "change", family: "og", word: "dog", offers: ["r", "l", "f", "s"], done: [] }))).toBe("Dog. Change the first letter. Make a new word!");
    expect(readAloud(asked("rhyming", 1, { ...hang, done: [1, 3], phase: "rest" }))).toBe(verseOf("at"));
  });

  it("reads the sentence of the picture that is picked out, and of the one the tapestry is telling", () => {
    const story = { story: "seed", lines: ["First, Hen put a seed in a pot.", "Then a green shoot came up.", "At last, a big yellow flower opened."], laid: [1, 2, 0], hung: 0, chosen: 0 };
    expect(readAloud(asked("telling", 1, { ...story, pick: 0 }))).toBe("Then a green shoot came up.");
    expect(readAloud(asked("telling", 1, { ...story, pick: 2 }))).toBe("First, Hen put a seed in a pot.");
    // Before one is picked out: what there is to do, as the card has it.
    expect(readAloud(asked("telling", 1, { ...story, pick: 2, chosen: null }))).toBe("Tap a picture to read it! Which comes first?");
    expect(readAloud(asked("telling", 1, { ...story, hung: 1, chosen: null }))).toBe("Tap a picture to read it! Which one now?");
    expect(readAloud(asked("telling", 1, { ...story, hung: 3, phase: "rest", telling: 0 }))).toBe("The Seed.");
    expect(readAloud(asked("telling", 1, { ...story, hung: 3, phase: "rest", telling: 2 }))).toBe("Then a green shoot came up.");
  });

  it("reads the books on the trolley, or the one more with those on the shelf", () => {
    expect(readAloud(asked("shelving", 1, { task: "first", shelf: ["apple"], trolley: ["moon", null, "sun", "kite"] }))).toBe("Moon, sun, kite.");
    expect(readAloud(asked("shelving", 2, { task: "gap", shelf: ["apple", "cat", "fox", "sun"], trolley: ["dog"] }))).toBe("Dog. On the shelf: apple, cat, fox, sun.");
    expect(readAloud(asked("shelving", 2, { task: "gap", shelf: ["apple", "cat", "dog", "fox", "sun"], trolley: [null], phase: "rest" }))).toBe("Apple, cat, dog, fox, sun.");
  });

  it("has nothing to read in the Gallop, before anything is asked, once a round is over, or in another world", () => {
    for (const id of CASTLE_GAMES) for (const round of [1, 2, 3]) {
      expect(readAloud(startActivity(id, round, 5, 0)), id).toBeNull();
      if (id === "galloping") expect(readAloud(asked(id, round, { phase: "race" }))).toBeNull();
      else {
        expect(readAloud(asked(id, round)), id).toMatch(/^[A-Z].*[.!?]$/);
        for (const phase of ["finish", "done"] as const) expect(readAloud(asked(id, round, { phase })), `${id}, ${phase}`).toBeNull();
      }
    }
    expect(readAloud(startActivity("planting", 1, 5, 0))).toBeNull();
  });

  it("tells whoever can hear it that the speaker reads, and never writes of a speaker that may not be there", () => {
    const words = activityWords({ game: "reading", event: { type: "remind" } }, asked("reading", 1))!;
    expect(words.line).toBe("Read the order, and do what it says!");
    expect(words.say).toMatch(/^Read the order.*speaker/);
  });
});
