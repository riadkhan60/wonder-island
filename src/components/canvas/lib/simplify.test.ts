import { beforeAll, describe, expect, it } from "vitest";
import * as THREE from "three";
import { at, ball, box, merge, paint, paintGradient, part, rod, sheet, softBox, twoSided } from "./geometry";
import { simplified, simplifierReady, welded } from "./simplify";
import { difference, frameAround, picture } from "@/test/pictures";

/** Every corner of a geometry. */
function corners(geometry: THREE.BufferGeometry): THREE.Vector3[] {
  const positions = geometry.attributes.position;
  return Array.from({ length: positions.count }, (_, i) => new THREE.Vector3().fromBufferAttribute(positions, i));
}

/** Which corners make each triangle, three at a time, whether the corners are shared or not. */
function triangles(geometry: THREE.BufferGeometry): [number, number, number][] {
  const index = geometry.index;
  const at = (i: number) => (index ? index.getX(i) : i);
  const count = (index ? index.count : geometry.attributes.position.count) / 3;
  return Array.from({ length: count }, (_, i) => [at(i * 3), at(i * 3 + 1), at(i * 3 + 2)]);
}

/** Everything about one corner, exactly: where it is, how it is lit, its colour and the rest. */
function about(geometry: THREE.BufferGeometry, i: number): string {
  return Object.keys(geometry.attributes)
    .sort()
    .map((name) => {
      const attribute = geometry.attributes[name] as THREE.BufferAttribute;
      return Array.from(attribute.array.slice(i * attribute.itemSize, (i + 1) * attribute.itemSize)).join(",");
    })
    .join("|");
}

/** The colour of a corner, as a hex string. */
const colourOf = (geometry: THREE.BufferGeometry, i: number) => new THREE.Color().fromBufferAttribute(geometry.attributes.color as THREE.BufferAttribute, i).getHexString();

/** How much room a closed shape holds: only right when every triangle faces outward. */
function room(geometry: THREE.BufferGeometry): number {
  const points = corners(geometry);
  return triangles(geometry).reduce((sum, [a, b, c]) => sum + points[a].dot(points[b].clone().cross(points[c])) / 6, 0);
}

/** How much skin the triangles that pass the test have. */
function area(geometry: THREE.BufferGeometry, which: (corner: number) => boolean = () => true): number {
  const points = corners(geometry);
  return triangles(geometry)
    .filter(([a]) => which(a))
    .reduce((sum, [a, b, c]) => sum + points[b].clone().sub(points[a]).cross(points[c].clone().sub(points[a])).length() / 2, 0);
}

const triangleCount = (geometry: THREE.BufferGeometry) => triangles(geometry).length;

