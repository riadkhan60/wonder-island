/** What the balloon's card shows: a place for every world of the island, and after them one for the last chapter. */
import { EVERYBODY } from "@/game/chapter/cast";
import { chapterPlace, isWorldPlace, mayGo, type Chapter, type Destination } from "@/game/chapter/chapter";
import type { WorldId } from "@/game/world/types";
import { ALL_WORLDS } from "@/game/world/worlds";
import { homeSoFar, isChapterOpen, starsToOpen, type Progress } from "./progression";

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
  id: Chapter["stage"];
  name: string;
  state: PlaceState;
  /** The friends fetched so far, and how many there are. */
  found: number;
  total: number;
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

/** Out over the sea, until everybody has been fetched; from then on to the party. */
export function rescuePlace(progress: Progress, here: Destination, everythingOpen: boolean): RescuePlace {
  const id = isWorldPlace(here) ? chapterPlace(progress) : here;
  return {
    id,
    name: id === "party" ? "Big Party" : "Big Rescue",
    state: id === here ? "here" : isChapterOpen(progress, everythingOpen) ? "open" : "closed",
    found: homeSoFar(progress),
    total: EVERYBODY.length,
  };
}
