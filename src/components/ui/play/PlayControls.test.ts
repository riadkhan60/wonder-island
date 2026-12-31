import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { newField, type FieldState } from "@/game/chapter/field";
import { hopIn, waitingKart } from "@/game/logic/freeDrive";
import { vehicleIn } from "@/game/logic/vehicles";
import type { WorldId } from "@/game/world/types";
import { getWorld } from "@/game/world/worlds";
import { rulesAt, styleRules } from "@/test/styles";
import { PlayControls } from "./PlayControls";

/**
 * Rendered to text, the stores answer with the state they started with, so
 * what the game holds, the world Milo is in and the kind of screen are handed
 * to the controls here instead.
 */
const shown = vi.hoisted(() => ({ world: "forest", touch: false, walked: false, game: {} as Record<string, unknown> }));

vi.mock("@/game/state/progressStore", async (importOriginal) => {
  const real = await importOriginal<typeof import("@/game/state/progressStore")>();
  const { getWorld: worldOf } = await import("@/game/world/worlds");
  return { ...real, useWorld: () => worldOf(shown.world as WorldId) };
});

vi.mock("@/game/state/gameStore", async (importOriginal) => {
  const real = await importOriginal<typeof import("@/game/state/gameStore")>();
  type State = ReturnType<typeof real.useGameStore.getInitialState>;
  const held = (): State => ({ ...real.useGameStore.getInitialState(), phase: "playing", ...shown.game }) as State;
  const useGameStore = Object.assign(<T>(pick: (state: State) => T): T => pick(held()), real.useGameStore);
  return { ...real, useGameStore };
});

vi.mock("@/game/state/settingsStore", async (importOriginal) => {
  const real = await importOriginal<typeof import("@/game/state/settingsStore")>();
  type State = ReturnType<typeof real.useSettingsStore.getState>;
  const useSettingsStore = Object.assign(<T>(pick: (state: State) => T): T => pick({ ...real.useSettingsStore.getState(), walked: shown.walked }), real.useSettingsStore);
  return { ...real, useSettingsStore };
});

vi.mock("../hooks/useTouchMode", () => ({ useTouchMode: () => shown.touch }));

/** The controls as text: in a world, on a touch screen or with a keyboard, with the game holding what is given. */
function controls(world: WorldId, touch: boolean, game: Record<string, unknown>): string {
  shown.world = world;
  shown.touch = touch;
  shown.game = game;
  return renderToStaticMarkup(createElement(PlayControls));
}

/** The world's vehicle standing in its bay, with Milo on his feet beside it. */
function beside(world: WorldId): Record<string, unknown> {
  const vehicle = vehicleIn(world);
  if (!vehicle) throw new Error(`nothing to drive in ${world}`);
  return { drive: waitingKart(vehicle.home, vehicle.roads, 0), nearKart: true };
}

/** The world's vehicle with Milo in its seat. */
function seated(world: WorldId): Record<string, unknown> {
  const parked = beside(world).drive as ReturnType<typeof waitingKart>;
  return { drive: hopIn(parked, 0).state, nearKart: false };
}

/** What a round button with these words holds, or null when no such button is on the screen. */
function inside(html: string, label: string): string | null {
  const found = new RegExp(`<button[^>]*aria-label="${label}"[^>]*>(.*?)</button>`).exec(html);
  return found ? found[1] : null;
}

