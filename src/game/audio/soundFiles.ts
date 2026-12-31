/**
 * The beginning of a sum over all the sound files. It stands behind the
 * address of each of them, so a browser may keep them for good (see
 * `next.config.ts`): as soon as any sound changes they all have new
 * addresses. When it has to be changed, `soundFiles.test.ts` says to what.
 */
export const SOUNDS_ARE = "125c7bee";

/** A sound's own file, from the public folder on. */
export const soundFile = (name: string): string => `audio/${name}.mp3`;

/**
 * Where a sound is fetched from. The address is relative to the page on
 * purpose: the game also has to play from a sub-folder and inside another
 * page, where "/audio/…" would point elsewhere.
 */
export const soundUrl = (name: string): string => `${soundFile(name)}?v=${SOUNDS_ARE}`;

/**
 * A sound written out as an address that holds the sound itself. Players are
 * only ever made from these, so playing never depends on a fetch: the
 * plain-files build carries its sounds this way inside the script, and a file
 * read while the game runs is turned into the same thing.
 */
export function toDataAddress(bytes: Uint8Array): string {
  let binary = "";
  // In pieces: a whole sound at once is more arguments than a function call takes.
  for (let start = 0; start < bytes.length; start += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(start, start + 0x8000));
  }
  return `data:audio/mpeg;base64,${btoa(binary)}`;
}
