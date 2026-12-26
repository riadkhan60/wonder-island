/**
 * Draws everybody of the last chapter, out over the sea and at the party:
 * whoever is ready and in sight, where the rules have them, with their arms,
 * eyes and knees, and as simply as it takes for a phone to draw them all. The
 * families live as long as the chapter does, so that those who flew in on
 * their clouds are there at the party too. No React in here.
 */
import * as THREE from "three";
import { EVERYBODY, EXTRAS, HOSTS, passenger } from "@/game/chapter/cast";
import { sizeOf } from "@/game/chapter/sizes";
import { smoothstep } from "@/game/core/math";
import { hashString } from "@/game/core/rng";
import type { Point3, WorldId } from "@/game/world/types";
import type { Sight } from "../lib/detail";
import { arrival } from "../worlds/canyon/field";
import { LIFTED, lookOf } from "./everybody";
import { CrowdDetail, type Family, type Onlooker, type Pose } from "./families";
import { Lids } from "./lids";

/** Somebody as they are in one picture. */
export interface Person extends Point3 {
  who: string;
  world: WorldId;
  yaw: number;
  /** How they lean with whatever carries them: nose down, and right side down, above 0. */
  pitch: number;
  roll: number;
  /** How big they are drawn: 1 for as big as they are. */
  size: number;
  /** So high off where they are, for joy. */
  hop: number;
  /** How far their arms are up, from 0 to 1. */
  lift: number;
  /** 1 as their feet touch down, and gone soon after: for soft knees. */
  landed: number;
  /** How fast asleep they are, from 0 to 1. */
  asleep: number;
  hidden: boolean;
}
export const newPerson = (who: string, world: WorldId): Person => ({ who, world, x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0, size: 1, hop: 0, lift: 0, landed: 0, asleep: 0, hidden: true });

/** Who looks at them, how sharply, and when. */
export interface CrowdView {
  camera: THREE.PerspectiveCamera;
  sight: Sight;
  /** So many triangles there may be of all of them. */
  most: number;
  now: number;
  /** Less motion is wanted: nobody sways or rocks. */
  calm: boolean;
}

/** A blink: how long it takes, how far the eyes are open in it, and how long it is till the next one, at the least and at the most. */
const BLINK = { time: 0.13, open: 0.12, every: [2.4, 5.4] } as const;
/** How arms sway at rest: how far, in radians, and how quickly. */
const SWAY = { far: 0.03, quick: 1.7 } as const;
/** How much lower and wider somebody is as they land. */
const KNEES = { lower: 0.16, wider: 0.08 } as const;
/** Whoever is asleep sinks a little, and breathes slowly: how much lower they are, how much of it goes with every breath, and how quickly. */
const SLEEPS = { lower: 0.07, breath: 0.022, quick: 1.9 } as const;
/** Their lids begin to sink when they are so far asleep, and from further off than this, in metres, nobody could tell whether they do. */
const LIDS = { from: 0.35, far: 45 } as const;
/** How quickly those who swim rock up and down. */
const ROCKS = 1.6;

/** What there is to know of somebody that never changes. */
interface Known {
  /** A number of their own, from 0 to 1. */
  own: number;
  cast: Onlooker["cast"];
  bob: number;
  /** How high their middle is, and how far they reach from there, with their arms up. */
  middle: number;
  reach: number;
}
const known = new Map<string, Known>();
function knownOf(who: string): Known {
  let mine = known.get(who);
  if (!mine) {
    const one = passenger(who);
    const { wide, long, tall } = sizeOf(one);
    const { cast, bob } = lookOf(one);
    mine = { own: (hashString(who) % 1000) / 1000, cast, bob, middle: tall / 2, reach: Math.hypot(tall / 2, Math.max(wide, long)) * 1.25 };
    known.set(who, mine);
  }
  return mine;
}

/** Whether somebody blinks just now. */
function blinks(own: number, now: number): boolean {
  const every = BLINK.every[0] + (BLINK.every[1] - BLINK.every[0]) * ((own * 7) % 1);
  return (((now + own * 31) % every) + every) % every < BLINK.time;
}

interface Seen extends Onlooker {
  person: Person;
  mine: Known;
  grown: number;
}

