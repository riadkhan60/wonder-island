import { describe, expect, it } from "vitest";
import { STANDING, atRandom, byKeys, playCity } from "@/test/cityGames";
import { GEAR_WORKS, HANGAR, TOWER, WORKSHOP } from "@/game/world/city/layout";
import { GLASS_GARDEN_SITE, PARK_GEAR_SITE } from "@/game/world/city/sites";
import { CITY_GAMES, type CityGameId } from "@/game/world/types";
import { getWorld } from "@/game/world/worlds";
import { activityWords, againWords, type ActionWords } from "./actionWords";
import { startCity, type CityEvent, type CityGame } from "./cityGames";
import { cityWords, ruleWords } from "./cityWords";
import { npcDialog } from "./dialogs";
import { GEAR_TEETH, type GearEvent } from "./gearTrain";
import { HOVER_RACERS, type HoverCupEvent } from "./hoverCup";
import { MINIGAMES } from "./minigames";
import { jobAction, jobAsk, jobLine, welcomeLine } from "./narration";
import { BADGES, completeMission, completePuzzleRound, createProgress, findLittleOne, startMission } from "./progression";
import { ordersHint, type OrderCard, type OrdersEvent, type OrdersMiss, type OrdersState } from "./robotOrders";
import { METAL, SPARK_THINGS, lampsNow, type LampId, type SparkEvent } from "./brightSparks";
import { SORT_FEATURES, fits, type SortFeature, type SortRule, type SortThing } from "./sortMachine";

type Heard = [CityEvent, CityGame];

/** Every kind of thing that happens in the five standing games, played well, anyhow and not at all. */
const standing = (): Heard[] =>
  STANDING.flatMap((id) =>
    ([1, 2, 3] as const).flatMap((round) =>
      [2, 5, 9].flatMap((seed) => [
        ...playCity(startCity(id, round, seed, 0), 300, byKeys).heard,
        ...playCity(startCity(id, round, seed, 0), 90, atRandom(seed), {}, 0.7).heard,
        ...playCity(startCity(id, round, seed, 0), 45).heard,
      ]),
    ),
  );

const cup = (event: HoverCupEvent): Heard => [{ game: "hovering", event }, startCity("hovering", 1, 1, 0)];
/** Everything a race can tell of, one of each. */
const RACE: readonly HoverCupEvent[] = [
  { type: "ready" },
  { type: "steady" },
  { type: "go" },
  { type: "lap", lap: 1, last: false },
  { type: "lap", lap: 2, last: false },
  { type: "lap", lap: 2, last: true },
  { type: "lap", lap: 3, last: true },
  ...HOVER_RACERS.map((passed, i): HoverCupEvent => ({ type: "place", place: i + 1, was: i + 2, passed })),
  { type: "place", place: 4, was: 3, passed: null },
  { type: "nudge", racer: "kora", x: 0, z: 0, speed: 3 },
  { type: "hover", event: { type: "boost", x: 0, z: 0, strip: 1 } },
  ...(["left", "right", "zigzag"] as const).map((way): HoverCupEvent => ({ type: "bend", way })),
  { type: "canal" },
  { type: "over" },
  { type: "wet" },
  { type: "skipped", lap: 2 },
  ...(["go", "back", "turn", "road"] as const).map((hint): HoverCupEvent => ({ type: "hint", hint })),
  { type: "home", racer: "jett", placing: 1 },
  { type: "flag" },
  ...Array.from({ length: 8 }, (_, i): HoverCupEvent => ({ type: "finish", placing: i + 1, racers: 8 })),
  { type: "done", placing: 3, passed: true, boosts: 4 },
];

const all: Heard[] = [...standing(), ...RACE.map(cup)];
const said = ([event, game]: Heard): string | null => cityWords(event, game)?.line ?? null;

/** Every line there is, once. */
const lines = (() => {
  const seen = new Map<string, { kind: string; type: string; words: ActionWords }>();
  for (const heard of all) {
    const words = cityWords(heard[0], heard[1]);
    const kind = `${heard[0].game} ${heard[0].event.type}`;
    if (words) seen.set(`${kind}|${words.line}`, { kind, type: heard[0].event.type, words });
  }
  return [...seen.values()];
})();

