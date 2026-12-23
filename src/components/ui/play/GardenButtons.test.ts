import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { startActivity, type ActivityGame } from "@/game/logic/activities";
import type { GardenGameId } from "@/game/world/types";
import { GardenButtons } from "./GardenButtons";
import { gardenPad } from "./gardenPad";

// The button of the whole game, which makes a soft tap as it is clicked, drawn so that it is told apart from a plain one.
vi.mock("../kit/Button", () => ({
  Button: ({ className, children }: { className?: string; children?: ReactNode }) => createElement("tapping-button", { class: className }, children),
}));

/** The buttons of a game as text, some way into it. */
function buttons(id: GardenGameId, round: number, changes: object = {}): string {
  const game = startActivity(id, round, 3, 0);
  return renderToStaticMarkup(createElement(GardenButtons, { pad: gardenPad({ ...game, state: { ...game.state, ...changes } } as ActivityGame)! }));
}
/** What the big button is drawn as. */
const big = (html: string) => /<([a-z-]+)[^>]*garden-pad__go/.exec(html)?.[1];

describe("the big button of the garden's games", () => {
  it("is a plain one for the drum, which sounds as it is touched: a tap as the finger lifts would be a beat too many", () => {
    for (const round of [1, 2]) expect(big(buttons("drumming", round, { phase: "turn" })), `${round}`).toBe("button");
  });

  it("taps like every other button when it plants, shines, cuts, serves or has the band play", () => {
    for (const [id, round] of [["planting", 1], ["doubling", 1], ["slicing", 2], ["slicing", 3], ["drumming", 3]] as const) expect(big(buttons(id, round)), id).toBe("tapping-button");
  });

  it("rests for the drum until it is the child's turn, and says what it is and which key taps it too", () => {
    const [waiting, turn] = [buttons("drumming", 1, { phase: "listen" }), buttons("drumming", 1, { phase: "turn" })];
    expect(waiting).toContain('aria-disabled="true"');
    expect(turn).not.toContain("aria-disabled");
    // It is there all the while: a finger still on it as the turn ends is felt to lift, and the keyboard keeps its place.
    for (const html of [waiting, turn]) expect(html).not.toMatch(/\sdisabled=""/);
    expect(turn).toContain("data-drum");
    expect(turn).toMatch(/>Tap</);
    expect(turn).toContain("Space");
  });
});
