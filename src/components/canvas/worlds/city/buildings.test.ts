import * as THREE from "three";
import { beforeAll, describe, expect, it } from "vitest";
import { CAMERA } from "@/game/config/player";
import { GREAT_GEARS, GREAT_TOOTH } from "@/game/world/city/greatGears";
import {
  COILS,
  ENGINE,
  FOOTBRIDGE,
  GARDEN_TUBS,
  GEMS,
  GEAR_WORKS,
  HANGAR,
  HOME,
  HOUSES,
  JOEYS,
  JOEY_BEDS,
  LAMPS,
  NPCS,
  SAUCER,
  POSTS,
  REELS,
  ROBOTS,
  ROOFS,
  ROOF_BRIDGES,
  STANDING,
  STARS,
  supportHeight,
  TOWER,
} from "@/game/world/city/layout";
import { AVENUE, CIRCUIT, GAME_ROOMS, GEAR_TRAIN_Z, PAVEMENT, SORT_BELT, SORTING_SITE, SPAWN } from "@/game/world/city/sites";
import { pathDistance, terrainHeight } from "@/game/world/city/terrain";
import { TUBE, TUBE_LINE } from "@/game/world/city/tube";
import { bridgeDeckHeight } from "@/game/world/props";
import { bounds, corners, facesOf, paintedIn, triangles } from "@/test/models";
import { alike, sentForShadow, shadowOf } from "@/test/shadows";
import { hits } from "@/test/solids";
import { merge } from "../../lib/geometry";
import type { Solid } from "../../lib/solids";
import { SUN_DIRECTION } from "../../world/Sky";
import { BEAM_PIECES, drawBeams, newBeamsView } from "./beamsView";
import { buildGearWorks, buildHangar, buildHouse, buildLetterHouse, buildSortingHouse, buildTower, buildWheelhouse, buildWorkshop, SIZES } from "./buildings";
import { cogReach, COG_THICK } from "./cogs";
import { buildDistrict, DISTRICTS } from "./districts";
import { buildGardenFrame, buildHome, buildSaucer, buildTub, GLASS, POT } from "./homes";
import { BRASS, COPPER, ENAMEL, SIGN_PAINT, SORT_PAINT, WALL } from "./palette";
import { SORTER, sorterSpot, sparkSpot, SWITCH, TOY_SIZE } from "./play";
import { buildRail, buildScenerySolids, buildSolids } from "./solids";
import { drawSorting, newSortView, SORT_PIECES } from "./sortView";
import { LEVER_ARM } from "./sparkPieces";
import { BANNER, BOARD_PAINT, buildBanner, buildCityBridge, buildCoil, buildCoping, buildEngine, buildFlags, buildGearBoard, buildGearStands, buildLamp, buildPost, buildReel, buildSparkBoard, LAMP_HIGH } from "./street";
import { drawYard, newYardView, YARD_PIECES } from "./yardView";

type Geo = THREE.BufferGeometry;

const BUILDINGS: [string, () => Geo, reach: number][] = [
  ["Gear Works", buildGearWorks, 6.7],
  ["Sorting House", buildSortingHouse, 9],
  ["workshop", buildWorkshop, 3.8],
  ["tower", buildTower, 5.6],
  ["Letter House", buildLetterHouse, 3.4],
  ["hangar", buildHangar, 6.7],
  ["wheelhouse", buildWheelhouse, 2.9],
  ["flat house", () => buildHouse(0, 4.4, "flat"), 3.6],
  ["pointed house", () => buildHouse(7, 4, "point"), 3.8],
  ["Copper Pot", buildHome, 3.6],
  ["saucer", buildSaucer, 2.2],
  ["Glass Garden", buildGardenFrame, 8.6],
  ["lamp", () => buildLamp(LAMP_HIGH.street), 0.6],
];

/** Looks at a model from outside along a line, and says how far off the first thing is and whether it is the side that is drawn. */
function look(mesh: THREE.Mesh, from: THREE.Vector3, to: THREE.Vector3): { far: number; drawn: boolean } | null {
  const way = to.clone().sub(from).normalize();
  const hits = new THREE.Raycaster(from, way).intersectObject(mesh);
  if (hits.length === 0) return null;
  return { far: hits[0].distance, drawn: hits.filter((hit) => hit.distance < hits[0].distance + 2e-3).some((hit) => hit.face!.normal.dot(way) < 0) };
}
const seen = (geometry: Geo) => new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));

