import { driftOn } from "./driftOn";
import { Logo } from "./kit/Logo";

/** What has to happen before anybody can play. The page is here with the first picture of all; then comes the game's code; and then the first island is built. */
const STEPS = ["page", "game", "island"] as const;
export type Step = (typeof STEPS)[number];

const STAR = "M16 3.6L19.8 11.6L28.5 12.7L22.1 18.7L23.8 27.4L16 23.1L8.2 27.4L9.9 18.7L3.5 12.7L12.2 11.6Z";

/** One star for each step: full, at work or still empty. They tell nothing that the words do not, so they are not read out. */
function Steps({ done }: { done: Step }) {
  const last = STEPS.indexOf(done);
  const says = (is: boolean) => (is ? "" : undefined);
  return (
    <span className="veil__steps" aria-hidden="true">
      {STEPS.map((step, i) => (
        <span key={step} className="veil__step" data-lit={says(i <= last)} data-next={says(i === last + 1)} data-new={says(i === last && i > 0)}>
          <svg className="veil__hollow" viewBox="0 0 32 32" focusable="false">
            <path d={STAR} />
          </svg>
          <svg className="veil__gold" viewBox="0 0 32 32" focusable="false">
            <path d={STAR} />
          </svg>
        </span>
      ))}
    </span>
  );
}

/** A few soft clouds that drift past, each at its own height and pace. */
export function VeilClouds() {
  return (
    <span className="veil__sky" aria-hidden="true" ref={driftOn}>
      {[1, 2, 3, 4].map((one) => (
        <svg key={one} className="veil__cloud" viewBox="0 -14 120 70" focusable="false">
          <path d="M24 54a20 20 0 0 1-1.5-39.9A27 27 0 0 1 72 12a19 19 0 0 1 24 13.5A14.5 14.5 0 0 1 97 54Z" />
        </svg>
      ))}
    </span>
  );
}

/** What stands on the veil while the game is loaded, and until the first island can be seen: `done` is how far it has come. */
export function WakingUp({ done }: { done: Step }) {
  return (
    <>
      <VeilClouds />
      <Logo />
      <Steps done={done} />
      <p className="veil__text">Waking up the island…</p>
    </>
  );
}
