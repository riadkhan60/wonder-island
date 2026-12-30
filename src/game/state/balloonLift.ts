/**
 * The balloon's ride in the running game: from frame to frame it says where
 * Milo is in it, tells of what is to be heard, and tells the store when all
 * that there is to see of it has been seen.
 */
import { runRide, type BalloonGround, type RideRun } from "@/game/logic/balloonRide";
import type { Point3 } from "@/game/world/types";
import { gameEvents } from "./events";
import { useGameStore } from "./gameStore";
import { runtime, type CarryRuntime } from "./runtime";

/** How hard he comes down from a hop into the basket, or out of it (see `landImpact`). */
const LANDS = 7;
/** He holds on to nothing. */
const GRIPS: CarryRuntime["grips"] = [
  [0, 0, 0],
  [0, 0, 0],
];

/** Takes the ride on by `dt` seconds. Where the balloon is while it is away from its place, and null while it stands there. */
export function tickBalloon(run: RideRun, ground: BalloonGround, dt: number): Point3 | null {
  const game = useGameStore.getState();
  const { aloft } = game;
  // To the child he looks round, wherever the camera is.
  const now = runRide(run, aloft, ground, dt, runtime.camera.yaw + Math.PI);
  if (!now || !aloft) {
    runtime.lifted = null;
    return now && now.balloon;
  }
  const { milo, balloon, eye, moments } = now;
  const { x, y, z } = aloft.place;
  runtime.lifted = { carry: { ...milo, pitch: 0, roll: 0, pose: "stand", steer: 0, speed: 0, grips: GRIPS }, waits: { x, y, z }, eye };
  for (const moment of moments) {
    if (moment === "over") {
      game.endRide();
      // On his own feet nothing carries him any more.
      if (!useGameStore.getState().aloft) runtime.lifted = null;
      continue;
    }
    if (moment === "hops") runtime.player.sinceJump = 0;
    if (moment === "lands") Object.assign(runtime.player, { sinceLand: 0, landImpact: LANDS });
    gameEvents.emit("balloon-ride", { moment });
  }
  return balloon;
}
