import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { GREEN } from "@/game/logic/lanternGolf";
import { COASTER } from "@/game/logic/coasterHills";
import { TURNS, tileSquares, type TileKind } from "@/game/logic/stageShapes";
import { apart } from "@/test/colours";
import { bounds as around, corners, paintedIn, reach, triangles } from "@/test/models";
import { GREEN_WALL } from "./landmarks";
import { CREAM, PAINT, STAGE, TILE_COLOURS } from "./palette";
import {
  BALL_LOOK,
  buildAimArrow,
  buildCar,
  buildChute,
  buildDot,
  buildEdge,
  buildFrame,
  buildGolfBall,
  buildHill,
  buildHole,
  buildHoop,
  buildLamp,
  buildLampRing,
  buildLever,
  buildOutline,
  buildPad,
  buildPegs,
  buildPointer,
  buildRim,
  buildRings,
  buildSpin,
  buildSquare,
  buildStart,
  buildStation,
  buildTile,
  CHUTE,
  GATE,
  HILL_COLOURS,
  HOOP,
  PEG,
  RAILS,
  SQUARE,
} from "./pieces";

const TILES: TileKind[] = ["two", "three", "four", "corner", "half"];
const { pitch, step, tallest, lowest, highest } = COASTER;
const bounds = (geometry: THREE.BufferGeometry) => around(corners(geometry));

