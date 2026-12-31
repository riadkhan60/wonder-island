"use client";

import { useMemo } from "react";
import { getScenery } from "@/game/world/canyon/scenery";
import { BoulderColliders, SolidBodies } from "../../world/Colliders";
import { Flock } from "../../world/Flock";
import type { WorldView } from "../types";
import { Decor } from "./Decor";
import { DrivingGames } from "./DrivingGames";
import { GamePieces } from "./GamePieces";
import { KartDust } from "./KartDust";
import { RaceKarts } from "./RaceKarts";
import { CANYON_LOOK } from "./look";
import { CanyonProps } from "./Props";
import { Roadway } from "./Roadway";
import { buildScenerySolids } from "./solids";

function Scenery() {
  return (
    <>
      <Roadway />
      <Decor />
      <Flock over="canyon" />
      <RaceKarts />
      <KartDust />
      <GamePieces />
    </>
  );
}

function Solids() {
  const { rocks } = getScenery();
  const boulders = useMemo(() => rocks.filter((rock) => rock.solid), [rocks]);
  return (
    <>
      <SolidBodies build={buildScenerySolids} />
      <BoulderColliders rocks={boulders} />
      <CanyonProps />
      <DrivingGames />
    </>
  );
}

/** Turbo Canyon: a red-rock desert island with a kart circuit round it, a village of eight houses, a car park, a jump ramp and an arch of rock over the road. */
export const CANYON_VIEW: WorldView = { look: CANYON_LOOK, Scenery, Solids };
