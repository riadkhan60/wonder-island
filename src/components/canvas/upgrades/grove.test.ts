import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { createRng } from "@/game/core/rng";
import { finish } from "../lib/background";
import { cutTo, groveOf, listed, REACH, roomy, SHADE, shareAt, thinner, TREE_TEXELS, type Grove, type Reach, type Stand } from "./grove";
import { RUN, type Leaves } from "./leafPoints";

const REACH_NOW: Reach = { full: 9, last: 40, thin: 1 };

/** The leaves of a tree, or of a hedge in parts: only how many there are and where is of any matter here. */
const leaves = (...counts: number[]): Leaves => {
  let first = 0;
  const parts = counts.map((count, i) => {
    const part = { x: i * 5, y: 3, z: 0, radius: 2, first, count };
    first += Math.ceil(count / RUN) * RUN;
    return part;
  });
  return { cards: new Float32Array(first * 16), parts };
};

const stand = (own: Leaves, places: readonly (readonly [number, number])[], scale = 1): Stand => {
  const matrix = new THREE.Matrix4();
  return {
    leaves: own,
    count: places.length,
    matrices: Float32Array.from(places.flatMap(([x, z]) => matrix.makeScale(scale, scale, scale).setPosition(x, 1, z).elements.slice())),
    colors: Float32Array.from(places.flatMap((_, i) => [0.1 * i, 0.5, 1])),
    sways: true,
  };
};

const cameraAt = (x: number, z: number, turn: number, aspect = 16 / 9) => {
  const camera = new THREE.PerspectiveCamera(50, aspect, 0.3, 900);
  camera.position.set(x, 4, z);
  camera.lookAt(x + Math.sin(turn) * 10, 3, z + Math.cos(turn) * 10);
  camera.updateMatrixWorld();
  return camera;
};

const seenBy = (camera: THREE.PerspectiveCamera) => new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));

/** What is on the list for a camera: for each tree on it, by its number, the first cards of its runs. */
function listFor(grove: Grove, camera: THREE.PerspectiveCamera, reach = REACH_NOW, room = 4000) {
  const runs = new Float32Array(room * 2);
  const { count } = listed(runs, grove, camera.position, seenBy(camera), reach);
  const trees = new Map<number, number[]>();
  for (let i = 0; i < count; i++) trees.set(runs[i * 2], [...(trees.get(runs[i * 2]) ?? []), runs[i * 2 + 1]]);
  return { count, trees };
}

describe("how many of its leaves a tree has", () => {
  it("is all close by, fewer and fewer farther off, and none beyond the last", () => {
    expect(shareAt(0, REACH_NOW)).toBe(1);
    expect(shareAt(9, REACH_NOW)).toBe(1);
    expect(shareAt(40, REACH_NOW)).toBe(0);
    let before = 1;
    for (let distance = 0; distance < 60; distance += 0.25) {
      const now = shareAt(distance, REACH_NOW);
      expect(now).toBeLessThanOrEqual(before);
      // Never many at once.
      expect(before - now).toBeLessThan(0.05);
      before = now;
    }
    expect(shareAt(20, REACH_NOW)).toBeGreaterThan(0.2);
    expect(shareAt(20, REACH_NOW)).toBeLessThan(0.5);
  });

  it("is less on an island with little room left", () => {
    for (const distance of [2, 15, 30]) expect(shareAt(distance, { ...REACH_NOW, thin: 0.5 })).toBeCloseTo(shareAt(distance, REACH_NOW) / 2);
  });

  it("ends nearer on Medium than on High", () => {
    expect(REACH[1].last).toBeLessThanOrEqual(26);
    expect(REACH[2].last).toBeLessThanOrEqual(42);
    expect(REACH[1].last).toBeLessThan(REACH[2].last);
  });
});

