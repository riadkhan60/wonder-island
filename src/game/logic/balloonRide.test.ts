/** What is seen of a flight: Milo hops into the basket and is carried off, and on the next island the balloon sets him down and floats to its place. */
import { describe, expect, it } from "vitest";
import { FIELD_WORLD } from "@/game/chapter/fieldPlaces";
import { PARTY_WORLD } from "@/game/chapter/partyPlaces";
import { CAMERA, viewAngle } from "@/game/config/player";
import { angleDelta } from "@/game/core/math";
import { crowns, solids } from "@/game/world/clearance";
import type { World } from "@/game/world/types";
import { ALL_WORLDS, getWorld } from "@/game/world/worlds";
import { BASKET, HURRY, RIDE, canHopIn, newRun, rideAt, runRide, type BalloonRide, type RideMoment } from "./balloonRide";
import { followDistance, orbit } from "./cameraGlide";
import { looksOver, looksUp } from "./followShot";

const FRAME = 1 / 60;
const forest = getWorld("forest");
/** The child looks at Milo from the south, as the camera does. */
const TO_THE_CHILD = 0;

type At = { x: number; y: number; z: number };
type Turned = At & { yaw: number };
/** Places all round the balloon from which it offers itself: right against the basket, and as far off as it is offered. */
const beside = ({ balloon }: World): Turned[] =>
  [1.42, 2.2, 3.3].flatMap((far) => Array.from({ length: 12 }, (_, k) => ({ x: balloon.x + Math.sin(k * 0.5236) * far, y: balloon.y + (k % 3) * 0.2 - 0.2, z: balloon.z + Math.cos(k * 0.5236) * far, yaw: k * 1.7 })));

const up = (place: Turned): BalloonRide => ({ way: "up", place, seen: true, hurried: false });
/** To where every visit to an island begins. */
function down(world: World): BalloonRide {
  const { x, z, yaw } = world.spawn;
  return { way: "down", place: { x, y: world.groundHeight(x, z), z, yaw }, seen: true, hurried: false };
}

/** Every frame of a ride, from its beginning until so many seconds later. */
const film = (ride: BalloonRide, world: World, seconds: number, facing = TO_THE_CHILD) =>
  Array.from({ length: Math.round(seconds / FRAME) + 1 }, (_, k) => ({ t: k * FRAME, ...rideAt(ride, world, k * FRAME, facing) }));
const far = (a: At, b: At) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
const inBasket = ({ x, y, z }: At): At => ({ x, y: y + BASKET.stands, z });

/** His feet are over the rim for as long as he is above it, half a foot to either side. */
function clearsTheRim({ t, milo, balloon }: ReturnType<typeof film>[number], where: string): void {
  const out = Math.hypot(milo.x - balloon.x, milo.z - balloon.z);
  if (Math.abs(out - BASKET.radius) < 0.12) expect(milo.y - balloon.y, `${where}, ${t.toFixed(2)} s, ${out.toFixed(2)} m from the middle`).toBeGreaterThan(BASKET.rim);
}

