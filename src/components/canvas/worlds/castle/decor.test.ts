import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { MEADOW_THINGS } from "@/game/world/castle/layout";
import { BUSH_SIZE, TREE_SIZE, getScenery } from "@/game/world/castle/scenery";
import { terrainHeight } from "@/game/world/castle/terrain";
import { bounds, corners, out, paintedIn, ready, triangles } from "@/test/models";
import { buildBush, buildFlower, buildPebble, buildRock, buildTree, buildTuft } from "./models";
import { FRUIT } from "./palette";
import { groupScenery, placeBush, placeFlower, placeRock, placeTree, placeTuft } from "./placing";
import { castOnly, showAll } from "./shade";

const top = (g: THREE.BufferGeometry) => Math.max(...corners(g).map((p) => p.y));

describe("what grows in the castle's park", () => {
  it.each(["oak", "poplar", "apple"] as const)("grows the %s as tall and as wide as the map says, painted and cheap", (kind) => {
    const g = buildTree(kind);
    ready(g);
    const { trunk, reach, height } = TREE_SIZE[kind];
    expect(top(g)).toBeCloseTo(height, 0);
    expect(Math.max(...corners(g).map(out))).toBeLessThan(reach + 0.15);
    expect(Math.max(...corners(g).map(out))).toBeGreaterThan(reach * 0.85);
    // Low down there is only the trunk, as thick as what stops Milo.
    const low = corners(g).filter((p) => p.y < (kind === "poplar" ? 0.5 : 1.2));
    expect(Math.max(...low.map(out))).toBeLessThan(trunk + 0.12);
    expect(Math.min(...corners(g).map((p) => p.y))).toBeLessThan(-0.1);
    // What is drawn, without the simpler shape that only the sun sees.
    expect(g.drawRange.count / 3).toBeLessThan(620);
  });

  it("casts the shadow of a tree or a bush with a simpler shape that lies inside it, for less than a third of what it costs to draw", () => {
    const sunSees = (g: THREE.BufferGeometry) => {
      const { count: seen } = g.drawRange;
      castOnly.call(null as never, null as never, null as never, null as never, null as never, g, null as never, null as never);
      const { start, count } = g.drawRange;
      showAll.call(null as never, null as never, null as never, null as never, null as never, g, null as never, null as never);
      const all = corners(g);
      return { seen, count, points: Array.from({ length: count }, (_, i) => all[g.index ? g.index.getX(start + i) : start + i]) };
    };
    for (const [what, g, least] of [["oak", buildTree("oak"), 0.94], ["poplar", buildTree("poplar"), 0.94], ["apple", buildTree("apple"), 0.9], ["bush", buildBush(false), 0.9], ["rose", buildBush(true), 0.85]] as const) {
      const { seen, count, points } = sunSees(g);
      expect(count / 3, what).toBeLessThan(120);
      if (what !== "bush" && what !== "poplar") expect(count, what).toBeLessThan(seen / 3);
      // It is as tall and as broad as the tree, or the shadow would be too small for it.
      expect(Math.max(...points.map((p) => p.y)), what).toBeGreaterThan(top(g) * least);
      expect(Math.max(...points.map(out)), what).toBeGreaterThan(Math.max(...corners(g).map(out)) * least);
      // And nowhere outside it, or the tree would stand in a shadow of its own: straight out from the middle of each face there is something of the tree itself.
      const mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
      const face = new THREE.Triangle();
      for (let i = 0; i < points.length; i += 3) {
        face.set(points[i], points[i + 1], points[i + 2]);
        const way = face.getNormal(new THREE.Vector3());
        const from = face.getMidpoint(new THREE.Vector3()).addScaledVector(way, -0.02);
        expect(new THREE.Raycaster(from, way).intersectObject(mesh), `${what} ${i / 3}`).not.toHaveLength(0);
      }
    }
  });

  it("hangs every apple on the leaves: half in them and half out, none in the air beside its tree", () => {
    const { reach, height } = TREE_SIZE.apple;
    const tree = buildTree("apple");
    // The four rounds of leaves of its crown, as wide and as high as they are drawn.
    const rounds = [
      { x: 0, y: height - 1.1, z: 0, wide: 1.12 * 1.05, high: 1.12 * 0.98 },
      ...[0.2, 2.3, 4.4].map((angle) => ({ x: Math.cos(angle) * (reach - 0.86), y: 2.2, z: Math.sin(angle) * (reach - 0.86), wide: 0.86, high: 0.86 * 0.85 })),
    ];
    // Twelve corners to an apple, one apple after another.
    const each = 12;
    const apples = [FRUIT.apple, FRUIT.appleDark].flatMap((colour) => {
      const own = paintedIn(tree, colour);
      return Array.from({ length: own.length / each }, (_, i) => bounds(own.slice(i * each, (i + 1) * each)));
    });
    expect(apples.length).toBeGreaterThan(8);
    for (const { min, max } of apples) {
      const [x, y, z] = [(min.x + max.x) / 2, (min.y + max.y) / 2, (min.z + max.z) / 2];
      const depths = rounds.map((round) => (Math.hypot((x - round.x) / round.wide, (y - round.y) / round.high, (z - round.z) / round.wide) - 1) * round.wide);
      // On the skin of the leaves, and deep inside none, where nobody would see it.
      expect(Math.min(...depths)).toBeGreaterThan(-0.1);
      expect(Math.min(...depths)).toBeLessThan(0.05);
    }
  });

  it("hangs red apples in the apple trees and nowhere else, and roses on every other bush", () => {
    const reds = (g: THREE.BufferGeometry) => {
      const c = g.attributes.color;
      return Array.from({ length: c.count }, (_, i) => c.getX(i) > 0.45 && c.getY(i) < 0.12).filter(Boolean).length;
    };
    expect(reds(buildTree("apple"))).toBeGreaterThan(50);
    expect(reds(buildTree("oak"))).toBe(0);
    expect(triangles(buildBush(true))).toBeGreaterThan(triangles(buildBush(false)));
  });

  it("makes the small things small, painted and very cheap", () => {
    for (const roses of [true, false]) {
      expect(top(buildBush(roses))).toBeLessThan(BUSH_SIZE.height + 0.12);
      expect(Math.max(...corners(buildBush(roses)).map(out))).toBeLessThan(BUSH_SIZE.reach + 0.1);
    }
    for (const [build, most] of [[buildRock, 90], [buildPebble, 24], [buildTuft, 30], [buildFlower, 60]] as const) {
      ready(build());
      expect(triangles(build())).toBeLessThan(most);
    }
  });

  it("sorts every tree, bush and stone into one pile and only one, and adds the two trees of the riding meadow", () => {
    const groups = groupScenery();
    const s = getScenery();
    expect(groups.oaks.length + groups.poplars.length + groups.apples.length).toBe(s.trees.length + 2);
    expect(groups.bushes.length + groups.roses.length).toBe(s.bushes.length);
    expect(groups.boulders.length + groups.pebbles.length).toBe(s.rocks.length);
    for (const tree of [MEADOW_THINGS.treeWest, MEADOW_THINGS.treeEast]) expect(groups.oaks.some((t) => t.x === tree.x && t.z === tree.z)).toBe(true);
  });

  it("stands each on the ground, in more than one colour", () => {
    const groups = groupScenery();
    const object = new THREE.Object3D();
    const colours = new Set<string>();
    const color = new THREE.Color();
    groups.oaks.forEach((tree) => {
      placeTree(tree, object, color);
      expect(object.position.y).toBeCloseTo(terrainHeight(tree.x, tree.z), 5);
      colours.add(color.getHexString());
    });
    expect(colours.size).toBeGreaterThan(2);
    placeBush(groups.bushes[0], object, color);
    placeRock(groups.boulders[0], object, color, 3);
    expect(object.scale.y).toBeLessThan(object.scale.x);
    const s = getScenery();
    placeTuft(s.tufts[0], object, color);
    expect(object.position.y).toBeLessThan(s.tufts[0].y);
    const hues = new Set(s.flowers.map((flower) => (placeFlower(flower, object, color), color.getHexString())));
    expect(hues.size).toBe(4);
  });
});
