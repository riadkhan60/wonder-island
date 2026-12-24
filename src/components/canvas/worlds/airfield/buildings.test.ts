import * as THREE from "three";
import { beforeAll, describe, expect, it } from "vitest";
import { GLIDER_NESTS, HAT_BOXES, HOME, LIGHTHOUSE, NEST_TREE, PARASOLS, TERMINAL, TERMINAL_HOUSE, TOWER, WINDMILL } from "@/game/world/airfield/layout";
import { NEST_TREE_REACH } from "@/game/world/airfield/scenery";
import { apart } from "@/test/colours";
import { bounds, corners, type Face, facesOf, paintedIn, reach, ready, reads, triangles, UP } from "@/test/models";
import {
  buildCabin,
  buildLighthouse,
  buildNestTree,
  buildSails,
  buildTerminal,
  buildTower,
  buildWindmill,
  CAB,
  CABIN,
  LANTERN,
  NEST_HOUSE,
  SAILS,
  TERMINAL_SIGN,
  TOWER_SIGN,
} from "./buildings";
import { BUTTERCUP, PAINT, WOOD } from "./palette";

/** The right hand of whoever looks at a front, which faces south. */
const EAST = new THREE.Vector3(1, 0, 0);
const wood = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
/** What a look at a model meets first. */
function looker(geometry: THREE.BufferGeometry) {
  const mesh = new THREE.Mesh(geometry, wood);
  const faces = facesOf(geometry);
  const ray = new THREE.Raycaster();
  return (from: readonly [number, number, number], to: readonly [number, number, number]): (Face & { at: THREE.Vector3 }) | null => {
    const [a, b] = [new THREE.Vector3(...from), new THREE.Vector3(...to)];
    ray.set(a, b.clone().sub(a).normalize());
    ray.far = a.distanceTo(b);
    const [hit] = ray.intersectObject(mesh);
    return hit ? { ...faces[hit.faceIndex!], at: hit.point } : null;
  };
}
type Look = ReturnType<typeof looker>;
/** How far from the middle a round railing of a height stands that goes all round, whichever way one looks at it. */
function railed(look: Look, floor: number, high: number): number {
  const met = Array.from({ length: 30 }, (_, i) => {
    const [x, z] = [Math.sin(i * 0.2094 + 0.05), Math.cos(i * 0.2094 + 0.05)];
    const { at } = look([x * 9, floor + high, z * 9], [0, floor + high, 0])!;
    return Math.hypot(at.x, at.z);
  });
  expect(Math.max(...met) - Math.min(...met)).toBeLessThan(0.12);
  return Math.min(...met);
}

const BUILDINGS: readonly (readonly [name: string, build: () => THREE.BufferGeometry, radius: number, height: number, triangles: number])[] = [
  ["the control tower", buildTower, TOWER.radius, TOWER.height, 3_600],
  ["the terminal", buildTerminal, 13, TERMINAL.height, 6_500],
  ["the windmill", buildWindmill, WINDMILL.radius, WINDMILL.height, 2_400],
  ["the lighthouse", buildLighthouse, LIGHTHOUSE.radius, LIGHTHOUSE.height, 3_200],
  ["the tallest pine", buildNestTree, NEST_TREE_REACH + 1, NEST_TREE.height, 4_200],
  ["Milo's home", buildCabin, HOME.radius, 4.2, 4_200],
];

describe("the buildings of Skylark Airfield", () => {
  it.each(BUILDINGS)("stand %s on the ground, on its own patch and as high as the plane's sky has it, for a fair price", (_, build, radius, height, most) => {
    const model = build();
    ready(model);
    expect(triangles(model)).toBeLessThan(most);
    const { min, max } = bounds(corners(model));
    expect(min.y).toBeLessThan(0.02);
    expect(min.y).toBeGreaterThan(-0.6);
    expect(max.y).toBeLessThan(height + 0.05);
    expect(max.y).toBeGreaterThan(height * 0.72);
    expect(reach(corners(model))).toBeLessThan(radius + 0.35);
  });

  it.each(BUILDINGS)("paint nothing on %s in the yellow that is Buttercup's alone", (_, build) => {
    for (const face of facesOf(build())) {
      const { r, g, b } = face.colour;
      expect(apart(new THREE.Color(r, g, b), BUTTERCUP)).toBeGreaterThan(0.075);
    }
  });
});

