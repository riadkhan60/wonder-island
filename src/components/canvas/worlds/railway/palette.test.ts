import { describe, expect, it } from "vitest";
import { apart, blueness, lightness, seen, strength } from "@/test/colours";
import { MILO, MUSIC_BOX_COLOURS } from "../../lib/palette";
import { BUSHES, CLOCK_FACE, ENGINES, GROUND, LEAVES, LIGHT, PAINT, SIGNALS, SKY, TENS_PAINT, TRACK, WATER, WHISTLE_SIGN, YARD_PAINT } from "./palette";

const greenness = (colour: string) => -seen(colour)[1];
const GRASSES = [GROUND.grass, GROUND.grassDeep, GROUND.grassShade];

/** Every two of a list. */
const pairs = <T,>(list: readonly T[]): [T, T][] => list.flatMap((a, i) => list.slice(i + 1).map((b): [T, T] => [a, b]));

describe("the colours of Whistle Junction", () => {
  it("grows green grass, darker trees that stand out from it, and flowers that stand out from their bushes", () => {
    for (const grass of [GROUND.grass, GROUND.grassDeep]) expect(greenness(grass)).toBeGreaterThan(0.09);
    expect(lightness(GROUND.grassDeep)).toBeLessThan(lightness(GROUND.grass) - 0.03);
    for (const leaf of LEAVES) expect(lightness(leaf), leaf).toBeLessThan(lightness(GROUND.grassDeep) - 0.06);
    for (const [a, b] of pairs(LEAVES)) expect(apart(a, b)).toBeGreaterThan(0.03);
    for (const flower of BUSHES.flowers) for (const green of BUSHES.greens) expect(apart(flower, green), `${flower} on ${green}`).toBeGreaterThan(0.18);
  });

  it("shows every laid and trodden ground plainly on the grass", () => {
    for (const ground of [TRACK.ballast, GROUND.paving, GROUND.cinders, GROUND.gravel, GROUND.path, GROUND.heather]) {
      for (const grass of GRASSES) expect(apart(ground, grass), `${ground} on ${grass}`).toBeGreaterThan(0.1);
    }
  });

  it("paints the track so its sleepers and its bright rails show on the ballast", () => {
    expect(apart(TRACK.sleeper, TRACK.ballast)).toBeGreaterThan(0.2);
    expect(apart(TRACK.rail, TRACK.ballast)).toBeGreaterThan(0.1);
    expect(apart(TRACK.rail, TRACK.sleeper)).toBeGreaterThan(0.3);
  });

  it("paints the three engines in colours nobody mixes up, all plain on the grass, the ballast and the sky", () => {
    const bodies = Object.values(ENGINES).map((engine) => engine.body);
    for (const [a, b] of pairs(bodies)) expect(apart(a, b)).toBeGreaterThan(0.15);
    for (const body of bodies) for (const behind of [TRACK.ballast, SKY.middle, SKY.horizon]) expect(apart(body, behind), `${body} on ${behind}`).toBeGreaterThan(0.12);
    // Milo's is green, as the brass and the red wheels and the dark boiler say on the grass; his scarf still shows in its cab.
    expect(greenness(ENGINES.milo.body)).toBeGreaterThan(0.1);
    expect(apart(MILO.scarf, ENGINES.milo.body)).toBeGreaterThan(0.25);
  });

  it("tells tens from ones by colour as well as by size, with numbers that can be read on both", () => {
    expect(apart(TENS_PAINT.coach.body, TENS_PAINT.truck.body)).toBeGreaterThan(0.3);
    expect(blueness(TENS_PAINT.coach.body)).toBeGreaterThan(0.1);
    expect(blueness(TENS_PAINT.truck.body)).toBeLessThan(-0.1);
    expect(apart(TENS_PAINT.coach.number, TENS_PAINT.coach.body)).toBeGreaterThan(0.35);
    expect(apart(TENS_PAINT.truck.number, TENS_PAINT.truck.body)).toBeGreaterThan(0.35);
  });

  it("writes dark on pale wherever a child reads a number, and never tells two hands of the clock apart by colour alone", () => {
    expect(apart(YARD_PAINT.ink, YARD_PAINT.board)).toBeGreaterThan(0.6);
    expect(apart(CLOCK_FACE.ink, CLOCK_FACE.face)).toBeGreaterThan(0.6);
    for (const hand of [CLOCK_FACE.hour, CLOCK_FACE.minute]) expect(apart(hand, CLOCK_FACE.face)).toBeGreaterThan(0.35);
    expect(apart(CLOCK_FACE.hour, CLOCK_FACE.minute)).toBeGreaterThan(0.25);
    expect(apart(YARD_PAINT.goal.body, YARD_PAINT.other.body)).toBeGreaterThan(0.25);
  });

  it("paints the whistle boards the yellow of the whistle's button, which asks for it, and not the red ring that forbids", () => {
    // `--color-sun` in src/styles/theme.css, which the button is painted with.
    expect(WHISTLE_SIGN.board).toBe("#ffd23f");
    expect(apart(WHISTLE_SIGN.ink, WHISTLE_SIGN.board)).toBeGreaterThan(0.5);
    expect(greenness(WHISTLE_SIGN.rim)).toBeGreaterThan(0.04);
    for (const behind of [...GRASSES, GROUND.paving]) expect(apart(WHISTLE_SIGN.board, behind), behind).toBeGreaterThan(0.1);
  });

  it("lights help in a colour seen on everything it may shine on", () => {
    for (const behind of [TRACK.ballast, GROUND.cinders, GROUND.gravel, GROUND.grass, TENS_PAINT.coach.body]) expect(apart(SIGNALS.glow, behind), behind).toBeGreaterThan(0.12);
  });

  it("has a soft blue sky over a warm sun, and a sea the same blue as its bed", () => {
    expect(blueness(SKY.top)).toBeGreaterThan(0.08);
    expect(SKY.fog).toBe(SKY.horizon);
    expect(blueness(LIGHT.sun)).toBeLessThan(0);
    expect(apart(GROUND.seaBed, WATER.deep)).toBeLessThan(0.06);
  });

  it("paints its music box in two strong colours of the railway, plain on the grass", () => {
    const [bottom, top] = MUSIC_BOX_COLOURS.railway;
    for (const grass of GRASSES) for (const colour of [bottom, top]) expect(apart(colour, grass)).toBeGreaterThan(0.18);
    expect(strength(bottom)).toBeGreaterThan(0.08);
    expect(apart(PAINT.cream, top)).toBeLessThan(0.08);
  });
});