describe("the coaster's pieces", () => {
  it("makes every hill as high as its steps, striped step by step in its own colour, and as wide as from one hill to the next", () => {
    expect(new Set(HILL_COLOURS).size).toBe(tallest);
    for (let height = 1; height <= tallest; height++) {
      const hill = buildHill(height);
      const box = bounds(hill);
      // The rails run over the top of it, and through the gate its number stands on.
      const rails = Math.max(...corners(hill).filter((c) => Math.abs(c.z) < GATE.out - 0.1).map((c) => c.y));
      expect(rails, `${height}`).toBeGreaterThan(height * step + RAILS.over - 0.03);
      expect(rails, `${height}`).toBeLessThan(height * step + RAILS.over + 0.12);
      expect(box.max.y, `${height}`).toBeCloseTo(height * step + GATE.high + 0.07, 2);
      expect(box.max.x - box.min.x, `${height}`).toBeGreaterThan(pitch - 0.01);
      expect(box.max.x - box.min.x, `${height}`).toBeLessThan(pitch + 0.12);
      expect(paintedIn(hill, HILL_COLOURS[height - 1]).length, `${height}`).toBeGreaterThan(20);
      expect(triangles(hill), `${height}`).toBeLessThan(1250);
    }
  });

  it("joins them: every hill, the start and the station come down to the same height where they meet", () => {
    const railAt = (geometry: THREE.BufferGeometry, x: number) => Math.max(...corners(geometry).filter((c) => Math.abs(c.x - x) < 0.03).map((c) => c.y));
    const low = railAt(buildHill(4), pitch / 2);
    for (const height of [1, 7]) {
      expect(railAt(buildHill(height), pitch / 2), `${height}`).toBeCloseTo(low, 1);
      expect(railAt(buildHill(height), -pitch / 2), `${height}`).toBeCloseTo(low, 1);
    }
    for (const height of [lowest, highest]) expect(railAt(buildStart(height), pitch / 2), `${height}`).toBeCloseTo(low, 1);
    expect(railAt(buildStation(), -pitch / 2)).toBeCloseTo(low, 1);
  });

  it("has a golden line for a lit hill, outside its boards and rails and wide enough to be seen from far off", () => {
    for (let height = 1; height <= tallest; height++) {
      const line = buildOutline(height);
      const box = bounds(line);
      // From one dip to the next, over the rails at the top, and clear of the number that stands on the gate.
      expect(box.min.x, `${height}`).toBeLessThan(-pitch / 2 + 0.35);
      expect(box.max.x, `${height}`).toBeGreaterThan(pitch / 2 - 0.35);
      expect(box.max.x - box.min.x, `${height}`).toBeLessThan(pitch);
      expect(box.max.y, `${height}`).toBeGreaterThan(height * step + RAILS.over + 0.4);
      expect(box.max.y, `${height}`).toBeLessThan(height * step + GATE.high - 0.4);
      // Along the front of the deck as well. Over the rails it is behind the boards and the numbers, so that the number of a hill that stands there now can still be read.
      const [front, back] = [corners(line).filter((c) => c.z > 0), corners(line).filter((c) => c.z <= 0)];
      const boards = paintedIn(buildHill(height), HILL_COLOURS[height - 1]).map((c) => c.z);
      expect(Math.max(...back.map((c) => c.z)), `${height}`).toBeLessThan(Math.min(...boards));
      expect(Math.min(...front.map((c) => c.z)), `${height}`).toBeGreaterThan(Math.max(...boards));
      expect(Math.min(...front.map((c) => c.y)), `${height}`).toBeLessThan(0.02);
      expect(Math.max(...front.map((c) => c.y)), `${height}`).toBeLessThan(0.45);
      const [gold, dark] = [PAINT.sun, PAINT.plum].map((colour) => paintedIn(line, colour).filter((c) => c.z <= 0));
      const rail = (x: number) => (height * step * (1 + Math.cos((Math.PI * x) / (pitch / 2)))) / 2 + RAILS.over;
      for (const c of [...gold, ...dark]) expect(c.y, `${height}: ${c.x}`).toBeGreaterThan(rail(c.x) + 0.04);
      // It keeps the same way off the rails on the steep sides as at the top.
      const off = (c: THREE.Vector3) => Math.min(...Array.from({ length: 201 }, (_, k) => (k / 200 - 0.5) * pitch).map((x) => Math.hypot(c.x - x, c.y - rail(x))));
      const side = gold.filter((c) => Math.abs(Math.abs(c.x) - pitch / 4) < 0.3).map(off);
      expect(Math.min(...side), `${height}`).toBeGreaterThan(0.08);
      expect(Math.max(...side), `${height}`).toBeGreaterThan(0.45);
      expect(Math.max(...side), `${height}`).toBeLessThan(0.53);
      // At the top it is 35 centimetres of gold, with a dark line over it: the fifth hill is of the same gold.
      const over = (list: THREE.Vector3[]) => list.filter((c) => Math.abs(c.x) < 0.01).map((c) => c.y);
      expect(Math.max(...over(gold)) - Math.min(...over(gold)), `${height}`).toBeGreaterThan(0.35);
      expect(Math.max(...over(dark)), `${height}`).toBeGreaterThan(Math.max(...over(gold)) + 0.05);
      expect(triangles(line), `${height}`).toBeLessThan(260);
    }
    expect(apart(PAINT.sun, PAINT.plum)).toBeGreaterThan(0.4);
  });

  it("raises the start by a step for a step", () => {
    const tops = Array.from({ length: highest - lowest + 1 }, (_, i) => {
      const start = buildStart(lowest + i);
      expect(triangles(start)).toBeLessThan(1500);
      return Math.max(...corners(start).filter((c) => Math.abs(c.x) < 0.05).map((c) => c.y));
    });
    for (let i = 1; i < tops.length; i++) expect(tops[i] - tops[i - 1]).toBeCloseTo(step, 2);
  });

  it("has a car that is open at the top and stands on the rails, with room between hills", () => {
    const { solid, glow } = buildCar();
    const box = bounds(solid);
    expect(box.min.y).toBeGreaterThan(-0.02);
    expect(box.max.y).toBeLessThan(1);
    expect(box.max.z - box.min.z).toBeLessThan(2);
    // Nothing over the seat.
    expect(corners(solid).filter((c) => Math.abs(c.x) < 0.2 && Math.abs(c.z) < 0.2 && c.y > 0.55)).toHaveLength(0);
    expect(triangles(solid) + triangles(glow)).toBeLessThan(900);
    expect(triangles(buildStation())).toBeLessThan(1300);
  });
});

