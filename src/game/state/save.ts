/**
 * Save data. Everything lives in the browser's LocalStorage on the child's
 * own device: only game progress and settings, never anything personal.
 *
 * Saves are untrusted input (old versions, a full disk, a curious sibling
 * with dev tools), so they are always rebuilt field by field.
 */
import { isGuestWorld, type GuestWorld } from "@/game/chapter/cast";
import { openIn } from "@/game/chapter/flowers";
import { clamp } from "@/game/core/math";
import {
  PUZZLE_ROUNDS,
  bringHome,
  createProgress,
  finishPicture,
  followMilo,
  keepFlowers,
  takePhotograph,
  type MissionStatus,
  type Progress,
  type WorldProgress,
} from "@/game/logic/progression";
import { TUNE_ROUNDS } from "@/game/logic/tunes";
import { NEW_LOOK, sanitizeGraphics, type GraphicsSetting } from "@/game/config/graphics";
import type { QualitySetting } from "@/game/config/quality";
import { WORLD_IDS, type PuzzleId, type WorldId } from "@/game/world/types";
import { getWorld, isWorldId } from "@/game/world/worlds";

/**
 * Version 2 keeps one page of progress per world; version 1 knew only Rainbow
 * Forest. A world added later only adds a page, a new kind of thing to find
 * only adds a list to each page, and the last chapter only a page of its own,
 * so older saves of version 2 still load.
 */
export const SAVE_VERSION = 2;
export const PROGRESS_STORAGE_KEY = "wonder-island/progress";
export const SETTINGS_STORAGE_KEY = "wonder-island/settings";
/** How well this device keeps up with the picture: see `pictureStore.ts`. */
export const PICTURE_STORAGE_KEY = "wonder-island/picture";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** The ids in `value` that appear in `known`, each once, in their saved order. */
function knownIds(value: unknown, known: readonly { id: string }[]): string[] {
  if (!Array.isArray(value)) return [];
  const out: string[] = [];
  for (const id of value) {
    if (typeof id === "string" && !out.includes(id) && known.some((item) => item.id === id)) out.push(id);
  }
  return out;
}

/** A count of whole rounds between none and `most`; anything that is not a number counts as none. */
function rounds(value: unknown, most: number = PUZZLE_ROUNDS): number {
  return typeof value === "number" && Number.isFinite(value) ? clamp(Math.floor(value), 0, most) : 0;
}

/** Rebuilds one world's page, keeping only what is valid for that world. */
function sanitizePage(world: WorldId, raw: unknown): WorldProgress {
  const def = getWorld(world);
  const page = isRecord(raw) ? raw : {};
  const stars = knownIds(page.stars, def.stars);
  const found = knownIds(page.found, def.mission.littleOnes);

  let mission: MissionStatus =
    page.mission === "active" || page.mission === "complete" || page.mission === "not-started"
      ? page.mission
      : "not-started";
  if (mission === "complete" && found.length < def.mission.littleOnes.length) mission = "active";
  if (mission === "not-started" && found.length > 0) mission = "active";

  const saved = isRecord(page.puzzles) ? page.puzzles : {};
  const puzzles: Partial<Record<PuzzleId, number>> = {};
  for (const puzzle of def.puzzles) puzzles[puzzle] = rounds(saved[puzzle]);
  // Saves from before the gem hunt have no list of treasures, saves from before the jobs no list of jobs,
  // and saves from before the music boxes no count of tunes: they simply start with none.
  const treasures = knownIds(page.treasures, def.hunt?.items ?? []);
  const jobs = knownIds(page.jobs, def.job.spots);
  const tunes = rounds(page.tunes, TUNE_ROUNDS);
  return { stars, found, mission, puzzles, treasures, jobs, tunes };
}

/**
 * Rebuilds progress from anything, keeping only what is valid. Never throws.
 *
 * A save from before Snowflake Hills is recognised by its shape, whatever
 * version number came with it: it was one page with the old field names, and
 * becomes the Rainbow Forest page.
 */
