import { Logo } from "./kit/Logo";

/** A few soft clouds that drift past, each at its own height and pace. */
export function VeilClouds() {
  return (
    <span className="veil__sky" aria-hidden="true">
      {[1, 2, 3, 4].map((one) => (
        <svg key={one} className="veil__cloud" viewBox="0 -14 120 70" focusable="false">
          <path d="M24 54a20 20 0 0 1-1.5-39.9A27 27 0 0 1 72 12a19 19 0 0 1 24 13.5A14.5 14.5 0 0 1 97 54Z" />
        </svg>
      ))}
    </span>
  );
}

/** What stands on the veil while the game is loaded, and until the first island can be seen. */
export function WakingUp() {
  return (
    <>
      <VeilClouds />
      <Logo />
      <p className="veil__text">Waking up the island…</p>
    </>
  );
}
