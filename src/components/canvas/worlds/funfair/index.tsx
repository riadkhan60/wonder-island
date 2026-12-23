"use client";

import { useMemo } from "react";
import { getScenery } from "@/game/world/funfair/scenery";
import { BoulderColliders, SolidBodies } from "../../world/Colliders";
import type { WorldView } from "../types";
import { Balls, RestingBall } from "./Balls";
import { Decor } from "./Decor";
import { FairRunner } from "./FairRunner";
import { LanternLights } from "./LanternLights";
import { GamePieces, RestingPieces } from "./GamePieces";
import { RaceRopes } from "./RaceRopes";
import { FUNFAIR_LOOK } from "./look";
import { FairProps } from "./Props";
import { PumpedAnimals } from "./PumpedAnimals";
import { Roadway } from "./Roadway";
import { buildTrunks } from "./solids";
import { GoingRound } from "./GoingRound";
import { HelterThings } from "./HelterThings";

/** What is drawn outside the physics world: the painted run and the paths, what grows and lies about, the lanterns, what goes round, the balls, and what the games are played with. */
function Scenery() {
  return (
    <>
      <Roadway />
      <Decor />
      <LanternLights />
      <GoingRound />
      <HelterThings />
      <Balls />
      <GamePieces />
      <RestingPieces />
      <RaceRopes />
    </>
  );
}

/** What stands inside the physics world: the trees and the boulders, everything that is built, and the running of the games and the rides, each frame before Milo's own. */
function Solids() {
  const boulders = useMemo(() => getScenery().rocks.filter((rock) => rock.solid), []);
  return (
    <>
      <SolidBodies build={buildTrunks} />
      <BoulderColliders rocks={boulders} />
      <FairProps />
      <PumpedAnimals />
      <RestingBall />
      <FairRunner />
    </>
  );
}

/**
 * Lantern Fair: a round green island in the evening, with a marble run all the
 * way round it that Milo rolls through in a big clear ball. Inside the run lie
 * a lake with floating lanterns, a big wheel, a carousel, a helter-skelter, a
 * stage, a hoop tent, a windmill on a golf green and a little coaster, all
 * under strings of paper lanterns.
 */
export const FUNFAIR_VIEW: WorldView = { look: FUNFAIR_LOOK, Scenery, Solids };
