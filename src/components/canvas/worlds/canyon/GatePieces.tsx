"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { KART } from "@/game/logic/kart";
import { gateLook } from "@/game/logic/sumGates";
import { gameEvents } from "@/game/state/events";
import { runtime } from "@/game/state/runtime";
import { GATE_OFFSETS, GATE_ROWS } from "@/game/world/canyon/circuit";
import { spawnBurst } from "../../effects/particleBus";
import { at, merge } from "../../lib/geometry";
import { propMaterial } from "../../lib/materials";
import { GOLD, frameStep, gameOn, haloPulse, newHaloMaterial } from "./inPlay";
import { GATE_BOARD, GATE_POSTS, buildGateFrame, buildGatePost, gateMiddle, gateRowPlace } from "./pieces";
import { CAMERA_REACH, boardKit, intoRow, kartMotion, newPostSwing, pieceLook, postClearing, postTurn, swingPost, type Motion, type NearThing } from "./playKit";

/** Where each row of gates stands, and its frame as a matrix. */
const ROWS = GATE_ROWS.map((_, row) => gateRowPlace(row));
const ROW_MATRICES = ROWS.map((place) => new THREE.Matrix4().compose(new THREE.Vector3(place.x, place.y, place.z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), place.yaw), new THREE.Vector3(1, 1, 1)));

const GATES = GATE_OFFSETS.length;
const POSTS_A_ROW = GATE_POSTS.at.length;

/** How big the halo round a lit board is, across and up. */
const HALO_SIZE = [GATE_BOARD.width * 2, GATE_BOARD.height * 2.4] as const;

/** Where the middle of a gate's board hangs, in the world. */
function boardMiddle(row: number, gate: number): { x: number; y: number; z: number } {
  const { x, y, z } = new THREE.Vector3(gateMiddle(gate), GATE_BOARD.middle, 0).applyMatrix4(ROW_MATRICES[row]);
  return { x, y, z };
}

const postMatrix = new THREE.Matrix4();
const step = new THREE.Matrix4();

const nearThing = (): NearThing => ({ x: 0, y: 0, z: 0, reach: 0, vx: 0, vz: 0 });

/**
 * The rows of number gates over the circuit while Sum Gates is on: the frame
 * of each row, a board for each gate with its number on it (faded to grey
 * once it has been tried, lit up in gold to help, with a soft halo round
 * it), and the soft posts between the gates, which swing up out of the way of
 * the kart and the camera chasing it, and swing back down after. A gate
 * driven through right bursts into gold sparkles.
 */
