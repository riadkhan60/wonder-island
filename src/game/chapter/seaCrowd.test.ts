/** Everybody on the sea: under their cloud, on the shore, on the way up, on their seats, on a puff or in a cup; and nobody ever jumps from one place to another. */
import { beforeAll, describe, expect, it } from "vitest";
import { angleDelta } from "@/game/core/math";
import type { Point3 } from "@/game/world/types";
import { ace, besideIsland, fly } from "@/test/bigRescue";
import { adriftAt, littleOnesOf } from "./adrift";
import { EVERYBODY, EXTRAS, GUEST_WORLDS, passengersOf, type GuestWorld } from "./cast";
import { Parade } from "./parade";
import { RESCUE, newSea, type SeaEvent, type SeaState } from "./rescue";
import { LANDMARKS, isletHeight, isletOf, isletShore, wayTo } from "./sea";
import { SeaCrowd, shorePlaces, type CupPlace, type SeaFigure } from "./seaCrowd";
import { onCloud, seatsOn } from "./seats";
import { sizeOf } from "./sizes";

const flat = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
const apart = (a: Point3, b: Point3) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
/** Five cups on her wings, near enough to where they are. */
const cupsOf =
  ({ plane }: SeaState): CupPlace =>
  (cup, out) => {
    const aside = [0.7, -0.7, 1.4, -1.4, 0][cup];
    out.x = plane.x + Math.cos(plane.yaw) * aside;
    out.y = plane.y + 0.9;
    out.z = plane.z - Math.sin(plane.yaw) * aside;
    out.yaw = plane.yaw;
    return out;
  };

interface Picture {
  sea: SeaState;
  was: SeaState;
  events: readonly SeaEvent[];
  crowd: SeaCrowd;
  parade: Parade;
}
/** Flies on with everybody and their clouds, picture by picture. */
function watch(from: SeaState, look: (picture: Picture) => void, { most = 2, done, fps = 30 }: { most?: number; done?: (sea: SeaState) => boolean; fps?: number } = {}) {
  const parade = new Parade(from);
  const crowd = new SeaCrowd();
  crowd.go(from, parade.clouds, cupsOf(from), 0);
  return fly(ace, {
    from,
    fps,
    most,
    done,
    look: (sea, events, was) => {
      parade.go(sea, 1 / fps);
      crowd.go(sea, parade.clouds, cupsOf(sea), 1 / fps);
      look({ sea, was, events, crowd, parade });
    },
  });
}
const others = (world: GuestWorld) => GUEST_WORLDS.filter((one) => one !== world);

describe("where they stand and wait for their cloud", () => {
  it("is on their own island, on dry land by the shore where it will lie, beside each other and clear of what stands there", () => {
    const faults: string[] = [];
    for (const world of GUEST_WORLDS) {
      const islet = isletOf(world);
      const places = shorePlaces(world);
      const lambs = EXTRAS.filter((one) => one.world === world).length;
      expect(places, world).toHaveLength(passengersOf(world).length - littleOnesOf(world).length + lambs);
      const mark = LANDMARKS[world];
      for (const [i, { who, x, y, z, flies }] of places.entries()) {
        const { wide, long } = sizeOf(who);
        const [dx, dz] = [x - islet.x, z - islet.z];
        if (flies) {
          expect(y - isletHeight(islet, dx, dz)).toBeGreaterThan(1.5);
          continue;
        }
        if (Math.abs(y - isletHeight(islet, dx, dz)) > 1e-6 || y < 0.35) faults.push(`${who.id} stands at ${y.toFixed(2)}`);
        if (isletShore(islet, Math.atan2(dz, dx)) - Math.hypot(dx, dz) < Math.max(wide, long)) faults.push(`${who.id} has their feet in the water`);
        if (Math.hypot(dx - mark.x, dz - mark.z) < mark.radius + long) faults.push(`${who.id} stands in ${mark.says}`);
        // On the side where the cloud will be.
        if (Math.abs(angleDelta(wayTo(islet, isletOf("airfield")).yaw, wayTo(islet, { x, z }).yaw)) > 1.3) faults.push(`${who.id} stands far round the island`);
        for (const other of places.slice(i + 1)) if (!other.flies && flat(other, { x, z }) < wide + sizeOf(other.who).wide) faults.push(`${who.id} stands in ${other.who.id}`);
      }
    }
    expect(faults).toEqual([]);
  });
});

