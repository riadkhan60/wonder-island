/** The coarse copy of the land that is seen in the water: like the land where one can tell, light, whole, and nothing of it under the water. */
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { buildHeightGrid } from "@/game/world/heights";
import { getWorld } from "@/game/world/worlds";
import { triangles } from "@/test/models";
import { finish } from "../../lib/background";
import { buildTerrainGeometry } from "../../world/terrainGeometry";
import { WORLD_VIEWS } from "../../worlds";
import { lightLand } from "./land";
import { shoreOf } from "./shore";

/** An island of 64 m with a steep hill, a flat meadow, a ditch full of water across it and a red path beside that. */
const SIZE = 64;
const heightAt = (x: number, z: number) => {
  if (Math.max(Math.abs(x), Math.abs(z)) > 28 || Math.abs(x + 8) < 2.6) return -1;
  return 1 + 6 * Math.exp(-((x - 14) ** 2 + z ** 2) / 50);
};
const GRASS = [0.2, 0.6, 0.15];
const RED = [0.8, 0.1, 0.1];
const EARTH = [0.45, 0.3, 0.15];
const isPath = (x: number) => x >= -3 && x <= -1;
const isEarth = (z: number) => z >= 20 && z <= 24;

const sheet = new THREE.PlaneGeometry(SIZE, SIZE, SIZE, SIZE).rotateX(-Math.PI / 2);
const at = sheet.attributes.position;
for (let i = 0; i < at.count; i++) at.setY(i, heightAt(at.getX(i), at.getZ(i)));
sheet.computeVertexNormals();
sheet.setAttribute("color", new THREE.Float32BufferAttribute(Array.from({ length: at.count }, (_, i) => (isPath(at.getX(i)) ? RED : GRASS)).flat(), 3));
// The second layer of the paint, open where its fourth number is over nothing.
sheet.setAttribute("under", new THREE.Float32BufferAttribute(Array.from({ length: at.count }, (_, i) => [...EARTH, isEarth(at.getZ(i)) ? 1 : -1]).flat(), 4));

const shore = shoreOf(buildHeightGrid(heightAt, SIZE, SIZE), 0);
const tiles = finish(lightLand(sheet, 0, shore));
const land = new THREE.Group();
for (const tile of tiles) land.add(new THREE.Mesh(tile, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })));
const down = new THREE.Raycaster();
/** What of the copy is met straight down over a place. */
const under = (x: number, z: number): THREE.Intersection => {
  down.set(new THREE.Vector3(x + 1e-4, 50, z + 2e-4), new THREE.Vector3(0, -1, 0));
  return down.intersectObject(land)[0];
};

describe("the land in the water", () => {
  it("lies where the land does, closely along the shore and roughly behind it", () => {
    let seen = 0;
    for (let x = -27; x <= 27; x += 1) {
      for (let z = -27; z <= 27; z += 3) {
        const away = shore.away(x, z);
        if (heightAt(x, z) < 0 || away > 9) continue;
        const hit = under(x, z);
        expect(hit, `${x} ${z}`).toBeDefined();
        expect(Math.abs(hit.point.y - heightAt(x, z))).toBeLessThan(0.16 + 0.08 * away);
        seen++;
      }
    }
    expect(seen).toBeGreaterThan(300);
  });

  it("shows the top of a hill that looks over the meadow, and nothing of the meadow far from any water", () => {
    expect(under(14, 0).point.y).toBeGreaterThan(6);
    const flat = buildHeightGrid((x, z) => (Math.max(Math.abs(x), Math.abs(z)) > 60 ? -1 : 1), 128, 64);
    const plain = new THREE.PlaneGeometry(128, 128, 64, 64).rotateX(-Math.PI / 2);
    for (let i = 0; i < plain.attributes.position.count; i++) plain.attributes.position.setY(i, flat.heights[i]);
    plain.setAttribute("color", new THREE.Float32BufferAttribute(new Float32Array(plain.attributes.position.count * 3), 3));
    const drawn = finish(lightLand(plain, 0, shoreOf(flat, 0)));
    for (const tile of drawn) {
      const { position } = tile.attributes;
      for (let i = 0; i < position.count; i++) expect(Math.max(Math.abs(position.getX(i)), Math.abs(position.getZ(i)))).toBeGreaterThan(40);
    }
  });

  it("has nothing of what lies under the water but the slope it comes up on", () => {
    for (let z = -20; z <= 20; z += 5) expect(under(-8, z)).toBeUndefined();
    expect(under(30.5, 0)).toBeUndefined();
  });

  it.each(["forest", "castle", "funfair"] as const)("takes a small part of the triangles of the land: %s", (id) => {
    const world = getWorld(id);
    const ground = buildTerrainGeometry(world, WORLD_VIEWS[id].look);
    const all = finish(lightLand(ground, world.config.seaLevel, shoreOf(world.heightGrid(), world.config.seaLevel))).reduce((sum, tile) => sum + triangles(tile), 0);
    expect(all).toBeLessThan(triangles(ground) / 8);
    expect(all).toBeGreaterThan(500);
  });

  it("is of one piece: no corner of one part lies on the edge of another that does not go through it", () => {
    const corners = new Set<string>();
    for (const { attributes } of tiles) for (let i = 0; i < attributes.position.count; i++) corners.add(`${Math.round(attributes.position.getX(i))} ${Math.round(attributes.position.getZ(i))}`);
    for (const { attributes, index } of tiles) {
      for (let i = 0; i < index!.count; i++) {
        const [a, b] = [index!.getX(i), index!.getX(i % 3 === 2 ? i - 2 : i + 1)];
        const [ax, az, bx, bz] = [attributes.position.getX(a), attributes.position.getZ(a), attributes.position.getX(b), attributes.position.getZ(b)];
        if (ax !== bx && az !== bz) continue;
        const long = Math.max(Math.abs(bx - ax), Math.abs(bz - az));
        for (let k = 1; k < long; k++) expect(corners.has(`${Math.round(ax + ((bx - ax) * k) / long)} ${Math.round(az + ((bz - az) * k) / long)}`)).toBe(false);
      }
    }
  });

  it("has the colours of the land, of both its layers, and is lit by the sun", () => {
    const colorAt = (x: number, z: number) => {
      const { face, object } = under(x, z);
      const { color } = ((object as THREE.Mesh).geometry as THREE.BufferGeometry).attributes;
      expect(color.getW(face!.a)).toBe(1);
      return [0, 1, 2].map((k) => (color.getComponent(face!.a, k) + color.getComponent(face!.b, k) + color.getComponent(face!.c, k)) / 3);
    };
    const near = (color: number[], other: number[]) => Math.hypot(...color.map((part, k) => Math.sqrt(part) - Math.sqrt(other[k])));
    expect(near(colorAt(-2, -10), RED)).toBeLessThan(0.3);
    expect(near(colorAt(4, -10), GRASS)).toBeLessThan(0.1);
    expect(near(colorAt(4, 22), EARTH)).toBeLessThan(0.3);
  });
});
