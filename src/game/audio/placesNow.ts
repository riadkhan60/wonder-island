/**
 * Lets the places that sound be heard as Milo comes by them: a few times a
 * second it is looked where he is, and `audio.ts` does the swelling and fading.
 */
import { clamp } from "@/game/core/math";
import { celebrationUp, useGameStore } from "@/game/state/gameStore";
import { useProgressStore } from "@/game/state/progressStore";
import { runtime } from "@/game/state/runtime";
import type { WorldId } from "@/game/world/types";
import { getWorld } from "@/game/world/worlds";
import { audio } from "./audio";
import { placeSound, type PlaceSound } from "./places";

/** How often it is looked where he is. */
export const LOOK_MS = 250;

/** So high over the ground a place is as loud as from beside it, and over so much more it is gone: nobody hears a brook from an eagle's back. */
const HIGH = { from: 4, over: 14 } as const;

type Showing = Pick<ReturnType<typeof useGameStore.getState>, "phase" | "panel" | "activity" | "celebrations" | "chapter" | "flight">;

/**
 * What is to be heard of the places where Milo is: nothing while the game is
 * paused or a card, a panel or the storybook is up, nor up in the balloon, on
 * the title screen or in the last chapter, which has a sea of its own.
 */
export function placeNow(state: Showing, world: WorldId, { x, y, z }: { x: number; y: number; z: number }): PlaceSound | null {
  if (state.phase !== "playing" || state.panel !== null || state.flight !== null || state.chapter !== null || celebrationUp(state)) return null;
  const heard = placeSound(world, x, z);
  if (!heard) return null;
  const high = y - Math.max(getWorld(world).supportHeight(x, z), getWorld(world).config.seaLevel);
  const near = 1 - clamp((high - HIGH.from) / HIGH.over, 0, 1);
  if (near === 1) return heard;
  const volume = Math.round(heard.volume * near * 20) / 20;
  return volume > 0 ? { ...heard, volume } : null;
}

/** Looks from now on. Returns what ends it. */
export function connectPlaces(): () => void {
  let last: PlaceSound | null = null;
  const look = () => {
    const now = placeNow(useGameStore.getState(), useProgressStore.getState().world, runtime.player);
    if (now?.id === last?.id && now?.rate === last?.rate && now?.volume === last?.volume) return;
    last = now;
    audio.setPlace(now);
  };
  const timer = setInterval(look, LOOK_MS);
  // A card or a pause is not waited for.
  const off = useGameStore.subscribe((state, before) => {
    if (state.phase !== before.phase || state.panel !== before.panel || state.celebrations !== before.celebrations || state.flight !== before.flight) look();
  });
  return () => {
    clearInterval(timer);
    off();
    audio.setPlace(null);
  };
}
