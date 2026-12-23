/**
 * The furniture of the castle's word games, that is only there while one is
 * played: the board on the far bank of the moat, Percy's line and his two
 * poles, the tapestry with a place for each picture of the story, and
 * Pandora's shelf and trolley. What is read stands on it (`castleKit.ts`,
 * `wordModels.ts`). Everything is built where it belongs in the world.
 */
import * as THREE from "three";
import { supportHeight } from "@/game/world/castle/layout";
import { at, ball, box, cylinder, part, rod } from "../../lib/geometry";
import { EASEL, LINE, LOOSE, ON_TOWER, POLES, SHELF, TAPESTRY_AT, TROLLEY, loosePlace, tapestryPlace, type WordGame } from "./castleKit";
import { CLOTH, ROOF, TIMBER } from "./palette";
import { quiet, whole } from "./shade";
import { BANNER, TALE } from "./wordModels";

type Geo = THREE.BufferGeometry;

export const STAGES = ["spelling", "rhyming", "telling-3", "telling-4", "telling-5", "tapestry-3", "tapestry-4", "tapestry-5", "shelving"] as const;
export type Stage = (typeof STAGES)[number];

/** Which furniture a game is played with now: the tapestry has as many places as its story has pictures, and before it, where there is room, is the line with the loose ones. */
export const stageOf = (game: WordGame, line = true): Stage => (game.id === "telling" ? (`${line ? "telling" : "tapestry"}-${game.state.laid.length}` as Stage) : game.id);

const CLOTH_DEEP = "#64356e";

/** A post with a gold ball on it, from the ground up to `top`. */
function post(x: number, z: number, top: number, radius = 0.075): Geo[] {
  const foot = supportHeight(x, z);
  return [
    part(cylinder(radius * 0.85, radius, top - foot + 0.2, 7), TIMBER.pale, { p: [x, (top + foot - 0.2) / 2, z] }),
    ...quiet([part(ball(radius * 1.7, 0), ROOF.gold, { p: [x, top + radius, z] }), part(cylinder(radius * 1.7, radius * 2.1, 0.12, 8), TIMBER.dark, { p: [x, foot + 0.05, z] })]),
  ];
}

/** The board on the far bank, leaning back on two legs: a face for the picture, and three plates for the letters. */
function easel(): Geo[] {
  const { x, y, z, back, wide, high, slots, apart } = EASEL;
  const face: Geo[] = [
    part(box(wide, high, 0.09), TIMBER.mid, { p: [0, high / 2, -0.05] }),
    ...quiet([
      part(box(wide - 0.2, high - 0.2, 0.02), TIMBER.pale, { p: [0, high / 2, 0.005] }),
      // A ledge under the picture, and one under the letters.
      part(box(wide, 0.09, 0.16), TIMBER.dark, { p: [0, 1.06, 0.03] }),
      part(box(wide, 0.1, 0.2), TIMBER.dark, { p: [0, 0.05, 0.05] }),
      ...[-1, 0, 1].flatMap((i) => [part(box(apart - 0.07, 0.8, 0.03), ROOF.gold, { p: [i * apart, slots, 0.03] }), part(box(apart - 0.14, 0.73, 0.03), CLOTH.cream, { p: [i * apart, slots, 0.036] })]),
      ...[-1, 1].map((k) => part(ball(0.13, 0), ROOF.gold, { p: [k * (wide / 2 - 0.1), high + 0.06, -0.05] })),
    ]),
  ];
  const turn = new THREE.Matrix4().makeRotationX(-back).setPosition(x, y, z);
  for (const piece of face) piece.applyMatrix4(turn);
  const legs = [-1, 1].map((k) => {
    const [px, pz] = [x + k * (wide / 2 - 0.3), z - high * 0.75 * Math.sin(back)];
    const foot = supportHeight(px, pz + 0.05);
    return part(rod([px, foot - 0.2, pz - 0.45], [px, y + high * 0.75 * Math.cos(back) - 0.02, pz], 0.06, 5), TIMBER.dark);
  });
  // Two stout feet under its lower edge, where the bank slopes to the water.
  const feet = [-1, 1].map((k) => {
    const px = x + k * (wide / 2 - 0.3);
    const foot = supportHeight(px, z);
    return part(box(0.18, y - foot + 0.35, 0.18), TIMBER.dark, { p: [px, (y + foot - 0.25) / 2, z - 0.06] });
  });
  return [...face, ...legs, ...feet];
}

