import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { CARD_WAIT } from "@/game/logic/cardWait";
import { startActivity } from "@/game/logic/activities";
import { createProgress } from "@/game/logic/progression";
import { getWorld } from "@/game/world/worlds";
import { gameEvents } from "./events";
import { actionNow, celebrationUp, hasOtherThings, isInputBlocked, mayPause, notesWait, useGameStore } from "./gameStore";
import { useProgressStore } from "./progressStore";
import { runtime } from "./runtime";

const game = () => useGameStore.getState();
const forest = getWorld("forest");
const start = useGameStore.getState();
let cards: string[];

/** Lets `seconds` of the game's own clock go by, a frame at a time, as the scene does: it stands still while the game is paused. */
function pass(seconds: number): void {
  for (let gone = 0; gone < seconds - 1e-9; gone += 0.05) {
    if (game().phase === "paused") continue;
    runtime.time += 0.05;
    game().tickCards(runtime.time);
  }
}

beforeEach(() => {
  gameEvents.clear();
  runtime.time = 100;
  runtime.homing = false;
  useProgressStore.setState({ progress: createProgress(), world: "forest" });
  useGameStore.setState({ ...start, phase: "playing", worldReady: true, celebrations: [] });
  cards = [];
  gameEvents.on("celebration", ({ title }) => cards.push(title));
});

afterEach(() => useGameStore.setState(start));

describe("a reward card and the moment that earned it", () => {
  it("leaves the picture to the first star for a moment, and comes up then, with its fanfare and words", () => {
    game().collectStar(forest.stars[0].id);
    expect(game().celebrations).toHaveLength(1);
    expect(celebrationUp(game())).toBe(false);
    expect(cards).toEqual([]);
    pass(CARD_WAIT.moment - 0.1);
    expect(celebrationUp(game())).toBe(false);
    pass(0.2);
    expect(celebrationUp(game())).toBe(true);
    expect(cards).toEqual(["First Star"]);
    pass(3);
    expect(cards).toEqual(["First Star"]);
  });

  it("lets Milo run and hop on meanwhile, lets the game be paused, and keeps the note of the star for after the card", () => {
    game().collectStar(forest.stars[0].id);
    expect(isInputBlocked(game())).toBe(false);
    expect(mayPause(game())).toBe(true);
    expect(notesWait(game())).toBe(true);
    pass(CARD_WAIT.moment + 0.1);
    expect(isInputBlocked(game())).toBe(true);
    game().dismissCelebration();
    expect(notesWait(game())).toBe(false);
  });

  it("does not take Milo's mind off what he was sent to, as a talk, a pause or a page does", () => {
    game().collectStar(forest.stars[0].id);
    pass(CARD_WAIT.moment + 0.1);
    expect(isInputBlocked(game())).toBe(true);
    expect(hasOtherThings(game())).toBe(false);
    game().openPanel("worlds");
    expect(hasOtherThings(game())).toBe(true);
    game().closePanel();
    game().dismissCelebration();
    expect(hasOtherThings(game())).toBe(false);
    game().pause();
    expect(hasOtherThings(game())).toBe(true);
  });

  it("does not use the moment up in a pause", () => {
    game().collectStar(forest.stars[0].id);
    pass(0.5);
    game().pause();
    pass(20);
    game().resume();
    expect(celebrationUp(game())).toBe(false);
    pass(CARD_WAIT.moment - 0.7);
    expect(celebrationUp(game())).toBe(false);
    pass(0.3);
    expect(celebrationUp(game())).toBe(true);
  });

  it("is not lost if the game is left for the title screen in that second", () => {
    game().collectStar(forest.stars[0].id);
    pass(0.4);
    game().quitToMenu();
    pass(5);
    expect(cards).toEqual([]);
    game().play();
    pass(CARD_WAIT.moment);
    expect(celebrationUp(game())).toBe(true);
    expect(cards).toEqual(["First Star"]);
  });

  it("waits until a friend he has run up to has finished talking, and until the balloon has landed", () => {
    game().collectStar(forest.stars[0].id);
    game().setNearbyNpc("olive");
    game().interact();
    expect(game().dialog).not.toBeNull();
    pass(4);
    expect(celebrationUp(game())).toBe(false);
    useGameStore.setState({ dialog: null, flight: "forest" });
    pass(4);
    expect(celebrationUp(game())).toBe(false);
    useGameStore.setState({ flight: null });
    pass(0.1);
    expect(celebrationUp(game())).toBe(true);
  });

  it("waits while a panel is open over the game, and until the music box has had its answer", () => {
    game().collectStar(forest.stars[0].id);
    game().openPanel("goals");
    pass(4);
    expect(cards).toEqual([]);
    game().closePanel();
    game().playMusicBox(runtime.time);
    pass(4);
    expect(cards).toEqual([]);
    useGameStore.setState({ tune: null });
    pass(0.1);
    expect(cards).toEqual(["First Star"]);
  });

  it("does not hide the round that is played on a mat, and comes up at its end", () => {
    game().collectStar(forest.stars[0].id);
    game().startMinigame("colors");
    pass(4);
    expect(celebrationUp(game())).toBe(false);
    useGameStore.setState({ minigame: { ...game().minigame!, status: "round-complete" } });
    pass(0.1);
    expect(celebrationUp(game())).toBe(true);
  });

  it("shows the next card at once when one is closed, so that the game stays dimmed between the two", () => {
    for (const { id } of forest.stars.slice(0, 3)) game().collectStar(id);
    expect(game().celebrations).toHaveLength(2);
    pass(CARD_WAIT.moment + 0.1);
    useGameStore.setState({ celebrations: [game().celebrations[0], { ...game().celebrations[1], from: runtime.time + 1 }] });
    game().dismissCelebration();
    expect(celebrationUp(game())).toBe(true);
    expect(cards).toHaveLength(2);
  });

  it("waits as it always has in the games that are played out in the world: until the round is over, and no longer", () => {
    useGameStore.setState({ activity: { id: "racing", round: 1, game: startActivity("racing", 1, 7, 0), status: "playing", leaving: false } });
    game().collectStar(forest.stars[0].id);
    pass(4);
    expect(celebrationUp(game())).toBe(false);
    useGameStore.setState({ activity: { ...game().activity!, status: "again" } });
    expect(celebrationUp(game())).toBe(true);
  });

  it("comes up at once for what is earned just as such a round ends", () => {
    useGameStore.setState({ activity: { id: "racing", round: 1, game: startActivity("racing", 1, 7, 0), status: "playing", leaving: false } });
    game().collectStar(forest.stars[0].id);
    useGameStore.setState({ activity: { ...game().activity!, status: "again" } });
    expect(celebrationUp(game())).toBe(true);
  });

  it("tells nobody that the island is open on which he has landed meanwhile", () => {
    const stars = forest.stars.slice(0, 5).map((star) => star.id);
    for (const id of stars.slice(0, 4)) game().collectStar(id);
    useGameStore.setState({ celebrations: [] });
    game().collectStar(stars[4]);
    expect(game().celebrations.at(-1)).toMatchObject({ kind: "world-open", world: "snow" });
    expect(game().takeOff("snow")).toBe(true);
    expect(game().travel("snow")).toBe(true);
    expect(game().celebrations.some((card) => card.kind === "world-open")).toBe(false);
  });
});

