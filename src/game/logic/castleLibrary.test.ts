import { describe, expect, it } from "vitest";
import { LIBRARY, chooseBook, libraryNext, startLibrary, tickLibrary, type LibraryState } from "./castleLibrary";
import { TITLES } from "./storyWords";

const begun = (round: number, seed: number) => tickLibrary(startLibrary(round, seed, 0), 0.05).state;
const sorted = (books: readonly string[]) => [...books].sort();
const books = (s: LibraryState) => s.trolley.filter((b): b is string => b !== null);
const put = (state: LibraryState) => {
  let s = state;
  while (s.phase === "play") s = chooseBook(s, libraryNext(s)!).state;
  return s;
};

describe("The Castle Library", () => {
  it("first brings four books that begin with four different letters, not in their order already", () => {
    const seen = new Set<string>();
    for (let seed = 0; seed < 300; seed++) {
      const s = startLibrary(1, seed, 0);
      expect(s.task).toBe("first");
      expect(s.shelf).toEqual([]);
      expect(s.trolley).toHaveLength(4);
      expect(new Set(books(s).map((b) => b[0])).size).toBe(4);
      expect(s.trolley).not.toEqual(sorted(books(s)));
      for (const b of books(s)) {
        expect(TITLES).toContain(b);
        seen.add(b);
      }
      expect(put(s).shelf).toEqual(sorted(books(s)));
    }
    expect(seen.size).toBe(TITLES.length);
  });

  it("then has four on the shelf in their order, and one more that belongs between, before or after them", () => {
    for (let seed = 0; seed < 300; seed++) {
      const s = startLibrary(2, seed, 0);
      expect(s.task).toBe("gap");
      expect(s.shelf).toHaveLength(4);
      expect(s.shelf).toEqual(sorted(s.shelf));
      expect(s.trolley).toHaveLength(1);
      expect(new Set([...s.shelf, ...books(s)].map((b) => b[0])).size).toBe(5);
      const gap = libraryNext(s)!;
      expect([...s.shelf.slice(0, gap), books(s)[0], ...s.shelf.slice(gap)]).toEqual(sorted([...s.shelf, books(s)[0]]));
      const done = put(s);
      expect(done.shelf).toEqual(sorted([...s.shelf, books(s)[0]]));
      expect(books(done)).toEqual([]);
    }
  });

  it("then brings books that begin alike, so that it is the second letter that tells", () => {
    const letters = new Set<string>();
    for (let seed = 0; seed < 300; seed++) {
      const s = startLibrary(3, seed, 0);
      expect(s.task).toBe("second");
      const all = books(s);
      expect(all).toHaveLength(4);
      const count = all.map((b) => all.filter((other) => other[0] === b[0]).length);
      expect(Math.max(...count)).toBeGreaterThanOrEqual(3);
      letters.add(all[count.indexOf(Math.max(...count))][0]);
      // No two of them begin with the same two letters: the third is never needed.
      expect(new Set(all.map((b) => b.slice(0, 2))).size).toBe(4);
      expect(s.trolley).not.toEqual(sorted(all));
      expect(put(s).shelf).toEqual(sorted(all));
    }
    expect(letters.size).toBeGreaterThanOrEqual(6);
  });

  it("says of a book that comes later which it was, and which of the others comes sooner", () => {
    for (const round of [1, 3]) for (let seed = 0; seed < 40; seed++) {
      const s = begun(round, seed);
      const right = libraryNext(s)!;
      const wrong = [0, 1, 2, 3].find((at) => at !== right)!;
      const step = chooseBook(s, wrong);
      expect(step.events).toEqual([{ type: "later", task: s.task, book: s.trolley[wrong], sooner: s.trolley[right] }]);
      expect(step.state).toMatchObject({ shelf: [], trolley: s.trolley, shook: { place: wrong, at: s.played } });
      expect(s.trolley[wrong]! > s.trolley[right]!).toBe(true);
    }
  });

  it("says of a gap that is not the book's which of the books beside it is the matter, and that is true", () => {
    for (let seed = 0; seed < 60; seed++) {
      const s = begun(2, seed);
      const right = libraryNext(s)!;
      for (let gap = 0; gap <= 4; gap++) {
        if (gap === right) continue;
        const event = chooseBook(s, gap).events[0];
        expect(event.type).toBe("gap");
        if (event.type !== "gap") continue;
        const book = s.trolley[0]!;
        expect(event.book).toBe(book);
        expect(event.side === "before" ? book < event.beside : book > event.beside, `${book} ${event.side} ${event.beside}`).toBe(true);
        // It is the book right beside the gap, on the side it should have gone.
        expect(event.beside).toBe(event.side === "before" ? s.shelf[gap - 1] : s.shelf[gap]);
      }
    }
  });

  it("puts a book up, and tells of the whole shelf when it is full", () => {
    let s = begun(1, 2);
    const all = sorted(books(s));
    for (let i = 0; i < 4; i++) {
      const at = libraryNext(s)!;
      expect(s.trolley[at]).toBe(all[i]);
      const step = chooseBook(s, at);
      expect(step.events[0]).toEqual({ type: "shelve", book: all[i], place: i, left: 3 - i });
      if (i === 3) expect(step.events[1]).toEqual({ type: "shelved", task: "first", shelf: all, right: 1, left: LIBRARY.turns[0] - 1 });
      s = step.state;
      expect(s.moved).toBe(s.played);
      expect(s.trolley[at]).toBeNull();
      expect(chooseBook(s, at).events).toEqual([]);
    }
    expect(s.phase).toBe("rest");
  });

  it("asks without saying which comes first, and brings no book twice in a round", () => {
    for (const round of [1, 2, 3]) for (let seed = 0; seed < 60; seed++) {
      const opening = tickLibrary(startLibrary(round, seed, 0), 0.05);
      let s = opening.state;
      expect(opening.events).toEqual([{ type: "ask", task: s.task, book: round === 2 ? s.trolley[0] : "", first: true }]);
      const all = [...s.shelf, ...books(s)];
      while (s.phase !== "finish") {
        s = put(s);
        while (s.phase === "rest") s = tickLibrary(s, s.time + 0.1).state;
        if (s.phase === "play") all.push(...s.shelf, ...books(s));
      }
      expect(new Set(all).size, `round ${round}, seed ${seed}`).toBe(all.length);
    }
  });
});
