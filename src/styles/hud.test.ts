/** What stands over the game while Milo plays. */
import { describe, expect, it } from "vitest";
import { pixels, rulesAt, styleRules, toldTo } from "@/test/styles";

const HUD = styleRules("hud.css");
const BUTTONS = ["leaf", "sun", "sky", "coral", "teal", "lilac"].map((tone) => `var(--color-${tone})`);

describe("what is said about a try", () => {
  it("does not look like something to press: no white rim, no edge below, and none of the buttons' colours", () => {
    for (const [wide, high] of [[390, 664], [844, 390], [1280, 720]]) {
      const all = rulesAt(HUD, wide, high);
      const plain = all[":is(.cheer, .said) span"];
      expect(plain.border).toMatch(/transparent$/);
      expect(plain["box-shadow"]).not.toMatch(/^0 \d+px 0 /);
      for (const [selector, says] of Object.entries(all)) {
        if (/^\.(cheer|said) span\[data-(result|tone)/.test(selector) && says.background) expect(BUTTONS, selector).not.toContain(says.background);
      }
    }
  });

  it("has the star of a right answer beside the words, not on a line of its own above them", () => {
    for (const [wide, high] of [[390, 664], [844, 390], [1280, 720]]) {
      expect(rulesAt(HUD, wide, high)['.cheer span[data-result="correct"]'], `${wide} × ${high}`).toMatchObject({ display: "inline-flex", "align-items": "center" });
    }
  });

  it("breaks between two sentences before it breaks within one", () => {
    expect(rulesAt(HUD, 390, 664)[".sentence"]).toMatchObject({ display: "inline-block" });
  });

  const LINE = ":is(.cheer, .said) span";
  /** The plate under the play mat for a right answer: its letters, what they leave to the words, and how high it is with so many lines of them. */
  const plate = (wide: number, high: number, long: boolean) => {
    const all = rulesAt(HUD, wide, high);
    const says = { ...all[LINE], ...all[".cheer span"], ...(long && { ...all[`${LINE}[data-long]`], ...all[".cheer span[data-long]"] }) };
    const px = (length: string) => pixels(length, wide, high);
    const [above, side = above] = says.padding.split(" ");
    const [letters, edge] = [px(says["font-size"]), parseFloat(says.border)];
    const star = { ...all[".cheer__star"] };
    // The mat's page keeps 12 px clear at either side.
    const words = wide - 2 * (12 + edge + px(says["padding-inline"] ?? side)) - letters * (parseFloat(star["inline-size"]) + parseFloat(star["margin-inline-start"]) + parseFloat(all['.cheer span[data-result="correct"]'].gap));
    const tall = (lines: number) => Math.max(lines * parseFloat(says["line-height"]) * letters, parseFloat(star["block-size"]) * letters) + 2 * (px(above) + edge);
    return { letters, words, tall, kept: px(all[".cheer"]["min-block-size"]) };
  };

  /**
   * In the running game the widest sentence of 24 letters is 11.61 times as wide as its letters are big, the widest of 30, up
   * to where a sentence is kept in one piece, 14.13 times, and "Wonderful! Yellow with zigzags!", the longest half of a longer line, 14.5 times.
   */
  it("fits in the two lines that the play mat keeps free on an upright phone, however long it is", () => {
    for (const [wide, high] of [[320, 568], [340, 600], [360, 560], [360, 640], [360, 740], [375, 553], [375, 667], [384, 700], [390, 664], [412, 780], [430, 830], [480, 850], [600, 960], [768, 1024]]) {
      const size = `${wide} × ${high}`;
      const [short, long] = [plate(wide, high, false), plate(wide, high, true)];
      expect(short.words / short.letters, size).toBeGreaterThan(11.61);
      expect(long.words / long.letters, size).toBeGreaterThan(14.5);
      for (const one of [short, long]) {
        expect(one.tall(2), size).toBeLessThanOrEqual(one.kept);
        expect(one.letters, size).toBeGreaterThanOrEqual(15);
      }
    }
  });

  it("has letters of one size in the corner of a low screen, where a long line has as many lines as it needs", () => {
    for (const [wide, high] of [[480, 320], [568, 320], [844, 390]]) expect(plate(wide, high, true).letters, `${wide} × ${high}`).toBe(plate(wide, high, false).letters);
  });

  it("fits in the one line that is kept free on a wider screen, with its star", () => {
    for (const [wide, high] of [[800, 600], [1024, 768], [1280, 720], [1180, 820]]) {
      const { tall, kept } = plate(wide, high, false);
      expect(tall(1), `${wide} × ${high}`).toBeLessThanOrEqual(kept);
    }
  });
});

describe("Digby's card on a phone held sideways", () => {
  /** With his face, a truck for five scoops and the arrow it is 314 px wide on a screen of 640 × 360, which left his words beside it a column one word wide, down to behind Brake. */
  it("leaves out his face for the sake of his words, up to the size of a small phone", () => {
    const face = (wide: number, high: number) => rulesAt(HUD, wide, high)['.activity[data-game="digging"] .task:has(> .task__way) .task__face'];
    for (const [wide, high] of [[568, 320], [640, 300], [640, 360], [667, 331], [667, 375]]) expect(face(wide, high), `${wide} × ${high}`).toEqual({ display: "none" });
    for (const [wide, high] of [[390, 664], [740, 340], [844, 390], [800, 600], [1280, 720]]) expect(face(wide, high), `${wide} × ${high}`).toBeUndefined();
  });
});

describe("a friend's card on a small phone", () => {
  const px = (length: string, wide: number, high: number) => pixels(length, wide, high);

  /**
   * The card with a drawing, and with the longest words that do not break: in the running game "3 big blocks" is 5.29 times
   * as wide as its letters are big, and "counterclockwise!" 7.43 times.
   */
  it("keeps off both edges: the words break first, and what is drawn has what they leave", () => {
    for (const [wide, high] of [[320, 568], [340, 600], [360, 560], [360, 640], [360, 740], [375, 553], [375, 667], [384, 700]]) {
      const size = `${wide} × ${high}`;
      const all = rulesAt(HUD, wide, high);
      const [card, sum, words] = [all[".task"], all[".task__sum"], all[".task__words"]];
      const most = px(card["max-inline-size"], wide, high);
      expect(most, size).toBeLessThanOrEqual(wide - 8);
      expect(all[".task__what"], size).toMatchObject({ flex: "0 1000 auto", "min-inline-size": "min-content" });
      expect(all[".task__picture"], size).toMatchObject({ flex: "0 1 auto", "min-inline-size": "0" });
      expect(all[".task__picture > svg"]["min-inline-size"], size).toBe("0");
      const [, , , left] = card.padding.split(" ");
      const around = px(left, wide, high) + px(card["padding-inline-end"], wide, high) + px(all[".task__face, .task__way"]["inline-size"], wide, high) + 2 * px(card.gap, wide, high);
      const frame = 2 * (px(sum.padding.split(" ")[1], wide, high) + parseFloat(sum.border));
      const longest = Math.max(frame + 5.29 * px(sum["font-size"], wide, high), 7.43 * px(words["font-size"], wide, high));
      expect(most - around - longest, `room for the drawing at ${size}`).toBeGreaterThan(60);
    }
  });

  /** On the ABC Climb held sideways it stands left of three big letters. "Start", the longest word of "Start with H!", is 2.37 times as wide as its letters are big. */
  it("has room beside the letters of the climb on the smallest phone held sideways", () => {
    const pad = ".activity__foot:has(> .holds)";
    for (const [wide, high] of [[480, 320], [500, 330], [533, 320], [568, 320], [600, 340]]) {
      const all = rulesAt(HUD, wide, high);
      const on = (what: string) => ({ ...all[what], ...all[`${pad} ${what}`] });
      const [call, word, letter] = [on(".call"), on(".call__word"), on(".btn.holds__letter")];
      // The page keeps 12 px clear at each side, and the letters stand in the middle of what is left.
      const column = (wide - 24 - 3 * px(letter["inline-size"], wide, high) - 2 * px(on(".holds").gap, wide, high)) / 2 - px(all[pad].gap.split(" ")[1], wide, high);
      const [, right, , left] = call.padding.split(" ");
      const around = [left, right, call.gap, on(".call__face")["inline-size"], ...word["padding-inline"].split(" ")].reduce((sum, one) => sum + px(one, wide, high), 0);
      expect(around + 2.37 * px(word["font-size"], wide, high), `${wide} × ${high}`).toBeLessThanOrEqual(column + 6);
    }
  });
});

describe("the tune that Milo copies", () => {
  it("is over him in the middle on a phone held sideways as well, off the stones he has to find", () => {
    for (const [wide, high] of [[844, 390], [667, 331], [640, 300], [1280, 720], [390, 664]]) {
      const all = rulesAt(HUD, wide, high);
      const tune = { ...all[".tune"], ...all[".ui:has(> .pad) > .tune"] };
      expect(tune["inset-block"] ?? "", `${wide} × ${high}`).not.toMatch(/^auto/);
      const rem = Number(/([\d.]+)rem\)$/.exec(tune["inset-block-start"])![1]);
      // The top of the bar beside a notch-free edge is 12 px down; Milo's ears begin above the middle.
      expect(12 + rem * 16 + 3.7 * 16, `${wide} × ${high}`).toBeLessThan(high * 0.5);
      expect(12 + rem * 16, `${wide} × ${high}`).toBeGreaterThanOrEqual(12 + 3.4 * 16);
    }
  });
});

