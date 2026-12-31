import { beforeEach, describe, expect, it } from "vitest";
import { DROP_OFF, FLIGHT_COURSE, activityKart, roundWon, type ActivityGame } from "@/game/logic/activities";
import { rideDuration } from "@/game/logic/cableRide";
import { CANYON_ROADS, KART_HOME } from "@/game/logic/canyonDriving";
import { FLIGHT, isUp, upcomingSite } from "@/game/logic/eagleFlight";
import { DRIVE, drivenKart, hopIn, waitingKart } from "@/game/logic/freeDrive";
import { BOAT_HOME, MOORINGS } from "@/game/logic/harbourSite";
import { IDLE, KART, parkedKart, type KartInput } from "@/game/logic/kart";
import { MINIGAMES, SHELL_COLOR_WORDS, type ShellKind } from "@/game/logic/minigames";
import { tapPipes } from "@/game/logic/pipeTunnels";
import {
  collectStar,
  completeMission,
  completePuzzleRound,
  computeXp,
  copyTune,
  createProgress,
  findLittleOne,
  isWorldComplete,
  PUZZLE_ROUNDS,
  puzzleRounds,
  startMission,
  type Progress,
} from "@/game/logic/progression";
import type { SortRound } from "@/game/logic/sortingGame";
import { DIGGER_HOME, TOWN_DIG, TOWN_ROADS } from "@/game/logic/townSite";
import { TUNE_REACH, TUNE_ROUNDS, TUNE_TIMING } from "@/game/logic/tunes";
import { WEIGHING } from "@/game/logic/weighbridge";
import { PLANE, type PlaneInput } from "@/game/logic/plane";
import type { EngineInput } from "@/game/logic/railEngine";
import { DIGGER, vehicleIn, waitingVehicle } from "@/game/logic/vehicles";
import { CABIN_PATH, CABLE_CAR } from "@/game/world/peaks/courses";
import { POND } from "@/game/world/town/sites";
import { AIRFIELD_GAMES, isActionGame, WORLD_IDS, type BuildingGameId, type NpcId } from "@/game/world/types";
import { activeWorld, getWorld } from "@/game/world/worlds";
import { airfieldMove } from "@/test/airfieldGames";
import { invited as invitedTo } from "@/test/townGames";
import { gameEvents, type GameEventMap } from "./events";
import { actionNow, atTheWheel, celebrationUp, isInputBlocked, isVeiled, isWorldResting, kartNow, mayPause, minigameWords, notesWait, useGameStore } from "./gameStore";
import { useProgressStore } from "./progressStore";
import { runtime } from "./runtime";
import { DEFAULT_SETTINGS, PROGRESS_STORAGE_KEY } from "./save";
import { useSettingsStore } from "./settingsStore";

const FOREST = getWorld("forest");
const SNOW = getWorld("snow");
const BEACH = getWorld("beach");
const MEADOW = getWorld("meadow");
const VALLEY = getWorld("valley");

const game = () => useGameStore.getState();
const progress = () => useProgressStore.getState().progress;
const world = () => useProgressStore.getState().world;
const starIds = FOREST.stars.map((s) => s.id);
const ducklings = FOREST.mission.littleOnes;
const snowStarIds = SNOW.stars.map((s) => s.id);
const chicks = SNOW.mission.littleOnes;
const beachStarIds = BEACH.stars.map((s) => s.id);
const hatchlings = BEACH.mission.littleOnes;
const meadowStarIds = MEADOW.stars.map((s) => s.id);
const hoglets = MEADOW.mission.littleOnes;
const valleyStarIds = VALLEY.stars.map((s) => s.id);
const trikes = VALLEY.mission.littleOnes;
const gemIds = VALLEY.hunt!.items.map((g) => g.id);

/** Records every event of one type until the test ends. */
function record<K extends keyof GameEventMap>(type: K): GameEventMap[K][] {
  const seen: GameEventMap[K][] = [];
  gameEvents.on(type, (payload) => seen.push(payload));
  return seen;
}

/** The moment that earned a card has been seen: the card comes up. */
function letCardUp(): void {
  const [card] = game().celebrations;
  game().tickCards(card.from!);
}

function talkThrough(): void {
  for (let i = 0; i < 10 && game().dialog; i++) game().advanceDialog();
}

/** Places every remaining item on its matching target. */
function solveRound(): void {
  const session = game().minigame!;
  const round: SortRound = session.sort.round;
  for (const item of round.items) {
    const target = round.targets.find((t) => t.kind === item.kind)!;
    game().placeItem(item.id, target.id);
  }
}

function saved(): { state: { progress: ReturnType<typeof progress>; world: string }; version: number } {
  return JSON.parse(localStorage.getItem(PROGRESS_STORAGE_KEY)!);
}

beforeEach(() => {
  gameEvents.clear();
  localStorage.clear();
  useSettingsStore.setState({ ...DEFAULT_SETTINGS });
  useProgressStore.setState({ progress: createProgress(), world: "forest" });
  useGameStore.setState(useGameStore.getInitialState(), true);
});

describe("phases", () => {
  it("starts in the menu and moves to playing", () => {
    expect(game().phase).toBe("menu");
    game().play();
    expect(game().phase).toBe("playing");
  });

  it("pauses only while playing and resumes back to playing", () => {
    game().pause();
    expect(game().phase).toBe("menu");
    game().play();
    game().pause();
    expect(game().phase).toBe("paused");
    game().resume();
    expect(game().phase).toBe("playing");
  });

  it("a key pauses it while he plays, and not where Escape is for something else: in the menu, under a panel or a card, or up in the balloon", () => {
    useGameStore.setState({ worldReady: true });
    expect(mayPause(game())).toBe(false);
    game().play();
    expect(mayPause(game())).toBe(true);
    game().openPanel("goals");
    expect(mayPause(game())).toBe(false);
    game().closePanel();
    expect(mayPause(game())).toBe(true);
    // A card for his very first star.
    game().collectStar(FOREST.stars[0].id);
    letCardUp();
    expect(celebrationUp(game())).toBe(true);
    expect(mayPause(game())).toBe(false);
    game().dismissCelebration();
    expect(mayPause(game())).toBe(true);
    useGameStore.setState({ flight: "snow" });
    expect(mayPause(game())).toBe(false);
    useGameStore.setState({ flight: null, worldReady: false });
    expect(mayPause(game())).toBe(false);
    useGameStore.setState({ worldReady: true });
    game().pause();
    expect(mayPause(game())).toBe(false);
  });

  it("drops any open conversation or mini-game when quitting to the menu", () => {
    game().play();
    game().setNearbyNpc("olive");
    game().interact();
    game().pause();
    game().quitToMenu();
    expect(game().phase).toBe("menu");
    expect(game().dialog).toBeNull();
    expect(game().minigame).toBeNull();
  });
});

describe("talking to friends", () => {
  it("does nothing when nobody is nearby", () => {
    game().play();
    game().interact();
    expect(game().dialog).toBeNull();
  });

  it("opens the nearby friend's first line and announces it", () => {
    const lines = record("dialog-line");
    game().play();
    game().setNearbyNpc("dottie");
    game().interact();
    expect(game().dialog?.index).toBe(0);
    expect(game().dialog?.script.speaker).toBe("dottie");
    expect(lines).toHaveLength(1);
    expect(lines[0].speaker).toBe("dottie");
    expect(lines[0].text).toBe(game().dialog?.script.lines[0]);
  });

  it("walks through every line, then starts the rescue", () => {
    const lines = record("dialog-line");
    game().play();
    game().setNearbyNpc("dottie");
    game().interact();
    const total = game().dialog!.script.lines.length;
    talkThrough();
    expect(lines).toHaveLength(total);
    expect(game().dialog).toBeNull();
    expect(progress().forest.mission).toBe("active");
    expect(progress().snow.mission).toBe("not-started");
  });

  it("uses the interact button to move the conversation along", () => {
    game().play();
    game().setNearbyNpc("dottie");
    game().interact();
    game().interact();
    expect(game().dialog?.index).toBe(1);
  });

  it("does not start a chat behind an open card", () => {
    game().play();
    game().setNearbyNpc("olive");
    game().openPanel("goals");
    game().interact();
    expect(game().dialog).toBeNull();
  });
});

describe("stars", () => {
  it("collects a star: saves it, announces it and shows a toast", () => {
    const collected = record("star-collected");
    game().play();
    game().collectStar(starIds[0]);
    expect(progress().forest.stars).toEqual([starIds[0]]);
    expect(collected).toEqual([{ id: starIds[0], count: 1, total: 10 }]);
    expect(game().toasts).toHaveLength(1);
    expect(game().toasts[0]).toMatchObject({ icon: "star", text: "1 / 10" });
  });

  it("celebrates the first star with its badge", () => {
    game().play();
    game().collectStar(starIds[0]);
    expect(game().celebrations).toHaveLength(1);
    expect(game().celebrations[0].badges).toEqual(["first-star"]);
  });

  it("counts a star only once", () => {
    const collected = record("star-collected");
    game().play();
    game().collectStar(starIds[0]);
    game().collectStar(starIds[0]);
    expect(collected).toHaveLength(1);
    expect(game().toasts).toHaveLength(1);
  });

  it("ignores a star that does not exist", () => {
    const collected = record("star-collected");
    game().play();
    game().collectStar("star-on-the-moon");
    expect(collected).toHaveLength(0);
    expect(game().toasts).toHaveLength(0);
  });

  it("celebrates a level up on the third star", () => {
    game().play();
    game().collectStar(starIds[0]);
    game().dismissCelebration();
    game().collectStar(starIds[1]);
    expect(game().celebrations).toHaveLength(0);
    game().collectStar(starIds[2]);
    expect(game().celebrations).toHaveLength(1);
    expect(game().celebrations[0].level).toEqual({ level: 2, title: "Star Seeker" });
  });

  it("shows celebrations one at a time, oldest first", () => {
    game().play();
    game().collectStar(starIds[0]);
    game().collectStar(starIds[1]);
    game().collectStar(starIds[2]);
    expect(game().celebrations.map((c) => c.kind)).toEqual(["badge", "level-up"]);
    game().dismissCelebration();
    expect(game().celebrations.map((c) => c.kind)).toEqual(["level-up"]);
  });

  it("cheers each card as it comes up, so the words heard are always those of the card on screen", () => {
    const heard = record("celebration");
    game().play();
    game().collectStar(starIds[0]);
    letCardUp();
    expect(heard.map((c) => c.title)).toEqual(["First Star"]);
    game().collectStar(starIds[1]);
    game().collectStar(starIds[2]);
    // The level card waits behind the star's, and so do its fanfare and words.
    expect(heard.map((c) => c.title)).toEqual(["First Star"]);
    game().dismissCelebration();
    expect(heard.map((c) => c.title)).toEqual(["First Star", "Level 2!"]);
    game().dismissCelebration();
    expect(heard).toHaveLength(2);
  });
});

describe("duckling rescue", () => {
  it("finds a duckling: saves it, announces it and shows a toast", () => {
    const found = record("little-one-found");
    game().play();
    game().findLittleOne(ducklings[0].id);
    expect(progress().forest.found).toEqual([ducklings[0].id]);
    expect(found).toEqual([{ id: ducklings[0].id, name: ducklings[0].name, kind: "duckling", count: 1, total: 3 }]);
    expect(game().toasts[0].icon).toBe("duckling");
    expect(game().toasts[0].text).toContain(ducklings[0].name);
    expect(game().toasts[0].text).toContain("1 / 3");
  });

  it("counts a duckling only once", () => {
    const found = record("little-one-found");
    game().play();
    game().findLittleOne(ducklings[0].id);
    game().findLittleOne(ducklings[0].id);
    expect(found).toHaveLength(1);
  });

  it("does not reunite the family before all three are found", () => {
    game().play();
    game().findLittleOne(ducklings[0].id);
    expect(game().reuniteLittleOnes()).toBe(false);
    expect(game().dialog).toBeNull();
  });

  it("reunites the family: Dottie thanks Milo and the rescue completes", () => {
    const done = record("rescue-complete");
    game().play();
    for (const duckling of ducklings) game().findLittleOne(duckling.id);
    expect(game().reuniteLittleOnes()).toBe(true);
    expect(game().dialog?.script.speaker).toBe("dottie");
    talkThrough();
    expect(progress().forest.mission).toBe("complete");
    expect(done).toEqual([{ world: "forest" }]);
    expect(game().celebrations.some((c) => c.badges.includes("duck-hero"))).toBe(true);
  });

  it("only reunites once", () => {
    game().play();
    for (const duckling of ducklings) game().findLittleOne(duckling.id);
    game().reuniteLittleOnes();
    talkThrough();
    expect(game().reuniteLittleOnes()).toBe(false);
  });
});

describe("mini-games", () => {
  function startColors(): void {
    game().play();
    game().setNearbyNpc("olive");
    game().interact();
    talkThrough();
  }

  it("starts from the friend's invitation at round one", () => {
    const started = record("minigame-started");
    startColors();
    expect(game().minigame).toMatchObject({ id: "colors", round: 1, status: "playing" });
    expect(game().minigame!.sort.round.items).toHaveLength(4);
    expect(started).toHaveLength(1);
    expect(started[0].instruction.length).toBeGreaterThan(10);
  });

  it("gives happy feedback for a match", () => {
    const results = record("minigame-result");
    startColors();
    const { items, targets } = game().minigame!.sort.round;
    const target = targets.find((t) => t.kind === items[0].kind)!;
    game().placeItem(items[0].id, target.id);
    expect(results).toHaveLength(1);
    expect(results[0].result).toBe("correct");
    expect(game().minigame!.sort.placed[items[0].id]).toBe(target.id);
    expect(game().minigame!.feedback?.result).toBe("correct");
  });

  it("gives gentle feedback for a mismatch and keeps the game going", () => {
    const results = record("minigame-result");
    startColors();
    const { items, targets } = game().minigame!.sort.round;
    const wrongTarget = targets.find((t) => t.kind !== items[0].kind)!;
    game().placeItem(items[0].id, wrongTarget.id);
    expect(results[0].result).toBe("wrong");
    expect(results[0].line.toLowerCase()).toContain("try");
    expect(game().minigame!.status).toBe("playing");
    expect(game().minigame!.sort.placed).toEqual({});
  });

  it("shows a hint after two misses and clears it after a match", () => {
    startColors();
    const { items, targets } = game().minigame!.sort.round;
    const right = targets.find((t) => t.kind === items[0].kind)!;
    const wrong = targets.find((t) => t.kind !== items[0].kind)!;
    game().placeItem(items[0].id, wrong.id);
    expect(game().minigame!.hint).toBeNull();
    game().placeItem(items[0].id, wrong.id);
    expect(game().minigame!.hint).toEqual({ itemId: items[0].id, targetId: right.id });
    game().placeItem(items[0].id, right.id);
    expect(game().minigame!.hint).toBeNull();
  });

  it("selects an item, and placing it lets go of it", () => {
    startColors();
    const { items, targets } = game().minigame!.sort.round;
    game().selectItem(items[0].id);
    expect(game().minigame!.selected).toBe(items[0].id);
    game().placeItem(items[0].id, targets.find((t) => t.kind === items[0].kind)!.id);
    expect(game().minigame!.selected).toBeNull();
  });

  it("cannot select an item that is already in its basket", () => {
    startColors();
    const { items, targets } = game().minigame!.sort.round;
    game().placeItem(items[0].id, targets.find((t) => t.kind === items[0].kind)!.id);
    game().selectItem(items[0].id);
    expect(game().minigame!.selected).toBeNull();
  });

  it("says nothing when a berry is picked up: its colour is plain to see", () => {
    const picked = record("minigame-select");
    startColors();
    const { items } = game().minigame!.sort.round;
    game().selectItem(items[0].id);
    expect(picked).toEqual([{ itemId: items[0].id, line: null }]);
    expect(game().minigame!.caption).toBeNull();
  });

  it("finishes a round, saves it and moves on to a harder one", () => {
    const rounds = record("minigame-round-complete");
    startColors();
    solveRound();
    expect(game().minigame!.status).toBe("round-complete");
    expect(progress().forest.puzzles.colors).toBe(1);
    expect(rounds).toEqual([{ id: "colors", round: 1, finished: false }]);
    game().nextRound();
    expect(game().minigame).toMatchObject({ round: 2, status: "playing" });
    expect(game().minigame!.sort.round.items).toHaveLength(6);
  });

  it("finishes the whole game after three rounds and awards the badge", () => {
    startColors();
    solveRound();
    game().nextRound();
    solveRound();
    game().nextRound();
    solveRound();
    expect(game().minigame!.status).toBe("finished");
    expect(progress().forest.puzzles.colors).toBe(3);
    game().nextRound();
    expect(game().minigame).toBeNull();
    expect(game().celebrations.some((c) => c.badges.includes("color-wizard"))).toBe(true);
  });

  it("picks up at the next unfinished round", () => {
    startColors();
    solveRound();
    game().exitMinigame();
    game().interact();
    talkThrough();
    expect(game().minigame!.round).toBe(2);
  });

  it("replays from round one once finished, without losing progress", () => {
    startColors();
    for (let i = 0; i < 3; i++) {
      solveRound();
      game().nextRound();
    }
    game().dismissCelebration();
    game().dismissCelebration();
    game().dismissCelebration();
    game().interact();
    talkThrough();
    expect(game().minigame!.round).toBe(1);
    solveRound();
    expect(progress().forest.puzzles.colors).toBe(3);
  });

  it("can be left at any time without penalty", () => {
    startColors();
    const { items, targets } = game().minigame!.sort.round;
    game().placeItem(items[0].id, targets.find((t) => t.kind !== items[0].kind)!.id);
    game().exitMinigame();
    expect(game().minigame).toBeNull();
    expect(game().phase).toBe("playing");
    expect(progress().forest.puzzles.colors).toBe(0);
  });
});

describe("a child who only looks at the mat", () => {
  const wait = (seconds: number) => {
    for (let i = 0; i < seconds * 10; i++) game().tickMinigame(0.1);
  };

  beforeEach(() => {
    game().play();
    game().startMinigame("colors");
  });

  it("hears the task again, and sees one loose piece and its own place hop together", () => {
    const again = record("minigame-again");
    wait(11);
    expect(again).toEqual([]);
    wait(2);
    expect(again).toEqual([{ id: "colors", line: MINIGAMES.colors.instruction, asked: false }]);
    const { nudge, sort, hint } = game().minigame!;
    const kindOf = (all: readonly { id: string; kind: string }[], id: string) => all.find((one) => one.id === id)!.kind;
    expect(kindOf(sort.round.items, nudge!.itemId)).toBe(kindOf(sort.round.targets, nudge!.targetId));
    expect(hint).toBeNull();
  });

  it("is shown the place after a while longer, for the piece in hand if there is one, and then left in peace", () => {
    const again = record("minigame-again");
    const held = game().minigame!.sort.round.items[2];
    game().selectItem(held.id);
    wait(26);
    expect(game().minigame!.hint!.itemId).toBe(held.id);
    wait(200);
    expect(again).toHaveLength(1);
  });

  it("is not helped while the game is paused, or while a panel or a card is over the mat", () => {
    const again = record("minigame-again");
    game().pause();
    wait(60);
    game().resume();
    game().openPanel("settings");
    wait(60);
    game().closePanel();
    expect(again).toEqual([]);
    expect(game().minigame!.hint).toBeNull();
    wait(13);
    expect(again).toHaveLength(1);
  });

  it("can ask for the task at any time, as often as they like, and is then left to think for as long as at first", () => {
    const again = record("minigame-again");
    wait(10);
    for (let i = 0; i < 4; i++) game().hearTask();
    expect(again.map(({ asked }) => asked)).toEqual([true, true, true, true]);
    wait(11);
    expect(again).toHaveLength(4);
  });
});

describe("a touch on the mat with nothing in hand", () => {
  it("is always answered, and once a round it is said what comes first", () => {
    const touches = record("minigame-touch");
    game().play();
    game().startMinigame("colors");
    game().touchMat("mat");
    game().touchMat("place");
    game().touchMat("place");
    expect(touches).toEqual([
      { what: "mat", line: null },
      { what: "place", line: "First pick up a berry!" },
      { what: "place", line: null },
    ]);
    expect(minigameWords(game().minigame!)).toMatchObject({ line: "First pick up a berry!", tone: "name" });
    solveRound();
    game().nextRound();
    game().touchMat("place");
    expect(touches.at(-1)!.line).toBe("First pick up a berry!");
  });

  it("is not told to pick something up while a piece is in hand", () => {
    const touches = record("minigame-touch");
    game().play();
    game().startMinigame("colors");
    game().selectItem(game().minigame!.sort.round.items[0].id);
    game().touchMat("place");
    expect(touches).toEqual([{ what: "place", line: null }]);
  });
});

describe("help after misses on a mat", () => {
  beforeEach(() => {
    game().play();
    game().startMinigame("colors");
  });

  it("first says to look for the place with the ring, and from then on what goes where", () => {
    const { items, targets } = game().minigame!.sort.round;
    const wrong = targets.find((t) => t.kind !== items[0].kind)!;
    const lines = [1, 2, 3, 4].map(() => {
      game().placeItem(items[0].id, wrong.id);
      return game().minigame!.feedback!.line;
    });
    const named = `The ${items[0].kind} berry goes in the ${items[0].kind} basket!`;
    expect(lines.slice(1)).toEqual(["Look for the basket with the ring!", named, named]);
    expect(lines[0]).toContain("Try another one!");
  });

  it("points at the place of the piece in hand, not at that of the piece that was held before", () => {
    const { items, targets } = game().minigame!.sort.round;
    const [first] = items;
    const other = items.find((item) => item.kind !== first.kind)!;
    const wrong = targets.find((t) => t.kind !== first.kind)!;
    game().placeItem(first.id, wrong.id);
    game().placeItem(first.id, wrong.id);
    game().selectItem(other.id);
    expect(game().minigame!.hint).toEqual({ itemId: other.id, targetId: targets.find((t) => t.kind === other.kind)!.id });
  });

  it("that came by itself stays through a miss, until a piece is in its place", () => {
    const { items, targets } = game().minigame!.sort.round;
    for (let i = 0; i < 260; i++) game().tickMinigame(0.1);
    const right = targets.find((t) => t.kind === items[0].kind)!;
    game().placeItem(items[0].id, targets.find((t) => t.kind !== items[0].kind)!.id);
    expect(game().minigame!.hint).toEqual({ itemId: items[0].id, targetId: right.id });
    game().placeItem(items[0].id, right.id);
    expect(game().minigame!.hint).toBeNull();
  });
});

