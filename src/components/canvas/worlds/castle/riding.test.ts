import { describe, expect, it } from "vitest";
import { PLAYER } from "@/game/config/player";
import { CASTLE_PARK, courseGround } from "@/game/logic/castleSite";
import { startGallop, riderPose, tickGallop } from "@/game/logic/gallopRace";
import { PONY, standingPony, stepPony, type Pony } from "@/game/logic/pony";
import { GREAT_BRIDGE, STARS, STAR_HURDLES, supportHeight } from "@/game/world/castle/layout";
import { eager, rideRace, skilled, steady, stopping } from "@/test/castleGames";
import { CASTLE } from "@/game/world/castle/sites";
import { newCarry } from "../peaks/carry";
import { newShot } from "../peaks/shots";
import { placePoint } from "../peaks/rides";
import { HANDLE } from "./ponies";
import { PONY_RIG } from "./ponyPose";
import { RIDE_SHOT, TREAT, carryOnPony, dominoHow, friendHow, lookAt, movePony, newDrawnPony, newNotice, newRideEye, notice, rideShot, treatAt } from "./riding";

const STILL = { steer: 0, throttle: 0, brake: 0, jump: false };
const at = (x: number, z: number, yaw: number) => standingPony({ x, z, yaw }, { support: supportHeight });
/** Rides her on from where she is, as `reins` says, for so many steps, with a look at her after each. */
function ride(pony: Pony, steps: number, reins: (pony: Pony) => typeof STILL, look: (pony: Pony) => void, park = CASTLE_PARK): Pony {
  let now = pony;
  for (let i = 0; i < steps; i++) {
    now = stepPony(now, reins(now), 1 / 60, park).pony;
    look(now);
  }
  return now;
}
/** Whether a jump is so many metres ahead of her or less: the moment to say the word. */
const coming = (p: Pony, h: { x: number; z: number; yaw: number }, within: number) => {
  const past = (p.kart.x - h.x) * Math.sin(h.yaw) + (p.kart.z - h.z) * Math.cos(h.yaw);
  return p.mind.leap === null && past < 0 && past > -within;
};
/** Domino standing `back` metres before a jump and facing it. */
const before = (h: { x: number; z: number; yaw: number }, back: number) => at(h.x - Math.sin(h.yaw) * back, h.z - Math.cos(h.yaw) * back, h.yaw);

describe("how Domino is drawn from what the rules say of her", () => {
  it("stands, goes in her gait, and leaps as far as the leap has got", () => {
    const pony = at(0, 60, Math.PI);
    expect(dominoHow(pony)).toMatchObject({ gait: "stand", speed: 0, leap: null, hop: false, over: false });
    const [hedge] = STAR_HURDLES;
    const leaps: number[] = [];
    ride(before(hedge, 14), 230, (p) => ({ ...STILL, throttle: 1, jump: coming(p, hedge, 7) }), (p) => {
      const how = dominoHow(p);
      expect(how.gait).toBe(p.mind.gait);
      expect(how.stride).toBe(p.mind.stride);
      if (how.leap !== null) {
        expect(how.hop).toBe(false);
        leaps.push(how.leap);
      }
    });
    // From the push off the ground right through to the landing.
    expect(leaps.length).toBeGreaterThan(40);
    expect(leaps[0]).toBeLessThan(0.1);
    expect(Math.max(...leaps)).toBeGreaterThan(0.95);
    expect(Math.max(...leaps)).toBeLessThanOrEqual(1);
  });

  it("tells a hop in the open from a leap over a jump", () => {
    const hops: boolean[] = [];
    ride(at(0, 60, Math.PI), 50, () => ({ ...STILL, jump: true }), (p) => p.mind.leap && hops.push(dominoHow(p).hop!));
    expect(hops.length).toBeGreaterThan(10);
    expect(hops.every(Boolean)).toBe(true);
  });

  it("tips her with the ground, and with a jump she steps over", () => {
    // Going up the great bridge from the south, and down the other side of its arch.
    const up = at(GREAT_BRIDGE.x, GREAT_BRIDGE.z + GREAT_BRIDGE.length * 0.3, Math.PI);
    const down = at(GREAT_BRIDGE.x, GREAT_BRIDGE.z - GREAT_BRIDGE.length * 0.3, Math.PI);
    expect(dominoHow(up).slope).toBeGreaterThan(0.02);
    expect(dominoHow(down).slope).toBeLessThan(-0.02);
    const slopes: number[] = [];
    ride(before(STAR_HURDLES[0], 3), 260, () => ({ ...STILL, throttle: 0.25 }), (p) => {
      const how = dominoHow(p);
      if (how.over) slopes.push(how.slope);
    });
    expect(Math.max(...slopes)).toBeGreaterThan(0.25);
    expect(Math.min(...slopes)).toBeLessThan(-0.25);
  });
});

