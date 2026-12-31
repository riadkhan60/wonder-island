import { describe, expect, it } from "vitest";
import { NOTHING, ace, besideIsland, fly, held, idle, ofType, taps, type SeaChild } from "@/test/bigRescue";
import { slowly } from "@/test/airfieldGames";
import { TAU, angleDelta } from "@/game/core/math";
import { createRng } from "@/game/core/rng";
import { handsUpTo } from "@/game/logic/pilot";
import { PLANE } from "@/game/logic/plane";
import { littleOnesOf, pickedUpAt } from "./adrift";
import { GUEST_WORLDS, TO_BRING_HOME, passengersOf, type GuestWorld } from "./cast";
import { RESCUE, aboardSoFar, guide, isReadyToCheer, newSea, tickSea, underWay, type SeaState } from "./rescue";
import { HOME_ISLET, ISLETS, boatPlace, inTheAir, isletOf, wayTo } from "./sea";
import { NEAR, near, snoreAt, snoresOf } from "./snores";

describe("setting out", () => {
  it("begins in the air over the airfield with eighteen clouds asleep, and the first island straight ahead", () => {
    const sea = newSea([], 5);
    expect(sea).toMatchObject({ now: 5, phase: "flying", show: null, target: "forest" });
    expect(sea.plane.airborne).toBe(true);
    expect(GUEST_WORLDS.every((world) => sea.islands[world].stage === "asleep")).toBe(true);
    expect(aboardSoFar(sea)).toBe(0);
    const { yaw } = wayTo(sea.plane, isletOf("forest"));
    expect(Math.abs(sea.plane.yaw - Math.abs(yaw))).toBeLessThan(0.1);
  });

  it("goes on another day with those who were brought along before, and heads for the next", () => {
    const sea = newSea(["forest", "snow", "peaks"], 0);
    expect(sea.islands.forest.stage).toBe("following");
    expect(sea.islands.peaks.stage).toBe("following");
    expect(sea.islands.beach.stage).toBe("asleep");
    expect(sea.target).toBe("beach");
    expect(aboardSoFar(sea)).toBe(passengersOf("forest").length + passengersOf("snow").length + passengersOf("peaks").length);
    const { yaw } = wayTo(sea.plane, isletOf("beach"));
    expect(Math.abs(Math.sin(sea.plane.yaw - yaw))).toBeLessThan(0.05);
    expect(Math.cos(sea.plane.yaw - yaw)).toBeGreaterThan(0);
  });

  it("goes straight home when everybody is with him already", () => {
    const sea = newSea(GUEST_WORLDS, 0);
    expect(sea.target).toBe("airfield");
    expect(aboardSoFar(sea)).toBe(TO_BRING_HOME);
    expect(fly(ace, { from: sea }).sea.phase).toBe("done");
  });
});

