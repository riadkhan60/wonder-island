import { describe, expect, it } from "vitest";
import { SEA_ROOMS } from "@/test/seaRooms";
import { pixels, rulesAt, styleRules } from "@/test/styles";

const SHEETS = [...styleRules("hud.css"), ...styleRules("city.css"), ...styleRules("chapter.css")];

interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/** What the screen itself keeps free at its rim, in pixels: a notch, and the bar at its foot. */
interface Rim {
  left: number;
  top: number;
  right: number;
  bottom: number;
}
const PLAIN: Rim = { left: 12, top: 12, right: 12, bottom: 12 };
/** Without a notch, and with one: only long phones have that. */
const rims = (wide: number, high: number): Rim[] => {
  if (wide >= 1.9 * high) return [PLAIN, { left: 47, top: 12, right: 47, bottom: 21 }];
  return high >= 1.9 * wide ? [PLAIN, { left: 12, top: 47, right: 12, bottom: 21 }] : [PLAIN];
};

/** Leave and Pause are so high, with the edge they stand on. */
const ROUND = 60 + 5;
/** The card of keys on one row, as measured, and how wide it is then; and what is said on one line, with the space under it; and a second line. */
const CARD = 50;
const CARD_WIDE = 436;
const LINE = 63;
const MORE = 27;

/** Where everything is over the sea that has its place from the stylesheets alone. */
function seaOn(wide: number, high: number, touch: boolean, rim: Rim = PLAIN) {
  const rules = rulesAt(SHEETS, wide, high);
  const hand = touch ? "[data-touch]" : ":not([data-touch])";
  // From the least to the most exact, as a browser weighs them.
  const own: Record<string, string> = {
    ...rules[".activity, .kart-pad, .sea"],
    ...rules['.hud[data-chapter="sea"], .sea'],
    ...rules[".sea"],
    ...rules[`.sea${hand}`],
    ...rules['.sea[data-pad="fly"]'],
    ...rules[`.sea[data-pad="fly"]${hand}`],
  };
  const names: Record<string, string | number> = { "safe-left": rim.left, "safe-top": rim.top, "safe-right": rim.right, "safe-bottom": rim.bottom, "100%": wide - rim.left - rim.right };
  for (const [name, says] of Object.entries(own)) if (name.startsWith("--")) names[name.slice(2)] = says;
  const px = (length: string) => pixels(length, wide, high, names);
  const [steer, edge] = [px("var(--steer-size)"), px("var(--steer-edge)")];

  const drives = { left: rim.left + edge, right: wide - rim.right - edge, bottom: high - rim.bottom - edge };
  const gap = px(rules[".drives__wheel, .drives__pedals"]["gap"]);
  const go = rules[".btn.pedal--go"];
  const brake = { ...rules[".btn.pedal"], ...rules[".btn.pedal--brake"] };
  const column = rules[".drives__pedals"]?.["flex-direction"] === "column";
  const [goWide, goHigh, brakeWide, brakeHigh] = [go["inline-size"], go["block-size"], brake["inline-size"], brake["block-size"]].map(px);
  const wheel: Box = { left: drives.left, right: drives.left + 2 * steer + gap, top: drives.bottom - steer, bottom: drives.bottom + 8 };
  const pedals: Box = column
    ? { left: drives.right - Math.max(goWide, brakeWide), right: drives.right, top: drives.bottom - goHigh - px(rules[".drives__pedals"]["gap"]) - brakeHigh, bottom: drives.bottom + 8 }
    : { left: drives.right - goWide - gap - brakeWide, right: drives.right, top: drives.bottom - goHigh, bottom: drives.bottom + 8 };
  const hop = rules[".btn.hover-hop"];
  const [loopWide, loopUp] = [px(hop["inline-size"]), px(hop["inset-block-end"])];
  const loop: Box = { left: drives.right - loopWide, right: drives.right, top: drives.bottom - loopUp - loopWide, bottom: drives.bottom - loopUp + 8 };

  const chart = { ...rules[".sea__map"], ...rules[`.sea${hand} .sea__map`] };
  const [across, left, up] = [chart["inline-size"], chart["inset-inline-start"], chart["inset-block-end"]].map(px);
  const map: Box = { left, right: left + across, top: high - up - across, bottom: high - up + 4 };

  // The words stand under the room for the arrow, or over it.
  const said = { ...rules[".sea__said"], ...rules['.sea[data-pad="fly"] .sea__said'] }["grid-area"] && rules['.sea[data-pad="fly"] .sea__said']?.["grid-row"] === "3 / 4" ? LINE : 0;
  const foot = Math.max(px("var(--sea-foot)"), touch ? 0 : CARD);
  const aside = px("var(--sea-aside)");
  const room = { left: rim.left + aside, right: wide - rim.right - aside, bottom: high - rim.bottom - foot - said - px("var(--sea-below)") };
  const words = px("var(--sea-words)");
  const middle = rim.left + (wide - rim.left - rim.right) / 2;
  return { steer, wheel, pedals, loop, map, room, words: { left: middle - words / 2, right: middle + words / 2 }, wordsAtFoot: said > 0 };
}

