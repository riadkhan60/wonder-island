/**
 * What a play mat does for a child who only sits and looks: after a while the
 * task is said once more while one loose piece and its place hop together,
 * and after a while longer a ring and an arrow show that place. Then it is
 * quiet until the next touch, whatever is touched. Nothing hurries anybody.
 */
import { WAIT } from "./waiting";

/** The task is said again by itself no more than so many times in a round. */
export const AGAIN_MOST = 2;

export interface MatWait {
  /** Seconds of play since the last touch. */
  quiet: number;
  /** What has been done about this quiet while: nothing yet, the hop, or the help too. */
  step: 0 | 1 | 2;
  /** How many times the task has been said again by itself in this round. */
  said: number;
}

/** What is due: the task again and a hop, a hop without a word, or the help. */
export type MatHelp = "again" | "hop" | "help";

export const newMatWait = (): MatWait => ({ quiet: 0, step: 0, said: 0 });

/** The child has touched something: the quiet while begins anew. */
export function touchWait(wait: MatWait): void {
  wait.quiet = 0;
  wait.step = 0;
}

/** Lets `dt` seconds of play go by in `wait` itself, for this is asked in every frame, and says what is due now, if anything. */
export function passWait(wait: MatWait, dt: number): MatHelp | null {
  wait.quiet += dt;
  if (wait.step === 0 && wait.quiet >= WAIT.again) {
    wait.step = 1;
    if (wait.said >= AGAIN_MOST) return "hop";
    wait.said += 1;
    return "again";
  }
  if (wait.step === 1 && wait.quiet >= WAIT.help) {
    wait.step = 2;
    return "help";
  }
  return null;
}
