"use client";

import { celebrationUp, isVeiled, useGameStore } from "@/game/state/gameStore";
import { FieldOverlay } from "./chapter/FieldOverlay";
import { PartyOverlay } from "./chapter/PartyOverlay";
import { SeaOverlay } from "./chapter/SeaOverlay";
import { useBalloonFlight } from "./hooks/useBalloonFlight";
import { useGameAudio } from "./hooks/useGameAudio";
import { useInputHygiene } from "./hooks/useInputHygiene";
import { ActivityOverlay } from "./play/ActivityOverlay";
import { DialogBubble } from "./play/DialogBubble";
import { Hud } from "./play/Hud";
import { MinigameOverlay } from "./play/MinigameOverlay";
import { PlayControls } from "./play/PlayControls";
import { Tip } from "./play/Tip";
import { Announcer, Toasts } from "./play/Toasts";
import { TunePlate } from "./play/TunePlate";
import { ShutterCard } from "./play/ShutterCard";
import { CelebrationCard } from "./screens/CelebrationCard";
import { ConfirmReset, GrownUpsPanel } from "./screens/GrownUpsPanel";
import { MainMenu } from "./screens/MainMenu";
import { PauseMenu } from "./screens/PauseMenu";
import { SettingsPanel } from "./screens/SettingsPanel";
import { StickerBook } from "./screens/StickerBook";
import { WorldPicker } from "./screens/WorldPicker";
import { StorybookPanel } from "./storybook/StorybookPanel";
import { Veil } from "./Veil";

/**
 * Everything that is not 3D: menus, the bar at the top, speech bubbles, touch
 * controls and cards. It only reads game state and calls its actions.
 */
export function GameUI() {
  useGameAudio();
  useInputHygiene();
  useBalloonFlight();

  const phase = useGameStore((state) => state.phase);
  const panel = useGameStore((state) => state.panel);
  const veiled = useGameStore(isVeiled);
  const flight = useGameStore((state) => state.flight);
  const inDialog = useGameStore((state) => state.dialog !== null);
  const inMinigame = useGameStore((state) => state.minigame !== null);
  const inActivity = useGameStore((state) => state.activity !== null);
  const chapter = useGameStore((state) => state.chapter?.stage ?? null);
  // A card found during a mountain game waits until the round is over.
  const celebration = useGameStore((state) => (celebrationUp(state) ? state.celebrations[0] : null));

  // Nothing is offered under the veil: there is no world to act on yet. Nor on a flight: there is nothing to do but look.
  const inGame = phase !== "menu" && !veiled && flight === null;

  return (
    <div className="ui">
      <Announcer />

      {phase === "menu" && !veiled && <MainMenu />}

      {inGame && <Hud />}
      {inGame && (inMinigame ? <MinigameOverlay /> : inDialog ? <DialogBubble /> : <PlayControls />)}
      {/* A mountain game's words and buttons. Among the lambs, the stick and jump stay too. */}
      {inGame && inActivity && <ActivityOverlay />}
      {inGame && chapter === "sea" && <SeaOverlay />}
      {inGame && chapter === "party" && <PartyOverlay />}
      {inGame && chapter === "field" && <FieldOverlay />}
      {inGame && !inMinigame && !inDialog && <TunePlate />}
      {inGame && !inMinigame && !inDialog && <ShutterCard />}
      {inGame && <Toasts />}
      {inGame && phase === "playing" && !inMinigame && !inDialog && !inActivity && <Tip />}

      {phase === "paused" && panel === null && <PauseMenu />}
      {panel === "settings" && <SettingsPanel />}
      {panel === "goals" && <StickerBook />}
      {panel === "storybook" && <StorybookPanel />}
      {/* The question is asked over the page, which is just as it was when it has been answered. */}
      {(panel === "grownups" || panel === "confirm-reset") && <GrownUpsPanel />}
      {panel === "confirm-reset" && <ConfirmReset />}
      {panel === "worlds" && <WorldPicker />}
      {phase === "playing" && panel === null && !veiled && flight === null && celebration && (
        <CelebrationCard key={celebration.id} celebration={celebration} />
      )}

      <Veil show={veiled} flight={flight} />
    </div>
  );
}
