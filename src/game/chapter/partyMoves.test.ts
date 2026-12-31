import { describe, expect, it } from "vitest";
import { CAMERA } from "@/game/config/player";
import { angleDelta } from "@/game/core/math";
import { orbit, type Shot } from "@/game/logic/cameraGlide";
import { looksOver } from "@/game/logic/followShot";
import { LANDMARKS } from "@/game/world/airfield/layout";
import { HANGAR, HANGARS } from "@/game/world/airfield/sites";
import type { Point3 } from "@/game/world/types";
import { getWorld } from "@/game/world/worlds";
import { SCREENS, seen } from "@/test/screen";
import { GUEST_WORLDS, type GuestWorld } from "./cast";
import { PARTY, askForPhoto, closeAlbum, landsAt, newParty, partyShot, tickParty, type PartyState } from "./party";
import { CLOUD_ROOM, cloudAt, guestAt, leapsAt, stopOf, type Whereabouts } from "./partyMoves";
import { FAMILY_PLACES, GUESTS, PARTY_START, PARTY_WORLD } from "./partyPlaces";
import { GREAT_CLOUD, PHOTO_PLACES } from "./photo";

const flat = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
const apart = (a: Point3, b: Point3) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
const place = (): Whereabouts => ({ x: 0, y: 0, z: 0, yaw: 0, on: "ground" });
const cloud = () => ({ x: 0, y: 0, z: 0, yaw: 0, boat: 0 });
const everybody = PHOTO_PLACES.map((spot) => spot.who.id);
const ground = PARTY_START.y;

/** The party at one moment, with all the clouds still in the sky but these. */
const partyAt = (now: number, came: Partial<Record<GuestWorld, number>> = {}, over: Partial<PartyState> = {}): PartyState => {
  const party = newParty(0, false);
  return { ...party, now, came: { ...party.came, ...came }, ...over };
};

/** The whole evening, with the photograph asked for at this moment; `look` sees every picture of it. */
function evening({ ask = 3, close = 3, fps = 30, seconds = 60, ready = () => true, look }: { ask?: number; close?: number; fps?: number; seconds?: number; ready?: (world: GuestWorld, now: number) => boolean; look: (party: PartyState) => void }) {
  let party = newParty(0, false);
  let milo = { x: PARTY_START.x, y: PARTY_START.y, z: PARTY_START.z };
  for (let i = 1; i <= seconds * fps; i++) {
    const now = i / fps;
    if (now >= ask && party.taken === 0) party = askForPhoto(party);
    if (party.stage === "end" && now - party.since > close) party = closeAlbum(party);
    const next = tickParty(party, now, { milo, hands: true, hopped: false, ready: (world) => ready(world, now) });
    party = next.state;
    for (const event of next.events) if (event.type === "place") milo = { x: event.x, y: event.y, z: event.z };
    // He runs straight to the star.
    if (party.stage === "missing") milo = { ...milo, x: 0, z: Math.max(-2.4, milo.z - 6 / fps) };
    look(party);
  }
}

