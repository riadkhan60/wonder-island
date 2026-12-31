import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { finish } from "../lib/background";
import { ball, box, faceted, madeAt, madeOf, merge, paint, part, skin, type Vec3 } from "../lib/geometry";
import { withSimpleShadow } from "../lib/shadows";
import { SURFACES } from "../lib/surfaces";
import { HIGH_UP, REACH, TREAD } from "./dents";
import { hasRock, roughened, type Rough } from "./rugged";

const ROCK = "#9aa0a8";
const WOOD = "#8a5a34";
const AS_IS: Rough = { scale: [1, 1, 1], finest: Infinity, rounds: 0 };

const rocky = (geometry: THREE.BufferGeometry) => madeOf(paint(geometry, ROCK, 1), "rock");
/** A loose rock like those of the islands: eighty flat faces, a metre in radius. */
const loose = () => rocky(faceted(ball(1, 1)));
/** A cliff that stands on the ground: six metres wide, ten high, four deep, with faces a metre or two across. */
const cliff = () => {
  const block = new THREE.BoxGeometry(6, 10, 4, 4, 6, 3).translate(0, 5, 0);
  block.deleteAttribute("uv");
  return rocky(faceted(block));
};
const wooden = (geometry: THREE.BufferGeometry) => madeOf(paint(geometry, WOOD), "wood");
const make = (geometry: THREE.BufferGeometry, how: Partial<Rough> = {}) => finish(roughened(geometry, { ...AS_IS, ...how }));

const count = (geometry: THREE.BufferGeometry) => (geometry.index ? geometry.index.count : geometry.attributes.position.count);
const spots = (geometry: THREE.BufferGeometry): THREE.Vector3[] => {
  const { position } = geometry.attributes;
  return Array.from({ length: count(geometry) }, (_, i) => new THREE.Vector3().fromBufferAttribute(position, geometry.index ? geometry.index.getX(i) : i));
};
const key = (p: THREE.Vector3) => `${p.x.toFixed(4)} ${p.y.toFixed(4)} ${p.z.toFixed(4)}`;
/** How far each corner went, when none was added. */
const moves = (before: THREE.BufferGeometry, after: THREE.BufferGeometry) => {
  const [from, to] = [spots(before), spots(after)];
  expect(to.length).toBe(from.length);
  return to.map((p, i) => p.clone().sub(from[i]));
};
/** How often each edge is walked, and how often back again: once each way, where a shape is closed. */
function openEdges(geometry: THREE.BufferGeometry): number {
  const walked = new Map<string, number>();
  const all = spots(geometry).map(key);
  for (let i = 0; i < all.length; i += 3) {
    for (let k = 0; k < 3; k++) {
      const [a, b] = [all[i + k], all[i + ((k + 1) % 3)]];
      walked.set(`${a}|${b}`, (walked.get(`${a}|${b}`) ?? 0) + 1);
    }
  }
  return [...walked].filter(([edge, times]) => {
    const [a, b] = edge.split("|");
    return walked.get(`${b}|${a}`) !== times;
  }).length;
}
const facetOf = (corners: readonly THREE.Vector3[], i: number) => corners[i + 1].clone().sub(corners[i]).cross(corners[i + 2].clone().sub(corners[i]));