describe("the control tower", () => {
  let look: Look;
  let model: THREE.BufferGeometry;
  beforeAll(() => {
    model = buildTower();
    look = looker(model);
  });

  it("has its door to the south, where the path comes from", () => {
    const door = look([0, 0.9, 8], [0, 0.9, 0])!;
    expect(door.is(PAINT.red)).toBe(true);
    expect(door.looks.z).toBeGreaterThan(0.9);
    expect(look([8, 0.9, 0], [0, 0.9, 0])!.is(PAINT.red)).toBe(false);
  });

  it("has its name over the door", () => {
    expect(TOWER_SIGN.text).toBe("TOWER");
    expect(reads(paintedIn(model, PAINT.ink), EAST, UP, TOWER_SIGN.text, TOWER_SIGN)).toBe(true);
  });

  it("has glass all round at the top, from where one sees everybody who is in the air", () => {
    const { floor, eaves } = CAB;
    expect(floor).toBeGreaterThan(TOWER.height * 0.6);
    let glass = 0;
    for (let i = 0; i < 48; i++) {
      const [x, z] = [Math.sin((i / 48) * Math.PI * 2), Math.cos((i / 48) * Math.PI * 2)];
      const y = floor + (eaves - floor) * 0.6;
      const met = look([x * 9, y, z * 9], [0, y, 0])!;
      if (met.is(PAINT.glass) || met.is(PAINT.glassHigh) || apart(met.colour, PAINT.glass) < 0.1) glass++;
    }
    expect(glass).toBeGreaterThan(36);
  });

  it("has a railing all round its balcony", () => {
    expect(railed(look, CAB.floor, 0.8)).toBeCloseTo(2.8, 1);
  });

  it("leaves Milo room to walk under its balcony", () => {
    const wide = corners(model).filter((p) => Math.hypot(p.x, p.z) > 2.3 && p.y > 0.5);
    expect(Math.min(...wide.map((p) => p.y))).toBeGreaterThan(3);
  });

  it("has a skylark on its roof, the highest thing on it", () => {
    const { max } = bounds(corners(model));
    expect(max.y).toBeCloseTo(TOWER.height, 0);
    const bird = corners(model).filter((p) => p.y > max.y - 0.7);
    // As flat as a weathervane, and longer than it is high.
    const box = bounds(bird);
    const [long, deep] = [Math.max(box.max.x - box.min.x, box.max.z - box.min.z), Math.min(box.max.x - box.min.x, box.max.z - box.min.z)];
    expect(long).toBeGreaterThan(0.8);
    expect(deep).toBeLessThan(0.2);
  });
});

