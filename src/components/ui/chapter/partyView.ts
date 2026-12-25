/**
 * What the screen shows at the party: the name of whoever Milo is with, which
 * way the arrow leads, the first photograph while they look at it, and the
 * last card with both of them.
 */
import { passenger } from "@/game/chapter/cast";
import { isCalling, isTaking, type PartyState } from "@/game/chapter/party";
import { PARTY_START, PARTY_WORLD } from "@/game/chapter/partyPlaces";
import { PAPER, STAR, photoShot } from "@/game/chapter/photo";
import { sizeOf } from "@/game/chapter/sizes";
import { onScreen } from "@/game/logic/onScreen";
import type { Point3 } from "@/game/world/types";

export interface PartyView {
  /** Whose name is on the plate. */
  near: string | null;
  /** Where the arrow leads: to the golden star, or to Quinn when she has called. */
  to: "star" | "quinn" | null;
  /** The first photograph is held up. */
  print: boolean;
  /** The last card is up, with both photographs. */
  theEnd: boolean;
  /** The photograph is being taken: whatever is not needed for that is out of the picture. */
  taking: boolean;
}

/** So long after the click the first photograph is held up. */
const DEVELOPS = 0.9;

export function partyView(party: PartyState): PartyView {
  const { stage, near, now, since } = party;
  const names = stage === "party" ? near : null;
  return {
    near: names,
    to: stage === "missing" ? "star" : isCalling(party) && names !== "quinn" ? "quinn" : null,
    print: stage === "first" && now - since >= DEVELOPS,
    theEnd: stage === "end",
    taking: isTaking(party),
  };
}

/** Where Milo is to run to. */
export interface PartyWay {
  /** What the arrow points down at if there is the room for it. */
  goal: Point3;
  /** From where to where up what is there itself reaches: the arrow is not to stand in front of that. */
  foot: number;
  top: number;
}

const QUINN = PARTY_WORLD.npc("quinn");
const HER_HEAD = QUINN.y + sizeOf(passenger("quinn")).tall;
/** Over the star as it hangs there and sways, and over the sign that Quinn has over her head. */
const WAYS: Readonly<Record<NonNullable<PartyView["to"]>, PartyWay>> = {
  star: { goal: { x: STAR.x, y: PARTY_START.y + 4.6, z: STAR.z }, foot: PARTY_START.y + 2, top: PARTY_START.y + 4.4 },
  quinn: { goal: { x: QUINN.x, y: HER_HEAD + 1.7, z: QUINN.z }, foot: QUINN.y, top: HER_HEAD + 0.1 },
};

/** The way that the arrow shows, if there is one. */
export function partyWay(party: PartyState): PartyWay | null {
  const { to } = partyView(party);
  return to && WAYS[to];
}

/** Half as high as Milo is, and how wide the place is that is empty without him. */
const MILO = { middle: 0.95, room: 3 } as const;

/** Where the golden star is on the photograph, and a ring round whoever is to stand there: in shares of the paper from its top left corner, and of how wide it is. */
export function starOnPaper(): { x: number; y: number; across: number } {
  const at = (x: number) => onScreen({ x, y: PARTY_START.y + MILO.middle, z: STAR.z }, photoShot(PAPER.shape), PAPER.shape);
  const { x, y } = at(STAR.x);
  return { x: (x + 1) / 2, y: (1 - y) / 2, across: (at(STAR.x + MILO.room / 2).x - at(STAR.x - MILO.room / 2).x) / 2 };
}
