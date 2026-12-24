/**
 * World Post as it is seen. The rules say where Buttercup is, what is still to
 * be brought and where a parcel comes down; here the parcels are let down on
 * their rope, swing in her bends, fall under their parachute and are opened or
 * brought back, the mark on the ground goes along under them, and the garden
 * answers: lawns light up, animals lie down on their plates and names come.
 * Nothing here knows about React.
 */
import { clamp, expDamp, lerp, smoothstep } from "@/game/core/math";
import { parcelAt, POST, POST_FIELD, postTo, type WorldPostState } from "@/game/logic/worldPost";
import { CONTINENT_IDS, continentAt, type ContinentId } from "@/game/world/airfield/continents";
import { HEDGE_ANIMALS, HEDGE_LYING } from "@/game/world/airfield/layout";
import type { Point2, Point3 } from "@/game/world/types";
import { evenly, popped } from "./coming";
import { NAME, nameCard, type NameCard, PLATE } from "./gardenMap";
import { pointWay, type ShownWay } from "./lowArrow";
import { LOW_SIZE } from "./lowShots";
import { newUmbrella, openUmbrella } from "./parachute";
import { MIDDLE } from "./planeRide";
import { MARK, PARCEL } from "./postPieces";

// ---------------------------------------------------------------------------
// What is to be drawn
// ---------------------------------------------------------------------------

export interface ShownParcel extends Point3 {
  yaw: number;
  size: number;
  /** Which of the two ribbons it is tied with. */
  ribbon: number;
}
/** The rope: from under her, so high, down to the knot of the lowest parcel. */
export interface ShownRope extends Point2 {
  from: number;
  to: number;
  toX: number;
  toZ: number;
}
export interface ShownChute extends Point3 {
  yaw: number;
  open: number;
}
export interface ShownMark extends Point3 {
  size: number;
}
/** A ring that goes out over the water: how far it has come, and how much of it is left. */
export interface ShownRipple extends Point2 {
  far: number;
  strong: number;
}
/** Something to throw up in the air: a cheer where a parcel is opened, white puffs where one goes, or water. */
export interface PostBurst extends Point3 {
  kind: "gift" | "puff" | "splash";
}

// ---------------------------------------------------------------------------
// Its times and measures
// ---------------------------------------------------------------------------

/** How long everything takes, in seconds. */
const TIME = {
  /** A parcel to be let down on the rope, the upper one to take the place of the lower, and the empty rope to be drawn up. */
  rope: 0.6,
  moves: 0.45,
  up: 0.3,
  /** One that has come down hops for so long. Where it belongs it is opened after a while; elsewhere it lies there longer before it goes, and the next is let down soon after that. */
  hop: 0.35,
  opens: 0.55,
  lies: 1.3,
  goes: 0.25,
  another: 0.2,
  /** After it has come down where it belongs: the animal lies down, and the name comes. */
  animal: 0.3,
  name: 0.6,
  /** An animal to lie down, one after another so far apart; and a name to come or go. */
  down: 0.6,
  apart: 0.1,
  card: 0.35,
  /** A name that only says whose lawn this is comes after so long, and goes after so long. */
  tells: 0.15,
  told: 4,
  /** An animal to nod, whose lawn it was. */
  nods: 1.1,
  /** A ring to go out over the water. */
  ring: 1.45,
  /** Light to come and go; the mark; and the mark to go over to where the wind takes a parcel. */
  white: 0.2,
  gold: 0.4,
  mark: 0.18,
  glide: 0.3,
} as const;

/** The middle of her, as big as she is drawn. */
const HER = POST_FIELD.height + MIDDLE * LOW_SIZE;
/** The rope comes out from under her so high; and where two go in a flight, the second hangs so far over the first. */
const ROPE = { from: POST_FIELD.height + 0.5 * LOW_SIZE, stack: PARCEL.tied + 0.3 } as const;
/** As she turns, the parcels swing out by so much for every radian a second, no further than that, and so soon. */
const SWING = { out: 0.36, most: 0.8, soon: 6 } as const;
/** They sway to and fro on the rope: so far to either side, and so quickly. */
const SWAY = { wide: 0.3, pace: 0.9 } as const;
/** How high a parcel hops as it comes down. */
const HOP = 0.45;
/** In the water it lies so deep, and goes up and down by so much, so quickly. */
const FLOAT = { deep: 0.45, bobs: 0.12, pace: 5 } as const;
/** How much an animal grows and shrinks as it nods, and how often in a second. */
const NOD = { much: 0.1, pace: 2 } as const;
/** The mark lies so high over the ground, which is over the flowers, and so high over a plate or a name; and it rises to that on its last metre before it. */
const LIFT = { ground: 0.4, laid: 0.1, before: 1.6 } as const;

