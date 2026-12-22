/**
 * Entry point of the build that needs no Next.js and no server (see
 * scripts/build-standalone.tsx). The page already shows the loading screen as
 * plain HTML; this swaps the game in.
 */
import { createRoot } from "react-dom/client";
import sounds from "embedded-sounds";
import GameRoot from "./components/GameRoot";
import { audio } from "./game/audio/audio";

// This build carries its sounds inside the script: a page opened straight from a disk, or shown
// in a frame without an origin, may not read files, not even its own.
audio.embed(sounds);

const mount = document.getElementById("game");
if (mount) createRoot(mount).render(<GameRoot />);
