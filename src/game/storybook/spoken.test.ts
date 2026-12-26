import { describe, expect, it } from "vitest";
import { PAGES, pageOf } from "./pages";
import { spokenPieces } from "./spoken";

describe("a page read aloud", () => {
  it("is read from the name to the best friend, one sentence after another", () => {
    const page = { ...pageOf("olive"), says: "Hoo-hoo!", loves: "berries", goodAt: "sorting", friend: "bruno", fact: "Owls hoot.", title: "One Berry", story: [["A.", "B."], ["C!"]] };
    expect(spokenPieces(page)).toEqual([
      { id: "name", text: "Olive the Owl, from Rainbow Forest." },
      { id: "says", text: 'Olive says "Hoo-hoo!"' },
      { id: "loves", text: "Olive loves berries." },
      { id: "goodAt", text: "Olive is good at sorting." },
      { id: "title", text: "One Berry." },
      { id: "story-0-0", text: "A." },
      { id: "story-0-1", text: "B." },
      { id: "story-1-0", text: "C!" },
      { id: "fact", text: "Did you know? Owls hoot." },
      { id: "friend", text: "Olive's best friend is Bruno the Bear." },
    ]);
  });

  it("does not put a full stop after a title that has an end of its own", () => {
    const page = pageOf("olive");
    const titleOf = (title: string) => spokenPieces({ ...page, title }).find((piece) => piece.id === "title")?.text;
    expect(titleOf("Who Is It?")).toBe("Who Is It?");
    expect(titleOf("Boing!")).toBe("Boing!");
    expect(titleOf("One, Two, Three")).toBe("One, Two, Three.");
  });

  it("has a name of its own for every piece of every page, and none too long to be read in one breath", () => {
    for (const page of PAGES) {
      const pieces = spokenPieces(page);
      expect(new Set(pieces.map((piece) => piece.id)).size).toBe(pieces.length);
      // Some browsers' voices fall silent after about a quarter of a minute.
      for (const { text } of pieces) expect(text.length, text).toBeLessThan(230);
    }
  });
});
