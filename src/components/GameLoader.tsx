"use client";

import dynamic from "next/dynamic";
import { LoadingScreen } from "./LoadingScreen";

// The game needs WebGL and the browser's storage, so it only ever runs in the browser.
const GameRoot = dynamic(() => import("./GameRoot"), { ssr: false, loading: () => <LoadingScreen /> });

export function GameLoader() {
  return <GameRoot />;
}
