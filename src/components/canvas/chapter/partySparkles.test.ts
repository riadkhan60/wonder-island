/** Where it sparkles at the party: round whoever says their name, over the golden star, and all about when everybody is in the picture. */
import { describe, expect, it } from "vitest";
import { newParty, tickParty, type PartyEvent } from "@/game/chapter/party";
import { GUESTS, NAMED } from "@/game/chapter/partyPlaces";
import { GREAT_CLOUD, STAR } from "@/game/chapter/photo";
import { sizeOf } from "@/game/chapter/sizes";
import { PartyShown } from "./partyShown";
import { chapterView } from "./chapterView";
import { TINTS } from "./palette";
import { partySparkles } from "./partySparkles";

const NOWHERE = { x: 0, y: 1.6, z: 23.5 };
const count = (event: PartyEvent) => partySparkles(event).reduce((sum, burst) => sum + burst.count!, 0);

describe("sparkles at the party", () => {
  it("fly up over the head of whoever says their name, in the colour of their cloud", () => {
    new PartyShown().go(newParty(0, false), NOWHERE, 0, false, true);
    const { who } = GUESTS.find((guest) => guest.who.kind === "friend" && guest.who.world === "beach")!;
    const person = chapterView.people.find((one) => one.who === who.id)!;
    const [burst, ...more] = partySparkles({ type: "hello", who: who.id });
    expect(more).toHaveLength(0);
    expect(Math.hypot(burst.x - person.x, burst.z - person.z)).toBeLessThan(0.01);
    expect(burst.y).toBeGreaterThan(person.y + 0.5);
    expect(burst.y).toBeLessThan(person.y + 3.5);
    expect(burst.count).toBeLessThanOrEqual(10);
    expect(burst.colors).toContain(TINTS.beach);
  });

  it("fly up over everybody who can say it, the airfield's own friends as well: where they stand once they are all here", () => {
    const shown = new PartyShown();
    let party = newParty(0, false);
    for (let i = 1; i <= 300; i++) {
      party = tickParty(party, i / 10, { milo: NOWHERE, hands: true, hopped: false, ready: () => true }).state;
      shown.go(party, NOWHERE, 0.1, true, true);
    }
    expect(party.stage).toBe("party");
    const wrong: string[] = [];
    for (const { who, x, y, z } of NAMED) {
      const [burst, ...more] = partySparkles({ type: "hello", who: who.id });
      if (!burst || more.length > 0) wrong.push(`${who.id}: ${burst ? more.length + 1 : "none"}`);
      else if (Math.hypot(burst.x - x, burst.z - z) > 0.6 || Math.abs(burst.y - y - sizeOf(who).tall) > 1.2) {
        wrong.push(`${who.id}: at ${[burst.x, burst.y, burst.z].map((v) => v.toFixed(1))}, not over ${[x, y, z].map((v) => v.toFixed(1))}`);
      }
    }
    expect(wrong).toEqual([]);
    expect(NAMED).toHaveLength(218);
  });

  it("are at the star when he is there, and all about when the picture with everybody in it is taken", () => {
    const [smile] = partySparkles({ type: "smile" });
    expect([smile.x, smile.z]).toEqual([STAR.x, STAR.z]);
    const cheers = partySparkles({ type: "click", n: 2 });
    expect(cheers.length).toBeGreaterThan(1);
    for (const { x, y, z, colors } of cheers) {
      expect(Math.abs(x)).toBeLessThan(GREAT_CLOUD.half);
      expect(y).toBeGreaterThan(3);
      expect(z).toBeGreaterThan(GREAT_CLOUD.back);
      expect(new Set(colors).size).toBeGreaterThan(3);
    }
  });

  it("are nowhere at anything else, least of all while the picture is taken in which somebody is missing", () => {
    const quiet: PartyEvent[] = [
      { type: "comes", world: "forest" },
      { type: "all-here" },
      { type: "calls" },
      { type: "gather" },
      { type: "click", n: 1 },
      { type: "missing" },
      { type: "reminds" },
      { type: "fetched" },
      { type: "end" },
      { type: "light", n: 3 },
      { type: "place", x: 0, y: 0, z: 0, yaw: 0 },
    ];
    for (const event of quiet) expect(partySparkles(event), event.type).toEqual([]);
    // There is room for a hundred and twenty of them.
    expect(count({ type: "click", n: 2 })).toBeLessThanOrEqual(80);
  });
});