/** A great model cut up by which square of the ground its triangles are over, so that what is round a place can be looked at without going through all of it. */
function bySquares(geometry: Geo, side = 4): (x: number, z: number) => THREE.Mesh {
  const flat = geometry.index ? geometry.toNonIndexed() : geometry;
  const points = flat.attributes.position.array;
  const squares = new Map<string, number[]>();
  const square = (value: number) => Math.floor(value / side);
  for (let i = 0; i < points.length; i += 9) {
    const [xs, zs] = [[points[i], points[i + 3], points[i + 6]], [points[i + 2], points[i + 5], points[i + 8]]];
    for (let a = square(Math.min(...xs)); a <= square(Math.max(...xs)); a++) {
      for (let b = square(Math.min(...zs)); b <= square(Math.max(...zs)); b++) {
        const key = `${a},${b}`;
        const list = squares.get(key);
        if (list) list.push(i);
        else squares.set(key, [i]);
      }
    }
  }
  return (x, z) => {
    const [a, b] = [square(x), square(z)];
    const all = new Set([-1, 0, 1].flatMap((da) => [-1, 0, 1].flatMap((db) => squares.get(`${a + da},${b + db}`) ?? [])));
    const near = new THREE.BufferGeometry();
    near.setAttribute("position", new THREE.Float32BufferAttribute([...all].flatMap((i) => Array.from(points.slice(i, i + 9))), 3));
    return seen(near);
  };
}

