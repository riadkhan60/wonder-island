import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from "vitest";
import * as touchMode from "@/game/input/touchMode";
import { activityWords, againWords, herdAskLine, type ActionWords } from "@/game/logic/actionWords";
import { startActivity, type ActivityEvent, type ActivityGame } from "@/game/logic/activities";
import { CANYON_ROADS, KART_HOME } from "@/game/logic/canyonDriving";
import { waitingKart, type DriveMode } from "@/game/logic/freeDrive";
import { KART, parkedKart, type KartEvent } from "@/game/logic/kart";
import { SKITTLES } from "@/game/logic/kartSkittles";
import { CUP, type RacerId } from "@/game/logic/lapRace";
import { waitingEngine } from "@/game/logic/railDrive";
import { ENGINE, type EngineEvent } from "@/game/logic/railEngine";
import { ENGINE_LINE } from "@/game/logic/railwaySite";
import { MINIGAMES } from "@/game/logic/minigames";
import { starLine } from "@/game/logic/narration";
import { collectStar, collectTreasure, createProgress, doJob } from "@/game/logic/progression";
import type { Sum } from "@/game/logic/sums";
import { gameEvents } from "@/game/state/events";
import { useGameStore } from "@/game/state/gameStore";
import { useProgressStore } from "@/game/state/progressStore";
import { runtime } from "@/game/state/runtime";
import { DRIVING_GAMES, type ActionGameId, type JobKind, type NpcId } from "@/game/world/types";
import { getWorld } from "@/game/world/worlds";
import { audio, type SfxId } from "./audio";
import { endLine, GAME_ENDS, ROUND_ENDS } from "../logic/roundEnds";
import { connectAudio, sayingTime } from "./director";
import { nearbySounds } from "./nearby";
import { voice } from "./voice";

let disconnect: () => void;
let play: MockInstance<typeof audio.play>;
let speak: MockInstance<typeof voice.speak>;
let setMusic: MockInstance<typeof audio.setMusic>;
let setEngine: MockInstance<typeof audio.setEngine>;

const played = () => play.mock.calls.map(([id]) => id);
const said = () => speak.mock.calls.map(([text]) => text);
const rates = () => play.mock.calls.map((call) => call[1]?.rate ?? 1);
const volumes = () => play.mock.calls.map((call) => call[1]?.volume ?? 1);

/** An action game being played, kept in the game's store just as the game keeps it. */
function playing(id: ActionGameId): ActivityGame {
  const game = startActivity(id, 1, 7, 0);
  useGameStore.setState({ activity: { id, round: 1, game, status: "playing", leaving: false } });
  return game;
}
const happen = (event: ActivityEvent) => gameEvents.emit("activity-event", event);

/** A line as it is read aloud: a sum written in signs is said in words. */
const spoken = (words: ActionWords) => words.say ?? words.line;

/** So much later that everything has been said. */
const later = () => vi.advanceTimersByTime(20_000);

beforeEach(() => {
  vi.useFakeTimers();
  gameEvents.clear();
  useProgressStore.setState({ progress: createProgress(), world: "forest" });
  play = vi.spyOn(audio, "play").mockImplementation(() => {});
  speak = vi.spyOn(voice, "speak").mockImplementation(() => {});
  vi.spyOn(voice, "stop").mockImplementation(() => {});
  setMusic = vi.spyOn(audio, "setMusic").mockImplementation(() => {});
  setEngine = vi.spyOn(audio, "setEngine").mockImplementation(() => {});
  disconnect = connectAudio();
});

