import { describe, expect, it } from "vitest";
import { inWorld } from "@/components/canvas/worlds/airfield/crates";
import { FREIGHTER } from "@/components/canvas/worlds/airfield/cargo";
import { standShot } from "@/components/canvas/worlds/airfield/standing";
import { roomOn } from "@/components/canvas/worlds/funfair/rooms";
import { newShot } from "@/components/canvas/worlds/peaks/shots";
import { LOADING, startLevelLoad } from "@/game/logic/levelLoad";
import { SCREENS, seen } from "@/test/screen";
import { pixels, rulesAt, styleRules } from "@/test/styles";

const AIRFIELD = styleRules("airfield.css");
const PLATES = [...styleRules("hud.css"), ...styleRules("funfair.css")].filter(({ selector }) => /^\.activity(:is\(\[data-beside\].*\))? :is\(\.plate__title h2, \.plate__how\)$/.test(selector));
const CITY = styleRules("city.css");
const at = (wide: number, high: number) => rulesAt(AIRFIELD, wide, high);

/** The edge that a card stands on, under it. */
const LIP = 5;

describe("the cards with pictures", () => {
  /** Whether the plate over it is low on such a screen: without the name of the game and what it is about. */
  const low = (wide: number, high: number) => Object.values(rulesAt(PLATES, wide, high)).some((says) => says["position"] === "absolute");
  /** Where the card begins, as measured on the screen: beside Leave or under it, and under a plate of one row or two, or with a name and a line or two about the game. */
  const top = (wide: number, high: number) => (wide < high ? (low(wide, high) ? 140 : wide >= 832 ? 198 : wide > 704 ? 251 : 276) : high <= 496 ? 82 : low(wide, high) ? 177 : 258);
  /** Where the stick begins that Milo's plane is flown with, over the bottom edge of the screen. */
  const stick = (wide: number, high: number) => high - 29.6 - pixels("clamp(7.25rem, 32vmin, 9.25rem)", wide, high);

  /** How big a picture is on such a screen, and how high the card with it. */
  function card(clue: "parcel" | "photo", wide: number, high: number) {
    const rules = at(wide, high);
    const own = { ...rules[".clue"], ...(clue === "photo" ? rules['.clue[data-clue="photo"]'] : {}), ...rules['.clue:not([data-clue="name"])'] };
    // The big ones have more room round them.
    const px = (length: string) => pixels(length, wide, high, { picture: own["--picture"], rimmed: own["--rimmed"] });
    const [over, , under] = own["padding"].split(" ").map(px);
    const label = { ...rules[".clue__label"], ...rules[".clue__picture ~ .clue__label"] };
    const below = clue === "parcel" && rules['.clue:not([data-clue="name"]) .clue__parcel']?.["flex-direction"] === "column";
    return { picture: px(own["--picture"]), high: over + px(own["--rimmed"]) + (below ? px(label["font-size"]) * Number(label["line-height"]) : 0) + under + LIP };
  }

  it("end over the game on a screen held upright, with a picture that is still easy to see", () => {
    for (let wide = 320; wide <= 1024; wide += 16) for (let high = Math.max(533, wide + 1); high <= 1366; high += 17) {
      // As far down as the game has left room for (see `funfair/rooms.ts`).
      const room = ((1 - roomOn("beside", "tall", high, 2).top) / 2) * high;
      for (const clue of ["parcel", "photo"] as const) {
        const { picture, high: tall } = card(clue, wide, high);
        expect(top(wide, high) + tall, `${clue} on ${wide}x${high}`).toBeLessThanOrEqual(room + 2);
        expect(picture).toBeGreaterThan(64);
      }
    }
  });

  it("end over the stick on a phone held sideways and in every window that is wider than high", () => {
    for (let high = 320; high <= 1080; high += 10) for (const wide of [1.34 * high, 1.5 * high, 1.78 * high, 2.2 * high]) {
      for (const clue of ["parcel", "photo"] as const) {
        const { picture, high: tall } = card(clue, wide, high);
        expect(top(wide, high) + tall, `${clue} on ${wide}x${high}`).toBeLessThanOrEqual(stick(wide, high) + 1);
        expect(picture).toBeGreaterThan(54);
      }
    }
  });
});

describe("the buttons of the holds", () => {
  it("are under the four holds they are for, wherever the screen is wide enough for that", () => {
    for (const [wide, high] of [...SCREENS, [1024, 768], [1024, 520], [820, 700], [568, 320]] as const) for (const side of ["nose", "tail"] as const) {
      const shot = standShot({ id: "balancing", state: { ...startLevelLoad(1, 5, 0), side } }, wide, high, newShot());
      const [near, far] = [1, LOADING.steps].map((step) => seen(inWorld({ x: FREIGHTER.halfWide, y: 2.6, z: (side === "nose" ? 1 : -1) * step * FREIGHTER.step }, 0), shot, wide / high).x);
      const moved = at(wide, high)[`.fair-pad[data-half="${side === "nose" ? "left" : "right"}"]`]?.["translate"];
      if (wide < high) expect(moved).toBeUndefined();
      else expect(Math.abs(pixels(moved!, wide, high) - ((near + far) / 2) * (wide / 2)), `${side} on ${wide}x${high}`).toBeLessThan(0.024 * wide);
    }
  });
});

describe("the plane's Loop", () => {
  it("has the place that Hop has, and whatever keeps clear of Hop keeps clear of it", () => {
    const forHop = CITY.filter(({ selector }) => selector.includes('[data-game="hovering"]') || (selector.includes('[data-kind="hover"]') && selector.includes("kart-pad__action")));
    expect(forHop.length).toBeGreaterThan(5);
    for (const { selector } of forHop) expect(selector).toContain(selector.includes("data-game") ? '[data-game="zooming"]' : '[data-kind="plane"]');
  });
});