describe("the buildings of Cogwheel City", () => {
  it.each(BUILDINGS)("make the %s painted, standing in the ground, inside its patch and not too costly", (_, build, reach) => {
    const model = build();
    for (const name of ["color", "traits", "normal"]) expect(model.attributes[name], name).toBeDefined();
    for (const value of model.attributes.position.array) expect(Number.isFinite(value)).toBe(true);
    const box = bounds(corners(model));
    expect(box.min.y).toBeLessThan(-0.05);
    expect(box.min.y).toBeGreaterThan(-0.7);
    for (const p of corners(model)) expect(Math.hypot(p.x, p.z)).toBeLessThan(reach);
    expect(triangles(model)).toBeLessThan(5200);
  });

  it.each(BUILDINGS)("show the %s from every side the way it is meant to be seen, with no wall that is only there from inside", (_, build) => {
    const mesh = seen(build());
    const { min, max } = bounds(corners(mesh.geometry));
    const middle = min.clone().add(max).multiplyScalar(0.5);
    let looks = 0;
    let wrong = 0;
    for (let i = 0; i < 260; i++) {
      // Points spread evenly over a big ball round it, the upper part and a little below the middle.
      const up = 0.95 - (i / 260) * 1.05;
      const angle = i * 2.39996;
      const flat = Math.sqrt(1 - up * up);
      const from = middle.clone().add(new THREE.Vector3(Math.cos(angle) * flat, up, Math.sin(angle) * flat).multiplyScalar(30));
      const to = middle.clone().add(new THREE.Vector3(Math.sin(i * 1.7) * (max.x - min.x), Math.cos(i * 2.3) * (max.y - min.y), Math.sin(i * 3.1) * (max.z - min.z)).multiplyScalar(0.36));
      const hit = look(mesh, from, to);
      if (!hit) continue;
      looks++;
      if (!hit.drawn) wrong++;
    }
    expect(looks).toBeGreaterThan(40);
    expect(wrong).toBe(0);
  });

  it("put a joey's cushion wherever a joey sleeps", () => {
    const saucer = buildSaucer();
    for (const bed of JOEY_BEDS) {
      const hit = new THREE.Raycaster(new THREE.Vector3(bed.x - SAUCER.x, 3, bed.z - SAUCER.z), new THREE.Vector3(0, -1, 0)).intersectObject(seen(saucer))[0];
      expect(3 - hit.distance).toBeGreaterThan(0.12);
      expect(3 - hit.distance).toBeLessThan(0.3);
    }
  });

  it("make the joeys' nest the pot's own saucer: round, with no handle to it, and a cream quilt in it", () => {
    const at = buildSaucer().getAttribute("position");
    let [near, far] = [Infinity, 0];
    // How far out it goes on every side.
    const round = new Map<number, number>();
    for (let i = 0; i < at.count; i++) {
      const side = Math.round((Math.atan2(at.getZ(i), at.getX(i)) / (2 * Math.PI)) * 8);
      round.set((side + 8) % 8, Math.max(round.get((side + 8) % 8) ?? 0, Math.hypot(at.getX(i), at.getZ(i))));
    }
    for (const reach of round.values()) [near, far] = [Math.min(near, reach), Math.max(far, reach)];
    expect(round.size).toBe(8);
    expect(far - near).toBeLessThan(0.1);
    expect(paintedIn(buildSaucer(), WALL.cream).length).toBeGreaterThan(20);
  });

  it("make each flat roof level, at the height that is walked on, with nothing standing on it", () => {
    const model = buildHouse(4, 4.4, "flat");
    expect(bounds(corners(model)).max.y).toBeCloseTo(4.4, 2);
    for (const roof of ROOFS) expect(roof.startHeight).toBeCloseTo(HOUSES.find((house) => Math.hypot(house.x - roof.x, house.z - roof.z) < 0.1)!.y + 4.4, 5);
  });

  it("give the tower a balcony at its height, and a rail round it that is open to the east only, where the letter tube comes in", () => {
    const model = buildTower();
    const rail = paintedIn(model, BRASS.mid).filter((p) => p.y > SIZES.tower.balcony + 0.7);
    const bearings = rail.map((p) => Math.atan2(p.z, p.x)).sort((a, b) => a - b);
    const open = Math.min(...bearings.map(Math.abs));
    // Wide enough for the tube's glass.
    expect(Math.sin(open) * SIZES.tower.radius).toBeGreaterThan(TUBE.radius + 0.05);
    for (let i = 1; i < bearings.length; i++) if (bearings[i] < 0 || bearings[i - 1] > 0) expect(bearings[i] - bearings[i - 1]).toBeLessThan(0.3);
    const solid = buildRail();
    for (let a = 0; a < Math.PI * 2; a += 0.05) {
      const edge = { x: TOWER.x + Math.cos(a) * (SIZES.tower.radius - 0.12), z: TOWER.z + Math.sin(a) * (SIZES.tower.radius - 0.12) };
      const off = Math.abs(Math.atan2(Math.sin(a), Math.cos(a)));
      if (off > SIZES.tower.gap + 0.03) expect(solid.some((piece) => hits(piece, edge.x, edge.z, 0.01)), `${a}`).toBe(true);
      if (off < SIZES.tower.gap - 0.03) expect(solid.some((piece) => hits(piece, edge.x, edge.z, 0.01)), `${a}`).toBe(false);
    }
  });

  it("keep all of it to a cost a phone can draw, in seven pieces", () => {
    const cost = DISTRICTS.map((district) => triangles(buildDistrict(district)));
    for (const each of cost) expect(each).toBeLessThan(13500);
    expect(cost.reduce((sum, each) => sum + each, 0)).toBeLessThan(64000);
  });

  it("send only their shady side for the shadows, which is about half of them, and show the eye all of it", () => {
    for (const district of DISTRICTS) {
      const model = buildDistrict(district);
      expect(sentForShadow(model) / triangles(model), district).toBeLessThan(0.62);
      expect(sentForShadow(model) / triangles(model), district).toBeGreaterThan(0.35);
      expect(model.drawRange).toEqual({ start: 0, count: triangles(model) * 3 });
      // It is the side turned away from the very sun that lights the game.
      const points = corners(model);
      let lit = 0;
      for (let i = 0; i < sentForShadow(model) * 3; i += 3) {
        const [a, b, c] = [points[i], points[i + 1].clone(), points[i + 2].clone()];
        if (b.sub(a).cross(c.sub(a)).normalize().dot(SUN_DIRECTION) > 0.01) lit++;
      }
      expect(lit, district).toBe(0);
      // Seen from the sun, that half darkens as much as the whole does: a house with no floor lets light in under its walls, but none of the city does so by more than a sliver.
      expect(alike(shadowOf(model, SUN_DIRECTION, 0.2), shadowOf(model, SUN_DIRECTION, 0.2, 0, { start: 0, count: sentForShadow(model) * 3 })), district).toBeGreaterThan(0.93);
    }
  });
});

