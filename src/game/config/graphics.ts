/**
 * The new look: ten graphics upgrades, each with its own switch. This is only
 * the plain part: what they are called, how strong each of them is on which
 * level of picture quality, and what a family has switched off. What they draw
 * is under `src/components/canvas/upgrades`.
 */
import type { QualityTier } from "./quality";

export const UPGRADES = [
  "displacement",
  "scannedTextures",
  "alphaFoliage",
  "instancing",
  "softShadows",
  "subsurface",
  "planarReflection",
  "animatedNormals",
  "volumetricFog",
  "emissiveBloom",
] as const;

export type Upgrade = (typeof UPGRADES)[number];

/** What the settings call each of them, and what it does. */
export const UPGRADE_WORDS: Readonly<Record<Upgrade, { name: string; tells: string }>> = {
  displacement: { name: "Bumpy rocks", tells: "Rocks and cliffs have bumps and dents instead of smooth sides." },
  scannedTextures: { name: "Painted surfaces", tells: "Wood, bricks and stone show soft brush strokes." },
  alphaFoliage: { name: "Leafy trees", tells: "Trees and bushes near Milo have real leaves." },
  instancing: { name: "Grass", tells: "Short grass grows around Milo wherever the ground is green." },
  softShadows: { name: "Soft shadows", tells: "Shadows have softer edges, and everybody stands firmly on the ground." },
  subsurface: { name: "Sunlit leaves", tells: "Leaves, petals and flags glow when the sun is behind them." },
  planarReflection: { name: "Mirror water", tells: "Water mirrors the sky, and the island on High." },
  animatedNormals: { name: "Ripples", tells: "Small waves run across the light on the water." },
  volumetricFog: { name: "Soft haze", tells: "A thin haze lies over the ground far away." },
  emissiveBloom: { name: "Glow", tells: "Stars, lamps and lanterns have a soft light around them." },
};

/** How strong an upgrade is: not there at all, the light version, or the full one. */
export type Strength = 0 | 1 | 2;
export type Strengths = Readonly<Record<Upgrade, Strength>>;

const all = (strength: Strength) => Object.fromEntries(UPGRADES.map((upgrade) => [upgrade, strength])) as Record<Upgrade, Strength>;

/** The game as it looked before there were any. */
export const NO_UPGRADES: Strengths = Object.freeze(all(0));

/** Low graphics are for phones that can only just keep up, and stay as they are. */
export const STRENGTHS: Readonly<Record<QualityTier, Strengths>> = {
  low: NO_UPGRADES,
  medium: Object.freeze(all(1)),
  high: Object.freeze(all(2)),
};

/** What a family has chosen. */
export interface GraphicsSetting {
  /** All of them at once: the game as it is now, or as it was before. */
  newLook: boolean;
  /** Those that are switched off by themselves, in the order of `UPGRADES`. */
  off: readonly Upgrade[];
}

export const NEW_LOOK: GraphicsSetting = { newLook: true, off: [] };
export const OLD_LOOK: GraphicsSetting = { newLook: false, off: [] };

/** One step of what a device is given: a level of pictures, and how much of the new look there may be on it. */
export interface Rung {
  tier: QualityTier;
  most: Strength;
}

const rungs = (...steps: [QualityTier, Strength][]): readonly Rung[] => Object.freeze(steps.map(([tier, most]) => Object.freeze({ tier, most })));
const BEFORE: Readonly<Record<QualityTier, readonly Rung[]>> = {
  low: rungs(["low", 0]),
  medium: rungs(["medium", 0], ["low", 0]),
  high: rungs(["high", 0], ["medium", 0], ["low", 0]),
};
const NOW: Readonly<Record<QualityTier, readonly Rung[]>> = {
  low: BEFORE.low,
  medium: rungs(["medium", 1], ["medium", 0], ["low", 0]),
  high: rungs(["high", 2], ["high", 1], ["medium", 1], ["medium", 0], ["low", 0]),
};

/**
 * What a device shows that looked good enough for `detected`, and what it
 * shows instead each time it turns out that it cannot keep up. The new look
 * goes first, so that no phone ends up with less than the game gave it before
 * there was one.
 */
export const ladder = (detected: QualityTier, newLook: boolean): readonly Rung[] => (newLook ? NOW : BEFORE)[detected];

const known = new Map<string, Strengths>();

/** How strong each upgrade is just now, and none of them stronger than `most`. The same object comes back for the same setting. */
export function strengthsOf(tier: QualityTier, { newLook, off }: GraphicsSetting, most: Strength = 2): Strengths {
  const full = STRENGTHS[tier];
  if (!newLook || most === 0 || full === NO_UPGRADES) return NO_UPGRADES;
  const on = UPGRADES.filter((upgrade) => !off.includes(upgrade));
  const key = `${tier}:${most}:${on.join()}`;
  let strengths = known.get(key);
  if (!strengths) {
    strengths = Object.freeze(Object.fromEntries(UPGRADES.map((upgrade) => [upgrade, on.includes(upgrade) ? Math.min(most, full[upgrade]) : 0])) as Record<Upgrade, Strength>);
    known.set(key, strengths);
  }
  return strengths;
}

/** The setting with one of the ten switched on or off. */
export function switched(setting: GraphicsSetting, upgrade: Upgrade, on: boolean): GraphicsSetting {
  return { ...setting, off: UPGRADES.filter((other) => (other === upgrade ? !on : setting.off.includes(other))) };
}

/** Rebuilds a saved setting from anything. Never throws. */
export function sanitizeGraphics(raw: unknown): GraphicsSetting {
  const { newLook, off } = typeof raw === "object" && raw !== null ? (raw as Record<string, unknown>) : {};
  return {
    newLook: typeof newLook === "boolean" ? newLook : NEW_LOOK.newLook,
    off: Array.isArray(off) ? UPGRADES.filter((upgrade) => off.includes(upgrade)) : [],
  };
}

/** What the settings say under the switch for the new look, `most` of which the device could keep up with. */
export function graphicsHint(tier: QualityTier, { newLook }: GraphicsSetting, most: Strength = 2): string {
  if (tier === "low") return "It begins with Medium pictures. On Low the game stays as it was, for phones that need it easy.";
  if (!newLook) return "The game looks as it did before.";
  if (most === 0) return "It was too much for this device, so the game looks as it did before. Choose Medium above to see it all the same.";
  if (most < STRENGTHS[tier].instancing) return "Its light version is on, so that the game runs smoothly here. Choose High above to see all of it.";
  return "Grass, leafy trees, soft shadows and shining water. Turn it off if the game runs slowly.";
}