describe("the party at the end of a round on a mat", () => {
  const party = (seconds: number) => {
    for (let i = 0; i < seconds * 20; i++) game().tickMinigame(0.05);
  };

  it("comes before any card the round has earned, but the round is saved from the first moment", () => {
    const cards = record("celebration");
    const over = record("minigame-party-over");
    game().play();
    for (let round = 0; round < 3; round++) {
      if (round === 0) game().startMinigame("colors");
      else game().nextRound();
      while (celebrationUp(game())) game().dismissCelebration();
      solveRound();
    }
    cards.length = 0;
    expect(progress().forest.puzzles.colors).toBe(3);
    expect(game().minigame!.party).toBe(true);
    expect(game().celebrations.length).toBeGreaterThan(0);
    expect(celebrationUp(game())).toBe(false);
    const before = over.length;
    party(1.8);
    expect(cards).toEqual([]);
    party(0.6);
    expect(over).toHaveLength(before + 1);
    expect(game().minigame!.party).toBe(false);
    expect(celebrationUp(game())).toBe(true);
    expect(cards).toHaveLength(1);
  });

  it("is ended by a touch, but not by the one that put the last piece down", () => {
    game().play();
    game().startMinigame("colors");
    solveRound();
    party(0.2);
    game().hurryParty();
    expect(game().minigame!.party).toBe(true);
    party(0.6);
    game().hurryParty();
    expect(game().minigame!.party).toBe(false);
    expect(game().minigame!.status).toBe("round-complete");
  });

  it("brings its card up at once if Milo leaves the mat", () => {
    const left = record("minigame-left");
    game().play();
    game().startMinigame("colors");
    solveRound();
    game().nextRound();
    solveRound();
    game().nextRound();
    solveRound();
    game().exitMinigame();
    expect(left).toHaveLength(1);
    expect(celebrationUp(game())).toBe(true);
  });
});

describe("a mat with the keyboard", () => {
  it("is played from the first piece to the last with the arrows and Space", () => {
    game().play();
    game().startMinigame("colors");
    const press = (key: "back" | "on" | "go" | "letGo") => game().pressMatKey(key);
    press("on");
    expect(game().minigame!.chosen).toBe(game().minigame!.sort.round.items[0].id);
    for (let tries = 0; tries < 40 && game().minigame!.status === "playing"; tries++) {
      const { selected, chosen, sort } = game().minigame!;
      if (selected === null) {
        press("go");
        expect(game().minigame!.selected).toBe(chosen);
        continue;
      }
      const right = sort.round.targets.find((t) => t.kind === sort.round.items.find((i) => i.id === selected)!.kind)!;
      press(chosen === right.id ? "go" : "on");
    }
    expect(game().minigame!.status).toBe("round-complete");
    expect(game().minigame!.sort.mistakes).toBe(0);
    // Space hurries the party, and then begins the next round.
    expect(press("go")).toBe(true);
    for (let i = 0; i < 40 && game().minigame!.party; i++) game().tickMinigame(0.1);
    expect(game().minigame).toMatchObject({ status: "round-complete", round: 1, party: false });
    expect(press("go")).toBe(true);
    expect(game().minigame).toMatchObject({ status: "playing", round: 2, party: false });
  });

  it("lets go of a piece with Escape, and with nothing in hand leaves Escape to the pause card", () => {
    game().play();
    game().startMinigame("colors");
    game().pressMatKey("on");
    game().pressMatKey("go");
    const held = game().minigame!.selected;
    expect(held).not.toBeNull();
    expect(game().pressMatKey("letGo")).toBe(true);
    expect(game().minigame).toMatchObject({ selected: null, chosen: held });
    expect(game().pressMatKey("letGo")).toBe(false);
  });

  it("shows nothing chosen to a child who plays with a finger", () => {
    game().play();
    game().startMinigame("colors");
    const { items, targets } = game().minigame!.sort.round;
    game().pressMatKey("on");
    game().selectItem(items[1].id);
    expect(game().minigame!.chosen).toBeNull();
    game().placeItem(items[1].id, targets.find((t) => t.kind === items[1].kind)!.id);
    expect(game().minigame!.chosen).toBeNull();
  });

  it("does nothing under a card, a panel or the pause card", () => {
    game().play();
    game().startMinigame("colors");
    game().pause();
    expect(game().pressMatKey("on")).toBe(false);
    game().resume();
    game().openPanel("settings");
    expect(game().pressMatKey("on")).toBe(false);
    expect(game().minigame!.chosen).toBeNull();
  });
});

describe("the balloon", () => {
  it("opens the world picker when Milo stands by it", () => {
    game().play();
    game().setNearBalloon(true);
    game().interact();
    expect(game().panel).toBe("worlds");
    expect(isInputBlocked(game())).toBe(true);
  });

  it("lets a friend standing nearby speak first", () => {
    game().play();
    game().setNearBalloon(true);
    game().setNearbyNpc("dottie");
    game().interact();
    expect(game().panel).toBeNull();
    expect(game().dialog?.script.speaker).toBe("dottie");
  });

  it("stays shut when Milo is somewhere else", () => {
    game().play();
    game().interact();
    expect(game().panel).toBeNull();
  });
});

describe("flying to another world", () => {
  it("stays put while Snowflake Hills is still closed", () => {
    const flights = record("travel");
    game().play();
    expect(game().travel("snow")).toBe(false);
    expect(world()).toBe("forest");
    expect(flights).toHaveLength(0);
  });

  it("announces on the fifth star that the balloon is ready", () => {
    game().play();
    for (const id of starIds.slice(0, 5)) game().collectStar(id);
    const last = game().celebrations.at(-1)!;
    expect(last.kind).toBe("world-open");
    expect(last.world).toBe("snow");
    expect(last.badges).toContain("star-collector");
  });

  it("does not announce a world that a grown-up has already opened", () => {
    useSettingsStore.getState().update({ openWorlds: true });
    game().play();
    for (const id of starIds.slice(0, 5)) game().collectStar(id);
    const last = game().celebrations.at(-1)!;
    expect(last.kind).not.toBe("world-open");
    // The sticker earned by the same star still gets its card.
    expect(last.badges).toContain("star-collector");
  });

  it("does not announce the world Milo is standing in", () => {
    useSettingsStore.getState().update({ openWorlds: true });
    game().play();
    game().travel("snow");
    // The grown-up switches it off again while Milo is away.
    useSettingsStore.getState().update({ openWorlds: false });
    for (const id of snowStarIds.slice(0, 5)) game().collectStar(id);
    expect(game().celebrations.some((card) => card.kind === "world-open")).toBe(false);
    expect(game().celebrations.at(-1)!.badges).toContain("star-collector");
  });

  it("flies to Snowflake Hills once five stars are found", () => {
    const flights = record("travel");
    game().play();
    for (const id of starIds.slice(0, 5)) game().collectStar(id);
    expect(game().travel("snow")).toBe(true);
    expect(world()).toBe("snow");
    expect(activeWorld().id).toBe("snow");
    expect(flights).toEqual([{ world: "snow" }]);
  });

  it("flies at once when a grown-up has opened every world", () => {
    useSettingsStore.getState().update({ openWorlds: true });
    game().play();
    expect(game().travel("snow")).toBe(true);
    expect(world()).toBe("snow");
  });

  it("puts Milo at the new world's start and waits for it to load", () => {
    useSettingsStore.getState().update({ openWorlds: true });
    game().setWorldReady(true);
    game().play();
    runtime.player.x = 30;
    runtime.player.z = -30;
    runtime.teleport = { x: 1, z: 2 };
    game().travel("snow");
    expect(game().worldReady).toBe(false);
    expect(game().phase).toBe("playing");
    expect(runtime.player.x).toBe(SNOW.spawn.x);
    expect(runtime.player.z).toBe(SNOW.spawn.z);
    expect(runtime.player.y).toBeCloseTo(SNOW.groundHeight(SNOW.spawn.x, SNOW.spawn.z), 5);
    expect(runtime.player.yaw).toBe(SNOW.spawn.yaw);
    expect(runtime.view.x).toBe(SNOW.spawn.x);
    expect(runtime.camera.yaw).toBe(SNOW.spawn.yaw);
    expect(runtime.teleport).toBeNull();
  });

  it("leaves conversations, cards and notes behind", () => {
    useSettingsStore.getState().update({ openWorlds: true });
    game().play();
    game().collectStar(starIds[0]);
    game().dismissCelebration();
    game().setNearbyNpc("dottie");
    game().setNearBalloon(true);
    game().interact();
    expect(game().dialog).not.toBeNull();
    game().travel("snow");
    expect(game().dialog).toBeNull();
    expect(game().minigame).toBeNull();
    expect(game().nearbyNpc).toBeNull();
    expect(game().nearBalloon).toBe(false);
    expect(game().panel).toBeNull();
    expect(game().toasts).toEqual([]);
  });

  it("takes off only for a world that is open", () => {
    game().play();
    expect(game().takeOff("snow")).toBe(false);
    expect(game().flight).toBeNull();
    for (const id of starIds.slice(0, 5)) game().collectStar(id);
    expect(game().takeOff("snow")).toBe(true);
    expect(game().flight).toBe("snow");
  });

  it("stays in the old world until the balloon has carried Milo over", () => {
    const flights = record("travel");
    useSettingsStore.getState().update({ openWorlds: true });
    game().play();
    game().takeOff("snow");
    expect(world()).toBe("forest");
    expect(flights).toHaveLength(0);
    game().travel("snow");
    expect(world()).toBe("snow");
    expect(game().flight).toBe("snow");
    game().land();
    expect(game().flight).toBeNull();
  });

  it("cannot be steered from take-off until landing", () => {
    useSettingsStore.getState().update({ openWorlds: true });
    game().play();
    expect(isInputBlocked(game())).toBe(false);
    game().takeOff("snow");
    expect(isInputBlocked(game())).toBe(true);
    game().travel("snow");
    game().setWorldReady(true);
    expect(isInputBlocked(game())).toBe(true);
    game().land();
    expect(isInputBlocked(game())).toBe(false);
  });

  it("puts the balloon card away on take-off", () => {
    useSettingsStore.getState().update({ openWorlds: true });
    game().play();
    game().setNearBalloon(true);
    game().interact();
    expect(game().panel).toBe("worlds");
    game().takeOff("snow");
    expect(game().panel).toBeNull();
    expect(game().nearBalloon).toBe(false);
  });

  it("takes off from the title screen too", () => {
    useSettingsStore.getState().update({ openWorlds: true });
    game().openPanel("worlds");
    expect(game().takeOff("snow")).toBe(true);
    expect(game().phase).toBe("menu");
    expect(game().panel).toBeNull();
  });

  it("does not take off for the world Milo is in, or twice", () => {
    useSettingsStore.getState().update({ openWorlds: true });
    game().play();
    expect(game().takeOff("forest")).toBe(false);
    expect(game().flight).toBeNull();
    expect(game().takeOff("snow")).toBe(true);
    expect(game().takeOff("snow")).toBe(false);
    expect(game().flight).toBe("snow");
  });

  it("ignores the action button while Milo is in the air", () => {
    useSettingsStore.getState().update({ openWorlds: true });
    game().play();
    game().takeOff("snow");
    game().setNearbyNpc("dottie");
    game().interact();
    expect(game().dialog).toBeNull();
    game().setNearbyNpc(null);
    game().setNearBalloon(true);
    game().interact();
    expect(game().panel).toBeNull();
  });

  it("lands when starting over in the middle of a flight", () => {
    useSettingsStore.getState().update({ openWorlds: true });
    game().play();
    game().takeOff("snow");
    game().resetProgress();
    expect(game().flight).toBeNull();
  });

  describe("with the balloon in view", () => {
    const { balloon, spawn } = FOREST;
    const [x, y, z] = [balloon.x + 2, FOREST.groundHeight(balloon.x + 2, balloon.z), balloon.z];

    /** Milo stands beside the balloon, as when he has looked at its card. */
    function besideBalloon(): void {
      useSettingsStore.getState().update({ openWorlds: true });
      game().setWorldReady(true);
      game().play();
      Object.assign(runtime.player, { x, y, z, yaw: 1 });
      runtime.teleport = null;
      game().setNearBalloon(true);
      game().interact();
    }

    it("is seen to hop in and to rise before the veil closes", () => {
      besideBalloon();
      expect(game().aloft).toBeNull();
      game().takeOff("snow");
      expect(game().aloft).toEqual({ way: "up", place: { x, y, z, yaw: 1 }, seen: true, hurried: false });
      expect(isVeiled(game())).toBe(false);
      // Nobody can do anything meanwhile.
      expect([isInputBlocked(game()), mayPause(game()), actionNow(game())]).toEqual([true, false, null]);
      game().endRide();
      expect(isVeiled(game())).toBe(true);
      // It goes on rising behind the veil.
      expect(game().aloft?.way).toBe("up");
      expect(game().flight).toBe("snow");
    });

    it("has the veil close at once where he is not beside it, or swims high over it", () => {
      for (const [near, high] of [[false, 0], [true, 6]] as const) {
        besideBalloon();
        runtime.player.y += high;
        game().closePanel();
        game().setNearBalloon(near);
        game().takeOff("snow");
        expect(game().aloft).toBeNull();
        expect(isVeiled(game())).toBe(true);
        game().land();
      }
    });

    it("has the veil close at once on the title screen", () => {
      useSettingsStore.getState().update({ openWorlds: true });
      game().setWorldReady(true);
      Object.assign(runtime.player, { x, y, z });
      game().setNearBalloon(true);
      game().takeOff("snow");
      expect(game().aloft).toBeNull();
      game().travel("snow");
      game().bringDown();
      expect(game().aloft).toBeNull();
      game().setWorldReady(true);
      game().arrive();
      expect(game().flight).toBeNull();
    });

    it("comes down to the start of the new island, once there is one to see, and is over when he stands there", () => {
      besideBalloon();
      game().takeOff("snow");
      game().endRide();
      game().travel("snow");
      expect(game().aloft).toBeNull();
      game().bringDown();
      const { spawn: start } = SNOW;
      const place = { x: start.x, y: SNOW.groundHeight(start.x, start.z), z: start.z, yaw: start.yaw };
      expect(game().aloft).toEqual({ way: "down", place, seen: false, hurried: false });
      game().setWorldReady(true);
      expect(isVeiled(game())).toBe(true);
      game().arrive();
      expect(game().aloft).toEqual({ way: "down", place, seen: true, hurried: false });
      expect(isVeiled(game())).toBe(false);
      expect(isInputBlocked(game())).toBe(true);
      runtime.teleport = null;
      game().endRide();
      expect([game().aloft, game().flight, isInputBlocked(game())]).toEqual([null, null, false]);
      expect(runtime.teleport).toEqual(place);
    });

    it("goes by quickly once somebody presses, and only then", () => {
      besideBalloon();
      game().hurryRide();
      expect(game().aloft).toBeNull();
      game().takeOff("snow");
      game().hurryRide();
      expect(game().aloft?.hurried).toBe(true);
      game().endRide();
      game().travel("snow");
      game().bringDown();
      // Behind the veil there is nothing to be quicker about: what he sees next he sees as it is.
      game().hurryRide();
      expect(game().aloft?.hurried).toBe(false);
    });

    it("sets him back on the ground where he was if the flight comes to nothing", () => {
      besideBalloon();
      game().takeOff("snow");
      runtime.player.y += 3;
      useSettingsStore.getState().update({ openWorlds: false });
      game().endRide();
      expect(game().travel("snow")).toBe(false);
      game().land();
      expect(game().aloft).toBeNull();
      expect(runtime.teleport).toEqual({ x, y, z, yaw: 1 });
    });

    it("leaves nobody up there for the menu, or for a new adventure", () => {
      besideBalloon();
      game().takeOff("snow");
      game().quitToMenu();
      expect(game().aloft).toBeNull();
      expect(runtime.teleport).toEqual({ x, y, z, yaw: 1 });
      game().land();
      besideBalloon();
      game().takeOff("snow");
      game().resetProgress();
      expect(game().aloft).toBeNull();
      expect(runtime.teleport).toEqual({ x: spawn.x, z: spawn.z, yaw: spawn.yaw });
    });
  });

  it("does nothing when asked to fly to the world Milo is already in", () => {
    const flights = record("travel");
    game().setWorldReady(true);
    game().play();
    expect(game().travel("forest")).toBe(false);
    expect(game().worldReady).toBe(true);
    expect(flights).toHaveLength(0);
  });

  it("can always fly back to Rainbow Forest", () => {
    useSettingsStore.getState().update({ openWorlds: true });
    game().play();
    game().travel("snow");
    useSettingsStore.getState().update({ openWorlds: false });
    expect(game().travel("forest")).toBe(true);
    expect(world()).toBe("forest");
    expect(activeWorld().id).toBe("forest");
    expect(runtime.player.z).toBe(FOREST.spawn.z);
  });

  it("works from the title screen too, without starting to play", () => {
    useSettingsStore.getState().update({ openWorlds: true });
    game().openPanel("worlds");
    expect(game().travel("snow")).toBe(true);
    expect(game().phase).toBe("menu");
    expect(game().panel).toBeNull();
  });
});

describe("Snowflake Hills", () => {
  beforeEach(() => {
    useSettingsStore.getState().update({ openWorlds: true });
    game().play();
    game().travel("snow");
  });

  it("keeps its stars on its own page", () => {
    const collected = record("star-collected");
    game().collectStar(snowStarIds[0]);
    expect(progress().snow.stars).toEqual([snowStarIds[0]]);
    expect(progress().forest.stars).toEqual([]);
    expect(collected).toEqual([{ id: snowStarIds[0], count: 1, total: 10 }]);
    expect(game().toasts[0].text).toBe("1 / 10");
  });

  it("finds a hiding chick", () => {
    const found = record("little-one-found");
    game().findLittleOne(chicks[1].id);
    expect(progress().snow.found).toEqual([chicks[1].id]);
    expect(progress().snow.mission).toBe("active");
    expect(found).toEqual([{ id: chicks[1].id, name: chicks[1].name, kind: "chick", count: 1, total: 3 }]);
    expect(game().toasts[0].icon).toBe("chick");
  });

  it("brings the chicks home: Penny thanks Milo and the mission completes", () => {
    const done = record("rescue-complete");
    for (const chick of chicks) game().findLittleOne(chick.id);
    expect(game().reuniteLittleOnes()).toBe(true);
    expect(game().dialog?.script.speaker).toBe("penny");
    talkThrough();
    expect(progress().snow.mission).toBe("complete");
    expect(progress().forest.mission).toBe("not-started");
    expect(done).toEqual([{ world: "snow" }]);
    expect(game().celebrations.some((c) => c.badges.includes("chick-finder"))).toBe(true);
  });

  it("starts the hide-and-seek when Penny asks for help", () => {
    game().setNearbyNpc("penny");
    game().interact();
    talkThrough();
    expect(progress().snow.mission).toBe("active");
    expect(progress().forest.mission).toBe("not-started");
  });

  it("plays Finn's counting game and saves the round", () => {
    game().setNearbyNpc("finn");
    game().interact();
    talkThrough();
    expect(game().minigame).toMatchObject({ id: "counting", round: 1, status: "playing" });
    solveRound();
    expect(game().minigame!.status).toBe("round-complete");
    expect(progress().snow.puzzles.counting).toBe(1);
  });

  it("plays Wally's size game to the end and awards the badge", () => {
    game().setNearbyNpc("wally");
    game().interact();
    talkThrough();
    expect(game().minigame!.id).toBe("sizes");
    for (let i = 0; i < 3; i++) {
      solveRound();
      game().nextRound();
    }
    expect(game().minigame).toBeNull();
    expect(progress().snow.puzzles.sizes).toBe(3);
    expect(game().celebrations.some((c) => c.badges.includes("size-sorter"))).toBe(true);
  });

  it("keeps what was done in Rainbow Forest", () => {
    game().travel("forest");
    game().collectStar(starIds[0]);
    game().travel("snow");
    game().collectStar(snowStarIds[0]);
    game().collectStar(snowStarIds[1]);
    expect(progress().forest.stars).toHaveLength(1);
    expect(progress().snow.stars).toHaveLength(2);
  });
});

