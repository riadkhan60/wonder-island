/**
 * What a plane leaves behind her at Skylark Airfield: a flat ribbon in stripes
 * of colour, of smoke in the air where her tail went, or of foam on the water
 * behind her floats, that fades away all by itself. It is one mesh with room
 * for so many places and no more, so it costs one drawing however many loops
 * are flown one after another.
 */
import * as THREE from "three";
import { clamp, smoothstep } from "@/game/core/math";
import { WORLD } from "@/game/world/airfield/config";
import type { Point3 } from "@/game/world/types";
import { placePoint, type Place } from "../peaks/rides";
import type { Vec3 } from "../../lib/geometry";
import { FOAM, SMOKE } from "./palette";

export interface TrailLook {
  /** Where it comes out of her, in her own frame. */
  from: Vec3;
  /** Its stripes, from left to right for whoever flies behind her. */
  colours: readonly string[];
  /** Half its width where it leaves her, and how much wider it is by the time it is gone. */
  half: number;
  grows: number;
  /** How long it is there, in seconds, and how strong it is at first. */
  lasts: number;
  strong: number;
  /** It is laid down in steps no shorter than this, and there is room for so many of them. */
  every: number;
  most: number;
  /** Whether it runs out into nothing at either side; otherwise its edges are as sharp as its stripes. */
  soft?: true;
}

/** Where on a plane the smoke comes out. */
export const TAIL: Vec3 = [0, 1.06, -1.95];

/** What she leaves as she loops the loop. */
export const LOOP_RIBBON: TrailLook = { from: TAIL, colours: SMOKE, half: 0.8, grows: 0.35, lasts: 3, strong: 0.85, every: 0.7, most: 128 };
/** And on the water. */
export const WAKE: TrailLook = { from: [0, 0, -0.9], colours: FOAM, half: 0.62, grows: 2.2, lasts: 2.6, strong: 0.6, every: 0.5, most: 96, soft: true };

/** What she draws with over the sea, in the colour of the picture's pen, till a neat line takes its place. She is bigger there than anywhere else. */
export const penSmoke = (pen: string, size: number): TrailLook => ({ from: [TAIL[0] * size, TAIL[1] * size, TAIL[2] * size], colours: [pen, pen], half: 0.42 * size, grows: 0.9, lasts: 2.4, strong: 0.5, every: 0.8, most: 64, soft: true });

/** Where the wake is laid on from: right over the water, and flat on it, however she rocks. */
export function wakePlace(place: Place, out: Place): Place {
  return Object.assign(out, place, { y: WORLD.seaLevel + 0.04, pitch: 0, roll: 0 });
}

/** Closer to whoever looks than the first there is nothing to see of it, and from the second on there is all of it: it never hides the plane it comes out of. */
const CLEAR = { near: 4, far: 10.5 } as const;

/** A place the ribbon went through, the way to the plane's left there, and when it was. */
interface Mark {
  x: number;
  y: number;
  z: number;
  side: Vec3;
  at: number;
  /** Whether the ribbon goes on from the mark before, or begins here. */
  joined: boolean;
}

/** Each stripe has two edges of its own, so that no colour runs into the next. */
const EDGES = 2;

export class Trail {
  readonly geometry = new THREE.BufferGeometry();
  private marks: Mark[] = [];
  /** Whether a ribbon is being laid just now: its last mark goes along with her. */
  private laying = false;
  private readonly position: THREE.BufferAttribute;
  private readonly color: THREE.BufferAttribute;
  private readonly index: THREE.BufferAttribute;

