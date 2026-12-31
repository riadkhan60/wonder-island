import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { bridgeDeckHeight } from "@/game/world/props";
import { APPLE, BRIDGES, DEWDROPS, HOME, LANDING_LEAVES, LANDING_POTS, LEAF_HOUSE, LILY_PADS, POT_HOUSES, STAIR_POTS, STARS, GEMS, NPCS, WATERING_CAN } from "@/game/world/garden/layout";
import { PLANTING } from "@/game/logic/seedRows";
import { CABBAGE, CABBAGES, CARROTS, PATCH } from "@/game/world/garden/sites";
import { bounds, corners, paintedIn, triangles } from "@/test/models";
import { buildApple, buildCabbage, buildCarrot, buildGiantDewdrop, buildLandingLeaf, buildLandmarks, buildLeafHouse, buildLilyPad, buildPotHouse, buildPotStep, buildSilkBridge, buildTeapot, buildVegetables, buildWateringCan } from "./landmarks";
import { CHINA, DOOR, GROUND, LANDING, PAD, POT, SILK, VEGETABLES } from "./palette";
import { seedSpot, STAND } from "./play";
import { buildSolids } from "./solids";

const box = (geometry: THREE.BufferGeometry) => bounds(corners(geometry));

/** What someone looking straight down on a model sees first at (x, z), as a height and a colour. */
function fromAbove(geometry: THREE.BufferGeometry, x: number, z: number): { y: number; color: THREE.Color } | null {
  const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial());
  const ray = new THREE.Raycaster(new THREE.Vector3(x, 30, z), new THREE.Vector3(0, -1, 0));
  const hit = ray.intersectObject(mesh)[0];
  return hit ? { y: hit.point.y, color: new THREE.Color().fromBufferAttribute(geometry.attributes.color, hit.face!.a) } : null;
}
const near = (a: THREE.Color, hex: string) => {
  const b = new THREE.Color(hex);
  return Math.abs(a.r - b.r) + Math.abs(a.g - b.g) + Math.abs(a.b - b.b) < 0.05;
};

