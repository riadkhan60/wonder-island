import type * as THREE from "three";
import { describe, expect, it } from "vitest";
import { ball, box, madeAt, madeOf, paint } from "../../lib/geometry";
import { SURFACES } from "../../lib/surfaces";
import { bounds, corners, ready, triangles } from "@/test/models";
import { castOnly, quiet, showAll, whole, withShade } from "./shade";

/** The corners the triangles of a drawn stretch of a model stand on. */
function drawn(g: THREE.BufferGeometry) {
  const all = corners(g);
  const { start, count } = g.drawRange;
  const long = Math.min(count, g.index ? g.index.count : all.length) as number;
  return Array.from({ length: long }, (_, i) => all[g.index ? g.index.getX(start + i) : start + i]);
}
type Hook = (g: THREE.BufferGeometry) => void;
const before: Hook = (g) => castOnly.call(null as never, null as never, null as never, null as never, null as never, g, null as never, null as never);
const after: Hook = (g) => showAll.call(null as never, null as never, null as never, null as never, null as never, g, null as never, null as never);

const wall = () => paint(box(4, 2, 1), "#aabbcc");
const flower = () => paint(ball(0.2, 0).translate(0, 5, 0), "#ff0000");

describe("shadows that cost less than what casts them", () => {
  it("draws the trimmings of a model with the rest, and leaves them out of its shadow", () => {
    const g = whole([...quiet([flower()]), wall(), ...quiet([flower()])]);
    ready(g);
    expect(triangles(g)).toBe(12 + 20 + 20);
    expect(drawn(g).length).toBe(52 * 3);
    before(g);
    expect(drawn(g).length).toBe(12 * 3);
    expect(bounds(drawn(g)).max.y).toBeCloseTo(1);
    after(g);
    expect(drawn(g).length).toBe(52 * 3);
  });

  it("keeps the two apart however often models are joined into bigger ones", () => {
    const house = () => whole([wall(), ...quiet([flower()])]);
    const street = whole([house(), ...quiet([flower()]), house().translate(6, 0, 0)]);
    expect(triangles(street)).toBe(12 * 2 + 20 * 3);
    before(street);
    expect(drawn(street).length).toBe(24 * 3);
    expect(bounds(drawn(street)).max.y).toBeCloseTo(1);
    expect(bounds(drawn(street)).max.x).toBeCloseTo(8);
    after(street);
    // A whole model can be a trimming too.
    const quietStreet = whole([wall(), ...quiet([house()])]);
    before(quietStreet);
    expect(drawn(quietStreet).length).toBe(12 * 3);
  });

  it("joins pieces that share their corners with pieces that do not, and loses no triangle", () => {
    const flat = paint(box(1, 1, 1).toNonIndexed(), "#ffffff");
    const g = whole([flat, paint(ball(1, 1), "#ffffff")]);
    expect(triangles(g)).toBe(12 + 80);
    // A ball's corners are still shared, which a phone has to work out only once each.
    expect(g.attributes.position.count).toBe(36 + ball(1, 1).attributes.position.count);
    expect(g.boundingSphere).not.toBeNull();
  });

  it("can carry a simpler shape that is only ever seen as a shadow", () => {
    const tree = withShade(paint(ball(1, 2), "#00ff00"), paint(ball(0.9, 0), "#00ff00"));
    ready(tree);
    expect(drawn(tree).length).toBe(180 * 3);
    expect(bounds(drawn(tree)).max.y).toBeCloseTo(1, 1);
    before(tree);
    expect(drawn(tree).length).toBe(20 * 3);
    expect(Math.max(...drawn(tree).map((p) => p.length()))).toBeCloseTo(0.9);
    after(tree);
    expect(drawn(tree).length).toBe(180 * 3);
  });

  it("remembers what each piece is made of, trimmings and all, and says nothing where no piece does", () => {
    const [stone, petal] = [SURFACES.indexOf("stone"), SURFACES.indexOf("petal")];
    const tree = withShade(whole([paint(box(1, 3, 1), "#112233"), madeOf(wall(), "stone"), ...quiet([madeOf(flower(), "petal")])]), wall());
    const { made, position } = tree.attributes;
    expect(made.count).toBe(position.count);
    expect(made.array).toBeInstanceOf(Int16Array);
    const [plain, stones, petals] = [box(1, 1, 1), wall(), flower()].map((g) => g.attributes.position.count);
    for (let i = 0; i < made.count; i++) expect(madeAt(tree, i), `corner ${i}`).toBe(i < plain ? 0 : i < plain + stones ? stone : i < plain + stones + petals ? petal : 0);
    expect(whole([wall(), flower()]).attributes.made).toBeUndefined();
  });

  it("leaves a model it knows nothing about as it is", () => {
    const g = wall();
    before(g);
    expect(g.drawRange.count).toBe(Infinity);
    after(g);
    expect(g.drawRange.count).toBe(Infinity);
  });
});
