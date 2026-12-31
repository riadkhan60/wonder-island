"use client";

import { useFrame } from "@react-three/fiber";
import { BallCollider, CapsuleCollider, ConvexHullCollider, CuboidCollider, CylinderCollider, RigidBody } from "@react-three/rapier";
import { useEffect, useMemo, useRef, type ReactNode } from "react";
import * as THREE from "three";
import { PLAYER } from "@/game/config/player";
import { newHoopSwim, throughHoop } from "@/game/logic/hoops";
import { swell } from "@/game/logic/bumping";
import { gameEvents } from "@/game/state/events";
import { runtime } from "@/game/state/runtime";
import {
  ANCHOR,
  ARCH,
  BRAIN_CORALS,
  CHEST,
  DEN,
  FINISH_FLAG,
  GANGPLANK,
  GIANT_ANEMONES,
  GIANT_CLAM,
  HELMET,
  HOME,
  NURSERY,
  RINGS,
  SHIP,
  STARS,
  TABLE_CORALS,
  VENTS,
  type GiantAnemoneSpec,
} from "@/game/world/reef/layout";
import type { BouncerSpec, Point3 } from "@/game/world/types";
import { spawnBurst } from "../../effects/particleBus";
import { Instanced } from "../../lib/Instanced";
import { propMaterial, sceneryMaterial } from "../../lib/materials";
import { RockMesh } from "../../upgrades/RockMesh";
import { ArchedBridge } from "../../world/ArchedBridge";
import { StepCollider } from "../../world/Climbables";
import {
  ANCHOR_SOLID,
  ANEMONE_SIZE,
  ARCH_SOLID,
  buildAnchor,
  buildArch,
  buildBrainCoral,
  buildChest,
  buildDen,
  buildFinishFlag,
  buildGangplank,
  GANGPLANK_RAIL,
  buildGiantAnemone,
  buildGiantClam,
  buildHelmet,
  buildHoop,
  buildNursery,
  buildShip,
  buildSubmarine,
  buildTableCoral,
  buildVent,
  CHEST_SOLID,
  CLAM_SOLID,
  CLAM_YAW,
  DEN_SOLID,
  FLAG_SOLID,
  HELMET_SOLID,
  SHIP_SOLID,
  SUB_SOLID,
  TABLE_SOLID,
  type SolidBox,
  type SolidPost,
} from "./landmarks";
import { ANEMONE_TINTS } from "./palette";

/** How far a post reaches down into the sand, so nothing has a gap under it on a slope. */
const FOOT = 0.3;

/** A box that stops Milo, in its landmark's own frame. */
function Box({ box }: { box: SolidBox }) {
  return <CuboidCollider args={box.half} position={box.at} rotation={[box.pitch ?? 0, box.yaw ?? 0, 0]} />;
}

/** An upright post that stops Milo, in its landmark's own frame. */
function Post({ post }: { post: SolidPost }) {
  return <CylinderCollider args={[(post.to - post.from) / 2, post.radius]} position={[post.x, (post.from + post.to) / 2, post.z]} />;
}

