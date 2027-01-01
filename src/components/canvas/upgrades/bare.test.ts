import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { LANDING_LEAVES } from "@/game/world/garden/layout";
import type { World } from "@/game/world/types";
import { getWorld } from "@/game/world/worlds";
import { finish } from "../lib/background";
import { HOVERS } from "../lib/hovers";
import { putCopies } from "../lib/Instanced";
import { laidDown } from "../lib/laid";
import { dress, type Kind } from "../lib/look";
import { sceneryMaterial } from "../lib/materials";
import { shadeNearOnly } from "../lib/nearShade";
import { SURFACES, type Surface } from "../lib/surfaces";
import { buildLandingLeaf } from "../worlds/garden/landmarks";
import { placeLandingLeaf } from "../worlds/garden/placing";
import { bareGround, standingHere } from "./bare";
import { grassMaterial } from "./blades";
import { leafMaterial } from "./leafCards";

/** An island of nothing but ground, on which a test lays what it likes. */
const island = (more: Partial<World> = {}): World =>
  ({
    id: "forest",
    config: { size: 40, seaLevel: 0 },
    groundHeight: () => 1,
    propHeight: () => -Infinity,
    stars: [],
    npcs: [],
    chimes: [],
    bridges: [],
    steps: [],
    mission: { littleOnes: [] },
    job: { spots: [] },
    music: { x: 18, y: 1, z: 18 },
    signpost: { x: 18, y: 1, z: 18 },
    balloon: { x: 18, y: 1, z: 18, radius: 0.1 },
    home: { x: 18, y: 1, z: 18, radius: 0.1 },
    ...more,
  }) as unknown as World;

const of = (kind: Kind) => dress(new THREE.MeshLambertMaterial(), kind);
const box = (wide: number, high: number, deep: number, x: number, y: number, z: number) => new THREE.BoxGeometry(wide, high, deep).translate(x, y, z);
function marked(geometry: THREE.BufferGeometry, surface: Surface): THREE.BufferGeometry {
  const made = new Int16Array(geometry.attributes.position.count * 4);
  for (let i = 0; i < made.length; i += 4) made[i] = SURFACES.indexOf(surface);
  return geometry.setAttribute("made", new THREE.BufferAttribute(made, 4));
}
function bareWith(meshes: readonly THREE.Object3D[], world = island()) {
  const scene = new THREE.Scene();
  scene.add(...meshes);
  scene.updateMatrixWorld(true);
  return finish(bareGround(world, scene));
}
const laid = (geometry: THREE.BufferGeometry, kind: Kind = "prop", world?: World) => bareWith([new THREE.Mesh(geometry, of(kind))], world);

