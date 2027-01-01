import { useGameStore } from "@/game/state/gameStore";
import { inBackground } from "../lib/background";

/**
 * `inBackground` for what the new look gets ready: it only begins once there
 * is an island to stand on. Until then whatever the device can do goes into
 * that, so that nobody waits for the title or for the next island a moment
 * longer than they would without the new look.
 */
export function afterArrival(...work: Parameters<typeof inBackground>): () => void {
  if (useGameStore.getState().worldReady) return inBackground(...work);
  let stop = useGameStore.subscribe(({ worldReady }) => {
    if (!worldReady) return;
    stop();
    stop = inBackground(...work);
  });
  return () => stop();
}
