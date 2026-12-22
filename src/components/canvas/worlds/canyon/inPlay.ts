/**
 * What the pieces of Turbo Canyon's driving games share as they are drawn:
 * the game that is on, how far a frame moves them on, the colours of the
 * sparkles that burst from them, and the soft halo round whatever is lit up
 * to help.
 */
import * as THREE from "three";
import type { ActivityGame } from "@/game/logic/activities";
import { useGameStore } from "@/game/state/gameStore";
import { getGlowTexture } from "../../lib/materials";

/** The state of each game, by its name. */
export type GameStates = { [G in ActivityGame as G["id"]]: G["state"] };

/** The state of a game of the hub, if it is the one on just now. */
export function gameOn<K extends ActivityGame["id"]>(id: K): GameStates[K] | null {
  const game = useGameStore.getState().activity?.game;
  return game && game.id === id ? (game.state as GameStates[K]) : null;
}

/** How far a frame moves the pieces on, in seconds: nothing while the game is paused, and never more than a tenth of a second. */
export function frameStep(rawDelta: number): number {
  return useGameStore.getState().phase === "playing" ? Math.min(rawDelta, 0.1) : 0;
}

/** Gold sparkles, from a number chosen right; bright confetti, from a parcel left at its house. */
export const GOLD = ["#ffd43b", "#ffe066", "#fff3b0", "#ffffff"] as const;
export const CONFETTI = ["#ff5a6e", "#ffd43b", "#4fc463", "#3f8ff2", "#b27cff", "#ffffff"] as const;

/** Puffs of red sand, from a kart coming down off the ramp. */
export const SAND = ["#e9a468", "#f2b577", "#dd9258", "#f6d2a6"] as const;

/** The halo round a board lit up to help: its colour, how bright it is, how fast it pulses, and how much it swells as it does. */
export const HALO = { colour: "#ffe066", bright: 0.95, pulse: 4, swell: 0.08 } as const;

/** The halo's look, shared by every halo of a game, so that they pulse together. */
export function newHaloMaterial(): THREE.SpriteMaterial {
  const material = new THREE.SpriteMaterial({ map: getGlowTexture(), color: HALO.colour, transparent: true, opacity: HALO.bright, depthWrite: false, fog: false });
  material.name = "game-halo";
  return material;
}

/** How bright the halos are at `time` (between four fifths and all of their brightness), and how big against their full size. */
export function haloPulse(time: number): { bright: number; size: number } {
  const pulse = Math.sin(time * HALO.pulse);
  return { bright: HALO.bright * (0.8 + 0.2 * pulse), size: 1 + HALO.swell * pulse };
}
