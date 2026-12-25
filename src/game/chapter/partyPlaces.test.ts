import { describe, expect, it } from "vitest";
import { CAMERA, PLAYER } from "@/game/config/player";
import { angleDelta, distanceToSegment2D } from "@/game/core/math";
import { solids } from "@/game/world/clearance";
import type { Point2 } from "@/game/world/types";
import { getWorld } from "@/game/world/worlds";
import { walkableFromStart } from "@/test/places";
import { SCREENS, seen } from "@/test/screen";
import { EVERYBODY, EXTRAS, GUEST_WORLDS, HOSTS, type GuestWorld } from "./cast";
import { BUTTERCUP_PLACE, CAKE, FAMILY_PLACES, GUESTS, LANTERN_POLES, PARTY_START, PARTY_WORLD, POLE, QUINNS_CAMERA, WAY_LAMPS } from "./partyPlaces";
import { GREAT_CLOUD, GREAT_STEPS, STAR, onTheSteps, photoShot } from "./photo";
import { sizeOf } from "./sizes";

const flat = (a: Point2, b: Point2) => Math.hypot(a.x - b.x, a.z - b.z);
const standing = GUESTS.filter((guest) => !guest.flies);
/** How far somebody reaches, on the ground. */
const reach = (who: (typeof GUESTS)[number]["who"]) => Math.max(sizeOf(who).wide, sizeOf(who).long * 0.75);
const gliders = HOSTS.filter((one) => one.kind === "little");
/** What else stands about there: the airfield's friends, the plane, the cake and the camera. */
const things: (Point2 & { what: string; round: number })[] = [
  ...PARTY_WORLD.npcs.map((npc) => ({ what: npc.id, x: npc.x, z: npc.z, round: 1 })),
  { what: "Buttercup", ...BUTTERCUP_PLACE, round: 2.6 },
  { what: "the cake", ...CAKE, round: CAKE.radius },
  { what: "the camera", ...QUINNS_CAMERA, round: 0.5 },
  ...LANTERN_POLES.flat().map((pole, i) => ({ what: `pole ${i}`, ...pole, round: POLE.radius })),
];

