import { createElement, isValidElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { startActivity, tickActivity, type ActivityGame } from "@/game/logic/activities";
import { IDLE, type KartInput } from "@/game/logic/kart";
import type { ActivitySession } from "@/game/state/gameStore";
import { MINIGAMES } from "@/game/logic/minigames";
import { AIRFIELD_GAMES, type ActionGameId, type AirfieldGameId, type CityGameId } from "@/game/world/types";
import { readyCity, STANDING } from "@/test/cityGames";
import { ActivityOverlay } from "./ActivityOverlay";
import { standsBeside } from "./actionPad";
import { cityTask } from "./cityPad";
import { Lever, PlankButtons } from "./LeverPad";

/**
 * Rendered to text, the store answers with the state it started with, so the
 * game being played and the kind of screen are handed to the overlay here
 * instead.
 */
const shown = vi.hoisted(() => ({ touch: true, game: {} as Record<string, unknown> }));

vi.mock("@/game/state/gameStore", async (importOriginal) => {
  const real = await importOriginal<typeof import("@/game/state/gameStore")>();
  type State = ReturnType<typeof real.useGameStore.getInitialState>;
  const held = (): State => ({ ...real.useGameStore.getInitialState(), phase: "playing", ...shown.game }) as State;
  const useGameStore = Object.assign(<T>(pick: (state: State) => T): T => pick(held()), real.useGameStore);
  return { ...real, useGameStore };
});

vi.mock("../hooks/useTouchMode", () => ({ useTouchMode: () => shown.touch }));

const STEP = 1 / 60;
const FAR = { x: 0, z: -400 };

/** A game out in the world a moment after it starts, in a round being played. */
function playing(id: ActionGameId, round = 1): ActivitySession {
  const game = tickActivity(startActivity(id, round, 4, 0), STEP, { ...IDLE, milo: FAR }).game;
  return { id, round, game, status: "playing", leaving: false };
}

/** Bridge Builder with the digger driven up the new road to the first ditch, and Hazel's planks on offer. */
function atTheDitch(round = 1): ActivitySession {
  const go: KartInput = { ...IDLE, throttle: 1 };
  let game: ActivityGame = startActivity("bridging", round, 4, 0);
  for (let t = STEP; t < 90; t += STEP) {
    game = tickActivity(game, t, { ...go, milo: FAR }).game;
    if (game.id === "bridging" && game.state.phase === "choose") return { id: "bridging", round, game, status: "playing", leaving: false };
  }
  throw new Error("the digger never reached the ditch");
}

/** The overlay as text, on a touch screen or with a keyboard, with the game holding this session. */
function overlay(session: ActivitySession, touch = true): string {
  shown.touch = touch;
  shown.game = { activity: session };
  return renderToStaticMarkup(createElement(ActivityOverlay));
}

/** The names of the levers drawn, in the order they stand. */
function levers(html: string): string[] {
  const tags = html.match(/<button[^>]*>/g) ?? [];
  return tags.filter((tag) => /class="[^"]*\blever\b/.test(tag)).map((tag) => /aria-label="([^"]+)"/.exec(tag)?.[1] ?? "");
}

describe("a machine game on the screen", () => {
  it("shows the crane's three levers in Crane Stack, and no wheel or pedals", () => {
    const html = overlay(playing("stacking"));
    expect(html).toContain('class="levers" data-kind="crane"');
    expect(levers(html)).toEqual(["Swing left", "Swing right", "Lower"]);
    expect(html).not.toContain("drives");
  });

  it("shows the scale's two levers at the Weighbridge and the ramp's three at Ramp Roll", () => {
    const scale = overlay(playing("weighing"));
    expect(scale).toContain('class="levers" data-kind="scale"');
    expect(levers(scale)).toEqual(["Take one off", "Add a brick"]);
    const ramp = overlay(playing("rolling"));
    expect(ramp).toContain('class="levers" data-kind="ramp"');
    expect(levers(ramp)).toEqual(["Lower", "Higher", "Let go"]);
  });

  it("puts no levers over Pipe Tunnels, where the pipes themselves are tapped", () => {
    const html = overlay(playing("piping"));
    expect(levers(html)).toEqual([]);
    expect(html).not.toContain('class="levers"');
    expect(html).not.toContain("drives");
  });

  it("tells the styles which machine is worked, so the friend's words can sit clear of it", () => {
    expect(overlay(playing("stacking"))).toContain('data-machine="crane"');
    expect(overlay(playing("weighing"))).toContain('data-machine="scale"');
    expect(overlay(playing("rolling"))).toContain('data-machine="ramp"');
    expect(overlay(playing("piping"))).toContain('data-machine="pipes"');
    expect(overlay(playing("digging"))).not.toContain("data-machine");
    expect(overlay(playing("bridging"))).not.toContain("data-machine");
  });

  it("takes the levers away, and the mark with them, once the round is over", () => {
    const html = overlay({ ...playing("rolling"), status: "round-complete" });
    expect(levers(html)).toEqual([]);
    expect(html).not.toContain("data-machine");
    expect(html).toContain('class="choices"');
  });

  it("shows the levers with a keyboard too, beside the keys that work them, and no key card on a touch screen", () => {
    const keys = overlay(playing("stacking"), false);
    expect(levers(keys)).toEqual(["Swing left", "Swing right", "Lower"]);
    expect(keys).toContain("hints--action");
    expect(overlay(playing("stacking"), true)).not.toContain("hints--action");
  });
});

