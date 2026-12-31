"use client";

import { useEffect, useState } from "react";
import type * as THREE from "three";
import type { Vec3 } from "../lib/geometry";
import { useSceneWorld } from "../lib/sceneWorld";
import { useUpgrades } from "../lib/useUpgrades";
import type { Standing } from "./dents";
import { hasRock } from "./rugged";
import { ask, type Wish } from "./ruggedShelf";

/** What there is of a model that is drawn more than once. */
export interface Crowd extends Pick<Wish, "copies" | "shaded"> {
  /** How big the largest of them is, along each axis of the model. */
  scale: Readonly<Vec3>;
}

/** What a mesh says of the model it draws, so that the rock in it can be given another shape. The same object as long as nothing about it changes. */
export interface Drawn extends Omit<Standing, "scale"> {
  /** What there is of it, looked up when it is wanted, for a model that reaches so far round its middle. Without it, it is drawn once, as big as it was built. */
  crowd?: (radius: number) => Crowd;
  /** Whether a single one throws a shadow, as it does if nothing is said. */
  casts?: boolean;
}

const ONCE: Drawn = {};

/**
 * The model to draw in place of `geometry`: the same with its rock rugged, or
 * `geometry` itself for as long as that is not made, and where the look does
 * not ask for it. What is given is not the caller's to dispose of.
 */
export function useRugged(geometry: THREE.BufferGeometry, drawn: Drawn = ONCE): THREE.BufferGeometry {
  const { displacement: strength } = useUpgrades();
  const { id: world } = useSceneWorld();
  const [made, setMade] = useState<{ rugged: THREE.BufferGeometry; of: THREE.BufferGeometry; drawn: Drawn; strength: number } | null>(null);

  useEffect(() => {
    if (!strength || !hasRock(geometry)) return;
    const { crowd, casts = true, ...standing } = drawn;
    if (!geometry.boundingSphere) geometry.computeBoundingSphere();
    const { center, radius } = geometry.boundingSphere!;
    const those = crowd ? crowd(center.length() + radius) : { copies: 1, shaded: casts ? 1 : 0 };
    const giveBack = ask({ ...standing, ...those, geometry, world, strength, take: (rugged) => setMade({ rugged, of: geometry, drawn, strength }) });
    return () => {
      giveBack();
      // Or it would be drawn once more when the same is asked for again, and nobody would give it back after that.
      setMade(null);
    };
  }, [geometry, drawn, world, strength]);

  return made && made.of === geometry && made.drawn === drawn && made.strength === strength ? made.rugged : geometry;
}
