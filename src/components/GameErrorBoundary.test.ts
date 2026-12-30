import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { StillAsleep, whyAsleep } from "./GameErrorBoundary";

/** As the bundler says that a script did not come over the net. */
const brokenOff = Object.assign(new Error("Failed to load chunk /_next/static/chunks/game.js"), { name: "ChunkLoadError" });

const words = (error: unknown) => renderToStaticMarkup(createElement(StillAsleep, { why: whyAsleep(error) }));

describe("the card for a game that does not start", () => {
  it("speaks of the internet where the game's code never came", () => {
    expect(words(brokenOff)).toContain("internet");
    expect(words(brokenOff)).not.toContain("newer browser");
  });

  it("speaks of the browser where the code came and could not run", () => {
    for (const error of [new Error("Error creating WebGL context."), new SyntaxError("Unexpected token"), undefined, "odd"]) {
      expect(words(error), String(error)).toContain("newer browser");
      expect(words(error), String(error)).not.toContain("internet");
    }
  });

  it("is calm, asks for a grown-up, and always offers another try", () => {
    for (const error of [brokenOff, new Error("no WebGL")]) {
      expect(words(error)).toContain("The island is still asleep");
      expect(words(error)).toContain("Ask a grown-up");
      expect(words(error)).toMatch(/<button[^>]*>.*Try again<\/button>/);
    }
  });
});