describe("the digger's games on the screen", () => {
  it("gives the digger its wheel, both pedals and Scoop in Digger Dig", () => {
    const html = overlay(playing("digging"));
    expect(html).toContain('class="drives" data-kind="dig"');
    expect(html).toContain("pedal--go");
    expect(html).toContain("pedal--brake");
    expect(levers(html)).toEqual(["Scoop"]);
    expect(html).toMatch(/<button[^>]*class="[^"]*\blever--scoop\b[^"]*\bdrives__scoop\b/);
  });

  it("puts the arrow on Digby's card while the way to the sand pile or the truck is lit, and from the start for the first scoop of all", () => {
    expect(overlay(playing("digging"))).toContain("task__way");
    const asked = playing("digging", 2);
    if (asked.game.id !== "digging") throw new Error("not the digger's game");
    const heard: ActivitySession = { ...asked, game: { ...asked.game, state: { ...asked.game.state, said: true } } };
    const card = /<div[^>]*class="[^"]*\btask\b[^"]*"[^>]*>/;
    expect(overlay(heard)).toMatch(card);
    expect(overlay(heard)).not.toContain("task__way");
    for (const bucket of ["empty", "full"] as const) {
      const lit: ActivitySession = { ...heard, game: { ...asked.game, state: { ...asked.game.state, said: true, lit: true, bucket } } };
      const html = overlay(lit);
      expect(html, bucket).toMatch(card);
      expect(html.match(/class="task__way"/g)?.length, bucket).toBe(1);
    }
    // Hazel's card shows the way to the first ditch from the start; no other town game has a way to show, whatever its state holds.
    for (const id of ["stacking", "weighing", "rolling", "piping"] as const) expect(overlay(playing(id)), id).not.toContain("task__way");
  });

  it("keeps the room at the bottom that a kart's pad takes", () => {
    expect(overlay(playing("digging"))).toContain('data-steering="drive"');
    expect(overlay(playing("bridging"))).toContain('data-steering="drive"');
  });

  it("drives to the ditch with a kart's wheel and pedals, and no Scoop", () => {
    const html = overlay(playing("bridging"));
    expect(html).toContain('class="drives" data-kind="drive"');
    expect(levers(html)).toEqual([]);
  });

  it("offers Hazel's three planks at the ditch in place of the wheel and pedals", () => {
    const html = overlay(atTheDitch());
    expect(html.match(/<button[^>]*class="[^"]*\bplanks__pick\b/g)?.length).toBe(3);
    expect(html).not.toContain("drives");
  });
});