describe("the lantern golf's pieces", () => {
  it("draws its rings a push apart round the ball, inside the walls and clear of the mill", () => {
    for (const x of [-3.6, 0, 1.2, 3.6]) {
      const rings = corners(buildRings({ x, z: 4.4 }, 7, 0));
      expect(rings.length).toBeGreaterThan(100);
      for (const c of rings) {
        const far = Math.hypot(c.x - x, c.z - 4.4);
        expect(Math.abs(far / GREEN.step - Math.round(far / GREEN.step)), `${x}: ${c.x} ${c.z}`).toBeLessThan(0.09);
        expect(Math.max(Math.abs(c.x), Math.abs(c.z))).toBeLessThan(GREEN.half + 0.001);
        expect(Math.hypot(c.x, c.z)).toBeGreaterThan(GREEN.mill - 0.001);
      }
      expect(new Set(rings.map((c) => Math.round(Math.hypot(c.x - x, c.z - 4.4) / GREEN.step))).size).toBe(7);
    }
  });

  it("draws the rings of the last round round the mill, from where the ball comes out", () => {
    const first = GREEN.mill + GREEN.ball;
    const fars = corners(buildRings({ x: 0, z: 0 }, 3, first)).map((c) => (Math.hypot(c.x, c.z) - first) / GREEN.step);
    for (const far of fars) expect(Math.abs(far - Math.round(far))).toBeLessThan(0.09);
    expect(new Set(fars.map(Math.round))).toEqual(new Set([1, 2, 3]));
  });

  it("has a chute that looks one way only, round the foot of the mill, and lies low enough for the ball to roll out over", () => {
    const chute = buildChute();
    const box = bounds(chute);
    expect(box.max.z).toBeCloseTo(CHUTE.reach, 1);
    expect(-box.min.z).toBeLessThan(CHUTE.round + 0.05);
    expect(box.max.x).toBeLessThan(CHUTE.round + 0.05);
    const floor = corners(chute).filter((c) => Math.abs(c.x) < 0.12 && c.z > CHUTE.round);
    expect(floor.length).toBeGreaterThan(3);
    for (const c of floor) expect(c.y).toBeLessThan(0.12);
    expect(triangles(chute)).toBeLessThan(700);
  });

  it("shows which way the mill turns by arrows between the four ways the chute can look, the same after every quarter turn", () => {
    for (const way of [1, -1] as const) {
      const points = corners(buildSpin(way));
      expect(triangles(buildSpin(way))).toBeLessThan(500);
      for (const c of points) {
        const quarter = ((Math.atan2(c.x, c.z) / (Math.PI / 2)) % 1 + 1) % 1;
        expect(quarter, `${way}`).toBeGreaterThan(0.12);
        expect(quarter, `${way}`).toBeLessThan(0.88);
      }
    }
    // Seen from above, an arrow is widest just behind its tip, which is ahead: to the right as seen from above is towards smaller angles.
    const headOf = (way: 1 | -1) => {
      const near = corners(buildSpin(way)).filter((c) => c.x > 0 && c.z > 0);
      const widest = [...near].sort((a, b) => Math.hypot(b.x, b.z) - Math.hypot(a.x, a.z))[0];
      return Math.atan2(widest.x, widest.z) - Math.PI / 4;
    };
    expect(Math.sign(headOf(1))).toBe(-1);
    expect(Math.sign(headOf(-1))).toBe(1);
  });

  it("has a golden ring for the lamp that is meant, wide enough to be seen from far off and clear of the lamps beside it", () => {
    const [gold, dark] = [PAINT.sun, PAINT.plum].map((colour) => paintedIn(buildLampRing(), colour).map((c) => Math.hypot(c.x, c.z)));
    expect(Math.min(...gold)).toBeGreaterThan(0.21 * 1.55 + 0.03);
    expect(Math.max(...gold) - Math.min(...gold)).toBeGreaterThan(0.2);
    // A dark line goes round the outside, for it lies on orange and cream.
    expect(Math.max(...dark)).toBeGreaterThan(Math.max(...gold) + 0.05);
    expect(Math.max(...dark)).toBeLessThan(1.5 - 0.21 * 1.1 - 0.3);
    const lying = bounds(buildLampRing());
    expect(lying.min.y).toBeGreaterThan(0);
    expect(lying.max.y).toBeLessThan(0.12);
    expect(triangles(buildLampRing())).toBeLessThan(400);
  });

  it("keeps the small things small: a lamp on the wall, the ball, the hole with its flag, the arrow and the dots", () => {
    for (const [name, geometry, most] of [["lamp", buildLamp(), 260], ["ball", buildGolfBall(), 200], ["hole", buildHole(), 320], ["arrow", buildAimArrow(), 60], ["dot", buildDot(), 24], ["pointer", buildPointer(), 200]] as const) {
      expect(triangles(geometry), name).toBeLessThan(most);
    }
    expect(bounds(buildLamp()).max.x).toBeLessThan(GREEN_WALL.thick + 0.12);
    expect(bounds(buildGolfBall()).min.y).toBeCloseTo(0, 2);
    expect(BALL_LOOK.radius).toBeGreaterThanOrEqual(GREEN.ball);
    // A dark rim lies round it on the felt, or a pale ball would be lost on the pale stripes.
    const rim = paintedIn(buildGolfBall(), PAINT.plum);
    expect(reach(rim)).toBeGreaterThan(BALL_LOOK.radius + 0.06);
    expect(around(rim).max.y).toBeLessThan(0.02);
    // The arrow lies on the green, begins outside the ball and points along +z.
    const arrow = bounds(buildAimArrow());
    expect(arrow.max.y).toBeLessThan(0.1);
    expect(arrow.min.z).toBeGreaterThan(BALL_LOOK.radius + 0.1);
    expect(Math.abs(arrow.min.x + arrow.max.x)).toBeLessThan(1e-6);
  });
});

