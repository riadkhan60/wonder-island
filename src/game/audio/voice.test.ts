import { describe, expect, it } from "vitest";
import { feedbackLine, MINIGAMES, SMALL_LETTERS } from "../logic/minigames";
import { speakableText } from "./voice";

describe("speakableText", () => {
  it("drops emoji so the voice does not read out symbol names", () => {
    expect(speakableText("⭐ You found a star! 🎉")).toBe("You found a star!");
  });

  it("reads a score like 3 / 10 as '3 of 10'", () => {
    expect(speakableText("3 / 10")).toBe("3 of 10");
  });

  it("collapses the gaps left behind", () => {
    expect(speakableText("Pip found!   1 / 3")).toBe("Pip found! 1 of 3");
  });

  it("returns an empty string for emoji-only text", () => {
    expect(speakableText("🌈✨")).toBe("");
  });

  it("says a small letter by its name, so that 'small a' is never read as the word 'a'", () => {
    expect(speakableText("Yes! Big A and small a!")).toBe("Yes! Big A and small A!");
    expect(speakableText("Great job! Big G and small g!")).toBe("Great job! Big G and small G!");
  });

  it("says every small letter of Dusty's game by its name", () => {
    for (const [capital, small] of Object.entries(SMALL_LETTERS)) {
      const line = feedbackLine("lowercase", "correct", { itemKind: capital, targetKind: capital, itemShows: [small] });
      expect(line).toContain(`small ${small}!`);
      expect(speakableText(line)).toContain(`Big ${capital} and small ${capital}!`);
    }
  });

  it("leaves the word 'a' alone everywhere else", () => {
    const wrong = feedbackLine("lowercase", "wrong", { itemKind: "B", targetKind: "A" });
    expect(wrong).toContain("a big A");
    expect(speakableText(wrong)).toBe(wrong);
    expect(speakableText(MINIGAMES.lowercase.instruction)).toBe(MINIGAMES.lowercase.instruction);
    expect(speakableText("A small star is hiding by a small rock.")).toBe("A small star is hiding by a small rock.");
  });
});