describe("the words of the city's games", () => {
  it("say something of every kind of thing, or nothing of it on purpose", () => {
    const quiet = new Set<string>();
    const spoken = new Set<string>();
    for (const heard of all) (said(heard) ? spoken : quiet).add(`${heard[0].game} ${heard[0].event.type}`);
    // Of these something is said only sometimes: the first lap begins with the word go, and a place is told of when a friend is passed; the last flower to wake has the words for the turn that is done, and a gear on its peg is seen.
    const sometimes = ["beaming wake", "gearing put", "hovering lap", "hovering place"];
    expect([...spoken].filter((kind) => quiet.has(kind)).sort()).toEqual(sometimes);
    expect([...quiet].filter((kind) => !spoken.has(kind)).sort()).toEqual(
      [
        ...["catch", "done", "end", "pick"].map((t) => `beaming ${t}`),
        ...["done", "end", "pick", "send", "step", "take"].map((t) => `coding ${t}`),
        // The bell must be heard: nobody talks while it rings.
        ...["done", "end", "pick", "ring", "round", "say", "take", "turn"].map((t) => `gearing ${t}`),
        ...["done", "home", "hover", "nudge"].map((t) => `hovering ${t}`),
        ...["choose", "done", "end", "in", "pick", "send"].map((t) => `sifting ${t}`),
        ...["done", "end", "flick", "lamp", "lift", "pass", "pick", "put", "stop", "take", "throw"].map((t) => `wiring ${t}`),
      ].sort(),
    );
    for (const id of STANDING) for (const type of ["ask", "remind", "right", "finish"]) expect([...spoken]).toContain(`${id} ${type}`);
    for (const id of ["coding", "gearing", "wiring", "sifting"]) for (const type of ["nudge", "other"]) expect([...spoken]).toContain(`${id} ${type}`);
  });

  it("are short and kind, and never tell a child they are wrong", () => {
    expect(lines.length).toBeGreaterThan(150);
    for (const { kind, words } of lines) {
      const label = `${kind}: ${words.line}`;
      expect(words.line.length, label).toBeLessThanOrEqual(60);
      expect(words.line, label).toMatch(/^[A-Z]/);
      expect(words.line, label).toMatch(/[!?.…]$/);
      expect(words.line, label).not.toMatch(/\b(wrong|fail|failed|lose|lost|bad|no|missed|mistake|oops|stupid|silly|broken|hurry|quick|quickly|laser|plug|socket|shock)\b/i);
      // "Not" is a word of the last kind of rule, "round, but not striped", and stands nowhere else.
      if (!kind.startsWith("sifting")) expect(words.line, label).not.toMatch(/\bnot\b/i);
      expect(words.line, label).not.toMatch(/undefined|NaN|null|\d|  /);
    }
  });

  it("ask as a call, cheer as a cheer, and hold help out as help", () => {
    for (const { kind, type, words } of lines) {
      const label = `${kind}: ${words.line}`;
      // What is asked stands on the friend's card. In the race there is none, so what Jett calls out is written like everything else, and fades.
      expect(words.tone === "call", label).toBe(type === "ask");
      if (["ready", "steady", "go", "bend", "canal"].includes(type)) expect(words.tone, label).toBe("go");
      if (type === "finish") expect(words.tone, label).toBe("cheer");
      if (["remind", "hint", "dark"].includes(type)) expect(words.tone, label).toBe("help");
      if (["other", "nudge", "wet", "skipped"].includes(type)) expect(words.tone, label).toBe("oops");
      if (["right", "over", "wake", "half"].includes(type)) expect(words.tone, label).toBe("good");
    }
  });

  it("begin each round with what it is about, and are new for each round", () => {
    for (const id of STANDING) {
      const asks = [1, 2, 3].map((round) => {
        const { heard } = playCity(startCity(id, round, 5, 0), 0.5);
        const ask = heard.find(([event]) => event.event.type === "ask")!;
        return said(ask)!;
      });
      expect(new Set(asks).size, id).toBe(3);
    }
    // The lamps run on a toy battery, and Greta says so.
    expect(said(playCity(startCity("wiring", 1, 5, 0), 0.5).heard[0])).toMatch(/toy battery/);
  });

  it("cheer at the end of a round only for what is to be seen there: nothing shines beside a lamp that was to stay dark, and one robot is not called all of them", () => {
    const untrue: string[] = [];
    let dark = 0;
    for (const id of ["wiring", "coding"] as const) for (const round of [1, 2, 3]) for (let seed = 1; seed <= 6; seed++) {
      const heard = playCity(startCity(id, round, seed, 0), 300, byKeys).heard.find(([event]) => event.event.type === "finish")!;
      const [, game] = heard;
      const line = said(heard)!;
      const label = `${id}, round ${round}, ${seed}: ${line}`;
      if (game.id === "wiring" && lampsNow(game.state).some((lamp) => !lamp.lit)) {
        dark++;
        if (/shin|light|\blit\b/i.test(line)) untrue.push(label);
      }
      if (game.id === "coding" && game.state.board.robots.length === 1 && /\ball\b/i.test(line)) untrue.push(label);
    }
    expect(dark).toBeGreaterThan(5);
    expect(untrue).toEqual([]);
  });

  it("do not ask or cheer in the very words that were said a moment before", () => {
    const calls = (line: string) => line.split(/(?<=[!?.]) /);
    const twice = new Set<string>();
    let next = 0;
    for (const id of STANDING) for (const round of [1, 2, 3]) for (let seed = 1; seed <= 6; seed++) {
      let before = "";
      for (const heard of playCity(startCity(id, round, seed, 0), 300, byKeys).heard) {
        const line = said(heard);
        if (line === null) continue;
        if (["ask", "finish"].includes(heard[0].event.type) && before) {
          next++;
          if (calls(line).some((one) => calls(before).includes(one))) twice.add(`${id}, round ${round}: ${before} ${line}`);
        }
        before = line;
      }
    }
    expect(next).toBeGreaterThan(200);
    expect([...twice]).toEqual([]);
  });

  it("say after a quiet while first what the game is about, and then which button to press", () => {
    for (const id of STANDING) {
      for (const round of [1, 2, 3]) {
        const reminds = playCity(startCity(id, round, 5, 0), 45).heard.filter(([event]) => event.event.type === "remind");
        expect(reminds.length, `${id} ${round}`).toBeGreaterThanOrEqual(2);
        const [plain, next] = reminds.map(said);
        expect(plain, `${id} ${round}`).not.toBe(next);
        expect(next, `${id} ${round}: ${next}`).toMatch(/glowing|now (turn|press)|take|hold/i);
      }
    }
  });

  it("say nothing in another game", () => {
    const games = CITY_GAMES.map((id: CityGameId) => startCity(id, 1, 4, 0));
    for (const heard of all.slice(0, 400)) for (const game of games) if (game.id !== heard[0].game) expect(cityWords(heard[0], game)).toBeNull();
  });
});

