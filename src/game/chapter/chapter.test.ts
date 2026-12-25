/** Where the balloon can go once there is a last chapter, and when a reward card would cover what is going on in it. */
import { describe, expect, it } from "vitest";
import { bringHome, createProgress, type Progress } from "@/game/logic/progression";
import { WORLD_IDS } from "@/game/world/types";
import { invitedProgress } from "@/test/invited";
import { GUEST_WORLDS } from "./cast";
import { cardsWait, chapterPlace, isDestination, mayGo, newFlight, whereIs, type Chapter, type Destination } from "./chapter";
import { PARTY, newParty, tickParty, type PartyState } from "./party";
import { newSea } from "./rescue";

const FRESH = createProgress();
/** The gliders are home. */
const INVITED = invitedProgress();
const HOME: Progress = GUEST_WORLDS.reduce(bringHome, INVITED);

const seaOf = (progress: Progress): Chapter => ({ stage: "sea", sea: newFlight(progress, 0) });
const NOBODY = { milo: { x: 0, y: 1.6, z: 23.5 }, hands: true, hopped: false, ready: () => true };
/** The party so many seconds after it began, with somebody at the pads all the time. */
function partyAt(seconds: number, { ready = () => true, each = (party) => party }: { ready?: (world: string) => boolean; each?: (party: PartyState) => PartyState } = {}): Chapter {
  let party = newParty(0, false);
  for (let t = 0.05; t <= seconds; t += 0.05) party = tickParty(each(party), t, { ...NOBODY, ready }).state;
  return { stage: "party", party };
}

describe("the places of the last chapter", () => {
  it("the sea is open once Suki's gliders are home, and with a grown-up's switch", () => {
    expect(mayGo("sea", "forest", FRESH, false)).toBe(false);
    expect(mayGo("sea", "airfield", FRESH, false)).toBe(false);
    expect(mayGo("sea", "forest", FRESH, true)).toBe(true);
    for (const from of WORLD_IDS) expect(mayGo("sea", from, INVITED, false), from).toBe(true);
  });

  it("the party is open once everybody is there, never before, whatever a grown-up has switched on", () => {
    for (const everythingOpen of [false, true]) {
      expect(mayGo("party", "airfield", INVITED, everythingOpen)).toBe(false);
      expect(mayGo("party", "airfield", GUEST_WORLDS.slice(1).reduce(bringHome, INVITED), everythingOpen)).toBe(false);
      for (const from of [...WORLD_IDS, "sea"] as const) expect(mayGo("party", from, HOME, everythingOpen), from).toBe(true);
    }
  });

  it("the flight can be flown again from the party", () => {
    expect(mayGo("sea", "party", HOME, false)).toBe(true);
  });

  it("nobody flies to where he is", () => {
    for (const place of [...WORLD_IDS, "sea", "party"] as const) expect(mayGo(place, place, HOME, true), place).toBe(false);
  });

  it("the way back to the airfield is never closed, not even when the switch is off again", () => {
    for (const from of ["sea", "party"] as const) expect(mayGo("airfield", from, FRESH, false), from).toBe(true);
    // From an island the airfield is as open as it always was.
    expect(mayGo("airfield", "forest", FRESH, false)).toBe(false);
    expect(mayGo("airfield", "forest", FRESH, true)).toBe(true);
  });

  it("other islands are as open from the chapter as from anywhere", () => {
    for (const from of ["sea", "party", "airfield"] as const) {
      expect(mayGo("forest", from, FRESH, false), from).toBe(true);
      expect(mayGo("castle", from, FRESH, false), from).toBe(false);
      expect(mayGo("castle", from, FRESH, true), from).toBe(true);
    }
  });

  it("the ticket goes out over the sea until everybody is there, and to the party from then on", () => {
    expect(chapterPlace(FRESH)).toBe("sea");
    expect(chapterPlace(GUEST_WORLDS.slice(1).reduce(bringHome, INVITED))).toBe("sea");
    expect(chapterPlace(HOME)).toBe("party");
  });

  it("every ticket on the balloon's card is for a place there is, and what else can be pressed there is none", () => {
    for (const place of [...WORLD_IDS, "sea", "party"]) expect(isDestination(place), place).toBe(true);
    for (const word of ["stay", "", "Sea", "rescue", "constructor"]) expect(isDestination(word), word).toBe(false);
  });

  it("he is in the chapter as long as it is on, and in his world otherwise", () => {
    expect(whereIs("airfield", null)).toBe<Destination>("airfield");
    expect(whereIs("castle", null)).toBe<Destination>("castle");
    expect(whereIs("airfield", seaOf(FRESH))).toBe<Destination>("sea");
    expect(whereIs("airfield", partyAt(0))).toBe<Destination>("party");
  });
});

describe("a flight over the sea", () => {
  it("has everybody on it who was fetched before", () => {
    const some = ["snow", "castle"].reduce((progress, world) => bringHome(progress, world as "snow"), INVITED);
    const { islands } = newFlight(some, 5);
    for (const world of GUEST_WORLDS) expect(islands[world].stage, world).toBe(world === "snow" || world === "castle" ? "following" : "asleep");
    expect(newFlight(some, 5)).toEqual(newSea(["snow", "castle"], 5));
  });

  it("begins with nobody once everybody is at the party: it is flown again for fun", () => {
    const { islands } = newFlight(HOME, 5);
    for (const world of GUEST_WORLDS) expect(islands[world].stage, world).toBe("asleep");
  });
});

describe("reward cards", () => {
  it("come up at once where there is no chapter, and never over the sea", () => {
    expect(cardsWait(null)).toBe(false);
    expect(cardsWait(seaOf(INVITED))).toBe(true);
    expect(cardsWait(seaOf(HOME))).toBe(true);
  });

  it("wait until everybody has hopped off, so that they cover nobody's landing", () => {
    expect(cardsWait(partyAt(0.2))).toBe(true);
    expect(cardsWait(partyAt(4))).toBe(true);
    // Eighteen families, a third of a second apart, and the last one still has to hop off.
    expect(cardsWait(partyAt(PARTY.first + 17 * PARTY.every + PARTY.late - 0.3))).toBe(true);
    expect(cardsWait(partyAt(PARTY.first + 17 * PARTY.every + PARTY.late + 0.3))).toBe(false);
  });

  it("do not wait for ever for a family that is not ready", () => {
    const ready = (world: string) => world !== "moon";
    expect(cardsWait(partyAt(12, { ready }))).toBe(true);
    expect(cardsWait(partyAt(PARTY.arrives.most + PARTY.waits + 0.5, { ready }))).toBe(false);
  });

  it("wait while the photograph is being taken, from the call until everybody is back", () => {
    const asked = (party: PartyState): PartyState => (party.stage === "party" && party.taken === 0 && party.now > 12 ? { ...party, asked: true } : party);
    expect(cardsWait(partyAt(12, { each: asked }))).toBe(false);
    for (const seconds of [12.5, 18, 21, 30, 50]) expect(cardsWait(partyAt(seconds, { each: asked })), `${seconds}`).toBe(true);
    for (const stage of ["arrival", "gathering", "first", "missing", "fetched", "smile", "second", "end", "leaps", "back"] as const) {
      const { party } = partyAt(12) as Extract<Chapter, { stage: "party" }>;
      expect(cardsWait({ stage: "party", party: { ...party, stage } }), stage).toBe(true);
    }
  });
});
