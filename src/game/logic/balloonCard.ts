/** What the balloon's card shows: a place for every world of the island, and after them one for the last chapter and one for Friendship Field. */
import { EVERYBODY } from "@/game/chapter/cast";
import { chapterPlace, mayGo, type Destination } from "@/game/chapter/chapter";
import { FIELD_WORLD } from "@/game/chapter/fieldPlaces";
import type { WorldId } from "@/game/world/types";
import { ALL_WORLDS } from "@/game/world/worlds";
import { hasStarted, homeSoFar, isWorldOpen, starsToOpen, type Progress } from "./progression";

/** The place Milo is in, one he can fly to, or one that wants something done first. */
export type PlaceState = "here" | "open" | "closed";

/** One world's place on the card. */
export interface BalloonPlace {
  id: WorldId;
  name: string;
  state: PlaceState;
  /** The stars found there so far, and how many there are. */
  found: number;
  total: number;
  /** How many more stars, from anywhere on the island, would open it: none once they are found. */
  need: number;
}

/** The last chapter's place, which wants no stars but Suki's gliders at home. */
export interface RescuePlace {
  id: "sea" | "party";
  name: string;
  state: PlaceState;
  /** The friends fetched so far, and how many there are. */
  found: number;
  total: number;
}

/** Friendship Field's place, which wants the big photograph. */
export interface FieldPlace {
  id: "field";
  name: string;
  state: PlaceState;
  /** The flower pictures that have opened there. */
  pictures: number;
}

/** Every world's place on the card, in the order the worlds open in. */
export function balloonPlaces(progress: Progress, here: Destination, everythingOpen: boolean): BalloonPlace[] {
  return ALL_WORLDS.map(({ id, name, stars }) => ({
    id,
    name,
    state: id === here ? "here" : mayGo(id, here, progress, everythingOpen) ? "open" : "closed",
    found: progress[id].stars.length,
    total: stars.length,
    need: starsToOpen(progress, id),
  }));
}

/** The island that the stars have opened and where he has not done anything yet, or null: what the balloon has to tell him. */
export function newIsland(progress: Progress, here: WorldId): WorldId | null {
  return ALL_WORLDS.find(({ id }) => id !== here && isWorldOpen(progress, id) && !hasStarted(progress, id))?.id ?? null;
}

/**
 * As Milo comes so near to the balloon, in metres, it says that it can fly
 * somewhere new. He lands right beside it, so on an island that is new to him
 * it waits until he has been about: so far away from it, and back.
 */
export const READY = { within: 11, about: 18 } as const;

/** Milo on an island, since he came to it. */
export interface Visitor {
  /** Whether he knows his way about: he has been here before, or has had a look round. */
  about: boolean;
}

export const landsOn = (progress: Progress, here: WorldId): Visitor => ({ about: hasStarted(progress, here) });

/** The island the balloon has to speak of, now that he is so far from it, or null. */
export function readyFor(visitor: Visitor, far: number, progress: Progress, here: WorldId): WorldId | null {
  if (far > READY.about) visitor.about = true;
  return visitor.about && far <= READY.within ? newIsland(progress, here) : null;
}

/** Out over the sea, until everybody has been fetched; from then on to the party. */
export function rescuePlace(progress: Progress, here: Destination, everythingOpen: boolean): RescuePlace {
  const id = here === "sea" || here === "party" ? here : chapterPlace(progress);
  return {
    id,
    name: id === "party" ? "Big Party" : "Big Rescue",
    state: id === here ? "here" : mayGo(id, here, progress, everythingOpen) ? "open" : "closed",
    found: homeSoFar(progress),
    total: EVERYBODY.length,
  };
}

export function fieldPlace(progress: Progress, here: Destination, everythingOpen: boolean): FieldPlace {
  return {
    id: "field",
    name: FIELD_WORLD.name,
    state: here === "field" ? "here" : mayGo("field", here, progress, everythingOpen) ? "open" : "closed",
    pictures: progress.chapter.field.pictures,
  };
}
