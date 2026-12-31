import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { createRng, randRange } from "@/game/core/rng";
import { WORLD_IDS, type WorldId } from "@/game/world/types";
import { getWorld } from "@/game/world/worlds";
import { given, worksOut } from "@/test/glsl";
import type { Shader } from "../lib/look";
import { grainTexture, newGround } from "../world/groundMaterial";
import { buildTerrainGeometry } from "../world/terrainGeometry";
import { WORLD_VIEWS } from "../worlds";
import { PATH_HALF } from "../worlds/layers";
import type { Bare } from "./bare";
import { chance, edgeAt, groundIn, inPaint, newPlace, shadeAt, turfOf } from "./turf";

const OPEN: Bare = { at: () => false };
const made = new Map<WorldId, THREE.BufferGeometry>();
const ground = (id: WorldId) => {
  let geometry = made.get(id);
  if (!geometry) made.set(id, (geometry = buildTerrainGeometry(getWorld(id), WORLD_VIEWS[id].look)));
  return geometry;
};
const turf = (id: WorldId, bare = OPEN) => turfOf(getWorld(id), ground(id), WORLD_VIEWS[id].look.soil, bare);

/** Places all over an island, always the same. */
function places(id: WorldId, many: number): [x: number, z: number][] {
  const [rng, reach] = [createRng(7), getWorld(id).config.islandRadius];
  return Array.from({ length: many }, () => [randRange(rng, -reach, reach), randRange(rng, -reach, reach)]);
}

describe("the ground a tuft stands in", () => {
  const shader = { uniforms: {}, vertexShader: THREE.ShaderLib.lambert.vertexShader, fragmentShader: THREE.ShaderLib.lambert.fragmentShader } as unknown as Shader;
  newGround().onBeforeCompile(shader, {} as THREE.WebGLRenderer);
  const text = shader.fragmentShader;
  const rng = createRng(3);

  it("is worn away where the ground's shader has it worn away, to the centimeter", () => {
    const [ragged, footpath, trodden] = [
      worksOut(given(text, "ragged"), "wide", "near"),
      worksOut(given(text, "footpath"), "vTrail", "vUnder"),
      worksOut(given(text, "trodden"), "vTrail"),
    ];
    const edge = worksOut(given(text, "edge"), "vUnder", "ragged", "trodden", "footpath");
    for (let i = 0; i < 300; i++) {
      const [near, wide] = [{ r: rng() - 0.5, b: rng() - 0.5 }, rng() - 0.5];
      const [inside, trail, alone] = [randRange(rng, -2, 1), randRange(rng, -2, 1), rng()];
      const across = { x: randRange(rng, -PATH_HALF, PATH_HALF), y: randRange(rng, -PATH_HALF, PATH_HALF) };
      const vTrail = { z: trail, w: alone, xy: [across.x, across.y] };
      const vUnder = { a: inside };
      const rough = ragged(wide, near as never);
      const drawn = edge(vUnder as never, rough, trodden(vTrail as never), footpath(vTrail as never, vUnder as never));
      expect(edgeAt(inside, [across.x, across.y, trail, alone], near.r, near.b, wide)).toBeCloseTo(drawn, 5);
    }
  });

  it("has the color the ground's shader gives it", () => {
    const top = worksOut(given(text, "top").replace("vColor.rgb", "rgb"), "rgb", "soil", "near", "vColor", "wide");
    for (let i = 0; i < 100; i++) {
      const [rgb, soil, r, a, wide] = [rng(), rng() * 0.2 - 0.1, rng() - 0.5, rng(), rng() - 0.5];
      expect(rgb * inPaint(a, soil, r, wide)).toBeCloseTo(top(rgb, soil, { r } as never, { a } as never, wide), 5);
    }
    // And a little shade lies along the edge of a path.
    const shade = worksOut(/top \*= ([^;]+);/.exec(text)![1], "vColor", "edge");
    for (const edge of [-1, -0.3, -0.2, -0.05]) for (const a of [0.4, 1]) expect(shadeAt(a, edge)).toBeCloseTo(shade({ a } as never, edge), 5);
  });

  it("lies as high as Milo stands, and faces and is painted as its nearest corners are", () => {
    const [world, place] = [getWorld("forest"), newPlace()];
    const { color, normal } = ground("forest").attributes;
    const [n, own] = [Math.sqrt(color.count), turf("forest")];
    const cell = world.config.size / (n - 1);
    for (const [x, z] of places("forest", 400)) {
      own.look(x, z, place);
      expect(place.y).toBeCloseTo(world.groundHeight(x, z), 3);
      const [ix, iz] = [Math.floor((x + world.config.size / 2) / cell), Math.floor((z + world.config.size / 2) / cell)];
      const corners = [iz * n + ix, iz * n + ix + 1, (iz + 1) * n + ix, (iz + 1) * n + ix + 1];
      const between = (value: number, of: (i: number) => number, spare: number) => {
        expect(value).toBeGreaterThanOrEqual(Math.min(...corners.map(of)) - spare);
        expect(value).toBeLessThanOrEqual(Math.max(...corners.map(of)) + spare);
      };
      between(place.nx, (i) => normal.getX(i), 0.02);
      between(place.nz, (i) => normal.getZ(i), 0.02);
      between(place.grassy, (i) => color.getW(i), 1e-6);
      // The grain makes it a little lighter or darker, in all three parts alike.
      const light = place.g / color.getY(corners[0]);
      expect(light).toBeGreaterThan(0.5);
      expect(light).toBeLessThan(2);
    }
  });

  it("shows the grain that lies on it there", () => {
    const { data, width } = grainTexture().image as { data: Uint8Array; width: number };
    let [least, most] = [255, 0];
    for (let i = 0; i < width * width; i++) [least, most] = [Math.min(least, data[i * 4]), Math.max(most, data[i * 4])];
    expect(most - least).toBeGreaterThan(60);
    const place = newPlace();
    const [own, lights] = [turf("forest"), [] as number[]];
    const [x, z] = places("forest", 200).find(([px, pz]) => own.tall(px, pz, place) > 0)!;
    for (let i = 0; i < 40; i++) {
      own.look(x + i * 0.03, z, place);
      lights.push(place.g);
    }
    expect(Math.max(...lights) / Math.min(...lights)).toBeGreaterThan(1.03);
  });
});

