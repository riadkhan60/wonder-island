/**
 * How the castle's games of words are pressed other than by their buttons: a
 * finger on the thing itself, on a stone, a banner, a picture or a book, and
 * the keys. Each press makes one sound, as on the buttons.
 */
import { pressesFor, type PressKeys } from "@/game/logic/actionInput";
import type { ActivityGame } from "@/game/logic/activities";
import { answered } from "@/game/state/answered";
import { useGameStore } from "@/game/state/gameStore";
import { boardPress } from "../boards";
import { tappedPlace } from "./castleKit";

const tap = (place: number) => answered(() => useGameStore.getState().tapActivity(place));

export const WORD_PRESS = {
  spelling: boardPress("spelling", (state, at) => tappedPlace({ id: "spelling", state }, at), tap),
  rhyming: boardPress("rhyming", (state, at) => tappedPlace({ id: "rhyming", state }, at), tap),
  telling: boardPress("telling", (state, at) => tappedPlace({ id: "telling", state }, at), tap),
  shelving: boardPress("shelving", (state, at) => tappedPlace({ id: "shelving", state }, at), tap),
} as const;

/** The keys that have just gone down, in the game that is on. */
export function pressKeys(id: ActivityGame["id"], keys: PressKeys, before: PressKeys): void {
  for (const press of pressesFor(id, keys, before)) answered(() => useGameStore.getState().pressActivity(press));
}
