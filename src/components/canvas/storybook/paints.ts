/**
 * The paints of the storybook's pictures. The drawing surface of a book has
 * its own: a paint keeps hold of every surface it was ever used on, and so the
 * game's own would keep one for each time that the book was open. They stay
 * while the pages are turned, so that no page has to wait for them.
 */
import * as THREE from "three";
import { getBlobShadowMaterial, solidMaterial } from "../lib/materials";
import type { Paints } from "./popUp";

/** A copy of the soft dark spot, over the same picture. */
function ownSpot(): THREE.MeshBasicMaterial {
  const spot = getBlobShadowMaterial().clone();
  spot.map = spot.map?.clone() ?? null;
  return spot;
}

export interface OwnPaints extends Paints {
  spot: THREE.MeshBasicMaterial | null;
  /** Gives them back. They can be used again after this, and are then got ready anew. */
  dispose(): void;
}

export function ownPaints(shadows: boolean): OwnPaints {
  const solid = solidMaterial.clone();
  const land = new THREE.MeshLambertMaterial();
  const spot = shadows ? null : ownSpot();
  return {
    solid,
    land,
    spot,
    dispose() {
      for (const paint of [solid, land, spot?.map, spot]) paint?.dispose();
    },
  };
}
