import { describe, expect, it } from "vitest";
import { GAITS, PONY, STRIDE, type Gait } from "@/game/logic/pony";
import { PONY_RIG, hoofAt, muzzleAt, newLook, ponyPose, stepLook, type PonyHow, type PonyPose } from "./ponyPose";

const only = (gait: Gait) => Object.fromEntries(GAITS.map((g) => [g, g === gait ? 1 : 0])) as Record<Gait, number>;
const LEGS = [0, 1, 2, 3] as const;
/** The fore and the hind leg on her one side, then those on the other. */
const [FORE_A, FORE_B, HIND_A, HIND_B] = LEGS;
const DOWN = 0.03;

/** One stride of a gait in so many moments: how high each hoof is over the ground at each. */
function strideOf(gait: Gait, moments = 200): number[][] {
  return Array.from({ length: moments }, (_, i) => {
    const pose = ponyPose({ mix: only(gait), stride: i / moments });
    return LEGS.map((leg) => hoofAt(pose, leg).y);
  });
}

/** When in the stride each hoof comes down: the first moment it is on the ground after being off it. */
const landings = (stride: number[][]) => LEGS.map((leg) => stride.findIndex((hooves, i) => hooves[leg] < DOWN && stride[(i + stride.length - 1) % stride.length][leg] >= DOWN) / stride.length);
/** How many different beats there are among times in a stride, near ones counting as one. */
function beats(times: number[]): number {
  const sorted = [...times].sort((a, b) => a - b);
  return sorted.filter((t, i) => (i === 0 ? t + 1 - sorted[sorted.length - 1] : t - sorted[i - 1]) > 0.05).length;
}

describe("how a pony goes", () => {
  it("walks with a hoof always on the ground, one after another in four beats", () => {
    const walk = strideOf("walk");
    for (const hooves of walk) expect(hooves.filter((y) => y < DOWN).length).toBeGreaterThanOrEqual(2);
    expect(beats(landings(walk))).toBe(4);
  });

  it("trots on two legs at a time, those across from each other together, and springs from one pair to the other", () => {
    const trot = strideOf("trot");
    for (const hooves of trot) {
      expect(hooves[FORE_A]).toBeCloseTo(hooves[HIND_B], 1);
      expect(hooves[FORE_B]).toBeCloseTo(hooves[HIND_A], 1);
    }
    expect(beats(landings(trot))).toBe(2);
    expect(trot.some((hooves) => hooves.every((y) => y > DOWN))).toBe(true);
  });

  it("canters in three beats and gallops in four, with a moment in every stride when no hoof is down", () => {
    const [canter, gallop] = [strideOf("canter"), strideOf("gallop")];
    expect(beats(landings(canter))).toBe(3);
    expect(beats(landings(gallop))).toBe(4);
    for (const stride of [canter, gallop]) expect(stride.filter((hooves) => hooves.every((y) => y > DOWN)).length).toBeGreaterThan(stride.length * 0.1);
  });

  it("reaches further with each faster gait", () => {
    const reach = (gait: Gait) => {
      const z = Array.from({ length: 100 }, (_, i) => hoofAt(ponyPose({ mix: only(gait), stride: i / 100 }), FORE_A).z);
      return Math.max(...z) - Math.min(...z);
    };
    for (let i = 2; i < GAITS.length; i++) expect(reach(GAITS[i])).toBeGreaterThan(reach(GAITS[i - 1]) + 0.04);
    expect(reach("stand")).toBeCloseTo(0, 2);
  });

  it.each(GAITS)("never puts a hoof through the ground at a %s, and has at least one near it when it is not in the air", (gait) => {
    for (const hooves of strideOf(gait)) {
      expect(Math.min(...hooves)).toBeGreaterThan(-0.02);
      expect(Math.min(...hooves)).toBeLessThan(0.2);
    }
  });

  it("moves smoothly through every stride, from one stride to the next, and from one gait to another", () => {
    const angles = (pose: PonyPose) => [pose.rise, pose.pitch, pose.neck, pose.head, ...pose.legs.flatMap((leg) => [leg.thigh, leg.shin])];
    const smooth = (poses: number[][], most: number) => {
      for (let i = 1; i < poses.length; i++) poses[i].forEach((angle, k) => expect(Math.abs(angle - poses[i - 1][k]), `${i} ${k}`).toBeLessThan(most));
    };
    for (const gait of GAITS) smooth(Array.from({ length: 601 }, (_, i) => angles(ponyPose({ mix: only(gait), stride: 0.7 + i / 500 }))), 0.12);
    // From a trot into a canter over half a stride.
    smooth(
      Array.from({ length: 501 }, (_, i) => {
        const to = Math.min(1, i / 250);
        return angles(ponyPose({ mix: { ...only("trot"), trot: 1 - to, canter: to }, stride: 0.3 + i / 500 }));
      }),
      0.12,
    );
  });

  it("leaps with her nose up as she leaves the ground and down as she comes to it, her legs tucked up between", () => {
    const at = (leap: number) => ponyPose({ mix: only("canter"), stride: 0.4, leap });
    // Tipped back is below 0, as everything turned about the x axis is.
    expect(at(0.15).pitch).toBeLessThan(-0.12);
    expect(at(0.85).pitch).toBeGreaterThan(0.12);
    expect(Math.abs(at(0.5).pitch)).toBeLessThan(0.05);
    for (const leg of LEGS) expect(hoofAt(at(0.5), leg).y).toBeGreaterThan(0.12);
    // The hind legs push off behind her, and the forelegs reach out for the ground.
    const hip = (leg: number) => (leg < 2 ? PONY_RIG.fore[2] : PONY_RIG.hind[2]);
    expect(hoofAt(at(0.12), HIND_A).z - hip(HIND_A)).toBeLessThan(-0.2);
    expect(hoofAt(at(0.9), FORE_A).z - hip(FORE_A)).toBeGreaterThan(0.2);
  });

  it("grazes with her mouth at the grass and not in the ground", () => {
    const mouth = muzzleAt(ponyPose({ mix: only("stand"), stride: 0, graze: 1 }));
    expect(mouth.y).toBeGreaterThan(0.05);
    expect(mouth.y).toBeLessThan(0.3);
    expect(muzzleAt(ponyPose({ mix: only("stand"), stride: 0 })).y).toBeGreaterThan(1.2);
  });
});