describe("Seashell Bay", () => {
  it("stays closed after Rainbow Forest's ten stars, and opens with two more from Snowflake Hills", () => {
    game().play();
    for (const id of starIds) game().collectStar(id);
    expect(game().travel("beach")).toBe(false);
    expect(game().takeOff("beach")).toBe(false);
    game().travel("snow");
    game().collectStar(snowStarIds[0]);
    expect(game().celebrations.some((card) => card.kind === "world-open" && card.world === "beach")).toBe(false);
    game().collectStar(snowStarIds[1]);
    expect(game().celebrations.at(-1)).toMatchObject({ kind: "world-open", world: "beach" });
    expect(game().travel("beach")).toBe(true);
    expect(world()).toBe("beach");
    expect(activeWorld().id).toBe("beach");
  });

  describe("once Milo is there", () => {
    beforeEach(() => {
      useSettingsStore.getState().update({ openWorlds: true });
      game().play();
      game().travel("beach");
    });

    const colours = (shells: readonly string[]) => shells.map((shell) => SHELL_COLOR_WORDS[shell as ShellKind]).join(", ");

    function meet(npc: "tilly" | "coral" | "mango"): void {
      game().setNearbyNpc(npc);
      game().interact();
      talkThrough();
    }

    /** Reads the celebration cards and puts them away, as a child would before walking on. */
    function readCards() {
      const cards = game().celebrations;
      for (let i = cards.length; i > 0; i--) game().dismissCelebration();
      return cards;
    }

    function playToTheEnd(npc: "coral" | "mango") {
      meet(npc);
      for (let i = 0; i < 3; i++) {
        solveRound();
        game().nextRound();
      }
      expect(game().minigame).toBeNull();
      return readCards();
    }

    it("puts Milo at the beach hut", () => {
      expect(runtime.player.x).toBe(BEACH.spawn.x);
      expect(runtime.player.z).toBe(BEACH.spawn.z);
    });

    it("keeps its stars on its own page", () => {
      const collected = record("star-collected");
      game().collectStar(beachStarIds[0]);
      expect(progress().beach.stars).toEqual([beachStarIds[0]]);
      expect(progress().forest.stars).toEqual([]);
      expect(progress().snow.stars).toEqual([]);
      expect(collected).toEqual([{ id: beachStarIds[0], count: 1, total: 10 }]);
    });

    it("finds a little turtle", () => {
      const found = record("little-one-found");
      game().findLittleOne(hatchlings[2].id);
      expect(progress().beach.found).toEqual([hatchlings[2].id]);
      expect(progress().beach.mission).toBe("active");
      expect(found).toEqual([{ id: hatchlings[2].id, name: "Ripple", kind: "hatchling", count: 1, total: 3 }]);
      expect(game().toasts[0]).toMatchObject({ icon: "hatchling", text: "Ripple found!  1 / 3" });
    });

    it("brings the little turtles back: Tilly thanks Milo and the mission completes", () => {
      const done = record("rescue-complete");
      meet("tilly");
      expect(progress().beach.mission).toBe("active");
      for (const hatchling of hatchlings) game().findLittleOne(hatchling.id);
      expect(game().reuniteLittleOnes()).toBe(true);
      expect(game().dialog?.script.speaker).toBe("tilly");
      talkThrough();
      expect(progress().beach.mission).toBe("complete");
      expect(done).toEqual([{ world: "beach" }]);
      expect(game().celebrations.some((card) => card.badges.includes("turtle-friend"))).toBe(true);
    });

    it("says the finished row aloud in Coral's pattern game", () => {
      meet("coral");
      expect(game().minigame).toMatchObject({ id: "patterns", round: 1, status: "playing" });
      const { items, targets } = game().minigame!.sort.round;
      const row = targets.find((target) => target.kind === items[0].kind)!;
      game().placeItem(items[0].id, row.id);
      const said = colours([...row.shows!, items[0].kind]);
      expect(game().minigame!.feedback).toMatchObject({ result: "correct" });
      expect(game().minigame!.feedback!.line.toLowerCase()).toContain(`${said}!`);
    });

    it("reads a row as far as it goes when another shell is tried, and lets the child try again", () => {
      meet("coral");
      const { items, targets } = game().minigame!.sort.round;
      const other = targets.find((target) => target.kind !== items[0].kind)!;
      game().placeItem(items[0].id, other.id);
      expect(game().minigame!.feedback).toMatchObject({ result: "wrong" });
      expect(game().minigame!.feedback!.line.toLowerCase()).toBe(`${colours(other.shows!)}… try another one!`);
      expect(game().minigame!.status).toBe("playing");
      expect(game().minigame!.selected).toBe(items[0].id);
    });

    it("says the little sum aloud in Mango's adding game", () => {
      meet("mango");
      expect(game().minigame).toMatchObject({ id: "adding", round: 1, status: "playing" });
      const { items, targets } = game().minigame!.sort.round;
      game().placeItem(items[0].id, targets.find((target) => target.kind === items[0].kind)!.id);
      expect(game().minigame!.feedback!.line).toMatch(/(One|Two|Three) and (one|two|three) make (two|three|four)!$/);
    });

    it("plays both games to the end and earns the Seashell Bay stickers", () => {
      expect(playToTheEnd("coral").flatMap((card) => card.badges)).toContain("pattern-pro");
      expect(playToTheEnd("mango").flatMap((card) => card.badges)).toContain("adding-ace");
      expect(progress().beach.puzzles).toEqual({ patterns: 3, adding: 3 });
    });

    it("finishes the world: every star, the turtles and both games", () => {
      for (const id of beachStarIds) game().collectStar(id);
      for (const hatchling of hatchlings) game().findLittleOne(hatchling.id);
      readCards();
      expect(game().reuniteLittleOnes()).toBe(true);
      talkThrough();
      readCards();
      playToTheEnd("coral");
      const last = playToTheEnd("mango").at(-1)!;
      expect(last).toMatchObject({ kind: "world-complete", world: "beach" });
      expect(last.badges).toContain("beach-champion");
    });

    it("can fly on to either of the other worlds", () => {
      expect(game().travel("snow")).toBe(true);
      expect(world()).toBe("snow");
      expect(game().travel("beach")).toBe(true);
      expect(game().travel("forest")).toBe(true);
      expect(world()).toBe("forest");
    });
  });
});

describe("Maple Meadow", () => {
  it("stays closed with nineteen stars and opens with the twentieth", () => {
    game().play();
    for (const id of starIds) game().collectStar(id);
    game().travel("snow");
    for (const id of snowStarIds.slice(0, 9)) game().collectStar(id);
    expect(game().celebrations.some((card) => card.kind === "world-open" && card.world === "meadow")).toBe(false);
    expect(game().travel("meadow")).toBe(false);
    expect(game().takeOff("meadow")).toBe(false);
    game().collectStar(snowStarIds[9]);
    expect(game().celebrations.at(-1)).toMatchObject({ kind: "world-open", world: "meadow", title: "Maple Meadow is open!" });
    expect(game().travel("meadow")).toBe(true);
    expect(world()).toBe("meadow");
    expect(activeWorld().id).toBe("meadow");
  });

  describe("once Milo is there", () => {
    beforeEach(() => {
      useSettingsStore.getState().update({ openWorlds: true });
      game().play();
      game().travel("meadow");
    });

    function meet(npc: "hattie" | "sadie" | "rosie"): void {
      game().setNearbyNpc(npc);
      game().interact();
      talkThrough();
    }

    /** Reads the celebration cards and puts them away, as a child would before walking on. */
    function readCards() {
      const cards = game().celebrations;
      for (let i = cards.length; i > 0; i--) game().dismissCelebration();
      return cards;
    }

    function playToTheEnd(npc: "sadie" | "rosie") {
      meet(npc);
      for (let i = 0; i < 3; i++) {
        solveRound();
        game().nextRound();
      }
      expect(game().minigame).toBeNull();
      return readCards();
    }

    it("puts Milo at the pumpkin house", () => {
      expect(runtime.player.x).toBe(MEADOW.spawn.x);
      expect(runtime.player.z).toBe(MEADOW.spawn.z);
    });

    it("keeps its stars on its own page", () => {
      const collected = record("star-collected");
      game().collectStar(meadowStarIds[3]);
      expect(progress().meadow.stars).toEqual([meadowStarIds[3]]);
      expect(progress().forest.stars).toEqual([]);
      expect(progress().beach.stars).toEqual([]);
      expect(collected).toEqual([{ id: meadowStarIds[3], count: 1, total: 10 }]);
    });

    it("finds a hoglet", () => {
      const found = record("little-one-found");
      game().findLittleOne(hoglets[1].id);
      expect(progress().meadow.found).toEqual([hoglets[1].id]);
      expect(progress().meadow.mission).toBe("active");
      expect(found).toEqual([{ id: hoglets[1].id, name: "Tickle", kind: "hoglet", count: 1, total: 3 }]);
      expect(game().toasts[0]).toMatchObject({ icon: "hoglet", text: "Tickle found!  1 / 3" });
    });

    it("brings the hoglets home: Hattie thanks Milo and the mission completes", () => {
      const done = record("rescue-complete");
      meet("hattie");
      expect(progress().meadow.mission).toBe("active");
      for (const hoglet of hoglets) game().findLittleOne(hoglet.id);
      expect(game().reuniteLittleOnes()).toBe(true);
      expect(game().dialog?.script.speaker).toBe("hattie");
      talkThrough();
      expect(progress().meadow.mission).toBe("complete");
      expect(done).toEqual([{ world: "meadow" }]);
      expect(game().celebrations.some((card) => card.badges.includes("hoglet-helper"))).toBe(true);
    });

    it("names a thing when it is picked up in Sadie's letter game, so a child knows what to listen for", () => {
      const picked = record("minigame-select");
      meet("sadie");
      expect(game().minigame).toMatchObject({ id: "letters", round: 1, status: "playing", caption: null });
      const apple = game().minigame!.sort.round.items.find((item) => item.kind === "A")!;
      game().selectItem(apple.id);
      expect(picked).toEqual([{ itemId: apple.id, line: "Apple" }]);
      expect(game().minigame!.caption).toMatchObject({ line: "Apple" });
      expect(game().minigame!.selected).toBe(apple.id);
    });

    it("keeps the name on show when the thing is put down again", () => {
      meet("sadie");
      const [first] = game().minigame!.sort.round.items;
      game().selectItem(first.id);
      const named = game().minigame!.caption;
      expect(named).toMatchObject({ line: expect.any(String) });
      game().selectItem(null);
      expect(game().minigame!.selected).toBeNull();
      expect(game().minigame!.caption).toBe(named);
    });

    it("says 'A is for apple' when the apple lands on its card", () => {
      meet("sadie");
      const { items, targets } = game().minigame!.sort.round;
      const apple = items.find((item) => item.kind === "A")!;
      game().placeItem(apple.id, targets.find((target) => target.kind === "A")!.id);
      expect(game().minigame!.feedback).toMatchObject({ result: "correct" });
      expect(game().minigame!.feedback!.line).toMatch(/ A is for apple!$/);
    });

    it("names the letter on a card that does not fit, and lets the child try again", () => {
      meet("sadie");
      const { items, targets } = game().minigame!.sort.round;
      const apple = items.find((item) => item.kind === "A")!;
      game().placeItem(apple.id, targets.find((target) => target.kind === "B")!.id);
      expect(game().minigame!.feedback).toMatchObject({ result: "wrong", line: "That is the letter B. Try another one!" });
      expect(game().minigame!.status).toBe("playing");
      expect(game().minigame!.selected).toBe(apple.id);
    });

    it("always shows the newest words: a name after a cheer, a cheer after a name", () => {
      meet("sadie");
      const { items, targets } = game().minigame!.sort.round;
      const [first, second] = items;
      game().selectItem(first.id);
      const named = game().minigame!.caption!;
      game().placeItem(first.id, targets.find((target) => target.kind === first.kind)!.id);
      const cheer = game().minigame!.feedback!;
      expect(cheer.serial).toBeGreaterThan(named.serial);
      game().selectItem(second.id);
      expect(game().minigame!.caption!.serial).toBeGreaterThan(cheer.serial);
      expect(game().minigame!.caption!.line).not.toBe(named.line);
    });

    it("hands the screen the newest words, and says what kind they are", () => {
      meet("sadie");
      expect(minigameWords(game().minigame!)).toBeNull();
      const { items, targets } = game().minigame!.sort.round;
      const [first, second] = items;
      game().selectItem(first.id);
      const named = game().minigame!.caption!;
      expect(minigameWords(game().minigame!)).toEqual({ serial: named.serial, line: named.line, tone: "name" });
      game().placeItem(first.id, targets.find((target) => target.kind === first.kind)!.id);
      const cheer = game().minigame!.feedback!;
      expect(minigameWords(game().minigame!)).toEqual({ serial: cheer.serial, line: cheer.line, tone: "correct" });
      game().selectItem(second.id);
      expect(minigameWords(game().minigame!)).toMatchObject({ line: game().minigame!.caption!.line, tone: "name" });
      game().placeItem(second.id, targets.find((target) => target.kind !== second.kind)!.id);
      expect(minigameWords(game().minigame!)).toMatchObject({ line: game().minigame!.feedback!.line, tone: "wrong" });
    });

    it("has only kind words to show in a game that names nothing", () => {
      game().startMinigame("colors");
      expect(game().minigame).toMatchObject({ id: "colors", caption: null });
      const { items, targets } = game().minigame!.sort.round;
      game().selectItem(items[0].id);
      expect(minigameWords(game().minigame!)).toBeNull();
      game().placeItem(items[0].id, targets.find((target) => target.kind === items[0].kind)!.id);
      expect(minigameWords(game().minigame!)).toMatchObject({ tone: "correct" });
    });

    it("starts every round with nothing said yet", () => {
      meet("sadie");
      game().selectItem(game().minigame!.sort.round.items[0].id);
      solveRound();
      game().nextRound();
      expect(game().minigame).toMatchObject({ round: 2, caption: null, feedback: null });
    });

    it("says the number of a pumpkin when it is picked up in Rosie's game", () => {
      const picked = record("minigame-select");
      meet("rosie");
      expect(game().minigame).toMatchObject({ id: "sequence", round: 1, status: "playing" });
      const [pumpkin] = game().minigame!.sort.round.items;
      game().selectItem(pumpkin.id);
      const word = { "1": "One", "2": "Two", "3": "Three", "4": "Four", "5": "Five" }[pumpkin.kind];
      expect(word).toBeDefined();
      expect(picked).toEqual([{ itemId: pumpkin.id, line: word }]);
      expect(game().minigame!.caption).toMatchObject({ line: word });
    });

    it("counts along the finished row in Rosie's game", () => {
      meet("rosie");
      const { items, targets } = game().minigame!.sort.round;
      const row = targets.find((target) => target.kind === items[0].kind)!;
      game().placeItem(items[0].id, row.id);
      const words = ["zero", "one", "two", "three", "four", "five"];
      const counted = row.shows!.map((place) => words[Number(place === "?" ? items[0].kind : place)]).join(", ");
      expect(game().minigame!.feedback).toMatchObject({ result: "correct" });
      expect(game().minigame!.feedback!.line.toLowerCase()).toContain(`${counted}!`);
    });

    it("plays both games to the end and earns the Maple Meadow stickers", () => {
      expect(playToTheEnd("sadie").flatMap((card) => card.badges)).toContain("letter-whiz");
      expect(playToTheEnd("rosie").flatMap((card) => card.badges)).toContain("number-detective");
      expect(progress().meadow.puzzles).toEqual({ letters: 3, sequence: 3 });
    });

    it("finishes the world: every star, the hoglets and both games", () => {
      for (const id of meadowStarIds) game().collectStar(id);
      for (const hoglet of hoglets) game().findLittleOne(hoglet.id);
      readCards();
      expect(game().reuniteLittleOnes()).toBe(true);
      talkThrough();
      readCards();
      playToTheEnd("sadie");
      const last = playToTheEnd("rosie").at(-1)!;
      expect(last).toMatchObject({ kind: "world-complete", world: "meadow", title: "Maple Meadow Champion!" });
      expect(last.badges).toContain("meadow-champion");
    });

    it("can fly on to any of the other worlds", () => {
      expect(game().travel("beach")).toBe(true);
      expect(world()).toBe("beach");
      expect(game().travel("meadow")).toBe(true);
      expect(game().travel("forest")).toBe(true);
      expect(world()).toBe("forest");
    });
  });
});

describe("Dino Valley", () => {
  it("stays closed until thirty stars are found, wherever they were found", () => {
    game().play();
    for (const id of [...starIds, ...snowStarIds, ...beachStarIds.slice(0, 9)]) game().collectStar(id);
    for (let i = game().celebrations.length; i > 0; i--) game().dismissCelebration();
    expect(game().takeOff("valley")).toBe(false);
    expect(game().travel("valley")).toBe(false);
    game().collectStar(beachStarIds[9]);
    expect(game().celebrations.at(-1)).toMatchObject({ kind: "world-open", world: "valley", title: "Dino Valley is open!" });
    expect(game().travel("valley")).toBe(true);
    expect(world()).toBe("valley");
    expect(activeWorld().id).toBe("valley");
  });

  describe("once Milo is there", () => {
    beforeEach(() => {
      useSettingsStore.getState().update({ openWorlds: true });
      game().play();
      game().travel("valley");
    });

    function meet(npc: "tessa" | "stella" | "rory" | "benny" | "annie"): void {
      game().setNearbyNpc(npc);
      game().interact();
      talkThrough();
    }

    function readCards() {
      const cards = game().celebrations;
      for (let i = cards.length; i > 0; i--) game().dismissCelebration();
      return cards;
    }

    it("puts Milo by his egg house", () => {
      expect(runtime.player.x).toBe(VALLEY.spawn.x);
      expect(runtime.player.z).toBe(VALLEY.spawn.z);
    });

    it("counts its stars up to twenty", () => {
      const collected = record("star-collected");
      game().collectStar(valleyStarIds[3]);
      expect(progress().valley.stars).toEqual([valleyStarIds[3]]);
      expect(collected).toEqual([{ id: valleyStarIds[3], count: 1, total: 20 }]);
      expect(game().toasts[0]).toMatchObject({ icon: "star", text: "1 / 20" });
    });

    it("collects a gem: saves it, announces it and shows a note", () => {
      const collected = record("treasure-collected");
      game().collectTreasure(gemIds[2]);
      expect(progress().valley.treasures).toEqual([gemIds[2]]);
      expect(saved().state.progress.valley.treasures).toEqual([gemIds[2]]);
      expect(collected).toEqual([{ id: gemIds[2], kind: "gem", count: 1, total: 8 }]);
      expect(game().toasts).toHaveLength(1);
      expect(game().toasts[0]).toMatchObject({ icon: "gem", text: "1 / 8" });
      // A gem is not a star.
      expect(progress().valley.stars).toEqual([]);
    });

    it("counts a gem only once", () => {
      const collected = record("treasure-collected");
      game().collectTreasure(gemIds[0]);
      game().collectTreasure(gemIds[0]);
      expect(collected).toHaveLength(1);
      expect(game().toasts).toHaveLength(1);
      expect(progress().valley.treasures).toEqual([gemIds[0]]);
    });

    it("ignores a gem that does not exist, and a star offered as a gem", () => {
      const collected = record("treasure-collected");
      game().collectTreasure("gem-on-the-moon");
      game().collectTreasure(valleyStarIds[0]);
      expect(collected).toHaveLength(0);
      expect(game().toasts).toHaveLength(0);
      expect(progress().valley.treasures).toEqual([]);
    });

    it("gives the Gem Hunter badge for the eighth gem, and not before", () => {
      for (const id of gemIds.slice(0, 7)) game().collectTreasure(id);
      expect(readCards().some((card) => card.badges.includes("gem-hunter"))).toBe(false);
      game().collectTreasure(gemIds[7]);
      const cards = readCards();
      expect(cards).toHaveLength(1);
      expect(cards[0].badges).toEqual(["gem-hunter"]);
      expect(game().toasts.at(-1)).toMatchObject({ icon: "gem", text: "8 / 8" });
    });

    it("finds a baby dinosaur, one of five", () => {
      const found = record("little-one-found");
      game().findLittleOne(trikes[2].id);
      expect(progress().valley.found).toEqual([trikes[2].id]);
      expect(progress().valley.mission).toBe("active");
      expect(found).toEqual([{ id: trikes[2].id, name: "Zip", kind: "trike", count: 1, total: 5 }]);
      expect(game().toasts[0]).toMatchObject({ icon: "trike", text: "Zip found!  1 / 5" });
    });

    it("calls the little ones home only once all five follow Milo", () => {
      const done = record("rescue-complete");
      for (const trike of trikes.slice(0, 4)) game().findLittleOne(trike.id);
      expect(game().reuniteLittleOnes()).toBe(false);
      game().findLittleOne(trikes[4].id);
      expect(game().reuniteLittleOnes()).toBe(true);
      expect(game().dialog?.script.speaker).toBe("tessa");
      talkThrough();
      expect(progress().valley.mission).toBe("complete");
      expect(done).toEqual([{ world: "valley" }]);
      expect(readCards().some((card) => card.badges.includes("dino-sitter"))).toBe(true);
    });

    it.each([
      ["stella", "halves", "egg-expert"],
      ["rory", "shadows", "shadow-spotter"],
      ["benny", "subtracting", "take-away-ace"],
      ["annie", "mixing", "color-mixer"],
    ] as const)("plays %s's game to the end and awards the badge", (npc, puzzle, badge) => {
      meet(npc);
      expect(game().minigame).toMatchObject({ id: puzzle, round: 1, status: "playing" });
      for (let i = 0; i < 3; i++) {
        solveRound();
        game().nextRound();
      }
      expect(game().minigame).toBeNull();
      expect(progress().valley.puzzles[puzzle]).toBe(3);
      expect(readCards().some((card) => card.badges.includes(badge))).toBe(true);
    });

    it("says the take-away when a branch is picked up, and the whole of it once the branch is on its number", () => {
      const selected = record("minigame-select");
      meet("benny");
      const round = game().minigame!.sort.round;
      const branch = round.items[0];
      game().selectItem(branch.id);
      expect(selected).toHaveLength(1);
      expect(selected[0].line).toMatch(/^[A-Z][a-z]+ take away one…$/);
      expect(minigameWords(game().minigame!)).toMatchObject({ line: selected[0].line, tone: "name" });
      game().placeItem(branch.id, round.targets.find((tile) => tile.kind === branch.kind)!.id);
      expect(minigameWords(game().minigame!)).toMatchObject({ tone: "correct" });
      expect(minigameWords(game().minigame!)!.line).toMatch(/take away one is (one|two|three)!$/);
    });

    it("names the two paints when a palette is picked up", () => {
      const selected = record("minigame-select");
      meet("annie");
      const palette = game().minigame!.sort.round.items[0];
      game().selectItem(palette.id);
      expect(selected[0].line).toBe(`${palette.shows![0][0].toUpperCase()}${palette.shows![0].slice(1)} and ${palette.shows![1]}…`);
    });

    it("says nothing when an eggshell or a dinosaur is picked up: what it looks like is plain to see", () => {
      const selected = record("minigame-select");
      meet("stella");
      game().selectItem(game().minigame!.sort.round.items[0].id);
      game().exitMinigame();
      meet("rory");
      game().selectItem(game().minigame!.sort.round.items[0].id);
      expect(selected.map((event) => event.line)).toEqual([null, null]);
    });

    it("is finished only when the stars, the little ones, all four games and the gems are done", () => {
      for (const id of valleyStarIds) game().collectStar(id);
      for (const trike of trikes) game().findLittleOne(trike.id);
      game().reuniteLittleOnes();
      talkThrough();
      for (const npc of ["stella", "rory", "benny", "annie"] as const) {
        readCards();
        meet(npc);
        for (let i = 0; i < 3; i++) {
          solveRound();
          game().nextRound();
        }
      }
      for (const id of gemIds.slice(0, 7)) game().collectTreasure(id);
      expect(readCards().some((card) => card.kind === "world-complete")).toBe(false);
      game().collectTreasure(gemIds[7]);
      const cards = readCards();
      expect(cards).toHaveLength(1);
      expect(cards[0]).toMatchObject({ kind: "world-complete", world: "valley", title: "Dino Valley Champion!" });
      expect(cards[0].badges).toEqual(["gem-hunter", "valley-champion"]);
    });

    it("keeps what was done in the other worlds", () => {
      game().travel("forest");
      game().collectStar(starIds[0]);
      game().travel("valley");
      game().collectTreasure(gemIds[0]);
      expect(progress().forest.stars).toHaveLength(1);
      expect(progress().valley.treasures).toHaveLength(1);
      expect(progress().forest.treasures).toEqual([]);
    });

    it("starts over with no gems when a grown-up resets the game", () => {
      game().collectTreasure(gemIds[0]);
      game().resetProgress();
      expect(progress().valley.treasures).toEqual([]);
      expect(world()).toBe("forest");
    });
  });
});

