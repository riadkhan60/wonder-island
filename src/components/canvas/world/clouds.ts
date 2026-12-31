/** The clouds that drift round an island: where each stands, and the balls it is made of. No React in here. */
import { createRng, randRange } from "@/game/core/rng";

/** The ring the clouds stand in, in metres. */
export interface CloudRing {
  /** How far from the middle of the island they are. */
  near: number;
  far: number;
  /** How high up. */
  low: number;
  high: number;
  /** How big: about half as wide as a cloud is long. */
  small: number;
  big: number;
}

/** Where they are over every island that does not ask for another ring. */
export const CLOUD_RING: CloudRing = { near: 62, far: 120, low: 26, high: 44, small: 4.5, big: 8 };

/** One ball of a cloud: where its middle is, and how far it reaches each way. */
export interface Puff {
  x: number;
  y: number;
  z: number;
  sx: number;
  sy: number;
  sz: number;
}

export function buildPuffs(clouds: number, seed: number, ring: CloudRing = CLOUD_RING): Puff[] {
  const rng = createRng(seed + 404);
  const puffs: Puff[] = [];
  for (let c = 0; c < clouds; c++) {
    const angle = (c / clouds) * Math.PI * 2 + randRange(rng, -0.25, 0.25);
    const radius = randRange(rng, ring.near, ring.far);
    const cx = Math.cos(angle) * radius;
    const cz = Math.sin(angle) * radius;
    const cy = randRange(rng, ring.low, ring.high);
    const size = randRange(rng, ring.small, ring.big);
    const blobs = 4 + Math.floor(rng() * 2);
    for (let b = 0; b < blobs; b++) {
      const t = b / (blobs - 1) - 0.5;
      const s = size * randRange(rng, 0.6, 1) * (1 - Math.abs(t) * 0.7);
      puffs.push({
        x: cx + t * size * 2.6 * Math.sin(angle),
        y: cy + randRange(rng, -0.6, 0.6) + s * 0.25,
        z: cz - t * size * 2.6 * Math.cos(angle),
        sx: s * 1.25,
        sy: s * 0.72,
        sz: s,
      });
    }
  }
  return puffs;
}

/** How steeply a view goes down, from which it is a look at the ground: the sine of thirty degrees. */
const STEEP = 0.5;

/**
 * Whether the clouds are out of place in a view: from up among them or over
 * them, looking well down, as at a map, they would drift between the camera
 * and what it looks at. `down` is how much of the way the camera looks goes
 * straight down, from 0 to 1.
 */
export function inTheWay(height: number, down: number, ring: CloudRing = CLOUD_RING): boolean {
  return down > STEEP && height > ring.low - ring.big;
}