describe("waking a cloud", () => {
  it("takes a pass through every one of its snores, in any order, each with the next note", () => {
    for (const world of ["forest", "snow", "beach", "jungle", "garden"] as const) {
      const count = snoresOf(world);
      const order = Array.from({ length: count }, (_, i) => (i * 2 + 1) % count);
      const wanted = new Set(order).size === count ? order : [...Array(count).keys()].reverse();
      let k = 0;
      let sea = besideIsland(world);
      const popped: { snore: number; note: number; left: number }[] = [];
      for (let i = 1; k < count && i < 60 * 90; i++) {
        // He is put beside the one he wants: only what he comes near pops.
        const at = snoreAt(world, wanted[k], sea.now);
        const { quiet } = sea;
        const step = tickSea({ ...sea, plane: { ...sea.plane, x: at.x, y: at.y - NEAR.middle, z: at.z } }, i / 60, NOTHING);
        sea = step.state;
        for (const event of step.events) {
          if (event.type !== "pop") continue;
          popped.push({ snore: event.snore, note: event.note, left: event.left });
          k++;
          // He has got on, and needs the wind a good deal later, if at all.
          expect(sea.quiet, world).toBeCloseTo(Math.max(0, quiet - RESCUE.relief), 1);
        }
        sea = { ...sea, quiet: Math.min(sea.quiet + 0.5, RESCUE.wind[0] - 1) };
      }
      expect(popped, world).toEqual(wanted.map((snore, note) => ({ snore, note, left: count - 1 - note })));
      expect(sea.islands[world].stage, world).toBe("waking");
    }
  });

  it("wakes it with the last snore: it opens its eyes and yawns, gets up, and lies down beside the island", () => {
    const { events, sea } = fly(ace, { from: besideIsland("snow"), done: (s) => s.islands.snow.stage === "boarding" });
    const [wakes] = ofType(events, "wakes");
    const [up] = ofType(events, "up");
    expect(wakes.world).toBe("snow");
    expect(up.at - wakes.at).toBeGreaterThanOrEqual(RESCUE.wakes - 1e-6);
    expect(up.at - wakes.at).toBeLessThan(RESCUE.wakes + 0.1);
    expect(sea.islands.snow.up).toBeCloseTo(up.at, 5);
    expect(sea.now - up.at).toBeLessThan(RESCUE.gathers + 0.1);
  });

  it("never gets up under her: she is off its back by then, wherever the last snore popped", () => {
    for (let a = 0; a < 8; a++) {
      const islet = isletOf("beach");
      const yaw = (a / 8) * TAU;
      const from = besideIsland("beach");
      // All but the last have popped, and she is right over the middle of the cloud.
      const island = { ...from.islands.beach, popped: from.islands.beach.popped.map((_, i) => (i === 0 ? null : 0)), about: 200 };
      const start: SeaState = { ...from, plane: inTheAir({ x: islet.x + 8, y: 13, z: islet.z, yaw }), islands: { ...from.islands, beach: island } };
      let far = 0;
      fly(idle, { from: start, most: 0.2, done: (s) => s.islands.beach.up !== null, look: (s) => (far = Math.hypot(s.plane.x - islet.x, s.plane.z - islet.z)) });
      expect(Math.abs(far - RESCUE.ring), `${a}`).toBeLessThan(2);
    }
  });

  it("goes over to another picture then: she comes round the island, and past the cloud as it lies by the shore when the child has the wheel again", () => {
    for (const world of GUEST_WORLDS) {
      const islet = isletOf(world);
      const from = besideIsland(world);
      const island = { ...from.islands[world], popped: from.islands[world].popped.map((_, i) => (i === 0 ? null : 0)) };
      for (const yaw of [0, 2, 4]) {
        const at = snoreAt(world, 0, 1 / 30);
        const start: SeaState = { ...from, plane: inTheAir({ x: at.x, y: at.y - NEAR.middle, z: at.z, yaw }), islands: { ...from.islands, [world]: island } };
        const bearing = ({ plane }: SeaState) => angleDelta(wayTo(islet, boatPlace(islet)).yaw, wayTo(islet, plane).yaw);
        let first: SeaState | null = null;
        const { sea } = fly(ace, { from: start, most: 0.2, done: (s) => first !== null && s.show === null, look: (s) => (first ??= s.show ? s : null) });
        const { show, plane } = first!;
        expect(wayTo(islet, plane).far, world).toBeCloseTo(RESCUE.ring, 3);
        // Before the place where it lies, whichever way round she goes, and on her way there.
        expect(bearing(first!) * show!.turn, world).toBeLessThan(-0.9);
        expect(angleDelta(wayTo(islet, plane).yaw, plane.yaw), world).toBeCloseTo((show!.turn * Math.PI) / 2, 3);
        expect(Math.abs(bearing(sea)), world).toBeLessThan(0.25);
        // The first friends have been seen to climb aboard.
        expect(sea.islands[world].aboard, world).toBeGreaterThanOrEqual(3);
      }
    }
  });

  it("makes it easy to steer to: she turns more slowly while her nose passes what the arrow points to, and as fast as ever elsewhere", () => {
    const turned = (off: number) => {
      let sea = newSea([], 0);
      const { forest } = sea.islands;
      // One snore is left, so that there is no choice between them.
      sea = { ...sea, islands: { ...sea.islands, forest: { ...forest, popped: forest.popped.map((_, i) => (i === 0 ? null : 0)) } } };
      const { yaw } = wayTo(sea.plane, guide(sea));
      sea = { ...sea, plane: { ...sea.plane, yaw: yaw + off } };
      // How fast she turns once the wheel is over.
      for (let i = 1; i <= 30; i++) sea = tickSea(sea, i / 60, { ...NOTHING, steer: 1 }).state;
      return sea.plane.turning;
    };
    expect(turned(0.05) / turned(2)).toBeLessThan(0.5);
    expect(turned(0.05) / turned(2)).toBeGreaterThan(0.35);
    expect(turned(1.4) / turned(2)).toBeCloseTo(1, 5);
  });

  it("shows it: she flies round the island by herself, whatever is pressed, and the child has the wheel again in a few seconds", () => {
    const seen = { shows: 0, longest: 0, out: 0 };
    let since = 0;
    fly(ace, {
      from: besideIsland("jungle"),
      done: (s) => s.islands.jungle.stage === "boarding" && s.show === null,
      look: (s, _, was) => {
        if (s.show && !was.show) {
          seen.shows++;
          since = s.now;
        }
        if (s.show) seen.longest = Math.max(seen.longest, s.now - since);
        if (s.show?.kind === "waking") seen.out = Math.hypot(s.plane.x - isletOf("jungle").x, s.plane.z - isletOf("jungle").z);
      },
    });
    expect(seen.shows).toBe(1);
    expect(seen.longest).toBeLessThan(6);
    // Outside the cloud that takes everybody aboard, and looking at it all.
    expect(Math.abs(seen.out - RESCUE.ring)).toBeLessThan(7);
    // Nobody steers in the meantime.
    const showing = fly(ace, { from: besideIsland("jungle"), done: (s) => s.show !== null }).sea;
    const left = tickSea(showing, showing.now + 0.05, { ...NOTHING, steer: -1 }).state.plane;
    const right = tickSea(showing, showing.now + 0.05, { ...NOTHING, steer: 1, throttle: 1, hop: true }).state.plane;
    expect(left).toEqual({ ...right, pressed: left.pressed });
    expect(right.loop).toBe(0);
  });

  it("says which island he has come to only when he has the wheel", () => {
    const from = besideIsland("forest");
    const show = { kind: "waking" as const, world: "forest" as const, since: 0, until: 2, turn: 1 as const };
    const islands = { ...from.islands, forest: { ...from.islands.forest, stage: "waking" as const, popped: from.islands.forest.popped.map(() => 0), up: 0 } };
    const { events } = fly(idle, { from: { ...from, met: [], show, islands }, most: 0.1 });
    expect(ofType(events, "near").every((event) => event.at > 2)).toBe(true);
    const snow = isletOf("snow");
    const near = { ...from, met: [], show, islands, plane: inTheAir({ x: snow.x, y: 12, z: snow.z - 50, yaw: 0 }) };
    const said = fly(idle, { from: near, most: 0.1 }).events;
    expect(ofType(said, "near").map((event) => event.world)).toEqual(["snow"]);
    expect(ofType(said, "near")[0].at).toBeGreaterThan(2);
    expect(ofType(said, "near")[0].at).toBeLessThan(2.2);
  });

  it("says once which island he has come to", () => {
    const { events } = fly(ace, { done: (s) => s.islands.snow.stage === "following", most: 6 });
    expect(ofType(events, "near").map((event) => event.world)).toEqual(["forest", "snow"]);
  });
});

