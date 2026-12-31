/**
 * The size of the window, for a camera that has to keep clear of cards and
 * buttons. Those are measured in letters, and the letters grow with a big
 * window, or are bigger for somebody who has set them so (see `theme.css`). A
 * card covers as much of the picture there as it does in a smaller window with
 * the usual letters: and that smaller window is what this tells.
 */
export interface WindowSize {
  width: number;
  height: number;
}

/** The usual letters, in pixels. */
const USUAL = 16;
/** The smallest window that the games are laid out for: no bigger one is taken for one that is smaller still. */
const LEAST: WindowSize = { width: 320, height: 480 };

const lettersOfThePage = () => (typeof document === "undefined" ? USUAL : parseFloat(getComputedStyle(document.documentElement).fontSize) || USUAL);

let last: { of: WindowSize; is: WindowSize } | null = null;

/** The window, in pixels of a window with the usual letters. It is asked for in every frame, but the page only when the window has another size. */
export function inUsualLetters({ width, height }: WindowSize, letters?: number): WindowSize {
  if (letters === undefined && last?.of.width === width && last.of.height === height) return last.is;
  const grown = Math.max(1, Math.min((letters ?? lettersOfThePage()) / USUAL, width / LEAST.width, height / LEAST.height));
  const is = { width: width / grown, height: height / grown };
  if (letters === undefined) last = { of: { width, height }, is };
  return is;
}
