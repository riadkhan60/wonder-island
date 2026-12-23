/**
 * The helper robots of the city: four small round machines, each busy all day
 * at a place of its own. One sweeps the paving by Switch Square, one waters
 * the plants of the Glass Garden, one holds the letters ready at the Letter
 * House, and one waves a flag where the race begins. They are no taller than
 * Milo, they stand on one broad foot and stay where they are, and they rock
 * and turn slowly at their work: each is a single piece, moved as a whole.
 * They are modelled standing on nothing and looking south (+z).
 */
import * as THREE from "three";
import { HELPERS, type HelperTask } from "@/game/world/city/layout";
import { at, ball, box, cylinder, merge, paint, part, rod, torus, tube, turned, type Vec3 } from "../../lib/geometry";
import type { Geo } from "./kit";
import { BRASS, ENAMEL, HELPER_PAINT, ROBOT_PAINT, STEEL, WALL, WOOD } from "./palette";

/** How high a helper is to the lamp on its head, and how far round its foot reaches. */
export const HELPER = { high: 1.2, foot: 0.4 } as const;

const TO_SOUTH: Vec3 = [Math.PI / 2, 0, 0];

/** The robot itself, without its arms: a broad foot, a round coat with a dial, and a round head with two eyes and a smile. */
function robot(coat: string): Geo[] {
  return [
    paint(turned([[HELPER.foot, 0], [HELPER.foot, 0.07], [0.3, 0.13]], 12), STEEL.dark),
    paint(turned([[0.26, 0.12], [0.35, 0.26], [0.34, 0.46], [0.22, 0.64], [0.1, 0.72]], 12), coat),
    part(torus(0.345, 0.024, 12, 3), HELPER_PAINT.trim, { p: [0, 0.34, 0], r: TO_SOUTH }),
    part(cylinder(0.09, 0.1, 0.04, 8), HELPER_PAINT.face, { p: [0, 0.5, 0.3], r: [Math.PI / 2 + 0.2, 0, 0] }),
    paint(turned([[0.1, 0.7], [0.26, 0.77], [0.285, 0.9], [0.22, 1.02], [0, 1.07]], 12), coat),
    // A pale plate for its face, let into the head like a porthole.
    part(cylinder(1, 1.06, 1, 12), HELPER_PAINT.face, { p: [0, 0.89, 0.235], r: TO_SOUTH, s: [0.21, 0.1, 0.125] }),
    ...[-1, 1].flatMap((side) => [
      part(cylinder(0.044, 0.048, 0.03, 8), ROBOT_PAINT.eye, { p: [side * 0.085, 0.915, 0.29], r: TO_SOUTH, s: [1, 1, 1.25] }),
      part(ball(0.017, 0), ROBOT_PAINT.shine, { p: [side * 0.085 + 0.016, 0.938, 0.303] }),
      part(cylinder(0.05, 0.065, 0.06, 6), STEEL.light, { p: [side * 0.29, 0.9, 0], r: [0, 0, (-side * Math.PI) / 2] }),
    ]),
    part(torus(0.05, 0.012, 5, 3, Math.PI), ROBOT_PAINT.eye, { p: [0, 0.855, 0.288], r: [0, 0, Math.PI] }),
    part(rod([0, 1.06, 0], [0, 1.15, 0], 0.014, 4), STEEL.dark),
    part(ball(0.05, 0), ROBOT_PAINT.lamp, { p: [0, HELPER.high - 0.05, 0] }),
  ];
}

/** An arm from its shoulder to a round mitten. */
const arm = (...points: Vec3[]): Geo[] => [paint(tube(points.map((p) => ({ p, r: 0.044 })), 4, 1), STEEL.mid), part(ball(0.078, 0), HELPER_PAINT.hand, { p: points[points.length - 1] })];

/** The flag: how wide and high it is, the height of its middle, and how many squares there are to it. */
const FLAG = { wide: 0.6, high: 0.42, y: 1.38, across: 4, down: 3 } as const;