const onGround = (solid: Solid) => solid.y - solid.half < terrainHeight(solid.x, solid.z) + 0.5;

describe("what stops Milo in the city", () => {
  const solids = buildSolids();
  const low = solids.filter(onGround);
  let city: THREE.Mesh;
  beforeAll(() => {
    // The yard, the court and the belt as they stand while nobody plays are drawn piece by piece, and not with the rest.
    const pieces: Geo[] = [];
    drawYard((piece, at) => pieces.push(YARD_PIECES[piece].build().applyMatrix4(at)), null, newYardView(), 0, 0);
    drawBeams((piece, at) => pieces.push(BEAM_PIECES[piece].build().applyMatrix4(at)), () => {}, null, newBeamsView(), 0, 0);
    drawSorting((piece, at) => pieces.push(SORT_PIECES[piece].build().applyMatrix4(at)), () => {}, null, newSortView(), 0, 0);
    city = seen(merge([...DISTRICTS.map(buildDistrict), ...pieces]));
  });

  it("puts nothing solid on a friend, a star, a gem, a joey or a robot, with room for Milo beside each", () => {
    const things = [...NPCS, ...STARS.filter((s) => s.y < terrainHeight(s.x, s.z) + 2), ...GEMS.filter((g) => supportHeight(g.x, g.z) < terrainHeight(g.x, g.z) + 0.5), ...JOEYS, ...ROBOTS, SPAWN];
    for (const thing of things) for (const solid of low) expect(hits(solid, thing.x, thing.z, 0.5), `${"id" in thing ? thing.id : "the start"} in ${solid.of}`).toBe(false);
  });

  it("stands every solid in the ground, with no gap under it", () => {
    for (const solid of low) expect(solid.y - solid.half, solid.of).toBeLessThan(terrainHeight(solid.x, solid.z) - 0.05);
  });

  it("keeps the streets, the race road and the rooms of the games free", () => {
    const own: Record<string, string[]> = { "Bright Sparks": ["spark-board"], "Gear Train": ["gear-board"], "Robot Orders": ["tock", "tick", "crate"], "Bounce the Beam": ["lantern", "mirror", "turntable", "tub", "flower", "hedge"], "the Sorting Machine": ["sorter"] };
    for (const solid of low) {
      if (solid.of === "water-wheel") continue;
      const reach = solid.shape === "drum" ? solid.radius : Math.hypot(solid.halfWide, solid.halfDeep);
      const lamp = solid.of.startsWith("city-lamp");
      for (let a = 0; a < 6.28; a += 0.2) {
        const edge = { x: solid.x + Math.cos(a) * reach, z: solid.z + Math.sin(a) * reach };
        if (!hits(solid, edge.x, edge.z, 0.02)) continue;
        expect(pathDistance(edge.x, edge.z), `${solid.of} on a street`).toBeGreaterThan(lamp ? 0 : 0.2);
        for (const room of GAME_ROOMS) {
          const within = Math.abs(edge.x - room.x) < room.halfX && Math.abs(edge.z - room.z) < room.halfZ;
          if (within) expect(own[room.what] ?? [], `${solid.of} in the room of ${room.what}`).toContain(solid.of);
        }
      }
    }
  });

  it("leaves the camera room behind a child who walks down the middle of the street of the works, or nearer to the works, looking at them", () => {
    const [back, up] = [Math.cos(CAMERA.pitch) * CAMERA.distance, CAMERA.targetHeight + Math.sin(CAMERA.pitch) * CAMERA.distance];
    // Only what is wide enough to be a wall: a lamp or a post right at the camera is slim enough to melt away altogether.
    const walls = solids.filter((solid) => (solid.shape === "drum" ? solid.radius : Math.min(solid.halfWide, solid.halfDeep)) > 0.6);
    expect(walls.filter((solid) => solid.of.includes("house")).length).toBeGreaterThan(14);
    for (let x = -40; x <= 41; x++) {
      for (const z of [3, 4, 5]) {
        const y = terrainHeight(x, z) + up;
        for (const solid of walls) if (y < solid.y + solid.half + 1.6 && y > solid.y - solid.half) expect(hits(solid, x, z + back, 0.1), `${solid.of} behind ${x}, ${z}`).toBe(false);
      }
    }
  });

  it("stops him at everything that stands", () => {
    for (const thing of [...STANDING, { ...HOME, id: "the Copper Pot" }]) {
      if (thing.id === HANGAR.id || thing.id === TOWER.id) continue;
      expect(low.some((solid) => hits(solid, thing.x, thing.z, 0.01)), thing.id).toBe(true);
    }
  });

  it("lets him walk into the hangar, up to the bench at the back of it", () => {
    for (let z = HANGAR.z - 9; z < HANGAR.z + 2.4; z += 0.25) for (const x of [-1.5, 0, 1.5]) for (const solid of low) expect(hits(solid, HANGAR.x + x, z, 0.45), `${solid.of} at ${z}`).toBe(false);
    expect(low.some((solid) => hits(solid, HANGAR.x, HANGAR.z + 3.4, 0))).toBe(true);
  });

  it("has a wall to be seen wherever he is stopped", () => {
    const round = bySquares(city.geometry);
    for (const solid of low) {
      // The wheel and the helper robots are drawn with what moves (see turning.test.ts and helpers.test.ts).
      if (solid.of === "water-wheel" || solid.of.startsWith("city-helper-")) continue;
      const ground = terrainHeight(solid.x, solid.z);
      const reach = solid.shape === "drum" ? solid.radius : 0;
      const sides = solid.shape === "drum" ? [0, 1.57, 3.14, 4.71].map((a) => [Math.cos(a), Math.sin(a), reach]) : [0, 1, 2, 3].map((k) => [Math.sin(solid.yaw + (k * Math.PI) / 2), Math.cos(solid.yaw + (k * Math.PI) / 2), k % 2 ? solid.halfWide : solid.halfDeep]);
      for (const [dx, dz, far] of sides) {
        const from = new THREE.Vector3(solid.x + dx * (far + 0.6), 0, solid.z + dz * (far + 0.6));
        // A side that is up against something else that stops him says nothing.
        if (low.some((other) => other !== solid && hits(other, from.x, from.z, 0))) continue;
        // At the height of his knees or of his eyes: a board on legs is seen over the gap under it.
        const seenAt = [0.55, 1.2].map((up) => {
          const y = ground + Math.min(up, solid.y + solid.half - ground - 0.12);
          return look(round(from.x, from.z), from.clone().setY(y), new THREE.Vector3(solid.x, y, solid.z))?.far ?? Infinity;
        });
        expect(Math.min(...seenAt), `${solid.of} from ${dx.toFixed(1)}, ${dz.toFixed(1)}`).toBeLessThan(0.6 + 0.45);
      }
    }
  });

  it("has nothing he could walk into that does not stop him", () => {
    const stops = [...low, ...buildScenerySolids()];
    // Many corners are one above the other, or shared by several faces: each place is asked about once.
    const asked = new Set<string>();
    const free = new Set<string>();
    for (const p of corners(city.geometry)) {
      const place = `${p.x.toFixed(2)}, ${p.z.toFixed(2)}`;
      if (asked.has(place)) continue;
      const up = p.y - terrainHeight(p.x, p.z);
      if (up < 0.45 || up > 1.5) continue;
      if (Math.hypot(p.x - SAUCER.x, p.z - SAUCER.z) < SAUCER.radius + 2) continue;
      if (Math.hypot(p.x - TOWER.x, p.z - TOWER.z) < SIZES.tower.radius + 0.35) continue;
      asked.add(place);
      if (!stops.some((solid) => hits(solid, p.x, p.z, 0.3))) free.add(`${p.x.toFixed(1)}, ${up.toFixed(1)} up, ${p.z.toFixed(1)}`);
    }
    expect(asked.size).toBeGreaterThan(1000);
    expect([...free]).toEqual([]);
  });
});

