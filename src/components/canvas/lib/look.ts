/**
 * The look the shaders are made with. Whatever the sun shines on is drawn with
 * a dressed material: one that has the shader it always had, and after it
 * whatever the graphics upgrades that are switched on add for its kind of
 * thing (see `upgrades/patches.ts`). With all of them off nothing is added,
 * and the picture is the one from before there were any.
 *
 * Changing the look takes effect with the next picture. A material keeps the
 * shaders it had, so that going back and forth between two looks costs time
 * only once.
 */
import type * as THREE from "three";
import { NO_UPGRADES, UPGRADES, type Strengths, type Upgrade } from "@/game/config/graphics";
import { patches } from "../upgrades/patches";

export type Shader = Parameters<THREE.Material["onBeforeCompile"]>[0];

/**
 * What a thing is, as far as the look goes: the ground; what is painted on it,
 * such as a road or a rug; somebody, or a vehicle; a single thing that was
 * built; plants, rocks and all else that stands about in many copies; what a
 * child looks for, and what shows the way to it: a star, a gem, a sign; and
 * what gives light and takes none from the sun: a lantern, a bulb, a sparkle.
 */
export const KINDS = ["ground", "paint", "body", "prop", "scenery", "prize", "light"] as const;
export type Kind = (typeof KINDS)[number];

/** What one upgrade adds to shaders. */
export interface Patch {
  readonly upgrade: Upgrade;
  /** The kinds of things it changes. */
  readonly kinds: readonly Kind[];
  /** What its part of the shader reads. */
  readonly uniforms: Readonly<Record<string, THREE.IUniform>>;
  /** Writes its part into a shader. */
  apply(shader: Shader, strength: 1 | 2, kind: Kind): void;
}

let look: Strengths = NO_UPGRADES;

/** Every dressed material that has a shader just now, and what it is for. */
const inUse = new Map<THREE.Material, Kind>();

/** What every dressed material is for, whether it has been drawn yet or not. */
const kinds = new WeakMap<THREE.Material, Kind>();

/** What a thing with this material is, or nothing for one that does not follow the look. */
export const kindOf = (material: THREE.Material): Kind | undefined => kinds.get(material);

const forKind = (kind: Kind) => patches().filter((patch) => patch.kinds.includes(kind));

/**
 * What sets the shaders of a kind of thing apart from those it had before
 * there were any upgrades: nothing at all while none that changes it is on.
 * The kind is part of it, as an upgrade may add one thing to somebody and
 * another to a road, whose shaders are the same otherwise.
 */
export const lookOf = (kind: Kind): string => {
  const added = forKind(kind)
    .filter(({ upgrade }) => look[upgrade] > 0)
    .map(({ upgrade }) => ` ${upgrade} ${look[upgrade]}`)
    .join("");
  return added && ` ${kind}${added}`;
};

const forget = ({ target }: { target: THREE.Material }): void => {
  inUse.delete(target);
};

/**
 * Lets a material follow the look. `program` is the name its own shader goes
 * by, and `own` writes that shader; both are left out for one of the plain
 * materials of three. A copy made with `clone` is not dressed.
 */
export function dress<M extends THREE.Material>(material: M, kind: Kind, program = "", own?: THREE.Material["onBeforeCompile"]): M {
  kinds.set(material, kind);
  material.onBeforeCompile = (shader, renderer) => {
    inUse.set(material, kind);
    own?.(shader, renderer);
    for (const { upgrade, uniforms, apply } of forKind(kind)) {
      // Given to every shader of its kind: one made for another look may be taken up again later, and only its text is kept.
      Object.assign(shader.uniforms, uniforms);
      const strength = look[upgrade];
      if (strength) apply(shader, strength, kind);
    }
  };
  material.customProgramCacheKey = () => program + lookOf(kind);
  material.addEventListener("dispose", forget);
  return material;
}

/** Changes the look from the next picture on, and says whether anything about it is different. */
export function takeLook(next: Strengths): boolean {
  if (UPGRADES.every((upgrade) => next[upgrade] === look[upgrade])) return false;
  const before = new Map(KINDS.map((kind) => [kind, lookOf(kind)]));
  look = next;
  for (const [material, kind] of inUse) if (before.get(kind) !== lookOf(kind)) material.needsUpdate = true;
  return true;
}
