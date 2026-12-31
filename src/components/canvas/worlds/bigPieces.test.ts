import * as THREE from "three";
import { describe, expect, it } from "vitest";
import type { World } from "@/game/world/types";
import { getWorld } from "@/game/world/worlds";
import { shadeNearParts } from "../lib/nearShade";
import { SUN_DIRECTION } from "../world/Sky";
import { SUN_SHADOW } from "../world/sunShadow";
import { buildLandmarks as buildGarden } from "./garden/landmarks";
import { buildDecks } from "./harbour/decks";
import { buildLandmarks as buildHarbour } from "./harbour/landmarks";
import { buildLandmarks as buildRailway } from "./railway/landmarks";
import { buildLandmarks as buildTown } from "./town/landmarks";

/** The sun as it stands over a place, with the patch of real shadows round it in its view. */
function sunOver(x: number, z: number): THREE.OrthographicCamera {
  const { extent } = SUN_SHADOW;
  const sun = new THREE.OrthographicCamera(-extent, extent, extent, -extent, 1, 160);
  sun.position.set(x, 0, z).addScaledVector(SUN_DIRECTION, 80);
  sun.lookAt(x, 0, z);
  sun.updateMatrixWorld(true);
  return sun;
}

/** What is drawn of a piece for the sun, as a share of all of it: on average over an island, wherever Milo can stand. */
function shareForTheSun(world: World, geometry: THREE.BufferGeometry): number {
  const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial());
  shadeNearParts(mesh);
  const total = geometry.index?.count ?? geometry.attributes.position.count;
  let [places, drawn] = [0, 0];
  for (let x = -world.config.size / 2; x <= world.config.size / 2; x += 14) {
    for (let z = -world.config.size / 2; z <= world.config.size / 2; z += 14) {
      if (world.supportHeight(x, z) <= world.config.deepWaterLimit) continue;
      type Told = Parameters<THREE.Object3D["onBeforeShadow"]>;
      const sun = sunOver(x, z);
      const told = [null, mesh, sun, sun, geometry, mesh.material, null] as unknown as Told;
      mesh.onBeforeShadow(...told);
      places++;
      drawn += geometry.drawRange.count;
      mesh.onAfterShadow(...told);
    }
  }
  expect(places).toBeGreaterThan(80);
  return drawn / places / total;
}

describe("what stands in one piece all over an island", () => {
  // The parts of such a piece that stand together have to follow each other in it, as one stretch of it is drawn.
  it.each([
    ["the wharves and bridges of the harbour", "harbour", buildDecks, 0.6],
    ["the houses of the harbour", "harbour", buildHarbour, 0.8],
    ["the pots, tables and stairs of the garden", "garden", buildGarden, 0.65],
    ["the stations and sheds of the railway", "railway", buildRailway, 0.7],
    ["the houses of the town", "town", buildTown, 0.75],
  ] as const)("is drawn for its shadow only near Milo: %s", (_, id, build, most) => {
    const geometry = build();
    const share = shareForTheSun(getWorld(id), geometry);
    expect(share).toBeLessThan(most);
    expect(share).toBeGreaterThan(0.2);
    // And whole again for the eye.
    expect(geometry.drawRange).toEqual({ start: 0, count: Infinity });
  });
});
