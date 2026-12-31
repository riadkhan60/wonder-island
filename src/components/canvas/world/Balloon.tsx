"use client";

import { useFrame } from "@react-three/fiber";
import { CylinderCollider, RigidBody } from "@react-three/rapier";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { isAloft } from "@/game/logic/aloft";
import { BASKET, newRun } from "@/game/logic/balloonRide";
import { landsOn, readyFor, type Visitor } from "@/game/logic/balloonCard";
import { readyLine } from "@/game/logic/narration";
import { voice } from "@/game/audio/voice";
import { tickBalloon } from "@/game/state/balloonLift";
import { gameEvents } from "@/game/state/events";
import { isInputBlocked, useGameStore } from "@/game/state/gameStore";
import { useProgressStore } from "@/game/state/progressStore";
import { carried, runtime } from "@/game/state/runtime";
import type { WorldId } from "@/game/world/types";
import {
  at,
  ball,
  cone,
  cylinder,
  disc,
  extrude,
  madeOf,
  merge,
  paint,
  paintGradient,
  part,
  rod,
  starShape,
  torus,
  type Vec3,
} from "../lib/geometry";
import { FRAME } from "../lib/frameOrder";
import { propMaterial } from "../lib/materials";
import { BALLOON, MILO, RAINBOW, WOOD } from "../lib/palette";
import { useSceneWorld } from "../lib/sceneWorld";

const ENVELOPE_RADIUS = 2.6;
const ENVELOPE_CENTRE = 6.6;
const ENVELOPE_STRETCH = 1.08;
/** The envelope is open at the bottom: it stops this far round from the top. */
const ENVELOPE_SWEEP = Math.PI * 0.8;
const MOUTH_HEIGHT = 3.2;
const MOUTH_RADIUS = 0.82;
const BASKET_RADIUS = BASKET.radius;
/** The rolled rim lies on top of the basket's side. */
const RIM_ROLL = 0.09;
const RIM_HEIGHT = BASKET.rim - RIM_ROLL - 0.03;

/** So often, in seconds, it is looked whether the balloon can fly somewhere new. */
const LOOKS = 0.5;
/** The islands that have been told of since the page was opened: each is told of once. */
const toldOf = new Set<string>();
/** Touched, it leans over and back for so many seconds. */
const NOD = { seconds: 1.6, leans: 0.09 } as const;

/** A hot-air balloon with a rainbow envelope and a wicker basket, standing on the origin. */
function buildBalloon(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  // --- Envelope: fourteen gores in the colours of the rainbow ---
  const gores = RAINBOW.length * 2;
  const slice = (Math.PI * 2) / gores;
  for (let i = 0; i < gores; i++) {
    const gore = new THREE.SphereGeometry(ENVELOPE_RADIUS, 2, 9, i * slice, slice, 0, ENVELOPE_SWEEP).deleteAttribute("uv");
    parts.push(
      madeOf(paint(at(gore, { p: [0, ENVELOPE_CENTRE, 0], s: [1, ENVELOPE_STRETCH, 1] }), RAINBOW[i % RAINBOW.length]), "cloth"),
    );
  }
  const seamRadius = ENVELOPE_RADIUS * Math.sin(ENVELOPE_SWEEP);
  const seamHeight = ENVELOPE_CENTRE + ENVELOPE_RADIUS * Math.cos(ENVELOPE_SWEEP) * ENVELOPE_STRETCH;
  const skirt = seamHeight - MOUTH_HEIGHT;
  parts.push(
    madeOf(
      paintGradient(
        at(cylinder(seamRadius, MOUTH_RADIUS, skirt, gores, true), { p: [0, MOUTH_HEIGHT + skirt / 2, 0] }),
        "#ffe9c4",
        "#fff8ea",
      ),
      "cloth",
    ),
    part(torus(seamRadius + 0.02, 0.07, gores, 5), "#ffffff", { p: [0, seamHeight, 0], r: [Math.PI / 2, 0, 0] }),
    part(torus(MOUTH_RADIUS, 0.07, gores, 5), MILO.scarf, { p: [0, MOUTH_HEIGHT, 0], r: [Math.PI / 2, 0, 0] }),
    part(ball(0.3, 1), "#ffffff", { p: [0, ENVELOPE_CENTRE + ENVELOPE_RADIUS * ENVELOPE_STRETCH, 0], s: [1, 0.5, 1] }),
  );

  // --- Basket ---
  parts.push(
    madeOf(
      paintGradient(
        at(cylinder(BASKET_RADIUS, 0.84, RIM_HEIGHT, 14, true), { p: [0, RIM_HEIGHT / 2 + 0.03, 0] }),
        BALLOON.basketDark,
        BALLOON.basket,
      ),
      "straw",
    ),
    part(disc(0.84, 14), BALLOON.basketDark, { p: [0, 0.16, 0] }),
    madeOf(part(cylinder(0.86, 0.86, 0.1, 14), BALLOON.basketDark, { p: [0, 0.07, 0] }), "straw"),
    madeOf(part(torus(0.9, 0.035, 14, 4), BALLOON.rim, { p: [0, 0.45, 0], r: [Math.PI / 2, 0, 0] }), "straw"),
    madeOf(part(torus(0.94, 0.035, 14, 4), BALLOON.rim, { p: [0, 0.78, 0], r: [Math.PI / 2, 0, 0] }), "straw"),
    madeOf(part(torus(BASKET_RADIUS, RIM_ROLL, 14, 6), BALLOON.rim, { p: [0, RIM_HEIGHT + 0.03, 0], r: [Math.PI / 2, 0, 0] }), "straw"),
    // Milo's star on the front.
    part(extrude(starShape(0.26, 0.13), 0.05, 0.02, 1), MILO.star, { p: [0, 0.62, 0.95] }),
  );

  // --- Ropes, burner and sandbags ---
  for (const [sx, sz] of [
    [1, 1],
    [-1, 1],
    [1, -1],
    [-1, -1],
  ]) {
    const foot: Vec3 = [sx * BASKET_RADIUS * 0.7, RIM_HEIGHT, sz * BASKET_RADIUS * 0.7];
    const top: Vec3 = [sx * MOUTH_RADIUS * 0.7, MOUTH_HEIGHT, sz * MOUTH_RADIUS * 0.7];
    parts.push(paint(rod(foot, top, 0.035, 5), WOOD.rope));
    const bag: Vec3 = [sx * (BASKET_RADIUS + 0.06) * 0.72, 0.72, sz * (BASKET_RADIUS + 0.06) * 0.72];
    parts.push(part(ball(0.15, 1), BALLOON.sandbag, { p: bag, s: [1, 1.2, 1] }));
  }
  const frame = MOUTH_HEIGHT - 0.55;
  const reach = MOUTH_RADIUS * 0.66;
  parts.push(
    paint(rod([-reach, frame, -reach], [reach, frame, reach], 0.03, 4), BALLOON.burner),
    paint(rod([-reach, frame, reach], [reach, frame, -reach], 0.03, 4), BALLOON.burner),
    part(cylinder(0.16, 0.2, 0.24, 8), BALLOON.burner, { p: [0, frame + 0.04, 0] }),
    part(cone(0.13, 0.42, 7), BALLOON.flame, { p: [0, frame + 0.36, 0] }),
    part(cone(0.07, 0.26, 6), "#fff2a6", { p: [0, frame + 0.32, 0] }),
  );

  return merge(parts);
}

