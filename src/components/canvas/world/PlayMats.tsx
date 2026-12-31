"use client";

import { useEffect, useMemo } from "react";
import { at, merge, type Vec3 } from "../lib/geometry";
import { COATS_ORDER, coatsMaterial, solidMaterial } from "../lib/materials";
import { PLAY_MATS } from "../lib/palette";
import { useSceneWorld } from "../lib/sceneWorld";
import { buildPennants, buildRug, buildSewing, MAT_LIFT, PLAIN_MAT } from "./playMat";

/** The round rugs where the mini-games happen, one in front of each friend who hosts a game, with little pennants at its far side. All of an island's are drawn as one. */
export function PlayMats() {
  const world = useSceneWorld();
  const mats = useMemo(() => {
    const places = world.npcs.flatMap(({ id, x, z, stage }) => {
      if (!stage) return [];
      const p: Vec3 = [stage.x, stage.y + MAT_LIFT, stage.z];
      return [{ colours: PLAY_MATS[id] ?? PLAIN_MAT, p, towards: Math.atan2(x - stage.x, z - stage.z) }];
    });
    if (places.length === 0) return null;
    return {
      rugs: merge(places.map(({ colours, p, towards }) => at(merge([buildRug(colours), buildPennants(colours, towards)]), { p }))),
      sewing: merge(places.map(({ colours, p }) => at(buildSewing(colours), { p }))),
    };
  }, [world]);
  useEffect(
    () => () => {
      mats?.rugs.dispose();
      mats?.sewing.dispose();
    },
    [mats],
  );

  if (!mats) return null;
  return (
    <>
      <mesh geometry={mats.rugs} material={solidMaterial} receiveShadow />
      <mesh geometry={mats.sewing} material={coatsMaterial} renderOrder={COATS_ORDER} receiveShadow />
    </>
  );
}
