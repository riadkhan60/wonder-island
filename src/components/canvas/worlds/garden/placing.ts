/**
 * Where each stem, blade, reed and stone of Dewdrop Garden stands, how big it
 * is and in which colour: the rules the scene draws by whatever it draws many
 * times over. Nothing here knows about React.
 */
import * as THREE from "three";
import { createRng } from "@/game/core/rng";
import { WORLD } from "@/game/world/garden/config";
import { APPLE, FLUFF_NEST, HOME, LANDING_LEAVES, LEAF_HOUSE, POT_HOUSES, STEPS, WATERING_CAN, BRIDGES, type LandingLeaf } from "@/game/world/garden/layout";
import { FLOWER_SIZE, type FlowerInstance, type Growing, type RockInstance, type TuftInstance } from "@/game/world/garden/scenery";
import { PATHS } from "@/game/world/garden/sites";
import { terrainHeight } from "@/game/world/garden/terrain";
import { BLADES, PAVING, PETALS, ROCKS, TUFTS } from "./palette";

const petals = PETALS.map((hex) => new THREE.Color(hex));
const blades = BLADES.map((hex) => new THREE.Color(hex));
const tufts = TUFTS.map((hex) => new THREE.Color(hex));
const paving = PAVING.map((hex) => new THREE.Color(hex));
const rockLight = new THREE.Color(ROCKS.light);
const rockDark = new THREE.Color(ROCKS.dark);

/** How far a stem's foot is sunk, so none begins in the air on a slope. */
const SINK = 0.35;

/** The stem of a flower, up into the middle of its head. */
export function placeStem(f: FlowerInstance, object: THREE.Object3D): void {
  const thick = (FLOWER_SIZE[f.kind].stem * f.scale) / 0.26;
  object.position.set(f.x, f.y - SINK, f.z);
  object.rotation.y = f.yaw;
  object.scale.set(thick, f.height + SINK, thick);
}

export function placeHead(f: FlowerInstance, object: THREE.Object3D, color: THREE.Color): void {
  object.position.set(f.x, f.y + f.height, f.z);
  object.rotation.y = f.yaw;
  object.scale.setScalar(f.scale);
  color.copy(petals[f.tint]);
}

export function placeGrass(g: Growing & { height: number; tint: number }, object: THREE.Object3D, color: THREE.Color): void {
  object.position.set(g.x, g.y - 0.15, g.z);
  object.rotation.y = g.yaw;
  object.scale.set(g.scale, g.height + 0.15, g.scale);
  color.copy(blades[g.tint]);
}

export function placeReed(r: Growing & { height: number }, object: THREE.Object3D): void {
  object.position.set(r.x, r.y - 0.1, r.z);
  object.rotation.y = r.yaw;
  object.scale.set(r.scale, r.height + 0.1, r.scale);
}

export function placeRock(rock: RockInstance, object: THREE.Object3D, color: THREE.Color, index: number): void {
  object.position.set(rock.x, rock.y + rock.scale * rock.squash * 0.25, rock.z);
  object.rotation.y = rock.yaw;
  object.scale.set(rock.scale, rock.scale * rock.squash, rock.scale);
  color.copy(rockLight).lerp(rockDark, ((index * 37) % 10) / 10);
}

export function placeTuft(t: TuftInstance, object: THREE.Object3D, color: THREE.Color): void {
  object.position.set(t.x, t.y, t.z);
  object.rotation.y = t.yaw;
  object.scale.setScalar(t.scale);
  color.copy(tufts[t.tint]);
}

export function placeLandingLeaf(leaf: LandingLeaf, object: THREE.Object3D): void {
  object.position.set(leaf.x, leaf.y, leaf.z);
  object.rotation.y = leaf.yaw;
}

export interface PavingStone {
  x: number;
  y: number;
  z: number;
  yaw: number;
  size: number;
  /** How steeply the ground falls away eastward and southward under it. */
  slopeX: number;
  slopeZ: number;
  tint: number;
}

/** The paving stones along every path, two and three abreast, no closer than they fit. */
export function layPaving(): PavingStone[] {
  const rng = createRng(WORLD.seed + 77);
  const stones: PavingStone[] = [];
  const things = [HOME, LEAF_HOUSE, ...POT_HOUSES, WATERING_CAN, APPLE, ...LANDING_LEAVES, ...STEPS, FLUFF_NEST].map((t) => ({ x: t.x, z: t.z, radius: t.radius }));
  for (const path of PATHS) {
    for (let i = 0; i + 1 < path.length; i++) {
      const a = path[i];
      const b = path[i + 1];
      const long = Math.hypot(b.x - a.x, b.z - a.z);
      const dx = (b.x - a.x) / long;
      const dz = (b.z - a.z) / long;
      for (let s = 0; s < long; s += 1.55) {
        for (const side of [-0.85, 0.85]) {
          const along = s + (side > 0 ? 0.7 : 0);
          const across = side + (rng() - 0.5) * 0.3;
          const x = a.x + dx * along - dz * across;
          const z = a.z + dz * along + dx * across;
          const y = terrainHeight(x, z);
          const size = 1.25 + rng() * 0.3;
          if (y < 0.7 || stones.some((o) => Math.hypot(o.x - x, o.z - z) < (o.size + size) * 0.47)) continue;
          if (things.some((t) => Math.hypot(t.x - x, t.z - z) < t.radius + 0.6)) continue;
          if (BRIDGES.some((br) => Math.abs((x - br.x) * br.dirX + (z - br.z) * br.dirZ) < br.length / 2 + 0.6 && Math.abs((x - br.x) * br.dirZ - (z - br.z) * br.dirX) < br.width)) continue;
          stones.push({
            x,
            y,
            z,
            size,
            yaw: rng() * Math.PI * 2,
            slopeX: (terrainHeight(x + 0.5, z) - terrainHeight(x - 0.5, z)),
            slopeZ: (terrainHeight(x, z + 0.5) - terrainHeight(x, z - 0.5)),
            tint: Math.floor(rng() * PAVING.length),
          });
        }
      }
    }
  }
  return stones;
}

const up = new THREE.Vector3(0, 1, 0);
const normal = new THREE.Vector3();
const spin = new THREE.Quaternion();

/** A paving stone lies flat on the slope under it. */
export function placePaving(stone: PavingStone, object: THREE.Object3D, color: THREE.Color): void {
  object.position.set(stone.x, stone.y, stone.z);
  object.quaternion.setFromUnitVectors(up, normal.set(-stone.slopeX, 1, -stone.slopeZ).normalize()).multiply(spin.setFromAxisAngle(up, stone.yaw));
  object.scale.set(stone.size, 1, stone.size);
  color.copy(paving[stone.tint]);
}