describe("the hidden gems of the four small worlds", () => {
  const forestGems = FOREST.hunt!.items.map((g) => g.id);

  /** Everything Rainbow Forest asked for before its gems were hidden. */
  function finishedForest(): Progress {
    let done = startMission(createProgress(), "forest");
    for (const id of starIds) done = collectStar(done, id);
    for (const little of ducklings) done = findLittleOne(done, little.id);
    done = completeMission(done, "forest");
    for (const puzzle of FOREST.puzzles) done = completePuzzleRound(done, puzzle, PUZZLE_ROUNDS);
    return done;
  }

  function readCards() {
    const cards = game().celebrations;
    for (let i = cards.length; i > 0; i--) game().dismissCelebration();
    return cards;
  }

  it("collects a gem in Rainbow Forest: saves it, counts it out of five and shows a note", () => {
    game().play();
    const collected = record("treasure-collected");
    game().collectTreasure(forestGems[1]);
    expect(progress().forest.treasures).toEqual([forestGems[1]]);
    expect(saved().state.progress.forest.treasures).toEqual([forestGems[1]]);
    expect(collected).toEqual([{ id: forestGems[1], kind: "gem", count: 1, total: 5 }]);
    expect(game().toasts[0]).toMatchObject({ icon: "gem", text: "1 / 5" });
    // No points and no sticker for one gem: nothing to celebrate yet.
    expect(game().celebrations).toEqual([]);
  });

  it("gives the gem finder's sticker for the fifth gem of a world already finished, and does not finish it again", () => {
    useProgressStore.setState({ progress: finishedForest(), world: "forest" });
    expect(isWorldComplete(progress(), "forest")).toBe(true);
    game().play();
    for (const id of forestGems.slice(0, 4)) game().collectTreasure(id);
    expect(readCards()).toEqual([]);
    game().collectTreasure(forestGems[4]);
    const cards = readCards();
    expect(cards).toHaveLength(1);
    expect(cards[0]).toMatchObject({ kind: "badge", title: "Forest Gem Finder", badges: ["forest-gems"] });
    expect(game().toasts.at(-1)).toMatchObject({ icon: "gem", text: "5 / 5" });
  });

  it("keeps the gems of each world apart", () => {
    useSettingsStore.getState().update({ openWorlds: true });
    game().play();
    game().collectTreasure(forestGems[0]);
    game().travel("meadow");
    const meadowGem = MEADOW.hunt!.items[3].id;
    const collected = record("treasure-collected");
    game().collectTreasure(meadowGem);
    expect(collected).toEqual([{ id: meadowGem, kind: "gem", count: 1, total: 5 }]);
    expect(progress().forest.treasures).toEqual([forestGems[0]]);
    expect(progress().meadow.treasures).toEqual([meadowGem]);
  });
});

describe("helping jobs", () => {
  const flowers = FOREST.job.spots.map((s) => s.id);

  it("does the job where Milo stands when the button is pressed: saves it, counts it out of six and shows a note", () => {
    game().play();
    const done = record("job-done");
    game().setNearbyJob(flowers[2]);
    game().interact();
    expect(progress().forest.jobs).toEqual([flowers[2]]);
    expect(saved().state.progress.forest.jobs).toEqual([flowers[2]]);
    expect(done).toEqual([{ id: flowers[2], kind: "water", count: 1, total: 6 }]);
    expect(game().toasts[0]).toMatchObject({ icon: "water", text: "1 / 6" });
    // Nothing waits there any more, and one job is no sticker yet.
    expect(game().nearbyJob).toBeNull();
    expect(game().celebrations).toEqual([]);
  });

  it("tells who is listening when Milo comes up to a place where the job is waiting", () => {
    game().play();
    const near = record("job-near");
    game().setNearbyJob(flowers[0]);
    game().setNearbyJob(flowers[0]);
    game().setNearbyJob(null);
    game().setNearbyJob(flowers[4]);
    expect(near).toEqual([
      { id: flowers[0], kind: "water" },
      { id: flowers[4], kind: "water" },
    ]);
  });

  it("lets a friend standing nearby speak first", () => {
    game().play();
    game().setNearbyJob(flowers[0]);
    game().setNearbyNpc("olive");
    game().interact();
    expect(game().dialog?.script.speaker).toBe("olive");
    expect(progress().forest.jobs).toEqual([]);
  });

  it("comes before the balloon", () => {
    game().play();
    game().setNearBalloon(true);
    game().setNearbyJob(flowers[0]);
    game().interact();
    expect(progress().forest.jobs).toEqual([flowers[0]]);
    expect(game().panel).toBeNull();
  });

  it("does each place once", () => {
    game().play();
    const done = record("job-done");
    game().doJob(flowers[1]);
    game().doJob(flowers[1]);
    game().doJob("flowers-on-the-moon");
    game().doJob(starIds[0]);
    expect(done).toHaveLength(1);
    expect(progress().forest.jobs).toEqual([flowers[1]]);
    expect(progress().forest.stars).toEqual([]);
  });

  it("gives the world's sticker for the sixth place, and no points", () => {
    game().play();
    for (const id of flowers.slice(0, 5)) game().doJob(id);
    expect(game().celebrations).toEqual([]);
    game().doJob(flowers[5]);
    expect(game().celebrations).toHaveLength(1);
    expect(game().celebrations[0]).toMatchObject({ kind: "badge", title: "Flower Helper", badges: ["forest-flowers"] });
    expect(game().toasts.at(-1)).toMatchObject({ icon: "water", text: "6 / 6" });
  });

  it("does nothing while a card is up or the game is paused", () => {
    game().play();
    game().setNearbyJob(flowers[0]);
    game().openPanel("goals");
    game().interact();
    game().closePanel();
    game().pause();
    game().interact();
    expect(progress().forest.jobs).toEqual([]);
  });

  it("forgets the place it was standing by when Milo flies to another world", () => {
    useSettingsStore.getState().update({ openWorlds: true });
    game().play();
    game().setNearbyJob(flowers[0]);
    game().travel("valley");
    expect(game().nearbyJob).toBeNull();
    const fossil = VALLEY.job.spots[3].id;
    const done = record("job-done");
    game().setNearbyJob(fossil);
    game().interact();
    expect(done).toEqual([{ id: fossil, kind: "dig", count: 1, total: 6 }]);
    expect(progress().valley.jobs).toEqual([fossil]);
    expect(progress().forest.jobs).toEqual([]);
  });
});

describe("the music box", () => {
  /** Milo stands by the box and presses the button, at `now` on the game clock. */
  function pressAt(now: number): void {
    runtime.time = now;
    game().setNearMusic(true);
    game().interact();
  }

  /** Lets the box play to the end of its tune: Milo's turn begins. */
  function listen(): number {
    const tune = game().tune!;
    const end = tune.since + TUNE_TIMING.lead + tune.notes.length * TUNE_TIMING.gap + 0.01;
    game().tickTune(end, 1);
    expect(game().tune?.phase).toBe("copy");
    return end;
  }

  /** Hops on the right stones, one after another. */
  function copy(now: number): void {
    for (const note of game().tune!.notes) game().singStone(note, now);
  }

  /** Lets the cheering for a copied tune end. */
  function cheer(now: number): number {
    const end = now + TUNE_TIMING.cheer + 0.01;
    game().tickTune(end, 1);
    return end;
  }

  it("plays a tune when Milo presses the button by the box, lighting each stone as its note sounds", () => {
    game().play();
    const start = record("tune-start");
    const notes = record("tune-note");
    const turn = record("tune-turn");
    pressAt(10);
    const tune = game().tune!;
    expect(tune).toMatchObject({ phase: "listen", round: 0, index: 0 });
    expect(tune.notes).toHaveLength(2);
    expect(start).toEqual([{ round: 0, length: 2, again: false }]);
    game().tickTune(10 + TUNE_TIMING.lead + 0.01, 1);
    expect(notes).toEqual([{ id: FOREST.chimes[tune.notes[0]].id, note: tune.notes[0], index: 0 }]);
    listen();
    expect(notes.map((n) => n.note)).toEqual(tune.notes);
    expect(turn).toEqual([{ length: 2, world: "forest" }]);
  });

  it("counts each right stone, and saves the tune once it is copied: a note, and no points", () => {
    game().play();
    const right = record("tune-right");
    const copied = record("tune-copied");
    pressAt(10);
    const notes = game().tune!.notes;
    const now = listen();
    const xp = computeXp(progress());
    copy(now + 1);
    expect(right).toEqual([
      { note: notes[0], index: 0, length: 2 },
      { note: notes[1], index: 1, length: 2 },
    ]);
    expect(copied).toEqual([{ round: 0, count: 1, total: TUNE_ROUNDS, forFun: false }]);
    expect(progress().forest.tunes).toBe(1);
    expect(saved().state.progress.forest.tunes).toBe(1);
    expect(game().toasts.at(-1)).toMatchObject({ icon: "music", text: "1 / 3" });
    expect(computeXp(progress())).toBe(xp);
    expect(game().celebrations).toEqual([]);
    expect(game().tune?.phase).toBe("cheer");
  });

  it("plays the same tune again after a wrong stone, as often as it takes, and nothing is lost", () => {
    game().play();
    const wrong = record("tune-wrong");
    pressAt(10);
    const notes = game().tune!.notes;
    const other = FOREST.chimes.map((c) => c.note).find((note) => note !== notes[0])!;
    for (let tries = 1; tries <= 5; tries++) {
      const now = listen();
      game().singStone(other, now + 0.5);
      expect(game().tune).toMatchObject({ phase: "listen", index: 0, notes, plays: tries + 1 });
    }
    expect(wrong).toHaveLength(5);
    expect(wrong[0]).toEqual({ note: other });
    copy(listen() + 1);
    expect(progress().forest.tunes).toBe(1);
  });

  it("lets Milo walk over a stone on his way to the right one, and counts one he stops on", () => {
    game().play();
    const wrong = record("tune-wrong");
    pressAt(10);
    const now = listen();
    const notes = game().tune!.notes;
    const other = FOREST.chimes.map((c) => c.note).find((note) => note !== notes[0])!;
    // Passing over: the stone asks again for as long as he is on it.
    expect(game().singStone(other, now + 0.3, false)).toBe(false);
    expect(game().singStone(other, now + 0.35, false)).toBe(false);
    expect(wrong).toEqual([]);
    expect(game().tune).toMatchObject({ phase: "copy", index: 0, plays: 1 });
    // He stops on it: now it counts.
    expect(game().singStone(other, now + 0.6, true)).toBe(true);
    expect(wrong).toEqual([{ note: other }]);
    expect(game().tune).toMatchObject({ phase: "listen", index: 0, plays: 2 });
    // On his way past a wrong stone again, the right one counts as soon as he is on it.
    const again = listen();
    expect(game().singStone(other, again + 0.3, false)).toBe(false);
    expect(game().singStone(notes[0], again + 0.6, false)).toBe(true);
    expect(game().tune).toMatchObject({ phase: "copy", index: 1 });
  });

  it("does not count hops while the box is still playing", () => {
    game().play();
    const right = record("tune-right");
    const wrong = record("tune-wrong");
    pressAt(10);
    for (const chime of FOREST.chimes) game().singStone(chime.note, 10.2);
    expect(right).toEqual([]);
    expect(wrong).toEqual([]);
    expect(game().tune).toMatchObject({ phase: "listen", plays: 1 });
  });

  it("goes on to a longer tune after the cheering, and gives the world's sticker for the third", () => {
    game().play();
    const start = record("tune-start");
    const end = record("tune-end");
    pressAt(10);
    for (const length of [2, 3, 4]) {
      expect(game().tune!.notes).toHaveLength(length);
      const now = listen();
      copy(now + 1);
      if (length < 4) {
        expect(game().celebrations).toEqual([]);
        cheer(now + 1);
      }
    }
    expect(start.map((s) => s.length)).toEqual([2, 3, 4]);
    expect(progress().forest.tunes).toBe(3);
    expect(game().celebrations).toHaveLength(1);
    expect(game().celebrations[0]).toMatchObject({ kind: "badge", title: "Forest Music Maker", badges: ["forest-tunes"] });
    expect(game().toasts.at(-1)).toMatchObject({ icon: "music", text: "3 / 3" });
    game().dismissCelebration();
    cheer(game().tune!.since);
    expect(game().tune).toBeNull();
    expect(end).toHaveLength(1);
  });

  it("starts where the child left off: the second tune once one is copied", () => {
    useProgressStore.setState({ progress: copyTune(createProgress(), "forest", 0) });
    game().play();
    pressAt(5);
    expect(game().tune).toMatchObject({ round: 1 });
    expect(game().tune!.notes).toHaveLength(3);
  });

  it("plays a long tune just for fun once all three are copied, and that changes nothing", () => {
    let done = createProgress();
    for (let round = 0; round < TUNE_ROUNDS; round++) done = copyTune(done, "forest", round);
    useProgressStore.setState({ progress: done });
    game().play();
    const copied = record("tune-copied");
    const end = record("tune-end");
    pressAt(5);
    expect(game().tune).toMatchObject({ round: TUNE_ROUNDS });
    expect(game().tune!.notes).toHaveLength(4);
    const now = listen();
    copy(now + 1);
    expect(copied).toEqual([{ round: TUNE_ROUNDS, count: 3, total: 3, forFun: true }]);
    expect(progress()).toBe(done);
    expect(game().toasts).toEqual([]);
    expect(game().celebrations).toEqual([]);
    cheer(now + 1);
    expect(game().tune).toBeNull();
    expect(end).toHaveLength(1);
  });

  it("plays the tune again from the start when the button is pressed during Milo's turn", () => {
    game().play();
    const start = record("tune-start");
    pressAt(10);
    const notes = game().tune!.notes;
    const now = listen();
    game().singStone(notes[0], now + 0.5);
    runtime.time = now + 1;
    game().interact();
    expect(game().tune).toMatchObject({ phase: "listen", index: 0, since: now + 1, plays: 2, notes });
    expect(start.at(-1)).toEqual({ round: 0, length: 2, again: true });
  });

  it("does not start the tune over while the box is playing it or cheering", () => {
    game().play();
    pressAt(10);
    const playing = game().tune;
    pressAt(10.5);
    expect(game().tune).toBe(playing);
    copy(listen() + 1);
    const cheering = game().tune;
    pressAt(30);
    expect(game().tune).toBe(cheering);
  });

  it("stops quietly when Milo wanders off, keeping every tune copied so far", () => {
    game().play();
    const stop = record("tune-stop");
    pressAt(10);
    const now = listen();
    copy(now + 1);
    cheer(now + 1);
    expect(game().tune?.round).toBe(1);
    game().tickTune(40, TUNE_REACH - 1);
    expect(game().tune).not.toBeNull();
    game().tickTune(41, TUNE_REACH + 1);
    expect(game().tune).toBeNull();
    expect(stop).toHaveLength(1);
    expect(progress().forest.tunes).toBe(1);
  });

  it("tells who is listening when Milo comes up to the box, but not while a tune is going", () => {
    game().play();
    const near = record("music-near");
    game().setNearMusic(true);
    game().setNearMusic(true);
    game().setNearMusic(false);
    runtime.time = 3;
    game().setNearMusic(true);
    game().interact();
    game().setNearMusic(false);
    game().setNearMusic(true);
    expect(near).toEqual([
      { world: "forest", done: false },
      { world: "forest", done: false },
    ]);
  });

  it("lets a friend speak first, and a job be done first, but comes before the balloon", () => {
    game().play();
    game().setNearMusic(true);
    game().setNearbyNpc("olive");
    game().interact();
    expect(game().dialog?.script.speaker).toBe("olive");
    expect(game().tune).toBeNull();
    // Olive asks for a game of colours: played another time.
    talkThrough();
    game().exitMinigame();
    game().setNearbyNpc(null);
    const flowers = FOREST.job.spots.map((s) => s.id);
    game().setNearbyJob(flowers[0]);
    game().interact();
    expect(progress().forest.jobs).toEqual([flowers[0]]);
    expect(game().tune).toBeNull();
    game().setNearBalloon(true);
    game().interact();
    expect(game().tune).not.toBeNull();
    expect(game().panel).toBeNull();
  });

  it("stops the tune when a friend starts talking, so the box never plays over them", () => {
    game().play();
    const stop = record("tune-stop");
    const notes = record("tune-note");
    pressAt(10);
    game().setNearbyNpc("olive");
    game().interact();
    expect(game().dialog?.script.speaker).toBe("olive");
    expect(game().tune).toBeNull();
    expect(stop).toHaveLength(1);
    game().tickTune(30, 1);
    expect(notes).toEqual([]);
  });

  it("does nothing while a card is up or the game is paused", () => {
    game().play();
    game().setNearMusic(true);
    game().openPanel("goals");
    game().interact();
    game().closePanel();
    game().pause();
    game().interact();
    expect(game().tune).toBeNull();
  });

  it("forgets the tune when Milo flies away or goes back to the menu, and plays the new world's stones there", () => {
    useSettingsStore.getState().update({ openWorlds: true });
    game().play();
    pressAt(10);
    game().travel("valley");
    expect(game().tune).toBeNull();
    expect(game().nearMusic).toBe(false);
    game().land();
    pressAt(20);
    const notes = record("tune-note");
    listen();
    expect(notes.every((n) => VALLEY.chimes.some((c) => c.id === n.id))).toBe(true);
    game().quitToMenu();
    expect(game().tune).toBeNull();
  });
});

describe("the world behind a card", () => {
  it("rests while the game is paused, and while the storybook lies over it", () => {
    expect(isWorldResting(game())).toBe(false);
    game().openPanel("storybook");
    expect(game().phase).toBe("menu");
    expect(isWorldResting(game())).toBe(true);
    game().closePanel();
    expect(isWorldResting(game())).toBe(false);
    game().play();
    expect(isWorldResting(game())).toBe(false);
    game().pause();
    expect(isWorldResting(game())).toBe(true);
  });

  it("goes on behind every card that leaves it in view", () => {
    for (const panel of ["settings", "grownups", "goals", "worlds"] as const) {
      game().openPanel(panel);
      expect(isWorldResting(game()), panel).toBe(false);
      game().closePanel();
    }
  });
});

describe("input blocking", () => {
  it("lets Milo move only while playing with nothing on top", () => {
    expect(isInputBlocked(game())).toBe(true);
    game().play();
    expect(isInputBlocked(game())).toBe(false);
    game().setNearbyNpc("bruno");
    game().interact();
    expect(isInputBlocked(game())).toBe(true);
    talkThrough();
    expect(game().minigame).not.toBeNull();
    expect(isInputBlocked(game())).toBe(true);
    game().exitMinigame();
    expect(isInputBlocked(game())).toBe(false);
    game().collectStar(starIds[0]);
    letCardUp();
    expect(isInputBlocked(game())).toBe(true);
    game().dismissCelebration();
    expect(isInputBlocked(game())).toBe(false);
    game().pause();
    expect(isInputBlocked(game())).toBe(true);
  });
});

