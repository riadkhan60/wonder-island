import { describe, expect, it } from "vitest";
import { LANDING_LEAVES, LANDING_POTS, LILY_PADS, STAIR_POTS, supportHeight } from "@/game/world/garden/layout";
import { coastRadius, terrainHeight, terrainSlopeDegrees } from "@/game/world/garden/terrain";
import {
  FLYING,
  hopOffShimmer,
  hopOnShimmer,
  nearShimmer,
  setDownPlace,
  standsWell,
  startShimmer,
  tickShimmer,
  type AirWorld,
  type FlightHands,
  type ShimmerEvent,
  type ShimmerState,
} from "./dragonflyFlight";
import { GARDEN_AIR } from "./gardenAir";

const STILL: FlightHands = { go: 0, turn: 0, lift: 0 };
const FRAME = 1 / 30;
const START = LANDING_LEAVES[0];

/** Open air over level ground, with nothing in it but what a test puts there. */
function openAir(rounds: AirWorld["rounds"] = []): AirWorld {
  return { support: () => 0, standing: () => 0, edge: () => 1000, rounds, landings: [{ x: 0, y: 0, z: 0 }, { x: 100, y: 0, z: 0 }] };
}

/** Flies for a while with the same hands, and gives back everything that happened. */
function fly(state: ShimmerState, seconds: number, hands: FlightHands | null, world: AirWorld, milo = { x: state.x, z: state.z }) {
  const events: ShimmerEvent[] = [];
  let s = state;
  for (let t = 0; t < seconds; t += FRAME) {
    const step = tickShimmer(s, s.time + FRAME, hands, world, milo);
    s = step.state;
    events.push(...step.events);
  }
  return { state: s, events };
}

/** Shimmer in the air at a place, with Milo on her back. */
function aloft(at: { x: number; y: number; z: number; yaw?: number }): ShimmerState {
  return { ...startShimmer({ x: at.x, y: 0, z: at.z }, 0), mode: "flying", x: at.x, y: at.y, z: at.z, yaw: at.yaw ?? 0 };
}

describe("flying Shimmer", () => {
  it("goes the way she faces, up when asked and down when asked", () => {
    const ahead = fly(aloft({ x: 0, y: 5, z: 0, yaw: Math.PI / 2 }), 2, { ...STILL, go: 1 }, openAir()).state;
    expect(ahead.x).toBeGreaterThan(8);
    expect(Math.abs(ahead.z)).toBeLessThan(0.01);
    expect(ahead.y).toBeCloseTo(5, 5);
    expect(ahead.speed).toBeLessThanOrEqual(FLYING.top);
    expect(fly(ahead, 1, { ...STILL, lift: 1 }, openAir()).state.y).toBeGreaterThan(7);
    expect(fly(ahead, 1, { ...STILL, lift: -1 }, openAir()).state.y).toBeLessThan(3);
    // Pulled back she drifts backwards, slowly, so she can always leave a corner.
    const back = fly(aloft({ x: 0, y: 5, z: 0 }), 2, { ...STILL, go: -1 }, openAir()).state;
    expect(back.z).toBeLessThan(-1);
    expect(back.speed).toBeGreaterThan(-FLYING.top / 2);
  });

  it("turns right for a push to the right, whether she is moving or hovering, and leans into it", () => {
    // Facing north (yaw PI), east is to the right.
    const turned = fly(aloft({ x: 0, y: 5, z: 0, yaw: Math.PI }), 0.8, { ...STILL, turn: 1 }, openAir()).state;
    expect(Math.sin(turned.yaw)).toBeGreaterThan(0.8);
    expect(turned.lean).toBeGreaterThan(0.2);
    const left = fly(aloft({ x: 0, y: 5, z: 0, yaw: Math.PI }), 0.8, { ...STILL, turn: -1 }, openAir()).state;
    expect(Math.sin(left.yaw)).toBeLessThan(-0.8);
    expect(left.lean).toBeLessThan(-0.2);
  });

  it("slows to a hover and comes level when let go", () => {
    const going = fly(aloft({ x: 0, y: 6, z: 0 }), 2, { go: 1, turn: 1, lift: 1 }, openAir()).state;
    const rest = fly(going, 3, STILL, openAir()).state;
    expect(rest.speed).toBe(0);
    expect(rest.climb).toBe(0);
    expect(Math.abs(rest.lean)).toBeLessThan(0.01);
    const later = fly(rest, 3, STILL, openAir()).state;
    expect([later.x, later.y, later.z, later.yaw]).toEqual([rest.x, rest.y, rest.z, rest.yaw]);
    expect(later.mode).toBe("flying");
  });

  it("hovers by herself while the child's hands are busy with something else", () => {
    const going = fly(aloft({ x: 0, y: 6, z: 0 }), 2, { ...STILL, go: 1 }, openAir()).state;
    expect(fly(going, 3, null, openAir()).state.speed).toBe(0);
  });

  it("never sinks into what is below her, nor climbs past the top of her sky", () => {
    const low = fly(aloft({ x: 0, y: 5, z: 0 }), 5, { ...STILL, lift: -1 }, openAir()).state;
    expect(low.y).toBeCloseTo(FLYING.hover, 2);
    const high = fly(low, 10, { ...STILL, lift: 1 }, openAir()).state;
    expect(high.y).toBeLessThanOrEqual(FLYING.ceiling);
    expect(high.y).toBeGreaterThan(FLYING.ceiling - 1);
    // Over the sea it is the water she keeps above, and over a pot its top.
    for (const place of [{ x: 0, z: 96 }, { x: LANDING_POTS[0].x, z: LANDING_POTS[0].z }, { x: LILY_PADS[2].x, z: LILY_PADS[2].z }]) {
      const over = fly(aloft({ ...place, y: 12 }), 6, { ...STILL, lift: -1 }, GARDEN_AIR).state;
      expect(over.y).toBeCloseTo(Math.max(0, supportHeight(over.x, over.z)) + FLYING.hover, 1);
    }
  });

  it("takes no more than a moment of a long gap between two frames", () => {
    const going = fly(aloft({ x: 0, y: 6, z: 0 }), 2, { ...STILL, go: 1 }, openAir()).state;
    const after = tickShimmer(going, going.time + 60, { ...STILL, go: 1 }, openAir(), going).state;
    expect(Math.hypot(after.x - going.x, after.z - going.z)).toBeLessThan(1.5);
    // A clock put back does nothing at all.
    expect(tickShimmer(going, going.time - 5, { ...STILL, go: 1 }, openAir(), going).state).toEqual({ ...going, time: going.time - 5 });
  });
});

