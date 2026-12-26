/** How one world looks: its colours and the scenery only it has. */
import type { ComponentType } from "react";
import type * as THREE from "three";
import type { CloudRing } from "../world/clouds";

/** One point of the ground, as the painter sees it. */
export interface GroundSample {
  x: number;
  z: number;
  height: number;
  /** 0 on flat ground, rising towards 1 on steep slopes. */
  steepness: number;
  /** How much soft shade falls here, from 0 to about 0.3. */
  shade: number;
}

/** What is painted of the ground besides the colour of its top (see layers.ts). */
export interface GroundLayers {
  /** What shows where the top is worn away: a footpath, a yard, a beach. */
  under: THREE.Color;
  /** How many metres a point is inside the edge of that; less than nothing outside of it. */
  inside: number;
  /** How much of the top is grass, from 0 to 1. Grass is drawn with blades, and all else as bare soil. */
  grass: number;
}

/** How strongly the soil shows its grain close up, from 0 for quite smooth to about 0.3. */
export interface Soil {
  /** Ripples where no grass grows, as the wind leaves them in sand and snow. */
  ripples?: number;
  /** Pebbles and little dents where no grass grows. */
  pebbles?: number;
  /** Pebbles where the top is worn away: on footpaths and beaches. Left out, as many as on a path of earth. */
  worn?: number;
}

/** A round patch of soft shade baked into the ground, such as under a tree. */
export interface ShadeSpot {
  x: number;
  z: number;
  radius: number;
}

export interface WorldLook {
  sky: {
    top: string;
    middle: string;
    horizon: string;
    sun: string;
    /**
     * The same as the horizon, so the far sea melts into the sky. The tone
     * curve dims the sky a little and leaves the haze as it is: where the
     * line between them is plain to see, as from a plane, this is the horizon
     * as the picture shows it.
     */
    fog: string;
  };
  /** Where the haze starts, and where it hides everything. */
  fogRange: readonly [near: number, far: number];
  light: {
    sun: string;
    sunStrength: number;
    skyBounce: string;
    groundBounce: string;
    bounceStrength: number;
  };
  water: {
    shallow: string;
    deep: string;
    foam: string;
    /** Open sea out to the horizon, flown over and seen from high up: in patches, with small crests, and not an even pattern. */
    wide?: boolean;
  };
  /** The colour of the clouds that drift round the island, or null where the sky has none. */
  cloud: string | null;
  /** How far off, how high and how big the clouds are. Leave it out for the usual ring. */
  cloudRing?: CloudRing;
  /** The soft round shadow under characters on the lowest graphics setting. */
  blobShadow: string;
  shadeSpots(): readonly ShadeSpot[];
  /** Colours one point of the ground. */
  paintGround(out: THREE.Color, sample: GroundSample, layers?: GroundLayers): void;
  /** What the soil is like between the grass, or where there is no grass at all. */
  soil?: Soil;
  /**
   * What the ground is drawn with, where a world's floor does something the
   * shared one cannot: light that ripples over the sand of the sea bed. It is
   * painted with `paintGround` like any other. Leave it out for the shared one.
   */
  groundMaterial?: THREE.Material;
  /** Draws neighbouring squares of the ground that are flat and of one colour as one: it looks the same, for far fewer triangles (see `plainGround`). */
  plainGround?: true;
}

export interface WorldView {
  look: WorldLook;
  /** Things that are only looked at: trees, flowers, weather. */
  Scenery: ComponentType;
  /** Things Milo can bump into or stand on; these live inside the physics world. */
  Solids: ComponentType;
}
