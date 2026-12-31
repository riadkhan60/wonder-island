import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { startActivity, type ActivityGame } from "@/game/logic/activities";
import { TOLD_AGAIN } from "@/game/logic/castleGame";
import type { CastleActivity } from "@/game/logic/castleHub";
import { gallopGuide, jumpNow, placeNow } from "@/game/logic/gallopRace";
import { jobAction } from "@/game/logic/narration";
import { ORDER_PLACES, orderNow, orderText, type Order } from "@/game/logic/royalOrders";
import { FAMILIES, STORIES, storyPictures } from "@/game/logic/storyWords";
import { vehicleIn } from "@/game/logic/vehicles";
import type { ActivitySession } from "@/game/state/gameStore";
import { pictureOf } from "@/game/world/castle/pictures";
import { storyPictureOf } from "@/game/world/castle/storyPictures";
import { COURSE_LAP } from "@/game/world/castle/terrain";
import { CASTLE_GAMES } from "@/game/world/types";
import { rideRace, skilled } from "@/test/castleGames";
import { WORD_GAMES, playWords } from "@/test/castleWordGames";
import { Icon } from "../kit/Icon";
import { activityView, keyHints, padKind, padNow, pedalsFor, wayGuide } from "./actionPad";
import { castleView, ponyHints, type CastleCard, type CastlePad } from "./castlePad";
import { controlsNow, playButton } from "./playButton";

const drawn = (name: Parameters<typeof Icon>[0]["name"]) => renderToStaticMarkup(createElement(Icon, { name }));

describe("the castle's action button", () => {
  it("asks for a ride on Domino by her name, and to hop down again, with a picture of a pony", () => {
    const pony = { vehicle: vehicleIn("castle")?.kind };
    expect(pony.vehicle).toBe("pony");
    expect(playButton("kart-in", pony)).toEqual({ icon: "ponyIn", tone: "sun", label: "Ride Domino" });
    expect(playButton("kart-out", pony)).toEqual({ icon: "ponyOut", tone: "sun", label: "Hop down" });
  });

  it("opens the shutters", () => {
    expect(playButton("job", { job: "open" })).toEqual({ icon: "shutters", tone: "lilac", label: jobAction("open") });
  });

  it("rides Esme's bubble, and asks to come down sooner", () => {
    expect(playButton("bubble-in", {})).toEqual({ icon: "bubble", tone: "lilac", label: "Ride the bubble" });
    expect(playButton("bubble-down", {})).toEqual({ icon: "bubbleDown", tone: "lilac", label: "Down, please" });
  });

  it("leaves only the button to come down on the screen up in the bubble, and nothing once there is no hoop on the way", () => {
    expect(controlsNow(true, "bubble-down")).toBe("button");
    // And on a ride of Lantern Fair, where the button is the way off.
    expect(controlsNow(true, "ride-out")).toBe("button");
    expect(controlsNow(true, null)).toBe("none");
    expect(controlsNow(false, null)).toBe("all");
    expect(controlsNow(false, "bubble-in")).toBe("all");
  });

  it("draws a picture of its own for each", () => {
    const pictures = (["ponyIn", "ponyOut", "shutters", "bubble", "bubbleDown", "kartIn", "boatIn"] as const).map(drawn);
    expect(new Set(pictures).size).toBe(pictures.length);
    for (const picture of pictures) expect(picture).toContain("<path");
  });
});

