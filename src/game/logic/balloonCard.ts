/** What the balloon's card shows: a place for every world of the island. */
import type { WorldId } from "@/game/world/types";
import { ALL_WORLDS } from "@/game/world/worlds";
import { isWorldOpen, starsToOpen, type Progress } from "./progression";

/** One world's place on the card. */
export interface BalloonPlace {
  id: WorldId;
  name: string;
  /** The world Milo is in, one he can fly to, or one that wants more stars first. */
  state: "here" | "open" | "closed";
  /** The stars found there so far, and how many there are. */
  found: number;
  total: number;
  /** How many more stars, from anywhere on the island, would open it: none once they are found. */
  need: number;
}

/** Every world's place on the card, in the order the worlds open in. */
export function balloonPlaces(progress: Progress, here: WorldId, everythingOpen: boolean): BalloonPlace[] {
  return ALL_WORLDS.map(({ id, name, stars }) => ({
    id,
    name,
    state: id === here ? "here" : isWorldOpen(progress, id, everythingOpen) ? "open" : "closed",
    found: progress[id].stars.length,
    total: stars.length,
    need: starsToOpen(progress, id),
  }));
}