afterEach(() => {
  disconnect();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe("which sounds are asked for first, for as long as some are still on their way", () => {
  it("are those of the island Milo is on, and of the next as soon as he flies there", () => {
    disconnect();
    const near = vi.spyOn(audio, "setNearby").mockImplementation(() => {});
    disconnect = connectAudio();
    expect(near.mock.lastCall![0]).toEqual(nearbySounds("forest"));
    expect(near.mock.lastCall![0]).toContain("hoot");
    useProgressStore.setState({ world: "castle" });
    expect(near.mock.lastCall![0]).toEqual(nearbySounds("castle"));
    expect(near.mock.lastCall![0]).not.toContain("hoot");
  });
});

describe("the storybook", () => {
  afterEach(() => {
    useGameStore.setState({ panel: null, activity: null });
    vi.useRealTimers();
  });

  it("rustles as a page is turned, and lets whoever is tapped in a picture say hello with their own voice", () => {
    gameEvents.emit("story-turn", {});
    gameEvents.emit("story-hello", { who: "olive" });
    gameEvents.emit("story-hello", { who: "pip" });
    gameEvents.emit("story-hello", { who: "milo" });
    expect(played()).toEqual(["page", "hoot", "peep", "jump"]);
    // What they say is on the page, and is read aloud by the book itself.
    expect(said()).toEqual([]);
  });

  it("has the music play softly for as long as it is open", () => {
    const setQuiet = vi.spyOn(audio, "setQuiet").mockImplementation(() => {});
    const quiet = () => setQuiet.mock.calls.map(([on]) => on);
    useGameStore.setState({ panel: "goals" });
    expect(quiet()).not.toContain(true);
    setQuiet.mockClear();
    useGameStore.setState({ panel: "storybook" });
    useGameStore.setState({ panel: "storybook", worldReady: true });
    expect(quiet().slice(-1)).toEqual([true]);
    useGameStore.setState({ panel: null });
    expect(quiet().slice(-1)).toEqual([false]);
  });

  it("is not talked over by a line of a game that was still waiting its turn as it was opened", () => {
    vi.useFakeTimers();
    playing("racing");
    gameEvents.emit("say", { text: "This is read aloud because a child has asked for it, and it takes a while." });
    gameEvents.emit("celebration", { kind: "level-up", title: "Level 2", subtitle: "Island Explorer" });
    useGameStore.setState({ panel: "storybook" });
    speak.mockClear();
    vi.advanceTimersByTime(60_000);
    expect(said()).toEqual([]);
  });
});

describe("friends", () => {
  it("each say hello with their own sound", () => {
    const sounds: [NpcId, string][] = [
      ["olive", "hoot"],
      ["dottie", "quack"],
      ["bruno", "bear"],
      ["penny", "honk"],
      ["finn", "yip"],
      ["wally", "grunt"],
      ["tilly", "hum"],
      ["coral", "click"],
      ["mango", "ook"],
      ["hattie", "snuffle"],
      ["sadie", "chitter"],
      ["rosie", "churr"],
      ["tessa", "toot"],
      ["stella", "coo"],
      ["rory", "rawr"],
      ["benny", "low"],
      ["annie", "knock"],
      ["ellie", "trumpet"],
      ["gigi", "munch"],
      ["hugo", "blub"],
      ["zara", "whinny"],
      ["mika", "chirp"],
      ["lulu", "squeak"],
      ["cleo", "blink"],
      ["toby", "squawk"],
      ["fern", "ribbit"],
      ["sasha", "yawn"],
      ["mimi", "patter"],
      ["luna", "purr"],
      ["cosmo", "woof"],
      ["nova", "moo"],
      ["dusty", "baa"],
      ["simon", "neigh"],
      ["otis", "eep"],
      ["opal", "bloop"],
      ["della", "whistle"],
      ["polly", "puff"],
      ["ruby", "twitter"],
      ["yuki", "chuff"],
      ["skye", "kee"],
      ["gus", "maa"],
      ["lola", "hmm"],
      ["juno", "chatter"],
      ["zola", "cheep"],
      ["ozzie", "boom"],
      ["roxy", "cluck"],
      ["humphrey", "grumble"],
      ["daisy", "heehaw"],
      ["arlo", "snort"],
      ["bea", "tailslap"],
      ["digby", "huff"],
      ["nell", "beakclap"],
      ["hazel", "rattat"],
      ["mabel", "oink"],
      ["sprout", "nibble"],
      ["wilf", "sniff"],
      ["daphne", "bleat"],
      ["freddie", "dook"],
      ["maggie", "rattle"],
      ["clyde", "nicker"],
      ["pippa", "mumble"],
      ["gilbert", "crow"],
      ["angus", "bellow"],
    ];
    for (const [speaker, sound] of sounds) {
      play.mockClear();
      gameEvents.emit("dialog-line", { speaker, text: "Hello!" });
      expect(played(), speaker).toEqual([sound]);
      gameEvents.emit("dialog-closed", {});
    }
  });

  it("make their sound once, then every further line is a soft tap and is read aloud", () => {
    gameEvents.emit("dialog-line", { speaker: "penny", text: "Hello, Milo!" });
    later();
    gameEvents.emit("dialog-line", { speaker: "penny", text: "Can you help me?" });
    expect(played()).toEqual(["honk", "tap"]);
    expect(said()).toEqual(["Hello, Milo!", "Can you help me?"]);
  });
});

describe("finding things", () => {
  it("cheers for the first star of a world", () => {
    gameEvents.emit("star-collected", { id: "s", count: 1, total: 10 });
    expect(played()).toEqual(["star"]);
    expect(said()).toEqual(["You found a star! Can you find all ten?"]);
  });

  it("only says the number of the stars in between", () => {
    gameEvents.emit("star-collected", { id: "s", count: 3, total: 10 });
    expect(played()).toEqual(["star"]);
    expect(said()).toEqual(["Three!"]);
  });

  it("chimes one step higher with every star", () => {
    for (let count = 1; count <= 10; count++) gameEvents.emit("star-collected", { id: "s", count, total: 10 });
    const rates = play.mock.calls.filter(([id]) => id === "star").map(([, options]) => options!.rate!);
    expect(rates).toHaveLength(10);
    for (let i = 1; i < 10; i++) expect(rates[i]).toBeGreaterThan(rates[i - 1]);
  });

  it("peeps for a duckling, and a little higher for a chick", () => {
    gameEvents.emit("little-one-found", { id: "d", name: "Pip", kind: "duckling", count: 1, total: 3 });
    later();
    gameEvents.emit("little-one-found", { id: "c", name: "Flip", kind: "chick", count: 1, total: 3 });
    expect(played()).toEqual(["peep", "peep"]);
    const duckRate = play.mock.calls[0][1]?.rate ?? 1;
    const chickRate = play.mock.calls[1][1]?.rate ?? 1;
    expect(chickRate).toBeGreaterThan(duckRate);
    expect(said()).toEqual(["You found Pip! Pip will follow you now.", "You found Flip! Flip will follow you now."]);
  });

  it("peeps a little lower for a baby turtle", () => {
    gameEvents.emit("little-one-found", { id: "d", name: "Pip", kind: "duckling", count: 1, total: 3 });
    later();
    gameEvents.emit("little-one-found", { id: "h", name: "Bubble", kind: "hatchling", count: 1, total: 3 });
    expect(played()).toEqual(["peep", "peep"]);
    const duckRate = play.mock.calls[0][1]?.rate ?? 1;
    const turtleRate = play.mock.calls[1][1]?.rate ?? 1;
    expect(turtleRate).toBeLessThan(duckRate);
    expect(said()[1]).toBe("You found Bubble! Bubble will follow you now.");
  });

  it("squeaks for a hoglet, a little higher than a duckling and lower than a chick", () => {
    gameEvents.emit("little-one-found", { id: "d", name: "Pip", kind: "duckling", count: 1, total: 3 });
    later();
    gameEvents.emit("little-one-found", { id: "h", name: "Tickle", kind: "hoglet", count: 1, total: 3 });
    later();
    gameEvents.emit("little-one-found", { id: "c", name: "Flip", kind: "chick", count: 1, total: 3 });
    expect(played()).toEqual(["peep", "peep", "peep"]);
    const [duckRate, hogletRate, chickRate] = play.mock.calls.map((call) => call[1]?.rate ?? 1);
    expect(hogletRate).toBeGreaterThan(duckRate);
    expect(hogletRate).toBeLessThan(chickRate);
    expect(said()[1]).toBe("You found Tickle! Tickle will follow you now.");
  });
});

describe("finding hidden gems", () => {
  it("sparkles and cheers for the first gem", () => {
    gameEvents.emit("treasure-collected", { id: "g", kind: "gem", count: 1, total: 8 });
    expect(played()).toEqual(["gem"]);
    expect(said()).toEqual(["You found a hidden gem! Can you find all eight?"]);
  });

  it("only sparkles for the gems in between", () => {
    gameEvents.emit("treasure-collected", { id: "g", kind: "gem", count: 3, total: 8 });
    expect(played()).toEqual(["gem"]);
    expect(said()).toEqual([]);
  });

  it("cheers again for the last one", () => {
    gameEvents.emit("treasure-collected", { id: "g", kind: "gem", count: 8, total: 8 });
    expect(said()).toEqual(["All eight gems! You are a gem hunter!"]);
  });
});

describe("the helping jobs", () => {
  const near = (id: string, kind: JobKind = "water") => gameEvents.emit("job-near", { id, kind });
  const done = (kind: JobKind, count: number, total = 6) => gameEvents.emit("job-done", { id: "spot", kind, count, total });

  it("ask for help when Milo comes to a place that needs it", () => {
    near("forest-flowers-signpost");
    expect(said()).toEqual(["These flowers are thirsty. Can you water them?"]);
  });

  it("ask in the words of each job", () => {
    near("snow-lantern-penny", "light");
    near("beach-castle-towers", "build");
    near("meadow-patch-hay", "plant");
    near("valley-fossil-eggs", "dig");
    near("savanna-pool-sunrise", "fill");
    near("jungle-birdhouse-kapok", "hang");
    near("reef-clam-ship", "wake");
    near("canyon-flag-pits", "raise");
    expect(said()).toEqual([
      "This lantern has gone dark. Can you light it?",
      "Here is a bucket of sand. Can you build a sandcastle?",
      "Here is a pumpkin seed. Can you plant it?",
      "Something is buried here. Can you dig it up?",
      "This drinking pool is dry. Can you fill it?",
      "This birdhouse fell down. Can you hang it up?",
      "This clam is fast asleep. Can you wake it up?",
      "This flag has slid down its pole. Can you raise it?",
    ]);
  });

  it("do not ask again when Milo steps away from a place and back", () => {
    near("forest-flowers-signpost");
    near("forest-flowers-signpost");
    near("forest-flowers-olive");
    near("forest-flowers-signpost");
    expect(said()).toHaveLength(3);
  });

  it("each sound like the work being done", () => {
    const sounds: [JobKind, SfxId][] = [
      ["water", "pour"],
      ["light", "glow"],
      ["build", "pat"],
      ["plant", "sprout"],
      ["dig", "dig"],
      ["fill", "glug"],
      ["hang", "tweet"],
      ["launch", "liftoff"],
      ["wake", "pearl"],
      ["fly", "flutter"],
      ["raise", "hoist"],
      ["paint", "brush"],
      ["polish", "polish"],
    ];
    for (const [kind, sound] of sounds) {
      play.mockClear();
      done(kind, 2);
      expect(played(), kind).toEqual([sound]);
    }
  });

  it("cheer for the first, the half-way one and the last", () => {
    done("water", 1);
    later();
    done("water", 3);
    later();
    done("water", 6);
    expect(said()).toEqual([
      "The flowers are blooming! Can you water all six beds?",
      "Three flower beds watered! Three more to go!",
      "All six flower beds are blooming! Thank you for helping!",
    ]);
  });

  it("say nothing for the ones in between", () => {
    done("dig", 2);
    done("dig", 4);
    done("dig", 5);
    expect(said()).toEqual([]);
  });
});

describe("baby dinosaurs", () => {
  it("squeak a little lower than a duckling, but not as low as a baby turtle", () => {
    gameEvents.emit("little-one-found", { id: "d", name: "Pip", kind: "duckling", count: 1, total: 3 });
    later();
    gameEvents.emit("little-one-found", { id: "t", name: "Zig", kind: "trike", count: 1, total: 5 });
    later();
    gameEvents.emit("little-one-found", { id: "h", name: "Bubble", kind: "hatchling", count: 1, total: 3 });
    expect(played()).toEqual(["peep", "peep", "peep"]);
    const [duckRate, trikeRate, turtleRate] = play.mock.calls.map((call) => call[1]?.rate ?? 1);
    expect(trikeRate).toBeLessThan(duckRate);
    expect(trikeRate).toBeGreaterThan(turtleRate);
    expect(said()[1]).toBe("You found Zig! Zig will follow you now.");
  });
});

describe("elephant calves", () => {
  it("peep lowest of all the little ones: they are the biggest babies", () => {
    gameEvents.emit("little-one-found", { id: "h", name: "Bubble", kind: "hatchling", count: 1, total: 3 });
    later();
    gameEvents.emit("little-one-found", { id: "p", name: "Peanut", kind: "calf", count: 1, total: 5 });
    expect(played()).toEqual(["peep", "peep"]);
    const [turtleRate, calfRate] = play.mock.calls.map((call) => call[1]?.rate ?? 1);
    expect(calfRate).toBeLessThan(turtleRate);
    expect(said()[1]).toBe("You found Peanut! Peanut will follow you now.");
  });
});

describe("capybara pups", () => {
  it("squeak higher than an elephant calf, but lower than a duckling", () => {
    gameEvents.emit("little-one-found", { id: "d", name: "Pip", kind: "duckling", count: 1, total: 3 });
    later();
    gameEvents.emit("little-one-found", { id: "p", name: "Splish", kind: "pup", count: 1, total: 5 });
    later();
    gameEvents.emit("little-one-found", { id: "c", name: "Peanut", kind: "calf", count: 1, total: 5 });
    expect(played()).toEqual(["peep", "peep", "peep"]);
    const [duckRate, pupRate, calfRate] = play.mock.calls.map((call) => call[1]?.rate ?? 1);
    expect(pupRate).toBeLessThan(duckRate);
    expect(pupRate).toBeGreaterThan(calfRate);
    expect(said()[1]).toBe("You found Splish! Splish will follow you now.");
  });
});

describe("baby mice", () => {
  it("squeak highest of all the little ones: they are the smallest", () => {
    gameEvents.emit("little-one-found", { id: "c", name: "Flip", kind: "chick", count: 1, total: 3 });
    later();
    gameEvents.emit("little-one-found", { id: "m", name: "Nibble", kind: "mouseling", count: 1, total: 5 });
    expect(played()).toEqual(["peep", "peep"]);
    const [chickRate, mouseRate] = play.mock.calls.map((call) => call[1]?.rate ?? 1);
    expect(mouseRate).toBeGreaterThan(chickRate);
    // Still a peep, not a whistle.
    expect(mouseRate).toBeLessThan(1.5);
    expect(said()[1]).toBe("You found Nibble! Nibble will follow you now.");
  });
});

describe("baby seahorses", () => {
  it("peep high, for they are tiny: above a chick, but not as high as a baby mouse", () => {
    gameEvents.emit("little-one-found", { id: "c", name: "Flip", kind: "chick", count: 1, total: 3 });
    later();
    gameEvents.emit("little-one-found", { id: "s", name: "Fizz", kind: "seafoal", count: 1, total: 5 });
    later();
    gameEvents.emit("little-one-found", { id: "m", name: "Nibble", kind: "mouseling", count: 1, total: 5 });
    expect(played()).toEqual(["peep", "peep", "peep"]);
    const [chickRate, seahorseRate, mouseRate] = play.mock.calls.map((call) => call[1]?.rate ?? 1);
    expect(seahorseRate).toBeGreaterThan(chickRate);
    expect(seahorseRate).toBeLessThan(mouseRate);
    expect(said()[1]).toBe("You found Fizz! Fizz will follow you now.");
  });
});

describe("red panda cubs", () => {
  it("squeak a little higher than a hoglet, but lower than a chick", () => {
    gameEvents.emit("little-one-found", { id: "h", name: "Tickle", kind: "hoglet", count: 1, total: 3 });
    later();
    gameEvents.emit("little-one-found", { id: "r", name: "Maple", kind: "cub", count: 1, total: 5 });
    later();
    gameEvents.emit("little-one-found", { id: "c", name: "Flip", kind: "chick", count: 1, total: 3 });
    expect(played()).toEqual(["peep", "peep", "peep"]);
    const [hogletRate, cubRate, chickRate] = play.mock.calls.map((call) => call[1]?.rate ?? 1);
    expect(cubRate).toBeGreaterThan(hogletRate);
    expect(cubRate).toBeLessThan(chickRate);
    expect(said()[1]).toBe("You found Maple! Maple will follow you now.");
  });
});

describe("fennec kits", () => {
  it("peep a shade higher than a red panda cub, but lower than a chick", () => {
    gameEvents.emit("little-one-found", { id: "r", name: "Maple", kind: "cub", count: 1, total: 5 });
    later();
    gameEvents.emit("little-one-found", { id: "k", name: "Dash", kind: "kit", count: 1, total: 5 });
    later();
    gameEvents.emit("little-one-found", { id: "c", name: "Flip", kind: "chick", count: 1, total: 3 });
    expect(played()).toEqual(["peep", "peep", "peep"]);
    const [cubRate, kitRate, chickRate] = rates();
    expect(kitRate).toBeGreaterThan(cubRate);
    expect(kitRate).toBeLessThan(chickRate);
    expect(said()[1]).toBe("You found Dash! Dash will follow you now.");
  });
});

describe("beaver kits", () => {
  it("peep a little higher than a capybara pup, but lower than a baby hedgehog", () => {
    gameEvents.emit("little-one-found", { id: "p", name: "Coco", kind: "pup", count: 1, total: 5 });
    later();
    gameEvents.emit("little-one-found", { id: "b", name: "Twig", kind: "beaverkit", count: 1, total: 5 });
    later();
    gameEvents.emit("little-one-found", { id: "h", name: "Pip", kind: "hoglet", count: 1, total: 3 });
    expect(played()).toEqual(["peep", "peep", "peep"]);
    const [pupRate, kitRate, hogletRate] = rates();
    expect(kitRate).toBeGreaterThan(pupRate);
    expect(kitRate).toBeLessThan(hogletRate);
    expect(said()[1]).toBe("You found Twig! Twig will follow you now.");
  });

  it("peep in a voice no other little one has", () => {
    const kinds = ["duckling", "chick", "hatchling", "hoglet", "trike", "calf", "pup", "mouseling", "seafoal", "cub", "kit", "beaverkit"] as const;
    for (const kind of kinds) gameEvents.emit("little-one-found", { id: kind, name: "Dot", kind, count: 1, total: 5 });
    expect(played()).toEqual(kinds.map(() => "peep"));
    expect(new Set(rates()).size).toBe(kinds.length);
  });
});

describe("the singing stones", () => {
  it("each ring the same bell at their own pitch, higher from one stone to the next", () => {
    for (let note = 0; note < 8; note++) gameEvents.emit("chime", { id: `chime-${note + 1}`, note });
    expect(played()).toEqual(Array.from({ length: 8 }, () => "chime"));
    const rates = play.mock.calls.map((call) => call[1]?.rate ?? 1);
    expect(rates[0]).toBe(1);
    for (let i = 1; i < rates.length; i++) expect(rates[i], `stone ${i + 1}`).toBeGreaterThan(rates[i - 1]);
  });

  it("say nothing: the stones are for making music", () => {
    gameEvents.emit("chime", { id: "chime-3", note: 2 });
    expect(said()).toEqual([]);
  });
});

describe("the music box", () => {
  const near = (done = false) => gameEvents.emit("music-near", { world: "forest", done });

  it("asks Milo to copy its tune as he comes up to it, and offers another once all are copied", () => {
    near();
    expect(said()).toEqual(["A music box! Can you copy its tune?"]);
    gameEvents.emit("travel", { world: "snow" });
    later();
    speak.mockClear();
    gameEvents.emit("music-near", { world: "snow", done: true });
    expect(said()).toEqual(["The music box! Shall we play another tune?"]);
  });

  it("does not ask again when Milo steps away from the box and back", () => {
    near();
    near();
    expect(said()).toHaveLength(1);
  });

  it("asks Milo to listen, then plays each note on its own stone's bell", () => {
    gameEvents.emit("tune-start", { round: 0, length: 2, again: false });
    expect(said()).toEqual(["Listen!"]);
    gameEvents.emit("tune-note", { id: "forest-chime-3", note: 2, index: 0 });
    gameEvents.emit("chime", { id: "forest-chime-3", note: 2 });
    expect(played()).toEqual(["chime", "chime"]);
    const [box, stone] = play.mock.calls.map((call) => call[1]?.rate ?? 1);
    expect(box).toBe(stone);
  });

  it("says so when the tune is longer, or played again", () => {
    gameEvents.emit("tune-start", { round: 1, length: 3, again: false });
    gameEvents.emit("tune-start", { round: 1, length: 3, again: true });
    expect(said()).toEqual(["A longer tune. Listen!", "Listen again!"]);
  });

  it("hands over to Milo once the box has played, naming what he hops on in that world", () => {
    gameEvents.emit("tune-turn", { length: 2, world: "forest" });
    gameEvents.emit("tune-turn", { length: 3, world: "savanna" });
    gameEvents.emit("tune-turn", { length: 2, world: "moon" });
    expect(said()).toEqual(["Your turn! Hop on the stones.", "Your turn! Hop on the drums.", "Your turn! Hop on the crystals."]);
  });

  it("is gentle about a wrong stone: a soft sound, and the tune again", () => {
    gameEvents.emit("tune-wrong", { note: 1 });
    expect(played()).toEqual(["tryagain"]);
    expect(said()).toEqual(["Oops! Listen again."]);
  });

  it("says nothing for a right stone: the stone's own note is the answer", () => {
    gameEvents.emit("tune-right", { note: 1, index: 0, length: 2 });
    expect(played()).toEqual([]);
    expect(said()).toEqual([]);
  });

  it("cheers a copied tune, and leaves the third to its sticker", () => {
    gameEvents.emit("tune-copied", { round: 0, count: 1, total: 3, forFun: false });
    later();
    gameEvents.emit("tune-copied", { round: 2, count: 3, total: 3, forFun: false });
    later();
    gameEvents.emit("tune-copied", { round: 3, count: 3, total: 3, forFun: true });
    expect(played()).toEqual(["correct", "correct", "correct"]);
    expect(said()).toEqual(["You played it!", "What a lovely tune!"]);
  });
});

describe("the learning games", () => {
  it("say the name of a piece when it is picked up, in the games that have one", () => {
    gameEvents.emit("minigame-select", { itemId: "thing-kite", line: "Kite" });
    expect(played()).toEqual(["pick"]);
    expect(said()).toEqual(["Kite"]);
  });

  it("only make the little pick-up sound for every other piece", () => {
    gameEvents.emit("minigame-select", { itemId: "berry-red-1", line: null });
    expect(played()).toEqual(["pick"]);
    expect(said()).toEqual([]);
  });

  it("chime and read the kind words after every try", () => {
    gameEvents.emit("minigame-result", { id: "letters", result: "correct", itemId: "a", targetId: "b", line: "Yes! A is for apple!" });
    gameEvents.emit("minigame-result", { id: "letters", result: "wrong", itemId: "a", targetId: "c", line: "That is the letter B. Try another one!" });
    expect(played()).toEqual(["correct", "tryagain"]);
    expect(said()).toEqual(["Yes! A is for apple!", "That is the letter B. Try another one!"]);
  });
});

describe("footsteps", () => {
  it("sound like what Milo walks on", () => {
    gameEvents.emit("step", { surface: "grass", running: false });
    gameEvents.emit("step", { surface: "snow", running: false });
    gameEvents.emit("step", { surface: "water", running: false });
    gameEvents.emit("step", { surface: "ice", running: false });
    gameEvents.emit("step", { surface: "sand", running: false });
    gameEvents.emit("step", { surface: "leaves", running: false });
    expect(played()).toEqual(["step", "crunch", "splash", "step", "sand", "rustle"]);
    // Every foot is heard, however fast he runs through the shallows.
    for (const [, options] of play.mock.calls) expect(options).toMatchObject({ each: true });
  });

  it("are soft puffs on moon dust: the sound of sand, lower", () => {
    vi.spyOn(Math, "random").mockReturnValue(0.5);
    gameEvents.emit("step", { surface: "sand", running: false });
    gameEvents.emit("step", { surface: "dust", running: false });
    expect(played()).toEqual(["sand", "sand"]);
    const [sandRate, dustRate] = play.mock.calls.map((call) => call[1]!.rate!);
    expect(dustRate).toBeLessThan(sandRate * 0.9);
    expect(dustRate).toBeGreaterThan(sandRate * 0.6);
  });

  it("are a little louder when he runs", () => {
    gameEvents.emit("step", { surface: "snow", running: false });
    gameEvents.emit("step", { surface: "snow", running: true });
    expect(play.mock.calls[1][1]!.volume!).toBeGreaterThan(play.mock.calls[0][1]!.volume!);
  });
});

describe("swimming", () => {
  it("makes a soft swish of bubbles at every paddle", () => {
    gameEvents.emit("paddle", {});
    expect(played()).toEqual(["paddle"]);
    expect(said()).toEqual([]);
  });

  it("swishes when Milo pushes off the sea floor too, instead of a jump's boing", () => {
    useProgressStore.setState({ world: "reef" });
    gameEvents.emit("jump", {});
    expect(played()).toEqual(["paddle"]);
  });

  it("leaves a jump on land a jump", () => {
    useProgressStore.setState({ world: "moon" });
    gameEvents.emit("jump", {});
    expect(played()).toEqual(["jump"]);
  });
});

describe("the balloon", () => {
  it("whooshes and explains a world Milo has not seen before", () => {
    gameEvents.emit("travel", { world: "snow" });
    expect(played()).toEqual(["whoosh"]);
    expect(said()).toHaveLength(1);
    expect(said()[0]).toContain("Welcome to Snowflake Hills!");
  });

  it("explains Seashell Bay the first time Milo lands there", () => {
    gameEvents.emit("travel", { world: "beach" });
    expect(played()).toEqual(["whoosh"]);
    expect(said()[0]).toContain("Welcome to Seashell Bay!");
  });

  it("explains Maple Meadow the first time Milo lands there", () => {
    gameEvents.emit("travel", { world: "meadow" });
    expect(played()).toEqual(["whoosh"]);
    expect(said()[0]).toContain("Welcome to Maple Meadow!");
  });

  it("explains Dino Valley the first time Milo lands there", () => {
    gameEvents.emit("travel", { world: "valley" });
    expect(played()).toEqual(["whoosh"]);
    expect(said()[0]).toContain("Welcome to Dino Valley!");
  });

  it("explains Sunny Savanna the first time Milo lands there", () => {
    gameEvents.emit("travel", { world: "savanna" });
    expect(played()).toEqual(["whoosh"]);
    expect(said()[0]).toContain("Welcome to Sunny Savanna!");
  });

  it("explains Stardust Moon the first time Milo lands there", () => {
    gameEvents.emit("travel", { world: "moon" });
    expect(played()).toEqual(["whoosh"]);
    expect(said()[0]).toContain("Welcome to Stardust Moon!");
  });

  it("explains Sparkle Reef, and how to swim, the first time Milo lands there", () => {
    gameEvents.emit("travel", { world: "reef" });
    expect(played()).toEqual(["whoosh"]);
    expect(said()[0]).toContain("Welcome to Sparkle Reef! Hold the bubble button to swim up.");
  });

  it("tells a child who plays with keys which key swims up", () => {
    vi.spyOn(touchMode, "isTouchMode").mockReturnValue(false);
    gameEvents.emit("travel", { world: "reef" });
    expect(played()).toEqual(["whoosh"]);
    expect(said()[0]).toContain("Welcome to Sparkle Reef! Hold Space to swim up.");
  });

  it("explains Breezy Peaks the first time Milo lands there", () => {
    gameEvents.emit("travel", { world: "peaks" });
    expect(played()).toEqual(["whoosh"]);
    expect(said()[0]).toContain("Welcome to Breezy Peaks!");
  });

  it("explains Turbo Canyon, and that the kart is Milo's to drive, the first time he lands there", () => {
    gameEvents.emit("travel", { world: "canyon" });
    expect(played()).toEqual(["whoosh"]);
    expect(said()[0]).toContain("Welcome to Turbo Canyon! Hop in the kart and drive.");
  });

  it("is heard as he hops in and it lifts off with him, and as he hops out of it", () => {
    gameEvents.emit("balloon-ride", { moment: "hops" });
    gameEvents.emit("balloon-ride", { moment: "lands" });
    gameEvents.emit("balloon-ride", { moment: "lifts" });
    expect(played()).toEqual(["jump", "land", "whoosh"]);
    expect(play.mock.calls[1][1]?.volume).toBeLessThan(0.8);
  });

  it("whooshes once on a flight: as it lifts off, or else as the veil closes", () => {
    gameEvents.emit("balloon-ride", { moment: "lifts" });
    runtime.time += 2.4;
    gameEvents.emit("travel", { world: "snow" });
    expect(played()).toEqual(["whoosh"]);
    expect(said()[0]).toContain("Welcome to Snowflake Hills!");
    // The next time he is sent off from a card, far from the balloon.
    runtime.time += 20;
    gameEvents.emit("travel", { world: "beach" });
    expect(played()).toEqual(["whoosh", "whoosh"]);
  });

  it("is hopped into with a swish of water under the sea", () => {
    useProgressStore.setState({ world: "reef" });
    gameEvents.emit("balloon-ride", { moment: "hops" });
    expect(played()).toEqual(["paddle"]);
  });

  it("says a short hello in a world he knows", () => {
    const forest = getWorld("forest");
    const seen = collectStar(createProgress(), forest.stars[0].id);
    const helped = doJob(collectTreasure(seen, forest.hunt!.items[0].id), forest.job.spots[0].id);
    useProgressStore.setState({ progress: helped });
    gameEvents.emit("travel", { world: "forest" });
    expect(said()).toEqual(["Welcome back to Rainbow Forest!"]);
  });

  it("tells of the helping job on the way back, while none of it is done", () => {
    useProgressStore.setState({ progress: collectStar(createProgress(), getWorld("forest").stars[0].id) });
    gameEvents.emit("travel", { world: "forest" });
    expect(said()).toEqual(["Welcome back to Rainbow Forest! Six flower beds are thirsty. Can you water them?"]);
  });

  it("tells of the hidden gems on the way back, while none of them is found", () => {
    const forest = getWorld("forest");
    const seen = collectStar(createProgress(), forest.stars[0].id);
    useProgressStore.setState({ progress: doJob(seen, forest.job.spots[0].id) });
    gameEvents.emit("travel", { world: "forest" });
    expect(said()).toEqual(["Welcome back to Rainbow Forest! Five gems are hidden here. Can you find them?"]);
  });

  it("leaves unsaid what was still to come: the card that told him of the new island is old news once he is on it", () => {
    vi.useFakeTimers();
    try {
      const open = { kind: "world-open", title: "Snowflake Hills is open!", subtitle: "The balloon is ready. Hop in to fly there!" } as const;
      gameEvents.emit("minigame-round-complete", { id: "racing", round: 1, finished: false });
      gameEvents.emit("celebration", open);
      vi.advanceTimersByTime(500);
      gameEvents.emit("travel", { world: "snow" });
      vi.advanceTimersByTime(60_000);
      expect(said()).toEqual(["Great job! Ready for the next one?", expect.stringContaining("Welcome to Snowflake Hills!")]);
    } finally {
      vi.useRealTimers();
    }
  });
});

describe("leaving for the title screen", () => {
  const instruction = MINIGAMES.racing.instruction;

  beforeEach(() => {
    vi.useFakeTimers();
    useGameStore.setState({ phase: "playing" });
    playing("racing");
    gameEvents.emit("minigame-started", { id: "racing", round: 1, instruction });
    happen({ game: "racing", event: { type: "call", fork: 0, side: "left" } });
  });

  afterEach(() => {
    useGameStore.setState({ phase: "menu", activity: null });
    vi.useRealTimers();
  });

  it("ends what the friend is saying, and what was still to be said is never said there", () => {
    useGameStore.getState().pause();
    expect(voice.stop).not.toHaveBeenCalled();
    useGameStore.getState().quitToMenu();
    expect(voice.stop).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(60_000);
    expect(said()).toEqual([instruction]);
  });

  it("leaves alone what is said there", () => {
    useGameStore.getState().pause();
    useGameStore.getState().quitToMenu();
    gameEvents.emit("say", { text: "Rainbow Forest" });
    useGameStore.getState().openPanel("settings");
    useGameStore.getState().closePanel();
    expect(voice.stop).toHaveBeenCalledTimes(1);
    expect(said()).toEqual([instruction, "Rainbow Forest"]);
  });

  it("goes on with a call that was waiting when the game is only paused", () => {
    useGameStore.getState().pause();
    useGameStore.getState().resume();
    vi.advanceTimersByTime(60_000);
    expect(said()).toEqual([instruction, "Left!"]);
  });
});

describe("the music", () => {
  it("is the tune of the world the game wakes up in", () => {
    expect(setMusic.mock.calls).toEqual([["music"]]);
  });

  it("changes when Milo travels, and when a game is started over", () => {
    useProgressStore.getState().travel("snow");
    expect(setMusic.mock.lastCall).toEqual(["music-snow"]);
    useProgressStore.getState().travel("beach");
    expect(setMusic.mock.lastCall).toEqual(["music-beach"]);
    useProgressStore.getState().travel("meadow");
    expect(setMusic.mock.lastCall).toEqual(["music-meadow"]);
    useProgressStore.getState().travel("valley");
    expect(setMusic.mock.lastCall).toEqual(["music-valley"]);
    useProgressStore.getState().travel("savanna");
    expect(setMusic.mock.lastCall).toEqual(["music-savanna"]);
    useProgressStore.getState().travel("jungle");
    expect(setMusic.mock.lastCall).toEqual(["music-jungle"]);
    useProgressStore.getState().travel("moon");
    expect(setMusic.mock.lastCall).toEqual(["music-moon"]);
    useProgressStore.getState().travel("reef");
    expect(setMusic.mock.lastCall).toEqual(["music-reef"]);
    useProgressStore.getState().travel("peaks");
    expect(setMusic.mock.lastCall).toEqual(["music-peaks"]);
    useProgressStore.getState().travel("canyon");
    expect(setMusic.mock.lastCall).toEqual(["music-canyon"]);
    useProgressStore.getState().travel("town");
    expect(setMusic.mock.lastCall).toEqual(["music-town"]);
    useProgressStore.getState().reset();
    expect(setMusic.mock.lastCall).toEqual(["music"]);
  });

  it("is left alone once the game is taken down", () => {
    disconnect();
    setMusic.mockClear();
    useProgressStore.getState().travel("snow");
    expect(setMusic).not.toHaveBeenCalled();
  });
});

describe("a game on a play mat", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    useGameStore.setState(useGameStore.getInitialState(), true);
    useGameStore.getState().play();
    useGameStore.getState().startMinigame("colors");
  });

  afterEach(() => {
    useGameStore.setState(useGameStore.getInitialState(), true);
    vi.useRealTimers();
  });

  const game = () => useGameStore.getState();
  function solve(): void {
    const { items, targets } = game().minigame!.sort.round;
    for (const item of items) game().placeItem(item.id, targets.find((t) => t.kind === item.kind)!.id);
  }

  it("says the praise for the last piece in full before the round's end", () => {
    solve();
    const praise = game().minigame!.feedback!.line;
    expect(said().at(-1)).toBe(praise);
    vi.advanceTimersByTime(sayingTime(praise) - 50);
    expect(said().at(-1)).toBe(praise);
    vi.advanceTimersByTime(100);
    expect(said().at(-1)).toBe(ROUND_ENDS[0]);
  });

  it("ends each round with other words, and the last round with words of its own", () => {
    const ends: string[] = [];
    for (let round = 0; round < 3; round++) {
      solve();
      vi.advanceTimersByTime(20_000);
      ends.push(said().at(-1)!);
      game().nextRound();
    }
    expect(ends).toEqual([ROUND_ENDS[0], ROUND_ENDS[1], GAME_ENDS[0]]);
  });

  it("has a note for every piece, each higher than the last, and then the fanfare", () => {
    solve();
    play.mockClear();
    vi.advanceTimersByTime(3000);
    expect(played()).toEqual(["chime", "chime", "chime", "chime"]);
    expect(rates()).toEqual([...rates()].sort((a, b) => a - b));
    expect(new Set(rates()).size).toBe(4);
    for (let i = 0; i < 50; i++) game().tickMinigame(0.05);
    expect(played().filter((id) => id === "win")).toHaveLength(1);
  });

  it("says the task again at once to a child who asks, once and not twice, whatever is being said", () => {
    speak.mockClear();
    game().hearTask();
    vi.advanceTimersByTime(60_000);
    expect(said()).toEqual([MINIGAMES.colors.instruction]);
  });

  it("says it again by itself only into silence, never over what is being said", () => {
    const again = () => gameEvents.emit("minigame-again", { id: "colors", line: MINIGAMES.colors.instruction, asked: false });
    const { items, targets } = game().minigame!.sort.round;
    vi.advanceTimersByTime(60_000);
    game().placeItem(items[0].id, targets.find((t) => t.kind !== items[0].kind)!.id);
    const answer = game().minigame!.feedback!.line;
    again();
    vi.advanceTimersByTime(60_000);
    expect(said().at(-1)).toBe(answer);
    again();
    expect(said().at(-1)).toBe(MINIGAMES.colors.instruction);
  });

  it("answers every touch with a soft sound, and leaves the talking to the first one on a place", () => {
    play.mockClear();
    speak.mockClear();
    game().touchMat("mat");
    game().touchMat("place");
    game().touchMat("place");
    expect(played()).toEqual(["pick", "pick", "pick"]);
    expect(said()).toEqual(["First pick up a berry!"]);
  });

  it("has nothing more to say or play once Milo has left", () => {
    solve();
    speak.mockClear();
    play.mockClear();
    game().exitMinigame();
    vi.advanceTimersByTime(60_000);
    expect(said()).toEqual([]);
    expect(played()).toEqual([]);
  });
});