describe("what the castle's games are played with", () => {
  it("rides with a wheel, Go, Whoa and Jump, and has the games of words on buttons of their own", () => {
    expect((["galloping", "reading"] as const).map(padKind)).toEqual(["pony", "pony"]);
    expect((["spelling", "rhyming", "telling", "shelving"] as const).map(padKind)).toEqual(["castle", "castle", "castle", "castle"]);
  });

  it("names every key that does something, on the card shown with a keyboard", () => {
    expect(keyHints("galloping")).toEqual([
      { keys: ["↑"], what: "Go, Domino!" },
      { keys: ["↓"], what: "Whoa" },
      { keys: ["←", "→"], what: "Steer" },
      { keys: ["Space"], what: "Jump" },
    ]);
    expect(keyHints("reading")).toEqual(keyHints("galloping"));
    expect(keyHints("spelling")).toEqual([
      { keys: ["←", "↑", "↓", "→"], what: "Pick a stone" },
      { keys: ["Space"], what: "Hop" },
    ]);
    expect(keyHints("rhyming")).toEqual([
      { keys: ["←", "→"], what: "Pick a banner" },
      { keys: ["Space"], what: "Hang it up" },
    ]);
    expect(keyHints("telling")).toEqual([
      { keys: ["←", "→"], what: "Pick a picture" },
      { keys: ["Space"], what: "Hang it up" },
    ]);
    expect(keyHints("shelving")).toEqual([
      { keys: ["←", "→"], what: "Pick a book" },
      { keys: ["Space"], what: "Put it on the shelf" },
    ]);
  });

  it("names them for what they do in the round that is on: a banner is hung, or taken down, and then it is letters; and a gap is looked for among the books", () => {
    const what = (id: CastleActivity["id"], round: number) => castleView(startActivity(id, round, 5, 0), true)!.hints.map((hint) => hint.what);
    expect([1, 2, 3].map((round) => what("rhyming", round))).toEqual([["Pick a banner", "Hang it up"], ["Pick a banner", "Take it down"], ["Pick a letter", "Try it"]]);
    expect([1, 2, 3].map((round) => what("shelving", round))).toEqual([["Pick a book", "Put it on the shelf"], ["Pick a gap", "Put the book in"], ["Pick a book", "Put it on the shelf"]]);
    // The others are played in the same way all through; and the keys themselves never change.
    for (const id of CASTLE_GAMES) for (const round of [1, 2, 3]) {
      if (id !== "rhyming" && id !== "shelving") expect(what(id, round), id).toEqual(keyHints(id).map((hint) => hint.what));
      expect(castleView(startActivity(id, round, 5, 0), true)!.hints.map((hint) => hint.keys), id).toEqual(keyHints(id).map((hint) => hint.keys));
    }
  });
});

type Of<I extends CastleActivity["id"]> = Extract<CastleActivity, { id: I }>;
/** A round some seconds after it was asked about, with some of its state changed. */
function game<I extends CastleActivity["id"]>(id: I, round: number, change: Partial<Of<I>["state"]> = {}, seed = 5): ActivityGame {
  const begun = startActivity(id, round, seed, 0);
  return { ...begun, state: { ...begun.state, said: true, phase: "play", played: 3, since: 3, told: 3, ...change } } as ActivityGame;
}
const stateOf = <I extends CastleActivity["id"]>(g: ActivityGame) => g.state as unknown as Of<I>["state"];
const pad = (g: ActivityGame): CastlePad => castleView(g, true)!.pad;
const card = (g: ActivityGame, voice = true): CastleCard => castleView(g, voice)!.card!;
const session = (g: ActivityGame, status: ActivitySession["status"] = "playing"): ActivitySession => ({ id: g.id, round: g.state.round, game: g, status, leaving: false });
const looks = (p: CastlePad) => p.picks.map((pick) => pick.look);
const WORDS = ["spelling", "rhyming", "telling", "shelving"] as const;

