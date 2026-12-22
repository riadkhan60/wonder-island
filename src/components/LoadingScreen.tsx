import { StarSticker } from "./ui/art/Stickers";

/** Shown while the game code downloads. Plain HTML and CSS, so it appears instantly. */
export function LoadingScreen() {
  return (
    <div className="veil" role="status">
      <StarSticker className="veil__star" />
      <p className="veil__title">Wonder Island</p>
      <p className="veil__text">Waking up the island…</p>
    </div>
  );
}
