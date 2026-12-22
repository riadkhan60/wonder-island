import { describe, expect, it } from "vitest";
import { HERD_FIELD, meadowLambs, startActivity, tickActivity, type ActivityGame } from "@/game/logic/activities";
import { IDLE } from "@/game/logic/kart";
import { HERD, mouthOf, type HerdState, type Lamb } from "@/game/logic/lambRoundUp";
import {
  POP,
  SHAKE,
  WAY,
  dotGlow,
  gateTurn,
  hopRate,
  inPen,
  jumped,
  insidePen,
  lambBeat,
  lambDoing,
  lambPose,
  lambShake,
  lambSpeed,
  lambsOnShow,
  penLit,
  penShut,
  popIn,
  standingLambs,
  wayDots,
  type LambDoing,
} from "./herdView";

const STEP = 1 / 60;
const FAR_AWAY = { x: 200, z: 200 };
const blue = HERD_FIELD.pens.find((pen) => pen.bell === "blue")!;
const yellow = HERD_FIELD.pens.find((pen) => pen.bell === "yellow")!;
const front = blue.z + blue.halfDepth;

/** A round of the round-up a moment after Lola has said what to do, with Milo far away. */
function going(round: number): HerdState {
  let game: ActivityGame = startActivity("herding", round, 7, 0);
  for (let now = STEP; now < HERD.readyTime + 0.2; now += STEP) game = tickActivity(game, now, { ...IDLE, milo: FAR_AWAY }).game;
  if (game.id !== "herding") throw new Error("not the round-up");
  expect(game.state.phase).toBe("herd");
  return game.state;
}

/** A lamb home in the blue pen: at its place there, or `away` metres short of it. */
function penned(lamb: Lamb, away = 0): Lamb {
  const slotX = blue.x;
  const slotZ = blue.z - 1;
  return { ...lamb, mode: "penned", pen: blue.id, vx: 0, vz: 0, slotX, slotZ, x: slotX, z: slotZ + away };
}

const NOTHING: LambDoing = { trot: 0, nibble: 0, joy: 0 };

/** Every pose over `seconds`, a frame at a time, hopping at `rate`. */
function poses(doing: LambDoing, seconds: number, rate = 0, beat = 0.3) {
  const out = [];
  for (let now = 0; now <= seconds; now += STEP) out.push(lambPose(doing, now * rate, now, beat));
  return out;
}

describe("the lambs on show", () => {
  it("are those grazing where the next round starts, while no round-up is on", () => {
    for (const round of [1, 2, 3]) expect(lambsOnShow(null, round)).toEqual(meadowLambs(round));
  });

  it("are worked out once for each round, not every frame", () => {
    expect(lambsOnShow(null, 2)).toBe(lambsOnShow(null, 2));
  });

  it("are the round-up's own while it is on", () => {
    const herd = going(2);
    expect(lambsOnShow(herd, 1)).toBe(herd.lambs);
  });
});

describe("how fast a lamb goes", () => {
  const lamb = meadowLambs(1)[0];

  it("is how fast it trots or ambles", () => {
    expect(lambSpeed({ ...lamb, mode: "graze", vx: 0.24, vz: 0.32 })).toBeCloseTo(0.4, 9);
    expect(lambSpeed({ ...lamb, mode: "trot", vx: -1.2, vz: 1.6 })).toBeCloseTo(2, 9);
  });

  it("is a walk while it walks to its place in a pen or out of the wrong one, and nothing once it is there", () => {
    expect(lambSpeed(penned(lamb, 1))).toBe(HERD.walk);
    expect(lambSpeed(penned(lamb, 0))).toBe(0);
    expect(lambSpeed({ ...penned(lamb, 2), mode: "leaving" })).toBe(HERD.walk);
  });
});

describe("a lamb's trot", () => {
  it("takes quicker hops the faster it goes, from an amble to a dash, never in a frenzy", () => {
    const speeds = [0, HERD.graze, HERD.trotMin, HERD.walk, HERD.trotTop, HERD.dash];
    const rates = speeds.map(hopRate);
    for (let i = 1; i < rates.length; i++) expect(rates[i]).toBeGreaterThan(rates[i - 1]);
    expect(hopRate(HERD.graze)).toBeGreaterThan(1.5);
    expect(hopRate(HERD.dash)).toBeLessThan(7);
  });
});

