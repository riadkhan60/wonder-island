/** The stone of Table Rock: steps of rock laid like a skin over its slopes, with gaps where the trails go up. */
import * as THREE from "three";
import { smoothstep } from "@/game/core/math";
import { fbm2D } from "@/game/core/noise";
import { WORLD } from "@/game/world/savanna/config";
import { CALVES, CHIMES, DRINKING_POOLS, NPCS } from "@/game/world/savanna/layout";
import { TABLE_ROCK } from "@/game/world/savanna/sites";
import { pathDistance, terrainHeight } from "@/game/world/savanna/terrain";
import { madeOf } from "../../lib/geometry";
import { TABLE_STONE } from "./palette";

/** So many corners round the rock, and so many steps on each of its two slopes. */
const AROUND = 72;
const STEPS = 5;
/** The skin lies this far off the ground where a step begins, and stands this far out at its lip. */
const LOW = 0.09;
const LIP = 0.27;
/** A trail has this much room, from its middle, before the stone begins; it is as high as it gets a little further on. */
const TRAIL = { free: 2.3, whole: 3.6 } as const;

const { ledge, radius, topRadius } = TABLE_ROCK;
/** The two slopes, each from its upper to its lower edge, as distances from the middle of the rock. */
const SLOPES = [
  { from: topRadius + 0.7, to: ledge.radius - ledge.width / 2 },
  { from: ledge.radius + ledge.width / 2, to: radius - 4 },
] as const;

/** What the stone keeps clear of besides the trails: whoever stands there, and what a child does there. */
const KEPT = [
  ...NPCS.flatMap(({ x, z, stage }) => [{ x, z, room: 2.5 }, ...(stage ? [{ x: stage.x, z: stage.z, room: 6 }] : [])]),
  ...[...CALVES, ...DRINKING_POOLS, ...CHIMES].map(({ x, z }) => ({ x, z, room: 2.4 })),
];

/** How whole the stone is at a point, from nothing on a trail to 1. */
export function stoneShare(x: number, z: number): number {
  if (KEPT.some((spot) => Math.hypot(spot.x - x, spot.z - z) < spot.room)) return 0;
  return smoothstep(TRAIL.free, TRAIL.whole, pathDistance(x, z));
}

const scatter = (a: number, b: number) => {
  const v = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453;
  return v - Math.floor(v);
};

export function buildTableStone(): THREE.BufferGeometry {
  const positions: number[] = [];
  const colours: number[] = [];
  const shades = TABLE_STONE.bands.map((hex) => new THREE.Color(hex));
  const [riser, pale] = [new THREE.Color(TABLE_STONE.riser), new THREE.Color(TABLE_STONE.pale)];
  const corner = (away: number, k: number, high: number): THREE.Vector3 => {
    const turn = k % AROUND;
    const angle = ((turn + (scatter(turn, 3) - 0.5) * 0.4) / AROUND) * Math.PI * 2;
    const wobble = (fbm2D(Math.cos(angle) * 2.4 + 9, Math.sin(angle) * 2.4 - 4, WORLD.seed + 71, 2) - 0.5) * 1.6;
    const x = TABLE_ROCK.x + Math.cos(angle) * (away + wobble);
    const z = TABLE_ROCK.z + Math.sin(angle) * (away + wobble);
    const share = stoneShare(x, z);
    return new THREE.Vector3(x, terrainHeight(x, z) + high * share - 0.12 * (1 - share), z);
  };
  const facet = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, colour: THREE.Color) => {
    if (stoneShare((a.x + b.x + c.x) / 3, (a.z + b.z + c.z) / 3) < 0.05) return;
    for (const point of [a, b, c]) {
      positions.push(point.x, point.y, point.z);
      colours.push(colour.r, colour.g, colour.b);
    }
  };
  SLOPES.forEach(({ from, to }, slope) => {
    const wide = (to - from) / STEPS;
    for (let step = 0; step < STEPS; step++) {
      const inner = from + step * wide;
      const lip = inner + wide * 0.84;
      for (let k = 0; k < AROUND; k++) {
        // Along its lowest edge the stone is broken off here and there.
        if (slope === 1 && step === STEPS - 1 && scatter(Math.floor(k / 2), 11) < 0.4) continue;
        const [a, b] = [corner(inner, k, LOW), corner(inner, k + 1, LOW)];
        const [c, d] = [corner(lip, k, LIP), corner(lip, k + 1, LIP)];
        const [e, f] = [corner(inner + wide, k, LOW), corner(inner + wide, k + 1, LOW)];
        const tone = scatter(k, step + slope * 9);
        const tread = tone > 0.9 ? pale : shades[(step + slope + (tone < 0.14 ? 1 : 0)) % shades.length];
        facet(a, b, c, tread);
        facet(b, d, c, tread);
        facet(c, d, e, riser);
        facet(d, f, e, riser);
      }
    }
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colours, 3));
  geometry.setAttribute("traits", new THREE.Float32BufferAttribute(new Float32Array((positions.length / 3) * 2), 2));
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  return madeOf(geometry, "rock");
}
