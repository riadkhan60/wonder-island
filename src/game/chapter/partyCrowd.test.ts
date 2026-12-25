import { describe, expect, it } from "vitest";
import { PLAYER } from "@/game/config/player";
import { angleDelta } from "@/game/core/math";
import type { Point3 } from "@/game/world/types";
import { GUEST_WORLDS } from "./cast";
import { PARTY, newParty, type PartyState } from "./party";
import { PartyCrowd, armsUp, cheerHop } from "./partyCrowd";
import { FAMILY_PLACES, GUESTS, PARTY_START } from "./partyPlaces";
import { PHOTO_PLACES, STAR } from "./photo";
import { sizeOf } from "./sizes";

const flat = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
const START: Point3 = { x: PARTY_START.x, y: PARTY_START.y, z: PARTY_START.z };
/** The party an hour after everybody has come. */
const party: PartyState = { ...newParty(0, true), now: 100, came: Object.fromEntries(GUEST_WORLDS.map((world) => [world, 0])) as PartyState["came"] };
const standing = GUESTS.filter((guest) => !guest.flies);

/** Milo runs along these points, and `look` sees every picture. */
function run(crowd: PartyCrowd, points: readonly { x: number; z: number }[], look: (milo: Point3, now: number) => void, { fps = 30, over = party }: { fps?: number; over?: PartyState } = {}) {
  let milo = { ...START, x: points[0].x, z: points[0].z };
  let now = over.now;
  for (const to of points.slice(1)) {
    while (flat(milo, to) > 0.01) {
      const step = Math.min(PLAYER.runSpeed / fps, flat(milo, to));
      const far = flat(milo, to);
      milo = { ...milo, x: milo.x + ((to.x - milo.x) / far) * step, z: milo.z + ((to.z - milo.z) / far) * step };
      now += 1 / fps;
      crowd.go({ ...over, now }, milo, 1 / fps);
      look(milo, now);
    }
  }
  return { milo, now };
}