describe("where no grass grows", () => {
  it("is all over a rug, however few its triangles are, and not beside it", () => {
    const bare = laid(new THREE.PlaneGeometry(8, 4).rotateX(-Math.PI / 2).translate(0, 1.02, 0), "paint");
    for (let x = -3.9; x < 4; x += 0.31) for (let z = -1.9; z < 2; z += 0.29) expect(bare.at(x, z), `${x}, ${z}`).toBe(true);
    for (const [x, z] of [[4.6, 0], [0, 2.6], [-4.6, -2.6]]) expect(bare.at(x, z), `${x}, ${z}`).toBe(false);
  });

  it("is at the feet of a table, but not under its top", () => {
    const [top, foot] = [new THREE.Mesh(box(3, 0.1, 3, 0, 1.8, 0), of("prop")), new THREE.Mesh(box(0.1, 0.8, 0.1, 1.4, 1.4, 1.4), of("prop"))];
    const bare = bareWith([top, foot]);
    expect(bare.at(1.4, 1.4)).toBe(true);
    expect(bare.at(0, 0)).toBe(false);
  });

  it("is along a wall that reaches into the ground, and not a step away from it", () => {
    const bare = laid(box(12, 4, 0.2, 0, 2, 0));
    for (let x = -5.9; x < 6; x += 0.23) expect(bare.at(x, 0), `${x}`).toBe(true);
    expect(bare.at(0, 0.7)).toBe(false);
  });

  it("is inside a house that has no floor, but not in a yard, whether it has a gate or not, nor under a roof on posts", () => {
    const walls = (gate: number) =>
      [[-3, 0, 0.2, 6], [3, 0, 0.2, 6], [0, -3, 6, 0.2], [-1.5 - gate / 4, 3, 3 - gate / 2, 0.2], [1.5 + gate / 4, 3, 3 - gate / 2, 0.2]].map(([x, z, wide, deep]) => new THREE.Mesh(box(wide, 3, deep, x, 2.3, z), of("prop")));
    const roof = () => new THREE.Mesh(box(6.4, 0.2, 6.4, 0, 4, 0), of("prop"));
    const post = (x: number, z: number) => new THREE.Mesh(box(0.2, 3.4, 0.2, x, 2.3, z), of("prop"));
    const [house, yard, gated, shed] = [bareWith([...walls(0), roof()]), bareWith(walls(0)), bareWith(walls(1.6)), bareWith([roof(), post(-3, -3), post(3, -3), post(3, 3), post(-3, 3)])];
    for (const [x, z] of [[0, 0], [-2, 1.7], [2.2, -2.2]]) {
      expect(house.at(x, z), `${x}, ${z}`).toBe(true);
      for (const open of [yard, gated, shed]) expect(open.at(x, z), `${x}, ${z}`).toBe(false);
    }
    for (const bare of [house, yard, gated, shed]) expect(bare.at(5, 0)).toBe(false);
  });

  it("is under each of many copies, where it stands and as big as it is", () => {
    const stones = new THREE.InstancedMesh(box(0.4, 0.4, 0.4, 0, 0, 0), of("scenery"), 3);
    [[3, 1], [-6, 3], [8, 0.02]].forEach(([x, size], i) => stones.setMatrixAt(i, new THREE.Matrix4().compose(new THREE.Vector3(x, 1, x), new THREE.Quaternion(), new THREE.Vector3(size, size, size))));
    stones.count = 2;
    const bare = bareWith([stones]);
    expect(bare.at(3, 3)).toBe(true);
    expect(bare.at(-6.5, -6.5)).toBe(true);
    expect(bare.at(3.6, 3.6)).toBe(false);
    // One more than are drawn.
    expect(bare.at(8, 8)).toBe(false);
  });

  it("is under each of a crowd that is put in another order while it is looked over, as it is when Milo walks", () => {
    const stones = new THREE.InstancedMesh(box(0.5, 0.5, 0.5, 0, 0, 0), of("scenery"), 60);
    for (let i = 0; i < 60; i++) stones.setMatrixAt(i, new THREE.Matrix4().makeTranslation((i % 2) * 2 - 1, 1, i * 0.6 - 18));
    shadeNearOnly(stones);
    const scene = new THREE.Scene().add(stones);
    scene.updateMatrixWorld(true);
    const work = bareGround(island(), scene);
    let orders = 0;
    for (let turn = work.next(), i = 0; ; turn = work.next(), i++) {
      if (turn.done) {
        for (let k = 0; k < 60; k++) expect(turn.value.at((k % 2) * 2 - 1, k * 0.6 - 18), `stone ${k}`).toBe(true);
        break;
      }
      // The sun looks at one stretch of the row after another, and puts those who stand there first.
      const sun = new THREE.OrthographicCamera(-4, 4, 4, -4, 1, 60);
      sun.position.set(0, 30, ((i * 7) % 30) - 15);
      sun.lookAt(0, 0, sun.position.z);
      sun.updateMatrixWorld(true);
      const told = [null, stones, sun, sun, stones.geometry, stones.material, null] as unknown as Parameters<THREE.Object3D["onBeforeShadow"]>;
      const before = stones.instanceMatrix.version;
      stones.onBeforeShadow(...told);
      stones.onAfterShadow(...told);
      if (stones.instanceMatrix.version !== before) orders++;
    }
    expect(orders).toBeGreaterThan(5);
  });

  it("is where a thing stands that was put there, not where it was built", () => {
    const crate = new THREE.Mesh(box(1, 1, 1, 0, 0.5, 0), of("prop"));
    const place = new THREE.Group();
    place.position.set(5, 1, -4);
    place.add(crate);
    const bare = bareWith([place]);
    expect(bare.at(5, -4)).toBe(true);
    expect(bare.at(0, 0)).toBe(false);
  });

  it("is not among plants: neither among those whose leaves and petals say so, nor among those that sway", () => {
    const low = () => box(1, 0.2, 1, 0, 1.1, 0);
    for (const surface of ["leaf", "petal", "blade", "crown", "needle", "moss"] as const) expect(laid(marked(low(), surface), "scenery").at(0, 0), surface).toBe(false);
    const swaying = low();
    swaying.setAttribute("traits", new THREE.BufferAttribute(new Float32Array(swaying.attributes.position.count * 2).fill(0.03), 2));
    expect(laid(swaying, "scenery").at(0, 0)).toBe(false);
    // A post stands still at its foot, though a flag flies from it.
    expect(laid(marked(low(), "wood"), "scenery").at(0, 0)).toBe(true);
    expect(laid(low(), "scenery").at(0, 0)).toBe(true);
  });

  it("is not even at a single corner of a plant that lies on the ground", () => {
    const bare = laid(marked(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2).translate(0, 1.05, 0), "petal"), "scenery");
    for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, 0]]) expect(bare.at(x, z), `${x} ${z}`).toBe(false);
  });

  it("is under a leaf that something was made of: a bed, a roof or a saucer for a drop of dew", () => {
    for (const surface of ["leaf", "petal", "crown", "moss"] as const) expect(laid(marked(box(1, 0.2, 1, 0, 1.1, 0), surface), "prop").at(0, 0), surface).toBe(true);
  });

  it("is under a broad leaf that was laid down to land on: grass would come up through it", () => {
    const leaf = () => marked(new THREE.PlaneGeometry(4, 4).rotateX(-Math.PI / 2).translate(0, 1.05, 0), "leaf");
    expect(laid(leaf(), "scenery").at(0.5, 0.5)).toBe(false);
    const bare = laid(laidDown(leaf()), "scenery");
    for (const [x, z] of [[0.5, 0.5], [-1.9, 1.9], [1.9, -1.9], [0, 0]]) expect(bare.at(x, z), `${x} ${z}`).toBe(true);
    expect(bare.at(2.6, 0)).toBe(false);
  });

  it("is under all nine leaves that the dragonfly of the garden lands on", () => {
    const leaves = new THREE.InstancedMesh(buildLandingLeaf(), sceneryMaterial, LANDING_LEAVES.length);
    putCopies(leaves, LANDING_LEAVES, placeLandingLeaf, LANDING_LEAVES.length, null);
    const bare = bareWith([leaves], getWorld("garden"));
    for (const { x, z } of LANDING_LEAVES) {
      for (const far of [0, 0.8, 1.2, 1.7]) {
        for (let turn = 0; turn < 12; turn++) {
          const [px, pz] = [x + far * Math.sin((turn * Math.PI) / 6), z + far * Math.cos((turn * Math.PI) / 6)];
          expect(bare.at(px, pz), `${px.toFixed(1)} ${pz.toFixed(1)}`).toBe(true);
        }
      }
    }
  });

  it("is in water that runs over the land", () => {
    for (const name of ["brook", "sky-pool", "falls"]) {
      const water = new THREE.MeshBasicMaterial();
      water.name = name;
      expect(bareWith([new THREE.Mesh(box(1, 0.2, 1, 0, 1.1, 0), water)]).at(0, 0), name).toBe(true);
    }
  });

  it("is not where somebody stands who will walk on, nor under what only shines", () => {
    const low = box(1, 0.2, 1, 0, 1.1, 0);
    expect(laid(low, "body").at(0, 0)).toBe(false);
    expect(laid(low, "ground").at(0, 0)).toBe(false);
    expect(bareWith([new THREE.Mesh(low, new THREE.MeshBasicMaterial())]).at(0, 0)).toBe(false);
  });

  it("is not under what is hidden, nor over what lies buried", () => {
    const hidden = new THREE.Group();
    hidden.visible = false;
    hidden.add(new THREE.Mesh(box(1, 0.2, 1, 0, 1.1, 0), of("prop")));
    expect(bareWith([hidden]).at(0, 0)).toBe(false);
    expect(laid(box(1, 0.2, 1, 0, 0.5, 0)).at(0, 0)).toBe(false);
  });

  it("is where the eye sees something, and not where only the sun does", () => {
    const crate = box(1, 1, 1, 0, 1.5, 0);
    crate.setDrawRange(0, 0);
    expect(laid(crate).at(0, 0)).toBe(false);
  });

  it("follows the ground up a hill", () => {
    const hill = island({ groundHeight: (x: number) => 1 + x * 0.5 });
    // A board that lies level meets the hillside in one place only.
    const bare = laid(box(12, 0.04, 2, 0, 1.1, 0), "prop", hill);
    expect(bare.at(0, 0)).toBe(true);
    expect(bare.at(-3, 0)).toBe(false);
    expect(bare.at(3, 0)).toBe(false);
  });

  it("is round everything that is there to be found, and on the mats that games are played on", () => {
    const spot = (x: number, z: number) => ({ id: "it", x, y: 1, z, hint: "" });
    const world = island({
      stars: [spot(3, 0)],
      hunt: { kind: "gem", items: [spot(-3, 0)] },
      job: { kind: "water", spots: [spot(0, 6)] } as unknown as World["job"],
      mission: { host: "pip", kind: "chick", littleOnes: [{ ...spot(0, -6), name: "Peep" }], beds: [{ x: 9, z: 9 }] } as unknown as World["mission"],
      npcs: [{ ...spot(-9, 9), name: "Pip", species: "fox", yaw: 0, stage: { x: -12, y: 1, z: 6 } }] as unknown as World["npcs"],
      chimes: [{ id: "c", x: 12, y: 1, z: -12, radius: 0.6, note: 0 }],
    });
    const bare = bareWith([], world);
    for (const [x, z] of [[3, 0.55], [-3.5, 0], [0.5, 6], [0, -5.5], [9, 9.4], [-9, 9.5], [-12, 6], [-12, 10.5], [12.5, -12]]) expect(bare.at(x, z), `${x}, ${z}`).toBe(true);
    for (const [x, z] of [[3, 1.2], [-4.2, 0], [0, 7.2], [-12, 11.5]]) expect(bare.at(x, z), `${x}, ${z}`).toBe(false);
  });

  it("is on whatever Milo can stand on, though it may not be drawn yet", () => {
    const deck = island({ propHeight: (x: number, z: number) => (Math.abs(x - 6) < 1 && Math.abs(z) < 3 ? 1.1 : Math.abs(x + 6) < 1 && Math.abs(z) < 3 ? 3 : -Infinity) });
    const bare = bareWith([], deck);
    expect(bare.at(6, 2)).toBe(true);
    // Under a high bridge there is room for it.
    expect(bare.at(-6, 2)).toBe(false);
  });

  it("is found out in short steps", () => {
    const many = new THREE.Mesh(new THREE.PlaneGeometry(30, 30, 60, 60).rotateX(-Math.PI / 2).translate(0, 1.02, 0), of("paint"));
    const scene = new THREE.Scene();
    scene.add(many);
    let steps = 0;
    for (const work = bareGround(island(), scene); !work.next().done; ) steps++;
    expect(steps).toBeGreaterThan(20);
  });

  it("is found out in short steps also where one thing has very many triangles, and none of them is in the way", () => {
    const stepsFor = (triangles: number) => {
      const meadow = marked(new THREE.PlaneGeometry(1, 1, triangles / 200, 100), "petal");
      const scene = new THREE.Scene().add(new THREE.Mesh(meadow, of("scenery")));
      let steps = 0;
      for (const work = bareGround(island(), scene); !work.next().done; ) steps++;
      return steps;
    };
    // The airfield has one of more than ninety thousand.
    expect(stepsFor(90_000) - stepsFor(1000)).toBeGreaterThanOrEqual(20);
  });
});

