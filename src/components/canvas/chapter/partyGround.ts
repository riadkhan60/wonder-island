/** What stops Milo at the party. No React in here. */
import { BUTTERCUP_PLACE } from "@/game/chapter/partyPlaces";
import type { Solid } from "../lib/solids";
import { standsAt } from "../worlds/airfield/planeRide";
import { buildStanding, planeSolids } from "../worlds/airfield/solids";
import { greatSolids } from "./greatSteps";
import { partySolids } from "./partyThings";

/** All that always stands on the airfield, Buttercup where she is this evening, the great cloud and what was put up for the party. The friends' planes are in the hangars. */
export const buildPartyGround = (): Solid[] => [...buildStanding(), ...planeSolids(standsAt(BUTTERCUP_PLACE)), ...greatSolids(), ...partySolids()];