describe("what moves", () => {
  it("moves the corners of a rock, and leaves the model it came from as it was", () => {
    const rock = loose();
    const before = spots(rock);
    const after = make(rock);
    expect(Math.max(...moves(rock, after).map((d) => d.length()))).toBeGreaterThan(0.03);
    expect(spots(rock).map(key)).toEqual(before.map(key));
  });

  it("knows which models have rock in them", () => {
    expect(hasRock(loose())).toBe(true);
    expect(hasRock(merge([wooden(box(1, 1, 1)), loose()]))).toBe(true);
    expect(hasRock(wooden(box(1, 1, 1)))).toBe(false);
    expect(hasRock(new THREE.BoxGeometry())).toBe(false);
  });

  it("moves nothing that is not made of rock", () => {
    const model = merge([loose(), wooden(box(1, 1, 1).translate(5, 0, 0))]);
    const after = make(model);
    const [was, is] = [spots(model), spots(after)];
    let still = 0;
    for (let i = 0; i < is.length; i++) {
      if (madeAt(after, i) !== SURFACES.indexOf("wood")) continue;
      expect(key(is[i])).toBe(key(was[i]));
      still++;
    }
    expect(still).toBe(36);
  });

  it("takes along the moss, the snow and the sand that lie on a rock, but not where there is no rock", () => {
    for (const lying of ["moss", "snow", "sand"] as const) {
      const pillow = () => madeOf(paint(faceted(ball(0.6, 1).translate(0, 0.8, 0)), "#ffffff"), lying);
      const [alone, onRock] = [pillow(), merge([loose(), pillow()])];
      expect(Math.max(...moves(alone, make(alone)).map((d) => d.length())), lying).toBe(0);
      const moved = moves(onRock, make(onRock)).slice(240);
      expect(Math.max(...moved.map((d) => d.length())), lying).toBeGreaterThan(0.02);
    }
  });

  it("keeps a thin cap of snow as far over the rock as it lay, wherever that goes and however it is cut", () => {
    const over = 1.035;
    // The upper faces of a rock once more, a finger's width over it.
    const top = new THREE.BufferGeometry();
    const all = spots(loose()).map((p) => p.multiplyScalar(over));
    const faces = all.flatMap((_, i) => (i % 3 === 0 && all[i].y + all[i + 1].y + all[i + 2].y > 1.2 ? all.slice(i, i + 3) : []));
    top.setAttribute("position", new THREE.Float32BufferAttribute(faces.flatMap((p) => p.toArray()), 3));
    const model = merge([loose(), madeOf(paint(faceted(top), "#ffffff"), "snow")]);
    // A rock of this size has edges on both sides of these limits, and the cap has others there than the rock.
    for (const finest of [Infinity, 0.64, 0.6, 0.57, 0.3]) {
      const after = make(model, { finest, rounds: 3 });
      const where = spots(after);
      const rock = where.filter((_, i) => madeAt(after, i) === SURFACES.indexOf("rock"));
      const snow = where.filter((_, i) => madeAt(after, i) === SURFACES.indexOf("snow"));
      expect(snow.length, `cut to ${finest}`).toBeGreaterThanOrEqual(faces.length);
      for (const p of snow) {
        const gaps = rock.map((q) => q.distanceTo(p));
        expect(Math.min(...gaps), `cut to ${finest}`).toBeLessThan(0.04);
        expect(Math.min(...gaps), `cut to ${finest}`).toBeGreaterThan(0.025);
      }
    }
  });

  it("holds every place that rock shares with something else, so that no gap opens", () => {
    // A wooden cube on a stone one: they share the four corners where they touch.
    const model = merge([rocky(faceted(box(2, 2, 2))), wooden(faceted(box(2, 2, 2).translate(0, 2, 0)))]);
    const after = make(model, { finest: 0.7, rounds: 2 });
    const wood = new Set(spots(after).filter((_, i) => madeAt(after, i) === SURFACES.indexOf("wood")).map(key));
    expect(wood.size).toBe(8);
    const rock = new Set(spots(after).filter((_, i) => madeAt(after, i) === SURFACES.indexOf("rock")).map(key));
    for (const corner of [[1, 1, 1], [-1, 1, 1], [1, 1, -1], [-1, 1, -1]] as Vec3[]) {
      const where = key(new THREE.Vector3(...corner));
      expect(wood.has(where) && rock.has(where), where).toBe(true);
    }
  });

  /** The same cliff with corners less than half a metre apart. */
  const close = () => {
    const block = new THREE.BoxGeometry(6, 10, 4, 15, 25, 10).translate(0, 5, 0);
    block.deleteAttribute("uv");
    return rocky(faceted(block));
  };
  /** How far each corner of a cliff went that is so near to a point, and how far it would have gone. */
  const round = (point: THREE.Vector3, least: number, most: number, held: THREE.BufferGeometry) => {
    const free = close();
    const [from, freely, now] = [spots(free), moves(free, make(free)), moves(held, make(held, { still: [point.toArray()] }))];
    return from.flatMap((p, i) => (p.distanceTo(point) >= least && p.distanceTo(point) <= most ? [{ freely: freely[i].length(), now: now[i].length(), apart: freely[i].distanceTo(now[i]) }] : []));
  };

  it("lets the rock round anything that stays give way only little by little", () => {
    // A peg in the front of the cliff, and the cliff again with the same peg as a place to keep still.
    const point = new THREE.Vector3(0.4, 6, 2);
    const pegged = merge([close(), wooden(box(0.02, 0.02, 0.02).translate(...point.toArray()))]);
    const [was, by] = [spots(pegged), moves(pegged, make(pegged))];
    for (const near of round(point, 0, 0.3, close())) expect(near.now).toBeLessThan(0.02);
    was.forEach((p, i) => {
      if (p.distanceTo(point) < 0.3) expect(by[i].length()).toBeLessThan(0.02);
    });
    expect(Math.max(...by.map((d) => d.length()))).toBeGreaterThan(0.2);
  });

  it("leaves the rock further off as free as it was", () => {
    const point = new THREE.Vector3(0.4, 6, 2);
    // Two corners away from where it is held, nothing is left of that but a hair.
    const far = round(point, 1.7, 99, close());
    expect(far.length).toBeGreaterThan(1000);
    for (const { apart } of far) expect(apart).toBeLessThan(0.002);
    const between = round(point, 0.4, 0.75, close());
    expect(between.length).toBeGreaterThan(5);
    for (const { now, freely } of between) expect(now).toBeLessThan(freely);
  });
});