describe("as the balloon takes him along", () => {
  it("he hops in from wherever he stands beside it, over its rim and not through the wicker", () => {
    for (const place of beside(forest)) {
      const seen = film(up(place), forest, RIDE.hop);
      expect(far(seen[0].milo, place)).toBeLessThan(1e-6);
      for (const now of seen) clearsTheRim(now, "on the way in");
      const { milo, balloon } = rideAt(up(place), forest, RIDE.hop, TO_THE_CHILD);
      expect(far(milo, inBasket(balloon))).toBeLessThan(1e-6);
    }
  });

  it("looks like any other hop: up at first, then down, and then he stands", () => {
    const seen = film(up(beside(forest)[0]), forest, RIDE.up);
    for (const { t, milo } of seen) {
      if (t < RIDE.hop * 0.35) expect(milo.hops, `${t.toFixed(2)} s`).toBeGreaterThan(1);
      else if (t > RIDE.hop * 0.65 && t < RIDE.hop) expect(milo.hops, `${t.toFixed(2)} s`).toBeLessThan(-1);
      else if (t > RIDE.hop) expect(milo.hops, `${t.toFixed(2)} s`).toBeUndefined();
    }
    // It is the speed he really has.
    for (let k = 1; k < seen.length - 1; k++) {
      const { hops } = seen[k].milo;
      if (hops !== undefined && seen[k + 1].t < RIDE.hop) expect(hops).toBeCloseTo((seen[k + 1].milo.y - seen[k - 1].milo.y) / (2 * FRAME), 1);
    }
  });

  it("stands high enough in it for his face to be seen over the rim, and low enough for his feet not to be", () => {
    // His face is about 0.8 m over his feet.
    expect(BASKET.stands + 0.8).toBeGreaterThan(BASKET.rim);
    expect(BASKET.stands).toBeLessThan(BASKET.rim - 0.4);
  });

  it("the balloon waits for him to be in it, and then rises: slowly at first, and well off the ground before the veil closes", () => {
    const { balloon } = forest;
    const seen = film(up(beside(forest)[0]), forest, RIDE.up + 0.6);
    for (const now of seen) if (now.t < RIDE.hop) expect(now.balloon.y).toBe(balloon.y);
    const high = (t: number) => seen.find((now) => now.t >= t)!.balloon.y - balloon.y;
    expect(high(RIDE.hop + 0.35)).toBeLessThan(0.6);
    expect(high(RIDE.up)).toBeGreaterThan(2);
    expect(high(RIDE.up)).toBeLessThan(5);
    // And it does not stop as the veil closes over it.
    for (let k = 1; k < seen.length; k++) if (seen[k].t > RIDE.hop + 0.2) expect(seen[k].balloon.y).toBeGreaterThan(seen[k - 1].balloon.y);
    // It rises straight up.
    for (const now of seen) expect([now.balloon.x, now.balloon.z]).toEqual([balloon.x, balloon.z]);
  });

  it("he goes up with it, turns round to the child, and throws up his arms", () => {
    for (const place of beside(forest)) {
      const seen = film(up(place), forest, RIDE.up);
      for (const { t, milo, balloon } of seen) if (t >= RIDE.hop) expect(milo.y - balloon.y).toBeCloseTo(BASKET.stands, 6);
      const last = seen.at(-1)!;
      expect(Math.abs(angleDelta(last.milo.yaw, TO_THE_CHILD))).toBeLessThan(0.05);
      expect(last.milo.cheer).toBeGreaterThan(0.6);
    }
  });

  it("turns him right about always the same way round, though the camera is never quite still", () => {
    const place = beside(forest)[0];
    const towards = Math.atan2(forest.balloon.x - place.x, forest.balloon.z - place.z);
    const halfRound = (camera: number) => rideAt(up(place), forest, RIDE.hop + 0.3, towards + Math.PI + camera).milo.yaw;
    expect(Math.abs(angleDelta(halfRound(-0.02), halfRound(0.02)))).toBeLessThan(0.1);
  });

  it("is only for whoever stands beside it: not from high above it, or from far below", () => {
    const { balloon } = forest;
    const from = (over: number) => canHopIn({ x: balloon.x + 2, y: balloon.y + over, z: balloon.z }, balloon);
    expect([-0.5, 0.5, 1.5].map(from)).toEqual([true, true, true]);
    // Swimming over it in Sparkle Reef he would come down through it.
    expect([5, -4].map(from)).toEqual([false, false]);
  });
});