describe("the shade along a path", () => {
  it("lies on the grass that stands in it", () => {
    const { color } = ground("forest").attributes;
    const [world, own, place, n] = [getWorld("forest"), turf("forest"), newPlace(), Math.sqrt(color.count)];
    const cell = world.config.size / (n - 1);
    const [shady, open] = [[] as number[], [] as number[]];
    for (const [x, z] of places("forest", 20000)) {
      own.look(x, z, place);
      if (place.grassy < 0.98) continue;
      const at = Math.floor((z + world.config.size / 2) / cell) * n + Math.floor((x + world.config.size / 2) / cell);
      const light = (place.g * 4) / [at, at + 1, at + n, at + n + 1].reduce((sum, i) => sum + color.getY(i), 0);
      if (place.edge > -0.1 && place.edge < 0) shady.push(light);
      else if (place.edge < -1) open.push(light);
    }
    const mean = (all: number[]) => all.reduce((a, b) => a + b, 0) / all.length;
    expect(shady.length).toBeGreaterThan(20);
    expect(mean(shady)).toBeLessThan(mean(open) * 0.92);
  });
});

describe("the ground of the island that is shown", () => {
  const shown = (geometry: THREE.BufferGeometry) => {
    const [scene, holder] = [new THREE.Scene(), new THREE.Group()];
    holder.add(new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshLambertMaterial()), new THREE.Mesh(geometry, newGround()));
    scene.add(holder);
    return groundIn(scene);
  };

  it("is found in the scene, if anything of it is green", () => {
    expect(shown(ground("forest"))).toBe(ground("forest"));
    expect(shown(ground("canyon"))).toBe(ground("canyon"));
    for (const id of ["snow", "moon", "reef"] as const) expect(shown(ground(id)), id).toBeNull();
    expect(groundIn(new THREE.Scene())).toBeNull();
    // Another chapter has a ground of another make.
    expect(shown(new THREE.BoxGeometry())).toBeNull();
  });
});