describe("how far", () => {
  it("keeps a rock where it was on the whole: no side it prefers, and as much of it as before", () => {
    const rock = loose();
    const after = make(rock, { finest: 0.4, rounds: 1 });
    const volume = (geometry: THREE.BufferGeometry) => {
      const p = spots(geometry);
      let sum = 0;
      for (let i = 0; i < p.length; i += 3) sum += p[i].dot(p[i + 1].clone().cross(p[i + 2])) / 6;
      return sum;
    };
    expect(volume(after) / volume(rock)).toBeGreaterThan(0.93);
    expect(volume(after) / volume(rock)).toBeLessThan(1.07);
    const middle = (geometry: THREE.BufferGeometry) => spots(geometry).reduce((sum, p) => sum.add(p), new THREE.Vector3()).divideScalar(count(geometry));
    expect(middle(after).distanceTo(middle(rock))).toBeLessThan(0.035);
  });

  it("goes out of a rock as much as into it, and a tenth of its size from the deepest dent to the highest ridge", () => {
    for (const size of [0.6, 1, 1.35, 4]) {
      const rock = loose();
      const from = spots(rock);
      const seen = new Set<string>();
      const out = moves(rock, make(rock, { scale: [size, size, size] })).flatMap((d, i) => {
        if (seen.has(key(from[i]))) return [];
        seen.add(key(from[i]));
        return [d.dot(from[i].clone().normalize())];
      });
      expect(Math.abs(out.reduce((sum, one) => sum + one, 0) / out.length), String(size)).toBeLessThan(0.012);
      // Within the reach that is left to a big one.
      expect((Math.max(...out) - Math.min(...out)) / 2, String(size)).toBeGreaterThan(0.075 * Math.min(1, 1 / size));
    }
  });

  it("moves what Milo can touch no further than his arm would notice, counted at the size it is drawn", () => {
    for (const size of [0.5, 1, 1.35, 3]) {
      const rock = loose();
      const far = Math.max(...moves(rock, make(rock, { scale: [size, size, size] })).map((d) => d.length() * size));
      expect(far, String(size)).toBeLessThanOrEqual(REACH + 1e-6);
      expect(far, String(size)).toBeGreaterThan(REACH * Math.min(1, size / 1.35) * 0.6);
    }
  });

  it("is bolder high up on a cliff than at its foot, but never beyond its limit", () => {
    const wall = cliff();
    const [from, by] = [spots(wall), moves(wall, make(wall))];
    const furthest = (keep: (p: THREE.Vector3) => boolean) => Math.max(...by.filter((_, i) => keep(from[i])).map((d) => d.length()));
    expect(furthest((p) => p.y < 2.2)).toBeLessThanOrEqual(REACH + 1e-6);
    expect(furthest((p) => p.y > 5)).toBeGreaterThan(REACH * 1.3);
    expect(furthest(() => true)).toBeLessThanOrEqual(HIGH_UP);
  });

  it("keeps the whole of what Milo climbs within his reach, however high", () => {
    const tower = cliff();
    const far = Math.max(...moves(tower, make(tower, { climbed: true })).map((d) => d.length()));
    expect(far).toBeLessThanOrEqual(REACH + 1e-6);
    // Or only the side of it that he climbs.
    const [from, by] = [spots(tower), moves(tower, make(tower, { climbed: (_x, _y, z) => z > 1 }))];
    const furthest = (front: boolean) => Math.max(...by.filter((_, i) => from[i].z > 1 === front).map((d) => d.length()));
    expect(furthest(true)).toBeLessThanOrEqual(REACH + 1e-6);
    expect(furthest(false)).toBeGreaterThan(REACH * 1.3);
  });

  it("hardly raises or lowers a top he may stand on", () => {
    const low = rocky(faceted(new THREE.BoxGeometry(4, 1, 4, 4, 1, 4).translate(0, 0.5, 0)));
    low.deleteAttribute("uv");
    const [from, by] = [spots(low), moves(low, make(low))];
    // The middle of the top, where everything around a corner lies level.
    const top = by.filter((_, i) => from[i].y > 0.99 && Math.max(Math.abs(from[i].x), Math.abs(from[i].z)) < 1.5);
    expect(top.length).toBeGreaterThan(0);
    for (const d of top) expect(Math.abs(d.y)).toBeLessThanOrEqual(TREAD + 1e-6);
    expect(Math.max(...top.map((d) => Math.hypot(d.x, d.z)))).toBeGreaterThan(TREAD);
  });

  it("lifts nothing off the ground it stands on", () => {
    const sunk = loose();
    const [from, by] = [spots(sunk), moves(sunk, make(sunk))];
    from.forEach((p, i) => {
      if (p.y <= 0) expect(by[i].y).toBeLessThanOrEqual(1e-6);
      else expect(by[i].y).toBeLessThanOrEqual(p.y * 0.5 + 1e-6);
    });
  });
});