describe("the terminal", () => {
  let look: Look;
  let model: THREE.BufferGeometry;
  /** The middle of the house in the model, which stands on its terrace's middle. */
  const house = { x: TERMINAL_HOUSE.x - TERMINAL.x, z: TERMINAL_HOUSE.z - TERMINAL.z };
  beforeAll(() => {
    model = buildTerminal();
    look = looker(model);
  });

  it("is a house as long and as wide as the rules have it, with its door to the terrace", () => {
    for (const side of [-1, 1]) {
      // The hat boxes stand a little way off its west end.
      const end = look([house.x + side * 8.4, 1.2, house.z], [house.x, 1.2, house.z])!;
      expect(Math.abs(end.at.x - house.x)).toBeCloseTo(TERMINAL_HOUSE.halfLength, 0);
      const wall = look([house.x + 3.6, 1.2, house.z + side * 20], [house.x + 3.6, 1.2, house.z])!;
      expect(Math.abs(wall.at.z - house.z)).toBeCloseTo(TERMINAL_HOUSE.halfWidth, 0);
    }
    const door = look([house.x, 1, house.z + 9], [house.x, 1, house.z])!;
    expect(door.at.z).toBeGreaterThan(house.z + TERMINAL_HOUSE.halfWidth - 0.2);
  });

  it("tells whoever stands on the terrace where they are", () => {
    expect(TERMINAL_SIGN.text).toBe("SKYLARK");
    const ink = paintedIn(model, PAINT.ink);
    expect(reads(ink, EAST, UP, TERMINAL_SIGN.text, TERMINAL_SIGN)).toBe(true);
    // Nothing hangs in front of it.
    const box = bounds(ink);
    const seen = [0.1, 0.3, 0.5, 0.7, 0.9].map((t) => look([THREE.MathUtils.lerp(box.min.x, box.max.x, t), (box.min.y + box.max.y) / 2 - 2, 20], [THREE.MathUtils.lerp(box.min.x, box.max.x, t), (box.min.y + box.max.y) / 2, box.min.z - 0.4])!);
    for (const { at } of seen) expect(at.z).toBeGreaterThan(box.min.z - 0.2);
    for (const { at } of seen) expect(at.z).toBeLessThan(box.max.z + 0.2);
  });

  it("has a parasol over each table, high enough for Milo's ears", () => {
    expect(PARASOLS).toHaveLength(2);
    for (const { x, z, height, radius } of PARASOLS) {
      const [px, pz] = [x - TERMINAL.x, z - TERMINAL.z];
      const cloth = look([px + 0.5, 12, pz + 0.3], [px + 0.5, 0, pz + 0.3])!;
      expect(cloth.at.y).toBeGreaterThan(2);
      expect(cloth.at.y).toBeLessThan(height + 0.1);
      // There is a table under it.
      const table = look([px + 0.35, 1.8, pz + 0.2], [px + 0.35, 0, pz + 0.2])!;
      expect(table.at.y).toBeGreaterThan(0.5);
      expect(table.at.y).toBeLessThan(1.1);
      const near = corners(model).filter((p) => Math.hypot(p.x - px, p.z - pz) < 2 && p.y > 0.2 && p.y < 1.5);
      expect(Math.max(...near.map((p) => Math.hypot(p.x - px, p.z - pz)))).toBeLessThan(radius + 0.12);
      const over = corners(model).filter((p) => Math.hypot(p.x - px, p.z - pz) > radius && Math.hypot(p.x - px, p.z - pz) < 1.9 && p.y > 0.2 && p.y < 3);
      expect(Math.min(...over.map((p) => p.y))).toBeGreaterThan(1.7);
    }
  });

  it("has three hat boxes beside it, each as wide and as high as the step it is, flat on top and in a colour of its own", () => {
    const lids = HAT_BOXES.map(({ x, z, y, radius, height }) => {
      const [bx, bz, up] = [x - TERMINAL.x, z - TERMINAL.z, y - TERMINAL.y];
      for (let i = 0; i < 12; i++) {
        const [sin, cos] = [Math.sin((i / 6) * Math.PI), Math.cos((i / 6) * Math.PI)];
        const top = look([bx + sin * radius * 0.8, 9, bz + cos * radius * 0.8], [bx + sin * radius * 0.8, 0, bz + cos * radius * 0.8])!;
        expect(top.at.y - up).toBeCloseTo(height, 1);
        // The next box stands so near that there is room for no more than a paw between them.
        const side = look([bx + sin * (radius + 0.09), 0.5, bz + cos * (radius + 0.09)], [bx, 0.5, bz])!;
        expect(Math.hypot(side.at.x - bx, side.at.z - bz)).toBeGreaterThan(radius - 0.12);
        expect(Math.hypot(side.at.x - bx, side.at.z - bz)).toBeLessThan(radius + 0.06);
      }
      return look([bx + 0.2, 9, bz + radius * 0.75], [bx + 0.2, 0, bz + radius * 0.75])!.colour;
    });
    lids.forEach((lid, i) => lids.slice(i + 1).forEach((other) => expect(apart(lid, other)).toBeGreaterThan(0.12)));
  });
});

