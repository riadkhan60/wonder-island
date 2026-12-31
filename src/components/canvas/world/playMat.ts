/** The round rugs that games are played on: a rim in the friend's colour, and a flower sewn on in the middle. No React in here. */
import * as THREE from "three";
import { MAT_RADIUS } from "@/game/logic/minigames";
import { ball, cylinder, disc, merge, part, unmarked, type Vec3 } from "../lib/geometry";

/** The colours of a rug: its rim, its cloth, and what is sewn on. */
export type MatColours = readonly [rim: string, cloth: string, sewn: string];

/** Height of a rug's surface above the ground it lies on. */
export const MAT_TOP = 0.06;
/** A rug lies this far above its place, so that the ground does not show through it. */
export const MAT_LIFT = 0.02;

/** Where a friend has no colours of their own. */
export const PLAIN_MAT: MatColours = ["#c9c9de", "#fff8ee", "#dcdcf0"];

/** How wide the rim is. */
const RIM = 0.4;
const CLOTH = MAT_RADIUS - RIM;
/** The height of the cloth, and of what is sewn on it: a hair higher. */
const HIGH = 0.04;
const SEWN = HIGH + 0.002;

/** The rug itself. */
export function buildRug([rim, cloth]: MatColours): THREE.BufferGeometry {
  return unmarked(() => merge([part(cylinder(MAT_RADIUS, MAT_RADIUS, 0.06, 40), rim), part(cylinder(CLOTH, CLOTH, HIGH * 2, 40), cloth)]));
}

const SCALLOPS = 24;
const PETALS = 8;

/** So much of the sewn colour on the cloth: the flower lies under the game's own pieces, and must not be taken for one. */
const mixed = (cloth: string, sewn: string, share: number) => `#${new THREE.Color(cloth).lerp(new THREE.Color(sewn), share).getHexString()}`;

/** What is sewn on: a flower, a ring round it, and a scallop at every step along the rim with a dot between two. It is in coats, the last on top. */
export function buildSewing([rim, cloth, sewn]: MatColours): THREE.BufferGeometry {
  const quiet = mixed(cloth, sewn, 0.6);
  const round = (n: number, of: number, far: number): { p: Vec3; r: Vec3 } => {
    const angle = (n / of) * Math.PI * 2;
    return { p: [Math.sin(angle) * far, SEWN, Math.cos(angle) * far], r: [0, angle, 0] };
  };
  const ring = new THREE.RingGeometry(3.2, 3.32, 48).rotateX(-Math.PI / 2);
  ring.deleteAttribute("uv");
  return unmarked(() =>
    merge([
      ...Array.from({ length: PETALS }, (_, n) => part(disc(1, 14), quiet, { ...round(n, PETALS, 1.72), s: [0.5, 1, 1.02] })),
      part(disc(0.52, 16), quiet, { p: [0, SEWN, 0] }),
      part(ring, quiet, { p: [0, SEWN, 0] }),
      ...Array.from({ length: SCALLOPS }, (_, n) => part(disc(0.4, 14), rim, { p: round(n, SCALLOPS, CLOTH - 0.06).p })),
      ...Array.from({ length: SCALLOPS }, (_, n) => part(disc(0.09, 8), sewn, { p: round(n + 0.5, SCALLOPS, CLOTH - 0.52).p })),
    ]),
  );
}

/** Where the pennants stand along the rim, as turns away from the friend who waits there, and how high they fly. */
const PENNANTS = [-1.12, -0.74, 0.74, 1.12] as const;
const FLIES = 1.2;
/** They stand just off the rug: whatever is played on it has all of it. */
export const PENNANT_AT = MAT_RADIUS + 0.5;

/** Every other pennant is sunny, the others are in the friend's colour. */
const SUNNY = "#ffd04a";

/** Little pennants on sticks round the far side of a rug, to the left and right of the friend at `towards` (a turn: sin, cos), all flying the same way: here something is going to be played. */
export function buildPennants([rim, cloth]: MatColours, towards: number): THREE.BufferGeometry {
  return unmarked(() =>
    merge(
      PENNANTS.flatMap((off, i) => {
        const [x, z] = [Math.sin(towards + off) * PENNANT_AT, Math.cos(towards + off) * PENNANT_AT];
        return [
          part(cylinder(0.028, 0.034, FLIES + 0.4, 5), "#b98a5e", { p: [x, FLIES / 2 - 0.2, z] }),
          part(ball(0.07, 0), cloth, { p: [x, FLIES + 0.03, z] }),
          // A flat stone of three corners, stood on its edge, is a pennant.
          part(cylinder(0.33, 0.33, 0.025, 3).rotateX(Math.PI / 2).rotateZ(Math.PI), i % 2 === 0 ? rim : SUNNY, {
            p: [x - Math.cos(towards) * 0.19, FLIES - 0.24, z + Math.sin(towards) * 0.19],
            r: [0, towards, 0],
            s: [1.15, 0.75, 1],
          }),
        ];
      }),
    ),
  );
}
