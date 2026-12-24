"use client";

import type { WorldView } from "../types";
import { AirfieldGames } from "./AirfieldGames";
import { Breeze } from "./Breeze";
import { CargoLoads } from "./CargoLoads";
import { Decor, DecorSolids } from "./Decor";
import { GroundPaint } from "./GroundPaint";
import { WorldGarden, WorldGardenGround } from "./Lagoon";
import { AIRFIELD_LOOK } from "./look";
import { MiloChute } from "./MiloChute";
import { PlaneField } from "./PlaneField";
import { PhotoGame } from "./PhotoGame";
import { PostGame } from "./PostGame";
import { AirfieldProps } from "./Props";
import { RingField } from "./RingField";
import { SkyDrawer } from "./SkyDrawer";
import { TowerGame } from "./TowerGame";

/** What is drawn outside the physics world: the paint on the ground, the lawns of the World Garden, what grows, what the wind moves, whatever flies, and the pieces of the games. */
function Scenery() {
  return (
    <>
      <GroundPaint />
      <WorldGarden />
      <Decor />
      <Breeze />
      <CargoLoads />
      <AirfieldGames />
      <PlaneField />
      <RingField />
      <SkyDrawer />
      <PostGame />
      <PhotoGame />
      <TowerGame />
      <MiloChute />
    </>
  );
}

/** What stands inside the physics world. */
function Solids() {
  return (
    <>
      <WorldGardenGround />
      <AirfieldProps />
      <DecorSolids />
    </>
  );
}

/**
 * Skylark Airfield: a long green island on a bright day, with a runway across
 * its middle, two round hangars that are open at both ends, and to the north a
 * map of the world laid out in a lagoon.
 */
export const AIRFIELD_VIEW: WorldView = { look: AIRFIELD_LOOK, Scenery, Solids };