describe("everybody on the sea", () => {
  it("is there once, and is not to be seen as long as their cloud sleeps on them", () => {
    const crowd = new SeaCrowd();
    const sea = newSea([], 0);
    crowd.go(sea, new Parade(sea).clouds, cupsOf(sea), 0);
    expect(crowd.figures.map((figure) => figure.who).sort()).toEqual([...EVERYBODY, ...EXTRAS].map((one) => one.id).sort());
    expect(crowd.figures.filter((figure) => figure.on !== "hidden")).toEqual([]);
    for (const world of GUEST_WORLDS) expect(crowd.of(world).every((figure) => figure.world === world)).toBe(true);
    expect(GUEST_WORLDS.flatMap((world) => crowd.of(world))).toEqual(crowd.figures);
  });

  it("sits on their clouds from the start if they were brought home another day", () => {
    const sea = newSea(["snow", "peaks"], 0);
    const parade = new Parade(sea);
    const crowd = new SeaCrowd();
    crowd.go(sea, parade.clouds, cupsOf(sea), 0);
    for (const world of ["snow", "peaks"] as const) {
      for (const seat of seatsOn(world)) {
        const figure = crowd.of(world).find((one) => one.who === seat.who.id)!;
        expect(figure.on).toBe("cloud");
        expect(apart(figure, onCloud(parade.clouds[world], seat, { x: 0, y: 0, z: 0, yaw: 0 }))).toBeLessThan(1e-6);
        expect(figure.size).toBe(1);
        expect(figure.puff).toBe(0);
      }
    }
    expect(crowd.of("forest").every((figure) => figure.on === "hidden")).toBe(true);
  });

  describe("on an island, from its sleep until its cloud flies along", () => {
    /** What was seen of everybody, picture by picture. */
    const seen = new Map<string, { at: number; stage: string; figure: SeaFigure; sea: SeaState; seat: { x: number; y: number; z: number; yaw: number } }[]>();
    /** When the rules said that somebody hops aboard, and across. */
    const said = new Map<string, number>();
    let up = 0;
    let joined = 0;
    const WORLD = "peaks";
    beforeAll(() => {
      watch(
        besideIsland(WORLD),
        ({ sea, crowd, events, parade }) => {
          for (const figure of crowd.of(WORLD)) {
            if (!seen.has(figure.who)) seen.set(figure.who, []);
            const seat = onCloud(parade.clouds[WORLD], seatsOn(WORLD).find((one) => one.who.id === figure.who)!, { x: 0, y: 0, z: 0, yaw: 0 });
            seen.get(figure.who)!.push({ at: sea.now, stage: sea.islands[WORLD].stage, figure: { ...figure }, sea, seat });
          }
          for (const event of events) if (event.type === "aboard" || event.type === "across") said.set(event.who, sea.now);
          up ||= sea.islands[WORLD].up ?? 0;
          if (sea.islands[WORLD].stage === "joining") joined ||= sea.now;
          expect(others(WORLD).every((world) => crowd.of(world).every((figure) => figure.on === "hidden"))).toBe(true);
        },
        { done: (sea) => sea.islands[WORLD].stage === "following" && sea.now - sea.islands[WORLD].since > 1 },
      );
    }, 30_000);
    const friends = () => passengersOf(WORLD).filter((one) => one.kind !== "little");

    it("they stand on the shore as it gets up, and are glad, and look at him", () => {
      for (const { who, x, z } of shorePlaces(WORLD)) {
        const first = seen.get(who.id)!.find(({ figure }) => figure.on !== "hidden")!;
        expect(first.at - up, who.id).toBeLessThan(0.05);
        expect(first.figure.on).toBe("shore");
        expect(flat(first.figure, { x, z })).toBeLessThan(1e-6);
        const waiting = seen.get(who.id)!.filter(({ figure }) => figure.on === "shore");
        expect(Math.max(...waiting.map(({ figure }) => figure.hop)), who.id).toBeGreaterThan(0.2);
        expect(Math.max(...waiting.map(({ figure }) => figure.lift)), who.id).toBeGreaterThan(0.8);
        const last = waiting[waiting.length - 1];
        expect(Math.abs(angleDelta(last.figure.yaw, wayTo(last.figure, last.sea.plane).yaw)), who.id).toBeLessThan(0.7);
      }
    });

    it("they hop up one after another, each at their word, and come down on their own seat", () => {
      const off = friends().map((who) => seen.get(who.id)!.find(({ figure }) => figure.on === "leap")!.at);
      off.slice(1).forEach((at, i) => expect(at - off[i]).toBeCloseTo(RESCUE.hop, 1));
      for (const [i, who] of friends().entries()) {
        // Not before their name is called.
        expect(Math.abs(off[i] - said.get(who.id)!), who.id).toBeLessThan(0.07);
        const leap = seen.get(who.id)!.filter(({ figure }) => figure.on === "leap");
        // They come nearer and nearer to their seat, to the last picture of the leap.
        const near = leap[leap.length - 1];
        expect(flat(near.figure, near.seat), who.id).toBeLessThan(1);
        const long = leap[leap.length - 1].at - leap[0].at;
        expect(long, who.id).toBeGreaterThan(0.8);
        expect(long, who.id).toBeLessThan(2.8);
        expect(Math.max(...leap.map(({ figure }) => figure.y))).toBeGreaterThan(8);
        expect(seen.get(who.id)!.find(({ at, figure }) => at > leap[leap.length - 1].at && figure.on === "cloud")!.figure.landed).toBeGreaterThan(0.7);
      }
      // Lola's lambs come after her, close behind each other.
      const lola = seen.get("lola")!.find(({ figure }) => figure.on === "leap")!.at;
      for (const lamb of EXTRAS) {
        const at = seen.get(lamb.id)!.find(({ figure }) => figure.on === "leap")!.at;
        expect(at).toBeGreaterThan(lola);
        expect(at).toBeLessThan(lola + 1);
      }
    });

    it("the little ones float off on their puffs, hop onto her wings when he comes, and across to their cloud", () => {
      littleOnesOf(WORLD).forEach(({ id }, i) => {
        const all = seen.get(id)!;
        const ways = all.map(({ figure }) => figure.on).filter((on, k, list) => on !== list[k - 1]);
        expect(ways.join(" "), id).toMatch(/^hidden puff leap (cup leap )?cloud$|^hidden puff leap cup leap cloud$/);
        for (const { at, figure, stage, sea } of all) {
          if (figure.on === "puff" && stage === "boarding") {
            expect(apart(figure, adriftAt(WORLD, i, at)), id).toBeLessThan(0.05);
            expect(figure.puff).toBe(1);
            expect(figure.size).toBe(1);
          }
          if (figure.on !== "cup") continue;
          expect(figure.size).toBeLessThan(0.75);
          expect(figure.puff).toBeLessThan(0.05);
          const place = cupsOf(sea)(i, { x: 0, y: 0, z: 0, yaw: 0 });
          expect(flat(figure, place)).toBeLessThan(0.001);
          // Down in it, but looking out.
          expect(place.y - figure.y).toBeGreaterThan(0.05);
          expect(place.y - figure.y).toBeLessThan(0.17);
        }
        const puff = all.find(({ figure }) => figure.on === "puff")!;
        // From the cloud itself, not out of nothing, and from its rim, not through the hill in the middle.
        const islet = isletOf(WORLD);
        expect(flat(puff.figure, islet)).toBeLessThan(18);
        expect(flat(puff.figure, islet)).toBeGreaterThan(9);
        expect(puff.figure.y).toBeGreaterThan(6);
        // They look out over the water, to whoever comes.
        for (const { figure } of all) if (figure.on === "puff") expect(Math.abs(angleDelta(figure.yaw, wayTo(islet, figure).yaw)), id).toBeLessThan(0.3);
        // And they stay in her cup till it is their turn.
        const across = all.filter(({ figure, at }) => figure.on === "leap" && at > joined);
        expect(across[0].at - said.get(id)!, id).toBeGreaterThan(-0.01);
        expect(across[0].at - said.get(id)!, id).toBeLessThan(0.07);
        // It is a leap from her wing over to the cloud while both of them fly on: nobody is left behind on the way.
        for (const { figure, sea, seat } of across) {
          const { x, z, yaw } = sea.plane;
          const ahead = (place: { x: number; z: number }) => (place.x - x) * Math.sin(yaw) + (place.z - z) * Math.cos(yaw);
          expect(ahead(figure), id).toBeGreaterThan(Math.min(ahead(cupsOf(sea)(i, { x: 0, y: 0, z: 0, yaw: 0 })), ahead(seat)) - 0.5);
        }
      });
    });

    it("all of them are glad when they are together: they hop, with their arms up", () => {
      for (const who of friends()) {
        const together = seen.get(who.id)!.filter(({ at, figure }) => at > joined && at < joined + 3 && figure.on === "cloud");
        expect(Math.max(...together.map(({ figure }) => figure.hop)), who.id).toBeGreaterThan(0.2);
        expect(Math.max(...together.map(({ figure }) => figure.lift)), who.id).toBeGreaterThan(0.8);
      }
    });

    it("nobody jumps from one place to another, but when the picture itself does", () => {
      const faults: string[] = [];
      for (const [who, all] of seen) {
        all.slice(1).forEach((now, i) => {
          const was = all[i];
          if (was.figure.on === "hidden" || now.figure.on === "hidden" || Math.abs(now.at - joined) < 0.04) return;
          const speed = apart(now.figure, was.figure) / (now.at - was.at);
          // Even the longest leap over the water is no faster than this, and she herself flies at eighteen.
          if (speed > 45) faults.push(`${who} from ${was.figure.on} to ${now.figure.on} at ${speed.toFixed(0)} m/s, ${(now.at - up).toFixed(2)} s after it got up`);
          if (Math.abs(now.figure.size - was.figure.size) > 0.09) faults.push(`${who} is ${was.figure.size} and then ${now.figure.size} big`);
          if (Math.abs(angleDelta(now.figure.yaw, was.figure.yaw)) > 0.45) faults.push(`${who} whirls round (${was.figure.on} to ${now.figure.on})`);
        });
      }
      expect(faults.slice(0, 12)).toEqual([]);
    });
  });

  it("sees the last little one safe in its cup before the picture goes over to another place", () => {
    for (const world of ["forest", "valley", "city"] as const) {
      let last: SeaFigure[] = [];
      let checked = false;
      watch(
        besideIsland(world),
        ({ events, crowd }) => {
          if (events.some((event) => event.type === "together")) {
            const little = littleOnesOf(world).map(({ id }) => last.find((figure) => figure.who === id)!.on);
            expect(little, world).toEqual(little.map(() => "cup"));
            expect(last.filter((figure) => figure.on === "shore"), world).toEqual([]);
            checked = true;
          }
          last = crowd.of(world).map((figure) => ({ ...figure }));
        },
        { done: () => checked },
      );
      expect(checked, world).toBe(true);
    }
  });

  it("the little ones hop back to their cloud, over the water too, when he flies away before all of them are there", () => {
    const world = "savanna";
    const islet = isletOf(world);
    const base = besideIsland(world);
    const [first, ...rest] = littleOnesOf(world);
    const island = { ...base.islands[world], stage: "boarding" as const, since: -20, up: -23, popped: base.islands[world].popped.map(() => -24), aboard: passengersOf(world).length - rest.length - 1, caught: [-5, ...rest.map(() => null)] };
    const from: SeaState = { ...base, islands: { ...base.islands, [world]: island }, plane: { ...base.plane, x: islet.x + 45, y: 14, z: islet.z, yaw: Math.PI / 2 }, target: world };
    const crowd = new SeaCrowd();
    const parade = new Parade(from);
    const ways: string[] = [];
    let was: SeaFigure | null = null;
    fly(() => ({ steer: 0, throttle: 0, brake: 0 }), {
      from,
      most: 0.12,
      look: (sea) => {
        parade.go(sea, 1 / 30);
        crowd.go(sea, parade.clouds, cupsOf(sea), 1 / 30);
        const figure = { ...crowd.of(world).find((one) => one.who === first.id)! };
        if (ways[ways.length - 1] !== figure.on) ways.push(figure.on);
        if (was) expect(apart(was, figure) * 30).toBeLessThan(70);
        was = figure;
      },
    });
    expect(ways).toEqual(["cup", "leap", "cloud"]);
    // The others drift on where they were.
    expect(crowd.of(world).filter((figure) => rest.some((one) => one.id === figure.who)).every((figure) => figure.on === "puff")).toBe(true);
  });

  it("waves to him, all of them, when he looks back at the parade", () => {
    const [high, lift] = [new Map<string, number>(), new Map<string, number>()];
    watch(besideIsland("city", others("city")), ({ sea, crowd }) => {
      if (sea.show?.kind !== "parade") return;
      for (const figure of crowd.figures) {
        high.set(figure.who, Math.max(high.get(figure.who) ?? 0, figure.hop));
        lift.set(figure.who, Math.max(lift.get(figure.who) ?? 0, figure.lift));
      }
    }, { done: (sea) => sea.show?.kind === "parade" && sea.now - sea.show.since > 0.95 * RESCUE.looksBack });
    expect(high.size).toBe(EVERYBODY.length + EXTRAS.length);
    expect(Math.min(...high.values())).toBeGreaterThan(0.1);
    expect(Math.min(...lift.values())).toBeGreaterThan(0.8);
  });

  it("hops with arms up at every Hooray, and when she loops, all of them and not in step", () => {
    const base = newSea(GUEST_WORLDS, 0);
    const go = (over: Partial<SeaState>) => {
      const sea = { ...base, ...over };
      const crowd = new SeaCrowd();
      crowd.go(sea, new Parade(base).clouds, cupsOf(sea), 0);
      return crowd.figures;
    };
    const quiet = go({ now: 50, cheers: [20] });
    expect(Math.max(...quiet.map((figure) => figure.hop))).toBe(0);
    const most = new Map<string, { hop: number; lift: number }>();
    for (let t = 0; t < 1.3; t += 1 / 30) {
      const all = go({ now: 50 + t, cheers: [50] });
      for (const { who, hop, lift } of all) most.set(who, { hop: Math.max(hop, most.get(who)?.hop ?? 0), lift: Math.max(lift, most.get(who)?.lift ?? 0) });
      if (t > 0.3 && t < 0.4) expect(new Set(all.map((figure) => figure.hop.toFixed(2))).size).toBeGreaterThan(8);
    }
    for (const [who, { hop, lift }] of most) {
      expect(hop, who).toBeGreaterThan(0.35);
      expect(hop, who).toBeLessThan(0.8);
      expect(lift, who).toBeGreaterThan(0.95);
    }
    const looping = [0.1, 0.25, 0.4, 0.55, 0.7, 0.85].map((loop) => go({ now: 50, plane: { ...base.plane, loop } }));
    for (const [i, { who }] of looping[0].entries()) expect(Math.max(...looping.map((all) => all[i].hop)), who).toBeGreaterThan(0.15);
    // Nobody bounces up and down in the middle of nothing.
    expect(go({ now: 50, plane: { ...base.plane, loop: 0 } }).every((figure) => figure.hop === 0)).toBe(true);
  });
});
