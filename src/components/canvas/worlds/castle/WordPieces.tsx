"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import type * as THREE from "three";
import { useGameStore } from "@/game/state/gameStore";
import { useProgressStore } from "@/game/state/progressStore";
import { runtime } from "@/game/state/runtime";
import { useTouchMode } from "../../../ui/hooks/useTouchMode";
import { propMaterial, signMaterial } from "../../lib/materials";
import { boardPress } from "../boards";
import { frameStep } from "../canyon/inPlay";
import { TAP_BOARDS, isWordGame, lineShown, tappedPlace, wordThings, type Thing, type WordGame } from "./castleKit";
import { flagThings } from "./flags";
import { castOnly, showAll } from "./shade";
import { buildStage, stageOf, type Stage } from "./stages";
import { windowThings } from "./windows";
import { WordField } from "./wordField";

/** Children who ask their device for less motion get an arrow that holds still. */
const lessMotion = typeof window !== "undefined" && "matchMedia" in window ? window.matchMedia("(prefers-reduced-motion: reduce)") : null;

/** A finger on the thing itself, in each of the games: on a stone, a banner, a picture or a book. */
const PRESS = {
  spelling: boardPress("spelling", (state, at) => tappedPlace({ id: "spelling", state }, at)),
  rhyming: boardPress("rhyming", (state, at) => tappedPlace({ id: "rhyming", state }, at)),
  telling: boardPress("telling", (state, at) => tappedPlace({ id: "telling", state }, at)),
  shelving: boardPress("shelving", (state, at) => tappedPlace({ id: "shelving", state }, at)),
} as const;

/** The furniture of the game that is on: the board on the far bank, Percy's line, the tapestry or the shelf. */
function Furniture({ stage }: { stage: Stage }) {
  const geometry = useMemo(() => buildStage(stage), [stage]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return <mesh name={`what ${stage} is played at`} geometry={geometry} material={propMaterial} castShadow receiveShadow onBeforeShadow={castOnly} onAfterShadow={showAll} />;
}

/** Where a finger or the mouse may land in a game: a board that is not seen, spread over everything there is to choose from. */
function TapBoard({ id }: { id: WordGame["id"] }) {
  const { x, y, z, yaw, tip, wide, high } = TAP_BOARDS[id];
  useEffect(
    () => () => {
      document.body.style.cursor = "";
    },
    [],
  );
  return (
    <mesh
      name="where the words are tapped"
      position={[x, y, z]}
      rotation={[tip, yaw, 0, "YXZ"]}
      visible={false}
      {...PRESS[id]}
      onPointerOver={() => {
        document.body.style.cursor = "pointer";
      }}
      onPointerOut={() => {
        document.body.style.cursor = "";
      }}
    >
      <planeGeometry args={[wide, high]} />
    </mesh>
  );
}

const wordGameOn = (game: ReturnType<typeof useGameStore.getState>): WordGame | null => {
  const played = game.activity?.game;
  return played && isWordGame(played) ? played : null;
};

/**
 * Everything in the castle that is there to be read: the leaves of the sleepy
 * windows, always, and whatever the word game that is on is played with, all
 * drawn in one batch with the flags of the Royal Orders; and that game's
 * furniture, which is only there with it.
 */
export function WordPieces() {
  const touch = useTouchMode();
  const line = useThree(({ size }) => lineShown(size.width, size.height));
  const id = useGameStore((s) => wordGameOn(s)?.id ?? null);
  const stage = useGameStore((s) => {
    const game = wordGameOn(s);
    return game && stageOf(game, line);
  });
  const field = useRef<WordField | null>(null);
  const holder = useRef<THREE.Group>(null);

  useEffect(() => {
    const made = new WordField(signMaterial);
    field.current = made;
    holder.current?.add(made.mesh);
    return () => {
      made.mesh.removeFromParent();
      made.dispose();
      field.current = null;
    };
  }, []);

  useFrame(({ camera }, rawDelta) => {
    const game = wordGameOn(useGameStore.getState());
    const still = lessMotion?.matches ?? false;
    const things: Thing[] = [...windowThings(useProgressStore.getState().progress.castle.jobs, camera.position), ...flagThings(useGameStore.getState().activity?.game, runtime.time, camera.position, still)];
    // Whoever chooses with the keys has to see which one is picked out; a finger goes to the thing itself.
    if (game) things.push(...wordThings(game, !touch, line));
    field.current?.draw(things, { dt: frameStep(rawDelta), time: runtime.time, facing: camera.quaternion, still });
  });

  return (
    <>
      <group name="what is read" ref={holder} />
      {stage && <Furniture stage={stage} />}
      {id && (line || id !== "telling") && <TapBoard key={id} id={id} />}
    </>
  );
}
