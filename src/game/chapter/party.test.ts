import { describe, expect, it } from "vitest";
import { PLAYER } from "@/game/config/player";
import type { Point3 } from "@/game/world/types";
import { GUEST_WORLDS, type GuestWorld } from "./cast";
import { PARTY, askForPhoto, closeAlbum, fetchedTo, isFree, leapAt, newParty, nextName, partyShot, rippleAt, tickParty, type PartyEvent, type PartyInput, type PartyState } from "./party";
import { GUESTS, PARTY_START, QUINNS_CAMERA } from "./partyPlaces";
import { STAR, photoShot } from "./photo";

const START: Point3 = { x: PARTY_START.x, y: PARTY_START.y, z: PARTY_START.z };
const flat = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);

/** What a pretend child does: where they want to go, or nowhere; and whether they hop. */
type Child = (party: PartyState, milo: Point3, now: number) => { to?: { x: number; z: number }; hop?: boolean; ask?: boolean; close?: boolean };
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
    const { to, hop, ask, close } = child(party, milo, now);
    const free = isFree(party);
    if (free && to && flat(milo, to) > 0.05) {
      const step = Math.min(PLAYER.runSpeed / fps, flat(milo, to));
      milo = { ...milo, x: milo.x + ((to.x - milo.x) / flat(milo, to)) * step, z: milo.z + ((to.z - milo.z) / flat(milo, to)) * step };
    }
    if (ask) party = askForPhoto(party);
    if (close) party = closeAlbum(party);
    const input: PartyInput = { milo, hands: Boolean(to || hop), hopped: Boolean(free && hop), ready: (world) => ready(world, now - 100) };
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

  it("nobody of a family that has not come yet, or is only just hopping off its cloud", () => {
    expect(nextName(all, rosie)).toBeNull();
    expect(nextName({ ...here, came: { ...here.came, forest: -1 } }, rosie)).toBeNull();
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
    expect(stages.map(({ stage }) => stage)).toEqual(["party", "gathering", "first", "missing", "smile", "second", "end", "back", "party"]);
    expect(events.flatMap((event) => (event.type === "click" ? [event.n] : []))).toEqual([1, 2]);
    // What cannot be steered is over in a few seconds.
    const long = (stage: string) => stages[stages.findIndex((s) => s.stage === stage) + 1].at - stages.find((s) => s.stage === stage)!.at;
    expect(long("gathering")).toBeLessThan(9);
    expect(long("first")).toBeLessThan(6);
    expect(long("smile") + long("second")).toBeLessThan(8);
    expect(when("gather")).toBeLessThan(6);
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
    expect(stages.map(({ stage }) => stage)).toEqual(["party", "gathering", "first", "missing", "fetched", "smile", "second", "end"]);
    expect(when("gather")).toBeGreaterThan(30);
    expect(when("gather")).toBeLessThan(60);
    expect(when("end")).toBeLessThan(100);
    expect(count("fetched")).toBe(1);
    // And there the card stays for as long as anybody likes.
    expect(party.stage).toBe("end");
  });

  it("does not come over a child who is busy with the others, but Quinn calls now and then", () => {
    const busy: Child = (_, __, now) => ({ to: GUESTS[Math.floor((now - 100) / 4) % GUESTS.length] });
    const { stages, count, events } = visit(busy, { seconds: 200 });
    expect(stages).toHaveLength(1);
    expect(count("calls")).toBeGreaterThan(2);
    expect(count("calls")).toBeLessThan(8);
    const calls = events.filter((event) => event.type === "calls").map((event) => event.at);
    expect(calls[0]).toBeLessThan(12);
    for (let i = 1; i < calls.length; i++) expect(calls[i] - calls[i - 1]).toBeGreaterThan(30);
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

  it("carries him from where he is to the star, and nowhere else", () => {
    const at = { x: 0, y: 0, z: 0 };
    for (const stage of ["party", "gathering", "first", "missing", "smile", "second", "end", "back"] as const) expect(fetchedTo({ ...newParty(0, false), stage }, at), stage).toBeNull();
    let party: PartyState = { ...newParty(0, false), stage: "missing" };
    const milo = { x: 30, y: START.y, z: 40 };
    const input: PartyInput = { milo, hands: false, hopped: false, ready: () => true };
    let last = { ...milo };
    let steps = 0;
    for (let i = 1; i < 900 && party.stage !== "smile"; i++) {
      party = tickParty(party, i / 30, input).state;
      const now = fetchedTo(party, at);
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
    expect(again.stages).toHaveLength(1);
    expect(again.count("calls")).toBe(0);
    const twice = visit((party, milo, now) => (party.stage === "party" && party.taken === 1 && now > 160 ? { ask: true } : keen(party, milo, now)), { seconds: 120 });
    expect(twice.count("end")).toBe(2);
    expect(twice.party.taken).toBe(2);
  });

  it("is asked for only at the party, and the last card closed only at the end", () => {
    for (const stage of ["gathering", "first", "missing", "fetched", "smile", "second", "end"] as const) {
      const party = { ...newParty(0, false), stage };
      expect(askForPhoto(party), stage).toBe(party);
      if (stage !== "end") expect(closeAlbum(party), stage).toBe(party);
    }
    expect(closeAlbum({ ...newParty(0, false), stage: "end" }).stage).toBe("back");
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
      for (const stage of ["gathering", "first", "fetched", "smile", "second", "end"] as const) {
        const party = { ...newParty(0, false), stage };
        expect(partyShot(party, aspect), stage).toEqual(photoShot(aspect));
        expect(isFree(party), stage).toBe(false);
      }
      for (const stage of ["party", "missing", "back"] as const) {
        const party = { ...newParty(0, false), stage };
        expect(partyShot(party, aspect), stage).toBeNull();
        expect(isFree(party), stage).toBe(true);
      }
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