describe("the hoop toss's pieces", () => {
  it("has four pegs a hoop fits over, tall enough for every hoop there can be, with room between them", () => {
    expect(PEG.at).toHaveLength(4);
    expect(PEG.tall).toBeGreaterThan(9 * HOOP.thick + 0.1);
    for (let i = 1; i < 4; i++) expect(PEG.at[i] - PEG.at[i - 1]).toBeGreaterThan(HOOP.radius * 2 + HOOP.thick + 0.2);
    expect(PEG.thick).toBeLessThan(HOOP.radius - HOOP.thick);
    const { solid } = buildPegs();
    expect(solid.reduce((sum, g) => sum + triangles(g), 0)).toBeLessThan(1900);
    const hoop = bounds(buildHoop());
    expect(hoop.max.x).toBeCloseTo(HOOP.radius + HOOP.thick / 2, 1);
    expect(hoop.max.y - hoop.min.y).toBeCloseTo(HOOP.thick, 1);
    expect(Math.abs(hoop.min.y)).toBeLessThan(0.02);
    expect(triangles(buildHoop())).toBeLessThan(260);
  });
});

describe("the big wheel's pieces", () => {
  it("has a lever that stands in its box, and a ring to frame a cabin with", () => {
    expect(triangles(buildLever())).toBeLessThan(200);
    expect(bounds(buildLever()).min.y).toBeLessThan(0.01);
    expect(triangles(buildFrame())).toBeLessThan(500);
    // The ring is open: nothing of it is before the cabin and its rider.
    for (const c of corners(buildFrame())) expect(Math.hypot(c.x, c.y)).toBeGreaterThan(1.2);
  });
});