describe("grass", () => {
  const GREEN: readonly WorldId[] = WORLD_IDS.filter((id) => !["snow", "moon", "reef"].includes(id));
  const share = (id: WorldId) => {
    const [own, place] = [turf(id), newPlace()];
    const dry = places(id, 4000).filter(([x, z]) => getWorld(id).groundHeight(x, z) > 0.3);
    return dry.filter(([x, z]) => own.tall(x, z, place) > 0).length / dry.length;
  };

  it("grows on every island whose ground is green, thick on a lawn and thin where it is dry, and on none that is not", () => {
    for (const id of ["snow", "moon", "reef"] as const) expect(share(id), id).toBe(0);
    for (const id of ["forest", "meadow", "valley", "castle", "funfair", "airfield", "railway", "garden"] as const) expect(share(id), id).toBeGreaterThan(0.45);
    for (const id of ["savanna", "canyon"] as const) expect(share(id), id).toBeLessThan(0.45);
    expect(share("savanna")).toBeGreaterThan(0.1);
  });

  it("stands nowhere on a path, on a beach or in the water, and nowhere that is kept bare", () => {
    const place = newPlace();
    for (const id of GREEN) {
      const [world, own] = [getWorld(id), turf(id)];
      for (const [x, z] of places(id, 1500)) {
        if (own.tall(x, z, place) === 0) continue;
        expect(world.groundHeight(x, z), id).toBeGreaterThan(world.config.seaLevel + 0.1);
        own.look(x, z, place);
        expect(place.edge, id).toBeLessThan(-0.06);
        expect(place.grassy, id).toBeGreaterThanOrEqual(0.5);
        expect(turf(id, { at: () => true }).tall(x, z, place)).toBe(0);
      }
    }
  }, 60000);

  it("is a hand high along the paths and round friends, and nowhere higher than a stretched hand", () => {
    const place = newPlace();
    for (const id of GREEN) {
      const [world, own, near, far] = [getWorld(id), turf(id), [] as number[], [] as number[]];
      for (const [x, z] of places(id, 6000)) {
        const tall = own.tall(x, z, place);
        if (tall === 0) continue;
        expect(tall, id).toBeGreaterThan(0.1);
        expect(tall, id).toBeLessThanOrEqual(0.28);
        own.look(x, z, place);
        const friend = Math.min(...world.npcs.map((npc) => Math.hypot(npc.x - x, npc.z - z)));
        if (place.edge > -0.8 || friend < 2) near.push(tall);
        else if (place.edge < -2.9 && friend > 8) far.push(tall);
      }
      const mean = (all: number[]) => all.reduce((a, b) => a + b, 0) / all.length;
      if (near.length > 20) expect(Math.max(...near), id).toBeLessThanOrEqual(0.22);
      if (near.length > 20 && far.length > 20) expect(mean(far), id).toBeGreaterThan(mean(near) * 1.15);
    }
  }, 60000);

  it("is always the same at the same place", () => {
    const [one, other] = [newPlace(), newPlace()];
    for (const [x, z] of places("meadow", 100)) {
      expect(turf("meadow").tall(x, z, one)).toBe(turf("meadow").tall(x, z, other));
      expect(one).toEqual(other);
    }
    const all = Array.from({ length: 4000 }, (_, i) => chance(i % 80, Math.floor(i / 80) - 20, 3));
    expect(Math.min(...all)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...all)).toBeLessThan(1);
    const mean = all.reduce((a, b) => a + b, 0) / all.length;
    expect(Math.abs(mean - 0.5)).toBeLessThan(0.02);
  });
});
