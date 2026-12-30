"use client";

import { useState } from "react";
import { celebrationUp, useGameStore } from "@/game/state/gameStore";
import type { Destination } from "@/game/chapter/chapter";
import { getWorld } from "@/game/world/worlds";
import { BalloonSticker, CloudSticker, StarSticker } from "./art/Stickers";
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

/** What the veil shows: the island waking up, or the balloon on its way somewhere. */
type VeilPicture = "island" | Destination;

/** In the last chapter Milo flies through a cloud, up to the sea, down to the party and over to the wide field. */
const THROUGH_A_CLOUD = {
  sea: { title: "Up through the clouds!", text: "Flying out over the wide sea…" },
  party: { title: "Down through the clouds!", text: "Everybody is flying to the party…" },
  field: { title: "Over to the big field!", text: "Everybody is coming to play…" },
} as const;

/**
 * Covers the canvas while a world is being built: when the game starts, and
 * during a balloon ride. Then it fades away.
 */
function Veil({ show, flight }: { show: boolean; flight: Destination | null }) {
  const wanted: VeilPicture = flight ?? "island";
  // While the veil fades away it keeps the picture it had.
  const [picture, setPicture] = useState<VeilPicture>(wanted);
  if (show && picture !== wanted) setPicture(wanted);

  return (
    <div className="veil" data-hidden={show ? undefined : ""} role="status" aria-hidden={!show}>
      {picture === "island" ? (
        <>
          <StarSticker className="veil__star" />
          <p className="veil__title">Wonder Island</p>
          <p className="veil__text">Waking up the island…</p>
        </>
      ) : picture === "sea" || picture === "party" || picture === "field" ? (
        <>
          <CloudSticker className="veil__star veil__star--balloon" />
          <p className="veil__title">{THROUGH_A_CLOUD[picture].title}</p>
          <p className="veil__text">{THROUGH_A_CLOUD[picture].text}</p>
        </>
      ) : (
        <>
          <BalloonSticker className="veil__star veil__star--balloon" />
          <p className="veil__title">Up, up and away!</p>
          <p className="veil__text">Flying to {getWorld(picture).name}…</p>
        </>
      )}
    </div>
  );
}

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
  const worldReady = useGameStore((state) => state.worldReady);
  const flight = useGameStore((state) => state.flight);
  const inDialog = useGameStore((state) => state.dialog !== null);
  const inMinigame = useGameStore((state) => state.minigame !== null);
  const inActivity = useGameStore((state) => state.activity !== null);
  const chapter = useGameStore((state) => state.chapter?.stage ?? null);
  // A card found during a mountain game waits until the round is over.
  const celebration = useGameStore((state) => (celebrationUp(state) ? state.celebrations[0] : null));

  // Nothing is offered under the veil: there is no world to act on yet.
  const veiled = !worldReady || flight !== null;
  const inGame = phase !== "menu" && !veiled;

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
      {phase === "playing" && panel === null && !veiled && celebration && (
        <CelebrationCard key={celebration.id} celebration={celebration} />
      )}

      <Veil show={veiled} flight={flight} />
    </div>
  );
}