describe("the families at the party", () => {
  it("have a place each, and everybody of a family is there", () => {
    expect(Object.keys(FAMILY_PLACES).sort()).toEqual([...GUEST_WORLDS].sort());
    expect(GUESTS.map((guest) => guest.who.id).sort()).toEqual([...EVERYBODY, ...EXTRAS, ...gliders].map((one) => one.id).sort());
    for (const { who, x, z } of GUESTS) {
      if (who.world !== "airfield") expect(flat({ x, z }, FAMILY_PLACES[who.world as GuestWorld]), who.id).toBeLessThan(6);
    }
  });

  it("stand round the party in the order in which Milo has met them, beginning by where he comes in", () => {
    const middle = { x: 0, z: 4 };
    // Clockwise, seen from above, from the south.
    const turns = GUEST_WORLDS.map((world) => (Math.atan2(-(FAMILY_PLACES[world].x - middle.x), FAMILY_PLACES[world].z - middle.z) + 2 * Math.PI) % (2 * Math.PI));
    // Two that stand one behind the other from there are as good as beside each other.
    for (let i = 1; i < turns.length; i++) expect(turns[i], `${GUEST_WORLDS[i]} after ${GUEST_WORLDS[i - 1]}`).toBeGreaterThan(turns[i - 1] - 0.35);
    expect(turns[0]).toBeLessThan(1);
    expect(turns[17]).toBeGreaterThan(5.2);
    for (const world of GUEST_WORLDS) expect(flat(FAMILY_PLACES[world], middle), world).toBeLessThan(48);
  });

  it("look to the middle, where Milo comes from, the little ones in front", () => {
    for (const world of GUEST_WORLDS) {
      const place = FAMILY_PLACES[world];
      const inwards = Math.atan2(-place.x, 4 - place.z);
      expect(Math.abs(angleDelta(place.yaw, inwards)), world).toBeLessThan(1.1);
      const family = standing.filter((guest) => guest.who.world === world);
      const ahead = (guest: (typeof family)[number]) => (guest.x - place.x) * Math.sin(place.yaw) + (guest.z - place.z) * Math.cos(place.yaw);
      const little = family.filter((guest) => guest.who.kind === "little").map(ahead);
      for (const guest of family) if (guest.who.kind === "friend") expect(ahead(guest), guest.who.id).toBeLessThan(Math.min(...little));
    }
  });

  it("stand on level ground, out of every wall and of the great cloud", () => {
    const { groundHeight } = getWorld("airfield");
    const walls = solids("airfield");
    for (const { who, x, y, z } of standing) {
      expect(y, who.id).toBeCloseTo(groundHeight(x, z), 2);
      expect(Math.abs(y - groundHeight(0, 0)), who.id).toBeLessThan(0.12);
      for (const wall of walls) expect(flat(wall, { x, z }) - wall.reach - reach(who), `${who.id} at ${wall.x}, ${wall.z}`).toBeGreaterThan(0.4);
      const beside = Math.max(Math.abs(x) - GREAT_CLOUD.half, GREAT_CLOUD.back - z, z - GREAT_STEPS[0].front);
      expect(beside - reach(who), who.id).toBeGreaterThan(1.2);
    }
  });

  it("leave Milo room between them, and the way open from where he comes in to the golden star", () => {
    standing.forEach((a, i) =>
      standing.slice(i + 1).forEach((b) => {
        const room = flat(a, b) - reach(a.who) - reach(b.who);
        if (a.who.world !== b.who.world) expect(room, `${a.who.id} and ${b.who.id}`).toBeGreaterThan(2 * PLAYER.radius + 0.2);
        // A family stands as it sat on its cloud (see seats); the gliders beside each other.
        else if (a.who.world === "airfield") expect(flat(a, b), `${a.who.id} and ${b.who.id}`).toBeGreaterThan(sizeOf(a.who).wide + sizeOf(b.who).wide);
      }),
    );
    for (const { who, x, z } of standing) {
      expect(distanceToSegment2D(x, z, PARTY_START.x, PARTY_START.z + 6, STAR.x, STAR.z) - reach(who), who.id).toBeGreaterThan(3.6);
      for (const thing of things) expect(flat(thing, { x, z }) - thing.round - reach(who), `${who.id} and ${thing.what}`).toBeGreaterThan(who.world === "airfield" ? 0.1 : 0.8);
    }
  });

  it("can all be walked up to", () => {
    const reached = walkableFromStart(PARTY_WORLD);
    for (const { who, x, z } of standing) {
      const near = Array.from({ length: 16 }, (_, i) => ({ x: x + 1.5 * Math.cos((i * Math.PI) / 8), z: z + 1.5 * Math.sin((i * Math.PI) / 8) }));
      expect(near.some(reached), who.id).toBe(true);
    }
  });

  it("the dragonflies hover over their family, within a child's sight", () => {
    const flying = GUESTS.filter((guest) => guest.flies);
    expect(flying.map((guest) => guest.who.name).sort()).toEqual(["Glint", "Shimmer", "Sunbeam", "Twizzle"]);
    for (const { who, x, y, z } of flying) {
      for (const other of standing) {
        if (flat(other, { x, z }) < reach(who) + reach(other.who)) expect(y - sizeOf(who).tall / 2, who.id).toBeGreaterThan(other.y + sizeOf(other.who).tall + 0.15);
      }
      expect(y - PARTY_START.y, who.id).toBeLessThan(5);
    }
    flying.forEach((a, i) => flying.slice(i + 1).forEach((b) => expect(Math.max(flat(a, b) - 3, Math.abs(a.y - b.y) - 0.8), `${a.who.id} and ${b.who.id}`).toBeGreaterThan(0)));
  });
});