describe("reward cards", () => {
  const round = "Great job! Ready for the next one?";
  const firstStar = { kind: "badge", title: "First Star", subtitle: "You found your very first star!" } as const;
  const level = { kind: "level-up", title: "Level 2!", subtitle: "You are now a Helper!" } as const;

  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    useGameStore.setState({ activity: null });
    vi.useRealTimers();
  });

  it("are read out with a pause between the name and what it is for", () => {
    gameEvents.emit("celebration", firstStar);
    expect(played()).toEqual(["win"]);
    expect(said()).toEqual(["First Star! You found your very first star!"]);
  });

  it("take over from the last card's words, so what is said is what is shown", () => {
    gameEvents.emit("celebration", firstStar);
    gameEvents.emit("celebration", level);
    expect(said()).toEqual(["First Star! You found your very first star!", "Level 2! You are now a Helper!"]);
  });

  it("that come up as a round ends are read once the round's own words are said", () => {
    gameEvents.emit("minigame-round-complete", { id: "racing", round: 1, finished: false });
    gameEvents.emit("celebration", level);
    // The level's own fanfare follows the round's.
    expect(played()).toEqual(["win"]);
    expect(said()).toEqual([round]);
    vi.advanceTimersByTime(sayingTime(round));
    expect(played()).toEqual(["win", "levelup"]);
    expect(said()).toEqual([round, "Level 2! You are now a Helper!"]);
  });

  it("found on the sled run wait for the question whether to race again", () => {
    useGameStore.setState({ activity: { id: "racing", round: 1, game: startActivity("racing", 1, 7, 0), status: "again", leaving: false } });
    const again = againWords("racing").line;
    gameEvents.emit("activity-again", { id: "racing", round: 1 });
    gameEvents.emit("celebration", firstStar);
    expect(said()).toEqual([again]);
    vi.advanceTimersByTime(sayingTime(again));
    expect(said()).toEqual([again, "First Star! You found your very first star!"]);
  });

  it("still waiting when the next round starts are left unsaid: the card has gone", () => {
    gameEvents.emit("minigame-round-complete", { id: "racing", round: 1, finished: false });
    gameEvents.emit("celebration", level);
    gameEvents.emit("minigame-started", { id: "racing", round: 2, instruction: "Round 2!" });
    vi.advanceTimersByTime(60_000);
    expect(said()).toEqual([round, "Round 2!"]);
  });
});