describe("a model welded: each corner shared by the triangles that meet there", () => {
  // A ball as it comes out of a merge: every triangle with three corners of its own.
  const painted = () => paintGradient(ball(1, 3), "#203040", "#c0d0e0");

  it("shares the corners triangles have in common, and keeps every triangle as it was", () => {
    const loose = painted().toNonIndexed();
    const joined = welded(loose);
    expect(joined.index).not.toBeNull();
    // One corner wherever triangles meet: as many as the ball had before it came apart.
    expect(joined.attributes.position.count).toBe(painted().attributes.position.count);
    expect(triangleCount(joined)).toBe(triangleCount(loose));
    // Each triangle has the same corners as before, in the same order, coloured and lit as before.
    const index = joined.index!;
    const here = new THREE.Vector3();
    const there = new THREE.Vector3();
    for (let i = 0; i < index.count; i++) {
      for (const name of ["position", "normal", "color"]) {
        here.fromBufferAttribute(joined.attributes[name] as THREE.BufferAttribute, index.getX(i));
        there.fromBufferAttribute(loose.attributes[name] as THREE.BufferAttribute, i);
        expect(here.distanceTo(there), `${name} ${i}`).toBeLessThan(1e-5);
      }
    }
  });

  it("keeps corners apart where the colour or the lighting changes: a box's faces, two parts side by side", () => {
    // Each face of a box is lit its own way, so it keeps its own four corners: 6 × 4.
    expect(welded(paint(box(1, 1, 1), "#ff0000").toNonIndexed()).attributes.position.count).toBe(24);
    // Two boxes side by side share an edge on their tops, fronts, backs and bottoms, lit alike there but coloured apart.
    const pair = merge([part(box(1, 1, 1), "#ff0000"), part(box(1, 1, 1), "#0000ff", { p: [1, 0, 0] })]);
    expect(welded(pair).attributes.position.count).toBe(48);
  });

  it("puts corners kept apart only by their colour exactly where each other are, to the last bit", () => {
    // Two boxes side by side, the second a hair's breadth off: far too little to see, enough to tell apart.
    const pair = welded(merge([part(box(1, 1, 1), "#ff0000"), part(box(1, 1, 1), "#0000ff", { p: [1 + 3e-6, 0, 0] })]));
    const where = (i: number) => corners(pair)[i].toArray().join(",");
    const red = new Set(corners(pair).map((_, i) => i).filter((i) => colourOf(pair, i) === "ff0000").map(where));
    const blue = corners(pair).map((_, i) => i).filter((i) => colourOf(pair, i) === "0000ff").map(where);
    // The boxes meet at four places, at each of which three faces of the blue box have a corner, lit their own ways.
    expect(blue.filter((place) => red.has(place)).length).toBe(12);
  });

  it("keeps a leaf's two sides apart, even where both are lit as if they faced the sky", () => {
    const leaf = paint(twoSided([[[0, 0, 0], [1, 0, 0], [0, 0, 1]]], "above"), "#40a040");
    // Joining them would glue the sides back to back, into something with no edge round it to keep.
    expect(welded(leaf).attributes.position.count).toBe(6);
  });

  it("keeps the attributes asked for, or all of them", () => {
    const names = (geometry: THREE.BufferGeometry) => Object.keys(geometry.attributes).sort();
    expect(names(welded(painted(), ["position", "normal", "color"]))).toEqual(["color", "normal", "position"]);
    expect(names(welded(painted()))).toEqual(["color", "normal", "position", "traits"]);
  });

  it("leaves the model it is made from as it was", () => {
    const loose = painted().toNonIndexed();
    const before = corners(loose).map((_, i) => about(loose, i));
    welded(loose);
    expect(corners(loose).map((_, i) => about(loose, i))).toEqual(before);
    expect(loose.index).toBeNull();
  });
});

