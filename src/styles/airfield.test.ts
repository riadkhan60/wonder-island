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
const HUD = styleRules("hud.css");
const PLATES = [...HUD, ...styleRules("funfair.css")].filter(({ selector }) => /^\.activity(:is\(\[data-beside\].*\))? :is\(\.plate__title h2, \.plate__how\)$/.test(selector));
const CITY = styleRules("city.css");
const at = (wide: number, high: number) => rulesAt(AIRFIELD, wide, high);

/** The edge that a card stands on, under it. */
const LIP = 5;

/** What there is to read and to press beside a game stands in a column at the left on every screen that is wider than high (see funfair.css). */
const column = (wide: number) => 0.365 * wide - 12;
/** Every window beside such a column, from the smallest phone held sideways to a desktop's, a step at a time and at every edge where the layout changes. */
const BESIDE = [568, 600, 640, 667, 700, 740, 768, 800, 831, 832, 844, 879, 880, 896, 897, 927, 928, 959, 960, 998, 1000, 1024, 1100, 1180, 1280, 1440, 1920].flatMap((wide) =>
  [320, 340, 352, 353, 360, 368, 369, 375, 390, 412, 430, 470, 496, 497, 520, 544, 560, 592, 593, 610, 640, 641, 660, 680, 704, 705, 720, 768, 800, 832, 833, 900, 1080].filter((high) => high <= wide && (wide >= 640 || high <= 430)).map((high) => [wide, high] as const),
);

