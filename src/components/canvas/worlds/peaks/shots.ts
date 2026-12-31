/**
 * Where the camera watches from while Milo races, flies and climbs: behind
 * his sled down the run, behind Skye in the sky, and out in front of the
 * climbing rock. Each shot is worked out from where he is, and the camera
 * glides after it, so it never jerks about with him.
 */
import { expDamp, smoothstep } from "@/game/core/math";
import type { Side, Sled } from "@/game/logic/sledRace";
import type { ShotRuntime } from "@/game/state/runtime";
import { CLIMBING_WALL } from "@/game/world/peaks/courses";
import { RUN_FORKS, RUN_TRACK } from "@/game/world/peaks/run";
import { terrainHeight } from "@/game/world/peaks/terrain";
import { poseAt, type TrackPose } from "@/game/world/track";
import type { Point3 } from "@/game/world/types";
import { localPoint, placePoint, sledPlace, type Place } from "./rides";

export function newShot(): ShotRuntime {
  return { x: 0, y: 0, z: 0, lookX: 0, lookY: 0, lookZ: 1 };
}

/**
 * On the sled run: this far back up the run from Milo and at least this far
 * above him, and above the snow under the camera; looking at a point this far
 * on down the run, this high above the snow. Across the run, the camera
 * follows him this share of the way, and the point it looks at that share.
 * Going by what stands in a fork, it keeps at least `forkClear` out to the
 * side he took, from `forkHold` before it to as far past, easing out to there
 * and back over `forkEase` either side.
 */
export const RACE_SHOT = {
  back: 6,
  up: 2.6,
  clear: 1.6,
  ahead: 5,
  lookUp: 0.8,
  follow: 0.5,
  lookFollow: 0.7,
  forkClear: 2.4,
  forkHold: 2,
  forkEase: 3,
} as const;

/**
 * How far across the run the camera is at a distance along it: `across`,
 * unless it is going by what stands in a fork, when it is out on the side
 * Milo took there (before he has, the side he is on).
 */
function roundForks(along: number, across: number, taken: readonly Side[], sled: Sled): number {
  RUN_FORKS.forEach((fork, k) => {
    const ease = smoothstep(RACE_SHOT.forkHold + RACE_SHOT.forkEase, RACE_SHOT.forkHold, Math.abs(along - fork.at));
    if (ease <= 0) return;
    const side = taken[k] ? (taken[k] === "left" ? -1 : 1) : sled.across < 0 ? -1 : 1;
    across += (side * RACE_SHOT.forkClear - across) * ease;
  });
  return across;
}

const behind: TrackPose = { x: 0, y: 0, z: 0, dirX: 0, dirZ: 1, climb: 0 };
const ahead: TrackPose = { x: 0, y: 0, z: 0, dirX: 0, dirZ: 1, climb: 0 };

export function raceShot(sled: Sled, taken: readonly Side[], out: ShotRuntime): ShotRuntime {
  const milo = sledPlace(sled);
  const back = sled.along - RACE_SHOT.back;
  poseAt(RUN_TRACK, Math.max(0, back), behind);
  // Before the top of the run, on back up the way it sets off.
  const beyond = Math.max(0, -back);
  const across = roundForks(back, sled.across * RACE_SHOT.follow, taken, sled);
  out.x = behind.x - behind.dirX * beyond - behind.dirZ * across;
  out.z = behind.z - behind.dirZ * beyond + behind.dirX * across;
  out.y = Math.max(milo.y + RACE_SHOT.up, terrainHeight(out.x, out.z) + RACE_SHOT.clear);
  poseAt(RUN_TRACK, sled.along + RACE_SHOT.ahead, ahead);
  const lookAcross = sled.across * RACE_SHOT.lookFollow;
  out.lookX = ahead.x - ahead.dirZ * lookAcross;
  out.lookZ = ahead.z + ahead.dirX * lookAcross;
  out.lookY = terrainHeight(out.lookX, out.lookZ) + RACE_SHOT.lookUp;
  return out;
}

/**
 * On Skye's back: this far behind her and this far above, looking at a point
 * this far ahead and this far above her. Only the way she heads turns the
 * camera; however she leans and tips, the sky stays level. While she asks
 * which way to go, it draws back a little and looks higher: her words lie over
 * the top of the picture, and the high hoop has to be seen below them.
 */
