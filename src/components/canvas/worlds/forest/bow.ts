/** The rainbow over the north of Rainbow Forest: half rings side by side, whose feet melt into the haze over the sea. */
import * as THREE from "three";
import { smoothstep } from "@/game/core/math";
import { merge, paint } from "../../lib/geometry";
import { RAINBOW } from "../../lib/palette";

/** Where the middle of the bow is: far out, and below the sea. */
export const BOW_AT = { x: 6, y: -14, z: -210 } as const;
/** So high above the sea a foot has begun to show, and there it is whole, in metres. */
export const FEET = { gone: 1, whole: 34 } as const;

export function buildBow(): THREE.BufferGeometry {
  const bands = RAINBOW.map((color, i) => {
    const outer = 100 - i * 2.6;
    return paint(new THREE.RingGeometry(outer - 2.6, outer, 48, 1, 0, Math.PI).deleteAttribute("uv"), color);
  });
  const bow = merge(bands);
  const { position, color } = bow.attributes;
  const melting = new Float32Array(position.count * 4);
  for (let i = 0; i < position.count; i++) {
    melting.set([color.getX(i), color.getY(i), color.getZ(i), smoothstep(FEET.gone, FEET.whole, position.getY(i) + BOW_AT.y)], i * 4);
  }
  return bow.setAttribute("color", new THREE.BufferAttribute(melting, 4));
}