describe("the buttons of Moat Letters", () => {
  const cat = { word: "cat", parts: ["c", "a", "t"], stones: [["m", "c", "s"], ["o", "i", "a"], ["t", "p", "n"]], across: 0, way: [] } as const;

  it("have the letters of the row in front of him, from the far end of it to the near one", () => {
    const first = pad(game("spelling", 1, cat));
    expect(first.kind).toBe("letters");
    expect(first.picks.map((p) => [p.at, p.letters, p.picture, p.label])).toEqual([[0, "m", null, "M"], [1, "c", null, "C"], [2, "s", null, "S"]]);
    expect(pad(game("spelling", 1, { ...cat, across: 1, way: [1] })).picks.map((p) => p.letters)).toEqual(["o", "i", "a"]);
    expect([first.along, first.go]).toEqual([null, null]);
    // Two letters that go together are said one by one.
    expect(pad(game("spelling", 2, { ...cat, parts: ["sh", "e", "d"], stones: [["sh", "dr", "fr"], ["e", "a", "o"], ["d", "r", "m"]] })).picks[0]).toMatchObject({ letters: "sh", label: "S H" });
  });

  it("light the letter that comes next once help is there, and take no second press while he is in the air", () => {
    expect(looks(pad(game("spelling", 1, cat)))).toEqual(["plain", "plain", "plain"]);
    expect(looks(pad(game("spelling", 1, { ...cat, lit: true })))).toEqual(["plain", "glow", "plain"]);
    expect(pad(game("spelling", 1, { ...cat, moved: 1 })).ready).toBe(true);
    expect(pad(game("spelling", 1, { ...cat, across: 1, way: [1], moved: 2.8 })).ready).toBe(false);
  });

  it("are gone once he is across", () => {
    for (const phase of ["rest", "finish", "done"] as const) expect(pad(game("spelling", 1, { ...cat, across: 3, way: [1, 2, 0], phase }))).toMatchObject({ picks: [], go: null });
  });
});

describe("the buttons of Rhyme Banners", () => {
  const hang = { task: "hang", family: "at", word: "cat", offers: ["dog", "hat", "sun", "bat"], done: [] } as const;

  it("have a word with its picture, and in the last round a letter alone", () => {
    const words = pad(game("rhyming", 1, hang));
    expect(words.kind).toBe("banners");
    expect(words.picks.map((p) => [p.at, p.letters, p.picture, p.label])).toEqual([[0, "dog", "dog", "dog"], [1, "hat", "hat", "hat"], [2, "sun", "sun", "sun"], [3, "bat", "bat", "bat"]]);
    const letters = pad(game("rhyming", 3, { task: "change", family: "og", word: "dog", offers: ["r", "l", "f", "s"], done: [] }));
    expect(letters.kind).toBe("letters");
    expect(letters.picks.map((p) => [p.letters, p.picture, p.label])).toEqual([["r", null, "R"], ["l", null, "L"], ["f", null, "F"], ["s", null, "S"]]);
  });

  it("put aside what hangs already, each in its own place, and light one that belongs", () => {
    expect(looks(pad(game("rhyming", 1, { ...hang, done: [3], pick: 1 })))).toEqual(["plain", "plain", "plain", "away"]);
    expect(looks(pad(game("rhyming", 1, { ...hang, lit: true })))).toEqual(["plain", "glow", "plain", "plain"]);
    expect(looks(pad(game("rhyming", 1, { ...hang, done: [1], lit: true })))).toEqual(["plain", "away", "plain", "glow"]);
  });

  it("make way for one to go on with while Percy says his verse", () => {
    const verse = pad(game("rhyming", 1, { ...hang, done: [1, 3], phase: "rest" }));
    expect(verse.picks).toEqual([]);
    expect(verse.go).toMatchObject({ press: "go", label: "Go on", key: "Space", glow: false });
    expect(pad(game("rhyming", 1, { ...hang, done: [1, 3], phase: "finish" })).go).toBeNull();
  });
});

