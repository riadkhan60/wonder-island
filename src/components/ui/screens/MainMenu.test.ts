import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useGameStore } from "@/game/state/gameStore";
import type { WorldId } from "@/game/world/types";
import type { ButtonProps } from "../kit/Button";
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

/** Whether the player is using fingers. */
const fingers = vi.hoisted(() => ({ touch: false }));
vi.mock("../hooks/useTouchMode", () => ({ useTouchMode: () => fingers.touch }));

/** The buttons, each as it is but remembered in the order in which they are met. */
const buttons = vi.hoisted(() => ({ all: [] as unknown[] }));
vi.mock("../kit/Button", async (importOriginal) => {
  const real = await importOriginal<typeof import("../kit/Button")>();
  const { createElement: make } = await import("react");
  return { ...real, Button: (props: ButtonProps) => (buttons.all.push(props), make(real.Button, props)) };
});

/** The title screen as text, while Milo is in the given world. */
function titleScreen(world: WorldId): string {
  shown.world = world;
  buttons.all = [];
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

describe("the title screen's three ways on", () => {
  beforeEach(() => useGameStore.setState(useGameStore.getInitialState(), true));

  /** The words and names of the big buttons, in the order in which they are met. */
  const ways = (html: string) => {
    const go = html.slice(html.indexOf('class="menu__go"'));
    return [...go.slice(0, go.indexOf("</div>")).matchAll(/<button[^>]*>.*?<\/button>/g)].map(([button]) => ({
      name: button.match(/aria-label="([^"]*)"/)?.[1] ?? null,
      words: button.replace(/<svg.*?<\/svg>/g, "").replace(/<[^>]*>/g, ""),
    }));
  };

  it("are playing, the worlds and the storybook, which keep their names where a small screen shows only their pictures", () => {
    expect(ways(titleScreen("forest"))).toEqual([
      { name: null, words: "Play" },
      { name: "Worlds", words: "Worlds" },
      { name: "Storybook", words: "Storybook" },
    ]);
  });

  it("have pictures in colour, which a child tells apart at a glance", () => {
    const html = titleScreen("forest");
    for (const name of ["Worlds", "Storybook"]) {
      const from = html.indexOf(`aria-label="${name}"`);
      const picture = html.slice(from, html.indexOf("</svg>", from));
      expect(picture, name).toContain('class="sticker"');
      expect(new Set(picture.match(/fill="#[0-9a-f]{3,6}"/g)).size, name).toBeGreaterThan(3);
    }
    // Milo looks out of the storybook.
    expect(html.slice(html.indexOf('aria-label="Storybook"'))).toMatch(/^[^>]*><svg.*?data-milo/);
  });

  it("each open what they say", () => {
    titleScreen("forest");
    const press = (name: string) => (buttons.all as ButtonProps[]).find((button) => button["aria-label"] === name)!.onClick!({} as never);
    press("Storybook");
    expect(useGameStore.getState().panel).toBe("storybook");
    press("Worlds");
    expect(useGameStore.getState().panel).toBe("worlds");
    // Still at the title: closing the book leads back to it.
    expect(useGameStore.getState().phase).toBe("menu");
  });
});

describe("the title screen for a player with a keyboard", () => {
  beforeEach(() => {
    fingers.touch = false;
    useGameStore.setState(useGameStore.getInitialState(), true);
  });

  /** The words of the button at which the keyboard stands when the title comes up. */
  const ready = (html: string) => [...html.matchAll(/<button[^>]*autofocus[^>]*>.*?<\/button>/g)].map(([button]) => button.replace(/<[^>]*>/g, ""));

  it("stands ready at Play, so that Enter or Space begins the game", () => {
    expect(ready(titleScreen("forest"))).toEqual(["Play"]);
  });

  it("leaves the keyboard alone inside another page, which may be using it: the browser would refuse, and complain", () => {
    vi.stubGlobal("parent", {});
    try {
      expect(ready(titleScreen("forest"))).toEqual([]);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("marks no button for a finger, which would only see a ring around it", () => {
    fingers.touch = true;
    expect(ready(titleScreen("forest"))).toEqual([]);
  });
});