export const FLIGHT_SHOT = { back: 7.5, up: 2.2, ahead: 8, lookUp: 0.4, asks: { back: 10.5, lookUp: 2.5 } } as const;

export function flightShot(skye: Place, out: ShotRuntime, asks = false): ShotRuntime {
  const { back, lookUp } = asks ? FLIGHT_SHOT.asks : FLIGHT_SHOT;
  const aheadX = Math.sin(skye.yaw);
  const aheadZ = Math.cos(skye.yaw);
  out.x = skye.x - aheadX * back;
  out.y = skye.y + FLIGHT_SHOT.up;
  out.z = skye.z - aheadZ * back;
  out.lookX = skye.x + aheadX * FLIGHT_SHOT.ahead;
  out.lookY = skye.y + lookUp;
  out.lookZ = skye.z + aheadZ * FLIGHT_SHOT.ahead;
  return out;
}

/**
 * At the climbing rock: this far out from its face, this far above Milo's
 * feet and at least this far above the ground; looking at a point this far
 * out from the face and this far above his feet, between him and the row of
 * holds above him. Across the face, the camera follows him this share of the
 * way, and the point it looks at that share: only a little, so all three
 * holds stay in view even on a tall phone held upright.
 */
export const CLIMB_SHOT = { out: 8, up: 0.8, clear: 1.2, lookOut: 0.5, lookUp: 1.3, follow: 0.15, lookFollow: 0.1 } as const;

/** The foot of the climbing rock: x across its face, y up, z out from it. */
const ROCK: Place = { x: CLIMBING_WALL.x, y: CLIMBING_WALL.y, z: CLIMBING_WALL.z, yaw: CLIMBING_WALL.yaw, pitch: 0, roll: 0 };
const spot: Point3 = { x: 0, y: 0, z: 0 };

export function climbShot(milo: Point3, out: ShotRuntime): ShotRuntime {
  const [across] = localPoint(ROCK, milo);
  placePoint(ROCK, [across * CLIMB_SHOT.follow, 0, CLIMB_SHOT.out], spot);
  out.x = spot.x;
  out.z = spot.z;
  out.y = Math.max(milo.y + CLIMB_SHOT.up, terrainHeight(spot.x, spot.z) + CLIMB_SHOT.clear);
  placePoint(ROCK, [across * CLIMB_SHOT.lookFollow, 0, CLIMB_SHOT.lookOut], spot);
  out.lookX = spot.x;
  out.lookY = milo.y + CLIMB_SHOT.lookUp;
  out.lookZ = spot.z;
  return out;
}

/**
 * How quickly the camera glides after its shot: where it is, and, a little
 * quicker, the point it looks at. A shot further off than `jump` metres is cut
 * to straight away, as when a race starts again at the top of the run.
 */
export const SHOT_DAMP = { position: 3.5, look: 6, jump: 15 } as const;

function copyShot(to: ShotRuntime, from: ShotRuntime): ShotRuntime {
  to.x = from.x;
  to.y = from.y;
  to.z = from.z;
  to.lookX = from.lookX;
  to.lookY = from.lookY;
  to.lookZ = from.lookZ;
  to.wider = from.wider;
  return to;
}

/** Moves `shot` on after `target` by `dt` seconds; straight onto it when `snap` is set. */
export function dampShot(shot: ShotRuntime, target: ShotRuntime, dt: number, snap: boolean): ShotRuntime {
  if (snap || Math.hypot(target.x - shot.x, target.y - shot.y, target.z - shot.z) > SHOT_DAMP.jump) return copyShot(shot, target);
  shot.x = expDamp(shot.x, target.x, SHOT_DAMP.position, dt);
  shot.y = expDamp(shot.y, target.y, SHOT_DAMP.position, dt);
  shot.z = expDamp(shot.z, target.z, SHOT_DAMP.position, dt);
  shot.lookX = expDamp(shot.lookX, target.lookX, SHOT_DAMP.look, dt);
  shot.lookY = expDamp(shot.lookY, target.lookY, SHOT_DAMP.look, dt);
  shot.lookZ = expDamp(shot.lookZ, target.lookZ, SHOT_DAMP.look, dt);
  shot.wider = expDamp(shot.wider ?? 0, target.wider ?? 0, SHOT_DAMP.position, dt);
  return shot;
}
