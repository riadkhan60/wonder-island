"use client";

import { type ReactNode, useEffect, useLayoutEffect, useMemo, useRef } from "react";
import type * as THREE from "three";
import { getScenery } from "@/game/world/castle/scenery";
import { Instanced } from "../../lib/Instanced";
import { sceneryMaterial } from "../../lib/materials";
import { useQuality } from "../../lib/useQuality";
import { buildBush, buildFlower, buildPebble, buildRock, buildTree, buildTuft } from "./models";
import { groupScenery, placeBush, placeFlower, placeRock, placeTree, placeTuft } from "./placing";
import { castOnly, showAll } from "./shade";

/** Whatever is drawn in here casts the shadow of the simpler shape it has brought along, if it has. */
function SimplerShadows({ children }: { children: ReactNode }) {
  const group = useRef<THREE.Group>(null);
  useLayoutEffect(() => {
    group.current?.traverse((object) => {
      object.onBeforeShadow = castOnly;
      object.onAfterShadow = showAll;
    });
  });
  return <group ref={group}>{children}</group>;
}

/**
 * What grows and lies about in the castle's park, each kind drawn in one go.
 * Everything Milo can bump into is always drawn; pebbles, grass and wild
 * flowers thin out on lower graphics settings.
 */
export function Decor() {
  const { decorDensity } = useQuality();
  const geometries = useMemo(
    () => ({
      oak: buildTree("oak"),
      poplar: buildTree("poplar"),
      apple: buildTree("apple"),
      bush: buildBush(false),
      rose: buildBush(true),
      rock: buildRock(),
      pebble: buildPebble(),
      tuft: buildTuft(),
      flower: buildFlower(),
    }),
    [],
  );
  useEffect(() => () => Object.values(geometries).forEach((geometry) => geometry.dispose()), [geometries]);
  const groups = useMemo(() => groupScenery(), []);

  return (
    <SimplerShadows>
      <Instanced geometry={geometries.oak} material={sceneryMaterial} items={groups.oaks} place={placeTree} castShadow receiveShadow />
      <Instanced geometry={geometries.poplar} material={sceneryMaterial} items={groups.poplars} place={placeTree} castShadow receiveShadow />
      <Instanced geometry={geometries.apple} material={sceneryMaterial} items={groups.apples} place={placeTree} castShadow receiveShadow />
      <Instanced geometry={geometries.bush} material={sceneryMaterial} items={groups.bushes} place={placeBush} castShadow receiveShadow />
      <Instanced geometry={geometries.rose} material={sceneryMaterial} items={groups.roses} place={placeBush} castShadow receiveShadow />
      <Instanced geometry={geometries.rock} material={sceneryMaterial} items={groups.boulders} place={placeRock} castShadow receiveShadow />
      <Instanced geometry={geometries.pebble} material={sceneryMaterial} items={groups.pebbles} place={placeRock} density={decorDensity} />
      <Instanced geometry={geometries.tuft} material={sceneryMaterial} items={getScenery().tufts} place={placeTuft} density={decorDensity} />
      <Instanced geometry={geometries.flower} material={sceneryMaterial} items={getScenery().flowers} place={placeFlower} density={decorDensity} />
    </SimplerShadows>
  );
}