describe("what a lamb is doing", () => {
  const lamb = meadowLambs(1)[0];

  it("trots when it is on the move, and ambles a little more gently", () => {
    const trotting = lambDoing({ ...lamb, mode: "trot" }, 2, "herd");
    expect(trotting).toEqual({ trot: 1, nibble: 0, joy: 0 });
    const ambling = lambDoing(lamb, HERD.graze, "herd");
    expect(ambling.trot).toBeGreaterThan(0.1);
    expect(ambling.trot).toBeLessThan(0.6);
    expect(ambling.nibble).toBe(0);
  });

  it("nibbles the grass while it stands grazing, before the round-up as well as during it", () => {
    expect(lambDoing(lamb, 0, null)).toEqual({ trot: 0, nibble: 1, joy: 0 });
    expect(lambDoing(lamb, 0.01, "herd")).toEqual({ trot: 0, nibble: 1, joy: 0 });
  });

  it("hops for joy once every lamb is home, but only once it has reached its place", () => {
    expect(lambDoing(penned(lamb), 0, "cheer")).toEqual({ trot: 0, nibble: 0, joy: 1 });
    expect(lambDoing(penned(lamb), 0, "herd")).toEqual(NOTHING);
    expect(lambDoing(penned(lamb), 0, "done")).toEqual(NOTHING);
    const walking = lambDoing(penned(lamb, 1), HERD.walk, "cheer");
    expect(walking.joy).toBe(0);
    expect(walking.trot).toBeGreaterThan(0.5);
  });
});

describe("a lamb's body", () => {
  it("keeps still but for its breathing while it does nothing", () => {
    for (const pose of poses(NOTHING, 10)) {
      expect(pose.lift).toBe(0);
      expect(pose.roll).toBe(0);
      expect(Math.abs(pose.pitch)).toBeLessThan(0.03);
    }
  });

  it("bobs off the ground and back down with every hop of a trot, rocking a little", () => {
    const rate = hopRate(HERD.trotTop);
    const all = poses({ trot: 1, nibble: 0, joy: 0 }, 3, rate);
    const lifts = all.map((pose) => pose.lift);
    expect(Math.min(...lifts)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...lifts)).toBeGreaterThan(0.03);
    expect(Math.max(...lifts)).toBeLessThan(0.09);
    // Down on the ground once in every hop.
    const perHop = Math.round(1 / (rate * STEP));
    for (let start = 0; start + perHop < all.length; start += perHop) {
      expect(Math.min(...lifts.slice(start, start + perHop + 1))).toBeLessThan(0.006);
    }
    const pitches = all.map((pose) => pose.pitch);
    expect(Math.max(...pitches)).toBeGreaterThan(0.02);
    expect(Math.min(...pitches)).toBeLessThan(-0.02);
    expect(Math.max(...pitches.map(Math.abs))).toBeLessThan(0.1);
    const rolls = all.map((pose) => pose.roll);
    expect(Math.max(...rolls)).toBeGreaterThan(0.01);
    expect(Math.min(...rolls)).toBeLessThan(-0.01);
    expect(Math.max(...rolls.map(Math.abs))).toBeLessThan(0.08);
  });

  it("puts its nose down to nibble the grass, and now and then looks up", () => {
    const pitches = poses({ trot: 0, nibble: 1, joy: 0 }, 14).map((pose) => pose.pitch);
    const down = pitches.filter((pitch) => pitch > 0.1).length;
    expect(down / pitches.length).toBeGreaterThan(0.5);
    expect(down / pitches.length).toBeLessThan(0.9);
    expect(Math.min(...pitches)).toBeLessThan(0.04);
    expect(Math.max(...pitches)).toBeLessThan(0.25);
  });

  it("hops for joy when all the lambs are home, landing between hops", () => {
    const lifts = poses({ trot: 0, nibble: 0, joy: 1 }, 2).map((pose) => pose.lift);
    expect(Math.max(...lifts)).toBeGreaterThan(0.12);
    expect(Math.max(...lifts)).toBeLessThan(0.3);
    expect(Math.min(...lifts)).toBeGreaterThanOrEqual(0);
    expect(Math.min(...lifts)).toBeLessThan(0.01);
  });

  it("moves smoothly from one moment to the next, whatever it is doing", () => {
    const rate = hopRate(HERD.dash);
    for (const doing of [NOTHING, { trot: 1, nibble: 0, joy: 0 }, { trot: 0, nibble: 1, joy: 0 }, { trot: 0, nibble: 0, joy: 1 }, { trot: 0.5, nibble: 0.5, joy: 0.5 }]) {
      const all = poses(doing, 8, rate);
      for (let i = 1; i < all.length; i++) {
        expect(Math.abs(all[i].lift - all[i - 1].lift), JSON.stringify(doing)).toBeLessThan(0.05);
        expect(Math.abs(all[i].pitch - all[i - 1].pitch), JSON.stringify(doing)).toBeLessThan(0.05);
        expect(Math.abs(all[i].roll - all[i - 1].roll), JSON.stringify(doing)).toBeLessThan(0.05);
      }
    }
  });

  it("nods and hops out of step with the other lambs", () => {
    const lambs = meadowLambs(3);
    const beats = lambs.map(lambBeat);
    for (const beat of beats) {
      expect(beat).toBeGreaterThanOrEqual(0);
      expect(beat).toBeLessThan(1);
    }
    const sorted = [...beats].sort((a, b) => a - b);
    for (let i = 1; i < sorted.length; i++) expect(sorted[i] - sorted[i - 1]).toBeGreaterThan(0.05);
    let nods = 0;
    let hops = 0;
    for (let now = 0; now < 10; now += STEP) {
      nods = Math.max(nods, Math.abs(lambPose({ ...NOTHING, nibble: 1 }, 0, now, beats[0]).pitch - lambPose({ ...NOTHING, nibble: 1 }, 0, now, beats[1]).pitch));
      hops = Math.max(hops, Math.abs(lambPose({ ...NOTHING, joy: 1 }, 0, now, beats[0]).lift - lambPose({ ...NOTHING, joy: 1 }, 0, now, beats[1]).lift));
    }
    expect(nods).toBeGreaterThan(0.1);
    expect(hops).toBeGreaterThan(0.1);
  });
});

