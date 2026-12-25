/** One picture of the party after the other: everybody dancing, waving to Milo and cheering at the photograph, and their clouds in the sky with their eyes open. */
import { describe, expect, it } from "vitest";
import { GUEST_WORLDS, HOSTS } from "@/game/chapter/cast";
import { PARTY, askForPhoto, closeAlbum, isFree, newParty, tickParty, type PartyState } from "@/game/chapter/party";
import { cloudAt, guestAt, type Whereabouts } from "@/game/chapter/partyMoves";
import { GUESTS, PARTY_START, PARTY_WORLD } from "@/game/chapter/partyPlaces";
import { PHOTO_PLACES, STAR } from "@/game/chapter/photo";
import type { Point3 } from "@/game/world/types";
import { chapterView, clearView } from "./chapterView";
import { DANCE, PartyShown } from "./partyShown";

const FPS = 30;
const FRIENDS = PARTY_WORLD.npcs.map((npc) => npc.id as string);
type Look = (party: PartyState, milo: Point3) => void;
interface Child {
  milo?: (party: PartyState, now: number) => Point3;
  asks?: number;
  hops?: number[];
  calm?: boolean;
  hosts?: (now: number) => boolean;
}

/** Lets the party go on for so many seconds, with every picture drawn. */
function party(seconds: number, look: Look, { milo = () => START, asks = Infinity, hops = [], calm = false, hosts = () => true }: Child = {}): PartyState {
  const shown = new PartyShown();
  let state = newParty(0, false);
  let placed: Point3 | null = null;
  for (let i = 1; i <= seconds * FPS; i++) {
    const now = i / FPS;
    if (now >= asks && now - 1 / FPS < asks) state = askForPhoto(state);
    if (state.stage === "end" && now - state.since > 1) state = closeAlbum(state);
    const at: Point3 = placed && !isFree(state) ? placed : state.stage === "missing" ? { x: STAR.x, y: PARTY_START.y, z: STAR.z } : milo(state, now);
    const next = tickParty(state, now, { milo: at, hands: true, hopped: hops.some((hop) => now >= hop && now - 1 / FPS < hop), ready: () => true });
    state = next.state;
    for (const event of next.events) if (event.type === "place") placed = event;
    shown.go(state, at, 1 / FPS, calm, hosts(now));
    look(state, at);
  }
  return state;
}
const START: Point3 = { x: PARTY_START.x, y: PARTY_START.y, z: PARTY_START.z };
const person = (id: string) => chapterView.people.find((one) => one.who === id)!;

