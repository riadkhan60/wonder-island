/**
 * Everybody as they stand in the storybook: the same figures as in the game,
 * but nearer to one size, so that a mouse fills its page as well as a giraffe
 * does. A giraffe is still the taller of the two.
 */
import * as THREE from "three";
import { passenger } from "@/game/chapter/cast";
import type { RacerId } from "@/game/logic/cupField";
import { limbAt, lookOf, type Limb, type Look } from "../chapter/everybody";
import { MILO_RIG, getMiloParts } from "../characters/miloParts";
import { merge } from "../lib/geometry";
import { KART_WHEELS, buildRacerKart, buildWheel } from "../worlds/canyon/karts";

type Geo = THREE.BufferGeometry;

export interface Figure {
  /** All that keeps still, standing at the origin and looking along +z. */
  body: Geo;
  /** Arms and wings, at the size of the body. */
  limbs: readonly Limb[];
  /** How wide, high and deep they are with their arms at rest. */
  size: THREE.Vector3;
  /** How far up in the air they are; 0 for whoever stands on the ground. */
  up: number;
}

/** How high somebody of a middling size is on their page, and how high such a one is in the game. */
const GROWN = { page: 2.25, game: 1.7 } as const;
const LITTLE = { page: 1.6, game: 0.6 } as const;
/** How much of the difference between big and small is left: with 0 all would be as high as each other, with 1 as they are. */
const LEFT_OVER = 0.3;
/** Nobody is wider than this, with their claws or their wings. */
const WIDEST = 3;
/** How high up those who never land hover. */
const HOVER = 1.5;
/** How much smaller than on a page of their own somebody is who only comes into the picture. */
const ON_A_VISIT = { grown: 0.82, little: 0.66 } as const;

const RACERS = ["skip", "pepper", "monty"];
const FLYERS = ["shimmer", "glint", "twizzle", "sunbeam"];

/** Milo, looking at whoever looks at him. */
function milo(): Look {
  const { torso, head, eyes, ear, arm, foot } = getMiloParts();
  const [neck, line] = [MILO_RIG.neck, MILO_RIG.eyeLine];
  const put = (shape: Geo, [x, y, z]: readonly [number, number, number]) => shape.clone().translate(x, y, z);
  const ears = [
    { shape: ear, at: MILO_RIG.earLeft, splay: 0.14 },
    { shape: ear, at: MILO_RIG.earRight, splay: -0.14 },
  ].map(({ shape, at, splay }) => shape.clone().rotateZ(splay).translate(at[0], at[1], at[2]));
  const top = merge([head.clone(), put(eyes, line), ...ears]);
  return {
    body: merge([torso.clone(), put(top, neck), put(foot, MILO_RIG.hipLeft), put(foot, MILO_RIG.hipRight)]),
    eyes: null,
    limbs: [
      { kind: "arm", shape: arm, joint: [...MILO_RIG.shoulderLeft], side: -1, rest: 0.3, pair: 0 },
      { kind: "arm", shape: arm, joint: [...MILO_RIG.shoulderRight], side: 1, rest: 0.3, pair: 0 },
    ],
    cast: "friend",
    bob: 0,
  };
}

/** A racer in their kart, on its wheels. */
function racer(who: string): Look {
  const wheels = (Object.keys(KART_WHEELS) as (keyof typeof KART_WHEELS)[]).flatMap((which) => {
    const { x, z, radius } = KART_WHEELS[which];
    return [-1, 1].map((side) => buildWheel(which).scale(side, 1, side).translate(side * x, radius, z));
  });
  return { body: merge([buildRacerKart(who as RacerId), ...wheels]), eyes: null, limbs: [], cast: "friend", bob: 0 };
}

const box = new THREE.Box3();
const limbBox = new THREE.Box3();
const place = new THREE.Matrix4();

function measured(who: string) {
  const look = who === "milo" ? milo() : RACERS.includes(who) ? racer(who) : lookOf(passenger(who));
  const body = look.eyes ? merge([look.body.clone(), look.eyes.shape.clone().translate(...look.eyes.at)]) : look.body.clone();
  box.setFromBufferAttribute(body.attributes.position as THREE.BufferAttribute);
  for (const limb of look.limbs) {
    const moved = limb.shape.clone().applyMatrix4(limbAt(limb, { lift: 0, beat: 0 }, place));
    box.union(limbBox.setFromBufferAttribute(moved.attributes.position as THREE.BufferAttribute));
  }
  const little = who !== "milo" && passenger(who).kind === "little";
  const { page, game } = little ? LITTLE : GROWN;
  const [wide, high] = [box.max.x - box.min.x, box.max.y - box.min.y];
  const scale = Math.min((page / high) * (high / game) ** LEFT_OVER, WIDEST / wide);
  return { body, limbs: look.limbs, scale, little, up: FLYERS.includes(who) ? HOVER : 0 };
}

const sizeOf = (scale: number) => {
  const size = box.getSize(new THREE.Vector3());
  // Whoever stands is as high as their head is above the ground.
  size.y = box.max.y - Math.min(0, box.min.y);
  return size.multiplyScalar(scale);
};

/** Whoever the page is about, with arms and wings that can move. */
export function buildFigure(who: string): Figure {
  const { body, limbs, scale, up } = measured(who);
  return {
    body: body.scale(scale, scale, scale),
    limbs: limbs.map((limb) => ({ ...limb, shape: limb.shape.clone().scale(scale, scale, scale), joint: [limb.joint[0] * scale, limb.joint[1] * scale, limb.joint[2] * scale] })),
    size: sizeOf(scale),
    up,
  };
}

/** Somebody who is in the picture because they are in the story, all in one piece. */
export function buildCompanion(who: string): { shape: Geo; up: number } {
  const { body, limbs, scale: own, little, up } = measured(who);
  const scale = own * (little ? ON_A_VISIT.little : ON_A_VISIT.grown);
  const shape = merge([body, ...limbs.map((limb) => limb.shape.clone().applyMatrix4(limbAt(limb, { lift: 0, beat: 0 }, new THREE.Matrix4())))]);
  return { shape: shape.scale(scale, scale, scale), up: up * 0.9 };
}
