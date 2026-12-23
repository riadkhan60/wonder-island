import { describe, expect, it } from "vitest";
import { RUDE, UNKIND } from "@/test/kindWords";
import { BANNERS, bannersNext, chooseBanner, startBanners, tickBanners, wordAt, type BannersEvent, type BannersState } from "./rhymeBanners";
import { FAMILIES, WORDS, familyOf, rhymes } from "./storyWords";

const begun = (round: number, seed: number) => tickBanners(startBanners(round, seed, 0), 0.05).state;

function rested(state: BannersState): { state: BannersState; events: BannersEvent[]; seconds: number } {
  const events: BannersEvent[] = [];
  let s = state;
  while (s.phase === "rest") {
    const step = tickBanners(s, s.time + 0.05);
    s = step.state;
    events.push(...step.events);
  }
  return { state: s, events, seconds: s.played - state.played };
}

describe("Rhyme Banners", () => {
  it("first hangs a word on the tower, with two on the line that rhyme with it and two that do not", () => {
    for (let seed = 0; seed < 300; seed++) {
      const s = startBanners(1, seed, 0);
      expect(s.offers).toHaveLength(4);
      expect(new Set([s.word, ...s.offers]).size).toBe(5);
      const same = s.offers.filter((w) => rhymes(w, s.word));
      const others = s.offers.filter((w) => !rhymes(w, s.word));
      expect(same).toHaveLength(2);
      // The two that do not rhyme with it do not rhyme with one another either.
      expect(rhymes(others[0], others[1])).toBe(false);
      for (const w of [s.word, ...s.offers]) expect(WORDS).toContain(w);
    }
  });

  it("then hangs four with nothing to go by, three that rhyme and one that does not", () => {
    for (let seed = 0; seed < 300; seed++) {
      const s = startBanners(2, seed, 0);
      expect(s.word).toBe("");
      expect(new Set(s.offers).size).toBe(4);
      const lonely = s.offers.filter((w) => s.offers.every((other) => !rhymes(w, other)));
      expect(lonely).toHaveLength(1);
      expect(s.offers[bannersNext(s)!]).toBe(lonely[0]);
    }
  });

  it("then changes the first letter: two letters make a new word with a picture, and two make none", () => {
    const seen = new Set<string>();
    for (let seed = 0; seed < 300; seed++) {
      const s = startBanners(3, seed, 0);
      seen.add(s.family);
      const home = FAMILIES.find((f) => f.end === s.family)!;
      expect(home.words).toContain(s.word);
      expect(s.word).toHaveLength(home.end.length + 1);
      expect(new Set([s.word[0], ...s.offers]).size).toBe(5);
      const made = s.offers.map((letter) => letter + home.end);
      expect(made.filter((w) => home.words.includes(w))).toHaveLength(2);
      for (const w of made) {
        expect(RUDE.has(w) || UNKIND.has(w), w).toBe(false);
        if (!home.words.includes(w)) expect(home.odd).toContain(w[0]);
      }
    }
    expect(seen.size).toBe(FAMILIES.filter((f) => f.odd.length > 0).length);
  });

  it("hangs up what rhymes, in either order, and then says the verse of that family", () => {
    let s = begun(1, 5);
    const right = s.offers.flatMap((w, at) => (rhymes(w, s.word) ? [at] : []));
    // The second of them first: whichever rhymes is right.
    const first = chooseBanner(s, right[1]);
    expect(first.events).toEqual([{ type: "up", word: s.offers[right[1]], with: s.word, left: 1 }]);
    s = first.state;
    expect(s.done).toEqual([right[1]]);
    expect(s.moved).toBe(s.played);
    // It is not there to be hung twice.
    expect(chooseBanner(s, right[1]).events).toEqual([]);
    const second = chooseBanner(s, right[0]);
    expect(second.events).toEqual([
      { type: "up", word: s.offers[right[0]], with: s.word, left: 0 },
      { type: "verse", family: s.family, right: 1, left: BANNERS.turns - 1 },
    ]);
    const next = rested(second.state);
    // The verse is heard to its end before the next is asked.
    expect(next.seconds).toBeGreaterThan(5.5);
    expect(next.seconds).toBeLessThan(8);
    expect(next.events).toEqual([{ type: "ask", task: "hang", word: next.state.word, offers: next.state.offers, first: false }]);
    expect(next.state.family).not.toBe(s.family);
  });

  it("says of one that does not rhyme what the two words are, and leaves it on the line", () => {
    const s = begun(1, 5);
    const wrong = s.offers.findIndex((w) => !rhymes(w, s.word));
    const step = chooseBanner(s, wrong);
    expect(step.events).toEqual([{ type: "apart", task: "hang", word: s.offers[wrong], with: s.word }]);
    expect(step.state).toMatchObject({ done: [], shook: { place: wrong, at: s.played } });
  });

  it("takes down the one that does not rhyme, and says of another whom it rhymes with", () => {
    const s = begun(2, 9);
    const odd = bannersNext(s)!;
    const other = s.offers.findIndex((_, at) => at !== odd);
    const wrong = chooseBanner(s, other);
    const event = wrong.events[0];
    expect(event).toMatchObject({ type: "apart", task: "odd", word: s.offers[other] });
    if (event.type === "apart") expect(rhymes(event.word, event.with)).toBe(true);
    const step = chooseBanner(s, odd);
    expect(step.events).toEqual([
      { type: "down", word: s.offers[odd], others: s.offers.filter((_, at) => at !== odd) },
      { type: "verse", family: s.family, right: 1, left: BANNERS.turns - 1 },
    ]);
    expect(familyOf(s.offers[other])!.end).toBe(s.family);
  });

  it("puts the new letter in the word on the tower, and says of a letter that makes no word what it made", () => {
    let s = begun(3, 9);
    const old = s.word;
    const letter = bannersNext(s)!;
    const made = s.offers[letter] + s.family;
    const wrong = s.offers.findIndex((l) => familyOf(l + s.family) === null);
    const slip = chooseBanner(s, wrong);
    expect(slip.events).toEqual([{ type: "apart", task: "change", word: s.offers[wrong] + s.family, with: old }]);
    expect(slip.state.word).toBe(old);
    const step = chooseBanner(s, letter);
    expect(step.events).toEqual([{ type: "up", word: made, with: old, left: 1 }]);
    s = step.state;
    expect(s.word).toBe(made);
    expect(wordAt(s, letter)).toBe(made);
    const last = chooseBanner(s, bannersNext(s)!);
    expect(last.events.map((e) => e.type)).toEqual(["up", "verse"]);
  });

  it("never plays with one family twice in a round", () => {
    for (const round of [1, 2, 3]) for (let seed = 0; seed < 60; seed++) {
      let s = begun(round, seed);
      const families = [s.family];
      while (s.phase !== "finish") {
        while (s.phase === "play") s = chooseBanner(s, bannersNext(s)!).state;
        s = rested(s).state;
        if (s.phase === "play") families.push(s.family);
      }
      expect(new Set(families).size).toBe(BANNERS.turns);
    }
  });

  it("remembers the words the tower had before, in order, when its letter is changed, and none in the other rounds", () => {
    for (const seed of [1, 2, 3, 4, 5]) {
      let state = tickBanners(startBanners(3, seed, 0), 0.5).state;
      const words = [state.word];
      expect(state.was).toEqual([]);
      while (state.phase === "play") {
        state = chooseBanner(state, bannersNext(state)!).state;
        words.push(state.word);
        expect(state.was).toEqual(words.slice(0, -1));
      }
      expect(new Set(words).size).toBe(1 + BANNERS.find[2]);
      // The next turn begins with a word of its own, and nothing before it.
      let later = state;
      for (let t = 0.5; later.phase !== "play" && t < 30; t += 0.05) later = tickBanners(later, t).state;
      expect(later.right).toBe(1);
      expect(later.phase).toBe("play");
      expect(later.was).toEqual([]);
      for (const round of [1, 2]) {
        const other = tickBanners(startBanners(round, seed, 0), 0.5).state;
        expect(chooseBanner(other, bannersNext(other)!).state.was).toEqual([]);
      }
    }
  });
});
