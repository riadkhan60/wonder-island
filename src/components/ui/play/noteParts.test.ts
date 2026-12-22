import { describe, expect, it } from "vitest";
import { noteParts } from "./noteParts";

describe("the two parts of a note for something just found", () => {
  it("keeps the count apart from the words before it", () => {
    expect(noteParts("Cheddar found!  5 / 5")).toEqual({ words: "Cheddar found!", count: "5 / 5" });
  });

  it("takes a note that is only a count as a count", () => {
    expect(noteParts("20 / 20")).toEqual({ words: "", count: "20 / 20" });
    expect(noteParts("3 / 6")).toEqual({ words: "", count: "3 / 6" });
  });

  it("leaves a note without a count as it is", () => {
    expect(noteParts("Hello, Milo!")).toEqual({ words: "Hello, Milo!", count: "" });
  });

  it("only takes a count from the end", () => {
    expect(noteParts("1 / 2 of the way")).toEqual({ words: "1 / 2 of the way", count: "" });
  });

  it("loses nothing: the parts put back together are the note", () => {
    for (const text of ["Cheddar found!  5 / 5", "Pip found!  1 / 3", "20 / 20", "Hello, Milo!"]) {
      const { words, count } = noteParts(text);
      expect([words, count].filter(Boolean).join("  ")).toBe(text);
    }
  });
});