describe("the play controls", () => {
  it("offers the digger beside the digger in Builder's Town, and the kart beside the kart in Turbo Canyon", () => {
    const town = controls("town", false, beside("town"));
    expect(town).toContain("Hop in the digger");
    expect(town).not.toContain("kart");
    const canyon = controls("canyon", false, beside("canyon"));
    expect(canyon).toContain("Hop in the kart");
    expect(canyon).not.toContain("digger");
  });

  it("says the same on a touch screen, where the round button carries a picture of the machine", () => {
    const town = controls("town", true, beside("town"));
    expect(inside(town, "Hop in the digger")).toContain("<path");
    expect(inside(town, "Hop in the kart")).toBeNull();
    const canyon = controls("canyon", true, beside("canyon"));
    expect(inside(canyon, "Hop in the kart")).toContain("<path");
    expect(inside(canyon, "Hop in the digger")).toBeNull();
    // Each machine has its own picture.
    expect(inside(town, "Hop in the digger")).not.toBe(inside(canyon, "Hop in the kart"));
  });

  it("lets Milo out of the machine he is in, by its name", () => {
    const town = controls("town", true, seated("town"));
    expect(inside(town, "Hop out of the digger")).toContain("<path");
    expect(inside(town, "Hop out of the kart")).toBeNull();
    const canyon = controls("canyon", true, seated("canyon"));
    expect(inside(canyon, "Hop out of the kart")).toContain("<path");
    expect(inside(canyon, "Hop out of the digger")).toBeNull();
  });

  it("keeps the pad of what he drives out of sight behind a card, for the thumb that stays on Go, and nothing else", () => {
    const html = controls("canyon", true, { ...seated("canyon"), panel: "settings" });
    expect(html).toMatch(/class="kart-pad" data-away/);
    expect(html).toContain("pedal--go");
    expect(html).not.toContain("Hop out");
    expect(controls("canyon", true, seated("canyon"))).not.toContain("data-away");
    // On foot, and with a keyboard, there is nothing to keep.
    expect(controls("canyon", true, { panel: "settings" })).toBe("");
    expect(controls("canyon", false, { ...seated("canyon"), panel: "settings" })).toBe("");
    expect(rulesAt(styleRules("hud.css"), 844, 390)[".kart-pad[data-away]"]).toEqual({ visibility: "hidden" });
  });

  it("gives the digger its Scoop, on the pad and among the keys, and the kart none", () => {
    const touch = controls("town", true, seated("town"));
    expect(touch).toContain('data-kind="dig"');
    expect(touch).toMatch(/drives__scoop" aria-label="Scoop"/);
    expect(touch).toContain("Hop out of the digger");
    expect(controls("town", false, seated("town"))).toContain("Scoop");
    expect(controls("canyon", true, seated("canyon"))).not.toContain("Scoop");
  });

  it("gives the hover racer its own pad and its own keys, with Hop, which jumps the canal, where a kart has a brake", () => {
    const touch = controls("city", true, seated("city"));
    expect(touch).toContain('data-kind="hover"');
    expect(touch).toContain("hover-hop");
    expect(touch).not.toContain('data-kind="drive"');
    expect(inside(touch, "Hop out of the racer")).toContain("<path");
    const keys = controls("city", false, seated("city"));
    expect(keys).toMatch(/Hop<\/li>/);
    expect(keys).toContain("Hop out");
    expect(keys).not.toContain("Brake");
    // The karts keep theirs.
    expect(controls("canyon", true, seated("canyon"))).not.toContain("hover");
    expect(controls("canyon", false, seated("canyon"))).toContain("Brake");
  });

  it("flies the plane with a pad and keys of her own, which change as she leaves the ground", () => {
    const at = (airborne: boolean) => {
      const { drive } = seated("airfield") as { drive: ReturnType<typeof waitingKart> };
      return { drive: { ...drive, kart: { ...drive.kart, airborne } }, nearKart: false };
    };
    const names = (html: string) => (html.match(/<button[^>]*>/g) ?? []).map((tag) => /aria-label="([^"]+)"/.exec(tag)?.[1] ?? "");
    const ground = controls("airfield", true, at(false));
    expect(ground).toContain('data-kind="plane"');
    expect(ground).not.toContain('data-kind="drive"');
    expect(names(ground)).toEqual(["Steer left", "Steer right", "Slow down", "", "Hop out of the plane"]);
    const air = controls("airfield", true, at(true));
    expect(names(air)).toEqual(["Steer left", "Steer right", "Fly down", "Fly up", "Loop the loop", "Jump out"]);
    // In the air it is the parachute that is pressed, on the ground the plane.
    expect(inside(air, "Jump out")).not.toBe(inside(ground, "Hop out of the plane"));
    const [low, high] = [controls("airfield", false, at(false)), controls("airfield", false, at(true))];
    expect(low).toMatch(/Go<\/li>/);
    expect(low).toContain("Hop out");
    expect(low).not.toMatch(/Loop|Brake/);
    expect(high).toMatch(/Up<\/li>/);
    expect(high).toMatch(/Loop<\/li>/);
    expect(high).toContain("Jump out");
    // The others keep theirs.
    for (const other of ["canyon", "city", "town"] as const) expect(controls(other, true, seated(other)), other).not.toContain('data-kind="plane"');
  });

  it("offers each ride of the fair to get on and, on it, nothing but the way off, in words, on a touch screen as with a keyboard", () => {
    expect(inside(controls("funfair", true, { nearFairRide: "helter" }), "Ride the big slide")).toContain("<path");
    expect(controls("funfair", false, { nearFairRide: "carousel" })).toContain("Ride the carousel");
    const ride = { id: "helter", since: 0, from: { x: 0, y: 0, z: 0 }, seat: 0, told: "in" };
    for (const touch of [true, false]) {
      const html = controls("funfair", touch, { fairRide: ride });
      expect([...html.matchAll(/<button/g)]).toHaveLength(1);
      expect(html).toContain("Hop off");
      // It stands in the corner where the thumb is, and not before the ride in the middle of the picture.
      expect(html).toMatch(/<button[^>]*class="[^"]*hop-off/);
      expect(html).not.toContain("talk-prompt");
      // The key that does it is named where there is a keyboard.
      expect(/<kbd[^>]*>E<\/kbd>/.test(html)).toBe(!touch);
    }
    // While a card is up there is nothing to press but the card.
    expect(controls("funfair", true, { fairRide: ride, panel: "settings" })).toBe("");
  });

  it("gives every world's helping job a round button with a picture on it", () => {
    for (const world of ["forest", "canyon", "town", "city", "funfair"] as const) {
      const html = controls(world, true, { nearbyJob: getWorld(world).job.spots[0].id });
      const buttons = [...html.matchAll(/<button[^>]*class="[^"]*pad__talk[^"]*"[^>]*>(.*?)<\/button>/g)];
      expect(buttons, world).toHaveLength(1);
      expect(buttons[0][1], world).toContain("<path");
    }
    expect(inside(controls("town", true, { nearbyJob: getWorld("town").job.spots[0].id }), "Paint the door")).toContain("<path");
  });
});