describe("the cards with pictures", () => {
  /** Whether the plate over it is low on such a screen: without the name of the game and what it is about. */
  const low = (wide: number, high: number) => Object.values(rulesAt(PLATES, wide, high)).some((says) => says["position"] === "absolute");
  /** Where the card begins, as measured on the screen: beside Leave or under it, and under a plate of one row or two, or with a name and a line or two about the game. */
  const top = (wide: number, high: number, clue: "parcel" | "photo") => {
    if (wide < high) return low(wide, high) ? 140 : wide >= 832 ? 198 : wide > 704 ? 251 : 276;
    if (high <= 496) return 82;
    if (high <= 592) return wide <= 768 ? 138 : wide <= 896 ? 142 : 144;
    if (wide < 832) return 177;
    if (clue === "photo") return wide < 999 ? 258 : 221;
    return wide < 959 ? 242 : 205;
  };
  /** How much what is said takes under it, beside the game: two lines, or three in the narrowest column, and larger letters in a higher window. On a phone held sideways it is over the game instead. */
  const words = (wide: number, high: number, clue: "parcel" | "photo") => {
    if (wide < high || high <= 496) return 0;
    if (high <= 640) return 7 + (wide < 760 ? 72 : 53);
    return 7 + (wide < 760 ? 131 : wide < (clue === "photo" ? 1030 : 999) ? 104 : 78);
  };
  /** Where the stick begins that Milo's plane is flown with, over the bottom edge of the screen. */
  const stick = (wide: number, high: number) => high - 29.6 - pixels("clamp(7.25rem, 32vmin, 9.25rem)", wide, high);

  /** How big a picture is on such a screen, and how high the card with it. */
  function card(clue: "parcel" | "photo", wide: number, high: number) {
    const rules = at(wide, high);
    const photo = clue === "photo" ? rules['.clue[data-clue="photo"]'] : {};
    const own: Record<string, string> = { ...rules[".clue"], ...photo, ...rules['.clue:not([data-clue="name"])'], ...(photo["--rest"] ? { "--rest": photo["--rest"] } : {}) };
    // The big ones have more room round them.
    const px = (length: string) => pixels(length, wide, high, { picture: own["--picture"], rimmed: own["--rimmed"], rest: own["--rest"], more: own["--more"] });
    const [over, , under] = own["padding"].split(" ").map(px);
    const label = { ...rules[".clue__label"], ...rules[".clue__picture ~ .clue__label"] };
    const below = clue === "parcel" && rules['.clue:not([data-clue="name"]) .clue__parcel']?.["flex-direction"] === "column";
    const [, right, , left] = own["padding"].split(" ").map(px);
    // What is left beside the picture for the words, in the column.
    const beside = column(wide) - left - px(own["--rimmed"]) - px(own["gap"].split(" ")[1]) - right;
    const name = below ? px(label["font-size"]) : 0;
    return { picture: px(own["--picture"]), name, beside, high: over + px(own["--rimmed"]) + name * Number(label["line-height"]) + under + LIP };
  }

  it("end over the game on a screen held upright, with a picture that is still easy to see", () => {
    for (let wide = 320; wide <= 1024; wide += 16) for (let high = Math.max(533, wide + 1); high <= 1366; high += 17) {
      // As far down as the game has left room for (see `funfair/rooms.ts`).
      const room = ((1 - roomOn("beside", "tall", high, 2).top) / 2) * high;
      for (const clue of ["parcel", "photo"] as const) {
        const { picture, high: tall } = card(clue, wide, high);
        expect(top(wide, high, clue) + tall, `${clue} on ${wide}x${high}`).toBeLessThanOrEqual(room + 2);
        expect(picture).toBeGreaterThan(64);
      }
    }
  });

  it("end over the stick on a phone held sideways and in every window that is wider than high, with what is said under them", () => {
    const wrong: string[] = [];
    for (const [wide, high] of BESIDE) for (const clue of ["parcel", "photo"] as const) {
      const { picture, high: tall } = card(clue, wide, high);
      const free = stick(wide, high) - top(wide, high, clue) - tall - words(wide, high, clue);
      if (free < -1) wrong.push(`${clue} on ${wide}x${high}: ${free.toFixed(0)}`);
      expect(picture).toBeGreaterThan(54);
      // And as large as they can be where there is all the room they want.
      if (wide >= 844 && high >= 800) expect(picture, `${wide}x${high}`).toBe(120);
    }
    expect(wrong).toEqual([]);
  });

  it("leave the words beside a picture their room", () => {
    for (const [wide, high] of BESIDE) for (const clue of ["parcel", "photo"] as const) expect(card(clue, wide, high).beside, `${clue} on ${wide}x${high}`).toBeGreaterThan(70);
  });

  it("let a name that is longer than its picture go on under the words", () => {
    for (const [wide, high] of BESIDE) {
      const { name, picture, beside, high: tall } = card("parcel", wide, high);
      // "North America" is the longest: 6.65 times as long as its letters are high.
      if (6.65 * name <= picture + 9) continue;
      const rules = at(wide, high);
      const faceless = rules['.clue:not([data-clue="name"]) .clue__face']?.["display"] === "none";
      // "Where does it live?" is 165 px long, and stands over the name, under the face if there is one.
      const said = (faceless ? 0 : 38) + Math.ceil(165 / beside) * 20.5;
      expect(said, `${wide}x${high}`).toBeLessThanOrEqual(tall - LIP - 6 - 1.1 * name);
      if (faceless) expect(rules['.clue:not([data-clue="name"]) .clue__ask']?.["grid-area"]).toBe("1 / 2 / -1 / 3");
    }
  });

  it("with two names on it end over the stick as well, side by side or one under the other", () => {
    const wrong: string[] = [];
    for (const [wide, high] of BESIDE) {
      const rules = at(wide, high);
      const own = rules['.clue[data-clue="name"]'];
      const label = { ...rules[".clue__label"], ...rules['.clue[data-clue="name"] .clue__label'], ...rules['.clue__ask, .clue[data-clue="name"] .clue__label'] };
      const px = (length: string) => pixels(length, wide, high);
      const [over, side, under] = own["padding"].split(" ").map(px);
      const [above, before] = label["padding"].split(" ").map(px);
      const [size, gap] = [px(label["font-size"]), px(rules['.clue[data-clue="name"] .clue__parcels']["gap"])];
      const rim = Number.parseFloat(label["border-width"] ?? label["border"]);
      const faceless = rules['.clue[data-clue="name"] .clue__face']?.["display"] === "none";
      const ask = faceless ? 1.15 * px(rules['.clue[data-clue="name"] .clue__ask']["font-size"]) : px(rules[".clue__face"]["inline-size"]);
      // "North America" and "South America", the longest two: 6.65 times as long as their letters are high.
      const rows = 2 * (6.65 * size + 2 * before + 2 * rim) + gap + 2 * side <= column(wide) ? 1 : 2;
      const tall = over + ask + px(own["row-gap"]) + rows * (1.1 * size + 2 * above + 2 * rim) + (rows - 1) * gap + under + LIP;
      const free = stick(wide, high) - top(wide, high, "parcel") - tall - words(wide, high, "parcel");
      if (free < -1) wrong.push(`${rows} on ${wide}x${high}: ${free.toFixed(0)}`);
      expect(size).toBeGreaterThanOrEqual(16);
      // Without a face the words begin beside the small speaker in the corner, not under it: it reaches 17.6 px into the card.
      if (faceless) expect(side + px(rules['.clue[data-clue="name"] .say-again ~ .clue__ask']?.["padding-inline-start"] ?? "0px"), `${wide}x${high}`).toBeGreaterThan(17.6 + 2);
    }
    expect(wrong).toEqual([]);
  });
});

