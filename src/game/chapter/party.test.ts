import { describe, expect, it } from "vitest";
import { CAMERA, PLAYER } from "@/game/config/player";
import { orbit } from "@/game/logic/cameraGlide";
import { crowns, solids } from "@/game/world/clearance";
import type { Point3 } from "@/game/world/types";
import { EVERYBODY, EXTRAS, GUEST_WORLDS, HOSTS, TO_BRING_HOME, passengersOf, type GuestWorld } from "./cast";
import { COMING, PARTY, askForPhoto, closeAlbum, howManyHere, isCalling, isFree, isWaiting, leapAt, leaptTo, newParty, nextName, partyShot, rippleAt, tickParty, type PartyEvent, type PartyInput, type PartyState } from "./party";
import { FAMILY_PLACES, GUESTS, NAMED, PARTY_START, PARTY_WORLD, QUINNS_CAMERA } from "./partyPlaces";
import { SCREENS, seen } from "@/test/screen";
import { GREAT_CLOUD, PHOTO_PLACES, STAR, photoShot } from "./photo";

const START: Point3 = { x: PARTY_START.x, y: PARTY_START.y, z: PARTY_START.z };
const flat = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);

/** What a pretend child does: where they want to go, or nowhere; whether they hop; and whether a friend talks with them, or a card is up. */
type Child = (party: PartyState, milo: Point3, now: number) => { to?: { x: number; z: number }; hop?: boolean; ask?: boolean; close?: boolean; busy?: boolean };
const idle: Child = () => ({});
/** Goes to Quinn at once, to the star as soon as he can, and closes the last card after a while. */
const keen: Child = (party, milo, now) => {
  if (party.stage === "missing") return { to: STAR };
  if (party.stage === "end") return { close: now - party.since > 3 };
  if (party.stage !== "party" || party.taken > 0) return {};
  return flat(milo, QUINNS_CAMERA) < 3 ? { ask: true } : { to: QUINNS_CAMERA };
};

/** Lets a child be at the party: Milo runs where they want, when he is free to. */
function visit(child: Child, { seconds = 90, fps = 30, taken = false, ready = () => true }: { seconds?: number; fps?: number; taken?: boolean; ready?: (world: GuestWorld, now: number) => boolean } = {}) {
  let party = newParty(100, taken);
  let milo = { ...START };
  const events: (PartyEvent & { at: number })[] = [];
  const stages: { stage: string; at: number }[] = [{ stage: party.stage, at: 0 }];
  for (let i = 1; i <= seconds * fps; i++) {
    const now = 100 + i / fps;
    const { to, hop, ask, close, busy = false } = child(party, milo, now);
    const free = isFree(party);
    if (free && to && flat(milo, to) > 0.05) {
      const step = Math.min(PLAYER.runSpeed / fps, flat(milo, to));
      milo = { ...milo, x: milo.x + ((to.x - milo.x) / flat(milo, to)) * step, z: milo.z + ((to.z - milo.z) / flat(milo, to)) * step };
    }
    if (ask) party = askForPhoto(party);
    if (close) party = closeAlbum(party);
    const input: PartyInput = { milo, hands: Boolean(to || hop), hopped: Boolean(free && hop), busy, ready: (world) => ready(world, now - 100) };
    const next = tickParty(party, now, input);
    party = next.state;
    for (const event of next.events) {
      events.push({ ...event, at: now - 100 });
      if (event.type === "place") milo = { x: event.x, y: event.y, z: event.z };
    }
    if (party.stage !== stages[stages.length - 1].stage) stages.push({ stage: party.stage, at: now - 100 });
  }
  return { party, milo, events, stages, when: (type: PartyEvent["type"]) => events.find((event) => event.type === type)?.at ?? NaN, count: (type: PartyEvent["type"]) => events.filter((event) => event.type === type).length };
}

describe("as he comes to the party", () => {
  it("he sees all of it first, for a few seconds, while the clouds come down", () => {
    const { stages, events } = visit(idle, { seconds: 12 });
    expect(stages.map(({ stage }) => stage)).toEqual(["arrival", "party"]);
    expect(stages[1].at).toBeGreaterThan(6);
    expect(stages[1].at).toBeLessThan(8);
    // Most of them are on their way before the camera is with Milo.
    expect(events.filter((event) => event.type === "comes" && event.at < stages[1].at)).toHaveLength(GUEST_WORLDS.length);
  });

  it("and whoever wants to be off is off in a moment", () => {
    const to = { x: PARTY_START.x + 3, z: PARTY_START.z - 6 };
    const { stages, milo } = visit(() => ({ to }), { seconds: 5 });
    expect(stages[1].stage).toBe("party");
    // Long enough to see what there is, even with a thumb still on the stick from the flight.
    expect(stages[1].at).toBeGreaterThan(2);
    expect(stages[1].at).toBeLessThan(3);
    expect(flat(milo, to)).toBeLessThan(0.1);
  });

  it("nobody is asked for anything before he is there, and Quinn does not call at once", () => {
    const early = askForPhoto(newParty(0, false));
    expect(early.asked).toBe(false);
    const { stages, when } = visit(idle, { seconds: 30 });
    expect(when("calls") - stages[1].at).toBeGreaterThan(4);
    expect(when("calls") - stages[1].at).toBeLessThan(10);
  });
});