/** One of the reef's landmarks: its model, turned the way it faces, with whatever stops Milo there. */
function Landmark({ spec, build, children }: { spec: Point3 & { yaw?: number }; build: () => THREE.BufferGeometry; children?: ReactNode }) {
  const geometry = useMemo(() => build(), [build]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return (
    <RigidBody type="fixed" colliders={false} position={[spec.x, spec.y, spec.z]} rotation={[0, spec.yaw ?? 0, 0]}>
      <RockMesh geometry={geometry} material={propMaterial} castShadow receiveShadow />
      {children}
    </RigidBody>
  );
}

/**
 * The sunken ship: a hull as high as the main deck, a block under the stern
 * deck, walls round both decks with a gap where the gangplank comes aboard,
 * the mast, the floor of the lookout's basket and the wheel.
 */
function Ship() {
  const hull = useMemo(() => {
    const { outline, bottom, top } = SHIP_SOLID.hull;
    return new Float32Array(outline.flatMap(([x, z]) => [x, bottom, z, x, top, z]));
  }, []);
  return (
    <Landmark spec={SHIP} build={buildShip}>
      <ConvexHullCollider args={[hull]} />
      <Box box={SHIP_SOLID.stern} />
      {SHIP_SOLID.walls.map((wall, i) => (
        <Box key={i} box={wall} />
      ))}
      <Post post={SHIP_SOLID.mast} />
      <Post post={SHIP_SOLID.nest} />
      <Post post={SHIP_SOLID.wheel} />
    </Landmark>
  );
}

/** Milo's submarine: he walks round its round body and up the little ramp to its door. */
function Submarine() {
  const { body, tower, ramp } = SUB_SOLID;
  return (
    <Landmark spec={HOME} build={buildSubmarine}>
      <CapsuleCollider args={[body.halfLength, body.radius]} position={[0, body.y, 0]} rotation={[0, 0, Math.PI / 2]} />
      {/* The skids it rests on: nothing to crawl under. */}
      <CuboidCollider args={[body.halfLength + 0.4, (body.y + FOOT) / 2, body.radius * 0.6]} position={[0, (body.y - FOOT) / 2, 0]} />
      <Box box={tower} />
      <Box box={ramp} />
    </Landmark>
  );
}

/** The four table corals, each higher than the last: a stem to walk round and a plate to stand on, with room to walk under the plate. */
function TableCorals() {
  const geometries = useMemo(() => TABLE_CORALS.map((step, i) => buildTableCoral(step, i)), []);
  useEffect(() => () => geometries.forEach((geometry) => geometry.dispose()), [geometries]);
  const { stemRadius, plate } = TABLE_SOLID;
  return (
    <>
      {TABLE_CORALS.map((step, i) => (
        <RigidBody key={step.id} type="fixed" colliders={false} position={[step.x, step.y, step.z]}>
          <mesh geometry={geometries[i]} material={propMaterial} castShadow receiveShadow />
          <CylinderCollider args={[(step.height - plate + FOOT) / 2, stemRadius]} position={[0, (step.height - plate - FOOT) / 2, 0]} />
          <CylinderCollider args={[plate / 2, step.radius]} position={[0, step.height - plate / 2, 0]} />
        </RigidBody>
      ))}
    </>
  );
}

const buildTheClam = () => buildGiantClam(GIANT_CLAM);

/** The giant clam, wide open towards Simon: Milo hops onto its soft middle, beside the pearl, in front of its lid. */
function GiantClam() {
  const { pearl, lid } = CLAM_SOLID;
  return (
    <Landmark spec={{ ...GIANT_CLAM, yaw: CLAM_YAW }} build={buildTheClam}>
      <StepCollider step={GIANT_CLAM} />
      <BallCollider args={[pearl.radius]} position={[0, pearl.y, 0]} />
      <Box box={lid} />
    </Landmark>
  );
}

/**
 * A bubble vent: a low ring of rock that Milo lands on, and the bubbles
 * rushing up from it send him flying. Unlike a mushroom, the rock itself
 * does not squash.
 */
function Vent({ spec }: { spec: BouncerSpec }) {
  const geometry = useMemo(() => buildVent(spec), [spec]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return (
    <RigidBody type="fixed" colliders={false} position={[spec.x, spec.y, spec.z]}>
      <RockMesh geometry={geometry} material={propMaterial} castShadow receiveShadow />
      <CylinderCollider args={[0.25, spec.capRadius * 0.94]} position={[0, spec.capHeight - 0.25, 0]} />
    </RigidBody>
  );
}

/** The star behind the last hoop: it glitters when he has come through all of them. */
const RINGS_STAR = STARS.find((star) => star.id === "reef-star-rings")!;

/** The three hoops over the trail, turned to face along it. Nothing stops Milo swimming through. */
function Hoops() {
  const geometries = useMemo(() => RINGS.map((ring) => buildHoop(ring)), []);
  useEffect(() => () => geometries.forEach((geometry) => geometry.dispose()), [geometries]);
  const hoops = useRef<(THREE.Mesh | null)[]>([]);
  const swim = useMemo(() => newHoopSwim(), []);
  /** When he swam through each. */
  const through = useRef(RINGS.map(() => -10));

  useFrame(() => {
    const { view, time } = runtime;
    const now = throughHoop(swim, RINGS, view.x, view.y + PLAYER.centerHeight, view.z);
    if (now >= 0) {
      through.current[now] = time;
      const all = swim.row === RINGS.length;
      gameEvents.emit("hoop", { index: now, all });
      if (all) spawnBurst({ ...RINGS_STAR, count: 14, colors: ["#fff2a6", "#ffffff"], speed: 2.4, lift: 0.8, gravity: 0.6, life: 1.4 });
    }
    for (let i = 0; i < RINGS.length; i++) hoops.current[i]?.scale.setScalar(1 + 0.1 * swell(time - through.current[i], 0.5));
  });

  return (
    <>
      {RINGS.map((ring, i) => (
        <mesh
          key={ring.id}
          ref={(mesh) => {
            hoops.current[i] = mesh;
          }}
          geometry={geometries[i]} material={propMaterial} position={[ring.x, ring.y, ring.z]} castShadow />
      ))}
    </>
  );
}

/** The stone arch: two legs to walk round, and a span across the top that Milo can swim up onto. */
function Arch() {
  return (
    <Landmark spec={ARCH} build={buildArch}>
      {ARCH_SOLID.pillars.map((pillar, i) => (
        <Post key={i} post={pillar} />
      ))}
      <Box box={ARCH_SOLID.span} />
    </Landmark>
  );
}

/** The old anchor: its shank, leaning back, and a box across its arms. */
function Anchor() {
  const shank = useMemo(() => {
    const from = new THREE.Vector3(...ANCHOR_SOLID.shank.from);
    const to = new THREE.Vector3(...ANCHOR_SOLID.shank.to);
    const along = to.clone().sub(from);
    const { radius } = ANCHOR_SOLID.shank;
    return {
      half: Math.max(0.05, along.length() / 2 - radius),
      middle: from.clone().add(to).multiplyScalar(0.5).toArray(),
      // Tipped about the side to side line, from upright to along the shank.
      tip: Math.atan2(along.z, along.y),
      radius,
    };
  }, []);
  return (
    <Landmark spec={ANCHOR} build={buildAnchor}>
      <CapsuleCollider args={[shank.half, shank.radius]} position={shank.middle} rotation={[shank.tip, 0, 0]} />
      <Box box={ANCHOR_SOLID.arms} />
    </Landmark>
  );
}

/** The four brain corals huddled round a gem. Milo can hop onto them. */
function BrainCorals() {
  const geometries = useMemo(() => BRAIN_CORALS.map((spec, i) => buildBrainCoral(spec, i)), []);
  useEffect(() => () => geometries.forEach((geometry) => geometry.dispose()), [geometries]);
  return (
    <>
      {BRAIN_CORALS.map((spec, i) => (
        <mesh
          key={spec.id}
          geometry={geometries[i]}
          material={propMaterial}
          position={[spec.x, spec.y, spec.z]}
          rotation-y={spec.yaw}
          castShadow
          receiveShadow
        />
      ))}
      <RigidBody type="fixed" colliders={false}>
        {BRAIN_CORALS.map((spec) => {
          // A pill a little slimmer than the coral, round on top.
          const radius = spec.radius * 0.93;
          const half = Math.max(0.05, (spec.height - radius) / 2);
          return <CapsuleCollider key={spec.id} args={[half, radius]} position={[spec.x, spec.y + half, spec.z]} />;
        })}
      </RigidBody>
    </>
  );
}

const anemoneTints = ANEMONE_TINTS.map((hex) => new THREE.Color(hex));

function placeAnemone(anemone: GiantAnemoneSpec, object: THREE.Object3D, color: THREE.Color) {
  object.position.set(anemone.x, anemone.y, anemone.z);
  object.rotation.y = anemone.yaw;
  object.scale.setScalar(anemone.height / ANEMONE_SIZE.height);
  color.copy(anemoneTints[anemone.tint % anemoneTints.length]);
}

/** The garden of giant anemones: one model drawn five times, each in its own colour and size, with a post in each column. */
function AnemoneGarden() {
  const geometry = useMemo(() => buildGiantAnemone(), []);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return (
    <>
      <Instanced geometry={geometry} material={sceneryMaterial} items={GIANT_ANEMONES} place={placeAnemone} castShadow receiveShadow />
      <RigidBody type="fixed" colliders={false}>
        {GIANT_ANEMONES.map((anemone) => {
          const scale = anemone.height / ANEMONE_SIZE.height;
          // The column up to where the arms spread; the soft arms let Milo through.
          const height = 1.5 * scale;
          return (
            <CylinderCollider
              key={anemone.id}
              args={[(height + FOOT) / 2, ANEMONE_SIZE.column * scale]}
              position={[anemone.x, anemone.y + (height - FOOT) / 2, anemone.z]}
            />
          );
        })}
      </RigidBody>
    </>
  );
}

/**
 * Everything hand-placed that only Sparkle Reef has: the sunken ship and its
 * gangplank, Milo's submarine, the table corals, the giant clam, the bubble
 * vents, the hoops over the trail, the stone arch, the anchor, the treasure
 * chest and the diving helmet, the brain corals, the anemone garden, Opal's
 * den, Della's finish flag and Simon's nursery.
 */
export function ReefProps() {
  return (
    <>
      <Ship />
      <ArchedBridge bridge={GANGPLANK} build={buildGangplank} rail={GANGPLANK_RAIL} />
      <Submarine />
      <TableCorals />
      <GiantClam />
      {VENTS.map((spec) => (
        <Vent key={spec.id} spec={spec} />
      ))}
      <Hoops />
      <Arch />
      <Anchor />
      <Landmark spec={CHEST} build={buildChest}>
        <Box box={CHEST_SOLID} />
      </Landmark>
      <Landmark spec={HELMET} build={buildHelmet}>
        <Post post={HELMET_SOLID} />
      </Landmark>
      <BrainCorals />
      <AnemoneGarden />
      <Landmark spec={DEN} build={buildDen}>
        <Post post={DEN_SOLID} />
      </Landmark>
      <Landmark spec={FINISH_FLAG} build={buildFinishFlag}>
        <Post post={FLAG_SOLID} />
      </Landmark>
      {/* The nursery bed lies flat on the sand for the babies; Milo walks over it. */}
      <Landmark spec={NURSERY} build={buildNursery} />
    </>
  );
}
