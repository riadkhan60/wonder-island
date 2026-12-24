import { describe, expect, it } from "vitest";
import { TAU, angleDelta } from "@/game/core/math";
import { createRng } from "@/game/core/rng";
import { asPlane, PLANE, stepPlane, type Plane } from "@/game/logic/plane";
import { ALL_WORLDS, getWorld } from "@/game/world/worlds";
import { GUEST_WORLDS } from "./cast";
import { BOAT, CANOPY, HOME_ISLET, HOME_LID, ISLETS, LANDMARKS, LID, SEA, SEA_SKY, SEA_WORLD, boatPlace, inTheAir, isletAt, isletHeight, isletShore, lidHeight, seaHeight, seaSky, wayTo } from "./sea";

const away = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);

describe("the wide sea", () => {
  it("has the eighteen islands in two rings about the airfield, the first straight ahead of him", () => {
    expect(ISLETS.map((islet) => islet.world)).toEqual(GUEST_WORLDS);
    const far = ISLETS.map((islet) => Math.round(Math.hypot(islet.x, islet.z)));
    expect(far.slice(0, 7)).toEqual(Array(7).fill(SEA.rings[0]));
    expect(far.slice(7)).toEqual(Array(11).fill(SEA.rings[1]));
    expect(HOME_ISLET).toMatchObject({ x: 0, z: 0 });
    const [forest] = ISLETS;
    const ahead = Math.atan2(forest.x - SEA.start.x, forest.z - SEA.start.z);
    expect(Math.abs(angleDelta(SEA.start.yaw, ahead))).toBeLessThan(0.02);
  });

  it("goes round once and then once more, so that the next island is never far", () => {
    for (let i = 1; i < ISLETS.length; i++) {
      expect(away(ISLETS[i - 1], ISLETS[i]), ISLETS[i].world).toBeLessThan(150);
    }
  });

  it("keeps every island well apart from the others, from home and from the edge of the sky", () => {
    for (const islet of ISLETS) {
      for (const other of ISLETS) if (other !== islet) expect(away(islet, other), `${islet.world} and ${other.world}`).toBeGreaterThan(104);
      expect(away(islet, HOME_ISLET), islet.world).toBeGreaterThan(100);
      expect(SEA_SKY.edge - PLANE.edgeEase - Math.hypot(islet.x, islet.z), islet.world).toBeGreaterThan(50);
    }
  });

  it("gives every island its own shore, land inside it and shallows all round", () => {
    for (const islet of [HOME_ISLET, ...ISLETS]) {
      for (let i = 0; i < 24; i++) {
        const angle = (i / 24) * TAU;
        const shore = isletShore(islet, angle);
        const at = (d: number) => seaHeight(islet.x + Math.cos(angle) * d, islet.z + Math.sin(angle) * d);
        const name = `${islet.world} at ${i}`;
        expect(Math.abs(shore / islet.radius - 1), name).toBeLessThan(0.2);
        expect(Math.abs(at(shore)), name).toBeLessThan(0.05);
        expect(at(shore - 4), name).toBeGreaterThan(0.3);
        expect(at(shore + 6), name).toBeLessThan(-0.6);
        expect(at(shore + 6), name).toBeGreaterThan(-2.4);
        expect(at(shore + 24), name).toBe(SEA.bed);
      }
    }
    expect(seaHeight(60, 60)).toBe(SEA.bed);
    // Where the real island has a cape or a bay, the small one has one too.
    const angles = Array.from({ length: 48 }, (_, i) => (i / 48) * TAU);
    for (const islet of ISLETS) {
      const real = angles.map(getWorld(islet.world).coastRadius);
      const small = angles.map((angle) => isletShore(islet, angle));
      const [cape, bay] = [real.indexOf(Math.max(...real)), real.indexOf(Math.min(...real))];
      if (real[cape] / real[bay] > 1.02) expect(small[cape] / small[bay], islet.world).toBeGreaterThan(1.02);
    }
    expect(ISLETS.filter((islet) => isletShore(islet, 0) !== isletShore(islet, 2)).length).toBe(18);
  });

  it("draws the land of every island after the real one", () => {
    // The snowy mountain is the highest thing of Breezy Peaks.
    const peaks = ISLETS.find((islet) => islet.world === "peaks")!;
    let top = -Infinity;
    for (let x = -18; x <= 18; x++) for (let z = -18; z <= 18; z++) top = Math.max(top, isletHeight(peaks, x, z));
    expect(top).toBeGreaterThan(LID.top + 3);
    // Nowhere else does a hill come up through the cloud.
    for (const islet of ISLETS) {
      if (islet === peaks) continue;
      for (let x = -18; x <= 18; x += 2) for (let z = -18; z <= 18; z += 2) expect(isletHeight(islet, x, z), islet.world).toBeLessThan(LID.top - 4);
    }
  });

  it("lets the highest thing of every island stick out of its cloud", () => {
    expect(Object.keys(LANDMARKS)).toEqual(GUEST_WORLDS);
    for (const { world, radius } of ISLETS) {
      const mark = LANDMARKS[world as keyof typeof LANDMARKS];
      expect(mark.top, world).toBeGreaterThanOrEqual(LID.top + 3.5);
      expect(mark.top, world).toBeLessThanOrEqual(SEA_SKY.ceiling - 12);
      expect(Math.hypot(mark.x, mark.z) + mark.radius, world).toBeLessThan(radius - 1);
      expect(mark.says.length, world).toBeGreaterThan(4);
    }
    // Each is something else.
    expect(new Set(Object.values(LANDMARKS).map((mark) => mark.says)).size).toBe(18);
    expect(LID.radius).toBeGreaterThan(14);
  });

  it("has a place beside every island where its cloud can wait, clear of the island and of whatever sticks out of it", () => {
    for (const islet of ISLETS) {
      const boat = boatPlace(islet);
      const mark = LANDMARKS[islet.world];
      expect(away(boat, islet), islet.world).toBeCloseTo(BOAT.far, 5);
      expect(away(boat, islet) - BOAT.radius, islet.world).toBeGreaterThan(islet.radius * 1.16 + 3);
      expect(away(boat, { x: islet.x + mark.x, z: islet.z + mark.z }) - BOAT.radius - mark.radius, islet.world).toBeGreaterThan(9);
      // On the side of the airfield.
      expect(away(boat, HOME_ISLET), islet.world).toBeLessThan(away(islet, HOME_ISLET));
      expect(boat.y, islet.world).toBe(BOAT.deck);
    }
  });

  it("knows which island a point is near, and which way a place lies", () => {
    for (const islet of [HOME_ISLET, ...ISLETS]) {
      expect(isletAt(islet.x + 20, islet.z - 20)?.world).toBe(islet.world);
      expect(isletAt(islet.x, islet.z + islet.radius + 45)?.world).not.toBe(islet.world);
    }
    expect(wayTo({ x: 1, z: 1 }, { x: 1, z: 6 })).toEqual({ yaw: 0, far: 5 });
    expect(wayTo({ x: 0, z: 0 }, { x: 3, z: 0 })).toEqual({ yaw: Math.PI / 2, far: 3 });
  });

  it("lets a cloud lie over its whole island, as high in the middle and round at the rim", () => {
    for (const [islet, lid] of [[HOME_ISLET, HOME_LID], [ISLETS[4], LID]] as const) {
      expect(lidHeight(islet, 0)).toBe(lid.top);
      expect(lidHeight(islet, lid.radius * 0.55)).toBe(lid.top);
      expect(lidHeight(islet, islet.radius)).toBeGreaterThan(1);
      expect(lidHeight(islet, lid.radius + 2)).toBe(0);
      let was = Infinity;
      for (let far = 0; far < lid.radius + 4; far += 0.5) {
        expect(lidHeight(islet, far)).toBeLessThanOrEqual(was);
        was = lidHeight(islet, far);
      }
    }
  });

  it("is a world to the water and the sky, and in no list of worlds", () => {
    expect(ALL_WORLDS).not.toContain(SEA_WORLD);
    expect(getWorld("airfield")).not.toBe(SEA_WORLD);
    expect(SEA_WORLD.stars).toEqual([]);
    expect(SEA_WORLD.npcs).toEqual([]);
    expect(SEA_WORLD.config.size / 2).toBeGreaterThan(SEA_SKY.edge);
    const grid = SEA_WORLD.heightGrid();
    expect(grid.heights.length).toBe((SEA_WORLD.config.segments + 1) ** 2);
    const [forest] = ISLETS;
    expect(SEA_WORLD.groundHeight(forest.x, forest.z)).toBeGreaterThan(0.5);
    expect(SEA_WORLD.groundHeight(60, 60)).toBe(SEA.bed);
  });
});