export function GatePieces() {
  const kit = useMemo(() => boardKit(), []);
  const frames = useMemo(() => merge(ROWS.map((place) => at(buildGateFrame(), { r: [0, place.yaw, 0], p: [place.x, place.y, place.z] }))), []);
  const post = useMemo(() => buildGatePost(), []);
  const halo = useMemo(() => newHaloMaterial(), []);
  useEffect(
    () => () => {
      kit.dispose();
      frames.dispose();
      post.dispose();
      halo.dispose();
    },
    [kit, frames, post, halo],
  );

  const root = useRef<THREE.Group>(null);
  const posts = useRef<THREE.InstancedMesh>(null);
  const boards = useRef<(THREE.Mesh | null)[]>([]);
  const halos = useRef<(THREE.Sprite | null)[]>([]);
  const held = useRef({
    /** Whether Sum Gates was on last frame. */
    on: false,
    swings: Array.from({ length: ROWS.length * POSTS_A_ROW }, () => newPostSwing()),
    /** The kart and the camera, as each row sees them. */
    near: [nearThing(), nearThing()],
    kartMoving: { x: 0, z: 0 } as Motion,
    cameraMoving: { x: 0, z: 0 } as Motion,
    /** Where the camera was last frame, once there has been one. */
    camera: null as { x: number; z: number } | null,
    /** The gate lit up on each row, or -1. */
    lit: ROWS.map(() => -1),
    /** Gates just driven through right, to sparkle on the next frame. */
    right: [] as { row: number; gate: number }[],
  });

  useEffect(
    () =>
      gameEvents.on("activity-event", (activity) => {
        if (activity.game !== "gates") return;
        const { event } = activity;
        if (event.type === "right") held.current.right.push({ row: event.row, gate: event.gate });
      }),
    [],
  );

  useFrame((frame, rawDelta) => {
    const h = held.current;
    const game = gameOn("gates");
    if (root.current) root.current.visible = game !== null;
    if (!game) {
      if (h.on) {
        // Over: the boards of that game are not wanted any more, and the posts hang straight for the next.
        h.on = false;
        kit.dispose();
        for (const swing of h.swings) Object.assign(swing, newPostSwing());
        h.camera = null;
        h.lit.fill(-1);
        h.right.length = 0;
      }
      return;
    }
    h.on = true;
    const dt = frameStep(rawDelta);
    const now = runtime.time;

    // --- The soft posts: each row sees the kart and the camera coming, and its posts swing out of their way. ---
    const shot = runtime.shot ?? frame.camera.position;
    if (h.camera && dt > 0) {
      h.cameraMoving.x = (shot.x - h.camera.x) / dt;
      h.cameraMoving.z = (shot.z - h.camera.z) / dt;
    } else {
      h.cameraMoving.x = 0;
      h.cameraMoving.z = 0;
    }
    h.camera = { x: shot.x, z: shot.z };
    kartMotion(game.kart, h.kartMoving);
    const mesh = posts.current;
    ROWS.forEach((place, row) => {
      intoRow(place, game.kart, KART.radius, h.kartMoving, h.near[0]);
      intoRow(place, shot, CAMERA_REACH, h.cameraMoving, h.near[1]);
      GATE_POSTS.at.forEach((x, k) => {
        const index = row * POSTS_A_ROW + k;
        const swing = h.swings[index];
        if (dt > 0) swingPost(swing, postClearing(x, h.near, swing), dt);
        if (!mesh) return;
        postMatrix.copy(ROW_MATRICES[row]).multiply(step.makeTranslation(x, GATE_POSTS.top, 0)).multiply(step.makeRotationX(postTurn(swing)));
        mesh.setMatrixAt(index, postMatrix);
      });
    });
    if (mesh) mesh.instanceMatrix.needsUpdate = true;

    // --- The boards, each with its number in its look; a halo round the one lit up on each row. ---
    const { bright, size } = haloPulse(now);
    ROWS.forEach((_, row) => {
      let lit = -1;
      for (let gate = 0; gate < GATES; gate++) {
        const look = gateLook(game, row, gate);
        if (look === "glow") lit = gate;
        const board = boards.current[row * GATES + gate];
        if (board) board.geometry = kit.gate(String(game.shown[row][gate]), pieceLook(look));
      }
      const sprite = halos.current[row];
      if (sprite) {
        sprite.visible = lit >= 0;
        // Every row's halo has the one look, so they pulse together.
        sprite.material.opacity = bright;
        if (lit >= 0) {
          sprite.position.set(gateMiddle(lit), GATE_BOARD.middle, 0);
          sprite.scale.set(HALO_SIZE[0] * size, HALO_SIZE[1] * size, 1);
        }
      }
      // A board lighting up twinkles as it does.
      if (lit >= 0 && h.lit[row] !== lit) spawnBurst({ ...boardMiddle(row, lit), count: 8, colors: GOLD, speed: 1.2, lift: 0.6, gravity: 1, life: 0.9, size: 0.16 });
      h.lit[row] = lit;
    });

    // --- Gold sparkles from a gate driven through right. ---
    for (const { row, gate } of h.right) spawnBurst({ ...boardMiddle(row, gate), count: 18, colors: GOLD, speed: 2.6, lift: 1.2, gravity: 3, life: 1, size: 0.22 });
    h.right.length = 0;
  });

  return (
    <group ref={root} name="sum gates" visible={false}>
      <mesh geometry={frames} material={propMaterial} castShadow receiveShadow />
      <instancedMesh ref={posts} args={[post, propMaterial, ROWS.length * POSTS_A_ROW]} frustumCulled={false} castShadow />
      {ROWS.map((place, row) => (
        <group key={row} position={[place.x, place.y, place.z]} rotation={[0, place.yaw, 0]}>
          {GATE_OFFSETS.map((_, gate) => (
            <mesh
              key={gate}
              ref={(board) => {
                boards.current[row * GATES + gate] = board;
              }}
              position={[gateMiddle(gate), GATE_BOARD.middle, 0]}
              material={propMaterial}
              castShadow
            />
          ))}
          <sprite
            ref={(sprite) => {
              halos.current[row] = sprite;
            }}
            material={halo}
            visible={false}
            renderOrder={2}
          />
        </group>
      ))}
    </group>
  );
}