describe("everybody climbs aboard", () => {
  it("lets the friends hop up one after another, by themselves", () => {
    const { events } = fly(ace, { from: besideIsland("castle"), done: (s) => s.islands.castle.stage === "following" });
    const hops = ofType(events, "aboard");
    expect(hops.map((event) => event.who)).toEqual(
      passengersOf("castle")
        .filter((one) => one.kind !== "little")
        .map((one) => one.id),
    );
    hops.slice(1).forEach((event, i) => {
      expect(event.at - hops[i].at).toBeGreaterThan(RESCUE.hop - 0.05);
      expect(event.at - hops[i].at).toBeLessThan(RESCUE.hop + 0.05);
    });
  });

  it("lets every little one of every island be picked up by flying past it", () => {
    for (const world of GUEST_WORLDS) {
      const from = besideIsland(world);
      const island = { ...from.islands[world], stage: "boarding" as const, since: 0, up: -3, popped: from.islands[world].popped.map(() => -5) };
      littleOnesOf(world).forEach((little, i) => {
        // Only this one is left. She sets out from three sides, and it does not come to her from further off as time goes by.
        for (const way of [0, 2, 4]) {
          const islet = isletOf(world);
          const start: SeaState = {
            ...from,
            plane: inTheAir({ x: islet.x + Math.sin(way) * RESCUE.ring, y: RESCUE.high, z: islet.z + Math.cos(way) * RESCUE.ring, yaw: way + Math.PI }),
            islands: { ...from.islands, [world]: { ...island, caught: island.caught.map((_, k) => (k === i ? null : 0)), aboard: 99 } },
          };
          let took = 0;
          const { events } = fly(ace, {
            from: start,
            most: 0.5,
            done: (s) => s.islands[world].caught[i] !== null,
            each: (s) => ({ ...s, islands: { ...s.islands, [world]: { ...s.islands[world], about: 0 } } }),
            look: (s) => (took = s.now),
          });
          expect(ofType(events, "caught"), `${little.name} of ${world}, from ${way}`).toMatchObject([{ world, who: little.id, left: 0 }]);
          expect(took, `${little.name} of ${world}, from ${way}`).toBeLessThan(22);
        }
      });
    }
  });

  it("brings the little ones across to their cloud, and saves the island before anything else can happen", () => {
    const { events, sea } = fly(ace, { from: besideIsland("beach"), done: (s) => s.islands.beach.stage === "following" });
    const [together] = ofType(events, "together");
    expect(together).toMatchObject({ world: "beach", aboard: passengersOf("beach").length });
    const last = ofType(events, "caught").at(-1)!;
    // As soon as the last of them is safe on a wing, for a child wants to see that.
    expect(together.at - last.at).toBeGreaterThanOrEqual(RESCUE.settles - 0.001);
    expect(together.at - last.at).toBeLessThan(RESCUE.settles + 0.1);
    const { across, caught } = sea.islands.beach;
    across.forEach((at, i) => {
      expect(at!).toBeGreaterThan(caught[i]! + 0.5);
      expect(at!).toBeLessThan(sea.now);
    });
    expect(new Set(across).size).toBe(across.length);
    expect(aboardSoFar(sea)).toBe(passengersOf("beach").length);
  });

  it("shows them together: she flies round the island over open water, whatever is pressed, and her nose points to the next one when the child has the wheel again", () => {
    for (const world of GUEST_WORLDS) {
      const from = besideIsland(world, GUEST_WORLDS.slice(0, GUEST_WORLDS.indexOf(world)));
      const { sea } = fly(ace, { from, done: (s) => s.show?.kind === "joining" });
      const next = isletOf(sea.target);
      let nearest = Infinity;
      const after = fly(held({ steer: 1, throttle: 0, brake: 1, hop: true }), {
        from: sea,
        most: 0.2,
        done: (s) => s.show?.kind !== "joining",
        look: ({ plane }) => (nearest = Math.min(nearest, wayTo(isletOf(world), plane).far)),
      }).sea;
      expect(sea.target, world).not.toBe(world);
      expect(after.now - sea.now, world).toBeCloseTo(RESCUE.join, 1);
      expect(nearest, world).toBeGreaterThan(RESCUE.joinRing - 4);
      expect(Math.abs(angleDelta(after.plane.yaw, wayTo(after.plane, next).yaw)), world).toBeLessThan(0.2);
      expect(wayTo(after.plane, next).far, world).toBeLessThan(wayTo(sea.plane, next).far - 15);
      expect(after.plane.y, world).toBeCloseTo(RESCUE.high, 0);
    }
  });

  it("goes over to another picture then, to the way round that is nearer to where she is", () => {
    const { sea } = fly(ace, { from: besideIsland("beach"), done: (s) => s.islands.beach.stage === "boarding" });
    const everybody = { ...sea.islands.beach, since: sea.now - 9, caught: sea.islands.beach.caught.map(() => sea.now - 3), aboard: passengersOf("beach").length - littleOnesOf("beach").length };
    const beach = isletOf("beach");
    const sides = [0, 1, 2, 3, 4, 5].map((i) => {
      const at = { x: beach.x + Math.sin(i) * 40, y: 12, z: beach.z + Math.cos(i) * 40, yaw: i };
      const now = tickSea({ ...sea, plane: inTheAir(at), islands: { ...sea.islands, beach: everybody } }, sea.now + 1, null).state;
      expect(now.show?.kind).toBe("joining");
      expect(wayTo(beach, now.plane).far).toBeCloseTo(RESCUE.joinRing, 3);
      // The other way round begins just as far from the next island on its other side.
      const [here, begins] = [wayTo(beach, at).yaw, wayTo(beach, now.plane).yaw];
      const mirrored = 2 * wayTo(beach, isletOf(now.target)).yaw - begins;
      expect(Math.abs(angleDelta(here, begins))).toBeLessThanOrEqual(Math.abs(angleDelta(here, mirrored)) + 1e-6);
      const other = tickSea({ ...sea, plane: inTheAir({ ...at, yaw: i + 3 }), islands: { ...sea.islands, beach: everybody } }, sea.now + 1, null).state;
      expect(other.show?.turn).toBe(now.show?.turn);
      return now.show!.turn;
    });
    expect(new Set(sides).size).toBe(2);
  });

  describe("and once everybody of every island is with him", () => {
    const city = fly(ace, { from: besideIsland("city", GUEST_WORLDS.filter((world) => world !== "city")), done: (s) => s.show?.kind === "joining" }).sea;
    /** Told that everybody is with him, with nothing held. */
    const told = fly(idle, { from: city, done: (s) => s.show?.kind === "parade" });

    it("lets him look back at the parade for a few calm seconds while it is said, on her way home", () => {
      expect(ofType(told.events, "everybody")).toHaveLength(1);
      const { sea, minutes, events } = fly(idle, { from: told.sea, most: 1, done: (s) => s.show === null });
      expect(minutes * 60).toBeGreaterThan(4);
      expect(minutes * 60).toBeLessThan(5.5);
      // Straight home, not round the island once more.
      expect(wayTo(told.sea.plane, HOME_ISLET).far - wayTo(sea.plane, HOME_ISLET).far).toBeGreaterThan(0.95 * minutes * 60 * PLANE.cruise);
      expect(events).toEqual([]);
      // Once, and not again.
      fly(idle, { from: sea, most: 3, look: ({ show }) => expect(show).toBeNull() });
      // Not after the islands before it.
      fly(ace, { from: besideIsland("beach"), most: 1, look: ({ show }) => expect(show?.kind).not.toBe("parade") });
    });

    it("gives her back at the first press, that does at once what it says", () => {
      const looking = fly(idle, { from: told.sea, most: 1.5 / 60 }).sea;
      expect(looking.show?.kind).toBe("parade");
      for (const hands of [{ steer: 1 }, { steer: -1 }, { throttle: 1 }, { brake: 1 }] as const) {
        const { sea } = fly(held(hands), { from: looking, most: 0.5 / 60 });
        expect(sea.show).toBeNull();
        if ("steer" in hands) expect(Math.sign(angleDelta(looking.plane.yaw, sea.plane.yaw))).toBe(hands.steer === 1 ? -1 : 1);
      }
      const loop = fly(held({ hop: true }), { from: looking, most: 0.2 / 60 });
      expect(loop.sea.show).toBeNull();
      expect(ofType(loop.events, "loop")).toHaveLength(1);
    });

    it("is not put off by what is held down still from before, nor by a press in its first moment", () => {
      const holding = fly(held({ steer: 1 }), { from: city, most: 0.5, done: (s) => s.show?.kind === "parade" }).sea;
      const { minutes } = fly(held({ steer: 1 }), { from: holding, most: 1, done: (s) => s.show === null });
      expect(minutes * 60).toBeCloseTo(RESCUE.looksBack, 1);
      const early = fly((s) => (s.now - told.sea.now < 0.5 ? NOTHING : ace(s)), { from: told.sea, most: 1, done: (s) => s.show === null });
      expect(early.minutes * 60).toBeCloseTo(RESCUE.least, 1);
    });

    it("never has her in under the great cloud meanwhile, from the island nearest to it as well", () => {
      for (const world of GUEST_WORLDS) {
        const from = besideIsland(world, GUEST_WORLDS.filter((other) => other !== world));
        let looked = 0;
        fly((s) => (s.show?.kind === "parade" ? null : ace(s)), {
          from,
          most: 5,
          done: (s) => s.phase === "round",
          look: ({ show, plane }) => {
            if (show?.kind !== "parade") return;
            looked++;
            expect(wayTo(plane, HOME_ISLET).far, world).toBeGreaterThan(RESCUE.great.ring - 6);
          },
        });
        expect(looked, world).toBeGreaterThan(100);
      }
    });
  });

  it("waits for the last friend as well, if he has picked up all of the little ones before", () => {
    const from = besideIsland("canyon");
    const { canyon } = from.islands;
    const early = { ...canyon, stage: "boarding" as const, since: 0, up: -3, popped: canyon.popped.map(() => -5), caught: canyon.caught.map(() => -0.5), aboard: 0 };
    const { events, sea } = fly(ace, { from: { ...from, islands: { ...from.islands, canyon: early } }, done: (s) => s.islands.canyon.stage === "joining" });
    const friends = passengersOf("canyon").length - littleOnesOf("canyon").length;
    expect(ofType(events, "aboard")).toHaveLength(friends);
    expect(ofType(events, "together")[0].at).toBeGreaterThanOrEqual(friends * RESCUE.hop + RESCUE.settles - 0.05);
    expect(sea.now).toBeLessThan(friends * RESCUE.hop + RESCUE.settles + 0.2);
  });

  it("counts an island only when everybody of it is aboard, so the number never goes down", () => {
    let was = 0;
    fly(ace, {
      done: (s) => s.islands.meadow.stage === "following",
      most: 8,
      look: (s) => {
        const now = aboardSoFar(s);
        expect(now).toBeGreaterThanOrEqual(was);
        if (now !== was) expect(now - was).toBe(6);
        was = now;
      },
    });
    expect(was).toBeGreaterThanOrEqual(24);
  });

  it("waits for him if he flies away in the middle, and takes over the little ones he has with him", () => {
    const half = fly(ace, { from: besideIsland("reef"), done: (s) => s.islands.reef.caught.filter((at) => at !== null).length === 2 }).sea;
    expect(half.islands.reef.across).toEqual(half.islands.reef.caught.map(() => null));
    expect(aboardSoFar(half)).toBe(0);
    const other = isletOf("peaks");
    const away: SeaChild = (s) => handsUpTo(s.plane, { x: other.x, y: 12, z: other.z });
    const gone = fly(away, { from: half, most: 1, done: (s) => Math.hypot(s.plane.x - isletOf("reef").x, s.plane.z - isletOf("reef").z) > 75 });
    // One more may have come to him on his way.
    const { caught, across, stage } = gone.sea.islands.reef;
    const taken = caught.filter((at) => at !== null).length;
    expect(taken).toBeGreaterThanOrEqual(2);
    expect(taken).toBeLessThan(5);
    expect(ofType(gone.events, "across").map((event) => event.world)).toEqual(Array(taken).fill("reef"));
    expect(stage).toBe("boarding");
    half.islands.reef.caught.forEach((at, i) => at !== null && expect(caught[i]).toBe(at));
    expect(across.map((at) => at !== null)).toEqual(caught.map((at) => at !== null));
    // And when he comes back only those are left who still float about.
    const back = fly(ace, { from: { ...gone.sea, target: "reef" }, done: (s) => s.islands.reef.stage === "following" });
    expect(ofType(back.events, "caught").filter((event) => event.world === "reef")).toHaveLength(5 - taken);
  });

  it("never has more little ones on her wings than she has cups", () => {
    const rng = createRng(7);
    // Somebody who wakes a cloud, picks up a few, and flies to another.
    let wish: GuestWorld = "forest";
    let next = 0;
    const flighty: SeaChild = (s) => {
      if (s.now > next) {
        next = s.now + 14 + rng() * 20;
        wish = GUEST_WORLDS[Math.floor(rng() * GUEST_WORLDS.length)];
      }
      const islet = isletOf(wish);
      return Math.hypot(s.plane.x - islet.x, s.plane.z - islet.z) > 45 ? handsUpTo(s.plane, { x: islet.x, y: 12, z: islet.z }) : ace(s);
    };
    let most = 0;
    fly(flighty, {
      most: 14,
      look: (s) => {
        const cups = GUEST_WORLDS.reduce((sum, world) => sum + s.islands[world].caught.filter((at, i) => at !== null && (s.islands[world].across[i] ?? Infinity) > s.now).length, 0);
        most = Math.max(most, cups);
      },
    });
    expect(most).toBeGreaterThan(2);
    expect(most).toBeLessThanOrEqual(5);
  });
});

