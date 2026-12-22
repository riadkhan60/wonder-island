import { describe, expect, it } from "vitest";
import { BRIDGES } from "@/game/world/harbour/layout";
import { HILL, PATHS, ROAD_HALF, SPAWN } from "@/game/world/harbour/sites";
import { pathDistance } from "@/game/world/harbour/terrain";
import { bridgeLocal } from "@/game/world/props";
import type { Point2 } from "@/game/world/types";
import { buildRoads } from "./roads";

/** A triangle of a sett, seen from above. */
type Flat = readonly [Point2, Point2, Point2];

const flats: Flat[] = (() => {
  const geometry = buildRoads();
  const at = geometry.attributes.position;
  const index = geometry.index;
  const corner = (i: number): Point2 => {
    const k = index ? index.getX(i) : i;
    return { x: at.getX(k), z: at.getZ(k) };
  };
  return Array.from({ length: (index ? index.count : at.count) / 3 }, (_, t): Flat => [corner(t * 3), corner(t * 3 + 1), corner(t * 3 + 2)]);
})();

/** The setts by the squares of ground, two metres each way, that they reach into. */
const SQUARE = 2;
const squareOf = (v: number) => Math.floor(v / SQUARE);
const near = new Map<string, Flat[]>();
for (const flat of flats) {
  const [xs, zs] = [flat.map((p) => p.x), flat.map((p) => p.z)];
  for (let i = squareOf(Math.min(...xs) - 0.2); i <= squareOf(Math.max(...xs) + 0.2); i++) {
    for (let k = squareOf(Math.min(...zs) - 0.2); k <= squareOf(Math.max(...zs) + 0.2); k++) {
      const key = `${i},${k}`;
      near.set(key, [...(near.get(key) ?? []), flat]);
    }
  }
}

/** How far a point is from a triangle: nothing inside it. */
function away(flat: Flat, p: Point2): number {
  let least = Infinity;
  let inside = true;
  for (let i = 0; i < 3; i++) {
    const [a, b, c] = [flat[i], flat[(i + 1) % 3], flat[(i + 2) % 3]];
    const side = (q: Point2) => (q.x - a.x) * (b.z - a.z) - (q.z - a.z) * (b.x - a.x);
    if (side(p) * side(c) < 0) inside = false;
    const t = Math.min(1, Math.max(0, ((p.x - a.x) * (b.x - a.x) + (p.z - a.z) * (b.z - a.z)) / ((b.x - a.x) ** 2 + (b.z - a.z) ** 2)));
    least = Math.min(least, Math.hypot(a.x + (b.x - a.x) * t - p.x, a.z + (b.z - a.z) * t - p.z));
  }
  return inside ? 0 : least;
}

/** Whether two triangles lie over each other by more than a hair. */
function overlap(a: Flat, b: Flat): boolean {
  const HAIR = 2e-3;
  return [[a, b], [b, a]].every(([one, other]) =>
    [0, 1, 2].every((i) => {
      const [p, q, r] = [one[i], one[(i + 1) % 3], one[(i + 2) % 3]];
      const long = Math.hypot(q.x - p.x, q.z - p.z);
      const side = (s: Point2) => ((s.x - p.x) * (q.z - p.z) - (s.z - p.z) * (q.x - p.x)) / long;
      return Math.max(...other.map((s) => Math.sign(side(r)) * side(s))) > HAIR;
    }),
  );
}

/** Whether a spot is paved: on a sett, or in the joints beside one. */
const paved = (x: number, z: number) => (near.get(`${squareOf(x)},${squareOf(z)}`) ?? []).some((flat) => away(flat, { x, z }) < 0.15);
const onDeck = (x: number, z: number) =>
  BRIDGES.some((b) => {
    const { s, w } = bridgeLocal(b, x, z);
    return Math.abs(s) < b.length / 2 + 0.5 && Math.abs(w) < b.width / 2 + 0.5;
  });