// ---------------------------------------------------------------------------
// The post, frame by frame
// ---------------------------------------------------------------------------

/** A parcel on the rope: how far it is let down, and its place there, 0 for the lowest. */
interface Hung {
  ribbon: number;
  down: number;
  slot: number;
}
/** The one that is on its way down: how high and how far beside her it was when it was let go. */
interface Fallen {
  ribbon: number;
  size: number;
  yaw: number;
  high: number;
  sideX: number;
  sideZ: number;
  since: number;
  to: Point2;
  lands: ContinentId | null;
}
/** One that has come down: where it belongs, on a lawn it is not for, or in the water; how long ago, and whether it has been opened or has gone. */
interface Lies extends Point2 {
  kind: PostBurst["kind"];
  at: ContinentId | null;
  ribbon: number;
  size: number;
  yaw: number;
  t: number;
  over: boolean;
}

export class PostShown {
  readonly parcels: ShownParcel[] = [];
  rope: ShownRope | null = null;
  chute: ShownChute | null = null;
  mark: ShownMark | null = null;
  ripple: ShownRipple | null = null;
  /** How far each animal lies on its plate, how big each name is, and how brightly each lawn is lit: white under a parcel, and gold where one is to go. */
  readonly lying = CONTINENT_IDS.map(() => 0);
  readonly names = CONTINENT_IDS.map(() => 0);
  readonly lights = CONTINENT_IDS.map(() => ({ white: 0, gold: 0 }));
  /** The arrow beside her that points the way. */
  readonly way: ShownWay = { x: 0, y: HER, z: 0, yaw: 0, size: 0 };
  /** What is to be thrown up in the air in this frame. */
  readonly bursts: PostBurst[] = [];

  private round = "";
  /** How long the round has been going on. */
  private clock = 0;
  private swing = 0;
  private hung: Hung[] = [];
  private falling: Fallen | null = null;
  private lies: Lies[] = [];
  private landed = 0;
  /** How low the rope reaches. */
  private low: number = ROPE.from;
  private readonly umbrella = newUmbrella();
  /** How long ago each lawn's own parcel came down, or -1; for how long its name still tells whose lawn it is; and how long its animal still nods. */
  private readonly given = CONTINENT_IDS.map(() => -1);
  private readonly told = CONTINENT_IDS.map(() => 0);
  private readonly nods = CONTINENT_IDS.map(() => 0);
  private readonly laid = CONTINENT_IDS.map(() => 0);
  private readonly carded = CONTINENT_IDS.map(() => 0);
  /** The mark: whether it is under her or where a parcel comes down, and how far it still has to go there. */
  private readonly marked = { x: 0, z: 0, size: 0, falls: false, offX: 0, offZ: 0, glide: 0 };
  private readonly cards: readonly NameCard[] = CONTINENT_IDS.map(nameCard);

  /** `ground` is how high the lawns, the banks and the water are. */
  constructor(private readonly ground: (x: number, z: number) => number) {}

  /** Moves everything on by a frame to where the rules have it. */
  show(state: WorldPostState, dt: number, calm: boolean): void {
    const round = `${state.seed} ${state.round}`;
    if (round !== this.round) this.begin(round);
    else this.clock += dt;
    this.parcels.length = this.bursts.length = 0;
    this.swing = calm ? 0 : expDamp(this.swing, clamp(state.plane.turning * SWING.out, -SWING.most, SWING.most), SWING.soon, dt);
    for (const each of this.lies) each.t += dt;
    this.given.forEach((since, i) => {
      if (since >= 0) this.given[i] += dt;
      this.told[i] = Math.max(0, this.told[i] - dt);
      this.nods[i] = Math.max(0, this.nods[i] - dt);
    });

    if (state.falling && !this.falling) this.letGo(state, state.falling, calm);
    if (!state.falling && this.falling) this.comeDown(state, this.falling);
    this.hang(state, dt, calm);
    // The animals first, and then what comes to lie on them.
    this.answer(state, dt, calm);
    this.fall(state, dt);
    this.lie(dt, calm);
    this.moveMark(state, dt);
    // When the child is to be helped, an arrow beside her points to the lawn.
    const { plane, wanted, lit, falling } = state;
    pointWay(this.way, plane, wanted.length > 0 ? postTo(state) : plane, lit && !falling, dt);
  }