describe("the families come to the party", () => {
  it("one after another, all of them in a few seconds", () => {
    const { events, when } = visit(idle, { seconds: 12 });
    const comes = events.filter((event) => event.type === "comes");
    expect(comes.map((event) => event.world).sort()).toEqual([...GUEST_WORLDS].sort());
    // One can see them come one by one.
    for (let i = 1; i < comes.length; i++) expect(comes[i].at - comes[i - 1].at).toBeGreaterThan(0.25);
    expect(comes[17].at).toBeLessThan(6);
    expect(when("all-here")).toBe(comes[17].at);
  });

  it("first those who land where he is looking as he comes, one on either side by turns, and last those whom he does not see yet", () => {
    const { events } = visit(idle, { seconds: 12 });
    const order = events.flatMap((event) => (event.type === "comes" ? [event.world] : []));
    order.slice(1).forEach((world, i) => expect(Math.sign(FAMILY_PLACES[world].x), `${world} after ${order[i]}`).toBe(-Math.sign(FAMILY_PLACES[order[i]].x)));
    for (const [wide, high] of SCREENS) {
      const aspect = wide / high;
      const shot = partyShot(newParty(0, false), aspect)!;
      /** How far from the middle of the picture they land: 1 is at its edge. */
      const aside = order.map((world) => Math.abs(seen({ ...FAMILY_PLACES[world], y: START.y + 2 }, shot, aspect).x));
      aside.forEach((far, i) => {
        if (i < 6) expect(far, `${order[i]} at ${wide}x${high}`).toBeLessThan(1.08);
        if (i > 1) expect(far, `${order[i]} after ${order[i - 2]} at ${wide}x${high}`).toBeGreaterThan(aside[i - 2] - 0.2);
      });
    }
  });

  it("each as soon as it is ready, and nobody waits for one that is not", () => {
    const late = new Set<GuestWorld>(["snow", "castle"]);
    const { party, events, count } = visit(idle, { seconds: 20, ready: (world, now) => !late.has(world) || (world === "snow" && now > 14) });
    const at = Object.fromEntries(events.flatMap((event) => (event.type === "comes" ? [[event.world, event.at]] : [])));
    expect(at.funfair).toBeLessThan(6);
    expect(at.snow).toBeGreaterThan(14);
    expect(at.snow).toBeLessThan(14.2);
    expect(at.castle).toBeUndefined();
    expect(party.came.castle).toBeNull();
    expect(count("all-here")).toBe(0);
  });
});

describe("where the families stand", () => {
  it("all round the way he comes in by, near enough to walk to in a moment, and with their faces to the middle", () => {
    // Halfway from where he comes in to the great cloud.
    const middle = { x: 0, z: 8 };
    for (const world of GUEST_WORLDS) {
      const { x, z, yaw } = FAMILY_PLACES[world];
      const far = flat({ x, z }, middle);
      expect(far, world).toBeLessThan(28);
      expect((Math.sin(yaw) * (middle.x - x) + Math.cos(yaw) * (middle.z - z)) / far, world).toBeGreaterThan(0.55);
    }
  });
});

describe("how many have come to the party", () => {
  it("goes up by a whole island at a time, from nobody to all two hundred", () => {
    const party = newParty(0, false);
    expect(howManyHere(party)).toBe(0);
    let sum = 0;
    const came = { ...party.came };
    for (const world of GUEST_WORLDS) {
      came[world] = sum;
      sum += passengersOf(world).length;
      expect(howManyHere({ came })).toBe(sum);
    }
    expect(sum).toBe(TO_BRING_HOME);
  });
});

