/**
 * What a flight waits for: the veil to close, the new island to be built
 * behind it, a child who would like to be there. By the page's own clock, not
 * the game's, for behind the veil the game's hardly moves.
 */
import type { Destination } from "@/game/chapter/chapter";
import { useGameStore } from "@/game/state/gameStore";

/** The veil takes half a second to close; the world underneath is swapped only after that. */
const TAKE_OFF_MS = 560;
/** Even the quickest flight lasts this long, so the screen never just flickers. */
const SHORTEST_FLIGHT_MS = 1800;
/** The new world draws its first pictures under the veil before it lifts. */
const SETTLE_MS = 400;
const LOOK_EVERY_MS = 100;
/** The press that chose where to go is none that wants to be there sooner. */
const FIRST_PRESS_MS = 300;
/** Longer than any ride takes. Then no pictures are being drawn, and nobody is to be left up there. */
const LONGEST_RIDE_MS = 6000;

/**
 * Sees Milo's flight through once the veil is to close: waits until it has,
 * swaps the world, and goes on when the new one can be seen. With `calm`
 * nothing is to be seen of the balloon there, and he stands on the island
 * already. Gives back what calls it off.
 */
export function flyTo(flight: Destination, calm: boolean): () => void {
  const started = performance.now();
  let readyAt: number | null = null;
  let watch: ReturnType<typeof setInterval> | undefined;

  const depart = setTimeout(() => {
    const game = useGameStore.getState();
    if (!game.travel(flight)) {
      // The way there closed while the balloon was rising: Milo is set down where he was.
      game.land();
      return;
    }
    if (!calm) game.bringDown();
    watch = setInterval(() => {
      const now = performance.now();
      if (!useGameStore.getState().worldReady) {
        readyAt = null;
        return;
      }
      readyAt ??= now;
      if (now - started >= SHORTEST_FLIGHT_MS && now - readyAt >= SETTLE_MS) {
        clearInterval(watch);
        useGameStore.getState().arrive();
      }
    }, LOOK_EVERY_MS);
  }, TAKE_OFF_MS);

  return () => {
    clearTimeout(depart);
    clearInterval(watch);
  };
}

/**
 * Stands by while the balloon is to be seen taking Milo along, or bringing
 * him: a press or a key on the page hurries it. With `calm` it is over at
 * once. Gives back what ends it.
 */
export function watchRide(page: Pick<EventTarget, "addEventListener" | "removeEventListener">, calm: boolean): () => void {
  const { endRide, hurryRide } = useGameStore.getState();
  if (calm) {
    endRide();
    return () => {};
  }
  const began = performance.now();
  const hurry = () => {
    if (performance.now() - began >= FIRST_PRESS_MS) hurryRide();
  };
  const over = setTimeout(endRide, LONGEST_RIDE_MS);
  for (const press of ["pointerdown", "keydown"]) page.addEventListener(press, hurry);
  return () => {
    clearTimeout(over);
    for (const press of ["pointerdown", "keydown"]) page.removeEventListener(press, hurry);
  };
}
