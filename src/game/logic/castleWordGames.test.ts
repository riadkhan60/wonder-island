import { describe, expect, it } from "vitest";
import { WORD_GAMES, playWords, type WordMood } from "@/test/castleWordGames";
import { TOLD_AGAIN, type CastleState } from "./castleGame";
import { QUAY } from "./quayGame";

const ROUNDS = [1, 2, 3] as const;
const SEEDS = [3, 77, 1234, 98765];
const kinds = (heard: { event: { type: string } }[]) => heard.map((h) => h.event.type);

describe.each(WORD_GAMES.map((game) => [game.id, game] as const))("every game of words: %s", (_, game) => {
  it("deals the same round for the same seed, and others for other seeds", () => {
    for (const round of ROUNDS) {
      expect(game.start(round, 42, 5)).toEqual(game.start(round, 42, 5));
      const deals = new Set(Array.from({ length: 12 }, (_, seed) => JSON.stringify({ ...game.start(round, seed, 5), seed: 0 })));
      expect(deals.size, `round ${round}`).toBeGreaterThan(6);
    }
    // A round there is none of is played as the nearest there is.
    expect(game.start(0, 42, 5).round).toBe(1);
    expect(game.start(9, 42, 5).round).toBe(3);
  });

  it.each(["deft", "muddled", "quiet", "tapping"] satisfies WordMood[])("is finished by a child who is %s, in every round", (mood) => {
    for (const round of ROUNDS) for (const seed of SEEDS) {
      const { state, heard } = playWords(game, round, seed, mood);
      expect(state.phase, `round ${round}, seed ${seed}`).toBe("done");
      expect(state.right).toBe(state.need);
      const said = kinds(heard);
      expect(said.filter((type) => type === "ask")).toHaveLength(state.need);
      expect(said.filter((type) => type === "finish" || type === "done")).toEqual(["finish", "done"]);
      if (mood === "deft" || mood === "tapping") expect(said).not.toContain("glow");
      if (mood === "quiet") expect(said).toContain("glow");
    }
  });

  it("asks first, tells again after a dozen quiet seconds, and then lights up what comes next", () => {
    for (const round of ROUNDS) {
      const { heard } = playWords(game, round, 9, "quiet", { most: 40 });
      expect(heard[0].event.type).toBe("ask");
      expect(heard[0].event).toMatchObject({ first: true });
      const remind = heard.find((h) => h.event.type === "remind")!;
      expect(Math.abs(remind.at - TOLD_AGAIN)).toBeLessThan(0.3);
      const glow = heard.find((h) => h.event.type === "glow")!;
      expect(Math.abs(glow.at - QUAY.litTime)).toBeLessThan(0.3);
      expect(glow.state.lit).toBe(true);
      expect(game.next(glow.state)).not.toBeNull();
    }
  });

  it("counts a try at something else for nothing, says so, and helps after two", () => {
    for (const round of ROUNDS) for (const seed of SEEDS) {
      let state = game.tick(game.start(round, seed, 0), 0.05).state;
      const right = game.next(state)!;
      const others = game.open(state).flatMap((free, at) => (free && !game.fits(state, at) ? [at] : []));
      expect(others.length).toBeGreaterThanOrEqual(2);
      for (let i = 0; i < 2; i++) {
        const before = state;
        const step = game.choose(state, others[i % others.length]);
        state = step.state;
        expect(state.right).toBe(before.right);
        expect(state.phase).toBe("play");
        expect(game.next(state)).toBe(right);
        expect(game.open(state)).toEqual(game.open(before));
        // Something is said of it, and it is no more than one thing and the light.
        expect(step.events.length).toBe(i === 0 ? 1 : 2);
        expect(state.lit).toBe(i === 1);
      }
      expect(state.tries).toBe(2);
      // The right one is taken at once, and the light goes out with it.
      const done = game.choose(state, right).state;
      expect(done.lit).toBe(false);
      expect(done.tries).toBe(0);
    }
  });

  it("knows the right place from every state a child can bring about", () => {
    for (const round of ROUNDS) for (const seed of SEEDS) {
      const { heard } = playWords(game, round, seed, "random", { most: 60 });
      for (const { state } of heard) {
        const right = game.next(state);
        expect(right === null).toBe(state.phase !== "play");
        if (right === null) continue;
        expect(game.open(state)[right]).toBe(true);
        const step = game.choose(state, right);
        expect(step.state.tries).toBe(0);
        expect(step.events.length).toBeGreaterThan(0);
      }
    }
  });

  it("is finished after any three thousand presses, and nothing is ever lost on the way", () => {
    for (const round of ROUNDS) {
      const wild = playWords(game, round, 5, "random", { fps: 7, most: 3000 / 7 });
      let right = 0;
      for (const { state } of wild.heard) {
        expect(state.right).toBeGreaterThanOrEqual(right);
        expect(state.right).toBeLessThanOrEqual(state.need);
        right = state.right;
      }
      if (wild.state.phase !== "done") expect(playWords(game, round, 5, "deft", { from: wild.state }).state.phase).toBe("done");
    }
  });

  it("goes the same at thirty frames a second and at a hundred and forty-four", () => {
    for (const round of ROUNDS) {
      const slow = playWords(game, round, 21, "tapping", { fps: 30 });
      const fast = playWords(game, round, 21, "tapping", { fps: 144 });
      expect(kinds(fast.heard)).toEqual(kinds(slow.heard));
      expect(Math.abs(fast.seconds - slow.seconds)).toBeLessThan(1.5);
    }
  });

  it("answers a place there is nothing at, and a press that can do nothing, with quiet", () => {
    for (const round of ROUNDS) {
      const state = game.tick(game.start(round, 8, 0), 0.05).state;
      for (const place of [-1, 9, 0.5, Number.NaN]) {
        const step = game.choose(state, place);
        expect(step.events).toEqual([]);
        expect(step.state.tries).toBe(0);
      }
      let end = state;
      for (let i = 0; i < 9; i++) end = game.press(end, "left").state;
      expect(game.open(end)[end.pick]).toBe(true);
      for (let i = 0; i < 9; i++) end = game.press(end, "right").state;
      expect(game.open(end)[end.pick]).toBe(true);
      expect(end.right).toBe(0);
    }
  });

  it("takes a quick second press for part of the first, so that nothing is chosen unread", () => {
    const later = (state: CastleState, seconds: number) => {
      const from = state.time;
      for (let t = 0.05; t < seconds + 0.001; t += 0.05) state = game.tick(state, from + t).state;
      return state;
    };
    let seen = 0;
    for (const round of ROUNDS) for (const seed of SEEDS) {
      let state = later(game.start(round, seed, 0), 1);
      while (state.pick !== game.next(state)) state = game.press(state, state.pick < game.next(state)! ? "right" : "left").state;
      const first = game.press(state, "go");
      expect(first.events.length, `round ${round}, seed ${seed}`).toBeGreaterThan(0);
      // The last thing of a turn is cheered, and there is nothing to choose for a while.
      if (first.state.phase !== "play") continue;
      seen++;
      const again = game.press(later(first.state, 0.2), "go");
      expect(again.events).toEqual([]);
      expect(again.state.tries).toBe(0);
      expect(game.next(again.state)).toBe(game.next(first.state));
      const next = later(first.state, 0.6);
      expect(game.press(next, "go").events.length).toBeGreaterThan(0);
    }
    expect(seen).toBeGreaterThan(3);
  });

  it("has the right place in each place as often as in any other", () => {
    for (const round of ROUNDS) {
      const places = game.open(game.start(round, 1, 0)).length;
      const count = Array.from({ length: places }, () => 0);
      for (let seed = 0; seed < 600; seed++) {
        const state = game.start(round, seed * 31 + 7, 0);
        for (let at = 0; at < places; at++) if (game.fits(state, at)) count[at]++;
      }
      const all = count.reduce((sum, times) => sum + times, 0);
      for (const [at, times] of count.entries()) {
        expect(times / all, `round ${round}, place ${at + 1} of ${places}`).toBeGreaterThan(0.78 / places);
        expect(times / all, `round ${round}, place ${at + 1} of ${places}`).toBeLessThan(1.25 / places);
      }
    }
  });
});
