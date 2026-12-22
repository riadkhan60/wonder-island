import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { polylineDistance } from "@/game/world/curves";
import { WORLD } from "@/game/world/railway/config";
import { getScenery, TREE_SIZE } from "@/game/world/railway/scenery";
import { FERN_BED, GOODS_YARD, HEATHER_HILL, NUMBER_LINE, PATHS, PLATFORM, POND, STREAM, TURNTABLE, type LevelRect } from "@/game/world/railway/sites";
import { coastRadius, outsideRect, pathDistance, terrainHeight } from "@/game/world/railway/terrain";
import { RAILS, trackDistance } from "@/game/world/railway/tracks";
import { apart, blueness, lightness } from "@/test/colours";
import { BLOB_SHADOW_OPACITY } from "../../lib/materials";
import { RAILWAY_LOOK, SHADY } from "./look";
import { GROUND } from "./palette";

/** The colour the ground is painted at a point, with as much shade on it as asked. */
function painted(x: number, z: number, shade = 0): THREE.Color {
  const color = new THREE.Color();
  RAILWAY_LOOK.paintGround(color, { x, z, height: terrainHeight(x, z), steepness: 0, shade });
  return color;
}
const nearestApart = (colour: THREE.Color, ...hexes: string[]) => Math.min(...hexes.map((hex) => apart(colour, hex)));
const coastward = (x: number, z: number) => Math.hypot(x, z) / coastRadius(Math.atan2(z, x));
const GRASSES = [GROUND.grass, GROUND.grassDeep];
const YARDS: readonly LevelRect[] = [PLATFORM, GOODS_YARD.ground, NUMBER_LINE.ground];

function inside(rect: LevelRect, by: number): { x: number; z: number }[] {
  const points: { x: number; z: number }[] = [];
  for (let x = rect.west + by; x <= rect.east - by; x += 1.3) for (let z = rect.north + by; z <= rect.south - by; z += 1.1) points.push({ x, z });
  return points;
}

/** Open grass: level land away from everything laid, dug, planted or trodden. */
const openGrass: { x: number; z: number }[] = [];
for (let x = -90; x <= 90; x += 3.1) {
  for (let z = -90; z <= 90; z += 3.1) {
    if (coastward(x, z) > 0.72 || trackDistance(x, z) < 2 || pathDistance(x, z) < 3 || YARDS.some((r) => outsideRect(r, x, z) < 2.6)) continue;
    if (Math.hypot(x - HEATHER_HILL.x, z - HEATHER_HILL.z) < HEATHER_HILL.radius + 6 || Math.hypot(x - FERN_BED.x, z - FERN_BED.z) < 4 || Math.hypot(x - TURNTABLE.x, z - TURNTABLE.z) < 7.5) continue;
    if (Math.hypot(x - POND.x, z - POND.z) < POND.radius + POND.shore + 2 || polylineDistance(STREAM.points, x, z) < STREAM.halfWidth + STREAM.bank + 1.5) continue;
    openGrass.push({ x, z });
  }
}

