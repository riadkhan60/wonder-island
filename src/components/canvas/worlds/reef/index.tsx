"use client";

import { CylinderCollider, RigidBody } from "@react-three/rapier";
import { useMemo } from "react";
import { CORAL_SIZE, getScenery, type CoralInstance } from "@/game/world/reef/scenery";
import { terrainHeight } from "@/game/world/reef/terrain";
import { lowestUnder } from "../../lib/settle";
import { BoulderColliders } from "../../world/Colliders";
import type { WorldView } from "../types";
import { Decor } from "./Decor";
import { SeaLife } from "./Life";
import { ReefProps } from "./Props";
import { REEF_LOOK } from "./look";

/** How much of a coral's height is solid: above that its arms and plates thin out. */
const CORAL_SOLID = 0.9;
/** How far a coral's post reaches down into the sand. */
const CORAL_FOOT = 0.3;

/**
 * A post in every tall coral, as thick as the coral is at the sand. Dome
 * corals are low and round, so each is a ball that passes through its top
 * and its rim, which Milo can climb onto. Kelp has no post: Milo swims
 * through the forest, pushing the stalks aside.
 */
function CoralColliders({ corals }: { corals: readonly CoralInstance[] }) {
  const { posts, domes } = useMemo(
    () => ({
      posts: corals.filter((coral) => coral.kind !== "dome"),
      domes: corals
        .filter((coral) => coral.kind === "dome")
        .map((coral) => ({ x: coral.x, y: lowestUnder(terrainHeight, coral.x, coral.z, CORAL_SIZE.dome.base * coral.scale), z: coral.z, scale: CORAL_SIZE.dome.base * coral.scale, squash: CORAL_SIZE.dome.height / CORAL_SIZE.dome.base })),
    }),
    [corals],
  );
  return (
    <>
      <RigidBody type="fixed" colliders={false}>
        {posts.map((coral, i) => {
          const size = CORAL_SIZE[coral.kind];
          const height = size.height * coral.scale * CORAL_SOLID;
          return (
            <CylinderCollider
              key={i}
              args={[(height + CORAL_FOOT) / 2, size.base * coral.scale]}
              position={[coral.x, coral.y + (height - CORAL_FOOT) / 2, coral.z]}
            />
          );
        })}
      </RigidBody>
      <BoulderColliders rocks={domes} />
    </>
  );
}

function Scenery() {
  return (
    <>
      <Decor />
      <SeaLife />
    </>
  );
}

function Solids() {
  const { corals, sisters, rocks } = getScenery();
  const all = useMemo(() => [...corals, ...sisters], [corals, sisters]);
  const boulders = useMemo(() => rocks.filter((rock) => rock.solid), [rocks]);
  return (
    <>
      <CoralColliders corals={all} />
      <BoulderColliders rocks={boulders} />
      <ReefProps />
    </>
  );
}

/**
 * Sparkle Reef: pale sand under clear blue water, with light rippling over
 * it. Milo swims here in a bubble helmet, lives in a little submarine, and
 * five friendly sea animals wait in their clearings.
 */
export const REEF_VIEW: WorldView = { look: REEF_LOOK, Scenery, Solids };
