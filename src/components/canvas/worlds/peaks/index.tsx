"use client";

import { CylinderCollider, RigidBody } from "@react-three/rapier";
import { useMemo } from "react";
import { BAMBOO_SIZE, getScenery, type BambooInstance } from "@/game/world/peaks/scenery";
import { BoulderColliders, TrunkColliders } from "../../world/Colliders";
import type { WorldView } from "../types";
import { ActionGames } from "./ActionGames";
import { CableCar } from "./CableCar";
import { ClimbingRock } from "./ClimbingRock";
import { Cowbells } from "./Cowbells";
import { Decor } from "./Decor";
import { FlyingSkye } from "./FlyingSkye";
import { LambHerd, LambPens } from "./LambMeadow";
import { PEAKS_LOOK } from "./look";
import { PeaksProps } from "./Props";
import { RaceSleds } from "./RaceSleds";
import { SkyPlaces } from "./SkyPlaces";
import { Trees } from "./Trees";

/** How high a clump of bamboo is solid, for its scale, and how far its post reaches into the ground. */
const BAMBOO_SOLID = 2.5;
const BAMBOO_FOOT = 0.3;

function Scenery() {
  return (
    <>
      <Trees />
      <Decor />
      <Cowbells />
      <FlyingSkye />
      <RaceSleds />
      <SkyPlaces />
      <ClimbingRock />
      <LambHerd />
    </>
  );
}

/** Each clump of bamboo is a post as wide as its canes stand apart. */
function BambooColliders({ bamboo }: { bamboo: readonly BambooInstance[] }) {
  return (
    <RigidBody type="fixed" colliders={false}>
      {bamboo.map((clump, i) => {
        const height = BAMBOO_SOLID * clump.scale;
        return (
          <CylinderCollider
            key={i}
            args={[(height + BAMBOO_FOOT) / 2, BAMBOO_SIZE.base * clump.scale]}
            position={[clump.x, clump.y + (height - BAMBOO_FOOT) / 2, clump.z]}
          />
        );
      })}
    </RigidBody>
  );
}

function Solids() {
  const { trees, rocks, bamboo } = getScenery();
  const boulders = useMemo(() => rocks.filter((rock) => rock.solid), [rocks]);
  return (
    <>
      <TrunkColliders trees={trees} />
      <BoulderColliders rocks={boulders} />
      <BambooColliders bamboo={bamboo} />
      <PeaksProps />
      <CableCar />
      <ActionGames />
      <LambPens />
    </>
  );
}

/** Breezy Peaks: a snowy mountain with a cable car, a sled run, a climbing rock, a lambs' meadow and cowbells. */
export const PEAKS_VIEW: WorldView = { look: PEAKS_LOOK, Scenery, Solids };