describe("the landmarks of Dewdrop Garden", () => {
  const houses = [
    ["Milo's teapot", buildTeapot(), HOME.radius, 4.7],
    ["Lacey's leaf house", buildLeafHouse(), LEAF_HOUSE.radius, LEAF_HOUSE.height],
    ["a pot house", buildPotHouse("#3fa7c4"), POT_HOUSES[0].radius, 5.2],
  ] as const;

  it.each(houses)("stand %s on the ground, within its own patch below Milo's ears, a door in front", (_, geometry, radius, height) => {
    const { min, max } = box(geometry);
    expect(min.y).toBeGreaterThan(-0.1);
    expect(min.y).toBeLessThan(0.05);
    expect(max.y).toBeLessThan(height + 0.1);
    const low = corners(geometry).filter((p) => p.y < 1.2);
    expect(Math.max(...low.map((p) => Math.hypot(p.x, p.z)))).toBeLessThan(radius + 0.45);
    const knob = bounds(paintedIn(geometry, DOOR.knob));
    expect(knob.min.z).toBeGreaterThan(radius * 0.55);
    expect(knob.min.y).toBeGreaterThan(0.5);
  });

  /**
   * What someone sees first of a round house, standing right in front of a
   * point of its wall and looking straight at it: `yaw` is the way round the
   * house to that point, `right` how far along the wall from there. Things of
   * the colours in `without` are looked through, to find the wall behind them.
   */
  const seen = (house: THREE.BufferGeometry, yaw: number, right: number, y: number, without: string[] = []) => {
    const from = new THREE.Vector3(Math.sin(yaw) * 9 + Math.cos(yaw) * right, y, Math.cos(yaw) * 9 - Math.sin(yaw) * right);
    const ray = new THREE.Raycaster(from, new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw)));
    for (const hit of ray.intersectObject(new THREE.Mesh(house, new THREE.MeshBasicMaterial()))) {
      const color = new THREE.Color().fromBufferAttribute(house.attributes.color, hit.face!.a);
      if (!without.some((hex) => near(color, hex))) return { color, away: hit.distance };
    }
    throw new Error("There is nothing of the house there.");
  };
  const seenAt = (house: THREE.BufferGeometry, yaw: number, right: number, y: number) => seen(house, yaw, right, y).color;
  /** Things painted on a round house in one colour, one after another round it: which way each is, and how high its middle is. */
  const roundTheHouse = (points: THREE.Vector3[]) => {
    const found: { yaw: number; y: number; low: number; high: number }[] = [];
    const sorted = points.map((p) => ({ p, yaw: Math.atan2(p.x, p.z) })).sort((a, b) => a.yaw - b.yaw);
    // Counted from the widest gap there is, so nothing is cut in two where the turns start again from the back of the house.
    const gap = (i: number) => (i === 0 ? sorted[0].yaw + Math.PI * 2 - sorted[sorted.length - 1].yaw : sorted[i].yaw - sorted[i - 1].yaw);
    const start = sorted.reduce((best, _, i) => (gap(i) > gap(best) ? i : best), 0);
    const turns = [...sorted.slice(start), ...sorted.slice(0, start).map(({ p, yaw }) => ({ p, yaw: yaw + Math.PI * 2 }))];
    let group: typeof turns = [];
    const close = () => {
      if (group.length === 0) return;
      const ys = group.map(({ p }) => p.y);
      const [low, high] = [Math.min(...ys), Math.max(...ys)];
      found.push({ yaw: (group[0].yaw + group[group.length - 1].yaw) / 2, y: (low + high) / 2, low, high });
      group = [];
    };
    for (const turn of turns) {
      if (group.length > 0 && turn.yaw - group[group.length - 1].yaw > 0.12) close();
      group.push(turn);
    }
    close();
    return found;
  };
  const RING = Array.from({ length: 12 }, (_, i) => (i / 12) * Math.PI * 2);

  it("sets every window whole on its leaning or bulging wall: its frame shows all the way round, and its pane inside", () => {
    const trim = "#3fa7c4";
    for (const [house, frame, count] of [[buildPotHouse(trim), trim, 2], [buildTeapot(), CHINA.blue, 1]] as const) {
      const windows = roundTheHouse(paintedIn(house, DOOR.glass));
      expect(windows).toHaveLength(count);
      for (const { yaw, y } of windows) {
        for (const a of RING) {
          const [right, up] = [Math.sin(a), Math.cos(a)];
          const spot = [house, yaw, right * 0.38, y + up * 0.375] as const;
          expect(near(seenAt(...spot), frame), `frame ${yaw.toFixed(2)} at ${a.toFixed(1)}`).toBe(true);
          // It stands out from the wall, by about as much on every side.
          const proud = seen(...spot, [frame, DOOR.glass]).away - seen(...spot).away;
          expect(proud, `frame ${yaw.toFixed(2)} at ${a.toFixed(1)}`).toBeGreaterThan(0.05);
          expect(proud, `frame ${yaw.toFixed(2)} at ${a.toFixed(1)}`).toBeLessThan(0.16);
        }
        // Between its two bars, which stand upright and lie level.
        for (const [right, up] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
          expect(near(seenAt(house, yaw, right * 0.17, y + up * 0.17), DOOR.glass), `pane ${yaw.toFixed(2)} at ${right} ${up}`).toBe(true);
          expect(near(seenAt(house, yaw, right * 0.17, y), frame), `level bar ${yaw.toFixed(2)}`).toBe(true);
          expect(near(seenAt(house, yaw, 0, y + up * 0.17), frame), `upright bar ${yaw.toFixed(2)}`).toBe(true);
        }
      }
    }
  });

  it("paints whole round dots on the teapot and over the doors of the pot houses, none of them half sunk in the wall", () => {
    const trim = "#3fa7c4";
    const pot = buildPotHouse(trim);
    const teapot = buildTeapot();
    // The deep blue ones are below the belly, away from the frame of the door and the foot of the handle.
    const low = paintedIn(teapot, CHINA.blue).filter((p) => p.y > 0.6 && p.y < 1.295 && Math.abs(Math.atan2(p.x, p.z)) > 0.55 && !(p.x < 0 && Math.abs(p.z) < 0.4));
    const dots = [
      ...roundTheHouse(low).map((dot) => ({ house: teapot, colour: CHINA.blue as string, radius: 0.3, ...dot })),
      ...roundTheHouse(paintedIn(teapot, CHINA.blueLight)).map((dot) => ({ house: teapot, colour: CHINA.blueLight as string, radius: 0.3, ...dot })),
      ...roundTheHouse(paintedIn(pot, trim).filter((p) => p.y > 2.95 && p.y < 3.6)).map((dot) => ({ house: pot, colour: trim, radius: 0.15, ...dot })),
    ];
    expect(dots).toHaveLength(3 + 4 + 3);
    for (const { house, colour, radius, yaw, y } of dots) {
      for (const a of RING) {
        const [right, up] = [Math.sin(a) * radius * 0.85, Math.cos(a) * radius * 0.8];
        expect(near(seenAt(house, yaw, right, y + up), colour), `${colour} dot ${yaw.toFixed(2)} at ${a.toFixed(1)}`).toBe(true);
      }
    }
  });

  it("joins every door to its house: its frame shows all round it, and reaches back into the wall from the ground to the top of its arch", () => {
    const trim = "#3fa7c4";
    const tall = 1.94;
    for (const [house, frame, widest, wall] of [[buildPotHouse(trim), trim, 0.74, 0.4], [buildTeapot(), CHINA.blue, 0.715, 0.9]] as const) {
      // All the way over the arch, from right in front, the wall never pokes through the frame.
      for (let a = -1.5; a <= 1.51; a += 0.25) {
        const [right, up] = [Math.sin(a) * (widest - 0.07), tall - widest + Math.cos(a) * (widest - 0.07)];
        expect(near(seenAt(house, 0, right, up), frame), `${frame} arch at ${a}`).toBe(true);
      }
      for (const y of [0.15, 0.6, 1, 1.3, 1.6, 1.8]) {
        // Half as wide as the frame is at this height: the same all the way up to where its arch begins.
        const half = Math.sqrt(widest ** 2 - Math.max(0, y - (tall - widest)) ** 2);
        // From right in front: the frame on either side, and the wood of the door in the middle.
        for (const side of [-1, 1]) expect(near(seenAt(house, 0, side * (half - 0.06), y), frame), `${frame} ${y} ${side}`).toBe(true);
        if (y < 1.7) expect(near(seenAt(house, 0, 0.05, y), DOOR.wood), `${frame} ${y}`).toBe(true);
        // Looking along the wall from the side at the door's frame, just behind its front: nothing is seen past it but the frame.
        const from = new THREE.Vector3(9, y, 0);
        const mesh = new THREE.Mesh(house, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
        const front = Math.max(...paintedIn(house, frame).filter((p) => p.y < tall + 0.05 && Math.abs(p.x) < widest + 0.03).map((p) => p.z));
        for (let z = front - 0.06; z > front - wall; z -= 0.05) {
          const hit = new THREE.Raycaster(from.clone().setZ(z), new THREE.Vector3(-1, 0, 0)).intersectObject(mesh)[0];
          expect(hit, `${frame} ${y} ${z.toFixed(2)}`).toBeDefined();
          expect(hit.point.x, `${frame} ${y} ${z.toFixed(2)}`).toBeGreaterThan(half - 0.05);
        }
      }
    }
  });

  it("stand the watering can and the apple as tall as they were measured", () => {
    for (const [geometry, spec] of [[buildWateringCan(), WATERING_CAN], [buildApple(), APPLE]] as const) {
      expect(box(geometry).max.y).toBeGreaterThan(spec.height - 0.5);
      expect(box(geometry).max.y).toBeLessThan(spec.height + 0.35);
      const low = corners(geometry).filter((p) => p.y < 1.5);
      expect(Math.max(...low.map((p) => Math.hypot(p.x, p.z)))).toBeLessThan(spec.radius + 0.1);
    }
  });

  it("are drawn in one go, for less than 27,000 triangles together", () => {
    const all = buildLandmarks();
    expect(all.attributes.color).toBeDefined();
    expect(triangles(all)).toBeLessThan(27000);
  });
});

