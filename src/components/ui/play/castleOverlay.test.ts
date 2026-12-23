import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { startActivity, tickActivity, type ActivityGame } from "@/game/logic/activities";
import { IDLE } from "@/game/logic/kart";
import type { ActivitySession } from "@/game/state/gameStore";
import { CASTLE_GAMES, type CastleGameId } from "@/game/world/types";
import { ActivityOverlay } from "./ActivityOverlay";

/** The game being played and the kind of screen are handed to the overlay here: rendered to text, the stores answer with how they started. */
const shown = vi.hoisted(() => ({ touch: true, game: {} as Record<string, unknown> }));

vi.mock("@/game/state/gameStore", async (importOriginal) => {
  const real = await importOriginal<typeof import("@/game/state/gameStore")>();
  type State = ReturnType<typeof real.useGameStore.getInitialState>;
  const held = (): State => ({ ...real.useGameStore.getInitialState(), phase: "playing", ...shown.game }) as State;
  const useGameStore = Object.assign(<T>(pick: (state: State) => T): T => pick(held()), real.useGameStore);
  return { ...real, useGameStore };
});
vi.mock("../hooks/useTouchMode", () => ({ useTouchMode: () => shown.touch }));

const FAR = { x: 0, z: 72 };
/** A game of the castle some moments after it starts, with some of its state changed. */
function playing(id: CastleGameId, round = 1, change: object = {}, status: ActivitySession["status"] = "playing"): ActivitySession {
  let game = startActivity(id, round, 4, 0);
  for (let i = 1; i <= 30; i++) game = tickActivity(game, i / 30, { ...IDLE, milo: FAR }).game;
  return { id, round, game: { ...game, state: { ...game.state, ...change } } as ActivityGame, status, leaving: false };
}
function overlay(session: ActivitySession, touch = true): string {
  shown.touch = touch;
  shown.game = { activity: session };
  return renderToStaticMarkup(createElement(ActivityOverlay));
}
const STANDING = ["spelling", "rhyming", "telling", "shelving"] as const;

describe("a game of the castle on the screen", () => {
  it("has its buttons along the bottom and its card above, in the games played standing up", () => {
    for (const id of STANDING) for (const touch of [true, false]) {
      const html = overlay(playing(id), touch);
      expect(html, id).toMatch(/<div class="activity__call"[^>]*><div class="castle-card"/);
      expect(html.slice(html.indexOf("activity__foot")), id).toContain('class="castle-pad"');
      expect(html, id).not.toContain('class="drives');
      // Who plays with keys is told which.
      expect(html.includes("hints--action"), id).toBe(!touch);
    }
  });

  it("has the reins on a touch screen and on a computer in the two games that are ridden, with room kept for them", () => {
    for (const id of ["galloping", "reading"] as const) for (const touch of [true, false]) {
      const html = overlay(playing(id), touch);
      expect(html, id).toContain('class="drives reins"');
      expect(html, id).toContain('data-steering="drive"');
      expect(html, id).not.toContain('class="castle-pad"');
      expect(html.match(/Whoa/g)!.length, id).toBe(touch ? 1 : 2);
    }
    expect(overlay(playing("reading"))).toContain('class="castle-card"');
    // In the Gallop there are the laps and the place, and no card until somebody is lost.
    const race = overlay(playing("galloping"));
    expect(race).toContain('class="race"');
    expect(race).not.toMatch(/class="(castle-card|task)"/);
    expect(overlay(playing("galloping", 1, { phase: "race", astray: true }))).toMatch(/class="task".*This way round!.*task__way/);
  });

  it("has the arrow on the order's card once the help is there", () => {
    expect(overlay(playing("reading"))).not.toContain("task__way");
    expect(overlay(playing("reading", 1, { lit: true }))).toMatch(/castle-card.*task__way/);
  });

  it("puts all of it away once a round is over, for what comes next", () => {
    for (const id of CASTLE_GAMES) {
      const html = overlay(playing(id, 1, { phase: "done" }, "round-complete"));
      expect(html, id).toContain("choices__pick");
      expect(html, id).not.toMatch(/castle-pad|castle-card|class="drives/);
    }
  });
});