describe("the city's games on the screen", () => {
  /** One of the city's games that has just asked. */
  const city = (id: CityGameId, round = 1): ActivitySession => ({ id, round, game: readyCity(id, round, 5), status: "playing", leaving: false });

  it("has the bench's own buttons along the bottom, and the friend's card beside it for as long as the game is there", () => {
    for (const id of STANDING) {
      const session = city(id);
      const html = overlay(session);
      expect(html, id).toContain("city-pad");
      expect(html, id).toMatch(/<div class="activity"[^>]*data-bench=""/);
      expect(html, id).not.toMatch(/data-steering|data-machine|class="drives|class="hints/);
      const task = cityTask(session.game)!;
      expect(html, id).toContain(`<span class="task__words">${task.words!.replace(/'/g, "&#x27;")}</span>`);
      // When the round is won there is nothing more to press; and the words stay where they were.
      const won = overlay({ ...session, status: "round-complete" });
      expect(won, id).not.toContain("city-pad");
      expect(won, id).toMatch(/data-bench=""/);
      expect(won, id).toContain("choices__pick");
    }
    expect(overlay(playing("stacking"))).not.toContain("data-bench");
  });

  it("keeps Arlo's card and words beside his skittles in the same way, for they are there to be counted", () => {
    expect(overlay(playing("skittles"))).toContain('data-bench=""');
    // And no lamb is behind Lola's card, however they run.
    expect(overlay(playing("herding"))).toContain('data-bench=""');
    expect(overlay(playing("parking"))).not.toContain("data-bench");
  });

  it("tells the keys that have no button of their own, and only where there is a keyboard", () => {
    const html = overlay(city("gearing"), false);
    expect(html).toMatch(/class="hints[^"]*"/);
    expect(html).toContain("Bigger gear");
    // Everything the light's court needs is written on its buttons.
    expect(overlay(city("beaming", 2), false)).not.toMatch(/class="hints/);
  });

  it("has the racer's wheel, Back, Go and Hop in the Hover Cup, with the room at the bottom that a kart's pad takes", () => {
    const html = overlay(city("hovering"));
    expect(html).toContain('data-steering="drive"');
    expect(html).toContain('data-kind="hover"');
    expect(html).toContain("hover-hop");
    expect(html).not.toMatch(/data-kind="drive"|data-bench|city-pad/);
    expect(html).toContain("Lap 1 of 2");
    expect(overlay(city("hovering"), false)).toMatch(/class="hints[\s\S]*Hop<\/li>/);
  });
});

/** Every element in what a component hands back, itself first: its buttons can be pressed here without a browser. */
function elements(node: unknown): { props: Record<string, unknown> }[] {
  if (Array.isArray(node)) return node.flatMap(elements);
  if (!isValidElement(node)) return [];
  const props = node.props as Record<string, unknown>;
  return [{ props }, ...elements(props.children)];
}

describe("pressing what a machine game shows", () => {
  it("lays the plank that is tapped", () => {
    const answerActivity = vi.fn();
    shown.game = { answerActivity };
    const planks = [3, 5, 4].map((length) => ({ length, numbered: true, look: "plain" as const, ready: true }));
    const picks = elements(PlankButtons({ planks })).filter(({ props }) => typeof props.onClick === "function");
    expect(picks).toHaveLength(3);
    (picks[1].props.onClick as () => void)();
    expect(answerActivity.mock.calls).toEqual([[5]]);
  });

  it("sends a lever's press to the game", () => {
    const pressActivity = vi.fn();
    shown.game = { pressActivity };
    const lever = { press: "scoop" as const, label: "Scoop", icon: "scoop" as const, glow: false, ready: true };
    const [drawn] = elements(Lever({ lever, look: "scoop" }));
    const down = { pointerType: "touch", button: 0, preventDefault: vi.fn(), currentTarget: { setAttribute: vi.fn(), removeAttribute: vi.fn() } };
    (drawn.props.onPointerDown as (event: typeof down) => void)(down);
    expect(pressActivity.mock.calls).toEqual([["scoop"]]);
  });
});

describe("a game of Skylark Airfield on the screen", () => {
  /** A game of the airfield a moment after it starts, with some of its state changed. */
  const flying = (id: AirfieldGameId, change: object = {}, round = 1): ActivitySession => {
    const game = tickActivity(startActivity(id, round, 4, 0), STEP, { ...IDLE, milo: FAR }).game;
    return { id, round, game: { ...game, state: { ...game.state, ...change } } as ActivityGame, status: "playing", leaving: false };
  };
  const names = (html: string) => (html.match(/<button[^>]*>/g) ?? []).map((tag) => /aria-label="([^"]+)"/.exec(tag)?.[1] ?? "");

  it("gives Buttercup her wheel, Down, Up and Loop in Ring Race, with the room at the bottom that a kart's pad takes", () => {
    for (const touch of [true, false]) {
      const html = overlay(flying("zooming", { phase: "race" }), touch);
      expect(html).toContain('data-steering="drive"');
      expect(html).toContain('class="drives" data-kind="plane"');
      expect(names(html)).toEqual(["Steer left", "Steer right", "Fly down", "Fly up", "Loop the loop"]);
      expect(html.includes("hints--action")).toBe(!touch);
      expect(html).not.toContain("data-beside");
    }
  });

  it("lights the button that takes her to the next ring, and shows Amelia's call and the laps", () => {
    const { plane } = (flying("zooming").game as Extract<ActivityGame, { id: "zooming" }>).state;
    const lit = (change: object, state: object = {}) => {
      const html = overlay(flying("zooming", { phase: "race", calling: true, next: 0, plane: { ...plane, ...change }, ...state }));
      expect(html).toContain('class="race"');
      return (html.match(/<button[^>]*data-glow[^>]*>/g) ?? []).map((tag) => /aria-label="([^"]+)"/.exec(tag)?.[1] ?? "");
    };
    expect(lit({ yaw: plane.yaw + 0.8 })).toEqual(["Steer right"]);
    expect(lit({ yaw: plane.yaw - 0.8 })).toEqual(["Steer left"]);
    expect(lit({ y: plane.y + 12 })).toEqual(["Fly down"]);
    expect(lit({ y: plane.y - 12 })).toEqual(["Fly up"]);
    // Once he flies by himself nothing is lit.
    expect(lit({ y: plane.y - 12 }, { calling: false })).toEqual([]);
    const called = overlay(flying("zooming", { phase: "race", calling: true, called: 0, next: 0 }));
    expect(called).toContain('class="call"');
  });

  it("has the stick and one big button in the two games with something to press, and in Sky Drawing the stick alone", () => {
    const press = { drawing: [], posting: ["Let go of the parcel"], spotting: ["Click! Take a photo"] };
    for (const id of ["drawing", "posting", "spotting"] as const) {
      const touch = overlay(flying(id));
      expect(touch, id).toContain('class="stick"');
      expect(names(touch), id).toEqual(press[id]);
      expect(touch, id).toContain('data-steering="low"');
      expect(touch, id).not.toContain("hints--action");
      const keys = overlay(flying(id), false);
      expect(keys, id).not.toContain('class="stick"');
      expect(names(keys), id).toEqual(press[id]);
      expect(keys, id).toContain("hints--action");
    }
  });

  it("shows each friend's card, and Quinn's album on the plate", () => {
    const post = overlay(flying("posting", { said: true }));
    expect(post).toMatch(/class="activity__call"[^>]*><div class="clue" data-clue="shape"/);
    expect(post).not.toContain("album");
    const photo = overlay(flying("spotting", { said: true }));
    expect(photo).toMatch(/class="activity__call"[^>]*><div class="clue" data-clue="photo"/);
    // The album stands where the other games have their ticks, and there is one of the two.
    expect(photo).toMatch(/<header[^>]*>.*class="album".*<\/header>/);
    expect(photo).not.toContain('class="tally"');
    for (const id of ["drawing", "landing", "balancing"] as const) expect(overlay(flying(id, { said: true })), id).toContain('class="task"');
  });

  it("has what there is to pick from in the two played standing, with keys where there is a keyboard", () => {
    for (const id of ["landing", "balancing"] as const) {
      const html = overlay(flying(id, { said: true }), false);
      expect(html, id).toContain('class="fair-pad"');
      expect(html, id).toContain("hints--action");
      expect(html, id).not.toContain("data-steering");
    }
  });

  it("takes every button away once the round is over, and keeps the album to look at", () => {
    for (const id of AIRFIELD_GAMES) {
      const html = overlay({ ...flying(id), status: "round-complete" });
      expect(html, id).toContain('class="choices"');
      expect(html, id).not.toMatch(/class="(drives|low-pad|fair-pad)"/);
      expect(html, id).not.toContain("data-steering");
      expect(html.includes('class="album"'), id).toBe(id === "spotting");
      // Where its words stand does not change with it.
      expect(html.includes("data-beside"), id).toBe(standsBeside(id));
    }
  });
});

describe("the games that leave a column at the left for words and buttons", () => {
  it("say so to the styles for as long as they are there", () => {
    const beside = Object.keys(MINIGAMES).filter((id) => standsBeside(id as never));
    expect(beside.sort()).toEqual(["drawing", "landing", "posting", "putting", "spotting", "tiling", "tossing", "wheeling"]);
    for (const id of ["tossing", "drawing", "landing"] as const) {
      const game = startActivity(id, 1, 4, 0);
      expect(overlay({ id, round: 1, game, status: "playing", leaving: false }), id).toContain('data-beside=""');
    }
    const coaster = startActivity("coasting", 1, 4, 0);
    expect(overlay({ id: "coasting", round: 1, game: coaster, status: "playing", leaving: false })).not.toContain("data-beside");
  });
});