/** What each helper has in its hands, and the arms that hold it. */
const TOOLS: Readonly<Record<HelperTask, () => Geo[]>> = {
  // A broom before it, held in both hands.
  sweep: () => [
    ...arm([-0.3, 0.6, 0.04], [-0.33, 0.6, 0.22], [-0.05, 0.72, 0.4]),
    ...arm([0.3, 0.6, 0.04], [0.32, 0.48, 0.24], [0.04, 0.5, 0.5]),
    part(rod([-0.08, 0.92, 0.31], [0.1, 0.14, 0.66], 0.024, 6), WOOD.mid),
    part(box(0.42, 0.07, 0.11), WOOD.dark, { p: [0.105, 0.15, 0.68] }),
    part(box(0.4, 0.12, 0.09), BRASS.mid, { p: [0.105, 0.065, 0.69] }),
  ],
  // A watering can with its long spout forward.
  water: () => [
    ...arm([-0.3, 0.6, 0.04], [-0.36, 0.52, 0.22], [-0.16, 0.5, 0.42]),
    ...arm([0.3, 0.6, 0.04], [0.36, 0.52, 0.22], [0.16, 0.5, 0.42]),
    paint(at(turned([[0, 0], [0.15, 0], [0.13, 0.25], [0, 0.25]], 8), { p: [0, 0.38, 0.46] }), ENAMEL.blue),
    part(rod([0, 0.46, 0.56], [0, 0.66, 0.86], 0.026, 6), ENAMEL.blue),
    part(cylinder(0.07, 0.035, 0.05, 6), BRASS.light, { p: [0, 0.68, 0.88], r: [0.95, 0, 0] }),
    part(torus(0.1, 0.018, 6, 3), BRASS.light, { p: [0, 0.68, 0.46], r: [0, Math.PI / 2, 0] }),
  ],
  // A pile of letters on both hands, none laid quite straight.
  post: () => [
    ...arm([-0.3, 0.6, 0.04], [-0.38, 0.46, 0.2], [-0.15, 0.44, 0.42]),
    ...arm([0.3, 0.6, 0.04], [0.38, 0.46, 0.2], [0.15, 0.44, 0.42]),
    ...HELPER_PAINT.letters.map((colour, i) => part(box(0.36, 0.045, 0.25), colour, { p: [Math.sin(i * 2.1) * 0.02, 0.51 + i * 0.05, 0.46], r: [0, Math.sin(i * 3.3) * 0.16, 0] })),
    part(box(0.09, 0.012, 0.09), ENAMEL.red, { p: [0, 0.51 + HELPER_PAINT.letters.length * 0.05 - 0.022, 0.46], r: [0, 0.7, 0] }),
  ],
  // A chequered flag held high in one hand; the other rests on its side.
  flag: () => [
    ...arm([0.3, 0.6, 0.02], [0.44, 0.7, 0.08], [0.44, 0.92, 0.12]),
    ...arm([-0.3, 0.6, 0.02], [-0.45, 0.5, 0.04], [-0.35, 0.34, 0.12]),
    part(rod([0.44, 0.78, 0.12], [0.44, 1.62, 0.12], 0.02, 6), BRASS.mid),
    part(ball(0.036, 0), BRASS.light, { p: [0.44, 1.64, 0.12] }),
    part(box(FLAG.wide, FLAG.high, 0.014), WALL.cream, { p: [0.45 + FLAG.wide / 2, FLAG.y, 0.12] }),
    // Every other square of it is dark, on both sides.
    ...Array.from({ length: FLAG.across * FLAG.down }, (_, i) => [i % FLAG.across, Math.floor(i / FLAG.across)] as const)
      .filter(([col, row]) => (col + row) % 2 === 0)
      .map(([col, row]) =>
        part(box(FLAG.wide / FLAG.across, FLAG.high / FLAG.down, 0.022), HELPER_PAINT.square, {
          p: [0.45 + ((col + 0.5) * FLAG.wide) / FLAG.across, FLAG.y + FLAG.high / 2 - ((row + 0.5) * FLAG.high) / FLAG.down, 0.12],
        }),
      ),
  ],
};

/** A helper with what it works with. */
export const buildHelper = (task: HelperTask): Geo => merge([...robot(HELPER_PAINT.coats[task]), ...TOOLS[task]()]);

/** How each moves at its work: how far it turns either way, leans forward and rocks from side to side, and how quickly, in radians and radians a second. */
const WORK: Readonly<Record<HelperTask, { turn: number; lean: number; rock: number; pace: number }>> = {
  sweep: { turn: 0.5, lean: 0.05, rock: 0.03, pace: 1.5 },
  water: { turn: 0.3, lean: 0.12, rock: 0, pace: 0.7 },
  post: { turn: 0.35, lean: 0.03, rock: 0.02, pace: 0.6 },
  flag: { turn: 0.16, lean: 0, rock: 0.09, pace: 1.7 },
};

const euler = new THREE.Euler();

/** How the helper at a place stands after so many seconds. It leans twice for each turn there and back, and keeps its foot where it is. */
export function helperAt(index: number, seconds: number, into: THREE.Matrix4): THREE.Matrix4 {
  const { x, y, z, yaw, task } = HELPERS[index];
  const { turn, lean, rock, pace } = WORK[task];
  const beat = seconds * pace + index * 1.7;
  euler.set((lean * (1 - Math.cos(beat * 2))) / 2, yaw + turn * Math.sin(beat), rock * Math.sin(beat), "YXZ");
  return into.makeRotationFromEuler(euler).setPosition(x, y, z);
}