describe("saving", () => {
  it("writes progress to LocalStorage as soon as it changes", () => {
    game().play();
    game().collectStar(starIds[0]);
    expect(saved().state.progress.forest.stars).toEqual([starIds[0]]);
    expect(saved().state.world).toBe("forest");
    expect(saved().version).toBe(2);
  });

  it("remembers which world Milo is in", () => {
    useSettingsStore.getState().update({ openWorlds: true });
    game().travel("snow");
    expect(saved().state.world).toBe("snow");
  });

  it("restores progress from LocalStorage", async () => {
    game().play();
    game().collectStar(starIds[0]);
    game().findLittleOne(ducklings[1].id);
    const stored = localStorage.getItem(PROGRESS_STORAGE_KEY)!;
    useProgressStore.setState({ progress: createProgress() });
    localStorage.setItem(PROGRESS_STORAGE_KEY, stored);
    await useProgressStore.persist.rehydrate();
    expect(progress().forest.stars).toEqual([starIds[0]]);
    expect(progress().forest.found).toEqual([ducklings[1].id]);
    expect(progress().forest.mission).toBe("active");
  });

  it("wakes up in the world the child left", async () => {
    useSettingsStore.getState().update({ openWorlds: true });
    game().travel("snow");
    game().collectStar(snowStarIds[3]);
    const stored = localStorage.getItem(PROGRESS_STORAGE_KEY)!;
    useProgressStore.setState({ progress: createProgress(), world: "forest" });
    expect(activeWorld().id).toBe("forest");
    localStorage.setItem(PROGRESS_STORAGE_KEY, stored);
    await useProgressStore.persist.rehydrate();
    expect(world()).toBe("snow");
    expect(activeWorld().id).toBe("snow");
    expect(progress().snow.stars).toEqual([snowStarIds[3]]);
  });

  it("carries a save from before Snowflake Hills over to the Rainbow Forest page", async () => {
    const old = {
      state: {
        progress: {
          stars: [starIds[0], starIds[4]],
          ducklings: [ducklings[2].id],
          rescue: "active",
          puzzles: { colors: 2, shapes: 3 },
        },
      },
      version: 1,
    };
    localStorage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify(old));
    await useProgressStore.persist.rehydrate();
    expect(progress().forest).toEqual({
      stars: [starIds[0], starIds[4]],
      found: [ducklings[2].id],
      mission: "active",
      puzzles: { colors: 2, shapes: 3 },
      treasures: [],
      jobs: [],
      tunes: 0,
    });
    expect(progress().snow).toEqual(createProgress().snow);
    expect(world()).toBe("forest");
  });

  it("loads a save from before Dino Valley: four pages kept, a fresh fifth one, and no gems yet", async () => {
    const fourWorlds = {
      state: {
        progress: {
          forest: { stars: [...starIds], found: ducklings.map((d) => d.id), mission: "complete", puzzles: { colors: 3, shapes: 3 } },
          snow: { stars: snowStarIds.slice(0, 4), found: [chicks[0].id], mission: "active", puzzles: { counting: 1, sizes: 0 } },
          beach: { stars: [], found: [], mission: "not-started", puzzles: { patterns: 0, adding: 2 } },
          meadow: { stars: [meadowStarIds[9]], found: [], mission: "not-started", puzzles: { letters: 3, sequence: 0 } },
        },
        world: "meadow",
      },
      version: 2,
    };
    localStorage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify(fourWorlds));
    await useProgressStore.persist.rehydrate();
    for (const id of ["forest", "snow", "beach", "meadow"] as const) {
      expect(progress()[id], id).toEqual({ ...fourWorlds.state.progress[id], treasures: [], jobs: [], tunes: 0 });
    }
    expect(progress().valley).toEqual(createProgress().valley);
    expect(world()).toBe("meadow");
    // And the game goes on from there: a gem can be found and saved at once.
    game().collectTreasure(gemIds[0]);
    expect(saved().state.progress.valley.treasures).toEqual([gemIds[0]]);
  });

  it("survives a corrupted save by starting fresh", async () => {
    localStorage.setItem(
      PROGRESS_STORAGE_KEY,
      '{"state":{"progress":{"forest":{"stars":"lots","mission":7},"snow":null},"world":"the moon"},"version":2}',
    );
    await useProgressStore.persist.rehydrate();
    expect(progress()).toEqual(createProgress());
    expect(world()).toBe("forest");
    localStorage.setItem(PROGRESS_STORAGE_KEY, "not json at all");
    await useProgressStore.persist.rehydrate();
    expect(progress()).toEqual(createProgress());
  });

  it("starts over: clears progress and anything in flight", () => {
    game().play();
    game().collectStar(starIds[0]);
    game().findLittleOne(ducklings[0].id);
    game().resetProgress();
    expect(progress()).toEqual(createProgress());
    expect(game().celebrations).toEqual([]);
    expect(game().toasts).toEqual([]);
    expect(saved().state.progress.forest.stars).toEqual([]);
  });

  it("starts over at Milo's house in Rainbow Forest, wherever he was", () => {
    useSettingsStore.getState().update({ openWorlds: true });
    game().setWorldReady(true);
    game().play();
    game().travel("snow");
    game().setWorldReady(true);
    game().collectStar(snowStarIds[0]);
    game().resetProgress();
    expect(world()).toBe("forest");
    expect(activeWorld().id).toBe("forest");
    expect(progress()).toEqual(createProgress());
    expect(game().worldReady).toBe(false);
    expect(runtime.player.x).toBe(FOREST.spawn.x);
    expect(runtime.player.z).toBe(FOREST.spawn.z);
  });

  it("brings the adventure back that was put aside, on the island where it was left", () => {
    useSettingsStore.getState().update({ openWorlds: true });
    game().setWorldReady(true);
    game().play();
    game().travel("snow");
    game().setWorldReady(true);
    game().collectStar(snowStarIds[0]);
    const before = progress();
    game().resetProgress();
    game().setWorldReady(true);
    game().collectStar(starIds[0]);
    game().bringAdventureBack();
    expect(progress()).toEqual(before);
    expect(world()).toBe("snow");
    expect(activeWorld().id).toBe("snow");
    expect(game().worldReady).toBe(false);
    expect(runtime.player.x).toBe(getWorld("snow").spawn.x);
    expect(game().celebrations).toEqual([]);
    expect(game().toasts).toEqual([]);
  });

  it("starts over in the same world by walking Milo back to his house", () => {
    game().setWorldReady(true);
    game().play();
    runtime.player.x = 20;
    game().resetProgress();
    expect(game().worldReady).toBe(true);
    expect(runtime.teleport).toMatchObject({ x: FOREST.spawn.x, z: FOREST.spawn.z, yaw: FOREST.spawn.yaw });
  });
});

describe("Breezy Peaks' games, played out in the world", () => {
  const PEAKS = getWorld("peaks");
  const MILO_AWAY = { x: 200, z: 200 };
  const DT = 1 / 30;

  /** Steers the sled to the side Yuki called, and Skye the way she asked, once each has asked. */
  const listening = (activity: ActivityGame): number => {
    if (activity.id === "racing") {
      const { next, calls, called, milo } = activity.state;
      if (next >= calls.length || called <= next) return 0;
      const want = (calls[next] === "left" ? -1 : 1) * 2.4;
      return Math.abs(want - milo.across) < 0.15 ? 0 : Math.sign(want - milo.across);
    }
    if (activity.id === "flying") {
      const next = upcomingSite(activity.state, FLIGHT_COURSE);
      if (!next || activity.state.calledPass < next.pass) return 0;
      const want = (isUp(activity.state.wants[next.index]) ? 1 : -1) * FLIGHT.lane;
      return Math.abs(want - activity.state.rise) < 0.2 ? 0 : Math.sign(want - activity.state.rise);
    }
    return 0;
  };
  const contrary = (activity: ActivityGame) => -listening(activity);

  /** Plays on for `seconds` of game time, or until the round is over. */
  function playOn(seconds: number, steer: (activity: ActivityGame) => number = () => 0, milo = MILO_AWAY): void {
    const end = runtime.time + seconds;
    while (runtime.time < end && game().activity?.status === "playing") {
      runtime.time += DT;
      game().tickActivity(runtime.time, { steer: steer(game().activity!.game), throttle: 0, brake: 0, milo });
    }
  }

  /** Talks to the game's friend and says yes to their game. */
  function accept(npc: NpcId): void {
    game().setNearbyNpc(npc);
    game().interact();
    talkThrough();
  }

  beforeEach(() => {
    runtime.time = 0;
    runtime.teleport = null;
    useProgressStore.setState({ progress: createProgress(), world: "peaks" });
    game().play();
  });

  it("starts Yuki's race from her invitation, out on the sled run instead of on a play mat", () => {
    const started = record("minigame-started");
    accept("yuki");
    const activity = game().activity!;
    expect(activity.id).toBe("racing");
    expect(activity.round).toBe(1);
    expect(activity.status).toBe("playing");
    expect(game().minigame).toBeNull();
    expect(started).toEqual([{ id: "racing", round: 1, instruction: MINIGAMES.racing.instruction }]);
  });

  it("starts each mountain friend's own game", () => {
    for (const [npc, id] of [
      ["skye", "flying"],
      ["gus", "climbing"],
      ["lola", "herding"],
    ] as const) {
      useGameStore.setState({ activity: null });
      accept(npc);
      expect(game().activity?.id, npc).toBe(id);
    }
  });

  it("moves the game along and announces what happens in it", () => {
    const seen = record("activity-event");
    accept("yuki");
    playOn(4);
    expect(seen.map((e) => e.event.type)).toEqual(expect.arrayContaining(["ready", "steady", "go"]));
    for (const e of seen) expect(e.game).toBe("racing");
  });

  it("stops Milo walking off while he sleds, flies or climbs, but lets him walk among the lambs", () => {
    for (const npc of ["yuki", "skye", "gus"] as const) {
      useGameStore.setState({ activity: null });
      accept(npc);
      expect(isInputBlocked(game()), npc).toBe(true);
    }
    useGameStore.setState({ activity: null });
    accept("lola");
    expect(isInputBlocked(game())).toBe(false);
  });

  it("finishes a round once the race is won: saves it, says so and moves on to the next", () => {
    const complete = record("minigame-round-complete");
    accept("yuki");
    playOn(300, listening);
    expect(game().activity!.status).toBe("round-complete");
    expect(progress().peaks.puzzles.racing).toBe(1);
    expect(complete).toEqual([{ id: "racing", round: 1, finished: false }]);
    // Once the round is over, Milo stays put until the child chooses what next.
    expect(isInputBlocked(game())).toBe(true);

    const started = record("minigame-started");
    game().nextActivity();
    expect(game().activity!.round).toBe(2);
    expect(game().activity!.status).toBe("playing");
    expect(game().activity!.game.state.round).toBe(2);
    expect(started).toEqual([{ id: "racing", round: 2, instruction: "Round 2!" }]);
  });

  it("takes E or Enter as the first choice once a round is over, after any card the round brought, never during it", () => {
    accept("yuki");
    playOn(2, listening);
    game().collectStar(PEAKS.stars[0].id);
    game().interact();
    expect(game().activity!.status).toBe("playing");
    expect(game().celebrations).toHaveLength(1);
    playOn(300, listening);
    expect(game().activity!.status).toBe("round-complete");
    // The star's card is up now: E and Enter belong to it.
    game().interact();
    expect(game().activity!.round).toBe(1);
    game().dismissCelebration();
    game().interact();
    expect(game().activity!.round).toBe(2);
    expect(game().activity!.status).toBe("playing");
    // Another go, then the way home, the same way.
    playOn(300, contrary);
    expect(game().activity!.status).toBe("again");
    game().interact();
    expect(game().activity!.status).toBe("playing");
    expect(game().activity!.round).toBe(2);
    useGameStore.setState({ activity: { ...game().activity!, status: "finished" } });
    game().interact();
    expect(game().activity).toBeNull();
  });

  it("races again, with more help and nothing lost, when too few calls were followed", () => {
    const again = record("activity-again");
    accept("yuki");
    playOn(300, contrary);
    expect(game().activity!.status).toBe("again");
    expect(progress().peaks.puzzles.racing).toBe(0);
    expect(again).toEqual([{ id: "racing", round: 1 }]);
    game().nextActivity();
    const activity = game().activity!;
    expect(activity.status).toBe("playing");
    expect(activity.round).toBe(1);
    expect(activity.game.id === "racing" && activity.game.state.tries).toBe(2);
  });

  it("finishes the whole game after the third round, awards its badge and lets Milo go", () => {
    useProgressStore.setState({
      progress: completePuzzleRound(completePuzzleRound(createProgress(), "racing", 1), "racing", 2),
      world: "peaks",
    });
    const complete = record("minigame-round-complete");
    accept("yuki");
    expect(game().activity!.round).toBe(3);
    playOn(300, listening);
    expect(game().activity!.status).toBe("finished");
    expect(complete).toEqual([{ id: "racing", round: 3, finished: true }]);
    expect(progress().peaks.puzzles.racing).toBe(PUZZLE_ROUNDS);
    expect(game().celebrations.some((c) => c.badges.includes("sled-racer"))).toBe(true);
    game().nextActivity();
    expect(game().activity).toBeNull();
  });

  it("collects the stars in the sky as Skye flies past them", () => {
    const stars = record("star-collected");
    accept("skye");
    playOn(300, listening);
    expect(game().activity!.status).toBe("round-complete");
    const sky = PEAKS.stars.filter((s) => s.id.startsWith("peaks-star-sky-")).map((s) => s.id);
    expect(sky).toHaveLength(3);
    for (const id of sky) expect(progress().peaks.stars).toContain(id);
    expect(stars.map((s) => s.id).sort()).toEqual([...sky].sort());
  });

  it("keeps a card found in the sky, and its cheer, until Skye has landed, so nothing covers the hoops or talks over her", () => {
    const heard: string[] = [];
    gameEvents.on("celebration", ({ title }) => heard.push(title));
    gameEvents.on("minigame-round-complete", () => heard.push("round over"));
    const stars = record("star-collected");
    accept("skye");
    while (stars.length === 0 && game().activity?.status === "playing") playOn(DT, listening);
    // Milo's very first star: its card waits, unseen and unheard, while the flight goes on.
    expect(game().activity!.status).toBe("playing");
    expect(game().celebrations).toHaveLength(1);
    expect(celebrationUp(game())).toBe(false);
    expect(heard).toEqual([]);

    playOn(300, listening);
    expect(game().activity!.status).toBe("round-complete");
    expect(celebrationUp(game())).toBe(true);
    // The round's cheer, then the words of the card that comes up.
    expect(heard).toEqual(["round over", "First Star"]);
    expect(game().celebrations[0].title).toBe("First Star");
    // Each card after it is cheered as it comes up.
    while (game().celebrations.length > 1) {
      const before = heard.length;
      game().dismissCelebration();
      expect(heard).toHaveLength(before + 1);
      expect(heard.at(-1)).toBe(game().celebrations[0].title);
    }
  });

  it("lets Milo walk on among the lambs when he finds a star, and shows its card once he leaves the round-up", () => {
    const heard = record("celebration");
    accept("lola");
    game().collectStar(PEAKS.stars[0].id);
    expect(game().celebrations).toHaveLength(1);
    expect(celebrationUp(game())).toBe(false);
    expect(isInputBlocked(game())).toBe(false);
    expect(heard).toEqual([]);
    game().leaveActivity();
    expect(game().activity).toBeNull();
    expect(celebrationUp(game())).toBe(true);
    expect(isInputBlocked(game())).toBe(true);
    expect(heard.map((c) => c.title)).toEqual(["First Star"]);
  });

  it("brings up a card found during a race that ends with another go, once the race is over", () => {
    const heard = record("celebration");
    accept("yuki");
    playOn(2, contrary);
    game().collectStar(PEAKS.stars[0].id);
    expect(celebrationUp(game())).toBe(false);
    playOn(300, contrary);
    expect(game().activity!.status).toBe("again");
    expect(celebrationUp(game())).toBe(true);
    expect(heard.map((c) => c.title)).toEqual(["First Star"]);
  });

  it("holds the note for a star found mid-race until Milo is set down, as notes go where the race's plate is", () => {
    accept("yuki");
    playOn(2, contrary);
    game().collectStar(PEAKS.stars[0].id);
    const note = { icon: "star", text: `1 / ${PEAKS.stars.length}` };
    expect(game().toasts).toMatchObject([note]);
    expect(notesWait(game())).toBe(true);
    // The race is over and its card has been seen, but the plate stays up over the choices: the note still waits.
    playOn(300, contrary);
    expect(game().activity!.status).toBe("again");
    game().dismissCelebration();
    expect(game().celebrations).toEqual([]);
    expect(notesWait(game())).toBe(true);
    // Set down by Yuki, Milo is back out on the mountain, and the note comes up.
    game().leaveActivity();
    expect(game().activity).toBeNull();
    expect(notesWait(game())).toBe(false);
    expect(game().toasts).toMatchObject([note]);
  });

  it("holds the note for a star found among the lambs until Milo leaves the round-up, and its card comes first", () => {
    accept("lola");
    game().collectStar(PEAKS.stars[0].id);
    // He walks on among the lambs while the note waits under the round-up's plate.
    expect(isInputBlocked(game())).toBe(false);
    expect(notesWait(game())).toBe(true);
    game().leaveActivity();
    expect(game().activity).toBeNull();
    // The card for his first star comes up first, and the note once it has been seen.
    expect(celebrationUp(game())).toBe(true);
    expect(notesWait(game())).toBe(true);
    game().dismissCelebration();
    expect(notesWait(game())).toBe(false);
    expect(game().toasts).toMatchObject([{ icon: "star", text: `1 / ${PEAKS.stars.length}` }]);
  });

  it("keeps a card found in the sky for when the child comes back from the menu, and cheers it then", () => {
    const heard = record("celebration");
    accept("skye");
    game().collectStar(PEAKS.stars[0].id);
    game().quitToMenu();
    expect(heard).toEqual([]);
    game().play();
    expect(celebrationUp(game())).toBe(true);
    expect(heard.map((c) => c.title)).toEqual(["First Star"]);
  });

  it("lets Skye fly Milo home before he leaves the sky, then sets him down by her nest", () => {
    const ended = record("activity-ended");
    accept("skye");
    playOn(12, listening);
    game().leaveActivity();
    const going = game().activity!;
    expect(going.leaving).toBe(true);
    expect(going.game.id === "flying" && going.game.state.phase).toBe("landing");
    expect(runtime.teleport).toBeNull();
    // Her glide home takes as long as the way home needs; Milo stays on her back until she lands.
    const glide = going.game.id === "flying" ? going.game.state.landing : 0;
    expect(glide).toBeGreaterThanOrEqual(FLIGHT.landing);
    playOn(glide - 0.5);
    expect(game().activity).not.toBeNull();
    expect(runtime.teleport).toBeNull();
    playOn(1.5);
    expect(game().activity).toBeNull();
    expect(ended).toEqual([{ id: "flying" }]);
    expect(runtime.teleport).toEqual(DROP_OFF.flying);
    // Flown partway, nothing is saved, and nothing is lost.
    expect(progress().peaks.puzzles.flying).toBe(0);
  });

  it("leaves the race and the climb at once, setting Milo down by the friend, and the lambs where he walks", () => {
    for (const [npc, id] of [
      ["yuki", "racing"],
      ["gus", "climbing"],
    ] as const) {
      runtime.teleport = null;
      accept(npc);
      playOn(5);
      game().leaveActivity();
      expect(game().activity, npc).toBeNull();
      expect(runtime.teleport, npc).toEqual(DROP_OFF[id]);
    }
    runtime.teleport = null;
    accept("lola");
    playOn(5);
    game().leaveActivity();
    expect(game().activity).toBeNull();
    expect(runtime.teleport).toBeNull();
  });

  it("climbs to the hold the child picks, and wobbles a wrong one", () => {
    const seen = record("activity-event");
    accept("gus");
    playOn(3);
    const climb = game().activity!.game;
    if (climb.id !== "climbing") throw new Error("not the climb");
    expect(climb.state.phase).toBe("choose");
    const row = climb.state.rows[0];
    game().pickHold((row.answer + 1) % 3);
    game().pickHold(row.answer);
    expect(seen.map((e) => e.event.type)).toEqual(expect.arrayContaining(["ask", "nope", "reach"]));
    const after = game().activity!.game;
    expect(after.id === "climbing" && after.state.phase).toBe("climbing");
  });

  it("finishes the climb with every right hold, and saves the round", () => {
    accept("gus");
    for (let i = 0; i < 4000 && game().activity?.status === "playing"; i++) {
      runtime.time += DT;
      game().tickActivity(runtime.time, { steer: 0, throttle: 0, brake: 0, milo: MILO_AWAY });
      const climb = game().activity?.game;
      if (climb?.id === "climbing" && climb.state.phase === "choose") game().pickHold(climb.state.rows[climb.state.row].answer);
    }
    expect(game().activity!.status).toBe("round-complete");
    expect(progress().peaks.puzzles.climbing).toBe(1);
  });

  it("lets the lambs see where Milo is walking", () => {
    accept("lola");
    playOn(2);
    const herd = game().activity!.game;
    if (herd.id !== "herding") throw new Error("not the round-up");
    const lamb = herd.state.lambs[0];
    playOn(0.5, () => 0, { x: lamb.x + 1.6, z: lamb.z });
    const after = game().activity!.game;
    expect(after.id === "herding" && after.state.lambs[0].mode).toBe("trot");
  });

  it("keeps the action button and the friends quiet during a game", () => {
    accept("lola");
    game().setNearbyNpc("ruby");
    game().interact();
    expect(game().dialog).toBeNull();
    expect(game().activity?.id).toBe("herding");
  });

  it("stands still while the game is paused", () => {
    accept("yuki");
    playOn(2);
    const before = game().activity!.game;
    game().pause();
    game().tickActivity(runtime.time + 5, { steer: 1, throttle: 0, brake: 0, milo: MILO_AWAY });
    expect(game().activity!.game).toBe(before);
  });

  it("sets Milo down by the game's friend when the child goes back to the menu, rather than up in the sky", () => {
    accept("skye");
    playOn(5);
    game().quitToMenu();
    expect(game().activity).toBeNull();
    expect(runtime.teleport).toEqual(DROP_OFF.flying);
    // Among the lambs he was walking about himself, so he stays where he is.
    game().play();
    runtime.teleport = null;
    accept("lola");
    game().quitToMenu();
    expect(game().activity).toBeNull();
    expect(runtime.teleport).toBeNull();
  });

  it("is left behind when going back to the menu, starting over or flying to another world", () => {
    accept("yuki");
    game().quitToMenu();
    expect(game().activity).toBeNull();
    game().play();
    accept("skye");
    game().resetProgress();
    expect(game().activity).toBeNull();
    useProgressStore.setState({ progress: createProgress(), world: "peaks" });
    useSettingsStore.setState({ openWorlds: true });
    accept("gus");
    expect(game().travel("forest")).toBe(true);
    expect(game().activity).toBeNull();
  });
});