describe("where the arrow points", () => {
  it("goes from island to island in order, for a child who follows it", () => {
    const { events } = fly(ace);
    expect(ofType(events, "together").map((event) => event.world)).toEqual(GUEST_WORLDS);
  });

  it("points to another island when he has flown to one of his own choice, and then to one that is near", () => {
    const from = { ...newSea([], 0), plane: inTheAir({ x: isletOf("canyon").x - 30, y: 10, z: isletOf("canyon").z, yaw: 0 }) };
    const there = tickSea(from, 0.05, null).state;
    expect(there.target).toBe("canyon");
    const done = fly(ace, { from: there, done: (s) => s.islands.canyon.stage === "following" }).sea;
    const next = isletOf(done.target);
    expect(done.target).not.toBe("canyon");
    expect(Math.hypot(next.x - isletOf("canyon").x, next.z - isletOf("canyon").z)).toBeLessThan(170);
  });

  it("points at a snore or a little one that is really there, at the cloud while he waits for the friends, and home at the end", () => {
    let sea = besideIsland("moon");
    const kinds = new Set<string>();
    fly(ace, {
      from: sea,
      done: (s) => s.islands.moon.stage === "following",
      look: (s) => {
        sea = s;
        if (s.show || s.target !== "moon") return;
        const to = guide(s);
        kinds.add(to.what);
        const island = s.islands.moon;
        if (to.what === "snore") expect(island.popped.some((at, i) => at === null && near(s.plane, to) === near(s.plane, snoreAt("moon", i, s.now)))).toBe(true);
        if (to.what === "little") expect(island.caught.some((at, i) => at === null && near(s.plane, to) === near(s.plane, pickedUpAt("moon", i, s.now)))).toBe(true);
      },
    });
    expect(kinds).toContain("snore");
    expect(kinds).toContain("little");
    expect(guide(newSea(GUEST_WORLDS, 0))).toMatchObject({ what: "home", world: "airfield" });
    // All the little ones are found before the friends are aboard.
    const early = besideIsland("castle");
    const island = { ...early.islands.castle, stage: "boarding" as const, since: 0, up: -2, popped: early.islands.castle.popped.map(() => -4), caught: early.islands.castle.caught.map(() => 0), aboard: 3 };
    const waiting = guide({ ...early, target: "castle", islands: { ...early.islands, castle: island } });
    expect(waiting).toMatchObject({ what: "cloud", ...{ x: boatPlace(isletOf("castle")).x, z: boatPlace(isletOf("castle")).z } });
  });

  it("does not change its mind from one moment to the next", () => {
    let turns = 0;
    let was: ReturnType<typeof guide> | null = null;
    let last = 0;
    fly(slowly(ace, 0.5, 0.3, 30), {
      from: besideIsland("valley"),
      done: (s) => s.islands.valley.stage === "following",
      look: (s) => {
        const to = guide(s);
        const caught = [...s.islands.valley.popped, ...s.islands.valley.caught].filter((at) => at !== null).length;
        if (was && caught === last && !s.show && Math.hypot(to.x - was.x, to.z - was.z) > 3) turns++;
        was = to;
        last = caught;
      },
    });
    expect(turns).toBeLessThan(6);
  });
});

