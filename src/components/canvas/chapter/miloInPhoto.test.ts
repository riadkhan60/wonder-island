/** Where Milo is while nobody steers him: on his leap to the golden star, and standing on it for the picture. */
import { describe, expect, it } from "vitest";
import { PARTY, askForPhoto, closeAlbum, isFree, newParty, tickParty, type PartyState } from "@/game/chapter/party";
import { PARTY_START } from "@/game/chapter/partyPlaces";
import { STAR } from "@/game/chapter/photo";
import { angleDelta } from "@/game/core/math";
import type { CarryRuntime } from "@/game/state/runtime";
import type { Point3 } from "@/game/world/types";
import { newCarry } from "../worlds/peaks/carry";
import { MiloInPhoto } from "./miloInPhoto";

const FPS = 60;

/** Lets the pictures be taken, with Milo standing about somewhere when he is missed: he runs to the star after so many seconds, or never. */
function pictures(comes: number, stands: Point3 & { yaw: number }, look: (party: PartyState, carry: CarryRuntime | null, at: Point3 & { yaw: number }) => void): void {
  const milo = new MiloInPhoto();
  let party = newParty(0, false);
  let at: Point3 & { yaw: number } = PARTY_START;
  for (let i = 1; i < 90 * FPS; i++) {
    if (party.stage === "missing") at = party.now - party.since >= comes ? { x: STAR.x, y: 1.6, z: STAR.z, yaw: 1 } : stands;
    if (party.stage === "end" && party.now - party.since > 0.5) party = closeAlbum(party);
    if (party.stage === "party") party = askForPhoto(party);
    const next = tickParty(party, i / FPS, { milo: at, hands: comes < Infinity, hopped: false, ready: () => true });
    party = next.state;
    for (const event of next.events) if (event.type === "place") at = event;
    look(party, milo.go(party, at.yaw, newCarry()), at);
    if (party.stage === "back") return;
  }
  throw new Error("The party did not go on");
}
const AWAY = { x: 14, y: 1.6, z: 9, yaw: 2.4 };

