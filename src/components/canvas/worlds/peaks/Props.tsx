"use client";

import { CuboidCollider, CylinderCollider, RigidBody } from "@react-three/rapier";
import { useEffect, useMemo, type ReactNode } from "react";
import type * as THREE from "three";
import { terrainHeight } from "@/game/world/peaks/terrain";
import { CLIMBING_WALL } from "@/game/world/peaks/courses";
import {
  CAIRN,
  CUB_BED,
  FINISH_ARCH,
  FORK_MARKERS,
  GATE_POSTS,
  GROTTO_WALLS,
  HAY,
  HOME,
  JETTY,
  LOOKOUT,
  MEADOW_FENCE,
  NEST_RING,
  START_GATE,
  TRAMPOLINES,
  type ForkMarkerSpec,
} from "@/game/world/peaks/layout";
import type { Point3 } from "@/game/world/types";
import type { BridgeColors } from "../../lib/bridge";
import { propMaterial } from "../../lib/materials";
import { standsHere } from "../../lib/standing";
import { RockMesh } from "../../upgrades/RockMesh";
import type { Drawn } from "../../upgrades/useRugged";
import { ArchedBridge } from "../../world/ArchedBridge";
import { Bouncer, Step } from "../../world/Climbables";
import {
  buildCairn,
  buildChalet,
  buildClimbingRock,
  buildFinishArch,
  buildForkMarker,
  buildGrottoWall,
  buildHayBale,
  buildLeafBed,
  buildLookoutStone,
  buildMeadowFence,
  buildNest,
  buildStartGate,
  buildTrampoline,
  CHALET_SIZE,
  CRAG_DEPTH,
} from "./models";
import { JETTY as JETTY_COLOURS } from "./palette";
import { CLIMBED_FACE, LEDGE } from "./rides";

/** How far everything solid reaches down into the ground, so nothing has a gap under it on a slope. */
const FOOT = 0.3;

/** Something upright and round that Milo walks round: from a little under the ground up to `height`. */
function Post({ radius, height, x = 0, z = 0 }: { radius: number; height: number; x?: number; z?: number }) {
  return <CylinderCollider args={[(height + FOOT) / 2, radius]} position={[x, (height - FOOT) / 2, z]} />;
}