describe("the cable car", () => {
  it("clunks as the cabin sets off, and again as it comes into the station", () => {
    gameEvents.emit("cable-boarded", { from: "bottom", to: "top" });
    gameEvents.emit("cable-arrived", { at: "top" });
    expect(played()).toEqual(["clunk", "clunk"]);
    expect(said()).toEqual([]);
  });
});

describe("the mountain games", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    useGameStore.setState({ activity: null });
    vi.useRealTimers();
  });

  describe("the sled race", () => {
    it("beeps for ready and steady, and higher for go", () => {
      playing("racing");
      for (const type of ["ready", "steady", "go"] as const) happen({ game: "racing", event: { type } });
      expect(played()).toEqual(["boop", "boop", "boop"]);
      const [ready, steady, go] = rates();
      expect(steady).toBe(ready);
      expect(go).toBeGreaterThan(ready * 1.5);
    });

    it("rings before each of Yuki's calls: a swish and a chime for a whoosh, a swish and the gentle sound for the other way", () => {
      playing("racing");
      happen({ game: "racing", event: { type: "call", fork: 0, side: "left" } });
      happen({ game: "racing", event: { type: "whoosh", fork: 0, side: "left" } });
      happen({ game: "racing", event: { type: "call", fork: 1, side: "right" } });
      happen({ game: "racing", event: { type: "missed", fork: 1, called: "right", taken: "left" } });
      expect(played()).toEqual(["callout", "swish", "correct", "callout", "swish", "tryagain"]);
    });

    it("chirps as Milo passes a marmot, and rings the big bell at the finish", () => {
      playing("racing");
      happen({ game: "racing", event: { type: "overtake", marmot: "bramble" } });
      happen({ game: "racing", event: { type: "finish", placing: 1, whooshes: 4 } });
      expect(played()).toEqual(["chirp", "ding"]);
    });

    it("makes no sound of its own for a call said again, or once the race is over", () => {
      playing("racing");
      happen({ game: "racing", event: { type: "remind", fork: 0, side: "left" } });
      happen({ game: "racing", event: { type: "wait", fork: 0, side: "left" } });
      happen({ game: "racing", event: { type: "done", placing: 1, whooshes: 4, passed: true } });
      expect(played()).toEqual([]);
    });
  });

  describe("the flight", () => {
    it("flaps as Skye takes off, goes round again and heads home", () => {
      playing("flying");
      happen({ game: "flying", event: { type: "takeoff" } });
      happen({ game: "flying", event: { type: "lap", lap: 1 } });
      happen({ game: "flying", event: { type: "home" } });
      expect(played()).toEqual(["flap", "flap", "flap"]);
    });

    it("rings before each of Skye's calls: a swish and a chime through, a swish and the gentle sound past", () => {
      playing("flying");
      happen({ game: "flying", event: { type: "call", site: 0, want: "high", cue: 2 } });
      happen({ game: "flying", event: { type: "through", site: 0, want: "high" } });
      happen({ game: "flying", event: { type: "call", site: 1, want: "under", cue: 2 } });
      happen({ game: "flying", event: { type: "missed", site: 1, want: "under", went: "over" } });
      expect(played()).toEqual(["callout", "swish", "correct", "callout", "swish", "tryagain"]);
    });

    it("leaves a star to the star's own sound, and lands quietly", () => {
      playing("flying");
      happen({ game: "flying", event: { type: "star", index: 0 } });
      happen({ game: "flying", event: { type: "hover", site: 0, want: "low" } });
      happen({ game: "flying", event: { type: "landed" } });
      expect(played()).toEqual([]);
    });
  });

  describe("the climb", () => {
    it("rings before Gus asks, clacks at the right hold, wobbles at another, rings the bell at the top and slides down", () => {
      playing("climbing");
      happen({ game: "climbing", event: { type: "ask", row: 0, letter: "A" } });
      happen({ game: "climbing", event: { type: "reach", row: 0, column: 1, letter: "A" } });
      happen({ game: "climbing", event: { type: "nope", row: 1, column: 0, letter: "C", want: "B" } });
      happen({ game: "climbing", event: { type: "top" } });
      happen({ game: "climbing", event: { type: "down" } });
      happen({ game: "climbing", event: { type: "done" } });
      expect(played()).toEqual(["callout", "clack", "correct", "wobble", "tryagain", "ding", "slide"]);
    });
  });

  describe("the round-up", () => {
    it("baas, higher than a grown-up sheep, as the round-up starts and as a lamb trots off", () => {
      playing("herding");
      happen({ game: "herding", event: { type: "go" } });
      happen({ game: "herding", event: { type: "trot", lamb: "lamb-1" } });
      expect(played()).toEqual(["baa", "baa"]);
      for (const rate of rates()) expect(rate).toBeGreaterThan(1.15);
    });

    it("rings a pen's bell as a lamb goes in, each pen its own bell", () => {
      playing("herding");
      const lambIn = (bell: "blue" | "yellow", home: number): ActivityEvent => ({
        game: "herding",
        event: { type: "in", lamb: `lamb-${home}`, pen: `pen-${bell}`, bell, count: home, home, of: 6 },
      });
      happen(lambIn("blue", 1));
      happen(lambIn("yellow", 2));
      happen(lambIn("blue", 3));
      expect(played()).toEqual(["jingle", "jingle", "jingle"]);
      const [blue, yellow, blueAgain] = rates();
      expect(yellow).toBeGreaterThan(blue * 1.1);
      expect(blueAgain).toBe(blue);
    });

    it("is gentle when a lamb comes to the other pen", () => {
      playing("herding");
      happen({ game: "herding", event: { type: "wrong", lamb: "lamb-1", pen: "pen-blue", bell: "yellow" } });
      expect(played()).toEqual(["tryagain"]);
    });
  });

  describe("the friends' words", () => {
    it("are read aloud: the very words shown on screen", () => {
      const events: ActivityEvent[] = [
        { game: "racing", event: { type: "call", fork: 0, side: "left" } },
        { game: "racing", event: { type: "whoosh", fork: 0, side: "left" } },
        { game: "racing", event: { type: "missed", fork: 1, called: "right", taken: "left" } },
        { game: "racing", event: { type: "finish", placing: 1, whooshes: 4 } },
        { game: "flying", event: { type: "call", site: 0, want: "high", cue: 2 } },
        { game: "flying", event: { type: "through", site: 0, want: "high" } },
        { game: "flying", event: { type: "home" } },
        { game: "climbing", event: { type: "ask", row: 0, letter: "A" } },
        { game: "climbing", event: { type: "reach", row: 0, column: 1, letter: "A" } },
        { game: "climbing", event: { type: "nope", row: 1, column: 0, letter: "C", want: "B" } },
        { game: "climbing", event: { type: "top" } },
        { game: "herding", event: { type: "go" } },
        { game: "herding", event: { type: "in", lamb: "lamb-1", pen: "pen-blue", bell: "blue", count: 1, home: 1, of: 6 } },
        { game: "herding", event: { type: "all", home: 6 } },
      ];
      for (const event of events) {
        const game = playing(event.game);
        speak.mockClear();
        happen(event);
        const words = activityWords(event, game);
        expect(words, `${event.game} ${event.event.type}`).not.toBeNull();
        // Where more is said than the line shows, the rest of it stands on the friend's card.
        const { line, say = line } = words!;
        const onTheCard = event.game === "herding" ? ` ${herdAskLine(["blue"])}` : "";
        expect([line, line + onTheCard], `${event.game} ${event.event.type}`).toContain(say);
        expect(said(), `${event.game} ${event.event.type}`).toEqual([say]);
        vi.advanceTimersByTime(10_000);
      }
    });

    it("leave out what passes quietly", () => {
      playing("racing");
      happen({ game: "racing", event: { type: "done", placing: 1, whooshes: 4, passed: true } });
      // Passing a marmot comes hard on the heels of a whoosh, and just before Yuki's next call: its chirp says it.
      happen({ game: "racing", event: { type: "overtake", marmot: "bramble" } });
      playing("flying");
      happen({ game: "flying", event: { type: "landed" } });
      playing("herding");
      happen({ game: "herding", event: { type: "trot", lamb: "lamb-1" } });
      happen({ game: "herding", event: { type: "done" } });
      expect(said()).toEqual([]);
    });

    it("ask kindly whether to go again, when a round is to be played again", () => {
      playing("racing");
      gameEvents.emit("activity-again", { id: "racing", round: 1 });
      expect(said()).toEqual([againWords("racing").line]);
    });
  });

  describe("taking turns to talk", () => {
    const instruction = MINIGAMES.racing.instruction;
    const start = () => gameEvents.emit("minigame-started", { id: "racing", round: 1, instruction });
    const call = (side: "left" | "right", fork = 0) => happen({ game: "racing", event: { type: "call", fork, side } });
    const whoosh = () => happen({ game: "racing", event: { type: "whoosh", fork: 0, side: "left" } });

    it("a quick word does not cut off a friend's call, though its sound still plays", () => {
      const game = playing("flying");
      const skye: ActivityEvent = { game: "flying", event: { type: "call", site: 0, want: "high", cue: 2 } };
      happen(skye);
      happen({ game: "flying", event: { type: "lap", lap: 1 } });
      expect(said()).toEqual([activityWords(skye, game)!.line]);
      expect(played()).toEqual(["callout", "flap"]);
    });

    it("once a call has been said, quick words are said again", () => {
      playing("racing");
      call("left");
      vi.advanceTimersByTime(sayingTime("Left!"));
      whoosh();
      expect(said()).toEqual(["Left!", "Whoosh!"]);
    });

    it("a friend's call waits for a quick word to finish, then follows straight on", () => {
      playing("racing");
      whoosh();
      call("right", 1);
      expect(said()).toEqual(["Whoosh!"]);
      vi.advanceTimersByTime(sayingTime("Whoosh!") - 1);
      expect(said()).toEqual(["Whoosh!"]);
      vi.advanceTimersByTime(1);
      expect(said()).toEqual(["Whoosh!", "Right!"]);
    });

    it("a reminder waits for the call before it to finish", () => {
      playing("racing");
      call("left");
      happen({ game: "racing", event: { type: "remind", fork: 0, side: "left" } });
      expect(said()).toEqual(["Left!"]);
      vi.advanceTimersByTime(sayingTime("Left!"));
      expect(said()).toEqual(["Left!", "Steer left!"]);
    });

    it("a quick word does not go ahead of a call waiting its turn, though its sound still plays", () => {
      playing("racing");
      const kind = "Yuki said left! Next one!";
      happen({ game: "racing", event: { type: "missed", fork: 0, called: "left", taken: "right" } });
      call("right", 1);
      expect(starLine(1, 20)).not.toBeNull();
      gameEvents.emit("star-collected", { id: "peaks-star-run", count: 1, total: 20 });
      vi.advanceTimersByTime(sayingTime(kind));
      expect(said()).toEqual([kind, "Right!"]);
      expect(played()).toEqual(["swish", "tryagain", "callout", "star"]);
    });

    it("what is said of the child's answer follows straight after the call it answers", () => {
      playing("racing");
      call("left");
      whoosh();
      expect(said()).toEqual(["Left!"]);
      vi.advanceTimersByTime(sayingTime("Left!"));
      expect(said()).toEqual(["Left!", "Whoosh!"]);
      vi.advanceTimersByTime(10_000);
      happen({ game: "racing", event: { type: "remind", fork: 1, side: "right" } });
      happen({ game: "racing", event: { type: "missed", fork: 1, called: "right", taken: "left" } });
      expect(said()).toEqual(["Left!", "Whoosh!", "Steer right!"]);
      vi.advanceTimersByTime(sayingTime("Steer right!"));
      expect(said()).toEqual(["Left!", "Whoosh!", "Steer right!", "Yuki said right! Next one!"]);
    });

    it("what is said of one answer waits for what is said of the last", () => {
      const game = playing("climbing");
      const reach = (row: number, letter: string): ActivityEvent => ({ game: "climbing", event: { type: "reach", row, column: 0, letter } });
      const a = activityWords(reach(0, "A"), game)!.line;
      const b = activityWords(reach(1, "B"), game)!.line;
      happen(reach(0, "A"));
      happen(reach(1, "B"));
      expect(said()).toEqual([a]);
      vi.advanceTimersByTime(sayingTime(a));
      expect(said()).toEqual([a, b]);
    });

    it("a quick word waits for what is said of the child's answer, then follows on", () => {
      playing("flying");
      happen({ game: "flying", event: { type: "through", site: 0, want: "high" } });
      happen({ game: "flying", event: { type: "home" } });
      expect(said()).toEqual(["Wheee!"]);
      vi.advanceTimersByTime(sayingTime("Wheee!"));
      expect(said()).toEqual(["Wheee!", "Home to the nest!"]);

      vi.advanceTimersByTime(10_000);
      const game = playing("racing");
      const last = game.id === "racing" ? game.state.calls.length - 1 : 0;
      const missed: ActivityEvent = { game: "racing", event: { type: "missed", fork: last, called: "right", taken: "left" } };
      const kind = activityWords(missed, game)!.line;
      happen(missed);
      happen({ game: "racing", event: { type: "finish", placing: 5, whooshes: 0 } });
      expect(said().slice(2)).toEqual([kind]);
      vi.advanceTimersByTime(sayingTime(kind));
      expect(said().slice(2)).toEqual([kind, "Over the line! Hooray!"]);
    });

    it("a game's instruction is said in full: a call waits for it, quick words are left unsaid", () => {
      playing("racing");
      start();
      for (const type of ["ready", "steady", "go"] as const) happen({ game: "racing", event: { type } });
      call("left");
      expect(said()).toEqual([instruction]);
      expect(played()).toEqual(["pick", "boop", "boop", "boop", "callout"]);
      vi.advanceTimersByTime(sayingTime(instruction) - 1);
      expect(said()).toEqual([instruction]);
      vi.advanceTimersByTime(1);
      expect(said()).toEqual([instruction, "Left!"]);
    });

    it("a call still waiting is never said once the child has answered it", () => {
      playing("racing");
      start();
      call("left");
      whoosh();
      vi.advanceTimersByTime(60_000);
      expect(said()).toEqual([instruction]);
    });

    it("Gus's question still waiting is never said once Milo has reached that letter", () => {
      playing("climbing");
      gameEvents.emit("minigame-started", { id: "climbing", round: 1, instruction: MINIGAMES.climbing.instruction });
      happen({ game: "climbing", event: { type: "ask", row: 0, letter: "A" } });
      happen({ game: "climbing", event: { type: "reach", row: 0, column: 1, letter: "A" } });
      vi.advanceTimersByTime(60_000);
      expect(said()).toEqual([MINIGAMES.climbing.instruction]);
    });

    it("Gus's kind word about another letter, which asks his question again, is always said: after the instructions, or after the question", () => {
      const game = playing("climbing");
      const climbIn = MINIGAMES.climbing.instruction;
      const nope: ActivityEvent = { game: "climbing", event: { type: "nope", row: 0, column: 0, letter: "C", want: "A" } };
      const kind = activityWords(nope, game)!.line;
      gameEvents.emit("minigame-started", { id: "climbing", round: 1, instruction: climbIn });
      happen({ game: "climbing", event: { type: "ask", row: 0, letter: "A" } });
      happen(nope);
      vi.advanceTimersByTime(sayingTime(climbIn));
      expect(said()).toEqual([climbIn, kind]);
      vi.advanceTimersByTime(10_000);
      const ask = { game: "climbing", event: { type: "ask", row: 0, letter: "A" } } as const;
      const askLine = activityWords(ask, game)!.line;
      happen(ask);
      happen(nope);
      expect(said()).toEqual([climbIn, kind, askLine]);
      vi.advanceTimersByTime(sayingTime(askLine));
      expect(said()).toEqual([climbIn, kind, askLine, kind]);
    });

    it("only the newest of the calls that waited is said", () => {
      playing("racing");
      start();
      call("left");
      happen({ game: "racing", event: { type: "remind", fork: 0, side: "left" } });
      vi.advanceTimersByTime(sayingTime(instruction));
      expect(said()).toEqual([instruction, "Steer left!"]);
    });

    it("a call still waiting when the game is left is never said", () => {
      playing("racing");
      start();
      call("left");
      useGameStore.setState({ activity: null });
      gameEvents.emit("activity-ended", { id: "racing" });
      vi.advanceTimersByTime(60_000);
      expect(said()).toEqual([instruction]);
    });

    it("every lamb is counted in, each count taking over from the last", () => {
      const game = playing("herding");
      const lambIn = (home: number): ActivityEvent => ({
        game: "herding",
        event: { type: "in", lamb: `lamb-${home}`, pen: "pen-blue", bell: "blue", count: home, home, of: 6 },
      });
      happen(lambIn(1));
      happen(lambIn(2));
      expect(said()).toEqual([activityWords(lambIn(1), game)!.line, activityWords(lambIn(2), game)!.line]);
    });

    it("a round's end is always said, once what was being said is over: its fanfare plays at once", () => {
      playing("racing");
      call("left");
      gameEvents.emit("minigame-round-complete", { id: "racing", round: 1, finished: false });
      expect(played()).toEqual(["callout", "win"]);
      expect(said()).toEqual(["Left!"]);
      vi.advanceTimersByTime(sayingTime("Left!"));
      expect(said()).toEqual(["Left!", "Great job! Ready for the next one?"]);
    });

    it("a star found on Skye's back is cheered, but not over her call", () => {
      playing("flying");
      happen({ game: "flying", event: { type: "call", site: 0, want: "high", cue: 2 } });
      gameEvents.emit("star-collected", { id: "peaks-star-1", count: 1, total: 10 });
      expect(said()).toHaveLength(1);
      expect(played()).toEqual(["callout", "star"]);
      vi.advanceTimersByTime(10_000);
      gameEvents.emit("star-collected", { id: "peaks-star-2", count: 10, total: 10 });
      expect(said()[1]).toBe(starLine(10, 10));
    });

    it("leaves the rest of the island alone: a star found on foot is always cheered, once what was being said is over", () => {
      gameEvents.emit("minigame-started", { id: "racing", round: 1, instruction });
      gameEvents.emit("star-collected", { id: "forest-star-1", count: 1, total: 10 });
      vi.advanceTimersByTime(sayingTime(instruction));
      expect(said()).toEqual([instruction, starLine(1, 10)]);
    });
  });
});