describe("the friends' ponies in the Gallop", () => {
  it("are drawn where the race has them, in their gait and through their leaps", () => {
    let race = startGallop(1, 7, 0);
    expect(race.riders.map((_, i) => friendHow(race, i).gait)).toEqual(race.riders.map(() => "stand"));
    let leapt = 0;
    for (let now = 0; now < 40; now += 1 / 30) {
      race = tickGallop(race, now, { ...STILL, throttle: 0.6 }, courseGround(0)).state;
      race.riders.forEach((rider, i) => {
        const how = friendHow(race, i);
        const pose = riderPose(race, i);
        expect(how).toMatchObject({ gait: rider.gait, stride: rider.stride, yaw: pose.yaw, leap: pose.leap });
        expect(Math.abs(how.slope)).toBeLessThan(1.2);
        if (how.leap !== null) leapt++;
      });
    }
    expect(leapt).toBeGreaterThan(20);
  });

  it("nibble the grass while they wait for the word, and have their heads up as they go", () => {
    let race = startGallop(1, 7, 0);
    const drawn = newDrawnPony();
    let lowest = 0;
    let going = 1;
    for (let now = 1 / 30; now < 30; now += 1 / 30) {
      race = tickGallop(race, now, { ...STILL, throttle: 1 }, courseGround(0)).state;
      movePony(drawn, riderPose(race, 2), friendHow(race, 2), 1 / 30);
      if (race.phase === "ready") lowest = Math.max(lowest, drawn.look.graze);
      else if (race.played - race.since > 1) going = Math.min(going, drawn.look.graze);
    }
    expect(lowest).toBeGreaterThan(0.8);
    expect(going).toBe(0);
  });
});

describe("Milo on her back", () => {
  const seated = (pony: Pony, gait: Partial<ReturnType<typeof dominoHow>> = {}) => {
    const drawn = newDrawnPony();
    for (let i = 0; i < 60; i++) movePony(drawn, pony.kart, { ...dominoHow(pony), ...gait }, 1 / 60);
    return { drawn, carry: carryOnPony(drawn, pony.kart.speed, newCarry()) };
  };

  it("sits in the saddle, the way she faces, with both paws on the handle", () => {
    const pony = at(0, 60, 0.7);
    const { drawn, carry } = seated(pony);
    expect(carry.pose).toBe("ride");
    expect(carry.yaw).toBeCloseTo(0.7);
    expect(carry.y - supportHeight(pony.kart.x, pony.kart.z)).toBeGreaterThan(PONY_RIG.seat[1] - 0.06);
    expect(carry.y - supportHeight(pony.kart.x, pony.kart.z)).toBeLessThan(PONY_RIG.seat[1] + 0.06);
    for (const [i, side] of [-1, 1].entries()) {
      const paw = placePoint(carry, carry.grips[i]);
      const handle = placePoint(drawn.place, [side * HANDLE[0], HANDLE[1], HANDLE[2]]);
      expect(Math.hypot(paw.x - handle.x, paw.y - handle.y, paw.z - handle.z)).toBeLessThan(1e-6);
    }
  });

  it("sits up more than she tips in a leap, and rises to the trot", () => {
    const pony = at(0, 60, 0);
    const up = seated(pony, { gait: "gallop", leap: 0.15 });
    expect(up.drawn.place.pitch).toBeLessThan(-0.15);
    expect(up.carry.pitch).toBeGreaterThan(up.drawn.place.pitch * 0.75);
    expect(up.carry.pitch).toBeLessThan(0);
    const heights = Array.from({ length: 12 }, (_, i) => seated(pony, { gait: "trot", stride: i / 12, speed: 4 })).map(({ drawn, carry }) => carry.y - placePoint(drawn.place, PONY_RIG.seat).y);
    expect(Math.max(...heights) - Math.min(...heights)).toBeGreaterThan(0.03);
    expect(Math.min(...heights)).toBeGreaterThanOrEqual(-1e-6);
  });

  it("is settled at once when she is somewhere else altogether, as when a game begins", () => {
    const drawn = newDrawnPony();
    movePony(drawn, { x: 0, y: 0, z: 0, yaw: 0 }, { gait: "gallop", speed: 12, stride: 0, leap: null, yaw: 0, slope: 0 }, 1 / 60);
    movePony(drawn, { x: 50, y: 2, z: 0, yaw: 2 }, { gait: "stand", speed: 0, stride: 0, leap: null, yaw: 2, slope: 0 }, 1 / 60);
    expect(drawn.look.mix.stand).toBe(1);
    expect(drawn.look.lean).toBe(0);
  });

  it("catches the star over each hedge as she leaps it, from a canter or a gallop, and not as she steps over it", () => {
    const riding = STARS.filter((s) => s.ride === "riding");
    expect(riding).toHaveLength(STAR_HURDLES.length);
    const nearest = (hedge: (typeof STAR_HURDLES)[number], throttle: number, jump: boolean) => {
      const star = riding.reduce((a, b) => (Math.hypot(a.x - hedge.x, a.z - hedge.z) < Math.hypot(b.x - hedge.x, b.z - hedge.z) ? a : b));
      const drawn = newDrawnPony();
      const carry = newCarry();
      let near = Infinity;
      ride(before(hedge, 14), 60 * 9, (p) => ({ ...STILL, throttle, jump: jump && coming(p, hedge, 8) }), (p) => {
        movePony(drawn, p.kart, dominoHow(p), 1 / 60);
        carryOnPony(drawn, p.kart.speed, carry);
        near = Math.min(near, Math.hypot(carry.x - star.x, carry.y + PLAYER.centerHeight - star.y, carry.z - star.z));
      });
      return near;
    };
    for (const hedge of STAR_HURDLES) {
      expect(nearest(hedge, 1, true), `${hedge.id} at a gallop`).toBeLessThan(PLAYER.collectRadius - 0.1);
      expect(nearest(hedge, PONY.tops.canter / PONY.tops.gallop, true), `${hedge.id} at a canter`).toBeLessThan(PLAYER.collectRadius - 0.1);
      expect(nearest(hedge, 1, false), `${hedge.id} stepped over`).toBeGreaterThan(PLAYER.collectRadius);
    }
  });
});

