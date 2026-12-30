/** How many seconds pass before each new try. In a lift or a tunnel the line is often back within ten. */
const PAUSES = [1, 3, 6];

const seconds = (time: number) => new Promise<void>((done) => setTimeout(done, time * 1000));

/** Loads something over the net. Where that breaks off it is asked for again, a few times, before giving up. */
export async function askAgain<T>(load: () => Promise<T>, wait: (time: number) => Promise<void> = seconds): Promise<T> {
  for (const pause of PAUSES) {
    try {
      return await load();
    } catch {
      await wait(pause);
    }
  }
  return load();
}
