import { WakingUp } from "./ui/VeilParts";

/** Shown while the game code downloads. Plain HTML and CSS, so it appears instantly. */
export function LoadingScreen() {
  return (
    <div className="veil" role="status">
      <WakingUp done="page" />
    </div>
  );
}