describe("the album on the plate", () => {
  it("has a place for every photo on one row, however narrow the plate, and never as small as a dot", () => {
    for (const [wide, high] of [...BESIDE, [320, 504], [344, 640], [360, 640], [390, 844], [540, 720], [768, 1024]] as const) {
      const one = at(wide, high)[".album__one"];
      const px = (length: string) => pixels(length, wide, high);
      // Its own size is what the plate is made for; where the plate has less, all of them shrink alike, and stay square.
      expect(one).toMatchObject({ flex: "0 1 auto", "min-inline-size": "0", "block-size": "auto", "aspect-ratio": "1" });
      expect(at(wide, high)[".album"]).toMatchObject({ "max-inline-size": "100%", "align-items": "center" });
      if (wide < high) continue;
      // On a phone held sideways the plate stands beside Leave, or else it has the column to itself; its rounds may be on a row of their own.
      const inner = high <= 496 ? column(wide) - 68 - 20 : column(wide) - 20;
      const size = Math.min(px(one["inline-size"]), (inner - 3 * px(at(wide, high)[".album"]["gap"])) / 4);
      expect(size, `${wide}x${high}`).toBeGreaterThan(18);
    }
  });

  it("shares its row with the rounds in a low window, so that all there is under the plate ends over the stick", () => {
    for (const [wide, high] of BESIDE.filter(([wide, high]) => wide <= 896 && high >= 497 && high <= 592)) {
      const rules = at(wide, high);
      const low = '.activity[data-steering="low"]';
      const px = (length: string) => pixels(length, wide, high);
      expect(rules[`${low} .plate`]?.["flex-wrap"], `${wide}x${high}`).toBe("nowrap");
      expect(rules[`${low} .plate__title .sticker`]?.["display"]).toBe("none");
      const small = rules[`${low} :is(.plate__rounds li, .tally__one)`]?.["inline-size"];
      const rounds = 3 * px(small ?? "1.7rem") + 2 * px(rules[`${low} .plate__rounds`]["gap"]);
      // What four ticks or four photos have for themselves, with the gaps between them. The photos may shrink a little.
      const room = (column(wide) - rounds - 0.6 * 16 - 2 * px(rules[`${low} .plate`]["padding-inline"]) - 3 * 0.3 * 16) / 4;
      expect(room, `the parcels on ${wide}x${high}`).toBeGreaterThanOrEqual(px(small ?? "1.85rem") - 0.1);
      expect(Math.min(room, px(rules[`${low} .album__one`]["inline-size"])), `the photos on ${wide}x${high}`).toBeGreaterThan(24);
      if (small) expect(rules[`${low} .tally`]?.["flex-wrap"]).toBe("nowrap");
    }
  });
});