describe("as the balloon brings him to an island", () => {
  const all = [...ALL_WORLDS, PARTY_WORLD, FIELD_WORLD];

  it("comes down softly beside the place where every visit begins, on the side where it stands itself", () => {
    for (const world of all) {
      const { spawn, balloon } = world;
      const seen = film(down(world), world, RIDE.lands);
      expect(seen[0].balloon.y - world.groundHeight(spawn.x, spawn.z), world.id).toBeGreaterThan(5);
      for (let k = 1; k < seen.length; k++) {
        const [a, b] = [seen[k - 1].balloon, seen[k].balloon];
        expect(b.y, world.id).toBeLessThanOrEqual(a.y + 1e-9);
        expect([b.x, b.z]).toEqual([a.x, a.z]);
      }
      const { balloon: stands } = seen.at(-1)!;
      // Room for him between the basket and where he is set down, and no more than a hop.
      const out = Math.hypot(stands.x - spawn.x, stands.z - spawn.z);
      expect(out, world.id).toBeGreaterThan(BASKET.radius + 0.5);
      expect(out, world.id).toBeLessThan(2.6);
      const side = (at: { x: number; z: number }) => Math.sign(angleDelta(spawn.yaw, Math.atan2(at.x - spawn.x, at.z - spawn.z)));
      expect(side(stands), world.id).toBe(side(balloon));
      // It floats just over the ground, without sinking into it anywhere.
      const over = stands.y - world.groundHeight(stands.x, stands.z);
      expect(over, world.id).toBeGreaterThan(0);
      expect(over, world.id).toBeLessThan(0.35);
      // Slowly at the end.
      const [last, before] = [seen.at(-1)!.balloon.y, seen.at(-2)!.balloon.y];
      expect((before - last) / FRAME, world.id).toBeLessThan(1.2);
    }
  });

  it("sets him down exactly where every visit begins, turned the way it begins, over the rim", () => {
    for (const world of all) {
      const { spawn } = world;
      for (const now of film(down(world), world, RIDE.down)) {
        if (now.t <= RIDE.lands) expect(far(now.milo, inBasket(now.balloon))).toBeLessThan(1e-6);
        clearsTheRim(now, world.id);
      }
      const { milo } = rideAt(down(world), world, RIDE.down, TO_THE_CHILD);
      expect(far(milo, { x: spawn.x, y: world.groundHeight(spawn.x, spawn.z), z: spawn.z })).toBeLessThan(1e-6);
      expect(angleDelta(milo.yaw, spawn.yaw)).toBeCloseTo(0, 6);
      expect(milo.cheer).toBeCloseTo(0, 2);
    }
  });

  it("shows his face to the child as he comes down", () => {
    // The camera stands behind the place where he begins.
    const facing = forest.spawn.yaw + Math.PI;
    const { milo } = rideAt(down(forest), forest, 0.4, facing);
    expect(Math.abs(angleDelta(milo.yaw, facing))).toBeLessThan(1e-6);
    expect(milo.cheer).toBeGreaterThan(0.5);
  });

  it("then floats to its own place, and stands there as it always does", () => {
    for (const world of all) {
      const there = (t: number) => rideAt(down(world), world, t, TO_THE_CHILD).balloon;
      expect(far(there(RIDE.home), world.balloon), world.id).toBeLessThan(1e-9);
      expect(far(there(RIDE.home + 100), world.balloon), world.id).toBeLessThan(1e-9);
      // It sets out only once he is out of it.
      expect(far(there(RIDE.lands + 0.3), there(RIDE.lands)), world.id).toBeLessThan(0.02);
    }
  });

  it("goes over whatever grows or stands on the way there, and through nothing", () => {
    // The palms are the tallest things on the way, not quite five metres high; the signposts are about two.
    const [TALL, SIGN] = [4.6, 2.4];
    for (const world of ALL_WORLDS) {
      const things = [...solids(world.id), ...crowns(world.id)];
      for (let t = 0; t <= RIDE.home; t += 0.05) {
        const { balloon } = rideAt(down(world), world, t, TO_THE_CHILD);
        const near = (thing: { x: number; z: number }) => Math.hypot(thing.x - balloon.x, thing.z - balloon.z) - BASKET.radius;
        const high = balloon.y - world.groundHeight(balloon.x, balloon.z);
        expect(high, `${world.id}, ${t.toFixed(2)} s`).toBeGreaterThan(-0.05);
        if (high < TALL) expect(things.find((thing) => near(thing) < thing.reach), `${world.id}, ${t.toFixed(2)} s, ${high.toFixed(2)} m up`).toBeUndefined();
        if (high < SIGN) expect(near(world.signpost), `the signpost of ${world.id}, ${high.toFixed(2)} m up`).toBeGreaterThan(0.3);
      }
    }
  });
});

