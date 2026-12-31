"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useTouchMode } from "@/components/ui/hooks/useTouchMode";
import { golfFree } from "@/game/logic/lanternGolf";
import { coasterFree } from "@/game/logic/coasterHills";
import { hoopsFree } from "@/game/logic/hoopToss";
import { wheelFree } from "@/game/logic/bigWheel";
import { stageFree } from "@/game/logic/stageTiles";
import { useGameStore } from "@/game/state/gameStore";
import { runtime } from "@/game/state/runtime";
import { merge } from "../../lib/geometry";
import { propMaterial } from "../../lib/materials";
import { nearPartsShaded } from "../../lib/nearShade";
import { inUsualLetters } from "../../lib/usualLetters";
import { floorPress, golfPress, hillPress, hoopPress, wheelPress } from "../boards";
import { frameStep, newHaloMaterial } from "../canyon/inPlay";
import { fairView } from "./fairView";
import { glowMaterial } from "./glow";
import { pieceOf } from "./pieces";
import { BOARDS, fairThings, isFairGame, restingThings, type Drawing, type FairGame, type FairGameId } from "./play";
import { screenOf } from "./rooms";
import { PiecesDrawn } from "./shelf";
import { cabinAt } from "./turning";

const lessMotion = typeof window !== "undefined" && typeof window.matchMedia === "function" ? window.matchMedia("(prefers-reduced-motion: reduce)") : null;

/** The fair's standing game that is on just now. */
function gameNow(): FairGame | null {
  const game = useGameStore.getState().activity?.game;
  return game && isFairGame(game) ? game : null;
}

/** The cabins hang where the wheel is drawn, which settles with one of them at its platform as the game begins. */
const pinOf: Drawing["pinOf"] = (cabin) => cabinAt(fairView.wheel.cabinOf(cabin), fairView.wheel.turned);

const PRESS = { coasting: hillPress, putting: golfPress, tossing: hoopPress, wheeling: wheelPress, tiling: floorPress } as const;

/** Whether there is something to touch: the mouse shows a hand then. */
function waiting(game: FairGame): boolean {
  switch (game.id) {
    case "coasting":
      return coasterFree(game.state) && game.state.round < 3;
    case "putting":
      return golfFree(game.state);
    case "tossing":
      return hoopsFree(game.state);
    case "wheeling":
      return wheelFree(game.state) && game.state.ask.kind === "tell";
    case "tiling":
      return stageFree(game.state) && game.state.step === "lay";
  }
}

function Pieces({ id }: { id: FairGameId }) {
  const touch = useTouchMode();
  const holder = useRef<THREE.Group>(null);
  const drawn = useRef<PiecesDrawn | null>(null);
  useEffect(() => {
    const pieces = new PiecesDrawn(newHaloMaterial());
    drawn.current = pieces;
    holder.current?.add(pieces.group);
    return () => {
      drawn.current = null;
      pieces.dispose();
      document.body.style.cursor = "";
    };
  }, []);

  useFrame(({ camera, size }, rawDelta) => {
    const game = gameNow();
    const { width, height } = inUsualLetters(size);
    if (game?.id === id) drawn.current?.show(fairThings(game, { keys: !touch, screen: screenOf(width, height), pinOf }), frameStep(rawDelta), runtime.time, camera.position, lessMotion?.matches);
  });

  const board = BOARDS[id];
  return (
    <group ref={holder}>
      <mesh
        name="where a finger lands"
        position={[board.x, board.y, board.z]}
        rotation={[board.lying ? -Math.PI / 2 : 0, 0, 0]}
        visible={false}
        {...PRESS[id]}
        onPointerMove={() => {
          const game = gameNow();
          document.body.style.cursor = game && waiting(game) ? "pointer" : "";
        }}
        onPointerOut={() => {
          document.body.style.cursor = "";
        }}
      >
        <planeGeometry args={[board.wide, board.high]} />
      </mesh>
    </group>
  );
}

/** Everything the fair's standing games are played with. It is there only while one of them is on, and costs nothing otherwise. */
export function GamePieces() {
  const id = useGameStore((s) => (s.activity && isFairGame(s.activity.game) ? s.activity.game.id : null));
  return id && <Pieces key={id} id={id} />;
}

/** Lays a colour over the paint of something that is drawn once, as it would be over a copy of many. */
function tinted(geometry: THREE.BufferGeometry, colour = "#ffffff"): THREE.BufferGeometry {
  const { color } = geometry.attributes;
  const tint = new THREE.Color(colour);
  for (let i = 0; i < color.count; i++) color.setXYZ(i, color.getX(i) * tint.r, color.getY(i) * tint.g, color.getZ(i) * tint.b);
  return geometry;
}

/** What stands on the little coaster and on the golf green while nobody plays there, in one piece for what the sun lights and one for what glows. */
export function RestingPieces() {
  const shapes = useMemo(() => {
    const [solid, glow]: [THREE.BufferGeometry[], THREE.BufferGeometry[]] = [[], []];
    for (const thing of [...restingThings("coasting"), ...restingThings("putting")]) {
      const matrix = new THREE.Matrix4().compose(new THREE.Vector3(thing.x, thing.y, thing.z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), thing.yaw ?? 0), new THREE.Vector3().setScalar(thing.size ?? 1));
      const piece = pieceOf(thing.kind);
      if (piece.solid) solid.push(piece.solid.applyMatrix4(matrix));
      if (piece.glow) glow.push(tinted(piece.glow, thing.colour).applyMatrix4(matrix));
    }
    return { solid: merge(solid), glow: merge(glow) };
  }, []);
  useEffect(
    () => () => {
      shapes.solid.dispose();
      shapes.glow.dispose();
    },
    [shapes],
  );
  const group = useRef<THREE.Group>(null);
  useFrame(() => {
    const id = gameNow()?.id;
    if (group.current) group.current.visible = id !== "coasting" && id !== "putting";
  });
  return (
    <group ref={group}>
      <mesh name="the coaster and the green at rest" ref={nearPartsShaded} geometry={shapes.solid} material={propMaterial} castShadow receiveShadow />
      <mesh name="their lights" geometry={shapes.glow} material={glowMaterial} />
    </group>
  );
}