/** Percy's washing line for banners, a pole to either side of the tower, and a bracket on the tower itself. */
function banners(): Geo[] {
  const half = 1.5 * LINE.apart + 1.15;
  const parts: Geo[] = [
    ...[-1, 1].flatMap((k) => post(LINE.x - 0.08, LINE.z + k * half, LINE.y + 0.08)),
    ...quiet([part(rod([LINE.x - 0.08, LINE.y + 0.02, LINE.z - half], [LINE.x - 0.08, LINE.y + 0.02, LINE.z + half], 0.028, 5), CLOTH.cream)]),
  ];
  for (const k of [-1, 1]) {
    const z = LINE.z + k * POLES.across;
    parts.push(...post(POLES.x - 0.17, z, POLES.y + 0.12, 0.07));
    parts.push(...quiet([part(rod([POLES.x - 0.12, POLES.y, z - (BANNER.wide / 2) * POLES.size], [POLES.x - 0.12, POLES.y, z + (BANNER.wide / 2) * POLES.size], 0.035, 5), TIMBER.dark)]));
  }
  const arm = (BANNER.wide / 2) * ON_TOWER.size;
  parts.push(...quiet([part(rod([ON_TOWER.x - 0.1, ON_TOWER.y, ON_TOWER.z - arm], [ON_TOWER.x - 0.1, ON_TOWER.y, ON_TOWER.z + arm], 0.05, 6), TIMBER.dark), ...[-1, 1].map((k) => part(ball(0.11, 0), ROOF.gold, { p: [ON_TOWER.x - 0.1, ON_TOWER.y, ON_TOWER.z + k * (arm + 0.05)] })), part(rod([ON_TOWER.x - 0.6, ON_TOWER.y - 0.25, ON_TOWER.z], [ON_TOWER.x - 0.1, ON_TOWER.y, ON_TOWER.z], 0.045, 5), TIMBER.dark)]));
  return parts;
}

/** The tapestry on the back wall of the hall, with a frame for each picture. */
function tapestry(count: number): Geo[] {
  const { x, y, z, apart } = TAPESTRY_AT;
  const half = (count * apart) / 2 + 0.22;
  const [top, foot] = [y + 1.42, y - 1.26];
  const parts: Geo[] = [
    part(box(half * 2, top - foot, 0.05), CLOTH.gold, { p: [x, (top + foot) / 2, z - 0.09] }),
    ...quiet([
      part(box(half * 2 - 0.16, top - foot - 0.16, 0.05), CLOTH.plum, { p: [x, (top + foot) / 2, z - 0.075] }),
      part(rod([x - half - 0.35, top + 0.02, z - 0.09], [x + half + 0.35, top + 0.02, z - 0.09], 0.07, 7), TIMBER.dark),
      ...[-1, 1].map((k) => part(ball(0.15, 0), ROOF.gold, { p: [x + k * (half + 0.38), top + 0.02, z - 0.09] })),
      // A fringe of tassels along its foot.
      ...Array.from({ length: Math.round(half * 4) }, (_, i, all = Math.round(half * 4)) => part(box(0.1, 0.17, 0.03), i % 2 ? CLOTH.gold : CLOTH.cream, { p: [x - half + ((i + 0.5) * half * 2) / all, foot - 0.07, z - 0.08] })),
    ]),
  ];
  for (let place = 0; place < count; place++) {
    const on = tapestryPlace(place, count);
    parts.push(
      ...quiet([
        part(box(TALE.wide + 0.1, TALE.wide + 0.1, 0.03), CLOTH.gold, { p: [on.x, on.y, z - 0.052] }),
        part(box(TALE.wide - 0.02, TALE.wide - 0.02, 0.03), CLOTH_DEEP, { p: [on.x, on.y, z - 0.044] }),
        // One dot over the first, two over the second, and so on.
        ...Array.from({ length: place + 1 }, (_, i) => part(ball(0.075, 0), CLOTH.gold, { p: [on.x + (i - place / 2) * 0.22, on.y + TALE.wide / 2 + 0.2, z - 0.03], s: [1, 1, 0.5] })),
      ]),
    );
  }
  return parts;
}

