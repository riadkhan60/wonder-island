import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";
import { ACTIVITY_HOSTS, startActivity, type ActivityEvent } from "@/game/logic/activities";
import { DRUMMING, drumWaits, type DrumEvent } from "@/game/logic/beatAndRest";
import { MINIGAMES } from "@/game/logic/minigames";
import { completePuzzleRound } from "@/game/logic/progression";
import { gameEvents } from "@/game/state/events";
import { useGameStore } from "@/game/state/gameStore";
import { useProgressStore } from "@/game/state/progressStore";
import { runtime } from "@/game/state/runtime";
import type { NpcId } from "@/game/world/types";
import { audio, SFX_IDS, type SfxId } from "./audio";
import { connectAudio, sayingTime, talking } from "./director";
import { voice } from "./voice";

let disconnect: () => void;
const play = vi.spyOn(audio, "play").mockImplementation(() => {});
const setMusic = vi.spyOn(audio, "setMusic").mockImplementation(() => {});
const speak = vi.spyOn(voice, "speak").mockImplementation(() => {});
const played = () => play.mock.calls.map(([id]) => id);

/** What one thing that happens in a garden game sounds like. */
function sounds<G extends ActivityEvent["game"]>(game: G, event: Extract<ActivityEvent, { game: G }>["event"]): string[] {
  play.mockClear();
  gameEvents.emit("activity-event", { game, event } as ActivityEvent);
  return played();
}

beforeEach(() => {
  vi.useFakeTimers();
  play.mockClear();
  setMusic.mockClear();
  speak.mockClear();
  disconnect = connectAudio();
});
afterEach(() => {
  disconnect();
  useGameStore.setState({ activity: null });
  useProgressStore.getState().reset();
  vi.useRealTimers();
});

describe("the garden's sounds", () => {
  it("greet Milo in seven voices, each a friend's own", () => {
    const voices: [NpcId, SfxId][] = [
      ["lacey", "tickle"],
      ["darcy", "whir"],
      ["anton", "tictac"],
      ["ember", "twinkle"],
      ["bert", "brrm"],
      ["barnaby", "bumble"],
      ["griff", "zither"],
    ];
    for (const [speaker, sound] of voices) {
      play.mockClear();
      gameEvents.emit("dialog-line", { speaker, text: "Hello!" });
      expect(played(), speaker).toEqual([sound]);
      gameEvents.emit("dialog-closed", {});
    }
  });

  it("squeak for a buglet, the smallest of all the little ones, higher than for any other", () => {
    const rate = (kind: "mouseling" | "buglet") => {
      play.mockClear();
      gameEvents.emit("little-one-found", { id: "x", name: "Dot", kind, count: 1, total: 5 });
      expect(played()).toEqual(["peep"]);
      return play.mock.lastCall?.[1]?.rate ?? 1;
    };
    expect(rate("buglet")).toBeGreaterThan(rate("mouseling"));
  });

  it("have a tune of their own", () => {
    useProgressStore.getState().travel("garden");
    expect(setMusic.mock.lastCall).toEqual(["music-garden"]);
  });

  it("ask for a seedling to be propped, and sound like string wound round a twig", () => {
    gameEvents.emit("job-done", { id: "x", kind: "prop", count: 2, total: 6 } as never);
    expect(played()).toEqual(["twine"]);
  });

  it("whirr as Milo hops on Shimmer and settle as he lands", () => {
    gameEvents.emit("wings-in", {});
    gameEvents.emit("wings-out", {});
    expect(played()).toEqual(["liftwings", "foldwings"]);
    play.mockClear();
    gameEvents.emit("wings-event", { type: "brush" });
    gameEvents.emit("wings-event", { type: "edge" });
    gameEvents.emit("wings-event", { type: "in" });
    expect(played()).toEqual(["rustle", "swish"]);
  });

  it("never use a sound that is not there", () => {
    for (const id of ["tickle", "whir", "seed", "drip", "dab", "slice", "drum", "twine"] as SfxId[]) expect(SFX_IDS).toContain(id);
  });
});