describe("names at the party", () => {
  const all = newParty(0, false);
  /** They came a minute ago, and all of them are down from their clouds. */
  const here: PartyState = { ...all, came: Object.fromEntries(GUEST_WORLDS.map((world) => [world, -60])) as PartyState["came"] };
  const rosie = GUESTS.find((guest) => guest.who.world === "forest" && guest.who.kind === "friend")!;

  it("whoever is nearest says theirs, and nobody from further off", () => {
    expect(nextName(here, rosie)).toBe(rosie.who.id);
    expect(nextName(here, { x: 0, z: 8 })).toBeNull();
    for (const guest of GUESTS) expect(nextName(here, guest), guest.who.id).toBe(guest.who.id);
  });

  it("all two hundred and eighteen of them have one to say, the friends who live here as well", () => {
    expect(NAMED.map(({ who }) => who.id).sort()).toEqual([...EVERYBODY, ...HOSTS, ...EXTRAS].map(({ id }) => id).sort());
    for (const npc of PARTY_WORLD.npcs) {
      expect(NAMED.find(({ who }) => who.id === npc.id), npc.id).toMatchObject({ x: npc.x, y: npc.y, z: npc.z, yaw: npc.yaw, flies: false });
      expect(nextName(here, { x: npc.x + 1, z: npc.z + 1 }), npc.id).toBe(npc.id);
    }
  });

  it("nobody of a family that has not come yet, or is only just hopping off its cloud", () => {
    // The next family stands close by.
    const without = (forest: number | null) => nextName({ ...here, came: { ...here.came, forest } }, rosie);
    for (const forest of [null, -1]) expect(GUESTS.find((guest) => guest.who.id === without(forest))?.who.world).not.toBe("forest");
    expect(nextName(all, rosie)).toBeNull();
    // Suki's gliders live here.
    const puff = GUESTS.find((guest) => guest.who.id === "puff")!;
    expect(nextName(all, puff)).toBe("puff");
  });

  it("does not change to and fro between two who are as near as each other", () => {
    const [a, b] = GUESTS.filter((guest) => guest.who.world === "forest" && guest.who.kind === "little");
    const between = (share: number) => ({ x: a.x + (b.x - a.x) * share, z: a.z + (b.z - a.z) * share });
    expect(nextName({ ...here, near: a.who.id }, between(0.55))).toBe(a.who.id);
    expect(nextName({ ...here, near: b.who.id }, between(0.45))).toBe(b.who.id);
    expect(nextName({ ...here, near: a.who.id }, between(1))).toBe(b.who.id);
  });

  it("each says it as he comes up, once", () => {
    const { events, party } = visit(() => ({ to: rosie }), { seconds: 20 });
    const said = events.flatMap((event) => (event.type === "hello" ? [event.who] : []));
    expect(said[said.length - 1]).toBe(rosie.who.id);
    expect(said.filter((who) => who === rosie.who.id)).toHaveLength(1);
    expect(party.near).toBe(rosie.who.id);
  });

  it("one after the other, however fast he runs through them", () => {
    // Round and round through all the families.
    const { events } = visit((_, __, now) => ({ to: GUESTS[Math.floor((now - 100) / 2) % GUESTS.length] }), { seconds: 150 });
    const said = events.flatMap((event) => (event.type === "hello" ? [event.at] : []));
    expect(said.length).toBeGreaterThan(40);
    for (let i = 1; i < said.length; i++) expect(said[i] - said[i - 1]).toBeGreaterThan(1.1);
  });

  it("nobody does, and Quinn does not call, while he listens to a friend or reads a card; but she does soon after", () => {
    // He goes past a whole family, and all the time a friend talks to him.
    const { events, party } = visit((_, __, now) => ({ to: GUESTS[Math.floor(now) % 6], busy: now >= 107 && now < 150 }), { seconds: 60 });
    const said = events.filter((event) => event.type === "hello" || event.type === "calls").map((event) => event.at);
    expect(said.filter((at) => at > 7 && at < 50)).toEqual([]);
    const call = events.find((event) => event.type === "calls")!.at;
    expect(call).toBeGreaterThan(50.5);
    expect(call).toBeLessThan(53);
    // And he was not away from the pads for all that time.
    expect(party.stage).toBe("party");
    const quiet = visit((_, __, now) => ({ busy: now >= 108 && now < 200 }), { seconds: 100 });
    expect(quiet.party.stage).toBe("party");
    // Nor does he hop.
    expect(visit(() => ({ busy: true, hop: true }), { seconds: 12 }).party.hops).toEqual([]);
  });

  it("and nobody while everybody is at the photograph", () => {
    const { events, stages } = visit(keen, { seconds: 50 });
    const from = stages.find(({ stage }) => stage === "gathering")!.at;
    const until = stages.find(({ stage }) => stage === "back")!.at;
    expect(events.filter((event) => event.type === "hello" && event.at >= from && event.at < until)).toEqual([]);
  });
});

describe("a hop at the party", () => {
  it("runs out through the crowd like a ring in the water", () => {
    const party = { ...newParty(0, false), hops: [{ x: 0, z: 0, at: 10 }] };
    const highest = (far: number) => {
      let [top, at] = [0, 0];
      for (let now = 10; now < 16; now += 0.02) if (rippleAt(party, { x: far, z: 0 }, now) > top) [top, at] = [rippleAt(party, { x: far, z: 0 }, now), now];
      return { top, at };
    };
    const rings = [1, 5, 12, 20].map(highest);
    for (let i = 1; i < rings.length; i++) {
      expect(rings[i].at).toBeGreaterThan(rings[i - 1].at + 0.2);
      expect(rings[i].top).toBeLessThan(rings[i - 1].top);
      expect(rings[i].top).toBeGreaterThan(0.1);
    }
    expect(rings[0].top).toBeGreaterThan(0.45);
    expect(highest(60).top).toBe(0);
    expect(rippleAt(party, { x: 5, z: 0 }, 9.9)).toBe(0);
    expect(rippleAt(party, { x: 5, z: 0 }, 16)).toBe(0);
  });

  it("begins where Milo has hopped, and old ones are forgotten", () => {
    let n = 0;
    const { party } = visit(() => ({ hop: n++ % 10 === 0 }), { seconds: 20 });
    expect(party.hops.length).toBeGreaterThan(1);
    expect(party.hops.length).toBeLessThan(6);
    for (const hop of party.hops) expect(flat(hop, START)).toBeLessThan(0.01);
    expect(Math.max(...party.hops.map((hop) => hop.at))).toBeGreaterThan(119);
  });
});

