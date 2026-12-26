/**
 * Everybody of the last chapter as they are drawn there: the two hundred who
 * are brought home, Lola's six lambs, and the twelve who wait at the
 * airfield. Each is their own model from home. A friend's eyes and arms are
 * apart from the rest of them, so that they blink, wave and cheer among all
 * the others; so are a dragonfly's wings. Whoever is alike is made once, and
 * everybody comes in simpler shapes for further off (see `simplified`).
 */
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { Passenger } from "@/game/chapter/cast";
import type { Bell } from "@/game/logic/lambRoundUp";
import type { MarmotId } from "@/game/logic/sledRace";
import { getWorld } from "@/game/world/worlds";
import { FAR_DETAIL, type Cast } from "../characters/farShapes";
import { getFriendModel, getLittleOneGeometry } from "../characters/friendParts";
import { merge, mirrored, type Vec3 } from "../lib/geometry";
import { simplified, welded } from "../lib/simplify";
import { buildDriver } from "../worlds/canyon/karts";
import { PONY_NAMES, PONY_PLACES, buildPony, placeParts, type PonyName } from "../worlds/castle/ponies";
import { ponyPose } from "../worlds/castle/ponyPose";
import { HINGES, buildDragonflyBody, buildWing, wingLift } from "../worlds/garden/dragonfly";
import { FLYERS } from "../worlds/garden/palette";
import { buildLamb, buildMarmot } from "../worlds/peaks/creatures";
import { ENGINE_SIZE, buildCousin } from "../worlds/railway/train";
import { lidsOf, type Shut } from "./lids";

type Geo = THREE.BufferGeometry;

/** Something of somebody that turns about a joint of its own: an arm or a wing. */
export interface Limb {
  kind: "arm" | "wing";
  /** Its joint is on the origin. */
  shape: Geo;
  joint: Vec3;
  /** Which side of them it is on: 1 for +x. */
  side: -1 | 1;
  /** How far an arm is held out from the body at rest, in radians. */
  rest: number;
  /** Of a dragonfly's four: 0 for the front pair, 1 for the back one. */
  pair: 0 | 1;
}

/** Somebody as they are made: standing on the origin, looking along +z. */
export interface Look {
  /** Everything that does not move by itself. */
  body: Geo;
  /** Both eyes, centred on the eye line, which is at `at`; null for whoever has them painted in their face. */
  eyes: { shape: Geo; at: Vec3 } | null;
  limbs: readonly Limb[];
  /** How much of them may be left out from afar: less of whoever is small, or has small eyes, as a pony has. */
  cast: Cast;
  /** How far somebody who swims bobs up and down. */
  bob: number;
}

/** What somebody's arms and wings are doing: how far the arms are lifted, in radians, and the time the wings beat to. */
export interface Moves {
  lift: number;
  beat: number;
}

/** Arms thrown up, cheering, in radians from where they rest. */
export const LIFTED = 2.1;

/** The other dragonflies are a little smaller than Shimmer, as they are over their pond. */
const LESS = 0.8;

/** Whoever has the same key is drawn alike. */
export function lookKey(who: Passenger): string {
  if (who.kind === "friend") return `friend ${who.species}`;
  if (who.kind === "little") return `little ${getWorld(who.world).mission.kind}`;
  if (who.world === "railway") return "cousin";
  return who.id.startsWith("lamb-") ? `lamb ${bellOf(who.id)}` : who.id;
}

const bellOf = (id: string) => id.split("-")[1] as Bell;

const whole = (body: Geo): Look => ({ body, eyes: null, limbs: [], cast: "littleOne", bob: 0 });

export function lookOf(who: Passenger): Look {
  if (who.kind === "friend") return friend(who);
  if (who.kind === "little") return whole(getLittleOneGeometry(getWorld(who.world).mission.kind));
  switch (who.world) {
    case "canyon":
      return whole(buildDriver(who.id as "skip" | "pepper" | "monty"));
    case "peaks":
      return whole(who.id.startsWith("lamb-") ? buildLamb(bellOf(who.id)) : buildMarmot(who.id as MarmotId));
    case "railway":
      // On their feet, and not up at the levers of an engine.
      return whole(buildCousin().translate(0, -0.92, -ENGINE_SIZE.seat.z));
    case "garden":
      return dragonfly(who.id as keyof typeof FLYERS);
    case "castle":
      return whole(standingPony(who.id.slice("pony-".length)));
    default:
      throw new Error(`Nobody knows how ${who.id} looks`);
  }
}

function friend(who: Passenger): Look {
  const { body, eyes, arm, rig, armRest: rest, hover = 0 } = getFriendModel(who.species!);
  return {
    body,
    eyes: { shape: eyes, at: rig.eyes },
    limbs: [
      { kind: "arm", shape: arm, joint: rig.armLeft, side: -1, rest, pair: 0 },
      { kind: "arm", shape: mirrored(arm), joint: rig.armRight, side: 1, rest, pair: 0 },
    ],
    cast: "friend",
    bob: hover,
  };
}

