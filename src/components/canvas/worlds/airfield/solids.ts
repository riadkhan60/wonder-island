/**
 * What stops Milo at the buildings of Skylark Airfield, worked out away from
 * the drawing. The roofs of the hangars have a shell of their own, which he
 * can come down on (`hangarShell`), and the hat boxes are steps.
 */
import { HOME, LIGHTHOUSE, NEST_TREE, PARASOLS, TERMINAL, TERMINAL_HOUSE, TOWER, WINDMILL } from "@/game/world/airfield/layout";
import { HANGAR, HANGARS } from "@/game/world/airfield/sites";
import { beside, block, drum, type Solid } from "../../lib/solids";
import { CABIN } from "./buildings";
import { HANGAR_WALL } from "./hangar";
import { hangarPlace } from "./places";

export function buildSolids(): Solid[] {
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
    // The low walls the hangars stand on.
    ...HANGARS.flatMap((hangar) => [-1, 1].map((side) => block("hangar", { ...hangarPlace(hangar), yaw: 0 }, 0, side * HANGAR_WALL.out, HANGAR.halfLength - 0.05, HANGAR_WALL.half, HANGAR_WALL.top))),
  ];
}