describe("the paint on the ground of Whistle Junction", () => {
  it("paints the meadows grass, lighter and mown along the line", () => {
    expect(openGrass.length).toBeGreaterThan(500);
    for (const { x, z } of openGrass) expect(nearestApart(painted(x, z), ...GRASSES), `at ${x}, ${z}`).toBeLessThan(0.05);
    const mean = (points: { x: number; z: number }[]) => points.reduce((sum, p) => sum + lightness(painted(p.x, p.z)), 0) / points.length;
    expect(mean(openGrass.filter((p) => trackDistance(p.x, p.z) < 4))).toBeGreaterThan(mean(openGrass.filter((p) => trackDistance(p.x, p.z, 30) > 16)) + 0.03);
  });

  it("paints no stones under a track: they are the track's own, and the ground's squares are too wide to paint them without spilling onto the grass", () => {
    let seen = 0;
    for (const { track, id } of Object.values(RAILS.edges)) {
      for (let i = 0; i < track.xs.length; i += 6) {
        const [x, z] = [track.xs[i], track.zs[i]];
        // Where the line crosses open grass.
        if (terrainHeight(x, z) < 1.4 || pathDistance(x, z) < 3 || YARDS.some((r) => outsideRect(r, x, z) < 2.6) || Math.hypot(x - TURNTABLE.x, z - TURNTABLE.z) < 7.5) continue;
        if (polylineDistance(STREAM.points, x, z) < STREAM.halfWidth + STREAM.bank + 1.5) continue;
        expect(nearestApart(painted(x, z), ...GRASSES), `${id} at ${x}, ${z}`).toBeLessThan(0.06);
        seen++;
      }
    }
    expect(seen).toBeGreaterThan(60);
  });

  it("softens the edges of the footpaths and the cinders over more than a square of the ground, so that none shows as a row of teeth", () => {
    const square = WORLD.size / WORLD.segments;
    /** The most the paint changes over one square along a line out from the middle of something to the grass. */
    const steepest = (x: number, z: number, dx: number, dz: number, far: number) => {
      const grass = painted(x + dx * far, z + dz * far);
      const most = apart(painted(x, z), grass);
      const paint = (out: number) => apart(painted(x + dx * out, z + dz * out), grass) / most;
      let steep = 0;
      for (let out = 0; out + square <= far; out += 0.1) steep = Math.max(steep, paint(out) - paint(out + square));
      return steep;
    };
    let seen = 0;
    for (const path of PATHS) {
      for (let i = 0; i + 1 < path.length; i++) {
        const [a, b] = [path[i], path[i + 1]];
        const long = Math.hypot(b.x - a.x, b.z - a.z);
        const [dx, dz] = [(b.z - a.z) / long, -(b.x - a.x) / long];
        const [x, z] = [(a.x + b.x) / 2, (a.z + b.z) / 2];
        const clear = (out: number) => trackDistance(x + dx * out, z + dz * out) > 2 && YARDS.every((r) => outsideRect(r, x + dx * out, z + dz * out) > 2.6) && Math.abs(pathDistance(x + dx * out, z + dz * out) - out) < 0.1;
        if (![0, 1, 2, 3, 3.6].every(clear) || terrainHeight(x, z) < 1.4 || Math.hypot(x - HEATHER_HILL.x, z - HEATHER_HILL.z) < HEATHER_HILL.radius + 5) continue;
        expect(steepest(x, z, dx, dz, 3.6), `the path at ${x}, ${z}`).toBeLessThan(0.78);
        seen++;
      }
    }
    expect(seen).toBeGreaterThan(3);
    // Out from the west side of the yard, half way down it.
    const { west, north, south } = GOODS_YARD.ground;
    expect(steepest(west, (north + south) / 2, -1, 0, 3.6)).toBeLessThan(0.85);
  });

  it("paves the platform, gravels the number line and lays cinders on the yard", () => {
    for (const p of inside(PLATFORM, 0.4)) expect(apart(painted(p.x, p.z), GROUND.paving)).toBeLessThan(0.02);
    for (const p of inside(NUMBER_LINE.ground, 0.4)) if (trackDistance(p.x, p.z) > 1.4) expect(apart(painted(p.x, p.z), GROUND.gravel)).toBeLessThan(0.03);
    for (const p of inside(GOODS_YARD.ground, 0.4)) expect(nearestApart(painted(p.x, p.z), GROUND.cinders, GROUND.cindersDark)).toBeLessThan(0.04);
  });

  it("covers the top of the hill in heather, and not the grass round its foot", () => {
    const { x, z, radius } = HEATHER_HILL;
    for (const [dx, dz] of [[0, 0], [3, 1], [-2, 4], [-4, -3]]) expect(nearestApart(painted(x + dx, z + dz), GROUND.heather, GROUND.heatherDeep)).toBeLessThan(0.1);
    expect(nearestApart(painted(x + radius + 5, z - 2), GROUND.heather, GROUND.heatherDeep)).toBeGreaterThan(0.12);
  });

  it("goes blue-green under the pond and blue under the sea", () => {
    expect(apart(painted(POND.x, POND.z), GROUND.pondBed)).toBeLessThan(0.06);
    expect(apart(painted(0, 112), GROUND.seaBed)).toBeLessThan(0.05);
  });
});

describe("the shade of Whistle Junction", () => {
  it("lies under every tree and round every building", () => {
    const spots = RAILWAY_LOOK.shadeSpots();
    const under = (thing: { x: number; z: number }) => spots.find((spot) => Math.hypot(spot.x - thing.x, spot.z - thing.z) < 0.01)?.radius ?? 0;
    for (const tree of getScenery().trees) expect(under(tree)).toBeGreaterThan(TREE_SIZE[tree.kind].reach * tree.scale);
    for (const building of SHADY) expect(under(building)).toBeGreaterThan(building.radius);
  });

  it("darkens whatever a soft shadow falls on, on the lowest graphics setting", () => {
    for (const ground of [...GRASSES, GROUND.paving, GROUND.cinders, GROUND.gravel, GROUND.path, GROUND.heather]) {
      const under = new THREE.Color(ground).getRGB({ r: 0, g: 0, b: 0 }, THREE.SRGBColorSpace);
      const over = new THREE.Color(RAILWAY_LOOK.blobShadow).getRGB({ r: 0, g: 0, b: 0 }, THREE.SRGBColorSpace);
      const mix = (a: number, b: number) => a + (b - a) * BLOB_SHADOW_OPACITY;
      const shadowed = new THREE.Color().setRGB(mix(under.r, over.r), mix(under.g, over.g), mix(under.b, over.b), THREE.SRGBColorSpace);
      expect(lightness(shadowed), ground).toBeLessThan(lightness(ground) - 0.06);
    }
    expect(blueness(RAILWAY_LOOK.blobShadow)).toBeGreaterThan(-0.05);
  });
});
