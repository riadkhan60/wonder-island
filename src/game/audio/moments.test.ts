import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from "vitest";
import { startActivity } from "@/game/logic/activities";
import { CARD_WAIT } from "@/game/logic/cardWait";
import { jobAsk, jobLine, littleOneLine, musicAsk, starLine, tuneStartLine, welcomeLine } from "@/game/logic/narration";
import { createProgress } from "@/game/logic/progression";
import { gameEvents } from "@/game/state/events";
import { useGameStore } from "@/game/state/gameStore";
import { useProgressStore } from "@/game/state/progressStore";
import { runtime } from "@/game/state/runtime";
import { getWorld } from "@/game/world/worlds";
import { audio } from "./audio";
import { connectAudio, CRY_FIRST, sayingTime } from "./director";
import { voice } from "./voice";
import { PEEPS } from "./voices";

const forest = getWorld("forest");
const start = useGameStore.getState();
const game = () => useGameStore.getState();
const welcome = welcomeLine("forest", createProgress());
const FIRST = starLine(1, 10)!;
const CARD = "First Star! You found your very first star!";

let disconnect: () => void;
let play: MockInstance<typeof audio.play>;
/** The voice's log: what was said, when, and how much of it was heard before the next line took over. */
let log: { line: string; at: number }[];
const said = () => log.map(({ line }) => line);
const fanfares = () => play.mock.calls.map(([id]) => id).filter((id) => id === "win" || id === "levelup");

/** Lets the game be played for so long: its own clock, which stands still in a pause, and the clock of the world go on together. */
function pass(ms: number): void {
  for (let gone = 0; gone < ms; gone += 50) {
    if (game().phase !== "paused") {
      runtime.time += 0.05;
      game().tickCards(runtime.time);
    }
    vi.advanceTimersByTime(50);
  }
}

/** Every line was heard whole before the next one began. */
function expectWhole(): void {
  for (let i = 1; i < log.length; i++) expect(log[i].at - log[i - 1].at, `${log[i - 1].line} | ${log[i].line}`).toBeGreaterThanOrEqual(sayingTime(log[i - 1].line));
}

beforeEach(() => {
  vi.useFakeTimers();
  gameEvents.clear();
  runtime.time = 50;
  runtime.homing = false;
  useProgressStore.setState({ progress: createProgress(), world: "forest" });
  useGameStore.setState({ ...start, phase: "playing", worldReady: true, celebrations: [] });
  log = [];
  play = vi.spyOn(audio, "play").mockImplementation(() => {});
  vi.spyOn(voice, "speak").mockImplementation((line) => void log.push({ line, at: Date.now() }));
  vi.spyOn(voice, "stop").mockImplementation(() => {});
  vi.spyOn(audio, "setMusic").mockImplementation(() => {});
  vi.spyOn(audio, "setEngine").mockImplementation(() => {});
  disconnect = connectAudio();
});

