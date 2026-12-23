import { describe, expect, it } from "vitest";
import { roundCount, startActivity, type ActivityGame } from "@/game/logic/activities";
import { getWorld } from "@/game/world/worlds";
import { activityView, keyHints, padKind, padNow, taskCard, wingsHints } from "./actionPad";
import { gardenAnswers, gardenPad, gardenTask, type GardenPad } from "./gardenPad";
import { playButton } from "./playButton";

type Of<K extends ActivityGame["id"]> = Extract<ActivityGame, { id: K }>;
/** A game of a round, with some of its state changed. */
function game<K extends ActivityGame["id"]>(id: K, round: number, change: Partial<Of<K>["state"]> = {}): ActivityGame {
  const begun = startActivity(id, round, 5, 0) as Of<K>;
  return { ...begun, state: { ...begun.state, said: true, ...change } } as ActivityGame;
}
const pad = (g: ActivityGame): GardenPad => gardenPad(g)!;
const presses = (p: GardenPad) => [...p.steppers.flatMap((s) => [s.less.press, s.more.press]), ...(p.go ? [p.go.press] : [])];
const STANDING = ["planting", "doubling", "mirroring", "slicing", "drumming"] as const;

describe("the buttons of the garden's games", () => {
  it("plants with two steppers that show their numbers, then one, then with numbers to choose", () => {
    const first = pad(game("planting", 1, { rows: 3, each: 5 }));
    expect(first.steppers.map((s) => s.value)).toEqual(["3", "5"]);
    expect(presses(first)).toEqual(["down", "up", "left", "right", "go"]);
    expect(first.go!.label).toBe("Plant");
    expect(presses(pad(game("planting", 3)))).toEqual(["down", "up", "go"]);
    const second = game("planting", 2);
    expect(presses(pad(second))).toEqual([]);
    expect(gardenAnswers(second)!.map((a) => a.number)).toEqual([...(second as Of<"planting">).state.choices]);
    expect(gardenAnswers(game("planting", 1))).toBeNull();
  });

  it("adds drops, chooses a double, and rolls drops across", () => {
    expect(presses(pad(game("doubling", 1)))).toEqual(["down", "up", "go"]);
    expect(pad(game("doubling", 1)).go!.label).toBe("Shine");
    expect(gardenAnswers(game("doubling", 2))!.length).toBeGreaterThan(2);
    const rolls = pad(game("doubling", 3));
    expect(presses(rolls)).toEqual(["left", "right", "go"]);
    // The drops are there to be counted, so rolling them says no number.
    expect(rolls.steppers[0].value).toBeNull();
  });

  it("slides and turns the cutter, and counts quarters onto the plate", () => {
    expect(presses(pad(game("slicing", 1)))).toEqual(["left", "right", "go"]);
    expect(pad(game("slicing", 2)).go!.label).toBe("Cut");
    const serving = pad(game("slicing", 3, { at: 2 }));
    expect(presses(serving)).toEqual(["down", "up", "go"]);
    expect([serving.steppers[0].value, serving.go!.label]).toEqual(["2", "Serve"]);
  });

  it("taps the drum at the very touch, only on the child's turn, and plays the row made up", () => {
    const listening = pad(game("drumming", 1, { phase: "listen" }));
    expect([listening.go!.ready, listening.go!.atOnce]).toEqual([false, true]);
    expect(pad(game("drumming", 2, { phase: "turn" })).go).toMatchObject({ press: "go", ready: true, atOnce: true });
    expect(pad(game("drumming", 3, { phase: "make" })).go).toMatchObject({ press: "up", label: "Play", ready: true });
    // Play lights up for a child who has made a row and long been quiet, but not while the row still wants something else.
    const made = [true, false, false, true, false, false, false, false];
    const glows = (changes: object) => pad(game("drumming", 3, { phase: "make", ...changes })).go!.glow;
    expect(glows({ row: made, lit: true })).toBe(true);
    expect(glows({ row: made, lit: false })).toBe(false);
    expect(glows({ row: made.map(() => false), lit: true })).toBe(false);
    expect(glows({ row: made.map(() => true), lit: true })).toBe(false);
  });

  it("paints on the board itself, with no buttons", () => {
    expect(presses(pad(game("mirroring", 1)))).toEqual([]);
  });

  it("lights the button or the number the rules light, one at a time", () => {
    const lit = pad(game("planting", 1, { lit: true, rows: 1, each: 1, ask: { rows: 3, each: 5 } }));
    expect(lit.steppers.map((s) => [s.less.glow, s.more.glow])).toEqual([[false, true], [false, false]]);
    expect(lit.go!.glow).toBe(false);
    expect(pad(game("slicing", 1, { lit: true, at: 2, want: 2 })).go!.glow).toBe(true);
    const answers = gardenAnswers(game("doubling", 2, { lit: true, one: 3, left: 3, right: 3, choices: [5, 6, 7], tried: [5] }))!;
    expect(answers.map((a) => a.look)).toEqual(["tried", "glow", "plain"]);
    expect(answers.map((a) => a.ready)).toEqual([false, true, true]);
  });

  it("rests every button while the rows are counted, the leaves shine or the cake lies cut", () => {
    for (const g of [game("planting", 1, { phase: "count" }), game("doubling", 1, { phase: "shine" }), game("slicing", 1, { phase: "show" })]) {
      const p = pad(g);
      expect(p.go!.ready).toBe(false);
      expect(p.steppers.every((s) => !s.less.ready && !s.more.ready)).toBe(true);
    }
    const right = gardenAnswers(game("doubling", 2, { phase: "shine", good: true, one: 3, left: 3, right: 3, choices: [5, 6, 7] }))!;
    expect(right.map((a) => a.picked)).toEqual([false, true, false]);
    expect(right.some((a) => a.ready)).toBe(false);
  });

  it("names the key of every button, no key twice", () => {
    for (const id of STANDING) {
      for (const round of [1, 2, 3]) {
        const p = pad(game(id, round));
        const keys = [...p.steppers.flatMap((s) => [s.less.key, s.more.key]), ...(p.go ? [p.go.key] : [])];
        expect(new Set(keys).size).toBe(keys.length);
        for (const s of p.steppers) for (const b of [s.less, s.more]) expect(b.label.length).toBeGreaterThan(3);
      }
    }
    expect(pad(game("drumming", 3)).hints.length).toBeGreaterThan(1);
  });
});