describe("the airfield on the evening of the party", () => {
  it("is the airfield, with its friends round the apron", () => {
    const usual = getWorld("airfield");
    expect(PARTY_WORLD.id).toBe("airfield");
    expect(PARTY_WORLD.npcs.map((npc) => [npc.id, npc.name, npc.species])).toEqual(usual.npcs.map((npc) => [npc.id, npc.name, npc.species]));
    for (const npc of PARTY_WORLD.npcs) {
      expect(npc.y).toBeCloseTo(usual.groundHeight(npc.x, npc.z), 5);
      expect(flat(npc, { x: 0, z: 13 }), npc.id).toBeLessThan(16);
      // They look to Milo as he comes in.
      expect(Math.abs(angleDelta(npc.yaw, Math.atan2(PARTY_START.x - npc.x, PARTY_START.z - npc.z))), npc.id).toBeLessThan(0.9);
    }
    for (const [i, a] of things.entries()) for (const b of things.slice(i + 1)) expect(flat(a, b) - a.round - b.round, `${a.what} and ${b.what}`).toBeGreaterThan([a.what, b.what].includes("the camera") ? 0 : 1.2);
    // The other days there are as they were.
    expect(usual.npc("quinn").x).toBe(-26.4);
    expect(usual.supportHeight(0, -12)).toBeCloseTo(usual.groundHeight(0, -12), 5);
  });

  it("has nothing to be found or done that would call him away", () => {
    expect(PARTY_WORLD.stars).toHaveLength(0);
    expect(PARTY_WORLD.hunt).toBeUndefined();
    expect(PARTY_WORLD.job.spots).toHaveLength(0);
    expect(PARTY_WORLD.mission.littleOnes).toHaveLength(0);
    expect(PARTY_WORLD.drive).toBeUndefined();
  });

  it("has the great cloud's steps to stand on", () => {
    for (const { front, back, top } of GREAT_STEPS) expect(PARTY_WORLD.supportHeight(3, (front + back) / 2)).toBe(top);
    expect(PARTY_WORLD.supportHeight(STAR.x, STAR.z)).toBeCloseTo(PARTY_START.y, 5);
    // And whatever lies on the ground on other days, as the grille over the Big Fan.
    expect(PARTY_WORLD.supportHeight(-40, -23)).toBe(getWorld("airfield").supportHeight(-40, -23));
    expect(PARTY_WORLD.supportHeight(-40, -23)).toBeGreaterThan(PARTY_WORLD.groundHeight(-40, -23) + 0.1);
    expect(onTheSteps(-40, -23)).toBe(-Infinity);
  });

  it("has lanterns down both sides of the way, over his head, and none of them in the photograph on any screen", () => {
    expect(LANTERN_POLES).toHaveLength(2);
    const walls = solids("airfield");
    for (const [i, side] of LANTERN_POLES.entries()) {
      expect(side.length).toBeGreaterThan(2);
      for (const [k, pole] of side.entries()) {
        // The one side is the other in a mirror.
        expect(pole).toEqual({ x: -LANTERN_POLES[1 - i][k].x, z: LANTERN_POLES[1 - i][k].z });
        for (const wall of walls) expect(flat(wall, pole) - wall.reach).toBeGreaterThan(1.2);
        if (k === 0) continue;
        const before = side[k - 1];
        expect(flat(pole, before)).toBeGreaterThan(6);
        expect(flat(pole, before)).toBeLessThan(10);
        for (const t of [0, 0.25, 0.5, 0.75, 1]) {
          for (const up of [2.5, POLE.high + 0.4]) {
            const point = { x: before.x + (pole.x - before.x) * t, y: PARTY_START.y + up, z: before.z + (pole.z - before.z) * t };
            for (const [wide, high] of SCREENS) {
              const { x, y, far } = seen(point, photoShot(wide / high), wide / high);
              expect(far < 0 || Math.max(Math.abs(x), Math.abs(y)) > 1.04, `${JSON.stringify(point)} at ${wide}x${high}`).toBe(true);
            }
          }
        }
      }
    }
    expect(POLE.high).toBeGreaterThan(4);
  });

  it("has little lamps beside the way that lead from him to the golden star", () => {
    for (const { x, z } of WAY_LAMPS) {
      expect(Math.abs(x)).toBeGreaterThan(3.6);
      expect(Math.abs(x)).toBeLessThan(6);
      expect(z).toBeLessThan(PARTY_START.z);
      expect(z).toBeGreaterThan(STAR.z + 2);
      expect(WAY_LAMPS).toContainEqual({ x: -x, z });
      for (const thing of things) expect(flat(thing, { x, z }) - thing.round, thing.what).toBeGreaterThan(1);
      for (const { who, ...at } of standing) expect(flat(at, { x, z }) - reach(who), who.id).toBeGreaterThan(1);
    }
    expect(WAY_LAMPS.length).toBeGreaterThan(8);
  });

  it("begins south of it all, with Quinn beside the way to the star", () => {
    expect(PARTY_WORLD.spawn).toMatchObject({ x: PARTY_START.x, z: PARTY_START.z, yaw: PARTY_START.yaw });
    expect(Math.cos(PARTY_START.yaw)).toBeCloseTo(-1, 5);
    const quinn = PARTY_WORLD.npc("quinn");
    const off = distanceToSegment2D(quinn.x, quinn.z, PARTY_START.x, PARTY_START.z, STAR.x, STAR.z);
    // Whoever runs straight to the cloud comes by near enough to talk to her, and does not run into her.
    expect(off).toBeLessThan(PLAYER.interactRadius - 0.6);
    expect(off).toBeGreaterThan(1.6);
    expect(flat(quinn, QUINNS_CAMERA)).toBeLessThan(2.4);
    expect(distanceToSegment2D(QUINNS_CAMERA.x, QUINNS_CAMERA.z, PARTY_START.x, PARTY_START.z, STAR.x, STAR.z)).toBeGreaterThan(1.1);
  });

  it("has the great cloud smile over his head as he sets out, and is still seen from over the heads of those round him", () => {
    const pitch = PARTY_WORLD.cameraPitch ?? CAMERA.pitch;
    for (const [wide, high] of SCREENS) {
      const aspect = wide / high;
      const far = aspect < 1 ? CAMERA.portraitDistance : CAMERA.distance;
      const [lookX, lookY, lookZ] = [PARTY_START.x, PARTY_START.y + CAMERA.targetHeight, PARTY_START.z];
      const shot = { x: lookX, y: lookY + far * Math.sin(pitch), z: lookZ + far * Math.cos(pitch), lookX, lookY, lookZ };
      expect(seen({ x: 0, y: GREAT_CLOUD.top - 1, z: GREAT_CLOUD.back + 3 }, shot, aspect).y, `${wide}x${high}`).toBeLessThan(0.98);
      expect(shot.y - PARTY_START.y).toBeGreaterThan(3.5);
    }
    // As far as he could tilt it himself.
    expect(pitch).toBeGreaterThan(CAMERA.minPitch);
  });
});