describe("what Milo climbs, crosses and lands on", () => {
  it("tops every pot with flat clay just where he stands, as wide as he can stand on it", () => {
    for (const pot of [...STAIR_POTS, ...LANDING_POTS]) {
      const geometry = buildPotStep(pot);
      for (const x of [0.05, pot.radius * 0.5, pot.radius * 0.88]) {
        const seen = fromAbove(geometry, x, 0.02);
        expect(seen, pot.id).not.toBeNull();
        expect(Math.abs(seen!.y - pot.height), pot.id).toBeLessThan(0.1);
      }
    }
    expect(near(fromAbove(buildPotStep(STAIR_POTS[0]), 0.3, 0.3)!.color, POT.top)).toBe(true);
  });

  it("marks the tall pots, and none of the stair, with the same yellow ring as the landing leaves", () => {
    for (const pot of LANDING_POTS) expect(paintedIn(buildPotStep(pot), LANDING.ring).length).toBeGreaterThan(20);
    for (const pot of STAIR_POTS) expect(paintedIn(buildPotStep(pot), LANDING.ring)).toHaveLength(0);
    expect(paintedIn(buildLandingLeaf(), LANDING.ring).length).toBeGreaterThan(20);
  });

  it("shows the green top of every lily pad to someone looking down, right where Milo stands", () => {
    for (const pad of LILY_PADS) {
      const geometry = buildLilyPad(pad);
      for (const [x, z] of [[0.3, -0.3], [-0.5, -0.7], [0.9, -0.35]]) {
        const seen = fromAbove(geometry, x, z);
        expect(seen, pad.id).not.toBeNull();
        expect(Math.abs(seen!.y - pad.height), pad.id).toBeLessThan(0.05);
      }
      expect(near(fromAbove(geometry, 0.3, -0.35)!.color, PAD.top), pad.id).toBe(true);
    }
  });

  it("lays the landing leaves flat, no higher than a step over grass, as wide as Shimmer's rules say", () => {
    const { min, max } = box(buildLandingLeaf());
    expect(max.y).toBeLessThan(0.2);
    expect(max.x).toBeGreaterThan(LANDING_LEAVES[0].radius * 0.85);
    expect(min.z).toBeLessThan(-LANDING_LEAVES[0].radius);
  });

  it("weaves the silk bridge right under Milo's feet from bank to bank, and hangs dew along its rails", () => {
    const [bridge] = BRIDGES;
    const geometry = buildSilkBridge(bridge);
    for (let s = -bridge.length / 2 + 0.2; s < bridge.length / 2; s += 0.7) {
      const seen = fromAbove(geometry, 0.2, s);
      expect(seen).not.toBeNull();
      expect(Math.abs(seen!.y - bridgeDeckHeight(bridge, s))).toBeLessThan(0.07);
    }
    expect(paintedIn(geometry, SILK.deck).length).toBeGreaterThan(20);
    expect(triangles(geometry)).toBeLessThan(5000);
  });

  it("rounds the giant dewdrop up to where it bounces him", () => {
    const [spec] = DEWDROPS;
    const seen = fromAbove(buildGiantDewdrop(spec), 0, 0)!;
    expect(seen.y).toBeGreaterThan(spec.capHeight - 0.05);
    expect(seen.y).toBeLessThan(spec.capHeight + 0.12);
  });

  it("lays the dewdrop on a leaf that shows all round it, darker than the grass", () => {
    const [spec] = DEWDROPS;
    const drop = buildGiantDewdrop(spec);
    let shows = 0;
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      const leaf = fromAbove(drop, Math.sin(a) * spec.capRadius * 1.15, Math.cos(a) * spec.capRadius * 1.15);
      if (!leaf) continue;
      shows++;
      const dark = (c: THREE.Color) => c.r + c.g + c.b;
      for (const grass of [GROUND.grass, GROUND.grassDeep]) expect(dark(leaf.color)).toBeLessThan(dark(new THREE.Color(grass)) * 0.75);
    }
    expect(shows).toBeGreaterThan(20);
  });
});