describe("Shimmer's buttons", () => {
  it("say how to get on her and how to land, each with a picture of its own", () => {
    const on = playButton("wings-in", {})!;
    const off = playButton("wings-out", {})!;
    expect([on.label, off.label]).toEqual(["Hop on Shimmer", "Land"]);
    expect(on.icon).not.toBe(off.icon);
    expect(wingsHints("wings-out").map((hint) => hint.what)).toContain("Land");
    expect(wingsHints("talk").map((hint) => hint.what)).not.toContain("Land");
  });
});

describe("the card of what is to be done", () => {
  it("says it for as long as it is to be done, from the friend whose game it is", () => {
    const garden = getWorld("garden").npcs.map((npc) => npc.id);
    for (const id of STANDING) {
      for (const round of [1, 2, 3]) {
        const card = gardenTask(game(id, round))!;
        expect(garden).toContain(card.who);
        expect(`${card.words ?? ""}${card.sum ?? ""}`.length).toBeGreaterThan(4);
        expect(taskCard(game(id, round))).toEqual(card);
        expect(gardenTask(game(id, round, { said: false }))).toBeNull();
        expect(gardenTask(game(id, round, { phase: "finish" }))).toBeNull();
      }
    }
    // Griff's lights hang just under the words, so on the child's turn there is only what he says.
    expect(gardenTask(game("drumming", 1, { phase: "turn" }))).toBeNull();
    expect(gardenTask(game("planting", 1, { ask: { rows: 3, each: 5 } }))!.sum).toBe("3 rows of 5");
    expect(gardenTask(game("planting", 2, { ask: { rows: 3, each: 5 } }))!.sum).toBe("3 rows of 5 = ?");
    expect(gardenTask(game("doubling", 2, { one: 4, left: 4, right: 4 }))!.sum).toBe("4 + 4 = ?");
    expect(gardenTask(game("doubling", 3, { left: 7, right: 1 }))!.sum).toBe("Half of 8");
    expect(gardenTask(game("slicing", 3, { want: 1 }))!.sum).toBe("1 quarter");
  });

  it("joins the garden's games to the rest of the overlay", () => {
    expect(padKind("skimming")).toBe("wings");
    for (const id of STANDING) expect(padKind(id)).toBe("garden");
    expect(keyHints("skimming").flatMap((hint) => hint.keys)).toEqual(["↑", "←", "→", "Space", "↓"]);
    expect(roundCount(game("planting", 1, { right: 1 }))).toEqual({ done: 1, need: 3 });
    expect(roundCount(game("doubling", 1, { done: 2 }))).toEqual({ done: 2, need: 3 });
    expect(roundCount(game("mirroring", 1, { flown: 1 }))).toEqual({ done: 1, need: 3 });
    expect(roundCount(game("skimming", 3))).toEqual({ done: 0, need: 3 });
    const view = activityView({ id: "planting", round: 1, game: game("planting", 1), status: "playing", leaving: false }, true);
    expect(view.pad).toEqual(pad(game("planting", 1)));
    expect(padNow(view)).toBe("garden");
    expect(padNow(activityView({ id: "doubling", round: 2, game: game("doubling", 2), status: "playing", leaving: false }, true))).toBeNull();
  });
});
