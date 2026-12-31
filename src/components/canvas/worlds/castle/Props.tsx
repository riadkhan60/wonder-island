"use client";

import { useEffect, useMemo } from "react";
import type * as THREE from "three";
import { useGameStore } from "@/game/state/gameStore";
import { BOOK_STACKS, GREAT_BRIDGE, HAYSTACKS, NORTH_BRIDGE } from "@/game/world/castle/layout";
import { propMaterial } from "../../lib/materials";
import { standsHere } from "../../lib/standing";
import { ArchedBridge } from "../../world/ArchedBridge";
import { Bouncer, Step } from "../../world/Climbables";
import { SolidBodies } from "../../world/Colliders";
import { SteppingStones } from "./Crossing";
import { HURDLE_GROUPS, LANDMARK_PIECES, buildCourseHurdles, hurdlesOut } from "./landmarks";
import { CLOTH, ROOF, TIMBER } from "./palette";
import { buildBookStack, buildGreatBridge, buildHaystack } from "./parkModels";
import { castOnly, showAll } from "./shade";
import { buildSolids } from "./solids";

/** One model of the castle, built where it stands already. */
function Model({ build }: { build: () => THREE.BufferGeometry }) {
  const geometry = useMemo(() => build(), [build]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return <mesh ref={standsHere} geometry={geometry} material={propMaterial} castShadow receiveShadow onBeforeShadow={castOnly} onAfterShadow={showAll} />;
}

/** The jumps of the mown course. The first race has four, the second six and the third all eight; between races they are all out. */
function CourseHurdles() {
  const out = useGameStore((s) => hurdlesOut(s.activity?.game));
  const groups = useMemo(() => HURDLE_GROUPS.map(buildCourseHurdles), []);
  useEffect(() => () => groups.forEach((geometry) => geometry.dispose()), [groups]);
  return groups.map((geometry, i) => <mesh key={i} geometry={geometry} material={propMaterial} visible={i < out} castShadow receiveShadow onBeforeShadow={castOnly} onAfterShadow={showAll} />);
}

/** The wooden bridge at the north gate: warm planks, and gold and plum by turns on the posts. */
const NORTH_BRIDGE_COLOURS = {
  plank: (i: number) => (i % 2 ? TIMBER.light : TIMBER.pale),
  knob: (i: number) => (i % 2 ? CLOTH.plum : ROOF.gold),
};

const PIECES = Object.entries(LANDMARK_PIECES);

/**
 * Everything that stands once in Storybook Castle: the castle, the park's
 * landmarks and the arches of the course, place by place, the jumps, the two
 * bridges, the stepping stones, the giant books to hop up and the haystack
 * to bounce on; and what stops Milo at each.
 */
export function CastleProps() {
  return (
    <>
      {PIECES.map(([name, build]) => (
        <Model key={name} build={build} />
      ))}
      <CourseHurdles />
      <SolidBodies build={buildSolids} />
      <ArchedBridge bridge={GREAT_BRIDGE} build={buildGreatBridge} />
      <ArchedBridge bridge={NORTH_BRIDGE} colors={NORTH_BRIDGE_COLOURS} />
      <SteppingStones />
      {BOOK_STACKS.map((step) => (
        <Step key={step.id} step={step} build={buildBookStack} />
      ))}
      {HAYSTACKS.map((spec) => (
        <Bouncer key={spec.id} spec={spec} build={buildHaystack} />
      ))}
    </>
  );
}