describe("the buttons of the Story Tapestry", () => {
  const seed = { story: "seed", lines: ["First Hen put a seed in a pot.", "Then a green shoot came up.", "At last a big yellow flower opened."], laid: [1, 2, 0], hung: 0, pick: 0, chosen: 0 };

  it("have the pictures in the order they hang on the line, the one that is picked out marked, and one to hang it with", () => {
    const three = pad(game("telling", 1, seed));
    expect(three.kind).toBe("pictures");
    // The story is told in its first, third and fifth pictures.
    expect(three.picks.map((p) => p.picture)).toEqual(["seed:2", "seed:4", "seed:0"]);
    expect(three.picks.map((p) => p.picked)).toEqual([true, false, false]);
    expect(three.picks[2].label).toBe("Picture 3. First Hen put a seed in a pot.");
    expect(three.go).toMatchObject({ press: "go", label: "Hang it up", key: "Space", glow: false, ready: true });
    // Before the child has picked one out none is marked, and there is nothing to hang.
    const none = pad(game("telling", 1, { ...seed, chosen: null }));
    expect(none.picks.map((p) => p.picked)).toEqual([false, false, false]);
    expect(none.go).toMatchObject({ label: "Hang it up", ready: false });
  });

  it("light the picture that comes next, and once it is picked out the one to hang it with", () => {
    const lit = pad(game("telling", 1, { ...seed, lit: true }));
    expect([looks(lit), lit.go!.glow]).toEqual([["plain", "plain", "glow"], false]);
    const picked = pad(game("telling", 1, { ...seed, lit: true, pick: 2 }));
    expect([looks(picked), picked.go!.glow]).toEqual([["plain", "plain", "plain"], true]);
    // The one that comes next may be where the choice would begin: it is lit all the same, for it is not picked out.
    const first = pad(game("telling", 1, { ...seed, lit: true, pick: 2, chosen: null }));
    expect([looks(first), first.go!.glow]).toEqual([["plain", "plain", "glow"], false]);
    expect(looks(pad(game("telling", 1, { ...seed, hung: 1 })))).toEqual(["plain", "plain", "away"]);
  });

  it("go on to the next picture while the tapestry tells the story", () => {
    const telling = pad(game("telling", 1, { ...seed, hung: 3, phase: "rest", telling: 1 }));
    expect(telling.picks).toEqual([]);
    expect(telling.go).toMatchObject({ press: "go", label: "Go on" });
  });
});

describe("the buttons of the Castle Library", () => {
  it("have the books by their words, and an empty place where one has gone up on the shelf", () => {
    const books = pad(game("shelving", 1, { task: "first", shelf: ["apple"], trolley: ["moon", null, "sun", "kite"] }));
    expect(books.kind).toBe("books");
    expect(books.picks.map((p) => [p.at, p.letters, p.look])).toEqual([[0, "moon", "plain"], [1, "", "away"], [2, "sun", "plain"], [3, "kite", "plain"]]);
    expect(looks(pad(game("shelving", 1, { task: "first", shelf: ["apple"], trolley: ["moon", null, "sun", "kite"], lit: true })))).toEqual(["plain", "away", "plain", "glow"]);
  });

  it("go along the shelf to the place of one more book, and put it there", () => {
    const gap = { task: "gap", shelf: ["apple", "cat", "fox", "sun"], trolley: ["dog"] } as const;
    const at = (pick: number, lit = false) => pad(game("shelving", 2, { ...gap, pick, lit }));
    expect(at(0)).toMatchObject({ kind: "gaps", picks: [], along: { left: { press: "left", ready: false }, right: { press: "right", ready: true } }, go: { press: "go", label: "Put it here" } });
    expect(at(4).along).toMatchObject({ left: { ready: true }, right: { ready: false } });
    const glows = (p: CastlePad) => [p.along!.left.glow, p.go!.glow, p.along!.right.glow];
    // It belongs between the cat and the fox.
    expect([0, 1, 2, 3, 4].map((pick) => glows(at(pick, true)))).toEqual([[false, false, true], [false, false, true], [false, true, false], [true, false, false], [true, false, false]]);
    expect(glows(at(0))).toEqual([false, false, false]);
    // The shelf is there to be read, with the book at the place that is picked: that is how it would stand.
    expect([0, 2, 4].map((pick) => at(pick).shelf)).toEqual([0, 2, 4].map((pick) => ({ books: ["apple", "cat", "fox", "sun"], held: "dog", at: pick })));
    expect(pad(game("shelving", 1, { task: "first", shelf: ["apple"], trolley: ["moon", null, "sun", "kite"] })).shelf).toBeNull();
    expect(pad(game("shelving", 2, { task: "gap", shelf: ["apple", "cat", "dog", "fox", "sun"], trolley: [null], phase: "rest" }))).toMatchObject({ picks: [], along: null, go: null, shelf: null });
  });
});