describe("the cable car on Breezy Peaks", () => {
  const RIDE = rideDuration(CABIN_PATH);
  const stepOut = (stop: "bottom" | "top") => ({ x: CABLE_CAR[stop].x, z: CABLE_CAR[stop].z, yaw: CABLE_CAR[stop].yaw });

  /** Rides on for `seconds` of game time, or until Milo has stepped out. */
  function rideOn(seconds: number): void {
    const end = runtime.time + seconds;
    while (runtime.time < end && game().ride) {
      runtime.time += 1 / 30;
      game().tickRide(runtime.time);
    }
  }

  beforeEach(() => {
    runtime.time = 0;
    runtime.teleport = null;
    useProgressStore.setState({ progress: createProgress(), world: "peaks" });
    game().play();
  });

  it("takes Milo up the mountain from its station in the village, and lets him out at the top", () => {
    const boarded = record("cable-boarded");
    const arrived = record("cable-arrived");
    game().setNearCable("bottom");
    game().interact();
    expect(game().ride).toEqual({ from: "bottom", to: "top", start: 0 });
    expect(boarded).toEqual([{ from: "bottom", to: "top" }]);
    expect(isInputBlocked(game())).toBe(true);
    rideOn(RIDE - 0.5);
    expect(game().ride).not.toBeNull();
    expect(runtime.teleport).toBeNull();
    rideOn(1);
    expect(game().ride).toBeNull();
    expect(arrived).toEqual([{ at: "top" }]);
    expect(runtime.teleport).toEqual(stepOut("top"));
    expect(isInputBlocked(game())).toBe(false);
  });

  it("brings him back down from the top, as often as he likes", () => {
    const arrived = record("cable-arrived");
    for (let i = 0; i < 2; i++) {
      game().setNearCable("top");
      game().interact();
      expect(game().ride).toMatchObject({ from: "top", to: "bottom" });
      rideOn(RIDE + 1);
      expect(runtime.teleport).toEqual(stepOut("bottom"));
    }
    expect(arrived).toEqual([{ at: "bottom" }, { at: "bottom" }]);
  });

  it("lets a friend nearby have their say first", () => {
    game().setNearCable("bottom");
    game().setNearbyNpc("ruby");
    game().interact();
    expect(game().dialog).not.toBeNull();
    expect(game().ride).toBeNull();
  });

  it("keeps the action button quiet on the way", () => {
    game().setNearCable("bottom");
    game().interact();
    const ride = game().ride;
    game().setNearbyNpc("ruby");
    game().interact();
    expect(game().dialog).toBeNull();
    expect(game().ride).toBe(ride);
  });

  it("is not there to get into before Milo walks up to it", () => {
    game().interact();
    expect(game().ride).toBeNull();
    game().setNearCable("bottom");
    game().setNearCable(null);
    game().interact();
    expect(game().ride).toBeNull();
  });

  it("waits while the game is paused", () => {
    game().setNearCable("bottom");
    game().interact();
    game().pause();
    game().tickRide(RIDE + 10);
    expect(game().ride).not.toBeNull();
    game().resume();
    game().tickRide(RIDE + 10);
    expect(game().ride).toBeNull();
  });

  it("sets Milo down at the station he was going to when the child goes back to the menu", () => {
    game().setNearCable("bottom");
    game().interact();
    rideOn(3);
    game().quitToMenu();
    expect(game().ride).toBeNull();
    expect(runtime.teleport).toEqual(stepOut("top"));
  });

  it("is left behind when starting over or flying to another world", () => {
    game().setNearCable("bottom");
    game().interact();
    game().resetProgress();
    expect(game().ride).toBeNull();
    expect(game().nearCable).toBeNull();
    useProgressStore.setState({ progress: createProgress(), world: "peaks" });
    useSettingsStore.setState({ openWorlds: true });
    game().setNearCable("top");
    game().interact();
    expect(game().travel("forest")).toBe(true);
    expect(game().ride).toBeNull();
    expect(game().nearCable).toBeNull();
  });
});

describe("Milo's kart in Turbo Canyon", () => {
  const CANYON = getWorld("canyon");
  const STEP = 1 / 60;
  const GO: KartInput = { steer: 0, throttle: 1, brake: 0 };
  const AT_HOME = { x: KART_HOME.x + 1.5, z: KART_HOME.z };
  const FAR_AWAY = { x: KART_HOME.x, z: KART_HOME.z - 30 };

  /** Where Milo is: in his kart while he is at the wheel of it, and otherwise at `onFoot`. */
  const miloNow = (onFoot: { x: number; z: number }) => {
    const drive = game().drive;
    return drive && drive.mode !== "parked" ? { x: drive.kart.x, z: drive.kart.z } : onFoot;
  };

  /** Lets so much game time go by, frame by frame, with the pedals and the wheel held as they are. */
  function driveOn(seconds: number, input: KartInput = GO, onFoot = FAR_AWAY): void {
    const frames = Math.round(seconds / STEP);
    for (let frame = 0; frame < frames; frame++) {
      runtime.time += STEP;
      game().tickDrive(runtime.time, input, miloNow(onFoot));
    }
  }

  /** Milo walks up to his kart in its bay and hops in. */
  function hopInAtHome(): void {
    driveOn(STEP, IDLE, AT_HOME);
    game().hopKart();
    expect(game().drive!.mode).toBe("driving");
  }

  /** Talks to a friend and says yes to what they ask. */
  function accept(npc: NpcId): void {
    game().setNearbyNpc(npc);
    game().interact();
    talkThrough();
    game().setNearbyNpc(null);
  }

  beforeEach(() => {
    runtime.time = 0;
    runtime.teleport = null;
    useProgressStore.setState({ progress: createProgress(), world: "canyon" });
    game().play();
  });

  it("has no kart anywhere but in the canyon", () => {
    useProgressStore.setState({ progress: createProgress(), world: "forest" });
    expect(game().drive).toBeNull();
    driveOn(1, GO, AT_HOME);
    expect(game().drive).toBeNull();
    expect(game().nearKart).toBe(false);
    game().hopKart();
    expect(game().drive).toBeNull();
    expect(kartNow(game())).toBeNull();
    expect(atTheWheel(game())).toBe(false);
    // Nor is a sled a kart: in the mountain's games there is none to see, and no wheel to be at.
    useProgressStore.setState({ progress: createProgress(), world: "peaks" });
    game().startMinigame("racing");
    expect(game().activity?.id).toBe("racing");
    driveOn(1, GO, AT_HOME);
    expect(game().drive).toBeNull();
    expect(kartNow(game())).toBeNull();
    expect(atTheWheel(game())).toBe(false);
  });

  it("is waiting in its bay by the garage from the first moment in the canyon", () => {
    expect(game().drive).toBeNull();
    driveOn(STEP, GO);
    expect(game().drive).toEqual(waitingKart(KART_HOME, CANYON_ROADS, STEP));
    expect(game().drive!.mode).toBe("parked");
    expect(kartNow(game())).toBe(game().drive!.kart);
    expect(atTheWheel(game())).toBe(false);
  });

  it("is already waiting there behind the menu, before the game is started", () => {
    game().quitToMenu();
    driveOn(STEP, GO, AT_HOME);
    expect(game().drive).toEqual(waitingKart(KART_HOME, CANYON_ROADS, STEP));
    // Nobody is near anything until the game is on.
    expect(game().nearKart).toBe(false);
    const waiting = game().drive;
    driveOn(1, GO, AT_HOME);
    expect(game().drive).toBe(waiting);
  });

  it("stands there untouched, however long Milo is away and whatever the pedals do", () => {
    driveOn(STEP, GO);
    const waiting = game().drive;
    driveOn(5, { steer: 1, throttle: 1, brake: 0 });
    // Not so much as a new copy of it: nothing that watches the kart is woken for a kart that only stands.
    expect(game().drive).toBe(waiting);
  });

  it("knows when Milo is near enough to hop in, and when he has walked off again", () => {
    driveOn(STEP, IDLE, FAR_AWAY);
    expect(game().nearKart).toBe(false);
    driveOn(STEP, IDLE, AT_HOME);
    expect(game().nearKart).toBe(true);
    driveOn(STEP, IDLE, { x: KART_HOME.x + DRIVE.reach + 0.1, z: KART_HOME.z });
    expect(game().nearKart).toBe(false);
    driveOn(STEP, IDLE, { x: KART_HOME.x + DRIVE.reach - 0.1, z: KART_HOME.z });
    expect(game().nearKart).toBe(true);
  });

  it("lets Milo hop in when he is beside it, and says so", () => {
    const hopped = record("kart-in");
    driveOn(STEP, IDLE, AT_HOME);
    game().hopKart();
    expect(game().drive!.mode).toBe("driving");
    expect(game().drive!.time).toBe(runtime.time);
    expect(game().nearKart).toBe(false);
    expect(hopped).toHaveLength(1);
    expect(atTheWheel(game())).toBe(true);
    // He is carried in the kart from here on: he does not walk, and the controls are not taken from the child.
    expect(isInputBlocked(game())).toBe(false);
  });

  it("does not let him hop in from far away", () => {
    const hopped = record("kart-in");
    driveOn(STEP, IDLE, FAR_AWAY);
    game().hopKart();
    expect(game().drive!.mode).toBe("parked");
    expect(hopped).toEqual([]);
  });

  it("goes where the child drives it: off along the pit lane, faster and faster", () => {
    hopInAtHome();
    driveOn(1.5, GO);
    const kart = game().drive!.kart;
    // The bay points east, the way x rises.
    expect(kart.x).toBeGreaterThan(KART_HOME.x + 5);
    expect(Math.abs(kart.z - KART_HOME.z)).toBeLessThan(0.5);
    expect(kart.speed).toBeGreaterThan(10);
    expect(game().drive!.time).toBeCloseTo(runtime.time, 10);
    // Turning the wheel to the right turns the kart towards the south.
    driveOn(1, { steer: 1, throttle: 1, brake: 0 });
    expect(game().drive!.kart.z).toBeGreaterThan(kart.z + 1);
  });

  it("takes E or Enter to hop in when nothing else is near, and to hop out again", () => {
    driveOn(STEP, IDLE, AT_HOME);
    game().interact();
    expect(game().drive!.mode).toBe("driving");
    game().interact();
    expect(game().drive!.mode).toBe("parked");
  });

  it("puts a friend, a flag to raise and the balloon before the kart: E does those first", () => {
    driveOn(STEP, IDLE, AT_HOME);
    game().setNearbyNpc("juno");
    game().interact();
    expect(game().dialog?.script.speaker).toBe("juno");
    expect(game().drive!.mode).toBe("parked");
    talkThrough();
    game().setNearbyNpc(null);

    const flag = CANYON.job.spots[0].id;
    game().setNearbyJob(flag);
    game().interact();
    expect(progress().canyon.jobs).toEqual([flag]);
    expect(game().drive!.mode).toBe("parked");
    game().setNearbyJob(null);
    while (game().celebrations.length > 0) game().dismissCelebration();

    game().setNearBalloon(true);
    game().interact();
    expect(game().panel).toBe("worlds");
    expect(game().drive!.mode).toBe("parked");
    game().closePanel();
    game().setNearBalloon(false);

    game().interact();
    expect(game().drive!.mode).toBe("driving");
  });

  it("does the same from the seat: a friend is talked to, and a flag raised, without getting out", () => {
    hopInAtHome();
    const flag = CANYON.job.spots[2].id;
    game().setNearbyJob(flag);
    game().interact();
    expect(progress().canyon.jobs).toEqual([flag]);
    expect(game().drive!.mode).toBe("driving");
    while (game().celebrations.length > 0) game().dismissCelebration();
    game().setNearbyNpc("juno");
    game().interact();
    expect(game().dialog?.script.speaker).toBe("juno");
    expect(game().drive!.mode).toBe("driving");
  });

  it("gets Milo out by the music box rather than starting a tune he could not hop to from his seat", () => {
    hopInAtHome();
    game().setNearMusic(true);
    game().interact();
    expect(game().tune).toBeNull();
    expect(game().drive!.mode).toBe("parked");
    // On his feet the same button plays the box, as everywhere.
    driveOn(STEP, IDLE, FAR_AWAY);
    game().interact();
    expect(game().tune).not.toBeNull();
    expect(game().drive!.mode).toBe("parked");
  });

  describe("and the action button, which does what E does", () => {
    it("hops Milo in beside his kart and out again from the seat; away from it, it has nothing to do", () => {
      driveOn(STEP, IDLE, FAR_AWAY);
      expect(actionNow(game())).toBeNull();
      driveOn(STEP, IDLE, AT_HOME);
      expect(actionNow(game())).toBe("kart-in");
      game().interact();
      expect(game().drive!.mode).toBe("driving");
      expect(actionNow(game())).toBe("kart-out");
      game().interact();
      expect(game().drive!.mode).toBe("parked");
      // Set down beside it, he can hop straight back in.
      driveOn(STEP, IDLE, { x: runtime.teleport!.x, z: runtime.teleport!.z });
      expect(actionNow(game())).toBe("kart-in");
    });

    it("stays Hop out while a moving kart pulls up, since he is on his way out, and goes once he has walked off", () => {
      hopInAtHome();
      driveOn(1.5, GO);
      game().interact();
      expect(game().drive!.mode).toBe("stopping");
      expect(actionNow(game())).toBe("kart-out");
      // Pressed again meanwhile, it changes nothing.
      game().interact();
      expect(game().drive!.mode).toBe("stopping");
      driveOn(3, IDLE);
      expect(game().drive!.mode).toBe("parked");
      expect(actionNow(game())).toBeNull();
    });

    it("is a friend, a flag to raise or the balloon before the kart, on foot and from the seat alike", () => {
      driveOn(STEP, IDLE, AT_HOME);
      for (const seated of [false, true]) {
        if (seated) game().hopKart();
        expect(atTheWheel(game())).toBe(seated);
        game().setNearbyNpc("juno");
        expect(actionNow(game())).toBe("talk");
        game().setNearbyNpc(null);
        game().setNearbyJob(CANYON.job.spots[0].id);
        expect(actionNow(game())).toBe("job");
        game().setNearbyJob(null);
        game().setNearBalloon(true);
        expect(actionNow(game())).toBe("balloon");
        game().setNearBalloon(false);
        expect(actionNow(game())).toBe(seated ? "kart-out" : "kart-in");
      }
    });

    it("is never the music box from the seat: there it lets Milo out, and on his feet it plays the box", () => {
      hopInAtHome();
      game().setNearMusic(true);
      expect(actionNow(game())).toBe("kart-out");
      game().interact();
      expect(game().tune).toBeNull();
      expect(game().drive!.mode).toBe("parked");
      expect(actionNow(game())).toBe("music");
      game().interact();
      expect(game().tune).not.toBeNull();
    });

    it("has nothing to do while a friend talks, a card or a panel is up, in a game, paused, or in the menu", () => {
      driveOn(STEP, IDLE, AT_HOME);
      expect(actionNow(game())).toBe("kart-in");
      game().openPanel("goals");
      expect(actionNow(game())).toBeNull();
      game().closePanel();
      game().collectStar(CANYON.stars[0].id);
      letCardUp();
      expect(actionNow(game())).toBeNull();
      game().dismissCelebration();
      expect(actionNow(game())).toBe("kart-in");
      game().pause();
      expect(actionNow(game())).toBeNull();
      game().resume();
      game().hopKart();
      game().setNearbyNpc("juno");
      game().interact();
      expect(game().dialog).not.toBeNull();
      expect(actionNow(game())).toBeNull();
      talkThrough();
      game().setNearbyNpc(null);
      expect(actionNow(game())).toBe("kart-out");
      game().startMinigame("laps");
      expect(game().activity?.id).toBe("laps");
      expect(actionNow(game())).toBeNull();
      game().leaveActivity();
      game().quitToMenu();
      expect(actionNow(game())).toBeNull();
    });

    it("holds the others back in the next round of the Canyon Cup for a child who came in well behind", () => {
      driveOn(STEP, IDLE, AT_HOME);
      const homeIn = (placing: number) => {
        game().startMinigame("laps");
        const { activity } = game();
        if (activity?.game.id !== "laps") throw new Error("not the cup");
        useGameStore.setState({ activity: { ...activity, round: 1, status: "round-complete", game: { id: "laps", state: { ...activity.game.state, phase: "done", placing, took: 300 } } } });
        game().nextActivity();
        const next = game().activity;
        if (next?.game.id !== "laps") throw new Error("not the cup");
        expect(next).toMatchObject({ round: 2, status: "playing", leaving: false, game: { state: { round: 2, phase: "ready" } } });
        game().leaveActivity();
        return next.game.state.held;
      };
      expect(homeIn(60)).toBe(true);
      expect(homeIn(2)).toBe(false);
    });

    it("is the same everywhere else, where there is no kart to hop into", () => {
      useProgressStore.setState({ progress: createProgress(), world: "peaks" });
      driveOn(STEP, IDLE, AT_HOME);
      expect(game().drive).toBeNull();
      expect(actionNow(game())).toBeNull();
      // Each thing near Milo goes before the ones after it in the list, as the action decides.
      game().setNearBalloon(true);
      expect(actionNow(game())).toBe("balloon");
      game().setNearCable("bottom");
      expect(actionNow(game())).toBe("cable");
      game().setNearMusic(true);
      expect(actionNow(game())).toBe("music");
      game().setNearbyJob(getWorld("peaks").job.spots[0].id);
      expect(actionNow(game())).toBe("job");
      game().setNearbyNpc("ruby");
      expect(actionNow(game())).toBe("talk");
      game().setNearbyNpc(null);
      game().setNearbyJob(null);
      game().setNearMusic(false);
      game().setNearCable(null);
      game().setNearBalloon(false);
      expect(actionNow(game())).toBeNull();
      // Among Lola's lambs the button is the round-up's own, though Milo walks about and Lola stands by.
      game().startMinigame("herding");
      expect(game().activity?.id).toBe("herding");
      expect(isInputBlocked(game())).toBe(false);
      game().setNearbyNpc("lola");
      game().setNearBalloon(true);
      expect(actionNow(game())).toBeNull();
    });
  });

  it("sets Milo down beside a standing kart at once, and says so", () => {
    const out = record("kart-out");
    hopInAtHome();
    game().hopKart();
    const drive = game().drive!;
    expect(drive.mode).toBe("parked");
    expect(out).toHaveLength(1);
    const spot = runtime.teleport!;
    expect(spot).not.toBeNull();
    const away = Math.hypot(spot.x - drive.kart.x, spot.z - drive.kart.z);
    expect(away).toBeGreaterThan(KART.radius + 0.3);
    expect(away).toBeLessThan(DRIVE.reach);
    // On the ground there, at the height the ground has.
    expect(spot.y).toBeCloseTo(CANYON_ROADS.support(spot.x, spot.z), 10);
    expect(spot.yaw).toBe(drive.kart.yaw);
    expect(atTheWheel(game())).toBe(false);
    // And from there he can hop straight back in.
    driveOn(STEP, IDLE, { x: spot.x, z: spot.z });
    expect(game().nearKart).toBe(true);
  });

  it("hushes the music box when Milo hops in: he cannot copy its tune from his seat", () => {
    const stopped = record("tune-stop");
    driveOn(STEP, IDLE, AT_HOME);
    game().playMusicBox(runtime.time);
    expect(game().tune).not.toBeNull();
    game().hopKart();
    expect(game().drive!.mode).toBe("driving");
    expect(game().tune).toBeNull();
    expect(stopped).toHaveLength(1);
    // Hopping out again has nothing to hush.
    game().playMusicBox(runtime.time);
    game().hopKart();
    expect(game().drive!.mode).toBe("parked");
    expect(game().tune).not.toBeNull();
  });

  it("pulls a moving kart up first, however fast it was going, and only then sets him down", () => {
    const out = record("kart-out");
    hopInAtHome();
    driveOn(1.5, GO);
    expect(game().drive!.kart.speed).toBeGreaterThan(10);
    game().hopKart();
    expect(game().drive!.mode).toBe("stopping");
    expect(runtime.teleport).toBeNull();
    expect(out).toEqual([]);
    expect(atTheWheel(game())).toBe(true);
    // Asking again while it is pulling up changes nothing: he is not back at the wheel.
    driveOn(0.2, GO);
    game().hopKart();
    expect(game().drive!.mode).toBe("stopping");
    // The go pedal is held down all the while: it is no longer his to press.
    driveOn(3, GO);
    const drive = game().drive!;
    expect(drive.mode).toBe("parked");
    expect(drive.kart.speed).toBe(0);
    expect(out).toHaveLength(1);
    expect(Math.hypot(runtime.teleport!.x - drive.kart.x, runtime.teleport!.z - drive.kart.z)).toBeLessThan(DRIVE.reach);
    // Nor does asking once more when he is out and has walked away.
    game().hopKart();
    expect(game().drive!.mode).toBe("parked");
    expect(out).toHaveLength(1);
  });

  it("pulls up by itself while a friend is talking, and is the child's again afterwards", () => {
    hopInAtHome();
    driveOn(1.5, GO);
    game().setNearbyNpc("juno");
    game().interact();
    expect(game().dialog).not.toBeNull();
    driveOn(3, GO);
    expect(game().drive!.kart.speed).toBe(0);
    // He has not been put out of it: only stopped.
    expect(game().drive!.mode).toBe("driving");
    talkThrough();
    game().setNearbyNpc(null);
    driveOn(1, GO);
    expect(game().drive!.kart.speed).toBeGreaterThan(5);
  });

  it("pulls up by itself under a card and under a panel too", () => {
    hopInAtHome();
    driveOn(1.5, GO);
    game().collectStar(CANYON.stars[0].id);
    letCardUp();
    expect(celebrationUp(game())).toBe(true);
    driveOn(3, GO);
    expect(game().drive!.kart.speed).toBe(0);
    game().dismissCelebration();
    driveOn(1.5, GO);
    expect(game().drive!.kart.speed).toBeGreaterThan(10);
    game().openPanel("goals");
    driveOn(3, GO);
    expect(game().drive!.kart.speed).toBe(0);
    expect(game().drive!.mode).toBe("driving");
  });

  it("does not let him hop in or out while a friend talks, a card is up or a panel is open", () => {
    driveOn(STEP, IDLE, AT_HOME);
    game().openPanel("goals");
    game().hopKart();
    expect(game().drive!.mode).toBe("parked");
    game().closePanel();
    game().hopKart();
    expect(game().drive!.mode).toBe("driving");
    game().collectStar(CANYON.stars[0].id);
    letCardUp();
    game().hopKart();
    expect(game().drive!.mode).toBe("driving");
    game().dismissCelebration();
    game().setNearbyNpc("juno");
    game().interact();
    game().hopKart();
    expect(game().drive!.mode).toBe("driving");
  });

  it("stands still while the game is paused, and in the menu", () => {
    hopInAtHome();
    driveOn(1, GO);
    const moving = game().drive;
    game().pause();
    driveOn(1, GO);
    expect(game().drive).toBe(moving);
    game().hopKart();
    expect(game().drive).toBe(moving);
    game().resume();
    game().quitToMenu();
    driveOn(1, GO);
    // Back in the menu he is still in his kart, just where it was.
    expect(game().drive).toBe(moving);
  });

  it("tells what happens to the kart as it is driven about, for the sound of it", () => {
    const seen = record("kart-event");
    // Straight at the garage, from just outside it.
    const garage = CANYON_ROADS.obstacles.reduce((best, thing) => (thing.reach > 3 && Math.hypot(thing.x + 24, thing.z - 60) < Math.hypot(best.x + 24, best.z - 60) ? thing : best));
    const start = { x: garage.x + garage.reach + KART.radius + 1.2, z: garage.z, yaw: -Math.PI / 2 };
    useGameStore.setState({ drive: drivenKart({ ...parkedKart(start, CANYON_ROADS), speed: 6 }, 0) });
    driveOn(1, GO);
    expect(seen.length).toBeGreaterThan(0);
    expect(seen[0].type).toBe("bump");
  });

  it("is left standing where it is when the balloon lifts Milo away, and is back in its bay when he returns", () => {
    useSettingsStore.getState().update({ openWorlds: true });
    hopInAtHome();
    driveOn(2, GO);
    const where = game().drive!.kart;
    expect(game().takeOff("forest")).toBe(true);
    // The balloon rises over a kart with nobody in it, standing where it was left.
    expect(game().drive!.mode).toBe("parked");
    // Up in the basket he is not beside it, wherever the basket hangs.
    driveOn(STEP, IDLE, { x: where.x, z: where.z });
    expect(game().nearKart).toBe(false);
    expect(game().drive!.kart.speed).toBe(0);
    expect(game().drive!.kart.x).toBe(where.x);
    expect(game().drive!.kart.z).toBe(where.z);
    expect(game().drive!.kart.yaw).toBe(where.yaw);
    expect(atTheWheel(game())).toBe(false);
    expect(game().travel("forest")).toBe(true);
    expect(game().drive).toBeNull();
    expect(game().nearKart).toBe(false);
    game().land();
    driveOn(1, GO, AT_HOME);
    expect(game().drive).toBeNull();
    expect(game().travel("canyon")).toBe(true);
    driveOn(STEP, IDLE);
    expect(game().drive).toEqual(waitingKart(KART_HOME, CANYON_ROADS, runtime.time));
  });

  it("is forgotten when progress is started over", () => {
    hopInAtHome();
    driveOn(1, GO);
    game().resetProgress();
    expect(game().drive).toBeNull();
    expect(game().nearKart).toBe(false);
  });

  it("is no longer beside Milo once he is anywhere else: up in the balloon, or back at the very start", () => {
    useSettingsStore.getState().update({ openWorlds: true });
    driveOn(STEP, IDLE, AT_HOME);
    expect(game().nearKart).toBe(true);
    expect(game().takeOff("forest")).toBe(true);
    expect(game().nearKart).toBe(false);
    // It was standing in its bay, and stands there still.
    expect(game().drive).toEqual(waitingKart(KART_HOME, CANYON_ROADS, runtime.time));
    game().land();
    driveOn(STEP, IDLE, AT_HOME);
    expect(game().nearKart).toBe(true);
    game().resetProgress();
    expect(game().nearKart).toBe(false);
  });

  describe("and the canyon's games", () => {
    /** Plays a driving game on with the pedals and the wheel as they are. */
    function playOn(seconds: number, input: KartInput = GO): void {
      const end = runtime.time + seconds;
      while (runtime.time < end && game().activity?.status === "playing") {
        runtime.time += STEP;
        const kart = activityKart(game().activity!.game)!;
        game().tickActivity(runtime.time, { ...input, milo: { x: kart.x, z: kart.z } });
      }
    }

    it("starts each canyon friend's own game, out on the road", () => {
      for (const [npc, id] of [
        ["zola", "laps"],
        ["ozzie", "gates"],
        ["roxy", "jumps"],
        ["humphrey", "parcels"],
        ["daisy", "parking"],
        ["arlo", "skittles"],
      ] as const) {
        useGameStore.setState({ activity: null });
        accept(npc);
        expect(game().activity?.id, npc).toBe(id);
        expect(game().activity?.status, npc).toBe("playing");
        expect(game().minigame, npc).toBeNull();
        // Milo is in the game's kart from the start.
        expect(kartNow(game()), npc).toBe(activityKart(game().activity!.game));
        expect(atTheWheel(game()), npc).toBe(true);
        expect(isInputBlocked(game()), npc).toBe(true);
      }
    });

    it("lets a friend start their game from the seat of the kart", () => {
      hopInAtHome();
      driveOn(1, GO);
      accept("zola");
      expect(game().activity?.id).toBe("laps");
    });

    it("leaves the kart he drove about in alone while a game is on", () => {
      hopInAtHome();
      driveOn(1, GO);
      accept("ozzie");
      const before = game().drive;
      driveOn(2, GO);
      expect(game().drive).toBe(before);
      game().hopKart();
      expect(game().drive).toBe(before);
      // The kart there is to see is the game's, at the game's start, not where he left the road.
      expect(kartNow(game())).toBe(activityKart(game().activity!.game));
      expect(kartNow(game())).not.toBe(before!.kart);
    });

    it("leaves Milo at the wheel when a game is over, in the kart just where the game left it", () => {
      const ended = record("activity-ended");
      accept("ozzie");
      playOn(3, GO);
      const kart = activityKart(game().activity!.game)!;
      expect(kart.speed).toBeGreaterThan(5);
      game().leaveActivity();
      expect(game().activity).toBeNull();
      expect(ended).toEqual([{ id: "gates" }]);
      // No setting down by the friend: the kart is his to drive on.
      expect(runtime.teleport).toBeNull();
      expect(game().drive).toEqual(drivenKart(kart, runtime.time));
      expect(game().drive!.kart).toBe(kart);
      expect(atTheWheel(game())).toBe(true);
      expect(kartNow(game())).toBe(kart);
      // It drives on from there without a jolt.
      driveOn(STEP, GO);
      expect(Math.hypot(game().drive!.kart.x - kart.x, game().drive!.kart.z - kart.z)).toBeLessThan(KART.top * STEP + 1e-6);
    });

    it("does the same after the last round, when the child chooses the way back", () => {
      accept("daisy");
      const kart = activityKart(game().activity!.game)!;
      useGameStore.setState({ activity: { ...game().activity!, status: "finished" } });
      game().nextActivity();
      expect(game().activity).toBeNull();
      expect(game().drive!.mode).toBe("driving");
      expect(game().drive!.kart).toBe(kart);
      expect(runtime.teleport).toBeNull();
    });

    it("keeps him in the kart where it was when the child goes back to the menu in the middle of a game", () => {
      accept("roxy");
      playOn(1, GO);
      const kart = activityKart(game().activity!.game)!;
      game().quitToMenu();
      expect(game().phase).toBe("menu");
      expect(game().activity).toBeNull();
      expect(runtime.teleport).toBeNull();
      expect(game().drive).toEqual(drivenKart(kart, runtime.time));
    });

    it("takes a number button as the answer to Arlo's question, and nothing but one of his numbers", () => {
      accept("arlo");
      const seen = record("activity-event");
      // Nothing is asked yet: a number pressed now is nothing.
      const start = game().activity!.game;
      game().answerActivity(3);
      expect(game().activity!.game).toBe(start);
      // Two goes down the lane, and Arlo asks.
      playOn(120, GO);
      const skittles = () => {
        const activity = game().activity!.game;
        if (activity.id !== "skittles") throw new Error("not at the skittle lane");
        return activity.state;
      };
      expect(skittles().phase).toBe("ask");
      const sum = skittles().sum!;
      const before = game().activity;
      // A number that is not on any of his buttons: nothing at all happens, and nothing is woken.
      seen.length = 0;
      game().answerActivity(sum.choices.reduce((a, b) => Math.max(a, b)) + 7);
      expect(game().activity).toBe(before);
      expect(seen).toEqual([]);
      // Another of his numbers: a kind word, nothing lost, and the question stays.
      const other = sum.choices.find((choice) => choice !== sum.answer)!;
      seen.length = 0;
      game().answerActivity(other);
      expect(skittles().phase).toBe("ask");
      expect(skittles().tried).toEqual([other]);
      expect(seen.map((e) => e.event.type)).toContain("slip");
      // The right one.
      seen.length = 0;
      game().answerActivity(sum.answer);
      expect(skittles().right).toBe(1);
      expect(seen.map((e) => e.event.type)).toEqual(["right"]);
      expect(seen.every((e) => e.game === "skittles")).toBe(true);
    });

    it("takes no answer while the game is paused", () => {
      accept("arlo");
      playOn(120, GO);
      const before = game().activity!.game;
      if (before.id !== "skittles") throw new Error("not at the skittle lane");
      game().pause();
      game().answerActivity(before.state.sum!.answer);
      expect(game().activity!.game).toBe(before);
    });
  });
});

