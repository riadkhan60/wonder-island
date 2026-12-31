/** The picture that stands there while the game is on its way, and while the balloon is. */
import { describe, expect, it } from "vitest";
import { lettersAt, pixels, rulesAt, styleRules, type StyleRule } from "@/test/styles";

const RULES = styleRules("veil.css");
const LOGO = styleRules("menu.css");
/** What is only for those who do not mind that things move. */
const isLively = ({ screens }: StyleRule) => screens.some((one) => one.includes("prefers-reduced-motion: no-preference"));
const said = (rules: readonly StyleRule[], selector: string) => Object.assign({}, ...rules.filter((rule) => rule.selector === selector).map(({ says }) => says)) as Record<string, string>;

const WINDOWS = [[280, 653], [320, 320], [320, 480], [390, 664], [568, 320], [640, 360], [844, 331], [844, 390], [820, 1180], [1280, 720], [1920, 1080], [2560, 1440]] as const;

describe("the words on the veil", () => {
  it("stand before the clouds that drift by, and so do the stars", () => {
    expect(said(RULES, ".veil__sky").position).toBe("absolute");
    for (const thing of [".veil > .logo", ".veil__steps", ".veil > .veil__text"]) expect(said(RULES, thing).position, thing).toBe("relative");
  });

  it("can be read from the other side of the room where the window is a big one", () => {
    for (const [wide, high] of WINDOWS) {
      const size = pixels(rulesAt(RULES, wide, high)[".veil__text"]["font-size"], wide, high, { rem: lettersAt(wide, high) });
      expect(size, `${wide} × ${high}`).toBeGreaterThanOrEqual(Math.max(20, 0.033 * Math.min(wide, high)));
      expect(size, `${wide} × ${high}`).toBeLessThan(0.11 * Math.min(wide, high));
    }
  });
});

describe("the stars that fill while the game is loaded", () => {
  it("are big enough for a small finger, and all three stand beside each other in every window", () => {
    for (const [wide, high] of WINDOWS) {
      const rules = rulesAt(RULES, wide, high);
      const names = { rem: lettersAt(wide, high) };
      const star = pixels(rules[".veil__step"]["inline-size"], wide, high, names);
      expect(star, `${wide} × ${high}`).toBeGreaterThanOrEqual(44);
      expect(pixels(rules[".veil__step"]["block-size"], wide, high, names), `${wide} × ${high}`).toBe(star);
      expect(3 * star + 2 * pixels(rules[".veil__steps"].gap, wide, high, names), `${wide} × ${high}`).toBeLessThan(wide - 40);
    }
  });

  it("have room between the name of the game and the words, in the lowest windows too", () => {
    for (const [wide, high] of WINDOWS) {
      const rules = rulesAt(RULES, wide, high);
      const names = { rem: lettersAt(wide, high) };
      const px = (length: string) => pixels(length, wide, high, names);
      const veil = rules[".veil"];
      const logo = rules[".veil > .logo"];
      const parts = [px(logo["font-size"]) * 1.88, px(logo["margin-block-end"]), px(rules[".veil__step"]["block-size"]), px(rules[".veil__text"]["font-size"]) * 1.5];
      expect(parts.reduce((sum, one) => sum + one, 2 * px(veil.gap)), `${wide} × ${high}`).toBeLessThan(high - 24);
    }
  });

  it("hop when they are tapped, and so do the letters of the name, before a line of the game's code is there", () => {
    for (const [rules, thing] of [[RULES, ".veil__step"], [LOGO, ".logo__letter"]] as const) {
      const lively = rules.filter(isLively);
      const pressed = said(lively, `${thing}:active`);
      // Up at once under the finger, and slowly down again: a tap is over before one could see anything else.
      expect(pressed.translate, thing).toMatch(/^0 -[\d.]+r?em$/);
      expect(Number.parseFloat(pressed["transition-duration"]), thing).toBeLessThanOrEqual(80);
      const down = /translate (\d+)ms/.exec(said(lively, thing).transition);
      expect(Number(down?.[1]), thing).toBeGreaterThanOrEqual(400);
      expect(Number(down?.[1]), thing).toBeLessThanOrEqual(900);
    }
  });

  it("only light up when they are tapped where somebody wants things to keep still", () => {
    const still = RULES.filter((rule) => !isLively(rule));
    expect(said(still, ".veil__step:active").translate).toBeUndefined();
    expect(said(still, ".veil__step::before").opacity).toBe("0");
    expect(said(still, ".veil__step:active::before").opacity).toBe("1");
  });

  it("show which one is at work: it glimmers slowly, or stands there half full where nothing is to move", () => {
    const still = said(RULES.filter((rule) => !isLively(rule)), ".veil__step[data-next] .veil__gold");
    expect(Number(still.opacity)).toBeGreaterThan(0.2);
    expect(Number(still.opacity)).toBeLessThan(0.6);
    // Much slower than three times a second.
    const lively = said(RULES.filter(isLively), ".veil__step[data-next] .veil__gold").animation;
    expect(Number(/([\d.]+)s/.exec(lively)?.[1])).toBeGreaterThanOrEqual(1);
    expect(lively).toMatch(/infinite alternate$/);
  });
});