afterEach(() => {
  disconnect();
  useGameStore.setState(start);
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe("what is said of a great moment", () => {
  it("is heard whole before the card's own words, at the first star", () => {
    game().collectStar(forest.stars[0].id);
    expect(said()).toEqual([FIRST]);
    pass(10_000);
    expect(said()).toEqual([FIRST, CARD]);
    expectWhole();
  });

  it("is heard whole after the welcome, however soon the first star is found", () => {
    gameEvents.emit("say", { text: welcome });
    pass(2000);
    game().collectStar(forest.stars[0].id);
    pass(15_000);
    expect(said()).toEqual([welcome, FIRST, CARD]);
    expectWhole();
  });

  it("is heard whole when a child runs on to a place where a job is waiting, which asks after it, and after the card", () => {
    game().collectStar(forest.stars[0].id);
    pass(500);
    game().setNearbyJob(forest.job.spots[0].id);
    pass(20_000);
    expect(said()).toEqual([FIRST, CARD, jobAsk(forest.job.kind)]);
    expectWhole();
  });

  it("is heard whole for a little one who is found right after a star", () => {
    game().collectStar(forest.stars[0].id);
    pass(700);
    useGameStore.setState({ celebrations: [] });
    game().findLittleOne("pip");
    pass(20_000);
    expect(said().slice(0, 2)).toEqual([FIRST, littleOneLine("Pip")]);
    expectWhole();
  });

  it("is waited for a little longer where the device's voice is slower than was reckoned", () => {
    const talking = vi.spyOn(voice, "talking", "get").mockReturnValue(true);
    game().collectStar(forest.stars[0].id);
    pass(sayingTime(FIRST) + 700);
    expect(said()).toEqual([FIRST]);
    talking.mockReturnValue(false);
    pass(400);
    expect(said()).toEqual([FIRST, CARD]);
  });

  it("is not waited for without end where a device never says that it has finished", () => {
    vi.spyOn(voice, "talking", "get").mockReturnValue(true);
    game().collectStar(forest.stars[0].id);
    pass(sayingTime(FIRST) + 4000);
    expect(said()).toEqual([FIRST, CARD]);
  });

  it("takes the place of the question that it answers", () => {
    game().setNearbyJob(forest.job.spots[0].id);
    pass(300);
    game().doJob(forest.job.spots[0].id);
    expect(said()).toEqual([jobAsk(forest.job.kind), jobLine(forest.job.kind, 1, forest.job.spots.length)]);
  });

  it("gives way at once to a friend who begins to talk, and is not said over them", () => {
    game().collectStar(forest.stars[0].id);
    pass(300);
    useGameStore.setState({ dialog: { script: { speaker: "olive", lines: ["Hello, Milo!"] }, index: 0 } });
    gameEvents.emit("dialog-line", { speaker: "olive", text: "Hello, Milo!" });
    pass(10_000);
    expect(said()).toEqual([FIRST, "Hello, Milo!"]);
  });
});

describe("a friend's first words", () => {
  const hello = () => {
    useGameStore.setState({ dialog: { script: { speaker: "olive", lines: ["Hello, Milo!", "Lovely day!"] }, index: 0 } });
    gameEvents.emit("dialog-line", { speaker: "olive", text: "Hello, Milo!" });
  };

  it("follow their animal sound, over which nobody else is heard", () => {
    gameEvents.emit("say", { text: welcome });
    pass(300);
    hello();
    expect(play.mock.calls.map(([id]) => id)).toEqual(["hoot"]);
    expect(voice.stop).toHaveBeenCalled();
    pass(CRY_FIRST - 100);
    expect(said()).toEqual([welcome]);
    pass(150);
    expect(said()).toEqual([welcome, "Hello, Milo!"]);
    // The next line has no sound before it.
    gameEvents.emit("dialog-line", { speaker: "olive", text: "Lovely day!" });
    expect(said()).toEqual([welcome, "Hello, Milo!", "Lovely day!"]);
  });

  it("are not said any more by a friend who has gone on, been asked to read, or been left meanwhile", () => {
    hello();
    pass(200);
    gameEvents.emit("dialog-line", { speaker: "olive", text: "Lovely day!" });
    pass(5000);
    gameEvents.emit("dialog-closed", {});
    hello();
    pass(200);
    gameEvents.emit("say", { text: "Hello, Milo!" });
    pass(5000);
    gameEvents.emit("dialog-closed", {});
    hello();
    pass(200);
    gameEvents.emit("dialog-closed", {});
    pass(5000);
    expect(said()).toEqual(["Lovely day!", "Hello, Milo!"]);
  });

  it("wait while the game is paused", () => {
    hello();
    pass(200);
    game().pause();
    pass(5000);
    expect(said()).toEqual([]);
    game().resume();
    pass(400);
    expect(said()).toEqual(["Hello, Milo!"]);
  });
});

describe("a star between the first and the last", () => {
  const found = (count: number) => gameEvents.emit("star-collected", { id: "s", count, total: 10 });

  it("says its number, and never over anybody", () => {
    found(3);
    pass(3000);
    gameEvents.emit("say", { text: welcome });
    found(4);
    pass(10_000);
    expect(said()).toEqual(["Three!", welcome]);
  });

  it("gives way at once to anything that is worth more", () => {
    found(3);
    pass(100);
    found(5);
    expect(said()).toEqual(["Three!", starLine(5, 10)]);
  });
});

describe("a card that brings more than it is called after", () => {
  it("names the sticker that is won together with a level", () => {
    useGameStore.setState({ celebrations: [] });
    gameEvents.emit("celebration", { kind: "level-up", title: "Level 2!", subtitle: "You are now a Star Seeker!", stickers: ["Duckling Hero"] });
    expect(said()).toEqual(["Level 2! You are now a Star Seeker! And a new sticker: Duckling Hero!"]);
  });

  it("is told by the game which they are", () => {
    const stickers: (readonly string[] | undefined)[] = [];
    gameEvents.on("celebration", (card) => stickers.push(card.stickers));
    game().collectStar(forest.stars[0].id);
    pass(3000);
    const [{ id }] = game().celebrations;
    // The card of a sticker is called after it already.
    expect(stickers).toEqual([[]]);
    useGameStore.setState({ celebrations: [{ id: id + 0.5, kind: "level-up", title: "Level 2!", subtitle: "You are now a Star Seeker!", icon: "", badges: ["first-star"], from: 0 }] });
    pass(100);
    expect(stickers[1]).toEqual(["First Star"]);
  });
});

describe("a question asked in passing", () => {
  it("is never said once Milo has gone on, and is asked when he comes back", () => {
    game().collectStar(forest.stars[0].id);
    useGameStore.setState({ celebrations: [] });
    game().setNearbyJob(forest.job.spots[0].id);
    pass(500);
    game().setNearbyJob(null);
    pass(10_000);
    expect(said()).toEqual([FIRST]);
    game().setNearbyJob(forest.job.spots[0].id);
    expect(said()).toEqual([FIRST, jobAsk(forest.job.kind)]);
  });

  it("gives way to the music box as soon as it is played", () => {
    game().setNearMusic(true);
    pass(300);
    game().playMusicBox(runtime.time);
    expect(said()).toEqual([musicAsk(false), tuneStartLine(0, false)]);
  });
});

describe("a pause", () => {
  it("lets the line being said come to its end, and nothing else is said until the game goes on", () => {
    game().collectStar(forest.stars[0].id);
    pass(CARD_WAIT.moment * 1000 + 100);
    game().dismissCelebration();
    game().pause();
    pass(30_000);
    expect(said()).toEqual([FIRST]);
    game().resume();
    pass(100);
    expect(said()).toEqual([FIRST, CARD]);
  });

  it("is what an open panel is for whatever was waiting; but what is asked for in it is read", () => {
    game().collectStar(forest.stars[0].id);
    useGameStore.setState({ celebrations: [] });
    pass(200);
    game().openPanel("worlds");
    gameEvents.emit("say", { text: "Where shall we fly?" });
    pass(20_000);
    expect(said()).toEqual([FIRST, "Where shall we fly?"]);
    game().closePanel();
    pass(100);
    // It had been cut short.
    expect(said()).toEqual([FIRST, "Where shall we fly?", FIRST]);
  });
});

describe("a little one who is looked for", () => {
  it("calls in its own voice, as loud as the way to it is short", () => {
    for (const volume of [0.2, 0.6]) gameEvents.emit("little-one-calls", { kind: "chick", volume });
    expect(play.mock.calls).toEqual([
      ["peep", { rate: PEEPS.chick, volume: 0.2 }],
      ["peep", { rate: PEEPS.chick, volume: 0.6 }],
    ]);
    // Only a call: nothing is said over it.
    expect(said()).toEqual([]);
  });
});

describe("the fanfare", () => {
  it("is played once when the little ones come home: the card leaves its own out while the first is still to be heard", () => {
    gameEvents.emit("rescue-complete", { world: "forest" });
    pass(1500);
    gameEvents.emit("celebration", { kind: "badge", title: "Duckling Hero", subtitle: "You brought them home!" });
    expect(fanfares()).toEqual(["win"]);
    pass(5000);
    gameEvents.emit("celebration", { kind: "badge", title: "First Star", subtitle: "You found it!" });
    expect(fanfares()).toEqual(["win", "win"]);
  });

  it("of a new level waits until the first one has died away", () => {
    gameEvents.emit("minigame-round-complete", { id: "colors", round: 1, finished: false });
    gameEvents.emit("celebration", { kind: "level-up", title: "Level 2!", subtitle: "You are now a Helper!" });
    expect(fanfares()).toEqual(["win"]);
    pass(2300);
    expect(fanfares()).toEqual(["win", "levelup"]);
  });
});

describe("the games out in the world", () => {
  it("keep their own order: something found is a quick word there, and what is asked to be read is read even at a round's end", () => {
    useGameStore.setState({ activity: { id: "racing", round: 1, game: startActivity("racing", 1, 7, 0), status: "playing", leaving: false } });
    gameEvents.emit("minigame-started", { id: "racing", round: 1, instruction: "Race down the hill with me!" });
    gameEvents.emit("star-collected", { id: "peaks-star-1", count: 1, total: 10 });
    pass(20_000);
    expect(said()).toEqual(["Race down the hill with me!"]);
  });
});