const frustum = new THREE.Frustum();
const sees = new THREE.Matrix4();
const around = new THREE.Sphere();
const at = new THREE.Matrix4();
const where = new THREE.Vector3();
const turned = new THREE.Quaternion();
const lies = new THREE.Euler(0, 0, 0, "YXZ");
const big = new THREE.Vector3();

export class CrowdMeshes {
  readonly group = new THREE.Group();
  /** How many triangles there are of all of them in this picture. */
  triangles = 0;
  private readonly families = new Map<WorldId, { family: Family; since: number }>();
  private readonly detail = new CrowdDetail();
  private readonly pool: Seen[] = [];
  private readonly seen: Seen[] = [];
  private readonly pose: Pose = { lift: 0, beat: 0, eyes: 1 };
  /** In the picture from the start, with none of them drawn: so they are ready before anybody falls asleep. */
  private readonly lids = new Lids(2 * (EVERYBODY.length + HOSTS.length + EXTRAS.length));

  constructor() {
    this.group.name = "everybody";
    this.group.add(this.lids.mesh);
  }

  has(world: WorldId): boolean {
    return this.families.has(world);
  }

  /** Takes in a family that is ready to be drawn. Whoever of them is in the picture `now` pops up in it. */
  add(family: Family, now: number): void {
    this.families.set(family.world, { family, since: now });
    this.group.add(family.mesh);
  }

  draw(people: Iterable<Person>, { camera, sight, most, now, calm }: CrowdView): void {
    frustum.setFromProjectionMatrix(sees.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    let n = 0;
    for (const person of people) {
      const ready = this.families.get(person.world);
      if (person.hidden || !ready) continue;
      const mine = knownOf(person.who);
      const grown = person.size * arrival(now - ready.since);
      around.center.set(person.x, person.y + person.hop + mine.middle * grown, person.z);
      around.radius = mine.reach * grown;
      if (!frustum.intersectsSphere(around)) continue;
      const one = (this.pool[n] ??= { person, mine, grown, cast: mine.cast, distance: 0, level: 0, weights: [] });
      one.person = person;
      one.mine = mine;
      one.grown = grown;
      one.cast = mine.cast;
      // Somebody drawn smaller may be simpler sooner.
      one.distance = around.center.distanceTo(camera.position) / grown;
      one.level = ready.family.levelOf(person.who);
      one.weights = ready.family.weights(person.who);
      this.seen[n++] = one;
    }
    this.seen.length = n;
    this.detail.pick(this.seen, sight, most);

    this.lids.begin();
    for (const { family } of this.families.values()) family.begin();
    for (const { person, mine, grown, level, distance } of this.seen) {
      const { x, y, z, yaw, pitch, roll, hop, lift, landed, asleep } = person;
      const rock = calm ? 0 : mine.bob * (1 - asleep) * (1 + Math.sin(now * ROCKS + mine.own * 9));
      const sinks = asleep * (SLEEPS.lower - (calm ? 0 : SLEEPS.breath * Math.sin(now * SLEEPS.quick + mine.own * 9)));
      at.compose(where.set(x, y + hop + rock, z), turned.setFromEuler(lies.set(pitch, yaw, roll)), big.set(1 + KNEES.wider * landed, 1 - KNEES.lower * landed - sinks, 1 + KNEES.wider * landed).multiplyScalar(grown));
      this.pose.lift = LIFTED * lift + (calm ? 0 : SWAY.far * Math.sin(now * SWAY.quick + mine.own * 9));
      this.pose.beat = now + mine.own;
      this.pose.eyes = blinks(mine.own, now) ? BLINK.open : 1 - (1 - BLINK.open) * asleep;
      const { family } = this.families.get(person.world)!;
      family.show(person.who, at, level, this.pose);
      const lids = asleep > LIDS.from && distance < LIDS.far && family.lidsOf(person.who);
      if (lids) this.lids.put(at, lids, smoothstep(LIDS.from, 1, asleep));
    }
    this.lids.end();
    this.triangles = 0;
    for (const { family } of this.families.values()) {
      family.end();
      family.mesh.visible = family.triangles > 0;
      this.triangles += family.triangles;
    }
  }

  /** Lets go of everything, and leaves the lids where they are: they are there again as soon as somebody else falls asleep. */
  dispose(): void {
    for (const { family } of this.families.values()) {
      family.dispose();
      this.group.remove(family.mesh);
    }
    this.families.clear();
    this.lids.dispose();
  }
}