describe("the whole of a ride", () => {
  it("has nobody and nothing jump from one frame to the next", () => {
    for (const [ride, seconds] of [[up(beside(forest)[17]), RIDE.up + 0.6], [down(forest), RIDE.home + 0.5]] as const) {
      const seen = film(ride, forest, seconds);
      for (let k = 1; k < seen.length; k++) {
        const [a, b] = [seen[k - 1], seen[k]];
        const at = `${ride.way}, ${b.t.toFixed(2)} s`;
        expect(far(a.balloon, b.balloon) / FRAME, `the balloon: ${at}`).toBeLessThan(9);
        if (ride.way === "up" || b.t <= RIDE.down) {
          expect(far(a.milo, b.milo) / FRAME, `Milo: ${at}`).toBeLessThan(13);
          expect(Math.abs(angleDelta(a.milo.yaw, b.milo.yaw)) / FRAME, `his turn: ${at}`).toBeLessThan(16);
          expect(Math.abs(a.milo.cheer - b.milo.cheer) / FRAME, `his arms: ${at}`).toBeLessThan(9);
        }
        expect(Math.abs(a.eye.higher - b.eye.higher) / FRAME, `the camera: ${at}`).toBeLessThan(2.5);
      }
    }
  });

  it("has the camera look higher while he is up, and just as ever when he is set down", () => {
    const higher = (ride: BalloonRide, t: number) => rideAt(ride, forest, t, TO_THE_CHILD).eye.higher;
    expect(higher(up(beside(forest)[0]), 0)).toBe(0);
    expect(higher(up(beside(forest)[0]), RIDE.up)).toBeGreaterThan(0.95);
    expect(higher(down(forest), 0)).toBe(1);
    expect(higher(down(forest), RIDE.down)).toBe(0);
  });

  it("has the camera stay down there: by the balloon that he hops into, and by the place where he is set down, so that the new island stands still as he comes into its picture", () => {
    for (const { eye } of film(up(beside(forest)[4]), forest, RIDE.up)) expect(eye).toMatchObject({ x: forest.balloon.x, y: forest.balloon.y, z: forest.balloon.z });
    const ride = down(forest);
    for (const { eye } of film(ride, forest, RIDE.down)) expect(eye).toMatchObject({ x: ride.place.x, y: ride.place.y, z: ride.place.z });
  });

  it.each([
    ["a phone on its side", 844 / 390],
    ["a big screen", 16 / 9],
    ["an upright phone", 390 / 664],
    ["an upright tablet", 768 / 1024],
  ])("has him in the picture of %s until the veil closes, and from when it is half gone", (_, aspect) => {
    /** How far up the picture a point is, from -1 to 1, with the camera behind him as it usually is. */
    const upThePicture = ({ eye }: ReturnType<typeof film>[number], yaw: number, { x, y, z }: At): number => {
      const far = followDistance({ distance: CAMERA.distance, range: { start: CAMERA.distance, least: CAMERA.minDistance, most: CAMERA.maxDistance } }, 0, aspect);
      const shot = orbit({ x: eye.x, y: eye.y + CAMERA.targetHeight, z: eye.z }, yaw, CAMERA.pitch, far, { x: 0, y: 0, z: 0, lookX: 0, lookY: 0, lookZ: 0 });
      shot.lookY += looksOver(aspect, far) + looksUp(eye.higher, far);
      const tilt = Math.atan2(shot.lookY - shot.y, Math.hypot(shot.lookX - shot.x, shot.lookZ - shot.z));
      const along = (x - shot.x) * Math.sin(yaw) + (z - shot.z) * Math.cos(yaw);
      const deep = along * Math.cos(tilt) + (y - shot.y) * Math.sin(tilt);
      return ((y - shot.y) * Math.cos(tilt) - along * Math.sin(tilt)) / (deep * Math.tan((viewAngle(aspect) * Math.PI) / 360));
    };
    const face = ({ milo: { x, y, z } }: ReturnType<typeof film>[number]): At => ({ x, y: y + 1.05, z });
    for (const place of beside(forest)) {
      for (const now of film(up(place), forest, RIDE.up)) {
        expect(upThePicture(now, 0.7, now.milo), `his feet, ${now.t.toFixed(2)} s`).toBeGreaterThan(-1);
        expect(upThePicture(now, 0.7, face(now)), `his face, ${now.t.toFixed(2)} s`).toBeLessThan(0.75);
      }
    }
    for (const now of film(down(forest), forest, RIDE.down)) {
      if (now.t > 0.3) expect(upThePicture(now, forest.spawn.yaw, face(now)), `his face, ${now.t.toFixed(2)} s`).toBeLessThan(0.95);
      expect(upThePicture(now, forest.spawn.yaw, now.milo), `his feet, ${now.t.toFixed(2)} s`).toBeGreaterThan(-1);
    }
  });

  it("is short: two seconds up, not much more down, and the balloon is in its place before a child who turns back to it wonders", () => {
    expect(RIDE.up).toBeLessThanOrEqual(2);
    expect(RIDE.down).toBeLessThan(2.5);
    expect(RIDE.home - RIDE.down).toBeLessThan(5);
  });
});