describe("a note for something found while a word of help is up", () => {
  const names = { "safe-top": 12, "safe-bottom": 12, slot: 0, "slot-shift": 0 };
  const isTip = (selector: string) => [".tip", ".ui:has(> .pad) > .tip"].includes(selector);
  const isNote = (selector: string) => [".toast", ".ui:has(> .pad):has(> .tip) .toast"].includes(selector);

  it("stands below it on a phone held upright, where both come under the bar", () => {
    for (const [wide, high] of [[390, 664], [360, 640], [375, 553], [320, 568], [430, 932], [600, 960]]) {
      const [tip, note] = [toldTo(HUD, wide, high, isTip), toldTo(HUD, wide, high, isNote)];
      const px = (length: string, more = {}) => pixels(length.replace(/(--[\w-]+), 0\)/g, "$1)"), wide, high, { ...names, ...more });
      // The longest of these lines take two rows, and three on the narrowest phones.
      const rows = wide < 360 ? 3 : 2;
      const foot = px(tip["inset-block-start"]) + px(tip["padding-block-start"]) + px(tip["padding-block-end"]) + rows * Number(tip["line-height"]) * px(tip["font-size"]);
      expect(px(note["inset-block-start"], { "slot-shift": note["--slot-shift"] ?? 0 }), `${wide} × ${high}`).toBeGreaterThan(foot + 4);
    }
  });

  it("stays where it is on wider screens and on a phone held sideways, where the word of help is at the bottom", () => {
    for (const [wide, high] of [[844, 390], [640, 360], [568, 320], [820, 1180], [720, 1000]]) {
      expect(toldTo(HUD, wide, high, isTip)["inset-block-start"], `${wide} × ${high}`).toBe("auto");
      expect(toldTo(HUD, wide, high, isNote)["--slot-shift"] ?? "0", `${wide} × ${high}`).toBe("0");
    }
  });
});