/** Every window from the smallest phone to a big desktop, a step at a time and at every edge where the layout changes. */
const WINDOWS = [320, 344, 360, 375, 390, 412, 430, 472, 473, 480, 540, 544, 545, 568, 600, 640, 667, 700, 740, 768, 800, 832, 833, 844, 896, 932, 959, 960, 1024, 1180, 1280, 1440, 1920].flatMap((wide) =>
  [304, 320, 352, 353, 360, 375, 390, 414, 430, 496, 497, 540, 560, 568, 592, 593, 600, 640, 667, 700, 720, 768, 844, 900, 932, 1024, 1080, 1180, 1366]
    // Nobody has a window that is little in both ways, nor a strip of one.
    .filter((high) => (high > wide ? high >= 560 && high <= 2.4 * wide : wide >= 568 && high >= 0.4 * wide - 60))
    .map((high) => [wide, high] as const),
);

const over = (a: Box, b: Box) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 0.5 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 0.5;

describe("the screen over the sea", () => {
  it("leaves the arrow the room that was measured for it", () => {
    for (const { wide, high, touch, left, right, bottom } of SEA_ROOMS) {
      const { room, wordsAtFoot } = seaOn(wide, high, touch);
      const name = `${wide}x${high} ${touch ? "by touch" : "with keys"}`;
      expect(Math.abs(room.left - left), `${name}: left ${room.left}`).toBeLessThan(1);
      expect(Math.abs(room.right - right), `${name}: right ${room.right}`).toBeLessThan(1);
      const lines = wordsAtFoot && room.bottom - bottom > MORE / 2 ? MORE : 0;
      expect(Math.abs(room.bottom - lines - bottom), `${name}: bottom ${room.bottom}`).toBeLessThan(1.5);
    }
  });

  it("the room for the arrow keeps clear of the wheel, the pedals, Loop and the map, in every window and beside a notch", () => {
    const wrong: string[] = [];
    for (const [wide, high] of WINDOWS) for (const touch of [true, false]) for (const rim of rims(wide, high)) {
      const { wheel, pedals, loop, map, room } = seaOn(wide, high, touch, rim);
      const free: Box = { ...room, top: rim.top + ROUND };
      const name = `${wide}x${high} ${touch ? "by touch" : "with keys"}${rim === PLAIN ? "" : " beside a notch"}`;
      if (over(free, map)) wrong.push(`${name}: map`);
      if (!touch) continue;
      for (const [what, box] of Object.entries({ wheel, pedals, loop })) if (over(free, box)) wrong.push(`${name}: ${what}`);
    }
    expect(wrong).toEqual([]);
  });

  it("Loop and the map stay under Leave and Pause, and clear of the wheel and the pedals", () => {
    const wrong: string[] = [];
    for (const [wide, high] of WINDOWS) for (const rim of rims(wide, high)) {
      const { wheel, pedals, loop, map } = seaOn(wide, high, true, rim);
      const name = `${wide}x${high}${rim === PLAIN ? "" : " beside a notch"}`;
      if (loop.top < rim.top + ROUND) wrong.push(`${name}: Loop is ${(rim.top + ROUND - loop.top).toFixed(0)} under Pause`);
      if (map.top < rim.top + ROUND) wrong.push(`${name}: the map is ${(rim.top + ROUND - map.top).toFixed(0)} under Leave`);
      if (over(loop, pedals)) wrong.push(`${name}: Loop is on a pedal`);
      if (over(map, wheel)) wrong.push(`${name}: the map is on the wheel`);
      if (over(map, pedals) || over(map, loop) || over(wheel, pedals)) wrong.push(`${name}: left and right meet`);
    }
    expect(wrong).toEqual([]);
  });

  it("what is said fits between the map and Loop where they are beside it, and between the thumbs at the foot of the screen", () => {
    const wrong: string[] = [];
    let atFoot = 0;
    for (const [wide, high] of WINDOWS) for (const touch of [true, false]) for (const rim of rims(wide, high)) {
      const { wheel, pedals, loop, map, words, wordsAtFoot } = seaOn(wide, high, touch, rim);
      const name = `${wide}x${high} ${touch ? "by touch" : "with keys"}${rim === PLAIN ? "" : " beside a notch"}`;
      // Two lines on the smallest screens, and three hardly ever, under a plate on two rows at the most.
      const lines = rim.top + 97 + 8 + 74;
      const beside = (box: Box) => box.top < lines && !(words.right <= box.left || words.left >= box.right);
      if (wordsAtFoot) {
        atFoot++;
        if (touch && (words.left < wheel.right || words.right > pedals.left)) wrong.push(`${name}: on the buttons`);
        if (words.left < map.right && !touch) wrong.push(`${name}: on the map`);
      } else if (beside(map) || (touch && beside(loop))) wrong.push(`${name}: on ${beside(map) ? "the map" : "Loop"}`);
      if (words.right - words.left < 236) wrong.push(`${name}: only ${(words.right - words.left).toFixed(0)} wide`);
    }
    expect(wrong).toEqual([]);
    expect(atFoot).toBeGreaterThan(20);
  });

  it("what is said while a cloud is shown stands under it, between the buttons that rest, in every low window with room for it", () => {
    const wrong: string[] = [];
    let low = 0;
    for (const [wide, high] of WINDOWS) for (const rim of rims(wide, high)) {
      const rules = rulesAt(SHEETS, wide, high);
      const said = rules['.sea[data-pad="fly"][data-rests] .sea__said'];
      const name = `${wide}x${high}${rim === PLAIN ? "" : " beside a notch"}`;
      const { wheel, pedals, wordsAtFoot, words } = seaOn(wide, high, true, rim);
      if (((wide >= 640 && high <= 416) || (wide >= 700 && high <= 496)) && !said && !wordsAtFoot) wrong.push(`${name}: over them`);
      if (!said) continue;
      low++;
      if (said["align-self"] !== "end" || said["grid-row"] !== "3 / 5") wrong.push(`${name}: not at the foot`);
      const own = pixels(rules['.sea[data-pad="fly"][data-rests]']["--sea-words"], wide, high, { "sea-wheel": wheel.right - rim.left, "100%": wide - rim.left - rim.right });
      const middle = (words.left + words.right) / 2;
      if (middle - own / 2 < wheel.right - 1 || middle + own / 2 > pedals.left + 1) wrong.push(`${name}: on the buttons`);
      if (own < 150) wrong.push(`${name}: only ${own.toFixed(0)} wide`);
    }
    expect(wrong).toEqual([]);
    expect(low).toBeGreaterThan(20);
  });

  it("the map stands over the card of keys, or beside it", () => {
    const wrong: string[] = [];
    let beside = 0;
    for (const [wide, high] of WINDOWS) for (const rim of rims(wide, high)) {
      const { map } = seaOn(wide, high, false, rim);
      const room = wide - rim.left - rim.right;
      // The keys go over to a second row where they do not fit on one.
      const [across, up] = room >= CARD_WIDE ? [CARD_WIDE, CARD] : [room, 2 * CARD - 10];
      const card: Box = { left: rim.left + (room - across) / 2, right: rim.left + (room + across) / 2, top: high - rim.bottom - up, bottom: high - rim.bottom };
      if (map.right < card.left) beside++;
      if (over(map, card)) wrong.push(`${wide}x${high}${rim === PLAIN ? "" : " beside a notch"}`);
    }
    expect(wrong).toEqual([]);
    expect(beside).toBeGreaterThan(50);
  });

  it("the buttons are as big as a small thumb needs, and the map big enough to read", () => {
    for (const [wide, high] of WINDOWS) {
      const { steer, loop, map } = seaOn(wide, high, true);
      expect(steer, `${wide}x${high}`).toBeGreaterThanOrEqual(76);
      expect(loop.right - loop.left, `${wide}x${high}`).toBeGreaterThanOrEqual(72);
      expect(map.right - map.left, `${wide}x${high}`).toBeGreaterThanOrEqual(80);
      const keys = seaOn(wide, high, false).map;
      expect(keys.right - keys.left, `${wide}x${high}`).toBeGreaterThanOrEqual(88);
    }
  });

  it("all that is said is set in letters that can be read", () => {
    for (const [wide, high] of WINDOWS) {
      const rules = rulesAt(SHEETS, wide, high);
      for (const selector of [".sea__said span", ".sea__said span[data-long]", ".sea__count"]) {
        const size = rules[selector]?.["font-size"];
        if (size) expect(pixels(size, wide, high), `${selector} on ${wide}x${high}`).toBeGreaterThanOrEqual(16.5);
      }
    }
  });
});