describe("a pony followed from frame to frame", () => {
  const going = (gait: Gait, over: Partial<PonyHow> = {}): PonyHow => ({ gait, speed: gait === "stand" ? 0 : PONY.tops[gait], stride: 0, leap: null, yaw: 0, slope: 0, ...over });
  const run = (how: (t: number) => PonyHow, seconds: number, fps: number) => {
    const look = newLook();
    for (let i = 1; i <= seconds * fps; i++) stepLook(look, how(i / fps), 1 / fps);
    return look;
  };

  it("goes over from one gait to the next in a moment, the same at any frame rate", () => {
    const how = (t: number) => going(t < 1 ? "trot" : "canter", { stride: (t * PONY.tops.trot) / STRIDE.trot });
    const looks = [30, 60, 144].map((fps) => run(how, 1.25, fps));
    for (const look of looks) {
      expect(look.mix.canter).toBeGreaterThan(0.5);
      expect(look.mix.canter + look.mix.trot + look.mix.walk + look.mix.stand + look.mix.gallop).toBeCloseTo(1, 5);
      expect(look.mix.canter).toBeCloseTo(looks[0].mix.canter, 1);
    }
    expect(run(how, 2.5, 60).mix.canter).toBeGreaterThan(0.98);
  });

  it("lowers her head to nibble once she has stood a while, and lifts it as soon as she is asked on", () => {
    expect(run(() => going("stand"), 0.5, 60).graze).toBe(0);
    const nibbling = run(() => going("stand"), 5, 60);
    expect(nibbling.graze).toBeGreaterThan(0.95);
    for (let i = 0; i < 36; i++) stepLook(nibbling, going("walk"), 1 / 60);
    expect(nibbling.graze).toBeLessThan(0.1);
    // Not while she waits for the word to start.
    expect(run(() => going("stand", { alert: true }), 5, 60).graze).toBe(0);
  });

  it("tosses her head once when deep water turns her: up, and quietly down again, however long she is kept at it", () => {
    const look = newLook();
    const heights: number[] = [];
    const sides: number[] = [];
    for (let i = 0; i < 240; i++) {
      stepLook(look, { ...going("stand", { alert: true }), shies: i >= 30 }, 1 / 60);
      heights.push(muzzleAt(ponyPose({ mix: only("stand"), stride: 0, toss: look.toss })).y);
      sides.push(look.shake);
    }
    const still = heights[10];
    expect(Math.max(...heights) - still).toBeGreaterThan(0.08);
    expect(Math.max(...heights) - still).toBeLessThan(0.3);
    expect(heights.findIndex((y) => y > still + 0.05)).toBeLessThan(50);
    for (const y of heights.slice(100)) expect(Math.abs(y - still)).toBeLessThan(0.01);
    // To one side and to the other, for a child who sees her from behind.
    expect(Math.max(...sides)).toBeGreaterThan(0.25);
    expect(Math.min(...sides)).toBeLessThan(-0.1);
    expect(Math.abs(sides[239])).toBeLessThan(0.01);
    // No jerk: never more than two centimetres in a frame.
    for (let i = 1; i < heights.length; i++) expect(Math.abs(heights[i] - heights[i - 1])).toBeLessThan(0.02);
  });

  it("leans into a bend and tips with the ground, never far", () => {
    // Yaw going down is a turn to her right, where x is less: she tips over to that side, which is above 0 about z.
    const right = run((t) => going("gallop", { yaw: -0.6 * t }), 2, 60);
    const left = run((t) => going("gallop", { yaw: 0.6 * t }), 2, 60);
    expect(right.lean).toBeGreaterThan(0.05);
    expect(left.lean).toBeCloseTo(-right.lean, 3);
    expect(run((t) => going("gallop", { yaw: -9 * t }), 2, 60).lean).toBeLessThan(0.25);
    expect(run((t) => going("gallop", { yaw: Math.PI - 0.6 * t }), 2, 60).lean).toBeCloseTo(right.lean, 3);
    // Uphill her nose goes up.
    expect(run(() => going("walk", { slope: 0.3 }), 2, 60).tip).toBeCloseTo(-Math.atan(0.3), 1);
  });
});

