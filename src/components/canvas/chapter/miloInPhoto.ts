/**
 * Where Milo is while nobody steers him and he is in the great photograph: on
 * his leap to the golden star, if he is fetched; standing on it with his face
 * to the camera, his arms up with everybody else's; and on his leap back to
 * the party with all of them. No React in here.
 */
import { leapOf, leaptTo, type PartyState } from "@/game/chapter/party";
import { armsUp, cheerHop } from "@/game/chapter/partyCrowd";
import { PARTY_START } from "@/game/chapter/partyPlaces";
import { STAR } from "@/game/chapter/photo";
import { angleDelta, smoothstep } from "@/game/core/math";
import type { CarryRuntime } from "@/game/state/runtime";

/** While he is fetched, over how much of it he turns round to the camera, in seconds from the start of it; and on the leap back, over which part of it he turns to the great cloud: he looks where he leaps, and then back at all of it. */
const TURNS = { fetched: [0.15, 1.15], back: [0.48, 0.98] } as const;
/** How far his arms are up on a leap, and over which part of it they go up, and down again before he lands. */
const ARMS = { up: 0.8, from: 0.2, until: 0.8 } as const;

export class MiloInPhoto {
  /** Which leap he is on, by when it began, and how he was turned then. */
  private leap = { since: NaN, yaw: 0 };

  /** Fills in how he is held just now and gives it back, or null while he goes where the child wants. `yaw` is how he is turned if nothing holds him. */
  go(party: PartyState, yaw: number, out: CarryRuntime): CarryRuntime | null {
    const { stage, since, now } = party;
    out.cheer = armsUp(party);
    const leapt = leapOf(party);
    if (leapt !== null) {
      leaptTo(party, out);
      if (this.leap.since !== since) this.leap = { since, yaw };
      out.yaw =
        stage === "fetched" ? this.leap.yaw + angleDelta(this.leap.yaw, 0) * smoothstep(TURNS.fetched[0], TURNS.fetched[1], now - since) : Math.PI * smoothstep(TURNS.back[0], TURNS.back[1], leapt);
      out.cheer = ARMS.up * smoothstep(0, ARMS.from, leapt) * smoothstep(1, ARMS.until, leapt);
    } else if (stage === "smile" || stage === "second" || stage === "end") {
      Object.assign(out, { x: STAR.x, y: PARTY_START.y + cheerHop(party), z: STAR.z, yaw: 0 });
    } else {
      return null;
    }
    out.pose = "stand";
    return out;
  }
}
