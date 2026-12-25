/** The airfield's own friends at the party: solid where they stand, not in the way while they are up on the great cloud, and never closing round Milo when they come back. */
import { describe, expect, it } from "vitest";
import type { PartyStage } from "@/game/chapter/party";
import { PARTY_WORLD } from "@/game/chapter/partyPlaces";
import { PLAYER } from "@/game/config/player";
import { friendsAway, standsInTheWay } from "./partyFriends";

const STAGES: readonly PartyStage[] = ["arrival", "party", "gathering", "first", "missing", "fetched", "smile", "second", "end", "leaps", "back"];
const FRIENDS = PARTY_WORLD.npcs.map((npc) => npc.id);

describe("the airfield's friends at the party", () => {
  it("are away from their places from the moment that they are called for the photograph until they are back", () => {
    expect(FRIENDS).toHaveLength(7);
    for (const stage of STAGES) expect([...friendsAway(stage, true)], stage).toEqual(stage === "party" || stage === "arrival" ? [] : FRIENDS);
    // As long as nobody else can draw them they stay where they are.
    for (const stage of STAGES) expect(friendsAway(stage, false), stage).toEqual([]);
    // Always the same list, so that nothing has to be made anew for every picture.
    expect(friendsAway("first", true)).toBe(friendsAway("second", true));
  });

  it("stand in his way where they are, and not where they are not", () => {
    const suki = { x: 3, z: 4 };
    const far = { x: 9, z: 4 };
    expect(standsInTheWay(true, false, far, suki, 0.6)).toBe(true);
    expect(standsInTheWay(true, true, far, suki, 0.6)).toBe(false);
    expect(standsInTheWay(false, true, suki, suki, 0.6)).toBe(false);
  });

  it("are solid again at once if he is somewhere else, but let him out first if he stands where they come down", () => {
    const suki = { x: 3, z: 4 };
    expect(standsInTheWay(false, false, { x: 9, z: 4 }, suki, 0.6)).toBe(true);
    // Right on the spot, and with any part of him in it.
    for (const off of [0, 0.3, 0.6, 0.6 + PLAYER.radius]) expect(standsInTheWay(false, false, { x: 3 + off, z: 4 }, suki, 0.6), `${off}`).toBe(false);
    // He walks out of it, and from then on they are solid, right up to him.
    let solid = false;
    let turned = NaN;
    for (let off = 0; off < 3; off += 0.05) {
      solid = standsInTheWay(solid, false, { x: 3, z: 4 + off }, suki, 0.6);
      if (solid && Number.isNaN(turned)) turned = off;
    }
    expect(turned).toBeGreaterThan(0.6 + PLAYER.radius);
    expect(turned).toBeLessThan(0.6 + PLAYER.radius + 0.4);
    expect(standsInTheWay(true, false, { x: 3, z: 4 + 0.6 + PLAYER.radius }, suki, 0.6)).toBe(true);
  });
});
