import { useGameStore } from "@/game/state/gameStore";
import { useSettingsStore } from "@/game/state/settingsStore";
import { useCanSpeak } from "../hooks/useCanSpeak";
import { Icon } from "../kit/Icon";
import { leverHandlers } from "./LeverPad";

/**
 * The friend says once more what they asked for: the whole card is the
 * button, with a small speaker at its corner, so that it takes no room and is
 * easy to hit. E does the same. Only where there is a voice to be heard.
 */
export function SayAgain() {
  const interact = useGameStore((state) => state.interact);
  const voiceOn = useSettingsStore((state) => state.voice);
  const canSpeak = useCanSpeak();
  if (!voiceOn || !canSpeak) return null;
  return (
    <button type="button" className="say-again" aria-label="Say it again" {...leverHandlers({ press: "go", ready: true }, () => interact())}>
      <Icon name="sound" />
    </button>
  );
}