  private begin(round: string): void {
    this.round = round;
    this.clock = this.swing = this.landed = 0;
    this.hung = [];
    this.lies = [];
    this.falling = this.chute = this.ripple = null;
    this.low = ROPE.from;
    this.umbrella.open = 0;
    this.marked.size = this.way.size = 0;
    this.given.fill(-1);
    for (const each of [this.told, this.nods, this.laid, this.carded, this.lying, this.names]) each.fill(0);
    for (const light of this.lights) light.white = light.gold = 0;
  }

  // --- The rope --------------------------------------------------------------

  /** Where a parcel on the rope is, and how big: small as it comes out from under her. */
  private place({ down, slot }: Hung, { plane }: WorldPostState): Point3 & { size: number } {
    const y = lerp(ROPE.from - PARCEL.tied * 0.4, POST.hangs + smoothstep(0, 1, slot) * ROPE.stack, smoothstep(0, 1, down));
    // The lower it hangs, the further it swings.
    const out = this.swing * clamp((ROPE.from - y) / (ROPE.from - POST.hangs), 0, 1);
    return { x: plane.x - Math.cos(plane.yaw) * out, y, z: plane.z + Math.sin(plane.yaw) * out, size: 0.3 + 0.7 * smoothstep(0, 0.6, down) };
  }

  private yaw(ribbon: number, calm: boolean): number {
    return calm ? 0 : SWAY.wide * Math.sin(this.clock * SWAY.pace + ribbon * 2);
  }

  /** Those that have come down in the wrong place and are not back with her yet. */
  private away(): Lies[] {
    return this.lies.filter(({ kind, t }) => kind !== "gift" && t < TIME.lies + TIME.another);
  }

  private hang(state: WorldPostState, dt: number, calm: boolean): void {
    const away = this.away();
    const count = Math.max(0, state.wanted.length - (state.falling ? 1 : 0) - away.length);
    this.hung.length = Math.min(this.hung.length, count);
    while (this.hung.length < count) {
      // No two have the same ribbon at a time.
      const has = [...this.hung, ...away, ...(this.falling ? [this.falling] : [])].map(({ ribbon }) => ribbon);
      const first = state.right % 2;
      this.hung.push({ ribbon: has.includes(first) ? 1 - first : first, down: 0, slot: this.hung.length });
    }
    this.hung.forEach((each, i) => {
      each.down = evenly(each.down, true, TIME.rope, dt);
      each.slot = Math.max(i, each.slot - dt / TIME.moves);
      const { x, y, z, size } = this.place(each, state);
      this.parcels.push({ x, y, z, size, yaw: this.yaw(each.ribbon, calm), ribbon: each.ribbon });
    });
    const [lowest] = this.parcels;
    const to = lowest ? lowest.y + PARCEL.tied * lowest.size : ROPE.from;
    this.low = to < this.low ? to : Math.min(to, this.low + ((ROPE.from - POST.hangs) * dt) / TIME.up);
    const { x, z } = state.plane;
    this.rope = this.low < ROPE.from ? { x, z, from: ROPE.from, to: this.low, toX: lowest?.x ?? x, toZ: lowest?.z ?? z } : null;
  }

  // --- On its way down -------------------------------------------------------

  private letGo(state: WorldPostState, { since, to, lands }: NonNullable<WorldPostState["falling"]>, calm: boolean): void {
    // If none hangs there yet, it is the one that lies where it does not belong: that is back with her at once.
    const [back] = this.hung.length > 0 ? [] : this.away();
    if (back) back.t = Math.max(back.t, TIME.lies);
    const lowest = this.hung.shift() ?? { ribbon: back?.ribbon ?? state.right % 2, down: 0, slot: 0 };
    const { x, y, z, size } = this.place(lowest, state);
    const { plane } = state;
    this.falling = { ribbon: lowest.ribbon, size, yaw: this.yaw(lowest.ribbon, calm), high: y, sideX: x - plane.x, sideZ: z - plane.z, since, to, lands };
  }

