import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { WorldId } from "@/game/world/types";
import { MainMenu } from "./MainMenu";

/**
 * Rendered to text, the stores answer with the state they started with, so
 * the world Milo is in is handed to the title screen here instead.
 */
const shown = vi.hoisted(() => ({ world: "forest" as WorldId }));

vi.mock("@/game/state/progressStore", async (importOriginal) => {
  const real = await importOriginal<typeof import("@/game/state/progressStore")>();
  const { getWorld } = await import("@/game/world/worlds");
  return { ...real, useWorld: () => getWorld(shown.world) };
});

/** The title screen as text, while Milo is in the given world. */
function titleScreen(world: WorldId): string {
  shown.world = world;
  return renderToStaticMarkup(createElement(MainMenu));
}

/** The words beside the Space key on the title screen's card of keys. */
function spaceKeyWords(html: string): string {
  const after = html.split(">Space</kbd>")[1];
  if (after === undefined) throw new Error("the title screen shows no Space key");
  return after.slice(0, after.indexOf("</li>"));
}

describe("the title screen's card of keys", () => {
  it("says Space swims Milo up when the world he is in is under the sea", () => {
    const html = titleScreen("reef");

    expect(html).toContain("Sparkle Reef");
    expect(spaceKeyWords(html)).toBe("Swim up");
  });

  it("says Space jumps when the world he is in is on land", () => {
    const html = titleScreen("moon");

    expect(html).toContain("Stardust Moon");
    expect(spaceKeyWords(html)).toBe("Jump");
  });
});
