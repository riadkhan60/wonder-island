/** One picture of the flight over the sea after the other: Buttercup with Milo in his seat and the little ones in their cups, everybody else on their clouds, and the clouds themselves, all where the rules have them. */
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { GUEST_WORLDS } from "@/game/chapter/cast";
import { newSea, type SeaState } from "@/game/chapter/rescue";
import { BOAT, isletOf } from "@/game/chapter/sea";
import { littleOnesOf } from "@/game/chapter/adrift";
import { onCloud, seatsOn } from "@/game/chapter/seats";
import { angleDelta } from "@/game/core/math";
import { NOTHING, ace, besideIsland, fly, held, type SeaChild } from "@/test/bigRescue";
import type { Place } from "../worlds/peaks/rides";
import { GLIDER_SEATS, PLANE_SEAT } from "../worlds/airfield/planes";
import { chapterView } from "./chapterView";
import { SeaShown } from "./seaShown";

const WIDE = 844 / 390;
const FPS = 30;
const matrixOf = ({ x, y, z, yaw, pitch, roll }: Place) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(pitch, yaw, roll, "YXZ")), new THREE.Vector3(1, 1, 1));
/** A place in the world, as whoever sits in her has it. */
const inHer = (place: Place, { x, y, z }: { x: number; y: number; z: number }) => new THREE.Vector3(x, y, z).applyMatrix4(matrixOf(place).invert());

/** Flies a child, with every picture drawn, for so many minutes or until something has come about. */
function shownFor(child: SeaChild, from: SeaState, until: number | ((sea: SeaState) => boolean), look: (sea: SeaState, shown: SeaShown, was: SeaState) => void): SeaState {
  const shown = new SeaShown(from);
  return fly(child, {
    from,
    fps: FPS,
    ...(typeof until === "number" ? { most: until } : { most: 5, done: until }),
    look: (sea, _, was) => {
      shown.go(sea, WIDE, 1 / FPS, false);
      look(sea, shown, was);
    },
  }).sea;
}
/** The beach has been fetched. */
const beachIsHome = (sea: SeaState): boolean => sea.islands.beach.stage === "following";
/** Goes for whatever is shown, and loops on the way every few seconds. */
const looping: SeaChild = (sea) => ({ ...(ace(sea) ?? NOTHING), hop: sea.now % 5 < 0.2 });