describe("the card of each of the castle's games", () => {
  it("has the order word for word, in as many parts as there are things to do, and ticks off what is done", () => {
    for (const round of [1, 2, 3]) for (const seed of [1, 2, 3, 4, 5, 6]) {
      const g = game("reading", round, {}, seed);
      const { who, lines, ask, picture, word } = card(g);
      expect([who, ask, picture, word]).toEqual(["tabitha", null, null, []]);
      expect(lines.map((l) => l.text).join(" ")).toBe(orderText(orderNow(stateOf<"reading">(g))));
      expect(lines).toHaveLength(round === 3 ? 2 : 1);
      expect(lines.map((l) => l.done)).toEqual(lines.map(() => false));
      if (round < 3) continue;
      const step = card(game("reading", 3, { step: 1 }, seed));
      expect(step.lines.map((l) => l.done)).toEqual([true, false]);
      expect(card(game("reading", 3, { step: 1, phase: "rest" }, seed)).lines.map((l) => l.done)).toEqual([true, true]);
    }
  });

  it("has the picture of the word to spell, a place for each of its parts, and no letter before it is stepped on", () => {
    const shed = { word: "shed", parts: ["sh", "e", "d"], stones: [["sh", "dr", "fr"], ["e", "a", "o"], ["d", "r", "m"]], across: 0, way: [] } as const;
    const start = card(game("spelling", 2, shed));
    expect(start).toMatchObject({ who: "cordelia", ask: "Spell the word in the picture!", picture: "shed", lines: [] });
    expect(start.word).toEqual([{ letters: "", wide: 2, now: true }, { letters: "", wide: 1, now: false }, { letters: "", wide: 1, now: false }]);
    expect(JSON.stringify(castleView(game("spelling", 2, shed), false)!.card!.word)).not.toMatch(/sh|"e"|"d"/);
    expect(card(game("spelling", 2, { ...shed, across: 1, way: [0] })).word).toEqual([{ letters: "sh", wide: 2, now: false }, { letters: "", wide: 1, now: true }, { letters: "", wide: 1, now: false }]);
    expect(card(game("spelling", 2, { ...shed, across: 3, way: [0, 0, 0], phase: "rest" })).word.map((b) => b.letters)).toEqual(["sh", "e", "d"]);
    // Where only the middle is missing, both ends are there to be read.
    const sheep = card(game("spelling", 3, { word: "sheep", parts: ["sh", "ee", "p"], stones: [["", "sh", ""], ["ee", "oo", "ai"], ["", "p", ""]], across: 1, way: [1] }));
    expect(sheep).toMatchObject({ ask: "Which letters go in the middle?", picture: "sheep", word: [{ letters: "sh", now: false }, { letters: "", wide: 2, now: true }, { letters: "p", now: false }] });
  });

  it("has the tower's word with its picture to rhyme with, and the letter that is to be changed marked", () => {
    const hang = { task: "hang", family: "at", word: "cat", offers: ["dog", "hat", "sun", "bat"], done: [] } as const;
    expect(card(game("rhyming", 1, hang))).toMatchObject({ who: "percy", ask: "Find two words that rhyme!", picture: "cat", word: [{ letters: "cat", wide: 3, now: false }], lines: [] });
    expect(card(game("rhyming", 1, { ...hang, done: [1] })).ask).toBe("Find one more that rhymes!");
    const odd = card(game("rhyming", 2, { task: "odd", word: "", offers: ["bat", "hat", "pig", "cat"], done: [] }));
    expect(odd).toMatchObject({ ask: "Three of these rhyme. Which is the odd one out?", picture: null, word: [], lines: [] });
    const change = { task: "change", family: "ake", word: "snake", offers: ["c", "l", "d", "g"], done: [] } as const;
    expect(card(game("rhyming", 3, change))).toMatchObject({ ask: "Change the first letter!", picture: "snake", word: [{ letters: "sn", wide: 2, now: true }, { letters: "ake", wide: 3, now: false }] });
    expect(card(game("rhyming", 3, { ...change, word: "cake", was: ["snake"], done: [0] }))).toMatchObject({ ask: "Now make one more!", picture: "cake", word: [{ letters: "c" }, { letters: "ake" }] });
  });

  it("has Percy's verse in its two lines while he says it", () => {
    for (const { end, verse, words } of FAMILIES) {
      const { lines, ask, word } = card(game("rhyming", 1, { task: "hang", family: end, word: words[0], phase: "rest" }));
      expect(lines.map((l) => l.text)).toEqual([...verse]);
      expect([ask, word]).toEqual([null, []]);
    }
  });

  it("has the sentence of the picture that is picked out, and of the one the tapestry is telling", () => {
    const seed = { story: "seed", lines: ["First Hen put a seed in a pot.", "Then a green shoot came up.", "At last a big yellow flower opened."], laid: [1, 2, 0], hung: 0, pick: 0, chosen: 0 };
    expect(card(game("telling", 1, seed))).toMatchObject({ who: "walter", ask: "Which comes first?", lines: [{ text: "Then a green shoot came up.", done: false }], word: [], picture: null });
    expect(card(game("telling", 1, { ...seed, pick: 2 })).lines[0].text).toBe("First Hen put a seed in a pot.");
    // Until the child picks one out it says how that is done, where the sentence is going to be.
    expect(card(game("telling", 1, { ...seed, chosen: null }))).toMatchObject({ ask: "Which comes first?", lines: [{ text: "Tap a picture to read it!", done: false }] });
    expect(card(game("telling", 1, { ...seed, hung: 1 })).ask).toBe("Which one now?");
    expect(card(game("telling", 1, { ...seed, hung: 2 })).ask).toBe("Which comes at last?");
    const told = (telling: number) => card(game("telling", 1, { ...seed, hung: 3, phase: "rest", telling }));
    expect(told(0)).toMatchObject({ ask: null, lines: [{ text: "The Seed" }] });
    expect(told(2).lines[0].text).toBe("Then a green shoot came up.");
    // A page of a book: the picture that belongs to the sentence, and the first one with the title, as on a cover.
    const story = STORIES.find((s) => s.id === "seed")!;
    const pages = storyPictures(story, 3).map((at) => `seed:${at}`);
    expect([0, 1, 2, 3].map((telling) => told(telling).picture)).toEqual([pages[0], ...pages]);
  });

  it("has the alphabet to look things up in, and the one more book that is to find its place", () => {
    const first = card(game("shelving", 1, { task: "first", shelf: [], trolley: ["moon", "apple", "sun", "kite"] }));
    expect(first).toMatchObject({ who: "pandora", ask: "Which comes first in the alphabet?", alphabet: "", word: [] });
    expect(card(game("shelving", 1, { task: "first", shelf: ["apple"], trolley: ["moon", null, "sun", "kite"] })).ask).toBe("What comes next in the alphabet?");
    expect(card(game("shelving", 3, { task: "second", shelf: [], trolley: ["boat", "bat", "sun", "bug"] })).ask).toBe("Which comes first? Look at the second letter too!");
    const gap = { task: "gap", shelf: ["apple", "cat", "fox", "sun"], trolley: ["dog"] } as const;
    expect(card(game("shelving", 2, gap))).toMatchObject({ ask: "Where does this book go?", word: [], alphabet: "" });
    // With the help, the letters that tell are lit in it: the second ones, for as long as two that start the same are the next.
    const second = { task: "second", shelf: ["apple"], trolley: ["boat", null, "bat", "sun"], lit: true } as const;
    expect(card(game("shelving", 3, second))).toMatchObject({ ask: "What comes next? Look at the second letter too!", alphabet: "oa" });
    expect(card(game("shelving", 3, { ...second, shelf: ["apple", "bat"], trolley: ["boat", null, null, "sun"] })).alphabet).toBe("bs");
    expect(card(game("shelving", 2, { ...gap, lit: true })).alphabet).toBe("d");
    expect(card(game("shelving", 1, { task: "first", shelf: ["apple"], trolley: ["moon", null, "sun", "kite"], lit: true })).alphabet).toBe("msk");
    expect(castleView(game("shelving", 1, { task: "first", shelf: ["apple", "kite", "moon", "sun"], trolley: [null, null, null, null], phase: "rest" }), true)!.card).toBeNull();
    for (const id of ["reading", "spelling", "rhyming", "telling"] as const) expect(card(game(id, 1)).alphabet).toBeNull();
  });

  it("has a speaker wherever the game can speak, lit once the child has been quiet for a while", () => {
    for (const id of ["reading", ...WORDS] as const) for (const round of [1, 2, 3]) {
      expect(card(game(id, round)).speaker, id).toBe("plain");
      expect(card(game(id, round), false).speaker, id).toBeNull();
      expect(card(game(id, round, { played: 3 + TOLD_AGAIN, told: 3 + TOLD_AGAIN })).speaker, id).toBe("glow");
      // Once the help is lit it is the one thing that glows.
      expect(card(game(id, round, { played: 3 + TOLD_AGAIN, told: 3 + TOLD_AGAIN, lit: true })).speaker, id).toBe("plain");
    }
  });

  it("lights the speaker as soon as a picture's sentence is there to be read, all through a round's first story", () => {
    for (const round of [1, 2, 3]) {
      const speaker = (state: object) => card(game("telling", round, state)).speaker;
      expect(speaker({}), `round ${round}`).toBe("plain");
      expect(speaker({ chosen: 3 })).toBe("glow");
      expect(speaker({ chosen: 3, right: 1 })).toBe("plain");
      expect(speaker({ chosen: 3, lit: true })).toBe("plain");
    }
  });

  it("lights the speaker in a real round when the child has been asked again, and not before", () => {
    for (const play of WORD_GAMES) {
      const { heard } = playWords(play, 1, 9, "quiet", { most: 24 });
      const asked = heard.findIndex((h) => h.event.type === "ask");
      const again = heard.findIndex((h) => h.event.type === "remind");
      expect(again, play.id).toBeGreaterThan(asked);
      const speaker = (at: number) => castleView({ id: play.id, state: heard[at].state } as unknown as ActivityGame, true)!.card!.speaker;
      expect([speaker(asked), speaker(again)], play.id).toEqual(["plain", "glow"]);
    }
  });

  it("is not there before anything is asked, nor once the round is over", () => {
    for (const id of CASTLE_GAMES) for (const round of [1, 2, 3]) {
      expect(castleView(startActivity(id, round, 5, 0), true)!.card, id).toBeNull();
      if (id !== "galloping") for (const phase of ["finish", "done"] as const) expect(castleView(game(id, round, { phase }), true)!.card, `${id} ${phase}`).toBeNull();
    }
    expect(castleView(startActivity("planting", 1, 5, 0), true)).toBeNull();
  });
});