describe("whose hands she is in", () => {
  /** Out at sea with the one island that is left a good way off to one side. */
  const away = (over: Partial<SeaState> = {}): SeaState => {
    const sea = newSea(
      GUEST_WORLDS.filter((world) => world !== "forest"),
      0,
    );
    const islet = isletOf("forest");
    return { ...sea, plane: inTheAir({ x: islet.x + 110, y: 14, z: islet.z, yaw: 0 }), ...over };
  };
  /** How far she has turned towards the island, in radians, after flying for so long. */
  const turned = (from: SeaState, child: SeaChild, seconds: number): number => {
    const { sea } = fly(child, { from, most: seconds / 60 });
    const to = wayTo(from.plane, isletOf("forest")).yaw;
    return Math.abs(angleDelta(from.plane.yaw, to)) - Math.abs(angleDelta(sea.plane.yaw, wayTo(sea.plane, isletOf("forest")).yaw));
  };
  const right = held({ steer: 1 });
  const left = held({ steer: -1 });
  /** The way that is not the way there. */
  const wrong = angleDelta(0, wayTo(away().plane, isletOf("forest")).yaw) < 0 ? left : right;

  it("are her own when nobody has touched anything for a few seconds", () => {
    expect(Math.abs(turned(away(), idle, RESCUE.idle - 0.5))).toBeLessThan(0.8);
    expect(turned(away({ idle: RESCUE.idle + 1 }), idle, 1.5)).toBeGreaterThan(0.6);
  });

  it("are the child's for as long as a tap lasts, and her own again at once after it", () => {
    const from = away({ idle: RESCUE.idle + 1 });
    const tap: SeaChild = (sea) => (sea.now < 0.3 ? wrong(sea) : null);
    expect(turned(from, tap, 0.3)).toBeLessThan(-0.05);
    expect(turned(from, tap, 2.3)).toBeGreaterThan(0.6);
    // One tap after another, before she has begun to fly herself: it does not put that off.
    expect(fly(taps(0.3, 1.5, wrong), { from: away(), most: (RESCUE.idle + 1) / 60 }).sea.idle).toBeGreaterThan(RESCUE.idle);
  });

  it("are the child's for a good while after a longer press, the longer the better", () => {
    const from = away({ idle: 60 });
    const press = (seconds: number): SeaChild => (sea) => (sea.now < seconds ? { ...NOTHING, throttle: 1 } : NOTHING);
    /** How long after a press she begins to turn by herself. */
    const waits = (seconds: number): number => {
      let at = Infinity;
      fly(press(seconds), { from, most: 0.25, look: (sea) => void (at = Math.min(at, sea.now > seconds && Math.abs(sea.plane.turning) > 0.1 ? sea.now - seconds : Infinity)) });
      return at;
    };
    expect(waits(0.4)).toBeLessThan(0.5);
    expect(waits(1.5)).toBeGreaterThan(2);
    expect(waits(1.5)).toBeLessThan(4.5);
    expect(waits(2.5)).toBeGreaterThan(RESCUE.idle - 0.5);
    expect(waits(8)).toBeGreaterThan(RESCUE.idle - 0.5);
    expect(waits(8)).toBeLessThan(RESCUE.idle + 1);
  });

  it("are not the child's for a Loop: that takes no wheel, and she loops for it whoever flies her", () => {
    const from = away({ idle: RESCUE.idle + 1 });
    expect(turned(from, held({ hop: true }), 1.5)).toBeGreaterThan(0.6);
    const { events } = fly(taps(0.2, 2.5, held({ hop: true })), { from, most: 0.15 });
    expect(ofType(events, "loop").length).toBeGreaterThan(2);
  });

  it("are the wind's between two presses as well, once it helps", () => {
    const from = away({ quiet: RESCUE.wind[1] + 1 });
    expect(turned(from, () => NOTHING, 1.5)).toBeGreaterThan(0.6);
    // It is on its way all the time while a child only presses now and then, and flies away from everything.
    const off = { ...away().plane, yaw: Math.PI / 2 };
    expect(fly(taps(1.5, 3, held({ throttle: 1 })), { from: away({ plane: off }), most: 10 / 60 }).sea.quiet).toBeGreaterThan(9);
  });

  it("stay the wind's while nobody does anything about what it does: only whoever steers as it does is taken to have found the way", () => {
    // Straight at the island, but far too high, half helped, and nearly sure of the child.
    const islet = isletOf("forest");
    const high = away({ quiet: (RESCUE.wind[0] + RESCUE.wind[1]) / 2, agrees: 0.7, plane: inTheAir({ x: islet.x + 110, y: 38, z: islet.z, yaw: -Math.PI / 2 }) });
    expect(high.plane.y - guide(high).y).toBeGreaterThan(20);
    expect(fly(() => NOTHING, { from: high, most: 3 / 60 }).sea.quiet).toBeGreaterThan(high.quiet + 2.5);
    expect(fly(held({ brake: 1 }), { from: high, most: 3 / 60 }).sea.quiet).toBeLessThan(high.quiet - 3);
  });

  it("are the child's again little by little: what comes to him puts the wind off for some seconds, but not altogether", () => {
    const snore = (quiet: number): SeaState => {
      const sea = besideIsland("forest");
      const at = guide(sea);
      return { ...sea, quiet, plane: inTheAir({ x: at.x, y: at.y - NEAR.middle, z: at.z, yaw: 0 }) };
    };
    const pops = (quiet: number): number => {
      const { state, events } = tickSea(snore(quiet), 1 / 30, NOTHING);
      expect(events.some((event) => event.type === "pop")).toBe(true);
      return state.quiet;
    };
    expect(pops(4)).toBe(0);
    expect(pops(20)).toBeGreaterThan(12);
    expect(pops(20)).toBeLessThan(16);
    // The wind that has her already goes on.
    expect(pops(RESCUE.wind[1] + 20)).toBeGreaterThan(RESCUE.wind[1] - 5);
    expect(pops(RESCUE.wind[1] + 20)).toBeLessThan(RESCUE.wind[1]);
  });
});