describe("the stick that comes to the thumb", () => {
  it("lies over the picture without taking the tap that is meant for what is under it", () => {
    expect(rulesAt(HUD, 844, 390)[".stick__base"]).toMatchObject({ "pointer-events": "none" });
  });

  it("glides home when it is let go, but comes at once, and is yellow while he runs", () => {
    const all = rulesAt(HUD, 844, 390);
    expect(all[".stick:not([data-active]) .stick__base"]?.transition).toMatch(/^translate 160ms/);
    expect(all[".stick__base"]?.transition).toBeUndefined();
    expect(all[".stick[data-running] .stick__knob"]?.background).toBe("var(--color-sun)");
  });
});

describe("what stands at the bottom of a low window with a keyboard", () => {
  const rem = (length: string) => Number(/([\d.]+)rem/.exec(length)?.[1] ?? 0) * 16;

  it("leaves Milo in view: his feet are at two thirds of the height, and the prompt begins below them", () => {
    for (const [wide, high] of [[844, 390], [740, 360], [640, 360]]) {
      const prompt = rulesAt(HUD, wide, high)[".talk-prompt"];
      expect(high - 12 - rem(prompt["inset-block-end"]) - rem(prompt["min-block-size"]), `${wide} × ${high}`).toBeGreaterThan(high * 0.67);
    }
  });

  it("is a lower card of keys than in a big window", () => {
    const [low, big] = [rulesAt(HUD, 844, 390), rulesAt(HUD, 1280, 720)];
    expect(rem(low[".hints--play .kbd"]["block-size"])).toBeLessThan(28);
    expect(rem(low[".hints--play"].padding)).toBeLessThan(rem(big[".hints--play"].padding));
  });
});

describe("a word of help on an upright phone", () => {
  it("is up in the sky, for Milo stands right above the stick, and between the thumbs on one held sideways", () => {
    expect(rulesAt(HUD, 390, 664)[".ui:has(> .pad) > .tip"]["inset-block"]).toMatch(/safe-top.* auto$/);
    expect(rulesAt(HUD, 844, 390)[".ui:has(> .pad) > .tip"]["inset-block"]).toMatch(/^auto /);
  });
});

