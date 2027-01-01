import { SQUARE } from "@/components/canvas/upgrades/softEdges";
import { given, worksOut } from "./glsl";

/** The four looks at the picture of the shadows that a phone takes for a spot, each way: how far those before it and those past it lie from it, in dots, and how much they count. */
export type FourLooks = Readonly<Record<"before" | "past" | "low" | "high", Readonly<{ x: number; y: number }>>>;

/** One of these looks in a shader: from where, whether before the spot or past it to the right, and the same upwards. */
export const ONE_OF_FOUR = /texture\( shadowMap, (\w+) \+ (before|past)\.x \* right \+ (before|past)\.y \* up \)/g;

const DOTS = 1024;
const among = worksOut(given(SQUARE, "among"), "at", "shadowMapSize");
const [low, high] = ["low", "high"].map((name) => worksOut(given(SQUARE, name), "among"));
const [before, past] = ["before", "past"].map((name) => worksOut(given(SQUARE, name), "among", "low", "high"));

/** Where they lie for a spot at this place of the picture, in dots from its corner, worked out from the shader's own words. */
export function fourLooks(x: number, y: number): FourLooks {
  const [across, along] = [x, y].map((place) => {
    const share = among({ xy: place / DOTS }, DOTS);
    const [little, much] = [low(share), high(share)];
    return { low: little, high: much, before: before(share, little, much), past: past(share, little, much) };
  });
  const both = (name: keyof FourLooks) => ({ x: across[name], y: along[name] });
  return { before: both("before"), past: both("past"), low: both("low"), high: both("high") };
}
