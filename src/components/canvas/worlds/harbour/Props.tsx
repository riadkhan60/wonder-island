"use client";

import { CuboidCollider, RigidBody } from "@react-three/rapier";
import { useEffect, useMemo } from "react";
import type * as THREE from "three";
import { BRIDGES, LIFE_RINGS, STEPS } from "@/game/world/harbour/layout";
import { at, merge } from "../../lib/geometry";
import { propMaterial } from "../../lib/materials";
import { Bouncer, Step } from "../../world/Climbables";
import { SolidBodies } from "../../world/Colliders";
import { buildDecks, deckBoxes } from "./decks";
import { buildCatchTable, buildTallyBoard } from "./gamePieces";
import { buildBounceRing, buildCrateStep, buildLandmarks } from "./landmarks";
import { TABLE_AT, TALLY_AT } from "./quayKit";
import { buildSolids } from "./solids";

/** One model of the harbour, built where it stands already. */
function Model({ build }: { build: () => THREE.BufferGeometry }) {
  const geometry = useMemo(() => build(), [build]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return <mesh geometry={geometry} material={propMaterial} castShadow receiveShadow />;
}

/** Flora's board and the little table beside it, in front of the market. */
function buildTallyCorner(): THREE.BufferGeometry {
  return merge([
    at(buildTallyBoard(), { p: [TALLY_AT.x, TALLY_AT.y, TALLY_AT.z], r: [0, TALLY_AT.yaw, 0] }),
    at(buildCatchTable(), { p: [TABLE_AT.x, TABLE_AT.y, TABLE_AT.z], r: [0, TABLE_AT.yaw, 0] }),
  ]);
}

/** What holds Milo up on every deck, and keeps him on it. */
function DeckBodies() {
  const decks = useMemo(() => BRIDGES.map((deck) => ({ deck, boxes: deckBoxes(deck) })), []);
  return (
    <>
      {decks.map(({ deck, boxes }) => (
        <RigidBody key={deck.id} type="fixed" colliders={false} position={[deck.x, 0, deck.z]} rotation={[0, deck.yaw, 0]}>
          {boxes.map((box, i) => (
            <CuboidCollider key={i} args={[...box.half]} position={[...box.middle]} rotation={[box.pitch, 0, 0]} />
          ))}
        </RigidBody>
      ))}
    </>
  );
}

/**
 * Everything that stands once in Puffin Harbour: the buildings in one piece,
 * the wharves, jetties and bridges in another, the stacks of crates to hop up
 * and the big life-ring to bounce on; and what stops Milo at each.
 */
export function HarbourProps() {
  return (
    <>
      <Model build={buildLandmarks} />
      <Model build={buildDecks} />
      <Model build={buildTallyCorner} />
      <SolidBodies build={buildSolids} />
      <DeckBodies />
      {STEPS.map((step) => (
        <Step key={step.id} step={step} build={buildCrateStep} />
      ))}
      {LIFE_RINGS.map((spec) => (
        <Bouncer key={spec.id} spec={spec} build={buildBounceRing} />
      ))}
    </>
  );
}
