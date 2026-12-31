import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Said } from "./MinigameOverlay";

const said = (tone: "correct" | "wrong", line: string) => renderToStaticMarkup(createElement(Said, { tone, line }));

describe("what is said about a piece on the play mat", () => {
  it("keeps the words together in one piece, beside the star where the piece was right", () => {
    expect(said("correct", "Great job! Red goes with red!")).toMatch(/^<span data-result="correct"><svg.*<\/svg><bdi class="cheer__words">.*Great job!.*Red goes with red!.*<\/bdi><\/span>$/);
  });

  it("has no star for another try, and no less to read", () => {
    const words = said("wrong", "Let us try another basket!");
    expect(words).not.toContain("<svg");
    expect(words).toContain("Let us try another basket!");
  });

  it("marks a line as well that would take three lines in big letters, each sentence on its own", () => {
    for (const line of ["Wonderful! Yellow goes with yellow!", "Yes! Three berries! One, two, three."]) expect(said("correct", line), line).not.toContain("data-long");
    for (const line of ["Yes! Three take away one is two!", "Hooray! A beach ball floats. Up it goes!"]) expect(said("correct", line), line).toContain("data-long");
    // A sentence alone breaks where it likes, and has room in big letters.
    expect(said("wrong", "That tray has two empty holes.")).not.toContain("data-long");
  });

  it("marks a long line, which is set smaller on a phone", () => {
    expect(said("wrong", "Hop!")).not.toContain("data-long");
    expect(said("wrong", "That is a big one! Look for the basket that has room for all of these berries!")).toContain("data-long");
  });
});