describe("what is in Shimmer's way", () => {
  const stem = { x: 0, z: 10, radius: 0.3, bottom: -1, top: 8 };
  const head = { x: 0, z: 10, radius: 2, bottom: 7, top: 9 };

  it("slides her softly round a stem, says so once, and never stops her for good", () => {
    const { state, events } = fly(aloft({ x: 0.2, y: 3, z: 0 }), 4, { ...STILL, go: 1 }, openAir([stem]));
    expect(state.z).toBeGreaterThan(14);
    expect(events.filter((e) => e.type === "brush")).toHaveLength(1);
  });

  it("is never left standing against a stem that is dead ahead", () => {
    const { state } = fly(aloft({ x: 0, y: 3, z: 0 }), 6, { ...STILL, go: 1 }, openAir([stem]));
    expect(state.z).toBeGreaterThan(14);
  });

  it("lets her over a flower's head and under it", () => {
    for (const y of [10.5, 4]) {
      const { state, events } = fly(aloft({ x: 1.5, y, z: 0 }), 3, { ...STILL, go: 1 }, openAir([stem, head]));
      expect(events).toEqual([]);
      expect(state.y).toBe(y);
    }
  });

  it("holds her under a flower's head she rises into, and slides her out from under it", () => {
    const { state } = fly(aloft({ x: 1.4, y: 3, z: 10 }), 8, { ...STILL, lift: 1 }, openAir([stem, head]));
    expect(state.y).toBeGreaterThan(9);
  });

  it("leaves her inside nothing, whichever way she is flown through the real garden", () => {
    for (let i = 0; i < 16; i++) {
      let s = aloft({ x: 0, y: 4 + (i % 4), z: 40, yaw: (i * Math.PI) / 8 });
      for (let k = 0; k < 40; k++) {
        const hands = { go: 1, turn: Math.sin(k * 0.9 + i) * 0.7, lift: Math.sin(k * 0.5 + i * 2) };
        s = fly(s, 0.5, hands, GARDEN_AIR).state;
        for (const r of GARDEN_AIR.rounds) {
          const inside = Math.hypot(r.x - s.x, r.z - s.z) < r.radius + FLYING.body - 0.12;
          const level = s.y - FLYING.below < r.top - 0.12 && s.y + FLYING.above > r.bottom + 0.12;
          expect(inside && level, `flight ${i} at ${s.x.toFixed(1)},${s.y.toFixed(1)},${s.z.toFixed(1)}`).toBe(false);
        }
        expect(s.y).toBeGreaterThan(Math.max(0, terrainHeight(s.x, s.z)));
        expect(Math.hypot(s.x, s.z)).toBeLessThanOrEqual(GARDEN_AIR.edge(s.x, s.z) + 0.01);
      }
    }
  }, 60_000);

  it("turns her softly home at the edge of the sky, whoever holds on straight ahead", () => {
    for (let i = 0; i < 12; i++) {
      const yaw = (i * Math.PI) / 6;
      const { state, events } = fly(aloft({ x: 0, y: 14, z: 0, yaw }), 30, { ...STILL, go: 1 }, GARDEN_AIR);
      expect(events.some((e) => e.type === "edge")).toBe(true);
      // She goes on flying: back over the land, not standing at the edge.
      expect(state.speed).toBeGreaterThan(5);
      let furthest = 0;
      let s = state;
      for (let k = 0; k < 20; k++) {
        s = fly(s, 0.5, { ...STILL, go: 1 }, GARDEN_AIR).state;
        furthest = Math.max(furthest, Math.hypot(s.x - state.x, s.z - state.z));
      }
      expect(furthest).toBeGreaterThan(15);
    }
  }, 60_000);
});