function standingPony(name: string): Geo {
  if (!PONY_NAMES.includes(name as PonyName)) throw new Error(`There is no pony called ${name}`);
  const model = buildPony(name as PonyName);
  const pose = ponyPose({ mix: { stand: 1, walk: 0, trot: 0, canter: 0, gallop: 0 }, stride: 0 });
  const places = placeParts(new THREE.Matrix4(), pose, PONY_PLACES.map(() => new THREE.Matrix4()));
  return merge(PONY_PLACES.map(({ part, side }, i) => (side > 0 ? model[part].clone() : side < 0 ? mirrored(model[part]) : model[part].clone()).applyMatrix4(places[i])));
}

/** Paints what may take a colour of its own (what is white, in the dragonflies' model) with `color`. */
function dyed(shape: Geo, color: string): Geo {
  const { color: colors, traits } = shape.attributes;
  const dye = new THREE.Color(color);
  for (let i = 0; i < colors.count; i++) {
    const share = traits.getX(i);
    const mixed = (own: number, to: number) => own * (1 + (to - 1) * share);
    colors.setXYZ(i, mixed(colors.getX(i), dye.r), mixed(colors.getY(i), dye.g), mixed(colors.getZ(i), dye.b));
  }
  return shape;
}

function dragonfly(id: keyof typeof FLYERS): Look {
  const size = id === "shimmer" ? 1 : LESS;
  const wing = dyed(buildWing(), FLYERS[id]).scale(size, size, size);
  return {
    body: dyed(buildDragonflyBody(), FLYERS[id]).scale(size, size, size),
    eyes: null,
    limbs: HINGES.flatMap(([x, y, z], pair) =>
      ([1, -1] as const).map((side): Limb => ({ kind: "wing", shape: side > 0 ? wing : mirrored(wing), joint: [side * x * size, y * size, z * size], side, rest: pair === 0 ? 0.22 : -0.26, pair: pair as 0 | 1 })),
    ),
    cast: "friend",
    bob: 0.1,
  };
}

const step = new THREE.Matrix4();

/** Where a limb goes, on somebody who stands on the origin. */
export function limbAt({ kind, joint: [x, y, z], side, rest, pair }: Limb, { lift, beat }: Moves, out: THREE.Matrix4): THREE.Matrix4 {
  out.makeTranslation(x, y, z);
  if (kind === "arm") return out.multiply(step.makeRotationZ(side * (rest + lift)));
  // The front wings are swept a little forward and the back ones back.
  return out.multiply(step.makeRotationY(side * rest)).multiply(step.makeRotationZ(side * wingLift(beat, pair, 1)));
}

/** Somebody in one piece, with their eyes in their face and their arms at rest. */
export function wholeOf({ body, eyes, limbs }: Look): Geo {
  const place = new THREE.Matrix4();
  return merge([body.clone(), ...(eyes ? [eyes.shape.clone().translate(...eyes.at)] : []), ...limbs.map((limb) => limb.shape.clone().applyMatrix4(limbAt(limb, { lift: 0, beat: 0 }, place)))]);
}

// ---------------------------------------------------------------------------
// The shapes for every distance
// ---------------------------------------------------------------------------

/** Somebody's shapes at every level of detail, nearest first. */
export interface Shapes {
  look: Look;
  /** The first without the eyes; the others with them in the face, where nobody could see them blink. */
  body: Geo[];
  eyes: Geo | null;
  /** Each arm's or wing's own shapes, likewise. */
  limbs: Geo[][];
  /** Where their lids go when they are asleep; null for whoever never is. */
  lids: Shut | null;
}

const ATTRIBUTES = ["position", "normal", "color"] as const;

/** Makes somebody's shapes, a short step at a time; only as they are where the browser cannot make them `simpler`. Wait for `simplifierReady` first. */
export function* shapeSteps(look: Look, simpler: boolean): Generator<void, Shapes, void> {
  const errors = simpler ? FAR_DETAIL[look.cast].slice(1) : [];
  const lids = lidsOf(look);
  yield;
  const near = welded(look.body, ATTRIBUTES);
  yield;
  const eyes = look.eyes && welded(look.eyes.shape, ATTRIBUTES);
  const face = eyes ? mergeGeometries([near, eyes.clone().translate(...look.eyes!.at)]) : near;
  if (!face) throw new Error("Could not put the eyes in a face.");
  const shapes: Shapes = { look, body: [near], eyes, limbs: [], lids };
  if (!simpler && eyes) shapes.body.push(face);
  for (const error of errors) {
    yield;
    shapes.body.push(simplified(face, error));
  }
  for (const limb of look.limbs) {
    yield;
    const own = welded(limb.shape, ATTRIBUTES);
    shapes.limbs.push([own, ...errors.map((error) => simplified(own, error))]);
  }
  return shapes;
}