describe("the party, in pictures", () => {
  it("has everybody in it, and the airfield's friends only while they are at the photograph", () => {
    const faults = new Set<string>();
    let [called, back] = [false, false];
    party(
      40,
      ({ stage }) => {
        expect(chapterView.people).toHaveLength(PHOTO_PLACES.length);
        called ||= stage === "gathering";
        back ||= stage === "back";
        for (const { who, hidden } of chapterView.people) {
          const friend = FRIENDS.includes(who);
          if (hidden !== (friend && (stage === "arrival" || stage === "party"))) faults.add(`${who} in ${stage}: ${hidden ? "hidden" : "to be seen"}`);
        }
      },
      { asks: 8 },
    );
    expect([...faults]).toEqual([]);
    expect([called, back]).toEqual([true, true]);
    expect(FRIENDS).toHaveLength(7);
    expect(HOSTS).toHaveLength(12);
  });

  it("leaves the airfield's friends where they stand as long as they cannot be drawn among the others", () => {
    party(14, ({ stage, now }) => expect(person("suki").hidden, `${stage} at ${now}`).toBe(stage === "arrival" || stage === "party" || now < 12), { asks: 6, hosts: (now) => now >= 12 });
  });

  it("has every family's cloud where the rules have it, wide awake, in its own colours, and blinking now and then, each by itself", () => {
    const faces = new Map<string, Set<string>>();
    const together: number[] = [];
    const at = { x: 0, y: 0, z: 0, yaw: 0, boat: 0 };
    party(14, (state) => {
      expect(chapterView.clouds.map((cloud) => cloud.world)).toEqual(GUEST_WORLDS);
      for (const cloud of chapterView.clouds) {
        const { x, y, z, yaw, boat } = cloudAt(state, cloud.world, at);
        expect(cloud).toMatchObject({ x, y, z, yaw, boat, awake: 1, up: 0, away: 0 });
        expect(Math.abs(cloud.tall - 1)).toBeLessThan(0.03);
        if (!faces.has(cloud.world)) faces.set(cloud.world, new Set());
        faces.get(cloud.world)!.add(cloud.face);
      }
      together.push(chapterView.clouds.filter((cloud) => cloud.face === "blinking").length);
    });
    for (const [world, seen] of faces) expect([...seen].sort(), world).toEqual(["awake", "blinking"]);
    expect(Math.max(...together)).toBeLessThan(9);
    // The great cloud lies on the runway and is a model of its own, and nobody drifts about any more.
    expect(chapterView.great).toBeNull();
    expect(chapterView.puffs).toHaveLength(0);
  });

  it("has them dancing: everybody up and down in time, half of them on the other beat", () => {
    const heights = new Map<string, number[]>();
    party(26, ({ now }) => {
      if (now > 18) for (const { who, hop } of chapterView.people) heights.set(who, [...(heights.get(who) ?? []), hop]);
    });
    const guests = GUESTS.filter((guest) => !guest.flies).map((guest) => guest.who.id);
    const highest = guests.map((id) => Math.max(...heights.get(id)!));
    for (const high of highest) {
      expect(high).toBeGreaterThan(DANCE.high * 0.9);
      expect(high).toBeLessThanOrEqual(DANCE.high);
    }
    for (const id of guests) expect(Math.min(...heights.get(id)!), id).toBeLessThan(DANCE.high * 0.15);
    // So often in a second as the tune beats: counted by how often one of them touches the ground.
    const steps = heights.get(guests[0])!;
    const touches = steps.filter((hop, i) => i > 0 && i < steps.length - 1 && hop < steps[i - 1] && hop <= steps[i + 1]).length;
    expect(Math.abs(touches / 8 - DANCE.beat)).toBeLessThan(0.3);
    // While the one is up another is down.
    const other = guests.find((id) => heights.get(id)!.some((hop, i) => hop > DANCE.high * 0.8 && steps[i] < DANCE.high * 0.5));
    expect(other).toBeDefined();
    // A dragonfly flies, and does not hop.
    const flyers = GUESTS.filter((guest) => guest.flies);
    expect(flyers).toHaveLength(4);
    for (const { who } of flyers) expect(Math.max(...heights.get(who.id)!), who.id).toBe(0);
  });

  it("has them dance to the beat of a merry tune, as soon as they have their feet on the ground, and again when they are back from the photograph", () => {
    expect(DANCE.beat).toBeGreaterThan(1.6);
    expect(DANCE.beat).toBeLessThan(2.2);
    expect(DANCE.beat * PARTY.beat).toBeCloseTo(1, 9);
    const at: Whereabouts = { x: 0, y: 0, z: 0, yaw: 0, on: "ground" };
    const danced = new Map<string, Set<string>>();
    const inTheAir = new Set<string>();
    party(
      45,
      (state) => {
        for (const { who, hop } of chapterView.people) {
          if (hop === 0) continue;
          if (guestAt(state, who, at).on !== "ground") inTheAir.add(`${who} in ${state.stage}`);
          if (!danced.has(state.stage)) danced.set(state.stage, new Set());
          danced.get(state.stage)!.add(who);
        }
      },
      { asks: 12 },
    );
    expect([...inTheAir]).toEqual([]);
    // As he comes the airfield's own are there already, and the first of the others.
    for (const { id } of HOSTS) expect(danced.get("arrival")!.has(id), id).toBe(true);
    for (const stage of ["party", "back"]) expect(danced.get(stage)!.size, stage).toBeGreaterThan(180);
  });

  it("holds them still with less motion, and while the picture is being taken", () => {
    party(24, ({ now }) => {
      if (now > 12) for (const { who, hop } of chapterView.people) expect(hop, who).toBe(0);
    }, { calm: true });
    const wrong = new Set<string>();
    party(
      30,
      ({ stage }) => {
        if (stage === "first" || stage === "smile" || stage === "missing") for (const { who, hop } of chapterView.people) if (hop > 0) wrong.add(`${who} hops in ${stage}`);
      },
      { asks: 9 },
    );
    expect([...wrong]).toEqual([]);
  });

  it("has them wave as they come down on their cloud and to whoever they say their name to, and throw up their arms when he hops and when everybody cheers", () => {
    const wolf = GUESTS.find((guest) => guest.who.kind === "friend" && guest.who.world === "forest")!;
    const id = wolf.who.id;
    const beside = { x: wolf.x + 1.4, y: wolf.y, z: wolf.z };
    let [onTheWay, greeted, hopped, cheered, least, after] = [0, 0, 0, 0, Infinity, 0];
    party(
      46,
      (state) => {
        const { lift, hop } = person(id);
        expect(lift).toBeGreaterThanOrEqual(0);
        expect(lift).toBeLessThanOrEqual(1);
        if (state.now < 3) onTheWay = Math.max(onTheWay, lift);
        if (state.near === id && state.now - state.named < 1 && state.now < 13) greeted = Math.max(greeted, lift);
        if (state.now > 15 && state.now < 16.5 && hop > DANCE.high * 1.5) hopped = Math.max(hopped, lift);
        if (state.stage === "second") cheered = Math.max(cheered, lift);
        if (state.now > 10 && state.now < 11.5) least = Math.min(least, lift);
        if (state.now > 14.5 && state.now < 14.95) after = Math.max(after, lift);
      },
      { milo: (_, now) => (now < 12 ? START : beside), hops: [15], asks: 18 },
    );
    expect(onTheWay).toBeGreaterThan(0.4);
    expect(greeted).toBeGreaterThan(0.6);
    expect(hopped).toBeGreaterThan(0.4);
    expect(cheered).toBeGreaterThan(0.95);
    // And in between their arms are down, also while he stays beside them.
    expect(least).toBeLessThan(0.05);
    expect(after).toBeLessThan(0.05);
  });

  it("has them wave from their clouds each at a time of their own, and hold up their arms as they leap", () => {
    const at: Whereabouts = { x: 0, y: 0, z: 0, yaw: 0, on: "ground" };
    const leapt = new Map<string, number>();
    let [mixed, waves] = [0, 0];
    party(12, (state) => {
      const arms = chapterView.people.filter(({ who }) => guestAt(state, who, at).on === "cloud").map(({ lift }) => lift);
      const [up, down] = [arms.filter((lift) => lift > 0.4).length, arms.filter((lift) => lift < 0.1).length];
      if (state.now < 3 && up > 0) waves++;
      if (state.now < 3 && up > 20 && down > 20) mixed++;
      for (const { who, lift } of chapterView.people) if (guestAt(state, who, at).on === "leap") leapt.set(who, Math.max(leapt.get(who) ?? 0, lift));
    });
    // There is somebody waving all the while, and never all of them.
    expect(waves).toBeGreaterThan(2.4 * FPS);
    expect(mixed).toBeGreaterThan(0.5 * waves);
    const guests = GUESTS.filter(({ who, flies }) => who.world !== "airfield" && !flies);
    expect(guests.filter(({ who }) => !((leapt.get(who.id) ?? 0) > 0.6)).map(({ who }) => who.id)).toEqual([]);
  });

  it("raises and lowers no arm with a jerk", () => {
    const before = new Map<string, number>();
    let fastest = 0;
    party(
      40,
      () => {
        for (const { who, lift } of chapterView.people) {
          if (before.has(who)) fastest = Math.max(fastest, Math.abs(lift - before.get(who)!) * FPS);
          before.set(who, lift);
        }
      },
      { asks: 12, hops: [9, 9.8] },
    );
    // All the way up in a quarter of a second at the quickest.
    expect(fastest).toBeLessThan(4.6);
    expect(fastest).toBeGreaterThan(1);
  });

  it("is nobody any more once it is left", () => {
    clearView();
    expect(chapterView).toMatchObject({ people: [], clouds: [], great: null, puffs: [] });
    expect(PARTY.first).toBeLessThan(1);
  });
});