describe("the camera behind Domino", () => {
  it("rides along behind her, looking ahead", () => {
    const pony = at(0, 60, Math.PI);
    const shot = rideShot(pony.kart, newRideEye(), 0, newShot());
    expect(shot.z).toBeCloseTo(60 + RIDE_SHOT.back);
    expect(shot.lookZ).toBeCloseTo(60 - RIDE_SHOT.ahead);
    expect(shot.y).toBeGreaterThan(pony.kart.y + 2);
    // High enough to see over Milo's ears, on her back.
    expect(shot.y).toBeGreaterThan(pony.kart.y + PONY_RIG.seat[1] + 1);
  });

  it("comes in closer rather than go into the castle's wall, and looks down over it from close to it", () => {
    const back = (from: number) => {
      const { kart } = at(-12, CASTLE.south - from, Math.PI);
      const shot = rideShot(kart, newRideEye(), 0, newShot());
      return { z: shot.z, away: shot.z - kart.z, up: shot.y - kart.y };
    };
    const inner = CASTLE.south - CASTLE.thick / 2;
    // With her tail to it a little way off, the camera stays on her side of the wall.
    for (const from of [4, 5, 6]) expect(back(from).z, `${from} m from the wall`).toBeLessThan(inner);
    expect(back(4).away).toBeLessThan(back(5).away);
    expect(back(12).away).toBeCloseTo(RIDE_SHOT.back);
    // Right up against it there is no room left, and it goes up over the top.
    expect(back(1.6).up).toBeGreaterThan(CASTLE.high + 1.5);
  });

  it("is behind her at once where she has been put for the next round, instead of swinging round after her", () => {
    const eye = newRideEye();
    const last = at(0, 60, Math.PI);
    rideShot(last.kart, eye, 1 / 60, newShot());
    expect(eye.put).toBe(true);
    // As she rides on it turns after her.
    rideShot(at(0, 59.9, Math.PI - 0.4).kart, eye, 1 / 60, newShot());
    expect(eye.put).toBe(false);
    expect(eye.heading).toBeLessThan(Math.PI);
    expect(eye.heading).toBeGreaterThan(Math.PI - 0.1);
    const { kart } = at(20, 60, 0.6);
    const shot = rideShot(kart, eye, 1 / 60, newShot());
    expect(eye.put).toBe(true);
    expect(eye.heading).toBe(0.6);
    expect(shot).toEqual(rideShot(kart, newRideEye(), 0, newShot()));
  });

  it("goes up with a leap only part of the way, and smoothly", () => {
    const [hedge] = STAR_HURDLES;
    const eye = newRideEye();
    let [last, most, highest] = [NaN, 0, 0];
    let start = NaN;
    ride(before(hedge, 14), 190, (p) => ({ ...STILL, throttle: 1, jump: coming(p, hedge, 7) }), (p) => {
      const { lookY } = rideShot(p.kart, eye, 1 / 60, newShot());
      if (Number.isNaN(start)) start = lookY;
      if (!Number.isNaN(last)) most = Math.max(most, Math.abs(lookY - last));
      last = lookY;
      highest = Math.max(highest, lookY - start);
    });
    expect(highest).toBeGreaterThan(0.3);
    expect(highest).toBeLessThan(1.6);
    // Never more than three metres a second up or down.
    expect(most * 60).toBeLessThan(3);
  });
});