describe("the card of a talk", () => {
  const SIZES = [[320, 568], [360, 640], [390, 664], [412, 915], [480, 320], [568, 320], [640, 360], [844, 390], [768, 1024], [1280, 720]];
  const rem = (size: string) => Number(/^-?[\d.]+(?=rem)/.exec(size)![0]);

  it("has the button that reads aloud on its upper edge, above the words, so that they and the big button have the whole width", () => {
    for (const [wide, high] of SIZES) {
      const all = rulesAt(HUD, wide, high);
      const again = all[".btn.bubble__again"];
      expect(again, `${wide} × ${high}`).toMatchObject({ position: "absolute", "inset-inline-end": "1.1rem" });
      expect(rem(again["inset-block-start"]) + rem(again["block-size"]), `${wide} × ${high}`).toBeLessThanOrEqual(rem(all[".bubble"].padding));
    }
  });

  it("has the words beside the big button only on a low screen that is wide enough for both, and else above it", () => {
    for (const [wide, high] of SIZES) {
      const all = rulesAt(HUD, wide, high);
      const beside = high < 497 && wide >= 640;
      expect(all[".bubble"].display, `${wide} × ${high}`).toBe(beside ? "grid" : undefined);
      // The dots have a row to themselves there, from its start: at its end they would be under the speaker. Elsewhere they do where the big button leaves them no room.
      if (beside) expect(all[".bubble__foot .pips"]).toEqual({ "flex-basis": "100%" });
      expect(`${all[".bubble__foot"]["flex-wrap"]} ${all[".bubble__foot"]["flex-flow"]}`, `${wide} × ${high}`).toContain("wrap");
      expect(all[".bubble__next"]["margin-inline-start"]).toBe("auto");
    }
  });

  /** The picture takes room beside the word: with the usual margins "I will find them!" would break in two on many phones. */
  it("has slimmer margins in its big button on narrow upright phones, so that the word stays on one line", () => {
    for (const [wide, high] of [[320, 568], [360, 640], [390, 664], [412, 915]]) expect(rulesAt(HUD, wide, high)[".bubble__next"]["padding-inline"], `${wide} × ${high}`).toBe("0.65em");
    for (const [wide, high] of [[480, 320], [640, 360], [844, 390], [768, 1024], [1280, 720]]) expect(rulesAt(HUD, wide, high)[".bubble__next"]["padding-inline"], `${wide} × ${high}`).toBeUndefined();
  });
});

describe("the card of keys in a game with buttons", () => {
  /**
   * The foot it stands in is just as wide as the widest thing in it, and that is often this card. A limit taken from the
   * foot's width comes out a hair narrower than the keys where the letters are not a whole number of pixels, as on most
   * laptops, and then the last key fell into a row of its own.
   */
  it("has no limit in width but the room there is, so that its keys stay on one row wherever one fits", () => {
    for (const [wide, high] of [[1024, 768], [1280, 720], [1366, 768], [1536, 864], [1920, 1080]]) {
      const card = rulesAt(HUD, wide, high)[".hints--action"];
      expect(card["max-inline-size"], `${wide} × ${high}`).toBeUndefined();
      expect(card["margin-inline"], `${wide} × ${high}`).toBe("0.5rem");
    }
  });

  it("makes way at the crane in a low window, where the card with the picture to build would stand on the blocks", () => {
    const gone = (wide: number, high: number) => rulesAt(HUD, wide, high)['.activity[data-machine="crane"] .hints--action']?.display;
    for (const [wide, high] of [[1024, 600], [1280, 620], [1366, 650], [1024, 700]]) expect(gone(wide, high), `${wide} × ${high}`).toBe("none");
    for (const [wide, high] of [[1024, 768], [1280, 720], [1366, 768], [1920, 1080]]) expect(gone(wide, high), `${wide} × ${high}`).toBeUndefined();
  });
});

describe("the card of keys beside a mat", () => {
  it("is there in every window with room for it, and in no lower or narrower one", () => {
    for (const [wide, high] of [[1024, 620], [1024, 768], [1280, 620], [1920, 1080]]) expect(rulesAt(HUD, wide, high)[".hints--mat"].display, `${wide} × ${high}`).toBe("grid");
    for (const [wide, high] of [[1000, 700], [1280, 560], [844, 390], [820, 1180]]) expect(rulesAt(HUD, wide, high)[".hints--mat"].display, `${wide} × ${high}`).toBe("none");
  });

  /** Measured in the running game with all 28 mats: there nothing lies under it that has to be counted. */
  it("stands in the lower corner only where the leftmost piece keeps clear of it, and else below the way out", () => {
    for (const [wide, high] of [[1280, 620], [1280, 720], [1920, 1080]]) {
      const card = rulesAt(HUD, wide, high)[".hints--mat"];
      expect([card["inset-block-start"], card["inset-block-end"]], `${wide} × ${high}`).toEqual([undefined, "var(--safe-bottom)"]);
    }
    for (const [wide, high] of [[1024, 620], [1024, 768], [1200, 720], [1279, 700]]) {
      const card = rulesAt(HUD, wide, high)[".hints--mat"];
      expect([card["inset-block-start"], card["inset-block-end"]], `${wide} × ${high}`).toEqual(["calc(var(--safe-top) + 9.4rem)", "auto"]);
    }
  });
});
