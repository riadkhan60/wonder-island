/**
 * A phone may take the graphics away from a page: when it runs short of room,
 * or while another app is in front. Mostly it gives them back a moment later
 * and the picture comes back by itself. This tells of the times when it does
 * not, and nothing but an empty screen would be left.
 */

/** How long the picture may be gone before anybody is told, in milliseconds. */
export const GONE_FOR = 2500;

/** What is watched: the canvas the picture is drawn on. */
type Canvas = Pick<EventTarget, "addEventListener" | "removeEventListener">;

/** Calls `tell` with true once the picture has been gone for a while, and with false when it is back. Returns what ends the watch. */
export function watchPicture(canvas: Canvas, tell: (gone: boolean) => void): () => void {
  let waiting: ReturnType<typeof setTimeout> | undefined;
  const lost = () => {
    clearTimeout(waiting);
    waiting = setTimeout(() => tell(true), GONE_FOR);
  };
  const back = () => {
    clearTimeout(waiting);
    tell(false);
  };
  canvas.addEventListener("webglcontextlost", lost);
  canvas.addEventListener("webglcontextrestored", back);
  return () => {
    clearTimeout(waiting);
    canvas.removeEventListener("webglcontextlost", lost);
    canvas.removeEventListener("webglcontextrestored", back);
  };
}