describe("on Domino's back", () => {
  it("shows the lap and the place in the Gallop, as at the Canyon Cup, and no ticks beside them", () => {
    let seen = 0;
    rideRace(2, 4, skilled, {
      look: (state) => {
        if (Math.round(state.played * 60) % 300 !== 0) return;
        const view = activityView(session({ id: "galloping", state } as ActivityGame), true);
        expect(view.race).toMatchObject({ laps: 2, karts: state.riders.length + 1, place: placeNow(state), home: state.place !== null });
        expect(view.race!.lap).toBeGreaterThanOrEqual(1);
        expect(view.race!.lap).toBeLessThanOrEqual(2);
        expect(view.tally).toBeNull();
        expect(view.castle!.rein).toBe(jumpNow(state) ? "jump" : null);
        seen++;
      },
    });
    expect(seen).toBeGreaterThan(8);
    // Lined up a little behind the start he is about to ride the first lap, and over the finish he has ridden the last.
    const lined = game("galloping", 2);
    expect(stateOf<"galloping">(lined).progress).toBeLessThan(0);
    expect(activityView(session(lined), true).race!.lap).toBe(1);
    expect(activityView(session(game("galloping", 2, { progress: 2 * COURSE_LAP + 1 })), true).race!.lap).toBe(2);
    // Royal Orders has its ticks, and nobody to race.
    const orders = activityView(session(game("reading", 1)), true);
    expect([orders.race, orders.tally]).toEqual([null, { done: 0, need: 4 }]);
  });

  it("lights the one of Domino's buttons that is to be pressed, and never two", () => {
    const rein = (g: ActivityGame) => castleView(g, true)!.rein;
    expect(rein(game("galloping", 1, { phase: "race" }))).toBeNull();
    expect(rein(game("galloping", 1, { phase: "race", waiting: true }))).toBe("go");
    // Lost, he is shown the side to steer to, but a jump or Go comes first.
    expect((["left", "right", "on"] as const).map((shown) => rein(game("galloping", 1, { phase: "race", shown })))).toEqual(["left", "right", null]);
    expect(rein(game("galloping", 1, { phase: "race", waiting: true, shown: "left" }))).toBe("go");
    expect(rein(game("reading", 1))).toBeNull();
    // She stands in the middle of the meadow while the way to a fence is shown.
    const orders: Order[] = [{ steps: [{ do: "jump", what: "moon" }] }];
    expect(rein(game("reading", 1, { phase: "play", said: true, lit: true, orders }))).toBe("go");
    expect(rein(game("reading", 1, { phase: "play", said: true, lit: false, orders }))).toBeNull();
    for (const id of ["spelling", "rhyming", "telling", "shelving"] as const) expect(rein(game(id, 1, { lit: true })), id).toBeNull();
  });

  it("points the way back to the course, and to what an order asks for once help is there", () => {
    const race = game("galloping", 1, { phase: "race" });
    expect(activityView(session(race), true).task).toBeNull();
    const lost = game("galloping", 1, { phase: "race", astray: true });
    expect(activityView(session(lost), true).task).toEqual({ who: "leo", words: "This way round!", sum: null, way: true });
    const s = stateOf<"galloping">(lost);
    const to = gallopGuide(s);
    expect(wayGuide(lost)!.yaw).toBeCloseTo(Math.atan2(to.x - s.pony.kart.x, to.z - s.pony.kart.z), 6);

    const order = { orders: [{ steps: [{ do: "stop", where: "hay" }] }], turn: 0, step: 0 } as const;
    expect(card(game("reading", 1, order)).way).toBe(false);
    expect(wayGuide(game("reading", 1, order))).toBeNull();
    const lit = game("reading", 1, { ...order, lit: true });
    expect(card(lit).way).toBe(true);
    const { x, z } = stateOf<"reading">(lit).pony.kart;
    expect(wayGuide(lit)!.yaw).toBeCloseTo(Math.atan2(ORDER_PLACES.hay.x - x, ORDER_PLACES.hay.z - z), 6);
  });

  it("has a wheel and three buttons for whoever rides about between the games, and says how to get down", () => {
    expect(ponyHints(null)).toEqual(keyHints("galloping"));
    expect(ponyHints("kart-out")).toEqual([...keyHints("galloping"), { keys: ["E"], what: "Hop down" }]);
    expect(ponyHints("talk")).toEqual(ponyHints(null));
    // Whoa and Go are buttons of her own, not a kart's pedals.
    expect(pedalsFor("pony")).toEqual([]);
  });
});

