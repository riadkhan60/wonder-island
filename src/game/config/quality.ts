/**
 * Graphics quality. "auto" guesses a tier from the device; the player (or a
 * grown-up) can always override it in Settings.
 */

export type QualityTier = "low" | "medium" | "high";
export type QualitySetting = QualityTier | "auto";

export interface QualityPreset {
  tier: QualityTier;
  /** Cap on the device pixel ratio; the biggest lever for phone GPUs. */
  maxDpr: number;
  /** Real-time shadows. When off, characters keep a cheap blob shadow. */
  shadows: boolean;
  /**
   * Whether a crowd casts real shadows as well: everything that does is drawn
   * once more, and the Canyon Cup has a hundred racers. Where they do not,
   * each has a cheap one.
   */
  crowdShadows: boolean;
  shadowMapSize: number;
  /** Fraction of flowers, grass and pebbles that are drawn. */
  decorDensity: number;
  /**
   * How many times over the grain of the ground is read for one pixel, at the
   * most, where it is seen at a slant. More keep it sharp further off, and are
   * most of what the ground costs.
   */
  grainReads: number;
  /** Gentle waves on the water and swaying flowers. */
  animatedNature: boolean;
  /** Number of drifting clouds and butterflies. */
  clouds: number;
  butterflies: number;
  /** Sparkle particles around stars. */
  sparkles: boolean;
}

export const QUALITY_PRESETS: Record<QualityTier, QualityPreset> = {
  low: {
    tier: "low",
    maxDpr: 1,
    shadows: false,
    crowdShadows: false,
    shadowMapSize: 512,
    decorDensity: 0.35,
    grainReads: 1,
    animatedNature: false,
    clouds: 5,
    butterflies: 3,
    sparkles: false,
  },
  medium: {
    tier: "medium",
    maxDpr: 1.5,
    shadows: true,
    crowdShadows: false,
    shadowMapSize: 1024,
    decorDensity: 0.7,
    grainReads: 2,
    animatedNature: true,
    clouds: 8,
    butterflies: 6,
    sparkles: true,
  },
  high: {
    tier: "high",
    maxDpr: 2,
    shadows: true,
    crowdShadows: true,
    shadowMapSize: 2048,
    decorDensity: 1,
    grainReads: 4,
    animatedNature: true,
    clouds: 11,
    butterflies: 9,
    sparkles: true,
  },
};

export interface DeviceHints {
  /** navigator.hardwareConcurrency, when the browser reveals it. */
  cores?: number;
  /** navigator.deviceMemory in GB, when the browser reveals it. */
  memoryGb?: number;
  /** True for phones and tablets (touch is the main pointer). */
  coarsePointer: boolean;
}

/**
 * Guesses a sensible tier. Touch devices never start on high. Few cores tell
 * of a weak one only where the browser tells its memory as well: Safari does
 * not, and it says 4 cores for every iPhone, whatever is inside. There it
 * starts on medium, and steps down if the frame rate says so.
 */
export function detectQualityTier(device: DeviceHints): QualityTier {
  const { cores, memoryGb, coarsePointer } = device;
  if (coarsePointer) {
    if (memoryGb !== undefined && (memoryGb <= 3 || (cores !== undefined && cores <= 4))) return "low";
    return "medium";
  }
  if ((cores !== undefined && cores <= 2) || (memoryGb !== undefined && memoryGb <= 2)) return "low";
  if (cores !== undefined && cores >= 8 && (memoryGb === undefined || memoryGb >= 8)) return "high";
  return "medium";
}

export function resolveQuality(setting: QualitySetting, device: DeviceHints): QualityPreset {
  return QUALITY_PRESETS[setting === "auto" ? detectQualityTier(device) : setting];
}

/** Reads the hints the current browser is willing to share. Safe on the server. */
export function readDeviceHints(): DeviceHints {
  if (typeof navigator === "undefined" || typeof window === "undefined") return { coarsePointer: false };
  const nav = navigator as Navigator & { deviceMemory?: number };
  return {
    cores: nav.hardwareConcurrency,
    memoryGb: nav.deviceMemory,
    coarsePointer: window.matchMedia?.("(pointer: coarse)").matches ?? false,
  };
}
