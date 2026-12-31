"use client";

import { Canvas, useThree } from "@react-three/fiber";
import { useEffect, useState } from "react";
import * as THREE from "three";
import { CAMERA } from "@/game/config/player";
import { installDebugBridge } from "@/game/debug/debugBridge";
import { guardBack } from "@/game/input/backButton";
import { bindKeyboard } from "@/game/input/input";
import { bindTapAssist } from "@/game/input/tapAssist";
import { watchPicture } from "@/game/logic/pictureWatch";
import { isWorldResting, mayPause, useGameStore } from "@/game/state/gameStore";
import { followOtherTabs } from "@/game/state/otherTabs";
import { GameErrorBoundary } from "./GameErrorBoundary";
import { Scene } from "./canvas/Scene";
import { useQuality } from "./canvas/lib/useQuality";
import { pressInField } from "./ui/chapter/fieldKeys";
import { GameUI } from "./ui/GameUI";
import { pressOnMat } from "./ui/play/matPress";
import { PictureGone } from "./ui/screens/PictureGone";

/** Inside the canvas: tells when the picture has gone and stays away, and when it is back after all. */
function PictureWatch({ tell }: { tell: (gone: boolean) => void }) {
  const canvas = useThree((state) => state.gl.domElement);
  useEffect(() => watchPicture(canvas, tell), [canvas, tell]);
  return null;
}

/** Pauses the game where that is possible just now, and says whether it was. */
function pauseGame(): boolean {
  const game = useGameStore.getState();
  if (!mayPause(game)) return false;
  game.pause();
  return true;
}

/** The game itself: a full-screen 3D canvas with the interface layered on top. */
export default function GameRoot() {
  const quality = useQuality();
  const resting = useGameStore(isWorldResting);
  const [pictureGone, setPictureGone] = useState(false);

  useEffect(() => installDebugBridge(), []);

  // Buttons keep working under one thumb while the other holds the joystick.
  useEffect(() => bindTapAssist(), []);

  useEffect(
    () =>
      bindKeyboard({
        onInteract: () => useGameStore.getState().interact(),
        // The keyboard only ever pauses. The pause card closes itself with Escape, Back or a tap outside.
        onPause: pauseGame,
        onSpare: pressInField,
        onMat: pressOnMat,
      }),
    [],
  );

  useEffect(() => {
    const game = useGameStore.getState;
    return guardBack({ phase: () => game().phase, pause: pauseGame, hasPage: () => game().panel !== null, closePage: () => game().closePanel(), follow: useGameStore.subscribe });
  }, []);

  // The same save may be open in another tab.
  useEffect(() => followOtherTabs(), []);

  return (
    <div className="game-root">
      <GameErrorBoundary>
        <Canvas
          className="game-canvas"
          shadows="percentage"
          dpr={[1, quality.maxDpr]}
          gl={{
            antialias: true,
            alpha: false,
            stencil: false,
            powerPreference: "high-performance",
            toneMapping: THREE.NeutralToneMapping,
          }}
          camera={{ fov: CAMERA.fov, near: 0.3, far: 900, position: [22, 15, 46] }}
          frameloop={resting ? "demand" : "always"}
        >
          <Scene />
          <PictureWatch tell={setPictureGone} />
        </Canvas>
        <GameUI />
        {pictureGone && <PictureGone />}
      </GameErrorBoundary>
    </div>
  );
}