describe("a lamb turned out of the wrong pen", () => {
  it("shakes its head both ways, then stops", () => {
    expect(lambShake(-1)).toBe(0);
    expect(lambShake(0)).toBe(0);
    expect(lambShake(SHAKE.time)).toBe(0);
    expect(lambShake(SHAKE.time + 2)).toBe(0);
    const shakes: number[] = [];
    for (let t = 0; t <= SHAKE.time + 0.1; t += STEP) shakes.push(lambShake(t));
    expect(Math.max(...shakes)).toBeGreaterThan(0.2);
    expect(Math.min(...shakes)).toBeLessThan(-0.2);
    expect(Math.max(...shakes.map(Math.abs))).toBeLessThanOrEqual(SHAKE.turn);
    for (let i = 1; i < shakes.length; i++) expect(Math.abs(shakes[i] - shakes[i - 1])).toBeLessThan(0.15);
    for (let t = SHAKE.time; t < SHAKE.time + 1; t += STEP) expect(lambShake(t)).toBe(0);
  });
});

describe("the pens", () => {
  it("are both open while no round-up is on, and in the round with both colours of bell", () => {
    expect(penShut(null, blue)).toBe(false);
    expect(penShut(null, yellow)).toBe(false);
    expect(penShut(going(3), blue)).toBe(false);
    expect(penShut(going(3), yellow)).toBe(false);
  });

  it("has the yellow pen gated shut in the rounds with only blue bells", () => {
    for (const round of [1, 2]) {
      expect(penShut(going(round), blue), `round ${round}`).toBe(false);
      expect(penShut(going(round), yellow), `round ${round}`).toBe(true);
    }
  });

  it("light up the pen the lambs are going to, in the first two rounds, until they are all home", () => {
    for (const round of [1, 2]) {
      const herd = going(round);
      expect(penLit(herd, blue), `round ${round}`).toBe(true);
      expect(penLit(herd, yellow), `round ${round}`).toBe(false);
      expect(penLit({ ...herd, phase: "ready" }, blue), `round ${round}`).toBe(true);
      expect(penLit({ ...herd, phase: "cheer" }, blue), `round ${round}`).toBe(false);
      expect(penLit({ ...herd, phase: "done" }, blue), `round ${round}`).toBe(false);
    }
    expect(penLit(going(3), blue)).toBe(false);
    expect(penLit(going(3), yellow)).toBe(false);
    expect(penLit(null, blue)).toBe(false);
  });
});

