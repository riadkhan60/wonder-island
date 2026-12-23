import { describe, expect, it } from "vitest";
import { PLAYER } from "@/game/config/player";
import { createRng, randRange } from "@/game/core/rng";
import { solids } from "@/game/world/clearance";
import { BOOST_STRIPS, HOP_LINE, LAP_LENGTH, onRoad, roadNearest, roadSpot } from "@/game/world/city/circuit";
import { WORLD } from "@/game/world/city/config";
import { BALLOON, COILS, FOOTBRIDGE, HOME, MUSIC_BOX, NPCS, PARK_GEAR, REELS, ROBOTS, ROOFS, ROOF_BRIDGES, SIGNPOST, STARS } from "@/game/world/city/layout";
import { AVENUE, BAY, CANAL, CIRCUIT, PATHS } from "@/game/world/city/sites";
import { canalDistance, coastRadius, terrainHeight } from "@/game/world/city/terrain";
import { CITY_AIR, CITY_GROUND, RACER_HOME, CITY_CUP } from "./cityDriving";
import { HOVER, HOVER_SEAT, HOVER_STAR_REACH, asHover, restingHover, stepHover, type Hover, type HoverEvent, type HoverInput, type HoverWorld } from "./hover";
import { HOVER_CUP } from "./hoverCup";
import { wrapYaw } from "./kart";

const STEP = 1 / 60;
const GO: HoverInput = { steer: 0, throttle: 1, brake: 0 };

const apart = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
const at = (x: number, z: number, yaw = 0): Hover => restingHover({ x, z, yaw }, CITY_AIR, terrainHeight(x, z));

function fly(hover: Hover, seconds: number, input: (now: Hover, t: number) => HoverInput, look: (now: Hover) => void = () => {}, world: HoverWorld = CITY_AIR): { hover: Hover; events: HoverEvent[] } {
  let now = hover;
  const events: HoverEvent[] = [];
  for (let i = 0; i < Math.round(seconds / STEP); i++) {
    const step = stepHover(now, input(now, i * STEP), STEP, world);
    now = step.hover;
    events.push(...step.events);
    look(now);
  }
  return { hover: now, events };
}

/** The wheel turned towards a point, as a child who knows where they want to go turns it. */
function towards(now: Hover, x: number, z: number): number {
  const off = wrapYaw(Math.atan2(x - now.x, z - now.z) - now.yaw);
  return Math.max(-1, Math.min(1, -off * 2));
}

/** Driven round the lap by a steady hand, looking a little way up the road. */
const lapHand = (hop: boolean) => (now: Hover): HoverInput => {
  const { along } = roadNearest(now.x, now.z);
  const spot = roadSpot(along + 7 + now.speed * 0.35, 0);
  const steer = towards(now, spot.x, spot.z);
  return { steer, throttle: Math.abs(steer) > 0.95 ? 0.6 : 1, brake: 0, hop: hop && along > HOP_LINE.from && along < HOP_LINE.edge };
};