describe("on Domino's back between the games", () => {
  it("puts her reins on a touch screen, with Jump, and the way down where a kart has it", () => {
    const html = controls("castle", true, seated("castle"));
    expect(html).toContain('class="drives reins"');
    for (const word of ["Whoa", "Go", "Jump"]) expect(html).toMatch(new RegExp(`>${word}</span>`));
    expect(html).not.toContain("Brake");
    expect(inside(html, "Hop down")).not.toBeNull();
    expect(html).toContain("kart-pad__action");
  });

  it("shows her own keys on a computer, with E to hop down", () => {
    const html = controls("castle", false, seated("castle"));
    for (const what of ["Go, Domino!", "Whoa", "Steer", "Jump", "Hop down"]) expect(html).toContain(what);
    expect(html).not.toMatch(/Brake|Hop out/);
  });

  it("offers her back to a Milo who stands beside her", () => {
    expect(inside(controls("castle", true, beside("castle")), "Ride Domino")).not.toBeNull();
  });
});

describe("in Friendship Field", () => {
  const field = (over: Partial<FieldState> = {}) => ({ chapter: { stage: "field", field: { ...newField(0, 0, false), stage: "together", ...over } } });

  it("Milo has his stick and his jump button, and they step aside while the field is seen from above", () => {
    const html = controls("airfield", true, field());
    expect(html).toContain('class="stick');
    expect(inside(html, "Jump")).not.toBeNull();
    for (const stage of ["rises", "looks", "lands"] as const) expect(controls("airfield", true, field({ stage })), stage).toBe("");
  });

  it("the card of keys for the first steps stays away: the calls stand there", () => {
    expect(controls("airfield", false, {})).toContain("hints--play");
    expect(controls("airfield", false, field())).toBe("");
  });
});

describe("somebody who has never walked", () => {
  it("is shown how with what is on the screen, and nobody who has is", () => {
    const thumb = controls("forest", true, {});
    expect(thumb).toMatch(/class="stick"[^>]*data-teach/);
    expect(thumb).toContain("stick__thumb");
    expect(controls("forest", false, {})).toMatch(/hints__keys" data-teach="true"><kbd[^>]*>↑</);
    // Not at the wheel, where there is another way to go.
    expect(controls("canyon", true, seated("canyon"))).not.toContain("teach");
    shown.walked = true;
    expect(controls("forest", true, {})).not.toContain("teach");
    expect(controls("forest", false, {})).not.toContain("teach");
    shown.walked = false;
  });
});