describe("a simpler model for far off", () => {
  beforeAll(async () => {
    expect(await simplifierReady()).toBe(true);
  });

  // A smooth ball two metres across, finely made: 1,620 triangles.
  const fine = () => welded(paintGradient(ball(1, 8), "#203040", "#c0d0e0"));

  it("has far fewer triangles, and its surface stays within the error of where it was", () => {
    const original = fine();
    const simpler = simplified(original, 0.02);
    expect(triangleCount(simpler)).toBeLessThan(triangleCount(original) / 4);
    // Every corner left is on the ball. The error is how far its surface moves on the whole: here and there a
    // triangle cuts into the ball further than that, but never twice as far.
    for (const corner of corners(simpler)) expect(corner.length()).toBeCloseTo(1, 4);
    const points = corners(simpler);
    for (const [a, b, c] of triangles(simpler)) {
      expect(points[a].clone().add(points[b]).add(points[c]).divideScalar(3).length()).toBeGreaterThan(1 - 2 * 0.02);
    }
    expect(room(simpler)).toBeGreaterThan(0.95 * room(original));
  });

  it("keeps each corner it keeps exactly as it was: where it is, how it is lit, its colour and the rest", () => {
    const original = fine();
    const was = new Set(corners(original).map((_, i) => about(original, i)));
    const simpler = simplified(original, 0.02);
    for (let i = 0; i < simpler.attributes.position.count; i++) expect(was.has(about(simpler, i)), `${i}`).toBe(true);
    // And only the corners its triangles use.
    const used = new Set(triangles(simpler).flat());
    expect(used.size).toBe(simpler.attributes.position.count);
  });

  it("never joins up parts that were apart, so their colours never run into each other", () => {
    // Two fine balls of two colours, pressed into each other.
    const pair = welded(merge([paint(ball(0.5, 6), "#ff0000"), paint(at(ball(0.5, 6), { p: [0.6, 0, 0] }), "#0000ff")]));
    const simpler = simplified(pair, 0.02);
    for (const [a, b, c] of triangles(simpler)) {
      expect(colourOf(simpler, b)).toBe(colourOf(simpler, a));
      expect(colourOf(simpler, c)).toBe(colourOf(simpler, a));
    }
    // Each ball is still there, as big as it was.
    for (const colour of ["ff0000", "0000ff"]) {
      const skin = (geometry: THREE.BufferGeometry) => area(geometry, (corner) => colourOf(geometry, corner) === colour);
      expect(skin(simpler) / skin(pair)).toBeGreaterThan(0.95);
    }
  });

  it("keeps a flag seen from both sides, all the way out to its edges", () => {
    // A flag a metre wide, finely made, lit as if it faced the sky on both its sides.
    const rows = Array.from({ length: 7 }, (_, i) => Array.from({ length: 7 }, (_, j): [number, number, number] => [j / 6, 0, i / 6]));
    const flag = welded(paint(sheet(rows, "above"), "#ff8000"));
    const simpler = simplified(flag, 0.02);
    expect(triangleCount(simpler)).toBeLessThan(triangleCount(flag));
    // Both sides, the whole of each.
    expect(area(simpler)).toBeCloseTo(2, 4);
    simpler.computeBoundingBox();
    expect(simpler.boundingBox!.min.toArray()).toEqual([0, 0, 0]);
    expect(simpler.boundingBox!.max.toArray()).toEqual([1, 0, 1]);
  });

  it("keeps a pole thicker than the error standing all the way up", () => {
    const pole = welded(merge([part(rod([0, 0, 0], [0, 2, 0], 0.05, 6), "#ffffff"), part(ball(0.2, 4), "#ff0000", { p: [0, 0, 0] })]));
    const simpler = simplified(pole, 0.02);
    simpler.computeBoundingBox();
    expect(simpler.boundingBox!.max.y).toBeCloseTo(2, 4);
    // Some of the pole at every height up it: a white triangle reaching across each height.
    const points = corners(simpler);
    const white = triangles(simpler).filter(([a]) => colourOf(simpler, a) === "ffffff");
    for (let y = 0.25; y < 2; y += 0.25) {
      expect(white.some((corners) => Math.min(...corners.map((c) => points[c].y)) < y && Math.max(...corners.map((c) => points[c].y)) > y), `${y}`).toBe(true);
    }
  });

  it("keeps how it is lit: the back of a kart's seat stays evenly lit, not darkened by its rounded edges", () => {
    // A broad box with softly rounded edges, leaning back a little, and painted another colour where it faces backwards.
    const back = at(paint(softBox(0.52, 0.46, 0.12, 0.04, 1), "#7a4a3a"), { r: [-0.2, 0, 0] });
    const pink = new THREE.Color("#d06090");
    for (let i = 0; i < back.attributes.normal.count; i++) if (back.attributes.normal.getZ(i) < -0.5) back.attributes.color.setXYZ(i, pink.r, pink.g, pink.b);
    const seat = welded(back);
    for (const error of [0.016, 0.03]) {
      const simpler = simplified(seat, error);
      expect(triangleCount(simpler)).toBeLessThan(triangleCount(seat));
      // From behind, in front and either side, a pixel twice the error across, it looks just as it did.
      for (const from of [new THREE.Vector3(0, 0.3, -1), new THREE.Vector3(0, 0.3, 1), new THREE.Vector3(1, 0.3, 0.3), new THREE.Vector3(-1, 0.3, 0.3)]) {
        const frame = frameAround(seat, from, 2 * error);
        expect(difference(picture(seat, frame, "#6a6378"), picture(simpler, frame, "#6a6378")), `${error} from ${from.toArray()}`).toBeLessThan(0.04);
      }
    }
  });

  it("makes nothing simpler than it is: a box stays a box", () => {
    const simpler = simplified(welded(paint(box(1, 1, 1), "#ff0000")), 0.05);
    expect(triangleCount(simpler)).toBe(12);
    expect(room(simpler)).toBeCloseTo(1, 6);
  });

  it("gives back a model with shared corners and the same attributes, and leaves the original as it was", () => {
    const original = fine();
    const before = corners(original).map((_, i) => about(original, i));
    const index = Array.from(original.index!.array);
    const simpler = simplified(original, 0.02);
    expect(simpler.index).not.toBeNull();
    expect(Object.keys(simpler.attributes).sort()).toEqual(Object.keys(original.attributes).sort());
    for (const name of Object.keys(original.attributes)) expect(simpler.attributes[name].itemSize).toBe(original.attributes[name].itemSize);
    expect(corners(original).map((_, i) => about(original, i))).toEqual(before);
    expect(Array.from(original.index!.array)).toEqual(index);
  });

  it("asks for a welded model, whose corners are shared", () => {
    expect(() => simplified(paint(ball(1, 2), "#ff0000").toNonIndexed(), 0.02)).toThrow(/weld/i);
  });

  it("asks for a model that knows which way each corner faces, to keep it lit as it was", () => {
    const unlit = welded(paint(ball(1, 2), "#ff0000"));
    unlit.deleteAttribute("normal");
    expect(() => simplified(unlit, 0.02)).toThrow(/faces/i);
  });
});