describe("what is built on an island", () => {
  it("has another number once something was built, taken away or hidden, and the same one while things only move", () => {
    const scene = new THREE.Scene();
    const [crate, stones] = [new THREE.Mesh(box(1, 1, 1, 0, 0, 0), of("prop")), new THREE.InstancedMesh(box(1, 1, 1, 0, 0, 0), of("scenery"), 5)];
    scene.add(crate);
    const one = standingHere(scene);
    expect(standingHere(scene)).toBe(one);
    crate.position.x = 4;
    scene.add(new THREE.Mesh(box(1, 1, 1, 0, 0, 0), of("body")), new THREE.Mesh(box(1, 1, 1, 0, 0, 0), new THREE.MeshBasicMaterial()));
    expect(standingHere(scene)).toBe(one);
    scene.add(stones);
    const two = standingHere(scene);
    expect(two).not.toBe(one);
    stones.count = 4;
    expect(standingHere(scene)).not.toBe(two);
    stones.count = 5;
    crate.visible = false;
    expect(standingHere(scene)).not.toBe(two);
    crate.visible = true;
    expect(standingHere(scene)).toBe(two);
    scene.remove(stones);
    expect(standingHere(scene)).toBe(one);
  });

  it("is nothing that only hovers there for a while, like the sparkles of a star: they come and go all the time, and the grass would be sown anew with each of them", () => {
    const scene = new THREE.Scene();
    const sparkles = new THREE.InstancedMesh(box(0.1, 0.1, 0.1, 0, 1.1, 0), of("light"), 40);
    sparkles.userData = HOVERS;
    scene.add(new THREE.Mesh(box(1, 1, 1, 9, 0, 0), of("prop")), sparkles);
    const here = standingHere(scene);
    sparkles.visible = false;
    expect(standingHere(scene)).toBe(here);
    sparkles.visible = true;
    expect(bareWith([sparkles]).at(0, 0)).toBe(false);
  });

  it("is neither the grass itself nor the leaves on the trees, which are there a little later than all else", () => {
    const scene = new THREE.Scene().add(new THREE.Mesh(box(1, 1, 1, 9, 0, 0), of("prop")));
    const here = standingHere(scene);
    for (const material of [grassMaterial, leafMaterial]) {
      const grown = new THREE.Mesh(box(1, 0.2, 1, 0, 1.1, 0), material);
      scene.add(grown);
      expect(standingHere(scene), material.name).toBe(here);
      expect(bareWith([grown]).at(0, 0), material.name).toBe(false);
    }
  });
});