describe("the words of the Hover Cup", () => {
  const race = (event: HoverCupEvent) => said(cup(event));

  it("are waved off, call the bends as the road goes, and tell of the last lap", () => {
    expect([race({ type: "ready" }), race({ type: "steady" }), race({ type: "go" })]).toEqual(["Ready…", "Steady…", "Go! Off we glide!"]);
    expect(race({ type: "bend", way: "left" })).toBe("Left bend! Turn in early!");
    expect(race({ type: "bend", way: "zigzag" })).toBe("Zigzag! Left, then right, then left!");
    expect(race({ type: "canal" })).toMatch(/canal.*Hop/);
    expect(race({ type: "lap", lap: 1, last: false })).toBeNull();
    expect(race({ type: "lap", lap: 2, last: false })).toBe("Lap two! Round we go!");
    expect(race({ type: "lap", lap: 3, last: true })).toBe("The last lap! Once more round the city!");
  });

  it("name the friend who was passed and the place, and cheer for every place at the end", () => {
    expect(race({ type: "place", place: 3, was: 4, passed: "kora" })).toBe("Past Kora! Third now!");
    expect(race({ type: "place", place: 1, was: 2, passed: "jett" })).toBe("Past Jett! First now!");
    expect(race({ type: "place", place: 5, was: 4, passed: null })).toBeNull();
    expect(race({ type: "finish", placing: 1, racers: 8 })).toBe("First! What a race!");
    expect(race({ type: "finish", placing: 8, racers: 8 })).toBe("Home! What a race round the city!");
  });

  it("tell what to hold, and which way", () => {
    expect(race({ type: "hint", hint: "go" })).toMatch(/Hold Go/);
    expect(race({ type: "hint", hint: "back" })).toMatch(/Hold Back/);
    expect(race({ type: "hint", hint: "turn" })).toMatch(/Turn round/);
    expect(race({ type: "hint", hint: "road" })).toMatch(/arrow/);
  });
});

