/**
 * The last chapter while it is on: Milo out over the wide sea in his plane,
 * on his feet at the party, or out in Friendship Field with everybody after
 * him. It is no world of its own. The save says "Skylark Airfield" all
 * through, so wherever a child stops, that is where the game goes on, with
 * every island that has been fetched.
 */
import { isChapterComplete, isChapterOpen, isEverybodyHome, isFieldOpen, isWorldOpen, type Progress } from "@/game/logic/progression";
import type { WorldId } from "@/game/world/types";
import { isWorldId } from "@/game/world/worlds";
import { newField, type FieldState } from "./field";
import { PARTY, isAllHere, newParty, type PartyState } from "./party";
import { newSea, type SeaState } from "./rescue";

export type Chapter = { stage: "sea"; sea: SeaState } | { stage: "party"; party: PartyState } | { stage: "field"; field: FieldState };

/** Where the balloon can go: to a world, out over the sea, to the party, or to Friendship Field. */
export type Destination = WorldId | Chapter["stage"];

const isStage = (place: string): place is Chapter["stage"] => place === "sea" || place === "party" || place === "field";

export const isWorldPlace = (place: Destination): place is WorldId => !isStage(place);

/** Whether a word, such as what a button stands for, is somewhere the balloon can go. */
export const isDestination = (word: string): word is Destination => isStage(word) || isWorldId(word);

/** Where Milo is. */
export const whereIs = (world: WorldId, chapter: Chapter | null): Destination => chapter?.stage ?? world;

/** Where the chapter's own ticket goes: over the sea and, once everybody has been fetched, to the party. */
export const chapterPlace = (progress: Progress): "sea" | "party" => (isEverybodyHome(progress) ? "party" : "sea");

/** Whether Milo may fly from one place to another. */
export function mayGo(to: Destination, from: Destination, progress: Progress, everythingOpen: boolean): boolean {
  if (to === from) return false;
  if (to === "party") return isEverybodyHome(progress);
  if (to === "sea") return isChapterOpen(progress, everythingOpen);
  if (to === "field") return isFieldOpen(progress, everythingOpen);
  // From the chapter the way back to the airfield is never closed.
  return (to === "airfield" && !isWorldPlace(from)) || isWorldOpen(progress, to, everythingOpen);
}

/** Whether its ticket can be used, on whatever island he is. Once everybody has been fetched the party is always open, even if Suki's own gliders are still out: a grown-up may have opened everything for a while. */
export const isTicketOpen = (progress: Progress, everythingOpen: boolean): boolean => mayGo(chapterPlace(progress), "airfield", progress, everythingOpen);

/** He sets out with everybody who has been fetched before; and once all of them have, with nobody: then he flies the whole rescue again for fun. */
export const newFlight = (progress: Progress, now: number): SeaState => newSea(isEverybodyHome(progress) ? [] : progress.chapter.home, now);

/** The chapter as it begins, over the sea, at the party or in the field. */
export function newChapter(stage: Chapter["stage"], progress: Progress, now: number): Chapter {
  switch (stage) {
    case "sea":
      return { stage, sea: newFlight(progress, now) };
    case "party":
      return { stage, party: newParty(now, isChapterComplete(progress)) };
    case "field":
      return { stage, field: newField(now, progress.chapter.field.pictures, progress.chapter.field.followed) };
  }
}

/** For so long he has to stand in the field before a card comes up: nobody is stopped while they run. */
const STANDS = 1;

/**
 * Reward cards wait while he is out over the sea, while the families hop off
 * their clouds, and while the photograph is taken: they would cover what there
 * is to see. In the field they wait until he stands, with everybody about him.
 */
export function cardsWait(chapter: Chapter | null): boolean {
  if (chapter === null) return false;
  switch (chapter.stage) {
    case "sea":
      return true;
    case "party": {
      const { party } = chapter;
      return party.stage !== "party" || !(isAllHere(party) || party.now - party.since >= PARTY.waits);
    }
    case "field": {
      const { stage, call, still } = chapter.field;
      return stage !== "together" || (call !== null && call.kind !== "line") || still < STANDS;
    }
  }
}