describe("Milo's digger in Builder's Town", () => {
  const STEP = 1 / 60;
  const GO: KartInput = { steer: 0, throttle: 1, brake: 0 };
  // The bay points north, so Milo comes up beside the digger's cab from the east, where the main street is.
  const AT_BAY = { x: DIGGER_HOME.x + 1.5, z: DIGGER_HOME.z };
  const FAR_AWAY = { x: DIGGER_HOME.x + 30, z: DIGGER_HOME.z };

  /** Where Milo is: in the digger while he is at its wheel, and otherwise at `onFoot`. */
  const miloNow = (onFoot: { x: number; z: number }) => {
    const drive = game().drive;
    return drive && drive.mode !== "parked" ? { x: drive.kart.x, z: drive.kart.z } : onFoot;
  };

  /** Lets so much game time go by, frame by frame, with the pedals and the wheel held as they are. */
  function driveOn(seconds: number, input: KartInput = GO, onFoot = FAR_AWAY): void {
    const frames = Math.round(seconds / STEP);
    for (let frame = 0; frame < frames; frame++) {
      runtime.time += STEP;
      game().tickDrive(runtime.time, input, miloNow(onFoot));
    }
  }

  beforeEach(() => {
    runtime.time = 0;
    runtime.teleport = null;
    useProgressStore.setState({ progress: createProgress(), world: "town" });
    game().play();
  });

  it("hops into the digger in Builder's Town and drives it at the digger's gear", () => {
    driveOn(STEP, IDLE, AT_BAY);
    // Waiting in its bay from the first moment in the town, with Milo beside it.
    expect(game().drive).toEqual(waitingKart(DIGGER_HOME, TOWN_ROADS, STEP));
    expect(game().nearKart).toBe(true);
    game().hopKart();
    expect(game().drive!.mode).toBe("driving");
    let fastest = 0;
    for (let second = 0; second < 1.5; second += STEP) {
      driveOn(STEP, GO);
      fastest = Math.max(fastest, game().drive!.kart.speed);
    }
    const digger = game().drive!.kart;
    // Out of the bay to the north, the way z falls, at a steady machine's pace.
    expect(digger.z).toBeLessThan(DIGGER_HOME.z - 5);
    expect(Math.abs(digger.x - DIGGER_HOME.x)).toBeLessThan(0.5);
    expect(fastest).toBeLessThanOrEqual(DIGGER.gear * KART.top + 0.01);
    expect(fastest).toBeGreaterThan(0.9 * DIGGER.gear * KART.top);
  });

  it("puts the bucket down beside a kit that sits right before the digger, wherever it ran to", () => {
    const before = { x: DIGGER_HOME.x + 2 * Math.sin(DIGGER_HOME.yaw), z: DIGGER_HOME.z + 2 * Math.cos(DIGGER_HOME.yaw) };
    const scoop = { ...IDLE, scoop: true };
    driveOn(STEP, IDLE, AT_BAY);
    game().hopKart();
    driveOn(STEP, scoop);
    // Straight ahead while nobody is there.
    expect(game().drive!.scoop!.slew).toBe(0);
    driveOn(6, IDLE);
    expect(game().drive!.scoop).toBeUndefined();
    runtime.littleOnes = [{ id: "kit", ...before, y: 0 }];
    driveOn(STEP, scoop);
    runtime.littleOnes = [];
    expect(Math.abs(game().drive!.scoop!.slew)).toBeGreaterThan(0.3);
  });

  it("hands the kart back in the canyon exactly as before, at the kart's own pace", () => {
    useProgressStore.setState({ progress: createProgress(), world: "canyon" });
    driveOn(STEP, IDLE, { x: KART_HOME.x + 1.5, z: KART_HOME.z });
    expect(game().drive).toEqual(waitingKart(KART_HOME, CANYON_ROADS, runtime.time));
    game().hopKart();
    driveOn(1.5, GO);
    expect(game().drive!.kart.speed).toBeGreaterThan(DIGGER.gear * KART.top + 1);
  });

  it("sets Milo down on the dry bank when he hops out at the pond's edge, and leaves the digger standing there in the town's water", () => {
    useSettingsStore.getState().update({ openWorlds: true });
    // Milo at the wheel on the top of the pond's west bank, pointing at its middle.
    const start = { x: POND.x - (POND.radius + POND.shore + 0.5), z: POND.z, yaw: Math.PI / 2 };
    useGameStore.setState({ drive: hopIn(waitingKart(start, TOWN_ROADS, runtime.time), runtime.time).state });
    // Down the bank, into the shallows, and up against the deep water; not on until its nose comes round.
    for (let frame = 0; frame < 6 / STEP && !game().drive!.kart.touching; frame++) driveOn(STEP, GO);
    expect(game().drive!.kart.x).toBeGreaterThan(start.x + POND.shore);
    // Let go of the pedal, and once the digger stands still Milo is out of it at once.
    driveOn(1, IDLE);
    expect(game().drive!.kart.speed).toBe(0);
    game().hopKart();
    expect(game().drive!.mode).toBe("parked");
    const spot = runtime.teleport!;
    expect(spot).not.toBeNull();
    expect(TOWN_ROADS.surface(spot.x, spot.z)).not.toBe("water");
    expect(spot.y).toBeCloseTo(TOWN_ROADS.support(spot.x, spot.z), 10);
    // Flying off from there, the digger is left where it stands, its wheels in the pond.
    expect(game().takeOff("forest")).toBe(true);
    const left = game().drive!.kart;
    expect(left.y).toBeCloseTo(TOWN_ROADS.support(left.x, left.z), 6);
    expect(left.y).toBeLessThan(0);
  });

  it("leaves the digger standing where it stopped when Milo flies away, and in its bay when he comes back", () => {
    useSettingsStore.getState().update({ openWorlds: true });
    driveOn(STEP, IDLE, AT_BAY);
    game().hopKart();
    driveOn(1, GO);
    const where = game().drive!.kart;
    expect(game().takeOff("forest")).toBe(true);
    // The balloon rises over a digger with nobody in it, standing where it was left.
    expect(game().drive!.mode).toBe("parked");
    driveOn(STEP, IDLE, { x: where.x, z: where.z });
    expect(game().nearKart).toBe(false);
    expect(game().drive!.kart.speed).toBe(0);
    expect(game().drive!.kart.x).toBe(where.x);
    expect(game().drive!.kart.z).toBe(where.z);
    expect(game().drive!.kart.yaw).toBe(where.yaw);
    expect(atTheWheel(game())).toBe(false);
    expect(game().travel("forest")).toBe(true);
    expect(game().drive).toBeNull();
    game().land();
    driveOn(1, GO, AT_BAY);
    expect(game().drive).toBeNull();
    expect(game().travel("town")).toBe(true);
    driveOn(STEP, IDLE);
    expect(game().drive).toEqual(waitingKart(DIGGER_HOME, TOWN_ROADS, runtime.time));
  });
});

describe("the town's building games, played from the store", () => {
  const STEP = 1 / 60;
  const GO: KartInput = { steer: 0, throttle: 1, brake: 0 };

  /** A friend asks Milo to play their game, and the child says yes. */
  function invited(id: BuildingGameId): void {
    useGameStore.setState({
      dialog: {
        script: { speaker: MINIGAMES[id].host, lines: ["Shall we play?"], action: { type: "start-puzzle", puzzle: id }, actionLabel: "Let's play!" },
        index: 0,
      },
    });
    talkThrough();
  }

  /** Plays the game on, frame by frame, with the pedals and the wheel as they are; `each` comes after every frame. */
  function playOn(seconds: number, input: KartInput = IDLE, each: () => void = () => {}): void {
    const end = runtime.time + seconds;
    while (runtime.time < end && game().activity?.status === "playing") {
      runtime.time += STEP;
      const kart = activityKart(game().activity!.game);
      game().tickActivity(runtime.time, { ...input, milo: kart ? { x: kart.x, z: kart.z } : { x: 0, z: 0 } });
      each();
    }
  }

  /** At Mabel's scale: Up while her load is the heavier, Down while the truck is, whenever the beam is still. */
  function balance(): void {
    const now = game().activity?.game;
    if (now?.id !== "weighing" || now.state.phase !== "load" || now.state.played < now.state.busy) return;
    if (now.state.bricks !== now.state.weight) game().pressActivity(now.state.bricks < now.state.weight ? "up" : "down");
  }

  beforeEach(() => {
    runtime.time = 0;
    runtime.teleport = null;
    useProgressStore.setState({ progress: createProgress(), world: "town" });
    game().play();
  });

  it("starts a town game from its friend's invitation and plays it to its round's end", () => {
    const started = record("minigame-started");
    const rounds = record("minigame-round-complete");
    const seen = record("activity-event");
    invited("weighing");
    expect(game().dialog).toBeNull();
    expect(game().activity).toMatchObject({ id: "weighing", round: 1, status: "playing" });
    expect(started).toEqual([{ id: "weighing", round: 1, instruction: MINIGAMES.weighing.instruction }]);
    // Milo stands at the scale's buttons: there is no wheel to be at.
    expect(kartNow(game())).toBeNull();
    expect(atTheWheel(game())).toBe(false);
    expect(isInputBlocked(game())).toBe(true);
    playOn(240, IDLE, balance);
    expect(game().activity?.status).toBe("round-complete");
    expect(rounds).toEqual([{ id: "weighing", round: 1, finished: false }]);
    expect(progress().town.puzzles.weighing).toBe(1);
    expect(seen.every((e) => e.game === "weighing")).toBe(true);
    expect(seen.filter((e) => e.event.type === "balanced")).toHaveLength(WEIGHING.loads);
  });

  it("starts a town game again from the beginning of the same round after leaving", () => {
    useProgressStore.setState({ progress: completePuzzleRound(createProgress(), "weighing", 1), world: "town" });
    invited("weighing");
    expect(game().activity).toMatchObject({ id: "weighing", round: 2 });
    // Two bricks into the truck, and the child goes off to play something else.
    for (let brick = 0; brick < 2; brick++) {
      playOn(1);
      game().pressActivity("up");
    }
    playOn(1);
    const halfway = game().activity!.game;
    if (halfway.id !== "weighing") throw new Error("not at the scale");
    expect(halfway.state.bricks).toBe(2);
    const ended = record("activity-ended");
    game().leaveActivity();
    expect(game().activity).toBeNull();
    expect(ended).toEqual([{ id: "weighing" }]);
    // Set down in front of Mabel, with the rounds he had finished kept.
    expect(runtime.teleport).toEqual(DROP_OFF.weighing);
    expect(progress().town.puzzles.weighing).toBe(1);
    // Asked again, it is the same round, from its very beginning.
    invited("weighing");
    const again = game().activity!;
    expect(again).toMatchObject({ id: "weighing", round: 2, status: "playing", leaving: false });
    if (again.game.id !== "weighing") throw new Error("not at the scale");
    expect(again.game.state).toMatchObject({ phase: "load", round: 2, bricks: 0, presses: 0, right: 0 });
  });

  it("keeps Milo at the wheel of the digger after Digger Dig", () => {
    invited("digging");
    // He is in the game's digger from the start, at the quarry.
    const start = activityKart(game().activity!.game)!;
    expect(kartNow(game())).toBe(start);
    expect(atTheWheel(game())).toBe(true);
    expect(Math.hypot(start.x - TOWN_DIG.start.x, start.z - TOWN_DIG.start.z)).toBeLessThan(0.001);
    playOn(1.5, GO);
    const kart = activityKart(game().activity!.game)!;
    expect(Math.hypot(kart.x - start.x, kart.z - start.z)).toBeGreaterThan(1);
    game().leaveActivity();
    expect(game().activity).toBeNull();
    // No setting down by Digby: the digger is his to drive on, just where it stopped.
    expect(runtime.teleport).toBeNull();
    expect(game().drive).toEqual(drivenKart(kart, runtime.time));
    expect(game().drive!.kart).toBe(kart);
    expect(atTheWheel(game())).toBe(true);
    // Asked again, the game's digger is back at the quarry's start, its bucket empty and no truck filled.
    invited("digging");
    const again = game().activity!.game;
    if (again.id !== "digging") throw new Error("not at the quarry");
    expect(Math.hypot(again.state.kart.x - TOWN_DIG.start.x, again.state.kart.z - TOWN_DIG.start.z)).toBeLessThan(0.001);
    expect(again.state).toMatchObject({ bucket: "empty", right: 0, nudges: 0 });
    // And so at the end of Bridge Builder's last round, when the child chooses the way back.
    useGameStore.setState({ activity: null });
    invited("bridging");
    const onRoad = activityKart(game().activity!.game)!;
    useGameStore.setState({ activity: { ...game().activity!, status: "finished" } });
    game().nextActivity();
    expect(game().activity).toBeNull();
    expect(game().drive!.mode).toBe("driving");
    expect(game().drive!.kart).toBe(onRoad);
    expect(runtime.teleport).toBeNull();
  });

  it("tells of the crane's nudge though nothing moves, and takes no press while the game is paused", () => {
    invited("stacking");
    const seen = record("activity-event");
    const session = game().activity!;
    if (session.game.id !== "stacking") throw new Error("not at the crane");
    const crane = session.game.state;
    // The hook over the first tower, holding nothing: there is nothing there to lift.
    const overTower: ActivityGame = { id: "stacking", state: { ...crane, hook: { ...crane.hook, stop: crane.yard.length } } };
    useGameStore.setState({ activity: { ...session, game: overTower } });
    game().pressActivity("down");
    expect(game().activity!.game).toBe(overTower);
    expect(seen).toEqual([{ game: "stacking", event: { type: "nudge", why: "empty" } }]);
    // A press the crane has no lever for is nothing, and wakes nobody.
    seen.length = 0;
    game().pressActivity("scoop");
    expect(game().activity!.game).toBe(overTower);
    expect(seen).toEqual([]);
    // Paused, the levers do nothing at all.
    game().pause();
    game().pressActivity("left");
    game().pressActivity("down");
    expect(game().activity!.game).toBe(overTower);
    expect(seen).toEqual([]);
  });

  it("turns the pipe a child taps at Pipe Tunnels, and none while the game is paused", () => {
    invited("piping");
    const seen = record("activity-event");
    const before = game().activity!.game;
    if (before.id !== "piping") throw new Error("not at the pipes");
    const cell = before.state.board.tiles.findIndex((tile) => tile.kind !== "blank");
    const theirs = tapPipes(before.state, cell);
    expect(theirs.events.length).toBeGreaterThan(0);
    game().pause();
    game().tapActivity(cell);
    expect(game().activity!.game).toBe(before);
    expect(seen).toEqual([]);
    game().resume();
    game().tapActivity(cell);
    expect(game().activity!.game).toEqual({ id: "piping", state: theirs.state });
    expect(seen).toEqual(theirs.events.map((event) => ({ game: "piping", event })));
  });
});

