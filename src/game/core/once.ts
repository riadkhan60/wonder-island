/**
 * Things that take a while to make and that only some players ever need, such
 * as everything there is to bump into on an island that may be weeks away:
 * made when they are first asked for, and not while the page is loading.
 */

/** Something that is made when it is first asked for, and kept. */
export function once<T>(make: () => T): () => T {
  let made: { thing: T } | undefined;
  return () => (made ??= { thing: make() }).thing;
}

/**
 * The same thing with some of it changed. What it only makes when it is asked
 * for stays like that: a copy with `...` would ask for all of it there and then.
 */
export function sameBut<T extends object>(thing: T, changes: Partial<T>): T {
  return Object.defineProperties({}, { ...Object.getOwnPropertyDescriptors(thing), ...Object.getOwnPropertyDescriptors(changes) }) as T;
}