describe("what stands along the streets", () => {
  it("draws every thing that stands in one part of the city and only one", () => {
    const all = DISTRICTS.map((district) => corners(buildDistrict(district)));
    for (const thing of [...STANDING.filter((s) => !s.id.includes("water-wheel") && !s.id.startsWith("city-helper-")), { ...HOME, id: "the Copper Pot" }]) {
      const near = all.map((points) => points.filter((p) => Math.hypot(p.x - thing.x, p.z - thing.z) < Math.max(0.5, thing.radius) && p.y > thing.y + 0.3 && p.y < thing.y + 3).length);
      expect(near.filter((count) => count > 8), thing.id).toHaveLength(1);
    }
  });

  it("hangs the start banner over the whole of the race road, higher than a racer hops, and the little flags across from it", () => {
    for (const model of [buildBanner(), buildFlags()]) {
      const box = bounds(corners(model));
      expect(box.min.y - terrainHeight(0, 45)).toBeGreaterThan(3.9);
      expect(box.min.z).toBeLessThan(45 - CIRCUIT.halfWidth);
      expect(box.max.z).toBeGreaterThan(45 + CIRCUIT.halfWidth);
      expect(box.max.y - terrainHeight(0, 45)).toBeLessThan(LAMP_HIGH.mast);
    }
    expect(BANNER.x).toBeGreaterThan(4.28);
    // Racers see it on their way up to the line, and Milo from the other side of it too.
    const cloth = facesOf(buildBanner()).filter((face) => Math.abs(face.middle.x - BANNER.x) < 0.005);
    const cogs = paintedIn(buildBanner(), BRASS.light);
    for (const side of [-1, 1]) {
      expect(cloth.filter((face) => face.looks.x * side > 0.9).length).toBeGreaterThan(200);
      expect(cogs.filter((p) => (p.x - BANNER.x) * side > 0.01).length).toBeGreaterThan(60);
    }
    expect(LAMPS).toHaveLength(13);
  });

  it("carries the letter tube on posts that reach right up to the glass and never into it", () => {
    POSTS.forEach((post, i) => {
      const model = buildPost(i);
      const near = TUBE_LINE.reduce((best, p) => (Math.hypot(p.x - post.x, p.z - post.z) < Math.hypot(best.x - post.x, best.z - post.z) ? p : best));
      const top = Math.max(...corners(model).map((p) => p.y));
      expect(top, post.id).toBeGreaterThan(near.y + TUBE.radius);
      for (const p of corners(model)) for (const q of TUBE_LINE) if (Math.abs(q.x - p.x) < 2 && Math.abs(q.z - p.z) < 2) expect(Math.hypot(p.x - q.x, p.y - q.y, p.z - q.z), post.id).toBeGreaterThan(TUBE.radius - 0.06);
    });
  });

  it("holds each great gear up from behind, and keeps every stand, roof and chimney out of their way", () => {
    const stands = buildGearStands();
    const back = GEAR_TRAIN_Z - COG_THICK / 2 - 0.02;
    for (const p of corners(stands)) expect(p.z).toBeLessThan(back);
    for (const gear of GREAT_GEARS.slice(1)) {
      const bearing = paintedIn(stands, BRASS.mid).filter((p) => Math.hypot(p.x - gear.x, p.y - gear.y) < 0.4);
      expect(bearing.length).toBeGreaterThan(10);
    }
    // Each pole begins at a plate on a roof, and ends at the bearing of a gear.
    const roofs = [6, 1.6 + SIZES.wheelhouse.wall];
    const poles = paintedIn(stands, COPPER.dark);
    const plates = paintedIn(stands, COPPER.deep);
    expect(plates.length).toBeGreaterThan(GREAT_GEARS.length * 16);
    for (const p of plates) {
      expect(Math.min(...roofs.map((roof) => Math.abs(p.y - roof)))).toBeLessThan(0.2);
      expect(poles.some((q) => Math.hypot(q.x - p.x, q.z - p.z) < 0.4 && Math.abs(q.y - p.y) < 0.2), `a pole on the plate at ${p.x.toFixed(1)}`).toBe(true);
    }
    for (const gear of GREAT_GEARS.slice(1)) expect(poles.filter((q) => Math.hypot(q.x - gear.x, q.y - gear.y) < 0.3).length).toBeGreaterThan(5);
    for (const p of corners(buildDistrict("west"))) {
      if (p.z < back || p.z > GEAR_TRAIN_Z + COG_THICK / 2 + 0.02) continue;
      for (const gear of GREAT_GEARS.slice(1)) expect(Math.hypot(p.x - gear.x, p.y - gear.y), `${p.x.toFixed(1)}, ${p.y.toFixed(1)}`).toBeGreaterThan(cogReach(gear.teeth, GREAT_TOOTH).tip);
    }
  });

  it("makes the bridges to walk on just at the top of their planks, with room under the rails of the canal's", () => {
    for (const bridge of [FOOTBRIDGE, ...ROOF_BRIDGES]) {
      const mesh = seen(buildCityBridge(bridge));
      for (let s = -bridge.length / 2 + 0.1; s < bridge.length / 2; s += 0.31) {
        const hit = new THREE.Raycaster(new THREE.Vector3(0.1, 20, s), new THREE.Vector3(0, -1, 0)).intersectObject(mesh)[0];
        if (hit) expect(Math.abs(20 - hit.distance - bridgeDeckHeight(bridge, s)), bridge.id).toBeLessThan(0.1);
      }
    }
  });

  it("makes the reels and the coil as high and as wide as what holds Milo up", () => {
    for (const step of REELS) {
      const box = bounds(corners(buildReel(step)));
      expect(box.max.y).toBeCloseTo(step.height, 1);
      expect(box.max.x).toBeCloseTo(step.radius, 1);
      expect(triangles(buildReel(step))).toBeLessThan(1200);
    }
    const box = bounds(corners(buildCoil(COILS[0])));
    expect(box.max.y).toBeCloseTo(COILS[0].capHeight, 1);
    expect(box.max.x).toBeCloseTo(COILS[0].capRadius, 1);
    expect(box.min.y).toBeLessThan(0.02);
  });

  it("brings the shaft of the drum to the end of the moving pavement, so low that Milo walks over it", () => {
    const casing = corners(buildEngine()).filter((p) => p.x > ENGINE.x + 1.2);
    const end = bounds(casing);
    expect(Math.abs(end.max.x + PAVEMENT.x)).toBeLessThan(PAVEMENT.halfWidth + 0.3);
    expect(end.max.z).toBeGreaterThan(PAVEMENT.to - 0.2);
    expect(end.max.y - terrainHeight(ENGINE.x, ENGINE.z)).toBeLessThan(0.3);
    expect(AVENUE.to).toBeLessThan(PAVEMENT.to);
  });

  it("lays the canal's coping level with its banks, and leaves the race road and the footbridge open", () => {
    const stones = corners(buildCoping());
    for (const p of stones) expect(p.y - terrainHeight(p.x, p.z)).toBeLessThan(0.35);
    for (const p of stones) expect(Math.abs(p.x + 62)).toBeGreaterThan(CIRCUIT.halfWidth + 0.5);
    for (const p of stones) expect(Math.abs(p.x - FOOTBRIDGE.x)).toBeGreaterThan(FOOTBRIDGE.width / 2);
  });

  it("stands the two boards in their frames, facing south", () => {
    // Greta's has a leaf beside it, with the big switch.
    for (const [model, most] of [[buildGearBoard(), 500], [buildSparkBoard(), 760]] as const) {
      expect(triangles(model)).toBeLessThan(most);
      expect(bounds(corners(model)).min.y).toBeLessThan(terrainHeight(GEAR_WORKS.x, GEAR_WORKS.z));
    }
  });

  it("has the big switch's leaf right beside Greta's board, both under one roof, and a golden spark where the lever is to go", () => {
    const model = buildSparkBoard();
    const [wires, leaf] = [bounds(paintedIn(model, BOARD_PAINT.sparks)), bounds(paintedIn(model, BOARD_PAINT.switch))];
    // One post between them.
    expect(leaf.min.x - wires.max.x).toBeCloseTo(0.28, 2);
    const roof = bounds(paintedIn(model, ENAMEL.teal));
    expect(roof.min.x).toBeLessThan(wires.min.x - 0.28);
    expect(roof.max.x).toBeGreaterThan(leaf.max.x + 0.28);
    const on = bounds(paintedIn(model, SIGN_PAINT.lit));
    const knob = sparkSpot(SWITCH.x + Math.sin(SWITCH.swing) * LEVER_ARM, SWITCH.y + Math.cos(SWITCH.swing) * LEVER_ARM);
    expect((on.min.x + on.max.x) / 2).toBeCloseTo(knob.x, 2);
    expect((on.min.y + on.max.y) / 2).toBeCloseTo(knob.y, 2);
    expect(on.max.x).toBeLessThan(leaf.max.x + 0.16);
    // Seen beside the knob while the lever is over at the other side.
    expect(on.max.x - on.min.x).toBeGreaterThan(0.4);
  });
});

