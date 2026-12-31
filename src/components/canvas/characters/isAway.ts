import { runtime } from "@/game/state/runtime";
import type { NpcId } from "@/game/world/types";

/** Whether a friend is off with Milo in one of the games, so not in their usual place. */
export const isAway = (id: NpcId): boolean => runtime.racing || runtime.away.includes(id);
