"use client";

import { CylinderCollider, RigidBody } from "@react-three/rapier";
import { useMemo } from "react";
import { getScenery, SPIRE_SIZE, type SpireInstance } from "@/game/world/moon/scenery";
import { BoulderColliders } from "../../world/Colliders";
import type { WorldView } from "../types";
import { Decor } from "./Decor";
import { MOON_LOOK } from "./look";
import { NightSky } from "./NightSky";
import { MoonProps } from "./Props";
import { SeaStars } from "./SeaStars";

/** How much of a spire's height is solid: its top leans and comes to a point. */
const SPIRE_SOLID = 0.86;
/** How far its post reaches down into the dust. */
const SPIRE_FOOT = 0.3;

/**
 * A post in every spire and crystal cluster, as thick as it is at the ground
 * and no taller than it: on the moon Milo jumps high enough, off a
 * trampoline, to come down on top of one.
 */
function SpireColliders({ spires }: { spires: readonly SpireInstance[] }) {
  return (
    <RigidBody type="fixed" colliders={false}>
      {spires.map((spire, i) => {
        const size = SPIRE_SIZE[spire.kind];
        const height = size.height * spire.scale * SPIRE_SOLID;
        return (
          <CylinderCollider
            key={i}
            args={[(height + SPIRE_FOOT) / 2, size.base * spire.scale]}
            position={[spire.x, spire.y + (height - SPIRE_FOOT) / 2, spire.z]}
          />
        );
      })}
    </RigidBody>
  );
}

function Scenery() {
  return (
    <>
      <Decor />
      <NightSky />
      <SeaStars />
    </>
  );
}

function Solids() {
  const { spires, rocks } = getScenery();
  const boulders = useMemo(() => rocks.filter((rock) => rock.solid), [rocks]);
  return (
    <>
      <SpireColliders spires={spires} />
      <BoulderColliders rocks={boulders} />
      <MoonProps />
    </>
  );
}

/**
 * The Stardust Moon: pale dust and craters under a night full of stars, with
 * the Earth low in the sky and a sea of stars all round. Milo lives in a
 * little rocket, jumps twice as high as at home, and five friendly animals
 * wait in their clearings.
 */
export const MOON_VIEW: WorldView = { look: MOON_LOOK, Scenery, Solids };