describe("Pascal's bench before the Sorting House", () => {
  const house = () => buildSortingHouse().translate(SORTING_SITE.x, terrainHeight(SORTING_SITE.x, SORTING_SITE.z), SORTING_SITE.z);
  const foot = sorterSpot(0, 0, 0);

  it("is clear of the wall, its door, and the round shapes over it, which are seen over the sign", () => {
    const wall = SORTING_SITE.z + SIZES.sorting.front;
    expect(foot.z - SORTER.sign.back - 0.2).toBeGreaterThan(wall + 0.12);
    const door = bounds(paintedIn(house(), ENAMEL.red).filter((p) => p.z > wall && p.y < foot.y + 2));
    expect(foot.x - SORTER.box.out - SORTER.box.half).toBeGreaterThan(door.max.x + 0.3);
    const shapes = bounds(paintedIn(house(), COPPER.dark).filter((p) => p.z > wall && p.z < wall + 0.4 && p.y > foot.y + 2.2 && p.y < foot.y + SIZES.sorting.wall - 0.1));
    expect(shapes.min.y).toBeGreaterThan(foot.y + SORTER.sign.up + SORTER.sign.high + 0.08);
    // Under the eaves they are whole.
    expect(shapes.max.y).toBeLessThan(foot.y + SIZES.sorting.wall - 0.08);
  });

  it("has the mouth of the pipe over the belt's far end, with room under it for the biggest thing with a bow", () => {
    const mouth = bounds(paintedIn(house(), BRASS.light).filter((p) => p.x > SORTING_SITE.x + SIZES.sorting.half + 0.3));
    expect((mouth.min.x + mouth.max.x) / 2).toBeCloseTo(SORT_BELT.from, 1);
    expect((mouth.min.z + mouth.max.z) / 2).toBeCloseTo(SORT_BELT.z, 1);
    const over = mouth.min.y - foot.y - SORT_BELT.height;
    expect(over).toBeGreaterThan(TOY_SIZE.big * 1.35);
    expect(over).toBeLessThan(TOY_SIZE.big * 1.35 + 0.3);
    // As wide as what comes out of it.
    expect(mouth.max.x - mouth.min.x).toBeGreaterThan(TOY_SIZE.big + 0.2);
  });

  it("stands in the east with the house, and once only", () => {
    const signs = DISTRICTS.map((district) => paintedIn(buildDistrict(district), SORT_PAINT.sign).filter((p) => Math.hypot(p.x - foot.x, p.z - foot.z) < 4).length);
    expect(signs.map((many) => many > 0)).toEqual(DISTRICTS.map((district) => district === "east"));
  });
});

describe("where things live and grow", () => {
  it("keeps the dome's ring over Milo's head and its plants under the glass", () => {
    expect(GLASS.ring).toBeGreaterThan(3);
    GARDEN_TUBS.forEach((tub, i) => {
      const box = bounds(corners(buildTub(i, tub.radius)));
      const out = Math.hypot(tub.x + 36, tub.z - 63.5) + 1.7;
      const roof = GLASS.ring + Math.sqrt(Math.max(0, 1 - (out / GLASS.reach) ** 2)) * (GLASS.top - GLASS.ring);
      expect(box.max.y, tub.id).toBeLessThan(roof);
      expect(triangles(buildTub(i, tub.radius))).toBeLessThan(900);
    });
  });

  it("gives the Copper Pot a round door at the height of the ground and a tree far taller than the pot", () => {
    const model = buildHome();
    expect(bounds(corners(model)).max.y).toBeGreaterThan(POT.high * 2.5);
    expect(Math.abs(bounds(corners(model)).max.y - POT.tree)).toBeLessThan(0.4);
  });
});
