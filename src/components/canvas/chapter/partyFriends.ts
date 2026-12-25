/**
 * The airfield's own friends at the party. While Milo runs about they stand
 * in their places, and he can talk to them as on any day; for the photograph
 * they hop up on the great cloud with everybody else, and there is nobody
 * where they stood. No React in here.
 */
import type { PartyStage } from "@/game/chapter/party";
import { PARTY_WORLD } from "@/game/chapter/partyPlaces";
import { PLAYER } from "@/game/config/player";
import type { NpcId, Point2 } from "@/game/world/types";

export const FRIENDS_HERE: readonly NpcId[] = PARTY_WORLD.npcs.map((npc) => npc.id);
const NOBODY: readonly NpcId[] = [];
/** So much air there has to be between Milo and a friend who comes back before they are solid again. */
const ROOM = 0.12;

/** Who is not in their place just now. `drawn` says whether they are ready to be drawn among all the others: as long as they are not, they stay. */
export const friendsAway = (stage: PartyStage, drawn: boolean): readonly NpcId[] => (stage === "arrival" || stage === "party" || !drawn ? NOBODY : FRIENDS_HERE);

/** Whether a friend of so many metres in radius stands in Milo's way, by whether they did a moment ago. Whoever comes back to where he is standing lets him out first. */
export const standsInTheWay = (did: boolean, away: boolean, milo: Point2, friend: Point2, radius: number): boolean =>
  !away && (did || Math.hypot(milo.x - friend.x, milo.z - friend.z) > radius + PLAYER.radius + ROOM);
