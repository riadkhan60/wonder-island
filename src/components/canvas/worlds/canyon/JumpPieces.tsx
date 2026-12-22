"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { CANYON_JUMP } from "@/game/logic/canyonDriving";
import { lineLook, padLabel, padLook } from "@/game/logic/longJump";
import { gameEvents } from "@/game/state/events";
import { runtime } from "@/game/state/runtime";
import { spawnBurst } from "../../effects/particleBus";
import { propMaterial } from "../../lib/materials";
import { GOLD, SAND, gameOn, haloPulse, newHaloMaterial } from "./inPlay";
import { GAME_PIECES } from "./palette";
import { PAD_BOARD, padBoardSpot } from "./pieces";
import { boardKit, lineMarkSpot, pieceLook } from "./playKit";

const PADS = CANYON_JUMP.pads.map((_, pad) => padBoardSpot(pad));
const MARKS = CANYON_JUMP.lines.map((_, line) => lineMarkSpot(line));

/** How big the halo round the board of the pad to land on is, across and up. */
const HALO_SIZE = [PAD_BOARD.width * 2.2, PAD_BOARD.height * 2.6] as const;

/** The mark over a start line lit up to help: gold, pulsing gently; and over one already tried: a soft grey. */
const MARK = { gold: GAME_PIECES.litBoard, grey: GAME_PIECES.triedInk, bright: 0.9, dim: 0.55, pulse: 3 } as const;

/** Where the middle of a pad's board is, in the world. */
function boardMiddle(pad: number): { x: number; y: number; z: number } {
  const spot = PADS[pad];
  return { x: spot.x, y: spot.y + PAD_BOARD.middle, z: spot.z };
}

/**
 * The Long Jump's pieces while it is on: a board behind every landing pad
 * with the number it stands for in this round (lit up in gold, with a halo,
 * once the pad to land on is shown), and a mark over each start line, in
 * gold over the one lit up to help and in grey over those already tried. A
 * landing throws up a puff of sand, and landing on the pad asked for bursts
 * into gold sparkles over its board.
 */
export function JumpPieces() {
  const kit = useMemo(() => boardKit(), []);
  const mark = useMemo(() => new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), []);
  const looks = useMemo(() => {
    const gold = new THREE.MeshBasicMaterial({ color: MARK.gold, transparent: true, opacity: MARK.bright, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    gold.name = "jump-line-lit";
    const grey = new THREE.MeshBasicMaterial({ color: MARK.grey, transparent: true, opacity: MARK.dim, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    grey.name = "jump-line-tried";
    return { gold, grey };
  }, []);
  const halo = useMemo(() => newHaloMaterial(), []);
  useEffect(
    () => () => {
      kit.dispose();
      mark.dispose();
      looks.gold.dispose();
      looks.grey.dispose();
      halo.dispose();
    },
    [kit, mark, looks, halo],
  );

  const root = useRef<THREE.Group>(null);
  const boards = useRef<(THREE.Mesh | null)[]>([]);
  const marks = useRef<(THREE.Mesh | null)[]>([]);
  const glow = useRef<THREE.Sprite>(null);
  const held = useRef({
    on: false,
    /** Landings and pads landed on right, to show on the next frame. */
    landed: false,
    right: [] as number[],
  });

  useEffect(
    () =>
      gameEvents.on("activity-event", (activity) => {
        if (activity.game !== "jumps") return;
        const { event } = activity;
        if (event.type === "land") held.current.landed = true;
        if (event.type === "right") held.current.right.push(event.pad);
      }),
    [],
  );

  useFrame(() => {
    const h = held.current;
    const game = gameOn("jumps");
    if (root.current) root.current.visible = game !== null;
    if (!game) {
      if (h.on) {
        h.on = false;
        kit.dispose();
        h.landed = false;
        h.right.length = 0;
      }
      return;
    }
    h.on = true;
    const now = runtime.time;

    // --- The boards behind the pads: the numbers of this round, the pad to land on lit up once it is shown. ---
    let target = -1;
    PADS.forEach((_, pad) => {
      const look = padLook(game, pad);
      if (look === "target") target = pad;
      const board = boards.current[pad];
      if (board) board.geometry = kit.pad(String(padLabel(game.round, pad)), pad, pieceLook(look));
    });
    const { bright, size } = haloPulse(now);
    if (glow.current) {
      glow.current.visible = target >= 0;
      glow.current.material.opacity = bright;
      if (target >= 0) {
        const middle = boardMiddle(target);
        glow.current.position.set(middle.x, middle.y, middle.z);
        glow.current.scale.set(HALO_SIZE[0] * size, HALO_SIZE[1] * size, 1);
      }
    }

    // --- The marks over the start lines. ---
    const pulse = MARK.bright * (0.75 + 0.25 * Math.sin(now * MARK.pulse));
    MARKS.forEach((_, line) => {
      const mesh = marks.current[line];
      if (!mesh) return;
      const look = lineLook(game, line);
      mesh.visible = look !== "plain";
      mesh.material = look === "glow" ? looks.gold : looks.grey;
      // The gold mark pulses gently; the grey ones stay still.
      if (look === "glow") (mesh.material as THREE.MeshBasicMaterial).opacity = pulse;
    });

    // --- A puff of sand where the kart comes down, and gold sparkles over the pad landed on right. ---
    if (h.landed) {
      const { kart } = game;
      spawnBurst({ x: kart.x, y: kart.y + 0.25, z: kart.z, count: 16, colors: SAND, speed: 2.2, lift: 0.7, gravity: 4, life: 0.8, size: 0.28 });
      h.landed = false;
    }
    for (const pad of h.right) spawnBurst({ ...boardMiddle(pad), count: 20, colors: GOLD, speed: 2.6, lift: 1.2, gravity: 3, life: 1, size: 0.22 });
    h.right.length = 0;
  });

  return (
    <group ref={root} name="long jump" visible={false}>
      {PADS.map((spot, pad) => (
        <mesh
          key={pad}
          ref={(board) => {
            boards.current[pad] = board;
          }}
          position={[spot.x, spot.y, spot.z]}
          rotation={[0, spot.yaw, 0]}
          material={propMaterial}
          castShadow
        />
      ))}
      {MARKS.map((spot, line) => (
        <mesh
          key={line}
          ref={(mesh) => {
            marks.current[line] = mesh;
          }}
          geometry={mark}
          material={looks.grey}
          position={[spot.x, spot.y, spot.z]}
          scale={[spot.width, 1, spot.length]}
          visible={false}
          renderOrder={1}
        />
      ))}
      <sprite ref={glow} material={halo} visible={false} renderOrder={2} />
    </group>
  );
}
