import { describe, expect, it } from "vitest";
import { everyWay, unkindIn } from "@/test/kindWords";
import { LETTERS, chooseStone, lettersNext, pressLetters, startLetters, tapStone, tickLetters, type LettersEvent, type LettersState } from "./moatLetters";
import { SPELLED } from "./storyWords";

const begun = (round: number, seed: number) => tickLetters(startLetters(round, seed, 0), 0.05).state;

/** Lets a turn's cheer go by. */
function rested(state: LettersState): { state: LettersState; events: LettersEvent[] } {
  const events: LettersEvent[] = [];
  let s = state;
  for (let i = 1; i <= 200 && s.phase === "rest"; i++) {
    const step = tickLetters(s, s.time + 0.05);
    s = step.state;
    events.push(...step.events);
  }
  return { state: s, events };
}

describe("Moat Letters", () => {
  it("lays three rows of stones, with the right one in each and two others beside it", () => {
    for (const round of [1, 2, 3] as const) for (let seed = 0; seed < 200; seed++) {
      const s = startLetters(round, seed, 0);
      const word = SPELLED[round - 1].find((w) => w.parts.join("") === s.word)!;
      expect(s.parts).toEqual(word.parts);
      expect(s.stones).toHaveLength(3);
      s.stones.forEach((row, at) => {
        expect(row).toHaveLength(3);
        expect(row).toContain(s.parts[at]);
        if (round === 3 && at !== 1) expect(row).toEqual(["", s.parts[at], ""]);
        else {
          expect(new Set(row).size).toBe(3);
          for (const stone of row) expect([word.parts[at], ...word.others[at]]).toContain(stone);
        }
      });
      // The way across is not simply straight on.
      if (round !== 3) expect(new Set(s.stones.map((row, at) => row.indexOf(s.parts[at]))).size).toBeGreaterThan(1);
    }
  });

  it("shows no unkind word over any deal, whichever way he goes and whichever stone is missed out", () => {
    for (const round of [1, 2, 3] as const) for (let seed = 0; seed < 600; seed++) {
      const s = startLetters(round, seed, 0);
      for (const way of everyWay(s.stones.map((row) => row.filter(Boolean)))) expect(unkindIn(way), s.word).toEqual([]);
    }
  });

  it("comes to every word there is, and never to one twice in a round", () => {
    for (const round of [1, 2, 3] as const) {
      const seen = new Set<string>();
      for (let seed = 0; seed < 120; seed++) {
        let s = begun(round, seed);
        const words = [s.word];
        while (s.phase !== "finish") {
          while (s.phase === "play") s = chooseStone(s, lettersNext(s)!).state;
          s = rested(s).state;
          if (s.phase === "play") words.push(s.word);
        }
        expect(words).toHaveLength(LETTERS.turns[round - 1]);
        expect(new Set(words).size).toBe(words.length);
        for (const word of words) seen.add(word);
      }
      expect(seen.size).toBe(SPELLED[round - 1].length);
    }
  });

  it("takes him over stone by stone, and says the word when he is across", () => {
    let s = begun(1, 11);
    const heard: LettersEvent[] = [];
    for (let row = 0; row < 3; row++) {
      expect(s.across).toBe(row);
      const at = s.stones[row].indexOf(s.parts[row]);
      const step = chooseStone(s, at);
      s = step.state;
      heard.push(...step.events);
      expect(step.events[0]).toEqual({ type: "hop", row, column: at, letters: s.parts[row], left: 2 - row });
      expect(s.way[row]).toBe(at);
      expect(s.moved).toBe(s.played);
    }
    expect(heard[3]).toEqual({ type: "spelled", word: s.word, parts: s.parts, right: 1, left: LETTERS.turns[0] - 1 });
    expect(s.phase).toBe("rest");
    // On to the next word, from the bank again.
    const next = rested(s);
    expect(next.events).toEqual([{ type: "ask", word: next.state.word, first: false, lead: null }]);
    expect(next.state).toMatchObject({ across: 0, way: [], phase: "play", dipped: null });
  });

  it("gives away the word and its picture when it asks, and none of its letters", () => {
    for (const round of [1, 2] as const) {
      const step = tickLetters(startLetters(round, 4, 0), 0.05);
      expect(step.events).toEqual([{ type: "ask", word: step.state.word, first: true, lead: null }]);
    }
  });

  it("begins with him on the first stone when only the middle is missing, and takes him all the way after it", () => {
    const opening = tickLetters(startLetters(3, 4, 0), 0.05);
    let s = opening.state;
    expect(opening.events).toEqual([{ type: "ask", word: s.word, first: true, lead: s.parts }]);
    expect(s).toMatchObject({ across: 1, way: [1] });
    const at = s.stones[1].indexOf(s.parts[1]);
    const step = chooseStone(s, at);
    s = step.state;
    expect(step.events.map((e) => e.type)).toEqual(["hop", "spelled"]);
    expect(step.events[0]).toMatchObject({ row: 1, column: at, left: 0 });
    expect(s).toMatchObject({ across: 3, way: [1, at, 1], phase: "rest" });
  });

  it("lets a stone that is not next dip and come back up, and says what was on it and what there is so far", () => {
    let s = begun(1, 6);
    s = chooseStone(s, lettersNext(s)!).state;
    const wrong = [0, 1, 2].find((at) => at !== lettersNext(s))!;
    const step = chooseStone(s, wrong);
    expect(step.events).toEqual([{ type: "plop", row: 1, column: wrong, letters: s.stones[1][wrong], have: s.parts[0], word: s.word }]);
    expect(step.state).toMatchObject({ across: 1, way: s.way, stones: s.stones, dipped: { row: 1, column: wrong, at: s.played } });
  });

  it("goes up and down between the stones of a row as well as left and right", () => {
    const s = begun(1, 6);
    expect(pressLetters(s, "right").state.pick).toBe(1);
    expect(pressLetters(s, "down").state.pick).toBe(1);
    const two = pressLetters(pressLetters(s, "down").state, "down").state;
    expect(two.pick).toBe(2);
    expect(pressLetters(two, "up").state.pick).toBe(1);
    expect(pressLetters(two, "left").state.pick).toBe(1);
    const looked = { ...two, played: two.played + 1 };
    expect(pressLetters(looked, "go").state).toEqual(chooseStone(looked, 2).state);
  });

  it("answers a tap on a stone: in the next row he steps on it, further on he is told one at a time, behind him nothing", () => {
    let s = begun(1, 6);
    s = chooseStone(s, lettersNext(s)!).state;
    const at = lettersNext(s)!;
    expect(tapStone(s, 3 + at)).toEqual(chooseStone(s, at));
    expect(tapStone(s, 6).events).toEqual([{ type: "far", have: s.parts[0] }]);
    expect(tapStone(s, 6).state.tries).toBe(0);
    expect(tapStone(s, 0).events).toEqual([]);
    expect(tapStone(s, 9).events).toEqual([]);
    // With the middle missing, a tap where no stone is does nothing.
    const third = begun(3, 6);
    expect(tapStone(third, 6).events).toEqual([]);
    expect(tapStone(third, 7).events).toEqual([{ type: "far", have: third.parts[0] }]);
  });
});