describe("the driving games", () => {
  /** A take-away, written with a sign that a voice might read any way at all. */
  const SUM: Sum = { text: "9 − 4", say: "9 take away 4", answer: 5, choices: [4, 5, 6] };
  /** Arlo's question once seven of the ten skittles have fallen. */
  const BOND: Sum = { text: "10 − 7", say: "10 take away 7", answer: 3, choices: [2, 3, 4] };
  const bump = (speed: number): KartEvent => ({ type: "bump", x: 0, z: 0, speed });

  /** Kart Skittles once Arlo has asked his question about the skittles. */
  function askingSkittles(): ActivityGame {
    const game = playing("skittles");
    if (game.id !== "skittles") throw new Error("Kart Skittles was not started");
    const asking: ActivityGame = { id: "skittles", state: { ...game.state, sum: BOND } };
    useGameStore.setState({ activity: { id: "skittles", round: 1, game: asking, status: "playing", leaving: false } });
    return asking;
  }

  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    useGameStore.setState({ activity: null });
    vi.useRealTimers();
  });

  describe("the Canyon Cup", () => {
    it("beeps for ready and steady, and higher for go", () => {
      playing("laps");
      for (const type of ["ready", "steady", "go"] as const) happen({ game: "laps", event: { type } });
      expect(played()).toEqual(["boop", "boop", "boop"]);
      const [ready, steady, go] = rates();
      expect(steady).toBe(ready);
      expect(go).toBeGreaterThan(ready * 1.5);
    });

    it("rings two little bells for each new lap, and the big bell for the last", () => {
      playing("laps");
      happen({ game: "laps", event: { type: "lap", lap: 2, last: false } });
      happen({ game: "laps", event: { type: "lap", lap: 3, last: true } });
      expect(played()).toEqual(["lap", "ding"]);
    });

    it("zooms past as Milo overtakes a racer he is told of, a friend named or a place in the first three, and passes the rest of the field as quietly as he gives a place up", () => {
      playing("laps");
      happen({ game: "laps", event: { type: "place", place: 2, was: 3, passed: "skip" } });
      happen({ game: "laps", event: { type: "place", place: 1, was: 3, passed: null } });
      happen({ game: "laps", event: { type: "place", place: 20, was: 21, passed: "juno" } });
      expect(played()).toEqual(["nyoom", "nyoom", "nyoom"]);
      happen({ game: "laps", event: { type: "place", place: 19, was: 20, passed: null } });
      happen({ game: "laps", event: { type: "place", place: 17, was: 19, passed: null } });
      happen({ game: "laps", event: { type: "place", place: 3, was: 2, passed: null } });
      happen({ game: "laps", event: { type: "place", place: 18, was: 17, passed: null } });
      expect(played()).toEqual(["nyoom", "nyoom", "nyoom"]);
    });

    it("names a friend Milo gets past only while nothing else is being said, and never cuts off a lap or a place in the first three to do it", () => {
      playing("laps");
      const past = (racer: RacerId, place: number): ActivityEvent => ({ game: "laps", event: { type: "place", place, was: place + 1, passed: racer } });
      happen({ game: "laps", event: { type: "lap", lap: 2, last: true } });
      happen(past("juno", 20));
      expect(said()).toEqual(["Last lap!"]);
      // Not said late, either: there will be another friend to name soon enough.
      vi.advanceTimersByTime(sayingTime("Last lap!"));
      expect(said()).toEqual(["Last lap!"]);
      happen(past("barley", 19));
      expect(said()).toEqual(["Last lap!", "You passed Barley!"]);
      happen({ game: "laps", event: { type: "place", place: 3, was: 4, passed: "skip" } });
      expect(said()).toEqual(["Last lap!", "You passed Barley!", "Up to third place!"]);
      happen(past("bramble", 2));
      happen(past("dottie", 18));
      expect(said()).toEqual(["Last lap!", "You passed Barley!", "Up to third place!", "Up to second place!"]);
    });

    it("is gentle, and softer than usual, about a stripe missed or the wrong way round", () => {
      playing("laps");
      happen({ game: "laps", event: { type: "missed", mark: 1 } });
      happen({ game: "laps", event: { type: "wrongWay" } });
      expect(played()).toEqual(["tryagain", "tryagain"]);
      for (const volume of volumes()) expect(volume).toBeLessThan(1);
    });

    it("makes no sound of its own while the others come to the grid: the words are all", () => {
      playing("laps");
      happen({ game: "laps", event: { type: "gather" } });
      expect(played()).toEqual([]);
      expect(said()).toEqual(["Here come all our friends!"]);
      // Zola's "Ready…" waits at least until that has been said.
      expect(CUP.gatherFor * 1000).toBeGreaterThanOrEqual(sayingTime("Here come all our friends!"));
    });

    it("makes no sound of its own when it helps a child on who gets no further: the words are all", () => {
      playing("laps");
      for (const how of ["go", "back", "arrows"] as const) happen({ game: "laps", event: { type: "help", how } });
      expect(played()).toEqual([]);
      expect(said()[0]).toBe("Hold Go to drive on!");
    });

    it("bonks softly when Milo's kart touches another, louder the harder they meet", () => {
      playing("laps");
      happen({ game: "laps", event: { type: "nudge", racer: "skip", x: 0, z: 0, speed: 1 } });
      happen({ game: "laps", event: { type: "nudge", racer: "pepper", x: 0, z: 0, speed: 6 } });
      expect(played()).toEqual(["bonk", "bonk"]);
      const [soft, hard] = volumes();
      expect(hard).toBeGreaterThan(soft);
      expect(hard).toBeLessThanOrEqual(1);
    });

    it("toots the horn as Milo crosses the line at the end", () => {
      playing("laps");
      happen({ game: "laps", event: { type: "finish", placing: 1 } });
      vi.advanceTimersByTime(5000);
      expect(played()).toEqual(["beep"]);
    });

    it("lets a few of those who are home already honk back softly, one after another, whatever his place", () => {
      for (const [placing, horns] of [[2, 1], [5, 4], [26, 6], [112, 6]]) {
        play.mockClear();
        playing("laps");
        happen({ game: "laps", event: { type: "finish", placing } });
        expect(played()).toEqual(["beep"]);
        let before = 1;
        for (let ms = 0; ms < 2000; ms += 100) {
          vi.advanceTimersByTime(100);
          // Never two in one go.
          expect(played().length - before).toBeLessThanOrEqual(1);
          before = played().length;
        }
        expect(played()).toEqual(Array(1 + horns).fill("beep"));
        for (const volume of volumes().slice(1)) expect(volume).toBeLessThanOrEqual(0.4);
      }
    });

    it("makes no sound of its own for a stripe crossed in turn, another racer home, or the race over", () => {
      playing("laps");
      happen({ game: "laps", event: { type: "mark", mark: 1 } });
      happen({ game: "laps", event: { type: "home", racer: "monty", placing: 1 } });
      happen({ game: "laps", event: { type: "done", placing: 2, passed: true } });
      expect(played()).toEqual([]);
    });
  });

  describe("Sum Gates", () => {
    it("rings before Ozzie asks, and zooms through a gate: the gentle sound for another number, a chime for the answer", () => {
      playing("gates");
      happen({ game: "gates", event: { type: "ask", sum: SUM, first: true } });
      happen({ game: "gates", event: { type: "slip", row: 0, gate: 0, chosen: 4 } });
      happen({ game: "gates", event: { type: "right", row: 1, gate: 1, answer: 5, right: 1, need: 5 } });
      expect(played()).toEqual(["callout", "nyoom", "tryagain", "nyoom", "correct"]);
    });

    it("is gentle when the kart goes round a row of gates", () => {
      playing("gates");
      happen({ game: "gates", event: { type: "missed", row: 2 } });
      expect(played()).toEqual(["tryagain"]);
    });

    it("toots the horn when every sum is done, and lights a gate up quietly", () => {
      playing("gates");
      happen({ game: "gates", event: { type: "glow" } });
      happen({ game: "gates", event: { type: "finish" } });
      happen({ game: "gates", event: { type: "done", passed: true } });
      expect(played()).toEqual(["beep"]);
    });
  });

  describe("the Long Jump", () => {
    it("rings before Roxy asks, beeps high for go, whistles up off the ramp and thumps down", () => {
      playing("jumps");
      happen({ game: "jumps", event: { type: "ask", pad: 3, label: 3, by: 1, first: true } });
      happen({ game: "jumps", event: { type: "line", line: 1 } });
      happen({ game: "jumps", event: { type: "go", line: 1 } });
      happen({ game: "jumps", event: { type: "takeoff", line: 1, speed: 12 } });
      happen({ game: "jumps", event: { type: "land", pad: 3 } });
      expect(played()).toEqual(["callout", "boop", "zoom", "thump"]);
      expect(rates()[1]).toBeGreaterThan(1.5);
    });

    it("is gentle about another pad, and chimes for the one asked for", () => {
      playing("jumps");
      happen({ game: "jumps", event: { type: "miss", pad: 2, label: 2, target: 3, short: true, misses: 1 } });
      happen({ game: "jumps", event: { type: "right", pad: 3, label: 3, right: 1, need: 5 } });
      expect(played()).toEqual(["tryagain", "correct"]);
    });

    it("toots the horn after the last landing, and shows the way quietly", () => {
      playing("jumps");
      happen({ game: "jumps", event: { type: "show" } });
      happen({ game: "jumps", event: { type: "glow" } });
      happen({ game: "jumps", event: { type: "back", line: 2, led: true } });
      happen({ game: "jumps", event: { type: "finish" } });
      happen({ game: "jumps", event: { type: "done", passed: true } });
      expect(played()).toEqual(["beep"]);
    });
  });

  describe("Parcel Post", () => {
    it("rings before Humphrey hands over a parcel, and rings the doorbell of the house it is for", () => {
      playing("parcels");
      happen({ game: "parcels", event: { type: "ask", clue: { house: "north", turn: null }, parcel: 1, first: true } });
      happen({ game: "parcels", event: { type: "delivered", house: "north", right: 1, need: 5 } });
      expect(played()).toEqual(["callout", "dingdong", "correct"]);
    });

    it("is gentle at another house", () => {
      playing("parcels");
      happen({ game: "parcels", event: { type: "other", house: "east", stops: 1 } });
      expect(played()).toEqual(["tryagain"]);
    });

    it("toots the horn when every parcel is delivered, and shows the way quietly", () => {
      playing("parcels");
      happen({ game: "parcels", event: { type: "glow" } });
      happen({ game: "parcels", event: { type: "lead" } });
      happen({ game: "parcels", event: { type: "finish" } });
      happen({ game: "parcels", event: { type: "done", passed: true } });
      expect(played()).toEqual(["beep"]);
    });
  });

  describe("Park It!", () => {
    it("rings before Daisy asks, and pulls on the handbrake in any bay: the gentle sound in another, a chime in the answer's", () => {
      playing("parking");
      happen({ game: "parking", event: { type: "ask", sum: SUM, shown: [4, 5, 6], first: true } });
      happen({ game: "parking", event: { type: "slip", bay: 0, chosen: 4, slips: 1 } });
      happen({ game: "parking", event: { type: "parked", bay: 1, answer: 5, neat: true, right: 1, need: 5 } });
      expect(played()).toEqual(["callout", "park", "tryagain", "park", "correct"]);
    });

    it("toots the horn after the last parking, and lights a bay up quietly", () => {
      playing("parking");
      happen({ game: "parking", event: { type: "glow" } });
      happen({ game: "parking", event: { type: "finish" } });
      happen({ game: "parking", event: { type: "done", passed: true } });
      expect(played()).toEqual(["beep"]);
    });
  });

  describe("Kart Skittles", () => {
    it("clonks for every skittle that falls, each a little differently", () => {
      playing("skittles");
      vi.spyOn(Math, "random").mockReturnValueOnce(0).mockReturnValueOnce(1).mockReturnValueOnce(0.5);
      for (let pin = 0; pin < 3; pin++) happen({ game: "skittles", event: { type: "fall", pin, yaw: pin } });
      expect(played()).toEqual(["skittle", "skittle", "skittle"]);
      const [low, high, middle] = rates();
      expect(low).toBeLessThan(middle);
      expect(middle).toBeLessThan(high);
      expect(low).toBeGreaterThanOrEqual(0.85);
      expect(high).toBeLessThanOrEqual(1.15);
    });

    it("is gentle when a first go knocks nothing over", () => {
      playing("skittles");
      happen({ game: "skittles", event: { type: "miss", misses: 1 } });
      expect(played()).toEqual(["tryagain"]);
    });

    it("rings before Arlo asks: the gentle sound for another number, a chime for the answer", () => {
      askingSkittles();
      happen({ game: "skittles", event: { type: "ask", sum: BOND, about: "left" } });
      happen({ game: "skittles", event: { type: "slip", chosen: 2, slips: 1 } });
      happen({ game: "skittles", event: { type: "right", answer: 3, right: 1, need: 3 } });
      expect(played()).toEqual(["callout", "tryagain", "correct"]);
    });

    it("says what came of a go in full before the next set is called, or the finish, after the rest that follows it", () => {
      const game = playing("skittles");
      const pins = game.id === "skittles" ? game.state.pins : [];
      const AFTER: [ActivityEvent, ActivityEvent][] = [
        [{ game: "skittles", event: { type: "spare", fell: 3, left: 0 } }, { game: "skittles", event: { type: "set", frame: 2, pins, eased: false } }],
        [{ game: "skittles", event: { type: "spare", fell: 0, left: 3 } }, { game: "skittles", event: { type: "finish" } }],
        [{ game: "skittles", event: { type: "miss", misses: 2 } }, { game: "skittles", event: { type: "set", frame: 1, pins, eased: true } }],
      ];
      for (const [go, next] of AFTER) {
        const came = activityWords(go, game)!.line;
        const then = activityWords(next, game)!.line;
        speak.mockClear();
        happen(go);
        vi.advanceTimersByTime(SKITTLES.rest * 1000);
        happen(next);
        expect(said(), came).toEqual([came]);
        vi.advanceTimersByTime(sayingTime(came) - SKITTLES.rest * 1000);
        expect(said(), came).toEqual([came, then]);
        vi.advanceTimersByTime(60_000);
      }
    });

    it("toots the horn after the last frame, and leaves the setting up, the counting and the second go to the skittles' own clonks", () => {
      const game = playing("skittles");
      const pins = game.id === "skittles" ? game.state.pins : [];
      happen({ game: "skittles", event: { type: "set", frame: 2, pins, eased: false } });
      happen({ game: "skittles", event: { type: "back", go: 2 } });
      happen({ game: "skittles", event: { type: "count", fell: 7, left: 3 } });
      happen({ game: "skittles", event: { type: "glow" } });
      happen({ game: "skittles", event: { type: "spare", fell: 3, left: 0 } });
      happen({ game: "skittles", event: { type: "finish" } });
      happen({ game: "skittles", event: { type: "done", passed: true } });
      expect(played()).toEqual(["beep"]);
    });
  });

  describe("the friends' words", () => {
    it("are read aloud: the very words shown on screen", () => {
      const first = playing("skittles");
      const pins = first.id === "skittles" ? first.state.pins : [];
      const events: ActivityEvent[] = [
        { game: "laps", event: { type: "gather" } },
        { game: "laps", event: { type: "ready" } },
        { game: "laps", event: { type: "lap", lap: 2, last: false } },
        { game: "laps", event: { type: "lap", lap: 3, last: true } },
        { game: "laps", event: { type: "missed", mark: 1 } },
        { game: "laps", event: { type: "wrongWay" } },
        { game: "laps", event: { type: "help", how: "go" } },
        { game: "laps", event: { type: "help", how: "back" } },
        { game: "laps", event: { type: "help", how: "arrows" } },
        { game: "laps", event: { type: "place", place: 1, was: 2, passed: "skip" } },
        { game: "laps", event: { type: "finish", placing: 3 } },
        { game: "gates", event: { type: "ask", sum: SUM, first: true } },
        { game: "gates", event: { type: "right", row: 0, gate: 1, answer: 5, right: 1, need: 5 } },
        { game: "gates", event: { type: "slip", row: 0, gate: 0, chosen: 4 } },
        { game: "gates", event: { type: "missed", row: 1 } },
        { game: "gates", event: { type: "finish" } },
        { game: "jumps", event: { type: "ask", pad: 3, label: 3, by: 1, first: true } },
        { game: "jumps", event: { type: "go", line: 1 } },
        { game: "jumps", event: { type: "right", pad: 3, label: 3, right: 1, need: 5 } },
        { game: "jumps", event: { type: "miss", pad: 2, label: 2, target: 3, short: true, misses: 1 } },
        { game: "jumps", event: { type: "back", line: 3, led: true } },
        { game: "jumps", event: { type: "finish" } },
        { game: "parcels", event: { type: "ask", clue: { house: "north", turn: null }, parcel: 1, first: true } },
        { game: "parcels", event: { type: "delivered", house: "north", right: 1, need: 5 } },
        { game: "parcels", event: { type: "other", house: "east", stops: 1 } },
        { game: "parcels", event: { type: "glow" } },
        { game: "parcels", event: { type: "lead" } },
        { game: "parcels", event: { type: "finish" } },
        { game: "parking", event: { type: "ask", sum: SUM, shown: [4, 5, 6], first: true } },
        { game: "parking", event: { type: "parked", bay: 1, answer: 5, neat: true, right: 1, need: 5 } },
        { game: "parking", event: { type: "slip", bay: 0, chosen: 4, slips: 1 } },
        { game: "parking", event: { type: "glow" } },
        { game: "parking", event: { type: "finish" } },
        { game: "skittles", event: { type: "set", frame: 1, pins, eased: false } },
        { game: "skittles", event: { type: "back", go: 2 } },
        { game: "skittles", event: { type: "miss", misses: 1 } },
        { game: "skittles", event: { type: "ask", sum: BOND, about: "left" } },
        { game: "skittles", event: { type: "right", answer: 3, right: 1, need: 3 } },
        { game: "skittles", event: { type: "spare", fell: 3, left: 0 } },
        { game: "skittles", event: { type: "finish" } },
      ];
      for (const event of events) {
        const game = playing(event.game);
        speak.mockClear();
        happen(event);
        const words = activityWords(event, game);
        expect(words, `${event.game} ${event.event.type}`).not.toBeNull();
        expect(said(), `${event.game} ${event.event.type}`).toEqual([spoken(words!)]);
        vi.advanceTimersByTime(10_000);
      }
    });

    it("read a sum aloud as it is said, not as it is written", () => {
      playing("gates");
      happen({ game: "gates", event: { type: "ask", sum: SUM, first: true } });
      vi.advanceTimersByTime(10_000);
      playing("parking");
      happen({ game: "parking", event: { type: "ask", sum: SUM, shown: [4, 5, 6], first: true } });
      expect(said()).toEqual(["What is 9 take away 4?", "What is 9 take away 4? Park in that bay!"]);
    });

    it("say again what was asked only while nobody else is talking", () => {
      playing("gates");
      gameEvents.emit("ask-again", { text: "What is 2 plus 3?" });
      expect(said()).toEqual(["What is 2 plus 3?"]);
      gameEvents.emit("ask-again", { text: "What is 2 plus 3?" });
      expect(said()).toEqual(["What is 2 plus 3?"]);
    });

    it("leave out what passes quietly", () => {
      const quiet: ActivityEvent[] = [
        { game: "laps", event: { type: "mark", mark: 1 } },
        { game: "laps", event: { type: "place", place: 3, was: 2, passed: null } },
        { game: "laps", event: { type: "nudge", racer: "skip", x: 0, z: 0, speed: 3 } },
        { game: "laps", event: { type: "home", racer: "skip", placing: 1 } },
        { game: "laps", event: { type: "done", placing: 2, passed: true } },
        { game: "gates", event: { type: "kart", event: bump(3) } },
        { game: "jumps", event: { type: "line", line: 1 } },
        { game: "jumps", event: { type: "takeoff", line: 1, speed: 12 } },
        { game: "jumps", event: { type: "land", pad: 3 } },
        { game: "jumps", event: { type: "back", line: 1, led: false } },
        { game: "skittles", event: { type: "back", go: 1 } },
        { game: "skittles", event: { type: "fall", pin: 0, yaw: 0 } },
        { game: "skittles", event: { type: "count", fell: 7, left: 3 } },
      ];
      for (const event of quiet) {
        playing(event.game);
        happen(event);
      }
      expect(said()).toEqual([]);
    });
  });

  describe("taking turns to talk", () => {
    /** A friend's question, an answer that is not the one asked for, and the answer that is. */
    interface Question {
      start(): ActivityGame;
      ask: ActivityEvent;
      other: ActivityEvent;
      right: ActivityEvent;
    }
    const QUESTIONS: Question[] = [
      {
        start: () => playing("gates"),
        ask: { game: "gates", event: { type: "ask", sum: SUM, first: true } },
        other: { game: "gates", event: { type: "slip", row: 0, gate: 0, chosen: 4 } },
        right: { game: "gates", event: { type: "right", row: 0, gate: 1, answer: 5, right: 1, need: 5 } },
      },
      {
        start: () => playing("jumps"),
        ask: { game: "jumps", event: { type: "ask", pad: 3, label: 3, by: 1, first: true } },
        other: { game: "jumps", event: { type: "miss", pad: 2, label: 2, target: 3, short: true, misses: 1 } },
        right: { game: "jumps", event: { type: "right", pad: 3, label: 3, right: 1, need: 5 } },
      },
      {
        start: () => playing("parcels"),
        ask: { game: "parcels", event: { type: "ask", clue: { house: "north", turn: null }, parcel: 1, first: true } },
        other: { game: "parcels", event: { type: "other", house: "east", stops: 1 } },
        right: { game: "parcels", event: { type: "delivered", house: "north", right: 1, need: 5 } },
      },
      {
        start: () => playing("parking"),
        ask: { game: "parking", event: { type: "ask", sum: SUM, shown: [4, 5, 6], first: true } },
        other: { game: "parking", event: { type: "slip", bay: 0, chosen: 4, slips: 1 } },
        right: { game: "parking", event: { type: "parked", bay: 1, answer: 5, neat: true, right: 1, need: 5 } },
      },
      {
        start: askingSkittles,
        ask: { game: "skittles", event: { type: "ask", sum: BOND, about: "left" } },
        other: { game: "skittles", event: { type: "slip", chosen: 2, slips: 1 } },
        right: { game: "skittles", event: { type: "right", answer: 3, right: 1, need: 3 } },
      },
    ];

    it("a question waiting for the game's instruction is still asked after another answer: it is still to be answered", () => {
      for (const { start, ask, other } of QUESTIONS) {
        const game = start();
        const instruction = MINIGAMES[game.id].instruction;
        speak.mockClear();
        gameEvents.emit("minigame-started", { id: game.id, round: 1, instruction });
        happen(ask);
        happen(other);
        vi.advanceTimersByTime(sayingTime(instruction));
        expect(said(), game.id).toEqual([instruction, spoken(activityWords(ask, game)!)]);
        vi.advanceTimersByTime(60_000);
      }
    });

    it("a question waiting for the game's instruction is never said once it is answered", () => {
      for (const { start, ask, right } of QUESTIONS) {
        const game = start();
        const instruction = MINIGAMES[game.id].instruction;
        speak.mockClear();
        gameEvents.emit("minigame-started", { id: game.id, round: 1, instruction });
        happen(ask);
        happen(right);
        vi.advanceTimersByTime(60_000);
        expect(said(), game.id).toEqual([instruction]);
      }
    });

    it("a question waiting for what is said of the last answer is still asked after another answer", () => {
      for (const { start, ask, other, right } of QUESTIONS) {
        const game = start();
        const question = spoken(activityWords(ask, game)!);
        const yes = activityWords(right, game)!.line;
        speak.mockClear();
        happen(right);
        happen(ask);
        happen(other);
        vi.advanceTimersByTime(sayingTime(yes));
        expect(said(), game.id).toEqual([yes, question]);
        vi.advanceTimersByTime(60_000);
      }
    });

    it("what is said of any answer follows straight after the question it answers", () => {
      for (const { start, ask, other, right } of QUESTIONS) {
        for (const answer of [other, right]) {
          const game = start();
          const question = spoken(activityWords(ask, game)!);
          const reply = activityWords(answer, game)!.line;
          speak.mockClear();
          happen(ask);
          happen(answer);
          expect(said(), `${game.id} ${answer.event.type}`).toEqual([question]);
          vi.advanceTimersByTime(sayingTime(question));
          expect(said(), `${game.id} ${answer.event.type}`).toEqual([question, reply]);
          vi.advanceTimersByTime(60_000);
        }
      }
    });

    it("the Cup's instruction is said in full: ready, steady and go only beep under it", () => {
      playing("laps");
      const instruction = MINIGAMES.laps.instruction;
      gameEvents.emit("minigame-started", { id: "laps", round: 1, instruction });
      for (const type of ["ready", "steady", "go"] as const) happen({ game: "laps", event: { type } });
      expect(said()).toEqual([instruction]);
      expect(played()).toEqual(["pick", "boop", "boop", "boop"]);
    });

    const gem = () => gameEvents.emit("treasure-collected", { id: "canyon-gem-1", kind: "gem", count: 1, total: 8 });
    const kit = () => gameEvents.emit("little-one-found", { id: "canyon-kit-1", name: "Dash", kind: "kit", count: 1, total: 5 });

    it("a gem or a kit found on the way is cheered by its sound, but not said over the friend's question", () => {
      for (const { start, ask } of QUESTIONS) {
        const game = start();
        const question = spoken(activityWords(ask, game)!);
        speak.mockClear();
        play.mockClear();
        happen(ask);
        gem();
        kit();
        vi.advanceTimersByTime(60_000);
        expect(said(), game.id).toEqual([question]);
        expect(played(), game.id).toEqual(["callout", "gem", "peep"]);
      }
    });

    it("a gem or a kit found on the way while nothing is being said is cheered in words at once", () => {
      playing("parcels");
      gem();
      expect(said()).toEqual(["You found a hidden gem! Can you find all eight?"]);
      vi.advanceTimersByTime(60_000);
      kit();
      expect(said()).toEqual(["You found a hidden gem! Can you find all eight?", "You found Dash! Dash will follow you now."]);
    });

    const PASSED = [
      { what: "a flag", near: () => gameEvents.emit("job-near", { id: "canyon-flag-1", kind: "raise" }), ask: "This flag has slid down its pole. Can you raise it?" },
      { what: "the music box", near: () => gameEvents.emit("music-near", { world: "canyon", done: false }), ask: "A music box! Can you copy its tune?" },
    ];

    it("a flag or the music box passed on the way is not asked about, but is once the game is over", () => {
      for (const { what, near, ask } of PASSED) {
        disconnect();
        disconnect = connectAudio();
        speak.mockClear();
        playing("parcels");
        near();
        vi.advanceTimersByTime(60_000);
        expect(said(), what).toEqual([]);
        useGameStore.setState({ activity: null });
        gameEvents.emit("activity-ended", { id: "parcels" });
        near();
        expect(said(), what).toEqual([ask]);
      }
    });
  });

  describe("the end of a game", () => {
    const round = "Great job! Ready for the next one?";
    const firstStar = { kind: "badge", title: "First Star", subtitle: "You found your very first star!" } as const;
    const card = "First Star! You found your very first star!";
    /** Every driving game cheers for this long after its finish before its round is over. */
    const CHEER = 2400;
    /** The last answer of each game, and the finish it brings with it. */
    const ENDS: { start(): ActivityGame; last: ActivityEvent; finish: ActivityEvent }[] = [
      { start: () => playing("gates"), last: { game: "gates", event: { type: "right", row: 0, gate: 1, answer: 5, right: 5, need: 5 } }, finish: { game: "gates", event: { type: "finish" } } },
      { start: () => playing("jumps"), last: { game: "jumps", event: { type: "right", pad: 3, label: 3, right: 4, need: 4 } }, finish: { game: "jumps", event: { type: "finish" } } },
      { start: () => playing("parcels"), last: { game: "parcels", event: { type: "delivered", house: "north-east", right: 3, need: 3 } }, finish: { game: "parcels", event: { type: "finish" } } },
      { start: () => playing("parking"), last: { game: "parking", event: { type: "parked", bay: 1, answer: 5, neat: true, right: 3, need: 3 } }, finish: { game: "parking", event: { type: "finish" } } },
      { start: askingSkittles, last: { game: "skittles", event: { type: "right", answer: 3, right: 3, need: 3 } }, finish: { game: "skittles", event: { type: "finish" } } },
    ];

    /** Each line as it is said, with when it was begun. */
    function timed(): [number, string][] {
      const at: [number, string][] = [];
      speak.mockImplementation((line) => {
        at.push([Date.now(), line]);
      });
      return at;
    }

    /** Each line is begun only once the one before it has been said in full. */
    function inFull(at: [number, string][], label: string): void {
      for (let i = 1; i < at.length; i++) expect(at[i][0] - at[i - 1][0], `${label}: "${at[i - 1][1]}"`).toBeGreaterThanOrEqual(sayingTime(at[i - 1][1]));
    }

    it("the last answer's words, the friend's cheer, the round's end and its reward card are each said in full, in turn", () => {
      for (const [before, { start, last, finish }] of ENDS.entries()) {
        const game = start();
        const at = timed();
        happen(last);
        happen(finish);
        vi.advanceTimersByTime(CHEER);
        gameEvents.emit("minigame-round-complete", { id: game.id, round: 1, finished: false });
        gameEvents.emit("celebration", firstStar);
        vi.advanceTimersByTime(60_000);
        expect(at.map(([, line]) => line), game.id).toEqual([activityWords(last, game)!.line, activityWords(finish, game)!.line, endLine(false, before), card]);
        inFull(at, game.id);
      }
    });

    it("the Cup's cheer is said in full before the question whether to race again, and its reward card after that", () => {
      const game = playing("laps");
      const finish: ActivityEvent = { game: "laps", event: { type: "finish", placing: 4 } };
      const at = timed();
      happen(finish);
      vi.advanceTimersByTime(1000);
      gameEvents.emit("activity-again", { id: "laps", round: 1 });
      gameEvents.emit("celebration", firstStar);
      vi.advanceTimersByTime(60_000);
      expect(at.map(([, line]) => line)).toEqual([activityWords(finish, game)!.line, againWords("laps").line, card]);
      inFull(at, "laps");
    });

    it("a question still waiting as the round ends is never said: it is old news", () => {
      const game = playing("gates");
      const ask: ActivityEvent = { game: "gates", event: { type: "ask", sum: SUM, first: false } };
      const yes = activityWords(ENDS[0].last, game)!.line;
      happen(ENDS[0].last);
      happen(ask);
      gameEvents.emit("minigame-round-complete", { id: "gates", round: 1, finished: false });
      vi.advanceTimersByTime(60_000);
      expect(said()).toEqual([yes, round]);
    });

    it("once the round is over, a star found on the way is cheered by its sound alone", () => {
      const { start, last, finish } = ENDS[0];
      const game = start();
      happen(last);
      happen(finish);
      vi.advanceTimersByTime(CHEER);
      gameEvents.emit("minigame-round-complete", { id: game.id, round: 1, finished: false });
      gameEvents.emit("star-collected", { id: "canyon-star-1", count: 1, total: 20 });
      while (!said().includes(round)) vi.advanceTimersByTime(100);
      gameEvents.emit("star-collected", { id: "canyon-star-2", count: 1, total: 20 });
      vi.advanceTimersByTime(60_000);
      expect(said()).toEqual([activityWords(last, game)!.line, activityWords(finish, game)!.line, round]);
      expect(played().filter((id) => id === "star")).toHaveLength(2);
    });

    it("a round's end waits for the friend's cheer even when the cheer is a moment late to start", () => {
      const { start, last, finish } = ENDS[0];
      const game = start();
      const yes = activityWords(last, game)!.line;
      const at = timed();
      happen(last);
      happen(finish);
      // The cheer's turn has come, but the browser has not yet got round to it as the round ends.
      vi.setSystemTime(Date.now() + sayingTime(yes) + 5);
      gameEvents.emit("minigame-round-complete", { id: game.id, round: 1, finished: false });
      vi.advanceTimersByTime(60_000);
      expect(at.map(([, line]) => line)).toEqual([yes, activityWords(finish, game)!.line, round]);
      inFull(at, game.id);
    });

    it("the next round's instruction takes over at once from a round's end and a card still waiting", () => {
      const { start, last, finish } = ENDS[0];
      const game = start();
      happen(last);
      happen(finish);
      vi.advanceTimersByTime(CHEER);
      gameEvents.emit("minigame-round-complete", { id: game.id, round: 1, finished: false });
      gameEvents.emit("celebration", firstStar);
      gameEvents.emit("minigame-started", { id: game.id, round: 2, instruction: "Round 2!" });
      vi.advanceTimersByTime(60_000);
      expect(said()).toEqual([activityWords(last, game)!.line, activityWords(finish, game)!.line, "Round 2!"]);
    });

    it("a newer card's words take over from a card still waiting for the round's end", () => {
      const { start, last, finish } = ENDS[0];
      const game = start();
      happen(last);
      happen(finish);
      vi.advanceTimersByTime(CHEER);
      gameEvents.emit("minigame-round-complete", { id: game.id, round: 1, finished: false });
      gameEvents.emit("celebration", firstStar);
      gameEvents.emit("celebration", { kind: "level-up", title: "Level 2!", subtitle: "You are now a Helper!" });
      vi.advanceTimersByTime(60_000);
      expect(said().slice(2)).toEqual([round, "Level 2! You are now a Helper!"]);
    });

    it("leaving the game leaves a round's end and its card unsaid", () => {
      const { start, last, finish } = ENDS[0];
      const game = start();
      happen(last);
      happen(finish);
      vi.advanceTimersByTime(CHEER);
      gameEvents.emit("minigame-round-complete", { id: game.id, round: 1, finished: false });
      gameEvents.emit("celebration", firstStar);
      gameEvents.emit("activity-ended", { id: game.id });
      expect(vi.getTimerCount(), "nothing is left waiting to be said").toBe(0);
      vi.advanceTimersByTime(60_000);
      expect(said()).toEqual([activityWords(last, game)!.line, activityWords(finish, game)!.line]);
    });
  });
});

