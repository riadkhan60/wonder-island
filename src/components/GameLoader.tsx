"use client";

import dynamic from "next/dynamic";
import { askAgain } from "./askAgain";
import { GameErrorBoundary } from "./GameErrorBoundary";
import { LoadingScreen } from "./LoadingScreen";

// The game needs WebGL and the browser's storage, so it only ever runs in the browser.
const GameRoot = dynamic(() => askAgain(() => import("./GameRoot")), { ssr: false, loading: () => <LoadingScreen /> });

/** The game, once its code is here. Where it never comes the child is told, instead of facing an empty page. */
export function GameLoader() {
  return (
    <GameErrorBoundary>
      <GameRoot />
    </GameErrorBoundary>
  );
}
