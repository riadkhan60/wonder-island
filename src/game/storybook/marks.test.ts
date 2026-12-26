import { describe, expect, it } from "vitest";
import { NEW_BOOK, markRead, openAt, sanitizeBook } from "./marks";

describe("what has been read, and where the book was closed", () => {
  it("starts with nothing read", () => {
    expect(NEW_BOOK).toEqual({ read: [], page: null });
  });

  it("remembers every page once", () => {
    const one = markRead(NEW_BOOK, "olive");
    expect(one).toEqual({ read: ["olive"], page: null });
    expect(markRead(one, "olive")).toBe(one);
    expect(markRead(one, "pip").read).toEqual(["olive", "pip"]);
    expect(NEW_BOOK.read).toEqual([]);
  });

  it("remembers the page it was open at", () => {
    const open = openAt(NEW_BOOK, "olive");
    expect(open).toEqual({ read: [], page: "olive" });
    expect(openAt(open, "olive")).toBe(open);
  });

  it("does not remember what is not in the book", () => {
    expect(markRead(NEW_BOOK, "nobody")).toBe(NEW_BOOK);
    expect(openAt(NEW_BOOK, "nobody")).toBe(NEW_BOOK);
  });

  it("keeps what is good of anything that was saved", () => {
    expect(sanitizeBook({ read: ["olive", "milo", "pony-domino", "lamb-blue-1"], page: "pip" })).toEqual({ read: ["olive", "milo", "pony-domino", "lamb-blue-1"], page: "pip" });
    expect(sanitizeBook({ read: ["olive", "olive", 7, null, "nobody", "constructor", "pip"], page: "nobody" })).toEqual({ read: ["olive", "pip"], page: null });
    for (const broken of [undefined, null, 3, "olive", [], {}, { read: "olive" }, { read: { 0: "olive" }, page: 4 }]) expect(sanitizeBook(broken)).toEqual(NEW_BOOK);
  });
});
