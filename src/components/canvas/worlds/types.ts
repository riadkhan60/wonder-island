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
  /** The same for footpaths alone. */
  trail: number;
  /** The way to a point from the middle of the nearest of them, where that is `PATH_HALF` long at the edge of the path. */
  across: { x: number; z: number };
  /** How far that way may be trusted, from 0 to 1: not at all in a fork, where from one corner of the ground to the next it leads from another path. */
  alone: number;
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
    /** Where the sky meets the sea. The haze takes its colour from this (see lib/haze.ts). */
    horizon: string;
    sun: string;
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
    /** Open sea that is flown over: with small white crests here and there, which also show how fast one is flying. */
    wide?: boolean;
    /** Not the top of the water but the blue of the deep, seen from under water: nothing ripples on it or mirrors in it. */
    below?: boolean;
    /** Only the sky is ever mirrored in it, never what stands about: for scenes that have all they can draw in them already. */
    skyOnly?: boolean;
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
  /** The colour of the narrow border along the footpaths that are painted on the ground. Leave it out where there are none. */
  pathBorder?: string;
  /** What the soil is like between the grass, or where there is no grass at all. */
  soil?: Soil;
  /**
   * What the ground is drawn with, where a world's floor does something the
   * shared one cannot: light that ripples over the sand of the sea bed. It is
   * painted with `paintGround` like any other. Leave it out for the shared one.
   */
  groundMaterial?: THREE.Material;
}

export interface WorldView {
  look: WorldLook;
  /** Things that are only looked at: trees, flowers, weather. */
  Scenery: ComponentType;
  /** Things Milo can bump into or stand on; these live inside the physics world. */
  Solids: ComponentType;
}
