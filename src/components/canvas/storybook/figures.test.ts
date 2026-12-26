import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { EVERYBODY, EXTRAS, HOSTS } from "@/game/chapter/cast";
import { getWorld } from "@/game/world/worlds";
import { limbAt } from "../chapter/everybody";
import { KART_WHEELS } from "../worlds/canyon/karts";
import { buildCompanion, buildFigure } from "./figures";

const everybody = ["milo", ...[...EVERYBODY, ...HOSTS, ...EXTRAS].map((one) => one.id)];
const boxOf = (geometry: THREE.BufferGeometry) => new THREE.Box3().setFromBufferAttribute(geometry.attributes.position as THREE.BufferAttribute);
const little = [...EVERYBODY, ...HOSTS].filter((one) => one.kind === "little").map((one) => one.id);

describe("everybody at the size of the book", () => {
  it.each(everybody)("makes %s, on the ground or in the air, and as big as fits a page", (who) => {
    const { body, limbs, size, up } = buildFigure(who);
    const box = boxOf(body);
    const place = new THREE.Matrix4();
    for (const limb of limbs) box.union(boxOf(limb.shape.clone().applyMatrix4(limbAt(limb, { lift: 0, beat: 0 }, place))));
    // What it says it measures is what it measures, with all its limbs at rest.
    expect(box.max.x - box.min.x).toBeCloseTo(size.x, 3);
    expect(box.max.y - Math.min(0, box.min.y)).toBeCloseTo(size.y, 3);
    expect(box.max.z - box.min.z).toBeCloseTo(size.z, 3);
    expect(size.x).toBeLessThan(3.05);
    expect(up).toBeGreaterThanOrEqual(0);
    if (up === 0) {
      expect(box.min.y).toBeGreaterThan(-0.06);
      expect(box.min.y).toBeLessThan(0.12);
      expect(size.y).toBeGreaterThan(little.includes(who) ? 1.15 : 1.3);
      expect(size.y).toBeLessThan(2.95);
    } else expect(up + box.min.y).toBeGreaterThan(0.4);
  });

  it("makes the little ones smaller than their grown-ups, but not so small as they are", () => {
    const [dottie, pip] = [buildFigure("dottie").size.y, buildFigure("pip").size.y];
    expect(pip / dottie).toBeGreaterThan(0.55);
    expect(pip / dottie).toBeLessThan(0.85);
    expect(buildFigure("gigi").size.y).toBeGreaterThan(buildFigure("mika").size.y);
  });

  it("makes whoever is only on a visit in one piece, and smaller than on their own page", () => {
    for (const who of ["olive", "pip", "milo", "skip", "shimmer", "pony-domino", "barley"]) {
      const [own, visit] = [buildFigure(who), buildCompanion(who)];
      const box = boxOf(visit.shape);
      expect((box.max.x - box.min.x) / own.size.x, who).toBeLessThan(0.95);
      expect((box.max.x - box.min.x) / own.size.x, who).toBeGreaterThan(0.6);
      expect(visit.up === 0, who).toBe(own.up === 0);
    }
  });

  it("makes a little one that is on a visit about half as high as its grown-up on their own page", () => {
    for (const { id, world } of EVERYBODY.filter((one) => one.kind === "little")) {
      const box = boxOf(buildCompanion(id).shape);
      expect((box.max.y - Math.min(0, box.min.y)) / buildFigure(getWorld(world).mission.host).size.y, id).toBeLessThan(0.62);
    }
  });

  it("has two arms that Milo can lift, and seats the racers in their karts, on wheels", () => {
    expect(buildFigure("milo").limbs.map((limb) => limb.side)).toEqual([-1, 1]);
    for (const racer of ["skip", "pepper", "monty"]) {
      const { body, limbs, size } = buildFigure(racer);
      expect(limbs).toEqual([]);
      expect(size.z).toBeGreaterThan(size.x);
      // Something round stands on the ground at each of its four corners.
      const position = body.attributes.position as THREE.BufferAttribute;
      const corners = new Set<string>();
      for (let i = 0; i < position.count; i++) if (position.getY(i) < 0.05) corners.add(`${Math.sign(position.getX(i))} ${Math.sign(position.getZ(i))}`);
      expect(corners.size, `${racer}, ${Object.keys(KART_WHEELS).join(" and ")}`).toBe(4);
    }
  });

  it("holds up the four wings of whoever flies, turned to the one who looks, so that they are seen", () => {
    const place = new THREE.Matrix4();
    for (const who of ["shimmer", "glint", "twizzle", "sunbeam"]) {
      const { body, limbs, size } = buildFigure(who);
      const wings = limbs.map((limb) => boxOf(limb.shape.clone().applyMatrix4(limbAt(limb, { lift: 0, beat: 0 }, place))));
      expect(wings).toHaveLength(4);
      for (const [i, wing] of wings.entries()) {
        // Flat out, a wing is a thin line from in front.
        expect(wing.max.y - wing.min.y, `${who} ${i}`).toBeGreaterThan(0.3);
        // It goes out to its own side.
        expect(Math.sign(wing.min.x + wing.max.x)).toBe(limbs[i].side);
      }
      // The front pair is held up high, and the back pair low, so that no wing hides another.
      expect(wings[0].max.y).toBeGreaterThan(wings[2].max.y + 0.5);
      // The body is no smaller for them than somebody little's.
      const own = boxOf(body);
      expect(own.max.y - own.min.y, who).toBeGreaterThan(0.85);
      expect(size.y, who).toBeGreaterThan(1.6);
    }
  });

  it("can be made as often as a page is opened", () => {
    const one = buildFigure("olive");
    one.body.dispose();
    const other = buildFigure("olive");
    expect(other.body).not.toBe(one.body);
    expect(other.size).toEqual(one.size);
  });
});