describe("the old windmill", () => {
  it("turns its sails in front of it, clear of its walls and well over Milo's head", () => {
    const mill = buildWindmill();
    const sails = corners(buildSails());
    const { up, out } = SAILS;
    const sweep = reach(sails.map((p) => new THREE.Vector3(p.x, 0, p.y)));
    expect(up - sweep).toBeGreaterThan(2.2);
    expect(up + sweep).toBeLessThan(WINDMILL.height + 0.3);
    expect(sweep).toBeGreaterThan(2.5);
    const behind = Math.min(...sails.map((p) => p.z)) + out;
    // Whatever the sails pass in front of; the axle they are pinned to is in the middle.
    const wall = corners(mill).filter((p) => Math.hypot(p.x, p.y - up) < sweep && Math.hypot(p.x, p.y - up) > 0.35);
    expect(Math.max(...wall.map((p) => p.z))).toBeLessThan(behind);
    expect(triangles(buildSails())).toBeLessThan(700);
    ready(buildSails());
  });

  it("has four sails, all alike, and its door under them", () => {
    const sails = corners(buildSails());
    // A quarter of a turn on, every corner of them is where another one was.
    const places = new Set(sails.map((p) => `${Math.round(p.x * 50)} ${Math.round(p.y * 50)} ${Math.round(p.z * 50)}`));
    const near = ({ x, y, z }: THREE.Vector3) => [-1, 0, 1].some((i) => [-1, 0, 1].some((j) => places.has(`${Math.round(x * 50) + i} ${Math.round(y * 50) + j} ${Math.round(z * 50)}`)));
    const long = sails.filter((p) => Math.hypot(p.x, p.y) > 0.5);
    expect(long.length).toBeGreaterThan(400);
    expect(long.filter((p) => !near(new THREE.Vector3(-p.y, p.x, p.z)))).toEqual([]);
    expect(looker(buildWindmill())([0, 0.9, 8], [0, 0.9, 0])!.is(PAINT.red)).toBe(true);
  });
});

describe("the lighthouse", () => {
  it("shows its lamp to all sides, over red and white bands", () => {
    const look = looker(buildLighthouse());
    const { lamp } = LANTERN;
    expect(lamp).toBeGreaterThan(LIGHTHOUSE.height * 0.7);
    let lit = 0;
    for (let i = 0; i < 40; i++) {
      const [x, z] = [Math.sin(((i + 0.3) / 40) * Math.PI * 2), Math.cos(((i + 0.3) / 40) * Math.PI * 2)];
      if (look([x * 9, lamp, z * 9], [0, lamp, 0])!.is(PAINT.lamp)) lit++;
    }
    expect(lit).toBeGreaterThan(30);
    // Up its back, where there is no door: red and white in turn.
    const bands: string[] = [];
    for (let y = 1; y < LANTERN.gallery - 0.4; y += 0.2) {
      const { colour } = look([0, y, -9], [0, y, 0])!;
      const band = apart(colour, PAINT.red) < 0.05 ? "red" : apart(colour, PAINT.white) < 0.05 ? "white" : "other";
      if (band !== bands[bands.length - 1]) bands.push(band);
    }
    expect(bands.length).toBeGreaterThan(3);
    expect(bands).not.toContain("other");
  });

  it("has a railing all round the gallery", () => {
    expect(railed(looker(buildLighthouse()), LANTERN.gallery, 0.7)).toBeCloseTo(2, 1);
  });

  it("has its door to the footbridge", () => {
    const door = looker(buildLighthouse())([0, 1.1, 8], [0, 1.1, 0])!;
    expect(door.is(PAINT.sky)).toBe(true);
  });
});