describe("getting on and off", () => {
  it("waits on her own leaf by the teapot, and lets Milo on when he stands by her", () => {
    const waiting = startShimmer(START, 0);
    expect(waiting).toMatchObject({ mode: "parked", x: START.x, z: START.z });
    expect(nearShimmer(waiting, { x: START.x + 2, y: START.y, z: START.z })).toBe(true);
    expect(nearShimmer(waiting, { x: START.x + 6, y: START.y, z: START.z })).toBe(false);
    // Not from the ground while she waits high up beside a pot.
    expect(nearShimmer({ ...waiting, y: START.y + 6 }, { x: START.x, y: START.y, z: START.z })).toBe(false);
    const on = hopOnShimmer(waiting, 100);
    expect(on.state.mode).toBe("flying");
    expect(on.events).toEqual([{ type: "in" }]);
    expect(hopOnShimmer(on.state, 101).events).toEqual([]);
    // She lifts off a little by herself, so a child sees at once that this is flying.
    const up = fly(on.state, 2, STILL, GARDEN_AIR).state;
    expect(up.y).toBeGreaterThan(waiting.y + 0.8);
  });

  it("sets Milo down right where they are when he can stand there", () => {
    const place = setDownPlace({ x: START.x, y: 9, z: START.z }, GARDEN_AIR);
    expect(Math.hypot(place.x - START.x, place.z - START.z)).toBeLessThan(0.01);
    const pot = LANDING_POTS[1];
    const onPot = setDownPlace({ x: pot.x + 0.5, y: 12, z: pot.z }, GARDEN_AIR);
    expect(onPot.y).toBeCloseTo(pot.y + pot.height, 5);
    const pad = LILY_PADS[3];
    expect(setDownPlace({ x: pad.x, y: 6, z: pad.z }, GARDEN_AIR).y).toBeCloseTo(pad.y + pad.height, 5);
  });

  it("comes down gently, sets him down, and hovers beside him", () => {
    const off = hopOffShimmer(aloft({ x: 2, y: 9, z: 40 }), GARDEN_AIR);
    expect(off.state.mode).toBe("landing");
    let last = off.state.y;
    let s = off.state;
    const events: ShimmerEvent[] = [];
    for (let t = 0; t < 12 && s.mode === "landing"; t += FRAME) {
      const step = tickShimmer(s, s.time + FRAME, null, GARDEN_AIR, s);
      expect(Math.abs(step.state.y - last)).toBeLessThan(0.5);
      last = step.state.y;
      s = step.state;
      events.push(...step.events);
    }
    const out = events.find((e) => e.type === "out");
    if (!out || out.type !== "out") throw new Error("Milo was not set down");
    expect(out.y).toBeCloseTo(supportHeight(out.x, out.z), 5);
    expect(s.mode).toBe("parked");
    expect(nearShimmer(s, out)).toBe(true);
    // Beside him, not on top of him.
    expect(Math.hypot(s.x - out.x, s.z - out.z)).toBeGreaterThan(1.2);
  });

  it("finds a good place to stand from anywhere at all over the island and the sea", () => {
    for (let x = -112; x <= 112; x += 4) {
      for (let z = -112; z <= 112; z += 4) {
        const place = setDownPlace({ x, y: 10, z }, GARDEN_AIR);
        const at = `from ${x},${z} to ${place.x.toFixed(1)},${place.z.toFixed(1)}`;
        expect(standsWell(place.x, place.z, GARDEN_AIR), at).toBe(true);
        expect(place.y, at).toBeCloseTo(supportHeight(place.x, place.z), 5);
        // Nothing he could be set down inside of, nor anything over him that she would come down through.
        for (const r of GARDEN_AIR.rounds) {
          if (r.top > place.y + 0.3) expect(Math.hypot(r.x - place.x, r.z - place.z), at).toBeGreaterThan(r.radius + 0.5);
        }
        // Dry: on land, or on a pad, a pot or the bridge.
        expect(place.y, at).toBeGreaterThan(0.1);
        const onStep = [...LILY_PADS, ...STAIR_POTS, ...LANDING_POTS].some((s) => Math.hypot(s.x - place.x, s.z - place.z) < s.radius);
        if (!onStep && place.y === terrainHeight(place.x, place.z)) expect(terrainSlopeDegrees(place.x, place.z), at).toBeLessThan(35);
        expect(Math.hypot(place.x, place.z), at).toBeLessThan(coastRadius(Math.atan2(place.z, place.x)));
      }
    }
  }, 60_000);

  it("always gets there: every landing ends with Milo on his feet within a few moments", () => {
    for (let i = 0; i < 40; i++) {
      const x = Math.sin(i * 2.4) * 2.4 * i;
      const z = Math.cos(i * 2.4) * 2.4 * i;
      const off = hopOffShimmer(aloft({ x, y: 3 + (i % 9), z }), GARDEN_AIR);
      const { state, events } = fly(off.state, 14, null, GARDEN_AIR, off.state);
      expect(state.mode, `from ${x.toFixed(0)},${z.toFixed(0)}`).toBe("parked");
      expect(events.filter((e) => e.type === "out")).toHaveLength(1);
    }
  }, 60_000);

  it("takes no steering while she lands, and no second asking", () => {
    const off = hopOffShimmer(aloft({ x: 2, y: 9, z: 40 }), GARDEN_AIR).state;
    expect(hopOffShimmer(off, GARDEN_AIR)).toEqual({ state: off, events: [] });
    const steered = fly(off, 0.5, { go: 1, turn: 1, lift: 1 }, GARDEN_AIR).state;
    expect(steered).toEqual(fly(off, 0.5, null, GARDEN_AIR).state);
  });
});