describe("the kart", () => {
  const bump = (speed: number): KartEvent => ({ type: "bump", x: 0, z: 0, speed });

  afterEach(() => {
    useGameStore.setState({ activity: null });
  });

  it("starts up as Milo hops in, and putters to a stop as he hops out", () => {
    gameEvents.emit("kart-in", {});
    gameEvents.emit("kart-out", {});
    expect(played()).toEqual(["rev", "putter"]);
    expect(said()).toEqual([]);
  });

  it("bonks softly when it bumps into something, louder the harder it hits", () => {
    gameEvents.emit("kart-event", bump(1));
    gameEvents.emit("kart-event", bump(8));
    gameEvents.emit("kart-event", bump(KART.top));
    expect(played()).toEqual(["bonk", "bonk", "bonk"]);
    const [soft, harder, hardest] = volumes();
    expect(harder).toBeGreaterThan(soft);
    expect(hardest).toBeGreaterThanOrEqual(harder);
    expect(hardest).toBeLessThanOrEqual(1);
  });

  it("digs in and lets the earth run out for the digger's Scoop, with a small note where the arm has no room", () => {
    for (const does of ["scoop", "tip", "pour"] as const) gameEvents.emit("free-dig", { does, x: 0, z: 0 });
    expect(played()).toEqual(["scoop", "sandpour"]);
    gameEvents.emit("free-dig", { does: "tight", x: 0, z: 0 });
    expect(played()).toHaveLength(3);
  });

  it("splashes when deep water turns it back, whistles up off a ramp and thumps back down", () => {
    gameEvents.emit("kart-event", { type: "splash", x: 0, z: 0 });
    gameEvents.emit("kart-event", { type: "takeoff", x: 0, z: 0 });
    gameEvents.emit("kart-event", { type: "land", x: 0, z: 4, distance: 4 });
    expect(played()).toEqual(["splash", "zoom", "thump"]);
  });

  it("sounds just the same in the driving games", () => {
    gameEvents.emit("kart-event", bump(4));
    const [free] = volumes();
    const knocks: ActivityEvent[] = [
      { game: "laps", event: { type: "kart", event: bump(4) } },
      { game: "gates", event: { type: "kart", event: bump(4) } },
      { game: "parcels", event: { type: "kart", event: bump(4) } },
      { game: "parking", event: { type: "kart", event: bump(4) } },
      { game: "skittles", event: { type: "kart", event: { type: "splash", x: 0, z: 0 } } },
    ];
    for (const knock of knocks) {
      playing(knock.game);
      play.mockClear();
      happen(knock);
      expect(played(), knock.game).toEqual([knock.game === "skittles" ? "splash" : "bonk"]);
      if (knock.game !== "skittles") expect(volumes()[0], knock.game).toBe(free);
    }
  });
});