/** How steeply each place of a model stands over those around it: how much higher than they are on the whole, against how far away they are. */
function steeps(geometry: THREE.BufferGeometry, scale = 1): number[] {
  const corners = spots(geometry).map((p) => p.multiplyScalar(scale));
  const places = new Map<string, { p: THREE.Vector3; out: THREE.Vector3; around: Map<string, THREE.Vector3> }>();
  for (let i = 0; i < corners.length; i += 3) {
    const facet = facetOf(corners, i);
    for (let k = 0; k < 3; k++) {
      const p = corners[i + k];
      const place = places.get(key(p)) ?? { p, out: new THREE.Vector3(), around: new Map<string, THREE.Vector3>() };
      places.set(key(p), place);
      place.out.add(facet);
      for (const other of [corners[i + ((k + 1) % 3)], corners[i + ((k + 2) % 3)]]) place.around.set(key(other), other);
    }
  }
  return [...places.values()].map(({ p, out, around }) => {
    const ways = [...around.values()].map((other) => p.clone().sub(other));
    return ways.reduce((sum, way) => sum + way.dot(out.normalize()), 0) / ways.reduce((sum, way) => sum + way.length(), 0);
  });
}

describe("more corners", () => {
  it("makes no thorns: none stands out of those around it more steeply than the corners of a plain rock do", () => {
    for (const size of [1, 1.35, 2]) {
      const plain = Math.max(...steeps(loose(), size));
      const all = steeps(make(loose(), { scale: [size, size, size], finest: 0.5, rounds: 1 }), size);
      expect(Math.max(...all), String(size)).toBeLessThan(plain * 1.35);
    }
  });

  it("opens no cracks, however unevenly the edges are split", () => {
    const uneven = () => rocky(faceted(box(3, 1.2, 0.7).translate(0, 0.6, 0)));
    for (const [shape, rounds] of [[loose(), 0], [loose(), 1], [uneven(), 1], [uneven(), 2], [uneven(), 3], [cliff(), 2]] as const) {
      const after = make(shape, { finest: 0.5, rounds });
      expect(openEdges(after)).toBe(0);
    }
  });

  it("splits only what is longer than the limit, as it is drawn", () => {
    const rock = loose();
    // The edges of a round ball of eighty faces are 0.55 and 0.62 of its radius.
    expect(count(make(rock, { finest: 0.63, rounds: 1 }))).toBe(count(rock));
    expect(count(make(rock, { finest: 0.5, rounds: 1 }))).toBe(count(rock) * 4);
    expect(count(make(rock, { finest: 0.5, rounds: 1, scale: [0.8, 0.8, 0.8] }))).toBe(count(rock));
    const some = count(make(rock, { finest: 0.58, rounds: 1 }));
    expect(some).toBeGreaterThan(count(rock));
    expect(some).toBeLessThan(count(rock) * 4);
  });

  it("splits nothing of what stays", () => {
    const model = merge([loose(), wooden(faceted(box(4, 4, 4).translate(8, 0, 0)))]);
    const after = make(model, { finest: 0.5, rounds: 2 });
    let wood = 0;
    for (let i = 0; i < count(after); i++) if (madeAt(after, i) === SURFACES.indexOf("wood")) wood++;
    expect(wood).toBe(36);
  });
});