describe("the garden's games", () => {
  it("chime when it is right, and make the same gentle sound as ever when it is something else", () => {
    expect(sounds("planting", { type: "right", rows: 2, each: 5, total: 10, right: 1, need: 3 })).toEqual(["correct"]);
    expect(sounds("doubling", { type: "right", one: 3, both: 6, done: 1, need: 3 })).toEqual(["glow", "correct"]);
    expect(sounds("mirroring", { type: "match", flown: 1, need: 3 })).toEqual(["flutter", "correct"]);
    expect(sounds("slicing", { type: "right", round: 1, want: 2, right: 1, need: 3 })).toEqual(["correct"]);
    expect(sounds("drumming", { type: "right", right: 1, need: 3 })).toEqual(["correct"]);
    expect(sounds("planting", { type: "slip", chosen: 9, total: 10 })).toEqual(["tryagain"]);
    expect(sounds("doubling", { type: "other", left: 3, right: 4 })).toEqual(["tryagain"]);
    expect(sounds("slicing", { type: "other", round: 1, bigger: "left", at: 1, want: 2 })).toEqual(["tryagain"]);
    expect(sounds("drumming", { type: "other", why: "beat" })).toEqual(["tryagain"]);
  });

  it("count the rows on a rising note, and drip higher as a leaf fills", () => {
    sounds("planting", { type: "row", row: 1, total: 5 });
    const low = play.mock.lastCall![1]!.rate!;
    expect(sounds("planting", { type: "row", row: 4, total: 20 })).toEqual(["seed"]);
    expect(play.mock.lastCall![1]!.rate!).toBeGreaterThan(low);
    sounds("doubling", { type: "drop", way: "on", left: 6, right: 1 });
    const drip = play.mock.lastCall![1]!.rate!;
    sounds("doubling", { type: "drop", way: "on", left: 6, right: 5 });
    expect(play.mock.lastCall![1]!.rate!).toBeGreaterThan(drip);
  });

  it("drum on every beat, and keep quiet in every rest", () => {
    expect(sounds("drumming", { type: "hear", place: 0, beat: true, band: false })).toEqual(["drum"]);
    expect(sounds("drumming", { type: "hear", place: 1, beat: false, band: false })).toEqual([]);
    expect(sounds("drumming", { type: "hear", place: 2, beat: true, band: true })).toEqual(["drum", "zither"]);
    expect(sounds("drumming", { type: "tap", place: 0, good: true })).toEqual(["drum"]);
    expect(sounds("drumming", { type: "tap", place: 1, good: false })).toEqual(["drum"]);
  });

  it("ring for a ring flown through, and toot nothing at a miss", () => {
    expect(sounds("skimming", { type: "ring", through: 2 })).toEqual(["swish", "correct"]);
    expect(sounds("skimming", { type: "miss", misses: 1 })).not.toContain("correct");
    expect(sounds("skimming", { type: "lap", lap: 1, left: 1 })).toEqual(["ding"]);
    expect(sounds("skimming", { type: "fly", event: { type: "brush" } })).toEqual(["rustle"]);
  });

  it("have a host whose voice is there for every game", () => {
    for (const id of ["skimming", "planting", "doubling", "mirroring", "slicing", "drumming"] as const) {
      expect(ACTIVITY_HOSTS[id]).toBeTruthy();
      expect(startActivity(id, 1, 1, 0).id).toBe(id);
    }
  });
});

describe("the friends' words in the garden's games", () => {
  it("ask for the next one after what is said of the last", () => {
    const game = startActivity("planting", 1, 5, 0);
    useGameStore.setState({ activity: { id: "planting", round: 1, game, status: "playing", leaving: false } as never });
    sounds("planting", { type: "right", rows: 2, each: 5, total: 10, right: 1, need: 3 });
    sounds("planting", { type: "ask", round: 1, rows: 3, each: 5, total: 15, first: false });
    expect(speak).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(12_000);
    expect(speak).toHaveBeenCalledTimes(2);
    expect(speak.mock.lastCall![0]).toMatch(/3 rows|three rows/i);
  });
});

