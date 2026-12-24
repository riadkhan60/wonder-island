/**
 * Everybody whom Milo fetches in the last chapter: every friend and every
 * little one of the eighteen islands around Skylark Airfield, and those he
 * has only raced or ridden, who live there too. Two hundred animals in all;
 * the airfield's own twelve wait at home for them.
 */
import { MARMOTS } from "@/game/logic/sledRace";
import { RIVAL_NAMES } from "@/game/logic/pondLaps";
import type { Species, WorldId } from "@/game/world/types";
import { ALL_WORLDS, getWorld } from "@/game/world/worlds";

/** An island that somebody has to be fetched from. */
export type GuestWorld = Exclude<WorldId, "airfield">;

export interface Passenger {
  id: string;
  /** What a child knows them by: a friend's first name. */
  name: string;
  world: WorldId;
  /** One of the island's friends, one of its little ones, or somebody else Milo has met there. */
  kind: "friend" | "guest" | "little";
  /** What animal a friend is, or a guest who is of the same kind as one. */
  species?: Species;
}

export function isGuestWorld(world: WorldId): world is GuestWorld {
  return world !== "airfield";
}

/** The eighteen islands, in the order a child meets them. */
export const GUEST_WORLDS: readonly GuestWorld[] = ALL_WORLDS.map((world) => world.id).filter(isGuestWorld);

/** Whose pony is whose in the castle: Milo rides Domino, and each of the seven friends has one of their own. */
const PONIES = [{ id: "pony-domino", name: "Domino" }, ...getWorld("castle").npcs.map(({ id, name }) => ({ id: `pony-${id}`, name: `${name.split(" ")[0]}'s pony` }))];

/** Those who live on an island and have no games or little ones of their own there. */
const GUESTS: Partial<Record<GuestWorld, readonly Pick<Passenger, "id" | "name" | "species">[]>> = {
  peaks: MARMOTS.map(({ id, name }) => ({ id, name })),
  canyon: [
    { id: "skip", name: "Skip" },
    { id: "pepper", name: "Pepper" },
    { id: "monty", name: "Monty" },
  ],
  railway: [
    { id: "tansy", name: "Tansy", species: "ferret" },
    { id: "teasel", name: "Teasel", species: "ferret" },
  ],
  garden: [...Object.entries(RIVAL_NAMES).map(([id, name]) => ({ id, name })), { id: "shimmer", name: "Shimmer" }],
  castle: PONIES,
};

/** Everybody of one island: its friends, whoever else lives there, and its little ones. */
function peopleOf(world: WorldId): Passenger[] {
  const { npcs, mission } = getWorld(world);
  return [
    ...npcs.map(({ id, name, species }): Passenger => ({ id, name: name.split(" ")[0], world, kind: "friend", species })),
    ...((isGuestWorld(world) && GUESTS[world]) || []).map((guest): Passenger => ({ ...guest, world, kind: "guest" })),
    ...mission.littleOnes.map(({ id, name }): Passenger => ({ id, name, world, kind: "little" })),
  ];
}

const ABOARD = Object.fromEntries(GUEST_WORLDS.map((world) => [world, peopleOf(world)])) as unknown as Readonly<Record<GuestWorld, readonly Passenger[]>>;

/** Who comes along on an island's cloud. */
export const passengersOf = (world: GuestWorld): readonly Passenger[] => ABOARD[world];

/** Everybody who is brought home, island by island. */
export const EVERYBODY: readonly Passenger[] = GUEST_WORLDS.flatMap(passengersOf);
export const TO_BRING_HOME = EVERYBODY.length;

/** The friends and little ones of the airfield, who are at home already. */
export const HOSTS: readonly Passenger[] = peopleOf("airfield");

/** Lola's six lambs come along with her, and nobody counts them: whoever counts lambs falls asleep. */
export const EXTRAS: readonly Passenger[] = ["blue", "yellow"].flatMap((bell) => [1, 2, 3].map((n): Passenger => ({ id: `lamb-${bell}-${n}`, name: "Lamb", world: "peaks", kind: "guest" })));

const BY_ID = new Map([...EVERYBODY, ...HOSTS, ...EXTRAS].map((one) => [one.id, one]));

/** Somebody who is at the party. */
export function passenger(id: string): Passenger {
  const one = BY_ID.get(id);
  if (!one) throw new Error(`Nobody called ${id} is at the party`);
  return one;
}