describe("the words of Robot Orders", () => {
  const orders = (event: OrdersEvent, round = 1) => said([{ game: "coding", event }, startCity("coding", round, 3, 0)]);

  it("say each card as it is laid, so that nobody has to read it", () => {
    expect((["forward", "left", "right", "until"] as const).map((card) => orders({ type: "lay", card, at: 0 }))).toEqual(["Forward!", "Turn left!", "Turn right!", "On until something is in the way!"]);
  });

  it("call a row that is not right yet a prototype, and say what it did", () => {
    const why: Record<OrdersMiss, RegExp> = { one: /One is home/, still: /stayed/, beyond: /past.*fewer/, past: /past.*Change/, bump: /bump|in the way/i, elsewhere: /somewhere/ };
    const told = (Object.keys(why) as OrdersMiss[]).map((miss) => {
      const line = orders({ type: "other", why: miss })!;
      expect(line, miss).toMatch(why[miss]);
      return line;
    });
    expect(new Set(told).size).toBe(6);
    expect(told.some((line) => /prototype/i.test(line))).toBe(true);
  });

  it("send a child with a full row, or with the right one, to the Go button, and never ask them for another card or to take one back first", () => {
    const orders = (id: number, row: (state: OrdersState) => readonly OrderCard[]) => {
      const game = startCity("coding", id, 3, 0);
      if (game.id !== "coding") throw new Error("not the yard");
      return { ...game, state: { ...game.state, asked: true, row: row(game.state) } };
    };
    const hears = (game: ReturnType<typeof orders>, event: OrdersEvent) => said([{ game: "coding", event }, game])!;
    for (const round of [1, 2, 3]) {
      const right = orders(round, (state) => state.answers[0]);
      const full = orders(round, (state) => Array.from({ length: state.board.slots }, () => "left" as const));
      expect(ordersHint(right.state)).toEqual({ kind: "go" });
      expect(hears(right, { type: "remind", plain: true, hint: { kind: "go" } }), `${round}`).toMatch(/^Press Go/);
      expect(hears(full, { type: "nudge", why: "full" })).toMatch(/full.*Press Go, or take/);
      if (round === 1) expect(hears(full, { type: "remind", plain: true, hint: ordersHint(full.state) })).toMatch(/^Press Go/);
    }
    // With room for another, and not there yet, it is one or the other.
    const begun = orders(1, () => ["left"]);
    expect(hears(begun, { type: "remind", plain: true, hint: { kind: "lay", card: "forward" } })).toMatch(/next card, or press Go/);
  });

  it("tell of the row that is done three times over, and of the two robots with one row", () => {
    const ask = (round: number) => said(playCity(startCity("coding", round, 3, 0), 0.4).heard[0])!;
    expect(ask(1)).toMatch(/Tock/);
    expect(ask(2)).toMatch(/three times/);
    expect(ask(3)).toMatch(/Tock and Tick/);
  });
});