describe("the photograph", () => {
  it("everybody gathers, it clicks, somebody is missing, he comes to the star, it clicks again: the end", () => {
    const { stages, events, party, when, count } = visit(keen, { seconds: 60 });
    expect(stages.map(({ stage }) => stage)).toEqual(["arrival", "party", "gathering", "first", "missing", "smile", "second", "end", "leaps", "back", "party"]);
    expect(events.flatMap((event) => (event.type === "click" ? [event.n] : []))).toEqual([1, 2]);
    // What cannot be steered is over in a few seconds.
    const long = (stage: string) => stages[stages.findIndex((s) => s.stage === stage) + 1].at - stages.find((s) => s.stage === stage)!.at;
    expect(long("gathering")).toBeLessThan(9);
    expect(long("first")).toBeLessThan(6);
    expect(long("smile") + long("second")).toBeLessThan(8);
    expect(long("leaps")).toBeLessThan(2.5);
    expect(when("gather")).toBeLessThan(9);
    expect(when("end")).toBeLessThan(40);
    expect(count("end")).toBe(1);
    expect(party.taken).toBe(1);
  });

  it("Milo stands by the camera for the first one, wherever he was, so that he is not on it", () => {
    for (const child of [idle, keen]) {
      const { events, stages } = visit(child, { seconds: 80 });
      const places = events.flatMap((event) => (event.type === "place" ? [event] : []));
      const gather = stages.find(({ stage }) => stage === "gathering")!.at;
      expect(places[0].at).toBeCloseTo(gather, 5);
      expect(flat(places[0], QUINNS_CAMERA)).toBeLessThan(2.5);
      expect(Math.cos(places[0].yaw)).toBeLessThan(-0.9);
      expect(flat(places[1], STAR)).toBeLessThan(0.01);
      expect(Math.cos(places[1].yaw)).toBeGreaterThan(0.99);
    }
  });

  it("he need not stand exactly on the star, and has to come down to it from the cloud", () => {
    const base = { ...newParty(0, false), stage: "missing" as const, since: 0, now: 1 };
    const at = (x: number, y: number, z: number) => tickParty(base, 1.05, { milo: { x, y, z }, hands: true, hopped: false, ready: () => true }).state.stage;
    expect(at(1, START.y, STAR.z + 0.8)).toBe("smile");
    expect(at(3, START.y, STAR.z)).toBe("missing");
    expect(at(0, START.y + 2, STAR.z)).toBe("missing");
  });

  it("is taken by itself if nobody touches anything, and he is fetched to the star", () => {
    const { stages, when, count, party } = visit(idle, { seconds: 120 });
    expect(stages.map(({ stage }) => stage)).toEqual(["arrival", "party", "gathering", "first", "missing", "fetched", "smile", "second", "end"]);
    expect(when("gather")).toBeGreaterThan(30);
    expect(when("gather")).toBeLessThan(60);
    expect(when("end")).toBeLessThan(100);
    expect(count("fetched")).toBe(1);
    // And there the card stays for as long as anybody likes.
    expect(party.stage).toBe("end");
  });

  it("not right after he was told to go and see them all, where the last of them came late", () => {
    const { when } = visit(idle, { seconds: 80, ready: (world, now) => world !== COMING[17] || now > 48 });
    expect(when("all-here")).toBeGreaterThan(47);
    expect(when("gather") - when("all-here")).toBeGreaterThan(PARTY.toSee - 1);
  });

  it("does not come over a child who only hops, however short a press it takes", () => {
    let n = 0;
    // On a slow phone a quick tap is up again before anybody has looked: only the hop itself is seen.
    let party = { ...newParty(0, false), stage: "party" as const };
    for (let i = 1; i <= (PARTY.itself + 10) * 10; i++) party = tickParty(party, i / 10, { milo: START, hands: false, hopped: n++ % 30 === 0, ready: () => true }).state as typeof party;
    expect(party.stage).toBe("party");
  });

  it("does not come over a child who is busy with the others, but Quinn calls now and then", () => {
    const busy: Child = (_, __, now) => ({ to: GUESTS[Math.floor((now - 100) / 4) % GUESTS.length] });
    const { stages, count, events } = visit(busy, { seconds: 200 });
    expect(stages.map(({ stage }) => stage)).toEqual(["arrival", "party"]);
    expect(count("calls")).toBeGreaterThan(2);
    expect(count("calls")).toBeLessThan(8);
    const calls = events.filter((event) => event.type === "calls").map((event) => event.at);
    expect(calls[0]).toBeLessThan(12);
    for (let i = 1; i < calls.length; i++) expect(calls[i] - calls[i - 1]).toBeGreaterThan(30);
  });

  it("is shown the way to for some seconds after every call, but not before the first one, nor once it is taken", () => {
    const busy: Child = (party, milo) => ({ to: { x: milo.x > 0 ? -6 : 6, z: 20 } });
    const calling: { at: number; on: boolean }[] = [];
    const { events } = visit((party, milo, now) => {
      if (calling[calling.length - 1]?.on !== isCalling(party)) calling.push({ at: now - 100, on: isCalling(party) });
      return busy(party, milo, now);
    }, { seconds: 140 });
    const calls = events.filter((event) => event.type === "calls").map((event) => event.at);
    expect(calls.length).toBeGreaterThan(2);
    expect(calling[0]).toMatchObject({ on: false });
    const begins = calling.filter(({ on }) => on).map(({ at }) => at);
    const ends = calling.slice(1).filter(({ on }) => !on).map(({ at }) => at);
    expect(begins).toHaveLength(calls.length);
    begins.forEach((at, i) => expect(Math.abs(at - calls[i]), `${i}`).toBeLessThan(0.1));
    // Long enough to look round for it, and gone long before the next call.
    ends.forEach((at, i) => expect(at - begins[i], `${i}`).toBeCloseTo(PARTY.shows, 0));
    expect(PARTY.shows).toBeGreaterThanOrEqual(8);
    expect(PARTY.shows).toBeLessThan(PARTY.again / 2);
    // Nobody calls while the photograph is taken, nor afterwards.
    let after = 0;
    visit((party, milo, now) => {
      if ((party.stage !== "party" || party.taken > 0) && isCalling(party)) after++;
      return keen(party, milo, now);
    }, { seconds: 90 });
    expect(after).toBe(0);
    // Not even straight after a call.
    const called = { ...newParty(0, false), stage: "party", now: 20, says: 20 + PARTY.again } as const;
    expect(isCalling(called)).toBe(true);
    expect(isCalling({ ...called, taken: 1 })).toBe(false);
    expect(isCalling({ ...called, stage: "gathering" })).toBe(false);
  });

  it("fetches a child who runs about and does not find the star, after telling where it is", () => {
    const lost: Child = (party, _, now) => (party.stage === "missing" ? { to: { x: 20 + 8 * Math.cos(now), z: 40 + 8 * Math.sin(now) } } : keen(party, START, now).to ? { ask: true } : {});
    const { stages, events, count, when } = visit(lost, { seconds: 100 });
    expect(stages.map(({ stage }) => stage)).toContain("fetched");
    expect(count("missing")).toBe(1);
    expect(count("reminds")).toBeGreaterThan(1);
    const missing = stages.find(({ stage }) => stage === "missing")!.at;
    expect(when("fetched") - missing).toBeGreaterThan(25);
    expect(when("fetched") - missing).toBeLessThan(45);
    for (const event of events) if (event.type === "reminds") expect(event.at).toBeLessThan(when("fetched"));
    expect(when("end")).toBeLessThan(100);
  });

  it("ends with a leap back for him as for all the others: to the flower he came to first, where he sees the whole party again", () => {
    const { events, stages, party } = visit(keen, { seconds: 60 });
    const places = events.flatMap((event) => (event.type === "place" ? [event] : []));
    const [beside, , last] = places;
    expect(places).toHaveLength(3);
    // Beside Quinn's camera for the first picture.
    expect(flat(beside, QUINNS_CAMERA)).toBeLessThan(2.5);
    // With his face to the great cloud, and all the families to his left and right.
    const { x, y, z, yaw } = PARTY_START;
    expect(last).toEqual({ type: "place", x, y, z, yaw, at: last.at });
    expect(Math.abs(last.yaw)).toBeCloseTo(Math.PI, 5);
    // From then on he may go.
    expect(last.at).toBeCloseTo(stages.find(({ stage }) => stage === "back")!.at, 5);
    expect(party.stage).toBe("party");
    expect(party.from).toBeNull();
  });

  it("carries him from where he is to the star, and nowhere else but back", () => {
    const at = { x: 0, y: 0, z: 0 };
    for (const stage of ["arrival", "party", "gathering", "first", "missing", "smile", "second", "end", "back"] as const) expect(leaptTo({ ...newParty(0, false), stage }, at), stage).toBeNull();
    let party: PartyState = { ...newParty(0, false), stage: "missing" };
    const milo = { x: 30, y: START.y, z: 40 };
    const input: PartyInput = { milo, hands: false, hopped: false, ready: () => true };
    let last = { ...milo };
    let steps = 0;
    for (let i = 1; i < 900 && party.stage !== "smile"; i++) {
      party = tickParty(party, i / 30, input).state;
      const now = leaptTo(party, at);
      if (!now) continue;
      expect(Math.hypot(now.x - last.x, now.y - last.y, now.z - last.z)).toBeLessThan(1.6);
      last = { ...now };
      steps++;
    }
    expect(party.stage).toBe("smile");
    expect(steps).toBeGreaterThan(20);
    expect(flat(last, STAR)).toBeLessThan(1);
  });

  it("waits for families who are still coming, but not for ever", () => {
    const soon = visit(keen, { seconds: 60, ready: (world, now) => world !== "castle" || now > 16 });
    const gathered = (visited: ReturnType<typeof visit>) => visited.stages.find(({ stage }) => stage === "first")!.at;
    expect(gathered(soon)).toBeGreaterThan(16);
    expect(gathered(soon)).toBeLessThan(20);
    const never = visit(keen, { seconds: 90, ready: (world) => world !== "castle" });
    expect(gathered(never)).toBeLessThan(40);
    expect(never.count("end")).toBe(1);
  });

  it("is known to wait while a family is missing, so that whoever builds it makes haste, and at no other time", () => {
    const party = newParty(0, false);
    const here = Object.fromEntries(GUEST_WORLDS.map((world) => [world, 1])) as PartyState["came"];
    expect(isWaiting({ ...party, stage: "gathering", came: { ...here, castle: null } })).toBe(true);
    expect(isWaiting({ ...party, stage: "gathering", came: here })).toBe(false);
    expect(isWaiting({ ...party, stage: "party", came: { ...here, castle: null } })).toBe(false);
  });

  it("keeps him standing there no longer than that, however slowly one family after another is got ready", () => {
    const wrong: string[] = [];
    for (const every of [0.9, 1.7, 2.6, 3.4, 5.1]) {
      // On a slow phone there is one more of them every so many seconds.
      const { stages, events } = visit(keen, { seconds: 150, ready: (world, now) => now > every * COMING.indexOf(world) });
      const at = (stage: string) => stages.find((one) => one.stage === stage)!.at;
      const waited = at("first") - at("gathering");
      if (waited > PARTY.waits + 0.1) wrong.push(`one every ${every} s: he stands there for ${waited.toFixed(1)} s`);
      // Nobody hangs in the air as it clicks, and nobody is left out for good.
      const comes = events.filter((event) => event.type === "comes");
      for (const click of events.filter((event) => event.type === "click")) if (comes.some((event) => event.at < click.at && event.at > click.at - PARTY.late + 0.01)) wrong.push(`one every ${every} s: somebody is in the air at ${click.at}`);
      if (comes.length !== GUEST_WORLDS.length) wrong.push(`one every ${every} s: ${comes.length} come`);
    }
    expect(wrong).toEqual([]);
  });

  it("nobody tells him to go and say hello while it is taken: those who are still to come hurry, and it is said that they are coming", () => {
    // One family is ready every so many seconds, and he asks as soon as he can.
    const coming = (every: number) => visit(keen, { seconds: 60, ready: (world, now) => now > every * COMING.indexOf(world) });
    const slow = coming(1);
    const gathers = slow.stages.find(({ stage }) => stage === "gathering")!.at;
    expect(slow.events.filter(({ type, at }) => type === "comes" && at > gathers).length).toBeGreaterThan(5);
    expect(slow.count("all-here")).toBe(0);
    expect(slow.count("last")).toBe(1);
    // After what he was told as they were called together, and before it clicks.
    expect(slow.when("last") - gathers).toBeGreaterThan(4);
    expect(slow.when("last")).toBeLessThan(slow.when("click"));
    // Where all of them are there in time nobody speaks of last ones, and he is told while he may go to them.
    const quick = visit(keen, { seconds: 60 });
    expect(quick.count("last")).toBe(0);
    const all = visit(idle, { seconds: 30 });
    expect(all.count("all-here")).toBe(1);
    // And they come one closer upon the other than at the party.
    const held = visit(keen, { seconds: 60, ready: (_, now) => now > 9 });
    const at = held.events.filter((event) => event.type === "comes").map((event) => event.at);
    expect(at).toHaveLength(18);
    expect(at[17] - at[0]).toBeLessThan(17 * PARTY.every * 0.7);
  });

  it("Quinn calls for it only once most of them are there", () => {
    const { events, when, party } = visit(idle, { seconds: 45, ready: (world, now) => now > 1.6 * COMING.indexOf(world) });
    const called = when("calls");
    const here = (at: number) => events.filter((event) => event.type === "comes" && event.at <= at).reduce((sum, event) => sum + (event.type === "comes" ? passengersOf(event.world).length : 0), 0);
    expect(here(called)).toBeGreaterThanOrEqual(PARTY.enough);
    expect(here(called - 0.1)).toBeLessThan(PARTY.enough);
    expect(called).toBeGreaterThan(PARTY.arrives.most + PARTY.calls + 2);
    expect(howManyHere(party)).toBe(TO_BRING_HOME);
  });

  it("does not click while somebody is still in the air", () => {
    // Every moment at which the last family may become ready.
    for (let at = 14; at < 46; at += 0.7) {
      const { events, stages } = visit(keen, { seconds: 70, ready: (world, now) => world !== "castle" || now > at });
      const came = events.find((event) => event.type === "comes" && event.world === "castle")!.at;
      for (const event of events) if (event.type === "click" && event.at >= came) expect(event.at - came, `ready at ${at.toFixed(1)}`).toBeGreaterThan(3.4);
      // Nor does anybody come while everybody holds still.
      for (const [i, { stage, at: from }] of stages.entries()) if (["fetched", "smile", "second", "end"].includes(stage)) expect(came < from || came >= (stages[i + 1]?.at ?? Infinity) - 0.01, `ready at ${at.toFixed(1)}, came at ${came.toFixed(1)}`).toBe(true);
    }
  });

  it("can be taken again, and then never by itself", () => {
    const again = visit(idle, { seconds: 200, taken: true });
    expect(again.stages.map(({ stage }) => stage)).toEqual(["arrival", "party"]);
    expect(again.count("calls")).toBe(0);
    const twice = visit((party, milo, now) => (party.stage === "party" && party.taken === 1 && now > 160 ? { ask: true } : keen(party, milo, now)), { seconds: 120 });
    expect(twice.count("end")).toBe(2);
    expect(twice.party.taken).toBe(2);
  });

  it("is asked for only at the party, and the last card closed only at the end", () => {
    for (const stage of ["arrival", "gathering", "first", "missing", "fetched", "smile", "second", "end", "leaps", "back"] as const) {
      const party = { ...newParty(0, false), stage };
      expect(askForPhoto(party), stage).toBe(party);
      if (stage !== "end") expect(closeAlbum(party), stage).toBe(party);
    }
    expect(closeAlbum({ ...newParty(0, false), stage: "end" }).stage).toBe("leaps");
  });

  it("goes the same way at every speed of pictures", () => {
    const ends = [12, 30, 60, 144].map((fps) => visit(keen, { seconds: 45, fps }).when("end"));
    expect(Math.max(...ends) - Math.min(...ends)).toBeLessThan(0.8);
    const byItself = [12, 30, 144].map((fps) => visit(idle, { seconds: 100, fps }).when("end"));
    expect(Math.max(...byItself) - Math.min(...byItself)).toBeLessThan(1);
  });
});

