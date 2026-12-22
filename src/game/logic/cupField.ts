/**
 * Who races in the Canyon Cup besides Milo: every friend from every world of
 * the island, then the canyon's own three racers, Skip, Pepper and Monty, and
 * the three marmots who race down the sled run in Breezy Peaks.
 *
 * A grown-up whose little ones Milo has brought home takes them along: they
 * ride in the grown-up's kart. Little ones still lost somewhere stay lost
 * until they are found, so their grown-up races alone.
 */
import type { LittleKind, NpcId } from "@/game/world/types";
import { ALL_WORLDS } from "@/game/world/worlds";
import type { Progress } from "./progression";
import { MARMOTS, type MarmotId } from "./sledRace";

export type RacerId = NpcId | "skip" | "pepper" | "monty" | MarmotId;

/** The canyon's racers, who race nowhere else. */
const CANYON_RACERS: readonly { id: RacerId; name: string }[] = [
  { id: "skip", name: "Skip" },
  { id: "pepper", name: "Pepper" },
  { id: "monty", name: "Monty" },
];

/** Everyone who races, each by the name a child knows them by: a friend's first name. */
const NAMES = new Map<RacerId, string>([
  ...ALL_WORLDS.flatMap((world) => world.npcs.map((npc): [RacerId, string] => [npc.id, npc.name.split(" ")[0]])),
  ...CANYON_RACERS.map(({ id, name }): [RacerId, string] => [id, name]),
  ...MARMOTS.map(({ id, name }): [RacerId, string] => [id, name]),
]);

/** The whole field, the friends world by world as the island lists them. */
export const CUP_FIELD: readonly RacerId[] = [...NAMES.keys()];

/** What a racer is called. */
export function racerName(id: RacerId): string {
  return NAMES.get(id) ?? id;
}

/** The little ones of each grown-up who has any, and the world they live in. */
const FAMILIES = new Map(ALL_WORLDS.map((world) => [world.mission.host as RacerId, world] as const));

/** A grown-up's little ones, whether or not Milo has brought them home yet: what kind they are and how many; nobody for a racer who has none. */
export function familyOf(id: RacerId): { kind: LittleKind; count: number } | null {
  const world = FAMILIES.get(id);
  return world ? { kind: world.mission.kind, count: world.mission.littleOnes.length } : null;
}

/** Who rides in a racer's kart: the grown-up's own little ones, all of them, once Milo has brought them home; otherwise nobody. */
export function passengers(id: RacerId, progress: Progress): { kind: LittleKind; count: number } | null {
  const world = FAMILIES.get(id);
  return world && progress[world.id].mission === "complete" ? familyOf(id) : null;
}
