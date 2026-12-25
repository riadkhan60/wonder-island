/** The colours of the last chapter. */
import type { GuestWorld } from "@/game/chapter/cast";

export const CLOUDS = {
  top: "#ffffff",
  /** Where the light does not reach: below, and in the folds. */
  shade: "#bccdf0",
  /** What every cloud is dipped in as long as it sleeps. */
  asleep: "#d3dcf6",
  /** The great cloud, awake. */
  great: "#fff6e6",
  eye: "#3b2a33",
  glint: "#ffffff",
  cheek: "#ff9fb8",
  mouth: "#b8455f",
  tongue: "#ff8fa3",
  /** The great cloud's nightcap. */
  cap: "#6f8de0",
  capStripe: "#fff1c9",
  pompom: "#ffd24a",
} as const;

/** The steps of the great cloud at the party, from the first to the last: up through a pale rainbow. */
export const STAIRS = ["#ffcedb", "#ffd1c0", "#ffd9ae", "#f8e5a6", "#daedb2", "#bbf0cb", "#adf0ea", "#b1e8ff", "#c3ddff", "#d9d6ff", "#f2d1fc"] as const;

/** The bubbles of a snore, and the note in each. */
export const SNORES = { tint: "#e9e2ff", edge: "#8f74dc", rim: "#ffffff", shine: "#ffffff", note: "#5b43a8" } as const;

/** Every family's cloud has a breath of its island's colour, so that a child knows it again in the parade. */
export const TINTS: Readonly<Record<GuestWorld, string>> = {
  forest: "#dcf7d6",
  snow: "#e2f4ff",
  beach: "#fff0c4",
  meadow: "#ffe2c6",
  valley: "#e3f3bf",
  savanna: "#ffe6a6",
  jungle: "#c8f2dc",
  moon: "#dcd8fb",
  reef: "#ffd5d0",
  peaks: "#f3f7ff",
  canyon: "#ffd2b4",
  town: "#fff2a0",
  railway: "#dde3e6",
  harbour: "#c6e6f7",
  garden: "#fbd6ec",
  city: "#ecd9bd",
  castle: "#e8d2f8",
  funfair: "#ffc9dd",
};