describe("coming to Milo", () => {
  it("stays where she is while he is near", () => {
    const s = startShimmer(START, 0);
    expect(fly(s, 5, null, GARDEN_AIR, { x: START.x + 8, z: START.z }).state).toMatchObject({ mode: "parked", x: s.x, z: s.z });
  });

  it("flies to the landing leaf nearest him once he has walked far off", () => {
    for (const leaf of LANDING_LEAVES.slice(1)) {
      const milo = { x: leaf.x + 2, z: leaf.z + 1 };
      const events: ShimmerEvent[] = [];
      let state = startShimmer(START, 0);
      for (let t = 0; t < 30; t += FRAME) {
        const step = tickShimmer(state, state.time + FRAME, null, GARDEN_AIR, milo);
        state = step.state;
        events.push(...step.events);
        // She goes over the flowers, not through them.
        const { x, y, z } = state;
        expect(GARDEN_AIR.rounds.some((r) => Math.hypot(r.x - x, r.z - z) < r.radius + 0.3 && r.bottom < y && r.top > y), `${leaf.id} at ${x},${y},${z}`).toBe(false);
      }
      expect(events.filter((e) => e.type === "come"), leaf.id).toHaveLength(1);
      expect(state.mode, leaf.id).toBe("parked");
      expect(Math.hypot(state.x - leaf.x, state.z - leaf.z), leaf.id).toBeLessThan(0.1);
    }
  }, 30_000);

  it("does not leave a nearer place for a leaf that is further from him", () => {
    const beside = { ...startShimmer({ x: 78, y: 1, z: 10 }, 0) };
    // Milo is further off than usual, but no leaf is nearer to him than she is.
    const { state } = fly(beside, 5, null, openAir(), { x: 60, z: 40 });
    expect(state.mode).toBe("parked");
    expect(state.x).toBe(78);
  });
});

describe("Bert's painting board", () => {
  it("is flown over or round, never through, wherever along it she comes", () => {
    for (const across of [-2.9, -2, -1, 0, 1, 2, 2.9]) {
      for (const [from, yaw, up] of [[7, Math.PI, 2.4], [-7, 0, 2.4], [7, Math.PI, 3.8], [-7, 0, 3.8]]) {
        const board = { x: 32, z: 38 };
        let s = aloft({ x: board.x + across, y: terrainHeight(board.x, board.z) + up, z: board.z + from, yaw });
        for (let t = 0; t < 4; t += FRAME) {
          const before = s;
          s = fly(s, FRAME, { ...STILL, go: 1 }, GARDEN_AIR).state;
          const crossed = (before.z - 37.7) * (s.z - 37.7) <= 0;
          if (crossed) expect(Math.abs(s.x - board.x) > 3.1 || s.y > terrainHeight(board.x, board.z) + 4.4, `${across} ${yaw}`).toBe(true);
        }
      }
    }
  });
});