  constructor(private readonly look: TrailLook) {
    const across = look.colours.length * EDGES;
    this.position = new THREE.BufferAttribute(new Float32Array(look.most * across * 3), 3);
    this.color = new THREE.BufferAttribute(new Float32Array(look.most * across * 4), 4);
    this.index = new THREE.BufferAttribute(new Uint16Array((look.most - 1) * look.colours.length * 6), 1);
    for (const attribute of [this.position, this.color, this.index]) attribute.setUsage(THREE.DynamicDrawUsage);
    look.colours.forEach((hex, stripe) => {
      const { r, g, b } = new THREE.Color(hex);
      for (let mark = 0; mark < look.most; mark++) for (let edge = 0; edge < EDGES; edge++) this.color.setXYZ(mark * across + stripe * EDGES + edge, r, g, b);
    });
    this.geometry.setAttribute("position", this.position);
    this.geometry.setAttribute("color", this.color);
    this.geometry.setIndex(this.index);
    this.geometry.setDrawRange(0, 0);
  }

  /** Lays the ribbon on to where the plane is `now`; with no place it ends, and whatever is laid later is another one. */
  lay(place: Place | null, now: number): void {
    if (!place) {
      this.laying = false;
      return;
    }
    const mark = (joined: boolean): Mark => {
      const [x, y, z] = this.look.from;
      const here = placePoint(place, [x, y, z]);
      const left = placePoint(place, [x + 1, y, z]);
      return { ...here, side: [left.x - here.x, left.y - here.y, left.z - here.z], at: now, joined };
    };
    if (!this.laying) {
      this.marks.push(mark(false), mark(true));
      this.laying = true;
    } else {
      const here = mark(true);
      this.marks[this.marks.length - 1] = here;
      const before = this.marks[this.marks.length - 2];
      if (Math.hypot(here.x - before.x, here.y - before.y, here.z - before.z) >= this.look.every) this.marks.push(mark(true));
    }
    if (this.marks.length > this.look.most) this.marks = this.marks.slice(this.marks.length - this.look.most);
  }

  /** Gets what is left of it ready to be drawn as it is `now`, for whoever looks from `eye`. False if there is nothing to see. */
  draw(now: number, eye?: Point3): boolean {
    const { colours, half, grows, lasts, strong, soft } = this.look;
    // A mark that is quite gone still ends the piece after it.
    const gone = this.marks.findIndex((mark) => now - mark.at < lasts);
    if (gone < 0) this.marks = [];
    else if (gone > 1) this.marks = this.marks.slice(gone - 1);
    const across = colours.length * EDGES;
    let drawn = 0;
    this.marks.forEach(({ x, y, z, side, at, joined }, i) => {
      const age = clamp((now - at) / lasts, 0, 1);
      const wide = half * (1 + grows * age);
      const seen = eye ? smoothstep(CLEAR.near, CLEAR.far, Math.hypot(x - eye.x, y - eye.y, z - eye.z)) : 1;
      for (let stripe = 0; stripe < colours.length; stripe++) {
        for (let edge = 0; edge < EDGES; edge++) {
          const out = wide * (1 - (2 * (stripe + edge)) / colours.length);
          const corner = i * across + stripe * EDGES + edge;
          const outermost = stripe + edge === 0 || stripe + edge === colours.length;
          this.position.setXYZ(corner, x + side[0] * out, y + side[1] * out, z + side[2] * out);
          this.color.setW(corner, soft && outermost ? 0 : strong * (1 - age) * seen);
        }
        // Nothing of any length is laid from one moment to the same one.
        if (i === 0 || !joined || at === this.marks[i - 1].at) continue;
        const [a, b] = [(i - 1) * across + stripe * EDGES, i * across + stripe * EDGES];
        for (const corner of [a, a + 1, b, b, a + 1, b + 1]) this.index.setX(drawn++, corner);
      }
    });
    this.geometry.setDrawRange(0, drawn);
    if (drawn === 0) return false;
    this.position.needsUpdate = this.color.needsUpdate = this.index.needsUpdate = true;
    return true;
  }

  /** Forgets all there is of it. */
  clear(): void {
    this.marks = [];
    this.laying = false;
    this.geometry.setDrawRange(0, 0);
  }
}

/** Smoke is seen from both sides, and hides nothing behind it from what is drawn after it. */
export function smokeMaterial(name = "smoke"): THREE.MeshBasicMaterial {
  const material = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide });
  material.name = name;
  return material;
}