describe("the camera at the party", () => {
  it("shows the whole picture while it is taken, and is with Milo whenever he may go", () => {
    for (const aspect of [16 / 9, 390 / 844]) {
      for (const stage of ["gathering", "first", "fetched", "smile", "second", "end", "leaps"] as const) {
        const party = { ...newParty(0, false), stage };
        if (stage !== "end" && stage !== "leaps") expect(partyShot(party, aspect), stage).toEqual(photoShot(aspect));
        expect(isFree(party), stage).toBe(false);
      }
      for (const stage of ["party", "missing", "back"] as const) {
        const party = { ...newParty(0, false), stage };
        expect(partyShot(party, aspect), stage).toBeNull();
        expect(isFree(party), stage).toBe(true);
      }
    }
  });

  it("shows all of the party as he comes: the great cloud with its face, the places of those by the way, and himself, and draws slowly nearer", () => {
    for (const [wide, high] of SCREENS) {
      const aspect = wide / high;
      const name = `${wide}x${high}`;
      const at = (since: number, calm = false) => partyShot({ ...newParty(0, false), now: since }, aspect, calm)!;
      for (const shot of [at(0), at(PARTY.arrives.least)]) {
        const inIt = (x: number, y: number, z: number, within = 0.98) => {
          const point = seen({ x, y, z }, shot, aspect);
          expect(Math.max(Math.abs(point.x), Math.abs(point.y)), `${name}: ${x}, ${y}, ${z}`).toBeLessThan(within);
        };
        inIt(0, GREAT_CLOUD.top, -20, 0.9);
        inIt(START.x, START.y, START.z);
        inIt(START.x, START.y + 1.6, START.z);
        // And from so near that a child can make out who is there: the great cloud is three tenths of the picture high, or half of it wide.
        const [top, foot] = [seen({ x: 0, y: GREAT_CLOUD.top, z: -21 }, shot, aspect).y, seen({ x: 0, y: START.y, z: -4 }, shot, aspect).y];
        const [left, right] = [-GREAT_CLOUD.half, GREAT_CLOUD.half].map((x) => seen({ x, y: 6, z: -14 }, shot, aspect).x);
        expect(Math.max((top - foot) / 2 / 0.3, (right - left) / 2 / 0.5), name).toBeGreaterThan(1);
        // The first families to the left and to the right, on the ground and on their cloud.
        for (const world of COMING.slice(0, 2)) for (const up of [0, 7]) inIt(FAMILY_PLACES[world].x * 0.93, START.y + up, FAMILY_PLACES[world].z);
      }
      // Never through a tree, the terminal, the tower or the balloon, whose basket may be as wide as its crown.
      const things = [...crowns("airfield"), ...solids("airfield"), { ...PARTY_WORLD.balloon, reach: 4.5 }];
      for (let t = 0; t <= PARTY.arrives.most; t += 0.5) {
        const shot = at(t);
        for (const thing of things) expect(flat(shot, thing) - thing.reach, `${name}: ${thing.x}, ${thing.z}`).toBeGreaterThan(2);
        expect(shot.z).toBeGreaterThan(START.z + 6);
      }
      // Softly: no faster than a run at any moment, and hardly turning at all.
      for (let t = 1 / 60; t <= PARTY.arrives.most; t += 1 / 60) {
        const [a, b] = [at(t - 1 / 60), at(t)];
        expect(Math.hypot(b.y - a.y, b.z - a.z) * 60, name).toBeLessThan(12);
        const down = (shot: typeof a) => Math.atan2(shot.y - shot.lookY, shot.z - shot.lookZ);
        expect(Math.abs(down(b) - down(a)) * 60, name).toBeLessThan(0.2);
      }
      // It is nearer to him at the end than at the start; with less motion it holds still.
      expect(at(PARTY.arrives.most).z, name).toBeLessThan(at(0).z - 2.5);
      expect(at(5, true)).toEqual(at(0, true));
    }
  });

  it("draws back a little once the second picture is taken, for the lights over the great cloud, slowly and with everybody still in it", () => {
    for (const [wide, high] of SCREENS) {
      const aspect = wide / high;
      const second = (now: number) => partyShot({ ...newParty(0, false), stage: "second", now }, aspect)!;
      const [taken, last] = [photoShot(aspect), second(PARTY.cheers)];
      let before = second(0);
      for (let now = 0; now <= PARTY.cheers; now += 1 / 30) {
        const shot = second(now);
        // Not before the picture has been taken, and no faster than somebody walks.
        if (now < 0.5) expect(shot).toEqual(taken);
        expect(shot.z - before.z).toBeGreaterThanOrEqual(0);
        expect((shot.z - before.z) * 30).toBeLessThan(5);
        before = shot;
      }
      expect(last.z).toBeGreaterThan(taken.z + 4);
      expect(partyShot({ ...newParty(0, false), stage: "end", now: 50 }, aspect)).toEqual(last);
      for (const { who, x, y, z } of PHOTO_PLACES) {
        const at = seen({ x, y, z }, last, aspect);
        expect(Math.max(Math.abs(at.x), Math.abs(at.y)), who.id).toBeLessThan(1);
      }
      expect(seen({ x: 0, y: GREAT_CLOUD.top, z: -21 }, last, aspect).y).toBeLessThan(0.5);
    }
  });
});

