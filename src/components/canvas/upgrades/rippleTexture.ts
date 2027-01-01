/** The map of the ripples as the graphics card reads it, for all the water there is, and how it comes and goes. */
import * as THREE from "three";
import { workFor } from "../lib/background";
import { afterArrival } from "./afterArrival";
import { rippleSteps, SIZE } from "./rippleMap";

/** Over so many seconds the ripples rise from still water, once their map is there. */
export const RISES = 1.2;
/** No picture lets them rise by more than one of so many seconds would, however long it took. */
const LONGEST = 0.1;
/** Milliseconds of each turn in the background that go to the map. */
const TURN = 3;

function textureOf(data: Uint8Array, size: number): THREE.DataTexture {
  const texture = new THREE.DataTexture(data, size, size, THREE.RGBAFormat, THREE.UnsignedByteType);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

/** One dot of water that neither leans nor gathers light. */
const STILL: THREE.Texture = textureOf(new Uint8Array([128, 128, 0, 255]), 1);

/** What every shader reads that has ripples in it. */
export const rippleUniforms = {
  uRipples: { value: STILL },
  /** How much of them is there: they rise softly from still water. */
  uRippling: { value: 0 },
};

/** The map, once it is made: it is the same on every island, so it is kept for as long as the page is open. */
let map: Uint8Array | null = null;

/** Makes the map if nobody has yet, and hands it to the graphics card, read from up to so many places for each dot where one looks along the water. Gives a way to take it back. */
export function keepRipples(sharp: number): () => void {
  let texture: THREE.Texture | null = null;
  const show = () => {
    texture = textureOf(map!, SIZE);
    texture.anisotropy = sharp;
    rippleUniforms.uRipples.value = texture;
  };
  let stop: (() => void) | null = null;
  if (map) show();
  else {
    const work = (function* () {
      map = yield* rippleSteps();
    })();
    stop = afterArrival(() => workFor(work, TURN), show);
  }
  return () => {
    stop?.();
    texture?.dispose();
    rippleUniforms.uRipples.value = STILL;
    rippleUniforms.uRippling.value = 0;
  };
}

/** Lets the ripples rise by what so many seconds give, once there are any. */
export function raiseRipples(seconds: number): void {
  const { uRipples, uRippling } = rippleUniforms;
  if (uRipples.value !== STILL && uRippling.value < 1) uRippling.value = Math.min(1, uRippling.value + Math.min(seconds, LONGEST) / RISES);
}
