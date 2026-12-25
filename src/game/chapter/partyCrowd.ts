/**
 * Everybody at the party as they are drawn. Where they belong, and how they
 * leap about, is in partyMoves; here they get their manners. They make way for
 * Milo and close up again behind him, so that he can go right through the
 * middle of a family without walking into anybody. They look at him when he is
 * near, and hop along when one of his hops runs past.
 *
 * Only for the drawing: one `go` for every picture.
 */
import { PLAYER } from "@/game/config/player";
import { angleDelta, clamp, expDamp, smoothstep } from "@/game/core/math";
import type { Point2, Point3 } from "@/game/world/types";
import { PARTY, rippleAt, type PartyStage, type PartyState } from "./party";
import { guestAt, type Whereabouts } from "./partyMoves";
import { PHOTO_PLACES } from "./photo";
import { sizeOf } from "./sizes";

export interface Figure extends Whereabouts {
  who: string;
  /** So high off the ground, for a hop along with his. */
  hop: number;
  /** On a leap. */
  air: boolean;
  /** 1 as their feet touch the ground, and gone soon after: for soft knees. */
  landed: number;
}

/** How they make way: from how far off they see him come, how much room they leave him, how far from their place they go at the most, and how fast they step out of the way and back. */
const WAY = { sees: 2.8, room: 0.12, most: 1.55, out: 11, back: 4 } as const;
/** How they look at him: from how far, and how fast they turn: so gently, and never faster than so many radians in a second. */
const LOOK = { from: 9, gentle: 6, most: 5, missed: 0.9 } as const;
/** For how long their knees are soft. */
const LANDS = 0.4;
/** How everybody cheers when the second picture is taken: how high they hop, how fast, and for how long. */
const CHEER = { high: 0.45, fast: 7.5, last: 3.6 } as const;

/** Everybody's arms go up just before it clicks with everybody in the picture: from so long before it, until so long. */
const ARMS = { from: 0.75, until: 0.2 } as const;

/** How far everybody has their arms up for that picture, from 0 to 1, and Milo with them. */
export function armsUp({ stage, now, since }: Pick<PartyState, "stage" | "now" | "since">): number {
  const spent = now - since;
  if (stage === "smile") return smoothstep(PARTY.smiles - ARMS.from, PARTY.smiles - ARMS.until, spent);
  return stage === "second" ? smoothstep(PARTY.cheers, CHEER.last, spent) : 0;
}

/** How high somebody hops as everybody cheers, each a little `quicker` than the next and `late` by some of a hop. */
export function cheerHop({ stage, now, since }: Pick<PartyState, "stage" | "now" | "since">, quicker = 0, late = 0): number {
  const t = now - since;
  if (stage !== "second" || t > CHEER.last) return 0;
  return CHEER.high * smoothstep(0, 0.5, t) * smoothstep(CHEER.last, CHEER.last - 0.8, t) * Math.abs(Math.sin(t * CHEER.fast * (1 + quicker) + late));
}

/** In these he runs about, and they have eyes for him. */
const LOOKING: readonly PartyStage[] = ["arrival", "party", "missing", "back"];

class Person {
  readonly figure: Figure;
  /** How far beside their place they are, and turned away from how they stand there. */
  private x = 0;
  private z = 0;
  private turn = 0;
  private touched = -Infinity;
  private readonly room: number;

  constructor(
    who: string,
    wide: number,
    private readonly flies: boolean,
    /** For those right in his way: to which side they go. */
    private readonly side: 1 | -1,
  ) {
    this.figure = { who, x: 0, y: 0, z: 0, yaw: 0, on: "cloud", hop: 0, air: false, landed: 0 };
    this.room = PLAYER.radius + Math.min(0.6, wide * 0.8) + WAY.room;
  }