  private fall(state: WorldPostState, dt: number): void {
    const [at, falls] = [parcelAt(state), this.falling];
    if (!at || !falls) return;
    const t = (state.played - falls.since) / POST.fall;
    const floor = this.floor(falls.to, falls.lands);
    falls.size = Math.min(1, falls.size + dt / TIME.rope);
    const beside = 1 - smoothstep(0, 0.15, t);
    const { sideX, sideZ, high, yaw, size, ribbon } = falls;
    const parcel = { x: at.x + sideX * beside, y: floor + ((high - floor) * at.y) / POST.hangs, z: at.z + sideZ * beside, yaw, size, ribbon };
    this.parcels.push(parcel);
    this.hold(parcel, true, dt);
  }

  /** The parachute over a parcel: it opens as that falls, and folds when it is down. */
  private hold({ x, y, z, yaw }: ShownParcel, chute: boolean, dt: number): void {
    openUmbrella(this.umbrella, { vx: 0, vz: 0, chute }, dt);
    this.chute = this.umbrella.open > 0 ? { x, y, z, yaw, open: this.umbrella.open } : null;
  }

  /** How high a parcel comes to lie. */
  private floor({ x, z }: Point2, lands: ContinentId | null): number {
    if (lands === null) return -FLOAT.deep;
    const plate = HEDGE_ANIMALS.findIndex((each) => Math.hypot(x - each.x, z - each.z) < PLATE.radius + PARCEL.halfWide * 0.8);
    if (plate < 0) return this.ground(x, z);
    // One that is given to an animal still stands there as that lies down, and is lifted by it.
    const animal = HEDGE_ANIMALS[plate];
    const on = Math.abs(x - animal.x) < HEDGE_LYING.half[animal.animal] + PARCEL.halfWide && Math.abs(z - animal.z) < HEDGE_LYING.long + PARCEL.halfDeep;
    return Math.max(this.ground(x, z), Math.min(1, this.lying[plate]) * (PLATE.top + (on ? PLATE.animal / 2 : 0)));
  }

  /** How far a place is from the card with a name, or 0 on it. */
  private offCard(i: number, { x, z }: Point2): number {
    const card = this.cards[i];
    return Math.hypot(Math.max(0, Math.abs(x - card.x) - card.halfX), Math.max(0, Math.abs(z - card.z) - card.halfZ));
  }

  /** How high the mark has to be over a place so as to lie upon the plates and the names near it, animals and all. */
  private laidAt(x: number, z: number): number {
    let high = 0;
    const near = (off: number) => 1 - smoothstep(MARK.radius, MARK.radius + LIFT.before, off);
    HEDGE_ANIMALS.forEach((plate, i) => {
      const animal = Math.min(1, this.lying[i]) * (PLATE.top + PLATE.animal) * near(Math.hypot(x - plate.x, z - plate.z) - PLATE.radius);
      high = Math.max(high, animal, Math.min(1, this.names[i]) * NAME.top * near(this.offCard(i, { x, z })));
    });
    return high;
  }

  // --- Down ------------------------------------------------------------------

  private comeDown(state: WorldPostState, { ribbon, yaw, to, lands }: Fallen): void {
    this.falling = null;
    const mine = state.landed.length > this.landed;
    this.landed = state.landed.length;
    this.lies.push({ kind: lands === null ? "splash" : mine ? "gift" : "puff", at: lands, ribbon, size: 1, yaw, x: to.x, z: to.z, t: 0, over: false });
    if (lands === null) {
      this.bursts.push({ kind: "splash", x: to.x, y: 0, z: to.z });
      return;
    }
    const i = CONTINENT_IDS.indexOf(lands);
    if (mine) this.given[i] = 0;
    // Whose lawn it was is told by its name; but where the animals live is for the child to find, so the one that lives here only nods.
    else if (state.clue === "animal") this.nods[i] = TIME.nods;
    else this.told[i] = TIME.told + TIME.tells;
  }

