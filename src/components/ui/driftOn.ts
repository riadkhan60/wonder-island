/** When the clouds of the first sky set out, one after the other. */
let setOut: readonly CSSNumberish[] | null = null;

const cloudsOf = (sky: Element | null): readonly Animation[] => sky?.getAnimations?.({ subtree: true }) ?? [];

function remember(clouds: readonly Animation[]): void {
  const since = clouds.map(({ startTime }) => startTime);
  if (since.length > 0 && since.every((time) => time !== null)) setOut ??= since;
}

// The sky that comes with the page itself has gone by the time the next one is here.
if (typeof document !== "undefined") remember(cloudsOf(document.querySelector(".veil__sky")));

/**
 * Lets the clouds of a new sky go on from where those of the first one are by
 * now. The picture that comes with the page is exchanged as the page comes to
 * life, and once more as soon as the game's code is here, and nobody is to
 * see that happen.
 */
export function driftOn(sky: Element | null): void {
  const clouds = cloudsOf(sky);
  if (!setOut) {
    // They have only just been put there. One that is taken away again before it set out says so by failing.
    void Promise.all(clouds.map(({ ready }) => ready)).then(() => remember(clouds), () => {});
    return;
  }
  for (const [i, cloud] of clouds.entries()) if (i < setOut.length) cloud.startTime = setOut[i];
}
