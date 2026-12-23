import * as THREE from "three";
import { beforeAll, describe, expect, it } from "vitest";
import { bridgeDeckHeight } from "@/game/world/props";
import { BRIDGES, CAROUSEL, COASTER_LEGS, GEMS, HANGING_HOUSE, HELTER, HOME, HOOP_STALL, JUMPING_CLOTHS, LANTERN_TREE, NPCS, SHOW_DRUMS, STAGE_SHELL, STALLS, STARS, WAGONS, WHEEL, WINDMILL } from "@/game/world/funfair/layout";
import { BASKET, helterPoint, SLIDE, SLIDE_CUSHION, SLIDE_LENGTH, slideAt } from "@/game/world/funfair/rides";
import { COASTER_SITE, GOLF_SITE, HANGING_HOUSE_SITE, RAIL, STAGE_SITE } from "@/game/world/funfair/sites";
import { terrainHeight } from "@/game/world/funfair/terrain";
import { fairRideAt, startFairRide } from "@/game/logic/fairRides";
import { GREEN as PUTTING } from "@/game/logic/lanternGolf";
import { bounds, corners, ready, triangles } from "@/test/models";
import { type Built, gathered, joined } from "./kit";
import {
  BOARDS,
  buildBasket,
  buildCarouselStand,
  buildCloth,
  buildCoasterFrame,
  buildDrum,
  buildGolfGreen,
  buildHangingHouse,
  buildHelter,
  buildHoopTent,
  buildJetty,
  buildLanternTree,
  buildMiloTent,
  buildRail,
  buildShellPanel,
  buildStage,
  buildStall,
  buildWagon,
  buildWheelStand,
  buildWindmill,
  FELT,
  FLOOR,
  PLACES,
  TOWER,
} from "./landmarks";
import { buildSolids } from "./solids";

const all = (thing: Built) => [...thing.solid, ...thing.glow];
const points = (thing: Built) => all(thing).flatMap(corners);
const box = (thing: Built) => bounds(points(thing));
/** Every drawn face of some geometries as something a ray can hit. */
const solidly = (geometries: readonly THREE.BufferGeometry[]) => geometries.map((g) => new THREE.Mesh(g, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })));
const hits = (geometries: readonly THREE.BufferGeometry[], from: THREE.Vector3, to: THREE.Vector3) =>
  new THREE.Raycaster(from, to.clone().sub(from).normalize(), 0, from.distanceTo(to)).intersectObjects(solidly(geometries));