describe("Milo while the picture is taken", () => {
  it("goes where the child wants for as long as he is free, and is held only when he is not", () => {
    const held = new Set<string>();
    pictures(3, AWAY, (party, carry) => {
      if (isFree(party)) expect(carry, party.stage).toBeNull();
      if (carry) held.add(party.stage);
    });
    expect([...held].sort()).toEqual(["end", "leaps", "second", "smile"]);
  });

  it("leaps back to where he came from as everybody leaps back, his arms up like theirs, and turns round to see them all as he lands", () => {
    const way: CarryRuntime[] = [];
    let placed: (Point3 & { yaw: number }) | null = null;
    pictures(2, AWAY, (party, carry, at) => {
      if (party.stage === "leaps") way.push({ ...carry! });
      if (party.stage === "back") placed = at;
    });
    const [first, end] = [way[0], way[way.length - 1]];
    expect(Math.hypot(first.x - STAR.x, first.y - 1.6, first.z - STAR.z)).toBeLessThan(0.4);
    expect(first.yaw).toBe(0);
    expect(Math.hypot(end.x - placed!.x, end.y - placed!.y, end.z - placed!.z)).toBeLessThan(0.5);
    expect(Math.abs(angleDelta(end.yaw, placed!.yaw))).toBeLessThan(0.1);
    expect(Math.max(...way.map(({ y }) => y))).toBeGreaterThan(4);
    for (let i = 1; i < way.length; i++) {
      const [a, b] = [way[i - 1], way[i]];
      expect(Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z) * FPS).toBeLessThan(16);
      expect(Math.abs(angleDelta(a.yaw, b.yaw)) * FPS).toBeLessThan(Math.PI * 1.6);
      expect(Math.abs(b.cheer! - a.cheer!) * FPS).toBeLessThan(6);
    }
    // He looks where he leaps, and not over his shoulder.
    expect(Math.abs(way[Math.floor(way.length * 0.45)].yaw)).toBeLessThan(0.1);
    expect(way[Math.floor(way.length / 2)].cheer).toBeGreaterThan(0.7);
    expect(end.cheer).toBeLessThan(0.15);
    for (const { pose, size } of way) expect([pose, size ?? 1]).toEqual(["stand", 1]);
  });

  it("is fetched in one high soft leap from where he stands, and lands on the star with his face to the camera", () => {
    const way: CarryRuntime[] = [];
    let last: CarryRuntime | null = null;
    pictures(Infinity, AWAY, (party, carry) => {
      if (party.stage === "fetched") way.push({ ...carry! });
      if (party.stage === "smile") last ??= { ...carry! };
    });
    expect(Math.hypot(way[0].x - AWAY.x, way[0].z - AWAY.z)).toBeLessThan(0.5);
    expect(Math.abs(angleDelta(way[0].yaw, AWAY.yaw))).toBeLessThan(0.2);
    expect(Math.max(...way.map(({ y }) => y))).toBeGreaterThan(3.4);
    for (const { pose, size } of way) expect([pose, size ?? 1]).toEqual(["stand", 1]);
    expect(way[Math.floor(way.length / 2)].cheer).toBeGreaterThan(0.7);
    expect(way[0].cheer).toBeLessThan(0.1);
    for (let i = 1; i < way.length; i++) {
      const [a, b] = [way[i - 1], way[i]];
      expect(Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z) * FPS).toBeLessThan(16);
      expect(Math.abs(angleDelta(a.yaw, b.yaw)) * FPS).toBeLessThan(Math.PI * 1.5);
      expect(Math.abs(b.cheer! - a.cheer!) * FPS).toBeLessThan(6);
    }
    const end = way[way.length - 1];
    expect(Math.hypot(end.x - STAR.x, end.y - 1.6, end.z - STAR.z)).toBeLessThan(0.4);
    expect(Math.abs(angleDelta(end.yaw, 0))).toBeLessThan(0.1);
    expect(last).toMatchObject({ x: STAR.x, y: 1.6, z: STAR.z, yaw: 0 });
  });

  it("turns on the way from how he stood when he leapt off, although he is turned a little more in every picture", () => {
    const turns = (yaw: (last: number) => number): number[] => {
      const milo = new MiloInPhoto();
      const fetched: PartyState = { ...newParty(0, false), stage: "fetched", since: 10, now: 10, from: { ...AWAY } };
      let last = AWAY.yaw;
      return Array.from({ length: PARTY.star * FPS }, (_, i) => (last = milo.go({ ...fetched, now: 10 + i / FPS }, yaw(last), newCarry())!.yaw));
    };
    // In the game the next picture is told how he is held in this one.
    const [held, still] = [turns((last) => last), turns(() => AWAY.yaw)];
    held.forEach((yaw, i) => expect(yaw, `${i}`).toBeCloseTo(still[i], 6));
    expect(held[Math.round(0.65 * FPS)]).toBeCloseTo(AWAY.yaw / 2, 1);
  });

  it("has his face to the camera on the star, however he came to it", () => {
    for (const stage of ["smile", "second", "end"] as const) expect(new MiloInPhoto().go({ ...newParty(0, false), stage, since: 5, now: 6 }, 2.2, newCarry()), stage).toMatchObject({ x: STAR.x, z: STAR.z, yaw: 0 });
  });

  it("stands still on the star till it clicks, with his arms up for it as everybody has, and then hops with them", () => {
    let [up, highest, least] = [0, 0, Infinity];
    pictures(2, AWAY, (party, carry) => {
      const spent = party.now - party.since;
      if (party.stage === "smile") {
        expect(carry).toMatchObject({ x: STAR.x, y: 1.6, z: STAR.z, yaw: 0, pose: "stand" });
        if (spent < 0.5) expect(carry!.cheer).toBe(0);
        if (spent > PARTY.smiles - 0.05) up = Math.max(up, carry!.cheer!);
      }
      if (party.stage === "second") {
        highest = Math.max(highest, carry!.y - 1.6);
        least = Math.min(least, carry!.y - 1.6);
        if (spent < 2) expect(carry!.cheer).toBeGreaterThan(0.9);
      }
      if (party.stage === "end") expect(carry!.y).toBeCloseTo(1.6, 6);
    });
    expect(up).toBeGreaterThan(0.95);
    expect(highest).toBeGreaterThan(0.3);
    expect(highest).toBeLessThan(0.6);
    expect(least).toBeGreaterThanOrEqual(0);
  });
});
