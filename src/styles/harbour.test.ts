import { describe, expect, it } from "vitest";
import { pixels, rulesAt, styleRules } from "@/test/styles";

const HARBOUR = styleRules("harbour.css");
const ALL = ["controls.css", "hud.css", "harbour.css"].flatMap((file) => styleRules(file));
const says = (selector: string) => Object.assign({}, ...HARBOUR.filter((rule) => rule.selector === selector && rule.screens.length === 0).map((rule) => rule.says)) as Record<string, string>;

describe("the buttons of the games on the quay", () => {
  it("measure what is on them by the whole button, and not by the picture itself", () => {
    // Every button keeps what is on it in the middle, which leaves a grid no wider than its picture: a share of that is a tiny picture.
    const buttons = styleRules("controls.css").find((rule) => rule.selector === ".btn")!.says;
    expect(buttons["justify-content"]).toBe("center");
    const pick = says(".btn.quay__pick");
    expect(pick.display).toBe("grid");
    expect(pick["place-content"]).toBe("stretch");
  });

  it("show an arrow as big as a coin's number, or bigger", () => {
    for (const side of ["inline-size", "block-size"]) {
      expect(parseFloat(says(".btn.quay__pick .icon")[side]), side).toBeGreaterThan(50);
      expect(parseFloat(says(".quay__art")[side]), side).toBeGreaterThan(80);
    }
  });
});

describe("the regatta on a short phone held upright", () => {
  /**
   * What Gulliver says is beside his card there, from 190 px down, with 183 px for it where the phone is 360 px wide and 153 where it is 320;
   * and Brake begins at 277. "That is buoy 4. Buoy 2 is to the north-east!" has three lines if "the north-east!" fits, 6.92 times as wide as its letters are big.
   */
  it("ends what is said above the pedals, to its last word", () => {
    for (const [wide, high, room] of [[360, 512, 183], [320, 512, 153]]) {
      const all = rulesAt(ALL, wide, high);
      const talk = ".activity__foot > .activity__talk .said span";
      const said = { ...all[":is(.cheer, .said) span"], ...all[`.activity[data-steering="drive"] ${talk}`], ...all[`.activity[data-game="sailing"] ${talk}`] };
      const [above, side] = said.padding.split(" ").map((one) => pixels(one, wide, high));
      const [letters, edge] = [pixels(said["font-size"], wide, high), parseFloat(said.border)];
      expect(6.92 * letters, `${wide} × ${high}`).toBeLessThanOrEqual(room - 2 * (side + edge));
      expect(190 + 3 * 1.15 * letters + 2 * (above + edge), `${wide} × ${high}`).toBeLessThan(277 - 6);
    }
  });
});

describe("Captain's Compass on a small tablet held upright", () => {
  it("ends the card short of the go pedal, which stands higher than the wheel", () => {
    for (const [wide, high] of [[550, 900], [570, 860], [600, 889], [600, 960], [640, 960], [700, 1024], [768, 1024]]) {
      const all = rulesAt(ALL, wide, high);
      const steer = pixels(all[".activity, .kart-pad, .sea"]["--steer-size"], wide, high);
      const most = all['.activity[data-game="charting"][data-steering] .activity__call']?.["max-inline-size"] ?? "100%";
      const pedal = pixels(all[".btn.pedal--go"]["inline-size"], wide, high, { "steer-size": steer });
      expect(pixels(most, wide, high, { "100%": 1000, "steer-size": steer }), `${wide} × ${high}`).toBeLessThanOrEqual(1000 - pedal);
    }
  });
});