describe("the words of the Gear Train", () => {
  const gears = (event: GearEvent, round = 1) => said([{ game: "gearing", event }, startCity("gearing", round, 3, 0)]);
  const wish = (rings: number, turns: number) => ({ rings, turns });

  it("ask for the bell just as it is to ring", () => {
    const ask = (rings: number, turns: number) => gears({ type: "ask", round: 3, turn: 0, first: true, pegs: 5, length: 5, prize: null, wish: wish(rings, turns) }, 3);
    expect(ask(2, 1)).toBe("Ring the bell twice in one turn of the handle!");
    expect(ask(1, 1)).toBe("Ring the bell once in one turn of the handle!");
    expect(ask(1, 2)).toBe("Ring the bell once in two turns of the handle!");
    expect(ask(1, 4)).toBe("Ring the bell once in four turns of the handle!");
    expect(ask(4, 1)).toBe("Ring the bell four times in one turn of the handle!");
  });

  it("send the child to a smaller gear when the bell rang too seldom, and to a bigger one when it rang too often", () => {
    // A bell rings once each time its gear goes round, so with a handle of 16 teeth a gear of 8 rings it twice in a turn.
    for (const handle of [8, 16, 32]) {
      for (const want of GEAR_TEETH[3]) {
        for (const put of GEAR_TEETH[3]) {
          if (put === want) continue;
          const turns = Math.max(1, want / handle);
          const line = gears({ type: "other", why: "bell", rings: Math.floor((handle * turns) / put), turns, wish: wish((handle * turns) / want, turns) }, 3)!;
          expect(line, `${handle}: ${put} for ${want}`).toMatch(put > want ? /smaller gear/ : /bigger gear/);
          expect(line).not.toMatch(put > want ? /bigger/ : /smaller/);
        }
      }
    }
  });

  it("say why the train stopped, and that gears that touch turn opposite ways, in the words of the help", () => {
    expect(gears({ type: "other", why: "empty", peg: 2 })).toMatch(/empty peg/);
    expect(gears({ type: "other", why: "small", peg: 2 })).toMatch(/bigger/);
    expect(gears({ type: "other", why: "big", peg: 2 })).toMatch(/smaller/);
    expect(gears({ type: "other", why: "way", way: 1, length: 4 }, 2)).toMatch(/Gears that touch turn opposite ways!/);
  });
});

describe("the words of Bright Sparks", () => {
  const sparks = (event: SparkEvent, round = 1) => said([{ game: "wiring", event }, startCity("wiring", round, 3, 0)]);

  it("ask for a thing to be taken out again where there is one, for a link in the first round and for a switch in the third", () => {
    const told = (round: number, change: object) => {
      const game = playCity(startCity("wiring", round, 5, 0), 0.5).game;
      if (game.id !== "wiring") throw new Error("not the board");
      const state = { ...game.state, ...change };
      return cityWords({ game: "wiring", event: { type: "remind", plain: false, hint: { kind: "place", place: 0, on: false } } } as never, { ...game, state } as never)?.line;
    };
    expect(told(1, {})).toBe("Open the glowing gap again!");
    expect(told(2, {})).toBe("Take the glowing thing out again!");
    expect(told(3, {})).toBe("Open the glowing switch again!");
  });

  it("name every thing in the box", () => {
    for (const thing of SPARK_THINGS) {
      expect(sparks({ type: "lay", thing, place: 0 }, 2)).toMatch(/^(A|An|Some) [a-z ]+!$/);
      const stopped = sparks({ type: "other", why: "thing", thing, leg: "there" }, 2)!;
      const lit = sparks({ type: "other", why: "lit", thing }, 2)!;
      const name = sparks({ type: "lay", thing, place: 0 }, 2)!.replace(/^(A|An|Some) /, "").replace("!", "");
      expect(stopped).toContain(name);
      expect(lit).toContain(name);
    }
  });

  it("say which way the gap is on, and which lamps are to change", () => {
    expect(sparks({ type: "other", why: "gap", place: 0, leg: "there" })).toMatch(/way there/);
    expect(sparks({ type: "other", why: "gap", place: 0, leg: "back" })).toMatch(/way back/);
    const lamps = (lit: LampId[], wish: LampId[]) => sparks({ type: "other", why: "lamps", lit, wish }, 3);
    expect(lamps([], ["star"])).toBe("All dark still! Try another switch!");
    expect(lamps(["star", "moon"], ["star"])).toBe("The moon is lit as well. Open a switch!");
    expect(lamps(["star", "moon"], ["moon"])).toBe("The star is lit as well. Open a switch!");
    expect(lamps(["star"], ["star", "moon"])).toBe("The moon is still dark. Try another switch!");
    expect(lamps(["moon"], ["star"])).toBe("That lit the moon. Now for the star!");
    expect(lamps(["star"], ["moon"])).toBe("That lit the star. Now for the moon!");
  });

  it("say what let the spark through or kept it out, once the lamp is as it was to be", () => {
    for (const seed of [1, 4, 6]) {
      for (const [event, game] of playCity(startCity("wiring", 2, seed, 0), 200, byKeys).heard) {
        if (event.event.type !== "right" || game.id !== "wiring") continue;
        const line = said([event, game])!;
        const { board, slots } = game.state;
        const names = slots.map((at) => board.things[at!]);
        for (const thing of names) expect(METAL.has(thing), line).toBe(!board.dark);
        expect(line).toMatch(board.dark ? /dark/ : /spark/);
      }
    }
  });
});

