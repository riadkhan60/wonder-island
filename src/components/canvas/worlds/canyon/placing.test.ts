import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { GIANT_CACTUS, MESAS, TYRE_WALLS } from "@/game/world/canyon/layout";
import { CACTUS_SIZE, CACTUS_TINTS, CRAG_SIZE, getScenery, PALM_SIZE, TUFT_TINTS, type CactusInstance } from "@/game/world/canyon/scenery";
import { terrainHeight } from "@/game/world/canyon/terrain";
import { topAt } from "../../lib/geometry";
import { buildBarrelCactus, buildCactusFlower, buildCrag, buildPalm, buildPebble, buildPricklyPear, buildRock, buildSaguaro, buildTuft, MOST_ARMS } from "./models";
import { buildTyreStack } from "./furniture";
import { buildMesa, HOUSE_SIZE } from "./landmarks";
import { CACTUS, ROCKS, TRACK, TUFTS } from "./palette";
import { FLOWER_SIZE, groupScenery, placeCactus, placeCactusFlower, placeCrag, placeMesa, placePalm, placeRock, placeTuft, placeTyreStack } from "./placing";

const scenery = getScenery();
const groups = groupScenery();

const MODELS = {
  saguaro: Array.from({ length: MOST_ARMS + 1 }, (_, arms) => buildSaguaro(arms)),
  barrel: buildBarrelCactus(),
  prickly: buildPricklyPear(),
  flower: buildCactusFlower(),
  rock: buildRock(),
  pebble: buildPebble(),
  tuft: buildTuft(),
  palm: buildPalm(),
  crag: buildCrag(),
};

const modelOf = (cactus: CactusInstance) => (cactus.kind === "saguaro" ? MODELS.saguaro[cactus.arms] : MODELS[cactus.kind]);

/** Stands one thing in the world the way the scene does: the place it is given starts at the origin, unturned, at scale one, and its colour white. */
function put<T>(place: (item: T, object: THREE.Object3D, color: THREE.Color, index: number) => void, item: T, index = 0): { object: THREE.Object3D; color: THREE.Color } {
  const object = new THREE.Object3D();
  const color = new THREE.Color(0xffffff);
  place(item, object, color, index);
  object.updateMatrix();
  return { object, color };
}

/** The corners of a model as they stand in the world. */
function standing(model: THREE.BufferGeometry, object: THREE.Object3D): THREE.Vector3[] {
  const positions = model.attributes.position;
  return Array.from({ length: positions.count }, (_, i) => new THREE.Vector3().fromBufferAttribute(positions, i).applyMatrix4(object.matrix));
}

/**
 * The corners at the very bottom of a model, as they stand in the world: the
 * edge of the foot it goes into the ground with. `deep` is how far above its
 * lowest corner the foot of the model still reaches.
 */
function feet(model: THREE.BufferGeometry, object: THREE.Object3D, deep = 1e-3): THREE.Vector3[] {
  const positions = model.attributes.position;
  let lowest = Infinity;
  for (let i = 0; i < positions.count; i++) lowest = Math.min(lowest, positions.getY(i));
  return standing(model, object).filter((_, i) => positions.getY(i) < lowest + deep);
}

/** The underside of a model over a point of the ground, as it stands in the world. Null where there is nothing of it. */
function bottomAt(model: THREE.BufferGeometry, object: THREE.Object3D, x: number, z: number): number | null {
  const upsideDown = model.clone().applyMatrix4(object.matrix).scale(1, -1, 1);
  const top = topAt(upsideDown, x, z);
  return top === null ? null : -top;
}

const white = (color: THREE.Color) => color.r === 1 && color.g === 1 && color.b === 1;
const same = (a: THREE.Color, b: THREE.Color) => Math.abs(a.r - b.r) < 1e-6 && Math.abs(a.g - b.g) < 1e-6 && Math.abs(a.b - b.b) < 1e-6;