describe("Cogwheel City as a place to drive a hover racer", () => {
  it("has everything that stands in the way: what is solid, the Copper Pot, the balloon, the signpost, the music box, the friends, the reels, the spring and the clockwork robots", () => {
    const has = (spot: { x: number; z: number }, reach: number) => CITY_AIR.obstacles.some((o) => apart(o, spot) < 1e-6 && o.reach >= reach - 1e-6);
    for (const solid of solids("city")) expect(has(solid, solid.reach), `solid at ${solid.x}, ${solid.z}`).toBe(true);
    expect(has(HOME, HOME.radius)).toBe(true);
    expect(has(BALLOON, 1)).toBe(true);
    expect(has(SIGNPOST, 0.2)).toBe(true);
    expect(has(MUSIC_BOX, 0.5)).toBe(true);
    for (const npc of NPCS) expect(has(npc, 0.6), npc.id).toBe(true);
    for (const reel of REELS) expect(has(reel, reel.radius), reel.id).toBe(true);
    for (const coil of COILS) expect(has(coil, coil.capRadius), coil.id).toBe(true);
    for (const robot of ROBOTS) expect(has(robot, 0.35), robot.id).toBe(true);
    // Getting out, Milo is kept clear of the very same things.
    expect(CITY_GROUND.obstacles).toBe(CITY_AIR.obstacles);
  });

  it("leaves the race road free of anything to bump into, from edge to edge", () => {
    for (let along = 0; along < LAP_LENGTH; along += 1) {
      for (const side of [-1, 0, 1]) {
        const spot = roadSpot(along, side * CIRCUIT.halfWidth);
        for (const thing of CITY_AIR.obstacles) expect(apart(thing, spot), `${along}, side ${side}`).toBeGreaterThan(thing.reach + 0.3);
      }
    }
  });

  it("is quickest on the race road, slower on streets and grass, slowest on the water", () => {
    for (let along = 0; along < LAP_LENGTH; along += 3) {
      const { x, z } = roadSpot(along, 0);
      expect(CITY_AIR.surface(x, z), `${along}`).toBe(canalDistance(x, z) < -0.2 ? "water" : canalDistance(x, z) > 0.2 ? "road" : CITY_AIR.surface(x, z));
    }
    expect(CITY_AIR.surface(AVENUE.x, 30)).toBe("sand");
    expect(CITY_AIR.surface(-55, CANAL.z)).toBe("water");
    expect(CITY_AIR.surface(0, coastRadius(Math.PI / 2) + 2)).toBe("water");
    expect(CITY_AIR.surface(76, 4)).toBe("sand");
  });

  it("floats over the water and never under it, and over the flat gear", () => {
    expect(CITY_AIR.floor(-60, CANAL.z, 0)).toBe(WORLD.seaLevel);
    expect(terrainHeight(-60, CANAL.z)).toBeLessThan(-0.3);
    expect(CITY_AIR.floor(PARK_GEAR.x, PARK_GEAR.z, 1.6)).toBeCloseTo(PARK_GEAR.y + PARK_GEAR.height, 6);
    const across = fly(at(PARK_GEAR.x - 9, PARK_GEAR.z, Math.PI / 2), 1.9, () => GO);
    expect(across.hover.x).toBeGreaterThan(PARK_GEAR.x + PARK_GEAR.radius);
    expect(across.events.filter((e) => e.type === "bump")).toEqual([]);
  });

  it("passes under the little bridges between the roofs, and leaves the footbridge to those who walk", () => {
    for (const bridge of ROOF_BRIDGES) {
      expect(CITY_AIR.floor(bridge.x, bridge.z, terrainHeight(bridge.x, bridge.z))).toBeCloseTo(terrainHeight(bridge.x, bridge.z), 6);
      // Seen from up there, it is something to stand on.
      expect(CITY_AIR.floor(bridge.x, bridge.z, 6)).toBeGreaterThan(5);
    }
    expect(CITY_AIR.floor(ROOFS[0].x, ROOFS[0].z, 6)).toBeGreaterThan(5.5);
    // Driven at from either end, and from the water beside it, it is never got on to.
    const { x, z, length, dirX, dirZ } = FOOTBRIDGE;
    const onDeck = (h: Hover) => Math.abs((h.x - x) * dirX + (h.z - z) * dirZ) < length / 2 - 1 && Math.abs((h.x - x) * dirZ - (h.z - z) * dirX) < 0.9;
    for (const [fromX, fromZ] of [
      [x + dirX * 14, z + dirZ * 14],
      [x - dirX * 14, z - dirZ * 14],
      [x - 7, z],
    ]) {
      const start = at(fromX, fromZ, Math.atan2(x - fromX, z - fromZ));
      const { hover, events } = fly(start, 4, () => GO, (now) => expect(onDeck(now)).toBe(false));
      expect(events.some((e) => e.type === "bump"), `from ${fromX}, ${fromZ}`).toBe(true);
      // And it comes away from it again.
      const away = fly(hover, 2.5, () => ({ steer: 0, throttle: 0, brake: 1 })).hover;
      expect(apart(away, hover)).toBeGreaterThan(5);
    }
  });

  it("stays under what it is under when it hops: nowhere in the city does a hop lift it through a deck above its head", () => {
    const through = new Map<string, string>();
    let under = 0;
    for (let x = -100; x <= 100; x += 0.5) {
      for (let z = -100; z <= 100; z += 0.5) {
        const low = CITY_AIR.floor(x, z, terrainHeight(x, z));
        const high = CITY_AIR.floor(x, z, 40);
        // On the ground, with something over it.
        if (high - low < HOVER.climb || low !== Math.max(terrainHeight(x, z), WORLD.seaLevel)) continue;
        if (CITY_AIR.obstacles.some((thing) => apart(thing, { x, z }) < thing.reach + HOVER.radius)) continue;
        under++;
        const { hover } = fly(at(x, z, 0), 2.5, (_, t) => ({ steer: 0, throttle: 0, brake: 0, hop: t > 0.2 && t < 0.4 }), (now) => {
          if (now.y > low + HOVER.float + 2.5) through.set(`${x}, ${z}`, `from ${low.toFixed(1)} up to ${now.y.toFixed(1)}`);
        });
        if (Math.abs(hover.y - low) > 1) through.set(`${x}, ${z}`, `from ${low.toFixed(1)} on to ${hover.y.toFixed(1)}`);
      }
    }
    expect(under).toBeGreaterThan(20);
    expect(through.size, [...through].slice(0, 6).join("; ")).toBe(0);
  }, 30_000);

  it("holds a hop asked for on the run-up until the bank, whichever way it comes, and nowhere else", () => {
    const south = roadSpot(HOP_LINE.edge - 6, 1);
    expect(CITY_AIR.ledge(south.x, south.z, south.yaw)).toBeCloseTo(6, 1);
    const north = roadSpot(HOP_LINE.far + 6, 1);
    expect(CITY_AIR.ledge(north.x, north.z, north.yaw + Math.PI)).toBeCloseTo(6, 1);
    // Pointing the other way, across the road, off the road, or far from the canal, it hops at once.
    expect(CITY_AIR.ledge(south.x, south.z, south.yaw + Math.PI)).toBeNull();
    expect(CITY_AIR.ledge(south.x, south.z, south.yaw + Math.PI / 2)).toBeNull();
    const beside = roadSpot(HOP_LINE.edge - 6, CIRCUIT.halfWidth + 3);
    expect(CITY_AIR.ledge(beside.x, beside.z, beside.yaw)).toBeNull();
    for (const along of [HOP_LINE.edge - 32, (HOP_LINE.edge + HOP_LINE.far) / 2, 40, 200]) {
      const spot = roadSpot(along, 0);
      expect(CITY_AIR.ledge(spot.x, spot.z, spot.yaw), `${along}`).toBeNull();
    }
  });

  it("in the Hover Cup keeps a press for the canal from where Jett calls it, the way the race goes; and is the same city otherwise", () => {
    const { world } = CITY_CUP;
    expect(CITY_AIR.keeps).toBeUndefined();
    for (let before = 0.5; before < HOVER_CUP.callAt; before += 1.5) {
      for (const side of [-3.5, 0, 3.5]) {
        const spot = roadSpot(HOP_LINE.edge - before, side);
        // As far as the road goes on to it: it may be seen at a slant.
        expect(world.ledge(spot.x, spot.z, spot.yaw), `${before} metres before it, ${side} to the side`).toBeCloseTo(before, 0);
        expect(world.ledge(spot.x, spot.z, spot.yaw + 0.8)).not.toBeNull();
        expect(world.ledge(spot.x, spot.z, spot.yaw + Math.PI)).toBeNull();
      }
    }
    for (const along of [HOP_LINE.edge - HOVER_CUP.callAt - 1.5, (HOP_LINE.edge + HOP_LINE.far) / 2, 40, 200]) {
      const spot = roadSpot(along, 0);
      expect(world.ledge(spot.x, spot.z, spot.yaw), `${along}`).toBeNull();
    }
    const back = roadSpot(HOP_LINE.far + 6, 1);
    expect(world.ledge(back.x, back.z, back.yaw + Math.PI)).toBeCloseTo(6, 1);
    // Just off the edge of the road he is over it as well as on it; and once it is pressed, it is kept a good way beside it and a little further back.
    const kept = (before: number, side: number) => {
      const spot = roadSpot(HOP_LINE.edge - before, side);
      return [world.ledge(spot.x, spot.z, spot.yaw) !== null, world.keeps!(spot.x, spot.z)];
    };
    for (const side of [CIRCUIT.halfWidth + 1.2, -CIRCUIT.halfWidth - 1.2, CIRCUIT.halfWidth + 5.5]) expect(kept(10, side), `${side}`).toEqual([true, true]);
    // The footbridge stands in the way of a hop further off to the right: from there he does not see the canal, but he has the press when he comes round it.
    const wayOver = (side: number) => {
      const spot = roadSpot(HOP_LINE.edge - 0.1, side);
      return [...kept(0.1, side), world.crossing(spot.x, spot.z) !== null];
    };
    for (const side of [CIRCUIT.halfWidth + 5.5, -CIRCUIT.halfWidth - 1.2]) expect(wayOver(side), `${side}`).toEqual([true, true, true]);
    for (const side of [-CIRCUIT.halfWidth - 2.5, -CIRCUIT.halfWidth - 5.5]) expect(wayOver(side), `${side}`).toEqual([false, true, false]);
    for (const side of [CIRCUIT.halfWidth + 7, -CIRCUIT.halfWidth - 7]) expect(wayOver(side), `${side}`).toEqual([false, true, false]);
    // However wildly he swings off the road and back on to it, right up to the water, the press is still his; but not once he has gone right away.
    for (const before of [70, 45, 20, 3]) {
      for (const side of [CIRCUIT.halfWidth + 14, -CIRCUIT.halfWidth - 14]) expect(kept(before, side), `${side} to the side, ${before} before it`).toEqual([false, true]);
    }
    for (const side of [CIRCUIT.halfWidth + 32, -CIRCUIT.halfWidth - 32]) {
      const { x, z } = roadSpot(HOP_LINE.edge - 20, side);
      expect(roadNearest(x, z).distance).toBeGreaterThan(20);
      expect(kept(20, side), `${side}`).toEqual([false, false]);
    }
    expect(kept(HOVER_CUP.callAt + 5, 0)).toEqual([false, true]);
    expect(kept(HOVER_CUP.callAt + 20, 0)).toEqual([false, false]);
    expect(kept(-0.6, 0)).toEqual([true, true]);
    expect(kept(-2, 0)).toEqual([false, false]);
    expect({ ...world, ledge: null, keeps: null }).toEqual({ ...CITY_AIR, ledge: null, keeps: null });
  });

  it("carries a hop over the canal that comes a hair too late, from just beyond the edge, standing or going, and either way round", () => {
    for (const back of [false, true]) {
      for (const late of [0.2, 0.9]) {
        for (const share of [0, 0.4, 1]) {
          const spot = roadSpot(back ? HOP_LINE.far - late : HOP_LINE.edge + late, 1);
          const start = { ...at(spot.x, spot.z, back ? spot.yaw + Math.PI : spot.yaw), speed: share * HOVER.top };
          const which = `${back ? "back" : "on"} at ${share}, ${late} beyond it`;
          expect(CITY_AIR.ledge(start.x, start.z, start.yaw), which).toBe(0);
          const { hover, events } = fly(start, 1.4, (_now, t) => ({ steer: 0, throttle: share, brake: 0, hop: t < 0.2 }));
          expect(events.filter((e) => e.type === "hop"), which).toEqual([expect.objectContaining({ over: true })]);
          expect(events.filter((e) => e.type === "splash"), which).toHaveLength(0);
          const { along } = roadNearest(hover.x, hover.z);
          expect(back ? HOP_LINE.edge - along : along - HOP_LINE.far, which).toBeGreaterThan(0.5);
        }
      }
      // Not from further out than that.
      const out = roadSpot(back ? HOP_LINE.far - 2 : HOP_LINE.edge + 2, 1);
      expect(CITY_AIR.ledge(out.x, out.z, back ? out.yaw + Math.PI : out.yaw)).toBeNull();
    }
  });

  it("carries a hop from the run-up clean over the canal, at a crawl of the pedal as at full tilt, and either way round", () => {
    for (const back of [false, true]) {
      for (const share of [0.35, 0.6, 1]) {
        const from = back ? HOP_LINE.far + 9 : HOP_LINE.edge - 9;
        const spot = roadSpot(from, -1);
        const start = { ...at(spot.x, spot.z, back ? spot.yaw + Math.PI : spot.yaw), speed: share * HOVER.top };
        const { hover, events } = fly(start, 26 / (share * HOVER.top) + 1.2, (_now, t) => ({ steer: 0, throttle: share, brake: 0, hop: t < 0.2 }));
        const which = `${back ? "back" : "on"} at ${share}`;
        expect(events.filter((e) => e.type === "hop"), which).toHaveLength(1);
        expect(events.filter((e) => e.type === "splash"), which).toHaveLength(0);
        const { along } = roadNearest(hover.x, hover.z);
        expect(back ? HOP_LINE.edge - along : along - HOP_LINE.far, which).toBeGreaterThan(1);
      }
    }
  });

  it("sets a hop over the canal down on the road beyond, whatever the wheel does on the way and however slowly it came, and either way round", () => {
    const wrong: string[] = [];
    for (const back of [false, true]) {
      for (const share of [0, 0.15, 0.4, 1]) {
        for (const side of [-3.5, 0, 3.5]) {
          for (const wheel of [-1, 0, 1]) {
            const spot = roadSpot(back ? HOP_LINE.far + 1 : HOP_LINE.edge - 1, side);
            const start = { ...at(spot.x, spot.z, back ? spot.yaw + Math.PI : spot.yaw), speed: share * HOVER.top };
            const { events } = fly(start, 2.4, (now, t) => ({ steer: now.airborne ? wheel : 0, throttle: share, brake: 0, hop: t < 0.1 }));
            // As far as it is down again; what becomes of it after that is up to whoever drives it.
            const flown = events.slice(0, events.findIndex((e) => e.type === "land") + 1);
            const land = flown[flown.length - 1];
            const down = land && roadNearest(land.x, land.z);
            const beyond = down ? (back ? HOP_LINE.edge - down.along : down.along - HOP_LINE.far) : -1;
            if (beyond < 0.2 || down!.distance > CIRCUIT.halfWidth || flown.some((e) => e.type === "splash" || e.type === "bump")) wrong.push(`${back ? "back" : "on"} at ${share}, ${side} to the side, the wheel at ${wheel}: ${beyond.toFixed(1)} beyond it, ${down?.side.toFixed(1)} to the side, ${flown.map((e) => e.type).join(", ")}`);
          }
        }
      }
    }
    expect(wrong).toEqual([]);
  });

  it("in the Hover Cup never loses a press that is kept as he comes to the canal, however wildly he is driven", () => {
    const { world } = CITY_CUP;
    const lost: string[] = [];
    let [over, across, came] = [0, 0, 0];
    for (const late of [10, 20, 26, 32]) {
      for (let seed = 1; seed <= 24; seed++) {
        const rng = createRng(seed * 131 + late);
        const spot = roadSpot(HOP_LINE.edge - randRange(rng, 40, 70), randRange(rng, -3, 3));
        const share = randRange(rng, 0.5, 1);
        const seen: Hover[] = [];
        let was: Hover = { ...restingHover({ ...spot, yaw: spot.yaw + randRange(rng, -0.5, 0.5) }, world, terrainHeight(spot.x, spot.z)), speed: share * 9 };
        // The wheel is always hard over one way or the other, and always so many steps too late.
        const wild = (now: Hover, t: number): HoverInput => {
          seen.push(now);
          const then = seen[Math.max(0, seen.length - late)];
          const { along } = roadNearest(then.x, then.z);
          const aim = roadSpot(along + 9, 0);
          return { steer: Math.sign(towards(then, aim.x, aim.z)), throttle: share, brake: 0, hop: t < 0.1 };
        };
        fly(was, 20, wild, (now) => {
          const [from, to] = [roadNearest(was.x, was.z), roadNearest(now.x, now.z)];
          const there = from.along <= HOP_LINE.edge && to.along > HOP_LINE.edge && to.along < HOP_LINE.far;
          if (there) came++;
          if (there && was.waits && world.crossing(was.x, was.z)) {
            if (now.airborne && now.crosses) over++;
            else lost.push(`${late} steps late, seed ${seed}, ${to.side.toFixed(1)} to the side`);
            if (Math.cos(now.yaw - roadSpot(to.along, 0).yaw) < 0.6) across++;
          }
          was = now;
        }, world);
      }
    }
    expect(lost).toEqual([]);
    // More than nine in ten still have it when they come there, though they have been off the road and turned across it.
    expect(over / came).toBeGreaterThan(0.9);
    expect(across).toBeGreaterThan(5);
  }, 30_000);

  it("without a hop it splashes through and comes up the other bank by itself, a little later, however gently it is driven", () => {
    const spot = roadSpot(HOP_LINE.edge - 9, 0);
    const start = { ...at(spot.x, spot.z, spot.yaw), speed: HOVER.top };
    const time = (input: HoverInput) => {
      let there = Infinity;
      let t = 0;
      fly(start, 6, () => input, (now) => {
        t += STEP;
        if (there === Infinity && roadNearest(now.x, now.z).along > HOP_LINE.far + 3) there = t;
      });
      return there;
    };
    const wet = time(GO);
    const dry = time({ ...GO, hop: true });
    expect(wet - dry).toBeGreaterThan(0.35);
    expect(wet - dry).toBeLessThan(2.5);
    const slow = fly(at(spot.x, spot.z, spot.yaw), 40, () => ({ steer: 0, throttle: 0.1, brake: 0 }));
    expect(roadNearest(slow.hover.x, slow.hover.z).along).toBeGreaterThan(HOP_LINE.far + 5);
  });

  it("comes up out of the canal anywhere along it, on either side, from a standstill", () => {
    for (let x = -72; x <= -49; x += 1.5) {
      // Not where the footbridge or the wheel stands.
      if (Math.abs(x - FOOTBRIDGE.x) < 3 || x > -52.5) continue;
      for (const yaw of [0, Math.PI]) {
        const { hover } = fly(at(x, CANAL.z, yaw), 4, (now, t) => ({ steer: t > 2 ? 0.3 : 0, throttle: 1, brake: 0 }));
        expect(canalDistance(hover.x, hover.z), `at ${x}, heading ${yaw}`).toBeGreaterThan(1);
      }
    }
  });

  it("goes round the whole lap under a steady hand without a bump, in about half a minute, catching boosts on the way", () => {
    const spot = roadSpot(-6, 0);
    let widest = 0;
    let far = 0;
    let last = -6;
    let took = 0;
    const { events } = fly(at(spot.x, spot.z, spot.yaw), 45, lapHand(true), (now) => {
      if (far > LAP_LENGTH) return;
      const { along, distance } = roadNearest(now.x, now.z);
      let by = along - ((last + LAP_LENGTH) % LAP_LENGTH);
      if (by < -LAP_LENGTH / 2) by += LAP_LENGTH;
      if (by > LAP_LENGTH / 2) by -= LAP_LENGTH;
      far += by;
      last = along;
      took += STEP;
      widest = Math.max(widest, distance);
    });
    expect(far).toBeGreaterThan(LAP_LENGTH);
    expect(took).toBeGreaterThan(26);
    expect(took).toBeLessThan(38);
    expect(widest).toBeLessThan(CIRCUIT.halfWidth);
    expect(events.filter((e) => e.type === "bump")).toEqual([]);
    expect(events.filter((e) => e.type === "splash")).toEqual([]);
    expect(events.filter((e) => e.type === "boost").length).toBeGreaterThan(1);
  });

  it("catches each star that hangs high over a road or the canal with one hop beneath it, and without a hop goes by under it", () => {
    const high = STARS.filter((star) => star.ride === "driving");
    expect(high).toHaveLength(3);
    for (const star of high) {
      const reach = (h: Hover) => Math.hypot(h.x - star.x, h.y + HOVER_SEAT - star.y, h.z - star.z);
      const road = roadNearest(star.x, star.z);
      const yaw = onRoad(star.x, star.z) && star.id !== "city-star-avenue" ? roadSpot(road.along, 0).yaw : 0;
      const from = at(star.x - Math.sin(yaw) * 20, star.z - Math.cos(yaw) * 20, yaw);
      let near = Infinity;
      fly(from, 5, () => GO, (now) => (near = Math.min(near, reach(now))));
      expect(near, `${star.id} without a hop`).toBeGreaterThan(HOVER_STAR_REACH + 0.5);
      // Hopping anywhere in a good stretch before it does it, so nobody has to be quick.
      let good = 0;
      for (let before = 2; before <= 16; before += 0.5) {
        let close = Infinity;
        fly(from, 5, (now) => ({ ...GO, hop: apart(now, star) < before && apart(now, star) > before - 1.5 }), (now) => (close = Math.min(close, reach(now))));
        if (close < PLAYER.collectRadius - 0.05) good++;
      }
      expect(good * 0.5, `${star.id}: metres of road to hop from`).toBeGreaterThanOrEqual(4);
      // And straight up from below it.
      if (terrainHeight(star.x, star.z) < 1) continue;
      let up = Infinity;
      fly(at(star.x + 0.8, star.z, yaw), 1.5, () => ({ steer: 0, throttle: 0, brake: 0, hop: true }), (now) => (up = Math.min(up, reach(now))));
      expect(up, `${star.id} from below`).toBeLessThan(PLAYER.collectRadius);
    }
  });

  it("gives the star over the canal to a child whose hands are a fifth of a second late about nine times in ten: it is caught as soon as the racer's side touches it", () => {
    const star = STARS.find((one) => one.id === "city-star-canal")!;
    const { along } = roadNearest(star.x, star.z);
    const LATE = Math.round(0.2 / STEP);
    for (const pace of [10, HOVER.top]) {
      let caught = 0;
      for (let seed = 1; seed <= 150; seed++) {
        const rng = createRng(seed);
        const spot = roadSpot(along - randRange(rng, 30, 45), randRange(rng, -3, 3));
        const from = { ...at(spot.x, spot.z, spot.yaw + randRange(rng, -0.3, 0.3)), speed: pace };
        // Hop is pressed somewhere on the last fourteen metres before the water, and held for a moment.
        const pressAt = along - HOP_LINE.edge + randRange(rng, 1, 14);
        const wanted: HoverInput[] = [];
        let pressed = Infinity, near = Infinity;
        fly(from, 6, (now) => {
          const frame = wanted.length;
          const off = wrapYaw(Math.atan2(star.x - now.x, star.z - now.z) - now.yaw);
          if (pressed === Infinity && apart(now, star) < pressAt) pressed = frame;
          wanted.push({ steer: Math.abs(off) < 0.08 ? 0 : off > 0 ? -1 : 1, throttle: now.speed < pace ? 1 : 0, brake: 0, hop: frame >= pressed && frame < pressed + 20 });
          return wanted[Math.max(0, frame - LATE)];
        }, (now) => (near = Math.min(near, Math.hypot(now.x - star.x, now.y + HOVER_SEAT - star.y, now.z - star.z))));
        if (near <= HOVER_STAR_REACH) caught++;
      }
      expect(caught / 150, `at ${pace} metres a second`).toBeGreaterThan(0.85);
    }
  });

  it("is shown a way back to the race road that it has room for itself, and not only a pony", () => {
    const { open } = CITY_CUP.ways;
    let clear = 0;
    for (const { x, z, reach } of CITY_AIR.obstacles) {
      const past = (beside: number) => open({ x: x - 4, z: z + reach + beside }, { x: x + 4, z: z + reach + beside });
      expect(past(HOVER.radius - 0.05), `by ${x.toFixed(1)}, ${z.toFixed(1)}`).toBe(false);
      if (past(HOVER.radius + 0.1)) clear++;
    }
    // By many of them there is nothing else in the way, and then it is shown the way past as near as it can go.
    expect(clear).toBeGreaterThan(40);
  });

  it("waits in a bay by the road, with its nose along a clear way out to the race", () => {
    expect(RACER_HOME).toEqual({ x: BAY.x, z: BAY.z, yaw: BAY.yaw });
    expect(apart(RACER_HOME, NPCS.find((npc) => npc.id === "jett")!)).toBeLessThan(9);
    for (const thing of CITY_AIR.obstacles) expect(apart(thing, RACER_HOME)).toBeGreaterThan(thing.reach + HOVER.radius + 1);
  });

  it("can be driven down the middle of every street", () => {
    for (const { points, half } of PATHS) {
      for (let i = 0; i + 1 < points.length; i++) {
        const [a, b] = [points[i], points[i + 1]];
        const length = Math.hypot(b.x - a.x, b.z - a.z);
        for (let s = 0; s <= length; s += 0.5) {
          const [x, z] = [a.x + ((b.x - a.x) * s) / length, a.z + ((b.z - a.z) * s) / length];
          for (const thing of CITY_AIR.obstacles) expect(apart(thing, { x, z }), `street at ${x.toFixed(1)}, ${z.toFixed(1)}, ${half} wide`).toBeGreaterThan(thing.reach + HOVER.radius);
        }
      }
    }
  });

  it("is never lost: from anywhere it can be, turned towards the race road and let go, or backed off first, it gets there", () => {
    const rng = createRng(3);
    let tried = 0;
    while (tried < 120) {
      const [x, z] = [randRange(rng, -88, 88), randRange(rng, -88, 88)];
      if (terrainHeight(x, z) < WORLD.deepWaterLimit + 0.1) continue;
      if (CITY_AIR.obstacles.some((thing) => apart(thing, { x, z }) < thing.reach + HOVER.radius)) continue;
      if (CITY_AIR.floor(x, z, 9) > terrainHeight(x, z) + 1) continue;
      tried++;
      let reached = false;
      let stuck = 0;
      let back = 0;
      let way = 1;
      let now = at(x, z, randRange(rng, -3, 3));
      for (let t = 0; t < 60 && !reached; t += STEP) {
        const road = roadNearest(now.x, now.z);
        const goal = roadSpot(road.along, 0);
        // A child who runs into something backs off a little, points past it and goes on.
        if (back > 0) back -= STEP;
        else if (Math.abs(now.speed) < 1 && t > 1) stuck += STEP;
        else stuck = 0;
        if (stuck > 0.5) {
          stuck = 0;
          back = 2.4;
          way = -way;
        }
        const input: HoverInput = back > 1.4 ? { steer: way, throttle: 0, brake: 1 } : back > 0 ? { steer: 0, throttle: 1, brake: 0 } : { steer: towards(now, goal.x, goal.z), throttle: 0.7, brake: 0 };
        now = asHover(stepHover(now, input, STEP, CITY_AIR).hover);
        reached = onRoad(now.x, now.z);
      }
      expect(reached, `from ${x.toFixed(1)}, ${z.toFixed(1)}: got to ${now.x.toFixed(1)}, ${now.z.toFixed(1)}`).toBe(true);
    }
  }, 60_000);

  it("lays each boost strip on the road itself, where a racer feels it", () => {
    BOOST_STRIPS.forEach((strip, i) => {
      const spot = roadSpot(strip.along + strip.length / 2, strip.side);
      expect(CITY_AIR.strip(spot.x, spot.z)).toBe(i);
      expect(CITY_AIR.surface(spot.x, spot.z)).toBe("road");
    });
  });
});