describe("the words of Bounce the Beam", () => {
  it("count the flowers still asleep, and leave the last one, and both sisters, to the words for the whole court", () => {
    for (const round of [1, 2, 3]) {
      for (const seed of [2, 5]) {
        const { heard } = playCity(startCity("beaming", round, seed, 0), 300, byKeys);
        const woken = heard.filter(([event]) => event.event.type === "wake");
        expect(woken.length).toBeGreaterThanOrEqual(3);
        for (const [event, game] of woken) {
          const left = event.event.type === "wake" ? event.event.left : 0;
          expect(said([event, game]), `round ${round}, ${left} left`).toBe(round === 3 || left === 0 ? null : `Good morning! ${left === 1 ? "One" : "Two"} more to wake!`);
        }
      }
    }
  });
});

describe("the words of the Sorting Machine", () => {
  const is = (feature: SortFeature, not = false) => ({ is: feature, not });
  const thing = (changes: Partial<SortThing> = {}): SortThing => ({ shape: "round", coat: "plain", size: "small", bow: false, colour: 0, ...changes });
  const box = (rule: SortRule, what: SortThing) => {
    const game = startCity("sifting", rule.length, 3, 0);
    if (game.id !== "sifting") throw new Error("not the machine");
    const asked: CityGame = { id: "sifting", state: { ...game.state, board: { ...game.state.board, rule } } };
    const yes = fits(rule, what);
    return said([{ game: "sifting", event: { type: "other", why: "box", thing: what, yes, misses: rule.filter((part) => !fits([part], what)) } }, asked])!;
  };

  it("say a rule the way anybody would", () => {
    expect(ruleWords([is("round")])).toBe("round things");
    expect(ruleWords([is("bow")])).toBe("things with a bow");
    expect(ruleWords([is("round"), is("striped")])).toBe("round and striped things");
    expect(ruleWords([is("striped"), is("big")])).toBe("big and striped things");
    expect(ruleWords([is("bow"), is("big")])).toBe("big things with a bow");
    expect(ruleWords([is("big"), is("spotted", true)])).toBe("big things, but not spotted");
    expect(ruleWords([is("bow"), is("round", true)])).toBe("things with a bow, but not round");
    expect(ruleWords([is("striped"), is("bow", true)])).toBe("striped things, but without a bow");
  });

  it("tell why a thing belongs in the left box", () => {
    expect(box([is("round")], thing())).toBe("It is round, so it goes left!");
    expect(box([is("round"), is("bow")], thing({ bow: true }))).toBe("It is round and has a bow, so it goes left!");
    expect(box([is("round"), is("striped", true)], thing())).toBe("It is round and not striped, so it goes left!");
  });

  it("tell what a thing lacks for the left box, by what it is instead", () => {
    expect(box([is("round")], thing({ shape: "square" }))).toBe("That one is square, so it goes right!");
    expect(box([is("striped")], thing())).toBe("That one is plain, so it goes right!");
    expect(box([is("big")], thing())).toBe("That one is small, so it goes right!");
    expect(box([is("bow")], thing())).toBe("That one is without a bow, so it goes right!");
    expect(box([is("round"), is("striped")], thing())).toBe("Round, yes! But it is plain, so it goes right!");
    expect(box([is("round"), is("striped")], thing({ shape: "square" }))).toBe("That one is square, so it goes right!");
    expect(box([is("round"), is("striped", true)], thing({ coat: "striped" }))).toBe("Round, yes! But it is striped, so it goes right!");
    expect(box([is("big"), is("bow", true)], thing({ size: "big", bow: true }))).toBe("Big, yes! But it has a bow, so it goes right!");
    expect(box([is("bow"), is("big")], thing({ bow: true }))).toBe("It has a bow, yes! But it is small, so it goes right!");
  });

  it("are true of every thing and every rule", () => {
    const has = (what: SortThing, word: string) => (word === "plain" ? what.coat === "plain" : fits([is(word as SortFeature)], what));
    const words = ["round", "square", "pointed", "plain", "striped", "spotted", "big", "small"];
    let read = 0;
    for (const [event, game] of standing()) {
      if (event.game !== "sifting" || event.event.type !== "other" || game.id !== "sifting") continue;
      const line = said([event, game])!;
      const { thing: what, yes } = event.event;
      read++;
      expect(line, line).toMatch(event.event.why === "card" ? (yes ? /went left/ : /went right/) : yes ? /goes left/ : /goes right/);
      expect(line, line).not.toMatch(yes ? /right/ : /left/);
      // Whatever the line says the thing is, is so.
      for (const part of line.split(/[.!,]| and /)) {
        const not = /\bnot\b/.test(part);
        for (const word of words) if (new RegExp(`\\b${word}\\b`, "i").test(part)) expect(has(what, word), `${line} (${JSON.stringify(what)})`).toBe(!not);
        if (/with a bow|has a bow/.test(part)) expect(what.bow, line).toBe(true);
        if (/without a bow/.test(part)) expect(what.bow, line).toBe(false);
      }
    }
    expect(read).toBeGreaterThan(20);
  });

  it("tell the rule that has been found out", () => {
    for (const seed of [1, 2, 3]) {
      for (const [event, game] of playCity(startCity("sifting", 3, seed, 0), 200, byKeys).heard) {
        if (event.event.type !== "right" || game.id !== "sifting") continue;
        expect(said([event, game])!.toLowerCase()).toContain(ruleWords(game.state.board.rule));
      }
    }
    expect(SORT_FEATURES).toHaveLength(8);
  });
});