describe("the way to the pen, in the first round", () => {
  it("is a few dots from each lamb towards the mouth of its own pen", () => {
    const herd = going(1);
    const dots = wayDots(herd, HERD_FIELD);
    const mouth = mouthOf(blue);
    for (const lamb of herd.lambs) {
      const mine = dots.filter((dot) => dot.lamb === lamb.id);
      expect(mine.length, lamb.id).toBeGreaterThan(0);
      for (const dot of mine) expect(dot.bell).toBe(lamb.bell);
      expect(mine.length, lamb.id).toBeLessThanOrEqual(WAY.count);
      expect(mine.map((dot) => dot.step)).toEqual(mine.map((_, i) => i));
      const toMouth = Math.hypot(mouth.x - lamb.x, mouth.z - lamb.z);
      const ux = (mouth.x - lamb.x) / toMouth;
      const uz = (mouth.z - lamb.z) / toMouth;
      let last = 0;
      for (const dot of mine) {
        const along = (dot.x - lamb.x) * ux + (dot.z - lamb.z) * uz;
        const aside = (dot.x - lamb.x) * uz - (dot.z - lamb.z) * ux;
        expect(Math.abs(aside)).toBeLessThan(1e-9);
        // Clear of the lamb itself, each further on than the last, and short of the mouth.
        expect(along).toBeGreaterThan(HERD.lambRadius + 0.3);
        expect(along).toBeGreaterThan(last);
        expect(along).toBeLessThan(toMouth);
        last = along;
      }
    }
  });

  it("leads each lamb to the pen of its own bell, in its bell's colour", () => {
    // Only blue bells play in the round with dots, so try a field of both colours with the dots on.
    const herd = { ...going(3), cue: 2 as const };
    const dots = wayDots(herd, HERD_FIELD);
    for (const pen of [blue, yellow]) {
      const mouth = mouthOf(pen);
      const lambs = herd.lambs.filter((lamb) => lamb.bell === pen.bell);
      expect(lambs.length, pen.bell).toBeGreaterThan(0);
      for (const lamb of lambs) {
        const mine = dots.filter((dot) => dot.lamb === lamb.id);
        expect(mine.length, lamb.id).toBeGreaterThan(0);
        for (const dot of mine) {
          expect(dot.bell).toBe(pen.bell);
          // On the line from the lamb to the mouth of its own pen.
          const cross = (dot.x - lamb.x) * (mouth.z - lamb.z) - (dot.z - lamb.z) * (mouth.x - lamb.x);
          expect(Math.abs(cross), lamb.id).toBeLessThan(1e-9);
        }
      }
    }
  });

  it("is not shown for a lamb already home, nor past the mouth of the pen", () => {
    const herd = going(1);
    const mouth = mouthOf(blue);
    const lambs = herd.lambs.map((lamb, i) => (i === 0 ? penned(lamb, 1) : i === 1 ? { ...lamb, x: mouth.x + 0.3, z: mouth.z + 0.4 } : lamb));
    const dots = wayDots({ ...herd, lambs }, HERD_FIELD);
    expect(dots.filter((dot) => dot.lamb === lambs[0].id)).toEqual([]);
    expect(dots.filter((dot) => dot.lamb === lambs[1].id)).toEqual([]);
    expect(dots.filter((dot) => dot.lamb === lambs[2].id).length).toBeGreaterThan(0);
  });

  it("is not shown after the first round, before the round-up or once every lamb is home", () => {
    expect(wayDots(going(2), HERD_FIELD)).toEqual([]);
    expect(wayDots(going(3), HERD_FIELD)).toEqual([]);
    expect(wayDots(null, HERD_FIELD)).toEqual([]);
    expect(wayDots({ ...going(1), phase: "cheer" }, HERD_FIELD)).toEqual([]);
  });

  it("has a glow running along it towards the pen", () => {
    const peak = (step: number) => {
      let best = -1;
      let at = 0;
      for (let now = 0; now < 1 / WAY.pulse; now += 0.002) {
        const glow = dotGlow(step, now);
        expect(glow).toBeGreaterThanOrEqual(0.3);
        expect(glow).toBeLessThanOrEqual(1);
        if (glow > best) {
          best = glow;
          at = now;
        }
      }
      return at;
    };
    const first = peak(0);
    const second = peak(1);
    const ahead = (second - first + 1 / WAY.pulse) % (1 / WAY.pulse);
    expect(ahead).toBeGreaterThan(0.02);
    expect(ahead).toBeLessThan(0.5 / WAY.pulse);
  });
});