describe("the clouds at the party", () => {
  it("wait round about in the sky, clear of each other and of whatever stands there", () => {
    for (const now of [0, 7, 100]) {
      const clouds = GUEST_WORLDS.map((world) => ({ world, ...cloudAt(partyAt(now), world, cloud()) }));
      clouds.forEach((a, i) =>
        clouds.slice(i + 1).forEach((b) => {
          if (Math.abs(a.y - b.y) < CLOUD_ROOM.tall) expect(flat(a, b), `${a.world} and ${b.world}`).toBeGreaterThan(2 * CLOUD_ROOM.wide - 1);
        }),
      );
      for (const one of clouds) {
        expect(one.boat).toBe(1);
        for (const thing of LANDMARKS) if (thing.y + thing.height > one.y - CLOUD_ROOM.under) expect(flat(thing, one) - thing.radius, `${one.world} and what stands at ${thing.x}, ${thing.z}`).toBeGreaterThan(CLOUD_ROOM.wide);
        for (const hangar of HANGARS) expect(one.y - CLOUD_ROOM.under, one.world).toBeGreaterThan(getWorld("airfield").groundHeight(hangar.x, hangar.z) + HANGAR.radius);
        // Beside the great cloud or behind it, not in front of its face.
        expect(Math.max(Math.abs(one.x) - GREAT_CLOUD.half, GREAT_CLOUD.back - one.z), one.world).toBeGreaterThan(CLOUD_ROOM.wide - 1);
        // Near enough to be seen well.
        expect(flat(one, { x: 0, z: 0 }), one.world).toBeLessThan(62);
      }
    }
  });

  it("each comes low over its family's place, or a little further on, lets everybody off and goes back to where it was", () => {
    for (const world of GUEST_WORLDS) {
      const waits = cloudAt(partyAt(0), world, cloud());
      const there = cloudAt(partyAt(PARTY.over, { [world]: 0 }), world, cloud());
      expect(flat(there, stopOf(world)), world).toBeLessThan(0.6);
      expect(flat(stopOf(world), FAMILY_PLACES[world]), world).toBeLessThan(14);
      expect(there.y - ground, world).toBeGreaterThan(CLOUD_ROOM.under + 2.2);
      expect(there.y - ground, world).toBeLessThan(8);
      // With its face to the child who looks on from behind Milo.
      expect(Math.abs(angleDelta(there.yaw, Math.atan2(PARTY_START.x - there.x, PARTY_START.z + 11 - there.z))), world).toBeLessThan(0.1);
      // It stays until the last one is off.
      const last = Math.max(...GUESTS.filter((guest) => guest.who.world === world).map((guest) => landsAt(partyAt(0, { [world]: 0 }), guest) ?? NaN));
      expect(flat(cloudAt(partyAt(last - PARTY.hop, { [world]: 0 }), world, cloud()), stopOf(world)), world).toBeLessThan(0.6);
      const back = cloudAt(partyAt(last + 5, { [world]: 0 }), world, cloud());
      expect(flat(back, waits), world).toBeLessThan(1.5);
      expect(Math.abs(back.y - waits.y), world).toBeLessThan(1);
    }
  });

  it("none of them comes between the camera and the party as Milo has just landed, whichever family is ready first", () => {
    const under = cloud();
    for (const [width, height] of SCREENS) {
      const aspect = width / height;
      // Behind Milo where he lands, and all of the party as he comes.
      const far = aspect < 1 ? CAMERA.portraitDistance : CAMERA.distance;
      const behind = orbit({ ...PARTY_START, y: ground + CAMERA.targetHeight }, PARTY_START.yaw, PARTY_WORLD.cameraPitch!, far, {} as Shot);
      behind.lookY += looksOver(aspect, far);
      for (const shot of [behind, ...[0, PARTY.arrives.least, PARTY.arrives.most].map((now) => partyShot(partyAt(now), aspect)!)]) {
        for (const world of GUEST_WORLDS) {
          for (let now = 0; now < 12; now += 0.1) {
            cloudAt(partyAt(now, { [world]: 0 }), world, under);
            for (let turn = 0; turn < 16; turn++) {
              const [x, z] = [under.x + Math.cos((turn * Math.PI) / 8) * (CLOUD_ROOM.wide - 1), under.z + Math.sin((turn * Math.PI) / 8) * (CLOUD_ROOM.wide - 1)];
              for (const up of [-1.3, 0, 2]) {
                const at = { x, y: under.y + up, z };
                const point = seen(at, shot, aspect);
                if (point.far > 0 && Math.abs(point.x) < 1 && Math.abs(point.y) < 1) expect(apart(at, shot), `${world} after ${now.toFixed(1)} s at ${width}x${height}`).toBeGreaterThan(14);
              }
            }
          }
        }
      }
    }
  });

  it("goes smoothly all the way, and not through the tower or a hangar", () => {
    for (const world of GUEST_WORLDS) {
      let last = cloudAt(partyAt(0, { [world]: 0 }), world, cloud());
      for (let now = 0.05; now < 12; now += 0.05) {
        const at = cloudAt(partyAt(now, { [world]: 0 }), world, cloud());
        expect(apart(at, last) / 0.05, `${world} at ${now.toFixed(2)}`).toBeLessThan(26);
        for (const thing of LANDMARKS) {
          if (["amelia", "stefan"].includes((thing as { id?: string }).id ?? "")) continue;
          if (thing.y + thing.height > at.y - CLOUD_ROOM.under + 0.5) expect(flat(thing, at) - thing.radius, `${world} at ${now.toFixed(2)}, by ${thing.x}, ${thing.z}`).toBeGreaterThan(CLOUD_ROOM.wide - 2);
        }
        last = at;
      }
    }
  });
});