describe("everybody at the party", () => {
  it("stands where they belong as long as nobody comes near", () => {
    const crowd = new PartyCrowd();
    crowd.go(party, START, 1 / 30);
    for (const guest of GUESTS) {
      const at = crowd.at(guest.who.id);
      if (flat(guest, START) < 9.5) continue;
      expect(flat(at, guest), guest.who.id).toBeLessThan(0.001);
      expect(at.y).toBeCloseTo(guest.y, 5);
      expect(at.yaw).toBeCloseTo(guest.yaw, 5);
      expect(at.hop).toBe(0);
    }
    expect(PHOTO_PLACES.every((place) => Boolean(crowd.at(place.who.id)))).toBe(true);
  });

  it("steps aside when Milo walks through a family, and he through nobody", () => {
    const faults = new Set<string>();
    for (const world of GUEST_WORLDS) {
      const place = FAMILY_PLACES[world];
      for (const turn of [0, 0.7, 1.6, 2.4]) {
        const crowd = new PartyCrowd();
        const [dx, dz] = [Math.sin(place.yaw + turn) * 9, Math.cos(place.yaw + turn) * 9];
        run(crowd, [{ x: place.x + dx, z: place.z + dz }, place, { x: place.x - dx, z: place.z - dz }], (milo) => {
          for (const guest of standing) {
            if (flat(guest, milo) > 4) continue;
            const at = crowd.at(guest.who.id);
            if (flat(at, milo) < PLAYER.radius + Math.min(0.55, sizeOf(guest.who).wide * 0.75)) faults.add(`${guest.who.id}: ${flat(at, milo).toFixed(2)}`);
            if (flat(at, guest) > 1.7) faults.add(`${guest.who.id} is ${flat(at, guest).toFixed(2)} from home`);
          }
        });
      }
    }
    expect([...faults]).toEqual([]);
  });

  it("goes back when he has gone, and does not jump on the way", () => {
    const crowd = new PartyCrowd();
    const last = new Map<string, { x: number; z: number }>();
    const place = FAMILY_PLACES.town;
    let quickest = 0;
    const { milo, now } = run(crowd, [{ x: place.x, z: place.z + 8 }, { x: place.x, z: place.z - 6 }, { x: 0, z: 10 }], () => {
      for (const guest of standing) {
        const at = crowd.at(guest.who.id);
        const before = last.get(guest.who.id);
        if (before) quickest = Math.max(quickest, flat(at, before) * 30);
        last.set(guest.who.id, { x: at.x, z: at.z });
      }
    });
    // As quick as Milo runs, and a little quicker to get out of his way.
    expect(quickest).toBeGreaterThan(2);
    expect(quickest).toBeLessThan(13);
    for (let i = 1; i < 60; i++) crowd.go({ ...party, now: now + i / 30 }, milo, 1 / 30);
    for (const guest of standing) if (guest.who.world === "town") expect(flat(crowd.at(guest.who.id), guest), guest.who.id).toBeLessThan(0.02);
  });

  it("is the same at every speed of pictures", () => {
    const place = FAMILY_PLACES.jungle;
    const ends = [15, 60, 120].map((fps) => {
      const crowd = new PartyCrowd();
      run(crowd, [{ x: place.x + 8, z: place.z + 1 }, { x: place.x, z: place.z + 0.6 }], () => {}, { fps });
      return standing.filter((guest) => guest.who.world === "jungle").map((guest) => ({ ...crowd.at(guest.who.id) }));
    });
    ends[0].forEach((one, i) => {
      for (const other of ends) expect(flat(one, other[i])).toBeLessThan(0.45);
    });
  });

  it("looks at Milo when he is near, turning round softly, and to the middle again afterwards", () => {
    const crowd = new PartyCrowd();
    const place = FAMILY_PLACES.moon;
    const milo = { ...START, x: place.x + 4, z: place.z - 4 };
    const family = standing.filter((guest) => guest.who.world === "moon" && flat(guest, milo) < 8.8);
    expect(family.length).toBeGreaterThan(7);
    const yaws = new Map(family.map((guest) => [guest.who.id, guest.yaw]));
    for (let i = 1; i <= 60; i++) {
      crowd.go({ ...party, now: 100 + i / 30 }, milo, 1 / 30);
      for (const guest of family) {
        const { yaw } = crowd.at(guest.who.id);
        expect(Math.abs(angleDelta(yaws.get(guest.who.id)!, yaw)) * 30, guest.who.id).toBeLessThan(9);
        yaws.set(guest.who.id, yaw);
      }
    }
    for (const guest of family) expect(Math.abs(angleDelta(crowd.at(guest.who.id).yaw, Math.atan2(milo.x - guest.x, milo.z - guest.z))), guest.who.id).toBeLessThan(0.15);
    for (let i = 1; i <= 90; i++) crowd.go({ ...party, now: 102 + i / 30 }, START, 1 / 30);
    for (const guest of family) expect(Math.abs(angleDelta(crowd.at(guest.who.id).yaw, guest.yaw)), guest.who.id).toBeLessThan(0.02);
  });

  it("hops when a hop of his runs past, but not in the air on the way to the photograph", () => {
    const crowd = new PartyCrowd();
    const hopped = { ...party, hops: [{ x: 0, z: 0, at: 100 }] };
    const highest = new Map<string, number>();
    for (let i = 1; i < 150; i++) {
      crowd.go({ ...hopped, now: 100 + i / 30 }, START, 1 / 30);
      for (const guest of GUESTS) highest.set(guest.who.id, Math.max(highest.get(guest.who.id) ?? 0, crowd.at(guest.who.id).hop));
    }
    for (const guest of GUESTS) if (flat(guest, { x: 0, z: 0 }) < 25) expect(highest.get(guest.who.id), guest.who.id).toBeGreaterThan(0.08);
    const called: PartyState = { ...hopped, stage: "gathering", since: 100, gathered: 100 };
    let most = 0;
    for (let i = 1; i < 60; i++) {
      crowd.go({ ...called, now: 100 + i / 30 }, START, 1 / 30);
      for (const guest of GUESTS) if (crowd.at(guest.who.id).air) most = Math.max(most, crowd.at(guest.who.id).hop);
    }
    expect(most).toBe(0);
  });

  it("all look into the camera for the picture, and nobody is out of place for Milo on the star", () => {
    const crowd = new PartyCrowd();
    const taking: PartyState = { ...party, now: 120, stage: "smile", since: 120, gathered: 105 };
    for (let i = 1; i <= 30; i++) crowd.go({ ...taking, now: 120 + i / 30 }, { ...STAR, y: START.y }, 1 / 30);
    for (const place of PHOTO_PLACES) {
      const at = crowd.at(place.who.id);
      expect(flat(at, place), place.who.id).toBeLessThan(0.01);
      expect(Math.abs(angleDelta(at.yaw, place.yaw)), place.who.id).toBeLessThan(0.02);
    }
  });

  it("looks for him when he is missing, but nobody turns their back on the camera", () => {
    const crowd = new PartyCrowd();
    const missing: PartyState = { ...party, now: 120, stage: "missing", since: 120, gathered: 105 };
    for (const milo of [START, { ...START, x: 30, z: -10 }, { ...START, x: 0, z: -30 }]) {
      for (let i = 1; i <= 90; i++) crowd.go({ ...missing, now: 120 + i / 30 }, milo, 1 / 30);
      for (const place of PHOTO_PLACES) {
        const turned = angleDelta(place.yaw, crowd.at(place.who.id).yaw);
        const wants = angleDelta(place.yaw, Math.atan2(milo.x - place.x, milo.z - place.z));
        expect(Math.abs(turned), place.who.id).toBeLessThan(0.95);
        if (Math.abs(wants) > 0.3 && Math.abs(wants) < 3) expect(Math.sign(turned), place.who.id).toBe(Math.sign(wants));
      }
    }
  });

  it("cheers when it clicks for the second time, and not all in step", () => {
    const crowd = new PartyCrowd();
    const second: PartyState = { ...party, now: 120, stage: "second", since: 120, gathered: 105 };
    const highest = new Map<string, number>();
    let inStep = 0;
    for (let i = 1; i <= 120; i++) {
      crowd.go({ ...second, now: 120 + i / 30 }, { ...STAR, y: START.y }, 1 / 30);
      const hops = PHOTO_PLACES.map((place) => crowd.at(place.who.id).hop);
      PHOTO_PLACES.forEach((place, n) => highest.set(place.who.id, Math.max(highest.get(place.who.id) ?? 0, hops[n])));
      if (i > 20 && i < 80 && hops.filter((hop) => hop > 0.2).length > 200) inStep++;
    }
    for (const place of PHOTO_PLACES) expect(highest.get(place.who.id), place.who.id).toBeGreaterThan(0.3);
    expect(inStep).toBe(0);
    // They have calmed down before the last card comes.
    for (const place of PHOTO_PLACES) expect(crowd.at(place.who.id).hop, place.who.id).toBe(0);
  });

  it("throws up its arms just before it clicks, keeps them up as long as it cheers, and lets them down again before the last card", () => {
    const at = (stage: PartyState["stage"], spent: number) => armsUp({ stage, since: 50, now: 50 + spent });
    for (let t = 0; t < PARTY.smiles - 0.8; t += 0.1) expect(at("smile", t)).toBe(0);
    expect(at("smile", PARTY.smiles - 0.05)).toBeGreaterThan(0.98);
    for (let t = 0; t < 3; t += 0.1) expect(at("second", t)).toBeGreaterThan(0.95);
    expect(at("second", PARTY.cheers)).toBe(0);
    for (const stage of ["arrival", "party", "gathering", "first", "missing", "fetched", "end", "leaps", "back"] as const) expect(at(stage, 1), stage).toBe(0);
    // Softly, up and down.
    for (const [stage, lasts] of [["smile", PARTY.smiles], ["second", PARTY.cheers]] as const) for (let t = 0; t < lasts; t += 1 / 30) expect(Math.abs(at(stage, t + 1 / 30) - at(stage, t)), `${stage} at ${t}`).toBeLessThan(0.14);
  });

  it("hops lower and lower at the end of the cheering, and nobody is stood on the ground in the middle of a hop", () => {
    for (const quicker of [-0.13, 0, 0.13]) {
      for (let late = 0; late < 6; late += 0.4) {
        const hop = (t: number) => cheerHop({ stage: "second", since: 50, now: 50 + t }, quicker, late);
        let highest = 0;
        for (let t = 0; t < PARTY.cheers; t += 1 / 60) {
          highest = Math.max(highest, hop(t));
          expect(Math.abs(hop(t + 1 / 60) - hop(t)), `${quicker} ${late} at ${t.toFixed(2)}`).toBeLessThan(0.075);
        }
        expect(highest).toBeGreaterThan(0.4);
        expect(hop(PARTY.cheers - 0.1)).toBe(0);
      }
    }
  });

  it("makes way for him on the great cloud's steps too, if he looks for the star up there", () => {
    const crowd = new PartyCrowd();
    const missing: PartyState = { ...party, now: 120, stage: "missing", since: 120, gathered: 105 };
    const row = PHOTO_PLACES.filter((place) => place.row === 5);
    let least = Infinity;
    for (let i = 0; i < 200; i++) {
      const milo = { x: -6 + i * 0.06, y: row[0].y, z: row[0].z };
      crowd.go({ ...missing, now: 120 + i / 30 }, milo, 1 / 30);
      for (const place of row) least = Math.min(least, flat(crowd.at(place.who.id), milo));
    }
    expect(least).toBeGreaterThan(0.6);
  });

  it("lands with soft knees: a moment ago in the air", () => {
    const crowd = new PartyCrowd();
    const arriving: PartyState = { ...newParty(0, true), came: { ...newParty(0, true).came, forest: 0 } };
    const rosie = GUESTS.find((guest) => guest.who.world === "forest")!;
    const seen: { air: boolean; landed: number }[] = [];
    for (let i = 1; i < 240; i++) {
      crowd.go({ ...arriving, now: i / 30 }, START, 1 / 30);
      const at = crowd.at(rosie.who.id);
      seen.push({ air: at.air, landed: at.landed });
    }
    const touches = seen.findIndex((now, i) => i > 0 && seen[i - 1].air && !now.air);
    expect(touches).toBeGreaterThan(60);
    // 1 as the feet touch the ground, and then dying away within half a second.
    expect(seen[touches].landed).toBeGreaterThan(0.8);
    expect(seen[touches + 15].landed).toBeLessThan(0.05);
    expect(seen.slice(0, touches).every((now) => now.landed < 0.001)).toBe(true);
  });
});