/** Every spot within `far` of a point, a hand's breadth apart. */
function* round(at: Point2, far: number): Generator<Point2> {
  for (let x = -far; x <= far; x += 0.12) for (let z = -far; z <= far; z += 0.12) if (Math.hypot(x, z) <= far) yield { x: at.x + x, z: at.z + z };
}

describe("the setts of the harbour's roads", () => {
  it("lie beside one another, never one over another: at bends, at corners and where two ways meet", () => {
    const over = new Set<string>();
    for (const list of near.values()) {
      for (let i = 0; i < list.length; i++) {
        for (let k = i + 1; k < list.length; k++) if (overlap(list[i], list[k])) over.add(`${list[i][0].x.toFixed(1)},${list[i][0].z.toFixed(1)}`);
      }
    }
    expect([...over]).toEqual([]);
  });

  it("leave no hole in a road, on the outside of a bend or where two ways meet", () => {
    for (const path of PATHS) {
      for (const point of path) {
        if (onDeck(point.x, point.z)) continue;
        const holes = [...round(point, 2.4)].filter(({ x, z }) => pathDistance(x, z) < ROAD_HALF - 0.1 && !onDeck(x, z) && !paved(x, z));
        expect(holes, `${point.x},${point.z}`).toEqual([]);
      }
    }
  });

  it("round off the ends that lead to no other road: where Milo starts, and up on Cottage Hill", () => {
    const top = PATHS[4][PATHS[4].length - 1];
    expect(Math.hypot(top.x - HILL.x, top.z - HILL.z)).toBeLessThan(HILL.top);
    for (const [end, dirX, dirZ] of [[SPAWN, 0, 1], [top, -16 / Math.hypot(16, 5), 5 / Math.hypot(16, 5)]] as const) {
      for (const spot of round(end, ROAD_HALF - 0.1)) expect(paved(spot.x, spot.z), `${spot.x},${spot.z}`).toBe(true);
      // Round, and no longer than that.
      expect(paved(end.x + dirX * (ROAD_HALF + 0.3), end.z + dirZ * (ROAD_HALF + 0.3))).toBe(false);
      const side = { x: end.x + (dirX - dirZ) * ROAD_HALF * 0.95, z: end.z + (dirZ + dirX) * ROAD_HALF * 0.95 };
      expect(paved(side.x, side.z)).toBe(false);
    }
  });

  it("all face up, and none is a splinter", () => {
    const geometry = buildRoads();
    const [position, index] = [geometry.attributes.position, geometry.index!];
    const corner = (i: number): Point2 => ({ x: position.getX(index.getX(i)), z: position.getZ(index.getX(i)) });
    // The triangles of one sett all share its first corner: gathered again into whole setts.
    const setts: Point2[][] = [];
    for (let i = 0; i < index.count; i += 3) {
      const [a, b, c] = [corner(i), corner(i + 1), corner(i + 2)];
      expect((b.z - a.z) * (c.x - a.x) - (b.x - a.x) * (c.z - a.z), `${a.x},${a.z}`).toBeGreaterThan(1e-4);
      if (i > 0 && index.getX(i) === index.getX(i - 3)) setts[setts.length - 1].push(c);
      else setts.push([a, b, c]);
    }
    // How wide a sett is at its narrowest: the least it reaches from any one of its sides.
    const width = (sett: readonly Point2[]) =>
      Math.min(
        ...sett.map((p, i) => {
          const q = sett[(i + 1) % sett.length];
          return Math.max(...sett.map((r) => Math.abs((r.x - p.x) * (q.z - p.z) - (r.z - p.z) * (q.x - p.x)))) / Math.hypot(q.x - p.x, q.z - p.z);
        }),
      );
    for (const sett of setts) expect(width(sett), `${sett[0].x},${sett[0].z}`).toBeGreaterThan(0.08);
  });
});
