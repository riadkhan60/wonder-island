/**
 * The nine stones of the crossing west of the castle, and how they move while
 * Moat Letters is played: a stone whose letter was not the next one dips
 * under the water and comes up again, and one Milo lands on gives a little.
 * Nothing here knows about React.
 */
import type * as THREE from "three";
import type { ActivityGame } from "@/game/logic/activities";
import { STONE } from "@/game/world/castle/layout";
import type { StepSpec } from "@/game/world/types";

/** How far down a stone goes when it dips, enough for its letter to go under, and how long it takes to go and come back. */
export const DIP = { deep: STONE.top + 0.2, time: 1.5 } as const;
/** How long one of Milo's hops is, from stone to stone. */
export const HOP_TIME = 0.5;
/** How far and how long a stone gives under him. */
const GIVE = { deep: 0.06, time: 0.42 } as const;

const COLUMNS = 3;

/** How far down a stone of the nine is at this moment of a game, counted row by row from the park's bank. */
export function stoneDip(game: ActivityGame | null | undefined, stone: number): number {
  if (game?.id !== "spelling") return 0;
  const { played, dipped, moved, way } = game.state;
  const [row, column] = [Math.floor(stone / COLUMNS), stone % COLUMNS];
  if (dipped && dipped.row === row && dipped.column === column) {
    const t = (played - dipped.at) / DIP.time;
    // Down gently, a moment under, and up gently.
    return t > 0 && t < 1 ? DIP.deep * Math.sin(Math.PI * t) ** 0.8 : 0;
  }
  if (way.length > 0 && row === way.length - 1 && way[row] === column) {
    const t = (played - moved - HOP_TIME) / GIVE.time;
    return t > 0 && t < 1 ? GIVE.deep * Math.sin(Math.PI * t) : 0;
  }
  return 0;
}

/** Puts a stone where it stands, so far down in the water. They are all of one shape, each turned its own way, with its top where the map has it. */
export function placeStone(step: StepSpec, down: number, object: THREE.Object3D, like: Pick<StepSpec, "height"> = step): void {
  object.position.set(step.x, step.y + step.height - like.height - down, step.z);
  object.rotation.set(0, step.x * 1.7 + step.z, 0);
  object.scale.setScalar(1);
}