describe("the camera as everybody leaps back", () => {
  const closed = (): PartyState => closeAlbum({ ...newParty(0, false), stage: "end", now: 0 });
  const input: PartyInput = { milo: START, hands: false, hopped: false, ready: () => false };
  /** From the closing of the card to where he lands: where he is and what is seen. */
  function leap(aspect: number, calm = false, fps = 60) {
    let party = closed();
    const way = [{ milo: { ...leaptTo(party, { x: 0, y: 0, z: 0 })! }, shot: { ...partyShot(party, aspect, calm)! }, at: 0 }];
    for (let i = 1; i < 10 * fps; i++) {
      party = tickParty(party, i / fps, input).state;
      if (party.stage !== "leaps") break;
      way.push({ milo: { ...leaptTo(party, { x: 0, y: 0, z: 0 })! }, shot: { ...partyShot(party, aspect, calm)! }, at: i / fps });
    }
    return way;
  }
  /** What is seen once it is with him: from behind him, where he has landed. */
  const withHim = (milo: Point3, aspect: number) => orbit({ x: milo.x, y: milo.y + CAMERA.targetHeight, z: milo.z }, Math.PI, PARTY_WORLD.cameraPitch!, aspect < 1 ? CAMERA.portraitDistance : CAMERA.distance, { x: 0, y: 0, z: 0, lookX: 0, lookY: 0, lookZ: 0 });

  it("goes ahead of him to where it will be behind him, softly, and has him in the picture all the way", () => {
    for (const [wide, high] of SCREENS) {
      const aspect = wide / high;
      const name = `${wide}x${high}`;
      const way = leap(aspect);
      expect(way[0].shot).toEqual(partyShot({ ...newParty(0, false), stage: "end" }, aspect));
      const last = way[way.length - 1];
      const there = withHim(last.milo, aspect);
      for (const key of ["x", "y", "z", "lookX", "lookY", "lookZ"] as const) expect(Math.abs(last.shot[key] - there[key]), `${name} ${key}`).toBeLessThan(0.35);
      way.forEach(({ milo, shot }, i) => {
        for (const up of [0, 1.7]) {
          const at = seen({ ...milo, y: milo.y + up }, shot, aspect);
          expect(Math.max(Math.abs(at.x), Math.abs(at.y)), `${name} ${i}`).toBeLessThan(0.95);
        }
        expect(Math.hypot(shot.x - milo.x, shot.y - milo.y - 1, shot.z - milo.z), `${name} ${i}`).toBeGreaterThan(8);
        if (i === 0) return;
        const before = way[i - 1].shot;
        expect(Math.hypot(shot.x - before.x, shot.y - before.y, shot.z - before.z) * 60, name).toBeLessThan(11);
        const down = (one: typeof shot) => Math.atan2(one.y - one.lookY, one.z - one.lookZ);
        expect((Math.abs(down(shot) - down(before)) * 60 * 180) / Math.PI, name).toBeLessThan(35);
      });
    }
  });

  it("is there at once for whoever wants less motion", () => {
    for (const aspect of [16 / 9, 9 / 16]) {
      const way = leap(aspect, true);
      for (const { shot } of way) expect(shot).toEqual(way[0].shot);
      expect(way[0].shot.z).toBeCloseTo(withHim(way[way.length - 1].milo, aspect).z, 0);
    }
  });
});

describe("a leap", () => {
  const [from, to] = [{ x: 30, y: 1.6, z: 20 }, { x: 2, y: 9, z: -14 }];

  it("goes from one place to the other in a high soft curve", () => {
    const at = { x: 0, y: 0, z: 0 };
    expect(leapAt(from, to, 0, at)).toMatchObject(from);
    const [near, far] = [{ ...leapAt(from, to, 0.02, { ...at }) }, { ...leapAt(from, to, 0.98, { ...at }) }];
    expect(flat(near, from)).toBeLessThan(2);
    expect(flat(far, to)).toBeLessThan(2);
    const end = leapAt(from, to, 1, { ...at });
    for (const axis of ["x", "y", "z"] as const) expect(end[axis]).toBeCloseTo(to[axis], 6);
    const middle = leapAt(from, to, 0.5, { ...at });
    expect(middle.y).toBeGreaterThan(Math.max(from.y, to.y) + 2);
  });

  it("takes the longer the further it is, and never long", () => {
    expect(PARTY.leaps(4)).toBeLessThan(PARTY.leaps(40));
    expect(PARTY.leaps(0)).toBeGreaterThan(0.7);
    expect(PARTY.leaps(60)).toBeLessThan(3.2);
  });
});