describe("a lamb popping up somewhere new", () => {
  it("grows from nothing, swells a little and settles at its own size", () => {
    expect(popIn(-1)).toBe(0);
    expect(popIn(0)).toBe(0);
    expect(popIn(POP.time)).toBe(1);
    expect(popIn(POP.time + 5)).toBe(1);
    // Once grown, it stays at its own size: no second swell a moment later.
    for (let t = POP.time; t < POP.time + 1; t += STEP / 4) expect(popIn(t), `${t}`).toBe(1);
    const sizes: number[] = [];
    for (let t = 0; t <= POP.time + 0.05; t += STEP / 4) sizes.push(popIn(t));
    expect(Math.max(...sizes)).toBeGreaterThan(1.04);
    expect(Math.max(...sizes)).toBeLessThan(1.2);
    for (let i = 1; i < sizes.length; i++) expect(Math.abs(sizes[i] - sizes[i - 1])).toBeLessThan(0.1);
  });

  it("is a lamb that has jumped, not one that walked or trotted there", () => {
    const lamb = meadowLambs(1)[0];
    expect(jumped(lamb, { ...lamb, x: lamb.x + HERD.dash / 30 })).toBe(false);
    expect(jumped(lamb, { ...lamb, x: lamb.x + 1.5 })).toBe(true);
    expect(jumped(lamb, { ...lamb, bell: "yellow" })).toBe(true);
  });
});

describe("the gates of the pens", () => {
  /** Which way a gate leaf points from its hinge, on the ground. */
  const pointing = (turn: number) => ({ x: Math.cos(turn), z: -Math.sin(turn) });

  it("lie open along the sides of the pen, inside it, and meet across its mouth when shut", () => {
    const westOpen = pointing(gateTurn(-1, 0));
    const eastOpen = pointing(gateTurn(1, 0));
    const westShut = pointing(gateTurn(-1, 1));
    const eastShut = pointing(gateTurn(1, 1));
    // Open: both point into the pen, to the north.
    expect(westOpen.z).toBeCloseTo(-1, 9);
    expect(eastOpen.z).toBeCloseTo(-1, 9);
    // Shut: each points from its own post across to the other.
    expect(westShut.x).toBeCloseTo(1, 9);
    expect(eastShut.x).toBeCloseTo(-1, 9);
  });

  it("swing smoothly, through the pen and never out into the meadow", () => {
    for (const side of [-1, 1] as const) {
      let last = gateTurn(side, 0);
      for (let shut = 0.01; shut <= 1; shut += 0.01) {
        const turn = gateTurn(side, shut);
        expect(Math.abs(turn - last)).toBeLessThan(0.05);
        expect(pointing(turn).z).toBeLessThanOrEqual(1e-9);
        last = turn;
      }
    }
  });

  it("stay open while Milo stands in the pen or its mouth", () => {
    expect(inPen(yellow, { x: yellow.x, z: yellow.z })).toBe(true);
    expect(inPen(yellow, { x: yellow.x + 1, z: front + 0.3 })).toBe(true);
    expect(inPen(yellow, { x: yellow.x, z: front + 2 })).toBe(false);
    expect(inPen(yellow, { x: blue.x, z: blue.z })).toBe(false);
    expect(inPen(yellow, { x: yellow.x + yellow.halfWidth + 1, z: yellow.z })).toBe(false);
  });

  it("open for Milo if he is ever shut inside a pen, whose mouth is outside it", () => {
    expect(insidePen(yellow, { x: yellow.x, z: yellow.z })).toBe(true);
    expect(insidePen(yellow, { x: yellow.x - yellow.halfWidth + 0.3, z: yellow.z - yellow.halfDepth + 0.3 })).toBe(true);
    expect(insidePen(yellow, { x: yellow.x, z: front + 0.3 })).toBe(false);
    expect(insidePen(yellow, { x: yellow.x, z: front - 0.05 })).toBe(false);
    expect(insidePen(yellow, { x: yellow.x + yellow.halfWidth + 0.3, z: yellow.z })).toBe(false);
    expect(insidePen(yellow, { x: blue.x, z: blue.z })).toBe(false);
  });
});

describe("the lambs Milo bumps into", () => {
  it("are all those grazing before the round-up starts", () => {
    const lambs = lambsOnShow(null, 1);
    expect(standingLambs(null, lambs)).toEqual(lambs);
  });

  it("are, during the round-up, only those standing home in a pen", () => {
    const herd = going(1);
    expect(standingLambs(herd, herd.lambs)).toEqual([]);
    const home = penned(herd.lambs[0]);
    const walking = penned(herd.lambs[1], 1);
    const lambs = [home, walking, herd.lambs[2]];
    expect(standingLambs({ ...herd, lambs }, lambs)).toEqual([home]);
  });
});
