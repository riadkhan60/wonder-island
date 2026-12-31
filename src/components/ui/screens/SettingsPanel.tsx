"use client";

import { useId, useSyncExternalStore } from "react";
import { audio } from "@/game/audio/audio";
import type { QualitySetting } from "@/game/config/quality";
import { gameEvents } from "@/game/state/events";
import { useGameStore } from "@/game/state/gameStore";
import { useSettingsStore } from "@/game/state/settingsStore";
import { useQuality } from "../../canvas/lib/useQuality";
import { useCanSpeak } from "../hooks/useCanSpeak";
import { useFullscreen } from "../hooks/useFullscreen";
import { Button } from "../kit/Button";
import { Segmented, Slider, Switch } from "../kit/Fields";
import { Icon } from "../kit/Icon";
import { Modal, ModalCard } from "../kit/Modal";
import { NewLook } from "./NewLook";

const QUALITY_OPTIONS: readonly { value: QualitySetting; label: string }[] = [
  { value: "auto", label: "Auto" },
  { value: "low", label: "Low" },
  { value: "medium", label: "Medium" },
  { value: "high", label: "High" },
];

const TIER_NAMES = { low: "Low", medium: "Medium", high: "High" } as const;

/** Sound, read-aloud voice and picture quality. Every change applies at once and is remembered. */
export function SettingsPanel() {
  const settings = useSettingsStore();
  const closePanel = useGameStore((state) => state.closePanel);
  const quality = useQuality();
  const fullscreen = useFullscreen();
  const canSpeak = useCanSpeak();
  // False where this page cannot play the game's sounds: the switches then do not pretend otherwise.
  const canPlay = useSyncExternalStore(
    audio.subscribe,
    () => audio.available,
    () => true,
  );
  const id = useId();
  const noSoundHint = canPlay ? undefined : `${id}-sound-hint`;

  return (
    <Modal titleId={`${id}-title`} wide onClose={closePanel}>
      <ModalCard titleId={`${id}-title`} title="Settings" icon="gear" tone="sky">
        <div className="sheet__body settings">
          <div className="setting setting--volume">
            <label htmlFor={`${id}-music`} className="setting__name">
              <span className="setting__icon setting__icon--lilac">
                <Icon name="music" />
              </span>
              <span className="setting__label">Music</span>
            </label>
            <Switch
              checked={settings.musicOn && canPlay}
              disabled={!canPlay}
              id={`${id}-music`}
              describedBy={noSoundHint}
              onChange={(musicOn) => settings.update({ musicOn })}
            />
            <Slider
              label="Music volume"
              value={settings.music}
              disabled={!settings.musicOn || !canPlay}
              onChange={(music) => settings.update({ music })}
            />
          </div>

          <div className="setting setting--volume">
            <label htmlFor={`${id}-sound`} className="setting__name">
              <span className="setting__icon setting__icon--sun">
                <Icon name="sound" />
              </span>
              <span className="setting__label">Sounds</span>
            </label>
            <Switch
              checked={settings.soundOn && canPlay}
              disabled={!canPlay}
              id={`${id}-sound`}
              describedBy={noSoundHint}
              onChange={(soundOn) => settings.update({ soundOn })}
            />
            <Slider
              label="Sound volume"
              value={settings.sound}
              disabled={!settings.soundOn || !canPlay}
              onChange={(sound) => settings.update({ sound })}
              onCommit={() => audio.play("star")}
            />
            {!canPlay && (
              <p id={noSoundHint} className="setting__hint">
                Music and sounds cannot be played on this page, so the game plays without them.
              </p>
            )}
          </div>

          <div className="setting">
            <label htmlFor={`${id}-voice`} className="setting__name">
              <span className="setting__icon setting__icon--teal">
                <Icon name="talk" />
              </span>
              <span className="setting__label">Read aloud</span>
            </label>
            <Switch
              checked={settings.voice && canSpeak}
              disabled={!canSpeak}
              id={`${id}-voice`}
              describedBy={`${id}-voice-hint`}
              onChange={(on) => {
                settings.update({ voice: on });
                if (on) gameEvents.emit("say", { text: "Hello! I will read the words out loud." });
              }}
            />
            <p id={`${id}-voice-hint`} className="setting__hint">
              {canSpeak
                ? "Friends say their words out loud, using the voice built into this device."
                : "This device has no built-in voice, so the words are shown but not spoken."}
            </p>
          </div>

          <div className="setting setting--choice">
            <span className="setting__name">
              <span className="setting__icon setting__icon--leaf">
                <Icon name="picture" />
              </span>
              <span className="setting__label">Picture quality</span>
            </span>
            <Segmented
              className="setting__wide"
              legend="Picture quality"
              value={settings.quality}
              options={QUALITY_OPTIONS}
              onChange={(value) => settings.update({ quality: value })}
            />
            <p className="setting__hint">
              {settings.quality === "auto"
                ? `Auto picks what runs smoothly here. Right now: ${TIER_NAMES[quality.tier]}.`
                : "Choose Low if the game feels slow on this device."}
            </p>
          </div>

          <NewLook />

          {fullscreen.supported && (
            <div className="setting">
              <label htmlFor={`${id}-full`} className="setting__name">
                <span className="setting__icon setting__icon--coral">
                  <Icon name="expand" />
                </span>
                <span className="setting__label">Full screen</span>
              </label>
              <Switch checked={fullscreen.active} id={`${id}-full`} onChange={fullscreen.toggle} />
            </div>
          )}
        </div>

        <form method="dialog" className="sheet__actions">
          <Button type="submit" value="done" tone="leaf" size="lg" data-autofocus>
            <Icon name="check" />
            Done
          </Button>
        </form>
      </ModalCard>
    </Modal>
  );
}
