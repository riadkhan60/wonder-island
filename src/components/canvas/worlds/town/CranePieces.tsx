"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { smoothstep } from "@/game/core/math";
import { STACKING, type StackState } from "@/game/logic/craneStack";
import { TOWN_ROADS } from "@/game/logic/townSite";
import { gameEvents } from "@/game/state/events";
import { runtime } from "@/game/state/runtime";
import { CRANE_PLOT } from "@/game/world/town/sites";
import { spawnBurst } from "../../effects/particleBus";
import { newProp, propMaterial, shadeTexture } from "../../lib/materials";
import { CONFETTI, GOLD, gameOn, haloPulse, newHaloMaterial } from "../canyon/inPlay";
import { BLOCK_SIZE, buildBlock, buildCable, buildHook, buildJib, buildPlanBoard, buildPlanPicture, buildStopMark, buildTrolley, HOOK, JIB, stackHeight, TROLLEY } from "./pieces";
import { blocksNow, CARRY, craneAtRest, craneLight, hookAt, hookNow, newCraneMemory, newHookNow, planBoardSpot, rockBlock, sameBlock, shapesOf, stackShown, stopSpot, watchCrane, type BlockPlace } from "./playKit";
import { buildCraneCab, CAB_PLACE } from "./works";

/** The most blocks a round has, and the most spots in the yard and towers on the pad. */
const MOST = STACKING.rounds.reduce(
  (most, round) => {
    const picture = round.heights.reduce((sum, height) => sum + height, 0);
    return { blocks: Math.max(most.blocks, picture + round.spare), towers: Math.max(most.towers, round.heights.length) };
  },
  { blocks: 0, towers: 0 },
);

/** The halos that help: how wide the one round a block is, how wide the one on the empty place it goes, and how brightly the block itself shines. */
const LIGHT = { block: 4.4, place: 2.9, shine: 0.16 } as const;

/** The light round a block: a soft ring, which leaves the block its own colour, for its colour is what is looked for. */
const ringShade = (u: number, v: number) => {
  const r = Math.hypot(u, v);
  return smoothstep(0.27, 0.5, r) * (1 - smoothstep(0.5, 1, r));
};

/** The ring is seen over whatever stands beside the block or before it: in a row of blocks nothing of it would be left. */
function newRingMaterial(): THREE.SpriteMaterial {
  const material = newHaloMaterial();
  material.map = shadeTexture(ringShade);
  material.depthTest = false;
  return material;
}

const matrix = new THREE.Matrix4();
const spot = { x: 0, z: 0 };
const rock = { x: 0, y: 0 };
const reach = { yaw: 0, out: 0 };
const boardAt = { x: 0, z: 0, yaw: 0 };

/** The ground under a stop of the hook. */
function groundAt(stop: number): number {
  stopSpot(stop, CRANE_PLOT, spot);
  return TOWN_ROADS.support(spot.x, spot.z);
}

/** Sets a halo, so wide and so bright, on what is lit up; with nothing to light it is put out. */
function shine(halo: THREE.Sprite | null, light: { stop: number; middle: number } | null, wide: number, bright: number): void {
  if (!halo) return;
  halo.visible = light !== null;
  if (!light) return;
  const y = groundAt(light.stop) + light.middle;
  halo.position.set(spot.x, y, spot.z);
  halo.scale.set(wide, wide, 1);
  halo.material.opacity = bright;
}

/**
 * The crane's cab, jib, trolley, cable and hook, which stand over the plot
 * whether a game is on or not. Between games the crane rests over the first
 * spot of the yard with a block held up on its hook, out of reach, and the
 * stops of the round that waits are marked on the ground. While Crane Stack
 * is on the jib swings and the hook comes down as the levers tell it; the
 * blocks stand in the yard, hang from the hook and go up on the pad, the
 * last one set down wobbling a little; every stop has its mark on the
 * ground; the picture to build stands on its board behind the yard; and while
 * the way is lit up to help, the block wanted next shines, and once it hangs
 * on the hook the place it goes. What is built stays built until the round is over.
 */