describe("the trees of an island", () => {
  it("are told to the shader one after the other: how each stands, its color, whether it sways, and the middle of its crown", () => {
    const grove = groveOf([stand(leaves(100), [[10, 20], [30, 40]], 2)]);
    expect(grove.count).toBe(2);
    const texel = (tree: number, i: number) => Array.from(grove.texels.subarray((tree * TREE_TEXELS + i) * 4, (tree * TREE_TEXELS + i + 1) * 4));
    expect(texel(1, 0)).toEqual([2, 0, 0, 30]);
    expect(texel(1, 1)).toEqual([0, 2, 0, 1]);
    expect(texel(1, 2)).toEqual([0, 0, 2, 40]);
    expect(texel(1, 3).map((v) => Number(v.toFixed(3)))).toEqual([0.1, 0.5, 1, 1]);
    expect(texel(1, 4).slice(0, 3)).toEqual([30, 7, 40]);
  });

  it("are white and still where nobody says otherwise", () => {
    const { leaves: own, count, matrices } = stand(leaves(50), [[0, 0]]);
    const { texels } = groveOf([{ leaves: own, count, matrices, sways: false }]);
    expect(Array.from(texels.subarray(12, 16))).toEqual([1, 1, 1, 0]);
  });

  it("have the cards of all models one behind the other", () => {
    const [round, pine] = [leaves(100), leaves(40, 30)];
    round.cards.fill(1);
    pine.cards.fill(2);
    const grove = groveOf([stand(round, [[0, 0]]), stand(pine, [[0, 0], [9, 0]])]);
    expect(grove.count).toBe(1 + 2 * 2);
    expect(grove.cards.length).toBe(round.cards.length + pine.cards.length);
    expect(grove.cards[round.cards.length - 1]).toBe(1);
    expect(grove.cards[round.cards.length]).toBe(2);
    const camera = cameraAt(4, -12, 0);
    const { trees } = listFor(grove, camera);
    const after = round.cards.length / 16;
    expect(trees.get(1)![0]).toBe(after);
    expect(trees.get(2)![0]).toBe(after + 48);
    expect(trees.get(3)![0]).toBe(after);
  });
});

describe("the list of what is drawn", () => {
  it("holds a tree close by with all its leaves, and one far off with the first of them", () => {
    const grove = groveOf([stand(leaves(300), [[0, 8], [0, 25]])]);
    const { count, trees } = listFor(grove, cameraAt(0, 0, 0));
    expect(trees.get(0)).toEqual(Array.from({ length: Math.ceil(300 / RUN) }, (_, i) => i * RUN));
    const far = trees.get(1)!;
    expect(far).toEqual(far.map((_, i) => i * RUN));
    expect(far.length).toBeLessThan(trees.get(0)!.length * 0.5);
    expect(far.length).toBeGreaterThan(1);
    expect(count).toBe(trees.get(0)!.length + far.length);
  });

  it("holds no tree behind the camera, and none too far off", () => {
    const grove = groveOf([stand(leaves(300), [[0, -8], [0, 44], [30, 0]])]);
    expect(listFor(grove, cameraAt(0, 0, 0)).count).toBe(0);
  });

  it("holds a tree of which only the edge is in the picture", () => {
    const grove = groveOf([stand(leaves(300), [[9.2, 8]])]);
    expect(listFor(grove, cameraAt(0, 0, 0)).count).toBeGreaterThan(0);
  });

  it("holds enough of each tree for every card that has begun to grow", () => {
    const grove = groveOf([stand(leaves(640), [[0, 14], [3, 22], [-4, 30], [0, 37]])]);
    const camera = cameraAt(0, 0, 0);
    const { trees } = listFor(grove, camera);
    for (const [tree, runs] of trees) {
      const share = shareAt(camera.position.distanceTo(new THREE.Vector3().fromArray(grove.texels, (tree * TREE_TEXELS + 4) * 4)), REACH_NOW);
      expect(runs.length * RUN).toBeGreaterThanOrEqual(Math.min(640, share * 640));
      expect(runs.length * RUN).toBeLessThan(share * 640 * 1.2 + 2 * RUN);
    }
  });

  it("says whether anything about it is new, and only then has to be sent", () => {
    const grove = groveOf([stand(leaves(300), [[0, 8], [0, 25]])]);
    const runs = new Float32Array(200);
    const [near, away] = [cameraAt(0, 0, 0), cameraAt(0, -8, 0)];
    expect(listed(runs, grove, near.position, seenBy(near), REACH_NOW).changed).toBe(true);
    expect(listed(runs, grove, near.position, seenBy(near), REACH_NOW).changed).toBe(false);
    expect(listed(runs, grove, away.position, seenBy(away), REACH_NOW).changed).toBe(true);
  });

  it("never runs over: with too little room every tree has a few leaves less", () => {
    const grove = groveOf([stand(leaves(300), [[0, 8], [4, 9], [-4, 10], [2, 14]])]);
    const { count, trees } = listFor(grove, cameraAt(0, 0, 0), REACH_NOW, 30);
    expect(count).toBeLessThanOrEqual(30);
    expect([...trees.keys()].sort()).toEqual([0, 1, 2, 3]);
  });

  it("holds only the first few of each tree for its shadow", () => {
    const grove = groveOf([stand(leaves(320), [[0, 8]])]);
    const camera = cameraAt(0, 0, 0);
    const runs = new Float32Array(200);
    const { count } = listed(runs, grove, camera.position, seenBy(camera), SHADE);
    expect(count).toBeGreaterThanOrEqual(5);
    expect(count).toBeLessThanOrEqual(6);
  });
});