describe("a vehicle left standing somewhere while a game is on", () => {
  const PLACES = WORLD_IDS.filter((world) => vehicleIn(world) !== null);

  it("is out of sight in every game Milo plays standing up, so that it hides nothing of the game, and is just where it was left when the game is over", () => {
    let standing = 0;
    for (const world of PLACES) {
      const vehicle = vehicleIn(world)!;
      for (const id of getWorld(world).puzzles) {
        if (!isActionGame(id)) continue;
        runtime.time = 0;
        useGameStore.setState({ activity: null, dialog: null, celebrations: [], drive: null });
        useProgressStore.setState({ progress: createProgress(), world });
        game().play();
        useGameStore.setState({ drive: waitingVehicle(vehicle, 0) });
        const left = game().drive!;
        expect(kartNow(game()), `${id}: before`).toBe(left.kart);
        invitedTo(id);
        const own = activityKart(game().activity!.game);
        expect(kartNow(game()), `${id}: during`).toEqual(own);
        if (own) continue;
        standing++;
        game().leaveActivity();
        expect(game().activity, id).toBeNull();
        expect(game().drive, `${id}: after`).toBe(left);
        expect(kartNow(game()), `${id}: after`).toBe(left.kart);
      }
    }
    // Four machines in the town, four games by the line at the railway, four on the quay, five about the city, four at the castle, five round the lake at the fair and two at the airfield.
    expect(standing).toBe(28);
  });
});

describe("the steam engine at Whistle Junction, driven from the store", () => {
  const FRAME = 1 / 30;
  const HOME = vehicleIn("railway")!.home;

  function driveOn(seconds: number, input: EngineInput, onFoot = { x: 0, z: 60 }): void {
    for (let frame = 0; frame < Math.round(seconds / FRAME); frame++) {
      runtime.time += FRAME;
      const kart = game().drive?.kart;
      game().tickDrive(runtime.time, input, atTheWheel(game()) && kart ? kart : onFoot);
    }
  }
  const go: EngineInput = { steer: 0, throttle: 1, brake: 0 };
  const idle: EngineInput = { steer: 0, throttle: 0, brake: 0 };

  beforeEach(() => {
    runtime.time = 0;
    runtime.teleport = null;
    useSettingsStore.getState().update({ openWorlds: true });
    useProgressStore.setState({ progress: createProgress(), world: "railway" });
    game().play();
  });

  it("waits at the station, takes Milo in, whistles, and goes where the rails go", () => {
    driveOn(FRAME, idle, { x: HOME.x, z: HOME.z - 2 });
    expect(game().nearKart).toBe(true);
    expect(actionNow(game())).toBe("kart-in");
    const heard: string[] = [];
    const off = gameEvents.on("engine-event", (event) => heard.push(event.type));
    game().hopKart();
    driveOn(4, { ...go, whistle: true });
    off();
    expect(heard[0]).toBe("whistle");
    expect(game().drive!.kart.x).toBeGreaterThan(HOME.x + 10);
    expect(game().drive!.kart.z).toBeCloseTo(38, 1);
    expect(actionNow(game())).toBe("kart-out");
    game().hopKart();
    driveOn(5, idle);
    expect(game().drive!.mode).toBe("parked");
    expect(runtime.teleport).not.toBeNull();
  });

  it("stays standing on its rail when Milo flies away, and is home again when he comes back", () => {
    driveOn(FRAME, idle, { x: HOME.x, z: HOME.z - 2 });
    game().hopKart();
    driveOn(3, go);
    const { edge, along } = game().drive!.engine!;
    expect(game().takeOff("forest")).toBe(true);
    expect(game().drive).toMatchObject({ mode: "parked", engine: { edge, along, speed: 0 }, kart: { speed: 0 } });
    game().travel("forest");
    expect(game().drive).toBeNull();
    game().land();
    game().travel("railway");
    driveOn(FRAME, idle);
    expect(game().drive!.kart.x).toBeCloseTo(HOME.x, 5);
  });

  it("leaves Milo in the engine, just where it stands on the rails, when he leaves a game or goes to the menu", () => {
    for (const leave of [() => game().leaveActivity(), () => game().quitToMenu()]) {
      game().play();
      game().startMinigame("stopping");
      for (let i = 0; i < 90; i++) {
        runtime.time += FRAME;
        game().tickActivity(runtime.time, { ...go, milo: { x: 0, z: 0 } });
      }
      const played = game().activity!.game;
      if (played.id !== "stopping") throw new Error("not Clyde's game");
      expect(played.state.engine.along).not.toBe(HOME.x);
      leave();
      expect(game().activity).toBeNull();
      expect(game().drive).toMatchObject({ mode: "driving", engine: { edge: played.state.engine.edge, along: played.state.engine.along } });
      // And it drives on from there.
      game().play();
      driveOn(2, go);
      expect(game().drive!.engine!.along).not.toBe(played.state.engine.along);
    }
  });
});

describe("Buttercup at Skylark Airfield, flown from the store", () => {
  const FRAME = 1 / 30;
  const HOME = vehicleIn("airfield")!.home;
  const AWAY = { x: 0, y: 1.6, z: 66 };
  const idle: PlaneInput = { steer: 0, throttle: 0, brake: 0 };
  const go: PlaneInput = { ...idle, throttle: 1 };
  const beside = { x: HOME.x + 2, y: 1.6, z: HOME.z };

  /** Moves the store on, with Milo in her seat while he has it and otherwise where he is said to be. */
  function flyOn(seconds: number, input: PlaneInput, onFoot: { x: number; y: number; z: number } = AWAY): void {
    for (let frame = 0; frame < Math.round(seconds / FRAME); frame++) {
      runtime.time += FRAME;
      const kart = game().drive?.kart;
      game().tickDrive(runtime.time, input, atTheWheel(game()) && kart ? { x: kart.x, y: kart.y + 1, z: kart.z } : onFoot);
    }
  }
  /** Milo up in the air in her. */
  function takesOff(): void {
    flyOn(FRAME, idle, beside);
    game().hopKart();
    flyOn(6, go);
    expect(game().drive!.kart.airborne).toBe(true);
  }

  beforeEach(() => {
    runtime.time = 0;
    runtime.teleport = null;
    useSettingsStore.getState().update({ openWorlds: true });
    useProgressStore.setState({ progress: createProgress(), world: "airfield" });
    game().play();
  });

  it("waits in her bay on the apron, takes Milo in from beside her, and flies when a child holds Go", () => {
    flyOn(FRAME, idle);
    expect(game().drive!.kart).toMatchObject({ x: HOME.x, z: HOME.z, speed: 0 });
    expect(game().nearKart).toBe(false);
    flyOn(FRAME, idle, beside);
    expect(actionNow(game())).toBe("kart-in");
    const heard: string[] = [];
    const off = [gameEvents.on("plane-event", (event) => heard.push(event.type)), gameEvents.on("kart-in", () => heard.push("in"))];
    game().hopKart();
    expect(atTheWheel(game())).toBe(true);
    flyOn(6, go);
    for (const stop of off) stop();
    expect(heard).toEqual(["in", "takeoff"]);
    expect(game().drive!.kart.y).toBeGreaterThan(8);
    expect(actionNow(game())).toBe("kart-out");
  });

  it("takes him in from a good step short of her, wherever he stops: off either wing tip, before her nose or behind her tail", () => {
    for (const [x, z] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      flyOn(FRAME, idle);
      expect(game().nearKart).toBe(false);
      flyOn(FRAME, idle, { x: HOME.x + x * (PLANE.wing + 1.5), y: 1.6, z: HOME.z + z * (PLANE.wing + 1.5) });
      expect(actionNow(game())).toBe("kart-in");
      flyOn(FRAME, idle, { x: HOME.x + x * (PLANE.wing + 2.5), y: 1.6, z: HOME.z + z * (PLANE.wing + 2.5) });
      expect(game().nearKart).toBe(false);
    }
  });

  it("does not take him in from high over her", () => {
    flyOn(FRAME, idle, { ...beside, y: 14 });
    expect(game().nearKart).toBe(false);
    expect(actionNow(game())).toBeNull();
  });

  it("sends him off with a push when he jumps out in the air, and flies home, where he can get in again", () => {
    takesOff();
    const { x, y, z, yaw, speed } = game().drive!.kart;
    const heard: string[] = [];
    const off = [gameEvents.on("plane-jump", () => heard.push("jump")), gameEvents.on("kart-out", () => heard.push("out"))];
    game().hopKart();
    for (const stop of off) stop();
    expect(heard).toEqual(["jump"]);
    expect(runtime.teleport).toMatchObject({ x, z, yaw });
    expect(runtime.teleport!.y).toBeGreaterThan(y);
    expect(runtime.teleport!.push!.vy).toBeGreaterThan(4);
    expect(Math.hypot(runtime.teleport!.push!.vx, runtime.teleport!.push!.vz)).toBeCloseTo(speed / 2, 6);
    expect(atTheWheel(game())).toBe(false);
    expect(actionNow(game())).toBeNull();
    // She flies on without him, also while he looks at his goals, and is there for him when she stands: near where he is by then.
    const landed = { x: -34, y: getWorld("airfield").supportHeight(-34, 60), z: 60 };
    expect(Math.hypot(landed.x - x, landed.z - z)).toBeGreaterThan(60);
    flyOn(2, idle, landed);
    const on = game().drive!.kart;
    expect(on.airborne).toBe(true);
    useGameStore.setState({ panel: "goals" });
    expect(isInputBlocked(game())).toBe(true);
    flyOn(28, idle, landed);
    expect(game().drive!.kart).toMatchObject({ airborne: false, speed: 0 });
    expect(Math.hypot(game().drive!.kart.x - landed.x, game().drive!.kart.z - landed.z)).toBeLessThan(20);
    useGameStore.setState({ panel: null });
    const { kart } = game().drive!;
    flyOn(FRAME, idle, { x: kart.x + 2, y: kart.y, z: kart.z });
    expect(actionNow(game())).toBe("kart-in");
  });

  it("offers him the way out, and no talk, when she flies past a friend: he talks to them once she has come down", () => {
    takesOff();
    game().setNearbyNpc("stefan");
    expect(actionNow(game())).toBe("kart-out");
    game().interact();
    expect(game().dialog).toBeNull();
    // Out he went, as at any other place in the air; and hanging under his parachute he may greet whoever he comes by.
    expect(atTheWheel(game())).toBe(false);
    expect(actionNow(game())).toBe("talk");
    // Rolling past somebody on the ground is another thing.
    useGameStore.setState({ drive: null, nearKart: false });
    flyOn(FRAME, idle, beside);
    game().hopKart();
    flyOn(0.5, go);
    expect(game().drive!.kart.airborne).toBe(false);
    game().setNearbyNpc("stefan");
    expect(actionNow(game())).toBe("talk");
    game().setNearbyNpc(null);
  });

  it("is in one of her bays when he takes a balloon or starts a game while she is still in the air without him", () => {
    const bays = getWorld("airfield").groundHeight(HOME.x, HOME.z);
    for (const away of [() => expect(game().takeOff("forest")).toBe(true), () => game().startMinigame("counting")]) {
      runtime.time = 0;
      useGameStore.setState({ activity: null, minigame: null, flight: null, drive: null, nearKart: false });
      takesOff();
      game().hopKart();
      flyOn(1, idle, AWAY);
      expect(game().drive!.alone).toBeDefined();
      away();
      expect(game().drive).toMatchObject({ mode: "parked", kart: { airborne: false, speed: 0 } });
      expect(game().drive!.alone).toBeUndefined();
      expect(game().drive!.kart.y).toBeCloseTo(bays, 1);
    }
  });

  it("stays where she stands when a game starts beside her", () => {
    flyOn(FRAME, idle, beside);
    const before = game().drive;
    game().startMinigame("counting");
    expect(game().drive).toBe(before);
  });

  it("waits in the air with Milo in her while the game is paused or the menu is open", () => {
    takesOff();
    const { x, y, z } = game().drive!.kart;
    game().pause();
    flyOn(3, idle);
    expect(game().drive!.kart).toMatchObject({ x, y, z });
    game().quitToMenu();
    flyOn(3, idle);
    expect(game().drive!.kart).toMatchObject({ x, y, z });
    game().play();
    flyOn(1, idle);
    expect(game().drive!.kart.airborne).toBe(true);
    expect(Math.hypot(game().drive!.kart.x - x, game().drive!.kart.z - z)).toBeGreaterThan(5);
  });

  describe("and the airfield's games", () => {
    const place = (kart: { x: number; y: number; z: number } | null) => ({ x: kart!.x, y: kart!.y, z: kart!.z });
    const far = (a: { x: number; y: number; z: number }, b: { x: number; y: number; z: number }) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
    /** Plays the game that is on for so long, or until its round is over. */
    function plays(seconds: number, look?: () => void): void {
      for (let frame = 0; frame < Math.round(seconds / FRAME) && game().activity?.status === "playing"; frame++) {
        runtime.time += FRAME;
        const move = airfieldMove(game().activity!.game);
        game().tickActivity(runtime.time, { ...idle, milo: AWAY, ...(move && "hands" in move ? move.hands : {}) });
        look?.();
        if (move && "tap" in move) game().tapActivity(move.tap);
      }
    }
    const waits = (seconds: number) => {
      for (let frame = 0; frame < Math.round(seconds / FRAME); frame++) {
        runtime.time += FRAME;
        game().tickActivity(runtime.time, { ...idle, milo: AWAY });
      }
    };

    it("are kept the moment they are won, all three rounds of each, however the child leaves", () => {
      for (const id of AIRFIELD_GAMES) {
        for (const round of [1, 2, 3]) {
          useGameStore.setState({ celebrations: [] });
          invitedTo(id);
          expect(game().activity).toMatchObject({ id, round });
          let won = false;
          plays(id === "zooming" ? 400 : 120, () => {
            const { game: now } = game().activity!;
            const kept = puzzleRounds(progress(), id) >= round;
            if (roundWon(now) !== kept) throw new Error(`${id} ${round}: ${kept ? "kept too early" : "not kept yet"}`);
            won ||= kept;
          });
          expect(won, `${id} ${round}`).toBe(true);
          expect(game().activity!.status, `${id} ${round}`).toBe(round === 3 ? "finished" : "round-complete");
          game().leaveActivity();
          expect(game().activity).toBeNull();
        }
      }
    }, 60_000);

    it("keep a round that is won by the very last tap, also for a child who leaves before the next picture", () => {
      for (const leave of [() => game().leaveActivity(), () => (game().quitToMenu(), game().play())]) {
        useProgressStore.setState({ progress: createProgress(), world: "airfield" });
        invitedTo("balancing");
        while (!roundWon(game().activity!.game)) {
          runtime.time += FRAME;
          game().tickActivity(runtime.time, { ...idle, milo: AWAY });
          const move = airfieldMove(game().activity!.game);
          if (move && "tap" in move) game().tapActivity(move.tap);
        }
        leave();
        expect(puzzleRounds(progress(), "balancing")).toBe(1);
        useGameStore.setState({ celebrations: [] });
      }
    });

    it("leave Milo in the air after the Ring Race, or when he leaves it, and she flies on from there", () => {
      for (const leave of [() => game().leaveActivity(), () => (game().quitToMenu(), game().play())]) {
        useGameStore.setState({ drive: null });
        flyOn(FRAME, idle);
        invitedTo("zooming");
        plays(9);
        const { game: race } = game().activity!;
        const at = place(kartNow(game()));
        expect(at.y).toBeGreaterThan(5);
        runtime.teleport = null;
        leave();
        expect(game().activity).toBeNull();
        expect(runtime.teleport).toBeNull();
        expect(atTheWheel(game())).toBe(true);
        expect(game().drive!.kart).toEqual(activityKart(race));
        flyOn(1, idle);
        const on = place(game().drive!.kart);
        expect(far(on, at)).toBeGreaterThan(8);
        expect(far(on, at)).toBeLessThan(26);
        expect(on.y).toBeGreaterThan(5);
      }
    });

    it("bring him back to his friend from the other flights, and Buttercup is where he had left her", () => {
      for (const id of ["drawing", "posting", "spotting"] as const) {
        for (const leave of [() => game().leaveActivity(), () => (game().quitToMenu(), game().play())]) {
          useGameStore.setState({ drive: null });
          flyOn(FRAME, idle, beside);
          const left = game().drive!;
          invitedTo(id);
          plays(5);
          // In the game he sits in her, high up, and she is nowhere else.
          expect(atTheWheel(game())).toBe(true);
          expect(kartNow(game())!.y).toBeGreaterThan(6);
          runtime.teleport = null;
          leave();
          expect(runtime.teleport).toMatchObject(DROP_OFF[id]!);
          expect(game().drive, id).toBe(left);
          expect(kartNow(game())).toBe(left.kart);
          expect(atTheWheel(game())).toBe(false);
        }
      }
    });

    it("go on flying behind the card that tells how a round came out, but not while the game is paused, and end where she is by then", () => {
      invitedTo("zooming");
      plays(400);
      expect(game().activity!.status).toBe("round-complete");
      const heard = record("activity-event");
      const before = place(kartNow(game()));
      waits(3);
      const on = place(kartNow(game()));
      expect(far(on, before)).toBeGreaterThan(20);
      expect(game().activity!.status).toBe("round-complete");
      expect(heard).toEqual([]);
      game().pause();
      waits(3);
      expect(place(kartNow(game()))).toEqual(on);
      game().resume();
      game().leaveActivity();
      expect(place(game().drive!.kart)).toEqual(on);
      expect(game().drive!.kart.airborne).toBe(true);
    });
  });
});

describe("Milo's boat in Puffin Harbour", () => {
  const STEP = 1 / 60;
  const GO: KartInput = { steer: 0, throttle: 1, brake: 0 };
  const JETTY = MOORINGS[0].stand;

  /** Lets so much game time go by, frame by frame, with the pedals and the wheel held as they are; Milo is in the boat while he is at its wheel. */
  function sailOn(seconds: number, input: KartInput = GO): void {
    for (let frame = 0; frame < Math.round(seconds / STEP); frame++) {
      runtime.time += STEP;
      const { drive } = game();
      game().tickDrive(runtime.time, input, drive && drive.mode !== "parked" ? drive.kart : JETTY);
      if (game().activity) game().tickActivity(runtime.time, { ...input, milo: JETTY });
    }
  }

  beforeEach(() => {
    runtime.time = 0;
    runtime.teleport = null;
    useProgressStore.setState({ progress: createProgress(), world: "harbour" });
    game().play();
  });

  it("waits at the jetty, takes Milo out on the bay, and sails itself to a landing when he hops out", () => {
    sailOn(STEP, IDLE);
    expect(game().drive!.kart).toMatchObject(BOAT_HOME);
    expect(game().nearKart).toBe(true);
    expect(actionNow({ ...game() })).toBe("kart-in");
    game().hopKart();
    sailOn(5);
    const out = game().drive!.kart;
    expect(Math.hypot(out.x - BOAT_HOME.x, out.z - BOAT_HOME.z)).toBeGreaterThan(15);
    expect(atTheWheel(game())).toBe(true);
    game().hopKart();
    // Still aboard while the boat brings him in: he is never set down in the water.
    expect(game().drive!.mode).toBe("stopping");
    expect(runtime.teleport).toBeNull();
    sailOn(10, IDLE);
    expect(game().drive!.mode).toBe("parked");
    expect(MOORINGS.map((m) => m.stand)).toContainEqual(runtime.teleport);
    expect(atTheWheel(game())).toBe(false);
  });

  it("sails itself to a landing just the same when he hops out of it lying still in the middle of the bay", () => {
    sailOn(STEP, IDLE);
    game().hopKart();
    sailOn(5);
    sailOn(12, IDLE);
    expect(Math.abs(game().drive!.kart.speed)).toBeLessThan(0.05);
    game().hopKart();
    expect(runtime.teleport).toBeNull();
    sailOn(10, IDLE);
    expect(MOORINGS.map((m) => m.stand)).toContainEqual(runtime.teleport);
  });

  it("glides to a stop while a friend's words or a card hold the screen, and is still Milo's afterwards", () => {
    sailOn(STEP, IDLE);
    game().hopKart();
    sailOn(3);
    game().openPanel("goals");
    sailOn(4);
    expect(game().drive!.kart.speed).toBe(0);
    game().closePanel();
    sailOn(2);
    expect(game().drive!.kart.speed).toBeGreaterThan(3);
  });

  it("is his to sail on after a sailing game, wherever that ended", () => {
    game().startMinigame("sailing");
    sailOn(6);
    const { activity } = game();
    if (activity?.game.id !== "sailing") throw new Error("not the regatta");
    const { boat } = activity.game.state.milo;
    game().leaveActivity();
    expect(game().activity).toBeNull();
    expect(game().drive).toMatchObject({ mode: "driving", kart: { x: boat.x, z: boat.z } });
    game().hopKart();
    sailOn(10, IDLE);
    expect(game().drive!.mode).toBe("parked");
  });

  it("waits at its jetty again when Milo flies off and comes back", () => {
    useSettingsStore.getState().update({ openWorlds: true });
    sailOn(STEP, IDLE);
    game().hopKart();
    sailOn(4);
    expect(game().takeOff("forest")).toBe(true);
    expect(game().drive!.mode).toBe("parked");
    game().travel("forest");
    game().travel("harbour");
    game().play();
    sailOn(STEP, IDLE);
    expect(game().drive!.kart).toMatchObject(BOAT_HOME);
  });
});
