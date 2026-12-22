/** Steam: soft white puffs from the engines' funnels, which rise, swell and are gone. Plain numbers; nothing here draws. */
import { RAIL_TOP } from "./rails";
import type { DrawnEngine } from "./railView";
import { ENGINE_SIZE, type EngineId } from "./train";

/** The most puffs there are at once, for all the engines together. */
export const PUFFS = 54;

export interface Puff {
  x: number;
  y: number;
  z: number;
  age: number;
  life: number;
  size: number;
  rise: number;
}

export interface SteamState {
  puffs: Puff[];
  next: number;
  /** How long until each engine's next puff. */
  wait: Record<EngineId, number>;
  /** How long the whistle's own plume still blows. */
  whistle: number;
  plume: number;
}

export const newSteam = (): SteamState => ({
  puffs: Array.from({ length: PUFFS }, () => ({ x: 0, y: 0, z: 0, age: 1, life: 0, size: 0, rise: 0 })),
  next: 0,
  wait: { milo: 0, marigold: 0.3, bluebell: 0.6 },
  whistle: 0,
  plume: 0,
});

/** How big a puff is drawn: it swells quickly, and shrinks away to nothing at the end rather than fading. */
export function puffSize({ age, life, size }: Puff): number {
  const t = age / life;
  return size * Math.min(1, 0.35 + t * 2) * Math.min(1, (1 - t) * 2.2);
}

function blow(steam: SteamState, x: number, y: number, z: number, size: number, life: number, rise: number): void {
  const puff = steam.puffs[steam.next];
  steam.next = (steam.next + 1) % PUFFS;
  puff.x = x;
  puff.y = y;
  puff.z = z;
  puff.age = 0;
  puff.life = life;
  puff.size = size;
  puff.rise = rise;
}

/** Moves the steam on by a moment. An engine standing still breathes slowly; the faster it goes, the quicker it puffs. `density` thins it out on lower graphics settings. */
export function stepSteam(steam: SteamState, engines: Readonly<Record<EngineId, DrawnEngine>>, dt: number, density = 1): void {
  if (dt <= 0) return;
  for (const puff of steam.puffs) {
    if (puff.age >= puff.life) continue;
    puff.age += dt;
    puff.y += puff.rise * dt;
    puff.rise *= Math.exp(-1.1 * dt);
  }
  const { funnel } = ENGINE_SIZE;
  for (const id of Object.keys(engines) as EngineId[]) {
    const engine = engines[id];
    if (!engine.shown) continue;
    steam.wait[id] -= dt;
    if (steam.wait[id] > 0) continue;
    const speed = Math.abs(engine.speed);
    steam.wait[id] = Math.max(engine.puffing ? 0.07 : 0.13, 1.1 / (1 + speed)) / Math.max(0.4, density);
    const x = engine.x + Math.sin(engine.yaw) * funnel.z;
    const z = engine.z + Math.cos(engine.yaw) * funnel.z;
    blow(steam, x, RAIL_TOP + funnel.y + 0.1, z, (speed > 0.3 ? 0.25 : 0.17) * (engine.puffing ? 1.35 : 1), speed > 0.3 ? 1.3 : 1.7, speed > 0.3 ? 2.1 : 1);
  }
  if (steam.whistle > 0 && engines.milo.shown) {
    steam.whistle -= dt;
    steam.plume -= dt;
    if (steam.plume <= 0) {
      steam.plume = 0.06;
      const { x, z, yaw } = engines.milo;
      blow(steam, x + Math.cos(yaw) * 0.12, RAIL_TOP + 2.0, z - Math.sin(yaw) * 0.12, 0.2, 0.8, 4.2);
    }
  }
}
