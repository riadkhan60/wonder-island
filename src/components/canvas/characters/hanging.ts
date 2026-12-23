/**
 * Little ones who hang from a rail by their feet when they are home, as bats
 * do. Each flutters up from its place on the grass, lands on top of the rail
 * and swings over, and hangs there swaying a little, its face to whoever comes
 * up from the south. The rail runs from west to east.
 */
import { lerp, smoothstep } from "@/game/core/math";

/** How long one takes from the grass until it hangs, in seconds. */
export const HANG_TIME = 1.8;
/** How far over the middle of the rail its feet are as it lands, and how far under it as it hangs; how high it flutters over it; and how it swings and turns to and fro. */
const FEET = { on: 0.07, under: 0.03, over: 0.16 } as const;
const SWAY = { far: 0.12, quick: 1.25, turn: 0.18, slow: 0.5 } as const;

/** Where its feet are when it is `up` of its way, from 0 on the ground to 1 hanging still; how far it has swung over, and which way it faces. Drawn as a turn about x, then about y. */
export function hangingAt(up: number, ground: number, rail: number, time: number, offset: number): { y: number; tip: number; yaw: number } {
  const risen = smoothstep(0, 0.6, up);
  const over = smoothstep(0.55, 1, up);
  const flutter = FEET.over * Math.sin(Math.PI * smoothstep(0.1, 0.66, up));
  return {
    y: lerp(lerp(ground, rail + FEET.on, risen), rail - FEET.under, over) + flutter,
    tip: (Math.PI + SWAY.far * Math.sin(time * SWAY.quick + offset)) * over,
    // It lands looking away from whoever comes, and is turned to them by swinging over.
    yaw: Math.PI + SWAY.turn * Math.sin(time * SWAY.slow + offset * 2) * over,
  };
}