/**
 * The hot-air balloon that carries Milo from world to world. It stands by the
 * path near his home, sways a little in the breeze, and notices when he is
 * close enough to climb in. On a flight it is seen to take him along, and to
 * bring him.
 */
export function Balloon() {
  const world = useSceneWorld();
  const { balloon, spawn } = world;
  const geometry = useMemo(() => buildBalloon(), []);
  useEffect(() => () => geometry.dispose(), [geometry]);
  const mesh = useRef<THREE.Mesh>(null);
  // The star on the basket faces the place where Milo starts.
  const yaw = Math.atan2(spawn.x - balloon.x, spawn.z - balloon.z);

  const ride = useRef(newRun());
  const lastTime = useRef(runtime.time);
  /** Whether it stands in its place, and not in the air. */
  const home = useRef(true);
  const looksAt = useRef(0);
  const visitor = useRef<Visitor | null>(null);
  const touchedAt = useRef(-10);

  useEffect(
    () =>
      gameEvents.on("touched", ({ kind }) => {
        if (kind === "balloon") touchedAt.current = runtime.time;
      }),
    [],
  );

  useEffect(
    () => () => {
      useGameStore.getState().setNearBalloon(false);
      runtime.lifted = null;
    },
    [],
  );

  // Before anything else is moved: Milo goes where the basket goes.
  useFrame(() => {
    const t = runtime.time;
    const away = tickBalloon(ride.current, world, Math.max(0, t - lastTime.current));
    lastTime.current = t;
    home.current = away === null;
    if (!mesh.current) return;
    if (away) mesh.current.position.set(away.x - balloon.x, away.y - balloon.y, away.z - balloon.z);
    else mesh.current.position.set(0, 0, 0);
    // The whole balloon leans a touch from side to side, as if it would like to take off.
    const nod = (t - touchedAt.current) / NOD.seconds;
    const leans = nod > 0 && nod < 1 ? Math.sin(nod * Math.PI * 3) * (1 - nod) * NOD.leans : 0;
    mesh.current.rotation.set(Math.cos(t * 0.63) * 0.012, yaw, Math.sin(t * 0.8) * 0.015 + leans);
  }, FRAME.rules);

  useFrame(() => {
    const game = useGameStore.getState();
    // On a flight there is nothing to choose, and it takes nobody along until it has come down.
    if (game.flight !== null) return;
    const { x, z } = runtime.player;
    const near = home.current && game.phase !== "menu" && Math.hypot(x - balloon.x, z - balloon.z) < balloon.radius && !isAloft(world, runtime.player);
    game.setNearBalloon(near);
    // --- It can fly somewhere new: said once, when nobody else is talking ---
    if (runtime.time < looksAt.current) return;
    looksAt.current = runtime.time + LOOKS;
    if (game.phase === "menu" || game.chapter !== null) return;
    const { progress } = useProgressStore.getState();
    visitor.current ??= landsOn(progress, world.id as WorldId);
    const island = readyFor(visitor.current, Math.hypot(x - balloon.x, z - balloon.z), progress, world.id as WorldId);
    if (island === null || toldOf.has(island) || game.activity !== null || game.tune !== null || carried() !== null || game.celebrations.length > 0 || isInputBlocked(game) || voice.talking) return;
    toldOf.add(island);
    gameEvents.emit("tip", { line: readyLine(island) });
  });

  return (
    <RigidBody type="fixed" colliders={false} position={[balloon.x, balloon.y, balloon.z]}>
      <mesh ref={mesh} geometry={geometry} material={propMaterial} rotation={[0, yaw, 0]} castShadow receiveShadow />
      {/* It stays while the balloon is away, so that nobody stands where it comes down. */}
      <CylinderCollider args={[0.65, BASKET_RADIUS + 0.05]} position={[0, 0.6, 0]} />
    </RigidBody>
  );
}
