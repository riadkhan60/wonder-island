"use client";

import { useEffect, useMemo } from "react";
import type * as THREE from "three";
import { getScenery, TREE_KINDS } from "@/game/world/airfield/scenery";
import type { Point3 } from "@/game/world/types";
import { Instanced } from "../../lib/Instanced";
import { sceneryMaterial, signMaterial } from "../../lib/materials";
import { useQuality } from "../../lib/useQuality";
import { BoulderColliders, SolidBodies } from "../../world/Colliders";
import { BED_CLUMPS, buildCrop, CROP_KINDS, CROP_PLANTS, placeCrop } from "./fields";
import { buildBush, buildFlower, buildPebble, buildRock, buildTree, buildTuft } from "./growing";
import { buildLamp, RUNWAY_LAMPS } from "./lamps";
import { groupScenery, placeBush, placeFlower, placeRock, placeTree, placeTuft } from "./placing";
import { buildTrunks } from "./solids";
import { buildClump, placeClump } from "./worldGarden";

function placeLamp({ x, y, z }: Point3, object: THREE.Object3D): void {
  object.position.set(x, y, z);
}

/**
 * What grows and lies about at Skylark Airfield, each kind drawn in one go:
 * the trees and bushes, the two flower beds, the patchwork fields, and the
 * lamps along the runway. Everything Milo can bump into is always drawn;
 * pebbles, grass, flowers and crops thin out on lower graphics settings, and
 * where only a `share` of them is wanted; the beds and fields keep the colours
 * that are painted under them.
 */
export function Decor({ share = 1 }: { share?: number }) {
  const { decorDensity } = useQuality();
  const density = decorDensity * share;
  const shapes = useMemo(
    () => ({
      pine: buildTree("pine"),
      oak: buildTree("oak"),
      birch: buildTree("birch"),
      bush: buildBush(),
      rock: buildRock(),
      pebble: buildPebble(),
      tuft: buildTuft(),
      flower: buildFlower(),
      clump: buildClump(),
      lavender: buildCrop("lavender"),
      wheat: buildCrop("wheat"),
      tulips: buildCrop("tulips"),
      cabbages: buildCrop("cabbages"),
      lamp: buildLamp(),
    }),
    [],
  );
  useEffect(() => () => Object.values(shapes).forEach((geometry) => geometry.dispose()), [shapes]);
  const groups = useMemo(() => groupScenery(), []);
  const { bushes, tufts, flowers } = getScenery();

  return (
    <>
      {TREE_KINDS.map((kind) => (
        <Instanced key={kind} geometry={shapes[kind]} material={sceneryMaterial} items={groups.trees[kind]} place={placeTree} castShadow receiveShadow />
      ))}
      <Instanced geometry={shapes.bush} material={sceneryMaterial} items={bushes} place={placeBush} castShadow receiveShadow />
      <Instanced geometry={shapes.rock} material={sceneryMaterial} items={groups.boulders} place={placeRock} castShadow receiveShadow />
      <Instanced geometry={shapes.pebble} material={sceneryMaterial} items={groups.pebbles} place={placeRock} density={density} />
      <Instanced geometry={shapes.tuft} material={sceneryMaterial} items={tufts} place={placeTuft} density={density} />
      <Instanced geometry={shapes.flower} material={sceneryMaterial} items={flowers} place={placeFlower} density={density} />
      <Instanced geometry={shapes.clump} material={sceneryMaterial} items={BED_CLUMPS} place={placeClump} density={density} />
      {CROP_KINDS.map((crop) => (
        <Instanced key={crop} geometry={shapes[crop]} material={sceneryMaterial} items={CROP_PLANTS[crop]} place={placeCrop} density={density} />
      ))}
      <Instanced geometry={shapes.lamp} material={signMaterial} items={RUNWAY_LAMPS} place={placeLamp} />
    </>
  );
}

/** What stops Milo of all that: the trunks of the trees, and the boulders. */
export function DecorSolids() {
  const { boulders } = useMemo(() => groupScenery(), []);
  return (
    <>
      <SolidBodies build={buildTrunks} />
      <BoulderColliders rocks={boulders} />
    </>
  );
}
