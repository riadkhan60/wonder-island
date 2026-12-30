import { describe, expect, it } from "vitest";
import { MINIGAMES, buildRound } from "./minigames";
import { PARTY, partyHop } from "./matParty";
import { createRng } from "@/game/core/rng";
import { isActionGame, type MatPuzzleId } from "@/game/world/types";

describe("the party at the end of a round", () => {
  it("has every piece of every game hop, one after another, before it is over", () => {
    for (const game of (Object.keys(MINIGAMES) as MatPuzzleId[]).filter((id) => !isActionGame(id))) {
      for (const level of [1, 2, 3]) {
        const count = buildRound(game, level, createRng(level)).items.length;
        const hops = Array.from({ length: count }, (_, order) => partyHop(order, count));
        for (let i = 1; i < count; i++) expect(hops[i] - hops[i - 1], game).toBeGreaterThanOrEqual(0.12);
        expect(hops[0]).toBeGreaterThan(0.4);
        expect(hops[count - 1] + PARTY.hop, game).toBeLessThanOrEqual(PARTY.seconds);
      }
    }
  });

  it("is about two seconds long, however many pieces there are, one alone too", () => {
    expect(PARTY.seconds).toBeGreaterThanOrEqual(1.8);
    expect(PARTY.seconds).toBeLessThanOrEqual(2.5);
    expect(partyHop(0, 1)).toBe(PARTY.first);
  });
});
