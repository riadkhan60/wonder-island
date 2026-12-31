/**
 * What the screen shows during the flight over the wide sea: how many friends
 * are flying with Milo, what is still to do at the island he is at, the map
 * with its eighteen islands, and what the hands are for just now.
 */
import { littleOnesOf } from "@/game/chapter/adrift";
import { GUEST_WORLDS, type GuestWorld } from "@/game/chapter/cast";
import { aboardSoFar, isReadyToCheer, underWay, type SeaState } from "@/game/chapter/rescue";
import { seaHow } from "@/game/chapter/words";
import type { WorldId } from "@/game/world/types";

/** An island on the map: under its sleeping cloud; its cloud awake, with somebody still to be fetched; or everybody aboard. */
export type IsletState = "asleep" | "awake" | "aboard";

export interface SeaTask {
  world: GuestWorld;
  /** Snores to fly through, or little ones to pick up. */
  kind: "snore" | "little";
  done: number;
  of: number;
}

export interface SeaView {
  aboard: number;
  /** What there is to do, in words. */
  how: string;
  task: SeaTask | null;
  /** What there is to press: what flies her, the one big button that is a Hooray, or nothing. */
  pad: "fly" | "hooray" | null;
  /** Whether the big button is heard at once: before that the next clouds are still coming. */
  ready: boolean;
  /** While something is shown she flies by herself. The buttons keep their places, for a thumb that stays on them. */
  rests: boolean;
  /** Whether the arrow shows the way. */
  arrow: boolean;
  /** The great cloud has the picture to itself. */
  aside: boolean;
  /** The islands on the map, in the order of `GUEST_WORLDS`, how many clouds are awake, and which one the arrow points to. */
  islets: IsletState[];
  awake: number;
  target: WorldId;
}

const isletState = (sea: SeaState, world: GuestWorld): IsletState => {
  const { stage } = sea.islands[world];
  return stage === "asleep" ? "asleep" : stage === "joining" || stage === "following" ? "aboard" : "awake";
};

/** A snore that has popped, or a little one who has been picked up, has a time. */
const timed = (times: readonly (number | null)[]): number => times.filter((at) => at !== null).length;

function taskAt(sea: SeaState): SeaTask | null {
  const world = underWay(sea);
  if (world === null) return null;
  const { stage, popped, caught } = sea.islands[world];
  return stage === "asleep" || stage === "waking"
    ? { world, kind: "snore", done: timed(popped), of: popped.length }
    : { world, kind: "little", done: timed(caught), of: littleOnesOf(world).length };
}

export function seaView(sea: SeaState): SeaView {
  const { phase, show, target } = sea;
  const islets = GUEST_WORLDS.map((world) => isletState(sea, world));
  const free = phase === "flying" && show === null;
  return {
    aboard: aboardSoFar(sea),
    how: seaHow(sea),
    task: taskAt(sea),
    pad: phase === "flying" ? "fly" : phase === "round" ? "hooray" : null,
    ready: isReadyToCheer(sea),
    // While he looks back at the parade they are his as soon as he presses one.
    rests: phase === "flying" && show !== null && show.kind !== "parade",
    arrow: free,
    aside: phase === "opening" || phase === "done",
    islets,
    awake: islets.filter((state) => state !== "asleep").length,
    target,
  };
}