/** Checks that a thing stands just where the scenery says, turned its own way. */
function expectAt(object: THREE.Object3D, item: { x: number; y: number; z: number; yaw: number }): void {
  expect(object.position.x).toBe(item.x);
  expect(object.position.y).toBe(item.y);
  expect(object.position.z).toBe(item.z);
  expect(object.rotation.x).toBe(0);
  expect(object.rotation.y).toBe(item.yaw);
  expect(object.rotation.z).toBe(0);
}

describe("sorting the canyon's scenery into what is drawn together", () => {
  it("puts every cactus in one pile: the tall ones by how many arms they have, the round ones, the prickly pears", () => {
    expect(groups.saguaros).toHaveLength(MOST_ARMS + 1);
    groups.saguaros.forEach((pile, arms) => {
      expect(pile.length, `tall cacti with ${arms} arms`).toBeGreaterThan(0);
      for (const cactus of pile) expect(cactus).toMatchObject({ kind: "saguaro", arms });
    });
    for (const cactus of groups.barrels) expect(cactus.kind).toBe("barrel");
    for (const cactus of groups.pears) expect(cactus.kind).toBe("prickly");
    // Every cactus of the scattered scenery, and the giant one besides.
    const piles = [...groups.saguaros.flat(), ...groups.barrels, ...groups.pears];
    expect(piles).toHaveLength(scenery.cacti.length + 1);
    expect(new Set(piles).size).toBe(scenery.cacti.length + 1);
    for (const cactus of scenery.cacti) expect(piles).toContain(cactus);
  });

  it("gives a flower to each cactus that has one, and to no other", () => {
    expect(groups.flowering.filter((cactus) => scenery.cacti.includes(cactus))).toEqual(scenery.cacti.filter((cactus) => cactus.flower));
    for (const cactus of groups.flowering) expect(cactus.flower).toBe(true);
    expect(groups.flowering.length).toBeGreaterThan(20);
  });

  it("adds the giant cactus inside the S-bend to the tall ones: every arm, a flower, as thick as the round that stops a kart and taller than a house", () => {
    const giant = groups.saguaros[MOST_ARMS].find((cactus) => cactus.x === GIANT_CACTUS.x && cactus.z === GIANT_CACTUS.z);
    expect(giant).toBeDefined();
    expect(giant).toMatchObject({ kind: "saguaro", arms: MOST_ARMS, flower: true, y: GIANT_CACTUS.y, yaw: GIANT_CACTUS.yaw });
    expect(scenery.cacti).not.toContain(giant);
    expect(groups.flowering).toContain(giant);
    expect(giant!.scale * CACTUS_SIZE.saguaro.trunk).toBeCloseTo(GIANT_CACTUS.radius, 9);
    expect(giant!.scale * CACTUS_SIZE.saguaro.height).toBeGreaterThan(HOUSE_SIZE.step + HOUSE_SIZE.wall + HOUSE_SIZE.roof);
    expect(Number.isInteger(giant!.tint) && giant!.tint >= 0 && giant!.tint < CACTUS_TINTS).toBe(true);
    // Bigger than any cactus of the scattered scenery.
    for (const cactus of scenery.cacti) expect(cactus.scale).toBeLessThan(giant!.scale);
    // Its foot is in the sand all the way round.
    for (const corner of feet(MODELS.saguaro[MOST_ARMS], put(placeCactus, giant!).object)) expect(corner.y).toBeLessThan(terrainHeight(corner.x, corner.z));
  });

  it("keeps the boulders, which stop a kart, apart from the pebbles, which only lie about", () => {
    expect(groups.boulders).toEqual(scenery.rocks.filter((rock) => rock.solid));
    expect(groups.pebbles).toEqual(scenery.rocks.filter((rock) => !rock.solid));
    expect(groups.boulders.length).toBeGreaterThan(20);
    expect(groups.pebbles.length).toBeGreaterThan(50);
  });
});