/** The line before the tapestry, between two posts, with two pegs for each of the loose pictures. */
function looseLine(count: number): Geo[] {
  const parts: Geo[] = [];
  const last = loosePlace(count - 1, count);
  const reach = last.x - LOOSE.x + (TALE.wide / 2) * LOOSE.size + 0.2;
  const line = LOOSE.y + (TALE.wide / 2) * LOOSE.size + 0.06;
  parts.push(...[-1, 1].flatMap((k) => post(LOOSE.x + k * reach, LOOSE.z - 0.04, line + 0.05, 0.06)));
  parts.push(...quiet([part(rod([LOOSE.x - reach, line, LOOSE.z - 0.04], [LOOSE.x + reach, line, LOOSE.z - 0.04], 0.022, 5), CLOTH.cream)]));
  for (let place = 0; place < count; place++) for (const k of [-0.5, 0.5]) parts.push(...quiet([part(box(0.07, 0.2, 0.06), TIMBER.light, { p: [loosePlace(place, count).x + k, line - 0.05, LOOSE.z - 0.02] })]));
  return parts;
}

/** The shelf the books belong on, with a strip along its edge for the alphabet, and the long low trolley before it. */
function shelf(): Geo[] {
  const { x, z, y, wide } = SHELF;
  const floor = supportHeight(x, z);
  const deep = 0.46;
  const parts: Geo[] = [
    part(box(wide, 0.12, deep), TIMBER.mid, { p: [x, y - 0.06, z] }),
    ...[-1, 1].map((k) => part(box(0.16, y - floor + 0.5, deep), TIMBER.dark, { p: [x + k * (wide / 2 - 0.02), (y + floor + 0.3) / 2, z] })),
    ...quiet([
      part(box(wide - 0.2, 0.5, 0.05), TIMBER.dark, { p: [x, y - 0.36, z + deep / 2 - 0.02] }),
      part(box(wide - 0.2, y - floor - 0.62, 0.06), TIMBER.mid, { p: [x, (y + floor - 0.62) / 2, z - deep / 2 + 0.05] }),
      ...[-1, 1].map((k) => part(ball(0.13, 0), ROOF.gold, { p: [x + k * (wide / 2 - 0.02), y + 0.5, z] })),
    ]),
  ];
  const long = 7.7;
  const under = supportHeight(TROLLEY.x, TROLLEY.z);
  const wheel = 0.17;
  parts.push(
    part(box(long, 0.09, 0.5), TIMBER.light, { p: [TROLLEY.x, TROLLEY.y - 0.045, TROLLEY.z] }),
    ...quiet([
      part(box(long, 0.14, 0.05), ROOF.gold, { p: [TROLLEY.x, TROLLEY.y - 0.05, TROLLEY.z + 0.26] }),
      ...[-1, 1].flatMap((k) => [part(rod([TROLLEY.x + k * (long / 2), TROLLEY.y - 0.05, TROLLEY.z], [TROLLEY.x + k * (long / 2 + 0.16), TROLLEY.y + 0.5, TROLLEY.z], 0.035, 5), TIMBER.dark)]),
      ...[-1, 0, 1].flatMap((k) => [-1, 1].map((side) => at(part(cylinder(wheel, wheel, 0.07, 10), TIMBER.dark), { p: [TROLLEY.x + k * (long / 2 - 0.5), under + wheel, TROLLEY.z + side * 0.2], r: [Math.PI / 2, 0, 0] }))),
    ]),
  );
  return parts;
}

/** The furniture of a game, painted, where it stands in the world. */
export function buildStage(stage: Stage): Geo {
  switch (stage) {
    case "spelling":
      return whole(easel());
    case "rhyming":
      return whole(banners());
    case "shelving":
      return whole(shelf());
    default: {
      const count = Number(stage.slice(-1));
      return whole([...tapestry(count), ...(stage.startsWith("telling") ? looseLine(count) : [])]);
    }
  }
}
