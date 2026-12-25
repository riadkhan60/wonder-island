/**
 * What stops Milo at the buildings of Skylark Airfield, worked out away from
 * the drawing. The roofs of the hangars have a shell of their own, which he
 * can come down on (`hangarShell`), and the hat boxes are steps.
 */
import {
  BIG_FAN,
  CARGO_PLANE,
  FAN_GRILLE,
  HOME,
  LIGHTHOUSE,
  MAST,
  NEST_TREE,
  PARASOLS,
  PARKED_PLANES,
  STRIPED_TENTS,
  TERMINAL,
  TERMINAL_HOUSE,
  type TentSpec,
  TOWER,
  WINDMILL,
  WINDSOCK,
} from "@/game/world/airfield/layout";
import { getScenery, TREE_SIZE } from "@/game/world/airfield/scenery";
import { HANGAR, HANGARS } from "@/game/world/airfield/sites";
import { terrainHeight } from "@/game/world/airfield/terrain";
import { beside, block, drum, rooted, type Solid } from "../../lib/solids";
import { CABIN } from "./buildings";
import { FREIGHTER, FREIGHTER_WINGS } from "./cargo";
import { HANGAR_WALL } from "./hangar";
import { MAST_POLE } from "./mast";
import { hangarPlace } from "./places";
import { parkedPlace } from "./planeRide";
import { COCKPIT, PROPELLER } from "./planes";
import { placePoint, type Place as PlanePlace } from "../peaks/rides";
import { spiralSolids } from "./spiral";
import { TENT, TENT_SIDES } from "./tents";

/** The trunks of all the trees, as tall as Milo can come near on foot. */
export const buildTrunks = (): Solid[] => getScenery().trees.map((tree) => rooted("tree", tree, TREE_SIZE[tree.kind].trunk * tree.scale, 3, terrainHeight));

/** One wing of the cargo plane, up in the air: he can come down on it from the sky. */
function cargoWing(side: number): Solid {
  const { reach, halfDeep, top, thick } = FREIGHTER_WINGS;
  const across = (FREIGHTER.halfWide + reach) / 2;
  return { ...block("cargo", CARGO_PLANE, side * across, 0, reach - across, halfDeep, top), half: thick / 2, y: CARGO_PLANE.y + top - thick / 2 };
}

/** What there is to stand on that does not reach down to the ground, or hardly stands over it: the grille over the Big Fan, and the wings of the cargo plane. */
export const buildFloors = (): Solid[] => [drum("fan", BIG_FAN, FAN_GRILLE.radius, FAN_GRILLE.top - BIG_FAN.y), ...[-1, 1].map(cargoWing)];

/** The walls of a tent, as high as its roof begins: that is a shell of its own (`tentShell`). */
function tentSolids(tent: TentSpec): Solid[] {
  const { walls, up } = TENT;
  if (tent.id === "round") return [drum("tent", tent, walls, up)];
  /** How far the middle of a side is from the middle of the tent, and half the length of a side. */
  const sides = TENT_SIDES[tent.id];
  const [near, long] = [walls * Math.cos(Math.PI / sides), walls * Math.sin(Math.PI / sides)];
  if (tent.id === "square") return [block("tent", tent, 0, 0, near, near, up)];
  // Three walls, and a post in each of the corners that they leave open.
  const thick = 0.2;
  const turned = (i: number) => ({ ...tent, yaw: tent.yaw + (i / sides) * Math.PI * 2 });
  return [
    ...[0, 1, 2].map((i) => block("tent", turned(i), 0, near - thick, long - 0.25, thick, up)),
    ...[0.5, 1.5, 2.5].map((i) => drum("tent", beside(turned(i), 0, walls - 0.24), 0.13, up)),
  ];
}