describe("the great cloud", () => {
  const home = () => newSea(GUEST_WORLDS, 0);

  it("is flown round by herself as soon as she comes home with everybody, and Loop is Hooray then", () => {
    const { events, sea } = fly(ace, { from: { ...home(), plane: inTheAir({ x: 0, y: 14, z: -110, yaw: 0 }) }, done: (s) => s.phase === "round" });
    expect(ofType(events, "great")).toHaveLength(1);
    let far = [Infinity, 0];
    fly(held({ steer: 1 }), {
      from: sea,
      done: (s) => s.phase !== "round",
      look: (s) => {
        if (s.phase === "round" && s.now - sea.now > 4) far = [Math.min(far[0], Math.hypot(s.plane.x, s.plane.z)), Math.max(far[1], Math.hypot(s.plane.x, s.plane.z))];
        expect(s.plane.loop).toBe(0);
      },
    });
    expect(far[0]).toBeGreaterThan(RESCUE.great.ring - 6);
    expect(far[1]).toBeLessThan(RESCUE.great.ring + 6);
  });

  it("wakes at the third Hooray, one press for each", () => {
    let presses = 0;
    let down = false;
    const { events } = fly(
      (s) => {
        if (s.phase !== "round") return ace(s);
        const hop = s.now % 1.6 < 0.4;
        if (hop && !down) presses++;
        down = hop;
        return { ...NOTHING, hop };
      },
      { from: home() },
    );
    expect(ofType(events, "cheer").map((event) => event.n)).toEqual([1, 2, 3]);
    expect(presses).toBeLessThan(6);
    expect(ofType(events, "opens")).toHaveLength(1);
    expect(ofType(events, "party")).toHaveLength(1);
    expect(ofType(events, "opens")[0].at).toBeGreaterThanOrEqual(ofType(events, "cheer")[2].at);
    // Held down it is one press, and the next Hooray comes by itself in a while.
    const kept = fly(held({ hop: true }), { from: home() });
    const gaps = ofType(kept.events, "cheer").map((event) => event.at);
    expect(gaps).toHaveLength(3);
    expect(gaps[2] - gaps[1]).toBeGreaterThan(3);
  });

  it("keeps a press that comes too soon till the next clouds are there, and then shouts by itself", () => {
    const round = fly(ace, { from: home(), done: (s) => s.phase === "round" }).sea;
    const { great } = RESCUE;
    // One short tap right at the beginning, and one right after the first Hooray.
    let first = 0;
    const { events } = fly((s) => ({ ...NOTHING, hop: s.now - round.now < 0.2 || (s.cheers.length === 1 && s.now - s.cheers[0] < 0.2) }), {
      from: round,
      done: (s) => s.cheers.length === 2,
      look: (s) => {
        if (s.cheers.length === 0) expect(isReadyToCheer(s)).toBe(false);
        first ||= s.cheers[0] ?? 0;
      },
    });
    const [one, two] = ofType(events, "cheer");
    expect(one.at - round.now).toBeCloseTo(great.first, 1);
    expect(first).toBe(one.at);
    expect(two.at - one.at).toBeCloseTo(great.every, 1);
    // Nobody has to wait long for it, and it is long enough to be a shout each.
    for (const wait of [great.first, great.every]) {
      expect(wait).toBeGreaterThan(2);
      expect(wait).toBeLessThan(3);
    }
    expect(isReadyToCheer({ ...round, now: round.now + great.first + 0.01 })).toBe(true);
    // One press is one Hooray: the next one comes by itself, a good deal later.
    const once = fly((s) => ({ ...NOTHING, hop: s.now - round.now < 0.2 }), { from: round, done: (s) => s.cheers.length === 2 });
    const [asked, alone] = ofType(once.events, "cheer");
    expect(alone.at - asked.at).toBeCloseTo(great.byItself, 1);
    expect(isReadyToCheer(newSea(GUEST_WORLDS, 0))).toBe(false);
  });

  it("goes over to another picture as it opens its eyes: she comes in from the open sea, straight at its face, low and lower, and is over the airfield at the end", () => {
    const { events, sea } = fly(ace, { from: home(), done: (s) => s.phase === "opening" });
    expect(ofType(events, "opens")).toHaveLength(1);
    const { from, low } = RESCUE.great;
    expect(sea.plane).toMatchObject({ x: HOME_ISLET.x, z: HOME_ISLET.z + from.far, y: from.high, yaw: Math.PI });
    let was = sea.plane;
    const { sea: there } = fly(() => ({ ...NOTHING, steer: 1, hop: true }), {
      from: sea,
      look: (s) => {
        expect(Math.abs(s.plane.x)).toBeLessThan(0.5);
        expect(s.plane.z).toBeLessThanOrEqual(was.z);
        expect(s.plane.y).toBeLessThanOrEqual(was.y + 0.05);
        expect(s.plane.loop).toBe(0);
        was = s.plane;
      },
    });
    expect(there.phase).toBe("done");
    expect(Math.abs(there.plane.y - low)).toBeLessThan(0.7);
    expect(there.plane.z).toBeGreaterThan(4);
    expect(there.plane.z).toBeLessThan(20);
  });

  it("wakes by itself for whoever only watches", () => {
    const { events, sea } = fly(idle, { from: home(), most: 3 });
    expect(sea.phase).toBe("done");
    const [great] = ofType(events, "great");
    const [party] = ofType(events, "party");
    expect(party.at - great.at).toBeLessThan(24);
  });

  it("is not looked at before everybody is there", () => {
    const early = { ...newSea(GUEST_WORLDS.slice(0, 17), 0) };
    const { events } = fly((s) => handsUpTo(s.plane, { x: HOME_ISLET.x, y: 20, z: HOME_ISLET.z }), { from: early, most: 0.5 });
    expect(ofType(events, "great")).toEqual([]);
  });

  it("is the end: nothing happens any more", () => {
    const { sea } = fly(ace, { from: home() });
    const after = tickSea(sea, sea.now + 1, { ...NOTHING, hop: true });
    expect(after.events).toEqual([]);
    expect(after.state).toBe(sea);
    expect(sea.phase).toBe("done");
  });
});