describe("the buttons that call the planes down", () => {
  const PICKS = '.fair-pad[data-look="plane"] .fair-pad__picks';
  const pick = (wide: number, high: number) => {
    const rules = rulesAt([...styleRules("funfair.css"), ...AIRFIELD], wide, high);
    const pad = { ...rules[".activity[data-beside] .fair-pad"], ...rules['.activity[data-game="landing"] .fair-pad'] };
    return { rules, size: pixels(pad["--pick"], wide, high, { over: pad["--over"], "safe-top": "0.75rem", "safe-bottom": "0.75rem" }) };
  };
  /** Where the longest question ends over them, "Which belongs between 460 and 640?", with what is said under it in a window: as measured, with the letters small. */
  const over = (wide: number, high: number) => {
    if (high <= 496) return 136;
    if (high <= 592) return wide >= 880 ? 261 : wide >= 800 ? 293 : wide >= 660 ? 312 : 332;
    return wide >= 832 ? 365 : wide >= 768 ? 318 : 336;
  };

  it("are all in the column: five in one row only where it holds five, or else in two", () => {
    for (const [wide, high] of BESIDE) {
      const { rules, size } = pick(wide, high);
      const two = rules[PICKS]?.["display"] === "grid";
      if (two) expect(rules[PICKS]["grid-template-columns"]).toBe("repeat(3, minmax(0, var(--pick)))");
      else expect(Math.min(size, (column(wide) - 4 * 0.45 * 16) / 5), `${wide}x${high}`).toBeGreaterThan(61);
      expect(two, `${wide}x${high}`).toBe(high <= 496 || wide <= 960);
    }
  });

  it("are as big as the height allows with two rows, and never too small for a finger", () => {
    const wrong: string[] = [];
    for (const [wide, high] of BESIDE) {
      const { rules, size } = pick(wide, high);
      if (rules[PICKS]?.["display"] !== "grid") continue;
      const small = high <= 640 || rules['.activity[data-game="landing"] :is(.task__words, .said span)']?.["font-size"] === "1.05rem";
      // From 833 px up there is room for everything in large letters.
      if (!small) { expect(high, `large letters on ${wide}x${high}`).toBeGreaterThan(832); continue; }
      // With the gap between the rows and the edge that the lower one stands on.
      const free = high - over(wide, high) - 2 * size - 11 - 21;
      if (free < 5) wrong.push(`${wide}x${high}: ${free.toFixed(0)}`);
      expect(size, `${wide}x${high}`).toBeGreaterThan(60);
    }
    expect(wrong).toEqual([]);
  });

  it("stand under a question without a face on a phone held sideways, where a face makes the card higher than its words are", () => {
    for (const [wide, high] of BESIDE.filter(([, high]) => high <= 496)) {
      expect(at(wide, high)['.activity[data-game="landing"] .task:has(.task__sum) .task__face'], `${wide}x${high}`).toMatchObject({ display: "none" });
    }
  });

  it("have the room of the card of keys in a small window", () => {
    for (const [wide, high] of BESIDE.filter(([wide]) => wide <= 960)) {
      const gone = [...HUD, ...styleRules("funfair.css"), ...AIRFIELD].filter(({ selector }) => /^\.activity__foot:has\(> \.fair-pad(\[data-look="plane"\])?\) > \.hints--action$/.test(selector));
      const hidden = Object.values(rulesAt(gone, wide, high)).some((says) => says["display"] === "none");
      expect(hidden, `${wide}x${high}`).toBe(high <= 832);
    }
  });
});

describe("the card of keys beside a big button", () => {
  it("keeps clear of it on a narrow window held upright, and has all of the column beside a game", () => {
    for (const [wide, high] of [[540, 720], [600, 960], [640, 900], [700, 960], [768, 1024], [960, 600], [1280, 720]] as const) {
      const rules = at(wide, high);
      const margin = rules['.activity[data-steering="low"] .hints--action']?.["margin-inline-end"] ?? "0.5rem";
      const button = pixels(rules[".btn.low-pad__press"]["inline-size"], wide, high) + 0.4 * 16;
      if (wide > high) expect(margin).toBe("0.5rem");
      // Wider than this the foot of the screen itself keeps as much free at both sides (see hud.css).
      else if (wide <= 640) expect(pixels(margin, wide, high), `${wide}x${high}`).toBeGreaterThan(button + 5);
      else expect(margin).toBe("0.5rem");
    }
  });
});