  private lie(dt: number, calm: boolean): void {
    this.ripple = null;
    this.lies = this.lies.filter((each) => {
      const { kind, at, x, z, t, yaw, ribbon } = each;
      const goes = kind === "gift" ? TIME.opens : TIME.lies;
      const wet = kind === "splash";
      const hop = calm || wet ? 0 : Math.sin(clamp(t / TIME.hop, 0, 1) * Math.PI) * HOP;
      const bob = wet && !calm ? Math.sin(t * FLOAT.pace) * FLOAT.bobs : 0;
      const y = this.floor(each, at) + hop + bob;
      if (t >= goes && !each.over) {
        each.over = true;
        this.bursts.push({ kind: kind === "gift" ? "gift" : "puff", x, y: y + PARCEL.high, z });
      }
      const left = 1 - smoothstep(goes, goes + TIME.goes, t);
      if (wet && t < TIME.ring) this.ripple = { x, z, far: lerp(1.3, 4.6, t / TIME.ring), strong: 1 - t / TIME.ring };
      const parcel = { x, y, z, yaw, size: left, ribbon };
      if (left > 0) this.parcels.push(parcel);
      // The parachute belongs to the last that has come down, unless another is on its way already.
      if (!this.falling && this.lies[this.lies.length - 1] === each) this.hold(parcel, false, dt);
      return left > 0 || t < TIME.lies + TIME.another;
    });
    if (this.lies.length === 0 && !this.falling) this.chute = null;
  }

  // --- The garden answers ------------------------------------------------------

  private answer(state: WorldPostState, dt: number, calm: boolean): void {
    const { x, z } = state.plane;
    const under = state.falling ? state.falling.lands : this.hung.length > 0 ? continentAt(x, z) : null;
    // A name makes way for a parcel that comes down on it.
    const down = [...(this.falling ? [this.falling.to] : []), ...this.lies];
    CONTINENT_IDS.forEach((id, i) => {
      const lies = state.clue === "animal" ? this.clock >= i * TIME.apart : this.given[i] >= TIME.animal;
      this.laid[i] = evenly(this.laid[i], lies, TIME.down, dt);
      const nod = calm ? 0 : NOD.much * Math.sin((TIME.nods - this.nods[i]) * NOD.pace * Math.PI * 2) * (this.nods[i] / TIME.nods);
      this.lying[i] = popped(this.laid[i], calm) + nod;
      const told = this.told[i] > 0 && this.told[i] <= TIME.told;
      const free = down.every((at) => this.offCard(i, at) > PARCEL.halfWide);
      this.carded[i] = evenly(this.carded[i], free && (told || this.given[i] >= TIME.name), TIME.card, dt);
      this.names[i] = popped(this.carded[i], calm);
      const light = this.lights[i];
      light.white = evenly(light.white, under === id, TIME.white, dt);
      light.gold = evenly(light.gold, state.lit && state.wanted.includes(id), TIME.gold, dt);
    });
  }

  /** The mark is under her as long as something hangs there, and where a parcel comes down while it does. It says nothing of the wind before. */
  private moveMark(state: WorldPostState, dt: number): void {
    const { falling, plane } = state;
    const m = this.marked;
    const to = falling ? falling.to : this.hung.length > 0 ? plane : null;
    const falls = falling !== null;
    if (falls && !m.falls && m.size > 0 && to) {
      // From under her it goes over to where the wind takes the parcel.
      [m.offX, m.offZ, m.glide, m.falls] = [m.x - to.x, m.z - to.z, 1, true];
    } else if (m.size === 0) [m.falls, m.glide] = [falls, 0];
    const stays = to !== null && m.falls === falls;
    m.size = evenly(m.size, stays, TIME.mark, dt);
    if (stays) {
      m.glide = evenly(m.glide, false, TIME.glide, dt);
      const still = smoothstep(0, 1, m.glide);
      [m.x, m.z] = [to.x + m.offX * still, to.z + m.offZ * still];
    }
    if (m.size === 0) {
      this.mark = null;
      return;
    }
    const { x, z } = m;
    const { radius } = MARK;
    const ground = Math.max(this.ground(x, z), this.ground(x - radius, z), this.ground(x + radius, z), this.ground(x, z - radius), this.ground(x, z + radius));
    this.mark = { x, y: Math.max(ground + LIFT.ground, this.laidAt(x, z) + LIFT.laid), z, size: smoothstep(0, 1, m.size) };
  }
}
