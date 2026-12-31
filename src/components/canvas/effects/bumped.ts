/** What is seen of a thing that Milo has bumped into: how much it swells, and what comes off it. */
import { swell, BUMP } from "@/game/logic/bumping";
import type { Toy, ToyKind } from "@/game/world/toys";
import type { WorldId } from "@/game/world/types";
import type { Burst } from "./particleBus";

/** By how much of its size a thing swells: big ones less, so that no roof moves by more than a hand's breadth or two. */
export function growsBy({ reach, tall, kind }: Pick<Toy, "reach" | "tall" | "kind">): number {
  // The trunk is what he bumps into; the crown is a good deal higher.
  const high = kind === "tree" ? Math.max(tall, 5) : tall;
  return Math.min(BUMP.grows, BUMP.most / Math.max(reach, high));
}

/** What is swelling just now: so many things at most, the oldest makes room. */
export class Swelling {
  private readonly since: Float64Array;
  private readonly most: Float64Array;
  private next = 0;

  constructor(places: number) {
    this.since = new Float64Array(places).fill(-10);
    this.most = new Float64Array(places);
  }

  /** Lets a thing swell from now on, and says which place it has. */
  begin(thing: Pick<Toy, "reach" | "tall" | "kind">, now: number): number {
    const place = this.next;
    this.next = (place + 1) % this.since.length;
    this.since[place] = now;
    this.most[place] = growsBy(thing);
    return place;
  }

  /** By how much of its size the thing in a place is bigger now. */
  by(place: number, now: number): number {
    return this.most[place] * swell(now - this.since[place]);
  }
}

/** Two greens, both lighter than the grass they are seen against. */
const GREENS = ["#c8f284", "#aee86a"] as const;
/** The leaves that come down where they are not green, or where the ground is so light that a deep green shows better. */
const LEAVES: Partial<Record<WorldId, readonly string[]>> = {
  forest: ["#ff9ec4", "#d6f79a", "#ffc65c", "#b79af0"],
  beach: ["#5fb04a", "#3f9447"],
  meadow: ["#ee5d48", "#ff9440", "#ffbd48"],
  funfair: ["#ffb3cf", "#a6d957", "#ffd0a6"],
  savanna: ["#a8b84a", "#8fae3c", "#7f9e3e"],
};

const LIGHT = ["#ffd84a", "#ffffff"] as const;
const COMES_OFF: Partial<Record<ToyKind, readonly string[]>> = {
  snow: ["#ffffff", "#e4f2ff"],
  sand: ["#f3dca4", "#fff0c9"],
  water: ["#ffffff", "#a8e4f5"],
  bubble: ["#ffffff", "#c4f1ff"],
  crystal: ["#ffffff", "#d9c8ff", "#a8f0ff"],
  shiny: ["#ffd84a", "#fff2a6"],
  bell: ["#ffd84a", "#fff2a6"],
};

/** A few leaves out of a tree's crown, or a few sparkles from the top of anything else, where he touches it: any lower and he would stand in front of them. */
export function comesOff(thing: Toy, world: WorldId, milo: { x: number; y: number; z: number }): Partial<Burst> & Pick<Burst, "x" | "y" | "z"> {
  const [dx, dz] = [milo.x - thing.x, milo.z - thing.z];
  const apart = Math.max(Math.hypot(dx, dz), 0.01);
  if (thing.kind === "tree" || thing.kind === "leaf") {
    const out = Math.min(thing.reach * 0.5, 1.3) / apart;
    const colors = (thing.kind === "tree" && LEAVES[world]) || GREENS;
    return { x: thing.x + dx * out, y: milo.y + 2.5, z: thing.z + dz * out, count: 6, colors, leaves: true, speed: 0.6, lift: 0.1, gravity: 0, life: 4, size: 0.3 };
  }
  const out = Math.min(thing.radius + 0.1, apart) / apart;
  return { x: thing.x + dx * out, y: milo.y + Math.min(Math.max(thing.tall, 0.8), 1.5) + 0.2, z: thing.z + dz * out, count: 6, colors: COMES_OFF[thing.kind] ?? LIGHT, speed: 1.9, lift: 0.9, gravity: 3, life: 0.8, size: 0.2 };
}