describe("standing the cacti in the sand", () => {
  it("stands each where the scenery says, turned its own way, and as big as the round that stops a kart", () => {
    for (const cactus of scenery.cacti) {
      const { object } = put(placeCactus, cactus);
      expectAt(object, cactus);
      // The same size every way: the model is made to the scenery's own measures.
      expect(object.scale.toArray()).toEqual([cactus.scale, cactus.scale, cactus.scale]);
    }
  });

  it("gives each its own green, one of three", () => {
    const greens = CACTUS.greens.map((hex) => new THREE.Color(hex));
    expect(greens).toHaveLength(CACTUS_TINTS);
    const used = new Set<number>();
    for (const cactus of scenery.cacti) {
      expect(same(put(placeCactus, cactus).color, greens[cactus.tint]), `a cactus of tint ${cactus.tint}`).toBe(true);
      used.add(cactus.tint);
    }
    expect(used.size).toBe(CACTUS_TINTS);
  });

  it("leaves none hanging in the air on the side of a dune: the foot of each is under the sand all the way round", () => {
    for (const cactus of scenery.cacti) {
      const { object } = put(placeCactus, cactus);
      const foot = feet(modelOf(cactus), object);
      expect(foot.length).toBeGreaterThanOrEqual(3);
      for (const corner of foot) expect(corner.y, `a ${cactus.kind} at ${cactus.x.toFixed(1)}, ${cactus.z.toFixed(1)}`).toBeLessThan(terrainHeight(corner.x, corner.z));
    }
  });
});

describe("the flowers on the cacti", () => {
  const flowerReach = Math.max(...standing(MODELS.flower, new THREE.Object3D()).map((p) => Math.hypot(p.x, p.z)));

  it("sets each flower on the very top of its cactus, whichever way the cactus is turned and however big it is", () => {
    groups.flowering.forEach((cactus, index) => {
      const plant = put(placeCactus, cactus).object;
      const { x, y, z } = put(placeCactusFlower, cactus, index).object.position;
      const what = `the flower of a ${cactus.kind} at ${cactus.x.toFixed(1)}, ${cactus.z.toFixed(1)}`;
      // The cactus is right under the flower...
      const under = topAt(modelOf(cactus).clone().applyMatrix4(plant.matrix), x, z);
      expect(under, what).not.toBeNull();
      expect(Math.abs(under! - y), what).toBeLessThan(0.04 * cactus.scale);
      // ...and none of it stands higher.
      const top = Math.max(...standing(modelOf(cactus), plant).map((corner) => corner.y));
      expect(top - y, what).toBeLessThan(0.06 * cactus.scale);
    });
  });

  it("makes each flower big enough to see from a kart, and never wider than the cactus it sits on", () => {
    groups.flowering.forEach((cactus, index) => {
      const { object } = put(placeCactusFlower, cactus, index);
      const size = cactus.scale * FLOWER_SIZE[cactus.kind];
      expect(object.scale.toArray()).toEqual([size, size, size]);
      expect(flowerReach * size).toBeGreaterThan(0.12);
    });
    for (const kind of ["saguaro", "barrel", "prickly"] as const) {
      expect(flowerReach * FLOWER_SIZE[kind], kind).toBeLessThan(CACTUS_SIZE[kind].reach * 0.5);
      expect(flowerReach * FLOWER_SIZE[kind], kind).toBeLessThan(CACTUS_SIZE[kind].trunk);
    }
  });

  it("paints the flowers pink, yellow and cream by turns", () => {
    const paints = CACTUS.flowers.map((hex) => new THREE.Color(hex));
    const counts = paints.map(() => 0);
    groups.flowering.forEach((cactus, index) => {
      const { color } = put(placeCactusFlower, cactus, index);
      const which = paints.findIndex((paint) => same(paint, color));
      expect(which, `flower ${index}`).toBeGreaterThanOrEqual(0);
      counts[which]++;
    });
    // As many of one colour as of another, as nearly as the number of flowers allows.
    expect(Math.max(...counts) - Math.min(...counts)).toBeLessThanOrEqual(1);
  });
});