describe("Level Load's card", () => {
  it("begins under Leave in every low window, where it stands beside what is said", () => {
    for (const [wide, high] of BESIDE) {
      if (high > 592) continue;
      const open = [...HUD, ...AIRFIELD].filter(({ selector }) => selector === ".activity::before" || selector === '.activity[data-game="balancing"]::before');
      const says = Object.values(rulesAt(open, wide, high)).find((one) => one["content"] === '""');
      expect(says, `${wide}x${high}`).toMatchObject({ "grid-area": "1 / 1", "block-size": "var(--pause-size)" });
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
  it("has whatever keeps clear of Hop keep clear of it, and the button to hop out beside it: Hop itself is over the racer's arrows", () => {
    // Only on which side the words stand is each one's own: Hop is at the left, and Loop at the right.
    const forHop = CITY.filter(({ selector }) => selector.includes('[data-game="hovering"]')).filter(({ selector }) => selector !== '.activity[data-game="hovering"] .activity__talk');
    expect(forHop.length).toBeGreaterThan(3);
    for (const { selector } of forHop) expect(selector).toContain('[data-game="zooming"]');
    const outs = CITY.filter(({ selector }) => selector.includes("kart-pad__action"));
    expect(outs).toHaveLength(2);
    for (const { selector } of outs) expect(selector).toContain('[data-kind="plane"]');
  });

  /** How big a steering button is. */
  const steer = (wide: number, high: number) => pixels(wide <= 544 && high <= 544 ? "4.75rem" : "clamp(5.5rem, 25vmin, 7rem)", wide, high);
  const TALK = '.activity[data-game="zooming"] .activity__talk';
  const talk = (wide: number, high: number) => {
    const rules = rulesAt([...CITY, ...AIRFIELD], wide, high);
    return { ...rules['.activity:is([data-game="hovering"], [data-game="zooming"]) .activity__talk'], ...rules[TALK] };
  };

  it("has the call to the next ring beside it on every upright phone where the call would reach down to it", () => {
    for (let wide = 320; wide <= 544; wide += 8) for (let high = Math.max(504, wide + 1); high <= 936; high += 8) {
      // Two lines of a call and three of what is said, on a narrow phone; one line and three on a wider one.
      const end = wide <= 375 ? 370 : 306;
      const loop = high - 3 * steer(wide, high) - 74;
      const says = talk(wide, high);
      if (says["max-inline-size"] !== "calc(100% - var(--hop-side))") expect(end + 6, `${wide}x${high}`).toBeLessThanOrEqual(loop);
      else expect(says["align-self"]).toBe("flex-start");
      // Without the face there is room for the longest word of a call beside its arrow: "Straight" and "Climb" stay whole.
      const rules = at(wide, high);
      if (high > 544 && says["max-inline-size"]) expect(rules['.activity[data-game="zooming"] .call__face'], `${wide}x${high}`).toMatchObject({ display: "none" });
    }
  });

  it("has as much room at either side of the call in every low window", () => {
    for (const [wide, high] of BESIDE) if (high <= 592) expect(talk(wide, high)["max-inline-size"], `${wide}x${high}`).toBe("calc(100% - 2 * var(--hop-side))");
  });

  it("is higher up than the call reaches on the lowest phones, where the card is smaller, so that she can still be seen under it", () => {
    for (const wide of [568, 600, 640, 667]) {
      const [usual, low] = [rulesAt(HUD, wide, 320), at(wide, 320)];
      const face = pixels((low['.activity[data-game="zooming"] :is(.call__face, .call__arrow)'] ?? usual[".call__face"])["inline-size"], wide, 320);
      const word = pixels((low['.activity[data-game="zooming"] .call__word'] ?? usual[".call__word"])["font-size"], wide, 320);
      // Two lines of words, or the face beside them.
      expect(Math.max(face, 2 * 1.1 * word), `${wide}`).toBeLessThanOrEqual(44);
      expect(word).toBeGreaterThanOrEqual(20);
    }
  });

  it("and the other buttons have the colours of the arrows that call for them", () => {
    const own = at(844, 390)['.activity[data-game="zooming"]'];
    const buttons = rulesAt(HUD, 844, 390);
    const steering = buttons[".drives .btn.steer--left, .drives .btn.steer--right"];
    for (const [way, button] of [["left", steering], ["right", steering], ["up", buttons[".btn.pedal--go"]], ["down", buttons[".btn.pedal--brake"]]] as const) {
      expect(own?.[`--way-${way}`], way).toBe(button["--face"]);
      expect(own?.[`--way-${way}-deep`], way).toBe(button["--lip"]);
    }
  });
});