describe("the gliders' home in the tallest pine", () => {
  let look: Look;
  let model: THREE.BufferGeometry;
  beforeAll(() => {
    model = buildNestTree();
    look = looker(model);
  });

  it("is a round house in the tree, out of the way of whoever walks under it, its door to where Suki stands", () => {
    const { up, radius, out } = NEST_HOUSE;
    expect(up - radius).toBeGreaterThan(2.4);
    // Two ways up and down and to either side it is as round as a ball.
    const door = look([0, up, 9], [0, up, 0])!;
    expect(door.is(PAINT.dark)).toBe(true);
    expect(door.at.z).toBeGreaterThan(out);
    const house = look([radius * 0.7, up, 9], [radius * 0.7, up, 0])!;
    expect(house.is(PAINT.dark)).toBe(false);
    expect(house.at.z).toBeGreaterThan(out + radius * 0.4);
  });

  it("has a crown as wide as the trees round it leave room for", () => {
    const crown = reach(corners(model).filter((p) => p.y > NEST_HOUSE.up + NEST_HOUSE.radius));
    expect(crown).toBeLessThan(NEST_TREE_REACH + 0.05);
    expect(crown).toBeGreaterThan(NEST_TREE_REACH * 0.85);
  });

  it("has a soft little nest on the ground for each glider, low enough to step into", () => {
    const [sin, cos] = [Math.sin(NEST_TREE.yaw), Math.cos(NEST_TREE.yaw)];
    for (const nest of GLIDER_NESTS) {
      const [dx, dz] = [nest.x - NEST_TREE.x, nest.z - NEST_TREE.z];
      const [x, z] = [dx * cos - dz * sin, dx * sin + dz * cos];
      const bed = look([x, 2.2, z], [x, -1, z])!;
      expect(bed.at.y).toBeGreaterThan(0.02);
      expect(bed.at.y).toBeLessThan(0.14);
      // Whichever way one steps in, there is a rim to step over, and it is a low one.
      for (let i = 0; i < 12; i++) {
        const [far, wide] = [Math.sin((i / 6) * Math.PI), Math.cos((i / 6) * Math.PI)];
        const rim = [0.34, 0.38, 0.42, 0.46, 0.5].map((r) => look([x + far * r, 2.2, z + wide * r], [x + far * r, -1, z + wide * r])!.at.y);
        expect(Math.max(...rim)).toBeGreaterThan(bed.at.y + 0.08);
        expect(Math.max(...rim)).toBeLessThan(0.36);
      }
    }
  });
});

describe("Milo's home, an old plane that has done with flying", () => {
  let look: Look;
  let model: THREE.BufferGeometry;
  beforeAll(() => {
    model = buildCabin();
    look = looker(model);
  });

  it("has a door in its side, with the wing for a porch, high enough for his ears", () => {
    const { door, wing } = CABIN;
    const leaf = look([door - 0.2, 0.75, 8], [door - 0.2, 0.75, 0])!;
    expect(leaf.is(PAINT.red)).toBe(true);
    const porch = look([door, 0.6, 2], [door, 6, 2])!;
    expect(porch.at.y).toBeGreaterThan(1.9);
    expect(porch.at.y).toBeCloseTo(wing.up, 0);
    // There is a way in between the struts.
    expect(look([door, 1, 9], [door, 1, 1.9])).toBeNull();
  });

  it("still has its propeller at one end and its tail at the other", () => {
    const { max, min } = bounds(corners(model));
    const nose = bounds(corners(model).filter((p) => p.x > max.x - 0.3));
    expect(nose.max.y - nose.min.y).toBeGreaterThan(1.2);
    const blades = facesOf(model).filter((face) => face.is(WOOD.light) && face.middle.x > max.x - 0.3).flatMap((face) => face.corners);
    expect(new THREE.Box3().setFromPoints(blades).getSize(new THREE.Vector3()).length()).toBeGreaterThan(1.6);
    const tail = bounds(corners(model).filter((p) => p.x < min.x + 0.5));
    expect(tail.max.y).toBeGreaterThan(2.5);
    // The fin stands upright: much taller than it is thick.
    const fin = bounds(corners(model).filter((p) => p.x < min.x + 0.7 && p.y > 2.3));
    expect(fin.max.z - fin.min.z).toBeLessThan(0.4);
  });

  it("shows two round windows to the path, one of them on either side of the door or both beside it", () => {
    const { windows } = CABIN;
    expect(windows.length).toBeGreaterThanOrEqual(2);
    for (const { x, y } of windows) expect(apart(look([x, y, 8], [x, y, 0])!.colour, PAINT.glass)).toBeLessThan(0.12);
  });
});
