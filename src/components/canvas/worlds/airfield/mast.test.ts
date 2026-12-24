import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { AIRFIELD_SKY } from "@/game/logic/airfieldSite";
import { planeUp } from "@/game/logic/highLow";
import { getWorld } from "@/game/world/worlds";
import { MAST } from "@/game/world/airfield/layout";
import { WAITING_SKY } from "@/game/world/airfield/sites";
import { apart, shown } from "@/test/colours";
import { bounds, corners, type Face, facesOf, floating, holes, inkOn, out, paintedIn, penOf, ready, triangles } from "@/test/models";
import { buildMast, MAST_BOARD, MAST_NUMBERS } from "./mast";
import { GROUND, PAINT, SKY } from "./palette";

const model = buildMast();
const faces = facesOf(model);
const mesh = new THREE.Mesh(model, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
/** The ink on one side of the board at a number's height. */
const inkAt = (n: number, side: 1 | -1): Face[] => faces.filter((face) => face.is(PAINT.ink) && Math.sign(face.looks.z) === side && Math.abs(face.middle.y - planeUp(n)) < MAST_BOARD.high / 2);

describe("the numbered mast beside the tower", () => {
  it("has a board at every hundred up to a thousand, just as high as a plane with that number flies", () => {
    expect(MAST_NUMBERS).toEqual([100, 200, 300, 400, 500, 600, 700, 800, 900, 1000]);
    for (const n of MAST_NUMBERS) {
      for (const side of [1, -1] as const) {
        const { min, max } = bounds(inkAt(n, side).flatMap((face) => [...face.corners]));
        expect((min.y + max.y) / 2, `${n}`).toBeCloseTo(planeUp(n), 1);
        expect(max.y - min.y, `${n}`).toBeGreaterThan(MAST_BOARD.digits);
        // It sits in the middle of the mast, with a margin of its board all round it.
        expect(Math.abs(min.x + max.x) / 2, `${n}`).toBeLessThan(0.1);
        expect(Math.max(-min.x, max.x), `${n}`).toBeLessThan(MAST_BOARD.halfWide);
      }
    }
  });

  it("says each number the right way round, from the south and from the north", () => {
    const { digits: size, weight } = MAST_BOARD;
    for (const n of MAST_NUMBERS) {
      const pen = penOf(String(n), { size, weight });
      for (const side of [1, -1] as const) {
        const on = inkOn(inkAt(n, side));
        expect(pen.filter((p) => !on(side * p.x, planeUp(n) + p.y)), `${n} from ${side > 0 ? "the south" : "the north"}`).toEqual([]);
        // Nothing stands before the writing, the pole least of all.
        const eye = new THREE.Raycaster();
        const hidden = pen.filter((p) => {
          eye.set(new THREE.Vector3(side * p.x + 0.003, planeUp(n) + p.y + 0.002, side * 5), new THREE.Vector3(0, 0, -side));
          return on(side * p.x + 0.003, planeUp(n) + p.y + 0.002) && !faces[eye.intersectObject(mesh)[0].faceIndex!].is(PAINT.ink);
        });
        expect(hidden.length, `${n} from ${side > 0 ? "the south" : "the north"}`).toBe(0);
        // The board shows beside the strokes: it is no block of ink.
        const { min, max } = bounds(inkAt(n, side).flatMap((face) => [...face.corners]));
        const spots = Array.from({ length: 400 }, (_, i) => on(min.x + ((i % 20) / 19) * (max.x - min.x), min.y + (Math.floor(i / 20) / 19) * (max.y - min.y)));
        expect(spots.filter(Boolean).length / spots.length).toBeLessThan(0.6);
      }
    }
  });

  it("can be read from far off: dark ink on pale boards, that show up on the sky and the grass, with the five hundred and the thousand picked out", () => {
    for (const face of [PAINT.white, MAST_BOARD.picked]) expect(apart(PAINT.ink, face)).toBeGreaterThan(0.35);
    for (const behind of [shown(SKY.middle), shown(SKY.horizon), new THREE.Color(GROUND.grass)]) {
      expect(Math.max(apart(PAINT.white, behind), apart(PAINT.navy, behind))).toBeGreaterThan(0.2);
    }
    const boards = (hex: string) => [...new Set(paintedIn(model, hex).map((p) => MAST_NUMBERS.find((n) => Math.abs(p.y - planeUp(n)) < MAST_BOARD.high / 2 + 0.01)))];
    expect(boards(MAST_BOARD.picked)).toEqual([500, 1000]);
    // Between two boards one sees the pole, striped, so that they can be counted from the ground up.
    expect(MAST_BOARD.high).toBeLessThan(planeUp(200) - planeUp(100) - 0.3);
  });

  it("stands on its foot, whole, and is no higher than the map has it", () => {
    ready(model);
    const { min, max } = bounds(corners(model));
    expect(min.y).toBeLessThan(-0.1);
    expect(max.y).toBeLessThan(MAST.height + 0.02);
    expect(max.y).toBeGreaterThan(MAST.height - 0.3);
    expect(floating(model)).toEqual([]);
    expect(holes(model, 700)).toEqual([]);
    expect(triangles(model)).toBeLessThan(3000);
    // Down where Milo walks it is no thicker than the post he goes round.
    expect(Math.max(...corners(model).filter((p) => p.y > 0.42 && p.y < 2).map(out))).toBeLessThan(MAST.radius);
  });

  it("is as wide in the sky as it is drawn, for whoever flies past its numbers", () => {
    const round = AIRFIELD_SKY.rounds.find(({ x, z }) => x === MAST.x && z === MAST.z)!;
    const widest = Math.max(...corners(model).map(out));
    expect(round.radius).toBeGreaterThan(widest);
    expect(round.radius).toBeLessThan(widest + 0.4);
  });

  it("measures for the whole row beside it: the ground is as high there", () => {
    const world = getWorld("airfield");
    for (let x: number = WAITING_SKY.from - 2; x <= WAITING_SKY.to + 2; x += 0.5) expect(Math.abs(world.supportHeight(x, WAITING_SKY.z) - MAST.y), `${x}`).toBeLessThan(0.2);
  });
});