describe("what stops Milo in Dewdrop Garden", () => {
  const solids = buildSolids();

  it("leaves every star, gem and friend free to be walked up to", () => {
    for (const spot of [...STARS.filter((s) => !s.ride), ...GEMS, ...NPCS]) {
      for (const solid of solids) {
        const reach = solid.shape === "drum" ? solid.radius : Math.hypot(solid.halfWide, solid.halfDeep);
        if (spot.y - 1 > solid.y + solid.half) continue;
        expect(Math.hypot(spot.x - solid.x, spot.z - solid.z), `${spot.id} and ${solid.of}`).toBeGreaterThan(reach + 0.45);
      }
    }
  });

  it("stands something solid at each house, the watering can, the apple and each game's thing", () => {
    const names = solids.map((s) => s.of);
    for (const of of ["teapot", "leaf-house", "pot-house-1", "pot-house-2", "pot-house-3", "watering-can", "apple", "painting-board", "cake-table", "dew-stalk", "leaf-drum"]) expect(names).toContain(of);
  });
});

describe("what Anton has grown", () => {
  it("stands along the edges of his patch, on the dug earth, and leaves the seeds of the game, Milo and the way in their room", () => {
    const { west, east, north, south } = PATCH.ground;
    const all = [...CABBAGES, ...CARROTS];
    const full = [seedSpot(PLANTING.mostRows, PLANTING.mostEach, 0, 0), seedSpot(PLANTING.mostRows, PLANTING.mostEach, PLANTING.mostRows - 1, PLANTING.mostEach - 1)];
    for (const { x, z } of all) {
      expect(x - CABBAGE.reach).toBeGreaterThan(west);
      expect(x + CABBAGE.reach).toBeLessThan(east);
      expect(z - CABBAGE.reach).toBeGreaterThan(north);
      expect(z + CABBAGE.reach).toBeLessThan(south);
      const clear = x < full[0].x - 1.5 || x > full[1].x + 1.5 || z < full[0].z - 1.5 || z > full[1].z + 1.5;
      expect(clear, `${x}, ${z}`).toBe(true);
      expect(Math.hypot(x - STAND.planting.x, z - STAND.planting.z)).toBeGreaterThan(2.5);
    }
    // Enough of it that the patch is no bare field.
    expect(all.length).toBeGreaterThan(28);
  });

  it("is a cabbage with a heart in open leaves, and a carrot with orange shoulders under green", () => {
    for (const red of [false, true]) {
      const box = bounds(corners(buildCabbage(red)));
      expect(box.max.x).toBeLessThanOrEqual(CABBAGE.reach + 0.02);
      expect(box.max.y).toBeCloseTo(CABBAGE.height, 1);
    }
    const carrot = buildCarrot();
    const orange = bounds(paintedIn(carrot, VEGETABLES.carrot));
    expect(orange.min.y).toBeLessThan(0);
    expect(orange.max.y).toBeGreaterThan(0.2);
    expect(bounds(corners(carrot)).max.y).toBeGreaterThan(1);
    expect(triangles(buildVegetables())).toBeLessThan(6000);
    // All of them are out there, and not only in the seed bag.
    const shoulders = paintedIn(buildLandmarks(), VEGETABLES.carrot);
    for (const { x, z } of CARROTS) expect(shoulders.some((point) => Math.hypot(point.x - x, point.z - z) < 0.5), `${x}, ${z}`).toBe(true);
  });
});