describe("the railway", () => {
  const engine = (speed: number, mode: DriveMode = "driving") =>
    useGameStore.setState({ phase: "playing", activity: null, drive: { ...parked(speed), mode } });
  const parked = (speed: number) => {
    const waiting = waitingEngine(ENGINE_LINE, 0);
    return { ...waiting, kart: { ...waiting.kart, speed } };
  };

  beforeEach(() => {
    useProgressStore.getState().travel("railway");
    play.mockClear();
    speak.mockClear();
  });

  afterEach(() => {
    useGameStore.setState({ phase: "menu", activity: null, drive: null });
    useProgressStore.getState().travel("forest");
  });

  it("has a tune of its own", () => {
    expect(setMusic.mock.lastCall).toEqual(["music-railway"]);
  });

  it("raises steam as Milo climbs into the cab and lets it go as he climbs down, with nothing of the kart's", () => {
    gameEvents.emit("kart-in", {});
    gameEvents.emit("kart-out", {});
    expect(played()).toEqual(["steamUp", "steamDown"]);
  });

  it("chuffs faster and louder the faster the engine runs, either way, and is quiet while it stands", () => {
    const hum = () => setEngine.mock.lastCall?.[0];
    engine(0);
    expect(hum()).toBeNull();
    const at = (speed: number) => {
      engine(speed);
      return hum()!;
    };
    const [slow, half, top] = [at(1), at(ENGINE.top / 2), at(ENGINE.top)];
    expect([slow.id, half.id, top.id]).toEqual(["engine-steam", "engine-steam", "engine-steam"]);
    expect(slow.rate).toBeLessThan(half.rate);
    expect(half.rate).toBeLessThan(top.rate);
    expect(slow.volume).toBeLessThan(top.volume);
    expect(top.volume).toBeLessThanOrEqual(1);
    expect(at(-3)).toEqual(at(3));
    useGameStore.setState({ drive: parked(0) });
    expect(hum()).toBeNull();
  });

  it("clacks over the points, clunks as the lever moves, and rumbles as the turntable turns", () => {
    const heard = (event: EngineEvent) => {
      play.mockClear();
      gameEvents.emit("engine-event", event);
      return played();
    };
    expect(heard({ type: "whistle" })).toEqual(["railWhistle"]);
    expect(heard({ type: "points" })).toEqual(["joints"]);
    expect(heard({ type: "lever", lever: -1 })).toEqual(["clunk"]);
    expect(heard({ type: "wobble" })).toEqual(["wobble"]);
    expect(heard({ type: "end", node: "halt-1" })).toEqual(["hiss"]);
    expect(heard({ type: "turning" })).toEqual(["turntable"]);
    expect(heard({ type: "turned" })).toEqual(["coupling"]);
    expect(said()).toEqual([]);
    // Go held on at the end of a siding: told in words, not with a sound.
    expect(heard({ type: "buffers" })).toEqual([]);
    expect(said()).toEqual(["The end of the line! Hold Brake to go back!"]);
  });

  it("chimes for each thing done right in its games, and never for a slip, which has only the gentle sound", () => {
    const right: ActivityEvent[] = [
      { game: "steaming", event: { type: "clear", place: "tunnel" } },
      { game: "coupling", event: { type: "right", seats: 23, right: 1, need: 3 } },
      { game: "stopping", event: { type: "right", number: 40, right: 1, need: 3 } },
      { game: "shunting", event: { type: "right", front: 6, truck: 4, goal: 10, right: 1, need: 4 } },
      { game: "chiming", event: { type: "right", minutes: 180, right: 1, need: 4 } },
      { game: "routing", event: { type: "right", halt: 2, right: 1, need: 3 } },
    ];
    const slips: ActivityEvent[] = [
      { game: "coupling", event: { type: "slip", seats: 20, friends: 23, why: "few" } },
      { game: "stopping", event: { type: "slip", at: 30, target: 40, side: "before" } },
      { game: "shunting", event: { type: "slip", front: 6, truck: 3, makes: 9, goal: 10 } },
      { game: "chiming", event: { type: "slip", minutes: 120, target: 180 } },
      { game: "routing", event: { type: "slip", at: 1, halt: 2 } },
    ];
    for (const event of [...right, ...slips]) {
      const good = right.includes(event);
      playing(event.game);
      play.mockClear();
      happen(event);
      expect(played().includes("correct"), event.game).toBe(good);
      expect(played().includes("tryagain"), event.game).toBe(!good);
    }
  });

  it("says a question again only while it is still to be answered: a slip leaves it waiting, and the right answer does not", () => {
    vi.useFakeTimers();
    const ask: ActivityEvent = { game: "shunting", event: { type: "ask", front: 6, goal: 10, first: false } };
    const said1 = (last: ActivityEvent) => {
      const game = playing("shunting");
      speak.mockClear();
      gameEvents.emit("minigame-started", { id: "shunting", instruction: "Send the truck that makes the number!" } as never);
      happen(ask);
      happen(last);
      vi.advanceTimersByTime(60_000);
      gameEvents.emit("activity-ended", { id: "shunting" });
      return said().includes(activityWords(ask, game)!.line);
    };
    expect(said1({ game: "shunting", event: { type: "slip", front: 6, truck: 3, makes: 9, goal: 10 } })).toBe(true);
    expect(said1({ game: "shunting", event: { type: "right", front: 6, truck: 4, goal: 10, right: 1, need: 4 } })).toBe(false);
    vi.useRealTimers();
  });
});

