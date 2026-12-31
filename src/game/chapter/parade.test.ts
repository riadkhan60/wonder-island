import { describe, expect, it } from "vitest";
import { ace, besideIsland, fly, idle, slow, wild, type SeaChild } from "@/test/bigRescue";
import { TAU, angleDelta } from "@/game/core/math";
import { GUEST_WORLDS, type GuestWorld } from "./cast";
import { PARADE, Parade, type CloudPlace } from "./parade";
import { RESCUE, newSea, tickSea, type SeaState } from "./rescue";
import { BOAT, HOME_ISLET, ISLETS, LID, boatPlace, inTheAir, isletOf } from "./sea";

const flat = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
const following = (sea: SeaState, now = sea.now, long = 0): GuestWorld[] => GUEST_WORLDS.filter((world) => sea.islands[world].stage === "following" && now - sea.islands[world].since >= long);

/** Flies with the parade behind her, and looks at it at every moment. */
function lead(child: SeaChild, from: SeaState, minutes: number, look: (sea: SeaState, parade: Parade, was: Record<string, CloudPlace>, dt: number) => void = () => {}, fps = 30) {
  const parade = new Parade(from);
  let was = structuredClone(parade.clouds) as Record<string, CloudPlace>;
  const { sea } = fly(child, {
    from,
    fps,
    most: minutes,
    look: (s) => {
      parade.go(s, 1 / fps);
      look(s, parade, was, 1 / fps);
      was = structuredClone(parade.clouds) as Record<string, CloudPlace>;
    },
  });
  return { sea, parade };
}
/** Straight on over the open sea, with a hand on the wheel all the time. */
const straight: SeaChild = ({ now, plane }) => ({ steer: plane.yaw * 2 + (Math.floor(now * 4) % 2 === 0 ? 0.1 : -0.1), throttle: 0, brake: 0 });
/** With the first so many of them at the outer islands, over open water. */
const atTheRim = (n: number): SeaState => ({ ...newSea(GUEST_WORLDS.slice(0, n), 0), plane: inTheAir({ x: 284, y: 14, z: -118, yaw: 0 }) });