describe("the flight over the sea, in pictures", () => {
  it("has everybody who has come out from under their cloud, and nobody else", () => {
    let seen = 0;
    shownFor(ace, besideIsland("beach", ["forest"]), beachIsHome, (sea) => {
      expect(chapterView.people).toHaveLength(206);
      const wrong = chapterView.people.filter(({ hidden, world }) => hidden !== (world === "airfield" || sea.islands[world].up === null));
      expect(wrong.map(({ who }) => who)).toEqual([]);
      seen = Math.max(seen, chapterView.people.filter(({ hidden }) => !hidden).length);
    });
    // Those from the forest and from the beach.
    expect(seen).toBe(12);
  });

  it("has the little ones in their cups on her wings, however she leans, and in a loop as well", () => {
    const wrong: string[] = [];
    let [rode, upside, leaned] = [0, 0, 0];
    shownFor(looping, besideIsland("jungle"), 2, (sea, { place }) => {
      const { caught, across } = sea.islands.jungle;
      littleOnesOf("jungle").forEach(({ id }, i) => {
        const at = caught[i];
        // On the way there and on the way across they are in the air.
        if (at === null || sea.now < at + 1.1 || across[i] !== null) return;
        const one = chapterView.people.find(({ who }) => who === id)!;
        const [x, y, z] = GLIDER_SEATS[i];
        const from = inHer(place, one).distanceTo(new THREE.Vector3(x, y - 0.12, z));
        if (from > 1e-6) wrong.push(`${id} is ${from.toFixed(2)} m from the cup`);
        if (one.pitch !== place.pitch || one.roll !== place.roll || Math.abs(angleDelta(one.yaw, place.yaw)) > 1e-9) wrong.push(`${id} does not lean with her`);
        if (one.size > 0.7) wrong.push(`${id} is too big for the cup`);
        rode++;
        if (Math.cos(place.pitch) < 0) upside++;
        if (Math.abs(place.roll) > 0.2) leaned++;
      });
    });
    expect([...new Set(wrong)].slice(0, 5)).toEqual([]);
    expect(rode).toBeGreaterThan(300);
    expect(upside).toBeGreaterThan(5);
    expect(leaned).toBeGreaterThan(20);
  });

  it("has the others on their seats, each cloud's own family on it, standing up straight", () => {
    const wrong: string[] = [];
    shownFor(looping, newSea(["forest", "snow", "meadow"], 0), 0.6, () => {
      for (const world of ["forest", "snow", "meadow"] as const) {
        const cloud = chapterView.clouds.find((one) => one.world === world)!;
        for (const seat of seatsOn(world)) {
          const one = chapterView.people.find(({ who }) => who === seat.who.id)!;
          const at = onCloud(cloud, seat, { x: 0, y: 0, z: 0, yaw: 0 });
          if (one.hidden || Math.hypot(one.x - at.x, one.y - at.y, one.z - at.z) > 1e-9) wrong.push(`${one.who} is not on the seat`);
          if (one.pitch !== 0 || one.roll !== 0) wrong.push(`${one.who} leans`);
        }
      }
    });
    expect([...new Set(wrong)]).toEqual([]);
  });

  it("has every cloud as it is just then: asleep on its island, awake, and behind her; and a puff under everybody who drifts about", () => {
    const awake = new Set<string>();
    let drifted = 0;
    shownFor(ace, besideIsland("beach", ["forest"]), beachIsHome, (sea) => {
      expect(chapterView.clouds.map(({ world }) => world)).toEqual(GUEST_WORLDS);
      for (const { world, x, y, z, face, awake: colour } of chapterView.clouds) {
        const islet = isletOf(world);
        if (sea.islands[world].stage === "asleep") {
          expect([x, y, z]).toEqual([islet.x, BOAT.deck, islet.z]);
          expect(face).toBe("asleep");
          expect(colour).toBe(0);
        } else if (colour === 1) awake.add(world);
      }
      const drifting = chapterView.people.filter(({ who, world }) => {
        if (world === "airfield" || sea.islands[world].up === null) return false;
        const i = littleOnesOf(world).findIndex(({ id }) => id === who);
        return i >= 0 && sea.islands[world].caught[i] === null;
      });
      expect(chapterView.puffs).toHaveLength(drifting.length);
      drifting.forEach(({ x, y, z, world }, i) => expect(chapterView.puffs[i]).toEqual({ x, y, z, size: 1, world }));
      drifted = Math.max(drifted, drifting.length);
    });
    expect([...awake].sort()).toEqual(["beach", "forest"]);
    expect(drifted).toBe(littleOnesOf("beach").length);
  });

  it("has the great cloud on the airfield with its face to her, and lets it float up when it has woken", () => {
    let high = 0;
    let turned = 0;
    let first: number | null = null;
    const end = shownFor(ace, newSea(GUEST_WORLDS, 0), 3, (sea) => {
      const great = chapterView.great!;
      expect([great.x, great.z]).toEqual([0, 0 - great.away]);
      expect(great.y - great.up).toBeCloseTo(BOAT.deck, 9);
      if (sea.phase !== "opening" && sea.phase !== "done") {
        expect(great.y).toBe(BOAT.deck);
        expect(great.away).toBe(0);
        first ??= great.yaw;
        turned = Math.max(turned, Math.abs(angleDelta(first, great.yaw)));
      }
      high = Math.max(high, great.y);
    });
    expect(end.phase).toBe("done");
    expect(turned).toBeGreaterThan(0.5);
    expect(high).toBeGreaterThan(BOAT.deck + 15);
  });

  it("has Milo in his seat with his paws on the wheel, and the camera behind them", () => {
    let nearest = Infinity;
    let first: boolean | null = null;
    shownFor(looping, besideIsland("jungle"), 1, (sea, { place, carry, camera }) => {
      const at = inHer(place, carry);
      expect(Math.hypot(at.x, at.y - PLANE_SEAT.y, at.z - PLANE_SEAT.z)).toBeLessThan(1e-9);
      expect([carry.yaw, carry.pitch, carry.roll, carry.pose, carry.size]).toEqual([place.yaw, place.pitch, place.roll, "sit", 1]);
      expect(carry.steer).toBe(sea.plane.steer);
      first ??= camera.cut;
      nearest = Math.min(nearest, Math.hypot(camera.shot.x - place.x, camera.shot.y - place.y, camera.shot.z - place.z));
    });
    expect(first).toBe(true);
    expect(nearest).toBeGreaterThan(2.5);
    expect(nearest).toBeLessThan(9);
  });

  it("turns her propeller as long as time goes on, and leaves smoke only in a loop", () => {
    const from = newSea([], 0);
    const shown = new SeaShown(from);
    shown.go(from, WIDE, 1 / 60, false);
    const before = shown.spin.turned;
    shown.go(from, WIDE, 0, false);
    expect(shown.spin.turned).toBe(before);
    for (let i = 0; i < 60; i++) shown.go(from, WIDE, 1 / 60, false);
    expect(shown.spin.turned).toBeGreaterThan(before + 2);
    let smoked = 0;
    shownFor(held({ hop: true }), from, 0.2, (sea, { loops }) => {
      expect(loops).toBe(sea.plane.loop > 0);
      if (loops) smoked++;
    });
    expect(smoked).toBeGreaterThan(20);
  });
});