describe("the guests", () => {
  it("sit on their family's cloud until they hop off it", () => {
    for (const guest of GUESTS) {
      if (guest.who.world === "airfield") continue;
      for (const [now, came] of [[5, {}], [1.5, { [guest.who.world]: 0 }]] as const) {
        const party = partyAt(now, came);
        const at = guestAt(party, guest.who.id, place());
        const under = cloudAt(party, guest.who.world, cloud());
        expect(flat(at, under), guest.who.id).toBeLessThan(CLOUD_ROOM.wide + 1.5);
        expect(at.on, guest.who.id).toBe("cloud");
        expect(at.y - under.y, guest.who.id).toBeGreaterThan(-0.01);
        expect(at.y - under.y, guest.who.id).toBeLessThan(4);
      }
    }
  });

  it("stand in their place from when they have landed", () => {
    for (const guest of GUESTS) {
      const party = partyAt(0, guest.who.world === "airfield" ? {} : { [guest.who.world]: 0 });
      const lands = Math.max(0, landsAt(party, guest)!);
      for (const later of [0, 0.1, 30]) {
        const at = guestAt({ ...party, now: lands + later }, guest.who.id, place());
        expect(apart(at, guest), guest.who.id).toBeLessThan(0.01);
        expect(at.yaw, guest.who.id).toBeCloseTo(guest.yaw, 5);
        expect(at.on, guest.who.id).toBe("ground");
      }
      if (lands <= 0) continue;
      const above = guestAt({ ...party, now: lands - 0.2 }, guest.who.id, place());
      expect(above.y, guest.who.id).toBeGreaterThan(guest.y + 0.5);
      expect(above.on, guest.who.id).toBe("leap");
    }
  });

  it("are all in the picture when it clicks, and all back in their places in the end", () => {
    const seen = new Set<string>();
    evening({
      look: (party) => {
        if (["first", "missing", "smile", "second", "end"].includes(party.stage)) {
          seen.add(party.stage);
          for (const spot of PHOTO_PLACES) expect(apart(guestAt(party, spot.who.id, place()), spot), `${spot.who.id} at ${party.stage}`).toBeLessThan(0.01);
        }
        if (party.stage === "party" && party.taken > 0) {
          seen.add("home");
          for (const guest of GUESTS) expect(apart(guestAt(party, guest.who.id, place()), guest), guest.who.id).toBeLessThan(0.01);
          for (const npc of PARTY_WORLD.npcs) expect(apart(guestAt(party, npc.id, place()), npc), npc.id).toBeLessThan(0.01);
        }
      },
    });
    expect([...seen].sort()).toEqual(["end", "first", "home", "missing", "second", "smile"]);
  });

  it("are in the picture as well when it is asked for long after they have come", () => {
    let clicks = 0;
    evening({
      ask: 25,
      seconds: 34,
      look: (party) => {
        if (party.stage !== "first" || party.now - party.since > 0.05) return;
        clicks++;
        for (const spot of PHOTO_PLACES) expect(apart(guestAt(party, spot.who.id, place()), spot), spot.who.id).toBeLessThan(0.01);
      },
    });
    expect(clicks).toBeGreaterThan(0);
  });

  it("are all in the second picture as well, also whoever has come in between", () => {
    let clicks = 0;
    let last = "";
    evening({
      ask: 2,
      // The forest is ready just as Milo comes to the star, the furthest from its cloud to its place.
      ready: (world, now) => world !== "forest" || now > 29.4,
      look: (party) => {
        if (party.stage === "second" && last !== "second") {
          clicks++;
          for (const spot of PHOTO_PLACES) expect(apart(guestAt(party, spot.who.id, place()), spot), spot.who.id).toBeLessThan(0.01);
        }
        last = party.stage;
      },
    });
    expect(clicks).toBe(1);
  });

  it.each([
    ["before anybody has come", 0.3],
    ["while they are coming", 3],
    ["when all are there", 25],
  ])("go without a jump all the evening, with the photograph asked for %s", (_, ask) => {
    const fps = 30;
    const last = new Map<string, Point3>();
    const faults = new Set<string>();
    evening({
      ask,
      fps,
      seconds: ask + 45,
      look: (party) => {
        for (const id of everybody) {
          const at = guestAt(party, id, place());
          const before = last.get(id);
          if (before && apart(at, before) * fps > 28) faults.add(`${id} at ${party.stage} ${party.now.toFixed(2)}: ${(apart(at, before) * fps).toFixed(0)} m/s`);
          if (at.y < ground - 0.05 && Math.abs(at.y - getWorld("airfield").groundHeight(at.x, at.z)) > 0.02) faults.add(`${id} is under the ground at ${party.stage}`);
          last.set(id, { x: at.x, y: at.y, z: at.z });
        }
      },
    });
    expect([...faults].slice(0, 12)).toEqual([]);
  });

  it("come straight from their cloud if everybody is at the photograph already", () => {
    let cloudMoved = 0;
    let there = Infinity;
    const castle = PHOTO_PLACES.filter((spot) => spot.who.world === "castle");
    const waits = cloudAt(partyAt(0), "castle", cloud());
    evening({
      ask: 2,
      seconds: 26,
      ready: (world, now) => world !== "castle" || now > 14,
      look: (party) => {
        if (party.stage !== "gathering") return;
        cloudMoved = Math.max(cloudMoved, flat(cloudAt(party, "castle", cloud()), waits));
        if (castle.every((spot) => apart(guestAt(party, spot.who.id, place()), spot) < 0.01)) there = Math.min(there, party.now);
      },
    });
    expect(there).toBeGreaterThan(14.5);
    expect(there).toBeLessThan(18);
    expect(cloudMoved).toBeLessThan(2);
  });

  it("whoever is not ready for the photograph comes by cloud afterwards", () => {
    const at: { stage: string; far: number }[] = [];
    const rosie = GUESTS.find((guest) => guest.who.world === "forest")!;
    evening({
      ask: 2,
      seconds: 80,
      ready: (world, now) => world !== "forest" || now > 62,
      look: (party) => at.push({ stage: party.stage, far: apart(guestAt(party, rosie.who.id, place()), rosie) }),
    });
    expect(at.filter(({ stage }) => stage === "second").every(({ far }) => far > 10)).toBe(true);
    expect(at[at.length - 1].far).toBeLessThan(0.01);
  });

  it("leap one row after the other, the last row first, and look to the camera as they land", () => {
    const party = partyAt(100, Object.fromEntries(GUEST_WORLDS.map((world) => [world, 0])), { stage: "gathering", since: 100, gathered: 100 });
    const starts = PHOTO_PLACES.map((spot) => ({ row: spot.row, at: leapsAt(party, spot.who.id)! }));
    for (const a of starts) for (const b of starts) if (a.row >= 0 && a.row < b.row) expect(a.at).toBeGreaterThan(b.at);
    for (const spot of PHOTO_PLACES) {
      expect(guestAt({ ...party, now: 107 }, spot.who.id, place()).yaw).toBeCloseTo(spot.yaw, 5);
      expect(guestAt({ ...party, now: 107 }, spot.who.id, place()).on).toBe("ground");
      const leaps = leapsAt(party, spot.who.id)!;
      expect(guestAt({ ...party, now: leaps + 0.4 }, spot.who.id, place()).on).toBe("leap");
      // They have turned round before their feet touch the cloud.
      let lands = leaps;
      while (guestAt({ ...party, now: lands }, spot.who.id, place()).on !== "leap") lands += 0.01;
      while (guestAt({ ...party, now: lands }, spot.who.id, place()).on === "leap") lands += 0.01;
      expect(Math.abs(angleDelta(guestAt({ ...party, now: lands - 0.05 }, spot.who.id, place()).yaw, spot.yaw)), spot.who.id).toBeLessThan(0.15);
    }
  });
});