describe("the words of Cogwheel City", () => {
  const city = getWorld("city");
  const joeys = city.mission.littleOnes.map((joey) => joey.id);
  const found = (ids: string[]) => ids.reduce((p, id) => findLittleOne(p, id), startMission(createProgress(), "city"));
  const done = CITY_GAMES.reduce((p, game) => completePuzzleRound(p, game, 3), createProgress());

  it("welcome Milo and tell him that the hover racer is his to drive", () => {
    expect(welcomeLine("city", createProgress())).toMatch(/Cogwheel City.*hover racer/);
    expect(jobAsk("wind")).toMatch(/run down.*wind it up/);
    expect(jobAction("wind")).toBe("Wind it up");
    for (const n of [1, 3, 6]) expect(jobLine("wind", n, 6)).toMatch(/robots/);
  });

  it("have Kora ask for her five joeys, count them, and thank Milo", () => {
    const ask = npcDialog("kora", createProgress());
    expect(ask.action).toEqual({ type: "start-rescue" });
    expect(ask.lines.join(" ")).toMatch(/Widget, Gadget, Gizmo, Sprocket and Rivet/);
    expect(npcDialog("kora", found([])).lines[0]).toBe("My five joeys are still out among the inventions.");
    expect(npcDialog("kora", found(joeys.slice(0, 4))).lines[0]).toBe("You found four! Only one more to find.");
    expect(npcDialog("kora", found(joeys)).action).toEqual({ type: "complete-rescue" });
    expect(npcDialog("kora", completeMission(found(joeys), "city")).lines[0]).toMatch(/^Thank you/);
  });

  it("give every joey a hint that is true", () => {
    const at = Object.fromEntries(city.mission.littleOnes.map((joey) => [joey.id, joey]));
    const here = city.npcs.find((npc) => npc.id === "kora")!;
    const hint = (upTo: number) => npcDialog("kora", found(joeys.slice(0, upTo))).lines[1];
    // West is the way x falls, and north the way z falls.
    expect(joeys).toEqual(["widget", "gadget", "gizmo", "sprocket", "rivet"]);
    expect(hint(0)).toBe("Widget plays by the glass garden, west of here.");
    expect(Math.hypot(at.widget.x - GLASS_GARDEN_SITE.x, at.widget.z - GLASS_GARDEN_SITE.z)).toBeLessThan(GLASS_GARDEN_SITE.radius + 4);
    expect(at.widget.x).toBeLessThan(here.x - 20);
    expect(Math.abs(at.widget.z - here.z)).toBeLessThan(10);
    expect(hint(1)).toBe("Gadget is watching the racers by the hangar, east of here.");
    expect(Math.hypot(at.gadget.x - HANGAR.x, at.gadget.z - HANGAR.z)).toBeLessThan(HANGAR.radius + 5);
    expect(at.gadget.x).toBeGreaterThan(here.x + 20);
    expect(Math.abs(at.gadget.z - here.z)).toBeLessThan(12);
    expect(hint(2)).toBe("Gizmo is far in the east, past the big turning gear in the park.");
    expect(at.gizmo.x).toBeGreaterThan(PARK_GEAR_SITE.x + 15);
    expect(Math.abs(at.gizmo.z - PARK_GEAR_SITE.z)).toBeLessThan(10);
    expect(hint(3)).toMatch(/^Sprocket is by Ada's workshop, .*north-west/);
    expect(Math.hypot(at.sprocket.x - WORKSHOP.x, at.sprocket.z - WORKSHOP.z)).toBeLessThan(WORKSHOP.radius + 7);
    expect(at.sprocket.z).toBeLessThan(here.z - 40);
    expect(at.sprocket.x).toBeLessThan(here.x - 30);
    expect(hint(4)).toMatch(/^Rivet is hiding behind the Tower of Mirrors, .*north/);
    expect(at.rivet.z).toBeLessThan(TOWER.z);
    expect(Math.hypot(at.rivet.x - TOWER.x, at.rivet.z - TOWER.z)).toBeLessThan(TOWER.radius + 6);
    expect(GEAR_WORKS).toBeDefined();
  });

  it("have each game hosted by a friend of its own, who says hello, how it is played, and afterwards the name on the sticker", () => {
    const stickers = { hovering: "canal-hopper", coding: "robot-guide", gearing: "gear-master", wiring: "lamp-lighter", beaming: "beam-bouncer", sifting: "rule-finder" } as const;
    expect(CITY_GAMES.map((id) => MINIGAMES[id].host)).toEqual(["jett", "ada", "gordon", "greta", "iris", "pascal"]);
    for (const game of CITY_GAMES) {
      const { host } = MINIGAMES[game];
      const invite = npcDialog(host, createProgress());
      expect(invite.action, game).toEqual({ type: "start-puzzle", puzzle: game });
      expect(invite.lines, game).toHaveLength(3);
      expect(invite.lines[0], game).toMatch(/^[A-Z][a-z, -]+! Hello, Milo! /);
      const again = npcDialog(host, done);
      expect(again.actionLabel, game).toBe("Play again!");
      expect(again.lines[0].toLowerCase(), game).toContain(`a ${BADGES[stickers[game]].title.toLowerCase()}, milo!`);
      expect(again.lines[1], game).toMatch(/^Do you want to .* again\?$/);
      expect(againWords(game).line, game).toMatch(/^[A-Z].*! Shall we .* again\?$/);
    }
  });

  it("are careful with lamps, light, gears and robots", () => {
    const told = [...city.npcs.flatMap(({ id }) => [...npcDialog(id, createProgress()).lines, ...npcDialog(id, done).lines]), ...lines.map(({ words }) => words.line), ...CITY_GAMES.map((id) => MINIGAMES[id].instruction)];
    for (const line of told) {
      expect(line.length, line).toBeLessThanOrEqual(90);
      expect(line, line).not.toMatch(/\b(win|won|lose|lost|hurry|quick|fast|late|crash|smash|hit|break|broke|broken|plug|socket|wall|electric|electricity|shock|laser|stupid|silly|cross|caught|stuck|trap)\b/i);
    }
    // Greta says what her lamps run on; Gordon, that gears are put in while all stand still.
    expect(npcDialog("greta", createProgress()).lines.join(" ")).toMatch(/small toy battery/);
    expect(npcDialog("gordon", createProgress()).lines.join(" ")).toMatch(/while they all stand still/);
    // A row that is not right yet has a name to be proud of.
    expect(npcDialog("ada", createProgress()).lines.join(" ")).toMatch(/prototype/);
  });

  it("come through the one way that all games are spoken for", () => {
    for (const [event, game] of all.slice(0, 200)) expect(activityWords(event, game)).toEqual(cityWords(event, game));
  });
});