describe("the clouds", () => {
  it("lie on their islands till they are woken, with their faces to whoever comes", () => {
    const { parade, sea } = lead(ace, newSea([], 0), 0.12);
    for (const { world, x, z } of ISLETS) expect(parade.clouds[world]).toMatchObject({ x, z, boat: 0 });
    const { clouds } = parade;
    const forest = isletOf("forest");
    expect(Math.abs(angleDelta(clouds.forest.yaw, Math.atan2(sea.plane.x - forest.x, sea.plane.z - forest.z)))).toBeLessThan(0.7);
  });

  it("turn slowly to him while he flies about, and no more when he is there", () => {
    const sea = newSea([], 0);
    const parade = new Parade(sea);
    const { x, z } = isletOf("forest");
    const about = { ...sea, plane: inTheAir({ x: x + 90, y: 14, z: z + 20, yaw: 0 }) };
    const before = parade.clouds.forest.yaw;
    parade.go(about, 0.1);
    expect(Math.abs(angleDelta(before, parade.clouds.forest.yaw))).toBeLessThan(0.1);
    for (let i = 0; i < 60; i++) parade.go(about, 0.1);
    expect(parade.clouds.forest.yaw).toBeCloseTo(Math.atan2(90, 20), 3);
    const there = { ...sea, met: ["forest" as const], plane: inTheAir({ x: x - 50, y: 14, z, yaw: 0 }) };
    for (let i = 0; i < 60; i++) parade.go(there, 0.1);
    expect(parade.clouds.forest.yaw).toBeCloseTo(Math.atan2(90, 20), 3);
  });

  it("look at him as they open their eyes, wherever he has come to by then", () => {
    let looked = 0;
    lead(ace, besideIsland("beach"), 0.9, (sea, { clouds }) => {
      if (sea.islands.beach.stage !== "waking" || sea.islands.beach.up !== null) return;
      looked++;
      expect(Math.abs(angleDelta(clouds.beach.yaw, Math.atan2(sea.plane.x - clouds.beach.x, sea.plane.z - clouds.beach.z)))).toBeLessThan(0.05);
    });
    expect(looked).toBeGreaterThan(30);
  });

  it("get up from their islands and lie down beside them, at the height of a jump from the shore", () => {
    let highest = 0;
    let boat = 0;
    const { parade } = lead(ace, besideIsland("beach"), 0.9, (sea, { clouds }, was) => {
      const island = sea.islands.beach;
      const { beach } = clouds;
      if (island.stage === "waking" && island.up !== null) {
        highest = Math.max(highest, beach.y);
        expect(beach.boat).toBeGreaterThanOrEqual(was.beach.boat);
        // It turns as gently as a cloud.
        expect(Math.abs(angleDelta(was.beach.yaw, beach.yaw)) * 30).toBeLessThan(1.3);
      }
      // All of it in one go, with no jump anywhere.
      if (island.stage === "waking" || island.stage === "boarding") expect(Math.hypot(flat(beach, was.beach), beach.y - was.beach.y) * 30).toBeLessThan(32);
      if (island.stage === "boarding" && sea.now - island.since > 0.3) {
        boat++;
        const place = boatPlace(isletOf("beach"));
        expect(flat(beach, place)).toBeLessThan(0.6);
        expect(Math.abs(beach.y - BOAT.deck)).toBeLessThan(0.8);
        expect(beach.boat).toBe(1);
      }
    });
    expect(highest).toBeGreaterThan(LID.top);
    expect(boat).toBeGreaterThan(30);
    expect(parade.clouds.beach.boat).toBe(1);
  });

  it("follow her on both sides of her way, with room between them, the newest nearest to her", () => {
    const { sea, parade } = lead(straight, atTheRim(12), 0.26);
    const heading = { x: Math.sin(sea.plane.yaw), z: Math.cos(sea.plane.yaw) };
    const places = following(sea).map((world) => {
      const [dx, dz] = [parade.clouds[world].x - sea.plane.x, parade.clouds[world].z - sea.plane.z];
      return { world, behind: -(dx * heading.x + dz * heading.z), aside: dx * -heading.z + dz * heading.x, yaw: parade.clouds[world].yaw };
    });
    places.sort((a, b) => a.behind - b.behind);
    places.forEach((place, i) => {
      expect(Math.abs(Math.abs(place.aside) - PARADE.aside), place.world).toBeLessThan(3);
      expect(Math.abs(place.behind - PARADE.first - PARADE.row * Math.floor(i / 2)), place.world).toBeLessThan(6);
      expect(Math.abs(angleDelta(place.yaw, sea.plane.yaw)), place.world).toBeLessThan(0.3);
    });
    expect(places.filter((place) => place.aside > 0)).toHaveLength(6);
  });

  for (const [who, child, minutes] of [
    ["a sure one", ace, 13],
    ["one who does whatever comes to mind", wild(5), 6],
    ["nobody", idle, 6],
    ["one who is half a second late", slow(), 8],
  ] as [string, SeaChild, number][])
    it(`are never in each other, in an island or in her way, and never jump: ${who} flies`, () => {
      let near = Infinity;
      let hers = Infinity;
      let land = Infinity;
      let fast = 0;
      let turned = 0;
      let low = Infinity;
      let cut = false;
      lead(child, newSea([], 0), minutes, (sea, { clouds }, was, dt) => {
        const free = GUEST_WORLDS.filter((world) => sea.islands[world].stage === "following" || sea.islands[world].stage === "joining");
        // The picture goes over to another place as soon as everybody is together.
        const over = sea.show?.kind === "joining" && !cut;
        cut = sea.show?.kind === "joining";
        free.forEach((world, i) => {
          const cloud = clouds[world];
          low = Math.min(low, cloud.y);
          for (const other of free.slice(i + 1)) near = Math.min(near, flat(cloud, clouds[other]));
          if (Math.abs(cloud.y + 2 - sea.plane.y) < 5) hers = Math.min(hers, flat(cloud, sea.plane));
          for (const islet of ISLETS) land = Math.min(land, flat(cloud, islet));
          if (over) return;
          fast = Math.max(fast, flat(cloud, was[world]) / dt);
          turned = Math.max(turned, Math.abs(angleDelta(was[world].yaw, cloud.yaw)) / dt);
        });
      });
      const seen = { near, hers, land, fast, turned, low };
      expect(near, JSON.stringify(seen)).toBeGreaterThan(PARADE.apart * 0.8);
      expect(hers, JSON.stringify(seen)).toBeGreaterThan(PARADE.hers * 0.8);
      expect(land, JSON.stringify(seen)).toBeGreaterThan(25);
      expect(fast, JSON.stringify(seen)).toBeLessThan(PARADE.fastest * 1.35);
      expect(turned, JSON.stringify(seen)).toBeLessThan(2.6);
      expect(low, JSON.stringify(seen)).toBeGreaterThan(1.5);
    });

  it("wait and watch from round about while he is busy with an island, low over the water", () => {
    const from = besideIsland("harbour", GUEST_WORLDS.slice(0, 13));
    const { harbour } = from.islands;
    // He cannot get on here, so that they have the time to settle.
    const busy = { ...from, islands: { ...from.islands, harbour } };
    const round: SeaChild = () => ({ steer: 1, throttle: 0, brake: 0 });
    let seen = 0;
    lead(
      round,
      busy,
      0.6,
      (sea, { clouds }) => {
        if (sea.now < 16 || sea.islands.harbour.stage !== "asleep") return;
        seen++;
        const islet = isletOf("harbour");
        for (const world of following(sea)) {
          const cloud = clouds[world];
          expect(Math.abs(flat(cloud, islet) - PARADE.watch), world).toBeLessThan(7);
          expect(cloud.y, world).toBeLessThan(4);
          expect(Math.abs(angleDelta(cloud.yaw, Math.atan2(islet.x - cloud.x, islet.z - cloud.z))), world).toBeLessThan(0.35);
        }
      },
      30,
    );
    expect(seen).toBeGreaterThan(20);
  });

  it("comes up beside her with everybody aboard, for the little ones to hop across", () => {
    let seen = 0;
    lead(ace, besideIsland("jungle", GUEST_WORLDS.slice(0, 6)), 1.4, (sea, { clouds }) => {
      const { show } = sea;
      if (show?.kind !== "joining") return;
      const cloud = clouds[show.world];
      const since = sea.now - show.since;
      // She is between it and the island.
      expect(flat(cloud, isletOf(show.world))).toBeGreaterThan(flat(sea.plane, isletOf(show.world)) + 8);
      expect(flat(cloud, sea.plane)).toBeLessThan(26);
      expect(flat(cloud, sea.plane)).toBeGreaterThan(PARADE.beside - 0.1);
      expect(cloud.boat).toBe(1);
      const heading = { x: Math.sin(sea.plane.yaw), z: Math.cos(sea.plane.yaw) };
      for (const world of following(sea)) {
        expect(flat(clouds[world], cloud), world).toBeGreaterThan(PARADE.apart * 0.8);
        // The others are all behind her from the first moment on, and stay there, however near she comes to the next island.
        expect((clouds[world].x - sea.plane.x) * heading.x + (clouds[world].z - sea.plane.z) * heading.z, world).toBeLessThan(-6);
      }
      if (since < RESCUE.across) return;
      seen++;
      expect(flat(cloud, sea.plane)).toBeCloseTo(PARADE.beside, 5);
      expect(cloud.yaw).toBe(sea.plane.yaw);
      expect(sea.plane.y - cloud.y).toBeCloseTo(PARADE.under, 5);
    });
    expect(seen).toBeGreaterThan(60);
  });

  it("make one big ring round the great cloud, all facing it", () => {
    const from = { ...newSea(GUEST_WORLDS, 0), plane: inTheAir({ x: 0, y: 14, z: -160, yaw: 0 }) };
    const { sea, parade } = lead(idle, from, 2);
    expect(sea.phase).toBe("done");
    const places = GUEST_WORLDS.map((world) => parade.clouds[world]);
    const bearings = places.map((place) => (Math.atan2(place.x, place.z) + TAU) % TAU).sort((a, b) => a - b);
    for (const place of places) {
      expect(Math.abs(flat(place, HOME_ISLET) - PARADE.ring)).toBeLessThan(5);
      expect(Math.abs(angleDelta(place.yaw, Math.atan2(-place.x, -place.z)))).toBeLessThan(0.35);
    }
    bearings.forEach((bearing, i) => {
      const gap = i === 0 ? bearing + TAU - bearings[17] : bearing - bearings[i - 1];
      expect(Math.abs(gap - TAU / 18)).toBeLessThan(0.14);
    });
  });

  it("come round it a third at a time for whoever shouts Hooray as soon as it is heard: more at every one", () => {
    for (const from of [{ ...newSea(GUEST_WORLDS, 0), plane: inTheAir({ x: 0, y: 20, z: -130, yaw: 0 }) }, besideIsland("city", GUEST_WORLDS.filter((world) => world !== "city"))]) {
      const there: number[] = [];
      lead((s) => (s.phase === "round" ? { steer: 0, throttle: 0, brake: 0, hop: Math.floor(s.now * 6) % 2 === 0 } : ace(s)), from, 3, (s, { clouds }) => {
        if (s.cheers.length > there.length) there.push(GUEST_WORLDS.filter((world) => flat(clouds[world], HOME_ISLET) < 1.25 * PARADE.ring).length);
      });
      expect(there).toHaveLength(RESCUE.great.cheers);
      const [first, second, third] = there;
      expect(first).toBeGreaterThanOrEqual(3);
      expect(second).toBeGreaterThanOrEqual(first + 4);
      expect(third).toBeGreaterThanOrEqual(GUEST_WORLDS.length - 2);
    }
  });

  it("make way for her as she comes in between them to the great cloud, which looks straight at her", () => {
    let near = Infinity;
    let opened = 0;
    let fastest = 0;
    lead(idle, newSea(GUEST_WORLDS, 0), 1.5, (sea, { clouds, great }, was) => {
      if (sea.phase !== "opening") return;
      opened++;
      expect(Math.abs(angleDelta(great, 0))).toBeLessThan(1e-6);
      for (const world of GUEST_WORLDS) {
        near = Math.min(near, flat(clouds[world], sea.plane));
        fastest = Math.max(fastest, flat(clouds[world], was[world]) * 30);
      }
    });
    expect(opened).toBeGreaterThan(100);
    // Half a cloud, a wing, and a little air.
    expect(near).toBeGreaterThan(BOAT.radius + 2);
    expect(fastest).toBeLessThan(PARADE.fastest + 1);
  });

  it("have the great cloud among them turn its sleepy face to him, all the way round", () => {
    const from = newSea(GUEST_WORLDS, 0);
    let since = Infinity;
    let round = 0;
    lead(idle, from, 1.5, (sea, parade, _, dt) => {
      if (sea.phase !== "round") return;
      since = Math.min(since, sea.now);
      if (sea.now - since < 6) return;
      round += dt;
      const { plane } = sea;
      expect(Math.abs(angleDelta(parade.great, Math.atan2(plane.x, plane.z)))).toBeLessThan(0.1);
    });
    expect(round).toBeGreaterThan(5);
    // Gently, too, and not at all while she is right above it.
    const parade = new Parade(from);
    const before = parade.great;
    parade.go({ ...from, plane: inTheAir({ x: 60, y: 14, z: -20, yaw: 0 }) }, 0.1);
    expect(Math.abs(angleDelta(before, parade.great))).toBeLessThan(0.08);
    const there = parade.great;
    parade.go({ ...from, plane: inTheAir({ x: -3, y: 24, z: 4, yaw: 0 }) }, 0.1);
    expect(parade.great).toBe(there);
  });

  it("fly the same way at any number of pictures a second", () => {
    const [slowly, usually, quickly] = [12, 30, 144].map((fps) => lead(straight, atTheRim(12), 0.26, () => {}, fps).parade.clouds);
    for (const world of GUEST_WORLDS.slice(0, 12)) {
      expect(flat(usually[world], quickly[world]), world).toBeLessThan(1.5);
      expect(flat(slowly[world], quickly[world]), world).toBeLessThan(2.5);
    }
  });

  it("make room for each other on a slow machine as well", () => {
    let near = Infinity;
    lead(
      wild(5),
      newSea(GUEST_WORLDS.slice(0, 9), 0),
      3,
      (sea, { clouds }) => {
        const free = following(sea, sea.now, 3);
        free.forEach((world, i) => {
          for (const other of free.slice(i + 1)) near = Math.min(near, flat(clouds[world], clouds[other]));
        });
      },
      12,
    );
    expect(near).toBeGreaterThan(12.5);
  });

  it("are where they belong at once when he comes out over the sea another day", () => {
    const sea = newSea(GUEST_WORLDS.slice(0, 9), 100);
    const { clouds } = new Parade(sea);
    for (const world of GUEST_WORLDS.slice(0, 9)) {
      expect(flat(clouds[world], sea.plane), world).toBeLessThan(90);
      expect(clouds[world].boat, world).toBe(1);
      for (const other of GUEST_WORLDS.slice(0, 9)) if (other !== world) expect(flat(clouds[world], clouds[other])).toBeGreaterThan(PARADE.apart * 0.8);
    }
    expect(clouds.peaks).toMatchObject({ x: isletOf("peaks").x, z: isletOf("peaks").z, boat: 0 });
    expect(tickSea(sea, 100.1, null).events).toEqual([]);
  });
});