describe("flying over it", () => {
  const start = () => inTheAir(SEA.start);

  it("begins in the air, at her easy pace, over the great cloud at home", () => {
    const plane = start();
    expect(plane).toMatchObject({ airborne: true, speed: PLANE.cruise, x: SEA.start.x, y: SEA.start.y, z: SEA.start.z, level: SEA.start.y, lift: 0 });
    expect(asPlane(plane)).toEqual(plane);
    expect(plane.y).toBeGreaterThan(20);
  });

  const EVERYBODY_ASLEEP = SEA_SKY;
  const EVERYBODY_BOARDING = seaSky({ asleep: () => false, boat: () => true });
  const EVERYBODY_AWAY = seaSky({ asleep: () => false, boat: () => false });

  it("changes with every cloud that gets up", () => {
    const [forest] = ISLETS;
    // On her way over the island she is held over the cloud, and afterwards over the tree tops.
    const at = [forest.x + 10, forest.z] as const;
    expect(EVERYBODY_ASLEEP.top(...at)).toBe(LID.top);
    const ground = isletHeight(forest, 10, 0);
    expect(EVERYBODY_AWAY.top(...at)).toBeCloseTo(ground + CANOPY, 1);
    expect(EVERYBODY_AWAY.top(...at)).toBeLessThan(LID.top - 1);
    // A cloud that takes everybody aboard is in her way, and she can fly over it.
    const boat = boatPlace(forest);
    expect(EVERYBODY_BOARDING.rounds).toHaveLength(36);
    expect(EVERYBODY_BOARDING.rounds.some((thing) => away(thing, boat) < 0.01 && thing.over && thing.top === BOAT.top)).toBe(true);
    expect(EVERYBODY_AWAY.rounds).toHaveLength(18);
    // The airfield's great cloud sleeps on till it is woken.
    expect(EVERYBODY_ASLEEP.top(0, 0)).toBe(HOME_LID.top);
    expect(EVERYBODY_AWAY.top(150, 150)).toBe(0);
  });

  it.each([
    ["everybody is asleep", EVERYBODY_ASLEEP],
    ["everybody climbs aboard", EVERYBODY_BOARDING],
    ["everybody has gone", EVERYBODY_AWAY],
  ])("never brings her down and never lets her touch anything, wherever she is flown, when %s", (_, sky) => {
    const faults: string[] = [];
    for (let seed = 1; seed <= 90; seed++) {
      const rng = createRng(seed);
      const islet = ISLETS[seed % ISLETS.length];
      const from = rng() * TAU;
      // Every other one is flown right at an island, low down.
      const aimed = seed % 2 === 0;
      const far = 40 + rng() * 30;
      let plane: Plane = aimed
        ? inTheAir({ x: islet.x + Math.sin(from) * far, y: 3 + rng() * 14, z: islet.z + Math.cos(from) * far, yaw: from + Math.PI + (rng() - 0.5) * 0.5 })
        : start();
      let input = { steer: 0, throttle: 0, brake: 0, hop: false };
      for (let t = 0; t < 40; t += 1 / 30) {
        if (rng() < 0.03) input = { steer: Math.round(rng() * 2 - 1), throttle: rng() < 0.3 ? 1 : 0, brake: rng() < 0.5 ? 1 : 0, hop: rng() < 0.2 };
        const { plane: next, events } = stepPlane(plane, input, 1 / 30, sky);
        plane = next;
        const where = `flight ${seed} at ${t.toFixed(1)} (${plane.x.toFixed(0)}, ${plane.y.toFixed(1)}, ${plane.z.toFixed(0)})`;
        if (!plane.airborne || events.some((event) => event.type === "land" || event.type === "bump")) faults.push(`${where}: came down`);
        if (Math.hypot(plane.x, plane.z) > sky.edge) faults.push(`${where}: out of the sky`);
        if (plane.y > sky.ceiling) faults.push(`${where}: too high`);
        if (plane.y < Math.max(0, seaHeight(plane.x, plane.z)) + 0.2) faults.push(`${where}: in the sea or the land`);
        for (const thing of sky.rounds) if (away(plane, thing) < thing.radius && plane.y < thing.top - 0.05) faults.push(`${where}: inside something`);
      }
    }
    expect(faults.slice(0, 5)).toEqual([]);
  });

  it("lets her skim the water between the islands", () => {
    let plane = inTheAir({ x: 60, y: 12, z: 60, yaw: 0.8 });
    for (let t = 0; t < 4; t += 1 / 30) plane = stepPlane(plane, { steer: 0, throttle: 0, brake: 1 }, 1 / 30, SEA_SKY).plane;
    expect(plane.y).toBeLessThan(2.6);
    expect(plane.airborne).toBe(true);
  });
});