/** One of the mountain's landmarks: its model, turned the way it faces, with whatever stops Milo walking through it. */
function Landmark({
  spec,
  build,
  turn = 0,
  drawn,
  children,
}: {
  spec: Point3 & { yaw?: number };
  build: () => THREE.BufferGeometry;
  /** A turn on top of the way the spec faces, for a model that looks the other way. */
  turn?: number;
  /** What to mind of the rock in it. */
  drawn?: Drawn;
  children?: ReactNode;
}) {
  const geometry = useMemo(() => build(), [build]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return (
    <RigidBody type="fixed" colliders={false} position={[spec.x, spec.y, spec.z]} rotation={[0, (spec.yaw ?? 0) + turn, 0]}>
      <RockMesh ref={standsHere} geometry={geometry} drawn={drawn} material={propMaterial} castShadow receiveShadow />
      {children}
    </RigidBody>
  );
}

/** Milo's chalet: he walks round its log walls and up to its door. */
function Chalet() {
  const { halfWidth, halfDepth, wallTop, log } = CHALET_SIZE;
  // Out to the footing, which is a little wider than the logs.
  const x = halfWidth + log + 0.05;
  const z = halfDepth + log + 0.05;
  return (
    <Landmark spec={HOME} build={buildChalet}>
      <CuboidCollider args={[x, (wallTop + FOOT) / 2, z]} position={[0, (wallTop - FOOT) / 2, 0]} />
    </Landmark>
  );
}

/** How high the climbing rock is solid all across, to the shelf at the top of its face. */
const CRAG_SOLID = LEDGE.y - LEDGE.thick;

/**
 * Gus's climbing rock: solid behind its flat face, which is at the foot of
 * the spec and looks the way it faces. A block behind the face, a round back,
 * and a shoulder either side, all behind the face, so Milo can stand right up
 * against it to climb; and the top of the rock behind the shelf the deck is on.
 */
function Crag() {
  const half = (CRAG_SOLID + FOOT) / 2;
  const y = (CRAG_SOLID - FOOT) / 2;
  return (
    <Landmark spec={CLIMBING_WALL} build={buildClimbingRock} drawn={CLIMBED_FACE}>
      <CuboidCollider args={[3.05, half, 1.6]} position={[0, y, -1.6]} />
      <CylinderCollider args={[half, CRAG_DEPTH + 0.65]} position={[0, y, -(CRAG_DEPTH + 0.65)]} />
      {[-1, 1].map((side) => (
        <CylinderCollider key={side} args={[half, 1.9]} position={[side * 1.6, y, -2.5]} />
      ))}
      <CylinderCollider args={[0.7, CRAG_DEPTH - LEDGE.back]} position={[0, CRAG_SOLID + 0.7, -CRAG_DEPTH]} />
    </Landmark>
  );
}

/** The start gate on the crest and the finish arch in the meadow, each with a post either side of the run that Milo walks round. */
function Gates() {
  return (
    <>
      <Landmark spec={START_GATE} build={buildStartGate} />
      <Landmark spec={FINISH_ARCH} build={buildFinishArch} />
      <RigidBody type="fixed" colliders={false}>
        {GATE_POSTS.map((post, i) => {
          // The start gate's striped posts are tall; the rainbow's feet curve away over the run above the snow.
          const tall = i < 2 ? 3.1 : 1;
          return <CylinderCollider key={i} args={[(tall + FOOT) / 2, i < 2 ? 0.32 : 0.42]} position={[post.x, post.y + (tall - FOOT) / 2, post.z]} />;
        })}
      </RigidBody>
    </>
  );
}

/** How wide and how high each thing in the middle of a fork is solid. */
const FORK_SOLID: Record<ForkMarkerSpec["kind"], { radius: number; height: number }> = {
  snowman: { radius: 0.6, height: 2.2 },
  rock: { radius: 1, height: 1.45 },
  pine: { radius: 0.85, height: 2.6 },
};

/** The snowman, the rock and the little pine standing in the forks of the run. The snowman looks up the run, at the sleds coming down. */
function ForkMarker({ marker }: { marker: ForkMarkerSpec }) {
  const build = useMemo(() => () => buildForkMarker(marker.kind), [marker.kind]);
  const solid = FORK_SOLID[marker.kind];
  return (
    <Landmark spec={marker} build={build} turn={marker.kind === "snowman" ? Math.PI : 0}>
      <Post radius={solid.radius} height={solid.height} />
    </Landmark>
  );
}

/** One of the tall rocks round the crystal grotto, its crystals towards the grotto's floor. */
function GrottoWall({ index }: { index: number }) {
  const build = useMemo(() => () => buildGrottoWall(index), [index]);
  return (
    <Landmark spec={GROTTO_WALLS[index]} build={build}>
      <Post radius={1.15} height={3} />
    </Landmark>
  );
}

/** How high the meadow's fence stops Milo, and how thick it is. */
const FENCE = { height: 1, half: 0.09 } as const;

/** The fence round the lambs' meadow and its pens: one model, and a thin wall along each straight run of it. */
function MeadowFence() {
  const geometry = useMemo(() => buildMeadowFence(), []);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return (
    <RigidBody type="fixed" colliders={false}>
      <mesh geometry={geometry} material={propMaterial} castShadow receiveShadow />
      {MEADOW_FENCE.map((run, i) => {
        const length = Math.hypot(run.bx - run.ax, run.bz - run.az);
        const x = (run.ax + run.bx) / 2;
        const z = (run.az + run.bz) / 2;
        const ground = Math.min(terrainHeight(run.ax, run.az), terrainHeight(run.bx, run.bz), terrainHeight(x, z));
        return (
          <CuboidCollider
            key={i}
            args={[FENCE.half, (FENCE.height + FOOT) / 2, length / 2 + 0.07]}
            position={[x, ground + (FENCE.height - FOOT) / 2, z]}
            rotation={[0, Math.atan2(run.bx - run.ax, run.bz - run.az), 0]}
          />
        );
      })}
    </RigidBody>
  );
}

const JETTY_LOOK: BridgeColors = {
  plank: (i) => (i % 2 ? JETTY_COLOURS.plankDark : JETTY_COLOURS.plank),
  knob: () => JETTY_COLOURS.post,
};

/** The summit cairn, with the flag Milo sees from far below. He walks round it. */
function Cairn() {
  return (
    <Landmark spec={CAIRN} build={buildCairn}>
      <Post radius={0.9} height={1.9} />
    </Landmark>
  );
}

const CUB_BED_SPOT: Point3 = { x: CUB_BED.x, y: terrainHeight(CUB_BED.x, CUB_BED.z), z: CUB_BED.z };

/**
 * Everything that stands once on Breezy Peaks, apart from the cable car:
 * Milo's chalet, Gus's climbing rock, the sled run's gates and forks, the
 * crystal grotto, the lambs' meadow, the hay bales and the summit lookout to
 * hop up, two trampolines, the jetty on the lake, the summit cairn, Skye's
 * nest and the cubs' bed of leaves.
 */
export function PeaksProps() {
  return (
    <>
      <Chalet />
      <Crag />
      <Gates />
      {FORK_MARKERS.map((marker) => (
        <ForkMarker key={marker.id} marker={marker} />
      ))}
      {GROTTO_WALLS.map((_, i) => (
        <GrottoWall key={i} index={i} />
      ))}
      <MeadowFence />
      {HAY.map((step) => (
        <Step key={step.id} step={step} build={buildHayBale} />
      ))}
      {LOOKOUT.map((step) => (
        <Step key={step.id} step={step} build={buildLookoutStone} />
      ))}
      {TRAMPOLINES.map((spec) => (
        <Bouncer key={spec.id} spec={spec} build={buildTrampoline} />
      ))}
      <ArchedBridge bridge={JETTY} colors={JETTY_LOOK} />
      <Cairn />
      <Landmark spec={NEST_RING} build={buildNest} />
      <Landmark spec={CUB_BED_SPOT} build={buildLeafBed} />
    </>
  );
}