describe("the landmarks of Lantern Fair", () => {
  const standing: readonly (readonly [string, () => Built, number, number])[] = [
    // Its slide runs out a little way before it.
    ["the helter-skelter", buildHelter, HELTER.radius + 1.5, HELTER.height + 0.4],
    ["the carousel's stand", buildCarouselStand, CAROUSEL.radius + 1.4, 1],
    ["a piece of the stage's shell", () => buildShellPanel(0), STAGE_SHELL[0].radius + 0.35, STAGE_SHELL[0].height + 0.5],
    ["the hoop tent", buildHoopTent, HOOP_STALL.radius + 0.7, HOOP_STALL.height + 0.7],
    ["the windmill", buildWindmill, WINDMILL.radius, WINDMILL.height],
    ["the wheel's stand", buildWheelStand, WHEEL.radius + 0.4, 9.4],
    ["the Hanging House", buildHangingHouse, HANGING_HOUSE.radius + 0.5, HANGING_HOUSE.height + 0.6],
    ["Milo's tent", buildMiloTent, HOME.radius + 0.5, 5.4],
    ["a wagon", () => buildWagon(0), WAGONS[0].radius + 0.5, WAGONS[0].height + 0.4],
    ["the lantern tree", buildLanternTree, 6.6, LANTERN_TREE.height + 0.6],
    ...STALLS.map((stall) => [`the stall with ${stall.id}`, () => buildStall(stall.id), stall.radius + 0.5, stall.height + 0.3] as const),
  ];
  it.each(standing)("stand %s on the ground, within its own patch and no higher than it is meant to be", (_, build, radius, height) => {
    const { min, max } = box(build());
    expect(min.y).toBeLessThan(0.08);
    expect(min.y).toBeGreaterThan(-1);
    expect(max.y).toBeLessThan(height);
    expect(max.y).toBeGreaterThan(height * 0.3);
    expect(Math.max(...points(build()).map((p) => Math.hypot(p.x, p.z)))).toBeLessThan(radius + (radius > 6 ? 0 : 0.35));
  });

  it("are drawn place by place where the sun falls on them, and all together where they glow, with nothing lost", () => {
    const built = () => Object.values(PLACES).map((build) => build());
    const { solids, glow } = gathered(built());
    expect(solids).toHaveLength(Object.keys(PLACES).length);
    const apart = built().map(joined);
    solids.forEach((solid, i) => expect(triangles(solid)).toBe(triangles(apart[i].solid!)));
    const sum = (geometries: (THREE.BufferGeometry | null)[]) => geometries.reduce((all, geometry) => all + (geometry ? triangles(geometry) : 0), 0);
    expect(triangles(glow!)).toBe(sum(apart.map((thing) => thing.glow)));
  });

  it("are painted and lit, whatever they are made of, and cost no more than forty-two thousand triangles together", () => {
    let count = 0;
    for (const build of Object.values(PLACES)) {
      const { solid, glow } = joined(build());
      for (const geometry of [solid, glow]) {
        if (!geometry) continue;
        ready(geometry);
        count += triangles(geometry);
      }
    }
    expect(count).toBeLessThan(42_000);
  });

  describe("the helter-skelter", () => {
    let helter: Built;
    beforeAll(() => {
      helter = buildHelter();
    });
    /** A place on the map, as the model has it. */
    const inside = ({ x, y, z }: { x: number; y: number; z: number }) => {
      const [c, s] = [Math.cos(HELTER.yaw), Math.sin(HELTER.yaw)];
      const [dx, dz] = [x - HELTER.x, z - HELTER.z];
      return new THREE.Vector3(dx * c - dz * s, y - HELTER.y, dx * s + dz * c);
    };

    it("has its slide just where Milo comes down, open above him all the way", () => {
      for (let along = 0.3; along < SLIDE_LENGTH - 0.2; along += 0.7) {
        const at = inside(slideAt(along));
        const below = hits(helter.solid, at.clone().setY(at.y + 0.3), at.clone().setY(at.y - 0.5));
        expect(below.length, along.toFixed(1)).toBeGreaterThan(0);
        expect(below[0].distance - 0.3, along.toFixed(1)).toBeGreaterThan(-0.06);
        expect(below[0].distance - 0.3, along.toFixed(1)).toBeLessThan(0.1);
        expect(hits(all(helter), at.clone().setY(at.y + 0.2), at.clone().setY(at.y + 1.55)), along.toFixed(1)).toHaveLength(0);
      }
    });

    it("lets Milo in at its door and shows him all the way up, as its front is open", () => {
      const model = all(helter);
      for (const y of [0.35, 0.9, 1.5]) expect(hits(model, new THREE.Vector3(0, y, 5), new THREE.Vector3(0, y, 0.2)), `${y}`).toHaveLength(0);
      for (const x of [-0.35, 0.35]) expect(hits(model, new THREE.Vector3(x, 0.9, 5), new THREE.Vector3(x, 0.9, 0.4))).toHaveLength(0);
      // Out at the top, to where the slide begins.
      const top = inside(slideAt(0));
      expect(top.x).toBeCloseTo(0, 1);
      for (const y of [0.4, 1, 1.4]) expect(hits(model, new THREE.Vector3(0, SLIDE.deck + y, 0.2), new THREE.Vector3(top.x, top.y + y, top.z))).toHaveLength(0);
    });

    it("leaves room for Milo and his ears all the way: in at the door over the rim of the basket, up, and out under the roof", () => {
      const model = all(helter);
      const from = helterPoint(0.4, 4.5);
      const ride = startFairRide("helter", { ...from, y: terrainHeight(from.x, from.z), yaw: 0 }, 0);
      const touched = new Set<string>();
      for (let t = 0; t < 8.6; t += 0.05) {
        const place = fairRideAt(ride, t);
        const at = inside(place);
        // A step at the foot of the tower may be under his feet; from his ankles to the tips of his ears nothing is in his way.
        for (const [dx, dz] of [[0.013, 0.007], [-0.26, 0.011], [0.27, 0.013], [0.017, 0.25], [0.011, -0.25]]) {
          const [x, z] = [at.x + dx, at.z + dz];
          if (hits(model, new THREE.Vector3(x, at.y + 0.16, z), new THREE.Vector3(x, at.y + 1.86, z)).length) touched.add(`${place.part} ${t.toFixed(2)}`);
        }
      }
      expect([...touched]).toEqual([]);
    });

    it("has a basket that fits into the tower with its rim where Milo hops over it", () => {
      const { min, max } = bounds(corners(buildBasket()));
      expect(max.x).toBeCloseTo(BASKET.radius, 1);
      expect(max.y).toBeCloseTo(BASKET.rim, 1);
      expect(max.y).toBeLessThan(BASKET.rim);
      expect(min.y).toBeGreaterThanOrEqual(0);
      const wall = TOWER.radius * Math.cos(Math.PI / TOWER.panels);
      expect(BASKET.inside + BASKET.radius).toBeLessThan(wall - 0.1);
    });

    it("has a cushion at the foot of the slide", () => {
      const cushion = inside({ ...SLIDE_CUSHION, y: terrainHeight(SLIDE_CUSHION.x, SLIDE_CUSHION.z) });
      // On the deck there is room for him to stand under the roof, from the middle to where the slide begins.
      for (const out of [0.1, 0.7, 1.4]) {
        // A little to one side, so that no ray slips through a seam of the cloth.
        const at = new THREE.Vector3(0.06, SLIDE.deck, out);
        expect(hits(all(helter), at.clone().setY(at.y + 0.2), at.clone().setY(at.y + 1.75)), `${out}`).toHaveLength(0);
      }
      const found = hits(helter.solid, cushion.clone().setY(cushion.y + 0.6), cushion.clone().setY(cushion.y - 0.3));
      expect(found.length).toBeGreaterThan(0);
      expect(cushion.y + 0.6 - found[0].distance).toBeLessThan(cushion.y + 0.2);
    });

    it("stands clear of where he waits before the door", () => {
      const before = helterPoint(0, 4.7);
      const at = inside({ ...before, y: HELTER.y });
      for (const p of points(helter)) if (p.y > 0.05 && p.y < 2.4) expect(Math.hypot(p.x - at.x, p.z - at.z)).toBeGreaterThan(0.9);
    });
  });

  it("hangs the bats' house upside down from its arch, clear of the ground, with its porch open to the south", () => {
    const { min } = box({ solid: buildHangingHouse().solid.filter((g) => g.userData.hung), glow: [] });
    expect(min.y).toBeGreaterThan(0.2);
    // Its roof is under it: the house gets narrower towards the ground.
    const hung = buildHangingHouse().solid.filter((g) => g.userData.hung).flatMap(corners);
    const wide = (from: number, to: number) => Math.max(...hung.filter((p) => p.y > from && p.y < to).map((p) => Math.abs(p.x)));
    expect(wide(min.y, min.y + 0.5)).toBeLessThan(wide(2.4, 4.4) * 0.6);
  });

  it("puts up a rail for the batlings to hang from, over where each belongs, high enough to hang clear of the ground", () => {
    const rail = buildRail();
    for (let k = -2; k <= 2; k++) {
      const x = RAIL.x + k * RAIL.gap;
      const ground = terrainHeight(x, RAIL.z);
      const over = hits(rail.solid, new THREE.Vector3(x, ground + 3, RAIL.z), new THREE.Vector3(x, ground, RAIL.z));
      expect(over.length).toBeGreaterThan(0);
      expect(3 - over[0].distance).toBeGreaterThan(1.5);
      expect(3 - over[0].distance).toBeLessThan(2.4);
    }
    expect(RAIL.z - HANGING_HOUSE_SITE.z).toBeGreaterThan(HANGING_HOUSE.radius);
  });

  /** How high the top of a built thing is at a place, or -1 where there is none of it. */
  const topAt = (thing: Built, x: number, z: number) => 1 - (hits(thing.solid, new THREE.Vector3(x, 1, z), new THREE.Vector3(x, -1, z))[0]?.distance ?? 2);

  // Paint on the grass is drawn a little nearer than it lies, the nearer the farther off the camera is: over such paint the rings of the golf
  // and the lines between the squares would be lost on a small screen.
  it("lays the stage on the grass as a solid floor, with its shell behind it and nothing standing where the tiles go", () => {
    const stage = buildStage();
    for (let x = -5; x <= 5; x += 0.45) {
      for (let z = -5; z <= 5; z += 0.45) {
        if (Math.hypot(x, z) > BOARDS.radius - 0.1) continue;
        // The ring round the boards lies a little over their ends.
        expect(topAt(stage, x, z), `${x}, ${z}`).toBeGreaterThan(FLOOR - 0.001);
        expect(topAt(stage, x, z), `${x}, ${z}`).toBeLessThan(FLOOR + 0.01);
      }
    }
    expect(FLOOR).toBeGreaterThan(0.015);
    expect(FLOOR).toBeLessThan(0.04);
    for (const p of points(stage)) if (Math.hypot(p.x, p.z) < 4.6) expect(p.y).toBeLessThan(0.04);
    for (const panel of STAGE_SHELL) expect(Math.hypot(panel.x - STAGE_SITE.x, panel.z - STAGE_SITE.z)).toBeGreaterThan(5.5);
  });

  it("walls the golf green just where the ball bounces, low enough to step over", () => {
    const green = buildGolfGreen();
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const found = hits(green.solid, new THREE.Vector3(dz * 0.3, 0.12, dx * 0.3), new THREE.Vector3(dx * 8 + dz * 0.3, 0.12, dz * 8 + dx * 0.3));
      expect(found[0].distance).toBeCloseTo(PUTTING.half, 1);
    }
    expect(box(green).max.y).toBeLessThan(0.34);
    // The felt is a solid floor too, over the ground everywhere.
    for (let x = -5.2; x <= 5.2; x += 0.8) {
      for (let z = -5.2; z <= 5.2; z += 0.8) {
        expect(topAt(green, x, z)).toBeCloseTo(FELT, 3);
        expect(terrainHeight(GOLF_SITE.x + x, GOLF_SITE.z + z) - terrainHeight(GOLF_SITE.x, GOLF_SITE.z)).toBeLessThan(FELT - 0.02);
      }
    }
  });

  it("carries the coaster's deck from its station to its end, on legs that reach the ground", () => {
    const frame = buildCoasterFrame();
    const { min, max } = box(frame);
    expect(min.x).toBeGreaterThan(COASTER_SITE.from - 3.4);
    expect(max.x).toBeLessThan(COASTER_SITE.to + 2.5);
    for (let x = COASTER_SITE.from; x <= COASTER_SITE.to; x += 1.7) {
      const found = hits(frame.solid, new THREE.Vector3(x, COASTER_SITE.deck + 0.2, COASTER_SITE.z + 0.62), new THREE.Vector3(x, COASTER_SITE.deck - 0.6, COASTER_SITE.z + 0.62));
      expect(found.length, `${x}`).toBeGreaterThan(0);
      expect(found[0].distance).toBeCloseTo(0.2, 1);
    }
    for (const leg of COASTER_LEGS) {
      const near = points(frame).filter((p) => Math.abs(p.x - leg.x) < 0.7);
      expect(Math.min(...near.map((p) => p.y - terrainHeight(p.x, p.z)))).toBeLessThan(0.05);
    }
  });

  it("makes the drums, the jetty and the jumping cloth just as high as Milo stands on them", () => {
    for (const step of SHOW_DRUMS) {
      const drum = bounds(corners(buildDrum(step)));
      expect(drum.max.y).toBeCloseTo(step.height, 1);
      expect(drum.max.x).toBeLessThan(step.radius + 0.12);
    }
    const jetty = BRIDGES[0];
    const deck = buildJetty(jetty);
    for (const s of [-5, -2, 0, 3, 5.4]) {
      const found = hits([deck], new THREE.Vector3(0.4, 6, s), new THREE.Vector3(0.4, -4, s));
      expect(6 - found[0].distance).toBeCloseTo(bridgeDeckHeight(jetty, s), 1);
    }
    const cloth = JUMPING_CLOTHS[0];
    const found = hits([buildCloth(cloth)], new THREE.Vector3(0.2, 3, 0.2), new THREE.Vector3(0.2, -1, 0.2));
    expect(3 - found[0].distance).toBeCloseTo(cloth.capHeight, 1);
  });

  it("hides no star, gem or friend inside anything that stands", () => {
    const solids = buildSolids();
    const within = (p: { x: number; y: number; z: number }, room: number) =>
      solids.filter((s) => {
        if (Math.abs(p.y - s.y) > s.half + 0.3) return false;
        const [dx, dz] = [p.x - s.x, p.z - s.z];
        if (s.shape === "drum") return Math.hypot(dx, dz) < s.radius + room;
        const across = dx * Math.cos(s.yaw) - dz * Math.sin(s.yaw);
        const out = dx * Math.sin(s.yaw) + dz * Math.cos(s.yaw);
        return Math.abs(across) < s.halfWide + room && Math.abs(out) < s.halfDeep + room;
      });
    for (const spot of [...STARS, ...GEMS]) expect(within(spot, 0.5).map((s) => s.of), spot.id).toEqual([]);
    for (const friend of NPCS) expect(within({ ...friend, y: friend.y + 0.6 }, 0.55).map((s) => s.of), friend.id).toEqual([]);
  });

  it("stops Milo at everything that is drawn at his height, and nowhere else", () => {
    // The show drums are steps to hop onto, and stop him as every step does.
    const steps = SHOW_DRUMS.map((step) => ({ shape: "drum" as const, x: step.x, y: step.y + step.height / 2, z: step.z, half: step.height / 2, radius: step.radius }));
    const solids = [...buildSolids(), ...steps];
    /** How far a spot is from the nearest solid that is there between his ankles and his chest: under 0 inside one. */
    const nearest = (x: number, z: number, from: number, to: number) => {
      let best = Infinity;
      for (const s of solids) {
        if (s.y + s.half < from || s.y - s.half > to) continue;
        const [dx, dz] = [x - s.x, z - s.z];
        if (s.shape === "drum") best = Math.min(best, Math.hypot(dx, dz) - s.radius);
        else {
          const across = Math.abs(dx * Math.cos(s.yaw) - dz * Math.sin(s.yaw)) - s.halfWide;
          const out = Math.abs(dx * Math.sin(s.yaw) + dz * Math.cos(s.yaw)) - s.halfDeep;
          best = Math.min(best, Math.max(across, out));
        }
      }
      return best;
    };
    for (const [name, build] of Object.entries(PLACES)) {
      const thing = build();
      for (const p of thing.solid.flatMap(corners)) {
        const over = p.y - terrainHeight(p.x, p.z);
        if (over < 0.5 || over > 1.3) continue;
        expect(nearest(p.x, p.z, p.y - 0.3, p.y + 0.3), `${name} at ${p.x.toFixed(1)}, ${over.toFixed(1)}, ${p.z.toFixed(1)}`).toBeLessThan(0.45);
      }
    }
  });
});