describe("the race road, as the friends go round it on their rails", () => {
  it("is as high as the ground under it says, right across its width: level all the way but for the canal", () => {
    for (let s = 0.2; s < LAP_LENGTH; s += 1.3) {
      for (const side of [-4.2, 0, 4.2]) {
        const spot = roadSpot(s, side);
        expect(Math.abs(CITY_CUP.height(s) - CITY_AIR.floor(spot.x, spot.z, 2)), `${s}, ${side}`).toBeLessThan(0.12);
      }
      if (s < HOP_LINE.edge - 1 || s > HOP_LINE.far + 1) expect(Math.abs(CITY_CUP.height(s) - CITY_CUP.height(0)), `${s}`).toBeLessThan(0.06);
    }
    expect(CITY_CUP.height((HOP_LINE.edge + HOP_LINE.far) / 2)).toBe(WORLD.seaLevel);
  });

  it("has its boost strips where the ground has them", () => {
    let on = 0;
    for (let s = 0.17; s < LAP_LENGTH; s += 0.9) {
      for (const side of [-3.8, -2.2, -0.4, 1, 2.4, 3.9]) {
        const spot = roadSpot(s, side);
        expect(CITY_CUP.strip(s, side), `${s}, ${side}`).toBe(CITY_AIR.strip(spot.x, spot.z));
        if (CITY_CUP.strip(s, side) >= 0) on++;
      }
    }
    expect(on).toBeGreaterThan(20);
  });
});