describe("how it looks", () => {
  it("gives every facet its own face again", () => {
    const after = make(loose(), { finest: 0.5, rounds: 1 });
    const corners = spots(after);
    const { normal } = after.attributes;
    for (let i = 0; i < corners.length; i += 3) {
      const facet = facetOf(corners, i).normalize();
      for (let k = 0; k < 3; k++) expect(facet.dot(new THREE.Vector3().fromBufferAttribute(normal, i + k))).toBeGreaterThan(0.9999);
    }
  });

  it("keeps smooth what was smooth: corners at one place are lit alike", () => {
    const after = make(rocky(ball(1, 2)), { finest: 0.3, rounds: 1 });
    const corners = spots(after);
    const { normal } = after.attributes;
    const lit = new Map<string, THREE.Vector3>();
    corners.forEach((p, i) => {
      const n = new THREE.Vector3().fromBufferAttribute(normal, i);
      expect(n.length()).toBeCloseTo(1, 4);
      expect(n.dot(p)).toBeGreaterThan(0.6 * p.length());
      const before = lit.get(key(p));
      if (before) expect(before.dot(n)).toBeGreaterThan(0.999);
      lit.set(key(p), n);
    });
  });

  it("paints ridges a little lighter and dents a little darker, and no more", () => {
    const rock = loose();
    const after = make(rock);
    const [from, by] = [spots(rock), moves(rock, after)];
    const share = by.map((_, i) => after.attributes.color.getX(i) / rock.attributes.color.getX(i));
    expect(Math.min(...share)).toBeGreaterThan(0.9);
    expect(Math.max(...share)).toBeLessThan(1.08);
    let [ridge, dent] = [0, 0];
    by.forEach((d, i) => {
      const out = d.dot(from[i].clone().normalize());
      if (out > 0.05) ridge = Math.max(ridge, share[i]);
      if (out < -0.05) dent = Math.min(dent || 2, share[i]);
    });
    expect(ridge).toBeGreaterThan(1.01);
    expect(dent).toBeLessThan(0.99);
  });

  it("hands on to new corners what the old ones carry: how they are tinted, how they sway, what they are made of", () => {
    const rock = loose();
    const { traits, made } = rock.attributes;
    for (let i = 0; i < made.count; i++) made.setXYZW(i, SURFACES.indexOf("rock") + 32 * 3, 7, -9, 120);
    const after = make(rock, { finest: 0.5, rounds: 1 });
    expect(after.attributes.made.array).toBeInstanceOf(Int16Array);
    for (let i = 0; i < count(after); i++) {
      expect([0, 1, 2, 3].map((c) => after.attributes.made.getComponent(i, c))).toEqual([SURFACES.indexOf("rock") + 96, 7, -9, 120]);
      expect(after.attributes.traits.getX(i)).toBeCloseTo(traits.getX(0), 6);
      expect(after.attributes.traits.getY(i)).toBeCloseTo(traits.getY(0), 6);
    }
    expect(after.boundingSphere).not.toBeNull();
    expect(after.boundingBox).not.toBeNull();
  });
});

