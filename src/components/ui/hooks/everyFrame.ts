/** Does something on the page in every frame, told how long the last one took, in seconds, until it is called off. */
export function everyFrame(step: (dt: number) => void): () => void {
  let last = performance.now();
  let frame = 0;
  const go = (now: number) => {
    // After a while in another tab it goes on from where it was.
    step(Math.min(0.1, Math.max(0, (now - last) / 1000)));
    last = now;
    frame = requestAnimationFrame(go);
  };
  frame = requestAnimationFrame(go);
  return () => cancelAnimationFrame(frame);
}