describe("from frame to frame", () => {
  /** Runs it as the scene does, until so many seconds are over; what is to be told comes with the time at which it was. */
  function run(ride: BalloonRide, seconds: number, { frame = FRAME, ends = true, change = (now: BalloonRide) => now }: { frame?: number; ends?: boolean; change?: (now: BalloonRide, t: number) => BalloonRide } = {}) {
    const going = newRun();
    const told: [RideMoment, number][] = [];
    let aloft: BalloonRide | null = ride;
    let shown = null as ReturnType<typeof runRide>;
    let last = null as ReturnType<typeof runRide>;
    for (let t = frame; t <= seconds + 1e-9; t += frame) {
      if (aloft) aloft = change(aloft, t);
      shown = runRide(going, aloft, forest, frame, TO_THE_CHILD);
      if (shown) last = shown;
      for (const moment of shown?.moments ?? []) {
        told.push([moment, t]);
        if (moment === "over" && ends) aloft = null;
      }
    }
    return { told, shown, last };
  }
  const names = (told: [RideMoment, number][]) => told.map(([moment]) => moment);
  const when = (told: [RideMoment, number][], moment: RideMoment) => told.find(([name]) => name === moment)![1];

  it("tells of each moment once, in its turn, however long a frame takes", () => {
    for (const frame of [1 / 120, FRAME, 0.1, 0.25]) {
      const rises = run(up(beside(forest)[0]), 4, { frame, ends: false }).told;
      expect(names(rises), `${frame} s`).toEqual(["hops", "lands", "lifts", "over"]);
      expect(when(rises, "over") - RIDE.up).toBeLessThan(frame + 1e-6);
      const comes = run(down(forest), 9, { frame }).told;
      expect(names(comes), `${frame} s`).toEqual(["hops", "lands", "over"]);
      expect(when(comes, "over") - RIDE.down).toBeLessThan(frame + 1e-6);
    }
  });

  it("waits up in the air behind the veil until the island can be seen", () => {
    const going = newRun();
    const waits = { ...down(forest), seen: false };
    const first = runRide(going, waits, forest, FRAME, TO_THE_CHILD)!;
    for (let k = 0; k < 600; k++) expect(runRide(going, waits, forest, FRAME, TO_THE_CHILD)).toEqual(first);
    expect(first).toMatchObject({ moments: [], ...rideAt(waits, forest, 0, TO_THE_CHILD) });
    const next = runRide(going, { ...waits, seen: true }, forest, 0.5, TO_THE_CHILD)!;
    expect(next.balloon.y).toBeLessThan(first.balloon.y - 1);
  });

  it("goes on rising while the veil closes over it", () => {
    const closing = run(up(beside(forest)[0]), RIDE.up + 0.5, { ends: false, change: (now, t) => (t > RIDE.up ? { ...now, seen: false } : now) });
    expect(closing.shown!.balloon.y).toBeGreaterThan(rideAt(up(beside(forest)[0]), forest, RIDE.up + 0.4, TO_THE_CHILD).balloon.y);
  });

  it("goes by quickly for a child who presses to be there, without a jump", () => {
    for (const ride of [up(beside(forest)[5]), down(forest)]) {
      const usual = when(run(ride, 9).told, "over");
      const quick = when(run(ride, 9, { change: (now, t) => (t > 0.4 && !now.hurried ? { ...now, hurried: true } : now) }).told, "over");
      expect(quick, ride.way).toBeLessThan(0.4 + (usual - 0.4) / HURRY + 0.05);
      expect(quick, ride.way).toBeLessThan(1.2);
    }
  });

  it("has the balloon float to its place by itself once he is on his feet, at its own pace, and then stand there", () => {
    const hurried = { ...down(forest), hurried: true };
    const away = run(hurried, RIDE.down / HURRY + (RIDE.home - RIDE.down) - 0.1);
    expect(away.shown).not.toBeNull();
    expect(away.shown!.balloon.y).toBeGreaterThan(forest.balloon.y);
    const there = run(hurried, RIDE.down / HURRY + (RIDE.home - RIDE.down) + 0.1);
    expect(there.shown).toBeNull();
    // Where it was drawn last is where it stands.
    expect(far(there.last!.balloon, forest.balloon)).toBeLessThan(0.05);
  });

  it("stands in its place at once when a flight is called off, and starts each new ride from the beginning", () => {
    const going = newRun();
    for (let k = 0; k < 60; k++) runRide(going, up(beside(forest)[0]), forest, FRAME, TO_THE_CHILD);
    expect(runRide(going, null, forest, FRAME, TO_THE_CHILD)).toBeNull();
    const again = up(beside(forest)[1]);
    const first = runRide(going, again, forest, FRAME, TO_THE_CHILD)!;
    expect(first.moments).toEqual(["hops"]);
    expect(far(first.milo, again.place)).toBeLessThan(0.3);
  });
});
