"use client";

import { Canvas } from "@react-three/fiber";
import { useEffect } from "react";
import * as THREE from "three";
import { CAMERA } from "@/game/config/player";
import { installDebugBridge } from "@/game/debug/debugBridge";
import { bindKeyboard } from "@/game/input/input";
import { bindTapAssist } from "@/game/input/tapAssist";
import { mayPause, useGameStore } from "@/game/state/gameStore";
import { GameErrorBoundary } from "./GameErrorBoundary";
import { Scene } from "./canvas/Scene";
import { useQuality } from "./canvas/lib/useQuality";
import { pressInField } from "./ui/chapter/fieldKeys";
import { GameUI } from "./ui/GameUI";

/** The game itself: a full-screen 3D canvas with the interface layered on top. */
export default function GameRoot() {
  const quality = useQuality();
  const resting = useGameStore((state) => state.phase === "paused" || state.panel === "storybook");

  useEffect(() => installDebugBridge(), []);

  // Buttons keep working under one thumb while the other holds the joystick.
  useEffect(() => bindTapAssist(), []);

  useEffect(
    () =>
      bindKeyboard({
        onInteract: () => useGameStore.getState().interact(),
        onPause: () => {
          // The keyboard only ever pauses. The pause card closes itself with Escape, Back or a tap outside.
          const game = useGameStore.getState();
          if (!mayPause(game)) return false;
          game.pause();
          return true;
        },
        onSpare: pressInField,
      }),
    [],
  );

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
          // Nothing moves while paused, and behind the storybook nothing is seen: stop drawing and save the battery.
          frameloop={resting ? "demand" : "always"}
        >
          <Scene />
        </Canvas>
        <GameUI />
      </GameErrorBoundary>
    </div>
  );
}
