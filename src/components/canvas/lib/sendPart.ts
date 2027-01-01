import type * as THREE from "three";

/**
 * Has `count` numbers of a list sent to the graphics chip with the next
 * picture, from number `start` on, and with them whatever is still waiting
 * from before: always as one stretch, as each one is a call of its own.
 */
export function sendPart(list: THREE.BufferAttribute, start: number, count: number): void {
  let from = start;
  let to = start + count;
  for (const waiting of list.updateRanges) {
    from = Math.min(from, waiting.start);
    to = Math.max(to, waiting.start + waiting.count);
  }
  list.clearUpdateRanges();
  list.addUpdateRange(from, to - from);
  list.needsUpdate = true;
}