describe("the boulders and the pebbles", () => {
  const light = new THREE.Color(ROCKS.light);
  const dark = new THREE.Color(ROCKS.dark);

  it("lays each where the scenery says, as wide as its round and squashed as flat as it should be", () => {
    scenery.rocks.forEach((rock, index) => {
      const { object } = put(placeRock, rock, index);
      expectAt(object, rock);
      expect(object.scale.toArray()).toEqual([rock.scale, rock.scale * rock.squash, rock.scale]);
    });
  });

  it("makes each a red of its own, somewhere between the lightest and the darkest", () => {
    for (const pile of [groups.boulders, groups.pebbles]) {
      const shades = new Set<string>();
      pile.forEach((rock, index) => {
        const { color } = put(placeRock, rock, index);
        // How far from the light red towards the dark one, by the red in it; green and blue must agree.
        const share = (light.r - color.r) / (light.r - dark.r);
        expect(share).toBeGreaterThanOrEqual(0);
        expect(share).toBeLessThanOrEqual(1);
        expect(same(color, light.clone().lerp(dark, share))).toBe(true);
        shades.add(share.toFixed(3));
      });
      expect(shades.size).toBeGreaterThanOrEqual(8);
      // The lightest and the darkest are both among them, or nearly.
      const shares = [...shades].map(Number);
      expect(Math.min(...shares)).toBeLessThan(0.1);
      expect(Math.max(...shares)).toBeGreaterThan(0.85);
    }
  });

  it("leaves no boulder hanging in the air: under its edge the stone goes down below the sand", () => {
    groups.boulders.forEach((rock, index) => {
      const { object } = put(placeRock, rock, index);
      for (let k = 0; k < 8; k++) {
        const angle = (k / 8) * Math.PI * 2;
        const x = rock.x + Math.cos(angle) * rock.scale * 0.8;
        const z = rock.z + Math.sin(angle) * rock.scale * 0.8;
        const bottom = bottomAt(MODELS.rock, object, x, z);
        expect(bottom, `a boulder at ${rock.x.toFixed(1)}, ${rock.z.toFixed(1)}`).not.toBeNull();
        expect(bottom!, `a boulder at ${rock.x.toFixed(1)}, ${rock.z.toFixed(1)}`).toBeLessThan(terrainHeight(x, z));
      }
    });
  });
});

describe("the tufts of dry grass", () => {
  it("plants each where the scenery says, with its foot just under the sand", () => {
    for (const tuft of scenery.tufts) {
      const { object } = put(placeTuft, tuft);
      expect(object.position.x).toBe(tuft.x);
      expect(object.position.z).toBe(tuft.z);
      expect(object.rotation.y).toBe(tuft.yaw);
      expect(object.scale.toArray()).toEqual([tuft.scale, tuft.scale, tuft.scale]);
      // Sunk a little, so no blade begins in the air; never by so much that the tuft is half buried.
      expect(object.position.y).toBeLessThan(tuft.y);
      expect(object.position.y).toBeGreaterThan(tuft.y - 0.15 * tuft.scale);
      // The foot of a tuft is where its six blades begin, each a little higher or lower than the next.
      const foot = feet(MODELS.tuft, object, 0.07);
      expect(foot.length).toBeGreaterThanOrEqual(18);
      for (const corner of foot) expect(corner.y).toBeLessThan(terrainHeight(corner.x, corner.z));
    }
  });

  it("gives each one of the three straws", () => {
    const straws = TUFTS.map((hex) => new THREE.Color(hex));
    expect(straws).toHaveLength(TUFT_TINTS);
    const used = new Set<number>();
    for (const tuft of scenery.tufts) {
      expect(same(put(placeTuft, tuft).color, straws[tuft.tint])).toBe(true);
      used.add(tuft.tint);
    }
    expect(used.size).toBe(TUFT_TINTS);
  });
});

