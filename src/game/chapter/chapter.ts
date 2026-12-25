/**
 * The last chapter while it is on: Milo out over the wide sea in his plane,
 * or on his feet at the party. It is no world of its own. The save says
 * "Skylark Airfield" all through, so wherever a child stops, that is where
 * the game goes on, with every island that has been fetched.
 */
import { isChapterOpen, isEverybodyHome, isWorldOpen, type Progress } from "@/game/logic/progression";
import type { WorldId } from "@/game/world/types";
import { isWorldId } from "@/game/world/worlds";
import { isAllHere, type PartyState, PARTY } from "./party";
import { newSea, type SeaState } from "./rescue";

export type Chapter = { stage: "sea"; sea: SeaState } | { stage: "party"; party: PartyState };

/** Where the balloon can go: to a world, out over the sea, or to the party. */
export type Destination = WorldId | Chapter["stage"];

export const isWorldPlace = (place: Destination): place is WorldId => place !== "sea" && place !== "party";

/** Whether a word, such as what a button stands for, is somewhere the balloon can go. */
export const isDestination = (word: string): word is Destination => word === "sea" || word === "party" || isWorldId(word);

/** Where Milo is. */
export const whereIs = (world: WorldId, chapter: Chapter | null): Destination => chapter?.stage ?? world;

/** Where the chapter's own ticket goes: over the sea and, once everybody has been fetched, to the party. */
export const chapterPlace = (progress: Progress): Chapter["stage"] => (isEverybodyHome(progress) ? "party" : "sea");

/** Whether Milo may fly from one place to another. */
export function mayGo(to: Destination, from: Destination, progress: Progress, everythingOpen: boolean): boolean {
  if (to === from) return false;
  if (to === "party") return isEverybodyHome(progress);
  if (to === "sea") return isChapterOpen(progress, everythingOpen);
  // From the chapter the way back to the airfield is never closed.
  return (to === "airfield" && !isWorldPlace(from)) || isWorldOpen(progress, to, everythingOpen);
}

/** He sets out with everybody who has been fetched before; and once all of them have, with nobody: then he flies the whole rescue again for fun. */
export const newFlight = (progress: Progress, now: number): SeaState => newSea(isEverybodyHome(progress) ? [] : progress.chapter.home, now);

/** Reward cards wait while he is out over the sea, while the families hop off their clouds, and while the photograph is taken: they would cover what there is to see. */
export function cardsWait(chapter: Chapter | null): boolean {
  if (chapter === null) return false;
  if (chapter.stage === "sea") return true;
  const { party } = chapter;
  return party.stage !== "party" || !(isAllHere(party) || party.now - party.since >= PARTY.waits);
}