describe("the friends riding behind Milo", () => {
  it("do not ride along between him and the camera, nor stop there: whoever comes there is soon past, or to one side", () => {
    for (const [name, rider, share, seeds] of [["steady", steady, 0.045, [5, 9, 23]], ["skilled", skilled, 0.03, [5, 9, 23]], ["eager", eager, 0.08, [5, 9, 23]], ["stopping", stopping, 0.03, [58, 104]]] as const) {
      let [raced, hidden, longest] = [0, 0, 0];
      for (const round of [1, 2, 3]) for (const seed of seeds) {
        const eye = newRideEye();
        const shot = newShot();
        let spell = 0;
        rideRace(round, seed, rider, { fps: 30, most: 420, look: (race) => {
          rideShot(race.pony.kart, eye, 1 / 30, shot);
          if (race.phase !== "race") return;
          raced += 1 / 30;
          const [ahead, across] = [race.pony.kart.x - shot.x, race.pony.kart.z - shot.z];
          const far = Math.hypot(ahead, across);
          // Between the lens and his back, and as near the line from one to the other as takes up the middle of the picture.
          const between = race.riders.some((_, i) => {
            const { x, z } = riderPose(race, i);
            const along = ((x - shot.x) * ahead + (z - shot.z) * across) / far;
            const aside = Math.abs((x - shot.x) * across - (z - shot.z) * ahead) / far;
            return along > 0.2 && along < far - 1.2 && aside < 0.5 + (0.25 * along) / far;
          });
          spell = between ? spell + 1 / 30 : 0;
          if (between) hidden += 1 / 30;
          longest = Math.max(longest, spell);
        } });
      }
      expect(hidden / raced, name).toBeLessThan(share);
      expect(longest, name).toBeLessThan(2.2);
    }
  }, 240_000);
});

describe("Domino when Milo is near", () => {
  const her = { x: 10, z: 20, yaw: 0 };
  it("looks round to him, whichever side he is on, but not over her own tail", () => {
    // Facing +z, her left is the +x side.
    expect(lookAt(her, { x: 11.5, z: 20 })).toBeCloseTo(1);
    expect(lookAt(her, { x: 8.5, z: 20 })).toBeCloseTo(-1);
    expect(lookAt(her, { x: 10, z: 24 })).toBeCloseTo(0);
    expect(lookAt(her, { x: 11.5, z: 21.5 })).toBeGreaterThan(0.3);
    expect(lookAt(her, { x: 11.5, z: 21.5 })).toBeLessThan(0.8);
    expect(lookAt(her, { x: 10.2, z: 16 })).toBe(0);
    // Whichever way she faces.
    expect(lookAt({ ...her, yaw: Math.PI / 2 }, { x: 10, z: 18.5 })).toBeCloseTo(1);
  });

  it("lifts her head as he comes up to her, and goes back to the grass when he stays about", () => {
    const seen = newNotice();
    expect(notice(seen, her, { x: 30, z: 20 }, 0)).toBeNull();
    expect(notice(seen, her, { x: 13, z: 20 }, 1)).toBeCloseTo(1);
    expect(notice(seen, her, { x: 13, z: 20 }, 4)).toBeCloseTo(1);
    expect(notice(seen, her, { x: 13, z: 20 }, 12)).toBeNull();
    // Off he goes, and comes again.
    expect(notice(seen, her, { x: 30, z: 20 }, 14)).toBeNull();
    expect(notice(seen, her, { x: 7, z: 20 }, 15)).toBeCloseTo(-1);
  });
});

describe("the apple she gets when Milo is down", () => {
  it("is eaten in three bites, with a heart or two, and is over soon", () => {
    expect(treatAt(-1)).toBeNull();
    expect(treatAt(TREAT.lasts + 0.01)).toBeNull();
    const sizes = Array.from({ length: 60 }, (_, i) => treatAt((TREAT.lasts * i) / 60)!.apple);
    for (let i = 1; i < sizes.length; i++) expect(sizes[i]).toBeLessThanOrEqual(sizes[i - 1]);
    expect(new Set(sizes).size).toBe(4);
    expect(sizes[0]).toBe(1);
    expect(sizes[sizes.length - 1]).toBe(0);
    // Something of a heart is seen on the way, and none at the very end.
    expect(Math.max(...Array.from({ length: 60 }, (_, i) => treatAt((TREAT.lasts * i) / 60)!.hearts[0].size))).toBeGreaterThan(0.8);
    expect(treatAt(TREAT.lasts - 0.001)!.hearts.every((h) => h.size < 0.05)).toBe(true);
  });
});