  go(party: PartyState, milo: Point3, ahead: Point2, dt: number): void {
    const { figure } = this;
    const { now, stage } = party;
    const was = figure.on;
    guestAt(party, figure.who, figure);
    figure.air = figure.on === "leap";
    if (was === "leap" && figure.on === "ground") this.touched = now;
    figure.landed = clamp(1 - (now - this.touched) / LANDS, 0, 1);

    const [dx, dz] = [figure.x - milo.x, figure.z - milo.z];
    const far = Math.hypot(dx, dz);
    const stands = figure.on === "ground" && !this.flies;
    this.makeWay(stands && far < WAY.sees, dx, dz, ahead, dt);
    figure.x += this.x;
    figure.z += this.z;

    // Everybody looks for him when he is missing, but nobody turns their back on the camera.
    const looks = LOOKING.includes(stage) && figure.on === "ground" && (stage === "missing" || far < LOOK.from);
    const to = looks ? angleDelta(figure.yaw, Math.atan2(milo.x - figure.x, milo.z - figure.z)) : 0;
    const most = stage === "missing" ? LOOK.missed : Math.PI;
    const step = angleDelta(this.turn, clamp(to, -most, most)) * (1 - Math.exp(-LOOK.gentle * dt));
    this.turn += clamp(step, -LOOK.most * dt, LOOK.most * dt);
    figure.yaw += this.turn;

    figure.hop = figure.on === "ground" ? Math.max(rippleAt(party, figure, now), cheerHop(party, 0.13 * this.side, figure.x * 1.7)) : 0;
  }

  /** Steps to the side of his way, and out of his reach in any case. `dx`, `dz` is where their place is from Milo. */
  private makeWay(sees: boolean, dx: number, dz: number, ahead: Point2, dt: number): void {
    let [x, z] = [0, 0];
    if (sees && (ahead.x !== 0 || ahead.z !== 0)) {
      const before = dx * ahead.x + dz * ahead.z;
      // To the left of the way he goes.
      const beside = dx * ahead.z - dz * ahead.x;
      const now = beside + this.x * ahead.z - this.z * ahead.x;
      const side = Math.abs(now) > 0.05 ? Math.sign(now) : this.side;
      const wants = (this.room - side * beside) * smoothstep(WAY.sees, WAY.sees - 1.1, before) * smoothstep(-this.room - 0.3, -this.room * 0.5, before);
      if (wants > 0) [x, z] = [side * ahead.z * wants, -side * ahead.x * wants];
    }
    const rate = x !== 0 || z !== 0 ? WAY.out : WAY.back;
    this.x = expDamp(this.x, x, rate, dt);
    this.z = expDamp(this.z, z, rate, dt);
    if (sees) {
      const [px, pz] = [dx + this.x, dz + this.z];
      const off = Math.hypot(px, pz);
      if (off < this.room) {
        const [ux, uz] = off > 0.001 ? [px / off, pz / off] : [this.side * ahead.z || this.side, -this.side * ahead.x];
        this.x = ux * this.room - dx;
        this.z = uz * this.room - dz;
      }
    }
    const beside = Math.hypot(this.x, this.z);
    if (beside > WAY.most) {
      this.x *= WAY.most / beside;
      this.z *= WAY.most / beside;
    }
  }
}

export class PartyCrowd {
  private readonly people: ReadonlyMap<string, Person>;
  /** All of them, in the order of the picture. */
  readonly figures: readonly Figure[];
  private readonly milo: { x: number; z: number } = { x: NaN, z: NaN };
  /** The way he goes: a unit vector, or nothing while he stands. */
  private readonly ahead = { x: 0, z: 0 };

  constructor() {
    const people = PHOTO_PLACES.map(({ who, flies }, i) => new Person(who.id, sizeOf(who).wide, flies, i % 2 === 0 ? 1 : -1));
    this.people = new Map(people.map((person) => [person.figure.who, person]));
    this.figures = people.map((person) => person.figure);
  }

  at(id: string): Figure {
    const person = this.people.get(id);
    if (!person) throw new Error(`Nobody at the party is called ${id}`);
    return person.figure;
  }

  /** Everybody on to this moment, `dt` seconds after the last one. */
  go(party: PartyState, milo: Point3, dt: number): void {
    const [dx, dz] = [milo.x - this.milo.x, milo.z - this.milo.z];
    const far = Math.hypot(dx, dz);
    // Not where he was stood somewhere else, nor before the first picture.
    const walks = far > 0.4 * dt && far < 1.5;
    this.ahead.x = walks ? dx / far : 0;
    this.ahead.z = walks ? dz / far : 0;
    this.milo.x = milo.x;
    this.milo.z = milo.z;
    for (const person of this.people.values()) person.go(party, milo, this.ahead, dt);
  }
}