describe("a moment", () => {
  it("of any length changes nothing it should not, and leaves the state before it alone", () => {
    const sea = besideIsland("forest");
    const copy = structuredClone(sea);
    tickSea(sea, 0.05, ace(sea));
    expect(sea).toEqual(copy);
    // The clock standing still, or a very long moment: a tenth of a second is made up for and no more.
    const still = tickSea(sea, 0, ace(sea)).state;
    expect(still.plane).toEqual({ ...sea.plane, pressed: still.plane.pressed });
    const late = tickSea(sea, 30, ace(sea)).state;
    expect(Math.hypot(late.plane.x - sea.plane.x, late.plane.z - sea.plane.z)).toBeLessThan(2);
    // And nobody is taken to have let go of the wheel all that time.
    expect(tickSea(sea, 30, null).state.idle).toBeLessThan(0.2);
    expect(tickSea(sea, 30, NOTHING).state.islands.forest.about).toBeLessThan(0.2);
  });

  it("knows what goes on, for whoever draws it and speaks of it", () => {
    expect(underWay(newSea([], 0))).toBeNull();
    const boarding = fly(ace, { from: besideIsland("snow"), done: (s) => s.islands.snow.stage === "boarding" }).sea;
    expect(underWay(boarding)).toBe("snow");
    expect(underWay(fly(ace, { from: boarding, done: (s) => s.islands.snow.stage === "following" }).sea)).toBeNull();
    // From where he is asked whose cloud it is until everybody is aboard: whatever comes to him belongs to that island.
    const elsewhere: string[] = [];
    let came = 0;
    fly(ace, {
      look: (sea, events, was) => {
        // While something is shown it is that island's, though the arrow points to the next one by then.
        if (sea.show && underWay(sea) !== sea.show.world) elsewhere.push(`${sea.show.kind} ${sea.show.world}: ${underWay(sea)}`);
        for (const event of events) {
          if (event.type === "near" && underWay(sea) !== event.world) elsewhere.push(`near ${event.world}`);
          if (event.type !== "pop" && event.type !== "caught") continue;
          came++;
          if (underWay(was) !== event.world) elsewhere.push(`${event.type} ${event.world}: ${underWay(was)}`);
        }
      },
    });
    expect(elsewhere).toEqual([]);
    expect(came).toBeGreaterThan(140);
  });

  it("starts every island with all of its snores and all of its little ones", () => {
    const sea = newSea([], 0);
    for (const { world } of ISLETS) {
      expect(sea.islands[world].popped).toEqual(Array(snoresOf(world)).fill(null));
      expect(sea.islands[world].caught).toEqual(littleOnesOf(world).map(() => null));
    }
  });
});