export function sanitizeProgress(raw: unknown): Progress {
  if (!isRecord(raw)) return createProgress();
  const old = "stars" in raw || "ducklings" in raw || "rescue" in raw;
  const pages: Record<string, unknown> = old
    ? { forest: { stars: raw.stars, found: raw.ducklings, mission: raw.rescue, puzzles: raw.puzzles } }
    : raw;
  const progress = {} as Progress;
  for (const id of WORLD_IDS) progress[id] = sanitizePage(id, pages[id]);
  progress.chapter = createProgress().chapter;
  return old ? progress : withChapter(progress, raw.chapter);
}

/** Brings home again whoever was home, hangs up the photograph if everybody is on it, and leaves the flowers of Friendship Field as open as they were. */
function withChapter(progress: Progress, raw: unknown): Progress {
  const { home, photo, field } = isRecord(raw) ? raw : {};
  const worlds = Array.isArray(home) ? home.filter((id): id is GuestWorld => isWorldId(id) && isGuestWorld(id)) : [];
  const brought = worlds.reduce(bringHome, progress);
  return withField(photo === true ? takePhotograph(brought) : brought, field);
}

/** The field is kept whether or not everybody is home: a grown-up can have opened it before. */
function withField(progress: Progress, raw: unknown): Progress {
  const { followed, pictures, open } = isRecord(raw) ? raw : {};
  const before = followed === true ? followMilo(progress) : progress;
  const done = typeof pictures === "number" && Number.isFinite(pictures) ? Math.floor(pictures) : 0;
  const painted = done > 0 ? finishPicture(before, done - 1) : before;
  return typeof open === "string" && openIn(open) > 0 ? keepFlowers(painted, open) : painted;
}

/** The world a save was in, or Rainbow Forest for anything else. */
export function sanitizeWorld(raw: unknown): WorldId {
  return isWorldId(raw) ? raw : "forest";
}

export interface Settings {
  /** Music volume 0..1. */
  music: number;
  /** Sound effect volume 0..1. */
  sound: number;
  musicOn: boolean;
  soundOn: boolean;
  /** Read instructions and dialog aloud. */
  voice: boolean;
  quality: QualitySetting;
  /** A grown-up's switch: every world can be visited without collecting stars first. */
  openWorlds: boolean;
  /** Somebody has walked with Milo on this device before: nobody needs to be shown how. */
  walked: boolean;
  /** The new look, and which parts of it are switched off. */
  graphics: GraphicsSetting;
}

export const DEFAULT_SETTINGS: Settings = {
  music: 0.5,
  sound: 0.8,
  musicOn: true,
  soundOn: true,
  voice: true,
  quality: "auto",
  openWorlds: false,
  walked: false,
  graphics: NEW_LOOK,
};

const QUALITY_SETTINGS: readonly QualitySetting[] = ["auto", "low", "medium", "high"];

function volume(value: unknown, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) ? clamp(value, 0, 1) : fallback;
}

function flag(value: unknown, fallback: boolean): boolean {
  return typeof value === "boolean" ? value : fallback;
}

/** Rebuilds settings from anything, falling back to the defaults. Never throws. */
export function sanitizeSettings(raw: unknown): Settings {
  if (!isRecord(raw)) return { ...DEFAULT_SETTINGS };
  return {
    music: volume(raw.music, DEFAULT_SETTINGS.music),
    sound: volume(raw.sound, DEFAULT_SETTINGS.sound),
    musicOn: flag(raw.musicOn, DEFAULT_SETTINGS.musicOn),
    soundOn: flag(raw.soundOn, DEFAULT_SETTINGS.soundOn),
    voice: flag(raw.voice, DEFAULT_SETTINGS.voice),
    quality: QUALITY_SETTINGS.includes(raw.quality as QualitySetting)
      ? (raw.quality as QualitySetting)
      : DEFAULT_SETTINGS.quality,
    openWorlds: flag(raw.openWorlds, DEFAULT_SETTINGS.openWorlds),
    // Settings from before this was noted belong to somebody who has played already.
    walked: flag(raw.walked, true),
    graphics: sanitizeGraphics(raw.graphics),
  };
}