/** A plane as it stands about, a little to one side where the ground slopes: he can hop up on its wings, which are higher at their ends, and on its back. */
export function planeSolids(plane: PlanePlace): Solid[] {
  const [, axle, nose] = PROPELLER.at;
  const part = (across: number, out: number, halfWide: number, halfDeep: number, height: number) => {
    const top = placePoint(plane, [across, height, out]);
    return block("plane", { ...top, y: plane.y, yaw: plane.yaw }, 0, 0, halfWide, halfDeep, top.y - plane.y);
  };
  return [
    ...[-1, 1].flatMap((side) => [part(side * 0.6, 0.1, 0.6, 0.5, 0.76), part(side * 1.6, 0.1, 0.4, 0.4, 0.85)]),
    // The body ahead of the hole for the pilot and behind it, and the hole itself, which is too snug for him.
    part(0, 0.83, 0.54, 0.57, 1.16),
    part(0, -0.98, 0.42, 0.42, 1.14),
    part(0, COCKPIT.z, 0.5, 0.49, COCKPIT.rim),
    // The tail, the fin on top of it, and the round the propeller goes.
    part(0, -1.62, 0.82, 0.26, 1.12),
    part(0, -1.5, 0.07, 0.42, 1.8),
    part(0, nose, PROPELLER.radius, 0.06, axle + PROPELLER.radius),
  ];
}

/** All that always stands there. */
export function buildStanding(): Solid[] {
  const { halfLength, halfWidth } = TERMINAL_HOUSE;
  const house = { ...TERMINAL, x: TERMINAL_HOUSE.x, z: TERMINAL_HOUSE.z };
  /** The corners of the terminal are round. */
  const corner = 1.6;
  const { door, wing } = CABIN;
  return [
    drum("tower", TOWER, 2.06, TOWER.height),
    // The terminal: a cross of two blocks with a drum in each corner, and the flowers under its windows.
    block("terminal", house, 0, 0, halfLength - corner, halfWidth + 0.1, 5),
    block("terminal", house, 0, 0, halfLength + 0.02, halfWidth - corner, 5),
    ...[-1, 1].flatMap((side) => [-1, 1].map((end) => drum("terminal", beside(house, end * (halfLength - corner), side * (halfWidth - corner)), corner + 0.02, 5))),
    ...[-1, 1].map((side) => block("terminal", house, side * 2.75, halfWidth + 0.16, 1.15, 0.16, 1)),
    ...PARASOLS.map((table) => drum("parasol", table, table.radius, table.height)),
    drum("windmill", WINDMILL, 2.3, WINDMILL.height),
    drum("lighthouse", LIGHTHOUSE, 2.5, LIGHTHOUSE.height),
    drum("pine", NEST_TREE, 1.05, NEST_TREE.height),
    // Milo's home: its body, its narrower tail, the doorway in its side and the two posts of its porch.
    block("home", HOME, 0.75, -0.38, 1.95, 1.2, 3),
    block("home", HOME, -1.6, -0.38, 0.45, 0.72, 3),
    block("home", HOME, door, 0.65, 0.74, 0.55, wing.up),
    ...[-1, 1].map((side) => drum("home", beside(HOME, door + side * 1.05, 2.12), 0.1, wing.up)),
    ...STRIPED_TENTS.flatMap(tentSolids),
    ...spiralSolids(),
    drum("windsock", WINDSOCK, WINDSOCK.radius, WINDSOCK.height),
    // The mast with its foot, and the cargo plane as if she stood on the ground: there is no room for him under her.
    drum("mast", MAST, MAST_POLE.foot, MAST.height),
    drum("mast", MAST, MAST_POLE.plinth, 0.5),
    block("cargo", CARGO_PLANE, 0, 0, FREIGHTER.halfWide, FREIGHTER.straight + 0.75, FREIGHTER.top),
    // The low walls the hangars stand on.
    ...HANGARS.flatMap((hangar) => [-1, 1].map((side) => block("hangar", { ...hangarPlace(hangar), yaw: 0 }, 0, side * HANGAR_WALL.out, HANGAR.halfLength - 0.05, HANGAR_WALL.half, HANGAR_WALL.top))),
  ];
}

/** All that stops him on any day: what always stands there, and the friends' planes. */
export const buildSolids = (): Solid[] => [...buildStanding(), ...PARKED_PLANES.flatMap(({ id }) => planeSolids(parkedPlace(id)))];