describe("Beat and Rest with Griff's words read aloud", () => {
  const FRAME = 1 / 60;
  const YOUR_TURN = "Your turn! Tap the drum!";
  /** What a child does with a row of Griff's: taps every beat in time, only the first of them, or nothing until he has tapped it once more. */
  type Child = "keeps" | "misses" | "waits";
  const aloud = vi.spyOn(voice, "aloud", "get");
  const game = () => useGameStore.getState();

  interface Told {
    /** Every line said, with when it began and when it is over. */
    lines: { line: string; from: number; until: number }[];
    events: { event: DrumEvent; at: number }[];
  }

  beforeEach(() => {
    aloud.mockReturnValue(true);
    useGameStore.setState({ phase: "playing", activity: null, dialog: null });
  });

  /** Plays rounds of the game through its store, a frame at a time, with the voice's own clock going along; `make` is how soon the child has the band play their row. */
  function play(rounds: number, child: Child, make = 1.5): Told {
    const told: Told = { lines: [], events: [] };
    const off = gameEvents.on("activity-event", (activity) => {
      if (activity.game === "drumming") told.events.push({ event: activity.event, at: Date.now() });
    });
    speak.mockImplementation((line: string) => {
      const last = told.lines[told.lines.length - 1];
      if (last) last.until = Math.min(last.until, Date.now());
      told.lines.push({ line, from: Date.now(), until: Date.now() + sayingTime(line) });
    });
    runtime.time = 0;
    game().startMinigame("drumming");
    let quiet = true;
    for (let t = 0; t < 400 && rounds > 0; t += FRAME) {
      vi.advanceTimersByTime(FRAME * 1000);
      runtime.time += FRAME;
      game().tickActivity(runtime.time, { steer: 0, throttle: 0, brake: 0, milo: { x: 0, z: 0 }, talking: talking() });
      const session = game().activity!;
      if (session.status !== "playing") {
        rounds--;
        vi.advanceTimersByTime(20_000);
        if (rounds > 0) game().nextActivity();
        continue;
      }
      if (session.game.id !== "drumming") throw new Error("another game");
      const s = session.game.state;
      if (s.phase === "make" && s.played - s.since > make / 3) {
        if (!s.row[0]) game().tapActivity(0);
        else if (!s.row[3]) game().tapActivity(3);
        else game().pressActivity("up");
      }
      if (s.phase === "listen") quiet = child === "waits" && !told.events.some(({ event }) => event.type === "ask" && event.again);
      if (s.phase !== "turn" || quiet) continue;
      if (s.going === null) game().pressActivity("go");
      else if (!s.row[s.at] || s.tapped.includes(s.at)) continue;
      else if (drumWaits(s) || (child !== "misses" && (s.played - s.going) / s.step >= s.at)) game().pressActivity("go");
    }
    off();
    expect(rounds).toBe(0);
    return told;
  }

  const lines = (told: Told) => told.lines.map(({ line }) => line);
  /** The beats and rests of Griff's rows, and of the band's, that fell while something was being said. */
  const talkedOver = (told: Told) =>
    told.events.filter(({ event }) => event.type === "hear").flatMap(({ event, at }) => told.lines.filter((said) => said.from <= at && at < said.until).map((said) => `${said.line} over ${event.type === "hear" && event.place}`));

  it.each<Child>(["keeps", "misses", "waits"])("nobody talks over a row, in all three rounds, for a child who %s", (child) => {
    const told = play(3, child);
    expect(talkedOver(told)).toEqual([]);
    // Every time it is the child's turn they are told so.
    const turns = told.events.filter(({ event }) => event.type === "turn").length;
    expect(turns).toBeGreaterThanOrEqual(6);
    expect(lines(told).filter((line) => line === YOUR_TURN)).toHaveLength(turns);
  });

  it("the band waits for what is being said as well, and what a child has already done is not asked for after it", () => {
    // Play is pressed while the game's own words are still being read out.
    const instruction = MINIGAMES.drumming.instruction;
    useProgressStore.setState((state) => ({ progress: [1, 2].reduce((progress, round) => completePuzzleRound(progress, "drumming", round), state.progress) }));
    const told = play(1, "keeps", 0.6);
    expect(talkedOver(told)).toEqual([]);
    expect(lines(told)[0]).toBe(instruction);
    expect(lines(told)[1]).toBe("What a band!");
  });

  it("a child who takes their time over a row of their own is asked for one, as the game's own words do not speak of it", () => {
    useProgressStore.setState((state) => ({ progress: [1, 2].reduce((progress, round) => completePuzzleRound(progress, "drumming", round), state.progress) }));
    const told = play(1, "keeps", 9);
    expect(talkedOver(told)).toEqual([]);
    expect(lines(told).slice(0, 3)).toEqual([MINIGAMES.drumming.instruction, "Make up a row of your own!", "What a band!"]);
  });

  it("a game begun with its instruction in full has nothing said twice before the first row, and one row leads on to the next without a long wait", () => {
    const told = play(1, "keeps");
    expect(lines(told).slice(0, 4)).toEqual([MINIGAMES.drumming.instruction, YOUR_TURN, "You kept the beat!", "Here is a new one!"]);
    const first = told.events.find(({ event }) => event.type === "hear")!.at;
    expect(first - told.lines[0].until).toBeLessThan(500);
    const kept = told.events.find(({ event }) => event.type === "right")!.at;
    const next = told.events.find(({ event, at }) => event.type === "hear" && at > kept)!.at;
    expect(next - kept).toBeLessThan(4000);
  });

  it("a round that begins with no more than its number has him call them to listen", () => {
    const told = play(2, "keeps");
    const second = lines(told).indexOf("Round 2!");
    expect(lines(told).slice(second, second + 3)).toEqual(["Round 2!", "Listen to my drum!", YOUR_TURN]);
  });

  it("a row that did not come out is asked for once, and played again soon after", () => {
    const told = play(1, "misses");
    const turn = lines(told).indexOf(YOUR_TURN);
    expect(lines(told).slice(turn, turn + 6)).toEqual([YOUR_TURN, "One tap for every flower. Let's hear it again!", YOUR_TURN, "One tap for every flower. Let's hear it again!", YOUR_TURN, "Listen! Then the light will wait for you."]);
    const missed = told.events.find(({ event }) => event.type === "other")!.at;
    const again = told.events.find(({ event, at }) => event.type === "hear" && at > missed)!.at;
    expect(again - missed).toBeLessThan(4500);
  });

  it("waits for nobody when nothing is read aloud", () => {
    aloud.mockReturnValue(false);
    const told = play(1, "keeps");
    expect(told.events.find(({ event }) => event.type === "hear")!.at - told.lines[0].from).toBeLessThan(DRUMMING.breath * 1000 + 100);
  });
});