describe("the castle's view as a whole", () => {
  it("has a picture for everything it shows", () => {
    for (const id of WORDS) for (const round of [1, 2, 3]) for (let seed = 0; seed < 40; seed++) {
      const view = castleView(game(id, round, {}, seed), true)!;
      for (const name of [view.card?.picture, ...view.pad.picks.map((p) => p.picture)]) {
        if (!name) continue;
        const [what, at] = name.split(":");
        const { layers } = at === undefined ? pictureOf(what) : storyPictureOf(what, Number(at));
        expect(layers.length, name).toBeGreaterThan(1);
      }
    }
  });

  it("stays the same from one frame to the next while nothing on the screen changes, and is steered only while a round is played", () => {
    for (const id of CASTLE_GAMES) {
      const g = game(id, 1);
      const later = { ...g, state: { ...g.state, played: 3.7, time: 3.7 } } as ActivityGame;
      expect(JSON.stringify(activityView(session(later), true)), id).toBe(JSON.stringify(activityView(session(g), true)));
      expect(padNow(activityView(session(g), true)), id).toBe(id === "galloping" || id === "reading" ? "pony" : "castle");
      expect(padNow(activityView(session(g, "round-complete"), true)), id).toBeNull();
    }
    expect(activityView(session(startActivity("planting", 1, 5, 0)), true).castle).toBeUndefined();
  });
});