describe("a pony who looks round", () => {
  const how: PonyHow = { gait: "stand", speed: 0, stride: 0, leap: null, yaw: 0, slope: 0 };
  it("turns her head to whom she looks at, smoothly, and back again", () => {
    const look = newLook();
    let last = 0;
    for (let i = 0; i < 90; i++) {
      stepLook(look, { ...how, look: 1 }, 1 / 60);
      expect(look.turn - last).toBeLessThan(0.1);
      last = look.turn;
    }
    expect(look.turn).toBeGreaterThan(0.95);
    expect(ponyPose({ mix: look.mix, stride: 0, turn: look.turn }).turn).toBe(look.turn);
    for (let i = 0; i < 90; i++) stepLook(look, how, 1 / 60);
    expect(look.turn).toBeLessThan(0.05);
  });
});

describe("the joints of her legs", () => {
  it("bend as a pony's do: the knees of her fore legs forward, and the hocks of her hind legs back", () => {
    for (const gait of ["walk", "trot", "canter", "gallop"] as const) {
      for (let i = 0; i < 24; i++) {
        const pose = ponyPose({ mix: only(gait), stride: i / 24 });
        pose.legs.forEach(({ thigh, shin }, leg) => {
          // How far the joint in the middle is in front of the straight line from the top of the leg to its foot.
          const { upper, lower } = PONY_RIG;
          const joint = { y: -upper * Math.cos(thigh), z: -upper * Math.sin(thigh) };
          const foot = { y: joint.y - lower * Math.cos(thigh + shin), z: joint.z - lower * Math.sin(thigh + shin) };
          const front = (joint.z * -foot.y - joint.y * -foot.z) / Math.hypot(foot.y, foot.z);
          if (leg < 2) expect(front, `${gait}, fore leg ${leg}`).toBeGreaterThanOrEqual(-1e-6);
          else expect(front, `${gait}, hind leg ${leg}`).toBeLessThanOrEqual(1e-6);
        });
      }
    }
  });
});