describe("the stage's tiles", () => {
  /** The faces of a model that look up, by the square of the tile they are over. */
  const over = (geometry: THREE.BufferGeometry, x: number, z: number) => {
    const ray = new THREE.Raycaster(new THREE.Vector3(x, 5, z), new THREE.Vector3(0, -1, 0));
    return ray.intersectObject(new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }))).length > 0;
  };

  it("covers just the squares the rules say, whichever way a tile is turned", () => {
    for (const kind of TILES) {
      for (let turn = 0; turn < TURNS[kind]; turn++) {
        const squares = tileSquares(kind, turn);
        const [wide, deep] = [Math.max(...squares.map((s) => s.x)) + 1, Math.max(...squares.map((s) => s.z)) + 1];
        for (const build of [buildTile, buildPad]) {
          const tile = build(kind).applyMatrix4(new THREE.Matrix4().makeRotationY((-turn * Math.PI) / 2));
          for (let z = 0; z < deep; z++) {
            for (let x = 0; x < wide; x++) {
              const part = squares.find((s) => s.x === x && s.z === z)?.part ?? 0;
              // The four quarters of a square, a little way in from the middle of each side.
              for (const [bit, dx, dz] of [[1, 0, -0.27], [2, 0.27, 0], [4, 0, 0.27], [8, -0.27, 0]] as const) {
                const at = [(x + 0.5 - wide / 2 + dx) * SQUARE + 0.003, (z + 0.5 - deep / 2 + dz) * SQUARE + 0.004] as const;
                expect(over(tile, ...at), `${kind} ${turn}: ${x},${z} ${bit}`).toBe((part & bit) !== 0);
              }
            }
          }
        }
      }
    }
  });

  it("keeps inside its squares, so that tiles lie side by side", () => {
    for (const kind of TILES) {
      const squares = tileSquares(kind, 0);
      const box = bounds(buildTile(kind));
      const wide = (Math.max(...squares.map((s) => s.x)) + 1) * SQUARE;
      const deep = (Math.max(...squares.map((s) => s.z)) + 1) * SQUARE;
      expect(box.max.x - box.min.x, kind).toBeLessThan(wide);
      expect(box.max.x - box.min.x, kind).toBeGreaterThan(wide - 0.12);
      expect(box.max.z - box.min.z, kind).toBeLessThan(deep);
      expect(box.min.y, kind).toBeCloseTo(0, 2);
      expect(triangles(buildTile(kind)), kind).toBeLessThan(700);
      // The rim that lights up goes round it on the outside.
      const rim = bounds(buildRim(kind));
      expect(rim.max.x, kind).toBeGreaterThan(box.max.x);
      expect(triangles(buildRim(kind)), kind).toBeLessThan(120);
    }
  });

  it("has a line to go round the tile in hand that is seen over every tile, over the dark holes and over the boards", () => {
    for (const kind of TILES) {
      const edge = buildEdge(kind);
      const [box, tile] = [bounds(edge), bounds(buildTile(kind))];
      // All of it that shows lies outside the tile, and it leaves the tile's face free.
      for (const side of ["x", "z"] as const) {
        expect(box.max[side] - tile.max[side], kind).toBeGreaterThan(0.08);
        // The points of a triangle reach further, as points do.
        expect(box.max[side] - tile.max[side], kind).toBeLessThan(kind === "half" ? 0.32 : 0.18);
      }
      const squares = tileSquares(kind, 0);
      const middle = (n: number, of: "x" | "z") => (n + (kind === "half" ? 0.31 : 0.5) - (Math.max(...squares.map((s) => s[of])) + 1) / 2) * SQUARE;
      for (const s of squares) expect(over(edge, middle(s.x, "x"), middle(s.z, "z")), kind).toBe(false);
      expect(triangles(edge), kind).toBeLessThan(80);
      // Pale next to the tile and dark round that: one of the two is seen on whatever lies below.
      const [pale, dark] = [paintedIn(edge, CREAM), paintedIn(edge, PAINT.plum)];
      expect(around(dark).max.x, kind).toBeGreaterThan(around(pale).max.x + 0.02);
      for (const under of [...Object.values(TILE_COLOURS), "#4b3680", STAGE.board, STAGE.boardDeep]) expect(Math.max(apart(CREAM, under), apart(PAINT.plum, under)), `${kind} over ${under}`).toBeGreaterThan(0.25);
    }
  });

  it("has a dark square and a dark half square where the floor is missing", () => {
    for (const half of [false, true]) {
      const square = buildSquare(half);
      expect(triangles(square)).toBeLessThan(40);
      expect(bounds(square).max.y).toBeLessThan(0.05);
      expect(over(square, -0.3, -0.3)).toBe(true);
      expect(over(square, 0.3, 0.32)).toBe(!half);
    }
  });
});