describe("the palms and the crags", () => {
  it("stands each palm where the scenery says, as big as its round, in its own colours and with its foot in the ground", () => {
    expect(scenery.palms.length).toBeGreaterThan(3);
    for (const palm of scenery.palms) {
      const { object, color } = put(placePalm, palm);
      expectAt(object, palm);
      expect(object.scale.toArray()).toEqual([palm.scale, palm.scale, palm.scale]);
      expect(white(color)).toBe(true);
      const foot = feet(MODELS.palm, object);
      expect(foot.length).toBeGreaterThanOrEqual(5);
      for (const corner of foot) {
        expect(Math.hypot(corner.x - palm.x, corner.z - palm.z)).toBeLessThan(PALM_SIZE.trunk * palm.scale * 1.05);
        expect(corner.y).toBeLessThan(terrainHeight(corner.x, corner.z));
      }
    }
  });

  it("stands each crag on its bank, as wide at the foot as its round and as tall as it should be", () => {
    expect(scenery.crags.length).toBeGreaterThan(10);
    for (const crag of scenery.crags) {
      const { object, color } = put(placeCrag, crag);
      expectAt(object, crag);
      expect(object.scale.toArray()).toEqual([crag.scale, crag.scale * crag.squash, crag.scale]);
      expect(white(color)).toBe(true);
      const corners = standing(MODELS.crag, object);
      expect(Math.max(...corners.map((corner) => Math.hypot(corner.x - crag.x, corner.z - crag.z)))).toBeCloseTo(CRAG_SIZE.reach * crag.scale, 2);
      expect(Math.max(...corners.map((corner) => corner.y)) - crag.y).toBeCloseTo(CRAG_SIZE.height * crag.scale * crag.squash, 2);
    }
  });

  it("leaves no crag hanging over the edge of its bank: its foot is in the ground all the way round", () => {
    for (const crag of scenery.crags) {
      const foot = feet(MODELS.crag, put(placeCrag, crag).object);
      expect(foot.length).toBeGreaterThanOrEqual(6);
      for (const corner of foot) expect(corner.y, `a crag at ${crag.x.toFixed(1)}, ${crag.z.toFixed(1)}`).toBeLessThan(terrainHeight(corner.x, corner.z));
    }
  });
});

describe("the tyre walls round the bends", () => {
  const model = buildTyreStack();

  it("stands a stack on each spot of a wall, turned along the road, at its true size", () => {
    expect(TYRE_WALLS.length).toBeGreaterThan(20);
    for (const spot of TYRE_WALLS) {
      const { object } = put(placeTyreStack, spot);
      expectAt(object, spot);
      expect(object.scale.toArray()).toEqual([1, 1, 1]);
    }
  });

  it("paints them red and white by turns along a wall", () => {
    const paints = TRACK.tyrePaints.map((hex) => new THREE.Color(hex));
    expect(paints).toHaveLength(2);
    expect(same(paints[0], paints[1])).toBe(false);
    TYRE_WALLS.forEach((spot, index) => expect(same(put(placeTyreStack, spot, index).color, paints[index % 2])).toBe(true));
  });

  it("leaves none hanging in the air: the foot of each is under the sand all the way round", () => {
    for (const spot of TYRE_WALLS) {
      const foot = feet(model, put(placeTyreStack, spot).object);
      expect(foot.length).toBeGreaterThanOrEqual(8);
      for (const corner of foot) expect(corner.y).toBeLessThan(terrainHeight(corner.x, corner.z));
    }
  });
});

describe("the mesas round the edge of the island", () => {
  const model = buildMesa();

  it("stands each where the island has it, as wide as the round that stops a kart and as tall as it should be, in its own colours", () => {
    expect(MESAS.length).toBeGreaterThan(4);
    for (const mesa of MESAS) {
      const { object, color } = put(placeMesa, mesa);
      expectAt(object, mesa);
      expect(object.scale.toArray()).toEqual([mesa.radius, mesa.height, mesa.radius]);
      expect(white(color)).toBe(true);
      const corners = standing(model, object);
      const reach = Math.max(...corners.map((corner) => Math.hypot(corner.x - mesa.x, corner.z - mesa.z)));
      expect(reach).toBeLessThanOrEqual(mesa.radius + 1e-6);
      expect(reach).toBeGreaterThan(mesa.radius * 0.97);
      expect(Math.max(...corners.map((corner) => corner.y)) - mesa.y).toBeCloseTo(mesa.height, 5);
    }
  });

  it("leaves none hanging over the shore: its foot is in the ground all the way round", () => {
    for (const mesa of MESAS) {
      const foot = feet(model, put(placeMesa, mesa).object);
      expect(foot.length).toBeGreaterThanOrEqual(8);
      for (const corner of foot) expect(corner.y, mesa.id).toBeLessThan(terrainHeight(corner.x, corner.z));
    }
  });
});