describe("what is laid over the ground", () => {
  const hill = (x: number, z: number) => 2.2 * Math.sin(x * 0.5) + z * 0.8;
  /** Rock like a skin over a hill, a hand above it. */
  const laid = () => {
    const rows: Vec3[][] = [];
    for (let i = 0; i <= 10; i++) rows.push(Array.from({ length: 11 }, (_, k): Vec3 => [i, hill(i, k) + 0.12, k]));
    return rocky(faceted(skin(rows, true)));
  };

  it("never sinks below it, however it moves along the slope", () => {
    const after = make(laid(), { ground: hill, finest: 0.8, rounds: 1 });
    const corners = spots(after);
    for (const p of corners) expect(p.y - hill(p.x, p.z)).toBeGreaterThan(0.02);
    expect(Math.max(...corners.map((p) => p.y - hill(p.x, p.z)))).toBeLessThan(0.75);
  });
});

describe("the shadow", () => {
  it("still comes from the simple shape kept for it, which moves along and holds nothing back", () => {
    const simple = paint(faceted(ball(1, 0)), "#000000");
    const rock = withSimpleShadow(loose(), simple);
    const after = make(rock, { finest: 0.5, rounds: 1 });
    const { seen, cast } = after.userData.shadow as { seen: { start: number; count: number }; cast: { start: number; count: number } };
    expect(seen).toEqual({ start: 0, count: 960 });
    expect(cast.start).toBe(960);
    expect(cast.start + cast.count).toBe(count(after));
    expect(after.drawRange).toEqual({ start: 0, count: 960 });
    // The corners the two shapes share have moved together.
    const drawn = new Set(spots(after).slice(0, 960).map(key));
    const shared = spots(after).slice(960).filter((p) => drawn.has(key(p)));
    expect(shared.length).toBeGreaterThan(30);
    expect(Math.max(...spots(after).slice(0, 960).map((p) => Math.abs(p.length() - 1)))).toBeGreaterThan(0.03);
  });

  it("keeps which stretch of a model throws it", () => {
    const model = merge([rocky(faceted(box(3, 3, 3))), part(box(1, 1, 1), WOOD, { p: [9, 0, 0] })]);
    model.userData.shadow = { seen: { start: 0, count: 72 }, cast: { start: 0, count: 36 } };
    const after = make(model, { finest: 2, rounds: 1 });
    expect(after.userData.shadow).toEqual({ seen: { start: 0, count: count(after) }, cast: { start: 0, count: count(after) - 36 } });
  });
});