describe("the kart's engine", () => {
  const kart = (speed: number) => ({ ...parkedKart(KART_HOME, CANYON_ROADS), speed });
  /** Milo at the wheel of his own kart, between the games. */
  const driving = (speed: number, mode: DriveMode = "driving") => useGameStore.setState({ phase: "playing", activity: null, drive: { kart: kart(speed), mode, time: 0 } });
  /** The hum the engine was last told to make, or null for none. */
  const hum = () => setEngine.mock.lastCall?.[0];

  afterEach(() => {
    useGameStore.setState({ phase: "menu", activity: null, drive: null });
  });

  it("is quiet until Milo sits in the kart, and while the kart waits for him", () => {
    expect(setEngine.mock.calls).toEqual([[null]]);
    useGameStore.setState({ phase: "playing", drive: waitingKart(KART_HOME, CANYON_ROADS, 0) });
    expect(hum()).toBeNull();
  });

  it("idles low and soft as Milo hops in, and rises in pitch and loudness with the kart's speed", () => {
    driving(0);
    const idle = hum()!;
    driving(KART.top / 2);
    const half = hum()!;
    driving(KART.top);
    const top = hum()!;
    expect(idle.rate).toBeLessThan(half.rate);
    expect(half.rate).toBeLessThan(top.rate);
    expect(idle.volume).toBeLessThan(half.volume);
    expect(half.volume).toBeLessThan(top.volume);
    // A low hum at rest, never a squeal at full speed, and never louder than the sound itself.
    expect(idle.rate).toBeGreaterThanOrEqual(0.7);
    expect(top.rate).toBeLessThanOrEqual(2);
    expect(idle.volume).toBeGreaterThan(0);
    expect(top.volume).toBeLessThanOrEqual(1);
  });

  it("hums just the same going backwards", () => {
    driving(4);
    const forwards = hum();
    driving(-4);
    expect(hum()).toEqual(forwards);
  });

  it("keeps humming as the kart rolls to a stop for Milo to hop out, and falls quiet once it is parked", () => {
    driving(6);
    driving(3, "stopping");
    expect(hum()).toMatchObject({ rate: expect.any(Number), volume: expect.any(Number) });
    driving(0, "parked");
    expect(hum()).toBeNull();
  });

  it("falls quiet while the game is paused or at the title screen, and hums again when play goes on", () => {
    driving(5);
    const going = hum();
    useGameStore.setState({ phase: "paused" });
    expect(hum()).toBeNull();
    useGameStore.setState({ phase: "playing" });
    expect(hum()).toEqual(going);
    useGameStore.setState({ phase: "menu" });
    expect(hum()).toBeNull();
  });

  it("hums in every driving game, but not on Yuki's sleds", () => {
    useGameStore.setState({ phase: "playing", drive: null });
    for (const id of DRIVING_GAMES) {
      playing(id);
      expect(hum(), id).toMatchObject({ rate: expect.any(Number), volume: expect.any(Number) });
      useGameStore.setState({ activity: null });
      expect(hum(), id).toBeNull();
    }
    playing("racing");
    expect(hum()).toBeNull();
  });

  it("is told only when its hum would change", () => {
    driving(0);
    const told = setEngine.mock.calls.length;
    driving(0.01);
    useGameStore.setState({ panel: null });
    expect(setEngine.mock.calls.length).toBe(told);
  });

  it("falls quiet when the game is taken down, and is left alone after", () => {
    driving(8);
    disconnect();
    expect(hum()).toBeNull();
    setEngine.mockClear();
    driving(12);
    expect(setEngine).not.toHaveBeenCalled();
  });
});

describe("a word of help while he is on foot", () => {
  it("is read aloud, but talks over nobody", () => {
    const talking = vi.spyOn(voice, "talking", "get").mockReturnValue(true);
    gameEvents.emit("tip", { line: "Push the blue ball up!" });
    expect(said()).toEqual([]);
    talking.mockReturnValue(false);
    gameEvents.emit("tip", { line: "Push the blue ball up!" });
    expect(said()).toEqual(["Push the blue ball up!"]);
  });
});

describe("whoever is touched, called or bumped into", () => {
  it("answers softly with a voice of their own, and nothing is said", () => {
    const { mission } = getWorld("forest");
    gameEvents.emit("touched", { kind: "friend", id: "olive" });
    gameEvents.emit("touched", { kind: "little", id: mission.littleOnes[0].id });
    gameEvents.emit("touched", { kind: "star", id: "star-1" });
    gameEvents.emit("touched", { kind: "balloon", id: "balloon" });
    gameEvents.emit("friend-calls", { id: "dottie" });
    gameEvents.emit("friend-bumped", { id: "bruno" });
    gameEvents.emit("star-calls", { id: "star-2" });
    expect(played()).toEqual(["hoot", "peep", "chime", "whoosh", "quack", "bear", "chime"]);
    for (const volume of volumes()) expect(volume).toBeLessThan(0.75);
    // From further off a friend calls more softly than from close by.
    expect(volumes()[4]).toBeLessThan(volumes()[0]);
    // Whoever giggles is a little higher than when they say hello.
    expect(rates()[5]).toBeGreaterThan(1.1);
    expect(said()).toEqual([]);
  });

  it("hears Milo say hello as he waves, and giggle", () => {
    vi.useFakeTimers();
    gameEvents.emit("touched", { kind: "milo", id: "wave" });
    vi.advanceTimersByTime(1500);
    expect(played()).toEqual(["jump"]);
    play.mockClear();
    gameEvents.emit("touched", { kind: "milo", id: "giggle" });
    vi.advanceTimersByTime(1500);
    // Hee, hee, hee.
    expect(played()).toEqual(["peep", "peep", "peep"]);
    expect(Math.max(...volumes())).toBeLessThan(0.6);
    vi.useRealTimers();
  });
});

describe("the water that is too deep", () => {
  it("answers with a soft splash, and under the sea with a swish", () => {
    gameEvents.emit("deep", {});
    expect(played()).toEqual(["splash"]);
    useProgressStore.setState({ world: "reef" });
    gameEvents.emit("deep", {});
    expect(played()).toEqual(["splash", "paddle"]);
    useProgressStore.setState({ world: "forest" });
  });
});