export function CranePieces() {
  const kit = useMemo(
    () => ({
      cab: buildCraneCab(),
      jib: buildJib(),
      trolley: buildTrolley(),
      cable: buildCable(),
      hook: buildHook(),
      board: buildPlanBoard(),
      yard: buildStopMark("yard"),
      pad: buildStopMark("pad"),
    }),
    [],
  );
  const blocks = useMemo(() => shapesOf(buildBlock), []);
  const halo = useMemo(() => newHaloMaterial(), []);
  const ring = useMemo(() => newRingMaterial(), []);
  const shining = useMemo(() => newProp("lit block", { emissive: "#fff3b0", emissiveIntensity: LIGHT.shine }), []);
  const held = useRef({
    memory: newCraneMemory(),
    now: newHookNow(),
    places: [] as BlockPlace[],
    /** The picture the marks and the board were last set out for, and the little blocks made for it. */
    plan: null as StackState["plan"] | null,
    picture: null as THREE.BufferGeometry | null,
    /** The landing last given its sparkles. */
    puffed: -1,
  });
  useEffect(() => {
    const h = held.current;
    return () => {
      for (const geometry of Object.values(kit)) geometry.dispose();
      blocks.dispose();
      halo.dispose();
      ring.map?.dispose();
      ring.dispose();
      shining.dispose();
      h.picture?.dispose();
      h.picture = null;
      h.plan = null;
    };
  }, [kit, blocks, halo, ring, shining]);

  const top = useRef<THREE.Group>(null);
  const trolley = useRef<THREE.Mesh>(null);
  const cable = useRef<THREE.Mesh>(null);
  const hook = useRef<THREE.Mesh>(null);
  const yardMarks = useRef<THREE.InstancedMesh>(null);
  const padMarks = useRef<THREE.InstancedMesh>(null);
  const board = useRef<THREE.Group>(null);
  const picture = useRef<THREE.Mesh>(null);
  const blockMeshes = useRef<(THREE.Mesh | null)[]>([]);
  const blockGlow = useRef<THREE.Sprite>(null);
  const placeGlow = useRef<THREE.Sprite>(null);

  useEffect(
    () =>
      gameEvents.on("activity-event", (activity) => {
        if (activity.game !== "stacking" || activity.event.type !== "finish") return;
        // Confetti over the pad when the picture is built.
        const game = gameOn("stacking");
        if (!game) return;
        const middle = game.yard.length + (game.pad.length - 1) / 2;
        stopSpot(middle, CRANE_PLOT, spot);
        spawnBurst({ x: spot.x, y: groundAt(middle) + 3.4, z: spot.z, count: 28, colors: CONFETTI, speed: 4.2, lift: 3, gravity: 6, life: 1.3, size: 0.26 });
      }),
    [],
  );

  useFrame(() => {
    const h = held.current;
    const game = gameOn("stacking");
    const time = runtime.time;

    // --- The crane itself: at rest over the first spot of the yard, or where the game has its hook. ---
    let stop = 0;
    let hang: number = CARRY.hang;
    if (game) {
      watchCrane(h.memory, game);
      hookNow(h.memory, game, h.now);
      stop = h.now.stop;
      hang = h.now.hang;
    } else if (h.memory.hook !== null) {
      h.memory = newCraneMemory();
    }
    hookAt(stop, CRANE_PLOT, reach);
    if (top.current) top.current.rotation.y = reach.yaw;
    // The cable runs from the trolley's sheave down to the hook's block, which hangs over the lifting plate.
    const sheave = JIB.rail - TROLLEY.drop;
    const end = groundAt(stop) + hang + HOOK.drop - CAB_PLACE.y;
    if (trolley.current) trolley.current.position.set(0, JIB.rail, reach.out);
    if (cable.current) {
      cable.current.position.set(0, sheave, reach.out);
      cable.current.scale.set(1, Math.max(0.01, sheave - end), 1);
    }
    if (hook.current) hook.current.position.set(0, end, reach.out);

    // --- The marks on the ground and the picture on its board, set out afresh for each picture. ---
    const yard = yardMarks.current;
    const pad = padMarks.current;
    const shown = stackShown(game);
    if (yard) yard.visible = true;
    if (pad) pad.visible = true;
    if (board.current) board.current.visible = game !== null;
    if (h.plan !== shown.plan) {
      h.plan = shown.plan;
      const spots = shown.yard.length;
      if (yard) {
        for (let i = 0; i < spots; i++) {
          stopSpot(i, CRANE_PLOT, spot);
          yard.setMatrixAt(i, matrix.makeTranslation(spot.x, groundAt(i), spot.z));
        }
        yard.count = spots;
        yard.instanceMatrix.needsUpdate = true;
      }
      if (pad) {
        for (let i = 0; i < shown.pad.length; i++) {
          stopSpot(spots + i, CRANE_PLOT, spot);
          pad.setMatrixAt(i, matrix.makeTranslation(spot.x, groundAt(spots + i), spot.z));
        }
        pad.count = shown.pad.length;
        pad.instanceMatrix.needsUpdate = true;
      }
      // The picture stands on its board only while its game is played: between games nothing stands on the plot to be walked through.
      if (game) {
        planBoardSpot(game, CRANE_PLOT, boardAt);
        if (board.current) {
          board.current.position.set(boardAt.x, TOWN_ROADS.support(boardAt.x, boardAt.z), boardAt.z);
          board.current.rotation.y = boardAt.yaw;
        }
        h.picture?.dispose();
        h.picture = buildPlanPicture(game.plan);
        if (picture.current) picture.current.geometry = h.picture;
      }
    }

    // --- The blocks: in the yard, under the hook and on the pad; and between games the one the crane holds up. ---
    const count = game ? blocksNow(h.memory, game, h.now, h.places) : craneAtRest(h.places);
    const light = game && craneLight(game);
    for (let i = 0; i < MOST.blocks; i++) {
      const mesh = blockMeshes.current[i];
      if (!mesh) continue;
      mesh.visible = i < count;
      if (i >= count) continue;
      const place = h.places[i];
      stopSpot(place.stop, CRANE_PLOT, spot);
      rockBlock(place.lean, BLOCK_SIZE.wide / 2, rock);
      mesh.geometry = blocks.of(place.block.shape, place.block.colour);
      mesh.material = light && sameBlock(place.block, light.block) ? shining : propMaterial;
      mesh.position.set(spot.x + rock.x, groundAt(place.stop) + place.base + rock.y, spot.z);
      mesh.rotation.z = place.lean;
    }

    // --- Gold from a block as it is let go on its tower. ---
    const landed = game ? h.memory.landed : null;
    if (game && landed && landed.at !== h.puffed && game.played >= landed.at) {
      h.puffed = landed.at;
      const at = game.yard.length + landed.place;
      const tower = game.pad[landed.place];
      stopSpot(at, CRANE_PLOT, spot);
      spawnBurst({ x: spot.x, y: groundAt(at) + stackHeight(tower.slice(0, landed.level + 1).map((block) => block.shape)), z: spot.z, count: 10, colors: GOLD, speed: 2.2, lift: 1.6, gravity: 6, life: 0.7, size: 0.18 });
    }
    if (!game) h.puffed = -1;

    // --- The light that helps: on the block wanted next, or on the place it goes once it is on the hook. ---
    const { bright, size } = haloPulse(time);
    shine(blockGlow.current, light !== null && light.block !== null ? light : null, LIGHT.block * size, bright);
    shine(placeGlow.current, light !== null && light.block === null ? light : null, LIGHT.place * size, bright);
  });

  return (
    <>
      <group ref={top} position={[CAB_PLACE.x, CAB_PLACE.y, CAB_PLACE.z]} rotation={[0, CAB_PLACE.yaw, 0]}>
        <mesh name="the crane's cab" geometry={kit.cab} material={propMaterial} castShadow receiveShadow />
        <mesh name="the crane's jib" geometry={kit.jib} material={propMaterial} castShadow />
        <mesh name="the crane's trolley" ref={trolley} geometry={kit.trolley} material={propMaterial} castShadow />
        <mesh name="the crane's cable" ref={cable} geometry={kit.cable} material={propMaterial} />
        <mesh name="the crane's hook" ref={hook} geometry={kit.hook} material={propMaterial} castShadow />
      </group>
      <instancedMesh name="the yard's marks" ref={yardMarks} args={[kit.yard, propMaterial, MOST.blocks]} frustumCulled={false} visible={false} receiveShadow />
      <instancedMesh name="the pad's marks" ref={padMarks} args={[kit.pad, propMaterial, MOST.towers]} frustumCulled={false} visible={false} receiveShadow />
      <group ref={board} visible={false}>
        <mesh name="the plan board" geometry={kit.board} material={propMaterial} castShadow receiveShadow />
        <mesh name="the picture to build" ref={picture} material={propMaterial} />
      </group>
      {Array.from({ length: MOST.blocks }, (_, i) => (
        <mesh
          key={i}
          name="a building block"
          ref={(mesh) => {
            blockMeshes.current[i] = mesh;
          }}
          material={propMaterial}
          visible={false}
          castShadow
          receiveShadow
        />
      ))}
      <sprite ref={blockGlow} material={ring} visible={false} renderOrder={2} />
      <sprite ref={placeGlow} material={halo} visible={false} renderOrder={2} />
    </>
  );
}