describe("what is kept of the cards", () => {
  /** A grove of which every card can be told from every other. */
  const mixed = () => {
    const [round, hedge] = [leaves(300), leaves(200, 90)];
    [round, hedge].forEach(({ cards }, model) => cards.forEach((_, i) => (cards[i] = (model + 1) * 10_000 + i)));
    return groveOf([stand(round, [[0, 8], [6, 12]]), stand(hedge, [[-9, 9], [-4, 20], [3, 26]])]);
  };
  const shown = (grove: Grove, reach: Reach, camera: THREE.PerspectiveCamera) =>
    [...listFor(grove, camera, reach).trees].map(([tree, runs]) => [tree, runs.map((card) => Array.from(grove.cards.subarray(card * 16, (card + RUN) * 16)))]);

  it("is what any picture can show where trees have only a share of theirs, and every picture is the same with it", () => {
    const grove = mixed();
    const reach = thinner(REACH_NOW, 0.3);
    const cut = cutTo(grove, reach);
    expect(cut.cards.length).toBeLessThan(grove.cards.length * 0.45);
    expect(cut.texels).toBe(grove.texels);
    let runs = 0;
    for (let z = -6; z < 30; z += 3) {
      const camera = cameraAt(0, z, 0);
      const now = shown(cut, reach, camera);
      expect(now).toEqual(shown(grove, reach, camera));
      runs += now.length;
    }
    expect(runs).toBeGreaterThan(20);
  });

  it("is all of them where trees have all of theirs", () => {
    const grove = mixed();
    expect(cutTo(grove, REACH_NOW).cards).toEqual(grove.cards);
  });
});

describe("how thin the leaves of an island are", () => {
  const rng = createRng(5);
  const wood = (many: number) => groveOf([stand(leaves(640), Array.from({ length: many }, () => [rng() * 90 - 45, rng() * 90 - 45] as const))]);

  it("leaves the trees of a small wood as they are", () => {
    expect(finish(roomy(wood(12), REACH_NOW, SHADE, 44_000))).toBe(1);
  });

  it("keeps a thick wood within its room, from wherever and whichever way it is looked at", () => {
    const grove = wood(220);
    const room = 20_000;
    const share = finish(roomy(grove, REACH_NOW, SHADE, room));
    expect(share).toBeLessThan(1);
    // What the sun has in its picture reaches all round Milo.
    const all = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().makeScale(0.001, 0.001, 0.001));
    const runs = new Float32Array(20_000);
    let most = 0;
    for (let i = 0; i < 400; i++) {
      const camera = cameraAt(rng() * 110 - 55, rng() * 110 - 55, rng() * Math.PI * 2);
      const shade = listed(runs, grove, camera.position, all, thinner(SHADE, share)).count;
      most = Math.max(most, (listFor(grove, camera, thinner(REACH_NOW, share), 9000).count + shade) * RUN);
    }
    expect(most).toBeLessThan(room);
    // And does not waste it either.
    expect(most).toBeGreaterThan(room * 0.45);
  });
});
