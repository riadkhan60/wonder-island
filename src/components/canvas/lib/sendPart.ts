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

/** Pictures of which the chip has nothing any more: no part of them is sent by itself before all of it has been. */
const lost = new WeakSet<THREE.Texture>();

/** Has `count` numbers of a picture sent to the graphics chip, from number `start` on: a row of it, or a part of one. Rows are sent one by one. */
export function sendRow(picture: THREE.DataTexture, start: number, count: number): void {
  if (!lost.has(picture)) picture.addUpdateRange(start, count);
  picture.needsUpdate = true;
}

/**
 * Has a picture that is sent in parts sent whole once more whenever a phone
 * has taken the graphics away and given them back. The chip has nothing of it
 * then, and three would send it no more than the parts that are waiting. A
 * list needs no such care: of that the chip is given all again by itself.
 * Gives a way to stop.
 */
export function wholeAfterLoss(gl: Pick<THREE.WebGLRenderer, "domElement">, picture: THREE.DataTexture): () => void {
  const again = () => {
    lost.add(picture);
    picture.clearUpdateRanges();
    picture.onUpdate = () => {
      lost.delete(picture);
      picture.onUpdate = null;
    };
    picture.needsUpdate = true;
  };
  gl.domElement.addEventListener("webglcontextrestored", again);
  return () => gl.domElement.removeEventListener("webglcontextrestored", again);
}