describe("the card for the little ones who are home again", () => {
  /** All of them are found, and their grown-up has just said thank you to the last word. */
  function thanked(): void {
    const { host, littleOnes } = forest.mission;
    useProgressStore.setState(({ progress }) => ({ progress: { ...progress, forest: { ...progress.forest, mission: "active", found: littleOnes.map(({ id }) => id) } } }));
    game().setNearbyNpc(host);
    game().interact();
    for (let i = 0; i < 12 && game().dialog; i++) game().interact();
    expect(useProgressStore.getState().progress.forest.mission).toBe("complete");
    expect(game().celebrations.length).toBeGreaterThan(0);
  }

  it("waits until the last of them is beside their grown-up", () => {
    thanked();
    runtime.homing = true;
    pass(CARD_WAIT.home + 1);
    expect(celebrationUp(game())).toBe(false);
    runtime.homing = false;
    pass(0.1);
    expect(celebrationUp(game())).toBe(true);
  });

  it("does not wait for ever for one who is held up", () => {
    thanked();
    runtime.homing = true;
    pass(CARD_WAIT.homeMost - 0.2);
    expect(celebrationUp(game())).toBe(false);
    pass(0.4);
    expect(celebrationUp(game())).toBe(true);
  });
});

describe("the talk's button while a card is on its way", () => {
  it("still does what it says", () => {
    game().collectStar(forest.stars[0].id);
    game().setNearbyNpc("olive");
    expect(actionNow(game())).toBe("talk");
  });
});
